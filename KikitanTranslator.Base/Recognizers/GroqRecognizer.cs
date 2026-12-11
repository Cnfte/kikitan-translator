using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using KikitanTranslator.Capture;
using KikitanTranslator.Utility;
using Serilog;

namespace KikitanTranslator.Recognizers;

public class GroqRecognizer : IAutoDetectLanguageRecognizer
{
    private const int BitsPerSample = 16;
    private const int Channels = 1;

    public event OnRecognition? OnRecognitionReceived;
    public event OnRecognizerStatus? OnRecognizerStatusChanged;

    private readonly ICapture _capture;
    private readonly HttpClient _httpClient = NetworkClientFactory.Create(TimeSpan.FromMinutes(2));

    private RecognizerStatus _status = RecognizerStatus.NotStarted;

    private readonly List<float> _speechBuffer = [];
    private bool _isCollectingSpeech;

    private readonly Queue<(float[] samples, bool speech)> _frameQueue = new();
    private readonly SemaphoreSlim _processingSemaphore = new(1, 1);
    private readonly SemaphoreSlim _emitOrderGate = new(1, 1);

    private string _language = "";
    private volatile string? _lastDetectedLanguage;

    /// <summary>Normalized ISO-639-1 code returned by Whisper verbose_json on the most recent utterance.</summary>
    public string? LastDetectedLanguage => _lastDetectedLanguage;

    public GroqRecognizer(ICapture capture)
    {
        _capture = capture;
        _capture.OnDataReceived += OnDataReceived;
    }

    public void Start(string language, IErrorHandler errorHandler)
    {
        Log.Information($"[GROQ] Start requested: capture={_capture.GetType().Name}, language={language}, status={_status}");
        if (string.IsNullOrEmpty(AppConfig.ConfigObject.GroqApiKey))
        {
            Log.Error("[GROQ] No API key is configured!");
            errorHandler.OnError("GROQ_NO_API_KEY");

            return;
        }
        
        using var client = NetworkClientFactory.Create(TimeSpan.FromSeconds(10));
        client.DefaultRequestHeaders.Add("Authorization", $"Bearer {AppConfig.ConfigObject.GroqApiKey}");
        var request = new HttpRequestMessage(HttpMethod.Post, "https://api.groq.com/openai/v1/audio/transcriptions");

        if (client.Send(request).StatusCode == HttpStatusCode.Unauthorized)
        {
            Log.Error("[GROQ] Invalid Groq API key!");
            errorHandler.OnError("GROQ_INVALID_API_KEY");

            return;
        }
        
        if (_status == RecognizerStatus.Running) return;
        _status = RecognizerStatus.Connecting;
        
        _speechBuffer.Clear();
        _isCollectingSpeech = false;
        if (!_capture.Start())
        {
            Log.Error("[GROQ] Unable to start capture!");
            Stop();

            return;
        }

        _language = language;

        SetStatus(RecognizerStatus.Running);
        Log.Information("[GROQ] Started Groq recognizer");
    }

    public void Stop()
    {
        if (_status == RecognizerStatus.NotStarted) return;

        _capture.Stop();

        if (_isCollectingSpeech && _speechBuffer.Count > 0)
        {
            TranscribeAsync(_speechBuffer.ToArray(), _capture.GetSampleRate());
            _speechBuffer.Clear();
            _isCollectingSpeech = false;
        }

        SetStatus(RecognizerStatus.NotStarted);
        Log.Information("[GROQ] Stopped Groq recognizer");
    }

    public RecognizerStatus Status() => _status;

    private void OnDataReceived(float[] samples, bool speech)
    {
        lock (_frameQueue) _frameQueue.Enqueue((samples, speech));
        _ = DrainQueueAsync();
    }

    private async Task DrainQueueAsync()
    {
        if (!await _processingSemaphore.WaitAsync(0)) return;

        try
        {
            while (true)
            {
                (float[] samples, bool speech) frame;
                lock (_frameQueue)
                {
                    if (_frameQueue.Count == 0) break;
                    frame = _frameQueue.Dequeue();
                }
                ProcessFrame(frame.samples, frame.speech);
            }
        }
        finally
        {
            _processingSemaphore.Release();
        }
    }

