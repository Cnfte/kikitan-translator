using KikitanTranslator.Utility;
using Newtonsoft.Json;
using Serilog;

namespace KikitanTranslator.Photino.Handlers;

public sealed class ChatGptSubRequest
{
    [JsonProperty("id")] public string Id { get; set; } = "";
    [JsonProperty("action")] public string Action { get; set; } = "";
}

/// <summary>
/// Handles ChatGPT subscription OAuth login, local Codex import, logout,
/// rich model catalog refresh, and live quota usage queries from the UI.
/// </summary>
public sealed class ChatGptSubAction(Manager manager) : IHandler
{
    public async Task<string?> OnDataReceived(string data)
    {
        var req = JsonConvert.DeserializeObject<ChatGptSubRequest>(data);
        if (req == null) return null;

        try
        {
            switch (req.Action)
            {
                case "login":
                {
                    var res = await ChatGptSubscriptionService.LoginWithBrowserAsync();
                    manager.SyncChatGptUsage(res.Usage);
                    manager.SyncChatGptModels(res.ModelCatalog);
                    manager.SendUpdateToUI();
                    return JsonConvert.SerializeObject(new
                    {
                        id = req.Id,
                        ok = res.Ok,
                        email = res.Email,
                        plan_type = res.PlanType,
                        account_id = res.AccountId,
                        models = res.Models,
                        model_catalog = res.ModelCatalog,
                        usage = res.Usage,
                        error = res.Error
                    });
                }
                case "cancel_login":
                {
                    ChatGptSubscriptionService.CancelPendingLogin();
                    return JsonConvert.SerializeObject(new { id = req.Id, ok = true });
                }
                case "import_codex":
                {
                    var res = await ChatGptSubscriptionService.ImportLocalCodexAuthAsync();
                    manager.SyncChatGptUsage(res.Usage);
                    manager.SyncChatGptModels(res.ModelCatalog);
                    manager.SendUpdateToUI();
                    return JsonConvert.SerializeObject(new
                    {
                        id = req.Id,
                        ok = res.Ok,
                        email = res.Email,
                        plan_type = res.PlanType,
                        account_id = res.AccountId,
                        models = res.Models,
                        model_catalog = res.ModelCatalog,
                        usage = res.Usage,
                        error = res.Error
                    });
                }
                case "logout":
                {
                    ChatGptSubscriptionService.Logout();
                    manager.SyncChatGptUsage(null);
                    manager.SyncChatGptModels(null);
                    manager.SendUpdateToUI();
                    return JsonConvert.SerializeObject(new { id = req.Id, ok = true });
                }
                case "usage":
                {
                    var usage = await ChatGptSubscriptionService.FetchUsageAsync(force: true);
                    manager.SyncChatGptUsage(usage);
                    manager.SendUpdateToUI();
                    return JsonConvert.SerializeObject(new
                    {
                        id = req.Id,
                        ok = usage.Ok,
                        usage,
                        error = usage.Error
                    });
                }
                case "models":
                {
                    var catalog = await ChatGptSubscriptionService.FetchModelCatalogAsync();
                    manager.SyncChatGptModels(catalog);
                    manager.SendUpdateToUI();
                    return JsonConvert.SerializeObject(new
                    {
                        id = req.Id,
                        ok = catalog.Count > 0,
                        models = catalog.Select(m => m.Slug).ToList(),
                        model_catalog = catalog
                    });
                }
                default:
                    return JsonConvert.SerializeObject(new { id = req.Id, ok = false, error = "unknown_action" });
            }
        }
        catch (Exception ex)
        {
            Log.Error(ex, $"[CHATGPT-SUB] Action {req.Action} failed");
            return JsonConvert.SerializeObject(new { id = req.Id, ok = false, error = ex.Message });
        }
    }
}
