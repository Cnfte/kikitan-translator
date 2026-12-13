using System.Diagnostics;
using System.IO;
using BuildSoft.OscCore;
using KikitanTranslator.Base.Outputs;
using Serilog;
using VRC.OSCQuery;

namespace KikitanTranslator.Photino;

public sealed record OscDiagnosticInfo(
    int PacketsReceived,
    bool VrChatRunning,
    bool VrChatOscDisabledInLog,
    long LastMuteDeltaMs,
    bool SteamVrRunning);

public class OscWatcher : IDisposable
{
    private OSCQueryService? _oscQuery;
    private OscServer? _oscServer;
    private OscServer? _legacyOscServer;
    private Thread? _listenThread;
    private volatile bool _running;
    private readonly object _stateLock = new();

    private long _lastMuteChangeTick;
    private long _lastDoubleTapFireTick;
    private long _lastMuteDeltaMs = -1;
    private int _packetsReceived;
    private bool _vrChatRunning;
    private bool _vrChatOscDisabledInLog;
    private bool _steamVrRunning;
    private long _lastDiagPollTick;

    private const long DoubleTapWindowMs = 1200;
    private const long DoubleTapCooldownMs = 1100;
    private const long SelfOscIgnoreWindowMs = 650;
    private const int DefaultVrChatOutPort = 9001;

    public bool? IsMuted { get; private set; }

    public event Action<bool>? MuteStatusChanged;
    public event Action? MuteDoubleTapped;
    public event Action<bool>? AvatarToggleChanged;
    public event Action<bool>? AvatarTtsChanged;
    public event Action<bool>? AvatarDesktopChanged;
    public event Action<int>? AvatarPresetChanged;
    public event Action<OscDiagnosticInfo>? DiagnosticsChanged;

    public OscDiagnosticInfo GetDiagnostics()
    {
        lock (_stateLock)
        {
            return new OscDiagnosticInfo(
                _packetsReceived,
                _vrChatRunning,
                _vrChatOscDisabledInLog,
                _lastMuteDeltaMs,
                _steamVrRunning);
        }
    }

    public void Start()
    {
        var tcpPort = Extensions.GetAvailableTcpPort();
        var udpPort = Extensions.GetAvailableUdpPort();

        // In OSCQuery, WriteOnly declares that VRChat is allowed to WRITE (send OSC updates) to our app.
        _oscQuery = new OSCQueryServiceBuilder()
            .WithTcpPort(tcpPort)
            .WithUdpPort(udpPort)
            .WithServiceName("Kikitan Translator")
            .WithDefaults()
            .Build();

        _oscQuery.AddEndpoint<bool>("/avatar/parameters/MuteSelf", Attributes.AccessValues.WriteOnly, ["Muted status"]);
        _oscQuery.AddEndpoint<float>("/avatar/parameters/Voice", Attributes.AccessValues.WriteOnly, ["Voice level"]);
        _oscQuery.AddEndpoint<string>("/avatar/change", Attributes.AccessValues.WriteOnly, ["Avatar change"]);
        _oscQuery.AddEndpoint<bool>("/avatar/parameters/KikitanToggle", Attributes.AccessValues.WriteOnly, ["Kikitan listening toggle"]);
        _oscQuery.AddEndpoint<bool>("/avatar/parameters/KikitanTts", Attributes.AccessValues.WriteOnly, ["Kikitan TTS toggle"]);
        _oscQuery.AddEndpoint<bool>("/avatar/parameters/KikitanDesktop", Attributes.AccessValues.WriteOnly, ["Kikitan desktop audio toggle"]);
        _oscQuery.AddEndpoint<int>("/avatar/parameters/KikitanPreset", Attributes.AccessValues.WriteOnly, ["Kikitan room preset index"]);

        _oscServer = new OscServer(udpPort);
        RegisterHandlers(_oscServer, $"OSCQuery:{udpPort}");
        _oscServer.Start();

        bool legacyBound = false;
        if (udpPort != DefaultVrChatOutPort)
        {
            try
            {
                _legacyOscServer = new OscServer(DefaultVrChatOutPort);
                RegisterHandlers(_legacyOscServer, $"UDP:{DefaultVrChatOutPort}");
                _legacyOscServer.Start();
                legacyBound = true;
            }
            catch (Exception ex)
            {
                _legacyOscServer = null;
                Log.Debug($"[OSC] Classic UDP port {DefaultVrChatOutPort} already in use ({ex.Message}); relying on OSCQuery UDP:{udpPort}");
            }
        }

        Log.Information($"[OSC] OscWatcher started: OSCQuery TCP:{tcpPort} / UDP:{udpPort}, legacy UDP:{DefaultVrChatOutPort}={(legacyBound ? "bound" : "skipped")}");

        RefreshEnvironmentDiagnostics(forceEmit: true);
        _running = true;
        _listenThread = new Thread(ListenLoop) { IsBackground = true, Name = "Kikitan-OscWatcher" };
        _listenThread.Start();
    }

