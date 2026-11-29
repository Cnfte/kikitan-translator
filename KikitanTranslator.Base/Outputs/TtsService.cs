using System.Buffers.Binary;
using System.Globalization;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Sockets;
using System.Net.WebSockets;
using System.Security;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Channels;
using KikitanTranslator.Utility;
using NAudio.CoreAudioApi;
using NAudio.Wave;
using NAudio.Wave.SampleProviders;
using Newtonsoft.Json;
using Serilog;

namespace KikitanTranslator.Base.Outputs;

public sealed class OutputAudioDevice
{
    [JsonProperty("name")] public string Name { get; set; } = "";
    [JsonProperty("default")] public bool Default { get; set; }
    [JsonProperty("is_virtual")] public bool IsVirtual { get; set; }
}

public sealed record TtsJob(string Text, string TargetLanguage, bool ForceSpeak = false);

/// <summary>
/// Synthesizes translated outgoing text via Edge-TTS (free neural voices) or OpenAI-compatible TTS
/// and routes playback through WASAPI to a selected virtual microphone (e.g. VB-Cable) plus an
/// optional local headphone monitor.
/// </summary>
public sealed class TtsService : IDisposable
{
    private const string EdgeTtsEndpoint = "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1";

    private static readonly string[] VirtualDeviceKeywords =
    [
        "cable", "vb-audio", "voicemeeter", "virtual", "blackhole", "vac", "line 1"
    ];

    private static readonly Dictionary<string, string> DefaultEdgeVoices = new(StringComparer.OrdinalIgnoreCase)
    {
        ["en"] = "en-US-JennyNeural",
        ["ja"] = "ja-JP-NanamiNeural",
        ["ko"] = "ko-KR-SunHiNeural",
        ["zh"] = "zh-CN-XiaoxiaoNeural",
        ["fr"] = "fr-FR-DeniseNeural",
        ["de"] = "de-DE-KatjaNeural",
        ["es"] = "es-ES-ElviraNeural",
        ["ru"] = "ru-RU-SvetlanaNeural",
        ["pt"] = "pt-BR-FranciscaNeural",
        ["it"] = "it-IT-ElsaNeural",
        ["ar"] = "ar-SA-ZariyahNeural",
        ["tr"] = "tr-TR-EmelNeural",
        ["id"] = "id-ID-GadisNeural",
        ["nl"] = "nl-NL-ColetteNeural",
        ["pl"] = "pl-PL-ZofiaNeural",
        ["sv"] = "sv-SE-SofieNeural",
        ["vi"] = "vi-VN-HoaiMyNeural",
        ["th"] = "th-TH-PremwadeeNeural"
    };

    private readonly Channel<TtsJob> _queue = Channel.CreateUnbounded<TtsJob>(new UnboundedChannelOptions
    {
        SingleReader = true,
        SingleWriter = false
    });

    private readonly CancellationTokenSource _lifetimeCts = new();
    private readonly object _playbackLock = new();
    private CancellationTokenSource? _currentPlaybackCts;
    private readonly Task _workerTask;
    private bool _oscMicOpenedByUs;

    public event Action<string>? OnError;
    public event Action<bool>? OnPlaybackStateChanged;
    public Func<bool>? IsVrChatMuted { get; set; }

    public TtsService()
    {
        _workerTask = Task.Run(WorkerLoopAsync);
    }

