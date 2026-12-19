using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net.Http;
using System.Text.Json;
using KikitanTranslator.Utility;
using Serilog;

namespace KikitanTranslator.Base.Translators;

/// <summary>
/// Shared plumbing for the HTTP based translators: retries, logging and API-key lookup.
/// Concrete translators only build the request and read the translation out of the response.
/// </summary>
public abstract class HttpTranslatorBase : ITranslator
{
    private const int MaxAttempts = 3;

    /// <summary>
    /// Providers (or single models) that answered "unsupported parameter" when we tried to
    /// switch thinking off. They are remembered so that the failing request is only sent once.
    /// </summary>
    private static readonly ConcurrentDictionary<string, byte> ThinkingOffRejected = new();

    // Rolling short-term conversation memory shared across LLM calls (auto-expires after 10 min idle)
    private static readonly object ContextLock = new();
    private static readonly List<(string Src, string Tgt, DateTime Utc)> RecentContext = [];
    private const int MaxStoredContextTurns = 6;

    protected readonly ApiProviderInfo Provider;

    private readonly HttpClient _httpClient;

    protected HttpTranslatorBase(ApiProviderInfo provider)
    {
        Provider = provider;
        _httpClient = NetworkClientFactory.Create(TimeSpan.FromSeconds(90));
    }

    protected string Tag => Provider.Id.ToUpperInvariant();

    public string? Translate(string text, string source, string target) => TranslateAsync(text, source, target, MaxAttempts).GetAwaiter().GetResult();

    private async Task<string?> TranslateAsync(string text, string source, string target, int attemptsLeft)
    {
        var requestId = Guid.NewGuid().ToString("N");
        var timer = Stopwatch.StartNew();
        var attempt = MaxAttempts - attemptsLeft + 1;

        var apiKey = Provider.ApiKey(AppConfig.ConfigObject);
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            Log.Error($"[{Tag}] No API key configured");

            return null;
        }

        var model = Provider.ResolveModel(AppConfig.ConfigObject);
        if (string.IsNullOrWhiteSpace(model))
        {
            Log.Error($"[{Tag}] No model configured");

            return null;
        }

        // Translation has to be fast, so thinking/reasoning is disabled unless the user
        // explicitly wants it or the model does not support switching it off.
        var disableThinking = AppConfig.ConfigObject.DisableThinking && Provider.CanDisableThinking &&
                              !ThinkingOffRejected.ContainsKey($"{Provider.Id}|{model}");

