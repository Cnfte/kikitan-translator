using System.ComponentModel;
using System.Runtime.CompilerServices;
using Newtonsoft.Json;
using Serilog;

namespace KikitanTranslator.Utility;

public class GlossaryEntry
{
    [JsonProperty("source")] public string Source { get; set; } = string.Empty;
    [JsonProperty("target")] public string Target { get; set; } = string.Empty;
}

public class LanguagePreset
{
    [JsonProperty("id")] public string Id { get; set; } = string.Empty;
    [JsonProperty("name")] public string Name { get; set; } = string.Empty;
    [JsonProperty("source_language")] public string SourceLanguage { get; set; } = "zh";
    [JsonProperty("target_language")] public string TargetLanguage { get; set; } = "en";
    [JsonProperty("desktop_auto_detect")] public bool DesktopAutoDetect { get; set; }
    [JsonProperty("tts_voice")] public string TtsVoice { get; set; } = "auto";
}

public class HotkeyBindings
{
    [JsonProperty("ptt_enabled")] public bool PttEnabled { get; set; }
    [JsonProperty("ptt_key")] public string PttKey { get; set; } = "V";
    [JsonProperty("ptt_release_delay_ms")] public int PttReleaseDelayMs { get; set; } = 350;
    [JsonProperty("toggle_listening")] public string ToggleListening { get; set; } = "";
    [JsonProperty("toggle_desktop_translation")] public string ToggleDesktopTranslation { get; set; } = "";
    [JsonProperty("clear_overlay")] public string ClearOverlay { get; set; } = "";
    [JsonProperty("cycle_preset")] public string CyclePreset { get; set; } = "";
    [JsonProperty("quick_phrase_1")] public string QuickPhrase1 { get; set; } = "";
    [JsonProperty("quick_phrase_2")] public string QuickPhrase2 { get; set; } = "";
    [JsonProperty("quick_phrase_3")] public string QuickPhrase3 { get; set; } = "";
    [JsonProperty("quick_phrase_4")] public string QuickPhrase4 { get; set; } = "";
    [JsonProperty("quick_phrase_5")] public string QuickPhrase5 { get; set; } = "";
}

public class ConfigObject : INotifyPropertyChanged
{
    [JsonProperty("quickstart_viewed")] private bool _quickstartViewed;

    [JsonIgnore]
    public bool QuickstartViewed
    {
        get => _quickstartViewed;
        set
        {
            if (_quickstartViewed != value)
            {
                _quickstartViewed = value;
                OnPropertyChanged();
            }
        }
    }
    
    [JsonProperty("language")] private string _language = "en";

    [JsonIgnore]
    public string Language
    {
        get => _language;
        set
        {
            if (_language != value)
            {
                _language = value;
                OnPropertyChanged();
            }
        }
    }
    [JsonProperty("last_version")] private string _lastVersion = "en";

    [JsonIgnore]
    public string LastVersion
    {
        get => _lastVersion;
        set
        {
            if (_lastVersion != value)
            {
                _lastVersion = value;
                OnPropertyChanged();
            }
        }
    }
    
    [JsonProperty("source_language")] private string _sourceLanguage = "en";

