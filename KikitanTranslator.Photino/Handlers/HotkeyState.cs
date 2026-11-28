namespace KikitanTranslator.Photino.Handlers;

public class HotkeyState(Manager manager) : IHandler
{
    public Task<string?> OnDataReceived(string data)
    {
        bool recording = string.Equals(data?.Trim(), "recording", StringComparison.OrdinalIgnoreCase);
        manager.SetHotkeyRecording(recording);
        return Task.FromResult<string?>(null);
    }
}
