using System.Runtime.InteropServices;
using Valve.VR;
using Application = OVRSharp.Application;

namespace KikitanTranslator.Overlay;

public class OpenVROverlay : Application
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

    private D3D11OverlayPresenter? _d3dPresenter;
    private bool _d3dInitAttempted;
    private byte[]? _rgbaFallbackBuffer;

    private readonly float _overlayDistance = -1.5f;
    private readonly float _verticalOffset = -0.48f;

    public OpenVROverlay() : base(ApplicationType.Overlay)
    {
        Console.WriteLine("Starting overlay...");

        _overlay = new OVRSharp.Overlay("kikitan-overlay", "Kikitan Overlay");
        _overlay.WidthInMeters = 0.68f;
        _overlay.Alpha = 0.94f;
        _overlay.SetFlag(VROverlayFlags.IsPremultiplied, true);
        _overlay.SetFlag(VROverlayFlags.SendVRSmoothScrollEvents, false);
        UpdateOverlayTransforms();
    }

    private void UpdateOverlayTransforms()
    {
        if (OpenVR.Overlay == null) return;

        var overlayTransform = new HmdMatrix34_t
        {
            m0 = 1, m1 = 0, m2 = 0, m3 = 0f,
            m4 = 0, m5 = 1, m6 = 0, m7 = _verticalOffset,
            m8 = 0, m9 = 0, m10 = 1, m11 = _overlayDistance
        };

        OpenVR.Overlay.SetOverlayTransformTrackedDeviceRelative(
            _overlay.Handle, OpenVR.k_unTrackedDeviceIndex_Hmd, ref overlayTransform);
    }

    public void SetOverlayFrame(byte[] bgraPixels, int width, int height, int timeMs)
    {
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
        lock (_frameLock)
        {
            _pendingBgra = null;
            _hasUpdate = false;
            _clearRequested = true;
            _hideAtTick = 0;
        }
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
            Console.WriteLine(_d3dPresenter != null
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

        // Convert BGRA8888 -> RGBA8888 in-place into reusable buffer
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
                Console.WriteLine($"OpenVR SetOverlayRaw failed: {err}");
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

        while (true)
        {
            int waitMs = isVisible ? 200 : 1000;
            _signal.WaitOne(waitMs);

            byte[]? bgraToSubmit = null;
            int width = 0;
            int height = 0;
            bool clear = false;
            long hideAt;

            lock (_frameLock)
            {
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

            if (clear)
            {
                if (isVisible)
                {
                    _overlay.Hide();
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
                    Console.WriteLine($"OpenVR overlay update error: {ex.Message}");
                }
            }
            else if (isVisible && hideAt > 0 && Environment.TickCount64 >= hideAt)
            {
                _overlay.Hide();
                isVisible = false;
            }
        }
    }
}
