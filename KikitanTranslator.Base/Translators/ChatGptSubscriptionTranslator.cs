using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using KikitanTranslator.Utility;
using Serilog;

namespace KikitanTranslator.Base.Translators;

/// <summary>
/// Translates via an authorized ChatGPT subscription session using the Codex Responses API
/// (supports selectable models, 5-level reasoning effort slider, 2x priority fast mode, and live quota tracking).
/// </summary>
public sealed class ChatGptSubscriptionTranslator : ITranslator
{
    private const int MaxAttempts = 3;
    private static readonly ConcurrentDictionary<string, byte> EffortNoneRejected = new(StringComparer.OrdinalIgnoreCase);
    private static readonly ConcurrentDictionary<string, byte> FastTierRejected = new(StringComparer.OrdinalIgnoreCase);

    private readonly HttpClient _httpClient = NetworkClientFactory.Create(TimeSpan.FromSeconds(90));

    public string? Translate(string text, string source, string target) =>
        TranslateAsync(text, source, target).GetAwaiter().GetResult();

    private async Task<string?> TranslateAsync(string text, string source, string target)
    {
        if (string.IsNullOrWhiteSpace(text)) return "";

        var cfg = AppConfig.ConfigObject;
        var instructions = HttpTranslatorBase.BuildSharedPrompt(source, target);
        var translated = await ExecuteResponsesAsync(
            _httpClient,
            instructions,
            text,
            cfg.ChatGptSubModel,
            cfg.ChatGptSubReasoningEffort,
            cfg.ChatGptSubFastMode,
            tag: "CHATGPT-SUB");

        if (!string.IsNullOrWhiteSpace(translated))
        {
            HttpTranslatorBase.RecordSharedContextTurn(text, translated);
            ChatGptSubscriptionService.TriggerBackgroundUsageRefresh(60);
        }

        return translated;
    }

    public static async Task<string?> RunOneShotAsync(string instructions, string userText, ConfigObject cfg)
    {
        using var client = NetworkClientFactory.Create(TimeSpan.FromSeconds(12));
        return await ExecuteResponsesAsync(
            client,
            instructions,
            userText,
            cfg.ChatGptSubModel,
            reasoningEffort: "none",
            fastMode: cfg.ChatGptSubFastMode,
            tag: "CHATGPT-SUB-CORRECT");
    }

