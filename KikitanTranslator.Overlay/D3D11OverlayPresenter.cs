using System.Runtime.InteropServices;
using Valve.VR;

namespace KikitanTranslator.Overlay;

/// <summary>
/// Zero-dependency Direct3D 11 double-buffered texture presenter for OpenVR overlays.
/// Uploads premultiplied BGRA8888 frames directly to an off-screen GPU back buffer,
/// flushes the D3D11 immediate context, and atomically swaps the texture handle passed
/// to OpenVR via SetOverlayTexture — eliminating the blank-frame flicker caused by
/// SetOverlayFromFile / SetOverlayRaw texture invalidation and dynamic resizing.
/// </summary>
internal sealed unsafe class D3D11OverlayPresenter : IDisposable
{
    private const uint D3D_DRIVER_TYPE_UNKNOWN = 0;
    private const uint D3D_DRIVER_TYPE_HARDWARE = 1;
    private const uint D3D11_CREATE_DEVICE_BGRA_SUPPORT = 0x20;
    private const uint D3D11_SDK_VERSION = 7;
    private const uint DXGI_FORMAT_B8G8R8A8_UNORM = 87;
    private const uint D3D11_USAGE_DEFAULT = 0;
    private const uint D3D11_BIND_SHADER_RESOURCE = 0x8;
    private const uint D3D11_BIND_RENDER_TARGET = 0x20;

    private static readonly Guid IID_IDXGIFactory1 = new("770aae78-f26f-4dba-a829-253c83d1b387");

    [StructLayout(LayoutKind.Sequential)]
    private struct D3D11_TEXTURE2D_DESC
    {
        public uint Width;
        public uint Height;
        public uint MipLevels;
        public uint ArraySize;
        public uint Format;
        public uint SampleCount;
        public uint SampleQuality;
        public uint Usage;
        public uint BindFlags;
        public uint CpuAccessFlags;
        public uint MiscFlags;
    }

    [DllImport("d3d11.dll", ExactSpelling = true)]
    private static extern int D3D11CreateDevice(
        IntPtr pAdapter,
        uint driverType,
        IntPtr software,
        uint flags,
        uint* pFeatureLevels,
        uint featureLevels,
        uint sdkVersion,
        out IntPtr ppDevice,
        out uint pFeatureLevel,
        out IntPtr ppImmediateContext);

    [DllImport("dxgi.dll", ExactSpelling = true)]
    private static extern int CreateDXGIFactory1(ref Guid riid, out IntPtr ppFactory);

    private IntPtr _device;
    private IntPtr _context;
    private readonly IntPtr[] _textures = new IntPtr[2];
    private int _width;
    private int _height;
    private int _writeIndex;
    private bool _disposed;

    public bool IsReady => !_disposed && _device != IntPtr.Zero && _context != IntPtr.Zero;

    public static D3D11OverlayPresenter? TryCreate(int preferredAdapterIndex)
    {
        IntPtr adapter = IntPtr.Zero;
        if (preferredAdapterIndex >= 0)
        {
            adapter = TryGetDxgiAdapter(preferredAdapterIndex);
        }

        try
        {
            var presenter = new D3D11OverlayPresenter();
            if (presenter.InitializeDevice(adapter))
            {
                return presenter;
            }
            presenter.Dispose();

            // Retry with default hardware adapter if preferred adapter failed
            if (adapter != IntPtr.Zero)
            {
                var fallback = new D3D11OverlayPresenter();
                if (fallback.InitializeDevice(IntPtr.Zero))
                {
                    return fallback;
                }
                fallback.Dispose();
            }
        }
        finally
        {
            ReleaseCom(ref adapter);
        }

        return null;
    }

    private static IntPtr TryGetDxgiAdapter(int adapterIndex)
    {
        IntPtr factory = IntPtr.Zero;
        try
        {
            var iid = IID_IDXGIFactory1;
            int hr = CreateDXGIFactory1(ref iid, out factory);
            if (hr < 0 || factory == IntPtr.Zero) return IntPtr.Zero;

            // IDXGIFactory::EnumAdapters is vtable slot 7
            void** vtbl = *(void***)factory;
            var enumAdapters = (delegate* unmanaged[Stdcall]<IntPtr, uint, IntPtr*, int>)vtbl[7];
            IntPtr adapter = IntPtr.Zero;
            hr = enumAdapters(factory, (uint)adapterIndex, &adapter);
            return hr >= 0 ? adapter : IntPtr.Zero;
        }
        catch
        {
            return IntPtr.Zero;
        }
        finally
        {
            ReleaseCom(ref factory);
        }
    }

    private bool InitializeDevice(IntPtr adapter)
    {
        uint* featureLevels = stackalloc uint[4] { 0xB100, 0xB000, 0xA100, 0xA000 };
        uint driverType = adapter != IntPtr.Zero ? D3D_DRIVER_TYPE_UNKNOWN : D3D_DRIVER_TYPE_HARDWARE;

        int hr = D3D11CreateDevice(
            adapter,
            driverType,
            IntPtr.Zero,
            D3D11_CREATE_DEVICE_BGRA_SUPPORT,
            featureLevels,
            4,
            D3D11_SDK_VERSION,
            out _device,
            out _,
            out _context);

        return hr >= 0 && _device != IntPtr.Zero && _context != IntPtr.Zero;
    }