    private void ProcessFrame(float[] samples, bool speech)
    {
        if (speech)
        {
            if (!_isCollectingSpeech)
            {
                _isCollectingSpeech = true;
                _speechBuffer.Clear();
                
                OnRecognitionReceived?.Invoke("", false);
            }
            
            _speechBuffer.AddRange(samples);

            // Non-blocking rolling audio chunking for continuous desktop speech:
            // slices and transcribes completed chunks while keeping capture & collection active.
            if (_capture is Loopback && AppConfig.ConfigObject.DesktopAutoChunk)
            {
                uint sr = _capture.GetSampleRate();
                int maxSamples = (int)(sr * Math.Clamp(AppConfig.ConfigObject.DesktopChunkMaxSeconds, 3, 15));
                int softSamples = (int)(maxSamples * 0.70);
                if (_speechBuffer.Count >= maxSamples ||
                    (_speechBuffer.Count >= softSamples && ComputeRms(samples) < 0.015f))
                {
                    var chunk = _speechBuffer.ToArray();
                    int overlap = Math.Min((int)(sr * 0.25), _speechBuffer.Count);
                    _speechBuffer.RemoveRange(0, _speechBuffer.Count - overlap);
                    Log.Information($"[GROQ] Desktop rolling chunk dispatched (non-blocking): samples={chunk.Length}, overlapKept={overlap}");
                    _ = TranscribeOrderedAsync(chunk, sr);
                }
            }
        }
        else if (_isCollectingSpeech)
        {
            var audio = _speechBuffer.ToArray();
            _speechBuffer.Clear();
            _isCollectingSpeech = false;
            OnRecognitionReceived?.Invoke("", true);

            if (audio.Length < 3840)
            {
                Log.Debug($"[GROQ] Speech discarded: samples={audio.Length}, minimumSamples=3840, capture={_capture.GetType().Name}");
                return;
            }
            _ = TranscribeOrderedAsync(audio, _capture.GetSampleRate());
        }
    }

    private static float ComputeRms(float[] samples)
    {
        if (samples.Length == 0) return 0f;
        double sum = 0;
        for (int i = 0; i < samples.Length; i++) sum += samples[i] * samples[i];
        return (float)Math.Sqrt(sum / samples.Length);
    }

    private async Task TranscribeOrderedAsync(float[] samples, uint sampleRate)
    {
        await _emitOrderGate.WaitAsync().ConfigureAwait(false);
        try
        {
            await TranscribeAsync(samples, sampleRate).ConfigureAwait(false);
        }
        finally
        {
            _emitOrderGate.Release();
        }
    }

    private async Task TranscribeAsync(float[] samples, uint sampleRate)
    {
        var requestId = Guid.NewGuid().ToString("N");
        var requestTimer = System.Diagnostics.Stopwatch.StartNew();
        Log.Debug($"[GROQ] Transcription started: request={requestId}, samples={samples.Length}, sampleRate={sampleRate}, capture={_capture.GetType().Name}");
        var apiKey = AppConfig.ConfigObject.GroqApiKey;
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            Log.Error("[GROQ] No API key configured");
            return;
        }