        try
        {
            using var request = BuildRequest(apiKey, model, text, source, target, disableThinking);

            Log.Debug($"[{Tag}] Translation attempt started: request={requestId}, attempt={attempt}/{MaxAttempts}, model={model}, chars={text.Length}, source={source}, target={target}");

            using var response = await _httpClient.SendAsync(request);
            var body = await response.Content.ReadAsStringAsync();

            Log.Debug($"[{Tag}] Translation response: request={requestId}, attempt={attempt}/{MaxAttempts}, status={(int)response.StatusCode}, elapsedMs={timer.ElapsedMilliseconds}");

            if (!response.IsSuccessStatusCode)
            {
                var status = (int) response.StatusCode;
                Log.Error($"[{Tag}] Translation API error {status}: {Truncate(body)}");

                // Models that do not support the "no thinking" parameter reject the whole
                // request with a 400; remember that and repeat the request without it.
                if (disableThinking && status == 400)
                {
                    ThinkingOffRejected.TryAdd($"{Provider.Id}|{model}", 0);
                    Log.Warning($"[{Tag}] {model} does not accept the parameter that disables thinking; retrying without it");

                    return await TranslateAsync(text, source, target, attemptsLeft);
                }

                if (attemptsLeft > 1)
                {
                    await Task.Delay(1000);

                    return await TranslateAsync(text, source, target, attemptsLeft - 1);
                }

                return null;
            }

            var translated = ParseResponse(body);
            if (translated == null) Log.Error($"[{Tag}] Unable to read the translation out of the response: {Truncate(body)}");
            else RecordContextTurn(text, translated);

            return translated;
        }
        catch (Exception e)
        {
            Log.Error(e, $"[{Tag}] Translation failed: request={requestId}, attempt={attempt}/{MaxAttempts}, elapsedMs={timer.ElapsedMilliseconds}");

            return null;
        }
    }

    protected abstract HttpRequestMessage BuildRequest(string apiKey, string model, string text, string source, string target, bool disableThinking);

    protected abstract string? ParseResponse(string body);

    internal static void RecordSharedContextTurn(string src, string tgt) => RecordContextTurn(src, tgt);

    internal static string BuildSharedPrompt(string source, string target) => BuildPrompt(source, target);

    private static void RecordContextTurn(string src, string tgt)
    {
        if (string.IsNullOrWhiteSpace(src) || string.IsNullOrWhiteSpace(tgt)) return;
        lock (ContextLock)
        {
            RecentContext.Add((src.Trim(), tgt.Trim(), DateTime.UtcNow));
            while (RecentContext.Count > MaxStoredContextTurns) RecentContext.RemoveAt(0);
        }
    }

    protected static string BuildPrompt(string source, string target)
    {
        var effectiveSource = string.IsNullOrWhiteSpace(source) || source.Equals("auto", StringComparison.OrdinalIgnoreCase)
            ? "the auto-detected source language"
            : source;
        var sb = new System.Text.StringBuilder(
            Constants.TRANSLATION_PROMPT.Replace("LANG_SRC", effectiveSource).Replace("LANG_TARGET", target));

        // Tone / speaking style directive
        string toneDirective = AppConfig.ConfigObject.TranslationTone switch
        {
            "polite" => "Style: Polite, courteous, and respectful conversational tone (use appropriate polite/keigo register in Japanese/Korean).",
            "concise" => "Style: Concise, direct, and punchy chat message without filler words.",
            "cute" => "Style: Warm, friendly, lighthearted, and casual social-VR tone.",
            _ => "Style: Natural everyday spoken conversation suitable for VRChat voice chat."
        };
        sb.Append("\n\n").Append(toneDirective);

        // Optional recent conversation context memory (3-5 turns) for pronouns & slang continuity
        int contextTurns = AppConfig.ConfigObject.TranslationContextTurns;
        if (contextTurns > 0)
        {
            List<(string Src, string Tgt)> snapshot;
            lock (ContextLock)
            {
                var cutoff = DateTime.UtcNow.AddMinutes(-10);
                RecentContext.RemoveAll(c => c.Utc < cutoff);
                int skip = Math.Max(0, RecentContext.Count - contextTurns);
                snapshot = RecentContext.Skip(skip).Select(c => (c.Src, c.Tgt)).ToList();
            }

            if (snapshot.Count > 0)
            {
                sb.Append("\n\nRecent conversation context (reference only, do NOT repeat or translate these again):");
                foreach (var (s, t) in snapshot)
                {
                    sb.Append($"\n- \"{Truncate(s, 100)}\" -> \"{Truncate(t, 100)}\"");
                }
            }
        }

        var glossary = AppConfig.ConfigObject.CustomGlossary;
        if (glossary is { Count: > 0 })
        {
            var valid = glossary.Where(g => !string.IsNullOrWhiteSpace(g.Source) && !string.IsNullOrWhiteSpace(g.Target)).Take(40).ToList();
            if (valid.Count > 0)
            {
                sb.Append("\n\nCustom glossary (strictly apply these term mappings when relevant):");
                foreach (var entry in valid)
                {
                    sb.Append($"\n- {entry.Source.Trim()} => {entry.Target.Trim()}");
                }
            }
        }

        return sb.ToString();
    }

    protected static string? ReadText(JsonElement element) => element.ValueKind switch
    {
        JsonValueKind.String => element.GetString(),
        JsonValueKind.Array => string.Join("", element.EnumerateArray().Select(ReadText).Where(v => !string.IsNullOrEmpty(v))),
        _ => null
    };

    private static string Truncate(string value, int max = 500) => value.Length <= max ? value : value[..max] + "...";

    public void Dispose() => _httpClient.Dispose();
}