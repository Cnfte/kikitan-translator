using System.Diagnostics;
using System.IO.MemoryMappedFiles;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using KikitanTranslator.Base;
using KikitanTranslator.Base.Outputs;
using KikitanTranslator.Base.Recognizers;
using KikitanTranslator.Base.Translators;
using KikitanTranslator.Capture;
using KikitanTranslator.Photino.Handlers;
using KikitanTranslator.Recognizers;
using KikitanTranslator.Utility;
using Newtonsoft.Json;
using Photino.NET;
using Serilog;
using SoundFlow.Backends.MiniAudio;
using SoundFlow.Backends.MiniAudio.Enums;
using SoundFlow.Structs;
using Velopack;
using Velopack.Locators;
using Velopack.Sources;

namespace KikitanTranslator.Photino;

public class Mic
{
    [JsonProperty("name")] public string Name;
    [JsonProperty("default")] public bool Default;
}

public class AppState
{
    [JsonProperty("microphones")] public Mic[] Microphones;
    [JsonProperty("output_devices")] public OutputAudioDevice[] OutputDevices = [];
    [JsonProperty("config")] public ConfigObject Config;
    [JsonProperty("status")] public int Status;
    [JsonProperty("app_version")] public string AppVersion = CloudUpdater.CurrentAppVersion;
    [JsonProperty("server_version")] public string? ServerVersion;
    [JsonProperty("changelog_file")] public string ChangelogFile = Constants.DEFAULT_CHANGELOG_FILE;
    [JsonProperty("is_linux")] public bool IsLinux;
    [JsonProperty("is_appimage")] public bool IsAppimage;
    [JsonProperty("is_muted")] public bool IsMuted;
    [JsonProperty("ptt_active")] public bool PttActive;
    [JsonProperty("supports_window_backdrop")] public bool SupportsWindowBackdrop = OperatingSystem.IsWindowsVersionAtLeast(10, 0, 22621);
    [JsonProperty("osc_packets_received")] public int OscPacketsReceived;
    [JsonProperty("osc_vrchat_running")] public bool OscVrChatRunning;
    [JsonProperty("osc_vrchat_osc_disabled")] public bool OscVrChatOscDisabled;
    [JsonProperty("osc_last_mute_delta_ms")] public long OscLastMuteDeltaMs = -1;
    [JsonProperty("osc_steamvr_running")] public bool OscSteamVrRunning;
    [JsonProperty("last_latency_ms")] public long LastLatencyMs;
    [JsonProperty("chatgpt_sub_usage")] public ChatGptUsageSnapshot? ChatGptSubUsage;
    [JsonProperty("chatgpt_sub_models")] public List<ChatGptModelInfo>? ChatGptSubModels;
}

public class RecognitionData
{
    [JsonProperty("transcription")] public string Transcription;
    [JsonProperty("translation")] public string Translation;
    [JsonProperty("final")] public bool Final;
}

public class Manager
{
    private Kikitan? _microphoneKikitan;
    private Kikitan? _desktopKikitan;

    private ITranslator _translator;
    private Loopback _loopback;
    private Microphone _mic;
    private AppState _appState = new () { Microphones = [] };
    private IErrorHandler _errorHandler;
    private volatile bool _running;

    private OverlayWriter? _writer;
    private readonly object _overlayStateLock = new();
    private long _lastOtherInterimOverlayWriteTick;
    private long _lastSelfInterimOverlayWriteTick;

    private CloudUpdateInfo? _pendingUpdate;
    private int _updateInProgress;

    private readonly Chatbox _chatbox = new();
    private readonly TtsService _ttsService = new();
    private readonly MicPassthroughMixer _passthroughMixer = new();
    private readonly GlobalHotkeyService _hotkeyService;
    private OscWatcher? _oscWatcher;

    private readonly object _standbyLock = new();
    private Bing? _standbyWakeRecognizer;
    private volatile bool _isShuttingDown;
    private volatile bool _ttsPlaying;
    private CancellationTokenSource? _ttsEchoResumeCts;
    private EventWaitHandle? _vrControllerToggleEvent;
    private CancellationTokenSource? _vrControllerCts;
    private Thread? _vrControllerThread;

    private Connector _connector;

    public bool IsRunning => _running;

    public void Shutdown()
    {
        _isShuttingDown = true;
        try { ChatGptSubscriptionService.CancelPendingLogin(); } catch { }
        try { _vrControllerCts?.Cancel(); } catch { }
        try { _vrControllerToggleEvent?.Dispose(); } catch { }
        try { _vrControllerCts?.Dispose(); } catch { }
        try { _ttsEchoResumeCts?.Cancel(); _ttsEchoResumeCts?.Dispose(); } catch { }
        try { StopStandbyVoiceListener(); } catch { }
        try { Stop(startStandby: false); } catch { }
        try { _oscWatcher?.Dispose(); } catch { }
        try { StopLeftoverOverlays(); } catch { }
        try { _hotkeyService.Dispose(); } catch { }
        try { _passthroughMixer.Dispose(); } catch { }
        try { _ttsService.Dispose(); } catch { }
        try { _chatbox.CancelPending(); } catch { }
    }

    public DeviceInfo[] GetMicrophones() => _mic.GetCaptureDevices();

    /// <summary>
    /// An overlay process that survived an unclean shutdown keeps the memory mapped pipe open,
    /// which would make the next start fail, so leftovers are stopped before a new one starts.
    /// </summary>
    private static void StopLeftoverOverlays()
    {
        foreach (var process in Process.GetProcessesByName("KikitanTranslator.Overlay"))
        {
            try
            {
                Log.Information($"[APP] Stopping the leftover overlay process {process.Id}");
                process.Kill();
                process.WaitForExit(3000);
            }
            catch (Exception e)
            {
                Log.Warning($"[APP] Could not stop the overlay process {process.Id}: {e.Message}");
            }
        }
    }