        try
        {
            var fileContent = new ByteArrayContent(EncodeWav(samples, sampleRate));
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("audio/wav");
            
            var groqSttModel = string.IsNullOrWhiteSpace(AppConfig.ConfigObject.GroqSttModel)
                ? "whisper-large-v3-turbo"
                : AppConfig.ConfigObject.GroqSttModel.Trim();

            using var content = new MultipartFormDataContent
            {
                { fileContent, "file", "audio.wav" },
                { new StringContent(groqSttModel), "model" },
                { new StringContent("0"), "temperature" },
                { new StringContent("verbose_json"), "response_format" },
            };

            bool isAuto = string.IsNullOrWhiteSpace(_language) || _language.Equals("auto", StringComparison.OrdinalIgnoreCase);
            if (!isAuto)
            {
                var langCode = _language.Split('-')[0];
                content.Add(new StringContent(langCode), "language");
            }

            using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.groq.com/openai/v1/audio/transcriptions");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
            request.Content = content;

            var response = await _httpClient.SendAsync(request);
            Log.Debug($"[GROQ] Transcription response: request={requestId}, status={(int)response.StatusCode}, elapsedMs={requestTimer.ElapsedMilliseconds}");

            if (!response.IsSuccessStatusCode)
            {
                Log.Error($"[GROQ] Whisper API error {(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
                
                return;
            }

            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            var transcript = doc.RootElement.TryGetProperty("text", out var textProp) ? textProp.GetString()?.Trim() : null;
            var rawDetectedLang = doc.RootElement.TryGetProperty("language", out var langProp) ? langProp.GetString()?.Trim() : null;
            _lastDetectedLanguage = NormalizeWhisperLanguage(rawDetectedLang);

            Log.Debug($"[GROQ] Transcription parsed: request={requestId}, chars={transcript?.Length}, detectedLang={_lastDetectedLanguage ?? "unknown"}, elapsedMs={requestTimer.ElapsedMilliseconds}");
            if (string.IsNullOrWhiteSpace(transcript)) return;
            OnRecognitionReceived?.Invoke(transcript, true);
        }
        catch (Exception ex)
        {
            Log.Error(ex, $"[GROQ] Transcription failed: request={requestId}, elapsedMs={requestTimer.ElapsedMilliseconds}");
        }
    }

    private static string? NormalizeWhisperLanguage(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        return raw.Trim().ToLowerInvariant() switch
        {
            "english" or "en" => "en",
            "japanese" or "ja" or "jp" => "ja",
            "chinese" or "mandarin" or "cantonese" or "zh" => "zh",
            "korean" or "ko" => "ko",
            "spanish" or "es" => "es",
            "french" or "fr" => "fr",
            "german" or "de" => "de",
            "russian" or "ru" => "ru",
            "portuguese" or "pt" => "pt",
            "italian" or "it" => "it",
            "arabic" or "ar" => "ar",
            "turkish" or "tr" => "tr",
            "indonesian" or "id" => "id",
            "dutch" or "nl" => "nl",
            "polish" or "pl" => "pl",
            "swedish" or "sv" => "sv",
            "vietnamese" or "vi" => "vi",
            "thai" or "th" => "th",
            var other when other.Length == 2 => other,
            _ => null
        };
    }

    private static byte[] EncodeWav(float[] samples, uint sampleRate)
    {
        int dataBytes = samples.Length * (BitsPerSample / 8);
        uint byteRate = sampleRate * Channels * (BitsPerSample / 8);

        using var ms = new MemoryStream(44 + dataBytes);
        using var writer = new BinaryWriter(ms);

        writer.Write("RIFF"u8);
        writer.Write(36 + dataBytes);
        writer.Write("WAVE"u8);
        writer.Write("fmt "u8);
        writer.Write(16);
        writer.Write((ushort)1);
        writer.Write((ushort)Channels);
        writer.Write(sampleRate);
        writer.Write(byteRate);
        writer.Write((ushort)(Channels * (BitsPerSample / 8)));
        writer.Write((ushort)BitsPerSample);
        writer.Write("data"u8);
        writer.Write(dataBytes);

        foreach (var sample in samples)
        {
            var clamped = Math.Max(-1f, Math.Min(1f, sample));
            writer.Write((short)(clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF));
        }

        return ms.ToArray();
    }

    private void SetStatus(RecognizerStatus status)
    {
        _status = status;
        OnRecognizerStatusChanged?.Invoke(status);
    }

    public void Dispose()
    {
        Stop();
        _capture.OnDataReceived -= OnDataReceived;
        _httpClient.Dispose();
        _processingSemaphore.Dispose();
        _emitOrderGate.Dispose();
        GC.SuppressFinalize(this);
    }
}