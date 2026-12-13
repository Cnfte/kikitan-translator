using System.Diagnostics;
using KikitanTranslator.Overlay;

public class OverlayServer
{
    private const int MaxEntries = 24;
    private const long IdleHideMs = 28_000;
    private const long VrInterimMinIntervalMs = 120;

    private Form1? _form;
    private volatile OpenVROverlay? _openVrOverlay;
    private int _screenWidth = 1920;
    private int _screenHeight = 1080;
    private float _dpiScale = 1.0f;

    private readonly object _stateLock = new();
    private readonly List<OverlayChatEntry> _entries = [];
    private int _activeOtherIndex = -1;
    private int _activeSelfIndex = -1;
    private long _lastActivityTick;

    private float _scrollOffset;
    private float _targetScrollOffset;

    private bool _desktopEnabled = true;
    private int _overlayPosition;
    private int _vrDistanceCm = 150;
    private int _vrVerticalCm = -42;
    private int _vrHorizontalCm;
    private int _vrWidthCm = 68;
    private BubbleTheme _theme = new(false, 55, 0, false, true, 100, false);
    private bool _hasShownOnce;
    private bool _loopsStarted;

    private long _lastVrRenderTick;
    private bool _vrNeedsImmediate;
    private bool _vrHasPendingInterim;

    public void StartForm(Form1 form, Rectangle workArea)
    {
        _form = form;
        _screenWidth = workArea.Width;
        _screenHeight = workArea.Height;
        _dpiScale = Math.Clamp(form.DeviceDpi / 96f, 1.0f, 3.0f);
        StartLoops();
    }

    public void StartLoops()
    {
        if (_loopsStarted) return;
        _loopsStarted = true;
        Task.Run(RunSteamVrWatcherLoop);
        Task.Run(RunPipeLoop);
    }

    /// <summary>
    /// Continuously watches for SteamVR (vrserver + vrcompositor) starting or restarting.
    /// Ensures the VR overlay hot-attaches even when Kikitan launches at Windows boot
    /// or stays minimized in the system tray long before SteamVR is opened.
    /// </summary>
    private async Task RunSteamVrWatcherLoop()
    {
        while (true)
        {
            try
            {
                bool steamVrRunning =
                    Process.GetProcessesByName("vrserver").Length > 0 &&
                    Process.GetProcessesByName("vrcompositor").Length > 0;

                if (steamVrRunning && _openVrOverlay == null)
                {
                    try
                    {
                        var vr = new OpenVROverlay();
                        lock (_stateLock)
                        {
                            vr.UpdateLayout(_vrDistanceCm, _vrVerticalCm, _vrHorizontalCm, _vrWidthCm, _theme.GlassOpacity);
                        }
                        _openVrOverlay = vr;
                        _ = Task.Run(vr.ImageLoop);
                        OverlayLog.Write("SteamVR detected; VR overlay attached");

                        // Immediately render any currently visible subtitles into the newly attached VR overlay
                        lock (_stateLock)
                        {
                            if (_entries.Count > 0)
                            {
                                _vrNeedsImmediate = true;
                            }
                        }
                    }
                    catch (Exception ex)
                    {
                        OverlayLog.Write($"SteamVR attach pending (will retry): {ex.Message}");
                    }
                }
                else if (!steamVrRunning && _openVrOverlay != null)
                {
                    OverlayLog.Write("SteamVR exited; detaching VR overlay");
                    var old = _openVrOverlay;
                    _openVrOverlay = null;
                    try { old.Stop(); } catch { }
                }
            }
            catch (Exception ex)
            {
                OverlayLog.Write($"SteamVR watcher error: {ex.Message}");
            }

            await Task.Delay(2000);
        }
    }

