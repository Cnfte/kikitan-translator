using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Web;
using Newtonsoft.Json;
using Serilog;

namespace KikitanTranslator.Utility;

public sealed class ChatGptModelInfo
{
    [JsonProperty("slug")] public string Slug { get; set; } = "";
    [JsonProperty("display_name")] public string DisplayName { get; set; } = "";
    [JsonProperty("description")] public string Description { get; set; } = "";
    [JsonProperty("default_reasoning_level")] public string DefaultReasoningLevel { get; set; } = "medium";
    [JsonProperty("supported_reasoning_levels")] public List<string> SupportedReasoningLevels { get; set; } = [];
    [JsonProperty("priority")] public int Priority { get; set; }
}

public sealed class ChatGptUsageSnapshot
{
    [JsonProperty("ok")] public bool Ok { get; set; }
    [JsonProperty("plan_type")] public string PlanType { get; set; } = "";
    [JsonProperty("allowed")] public bool Allowed { get; set; } = true;
    [JsonProperty("limit_reached")] public bool LimitReached { get; set; }
    [JsonProperty("primary_used_percent")] public int? PrimaryUsedPercent { get; set; }
    [JsonProperty("primary_window_seconds")] public int? PrimaryWindowSeconds { get; set; }
    [JsonProperty("primary_reset_at")] public long? PrimaryResetAt { get; set; }
    [JsonProperty("primary_reset_after_seconds")] public int? PrimaryResetAfterSeconds { get; set; }
    [JsonProperty("secondary_used_percent")] public int? SecondaryUsedPercent { get; set; }
    [JsonProperty("secondary_window_seconds")] public int? SecondaryWindowSeconds { get; set; }
    [JsonProperty("secondary_reset_at")] public long? SecondaryResetAt { get; set; }
    [JsonProperty("secondary_reset_after_seconds")] public int? SecondaryResetAfterSeconds { get; set; }
    [JsonProperty("has_credits")] public bool HasCredits { get; set; }
    [JsonProperty("unlimited")] public bool Unlimited { get; set; }
    [JsonProperty("credit_balance")] public string? CreditBalance { get; set; }
    [JsonProperty("updated_at")] public long UpdatedAtUnix { get; set; }
    [JsonProperty("error")] public string? Error { get; set; }
}

public sealed record ChatGptAuthResult(
    bool Ok,
    string? Email = null,
    string? PlanType = null,
    string? AccountId = null,
    List<string>? Models = null,
    List<ChatGptModelInfo>? ModelCatalog = null,
    ChatGptUsageSnapshot? Usage = null,
    string? Error = null);

/// <summary>
/// Manages ChatGPT subscription OAuth 2.0 PKCE login, automatic token refresh,
/// local Codex CLI credential import, live model catalog retrieval, and quota usage polling.
/// </summary>
public static class ChatGptSubscriptionService
{
    public const string ClientId = "app_EMoamEEZ73f0CkXaXp7hrann";
    public const string RedirectUri = "http://localhost:1455/auth/callback";
    public const string AuthorizeEndpoint = "https://auth.openai.com/oauth/authorize";
    public const string TokenEndpoint = "https://auth.openai.com/oauth/token";
    public const string ResponsesEndpoint = "https://chatgpt.com/backend-api/codex/responses";
    public const string ClientVersion = "0.179.0";
    public const string ModelsBaseEndpoint = "https://chatgpt.com/backend-api/codex/models";
    public const string UsageEndpoint = "https://chatgpt.com/backend-api/wham/usage";
    public const string Originator = "codex_cli_rs";

    public static readonly ChatGptModelInfo[] FallbackModelCatalog =
    [
        new() { Slug = "gpt-6.3-astra", DisplayName = "GPT-6.3 Astra", DefaultReasoningLevel = "medium", SupportedReasoningLevels = ["low", "medium", "high", "xhigh"], Priority = 0 },
        new() { Slug = "gpt-6.2-astra", DisplayName = "GPT-6.2 Astra", DefaultReasoningLevel = "medium", SupportedReasoningLevels = ["low", "medium", "high", "xhigh"], Priority = 1 },
        new() { Slug = "gpt-6.2-sol", DisplayName = "GPT-6.2 Sol", DefaultReasoningLevel = "medium", SupportedReasoningLevels = ["low", "medium", "high", "xhigh"], Priority = 2 },
        new() { Slug = "gpt-6.1-terra", DisplayName = "GPT-6.1 Terra", DefaultReasoningLevel = "low", SupportedReasoningLevels = ["low", "medium", "high"], Priority = 3 },
        new() { Slug = "gpt-6.1-sol", DisplayName = "GPT-6.1 Sol", DefaultReasoningLevel = "medium", SupportedReasoningLevels = ["low", "medium", "high"], Priority = 4 },
        new() { Slug = "gpt-6-astra", DisplayName = "GPT-6 Astra", DefaultReasoningLevel = "medium", SupportedReasoningLevels = ["low", "medium", "high", "xhigh"], Priority = 5 },
        new() { Slug = "gpt-6-sol", DisplayName = "GPT-6 Sol", DefaultReasoningLevel = "medium", SupportedReasoningLevels = ["low", "medium", "high"], Priority = 6 },
        new() { Slug = "gpt-6-luna", DisplayName = "GPT-6 Luna", DefaultReasoningLevel = "low", SupportedReasoningLevels = ["none", "low", "medium", "high"], Priority = 7 },
        new() { Slug = "gpt-5.6-luna", DisplayName = "GPT-5.6 Luna", DefaultReasoningLevel = "low", SupportedReasoningLevels = ["none", "low", "medium", "high"], Priority = 8 },
    ];