    private void RecordPacketReceived(string source, string path)
    {
        OscDiagnosticInfo? emit = null;
        lock (_stateLock)
        {
            int prev = _packetsReceived;
            _packetsReceived++;
            if (_vrChatOscDisabledInLog) _vrChatOscDisabledInLog = false;
            if (prev == 0)
            {
                Log.Information($"[OSC] First VRChat OSC packet received via {source} ({path})");
                emit = new OscDiagnosticInfo(_packetsReceived, _vrChatRunning, _vrChatOscDisabledInLog, _lastMuteDeltaMs, _steamVrRunning);
            }
        }
        if (emit != null) DiagnosticsChanged?.Invoke(emit);
    }

    private void RegisterHandlers(OscServer server, string source)
    {
        server.TryAddMethod("/avatar/parameters/MuteSelf", m => HandleMuteSelf(m, source));
        server.TryAddMethod("/avatar/parameters/Voice", _ => RecordPacketReceived(source, "Voice"));
        server.TryAddMethod("/avatar/parameters/Viseme", _ => RecordPacketReceived(source, "Viseme"));
        server.TryAddMethod("/avatar/change", _ => RecordPacketReceived(source, "avatar/change"));

        server.TryAddMethod("/avatar/parameters/KikitanToggle", m =>
        {
            RecordPacketReceived(source, "KikitanToggle");
            if (TryReadBool(m, out bool val))
            {
                Log.Information($"[OSC] ({source}) KikitanToggle={val}");
                ThreadPool.QueueUserWorkItem(_ => AvatarToggleChanged?.Invoke(val));
            }
        });

        server.TryAddMethod("/avatar/parameters/KikitanTts", m =>
        {
            RecordPacketReceived(source, "KikitanTts");
            if (TryReadBool(m, out bool val))
            {
                Log.Information($"[OSC] ({source}) KikitanTts={val}");
                ThreadPool.QueueUserWorkItem(_ => AvatarTtsChanged?.Invoke(val));
            }
        });

        server.TryAddMethod("/avatar/parameters/KikitanDesktop", m =>
        {
            RecordPacketReceived(source, "KikitanDesktop");
            if (TryReadBool(m, out bool val))
            {
                Log.Information($"[OSC] ({source}) KikitanDesktop={val}");
                ThreadPool.QueueUserWorkItem(_ => AvatarDesktopChanged?.Invoke(val));
            }
        });

        server.TryAddMethod("/avatar/parameters/KikitanPreset", m =>
        {
            RecordPacketReceived(source, "KikitanPreset");
            if (m.ElementCount > 0)
            {
                int idx = m.ReadIntElement(0);
                Log.Information($"[OSC] ({source}) KikitanPreset={idx}");
                ThreadPool.QueueUserWorkItem(_ => AvatarPresetChanged?.Invoke(idx));
            }
        });
    }

    private void HandleMuteSelf(OscMessageValues m, string source)
    {
        RecordPacketReceived(source, "MuteSelf");
        if (!TryReadBool(m, out bool muted)) return;

        bool fireStatusChanged = false;
        bool fireDoubleTap = false;
        OscDiagnosticInfo? diagSnapshot = null;

        lock (_stateLock)
        {
            if (IsMuted == muted) return;

            bool? previous = IsMuted;
            IsMuted = muted;
            fireStatusChanged = true;

            long now = Environment.TickCount64;
            bool causedByOwnTts = (now - TtsService.LastOscVoiceSentTick) < SelfOscIgnoreWindowMs;
            long delta = _lastMuteChangeTick > 0 ? (now - _lastMuteChangeTick) : -1;
            _lastMuteDeltaMs = delta;
            diagSnapshot = new OscDiagnosticInfo(_packetsReceived, _vrChatRunning, _vrChatOscDisabledInLog, _lastMuteDeltaMs, _steamVrRunning);

            Log.Information($"[OSC] ({source}) MuteSelf: {previous?.ToString() ?? "null"} -> {muted} (deltaMs={delta}, ownTts={causedByOwnTts})");

            if (!causedByOwnTts)
            {
                if (previous != null &&
                    _lastMuteChangeTick > 0 &&
                    (now - _lastMuteChangeTick) <= DoubleTapWindowMs &&
                    (now - _lastDoubleTapFireTick) > DoubleTapCooldownMs)
                {
                    _lastMuteChangeTick = 0;
                    _lastDoubleTapFireTick = now;
                    fireDoubleTap = true;
                }
                else
                {
                    _lastMuteChangeTick = now;
                }
            }
        }

        if (diagSnapshot != null)
        {
            DiagnosticsChanged?.Invoke(diagSnapshot);
        }

        if (fireStatusChanged)
        {
            MuteStatusChanged?.Invoke(muted);
        }

        if (fireDoubleTap)
        {
            Log.Information("[OSC] VR Mute double-tap detected!");
            ThreadPool.QueueUserWorkItem(_ => MuteDoubleTapped?.Invoke());
        }
    }