    private async Task RunPipeLoop()
    {
        OverlayReader? reader = null;
        while (reader == null)
        {
            try
            {
                reader = new OverlayReader();
            }
            catch
            {
                await Task.Delay(200);
            }
        }

        while (true)
        {
            bool animating;
            lock (_stateLock)
            {
                animating = MathF.Abs(_targetScrollOffset - _scrollOffset) > 0.5f;
            }
            await Task.Delay(animating ? 20 : 45);

            var poll = reader.Poll();
            bool shouldRenderDesktop = false;
            bool shouldRenderVr = false;

            long now = Environment.TickCount64;
            if (poll is { } update)
            {
                lock (_stateLock)
                {
                    bool prevDesktopEnabled = _desktopEnabled;
                    int prevPosition = _overlayPosition;
                    var prevTheme = _theme;

                    _desktopEnabled = update.Header.HasFlag(OverlayPipeHeader.FlagDesktopEnabled);
                    _overlayPosition = Math.Clamp(update.Header.Position, 0, 5);
                    _vrDistanceCm = update.Header.VrDistanceCm > 0 ? update.Header.VrDistanceCm : 150;
                    _vrVerticalCm = update.Header.VrVerticalCm;
                    _vrHorizontalCm = update.Header.VrHorizontalCm;
                    _vrWidthCm = update.Header.VrWidthCm > 0 ? update.Header.VrWidthCm : 68;

                    _theme = new BubbleTheme(
                        LightMode: update.Header.HasFlag(OverlayPipeHeader.FlagLightMode),
                        GlassOpacity: update.Header.Opacity,
                        UiLangCode: update.Header.UiLangCode,
                        SpeechToTextOnly: update.Header.HasFlag(OverlayPipeHeader.FlagSpeechToTextOnly),
                        NoLanguageSpace: update.Header.HasFlag(OverlayPipeHeader.FlagNoLanguageSpace),
                        ScalePercent: update.Header.ScalePercent > 0 ? update.Header.ScalePercent : 100,
                        OverlayTranslationOnly: update.Header.HasFlag(OverlayPipeHeader.FlagOverlayTranslationOnly));

                    _openVrOverlay?.UpdateLayout(_vrDistanceCm, _vrVerticalCm, _vrHorizontalCm, _vrWidthCm, _theme.GlassOpacity);

                    bool themeChanged = _theme != prevTheme;
                    bool desktopPrefsChanged = themeChanged || _desktopEnabled != prevDesktopEnabled || _overlayPosition != prevPosition;

                    if (update.ClearRequested)
                    {
                        ClearHistoryLocked();
                        shouldRenderDesktop = true;
                        _vrNeedsImmediate = true;
                        _vrHasPendingInterim = false;
                    }

                    foreach (var ev in update.NewEvents)
                    {
                        bool wasEmpty = _entries.Count == 0;
                        if (ApplyEventLocked(ev, now))
                        {
                            shouldRenderDesktop = true;
                            if (ev.IsFinal || wasEmpty)
                            {
                                _vrNeedsImmediate = true;
                                _vrHasPendingInterim = false;
                            }
                            else
                            {
                                _vrHasPendingInterim = true;
                            }
                        }
                    }

                    // Theme/toggle updates should refresh visible overlays immediately
                    if (_entries.Count > 0)
                    {
                        if (desktopPrefsChanged) shouldRenderDesktop = true;
                        if (themeChanged) _vrNeedsImmediate = true;
                    }
                }
            }

            lock (_stateLock)
            {
                // Pause auto-hide while the user is hovering the mouse over the PC subtitle card to read back
                if (_entries.Count > 0 && _form?.IsCursorOverCard() == true)
                {
                    _lastActivityTick = now;
                }
                // Auto-hide and reset conversation after prolonged silence
                if (_entries.Count > 0 && _lastActivityTick > 0 && (now - _lastActivityTick) >= IdleHideMs)
                {
                    ClearHistoryLocked();
                    shouldRenderDesktop = true;
                    _vrNeedsImmediate = true;
                    _vrHasPendingInterim = false;
                }
                else if (MathF.Abs(_targetScrollOffset - _scrollOffset) > 0.5f)
                {
                    float delta = _targetScrollOffset - _scrollOffset;
                    _scrollOffset = MathF.Abs(delta) <= 1.2f ? _targetScrollOffset : _scrollOffset + delta * 0.30f;
                    shouldRenderDesktop = true;
                }

                if (_vrNeedsImmediate || (_vrHasPendingInterim && (now - _lastVrRenderTick) >= VrInterimMinIntervalMs))
                {
                    shouldRenderVr = true;
                    _vrNeedsImmediate = false;
                    _vrHasPendingInterim = false;
                    _lastVrRenderTick = now;
                }
            }

            if (shouldRenderDesktop || shouldRenderVr)
            {
                RenderCurrentState(renderDesktop: shouldRenderDesktop, renderVr: shouldRenderVr);
            }
        }
    }