    [JsonIgnore]
    public string SourceLanguage
    {
        get => _sourceLanguage;
        set
        {
            if (_sourceLanguage != value)
            {
                _sourceLanguage = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("target_language")] private string _targetLanguage = "ja";

    [JsonIgnore]
    public string TargetLanguage
    {
        get => _targetLanguage;
        set
        {
            if (_targetLanguage != value)
            {
                _targetLanguage = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("light_mode")] private bool _lightMode = false;

    [JsonIgnore]
    public bool LightMode
    {
        get => _lightMode;
        set
        {
            if (_lightMode != value)
            {
                _lightMode = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("speech_to_text_only")] private bool _speechToTextOnly = false;

    [JsonIgnore]
    public bool SpeechToTextOnly
    {
        get => _speechToTextOnly;
        set
        {
            if (_speechToTextOnly != value)
            {
                _speechToTextOnly = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("microphone")] private string _microphone = string.Empty;

    [JsonIgnore]
    public string Microphone
    {
        get => _microphone;
        set
        {
            if (_microphone != value)
            {
                _microphone = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("translation_only")] private bool _translationOnly = false;

    [JsonIgnore]
    public bool TranslationOnly
    {
        get => _translationOnly;
        set
        {
            if (_translationOnly != value)
            {
                _translationOnly = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("disable_when_muted")] private bool _disableWhenMuted = true;

    [JsonIgnore]
    public bool DisableWhenMuted
    {
        get => _disableWhenMuted;
        set
        {
            if (_disableWhenMuted != value)
            {
                _disableWhenMuted = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("chatbox_wait_per_char_ms")] private int _chatboxWaitPerCharMs = 30;

    [JsonIgnore]
    public int ChatboxWaitPerCharMs
    {
        get => _chatboxWaitPerCharMs;
        set
        {
            if (_chatboxWaitPerCharMs != value)
            {
                _chatboxWaitPerCharMs = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("osc_port")] private int _oscPort = 9000;

    [JsonIgnore]
    public int OscPort
    {
        get => _oscPort;
        set
        {
            if (_oscPort != value)
            {
                _oscPort = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("osc_address")] private string _oscAddress = "127.0.0.1";

    [JsonIgnore]
    public string OscAddress
    {
        get => string.IsNullOrWhiteSpace(_oscAddress) ? "127.0.0.1" : _oscAddress;
        set
        {
            if (_oscAddress != value)
            {
                _oscAddress = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("osc_secondary_port")] private int _oscSecondaryPort = 0;

    [JsonIgnore]
    public int OscSecondaryPort
    {
        get => _oscSecondaryPort;
        set
        {
            if (_oscSecondaryPort != value)
            {
                _oscSecondaryPort = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("osc_enable_dual_dispatch")] private bool _oscEnableDualDispatch = false;

    [JsonIgnore]
    public bool OscEnableDualDispatch
    {
        get => _oscEnableDualDispatch;
        set
        {
            if (_oscEnableDualDispatch != value)
            {
                _oscEnableDualDispatch = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("send_to_chatbox")] private bool _sendToChatbox = true;

    [JsonIgnore]
    public bool SendToChatbox
    {
        get => _sendToChatbox;
        set
        {
            if (_sendToChatbox != value)
            {
                _sendToChatbox = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("send_user_data")] private bool _sendUserData = false;

    [JsonIgnore]
    public bool SendUserData
    {
        get => _sendUserData;
        set
        {
            if (_sendUserData != value)
            {
                _sendUserData = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("recognizer")] private int _recognizer = 0;

    [JsonIgnore]
    public int Recognizer
    {
        get => _recognizer;
        set
        {
            if (_recognizer != value)
            {
                _recognizer = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("translator")] private int _translator = 0;

    [JsonIgnore]
    public int Translator
    {
        get => _translator;
        set
        {
            if (_translator != value)
            {
                _translator = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("desktop_translation")] private bool _desktopTranslation = false;

    [JsonIgnore]
    public bool DesktopTranslation
    {
        get => _desktopTranslation;
        set
        {
            if (_desktopTranslation != value)
            {
                _desktopTranslation = value;
                OnPropertyChanged();
            }
        }
    }
    
    [JsonProperty("send_without_waiting_for_finish")] private bool _sendWithoutWaitingForFinish = false;

    [JsonIgnore]
    public bool SendWithoutWaitingForFinish
    {
        get => _sendWithoutWaitingForFinish;
        set
        {
            if (_sendWithoutWaitingForFinish != value)
            {
                _sendWithoutWaitingForFinish = value;
                OnPropertyChanged();
            }
        }
    }
    
    [JsonProperty("groq_api_key")] private string _groqApiKey = "";

    [JsonIgnore]
    public string GroqApiKey
    {
        get => _groqApiKey;
        set
        {
            if (_groqApiKey != value)
            {
                _groqApiKey = value;
                OnPropertyChanged();
            }
        }
    }
    
    [JsonProperty("gemini_api_key")] private string _geminiApiKey = "";

    [JsonIgnore]
    public string GeminiApiKey
    {
        get => _geminiApiKey;
        set
        {
            if (_geminiApiKey != value)
            {
                _geminiApiKey = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("groq_model")] private string _groqModel = "";

    [JsonIgnore]
    public string GroqModel
    {
        get => _groqModel;
        set
        {
            if (_groqModel != value)
            {
                _groqModel = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("groq_base_url")] private string _groqBaseUrl = "";

    [JsonIgnore]
    public string GroqBaseUrl
    {
        get => _groqBaseUrl;
        set
        {
            if (_groqBaseUrl != value)
            {
                _groqBaseUrl = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("openai_api_key")] private string _openAiApiKey = "";

    [JsonIgnore]
    public string OpenAiApiKey
    {
        get => _openAiApiKey;
        set
        {
            if (_openAiApiKey != value)
            {
                _openAiApiKey = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("openai_model")] private string _openAiModel = "";

    [JsonIgnore]
    public string OpenAiModel
    {
        get => _openAiModel;
        set
        {
            if (_openAiModel != value)
            {
                _openAiModel = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("openai_base_url")] private string _openAiBaseUrl = "";

    [JsonIgnore]
    public string OpenAiBaseUrl
    {
        get => _openAiBaseUrl;
        set
        {
            if (_openAiBaseUrl != value)
            {
                _openAiBaseUrl = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("claude_api_key")] private string _claudeApiKey = "";

    [JsonIgnore]
    public string ClaudeApiKey
    {
        get => _claudeApiKey;
        set
        {
            if (_claudeApiKey != value)
            {
                _claudeApiKey = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("claude_model")] private string _claudeModel = "";

    [JsonIgnore]
    public string ClaudeModel
    {
        get => _claudeModel;
        set
        {
            if (_claudeModel != value)
            {
                _claudeModel = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("claude_base_url")] private string _claudeBaseUrl = "";

    [JsonIgnore]
    public string ClaudeBaseUrl
    {
        get => _claudeBaseUrl;
        set
        {
            if (_claudeBaseUrl != value)
            {
                _claudeBaseUrl = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("deepseek_api_key")] private string _deepSeekApiKey = "";

    [JsonIgnore]
    public string DeepSeekApiKey
    {
        get => _deepSeekApiKey;
        set
        {
            if (_deepSeekApiKey != value)
            {
                _deepSeekApiKey = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("deepseek_model")] private string _deepSeekModel = "";

    [JsonIgnore]
    public string DeepSeekModel
    {
        get => _deepSeekModel;
        set
        {
            if (_deepSeekModel != value)
            {
                _deepSeekModel = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("deepseek_base_url")] private string _deepSeekBaseUrl = "";

    [JsonIgnore]
    public string DeepSeekBaseUrl
    {
        get => _deepSeekBaseUrl;
        set
        {
            if (_deepSeekBaseUrl != value)
            {
                _deepSeekBaseUrl = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("kimi_api_key")] private string _kimiApiKey = "";

    [JsonIgnore]
    public string KimiApiKey
    {
        get => _kimiApiKey;
        set
        {
            if (_kimiApiKey != value)
            {
                _kimiApiKey = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("kimi_model")] private string _kimiModel = "";

    [JsonIgnore]
    public string KimiModel
    {
        get => _kimiModel;
        set
        {
            if (_kimiModel != value)
            {
                _kimiModel = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("kimi_base_url")] private string _kimiBaseUrl = "";

    [JsonIgnore]
    public string KimiBaseUrl
    {
        get => _kimiBaseUrl;
        set
        {
            if (_kimiBaseUrl != value)
            {
                _kimiBaseUrl = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("glm_api_key")] private string _glmApiKey = "";

    [JsonIgnore]
    public string GlmApiKey
    {
        get => _glmApiKey;
        set
        {
            if (_glmApiKey != value)
            {
                _glmApiKey = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("glm_model")] private string _glmModel = "";

    [JsonIgnore]
    public string GlmModel
    {
        get => _glmModel;
        set
        {
            if (_glmModel != value)
            {
                _glmModel = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("glm_base_url")] private string _glmBaseUrl = "";

    [JsonIgnore]
    public string GlmBaseUrl
    {
        get => _glmBaseUrl;
        set
        {
            if (_glmBaseUrl != value)
            {
                _glmBaseUrl = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("custom_providers")] private List<CustomProviderConfig> _customProviders = [];

    [JsonIgnore]
    public List<CustomProviderConfig> CustomProviders
    {
        get => _customProviders;
        set
        {
            _customProviders = value ?? [];
            OnPropertyChanged();
        }
    }

    /// <summary>
    /// Id of the custom provider that is used when <see cref="Translator"/> is a custom index.
    /// Keeps the selection stable when the list is reordered.
    /// </summary>
    [JsonProperty("custom_provider_id")] private string _customProviderId = "";

    [JsonIgnore]
    public string CustomProviderId
    {
        get => _customProviderId;
        set
        {
            if (_customProviderId != value)
            {
                _customProviderId = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("disable_thinking")] private bool _disableThinking = true;

    [JsonIgnore]
    public bool DisableThinking
    {
        get => _disableThinking;
        set
        {
            if (_disableThinking != value)
            {
                _disableThinking = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("ai_semantic_correction")] private bool _aiSemanticCorrection = false;

    [JsonIgnore]
    public bool AiSemanticCorrection
    {
        get => _aiSemanticCorrection;
        set
        {
            if (_aiSemanticCorrection != value)
            {
                _aiSemanticCorrection = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("ai_semantic_correction_provider")] private string _aiSemanticCorrectionProvider = "auto";

    [JsonIgnore]
    public string AiSemanticCorrectionProvider
    {
        get => _aiSemanticCorrectionProvider;
        set
        {
            if (_aiSemanticCorrectionProvider != value)
            {
                _aiSemanticCorrectionProvider = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("ai_semantic_correction_prompt")] private string _aiSemanticCorrectionPrompt = "";

    [JsonIgnore]
    public string AiSemanticCorrectionPrompt
    {
        get => _aiSemanticCorrectionPrompt;
        set
        {
            if (_aiSemanticCorrectionPrompt != value)
            {
                _aiSemanticCorrectionPrompt = value;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("proxies", ObjectCreationHandling = ObjectCreationHandling.Replace)] private List<ProxyConfig> _proxies = [];

    [JsonIgnore]
    public List<ProxyConfig> Proxies
    {
        get => _proxies;
        set
        {
            _proxies = value ?? [];
            OnPropertyChanged();
        }
    }

    [JsonProperty("active_proxy")] private string _activeProxy = "";

    [JsonIgnore]
    public string ActiveProxy
    {
        get => _activeProxy;
        set
        {
            if (_activeProxy != value)
            {
                _activeProxy = value;
                OnPropertyChanged();
            }
        }
    }
    [JsonProperty("glass_opacity")] private int _glassOpacity = 55;

    [JsonIgnore]
    public int GlassOpacity
    {
        get => _glassOpacity;
        set
        {
            int clamped = Math.Clamp(value, 0, 100);
            if (_glassOpacity != clamped)
            {
                _glassOpacity = clamped;
                OnPropertyChanged();
            }
        }
    }

    [JsonProperty("desktop_overlay_enabled")] private bool _desktopOverlayEnabled = true;

    [JsonIgnore]
    public bool DesktopOverlayEnabled
    {
        get => _desktopOverlayEnabled;
        set { if (_desktopOverlayEnabled != value) { _desktopOverlayEnabled = value; OnPropertyChanged(); } }
    }

    /// <summary>0=BottomCenter, 1=BottomLeft, 2=BottomRight, 3=TopCenter, 4=TopLeft, 5=TopRight</summary>
    [JsonProperty("overlay_position")] private int _overlayPosition = 0;

    [JsonIgnore]
    public int OverlayPosition
    {
        get => Math.Clamp(_overlayPosition, 0, 5);
        set
        {
            int clamped = Math.Clamp(value, 0, 5);
            if (_overlayPosition != clamped) { _overlayPosition = clamped; OnPropertyChanged(); }
        }
    }

    [JsonProperty("overlay_scale")] private int _overlayScale = 100;

    [JsonIgnore]
    public int OverlayScale
    {
        get => Math.Clamp(_overlayScale, 75, 150);
        set
        {
            int clamped = Math.Clamp(value, 75, 150);
            if (_overlayScale != clamped) { _overlayScale = clamped; OnPropertyChanged(); }
        }
    }

    [JsonProperty("quick_phrases", ObjectCreationHandling = ObjectCreationHandling.Replace)] private List<string> _quickPhrases =
    [
        "你好！很高兴认识你",
        "稍等我一下，马上回来",
        "不好意思，我听不太清，可以再说一遍吗？",
        "你的虚拟形象真好看！",
        "感谢带路，这个世界好漂亮",
        "拜拜，下次再一起玩！"
    ];

    [JsonIgnore]
    public List<string> QuickPhrases
    {
        get => _quickPhrases ??= [];
        set { _quickPhrases = value ?? []; OnPropertyChanged(); }
    }

    [JsonProperty("custom_glossary", ObjectCreationHandling = ObjectCreationHandling.Replace)] private List<GlossaryEntry> _customGlossary = [];

    [JsonIgnore]
    public List<GlossaryEntry> CustomGlossary
    {
        get => _customGlossary ??= [];
        set { _customGlossary = value ?? []; OnPropertyChanged(); }
    }

    // --- Feature #2: Language / Room Presets ---
    [JsonProperty("language_presets", ObjectCreationHandling = ObjectCreationHandling.Replace)] private List<LanguagePreset> _languagePresets =
    [
        new LanguagePreset { Id = "en-room", Name = "英语房", SourceLanguage = "zh", TargetLanguage = "en", DesktopAutoDetect = false, TtsVoice = "auto" },
        new LanguagePreset { Id = "jp-room", Name = "日语房", SourceLanguage = "zh", TargetLanguage = "ja", DesktopAutoDetect = false, TtsVoice = "auto" },
        new LanguagePreset { Id = "kr-room", Name = "韩语房", SourceLanguage = "zh", TargetLanguage = "ko", DesktopAutoDetect = false, TtsVoice = "auto" },
        new LanguagePreset { Id = "multi-room", Name = "多语混聊", SourceLanguage = "zh", TargetLanguage = "en", DesktopAutoDetect = true, TtsVoice = "auto" }
    ];

    [JsonIgnore]
    public List<LanguagePreset> LanguagePresets
    {
        get => _languagePresets ??= [];
        set { _languagePresets = value ?? []; OnPropertyChanged(); }
    }

    [JsonProperty("active_preset_id")] private string _activePresetId = "";

    [JsonIgnore]
    public string ActivePresetId
    {
        get => _activePresetId ?? "";
        set
        {
            var next = value ?? "";
            if (_activePresetId != next) { _activePresetId = next; OnPropertyChanged(); }
        }
    }

    // --- Feature #4: Global Hotkeys & Push-to-Talk ---
    [JsonProperty("hotkeys")] private HotkeyBindings _hotkeys = new();

    [JsonIgnore]
    public HotkeyBindings Hotkeys
    {
        get => _hotkeys ??= new HotkeyBindings();
        set { _hotkeys = value ?? new HotkeyBindings(); OnPropertyChanged(); }
    }

    // --- Feature #5: Foreign Language TTS -> Virtual Mic & Local Monitor ---
    [JsonProperty("tts_enabled")] private bool _ttsEnabled;

    [JsonIgnore]
    public bool TtsEnabled
    {
        get => _ttsEnabled;
        set { if (_ttsEnabled != value) { _ttsEnabled = value; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_provider")] private string _ttsProvider = "edge";

    [JsonIgnore]
    public string TtsProvider
    {
        get => string.IsNullOrWhiteSpace(_ttsProvider) ? "edge" : _ttsProvider;
        set { var next = string.IsNullOrWhiteSpace(value) ? "edge" : value; if (_ttsProvider != next) { _ttsProvider = next; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_voice")] private string _ttsVoice = "auto";

    [JsonIgnore]
    public string TtsVoice
    {
        get => string.IsNullOrWhiteSpace(_ttsVoice) ? "auto" : _ttsVoice;
        set { var next = string.IsNullOrWhiteSpace(value) ? "auto" : value; if (_ttsVoice != next) { _ttsVoice = next; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_rate")] private int _ttsRate;

    [JsonIgnore]
    public int TtsRate
    {
        get => Math.Clamp(_ttsRate, -50, 50);
        set { int clamped = Math.Clamp(value, -50, 50); if (_ttsRate != clamped) { _ttsRate = clamped; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_volume")] private int _ttsVolume = 100;

    [JsonIgnore]
    public int TtsVolume
    {
        get => Math.Clamp(_ttsVolume, 0, 150);
        set { int clamped = Math.Clamp(value, 0, 150); if (_ttsVolume != clamped) { _ttsVolume = clamped; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_output_device")] private string _ttsOutputDevice = "";

    [JsonIgnore]
    public string TtsOutputDevice
    {
        get => _ttsOutputDevice ?? "";
        set { var next = value ?? ""; if (_ttsOutputDevice != next) { _ttsOutputDevice = next; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_monitor_enabled")] private bool _ttsMonitorEnabled;

    [JsonIgnore]
    public bool TtsMonitorEnabled
    {
        get => _ttsMonitorEnabled;
        set { if (_ttsMonitorEnabled != value) { _ttsMonitorEnabled = value; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_monitor_device")] private string _ttsMonitorDevice = "";

    [JsonIgnore]
    public string TtsMonitorDevice
    {
        get => _ttsMonitorDevice ?? "";
        set { var next = value ?? ""; if (_ttsMonitorDevice != next) { _ttsMonitorDevice = next; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_monitor_volume")] private int _ttsMonitorVolume = 65;

    [JsonIgnore]
    public int TtsMonitorVolume
    {
        get => Math.Clamp(_ttsMonitorVolume, 0, 150);
        set { int clamped = Math.Clamp(value, 0, 150); if (_ttsMonitorVolume != clamped) { _ttsMonitorVolume = clamped; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_openai_model")] private string _ttsOpenAiModel = "tts-1";

    [JsonIgnore]
    public string TtsOpenAiModel
    {
        get => string.IsNullOrWhiteSpace(_ttsOpenAiModel) ? "tts-1" : _ttsOpenAiModel;
        set { var next = string.IsNullOrWhiteSpace(value) ? "tts-1" : value; if (_ttsOpenAiModel != next) { _ttsOpenAiModel = next; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_openai_voice")] private string _ttsOpenAiVoice = "nova";

    [JsonIgnore]
    public string TtsOpenAiVoice
    {
        get => string.IsNullOrWhiteSpace(_ttsOpenAiVoice) ? "nova" : _ttsOpenAiVoice;
        set { var next = string.IsNullOrWhiteSpace(value) ? "nova" : value; if (_ttsOpenAiVoice != next) { _ttsOpenAiVoice = next; OnPropertyChanged(); } }
    }

    /// <summary>0=Off, 1=Passthrough physical mic &amp; mute during TTS, 2=Always mix physical mic with TTS</summary>
    [JsonProperty("tts_passthrough_mode")] private int _ttsPassthroughMode;

    [JsonIgnore]
    public int TtsPassthroughMode
    {
        get => Math.Clamp(_ttsPassthroughMode, 0, 2);
        set { int clamped = Math.Clamp(value, 0, 2); if (_ttsPassthroughMode != clamped) { _ttsPassthroughMode = clamped; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_passthrough_volume")] private int _ttsPassthroughVolume = 100;

    [JsonIgnore]
    public int TtsPassthroughVolume
    {
        get => Math.Clamp(_ttsPassthroughVolume, 0, 150);
        set { int clamped = Math.Clamp(value, 0, 150); if (_ttsPassthroughVolume != clamped) { _ttsPassthroughVolume = clamped; OnPropertyChanged(); } }
    }

    [JsonProperty("tts_auto_open_mic")] private bool _ttsAutoOpenMic;

    [JsonIgnore]
    public bool TtsAutoOpenMic
    {
        get => _ttsAutoOpenMic;
        set { if (_ttsAutoOpenMic != value) { _ttsAutoOpenMic = value; OnPropertyChanged(); } }
    }

    /// <summary>"toggle" (VRChat default click-to-toggle mic) or "hold" (VRChat push-to-talk mode)</summary>
    [JsonProperty("tts_osc_voice_mode")] private string _ttsOscVoiceMode = "toggle";

    [JsonIgnore]
    public string TtsOscVoiceMode
    {
        get => string.IsNullOrWhiteSpace(_ttsOscVoiceMode) ? "toggle" : _ttsOscVoiceMode;
        set { var next = string.IsNullOrWhiteSpace(value) ? "toggle" : value; if (_ttsOscVoiceMode != next) { _ttsOscVoiceMode = next; OnPropertyChanged(); } }
    }

    // --- Feature #8: Chatbox Auto-Split for Long Messages ---
    [JsonProperty("chatbox_auto_split")] private bool _chatboxAutoSplit = true;

    [JsonIgnore]
    public bool ChatboxAutoSplit
    {
        get => _chatboxAutoSplit;
        set { if (_chatboxAutoSplit != value) { _chatboxAutoSplit = value; OnPropertyChanged(); } }
    }

    // --- Feature #10: Desktop Audio Multilingual Auto-Detect ---
    [JsonProperty("desktop_auto_detect")] private bool _desktopAutoDetect;

    [JsonIgnore]
    public bool DesktopAutoDetect
    {
        get => _desktopAutoDetect;
        set { if (_desktopAutoDetect != value) { _desktopAutoDetect = value; OnPropertyChanged(); } }
    }

    // --- Feature #11: Desktop Audio Non-Blocking Auto-Clause Chunking ---
    [JsonProperty("desktop_auto_chunk")] private bool _desktopAutoChunk = true;

    [JsonIgnore]
    public bool DesktopAutoChunk
    {
        get => _desktopAutoChunk;
        set { if (_desktopAutoChunk != value) { _desktopAutoChunk = value; OnPropertyChanged(); } }
    }

    [JsonProperty("desktop_chunk_max_seconds")] private int _desktopChunkMaxSeconds = 6;

    [JsonIgnore]
    public int DesktopChunkMaxSeconds
    {
        get => Math.Clamp(_desktopChunkMaxSeconds, 3, 15);
        set
        {
            int clamped = Math.Clamp(value, 3, 15);
            if (_desktopChunkMaxSeconds != clamped) { _desktopChunkMaxSeconds = clamped; OnPropertyChanged(); }
        }
    }

    // --- v2.8.0 Feature #1: SteamVR Native Controller Toggle Fallback (opt-in) ---
    [JsonProperty("vr_native_controller_toggle")] private bool _vrNativeControllerToggle = false;

    [JsonIgnore]
    public bool VrNativeControllerToggle
    {
        get => _vrNativeControllerToggle;
        set { if (_vrNativeControllerToggle != value) { _vrNativeControllerToggle = value; OnPropertyChanged(); } }
    }

    // --- v2.8.0 Feature #2: VR & PC Overlay Customization ---
    [JsonProperty("overlay_translation_only")] private bool _overlayTranslationOnly;

    [JsonIgnore]
    public bool OverlayTranslationOnly
    {
        get => _overlayTranslationOnly;
        set { if (_overlayTranslationOnly != value) { _overlayTranslationOnly = value; OnPropertyChanged(); } }
    }

    [JsonProperty("overlay_show_lang_tag")] private bool _overlayShowLangTag = true;

    [JsonIgnore]
    public bool OverlayShowLangTag
    {
        get => _overlayShowLangTag;
        set { if (_overlayShowLangTag != value) { _overlayShowLangTag = value; OnPropertyChanged(); } }
    }

    [JsonProperty("vr_overlay_distance")] private int _vrOverlayDistance = 150;

    [JsonIgnore]
    public int VrOverlayDistance
    {
        get => Math.Clamp(_vrOverlayDistance, 80, 250);
        set { int c = Math.Clamp(value, 80, 250); if (_vrOverlayDistance != c) { _vrOverlayDistance = c; OnPropertyChanged(); } }
    }

    [JsonProperty("vr_overlay_vertical")] private int _vrOverlayVertical = -42;

    [JsonIgnore]
    public int VrOverlayVertical
    {
        get => Math.Clamp(_vrOverlayVertical, -80, 60);
        set { int c = Math.Clamp(value, -80, 60); if (_vrOverlayVertical != c) { _vrOverlayVertical = c; OnPropertyChanged(); } }
    }

    [JsonProperty("vr_overlay_horizontal")] private int _vrOverlayHorizontal;

    [JsonIgnore]
    public int VrOverlayHorizontal
    {
        get => Math.Clamp(_vrOverlayHorizontal, -60, 60);
        set { int c = Math.Clamp(value, -60, 60); if (_vrOverlayHorizontal != c) { _vrOverlayHorizontal = c; OnPropertyChanged(); } }
    }

    [JsonProperty("vr_overlay_width")] private int _vrOverlayWidth = 68;

    [JsonIgnore]
    public int VrOverlayWidth
    {
        get => Math.Clamp(_vrOverlayWidth, 35, 120);
        set { int c = Math.Clamp(value, 35, 120); if (_vrOverlayWidth != c) { _vrOverlayWidth = c; OnPropertyChanged(); } }
    }

    // --- v2.8.0 Feature #3: Mic Noise Gate & STT Hallucination Filter ---
    [JsonProperty("mic_noise_gate")] private int _micNoiseGate = 22;

    [JsonIgnore]
    public int MicNoiseGate
    {
        get => Math.Clamp(_micNoiseGate, 0, 100);
        set { int c = Math.Clamp(value, 0, 100); if (_micNoiseGate != c) { _micNoiseGate = c; OnPropertyChanged(); } }
    }

    [JsonProperty("filter_stt_hallucinations")] private bool _filterSttHallucinations = true;

    [JsonIgnore]
    public bool FilterSttHallucinations
    {
        get => _filterSttHallucinations;
        set { if (_filterSttHallucinations != value) { _filterSttHallucinations = value; OnPropertyChanged(); } }
    }

    // --- v2.8.0 Feature #4: LLM Context Memory & Tone Presets ---
    [JsonProperty("translation_context_turns")] private int _translationContextTurns = 3;

    [JsonIgnore]
    public int TranslationContextTurns
    {
        get => Math.Clamp(_translationContextTurns, 0, 6);
        set { int c = Math.Clamp(value, 0, 6); if (_translationContextTurns != c) { _translationContextTurns = c; OnPropertyChanged(); } }
    }

    [JsonProperty("translation_tone")] private string _translationTone = "natural";

    [JsonIgnore]
    public string TranslationTone
    {
        get => _translationTone is "polite" or "concise" or "cute" ? _translationTone : "natural";
        set
        {
            var next = value is "polite" or "concise" or "cute" ? value : "natural";
            if (_translationTone != next) { _translationTone = next; OnPropertyChanged(); }
        }
    }

    // --- v2.8.0 Feature #5: TTS Echo Guard ---
    [JsonProperty("tts_echo_guard")] private bool _ttsEchoGuard = true;

    [JsonIgnore]
    public bool TtsEchoGuard
    {
        get => _ttsEchoGuard;
        set { if (_ttsEchoGuard != value) { _ttsEchoGuard = value; OnPropertyChanged(); } }
    }

    // --- Additional Speech Recognition (STT) Providers ---
    [JsonProperty("groq_stt_model")] private string _groqSttModel = "whisper-large-v3-turbo";

    [JsonIgnore]
    public string GroqSttModel
    {
        get => string.IsNullOrWhiteSpace(_groqSttModel) ? "whisper-large-v3-turbo" : _groqSttModel;
        set { var next = string.IsNullOrWhiteSpace(value) ? "whisper-large-v3-turbo" : value; if (_groqSttModel != next) { _groqSttModel = next; OnPropertyChanged(); } }
    }

    [JsonProperty("openai_stt_model")] private string _openaiSttModel = "gpt-4o-mini-transcribe";

    [JsonIgnore]
    public string OpenaiSttModel
    {
        get => string.IsNullOrWhiteSpace(_openaiSttModel) ? "gpt-4o-mini-transcribe" : _openaiSttModel;
        set { var next = string.IsNullOrWhiteSpace(value) ? "gpt-4o-mini-transcribe" : value; if (_openaiSttModel != next) { _openaiSttModel = next; OnPropertyChanged(); } }
    }

    [JsonProperty("siliconflow_api_key")] private string _siliconflowApiKey = "";

    [JsonIgnore]
    public string SiliconflowApiKey
    {
        get => _siliconflowApiKey ?? "";
        set { var next = value ?? ""; if (_siliconflowApiKey != next) { _siliconflowApiKey = next; OnPropertyChanged(); } }
    }

    [JsonProperty("siliconflow_base_url")] private string _siliconflowBaseUrl = "https://api.siliconflow.cn/v1";

    [JsonIgnore]
    public string SiliconflowBaseUrl
    {
        get => string.IsNullOrWhiteSpace(_siliconflowBaseUrl) ? "https://api.siliconflow.cn/v1" : _siliconflowBaseUrl;
        set { var next = string.IsNullOrWhiteSpace(value) ? "https://api.siliconflow.cn/v1" : value; if (_siliconflowBaseUrl != next) { _siliconflowBaseUrl = next; OnPropertyChanged(); } }
    }

    [JsonProperty("siliconflow_stt_model")] private string _siliconflowSttModel = "FunAudioLLM/SenseVoiceSmall";

    [JsonIgnore]
    public string SiliconflowSttModel
    {
        get => string.IsNullOrWhiteSpace(_siliconflowSttModel) ? "FunAudioLLM/SenseVoiceSmall" : _siliconflowSttModel;
        set { var next = string.IsNullOrWhiteSpace(value) ? "FunAudioLLM/SenseVoiceSmall" : value; if (_siliconflowSttModel != next) { _siliconflowSttModel = next; OnPropertyChanged(); } }
    }

    [JsonProperty("glm_stt_model")] private string _glmSttModel = "glm-asr";

    [JsonIgnore]
    public string GlmSttModel
    {
        get => string.IsNullOrWhiteSpace(_glmSttModel) ? "glm-asr" : _glmSttModel;
        set { var next = string.IsNullOrWhiteSpace(value) ? "glm-asr" : value; if (_glmSttModel != next) { _glmSttModel = next; OnPropertyChanged(); } }
    }

    [JsonProperty("custom_stt_base_url")] private string _customSttBaseUrl = "http://127.0.0.1:8000/v1";

    [JsonIgnore]
    public string CustomSttBaseUrl
    {
        get => _customSttBaseUrl ?? "";
        set { var next = value ?? ""; if (_customSttBaseUrl != next) { _customSttBaseUrl = next; OnPropertyChanged(); } }
    }

    [JsonProperty("custom_stt_api_key")] private string _customSttApiKey = "";

    [JsonIgnore]
    public string CustomSttApiKey
    {
        get => _customSttApiKey ?? "";
        set { var next = value ?? ""; if (_customSttApiKey != next) { _customSttApiKey = next; OnPropertyChanged(); } }
    }

    [JsonProperty("custom_stt_model")] private string _customSttModel = "whisper-1";

    [JsonIgnore]
    public string CustomSttModel
    {
        get => string.IsNullOrWhiteSpace(_customSttModel) ? "whisper-1" : _customSttModel;
        set { var next = string.IsNullOrWhiteSpace(value) ? "whisper-1" : value; if (_customSttModel != next) { _customSttModel = next; OnPropertyChanged(); } }
    }

    // --- Tray, Startup & VR Hands-Free Control (quiet everyday defaults; opt-in) ---
    [JsonProperty("auto_start_listening")] private bool _autoStartListening = false;

    [JsonIgnore]
    public bool AutoStartListening
    {
        get => _autoStartListening;
        set { if (_autoStartListening != value) { _autoStartListening = value; OnPropertyChanged(); } }
    }

    [JsonProperty("defaults_v281_migrated")] private bool _defaultsV281Migrated = false;

    [JsonIgnore]
    public bool DefaultsV281Migrated
    {
        get => _defaultsV281Migrated;
        set { if (_defaultsV281Migrated != value) { _defaultsV281Migrated = value; OnPropertyChanged(); } }
    }

    [JsonProperty("launch_on_startup")] private bool _launchOnStartup;

    [JsonIgnore]
    public bool LaunchOnStartup
    {
        get => _launchOnStartup;
        set { if (_launchOnStartup != value) { _launchOnStartup = value; OnPropertyChanged(); } }
    }

    [JsonProperty("minimize_to_tray_on_close")] private bool _minimizeToTrayOnClose = false;

    [JsonIgnore]
    public bool MinimizeToTrayOnClose
    {
        get => _minimizeToTrayOnClose;
        set { if (_minimizeToTrayOnClose != value) { _minimizeToTrayOnClose = value; OnPropertyChanged(); } }
    }

    [JsonProperty("vr_mute_double_tap_toggle")] private bool _vrMuteDoubleTapToggle = false;

    [JsonIgnore]
    public bool VrMuteDoubleTapToggle
    {
        get => _vrMuteDoubleTapToggle;
        set { if (_vrMuteDoubleTapToggle != value) { _vrMuteDoubleTapToggle = value; OnPropertyChanged(); } }
    }

    [JsonProperty("vr_voice_commands_enabled")] private bool _vrVoiceCommandsEnabled = false;

    [JsonIgnore]
    public bool VrVoiceCommandsEnabled
    {
        get => _vrVoiceCommandsEnabled;
        set { if (_vrVoiceCommandsEnabled != value) { _vrVoiceCommandsEnabled = value; OnPropertyChanged(); } }
    }

    [JsonProperty("vr_feedback_chime_enabled")] private bool _vrFeedbackChimeEnabled = true;

    [JsonIgnore]
    public bool VrFeedbackChimeEnabled
    {
        get => _vrFeedbackChimeEnabled;
        set { if (_vrFeedbackChimeEnabled != value) { _vrFeedbackChimeEnabled = value; OnPropertyChanged(); } }
    }

    // Window material mode: "solid" (default, Win10 & Win11 safe), "mica" (Win11 22H2+), "acrylic" (Win11 22H2+)
    [JsonProperty("window_backdrop")] private string _windowBackdrop = "solid";

    [JsonIgnore]
    public string WindowBackdrop
    {
        get => _windowBackdrop is "mica" or "acrylic" ? _windowBackdrop : "solid";
        set
        {
            var next = value is "mica" or "acrylic" ? value : "solid";
            if (_windowBackdrop != next) { _windowBackdrop = next; OnPropertyChanged(); }
        }
    }

    // --- v2.9.0: ChatGPT Subscription OAuth Translator (Codex Responses + Reasoning Effort + 2x Fast Mode + Quota) ---
    [JsonProperty("chatgpt_sub_access_token")] private string _chatGptSubAccessToken = "";

    [JsonIgnore]
    public string ChatGptSubAccessToken
    {
        get => _chatGptSubAccessToken ?? "";
        set { var next = value ?? ""; if (_chatGptSubAccessToken != next) { _chatGptSubAccessToken = next; OnPropertyChanged(); } }
    }

    [JsonProperty("chatgpt_sub_refresh_token")] private string _chatGptSubRefreshToken = "";

    [JsonIgnore]
    public string ChatGptSubRefreshToken
    {
        get => _chatGptSubRefreshToken ?? "";
        set { var next = value ?? ""; if (_chatGptSubRefreshToken != next) { _chatGptSubRefreshToken = next; OnPropertyChanged(); } }
    }

    [JsonProperty("chatgpt_sub_account_id")] private string _chatGptSubAccountId = "";

    [JsonIgnore]
    public string ChatGptSubAccountId
    {
        get => _chatGptSubAccountId ?? "";
        set { var next = value ?? ""; if (_chatGptSubAccountId != next) { _chatGptSubAccountId = next; OnPropertyChanged(); } }
    }

    [JsonProperty("chatgpt_sub_email")] private string _chatGptSubEmail = "";

    [JsonIgnore]
    public string ChatGptSubEmail
    {
        get => _chatGptSubEmail ?? "";
        set { var next = value ?? ""; if (_chatGptSubEmail != next) { _chatGptSubEmail = next; OnPropertyChanged(); } }
    }

    [JsonProperty("chatgpt_sub_plan_type")] private string _chatGptSubPlanType = "";

    [JsonIgnore]
    public string ChatGptSubPlanType
    {
        get => _chatGptSubPlanType ?? "";
        set { var next = value ?? ""; if (_chatGptSubPlanType != next) { _chatGptSubPlanType = next; OnPropertyChanged(); } }
    }

    [JsonProperty("chatgpt_sub_expires_at")] private long _chatGptSubExpiresAt;

    [JsonIgnore]
    public long ChatGptSubExpiresAt
    {
        get => _chatGptSubExpiresAt;
        set { if (_chatGptSubExpiresAt != value) { _chatGptSubExpiresAt = value; OnPropertyChanged(); } }
    }

    [JsonProperty("chatgpt_sub_model")] private string _chatGptSubModel = "gpt-6.3-astra";

    [JsonIgnore]
    public string ChatGptSubModel
    {
        get => string.IsNullOrWhiteSpace(_chatGptSubModel) ? "gpt-6.3-astra" : _chatGptSubModel;
        set { var next = string.IsNullOrWhiteSpace(value) ? "gpt-6.3-astra" : value.Trim(); if (_chatGptSubModel != next) { _chatGptSubModel = next; OnPropertyChanged(); } }
    }

    [JsonProperty("chatgpt_sub_reasoning_effort")] private string _chatGptSubReasoningEffort = "low";

    [JsonIgnore]
    public string ChatGptSubReasoningEffort
    {
        get => _chatGptSubReasoningEffort is "none" or "minimal" or "low" or "medium" or "high" or "xhigh" or "max" ? _chatGptSubReasoningEffort : "low";
        set
        {
            var next = value is "none" or "minimal" or "low" or "medium" or "high" or "xhigh" or "max" ? value : "low";
            if (_chatGptSubReasoningEffort != next) { _chatGptSubReasoningEffort = next; OnPropertyChanged(); }
        }
    }

    [JsonProperty("chatgpt_sub_fast_mode")] private bool _chatGptSubFastMode;

    [JsonIgnore]
    public bool ChatGptSubFastMode
    {
        get => _chatGptSubFastMode;
        set { if (_chatGptSubFastMode != value) { _chatGptSubFastMode = value; OnPropertyChanged(); } }
    }

    /// <summary>
    /// Atomically updates ChatGPT subscription OAuth credentials and persists once.
    /// </summary>
    public void SetChatGptSubscriptionAuth(
        string accessToken,
        string refreshToken,
        string accountId,
        string email,
        string planType,
        long expiresAt)
    {
        _chatGptSubAccessToken = accessToken ?? "";
        _chatGptSubRefreshToken = refreshToken ?? "";
        _chatGptSubAccountId = accountId ?? "";
        _chatGptSubEmail = email ?? "";
        _chatGptSubPlanType = planType ?? "";
        _chatGptSubExpiresAt = expiresAt;
        OnPropertyChanged(nameof(ChatGptSubAccessToken));
    }

    public void ClearChatGptSubscriptionAuth() => SetChatGptSubscriptionAuth("", "", "", "", "", 0);

    /// <summary>
    /// Atomically applies a room/language preset and fires a single PropertyChanged notification
    /// so the audio/translation pipelines only restart once.
    /// </summary>
    public void ApplyPreset(LanguagePreset preset)
    {
        _sourceLanguage = string.IsNullOrWhiteSpace(preset.SourceLanguage) ? _sourceLanguage : preset.SourceLanguage;
        _targetLanguage = string.IsNullOrWhiteSpace(preset.TargetLanguage) ? _targetLanguage : preset.TargetLanguage;
        _desktopAutoDetect = preset.DesktopAutoDetect;
        if (!string.IsNullOrWhiteSpace(preset.TtsVoice))
        {
            _ttsVoice = preset.TtsVoice;
        }
        _activePresetId = preset.Id ?? "";
        OnPropertyChanged(nameof(ActivePresetId));
    }

    public event PropertyChangedEventHandler? PropertyChanged;

    protected void OnPropertyChanged([CallerMemberName] string propertyName = null)
    {
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(propertyName));
    }
}

public delegate void OnConfigUpdate();

public static class AppConfig
{
    public static ConfigObject ConfigObject;
    public static event OnConfigUpdate? OnUpdate;
    private static string _currentConfigPath;

    public static string GetAppFolder()
    {
        string basePath = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        string appFolder = Path.Combine(basePath, "Kikitan Translator");
        Directory.CreateDirectory(appFolder);

        return appFolder;
    }

    public static void Load() => Load(Path.Join(GetAppFolder(), "config.json"));

    public static void Load(string configPath)
    {
        if (!Path.Exists(configPath))
        {
            Log.Warning("[CFG]  Specified path is nonexistent (perhaps first launch?). Using the default configuration");

            ConfigObject = new ConfigObject { DefaultsV281Migrated = true };
            ConfigObject.PropertyChanged += OnConfigPropertyChanged;
            _currentConfigPath = configPath;
            
            SaveConfig();

            return;
        }

        try
        {
            var settings = new JsonSerializerSettings
            {
                ObjectCreationHandling = ObjectCreationHandling.Replace
            };
            ConfigObject? cfg = JsonConvert.DeserializeObject<ConfigObject>(File.ReadAllText(configPath), settings);
            if (cfg == null)
            {
                Log.Error("[CFG]  Deserialization result returned null!");

                return;
            }

            bool healed = DeduplicateConfigLists(cfg);
            if (!cfg.DefaultsV281Migrated)
            {
                // One-time upgrade to quieter everyday defaults (user can re-enable any toggle afterwards and it will persist)
                if (cfg.MicNoiseGate == 0) cfg.MicNoiseGate = 22;
                cfg.DisableWhenMuted = true;
                cfg.AutoStartListening = false;
                cfg.VrVoiceCommandsEnabled = false;
                cfg.VrMuteDoubleTapToggle = false;
                cfg.VrNativeControllerToggle = false;
                cfg.MinimizeToTrayOnClose = false;
                cfg.DefaultsV281Migrated = true;
                healed = true;
                Log.Information("[CFG]  Applied one-time v2.8.1 quiet everyday defaults & mic noise gate (22%)");
            }

            ConfigObject = cfg;
            ConfigObject.PropertyChanged += OnConfigPropertyChanged;
            _currentConfigPath = configPath;

            if (healed)
            {
                Log.Information("[CFG]  Saved migrated/healed config.json");
                SaveConfig();
            }

            Log.Information($"[CFG]  Loaded from {configPath}");
        }
        catch (Exception e)
        {
            Log.Error($"[CFG]  Error occured while trying to load the config file!: {e}");

            return;
        }
    }

    private static bool DeduplicateConfigLists(ConfigObject cfg)
    {
        bool changed = false;

        if (cfg.LanguagePresets is { Count: > 1 })
        {
            var seenIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var seenKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var deduped = new List<LanguagePreset>(cfg.LanguagePresets.Count);

            foreach (var p in cfg.LanguagePresets)
            {
                if (p == null) { changed = true; continue; }
                string idKey = (p.Id ?? "").Trim();
                string contentKey = $"{(p.Name ?? "").Trim()}|{(p.SourceLanguage ?? "").Trim()}|{(p.TargetLanguage ?? "").Trim()}|{p.DesktopAutoDetect}";
                if ((!string.IsNullOrEmpty(idKey) && !seenIds.Add(idKey)) || !seenKeys.Add(contentKey))
                {
                    changed = true;
                    continue;
                }
                deduped.Add(p);
            }

            if (changed) cfg.LanguagePresets = deduped;
        }

        if (cfg.QuickPhrases is { Count: > 1 })
        {
            var seenPhrases = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var dedupedPhrases = new List<string>(cfg.QuickPhrases.Count);
            bool phraseChanged = false;
            foreach (var phrase in cfg.QuickPhrases)
            {
                string trimmed = (phrase ?? "").Trim();
                if (string.IsNullOrEmpty(trimmed) || !seenPhrases.Add(trimmed))
                {
                    phraseChanged = true;
                    continue;
                }
                dedupedPhrases.Add(trimmed);
            }
            if (phraseChanged)
            {
                cfg.QuickPhrases = dedupedPhrases;
                changed = true;
            }
        }

        if (cfg.CustomGlossary is { Count: > 1 })
        {
            var seenSources = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var dedupedGlossary = new List<GlossaryEntry>(cfg.CustomGlossary.Count);
            bool glossaryChanged = false;
            foreach (var entry in cfg.CustomGlossary)
            {
                string src = (entry?.Source ?? "").Trim();
                if (entry == null || string.IsNullOrEmpty(src) || !seenSources.Add(src))
                {
                    glossaryChanged = true;
                    continue;
                }
                dedupedGlossary.Add(entry);
            }
            if (glossaryChanged)
            {
                cfg.CustomGlossary = dedupedGlossary;
                changed = true;
            }
        }

        return changed;
    }
    
    public static void SaveConfig() {
        File.WriteAllText(_currentConfigPath, JsonConvert.SerializeObject(ConfigObject, Formatting.Indented));
        
        Log.Verbose($"[CFG]  Saved to {_currentConfigPath}");
    }

    private static void OnConfigPropertyChanged(object sender, PropertyChangedEventArgs e)
    {
        SaveConfig();
        
        OnUpdate?.Invoke();   
    }
}