    private void RefreshEnvironmentDiagnostics(bool forceEmit = false)
    {
        try
        {
            bool vrcRunning = Process.GetProcessesByName("VRChat").Length > 0;
            bool svrRunning = Process.GetProcessesByName("vrserver").Length > 0 &&
                              Process.GetProcessesByName("vrcompositor").Length > 0;
            bool oscDisabledInLog = false;

            int packetsSnapshot;
            lock (_stateLock) packetsSnapshot = _packetsReceived;

            if (packetsSnapshot == 0)
            {
                oscDisabledInLog = DetectVrChatOscDisabledFromLog();
            }

            OscDiagnosticInfo? emit = null;
            lock (_stateLock)
            {
                bool changed = forceEmit ||
                               _vrChatRunning != vrcRunning ||
                               _steamVrRunning != svrRunning ||
                               _vrChatOscDisabledInLog != oscDisabledInLog;
                _vrChatRunning = vrcRunning;
                _steamVrRunning = svrRunning;
                _vrChatOscDisabledInLog = oscDisabledInLog;
                if (changed)
                {
                    emit = new OscDiagnosticInfo(_packetsReceived, _vrChatRunning, _vrChatOscDisabledInLog, _lastMuteDeltaMs, _steamVrRunning);
                }
            }

            if (emit != null) DiagnosticsChanged?.Invoke(emit);
        }
        catch { }
    }

    private static bool DetectVrChatOscDisabledFromLog()
    {
        try
        {
            string localLow = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                "AppData", "LocalLow", "VRChat", "VRChat");
            if (!Directory.Exists(localLow)) return false;

            var latest = new DirectoryInfo(localLow)
                .GetFiles("output_log_*.txt")
                .OrderByDescending(f => f.LastWriteTimeUtc)
                .FirstOrDefault();
            if (latest == null) return false;

            using var fs = new FileStream(latest.FullName, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
            using var reader = new StreamReader(fs);
            int linesRead = 0;
            while (!reader.EndOfStream && linesRead < 250)
            {
                string? line = reader.ReadLine();
                linesRead++;
                if (line == null) break;
                if (line.Contains("OSC enabled: False", StringComparison.OrdinalIgnoreCase)) return true;
                if (line.Contains("OSC enabled: True", StringComparison.OrdinalIgnoreCase)) return false;
            }
        }
        catch { }
        return false;
    }

    private static bool TryReadBool(OscMessageValues m, out bool value)
    {
        value = false;
        if (m.ElementCount <= 0) return false;
        try
        {
            var tag = m.GetTypeTag(0);
            value = tag switch
            {
                TypeTag.True => true,
                TypeTag.False => false,
                TypeTag.Int32 => m.ReadIntElement(0) != 0,
                TypeTag.Float32 => m.ReadFloatElement(0) > 0.5f,
                _ => m.ReadBooleanElement(0)
            };
            return true;
        }
        catch
        {
            try
            {
                value = m.ReadBooleanElement(0);
                return true;
            }
            catch
            {
                return false;
            }
        }
    }

    private void ListenLoop()
    {
        while (_running)
        {
            try { _oscServer?.Update(); } catch { }
            try { _legacyOscServer?.Update(); } catch { }

            long now = Environment.TickCount64;
            if (now - _lastDiagPollTick >= 4000)
            {
                _lastDiagPollTick = now;
                RefreshEnvironmentDiagnostics();
            }

            Thread.Sleep(20);
        }
    }

    public void Dispose()
    {
        _running = false;
        try { _legacyOscServer?.Dispose(); } catch { }
        try { _oscServer?.Dispose(); } catch { }
        try { _oscQuery?.Dispose(); } catch { }
    }
}