    public static readonly string[] FallbackModels = FallbackModelCatalog.Select(m => m.Slug).ToArray();

    private static readonly string[] HiddenSlugFragments =
    [
        "auto-review",
        "review",
        "moderation",
        "embedding",
        "whisper",
        "tts",
        "transcribe",
        "dall-e",
        "realtime"
    ];

    private static readonly SemaphoreSlim RefreshLock = new(1, 1);
    private static readonly object LoginLock = new();
    private static CancellationTokenSource? _activeLoginCts;
    private static HttpListener? _activeListener;

    private static long _lastUsageFetchTick;
    private static ChatGptUsageSnapshot? _lastUsage;
    private static List<ChatGptModelInfo>? _lastModelCatalog;

    public static event Action<ChatGptUsageSnapshot>? OnUsageUpdated;
    public static event Action<List<ChatGptModelInfo>>? OnModelsUpdated;

    public static ChatGptUsageSnapshot? LastUsage => _lastUsage;
    public static List<ChatGptModelInfo>? LastModelCatalog => _lastModelCatalog;

    public static bool IsAuthorized(ConfigObject? cfg = null)
    {
        cfg ??= AppConfig.ConfigObject;
        return cfg != null &&
               (!string.IsNullOrWhiteSpace(cfg.ChatGptSubAccessToken) ||
                !string.IsNullOrWhiteSpace(cfg.ChatGptSubRefreshToken));
    }

    public static void CancelPendingLogin()
    {
        lock (LoginLock)
        {
            try { _activeLoginCts?.Cancel(); } catch { }
            try { _activeListener?.Stop(); _activeListener?.Close(); } catch { }
            _activeLoginCts = null;
            _activeListener = null;
        }
    }

    public static void Logout()
    {
        CancelPendingLogin();
        _lastUsage = null;
        _lastModelCatalog = null;
        _lastUsageFetchTick = 0;
        AppConfig.ConfigObject.ClearChatGptSubscriptionAuth();
        Log.Information("[CHATGPT-SUB] Logged out and cleared stored OAuth credentials");
    }

    public static async Task<ChatGptAuthResult> LoginWithBrowserAsync(CancellationToken externalCt = default)
    {
        CancelPendingLogin();

        var cts = CancellationTokenSource.CreateLinkedTokenSource(externalCt);
        cts.CancelAfter(TimeSpan.FromMinutes(3));

        HttpListener listener;
        try
        {
            listener = new HttpListener();
            listener.Prefixes.Add("http://localhost:1455/auth/callback/");
            listener.Start();
        }
        catch (Exception ex)
        {
            Log.Error(ex, "[CHATGPT-SUB] Failed to bind local OAuth callback port 1455");
            return new ChatGptAuthResult(false, Error: $"无法监听本地回调端口 1455（可能被 Codex CLI 或其他程序占用）：{ex.Message}");
        }

        lock (LoginLock)
        {
            _activeLoginCts = cts;
            _activeListener = listener;
        }

        try
        {
            string verifier = GenerateRandomUrlSafe(64);
            string challenge = ComputeS256Challenge(verifier);
            string state = GenerateRandomUrlSafe(32);

            string authUrl =
                $"{AuthorizeEndpoint}" +
                $"?response_type=code" +
                $"&client_id={Uri.EscapeDataString(ClientId)}" +
                $"&redirect_uri={Uri.EscapeDataString(RedirectUri)}" +
                $"&scope={Uri.EscapeDataString("openid profile email offline_access")}" +
                $"&code_challenge={Uri.EscapeDataString(challenge)}" +
                $"&code_challenge_method=S256" +
                $"&state={Uri.EscapeDataString(state)}" +
                $"&id_token_add_organizations=true" +
                $"&codex_cli_simplified_flow=true" +
                $"&originator={Uri.EscapeDataString(Originator)}";

            Log.Information("[CHATGPT-SUB] Launching browser for ChatGPT OAuth PKCE login");
            Process.Start(new ProcessStartInfo(authUrl) { UseShellExecute = true });

            string? authCode = null;
            while (!cts.Token.IsCancellationRequested)
            {
                var ctxTask = listener.GetContextAsync();
                var completed = await Task.WhenAny(ctxTask, Task.Delay(Timeout.Infinite, cts.Token));
                if (completed != ctxTask)
                {
                    return new ChatGptAuthResult(false, Error: "授权已超时或已取消，请重新点击「授权登录 ChatGPT」。");
                }

                var ctx = await ctxTask;
                var query = HttpUtility.ParseQueryString(ctx.Request.Url?.Query ?? "");
                string? err = query["error"];
                string? errDesc = query["error_description"];
                string? returnedState = query["state"];
                string? code = query["code"];

                if (!string.IsNullOrEmpty(err))
                {
                    await WriteCallbackHtmlAsync(ctx.Response, false, $"授权失败：{errDesc ?? err}");
                    return new ChatGptAuthResult(false, Error: $"ChatGPT 拒绝授权：{errDesc ?? err}");
                }

                if (string.IsNullOrWhiteSpace(code) || !string.Equals(returnedState, state, StringComparison.Ordinal))
                {
                    await WriteCallbackHtmlAsync(ctx.Response, false, "授权状态校验失败，请回到 Kikitan 重试。");
                    continue;
                }

                authCode = code;
                await WriteCallbackHtmlAsync(ctx.Response, true, "ChatGPT 订阅授权成功！你可以关闭此浏览器标签页并返回 Kikitan Translator。");
                break;
            }

            if (string.IsNullOrWhiteSpace(authCode))
            {
                return new ChatGptAuthResult(false, Error: "未获取到授权码，请重试。");
            }

            var exchange = await ExchangeAuthorizationCodeAsync(authCode, verifier, cts.Token);
            if (!exchange.Ok) return exchange;

            var catalog = await FetchModelCatalogAsync(cts.Token);
            var usage = await FetchUsageAsync(force: true, cts.Token);
            var cfg = AppConfig.ConfigObject;
            if (catalog.Count > 0 && !catalog.Any(m => string.Equals(m.Slug, cfg.ChatGptSubModel, StringComparison.OrdinalIgnoreCase)))
            {
                cfg.ChatGptSubModel = catalog[0].Slug;
            }

            return new ChatGptAuthResult(
                Ok: true,
                Email: cfg.ChatGptSubEmail,
                PlanType: cfg.ChatGptSubPlanType,
                AccountId: cfg.ChatGptSubAccountId,
                Models: catalog.Select(m => m.Slug).ToList(),
                ModelCatalog: catalog,
                Usage: usage);
        }
        catch (OperationCanceledException)
        {
            return new ChatGptAuthResult(false, Error: "授权已取消或超时。");
        }
        catch (Exception ex)
        {
            Log.Error(ex, "[CHATGPT-SUB] OAuth login failed");
            return new ChatGptAuthResult(false, Error: $"授权过程出错：{ex.Message}");
        }
        finally
        {
            lock (LoginLock)
            {
                if (ReferenceEquals(_activeListener, listener)) _activeListener = null;
                if (ReferenceEquals(_activeLoginCts, cts)) _activeLoginCts = null;
            }
            try { listener.Stop(); listener.Close(); } catch { }
            try { cts.Dispose(); } catch { }
        }
    }

