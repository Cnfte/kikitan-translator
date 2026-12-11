using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.RegularExpressions;
using KikitanTranslator.Capture;
using KikitanTranslator.Utility;
using Serilog;

namespace KikitanTranslator.Recognizers;

public interface IAutoDetectLanguageRecognizer : IRecognizer
{
    string? LastDetectedLanguage { get; }
}

public sealed record SttEndpointConfig(
    string Tag,
    string BaseUrl,
    string ApiKey,
    string Model,
    bool RequireApiKey,
    string MissingConfigErrorCode);

/// <summary>
/// Universal Silero-VAD segmented recognizer supporting any OpenAI-compatible
/// /audio/transcriptions endpoint: OpenAI Whisper / GPT-4o Transcribe, SiliconFlow SenseVoiceSmall,
/// Zhipu GLM-ASR, and local offline Whisper servers (faster-whisper-server, whisper.cpp, Speaches).
/// </summary>
public sealed partial class OpenAiCompatibleSttRecognizer : IAutoDetectLanguageRecognizer
{
    private const int BitsPerSample = 16;
    private const int Channels = 1;

    public event OnRecognition? OnRecognitionReceived;
    public event OnRecognizerStatus? OnRecognizerStatusChanged;

    private readonly ICapture _capture;
    private readonly SttEndpointConfig _config;
    private readonly HttpClient _httpClient = NetworkClientFactory.Create(TimeSpan.FromMinutes(2));

    private RecognizerStatus _status = RecognizerStatus.NotStarted;
    private readonly List<float> _speechBuffer = [];
    private bool _isCollectingSpeech;

    private readonly Queue<(float[] samples, bool speech)> _frameQueue = new();
    private readonly SemaphoreSlim _processingSemaphore = new(1, 1);
    private readonly SemaphoreSlim _emitOrderGate = new(1, 1);

    private string _language = "";
    private volatile string? _lastDetectedLanguage;
    private volatile bool _usePlainJsonFallback;

    public string? LastDetectedLanguage => _lastDetectedLanguage;

    [GeneratedRegex(@"<\|([^|]+)\|>", RegexOptions.Compiled)]
    private static partial Regex SenseVoiceTagRegex();

    public OpenAiCompatibleSttRecognizer(ICapture capture, SttEndpointConfig config)
    {
        _capture = capture;
        _config = config;
        _capture.OnDataReceived += OnDataReceived;
    }

    public static string ResolveTranscriptionUrl(string rawBaseUrl)
    {
        string clean = (rawBaseUrl ?? "").Trim().TrimEnd('/');
        if (string.IsNullOrEmpty(clean)) return "";
        if (clean.EndsWith("/audio/transcriptions", StringComparison.OrdinalIgnoreCase) ||
            clean.EndsWith("/inference", StringComparison.OrdinalIgnoreCase))
        {
            return clean;
        }
        return $"{clean}/audio/transcriptions";
    }

    public void Start(string language, IErrorHandler errorHandler)
    {
        Log.Information($"[{_config.Tag}] Start requested: capture={_capture.GetType().Name}, model={_config.Model}, language={language}");

        string endpoint = ResolveTranscriptionUrl(_config.BaseUrl);
        if (string.IsNullOrWhiteSpace(endpoint) || !Uri.TryCreate(endpoint, UriKind.Absolute, out _))
        {
            Log.Error($"[{_config.Tag}] Invalid or missing transcription URL: '{_config.BaseUrl}'");
            errorHandler.OnError(_config.MissingConfigErrorCode);
            return;
        }

        if (_config.RequireApiKey && string.IsNullOrWhiteSpace(_config.ApiKey))
        {
            Log.Error($"[{_config.Tag}] Missing API key");
            errorHandler.OnError(_config.MissingConfigErrorCode);
            return;
        }

        if (_status == RecognizerStatus.Running) return;
        _status = RecognizerStatus.Connecting;

        _speechBuffer.Clear();
        _isCollectingSpeech = false;
        if (!_capture.Start())
        {
            Log.Error($"[{_config.Tag}] Unable to start capture!");
            Stop();
            return;
        }

        _language = language;
        SetStatus(RecognizerStatus.Running);
        Log.Information($"[{_config.Tag}] Started recognizer: endpoint={endpoint}, model={_config.Model}");
    }

