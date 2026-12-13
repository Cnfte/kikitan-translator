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

    // Non-blocking desktop auto-clause chunking state (only used when _isLoopback == true)
    private readonly object _desktopChunkLock = new();
    private readonly SemaphoreSlim _desktopTranslateGate = new(1, 1);
    private string _desktopCommittedPrefix = string.Empty;
    private DateTime _desktopLastChunkUtc = DateTime.MinValue;

    private bool _running;
    private bool _isLoopback;
    
    public event OnRecognizerStatus? OnRecognizerStatusChanged;
    public event Action<long>? OnTranslationLatencyMs;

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

        lock (_desktopChunkLock)
        {
            _desktopCommittedPrefix = string.Empty;
            _desktopLastChunkUtc = DateTime.MinValue;
        }

        _recognizer.Start(startLanguage, _errorHandler);
        _running = true;
        Log.Information($"[KKTN] Recognizer start result: desktop={_isLoopback}, lang={startLanguage}, status={_recognizer.Status()}");
        
        Task.Run(QueueWorker);
    }

    public void Stop()
    {
        lock (_desktopChunkLock)
        {
            _desktopCommittedPrefix = string.Empty;
            _desktopLastChunkUtc = DateTime.MinValue;
        }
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

        // Desktop auto-clause chunking for streaming recognizers (e.g., Bing):
        // slices completed clauses out of long unbroken monologues and translates them
        // asynchronously in the background without pausing or interrupting audio capture/STT.
        if (_isLoopback && AppConfig.ConfigObject.DesktopAutoChunk)
        {
            if (!final)
            {
                if (string.IsNullOrWhiteSpace(text))
                {
                    foreach (var output in _outputs) output.Send("", "", false);
                    return;
                }

                string uncommitted;
                string? readyClause = null;
                lock (_desktopChunkLock)
                {
                    uncommitted = StripCommittedPrefix(text, _desktopCommittedPrefix);
                    if (TryExtractReadyDesktopClause(uncommitted, _desktopLastChunkUtc, out string slice, out string tail))
                    {
                        readyClause = slice;
                        // Advance committed prefix up to the cut point inside the current streaming hypothesis
                        int cutLen = Math.Max(0, text.Length - tail.Length);
                        _desktopCommittedPrefix = text[..cutLen];
                        _desktopLastChunkUtc = DateTime.UtcNow;
                        uncommitted = tail;
                    }
                }

                if (!string.IsNullOrWhiteSpace(readyClause))
                {
                    string clauseToTranslate = readyClause;
                    string? detectedLangSnapshot = (_recognizer as IAutoDetectLanguageRecognizer)?.LastDetectedLanguage;
                    Log.Information($"[KKTN] Desktop auto-clause cut (streaming, non-blocking): chars={clauseToTranslate.Length}");
                    _ = Task.Run(() => ProcessDesktopFinalChunkOrderedAsync(clauseToTranslate, detectedLangSnapshot));
                }

                foreach (var output in _outputs)
                {
                    output.Send(uncommitted, "", false);
                }
                return;
            }
            else
            {
                string finalTail;
                lock (_desktopChunkLock)
                {
                    finalTail = StripCommittedPrefix(text, _desktopCommittedPrefix);
                    _desktopCommittedPrefix = string.Empty;
                    _desktopLastChunkUtc = DateTime.MinValue;
                }

                if (string.IsNullOrWhiteSpace(finalTail) || !HasMeaningfulSpeechContent(finalTail))
                {
                    return;
                }

                string? detectedLangSnapshot = (_recognizer as IAutoDetectLanguageRecognizer)?.LastDetectedLanguage;
                _ = Task.Run(() => ProcessDesktopFinalChunkOrderedAsync(finalTail, detectedLangSnapshot));
                return;
            }
        }
        
        foreach (var output in _outputs)
        {
            output.Send(text, "", false);
        }

        if (!final || text.Length == 0) return;

        ProcessFinalUtterance(text, (_recognizer as IAutoDetectLanguageRecognizer)?.LastDetectedLanguage);
    }

    private async Task ProcessDesktopFinalChunkOrderedAsync(string text, string? detectedDesktopLang)
    {
        await _desktopTranslateGate.WaitAsync().ConfigureAwait(false);
        try
        {
            if (!_running) return;
            ProcessFinalUtterance(text, detectedDesktopLang);
        }
        finally
        {
            _desktopTranslateGate.Release();
        }
    }

    private static string StripCommittedPrefix(string fullText, string committedPrefix)
    {
        if (string.IsNullOrEmpty(committedPrefix) || string.IsNullOrEmpty(fullText))
            return fullText;

        if (fullText.StartsWith(committedPrefix, StringComparison.OrdinalIgnoreCase))
        {
            return fullText[committedPrefix.Length..].TrimStart(' ', ',', '，', '、', ';', '；', '.', '。', '!', '！', '?', '？');
        }

        // Streaming STT occasionally slightly revises casing/punctuation in earlier words;
        // match by normalized alphanumeric/CJK token anchor near the tail of committedPrefix.
        int minCompare = Math.Min(committedPrefix.Length, fullText.Length);
        int anchorLen = Math.Min(12, committedPrefix.Length);
        if (anchorLen >= 4)
        {
            string anchor = committedPrefix[^anchorLen..].Trim();
            if (anchor.Length >= 3)
            {
                int idx = fullText.IndexOf(anchor, Math.Max(0, committedPrefix.Length - 24), StringComparison.OrdinalIgnoreCase);
                if (idx >= 0)
                {
                    int after = idx + anchor.Length;
                    return after < fullText.Length
                        ? fullText[after..].TrimStart(' ', ',', '，', '、', ';', '；', '.', '。', '!', '！', '?', '？')
                        : string.Empty;
                }
            }
        }

        // If the hypothesis shrank significantly (new utterance started without turn end), treat as fresh
        if (fullText.Length + 6 < committedPrefix.Length)
            return fullText;

        return minCompare < fullText.Length
            ? fullText[minCompare..].TrimStart()
            : string.Empty;
    }

    private static bool TryExtractReadyDesktopClause(string text, DateTime lastCommitUtc, out string clause, out string remainder)
    {
        clause = string.Empty;
        remainder = text;
        if (string.IsNullOrWhiteSpace(text)) return false;

        bool isCjk = ContainsCjk(text);
        int minPunctChars = isCjk ? 10 : 22;
        int hardLimitChars = isCjk ? 28 : 60;

        // 1) Prefer strong sentence boundary (. ! ? 。 ！ ？) once minimum length is met
        if (text.Length >= minPunctChars)
        {
            int bestBreak = -1;
            for (int i = text.Length - 1; i >= minPunctChars - 1; i--)
            {
                char c = text[i];
                bool isStrong = c is '。' or '！' or '？' or '!' or '?' or '；' or ';';
                bool isPeriod = c == '.' && (i == text.Length - 1 || char.IsWhiteSpace(text[i + 1]));
                if (isStrong || isPeriod)
                {
                    bestBreak = i + 1;
                    break;
                }
            }

            // Soft clause punctuation (, ， 、) if sentence is getting long (>= 18 CJK / 38 Latin)
            int minCommaChars = isCjk ? 18 : 38;
            if (bestBreak < 0 && text.Length >= minCommaChars)
            {
                for (int i = text.Length - 1; i >= minCommaChars - 1; i--)
                {
                    char c = text[i];
                    if (c is '，' or '、' || (c == ',' && (i == text.Length - 1 || char.IsWhiteSpace(text[i + 1]))))
                    {
                        bestBreak = i + 1;
                        break;
                    }
                }
            }

            if (bestBreak > 0 && bestBreak <= text.Length)
            {
                clause = text[..bestBreak].Trim();
                remainder = text[bestBreak..].TrimStart();
                return HasMeaningfulSpeechContent(clause);
            }
        }

        // 2) No punctuation yet, but continuous monologue exceeded hard ceiling: slice cleanly at word boundary
        if (text.Length >= hardLimitChars && (DateTime.UtcNow - lastCommitUtc).TotalSeconds >= 2.2)
        {
            int cut = hardLimitChars;
            if (!isCjk)
            {
                int spaceIdx = text.LastIndexOf(' ', Math.Min(text.Length - 1, hardLimitChars));
                if (spaceIdx >= hardLimitChars / 2) cut = spaceIdx;
            }

            // Leave a tiny trailing buffer of >= 2 chars when slicing mid-stream so the currently forming word finishes cleanly
            if (cut >= text.Length - 1 && !isCjk && text.Length > hardLimitChars + 4)
            {
                cut = text.LastIndexOf(' ', text.Length - 3);
                if (cut < hardLimitChars / 2) cut = hardLimitChars;
            }

            if (cut > 0 && cut < text.Length)
            {
                clause = text[..cut].Trim();
                remainder = text[cut..].TrimStart();
                return HasMeaningfulSpeechContent(clause);
            }
        }

        return false;
    }

    private static bool ContainsCjk(string s)
    {
        int cjk = 0;
        foreach (char c in s)
        {
            if ((c >= '\u4E00' && c <= '\u9FFF') || (c >= '\u3040' && c <= '\u30FF') || (c >= '\uAC00' && c <= '\uD7AF'))
            {
                if (++cjk >= 3) return true;
            }
        }
        return false;
    }

    private static bool HasMeaningfulSpeechContent(string s)
    {
        foreach (char c in s)
        {
            if (char.IsLetterOrDigit(c)) return true;
        }
        return false;
    }

    private static readonly string[] KnownHallucinationExact =
    [
        "thank you", "thank you.", "thanks.", "thank you for watching", "thank you for watching.",
        "thank you for watching!", "thanks for watching", "thanks for watching.", "thanks for watching!",
        "please subscribe", "please subscribe.", "subscribe to my channel", "like and subscribe",
        "you", "you.", "bye.", "bye", "mbc", "mbc 뉴스", "시청해 주셔서 감사합니다", "시청해주셔서 감사합니다",
        "구독과 좋아요", "ご視聴ありがとうございました", "ご視聴ありがとうございます", "チャンネル登録お願いします",
        "チャンネル登録よろしくお願いします", "お疲れ様でした", "字幕提供", "谢谢观看", "感谢观看", "感谢收看",
        "谢谢收看", "请不吝点赞", "字幕由", "优优独播剧场", "请订阅", "感谢您的观看", "谢谢大家的观看",
        "sous-titres", "amara.org"
    ];

    private static bool IsKnownSttHallucination(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return true;
        string normalized = raw.Trim().ToLowerInvariant();
        if (KnownHallucinationExact.Contains(normalized)) return true;

        if (normalized.Contains("thank you for watching") ||
            normalized.Contains("thanks for watching") ||
            normalized.Contains("subtitles by") ||
            normalized.Contains("amara.org") ||
            normalized.Contains("ご視聴ありがとう") ||
            normalized.Contains("请不吝点赞") ||
            normalized.Contains("优优独播剧场") ||
            normalized.Contains("字幕由") ||
            normalized.Contains("시청해 주셔서 감사"))
        {
            return true;
        }

        return false;
    }

    private void ProcessFinalUtterance(string text, string? detectedDesktopLang)
    {
        try
        {
            var textToProcess = text;
            if (AppConfig.ConfigObject.FilterSttHallucinations && IsKnownSttHallucination(textToProcess))
            {
                Log.Information($"[KKTN] Filtered STT hallucination: desktop={_isLoopback}, text=\"{textToProcess}\"");
                return;
            }
            bool desktopAuto = _isLoopback && AppConfig.ConfigObject.DesktopAutoDetect;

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
            OnTranslationLatencyMs?.Invoke(translationTimer.ElapsedMilliseconds);
            if (translated == null) Log.Warning($"[KKTN] No translation result; final output skipped: desktop={_isLoopback}");
            if (translated != null)
            {
                string displaySource = textToProcess;
                if (_isLoopback && AppConfig.ConfigObject.OverlayShowLangTag && !string.IsNullOrWhiteSpace(detectedDesktopLang))
                {
                    displaySource = $"[{detectedDesktopLang.ToUpperInvariant()}] {textToProcess}";
                }

                lock (_queueLock)
                {
                    _queue.Add([displaySource, translated]);
                    Log.Debug($"[KKTN] Translation queued: desktop={_isLoopback}, depth={_queue.Count}");
                }
            
                foreach (var output in _outputs.Where(v => !v.IsDelayed())) output.Send(displaySource, translated, true);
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
        _desktopTranslateGate.Dispose();
    }
}