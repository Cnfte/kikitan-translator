using KikitanTranslator.Base.Outputs;
using KikitanTranslator.Base.Translators;
using KikitanTranslator.Recognizers;
using KikitanTranslator.Utility;
using Serilog;

namespace KikitanTranslator.Base;

public class Kikitan : IDisposable
{
    private IRecognizer _recognizer;
    private ITranslator _translator;
    private IErrorHandler _errorHandler;
    private List<IOutput> _outputs = [];

    private List<string[]> _queue = [];
    private readonly object _queueLock = new object();

    private bool _running;
    private bool _isLoopback;
    
    public event OnRecognizerStatus? OnRecognizerStatusChanged;

    /// <summary>
    /// Optional interceptor for final microphone utterances (e.g. VR voice commands).
    /// Returning true consumes the utterance locally without translating or sending to VRChat/TTS.
    /// </summary>
    public Func<string, bool>? VoiceCommandInterceptor { get; set; }

    public Kikitan(IRecognizer recognizer, ITranslator translator, IErrorHandler errorHandler, bool loopback)
    {
        _recognizer = recognizer;
        _translator = translator;
        _errorHandler = errorHandler;

        recognizer.OnRecognitionReceived += OnRecognition;
        recognizer.OnRecognizerStatusChanged += OnRecognizerStatus;
        
        _isLoopback = loopback;
        
        Log.Information($"[KKTN] Kikitan is starting up: desktop={_isLoopback}, recognizer={_recognizer.GetType().Name}, translator={_translator.GetType().Name}");
    }

    public void AddOutput(IOutput output) => _outputs.Add(output);

    public void Start()
    {
        string startLanguage;
        if (_isLoopback)
        {
            bool supportsAuto = _recognizer is IAutoDetectLanguageRecognizer or Base.Recognizers.Gemini;
            startLanguage = AppConfig.ConfigObject.DesktopAutoDetect && supportsAuto
                ? "auto"
                : AppConfig.ConfigObject.TargetLanguage;
        }
        else
        {
            startLanguage = AppConfig.ConfigObject.SourceLanguage;
        }

        _recognizer.Start(startLanguage, _errorHandler);
        _running = true;
        Log.Information($"[KKTN] Recognizer start result: desktop={_isLoopback}, lang={startLanguage}, status={_recognizer.Status()}");
        
        Task.Run(QueueWorker);
    }

    public void Stop()
    {
        _recognizer.Stop();
        _running = false;
        
        Log.Information("[KKTN] Kikitan has stopped");
    }