    private static async Task<string?> ExecuteResponsesAsync(
        HttpClient client,
        string instructions,
        string userText,
        string model,
        string reasoningEffort,
        bool fastMode,
        string tag)
    {
        string effectiveModel = string.IsNullOrWhiteSpace(model) ? "gpt-6.3-astra" : model.Trim();
        string effectiveEffort = reasoningEffort is "none" or "minimal" or "low" or "medium" or "high" or "xhigh" or "max"
            ? reasoningEffort
            : "low";

        // Pre-clamp unsupported effort values using the live Codex model catalog so we never waste a 400 round-trip
        var knownModel = ChatGptSubscriptionService.LastModelCatalog?
            .FirstOrDefault(m => string.Equals(m.Slug, effectiveModel, StringComparison.OrdinalIgnoreCase));
        if (knownModel?.SupportedReasoningLevels is { Count: > 0 } supported &&
            !supported.Contains(effectiveEffort, StringComparer.OrdinalIgnoreCase))
        {
            effectiveEffort = effectiveEffort is "none" or "minimal"
                ? supported[0]
                : effectiveEffort is "max" or "xhigh"
                    ? supported[^1]
                    : (string.IsNullOrWhiteSpace(knownModel.DefaultReasoningLevel) ? supported[0] : knownModel.DefaultReasoningLevel);
        }

        if (effectiveEffort is "none" or "minimal" && EffortNoneRejected.ContainsKey(effectiveModel))
        {
            effectiveEffort = "low";
        }
        bool useFast = fastMode && !FastTierRejected.ContainsKey(effectiveModel);
        bool includeReasoning = true;

        var timer = Stopwatch.StartNew();
        for (int attempt = 1; attempt <= MaxAttempts; attempt++)
        {
            var token = await ChatGptSubscriptionService.EnsureValidAccessTokenAsync(forceRefresh: false);
            if (string.IsNullOrWhiteSpace(token))
            {
                Log.Error($"[{tag}] Not authorized or failed to obtain ChatGPT subscription token");
                return null;
            }

            try
            {
                using var req = BuildRequest(token, effectiveModel, instructions, userText, includeReasoning ? effectiveEffort : null, useFast);
                using var resp = await client.SendAsync(req, HttpCompletionOption.ResponseHeadersRead);

                if (resp.StatusCode == HttpStatusCode.Unauthorized)
                {
                    Log.Warning($"[{tag}] HTTP 401; refreshing ChatGPT OAuth token and retrying");
                    token = await ChatGptSubscriptionService.EnsureValidAccessTokenAsync(forceRefresh: true);
                    if (string.IsNullOrWhiteSpace(token)) return null;
                    continue;
                }

                if (!resp.IsSuccessStatusCode)
                {
                    string errBody = await resp.Content.ReadAsStringAsync();
                    Log.Error($"[{tag}] Responses API error {(int)resp.StatusCode}: {Truncate(errBody)}");

                    if (resp.StatusCode == HttpStatusCode.BadRequest)
                    {
                        if (useFast && errBody.Contains("service_tier", StringComparison.OrdinalIgnoreCase))
                        {
                            FastTierRejected.TryAdd(effectiveModel, 0);
                            useFast = false;
                            Log.Warning($"[{tag}] Model {effectiveModel} rejected service_tier=priority; retrying standard tier");
                            continue;
                        }
                        if (includeReasoning &&
                            (errBody.Contains("reasoning", StringComparison.OrdinalIgnoreCase) ||
                             errBody.Contains("effort", StringComparison.OrdinalIgnoreCase) ||
                             errBody.Contains("supported values", StringComparison.OrdinalIgnoreCase) ||
                             errBody.Contains($"'{effectiveEffort}'", StringComparison.OrdinalIgnoreCase)))
                        {
                            if (effectiveEffort is "none" or "minimal")
                            {
                                EffortNoneRejected.TryAdd(effectiveModel, 0);
                                effectiveEffort = "low";
                            }
                            else if (effectiveEffort == "max")
                            {
                                effectiveEffort = "xhigh";
                            }
                            else
                            {
                                includeReasoning = false;
                            }
                            Log.Warning($"[{tag}] Model {effectiveModel} rejected reasoning effort; retrying with {(includeReasoning ? effectiveEffort : "omitted")}");
                            continue;
                        }
                    }

                    if (resp.StatusCode == HttpStatusCode.TooManyRequests)
                    {
                        ChatGptSubscriptionService.TriggerBackgroundUsageRefresh(5);
                        return null;
                    }

                    if (attempt < MaxAttempts)
                    {
                        await Task.Delay(500);
                        continue;
                    }
                    return null;
                }

                string? parsed = await ParseStreamOrJsonAsync(resp, tag);
                Log.Debug($"[{tag}] Completed: model={effectiveModel}, effort={effectiveEffort}, fast={useFast}, elapsedMs={timer.ElapsedMilliseconds}, resultChars={parsed?.Length ?? 0}");
                return parsed?.Trim();
            }
            catch (Exception ex)
            {
                Log.Error(ex, $"[{tag}] Request exception on attempt {attempt}");
                if (attempt >= MaxAttempts) return null;
            }
        }

        return null;
    }