    public void Stop()
    {
        if (_status == RecognizerStatus.NotStarted) return;

        _capture.Stop();

        if (_isCollectingSpeech && _speechBuffer.Count > 0)
        {
            _ = TranscribeAsync(_speechBuffer.ToArray(), _capture.GetSampleRate());
            _speechBuffer.Clear();
            _isCollectingSpeech = false;
        }

        SetStatus(RecognizerStatus.NotStarted);
        Log.Information($"[{_config.Tag}] Stopped recognizer");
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
                    Log.Information($"[{_config.Tag}] Desktop rolling chunk dispatched (non-blocking): samples={chunk.Length}, overlapKept={overlap}");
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
                Log.Debug($"[{_config.Tag}] Speech discarded: samples={audio.Length} < 3840");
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

    private async Task TranscribeAsync(float[] samples, uint sampleRate, bool forcePlainJson = false)
    {
        var requestId = Guid.NewGuid().ToString("N");
        var timer = System.Diagnostics.Stopwatch.StartNew();
        string endpoint = ResolveTranscriptionUrl(_config.BaseUrl);
        if (string.IsNullOrWhiteSpace(endpoint)) return;

        try
        {
            bool wantsVerbose = !forcePlainJson && !_usePlainJsonFallback &&
                                _config.Model.Contains("whisper", StringComparison.OrdinalIgnoreCase);

            var wavBytes = EncodeWav(samples, sampleRate);
            var fileContent = new ByteArrayContent(wavBytes);
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("audio/wav");

            using var content = new MultipartFormDataContent
            {
                { fileContent, "file", "audio.wav" },
                { new StringContent(_config.Model), "model" },
            };

            if (wantsVerbose)
            {
                content.Add(new StringContent("verbose_json"), "response_format");
            }
            else if (!_config.Tag.Equals("GLM-ASR", StringComparison.OrdinalIgnoreCase))
            {
                content.Add(new StringContent("json"), "response_format");
            }

            bool isAuto = string.IsNullOrWhiteSpace(_language) || _language.Equals("auto", StringComparison.OrdinalIgnoreCase);
            if (!isAuto && !_config.Model.Contains("SenseVoice", StringComparison.OrdinalIgnoreCase))
            {
                content.Add(new StringContent(_language.Split('-')[0]), "language");
            }

            using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
            if (!string.IsNullOrWhiteSpace(_config.ApiKey))
            {
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _config.ApiKey.Trim());
            }
            request.Content = content;

            using var response = await _httpClient.SendAsync(request).ConfigureAwait(false);
            string body = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
            Log.Debug($"[{_config.Tag}] Response: req={requestId}, status={(int)response.StatusCode}, elapsedMs={timer.ElapsedMilliseconds}");

            if (!response.IsSuccessStatusCode)
            {
                if (wantsVerbose && response.StatusCode == HttpStatusCode.BadRequest)
                {
                    _usePlainJsonFallback = true;
                    Log.Warning($"[{_config.Tag}] Endpoint rejected verbose_json; retrying with plain json");
                    await TranscribeAsync(samples, sampleRate, forcePlainJson: true).ConfigureAwait(false);
                    return;
                }

                Log.Error($"[{_config.Tag}] API error {(int)response.StatusCode}: {(body.Length > 300 ? body[..300] : body)}");
                return;
            }

            ParseTranscriptionBody(body, out string? transcript, out string? detectedLang);
            if (!string.IsNullOrWhiteSpace(detectedLang))
            {
                _lastDetectedLanguage = NormalizeLanguageCode(detectedLang);
            }

            if (string.IsNullOrWhiteSpace(transcript)) return;
            OnRecognitionReceived?.Invoke(transcript, true);
        }
        catch (Exception ex)
        {
            Log.Error(ex, $"[{_config.Tag}] Transcription failed: req={requestId}, elapsedMs={timer.ElapsedMilliseconds}");
        }
    }

    public static void ParseTranscriptionBody(string body, out string? transcript, out string? detectedLang)
    {
        transcript = null;
        detectedLang = null;
        if (string.IsNullOrWhiteSpace(body)) return;

        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.ValueKind == JsonValueKind.Object)
            {
                if (doc.RootElement.TryGetProperty("text", out var textProp))
                {
                    transcript = textProp.GetString()?.Trim();
                }
                if (doc.RootElement.TryGetProperty("language", out var langProp))
                {
                    detectedLang = langProp.GetString()?.Trim();
                }
            }
        }
        catch
        {
            // Some local whisper.cpp endpoints may return plain text
            transcript = body.Trim();
        }

        if (!string.IsNullOrEmpty(transcript) && transcript.Contains("<|", StringComparison.Ordinal))
        {
            // Extract language from SenseVoice tags like <|ja|><|NEUTRAL|><|Speech|> and strip tags
            foreach (Match m in SenseVoiceTagRegex().Matches(transcript))
            {
                var tag = m.Groups[1].Value;
                var normalized = NormalizeLanguageCode(tag);
                if (normalized != null && detectedLang == null)
                {
                    detectedLang = normalized;
                }
            }
            transcript = SenseVoiceTagRegex().Replace(transcript, "").Trim();
        }
    }

    public static string? NormalizeLanguageCode(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        return raw.Trim().ToLowerInvariant() switch
        {
            "english" or "en" => "en",
            "japanese" or "ja" or "jp" => "ja",
            "chinese" or "mandarin" or "cantonese" or "zh" or "yue" => "zh",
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
        writer.Write((short)1);
        writer.Write((short)Channels);
        writer.Write(sampleRate);
        writer.Write(byteRate);
        writer.Write((short)(Channels * (BitsPerSample / 8)));
        writer.Write((short)BitsPerSample);
        writer.Write("data"u8);
        writer.Write(dataBytes);

        foreach (var sample in samples)
        {
            var clamped = Math.Clamp(sample, -1.0f, 1.0f);
            writer.Write((short)(clamped * short.MaxValue));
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
        _capture.OnDataReceived -= OnDataReceived;
        Stop();
        _httpClient.Dispose();
        _processingSemaphore.Dispose();
        _emitOrderGate.Dispose();
    }
}