    private void OnRecognition(string text, bool final)
    {
        if (final) Log.Debug($"[KKTN] Final recognition received: desktop={_isLoopback}, chars={text.Length}, running={_running}");
        if (AppConfig.ConfigObject.Recognizer == 2)
        {
            foreach (var output in _outputs)
            {
                output.Send(text.Split("|")[0], text.Split("|")[1], final);
            }

            return;
        }
        
        foreach (var output in _outputs)
        {
            output.Send(text, "", false);
        }

        if (!final || text.Length == 0) return;

        try
        {
            var textToProcess = text;
            bool desktopAuto = _isLoopback && AppConfig.ConfigObject.DesktopAutoDetect;
            string? detectedDesktopLang = (_recognizer as IAutoDetectLanguageRecognizer)?.LastDetectedLanguage;

            if (AppConfig.ConfigObject.AiSemanticCorrection)
            {
                try
                {
                    var srcLang = _isLoopback
                        ? (desktopAuto ? (detectedDesktopLang ?? "auto") : AppConfig.ConfigObject.TargetLanguage)
                        : AppConfig.ConfigObject.SourceLanguage;
                    var corrected = AiSemanticCorrector.Correct(text, srcLang, AppConfig.ConfigObject);
                    if (!string.IsNullOrWhiteSpace(corrected) && corrected != text)
                    {
                        Log.Information($"[KKTN] AI Semantic Correction: \"{text}\" -> \"{corrected}\"");
                        textToProcess = corrected;
                    }
                }
                catch (Exception ex)
                {
                    Log.Warning($"[KKTN] AI Semantic Correction skipped: {ex.Message}");
                }
            }

            if (!_isLoopback && AppConfig.ConfigObject.VrVoiceCommandsEnabled && VoiceCommandInterceptor != null)
            {
                if (VoiceCommandInterceptor(textToProcess))
                {
                    Log.Information($"[KKTN] Utterance consumed by VR voice command: \"{textToProcess}\"");
                    return;
                }
            }

            var textForTranslate = _translator is GoogleTranslate ? ApplyGlossaryForNonLlm(textToProcess) : textToProcess;

            var translationTimer = System.Diagnostics.Stopwatch.StartNew();
            Log.Debug($"[KKTN] Translation started: desktop={_isLoopback}, autoDetect={desktopAuto}, detected={detectedDesktopLang ?? "none"}, translator={_translator.GetType().Name}, chars={textForTranslate.Length}, transcriptionOnly={AppConfig.ConfigObject.SpeechToTextOnly}");

            string? translated;
            if (AppConfig.ConfigObject.SpeechToTextOnly)
            {
                translated = "";
            }
            else if (_isLoopback)
            {
                string userNativePrefix = (AppConfig.ConfigObject.SourceLanguage ?? "zh").Split('-')[0].ToLowerInvariant();
                if (desktopAuto && !string.IsNullOrEmpty(detectedDesktopLang) && detectedDesktopLang.Equals(userNativePrefix, StringComparison.OrdinalIgnoreCase))
                {
                    // Speaker is already speaking the user's native language; skip redundant translation
                    translated = textToProcess;
                }
                else
                {
                    string srcForTranslate = desktopAuto ? (detectedDesktopLang ?? "auto") : AppConfig.ConfigObject.TargetLanguage;
                    translated = _translator.Translate(textForTranslate, srcForTranslate, AppConfig.ConfigObject.SourceLanguage);
                }
            }
            else
            {
                translated = _translator.Translate(textForTranslate, AppConfig.ConfigObject.SourceLanguage, AppConfig.ConfigObject.TargetLanguage);
            }
        
            Log.Debug($"[KKTN] Translation completed: desktop={_isLoopback}, elapsedMs={translationTimer.ElapsedMilliseconds}, resultChars={translated?.Length}, hasResult={translated != null}");
            if (translated == null) Log.Warning($"[KKTN] No translation result; final output skipped: desktop={_isLoopback}");
            if (translated != null)
            {
                lock (_queueLock)
                {
                    _queue.Add([textToProcess, translated]);
                    Log.Debug($"[KKTN] Translation queued: desktop={_isLoopback}, depth={_queue.Count}");
                }
            
                foreach (var output in _outputs.Where(v => !v.IsDelayed())) output.Send(textToProcess, translated, true);
            }
        }
        catch (Exception e)
        {
            Log.Error(e, $"[KKTN] Translation/output processing failed: desktop={_isLoopback}");
            
            _errorHandler.OnError($"Error while translating: {e.Message}");
        }
    }

    private static string ApplyGlossaryForNonLlm(string input)
    {
        var glossary = AppConfig.ConfigObject.CustomGlossary;
        if (glossary == null || glossary.Count == 0 || string.IsNullOrEmpty(input)) return input;

        string result = input;
        foreach (var entry in glossary)
        {
            if (string.IsNullOrWhiteSpace(entry.Source) || string.IsNullOrWhiteSpace(entry.Target)) continue;
            result = result.Replace(entry.Source.Trim(), entry.Target.Trim(), StringComparison.OrdinalIgnoreCase);
        }
        return result;
    }

    private void OnRecognizerStatus(RecognizerStatus status) => OnRecognizerStatusChanged?.Invoke(status);

    private async void QueueWorker()
    {
        while (_running)
        {
            if (_queue.Count == 0)
            {
                await Task.Delay(50);
                
                continue;
            }

            var textDelayTime = 0;

            lock (_queueLock)
            {
                var texts = _queue.First();
                _queue.RemoveAt(0);
            
                Log.Debug($"[KKTN] Processing delayed output: desktop={_isLoopback}, remaining={_queue.Count}, sourceChars={texts[0].Length}, translationChars={texts[1].Length}");
            
                foreach (var output in _outputs.Where(v => v.IsDelayed())) output.Send(texts[0], texts[1], true);

                int baseDelay = texts[1].Length * AppConfig.ConfigObject.ChatboxWaitPerCharMs;
                int splitDelay = !_isLoopback && AppConfig.ConfigObject.SendToChatbox
                    ? Chatbox.EstimateDispatchDurationMs(texts[0], texts[1])
                    : baseDelay;
                textDelayTime = Math.Max(baseDelay, splitDelay);
                Log.Verbose($"[KKTN] Waiting {textDelayTime}ms...");
            }
            
            await Task.Delay(textDelayTime);
        }
    }

    public void ManualTranslate(string text) => OnRecognition(text, true);

    public void Dispose()
    {
        _running = false;
        _recognizer.Dispose();
        _translator.Dispose();
    }
}