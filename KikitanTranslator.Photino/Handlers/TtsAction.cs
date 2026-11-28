using Newtonsoft.Json;

namespace KikitanTranslator.Photino.Handlers;

public class TtsActionRequest
{
    [JsonProperty("id")] public string Id { get; set; } = "";
    [JsonProperty("action")] public string Action { get; set; } = "";
}

public class TtsAction(Manager manager) : IHandler
{
    public async Task<string?> OnDataReceived(string data)
    {
        var req = JsonConvert.DeserializeObject<TtsActionRequest>(data);
        var id = req?.Id ?? "";
        var action = (req?.Action ?? "").Trim().ToLowerInvariant();

        switch (action)
        {
            case "test":
                var err = await manager.TestTtsAsync();
                return FetchModels.Serialize(new { id, ok = string.IsNullOrEmpty(err), error = err });
            case "stop":
                manager.StopTts();
                return FetchModels.Serialize(new { id, ok = true });
            case "refresh_devices":
                manager.RefreshOutputDevices();
                return FetchModels.Serialize(new { id, ok = true });
            default:
                return FetchModels.Serialize(new { id, ok = false, error = "unknown_action" });
        }
    }
}
