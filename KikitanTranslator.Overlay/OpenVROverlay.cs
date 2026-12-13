using System.Runtime.InteropServices;
using Valve.VR;
using Application = OVRSharp.Application;

namespace KikitanTranslator.Overlay;

public class OpenVROverlay : Application, IDisposable
{
    private readonly OVRSharp.Overlay _overlay;
    private readonly object _frameLock = new();
    private readonly AutoResetEvent _signal = new(false);

    private byte[]? _pendingBgra;
    private int _pendingWidth;
    private int _pendingHeight;
    private bool _hasUpdate;
    private bool _clearRequested;
    private long _hideAtTick;
    private volatile bool _stopped;
    private bool _disposed;

    private D3D11OverlayPresenter? _d3dPresenter;
    private bool _d3dInitAttempted;
    private byte[]? _rgbaFallbackBuffer;

    private float _overlayDistance = -1.5f;
    private float _verticalOffset = -0.42f;
    private float _horizontalOffset = 0f;
    private float _widthInMeters = 0.68f;
    private float _alpha = 0.94f;
    private volatile bool _layoutDirty;

    // Native SteamVR controller double-tap (ApplicationMenu button) fallback when VRChat OSC is off
    private readonly bool[] _prevMenuPressed = new bool[64];
    private long _lastMenuTapTick;
    private long _lastControllerFireTick;
    private EventWaitHandle? _toggleSignalEvent;

    public OpenVROverlay() : base(ApplicationType.Overlay)
    {
        OverlayLog.Write("OpenVR initialized; creating kikitan-overlay");

        _overlay = new OVRSharp.Overlay("kikitan-overlay", "Kikitan Overlay");
        _overlay.WidthInMeters = _widthInMeters;
        _overlay.Alpha = _alpha;
        _overlay.SetFlag(VROverlayFlags.IsPremultiplied, true);
        _overlay.SetFlag(VROverlayFlags.SendVRSmoothScrollEvents, false);
        try
        {
            _toggleSignalEvent = new EventWaitHandle(false, EventResetMode.AutoReset, "KikitanVrControllerToggleEvent");
        }
        catch { }
        UpdateOverlayTransforms();
    }

    public void UpdateLayout(int distanceCm, int verticalCm, int horizontalCm, int widthCm, int opacityPercent)
    {
        float dist = -Math.Clamp(distanceCm <= 0 ? 150 : distanceCm, 80, 250) / 100f;
        float vert = Math.Clamp(verticalCm, -80, 60) / 100f;
        float horiz = Math.Clamp(horizontalCm, -60, 60) / 100f;
        float width = Math.Clamp(widthCm <= 0 ? 68 : widthCm, 35, 120) / 100f;
        float alpha = Math.Clamp(0.55f + (Math.Clamp(opacityPercent, 0, 100) / 100f) * 0.45f, 0.55f, 1.0f);

        lock (_frameLock)
        {
            if (MathF.Abs(dist - _overlayDistance) > 0.005f ||
                MathF.Abs(vert - _verticalOffset) > 0.005f ||
                MathF.Abs(horiz - _horizontalOffset) > 0.005f ||
                MathF.Abs(width - _widthInMeters) > 0.005f ||
                MathF.Abs(alpha - _alpha) > 0.01f)
            {
                _overlayDistance = dist;
                _verticalOffset = vert;
                _horizontalOffset = horiz;
                _widthInMeters = width;
                _alpha = alpha;
                _layoutDirty = true;
                _signal.Set();
            }
        }
    }

    private void UpdateOverlayTransforms()
    {
        if (OpenVR.Overlay == null) return;

        _overlay.WidthInMeters = _widthInMeters;
        _overlay.Alpha = _alpha;

        var overlayTransform = new HmdMatrix34_t
        {
            m0 = 1, m1 = 0, m2 = 0, m3 = _horizontalOffset,
            m4 = 0, m5 = 1, m6 = 0, m7 = _verticalOffset,
            m8 = 0, m9 = 0, m10 = 1, m11 = _overlayDistance
        };

        OpenVR.Overlay.SetOverlayTransformTrackedDeviceRelative(
            _overlay.Handle, OpenVR.k_unTrackedDeviceIndex_Hmd, ref overlayTransform);
    }