    public static async Task<ChatGptAuthResult> ImportLocalCodexAuthAsync(CancellationToken ct = default)
    {
        try
        {
            string codexHome = Environment.GetEnvironmentVariable("CODEX_HOME") ?? "";
            string authPath = !string.IsNullOrWhiteSpace(codexHome)
                ? Path.Combine(codexHome, "auth.json")
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".codex", "auth.json");

            if (!File.Exists(authPath))
            {
                return new ChatGptAuthResult(false, Error: $"未找到本地 Codex 凭据文件（{authPath}），请直接使用浏览器一键授权登录。");
            }

            string raw = await File.ReadAllTextAsync(authPath, ct);
            using var doc = JsonDocument.Parse(raw);
            var root = doc.RootElement;

            JsonElement tokenRoot = root.TryGetProperty("tokens", out var t) && t.ValueKind == JsonValueKind.Object ? t : root;
            string access = ReadJsonString(tokenRoot, "access_token");
            string refresh = ReadJsonString(tokenRoot, "refresh_token");
            string idToken = ReadJsonString(tokenRoot, "id_token");
            string accountId = ReadJsonString(tokenRoot, "account_id");

            if (string.IsNullOrWhiteSpace(access) && string.IsNullOrWhiteSpace(refresh))
            {
                return new ChatGptAuthResult(false, Error: "本地 Codex auth.json 中不包含 ChatGPT OAuth 凭据（可能是 API Key 登录模式）。");
            }

            ApplyTokensToConfig(access, refresh, idToken, accountId, expiresInSeconds: 0);

            var valid = await EnsureValidAccessTokenAsync(forceRefresh: string.IsNullOrWhiteSpace(access), ct);
            if (string.IsNullOrWhiteSpace(valid))
            {
                return new ChatGptAuthResult(false, Error: "本地 Codex 凭据已失效且刷新失败，请点击「授权登录 ChatGPT」重新登录。");
            }

            var catalog = await FetchModelCatalogAsync(ct);
            var usage = await FetchUsageAsync(force: true, ct);
            var cfg = AppConfig.ConfigObject;
            if (catalog.Count > 0 && !catalog.Any(m => string.Equals(m.Slug, cfg.ChatGptSubModel, StringComparison.OrdinalIgnoreCase)))
            {
                cfg.ChatGptSubModel = catalog[0].Slug;
            }

            Log.Information($"[CHATGPT-SUB] Imported local Codex auth for {MaskEmail(cfg.ChatGptSubEmail)} ({cfg.ChatGptSubPlanType})");

            return new ChatGptAuthResult(
                Ok: true,
                Email: cfg.ChatGptSubEmail,
                PlanType: cfg.ChatGptSubPlanType,
                AccountId: cfg.ChatGptSubAccountId,
                Models: catalog.Select(m => m.Slug).ToList(),
                ModelCatalog: catalog,
                Usage: usage);
        }
        catch (Exception ex)
        {
            Log.Error(ex, "[CHATGPT-SUB] Failed to import local Codex auth.json");
            return new ChatGptAuthResult(false, Error: $"导入本地 Codex 授权失败：{ex.Message}");
        }
    }

    public static async Task<string?> EnsureValidAccessTokenAsync(bool forceRefresh = false, CancellationToken ct = default)
    {
        var cfg = AppConfig.ConfigObject;
        long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        if (!forceRefresh &&
            !string.IsNullOrWhiteSpace(cfg.ChatGptSubAccessToken) &&
            (cfg.ChatGptSubExpiresAt == 0 || cfg.ChatGptSubExpiresAt - now > 300))
        {
            return cfg.ChatGptSubAccessToken;
        }

        await RefreshLock.WaitAsync(ct);
        try
        {
            cfg = AppConfig.ConfigObject;
            now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            if (!forceRefresh &&
                !string.IsNullOrWhiteSpace(cfg.ChatGptSubAccessToken) &&
                (cfg.ChatGptSubExpiresAt == 0 || cfg.ChatGptSubExpiresAt - now > 300))
            {
                return cfg.ChatGptSubAccessToken;
            }

            if (string.IsNullOrWhiteSpace(cfg.ChatGptSubRefreshToken))
            {
                return string.IsNullOrWhiteSpace(cfg.ChatGptSubAccessToken) ? null : cfg.ChatGptSubAccessToken;
            }

            using var client = NetworkClientFactory.Create(TimeSpan.FromSeconds(25));
            using var req = new HttpRequestMessage(HttpMethod.Post, TokenEndpoint)
            {
                Content = new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    ["grant_type"] = "refresh_token",
                    ["refresh_token"] = cfg.ChatGptSubRefreshToken,
                    ["client_id"] = ClientId,
                })
            };

            using var resp = await client.SendAsync(req, ct);
            string body = await resp.Content.ReadAsStringAsync(ct);
            if (!resp.IsSuccessStatusCode)
            {
                Log.Warning($"[CHATGPT-SUB] Token refresh returned {(int)resp.StatusCode}");
                return !forceRefresh && !string.IsNullOrWhiteSpace(cfg.ChatGptSubAccessToken)
                    ? cfg.ChatGptSubAccessToken
                    : null;
            }

            using var doc = JsonDocument.Parse(body);
            string newAccess = ReadJsonString(doc.RootElement, "access_token");
            string newRefresh = ReadJsonString(doc.RootElement, "refresh_token");
            string newId = ReadJsonString(doc.RootElement, "id_token");
            long expiresIn = ReadJsonLong(doc.RootElement, "expires_in");

            if (string.IsNullOrWhiteSpace(newAccess)) return null;

            ApplyTokensToConfig(
                newAccess,
                string.IsNullOrWhiteSpace(newRefresh) ? cfg.ChatGptSubRefreshToken : newRefresh,
                newId,
                cfg.ChatGptSubAccountId,
                expiresIn);

            Log.Information("[CHATGPT-SUB] Refreshed ChatGPT OAuth access token");
            return AppConfig.ConfigObject.ChatGptSubAccessToken;
        }
        catch (Exception ex)
        {
            Log.Warning($"[CHATGPT-SUB] Token refresh failed: {ex.Message}");
            return !forceRefresh && !string.IsNullOrWhiteSpace(AppConfig.ConfigObject.ChatGptSubAccessToken)
                ? AppConfig.ConfigObject.ChatGptSubAccessToken
                : null;
        }
        finally
        {
            RefreshLock.Release();
        }
    }

    public static async Task<List<string>> FetchModelsAsync(CancellationToken ct = default)
    {
        var catalog = await FetchModelCatalogAsync(ct);
        return catalog.Select(m => m.Slug).ToList();
    }

    private static string ResolveEffectiveClientVersion()
    {
        string best = ClientVersion;
        try
        {
            string cachePath = GetCodexModelsCachePath();
            if (File.Exists(cachePath))
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(cachePath));
                string cachedVer = ReadJsonString(doc.RootElement, "client_version").Trim();
                if (TryCompareSemver(cachedVer, best) > 0)
                {
                    best = cachedVer;
                }
            }
        }
        catch { }
        return best;
    }

    private static string GetCodexModelsCachePath()
    {
        string codexHome = Environment.GetEnvironmentVariable("CODEX_HOME") ?? "";
        return !string.IsNullOrWhiteSpace(codexHome)
            ? Path.Combine(codexHome, "models_cache.json")
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".codex", "models_cache.json");
    }

    private static List<ChatGptModelInfo> TryLoadLocalCodexModelsCache()
    {
        try
        {
            string cachePath = GetCodexModelsCachePath();
            if (!File.Exists(cachePath)) return [];
            return ParseModelCatalog(File.ReadAllText(cachePath));
        }
        catch
        {
            return [];
        }
    }

    private static int TryCompareSemver(string a, string b)
    {
        if (!Version.TryParse(NormalizeSemver(a), out var va) || !Version.TryParse(NormalizeSemver(b), out var vb))
            return 0;
        return va.CompareTo(vb);
    }

    private static string NormalizeSemver(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        int dash = raw.IndexOf('-');
        string core = dash >= 0 ? raw[..dash] : raw;
        return core.Trim().TrimStart('v', 'V');
    }

    public static async Task<List<ChatGptModelInfo>> FetchModelCatalogAsync(CancellationToken ct = default)
    {
        var token = await EnsureValidAccessTokenAsync(false, ct);
        if (string.IsNullOrWhiteSpace(token))
        {
            var local = TryLoadLocalCodexModelsCache();
            return local.Count > 0 ? local : [.. FallbackModelCatalog];
        }

        string clientVersion = ResolveEffectiveClientVersion();
        string modelsUrl = $"{ModelsBaseEndpoint}?client_version={Uri.EscapeDataString(clientVersion)}";

        try
        {
            using var client = NetworkClientFactory.Create(TimeSpan.FromSeconds(20));
            HttpResponseMessage resp;
            using (var req = new HttpRequestMessage(HttpMethod.Get, modelsUrl))
            {
                ApplySubscriptionHeaders(req, token, clientVersion);
                resp = await client.SendAsync(req, ct);
            }

            if (resp.StatusCode == HttpStatusCode.Unauthorized)
            {
                resp.Dispose();
                token = await EnsureValidAccessTokenAsync(true, ct);
                if (string.IsNullOrWhiteSpace(token))
                {
                    var local = TryLoadLocalCodexModelsCache();
                    return local.Count > 0 ? local : [.. FallbackModelCatalog];
                }
                using var retryReq = new HttpRequestMessage(HttpMethod.Get, modelsUrl);
                ApplySubscriptionHeaders(retryReq, token, clientVersion);
                resp = await client.SendAsync(retryReq, ct);
            }

            using (resp)
            {
                if (!resp.IsSuccessStatusCode)
                {
                    Log.Warning($"[CHATGPT-SUB] Models endpoint (client_version={clientVersion}) returned {(int)resp.StatusCode}; using local cache / fallback");
                    var local = TryLoadLocalCodexModelsCache();
                    var fallback = local.Count > 0 ? local : [.. FallbackModelCatalog];
                    _lastModelCatalog = fallback;
                    OnModelsUpdated?.Invoke(fallback);
                    return fallback;
                }

                string body = await resp.Content.ReadAsStringAsync(ct);
                var parsed = ParseModelCatalog(body);
                Log.Information($"[CHATGPT-SUB] Loaded {parsed.Count} visible models (client_version={clientVersion}): {string.Join(", ", parsed.Take(8).Select(m => $"{m.DisplayName} ({m.Slug})"))}");

                var result = parsed.Count > 0 ? parsed : TryLoadLocalCodexModelsCache();
                if (result.Count == 0) result = [.. FallbackModelCatalog];
                _lastModelCatalog = result;
                OnModelsUpdated?.Invoke(result);
                return result;
            }
        }
        catch (Exception ex)
        {
            Log.Debug($"[CHATGPT-SUB] FetchModelCatalog fallback: {ex.Message}");
            var local = TryLoadLocalCodexModelsCache();
            return local.Count > 0 ? local : [.. FallbackModelCatalog];
        }
    }

    public static async Task<ChatGptUsageSnapshot> FetchUsageAsync(bool force = false, CancellationToken ct = default)
    {
        long nowTick = Environment.TickCount64;
        if (!force && _lastUsage is { Ok: true } cached && nowTick - _lastUsageFetchTick < 55_000)
        {
            return cached;
        }

        var token = await EnsureValidAccessTokenAsync(false, ct);
        if (string.IsNullOrWhiteSpace(token))
        {
            return new ChatGptUsageSnapshot { Ok = false, Error = "尚未授权登录 ChatGPT 订阅账号" };
        }

        try
        {
            using var client = NetworkClientFactory.Create(TimeSpan.FromSeconds(20));
            HttpResponseMessage resp;
            using (var req = new HttpRequestMessage(HttpMethod.Get, UsageEndpoint))
            {
                ApplySubscriptionHeaders(req, token);
                resp = await client.SendAsync(req, ct);
            }

            if (resp.StatusCode == HttpStatusCode.Unauthorized)
            {
                resp.Dispose();
                token = await EnsureValidAccessTokenAsync(true, ct);
                if (string.IsNullOrWhiteSpace(token))
                {
                    return new ChatGptUsageSnapshot { Ok = false, Error = "登录凭据已过期，请重新授权登录 ChatGPT" };
                }
                using var retryReq = new HttpRequestMessage(HttpMethod.Get, UsageEndpoint);
                ApplySubscriptionHeaders(retryReq, token);
                resp = await client.SendAsync(retryReq, ct);
            }

            using (resp)
            {
                string body = await resp.Content.ReadAsStringAsync(ct);
                if (!resp.IsSuccessStatusCode)
                {
                    Log.Warning($"[CHATGPT-SUB] Usage endpoint returned {(int)resp.StatusCode}");
                    return new ChatGptUsageSnapshot { Ok = false, Error = $"额度查询返回 HTTP {(int)resp.StatusCode}" };
                }

                var snap = ParseUsage(body);
                _lastUsage = snap;
                _lastUsageFetchTick = Environment.TickCount64;

                if (!string.IsNullOrWhiteSpace(snap.PlanType) &&
                    !string.Equals(AppConfig.ConfigObject.ChatGptSubPlanType, snap.PlanType, StringComparison.OrdinalIgnoreCase))
                {
                    AppConfig.ConfigObject.ChatGptSubPlanType = snap.PlanType;
                }

                OnUsageUpdated?.Invoke(snap);
                return snap;
            }
        }
        catch (Exception ex)
        {
            Log.Warning($"[CHATGPT-SUB] Usage fetch failed: {ex.Message}");
            return new ChatGptUsageSnapshot { Ok = false, Error = $"查询额度失败：{ex.Message}" };
        }
    }

    public static void TriggerBackgroundUsageRefresh(int minIntervalSec = 60)
    {
        if (!IsAuthorized()) return;
        long nowTick = Environment.TickCount64;
        if (nowTick - _lastUsageFetchTick < minIntervalSec * 1000L) return;
        _ = Task.Run(() => FetchUsageAsync(force: true));
    }

    public static void ApplySubscriptionHeaders(HttpRequestMessage req, string accessToken, string? clientVersion = null)
    {
        string ver = string.IsNullOrWhiteSpace(clientVersion) ? ResolveEffectiveClientVersion() : clientVersion;
        req.Headers.TryAddWithoutValidation("Authorization", $"Bearer {accessToken}");
        req.Headers.TryAddWithoutValidation("originator", Originator);
        req.Headers.TryAddWithoutValidation("User-Agent", $"codex_cli_rs/{ver} (Windows)");
        var accountId = AppConfig.ConfigObject.ChatGptSubAccountId;
        if (!string.IsNullOrWhiteSpace(accountId))
        {
            req.Headers.TryAddWithoutValidation("ChatGPT-Account-Id", accountId);
        }
    }

    private static async Task<ChatGptAuthResult> ExchangeAuthorizationCodeAsync(string code, string verifier, CancellationToken ct)
    {
        using var client = NetworkClientFactory.Create(TimeSpan.FromSeconds(25));
        using var req = new HttpRequestMessage(HttpMethod.Post, TokenEndpoint)
        {
            Content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["grant_type"] = "authorization_code",
                ["code"] = code,
                ["redirect_uri"] = RedirectUri,
                ["client_id"] = ClientId,
                ["code_verifier"] = verifier,
            })
        };

        using var resp = await client.SendAsync(req, ct);
        string body = await resp.Content.ReadAsStringAsync(ct);
        if (!resp.IsSuccessStatusCode)
        {
            Log.Error($"[CHATGPT-SUB] Token exchange failed with HTTP {(int)resp.StatusCode}");
            return new ChatGptAuthResult(false, Error: $"换取授权令牌失败（HTTP {(int)resp.StatusCode}），请确认网络代理可正常访问 auth.openai.com。");
        }

        using var doc = JsonDocument.Parse(body);
        string accessToken = ReadJsonString(doc.RootElement, "access_token");
        string refreshToken = ReadJsonString(doc.RootElement, "refresh_token");
        string idToken = ReadJsonString(doc.RootElement, "id_token");
        long expiresIn = ReadJsonLong(doc.RootElement, "expires_in");

        if (string.IsNullOrWhiteSpace(accessToken))
        {
            return new ChatGptAuthResult(false, Error: "授权响应缺少 access_token，请重试。");
        }

        ApplyTokensToConfig(accessToken, refreshToken, idToken, "", expiresIn);
        Log.Information($"[CHATGPT-SUB] OAuth login succeeded for {MaskEmail(AppConfig.ConfigObject.ChatGptSubEmail)} ({AppConfig.ConfigObject.ChatGptSubPlanType})");
        return new ChatGptAuthResult(true);
    }

    private static void ApplyTokensToConfig(string accessToken, string refreshToken, string idToken, string existingAccountId, long expiresInSeconds)
    {
        var (accEmail, accAccountId, accPlan, accExp) = ParseJwtClaims(accessToken);
        var (idEmail, idAccountId, idPlan, _) = ParseJwtClaims(idToken);

        string email = !string.IsNullOrWhiteSpace(idEmail) ? idEmail : accEmail;
        if (string.IsNullOrWhiteSpace(email)) email = AppConfig.ConfigObject.ChatGptSubEmail;

        string accountId = !string.IsNullOrWhiteSpace(accAccountId) ? accAccountId
            : !string.IsNullOrWhiteSpace(idAccountId) ? idAccountId
            : existingAccountId;

        string planType = !string.IsNullOrWhiteSpace(accPlan) ? accPlan
            : !string.IsNullOrWhiteSpace(idPlan) ? idPlan
            : AppConfig.ConfigObject.ChatGptSubPlanType;

        long expiresAt = accExp > 0
            ? accExp
            : (expiresInSeconds > 0 ? DateTimeOffset.UtcNow.ToUnixTimeSeconds() + expiresInSeconds : 0);

        AppConfig.ConfigObject.SetChatGptSubscriptionAuth(
            accessToken,
            refreshToken,
            accountId,
            email,
            planType,
            expiresAt);
    }

    private static (string Email, string AccountId, string PlanType, long Exp) ParseJwtClaims(string? jwt)
    {
        if (string.IsNullOrWhiteSpace(jwt)) return ("", "", "", 0);
        try
        {
            var parts = jwt.Split('.');
            if (parts.Length < 2) return ("", "", "", 0);

            string payload = parts[1].Replace('-', '+').Replace('_', '/');
            switch (payload.Length % 4)
            {
                case 2: payload += "=="; break;
                case 3: payload += "="; break;
            }

            byte[] bytes = Convert.FromBase64String(payload);
            using var doc = JsonDocument.Parse(bytes);
            var root = doc.RootElement;

            string email = ReadJsonString(root, "email");
            long exp = ReadJsonLong(root, "exp");
            string accountId = "";
            string planType = "";

            if (root.TryGetProperty("https://api.openai.com/profile", out var profile) && profile.ValueKind == JsonValueKind.Object)
            {
                if (string.IsNullOrWhiteSpace(email)) email = ReadJsonString(profile, "email");
            }

            if (root.TryGetProperty("https://api.openai.com/auth", out var auth) && auth.ValueKind == JsonValueKind.Object)
            {
                accountId = ReadJsonString(auth, "chatgpt_account_id");
                planType = ReadJsonString(auth, "chatgpt_plan_type");
            }

            return (email, accountId, planType, exp);
        }
        catch
        {
            return ("", "", "", 0);
        }
    }

    private static List<ChatGptModelInfo> ParseModelCatalog(string body)
    {
        var entries = new List<(ChatGptModelInfo Info, int Order, bool HasPriority)>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        try
        {
            using var doc = JsonDocument.Parse(body);
            JsonElement arr = default;
            if (doc.RootElement.TryGetProperty("models", out var m) && m.ValueKind == JsonValueKind.Array) arr = m;
            else if (doc.RootElement.TryGetProperty("data", out var d) && d.ValueKind == JsonValueKind.Array) arr = d;

            if (arr.ValueKind != JsonValueKind.Array) return [];

            int orderIdx = 0;
            foreach (var item in arr.EnumerateArray())
            {
                orderIdx++;
                if (item.ValueKind == JsonValueKind.String)
                {
                    var s = (item.GetString() ?? "").Trim();
                    if (string.IsNullOrWhiteSpace(s) || IsHiddenSlug(s) || !seen.Add(s)) continue;
                    entries.Add((new ChatGptModelInfo
                    {
                        Slug = s,
                        DisplayName = FormatDisplayName(s),
                        SupportedReasoningLevels = ["low", "medium", "high"],
                        Priority = orderIdx
                    }, orderIdx, false));
                    continue;
                }

                if (item.ValueKind != JsonValueKind.Object) continue;

                // Respect backend visibility gating (skip hide/hidden/none utility models like codex-auto-review)
                string visibility = ReadJsonString(item, "visibility");
                if (visibility.Equals("hide", StringComparison.OrdinalIgnoreCase) ||
                    visibility.Equals("hidden", StringComparison.OrdinalIgnoreCase) ||
                    visibility.Equals("none", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                string slug = ReadJsonString(item, "slug");
                if (string.IsNullOrWhiteSpace(slug)) slug = ReadJsonString(item, "id");
                if (string.IsNullOrWhiteSpace(slug)) slug = ReadJsonString(item, "name");
                slug = slug.Trim();
                if (string.IsNullOrWhiteSpace(slug) || IsHiddenSlug(slug) || !seen.Add(slug)) continue;

                string displayName = ReadJsonString(item, "display_name");
                if (string.IsNullOrWhiteSpace(displayName)) displayName = FormatDisplayName(slug);

                string desc = ReadJsonString(item, "description");
                string defaultEffort = ReadJsonString(item, "default_reasoning_level");
                if (string.IsNullOrWhiteSpace(defaultEffort)) defaultEffort = "medium";

                int? rawPriority = ReadJsonIntNullable(item, "priority");
                int priority = rawPriority ?? orderIdx;

                var levels = new List<string>();
                if (item.TryGetProperty("supported_reasoning_levels", out var lvEl) && lvEl.ValueKind == JsonValueKind.Array)
                {
                    foreach (var lv in lvEl.EnumerateArray())
                    {
                        string val = "";
                        if (lv.ValueKind == JsonValueKind.String) val = lv.GetString() ?? "";
                        else if (lv.ValueKind == JsonValueKind.Object)
                        {
                            val = ReadJsonString(lv, "effort");
                            if (string.IsNullOrWhiteSpace(val)) val = ReadJsonString(lv, "level");
                            if (string.IsNullOrWhiteSpace(val)) val = ReadJsonString(lv, "id");
                        }
                        val = val.Trim().ToLowerInvariant();
                        if (!string.IsNullOrEmpty(val) && !levels.Contains(val)) levels.Add(val);
                    }
                }

                if (levels.Count == 0)
                {
                    levels.AddRange(["low", "medium", "high", "xhigh"]);
                }

                entries.Add((new ChatGptModelInfo
                {
                    Slug = slug,
                    DisplayName = displayName,
                    Description = desc,
                    DefaultReasoningLevel = defaultEffort,
                    SupportedReasoningLevels = levels,
                    Priority = priority
                }, orderIdx, rawPriority.HasValue));
            }
        }
        catch (Exception ex)
        {
            Log.Warning($"[CHATGPT-SUB] Failed to parse models JSON: {ex.Message}");
        }

        // OpenAI Codex uses ascending priority (0 = highest flagship priority).
        if (entries.Any(e => e.HasPriority))
        {
            return entries
                .OrderBy(e => e.HasPriority ? e.Info.Priority : int.MaxValue)
                .ThenBy(e => e.Order)
                .Select(e => e.Info)
                .ToList();
        }

        return entries.Select(e => e.Info).ToList();
    }

    private static bool IsHiddenSlug(string slug) =>
        HiddenSlugFragments.Any(f => slug.Contains(f, StringComparison.OrdinalIgnoreCase));

    private static string FormatDisplayName(string slug)
    {
        var parts = slug.Split('-', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 0) return slug;
        var sb = new StringBuilder();
        for (int i = 0; i < parts.Length; i++)
        {
            var p = parts[i];
            if (i == 0 && p.Equals("gpt", StringComparison.OrdinalIgnoreCase))
            {
                sb.Append("GPT");
                if (i + 1 < parts.Length && char.IsDigit(parts[i + 1][0]))
                {
                    sb.Append('-').Append(parts[++i]);
                }
            }
            else
            {
                if (sb.Length > 0) sb.Append(' ');
                sb.Append(char.ToUpperInvariant(p[0])).Append(p[1..]);
            }
        }
        return sb.ToString();
    }

    private static ChatGptUsageSnapshot ParseUsage(string body)
    {
        var snap = new ChatGptUsageSnapshot
        {
            Ok = true,
            UpdatedAtUnix = DateTimeOffset.UtcNow.ToUnixTimeSeconds()
        };

        using var doc = JsonDocument.Parse(body);
        var root = doc.RootElement;

        snap.PlanType = ReadJsonString(root, "plan_type");

        if (root.TryGetProperty("rate_limit", out var rl) && rl.ValueKind == JsonValueKind.Object)
        {
            if (rl.TryGetProperty("allowed", out var a) && a.ValueKind is JsonValueKind.True or JsonValueKind.False)
                snap.Allowed = a.GetBoolean();
            if (rl.TryGetProperty("limit_reached", out var lr) && lr.ValueKind is JsonValueKind.True or JsonValueKind.False)
                snap.LimitReached = lr.GetBoolean();

            if (rl.TryGetProperty("primary_window", out var pw) && pw.ValueKind == JsonValueKind.Object)
            {
                snap.PrimaryUsedPercent = ReadJsonIntNullable(pw, "used_percent");
                snap.PrimaryWindowSeconds = ReadJsonIntNullable(pw, "limit_window_seconds");
                snap.PrimaryResetAt = ReadJsonLongNullable(pw, "reset_at");
                snap.PrimaryResetAfterSeconds = ReadJsonIntNullable(pw, "reset_after_seconds");
            }

            if (rl.TryGetProperty("secondary_window", out var sw) && sw.ValueKind == JsonValueKind.Object)
            {
                snap.SecondaryUsedPercent = ReadJsonIntNullable(sw, "used_percent");
                snap.SecondaryWindowSeconds = ReadJsonIntNullable(sw, "limit_window_seconds");
                snap.SecondaryResetAt = ReadJsonLongNullable(sw, "reset_at");
                snap.SecondaryResetAfterSeconds = ReadJsonIntNullable(sw, "reset_after_seconds");
            }
        }

        if (root.TryGetProperty("credits", out var cr) && cr.ValueKind == JsonValueKind.Object)
        {
            if (cr.TryGetProperty("has_credits", out var hc) && hc.ValueKind is JsonValueKind.True or JsonValueKind.False)
                snap.HasCredits = hc.GetBoolean();
            if (cr.TryGetProperty("unlimited", out var ul) && ul.ValueKind is JsonValueKind.True or JsonValueKind.False)
                snap.Unlimited = ul.GetBoolean();
            if (cr.TryGetProperty("balance", out var bal))
            {
                snap.CreditBalance = bal.ValueKind == JsonValueKind.String ? bal.GetString() : bal.ToString();
            }
        }

        return snap;
    }

    private static async Task WriteCallbackHtmlAsync(HttpListenerResponse response, bool ok, string message)
    {
        try
        {
            string title = ok ? "ChatGPT 授权成功" : "ChatGPT 授权未完成";
            string accent = ok ? "#0A84FF" : "#B3261E";
            string html = $@"<!doctype html>
<html lang=""zh-CN""><head><meta charset=""utf-8""><title>{title} - Kikitan Translator</title>
<style>
body{{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#141218;color:#E6E0E9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Microsoft YaHei',sans-serif;}}
.card{{max-width:440px;padding:32px;border-radius:24px;background:#211F26;border:1px solid #49454F;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.35);}}
.badge{{display:inline-block;padding:6px 14px;border-radius:999px;background:{accent};color:#fff;font-size:13px;font-weight:600;margin-bottom:16px;}}
h1{{margin:0 0 12px;font-size:20px;font-weight:600;}}
p{{margin:0;font-size:14px;line-height:1.6;color:#CAC4D0;}}
</style></head><body><div class=""card""><div class=""badge"">Kikitan Translator</div><h1>{title}</h1><p>{WebUtility.HtmlEncode(message)}</p></div></body></html>";

            byte[] buf = Encoding.UTF8.GetBytes(html);
            response.StatusCode = ok ? 200 : 400;
            response.ContentType = "text/html; charset=utf-8";
            response.ContentLength64 = buf.Length;
            await response.OutputStream.WriteAsync(buf);
            response.OutputStream.Close();
        }
        catch { }
    }

    private static string GenerateRandomUrlSafe(int byteLength)
    {
        byte[] bytes = RandomNumberGenerator.GetBytes(byteLength);
        return Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }

    private static string ComputeS256Challenge(string verifier)
    {
        byte[] hash = SHA256.HashData(Encoding.ASCII.GetBytes(verifier));
        return Convert.ToBase64String(hash).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }

    private static string ReadJsonString(JsonElement el, string prop)
    {
        if (el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.String)
            return v.GetString() ?? "";
        return "";
    }

    private static long ReadJsonLong(JsonElement el, string prop)
    {
        if (el.TryGetProperty(prop, out var v))
        {
            if (v.ValueKind == JsonValueKind.Number && v.TryGetInt64(out var n)) return n;
            if (v.ValueKind == JsonValueKind.Number && v.TryGetDouble(out var d)) return (long)Math.Round(d);
        }
        return 0;
    }

    private static long? ReadJsonLongNullable(JsonElement el, string prop)
    {
        if (el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number)
        {
            if (v.TryGetInt64(out var n)) return n;
            if (v.TryGetDouble(out var d)) return (long)Math.Round(d);
        }
        return null;
    }

    private static int? ReadJsonIntNullable(JsonElement el, string prop)
    {
        if (el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number)
        {
            if (v.TryGetInt32(out var n)) return n;
            if (v.TryGetDouble(out var d)) return (int)Math.Round(d);
        }
        return null;
    }

    private static string MaskEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return "(unknown)";
        int at = email.IndexOf('@');
        if (at <= 2) return "***" + (at >= 0 ? email[at..] : "");
        return email[..2] + "***" + email[at..];
    }
}
