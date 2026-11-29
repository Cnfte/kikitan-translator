using BuildSoft.OscCore;
using KikitanTranslator.Base.Outputs;
using VRC.OSCQuery;

namespace KikitanTranslator.Photino; 

public class OscWatcher : IDisposable
{
    private OSCQueryService? _oscQuery;
    private OscServer? _oscServer;
    private Thread? _listenThread;
    private bool _running;

    private long _lastMuteChangeTick;
    private long _lastDoubleTapFireTick;
    private const long DoubleTapWindowMs = 700;
    private const long DoubleTapCooldownMs = 1100;
    private const long SelfOscIgnoreWindowMs = 650;
    
    public bool? IsMuted { get; private set; }
    
    public event Action<bool>? MuteStatusChanged;
    public event Action? MuteDoubleTapped;
    public event Action<bool>? AvatarToggleChanged;
    public event Action<bool>? AvatarTtsChanged;
    public event Action<bool>? AvatarDesktopChanged;
    public event Action<int>? AvatarPresetChanged;
    
    public void Start()
    {
        var tcpPort = Extensions.GetAvailableTcpPort();
        var udpPort = Extensions.GetAvailableUdpPort();
        
        _oscQuery = new OSCQueryServiceBuilder()
            .WithTcpPort(tcpPort)
            .WithUdpPort(udpPort)
            .WithServiceName("Kikitan Translator")
            .WithDefaults()
            .Build();
        
        _oscQuery.AddEndpoint<bool>("/avatar/parameters/MuteSelf", Attributes.AccessValues.ReadOnly, ["Muted status"]);
        _oscQuery.AddEndpoint<bool>("/avatar/parameters/KikitanToggle", Attributes.AccessValues.ReadOnly, ["Kikitan listening toggle"]);
        _oscQuery.AddEndpoint<bool>("/avatar/parameters/KikitanTts", Attributes.AccessValues.ReadOnly, ["Kikitan TTS toggle"]);
        _oscQuery.AddEndpoint<bool>("/avatar/parameters/KikitanDesktop", Attributes.AccessValues.ReadOnly, ["Kikitan desktop audio toggle"]);
        _oscQuery.AddEndpoint<int>("/avatar/parameters/KikitanPreset", Attributes.AccessValues.ReadOnly, ["Kikitan room preset index"]);

        _oscServer = new OscServer(udpPort);
        _oscServer.TryAddMethod("/avatar/parameters/MuteSelf", m =>
        {
            if (m.ElementCount > 0)
            {
                var muted = m.ReadBooleanElement(0);
                if (IsMuted != null && IsMuted != muted)
                {
                    MuteStatusChanged?.Invoke(muted);

                    // Detect rapid double-tap on VR controller mute button (2 transitions within 700ms)
                    long now = Environment.TickCount64;
                    bool causedByOwnTts = (now - TtsService.LastOscVoiceSentTick) < SelfOscIgnoreWindowMs;
                    if (!causedByOwnTts)
                    {
                        if (_lastMuteChangeTick > 0 &&
                            (now - _lastMuteChangeTick) <= DoubleTapWindowMs &&
                            (now - _lastDoubleTapFireTick) > DoubleTapCooldownMs)
                        {
                            _lastMuteChangeTick = 0;
                            _lastDoubleTapFireTick = now;
                            ThreadPool.QueueUserWorkItem(_ => MuteDoubleTapped?.Invoke());
                        }
                        else
                        {
                            _lastMuteChangeTick = now;
                        }
                    }
                }
                else if (IsMuted == null)
                {
                    MuteStatusChanged?.Invoke(muted);
                }
                    
                IsMuted = muted;
            }
        });

        _oscServer.TryAddMethod("/avatar/parameters/KikitanToggle", m =>
        {
            if (m.ElementCount > 0)
            {
                bool val = m.ReadBooleanElement(0);
                ThreadPool.QueueUserWorkItem(_ => AvatarToggleChanged?.Invoke(val));
            }
        });

        _oscServer.TryAddMethod("/avatar/parameters/KikitanTts", m =>
        {
            if (m.ElementCount > 0)
            {
                bool val = m.ReadBooleanElement(0);
                ThreadPool.QueueUserWorkItem(_ => AvatarTtsChanged?.Invoke(val));
            }
        });

        _oscServer.TryAddMethod("/avatar/parameters/KikitanDesktop", m =>
        {
            if (m.ElementCount > 0)
            {
                bool val = m.ReadBooleanElement(0);
                ThreadPool.QueueUserWorkItem(_ => AvatarDesktopChanged?.Invoke(val));
            }
        });

        _oscServer.TryAddMethod("/avatar/parameters/KikitanPreset", m =>
        {
            if (m.ElementCount > 0)
            {
                int idx = m.ReadIntElement(0);
                ThreadPool.QueueUserWorkItem(_ => AvatarPresetChanged?.Invoke(idx));
            }
        });
        
        _oscServer.Start();

        _running = true;
        _listenThread = new Thread(ListenLoop) { IsBackground = true };
        _listenThread.Start();
    }

    private void ListenLoop()
    {
        while (_running)
        {
            _oscServer?.Update();
            Thread.Sleep(25);
        }
    }

    public void Dispose()
    {
        _running = false;
        _oscServer?.Dispose();
        _oscQuery?.Dispose();
    }
}