    private void PollNativeControllerDoubleTap()
    {
        var sys = OpenVR.System;
        if (sys == null || _toggleSignalEvent == null) return;

        ulong menuMask = 1UL << (int)EVRButtonId.k_EButton_ApplicationMenu;
        uint stateSize = (uint)Marshal.SizeOf<VRControllerState_t>();
        long now = Environment.TickCount64;

        for (uint idx = 1; idx < OpenVR.k_unMaxTrackedDeviceCount && idx < 64; idx++)
        {
            if (sys.GetTrackedDeviceClass(idx) != ETrackedDeviceClass.Controller) continue;
            var state = default(VRControllerState_t);
            if (!sys.GetControllerState(idx, ref state, stateSize)) continue;

            bool pressed = (state.ulButtonPressed & menuMask) != 0;
            bool wasPressed = _prevMenuPressed[idx];
            _prevMenuPressed[idx] = pressed;

            if (pressed && !wasPressed)
            {
                if (_lastMenuTapTick > 0 &&
                    (now - _lastMenuTapTick) <= 550 &&
                    (now - _lastControllerFireTick) > 1100)
                {
                    _lastMenuTapTick = 0;
                    _lastControllerFireTick = now;
                    OverlayLog.Write($"Native SteamVR controller double-tap detected (device={idx})");
                    try { _toggleSignalEvent.Set(); } catch { }
                }
                else
                {
                    _lastMenuTapTick = now;
                }
            }
        }
    }

    public void SetOverlayFrame(byte[] bgraPixels, int width, int height, int timeMs)
    {
        if (_stopped) return;
        lock (_frameLock)
        {
            _pendingBgra = bgraPixels;
            _pendingWidth = width;
            _pendingHeight = height;
            _hideAtTick = Environment.TickCount64 + Math.Max(2000, timeMs);
            _hasUpdate = true;
            _clearRequested = false;
        }
        _signal.Set();
    }

    public void ClearOverlay()
    {
        if (_stopped) return;
        lock (_frameLock)
        {
            _pendingBgra = null;
            _hasUpdate = false;
            _clearRequested = true;
            _hideAtTick = 0;
        }
        _signal.Set();
    }

    public void Stop()
    {
        if (_stopped) return;
        _stopped = true;
        _signal.Set();
    }

    private bool SubmitFrame(byte[] bgraPixels, int width, int height)
    {
        if (!_d3dInitAttempted)
        {
            _d3dInitAttempted = true;
            int adapterIndex = -1;
            try
            {
                OpenVR.System?.GetDXGIOutputInfo(ref adapterIndex);
            }
            catch { }

            _d3dPresenter = D3D11OverlayPresenter.TryCreate(adapterIndex);
            OverlayLog.Write(_d3dPresenter != null
                ? $"OpenVR overlay using D3D11 double-buffered presenter (adapter={adapterIndex})"
                : "OpenVR overlay D3D11 unavailable; falling back to SetOverlayRaw");
        }

        if (_d3dPresenter != null)
        {
            if (_d3dPresenter.SubmitFrame(_overlay.Handle, bgraPixels, width, height))
            {
                return true;
            }

            // If D3D11 submission ever fails (e.g. device lost), dispose and fall back cleanly
            _d3dPresenter.Dispose();
            _d3dPresenter = null;
        }

        return SubmitRawFallback(bgraPixels, width, height);
    }

