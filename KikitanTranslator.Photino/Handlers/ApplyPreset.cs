namespace KikitanTranslator.Photino.Handlers;

public class ApplyPreset(Manager manager) : IHandler
{
    public Task<string?> OnDataReceived(string data)
    {
        if (!string.IsNullOrWhiteSpace(data))
        {
            manager.ApplyPreset(data.Trim());
        }
        return Task.FromResult<string?>(null);
    }
}