    private bool ApplyEventLocked(OverlayEventSlot ev, long now)
    {
        string orig = ev.Original.Trim();
        string trans = ev.Translation.Trim();
        if (orig.Length == 0 && trans.Length == 0) return false;

        bool isOther = ev.IsOther;
        bool isFinal = ev.IsFinal;
        ref int activeIdx = ref (isOther ? ref _activeOtherIndex : ref _activeSelfIndex);
        var next = new OverlayChatEntry(isOther, orig, trans, isFinal);

        if (activeIdx >= 0 && activeIdx < _entries.Count)
        {
            bool unchanged = _entries[activeIdx] == next;
            _entries[activeIdx] = next;
            if (isFinal) activeIdx = -1;
            _lastActivityTick = now;
            return !unchanged;
        }

        // Deduplicate back-to-back identical final events
        if (isFinal && _entries.Count > 0 && _entries[^1] == next)
        {
            _lastActivityTick = now;
            return false;
        }

        _entries.Add(next);
        activeIdx = isFinal ? -1 : _entries.Count - 1;

        // Trim oldest entries beyond cap while keeping active indices aligned
        while (_entries.Count > MaxEntries)
        {
            _entries.RemoveAt(0);
            if (_activeOtherIndex >= 0) _activeOtherIndex--;
            if (_activeSelfIndex >= 0) _activeSelfIndex--;
        }

        _lastActivityTick = now;
        return true;
    }

    private void ClearHistoryLocked()
    {
        _entries.Clear();
        _activeOtherIndex = -1;
        _activeSelfIndex = -1;
        _scrollOffset = 0f;
        _targetScrollOffset = 0f;
        _lastActivityTick = 0;
    }

    private void RenderCurrentState(bool renderDesktop, bool renderVr)
    {
        OverlayChatEntry[] snapshot;
        BubbleTheme theme;
        bool desktopEnabled;
        int overlayPosition;
        float currentScroll;

        lock (_stateLock)
        {
            snapshot = _entries.ToArray();
            theme = _theme;
            desktopEnabled = _desktopEnabled;
            overlayPosition = _overlayPosition;
            currentScroll = _scrollOffset;
        }

        var vrOverlay = _openVrOverlay;

        if (snapshot.Length == 0)
        {
            _form?.ClearOverlay();
            if (renderVr) vrOverlay?.ClearOverlay();
            return;
        }

        if (renderDesktop && _form != null)
        {
            if (!desktopEnabled)
            {
                if (_hasShownOnce) _form.ClearOverlay();
            }
            else
            {
                var frame = OverlayBubbleRenderer.RenderConversation(
                    snapshot,
                    currentScroll,
                    _screenWidth,
                    _screenHeight,
                    theme,
                    encodePngForVr: false,
                    encodeBgraForDesktop: true,
                    dpiScale: _dpiScale,
                    snapToBottom: false);

                if (frame is { } f)
                {
                    lock (_stateLock)
                    {
                        _targetScrollOffset = f.MaxScroll;
                        if (_scrollOffset > f.MaxScroll) _scrollOffset = f.MaxScroll;
                    }

                    _hasShownOnce = true;
                    _form.PresentFrame(f.BgraPremulPixels, f.Width, f.Height, overlayPosition);
                }
                else if (_hasShownOnce)
                {
                    _form.ClearOverlay();
                }
            }
        }

        if (renderVr && vrOverlay != null)
        {
            var vrFrame = OverlayBubbleRenderer.RenderConversation(
                snapshot,
                0f,
                _screenWidth,
                _screenHeight,
                theme,
                encodePngForVr: true,
                encodeBgraForDesktop: false,
                snapToBottom: true);

            if (vrFrame is { BgraPremulPixels.Length: > 0 } vf)
            {
                vrOverlay.SetOverlayFrame(vf.BgraPremulPixels, vf.Width, vf.Height, 32_000);
            }
        }
    }
}