    private static HttpRequestMessage BuildRequest(
        string accessToken,
        string model,
        string instructions,
        string userText,
        string? reasoningEffort,
        bool fastMode)
    {
        var payload = new Dictionary<string, object>
        {
            ["model"] = model,
            ["instructions"] = instructions,
            ["input"] = new object[]
            {
                new
                {
                    role = "user",
                    content = new object[]
                    {
                        new { type = "input_text", text = userText }
                    }
                }
            },
            ["store"] = false,
            ["stream"] = true,
        };

        if (!string.IsNullOrEmpty(reasoningEffort))
        {
            payload["reasoning"] = new { effort = reasoningEffort };
        }

        if (fastMode)
        {
            payload["service_tier"] = "priority";
        }

        string json = JsonSerializer.Serialize(payload);
        var req = new HttpRequestMessage(HttpMethod.Post, ChatGptSubscriptionService.ResponsesEndpoint);
        ChatGptSubscriptionService.ApplySubscriptionHeaders(req, accessToken);
        req.Headers.TryAddWithoutValidation("Accept", "text/event-stream");
        req.Content = new StringContent(json, Encoding.UTF8, "application/json");
        return req;
    }

    private static async Task<string?> ParseStreamOrJsonAsync(HttpResponseMessage resp, string tag)
    {
        var contentType = resp.Content.Headers.ContentType?.MediaType ?? "";
        if (contentType.Contains("json", StringComparison.OrdinalIgnoreCase))
        {
            string rawJson = await resp.Content.ReadAsStringAsync();
            var fromJson = ExtractOutputTextFromResponseObject(rawJson);
            if (!string.IsNullOrWhiteSpace(fromJson)) return fromJson;
            return ParseSsePayload(rawJson, tag);
        }

        // Codex Responses API frequently omits Content-Type on SSE responses and starts with "event: response.created".
        // Stream line-by-line by default, while also supporting non-SSE single JSON responses as a fallback.
        var deltaBuf = new StringBuilder();
        var rawFallback = new StringBuilder();
        string? doneText = null;
        string? partText = null;
        string? itemText = null;
        string? completedText = null;
        int dataLineCount = 0;

        await using var stream = await resp.Content.ReadAsStreamAsync();
        using var reader = new StreamReader(stream, Encoding.UTF8);

        while (!reader.EndOfStream)
        {
            string? line = await reader.ReadLineAsync();
            if (line == null) break;

            if (rawFallback.Length < 8192)
            {
                rawFallback.Append(line).Append('\n');
            }

            var trimmed = line.Trim();
            if (!trimmed.StartsWith("data:", StringComparison.Ordinal)) continue;

            string data = trimmed[5..].Trim();
            if (data.Length == 0 || data == "[DONE]") continue;

            dataLineCount++;
            ProcessSseJson(data, tag, deltaBuf, ref doneText, ref partText, ref itemText, ref completedText);
        }

        if (deltaBuf.Length > 0) return deltaBuf.ToString();
        if (!string.IsNullOrWhiteSpace(doneText)) return doneText;
        if (!string.IsNullOrWhiteSpace(partText)) return partText;
        if (!string.IsNullOrWhiteSpace(itemText)) return itemText;
        if (!string.IsNullOrWhiteSpace(completedText)) return completedText;

        if (dataLineCount == 0 && rawFallback.Length > 0)
        {
            var rawStr = rawFallback.ToString().Trim();
            if (rawStr.StartsWith("{", StringComparison.Ordinal))
            {
                return ExtractOutputTextFromResponseObject(rawStr);
            }
        }

        Log.Warning($"[{tag}] Empty translation parsed from HTTP {(int)resp.StatusCode} (contentType='{contentType}', dataLines={dataLineCount}): {Truncate(rawFallback.ToString().Trim(), 300)}");
        return null;
    }

    private static string? ParseSsePayload(string raw, string tag)
    {
        var deltaBuf = new StringBuilder();
        string? doneText = null;
        string? partText = null;
        string? itemText = null;
        string? completedText = null;

        foreach (var line in raw.Split('\n'))
        {
            var trimmed = line.Trim();
            if (!trimmed.StartsWith("data:", StringComparison.Ordinal)) continue;
            string data = trimmed[5..].Trim();
            if (data.Length == 0 || data == "[DONE]") continue;
            ProcessSseJson(data, tag, deltaBuf, ref doneText, ref partText, ref itemText, ref completedText);
        }

        if (deltaBuf.Length > 0) return deltaBuf.ToString();
        if (!string.IsNullOrWhiteSpace(doneText)) return doneText;
        if (!string.IsNullOrWhiteSpace(partText)) return partText;
        if (!string.IsNullOrWhiteSpace(itemText)) return itemText;
        return completedText;
    }