    public static OutputAudioDevice[] GetOutputDevices()
    {
        if (!OperatingSystem.IsWindows()) return [];

        try
        {
            using var enumerator = new MMDeviceEnumerator();
            string defaultId = "";
            try
            {
                using var def = enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
                defaultId = def.ID;
            }
            catch { }

            var list = new List<OutputAudioDevice>();
            foreach (var device in enumerator.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active))
            {
                using (device)
                {
                    var name = device.FriendlyName ?? "";
                    bool isVirtual = VirtualDeviceKeywords.Any(k => name.Contains(k, StringComparison.OrdinalIgnoreCase));
                    list.Add(new OutputAudioDevice
                    {
                        Name = name,
                        Default = device.ID == defaultId,
                        IsVirtual = isVirtual
                    });
                }
            }

            // Show virtual microphones first for quick discovery, then default, then alphabetical
            return list
                .OrderByDescending(d => d.IsVirtual)
                .ThenByDescending(d => d.Default)
                .ThenBy(d => d.Name, StringComparer.OrdinalIgnoreCase)
                .ToArray();
        }
        catch (Exception ex)
        {
            Log.Warning($"[TTS] Failed to enumerate WASAPI output devices: {ex.Message}");
            return [];
        }
    }

    public void Enqueue(string text, string targetLanguage, bool forceSpeak = false)
    {
        if (string.IsNullOrWhiteSpace(text)) return;
        if (!forceSpeak && !(AppConfig.ConfigObject?.TtsEnabled ?? false)) return;

        _queue.Writer.TryWrite(new TtsJob(text.Trim(), targetLanguage, forceSpeak));
    }

    public void StopAll()
    {
        while (_queue.Reader.TryRead(out _)) { }
        lock (_playbackLock)
        {
            try { _currentPlaybackCts?.Cancel(); } catch { }
        }
        EnsureOscVoiceClosedImmediate();
    }

    public Task<string?> TestSpeakAsync()
    {
        var cfg = AppConfig.ConfigObject;
        string targetLang = cfg?.TargetLanguage ?? "en";
        string sample = (targetLang.Split('-')[0].ToLowerInvariant()) switch
        {
            "ja" => "こんにちは、キキタン翻訳の音声テストです。",
            "ko" => "안녕하세요, 키키탄 번역기 음성 테스트입니다.",
            "zh" => "你好，这是 Kikitan 翻译语音测试。",
            "fr" => "Bonjour, ceci est un test vocal de Kikitan.",
            "de" => "Hallo, dies ist ein Sprachtest von Kikitan.",
            "es" => "Hola, esta es una prueba de voz de Kikitan.",
            "ru" => "Привет, это проверка голоса Kikitan.",
            _ => "Hello, this is a Kikitan voice output test."
        };

        return SpeakImmediateAsync(sample, targetLang);
    }

    private async Task<string?> SpeakImmediateAsync(string text, string targetLang)
    {
        StopAll();
        try
        {
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(_lifetimeCts.Token);
            lock (_playbackLock)
            {
                _currentPlaybackCts?.Dispose();
                _currentPlaybackCts = cts;
            }

            var audioBytes = await SynthesizeAsync(text, targetLang, cts.Token).ConfigureAwait(false);
            if (audioBytes == null || audioBytes.Length < 128)
            {
                return "TTS 未返回有效音频数据";
            }

            await PlayMp3Async(audioBytes, cts.Token).ConfigureAwait(false);
            return null;
        }
        catch (OperationCanceledException)
        {
            return null;
        }
        catch (Exception ex)
        {
            Log.Warning($"[TTS] Test playback failed: {ex.Message}");
            return ex.Message;
        }
    }

    private async Task WorkerLoopAsync()
    {
        try
        {
            await foreach (var job in _queue.Reader.ReadAllAsync(_lifetimeCts.Token).ConfigureAwait(false))
            {
                if (!job.ForceSpeak && !(AppConfig.ConfigObject?.TtsEnabled ?? false)) continue;

                CancellationTokenSource jobCts;
                lock (_playbackLock)
                {
                    _currentPlaybackCts?.Dispose();
                    _currentPlaybackCts = CancellationTokenSource.CreateLinkedTokenSource(_lifetimeCts.Token);
                    jobCts = _currentPlaybackCts;
                }

                try
                {
                    var audioBytes = await SynthesizeAsync(job.Text, job.TargetLanguage, jobCts.Token).ConfigureAwait(false);
                    if (audioBytes is { Length: >= 128 })
                    {
                        OnPlaybackStateChanged?.Invoke(true);
                        await EnsureOscVoiceOpenAsync(jobCts.Token).ConfigureAwait(false);
                        await PlayMp3Async(audioBytes, jobCts.Token).ConfigureAwait(false);

                        // Keep VRChat mic open seamlessly if another TTS utterance is already queued
                        if (!_queue.Reader.TryPeek(out _))
                        {
                            await Task.Delay(250, jobCts.Token).ConfigureAwait(false);
                            await EnsureOscVoiceClosedAsync().ConfigureAwait(false);
                            OnPlaybackStateChanged?.Invoke(false);
                        }
                    }
                }
                catch (OperationCanceledException)
                {
                    Log.Debug("[TTS] Playback job cancelled");
                    await EnsureOscVoiceClosedAsync().ConfigureAwait(false);
                    OnPlaybackStateChanged?.Invoke(false);
                }
                catch (Exception ex)
                {
                    Log.Warning($"[TTS] Synthesis/playback error: {ex.Message}");
                    await EnsureOscVoiceClosedAsync().ConfigureAwait(false);
                    OnPlaybackStateChanged?.Invoke(false);
                    OnError?.Invoke($"TTS 播放失败：{ex.Message}");
                }
            }
        }
        catch (OperationCanceledException) { }
    }

    private async Task EnsureOscVoiceOpenAsync(CancellationToken ct)
    {
        var cfg = AppConfig.ConfigObject;
        if (!(cfg?.TtsAutoOpenMic ?? false)) return;
        if (_oscMicOpenedByUs) return;

        string mode = cfg?.TtsOscVoiceMode ?? "toggle";
        if (mode.Equals("hold", StringComparison.OrdinalIgnoreCase))
        {
            SendOscVoiceInput(1);
            _oscMicOpenedByUs = true;
            await Task.Delay(120, ct).ConfigureAwait(false);
        }
        else
        {
            // Toggle mode (VRChat default): only pulse /input/Voice if VRChat currently reports muted
            bool currentlyMuted = IsVrChatMuted?.Invoke() ?? true;
            if (currentlyMuted)
            {
                SendOscVoiceInput(1);
                await Task.Delay(60, ct).ConfigureAwait(false);
                SendOscVoiceInput(0);
                _oscMicOpenedByUs = true;
                await Task.Delay(140, ct).ConfigureAwait(false);
            }
        }
    }

    private async Task EnsureOscVoiceClosedAsync()
    {
        if (!_oscMicOpenedByUs) return;
        _oscMicOpenedByUs = false;

        var cfg = AppConfig.ConfigObject;
        string mode = cfg?.TtsOscVoiceMode ?? "toggle";
        if (mode.Equals("hold", StringComparison.OrdinalIgnoreCase))
        {
            SendOscVoiceInput(0);
        }
        else
        {
            // Only toggle back to muted if VRChat mic is still open
            bool currentlyMuted = IsVrChatMuted?.Invoke() ?? false;
            if (!currentlyMuted)
            {
                SendOscVoiceInput(1);
                await Task.Delay(60).ConfigureAwait(false);
                SendOscVoiceInput(0);
            }
        }
    }

    private void EnsureOscVoiceClosedImmediate()
    {
        if (!_oscMicOpenedByUs) return;
        _oscMicOpenedByUs = false;
        var cfg = AppConfig.ConfigObject;
        if ((cfg?.TtsOscVoiceMode ?? "toggle").Equals("hold", StringComparison.OrdinalIgnoreCase))
        {
            SendOscVoiceInput(0);
        }
        else
        {
            bool currentlyMuted = IsVrChatMuted?.Invoke() ?? false;
            if (!currentlyMuted)
            {
                SendOscVoiceInput(1);
                Thread.Sleep(50);
                SendOscVoiceInput(0);
            }
        }
    }

    public static byte[] BuildOscVoicePacket(int value)
    {
        using var ms = new MemoryStream(24);
        // Address: "/input/Voice" (12 bytes + 1 null + 3 padding = 16 bytes)
        byte[] addr = Encoding.ASCII.GetBytes("/input/Voice");
        ms.Write(addr, 0, addr.Length);
        ms.WriteByte(0);
        while (ms.Position % 4 != 0) ms.WriteByte(0);

        // Type tag: ",i" (2 bytes + 1 null + 1 padding = 4 bytes)
        ms.Write(",i\0\0"u8);

        // 32-bit big-endian int
        Span<byte> valBytes = stackalloc byte[4];
        BinaryPrimitives.WriteInt32BigEndian(valBytes, value);
        ms.Write(valBytes);
        return ms.ToArray();
    }

    private static long _lastOscVoiceSentTick;

    /// <summary>Environment.TickCount64 when TtsService last sent /input/Voice, used to prevent OscWatcher double-tap false triggers.</summary>
    public static long LastOscVoiceSentTick => Interlocked.Read(ref _lastOscVoiceSentTick);

    private static void SendOscVoiceInput(int value)
    {
        var cfg = AppConfig.ConfigObject;
        if (cfg == null) return;
        Interlocked.Exchange(ref _lastOscVoiceSentTick, Environment.TickCount64);
        var packet = BuildOscVoicePacket(value);
        SendUdp(packet, cfg.OscAddress, cfg.OscPort);
        if ((cfg.OscEnableDualDispatch || (cfg.OscSecondaryPort > 0 && cfg.OscSecondaryPort != cfg.OscPort)) && cfg.OscSecondaryPort > 0)
        {
            SendUdp(packet, cfg.OscAddress, cfg.OscSecondaryPort);
        }
        Log.Debug($"[TTS-OSC] Sent /input/Voice = {value} to {cfg.OscAddress}:{cfg.OscPort}");
    }

    private static void SendUdp(byte[] packet, string host, int port)
    {
        if (port <= 0 || port > 65535) return;
        try
        {
            using var udp = new UdpClient();
            udp.Send(packet, packet.Length, host, port);
        }
        catch (Exception ex)
        {
            Log.Warning($"[TTS-OSC] UDP send failed ({host}:{port}): {ex.Message}");
        }
    }

    public static async Task<byte[]?> SynthesizeAsync(string text, string targetLanguage, CancellationToken ct)
    {
        var cfg = AppConfig.ConfigObject;
        string provider = cfg?.TtsProvider ?? "edge";
        if (provider.Equals("openai", StringComparison.OrdinalIgnoreCase))
        {
            return await SynthesizeOpenAiAsync(text, ct).ConfigureAwait(false);
        }

        return await SynthesizeEdgeTtsAsync(text, targetLanguage, ct).ConfigureAwait(false);
    }

    public static string ResolveEdgeVoice(string targetLanguage, string? configuredVoice)
    {
        if (!string.IsNullOrWhiteSpace(configuredVoice) && !configuredVoice.Equals("auto", StringComparison.OrdinalIgnoreCase))
        {
            return configuredVoice.Trim();
        }

        var prefix = (targetLanguage ?? "en").Split('-')[0].ToLowerInvariant();
        return DefaultEdgeVoices.TryGetValue(prefix, out var voice) ? voice : "en-US-JennyNeural";
    }

    private static long _edgeClockSkewSeconds;

    public static async Task<byte[]?> SynthesizeEdgeTtsAsync(string text, string targetLanguage, CancellationToken ct)
    {
        try
        {
            return await SynthesizeEdgeTtsCoreAsync(text, targetLanguage, ct).ConfigureAwait(false);
        }
        catch (WebSocketException ex) when (ex.Message.Contains("403", StringComparison.Ordinal))
        {
            Log.Warning("[TTS] Edge-TTS returned 403; calibrating clock skew against Microsoft server Date header and retrying...");
            if (await CalibrateEdgeClockSkewAsync(ct).ConfigureAwait(false))
            {
                return await SynthesizeEdgeTtsCoreAsync(text, targetLanguage, ct).ConfigureAwait(false);
            }
            throw;
        }
    }

    private static async Task<bool> CalibrateEdgeClockSkewAsync(CancellationToken ct)
    {
        try
        {
            using var client = NetworkClientFactory.Create(TimeSpan.FromSeconds(10));
            client.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 Edg/145.0.0.0");
            using var req = new HttpRequestMessage(HttpMethod.Get, "https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/voices/list?trustedclienttoken=" + Constants.BING_TRUSTED_TOKEN);
            using var resp = await client.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct).ConfigureAwait(false);
            if (resp.Headers.Date.HasValue)
            {
                long skew = (long)(resp.Headers.Date.Value.ToUniversalTime() - DateTimeOffset.UtcNow).TotalSeconds;
                Interlocked.Exchange(ref _edgeClockSkewSeconds, skew);
                Log.Information($"[TTS] Calibrated Edge-TTS clock skew: {skew}s (serverUtc={resp.Headers.Date.Value.ToUniversalTime():O})");
                return true;
            }
        }
        catch (Exception ex)
        {
            Log.Warning($"[TTS] Failed to calibrate Edge-TTS clock skew: {ex.Message}");
        }
        return false;
    }

    private static async Task<byte[]?> SynthesizeEdgeTtsCoreAsync(string text, string targetLanguage, CancellationToken ct)
    {
        var cfg = AppConfig.ConfigObject;
        string voice = ResolveEdgeVoice(targetLanguage, cfg?.TtsVoice);
        int rate = cfg?.TtsRate ?? 0;
        string rateStr = rate >= 0 ? $"+{rate}%" : $"{rate}%";
        string locale = voice.Length >= 5 && voice[2] == '-' ? voice[..5] : "en-US";

        string connId = Guid.NewGuid().ToString("N");
        string reqId = Guid.NewGuid().ToString("N");
        string muid = Guid.NewGuid().ToString("N").ToUpperInvariant();
        string url = $"{EdgeTtsEndpoint}?TrustedClientToken={Constants.BING_TRUSTED_TOKEN}&Sec-MS-GEC={GenerateSecMsGec()}&Sec-MS-GEC-Version={EdgeTtsDrm.SecMsGecVersion}&ConnectionId={connId}";

        using var invoker = NetworkClientFactory.Create(TimeSpan.FromSeconds(25));
        using var ws = new ClientWebSocket();
        ws.Options.SetRequestHeader("Origin", "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold");
        ws.Options.SetRequestHeader("Pragma", "no-cache");
        ws.Options.SetRequestHeader("Cache-Control", "no-cache");
        ws.Options.SetRequestHeader("Accept-Language", "en-US,en;q=0.9");
        ws.Options.SetRequestHeader("User-Agent", $"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{EdgeTtsDrm.ChromiumMajorVersion}.0.0.0 Safari/537.36 Edg/{EdgeTtsDrm.ChromiumMajorVersion}.0.0.0");
        ws.Options.SetRequestHeader("Cookie", $"muid={muid};");

        await ws.ConnectAsync(new Uri(url), invoker, ct).ConfigureAwait(false);

        DateTime adjustedUtc = DateTime.UtcNow.AddSeconds(Interlocked.Read(ref _edgeClockSkewSeconds));
        string timestamp = adjustedUtc.ToString("ddd MMM dd yyyy HH:mm:ss 'GMT+0000 (Coordinated Universal Time)'", CultureInfo.InvariantCulture);

        string configMsg =
            $"X-Timestamp:{timestamp}\r\n" +
            "Content-Type:application/json; charset=utf-8\r\n" +
            "Path:speech.config\r\n\r\n" +
            "{\"context\":{\"synthesis\":{\"audio\":{\"metadataoptions\":{\"sentenceBoundaryEnabled\":\"false\",\"wordBoundaryEnabled\":\"false\"},\"outputFormat\":\"audio-24khz-48kbitrate-mono-mp3\"}}}}";

        await SendTextAsync(ws, configMsg, ct).ConfigureAwait(false);

        string escaped = SecurityElement.Escape(text) ?? text;
        string ssmlMsg =
            $"X-RequestId:{reqId}\r\n" +
            "Content-Type:application/ssml+xml\r\n" +
            $"X-Timestamp:{timestamp}\r\n" +
            "Path:ssml\r\n\r\n" +
            $"<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='{locale}'>" +
            $"<voice name='{voice}'><prosody pitch='+0Hz' rate='{rateStr}' volume='+0%'>{escaped}</prosody></voice></speak>";

        await SendTextAsync(ws, ssmlMsg, ct).ConfigureAwait(false);

        using var audioStream = new MemoryStream();
        var buffer = new byte[16384];

        while (ws.State == WebSocketState.Open && !ct.IsCancellationRequested)
        {
            using var msgBuffer = new MemoryStream();
            WebSocketReceiveResult result;
            do
            {
                result = await ws.ReceiveAsync(buffer, ct).ConfigureAwait(false);
                if (result.MessageType == WebSocketMessageType.Close) break;
                msgBuffer.Write(buffer, 0, result.Count);
            } while (!result.EndOfMessage);

            if (result.MessageType == WebSocketMessageType.Close) break;

            var payload = msgBuffer.ToArray();
            if (result.MessageType == WebSocketMessageType.Text)
            {
                string txt = Encoding.UTF8.GetString(payload);
                if (txt.Contains("Path:turn.end", StringComparison.OrdinalIgnoreCase))
                {
                    break;
                }
            }
            else if (result.MessageType == WebSocketMessageType.Binary && payload.Length >= 2)
            {
                ushort headerLen = BinaryPrimitives.ReadUInt16BigEndian(payload.AsSpan(0, 2));
                int dataOffset = 2 + headerLen;
                if (dataOffset < payload.Length)
                {
                    string header = Encoding.UTF8.GetString(payload, 2, headerLen);
                    if (header.Contains("Path:audio", StringComparison.OrdinalIgnoreCase))
                    {
                        audioStream.Write(payload, dataOffset, payload.Length - dataOffset);
                    }
                }
            }
        }

        try
        {
            if (ws.State == WebSocketState.Open)
            {
                await ws.CloseAsync(WebSocketCloseStatus.NormalClosure, "done", CancellationToken.None).ConfigureAwait(false);
            }
        }
        catch { }

        return audioStream.Length > 0 ? audioStream.ToArray() : null;
    }

    private static async Task<byte[]?> SynthesizeOpenAiAsync(string text, CancellationToken ct)
    {
        var cfg = AppConfig.ConfigObject;
        string apiKey = cfg?.OpenAiApiKey ?? "";
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            throw new InvalidOperationException("尚未配置 OpenAI API Key，请先在「翻译 API」中填写或切换回免费的 Edge-TTS。");
        }

        string baseUrl = string.IsNullOrWhiteSpace(cfg?.OpenAiBaseUrl)
            ? "https://api.openai.com/v1"
            : cfg.OpenAiBaseUrl.TrimEnd('/');
        if (!baseUrl.EndsWith("/v1", StringComparison.OrdinalIgnoreCase) && !baseUrl.Contains("/audio/speech", StringComparison.OrdinalIgnoreCase))
        {
            baseUrl += "/v1";
        }

        string endpoint = baseUrl.EndsWith("/audio/speech", StringComparison.OrdinalIgnoreCase)
            ? baseUrl
            : $"{baseUrl}/audio/speech";

        double speed = Math.Clamp(1.0 + ((cfg?.TtsRate ?? 0) / 100.0), 0.5, 2.0);
        var body = JsonConvert.SerializeObject(new
        {
            model = cfg?.TtsOpenAiModel ?? "tts-1",
            input = text,
            voice = cfg?.TtsOpenAiVoice ?? "nova",
            response_format = "mp3",
            speed
        });

        using var client = NetworkClientFactory.Create(TimeSpan.FromSeconds(30));
        using var req = new HttpRequestMessage(HttpMethod.Post, endpoint);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
        req.Content = new StringContent(body, Encoding.UTF8, "application/json");

        using var resp = await client.SendAsync(req, ct).ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
        {
            string errBody = await resp.Content.ReadAsStringAsync(ct).ConfigureAwait(false);
            throw new InvalidOperationException($"OpenAI TTS HTTP {(int)resp.StatusCode}: {(errBody.Length > 180 ? errBody[..180] : errBody)}");
        }

        return await resp.Content.ReadAsByteArrayAsync(ct).ConfigureAwait(false);
    }

    private static async Task PlayMp3Async(byte[] mp3Bytes, CancellationToken ct)
    {
        if (!OperatingSystem.IsWindows()) return;

        var cfg = AppConfig.ConfigObject;
        string primaryName = cfg?.TtsOutputDevice ?? "";
        float primaryVol = Math.Clamp((cfg?.TtsVolume ?? 100) / 100f, 0f, 1.5f);

        bool monitorEnabled = cfg?.TtsMonitorEnabled ?? false;
        string monitorName = cfg?.TtsMonitorDevice ?? "";
        float monitorVol = Math.Clamp((cfg?.TtsMonitorVolume ?? 65) / 100f, 0f, 1.5f);

        using var enumerator = new MMDeviceEnumerator();
        var primaryDevice = FindRenderDevice(enumerator, primaryName);
        if (primaryDevice == null)
        {
            throw new InvalidOperationException("未找到可用的音频输出设备。");
        }

        MMDevice? monitorDevice = null;
        if (monitorEnabled)
        {
            var candidate = FindRenderDevice(enumerator, monitorName);
            if (candidate != null && candidate.ID != primaryDevice.ID)
            {
                monitorDevice = candidate;
            }
            else
            {
                candidate?.Dispose();
            }
        }

        try
        {
            var tasks = new List<Task>
            {
                PlayToSingleDeviceAsync(mp3Bytes, primaryDevice, primaryVol, ct)
            };

            if (monitorDevice != null)
            {
                tasks.Add(PlayToSingleDeviceAsync(mp3Bytes, monitorDevice, monitorVol, ct));
            }

            await Task.WhenAll(tasks).ConfigureAwait(false);
        }
        finally
        {
            primaryDevice.Dispose();
            monitorDevice?.Dispose();
        }
    }

    private static MMDevice? FindRenderDevice(MMDeviceEnumerator enumerator, string friendlyName)
    {
        if (!string.IsNullOrWhiteSpace(friendlyName))
        {
            foreach (var dev in enumerator.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active))
            {
                if (string.Equals(dev.FriendlyName, friendlyName, StringComparison.OrdinalIgnoreCase))
                {
                    return dev;
                }
                dev.Dispose();
            }
        }

        try
        {
            return enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
        }
        catch
        {
            return null;
        }
    }

    private static async Task PlayToSingleDeviceAsync(byte[] mp3Bytes, MMDevice device, float volume, CancellationToken ct)
    {
        await using var ms = new MemoryStream(mp3Bytes, writable: false);
        WaveStream reader;
        try
        {
            reader = new StreamMediaFoundationReader(ms);
        }
        catch
        {
            ms.Position = 0;
            reader = new Mp3FileReader(ms);
        }

        using (reader)
        {
            var sampleProvider = new VolumeSampleProvider(reader.ToSampleProvider())
            {
                Volume = volume
            };

            using var output = new WasapiOut(device, AudioClientShareMode.Shared, true, 60);
            var stoppedTcs = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            output.PlaybackStopped += (_, _) => stoppedTcs.TrySetResult();

            output.Init(sampleProvider);
            output.Play();

            using var reg = ct.Register(() =>
            {
                try { output.Stop(); } catch { }
                stoppedTcs.TrySetCanceled(ct);
            });

            await stoppedTcs.Task.ConfigureAwait(false);
        }
    }

    private static Task SendTextAsync(ClientWebSocket ws, string text, CancellationToken ct)
    {
        var bytes = Encoding.UTF8.GetBytes(text);
        return ws.SendAsync(bytes, WebSocketMessageType.Text, true, ct);
    }

    private static string GenerateSecMsGec()
    {
        DateTime adjustedUtc = DateTime.UtcNow.AddSeconds(Interlocked.Read(ref _edgeClockSkewSeconds));
        return EdgeTtsDrm.GenerateSecMsGecV2(adjustedUtc);
    }

    public void Dispose()
    {
        StopAll();
        _queue.Writer.TryComplete();
        try { _lifetimeCts.Cancel(); } catch { }
        try { _workerTask.Wait(1000); } catch { }
        _currentPlaybackCts?.Dispose();
        _lifetimeCts.Dispose();
    }
}

public sealed class TtsOutput(TtsService service) : IOutput
{
    public void Send(string recognized, string translated, bool final)
    {
        if (!final) return;
        if (!(AppConfig.ConfigObject?.TtsEnabled ?? false)) return;

        string textToSpeak = (AppConfig.ConfigObject?.SpeechToTextOnly ?? false)
            ? recognized
            : (string.IsNullOrWhiteSpace(translated) ? recognized : translated);

        if (string.IsNullOrWhiteSpace(textToSpeak)) return;

        string lang = (AppConfig.ConfigObject?.SpeechToTextOnly ?? false)
            ? (AppConfig.ConfigObject?.SourceLanguage ?? "en")
            : (AppConfig.ConfigObject?.TargetLanguage ?? "en");

        service.Enqueue(textToSpeak, lang);
    }

    public bool IsDelayed() => false;
}