    private bool SubmitRawFallback(byte[] bgraPixels, int width, int height)
    {
        int byteCount = width * height * 4;
        if (bgraPixels.Length < byteCount) return false;

        if (_rgbaFallbackBuffer == null || _rgbaFallbackBuffer.Length != byteCount)
        {
            _rgbaFallbackBuffer = new byte[byteCount];
        }

        // Convert BGRA8888 -> RGBA8888 into reusable buffer
        for (int i = 0; i < byteCount; i += 4)
        {
            _rgbaFallbackBuffer[i] = bgraPixels[i + 2];
            _rgbaFallbackBuffer[i + 1] = bgraPixels[i + 1];
            _rgbaFallbackBuffer[i + 2] = bgraPixels[i];
            _rgbaFallbackBuffer[i + 3] = bgraPixels[i + 3];
        }

        var pin = GCHandle.Alloc(_rgbaFallbackBuffer, GCHandleType.Pinned);
        try
        {
            var err = OpenVR.Overlay.SetOverlayRaw(_overlay.Handle, pin.AddrOfPinnedObject(), (uint)width, (uint)height, 4);
            if (err != EVROverlayError.None)
            {
                OverlayLog.Write($"OpenVR SetOverlayRaw failed: {err}");
                return false;
            }
            return true;
        }
        finally
        {
            pin.Free();
        }
    }

    public void ImageLoop()
    {
        bool isVisible = false;

        try
        {
            while (!_stopped)
            {
                _signal.WaitOne(50);
                if (_stopped) break;

                try { PollNativeControllerDoubleTap(); } catch { }

                byte[]? bgraToSubmit = null;
                int width = 0;
                int height = 0;
                bool clear = false;
                bool applyLayout = false;
                long hideAt;

                lock (_frameLock)
                {
                    if (_layoutDirty)
                    {
                        applyLayout = true;
                        _layoutDirty = false;
                    }
                    if (_clearRequested)
                    {
                        clear = true;
                        _clearRequested = false;
                    }
                    else if (_hasUpdate && _pendingBgra != null)
                    {
                        bgraToSubmit = _pendingBgra;
                        width = _pendingWidth;
                        height = _pendingHeight;
                        _pendingBgra = null;
                        _hasUpdate = false;
                    }
                    hideAt = _hideAtTick;
                }

                if (applyLayout)
                {
                    try { UpdateOverlayTransforms(); } catch { }
                }

                if (clear)
                {
                    if (isVisible)
                    {
                        try { _overlay.Hide(); } catch { }
                        isVisible = false;
                    }
                    continue;
                }

                if (bgraToSubmit != null)
                {
                    try
                    {
                        // Upload texture BEFORE showing so OpenVR never displays an empty or stale frame
                        if (SubmitFrame(bgraToSubmit, width, height) && !isVisible)
                        {
                            UpdateOverlayTransforms();
                            _overlay.Show();
                            isVisible = true;
                        }
                    }
                    catch (Exception ex)
                    {
                        OverlayLog.Write($"OpenVR overlay update error: {ex.Message}");
                    }
                }
                else if (isVisible && hideAt > 0 && Environment.TickCount64 >= hideAt)
                {
                    try { _overlay.Hide(); } catch { }
                    isVisible = false;
                }
            }
        }
        finally
        {
            CleanupOpenVrResources();
        }
    }

    private void CleanupOpenVrResources()
    {
        if (_disposed) return;
        _disposed = true;
        try { _overlay.Hide(); } catch { }
        try { _overlay.Destroy(); } catch { }
        try { _d3dPresenter?.Dispose(); } catch { }
        _d3dPresenter = null;
        try { _toggleSignalEvent?.Dispose(); } catch { }
        _toggleSignalEvent = null;
        try { Shutdown(); } catch { }
        OverlayLog.Write("OpenVR overlay resources released");
    }

    public void Dispose()
    {
        Stop();
        CleanupOpenVrResources();
        _signal.Dispose();
    }
}

internal static class OverlayLog
{
    private static readonly object LockObj = new();
    private static readonly string LogPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "Kikitan Translator",
        "logs",
        "overlay.log");

    public static void Write(string message)
    {
        string line = $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff}] {message}";
        Console.WriteLine(line);
        try
        {
            lock (LockObj)
            {
                var dir = Path.GetDirectoryName(LogPath);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                File.AppendAllText(LogPath, line + Environment.NewLine);
            }
        }
        catch { }
    }
}