    public bool EnsureTextures(int width, int height)
    {
        if (!IsReady || width <= 0 || height <= 0) return false;
        if (_width == width && _height == height && _textures[0] != IntPtr.Zero && _textures[1] != IntPtr.Zero)
            return true;

        ReleaseTextures();

        var desc = new D3D11_TEXTURE2D_DESC
        {
            Width = (uint)width,
            Height = (uint)height,
            MipLevels = 1,
            ArraySize = 1,
            Format = DXGI_FORMAT_B8G8R8A8_UNORM,
            SampleCount = 1,
            SampleQuality = 0,
            Usage = D3D11_USAGE_DEFAULT,
            BindFlags = D3D11_BIND_SHADER_RESOURCE | D3D11_BIND_RENDER_TARGET,
            CpuAccessFlags = 0,
            MiscFlags = 0
        };

        // ID3D11Device::CreateTexture2D is vtable slot 5
        void** deviceVtbl = *(void***)_device;
        var createTex2D = (delegate* unmanaged[Stdcall]<IntPtr, D3D11_TEXTURE2D_DESC*, IntPtr, IntPtr*, int>)deviceVtbl[5];

        for (int i = 0; i < 2; i++)
        {
            IntPtr tex = IntPtr.Zero;
            int hr = createTex2D(_device, &desc, IntPtr.Zero, &tex);
            if (hr < 0 || tex == IntPtr.Zero)
            {
                ReleaseTextures();
                return false;
            }
            _textures[i] = tex;
        }

        _width = width;
        _height = height;
        _writeIndex = 0;
        return true;
    }

    /// <summary>
    /// Uploads BGRA8888 pixels into the off-screen back texture and flushes the D3D11 queue.
    /// Returns the ready ID3D11Texture2D pointer and swaps the ping-pong index.
    /// </summary>
    public bool UploadToBackBuffer(byte[] bgraPixels, int width, int height, out IntPtr texturePtr)
    {
        texturePtr = IntPtr.Zero;
        if (!EnsureTextures(width, height)) return false;
        if (bgraPixels.Length < width * height * 4) return false;

        int idx = _writeIndex;
        IntPtr targetTexture = _textures[idx];
        if (targetTexture == IntPtr.Zero) return false;

        void** ctxVtbl = *(void***)_context;
        // ID3D11DeviceContext::UpdateSubresource is vtable slot 48
        var updateSubresource = (delegate* unmanaged[Stdcall]<IntPtr, IntPtr, uint, IntPtr, IntPtr, uint, uint, void>)ctxVtbl[48];
        // ID3D11DeviceContext::Flush is vtable slot 111
        var flush = (delegate* unmanaged[Stdcall]<IntPtr, void>)ctxVtbl[111];

        fixed (byte* pPixels = bgraPixels)
        {
            updateSubresource(_context, targetTexture, 0, IntPtr.Zero, (IntPtr)pPixels, (uint)(width * 4), 0);
        }

        // Flush GPU commands so SteamVR compositor never samples an incomplete upload
        flush(_context);

        texturePtr = targetTexture;
        _writeIndex = idx ^ 1;
        return true;
    }

    /// <summary>
    /// Uploads BGRA8888 pixels to the off-screen back texture, flushes the GPU queue,
    /// and atomically presents the completed texture to OpenVR.
    /// </summary>
    public bool SubmitFrame(ulong overlayHandle, byte[] bgraPixels, int width, int height)
    {
        if (!UploadToBackBuffer(bgraPixels, width, height, out IntPtr targetTexture))
            return false;

        var vrTex = new Texture_t
        {
            handle = targetTexture,
            eType = ETextureType.DirectX,
            eColorSpace = EColorSpace.Auto
        };

        var err = OpenVR.Overlay.SetOverlayTexture(overlayHandle, ref vrTex);
        if (err != EVROverlayError.None)
        {
            Console.WriteLine($"OpenVR SetOverlayTexture failed: {err}");
            return false;
        }

        return true;
    }

    private void ReleaseTextures()
    {
        for (int i = 0; i < _textures.Length; i++)
        {
            ReleaseCom(ref _textures[i]);
        }
        _width = 0;
        _height = 0;
    }

    private static void ReleaseCom(ref IntPtr ptr)
    {
        if (ptr == IntPtr.Zero) return;
        try
        {
            // IUnknown::Release is vtable slot 2
            void** vtbl = *(void***)ptr;
            var release = (delegate* unmanaged[Stdcall]<IntPtr, uint>)vtbl[2];
            release(ptr);
        }
        catch { }
        ptr = IntPtr.Zero;
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        ReleaseTextures();
        ReleaseCom(ref _context);
        ReleaseCom(ref _device);
    }
}