    public Manager(bool noUI, Connector connector)
    {
        _appState.Config = AppConfig.ConfigObject;

        _errorHandler = new ErrorHandler(connector);
        
        _appState.AppVersion = CloudUpdater.CurrentAppVersion;

        #if DEBUG
        _loopback = new("Resources/wwwroot/silero_vad.onnx");
        _mic = new("Resources/wwwroot/silero_vad.onnx", _errorHandler);
        #else
        _loopback = new(Path.Combine(AppContext.BaseDirectory, "wwwroot", "silero_vad.onnx"));
        _mic = new(Path.Combine(AppContext.BaseDirectory, "wwwroot", "silero_vad.onnx"), _errorHandler);
        #endif
        
        _appState.IsLinux = !RuntimeInformation.IsOSPlatform(OSPlatform.Windows);
        _appState.IsAppimage = _appState.IsLinux && Environment.GetEnvironmentVariable("KIKITAN_NOT_APPIMAGE") == null;
        _appState.OutputDevices = TtsService.GetOutputDevices();
        _connector = connector;

        _mic.SetPushToTalkMode(AppConfig.ConfigObject.Hotkeys.PttEnabled);
        _mic.OnAudioLevelChanged += level => SendMicLevel(level);
        _ttsService.IsVrChatMuted = () => _appState.IsMuted;
        _ttsService.OnError += msg => SendNotification(msg, 1);
        _ttsService.OnPlaybackStateChanged += playing =>
        {
            _passthroughMixer.SetTtsPlaying(playing);
            _ttsPlaying = playing;
            if (playing)
            {
                try { _ttsEchoResumeCts?.Cancel(); } catch { }
                if (AppConfig.ConfigObject.TtsEchoGuard)
                {
                    _loopback.Pause();
                }
            }
            else
            {
                var cts = new CancellationTokenSource();
                var prev = Interlocked.Exchange(ref _ttsEchoResumeCts, cts);
                try { prev?.Cancel(); prev?.Dispose(); } catch { }
                _ = Task.Run(async () =>
                {
                    try
                    {
                        await Task.Delay(350, cts.Token);
                        if (!_ttsPlaying && !_isShuttingDown)
                        {
                            _loopback.Resume();
                        }
                    }
                    catch (OperationCanceledException) { }
                });
            }
        };
        _passthroughMixer.OnWarning += msg => SendNotification(msg, 1);
        _passthroughMixer.SyncWithConfig();

        _hotkeyService = new GlobalHotkeyService();
        _hotkeyService.OnPttStateChanged += active =>
        {
            _mic.SetPushToTalkActive(active, AppConfig.ConfigObject.Hotkeys.PttReleaseDelayMs);
            _appState.PttActive = active;
            SendUpdateToUI();
        };
        _hotkeyService.OnActionTriggered += HandleHotkeyAction;

        AppDomain.CurrentDomain.ProcessExit += (_, _) =>
        {
            try { _hotkeyService.Dispose(); } catch { }
            try { _passthroughMixer.Dispose(); } catch { }
            try { _ttsService.Dispose(); } catch { }
            try { _chatbox.CancelPending(); } catch { }
        };

        // Cloud update check via gx.txt (VERSION + RELEASES_URL)
        _ = Task.Run(CheckForUpdateAsync);

        // Live ChatGPT subscription quota & model catalog sync
        ChatGptSubscriptionService.OnUsageUpdated += snap =>
        {
            _appState.ChatGptSubUsage = snap;
            SendUpdateToUI();
        };
        ChatGptSubscriptionService.OnModelsUpdated += catalog =>
        {
            _appState.ChatGptSubModels = catalog;
            SendUpdateToUI();
        };
        if (ChatGptSubscriptionService.IsAuthorized())
        {
            _ = Task.Run(async () =>
            {
                await Task.Delay(1000);
                if (!_isShuttingDown)
                {
                    await ChatGptSubscriptionService.FetchModelCatalogAsync();
                    await ChatGptSubscriptionService.FetchUsageAsync(force: true);
                }
            });
        }
        
        AppConfig.OnUpdate += () =>
        {
            _appState.Config = AppConfig.ConfigObject;
            if (_running) _mic.SetPushToTalkMode(AppConfig.ConfigObject.Hotkeys.PttEnabled);
            _hotkeyService.UpdateBindings(AppConfig.ConfigObject.Hotkeys);
            _passthroughMixer.SyncWithConfig();
            SyncStandbyVoiceListener();

            SyncOverlayTheme();
            SendUpdateToUI();
        };

        if (RuntimeInformation.IsOSPlatform(OSPlatform.Windows) && !noUI)
        {
            StopLeftoverOverlays();

            try
            {
                _writer = new();
                SyncOverlayTheme();
            }
            catch (Exception e)
            {
                Log.Error(e, "[APP] Unable to open the overlay pipe; the desktop overlay will not work");
            }
            
            if (!Path.Exists("KikitanTranslator.Overlay.exe"))
            {
                Log.Warning("Kikitan Overlay doesn't exist! Perhaps a debug build?");
            }
            else
            {
                Process proc = new Process();
                proc.StartInfo.FileName = "KikitanTranslator.Overlay.exe";
                proc.StartInfo.CreateNoWindow = true;
                proc.StartInfo.UseShellExecute = false;
                proc.Start();
            }
        }

        try
        {
            _oscWatcher = new OscWatcher();
            _oscWatcher.MuteStatusChanged += muted =>
            {
                _appState.IsMuted = muted;
                
                SendUpdateToUI();
            };
            _oscWatcher.MuteDoubleTapped += () =>
            {
                if (!AppConfig.ConfigObject.VrMuteDoubleTapToggle) return;
                Log.Information($"[OSC] VR Mute button double-tapped: running={_running}");
                if (_running)
                {
                    Stop();
                    SoundFeedback.PlayOff();
                    SendNotification("VR 双击静音键：已暂停翻译（物理麦原声透传与语音唤醒待机保持在线）", 0);
                }
                else
                {
                    Start();
                    SoundFeedback.PlayOn();
                    SendNotification("VR 双击静音键：已开启实时翻译", 3);
                }
            };
            _oscWatcher.AvatarToggleChanged += enable =>
            {
                if (enable && !_running) { Start(); SoundFeedback.PlayOn(); }
                else if (!enable && _running) { Stop(); SoundFeedback.PlayOff(); }
            };
            _oscWatcher.AvatarTtsChanged += enable =>
            {
                AppConfig.ConfigObject.TtsEnabled = enable;
                if (!enable) StopTts();
                if (enable) SoundFeedback.PlayOn(); else SoundFeedback.PlayOff();
            };
            _oscWatcher.AvatarDesktopChanged += enable =>
            {
                if (AppConfig.ConfigObject.DesktopTranslation != enable)
                {
                    AppConfig.ConfigObject.DesktopTranslation = enable;
                    RestartIfRunning();
                    SoundFeedback.PlaySwitch();
                }
            };
            _oscWatcher.AvatarPresetChanged += idx =>
            {
                var presets = AppConfig.ConfigObject.LanguagePresets;
                if (idx >= 0 && idx < presets.Count)
                {
                    ApplyPreset(presets[idx].Id);
                    SoundFeedback.PlaySwitch();
                }
            };
            _oscWatcher.DiagnosticsChanged += diag =>
            {
                _appState.OscPacketsReceived = diag.PacketsReceived;
                _appState.OscVrChatRunning = diag.VrChatRunning;
                _appState.OscVrChatOscDisabled = diag.VrChatOscDisabledInLog;
                _appState.OscLastMuteDeltaMs = diag.LastMuteDeltaMs;
                _appState.OscSteamVrRunning = diag.SteamVrRunning;
                SendUpdateToUI();
            };
            _oscWatcher.Start();
            var initDiag = _oscWatcher.GetDiagnostics();
            _appState.OscPacketsReceived = initDiag.PacketsReceived;
            _appState.OscVrChatRunning = initDiag.VrChatRunning;
            _appState.OscVrChatOscDisabled = initDiag.VrChatOscDisabledInLog;
            _appState.OscLastMuteDeltaMs = initDiag.LastMuteDeltaMs;
            _appState.OscSteamVrRunning = initDiag.SteamVrRunning;
        }
        catch (Exception ex)
        {
            Log.Warning($"[APP] OscWatcher failed to start: {ex.Message}");
        }

        if (RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
        {
            StartVrControllerToggleListener();
        }

        // Start free local standby voice-command listener shortly after launch when VR voice commands are enabled
        _ = Task.Run(async () =>
        {
            await Task.Delay(1500);
            SyncStandbyVoiceListener();
        });
        
        Task.Run(async () =>
        {
            var engine = new MiniAudioEngine(backendPriority: [MiniAudioBackend.Wasapi, MiniAudioBackend.Oss]);

            List<Mic> mics = new();

            while (true)
            {
                engine.UpdateAudioDevicesInfo();
                foreach (var mic in engine.CaptureDevices)
                {
                    mics.Add(new Mic { Name = mic.Name, Default = mic.IsDefault });
                }
                
                if (_appState.Microphones.Length != 0 && mics.Count != _appState.Microphones.Length)
                {
                    _appState.Microphones = mics.ToArray();
                    
                    SendUpdateToUI();
                }

                if (_appState.Config.Microphone.Length != 0 && !mics.Exists(m => m.Name == _appState.Config.Microphone) && engine.CaptureDevices.Length > 0)
                {
                    var device = engine.CaptureDevices.Any(d => d.IsDefault)
                        ? engine.CaptureDevices.First(d => d.IsDefault)
                        : engine.CaptureDevices[0];
                    
                    Log.Warning($"[MIC]  The selected mic ({AppConfig.ConfigObject.Microphone}) is not available. Switching to the system default ({device.Name})");
                    
                    AppConfig.ConfigObject.Microphone = device.Name;
                    
                    SendMicChanged();
                    RestartIfRunning();
                }
                
                
                _appState.Microphones = mics.ToArray();
                
                mics.Clear();

                await Task.Delay(500);
            }
        });
    }

    public void Start()
    {
        Log.Information($"[APP] Start requested: running={_running}, recognizer={AppConfig.ConfigObject.Recognizer}, translator={AppConfig.ConfigObject.Translator}, desktop={AppConfig.ConfigObject.DesktopTranslation}, chatbox={AppConfig.ConfigObject.SendToChatbox}");

        if (_running)
        {
            RestartIfRunning();

            return;
        }

        // Stop lightweight standby voice-command listener before taking over the microphone
        StopStandbyVoiceListener();
        _mic.SetPushToTalkMode(AppConfig.ConfigObject.Hotkeys.PttEnabled);

        IRecognizer rMic = CreateRecognizer(_mic);

        var translator = CreateTranslator();
        if (translator == null)
        {
            Log.Error($"[APP] Unable to start: the configured translator ({AppConfig.ConfigObject.Translator}) is not usable");

            return;
        }

        _translator = translator;

        _running = true;

        _microphoneKikitan = new Kikitan(rMic, _translator, new ErrorHandler(_connector), false)
        {
            VoiceCommandInterceptor = TryHandleVoiceCommand
        };
        _microphoneKikitan.OnTranslationLatencyMs += SendLatencyMs;
        _microphoneKikitan.AddOutput(new Custom((recognized, translated, final) =>
        {
            if (!_running) return;
            SendRecognitionData(recognized, translated, final);
            UpdateOverlaySpeaker(isOther: false, recognized, translated, final);
        }, false));
        _microphoneKikitan.AddOutput(new Custom((r, t, f) =>
        {
            if (!_running) return;
            if (!AppConfig.ConfigObject.SendToChatbox) return;
            if (AppConfig.ConfigObject.DisableWhenMuted && _appState.IsMuted)
            {
                if (f) Log.Debug("[OSC]  Final chatbox output skipped: VRChat microphone is muted");
                return;
            }
            
            _chatbox.Send(r, t, f);
        }, true));

        // Foreign language TTS output (virtual microphone + optional local monitor + OSC auto-mic)
        _microphoneKikitan.AddOutput(new Custom((r, t, f) =>
        {
            if (!_running || !f) return;
            if (!AppConfig.ConfigObject.TtsEnabled) return;
            if (AppConfig.ConfigObject.DisableWhenMuted && _appState.IsMuted && !AppConfig.ConfigObject.TtsAutoOpenMic) return;

            string textToSpeak = AppConfig.ConfigObject.SpeechToTextOnly ? r : (string.IsNullOrWhiteSpace(t) ? r : t);
            string lang = AppConfig.ConfigObject.SpeechToTextOnly ? AppConfig.ConfigObject.SourceLanguage : AppConfig.ConfigObject.TargetLanguage;
            _ttsService.Enqueue(textToSpeak, lang);
        }, false));
        
        if (AppConfig.ConfigObject.SendUserData)
        {
            _microphoneKikitan.AddOutput(new OSC("/microphone"));
        }
        
        _microphoneKikitan.OnRecognizerStatusChanged += s =>
        {
            _appState.Status = (int)s;
            
            SendUpdateToUI();
        };
        
        _microphoneKikitan.Start();

        if (AppConfig.ConfigObject.DesktopTranslation && !_appState.IsLinux)
        {
            IRecognizer rDesktop;
            if (AppConfig.ConfigObject.DesktopAutoDetect && AppConfig.ConfigObject.Recognizer == 0)
            {
                var cfg = AppConfig.ConfigObject;
                if (!string.IsNullOrWhiteSpace(cfg.GroqApiKey))
                {
                    Log.Information("[APP] Desktop multilingual auto-detect active: borrowing Groq Whisper");
                    rDesktop = CreateRecognizer(_loopback, 1);
                }
                else if (!string.IsNullOrWhiteSpace(cfg.SiliconflowApiKey))
                {
                    Log.Information("[APP] Desktop multilingual auto-detect active: borrowing SiliconFlow SenseVoice");
                    rDesktop = CreateRecognizer(_loopback, 4);
                }
                else if (!string.IsNullOrWhiteSpace(cfg.OpenAiApiKey))
                {
                    Log.Information("[APP] Desktop multilingual auto-detect active: borrowing OpenAI STT");
                    rDesktop = CreateRecognizer(_loopback, 3);
                }
                else if (!string.IsNullOrWhiteSpace(cfg.GlmApiKey))
                {
                    Log.Information("[APP] Desktop multilingual auto-detect active: borrowing Zhipu GLM-ASR");
                    rDesktop = CreateRecognizer(_loopback, 5);
                }
                else
                {
                    Log.Warning("[APP] Desktop auto-detect requested with Bing and no multilingual STT key; falling back to fixed target language");
                    SendNotification("桌面多语自动识别需要 Groq / 硅基流动 / OpenAI / 智谱 / Gemini 或本地 Whisper 引擎，当前已回退为固定目标语种。", 1);
                    rDesktop = CreateRecognizer(_loopback);
                }
            }
            else
            {
                rDesktop = CreateRecognizer(_loopback);
            }
            
            _desktopKikitan = new Kikitan(rDesktop, _translator, new ErrorHandler(_connector), true);
            _desktopKikitan.OnTranslationLatencyMs += SendLatencyMs;
            Log.Information($"[APP] Desktop pipeline starting: recognizer={rDesktop.GetType().Name}, autoDetect={AppConfig.ConfigObject.DesktopAutoDetect}, overlayAvailable={_writer != null}");
            if (_writer != null)
            {
                _desktopKikitan.AddOutput(new Custom((recognized, translated, final) =>
                {
                    if (!_running) return;
                    UpdateOverlaySpeaker(isOther: true, recognized, translated, final);
                }, false));
            }
            
            if (AppConfig.ConfigObject.SendUserData)
            {
                _desktopKikitan.AddOutput(new OSC("/desktop"));
            }
            
            _desktopKikitan?.Start();
        }
        
        Log.Information($"[APP] Startup complete.");
        SendUpdateToUI();
    }

    private static IRecognizer CreateRecognizer(ICapture capture, int? recognizerOverride = null)
    {
        var cfg = AppConfig.ConfigObject;
        int id = recognizerOverride ?? cfg.Recognizer;

        return id switch
        {
            1 => new GroqRecognizer(capture),
            2 => new Gemini(capture),
            3 => new OpenAiCompatibleSttRecognizer(capture, new SttEndpointConfig(
                Tag: "OPENAI-STT",
                BaseUrl: string.IsNullOrWhiteSpace(cfg.OpenAiBaseUrl) ? "https://api.openai.com/v1" : cfg.OpenAiBaseUrl,
                ApiKey: cfg.OpenAiApiKey,
                Model: cfg.OpenaiSttModel,
                RequireApiKey: true,
                MissingConfigErrorCode: "OPENAI_NO_API_KEY")),
            4 => new OpenAiCompatibleSttRecognizer(capture, new SttEndpointConfig(
                Tag: "SILICONFLOW",
                BaseUrl: cfg.SiliconflowBaseUrl,
                ApiKey: cfg.SiliconflowApiKey,
                Model: cfg.SiliconflowSttModel,
                RequireApiKey: true,
                MissingConfigErrorCode: "SILICONFLOW_NO_API_KEY")),
            5 => new OpenAiCompatibleSttRecognizer(capture, new SttEndpointConfig(
                Tag: "GLM-ASR",
                BaseUrl: string.IsNullOrWhiteSpace(cfg.GlmBaseUrl) ? "https://open.bigmodel.cn/api/paas/v4" : cfg.GlmBaseUrl,
                ApiKey: cfg.GlmApiKey,
                Model: cfg.GlmSttModel,
                RequireApiKey: true,
                MissingConfigErrorCode: "GLM_NO_API_KEY")),
            6 => new OpenAiCompatibleSttRecognizer(capture, new SttEndpointConfig(
                Tag: "CUSTOM-STT",
                BaseUrl: cfg.CustomSttBaseUrl,
                ApiKey: cfg.CustomSttApiKey,
                Model: cfg.CustomSttModel,
                RequireApiKey: false,
                MissingConfigErrorCode: "CUSTOM_STT_NO_URL")),
            _ => new Bing(capture),
        };
    }

    /// <summary>
    /// Translator indices: 0 = Google Translate, 1 = Groq, 2 = Gemini (the Gemini
    /// recognizer translates on its own), 3 = OpenAI, 4 = Claude, 5 = DeepSeek,
    /// 6 = Kimi (Moonshot) and 7 = GLM (Zhipu).
    /// </summary>
    private ITranslator? CreateTranslator(bool suppressMissingKeyErrors = false)
    {
        switch (AppConfig.ConfigObject.Translator)
        {
            case 0:
                return new GoogleTranslate();
            case 1:
                return CreateProviderTranslator(ApiProviders.Groq, suppressMissingKeyErrors);
            case 2:
                return new GeminiStub();
            case 3:
                return CreateProviderTranslator(ApiProviders.OpenAi, suppressMissingKeyErrors);
            case 4:
                return CreateProviderTranslator(ApiProviders.Claude, suppressMissingKeyErrors);
            case 5:
                return CreateProviderTranslator(ApiProviders.DeepSeek, suppressMissingKeyErrors);
            case 6:
                return CreateProviderTranslator(ApiProviders.Kimi, suppressMissingKeyErrors);
            case 7:
                return CreateProviderTranslator(ApiProviders.Glm, suppressMissingKeyErrors);
            case 8:
                return CreateChatGptSubscriptionTranslator(suppressMissingKeyErrors);
            default:
                return CreateCustomTranslator(suppressMissingKeyErrors);
        }
    }

    private ITranslator? CreateChatGptSubscriptionTranslator(bool suppressMissingKeyErrors)
    {
        if (!ChatGptSubscriptionService.IsAuthorized())
        {
            if (!suppressMissingKeyErrors)
            {
                Log.Error("[CHATGPT-SUB] ChatGPT subscription is not authorized");
                _errorHandler.OnError("CHATGPT_SUB_NOT_AUTHORIZED");
            }
            return null;
        }

        ChatGptSubscriptionService.TriggerBackgroundUsageRefresh(60);
        return new ChatGptSubscriptionTranslator();
    }

    public void SyncChatGptUsage(ChatGptUsageSnapshot? usage)
    {
        _appState.ChatGptSubUsage = usage;
    }

    public void SyncChatGptModels(List<ChatGptModelInfo>? models)
    {
        _appState.ChatGptSubModels = models;
    }

    /// <summary>
    /// Translators at or above <see cref="ApiProviders.CustomIndexBase"/> are providers the user
    /// added himself. They are stored by id, so reordering the list keeps the selection.
    /// </summary>
    private ITranslator? CreateCustomTranslator(bool suppressMissingKeyErrors = false)
    {
        var index = AppConfig.ConfigObject.Translator;

        var custom = ApiProviders.FindCustom(AppConfig.ConfigObject, AppConfig.ConfigObject.CustomProviderId)
                     ?? ApiProviders.FindCustom(AppConfig.ConfigObject, (index - ApiProviders.CustomIndexBase).ToString());

        if (custom == null)
        {
            Log.Error($"[APP] The selected custom provider ({index}) does not exist (anymore)");
            if (!suppressMissingKeyErrors) _errorHandler.OnError("CUSTOM_PROVIDER_MISSING");

            return null;
        }

        return CreateProviderTranslator(custom, suppressMissingKeyErrors);
    }

    private ITranslator? CreateProviderTranslator(ApiProviderInfo provider, bool suppressMissingKeyErrors = false)
    {
        if (string.IsNullOrWhiteSpace(provider.ApiKey(AppConfig.ConfigObject)))
        {
            if (!suppressMissingKeyErrors)
            {
                Log.Error($"[{provider.Id.ToUpperInvariant()}] No API key is configured!");
                _errorHandler.OnError($"{provider.Id.ToUpperInvariant()}_NO_API_KEY");
            }

            return null;
        }

        if (!ValidateApiKey(provider)) return null;

        return provider.Kind switch
        {
            ApiProviderKind.Anthropic => new AnthropicTranslator(provider),
            ApiProviderKind.Google => new GeminiChatTranslator(provider),
            _ => new OpenAiChatTranslator(provider)
        };
    }

    /// <summary>
    /// Verifies the key against the provider's model list. A network problem does not
    /// block the start (the key might still be fine), only an explicit "unauthorized"
    /// answer from the provider does.
    /// </summary>
    private bool ValidateApiKey(ApiProviderInfo provider)
    {
        try
        {
            using var client = NetworkClientFactory.Create(TimeSpan.FromSeconds(10));

            using var request = new HttpRequestMessage(HttpMethod.Get, provider.ModelsUrl(AppConfig.ConfigObject, provider.ApiKey(AppConfig.ConfigObject)));
            provider.ApplyAuth(request, provider.ApiKey(AppConfig.ConfigObject));

            using var response = client.Send(request);
            var status = (int) response.StatusCode;

            Log.Debug($"[{provider.Id.ToUpperInvariant()}] API key check: status={status}, model={provider.ResolveModel(AppConfig.ConfigObject)}");

            if (response.StatusCode == HttpStatusCode.Unauthorized)
            {
                Log.Error($"[{provider.Id.ToUpperInvariant()}] Invalid API key ({status})");
                _errorHandler.OnError($"{provider.Id.ToUpperInvariant()}_INVALID_API_KEY");

                return false;
            }

            if (response.StatusCode == HttpStatusCode.Forbidden)
            {
                Log.Warning($"[{provider.Id.ToUpperInvariant()}] The provider refused the model list request ({status}); continuing, but check the API key permissions");
            }

            return true;
        }
        catch (Exception e)
        {
            Log.Warning($"[{provider.Id.ToUpperInvariant()}] Unable to verify the API key ({e.Message}); continuing anyway");

            return true;
        }
    }

    public void Stop(bool startStandby = true)
    {
        Log.Information($"[APP] Stopping...");
        _running = false;

        _chatbox.CancelPending();
        _ttsService.StopAll();

        _microphoneKikitan?.Dispose();
        _microphoneKikitan = null;
        _desktopKikitan?.Dispose();
        _desktopKikitan = null;

        ClearOverlay();
        _appState.Status = 0;
        _appState.PttActive = false;
        SendUpdateToUI();

        if (startStandby && !_isShuttingDown)
        {
            _ = Task.Run(async () =>
            {
                await Task.Delay(350);
                SyncStandbyVoiceListener();
            });
        }
    }

    public async void RestartIfRunning()
    {
        Log.Information($"[APP] Restart requested: running={_running}");
        // Double checking _running is not really sensible but idc honestly, this works
        if (_running)
        {
            _appState.Status = 1;
            Stop(startStandby: false);

            await Task.Delay(100);
            
            Log.Information($"[APP] Restart delay completed: running={_running}, willRestart={_running}");
            if (!_running) Start();
        }
        
        SendUpdateToUI();
    }

    public void ManualTranslate(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return;

        if (_microphoneKikitan != null && _running)
        {
            _microphoneKikitan.ManualTranslate(text);
            return;
        }

        Task.Run(() =>
        {
            try
            {
                var translator = _translator ?? CreateTranslator();
                var translated = AppConfig.ConfigObject.SpeechToTextOnly
                    ? ""
                    : translator?.Translate(text, AppConfig.ConfigObject.SourceLanguage, AppConfig.ConfigObject.TargetLanguage) ?? "";

                SendRecognitionData(text, translated, true);
                UpdateOverlaySpeaker(isOther: false, text, translated, true);

                if (AppConfig.ConfigObject.SendToChatbox)
                {
                    _chatbox.Send(text, translated, true);
                }

                if (AppConfig.ConfigObject.TtsEnabled)
                {
                    string speakText = AppConfig.ConfigObject.SpeechToTextOnly ? text : (string.IsNullOrWhiteSpace(translated) ? text : translated);
                    string speakLang = AppConfig.ConfigObject.SpeechToTextOnly ? AppConfig.ConfigObject.SourceLanguage : AppConfig.ConfigObject.TargetLanguage;
                    _ttsService.Enqueue(speakText, speakLang);
                }

                if (AppConfig.ConfigObject.SendUserData)
                {
                    var osc = new OSC("/microphone");
                    osc.Send(text, translated, true);
                }
            }
            catch (Exception ex)
            {
                Log.Error(ex, "[APP] Manual translation error while engine stopped");
                _errorHandler.OnError($"Manual translation failed: {ex.Message}");
            }
        });
    }

    public void ApplyPreset(string presetId)
    {
        var preset = AppConfig.ConfigObject.LanguagePresets.FirstOrDefault(p =>
            string.Equals(p.Id, presetId, StringComparison.OrdinalIgnoreCase));
        if (preset == null) return;

        Log.Information($"[APP] Applying preset: id={preset.Id}, name={preset.Name}, {preset.SourceLanguage}->{preset.TargetLanguage}, autoDetect={preset.DesktopAutoDetect}");
        AppConfig.ConfigObject.ApplyPreset(preset);
        RestartIfRunning();
        SendNotification($"已切换语言预设：{preset.Name}", 3);
    }

    public Task<string?> TestTtsAsync() => _ttsService.TestSpeakAsync();

    public void StopTts() => _ttsService.StopAll();

    public void RefreshOutputDevices()
    {
        _appState.OutputDevices = TtsService.GetOutputDevices();
        SendUpdateToUI();
    }

    public void SetHotkeyRecording(bool recording) => _hotkeyService.SetRecordingSuspended(recording);

    public static string NormalizeVoiceCommand(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        return raw.Trim().TrimEnd('。', '！', '？', '.', '!', '?', '，', ',', '；', ';', '、', ' ').Trim();
    }

    /// <summary>
    /// Intercepts short spoken VR control commands (e.g. "关闭翻译", "切换日语房", "关闭语音")
    /// so VR users can control Kikitan hands-free without leaking commands into VRChat Chatbox/TTS.
    /// </summary>
    public bool TryHandleVoiceCommand(string rawText)
    {
        string cmd = NormalizeVoiceCommand(rawText);
        if (string.IsNullOrEmpty(cmd) || cmd.Length > 24) return false;

        string lower = cmd.ToLowerInvariant();

        if (lower is "关闭翻译" or "暂停翻译" or "停止翻译" or "翻译关闭" or "闭麦翻译"
            or "关闭翻页" or "暂停翻页" or "停止翻页" or "关闭翻印"
            or "stop translate" or "stop translation" or "pause translate" or "pause translation")
        {
            _ = Task.Run(() =>
            {
                Stop();
                SoundFeedback.PlayOff();
                SendNotification("VR 语音口令：已暂停翻译（物理麦原声透传与语音唤醒待机保持在线）", 0);
            });
            return true;
        }

        if (lower is "关闭语音" or "关闭声传" or "静音语音" or "关闭tts" or "tts off" or "mute tts")
        {
            AppConfig.ConfigObject.TtsEnabled = false;
            StopTts();
            SoundFeedback.PlayOff();
            SendNotification("VR 语音口令：已关闭外语 TTS 声传", 0);
            return true;
        }

        if (lower is "开启语音" or "打开语音" or "开启声传" or "打开声传" or "开启tts" or "tts on" or "unmute tts")
        {
            AppConfig.ConfigObject.TtsEnabled = true;
            SoundFeedback.PlayOn();
            SendNotification("VR 语音口令：已开启外语 TTS 声传", 3);
            return true;
        }

        if (lower is "清空字幕" or "清除字幕" or "clear overlay" or "clear subtitles")
        {
            ClearOverlay();
            SoundFeedback.PlaySwitch();
            return true;
        }

        // Preset switching commands: "切换日语" / "切换日语房" / "切换到英语" / "switch to japanese"
        if (TryMatchPresetVoiceCommand(lower, out var matchedPreset))
        {
            var id = matchedPreset!.Id;
            _ = Task.Run(() =>
            {
                ApplyPreset(id);
                SoundFeedback.PlaySwitch();
            });
            return true;
        }

        return false;
    }

    private static bool TryMatchPresetVoiceCommand(string lower, out LanguagePreset? matched)
    {
        matched = null;
        string? targetPresetQuery = null;
        string[] prefixes = ["切换到", "切到", "切换", "switch to ", "switch "];
        foreach (var p in prefixes)
        {
            if (lower.StartsWith(p, StringComparison.Ordinal))
            {
                targetPresetQuery = lower[p.Length..].Trim();
                break;
            }
        }

        if (string.IsNullOrEmpty(targetPresetQuery)) return false;

        var presets = AppConfig.ConfigObject.LanguagePresets;
        matched = presets.FirstOrDefault(pr =>
            pr.Name.Equals(targetPresetQuery, StringComparison.OrdinalIgnoreCase) ||
            pr.Name.Replace("房", "").Equals(targetPresetQuery, StringComparison.OrdinalIgnoreCase) ||
            (targetPresetQuery is "英语" or "英文" or "english" && pr.TargetLanguage == "en" && !pr.DesktopAutoDetect) ||
            (targetPresetQuery is "日语" or "日文" or "japanese" && pr.TargetLanguage == "ja") ||
            (targetPresetQuery is "韩语" or "韩文" or "korean" && pr.TargetLanguage == "ko") ||
            (targetPresetQuery is "多语" or "多语混聊" or "自动" or "multi" && pr.DesktopAutoDetect));
        return matched != null;
    }

    private sealed class SilentErrorHandler : IErrorHandler
    {
        public void OnError(string message) => Log.Debug($"[VR-WAKE] Standby recognizer notice: {message}");
    }

    private void SyncStandbyVoiceListener()
    {
        if (_isShuttingDown || _running || !AppConfig.ConfigObject.VrVoiceCommandsEnabled || string.IsNullOrWhiteSpace(AppConfig.ConfigObject.Microphone))
        {
            StopStandbyVoiceListener();
            return;
        }

        lock (_standbyLock)
        {
            if (_standbyWakeRecognizer != null || _running || _isShuttingDown) return;

            try
            {
                // Disable PTT gating while in standby so spoken wake commands always get heard
                _mic.SetPushToTalkMode(false);

                var wakeBing = new Bing(_mic);
                wakeBing.OnRecognitionReceived += (text, final) =>
                {
                    if (!final || _running || _isShuttingDown || !AppConfig.ConfigObject.VrVoiceCommandsEnabled) return;
                    HandleStandbyVoiceCommand(text);
                };

                string lang = string.IsNullOrWhiteSpace(AppConfig.ConfigObject.SourceLanguage)
                    ? "zh"
                    : AppConfig.ConfigObject.SourceLanguage;
                wakeBing.Start(lang, new SilentErrorHandler());
                _standbyWakeRecognizer = wakeBing;
                Log.Information($"[VR-WAKE] Standby free voice-command listener started (lang={lang})");
            }
            catch (Exception ex)
            {
                Log.Warning($"[VR-WAKE] Failed to start standby voice listener: {ex.Message}");
            }
        }
    }

    private void StopStandbyVoiceListener()
    {
        Bing? toDispose;
        lock (_standbyLock)
        {
            toDispose = _standbyWakeRecognizer;
            _standbyWakeRecognizer = null;
        }

        if (toDispose != null)
        {
            try
            {
                toDispose.Dispose();
                Log.Information("[VR-WAKE] Standby voice-command listener stopped");
            }
            catch { }
        }
    }

    private void HandleStandbyVoiceCommand(string rawText)
    {
        string cmd = NormalizeVoiceCommand(rawText);
        if (string.IsNullOrEmpty(cmd) || cmd.Length > 24) return;
        string lower = cmd.ToLowerInvariant();

        if (lower is "开启翻译" or "打开翻译" or "启动翻译" or "开始翻译" or "恢复翻译" or "继续翻译" or "翻译开启"
            or "开启翻页" or "打开翻页" or "启动翻页" or "开始翻页" or "恢复翻页" or "开启翻印" or "打开翻印"
            or "start translation" or "start translate" or "resume translation" or "resume translate"
            or "enable translation" or "open translation" or "翻訳開始" or "翻訳オン")
        {
            Log.Information($"[VR-WAKE] Wake command matched: \"{cmd}\"");
            _ = Task.Run(() =>
            {
                Start();
                SoundFeedback.PlayOn();
                SendNotification("VR 语音唤醒：已开启实时翻译", 3);
            });
            return;
        }

        if (TryMatchPresetVoiceCommand(lower, out var matchedPreset))
        {
            var id = matchedPreset!.Id;
            Log.Information($"[VR-WAKE] Preset wake command matched: \"{cmd}\" -> {matchedPreset.Name}");
            _ = Task.Run(() =>
            {
                ApplyPreset(id);
                if (!_running) Start();
                SoundFeedback.PlayOn();
                SendNotification($"VR 语音唤醒：已切换至「{matchedPreset.Name}」并开启翻译", 3);
            });
            return;
        }

        if (lower is "开启语音" or "打开语音" or "开启声传" or "打开声传" or "开启tts" or "tts on" or "unmute tts")
        {
            AppConfig.ConfigObject.TtsEnabled = true;
            SoundFeedback.PlayOn();
            SendNotification("VR 语音口令：已开启外语 TTS 声传", 3);
            return;
        }

        if (lower is "关闭语音" or "关闭声传" or "静音语音" or "关闭tts" or "tts off" or "mute tts")
        {
            AppConfig.ConfigObject.TtsEnabled = false;
            StopTts();
            SoundFeedback.PlayOff();
            SendNotification("VR 语音口令：已关闭外语 TTS 声传", 0);
            return;
        }

        if (lower is "清空字幕" or "清除字幕" or "clear overlay" or "clear subtitles")
        {
            ClearOverlay();
            SoundFeedback.PlaySwitch();
        }
    }

    public void SendNotification(string msg, int level = 0)
    {
        _connector.Send(JsonConvert.SerializeObject(new Message
        {
            Method = "notification",
            Data = JsonConvert.SerializeObject(new { msg, level })
        }));
    }

    private void HandleHotkeyAction(HotkeyAction action)
    {
        try
        {
            switch (action)
            {
                case HotkeyAction.ToggleListening:
                    if (_running) Stop();
                    else Start();
                    break;
                case HotkeyAction.ToggleDesktopTranslation:
                    AppConfig.ConfigObject.DesktopTranslation = !AppConfig.ConfigObject.DesktopTranslation;
                    RestartIfRunning();
                    SendNotification(AppConfig.ConfigObject.DesktopTranslation ? "已开启桌面音频翻译" : "已关闭桌面音频翻译", 0);
                    break;
                case HotkeyAction.ClearOverlay:
                    ClearOverlay();
                    break;
                case HotkeyAction.CyclePreset:
                    var presets = AppConfig.ConfigObject.LanguagePresets;
                    if (presets.Count > 0)
                    {
                        int curIdx = presets.FindIndex(p => p.Id == AppConfig.ConfigObject.ActivePresetId);
                        var next = presets[(curIdx + 1) % presets.Count];
                        ApplyPreset(next.Id);
                    }
                    break;
                case HotkeyAction.QuickPhrase1:
                case HotkeyAction.QuickPhrase2:
                case HotkeyAction.QuickPhrase3:
                case HotkeyAction.QuickPhrase4:
                case HotkeyAction.QuickPhrase5:
                    int idx = (int)(action - HotkeyAction.QuickPhrase1);
                    var phrases = AppConfig.ConfigObject.QuickPhrases;
                    if (idx >= 0 && idx < phrases.Count && !string.IsNullOrWhiteSpace(phrases[idx]))
                    {
                        ManualTranslate(phrases[idx]);
                    }
                    break;
            }
        }
        catch (Exception ex)
        {
            Log.Warning($"[HK] Hotkey action {action} failed: {ex.Message}");
        }
    }

    public async Task<CloudUpdateCheckResult> CheckForUpdateAsync()
    {
        var result = await CloudUpdater.CheckForUpdateDetailedAsync(_appState.AppVersion);
        if (result.Ok && result.HasUpdate && result.UpdateInfo != null)
        {
            _pendingUpdate = result.UpdateInfo;
            _appState.ServerVersion = result.UpdateInfo.RemoteVersion;
            _appState.ChangelogFile = result.UpdateInfo.ChangelogFile;
            SendUpdateToUI();
        }
        return result;
    }

    public void StartCloudUpdate()
    {
        if (Interlocked.CompareExchange(ref _updateInProgress, 1, 0) != 0) return;

        Task.Run(async () =>
        {
            try
            {
                var info = _pendingUpdate ?? await CloudUpdater.CheckForUpdateAsync(_appState.AppVersion);
                if (info == null)
                {
                    SendUpdateProgress(0, "", "未检测到可用的新版本或 gx.txt 配置无效。");
                    Interlocked.Exchange(ref _updateInProgress, 0);
                    return;
                }

                await CloudUpdater.DownloadAndApplyAsync(
                    info,
                    (pct, status, err) =>
                    {
                        SendUpdateProgress(pct, status, err);
                        if (!string.IsNullOrEmpty(err)) Interlocked.Exchange(ref _updateInProgress, 0);
                    },
                    onBeforeExit: () =>
                    {
                        try { Stop(); } catch { }
                        try { StopLeftoverOverlays(); } catch { }
                    });
            }
            catch (Exception ex)
            {
                SendUpdateProgress(0, "", $"更新失败：{ex.Message}");
                Interlocked.Exchange(ref _updateInProgress, 0);
            }
        });
    }

    private void SendUpdateProgress(int percent, string status, string? error)
    {
        _connector.Send(
            JsonConvert.SerializeObject(new Message
            {
                Method = "update_progress",
                Data = JsonConvert.SerializeObject(new { percent, status, error })
            }));
    }

    public void SendUpdateToUI()
    {
        _connector.Send(
            JsonConvert.SerializeObject(new Message
            {
                Method = "state",
                Data = JsonConvert.SerializeObject(_appState)
            }));
    }

    private void SendRecognitionData(string recognized, string translated, bool final)
    {
        _connector.Send(
            JsonConvert.SerializeObject(new Message
            {
                Method = "recognition",
                Data = JsonConvert.SerializeObject(new RecognitionData { Transcription = recognized, Translation = translated, Final = final })
            }));
    }

    private void StartVrControllerToggleListener()
    {
        try
        {
            _vrControllerToggleEvent = new EventWaitHandle(false, EventResetMode.AutoReset, "KikitanVrControllerToggleEvent");
            _vrControllerCts = new CancellationTokenSource();
            var token = _vrControllerCts.Token;
            var evt = _vrControllerToggleEvent;

            _vrControllerThread = new Thread(() =>
            {
                WaitHandle[] handles = [token.WaitHandle, evt];
                while (!token.IsCancellationRequested && !_isShuttingDown)
                {
                    try
                    {
                        int signalled = WaitHandle.WaitAny(handles);
                        if (signalled == 0) break;
                        if (_isShuttingDown || !AppConfig.ConfigObject.VrNativeControllerToggle) continue;

                        Log.Information($"[VR-CTRL] SteamVR native controller double-tap triggered: running={_running}");
                        _ = Task.Run(() =>
                        {
                            if (_running)
                            {
                                Stop();
                                SoundFeedback.PlayOff();
                                SendNotification("SteamVR 手柄双击菜单键：已暂停翻译", 0);
                            }
                            else
                            {
                                Start();
                                SoundFeedback.PlayOn();
                                SendNotification("SteamVR 手柄双击菜单键：已开启实时翻译", 3);
                            }
                        });
                    }
                    catch (ObjectDisposedException)
                    {
                        break;
                    }
                    catch (Exception ex)
                    {
                        Log.Debug($"[VR-CTRL] Listener wait warning: {ex.Message}");
                    }
                }
            })
            {
                IsBackground = true,
                Name = "SteamVR Controller Toggle Listener"
            };
            _vrControllerThread.Start();
            Log.Information("[VR-CTRL] Listening on SteamVR native controller toggle event (KikitanVrControllerToggleEvent)");
        }
        catch (Exception ex)
        {
            Log.Warning($"[VR-CTRL] Unable to open native controller toggle event: {ex.Message}");
        }
    }

    private void SendMicLevel(int level)
    {
        if (!_connector.WebViewReady || _connector.WindowClosing) return;
        _connector.Send(
            JsonConvert.SerializeObject(new Message
            {
                Method = "mic_level",
                Data = JsonConvert.SerializeObject(new { level })
            }));
    }

    private void SendLatencyMs(long ms)
    {
        _appState.LastLatencyMs = ms;
        if (!_connector.WebViewReady || _connector.WindowClosing) return;
        _connector.Send(
            JsonConvert.SerializeObject(new Message
            {
                Method = "latency",
                Data = JsonConvert.SerializeObject(new { ms })
            }));
    }

    private void SendMicChanged()
    {
        _connector.Send(
            JsonConvert.SerializeObject(new Message
            {
                Method = "mic_changed",
                Data = ""
            }));
    }

    private void UpdateOverlaySpeaker(bool isOther, string original, string translated, bool final)
    {
        if (_writer == null) return;
        var cfg = AppConfig.ConfigObject;
        if (cfg == null) return;

        string cleanOrig = original?.Trim() ?? string.Empty;
        string cleanTrans = cfg.SpeechToTextOnly ? string.Empty : (translated?.Trim() ?? string.Empty);
        if (cleanOrig.Length == 0 && cleanTrans.Length == 0) return;

        lock (_overlayStateLock)
        {
            if (!final)
            {
                var now = Environment.TickCount64;
                ref long lastTick = ref (isOther ? ref _lastOtherInterimOverlayWriteTick : ref _lastSelfInterimOverlayWriteTick);
                if (now - lastTick < 90) return;
                lastTick = now;
            }
        }

        _writer.PushEvent(
            isOther: isOther,
            original: cleanOrig,
            translation: cleanTrans,
            isFinal: final,
            desktopEnabled: cfg.DesktopOverlayEnabled,
            lightMode: cfg.LightMode,
            speechToTextOnly: cfg.SpeechToTextOnly,
            noLanguageSpace: IsNoSpaceLanguage(cfg),
            opacity: cfg.GlassOpacity,
            uiLangCode: GetUiLangCode(cfg.Language),
            position: cfg.OverlayPosition,
            scalePercent: cfg.OverlayScale,
            overlayTranslationOnly: cfg.OverlayTranslationOnly,
            vrDistanceCm: cfg.VrOverlayDistance,
            vrVerticalCm: cfg.VrOverlayVertical,
            vrHorizontalCm: cfg.VrOverlayHorizontal,
            vrWidthCm: cfg.VrOverlayWidth);
    }

    public void PreviewOverlay()
    {
        if (_writer == null) return;
        var cfg = AppConfig.ConfigObject;
        if (cfg == null) return;

        bool noSpace = IsNoSpaceLanguage(cfg);
        int uiLang = GetUiLangCode(cfg.Language);
        _writer.ClearHistory();

        void SendDemo(bool isOther, string orig, string trans) =>
            _writer.PushEvent(
                isOther, orig, trans, true, true, cfg.LightMode, false, noSpace,
                cfg.GlassOpacity, uiLang, cfg.OverlayPosition, cfg.OverlayScale,
                cfg.OverlayTranslationOnly,
                cfg.VrOverlayDistance, cfg.VrOverlayVertical, cfg.VrOverlayHorizontal, cfg.VrOverlayWidth);

        SendDemo(true, "Hey there, welcome to this VRChat world!", "你好呀，欢迎来到这个 VRChat 世界！");
        SendDemo(false, "谢谢！这里的灯光效果和音乐真不错。", "Thanks! The lighting and music here are super nice.");
        SendDemo(true, "Want to take a group photo near the mirror?", "要不要一起去镜子旁边拍张合照？");
        SendDemo(false, "好呀，我马上过来！", "Sure, coming right over!");
    }

    public void ClearOverlay() => _writer?.ClearHistory();

    private void SyncOverlayTheme()
    {
        if (_writer == null) return;
        var cfg = AppConfig.ConfigObject;
        if (cfg == null) return;

        _writer.UpdateTheme(
            desktopEnabled: cfg.DesktopOverlayEnabled,
            lightMode: cfg.LightMode,
            speechToTextOnly: cfg.SpeechToTextOnly,
            noLanguageSpace: IsNoSpaceLanguage(cfg),
            opacity: cfg.GlassOpacity,
            uiLangCode: GetUiLangCode(cfg.Language),
            position: cfg.OverlayPosition,
            scalePercent: cfg.OverlayScale,
            overlayTranslationOnly: cfg.OverlayTranslationOnly,
            vrDistanceCm: cfg.VrOverlayDistance,
            vrVerticalCm: cfg.VrOverlayVertical,
            vrHorizontalCm: cfg.VrOverlayHorizontal,
            vrWidthCm: cfg.VrOverlayWidth);
    }

    private static bool IsNoSpaceLanguage(ConfigObject cfg) =>
        cfg.SourceLanguage is "ja" or "ko" or "zh" or "cn" || cfg.TargetLanguage is "ja" or "ko" or "zh" or "cn";

    private static int GetUiLangCode(string? lang) => (lang ?? "").ToLowerInvariant() switch
    {
        "en" => 1,
        "jp" or "ja" => 2,
        "kr" or "ko" => 3,
        _ => 0,
    };
}