    private static void ProcessSseJson(
        string json,
        string tag,
        StringBuilder deltaBuf,
        ref string? doneText,
        ref string? partText,
        ref string? itemText,
        ref string? completedText)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (!root.TryGetProperty("type", out var typeProp) || typeProp.ValueKind != JsonValueKind.String) return;

            string evtType = typeProp.GetString() ?? "";
            if (evtType == "response.output_text.delta")
            {
                if (root.TryGetProperty("delta", out var d) && d.ValueKind == JsonValueKind.String)
                {
                    deltaBuf.Append(d.GetString());
                }
            }
            else if (evtType == "response.output_text.done")
            {
                if (root.TryGetProperty("text", out var t) && t.ValueKind == JsonValueKind.String)
                {
                    doneText = t.GetString();
                }
            }
            else if (evtType == "response.content_part.done" && root.TryGetProperty("part", out var partEl) && partEl.ValueKind == JsonValueKind.Object)
            {
                if (partEl.TryGetProperty("text", out var pt) && pt.ValueKind == JsonValueKind.String)
                {
                    var s = pt.GetString();
                    if (!string.IsNullOrWhiteSpace(s)) partText = s;
                }
            }
            else if (evtType == "response.output_item.done" && root.TryGetProperty("item", out var itemEl) && itemEl.ValueKind == JsonValueKind.Object)
            {
                if (itemEl.TryGetProperty("content", out var content) && content.ValueKind == JsonValueKind.Array)
                {
                    var sb = new StringBuilder();
                    foreach (var p in content.EnumerateArray())
                    {
                        if (p.TryGetProperty("text", out var txt) && txt.ValueKind == JsonValueKind.String)
                        {
                            sb.Append(txt.GetString());
                        }
                    }
                    if (sb.Length > 0) itemText = sb.ToString();
                }
            }
            else if ((evtType == "response.completed" || evtType == "response.done") && root.TryGetProperty("response", out var respEl))
            {
                completedText = ExtractOutputTextFromElement(respEl);
            }
            else if (evtType == "response.failed" || evtType == "error")
            {
                Log.Error($"[{tag}] SSE stream reported {evtType}: {Truncate(json, 350)}");
            }
        }
        catch
        {
            // Ignore malformed SSE lines
        }
    }

    private static string? ExtractOutputTextFromResponseObject(string body)
    {
        try
        {
            using var doc = JsonDocument.Parse(body);
            return ExtractOutputTextFromElement(doc.RootElement);
        }
        catch
        {
            return null;
        }
    }

    private static string? ExtractOutputTextFromElement(JsonElement root)
    {
        if (root.TryGetProperty("output_text", out var ot) && ot.ValueKind == JsonValueKind.String)
        {
            var s = ot.GetString();
            if (!string.IsNullOrWhiteSpace(s)) return s;
        }

        if (!root.TryGetProperty("output", out var output) || output.ValueKind != JsonValueKind.Array)
            return null;

        var sb = new StringBuilder();
        foreach (var item in output.EnumerateArray())
        {
            if (!item.TryGetProperty("content", out var content) || content.ValueKind != JsonValueKind.Array)
                continue;
            foreach (var part in content.EnumerateArray())
            {
                if (part.TryGetProperty("text", out var text) && text.ValueKind == JsonValueKind.String)
                {
                    sb.Append(text.GetString());
                }
            }
        }

        return sb.Length > 0 ? sb.ToString() : null;
    }

    private static string Truncate(string s, int max = 400) => s.Length <= max ? s : s[..max] + "...";

    public void Dispose() => _httpClient.Dispose();
}
