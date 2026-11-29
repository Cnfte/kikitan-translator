using System.Runtime.InteropServices;
using Microsoft.Win32;
using Serilog;

namespace KikitanTranslator.Photino;

public static class StartupManager
{
    private const string RunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string ValueName = "KikitanTranslator";

    public static void SyncAutoStart(bool enabled)
    {
        if (!OperatingSystem.IsWindows()) return;

        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, writable: true)
                            ?? Registry.CurrentUser.CreateSubKey(RunKeyPath);
            if (key == null) return;

            if (enabled)
            {
                string? exePath = Environment.ProcessPath;
                if (!string.IsNullOrWhiteSpace(exePath) &&
                    exePath.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) &&
                    !Path.GetFileName(exePath).Equals("dotnet.exe", StringComparison.OrdinalIgnoreCase))
                {
                    key.SetValue(ValueName, $"\"{exePath}\" --minimized", RegistryValueKind.String);
                    Log.Information($"[BOOT] Enabled Windows auto-start (minimized): {exePath}");
                }
            }
            else
            {
                if (key.GetValue(ValueName) != null)
                {
                    key.DeleteValue(ValueName, throwOnMissingValue: false);
                    Log.Information("[BOOT] Disabled Windows auto-start");
                }
            }
        }
        catch (Exception ex)
        {
            Log.Warning($"[BOOT] Failed to update Windows startup registry: {ex.Message}");
        }
    }
}

/// <summary>
/// Pure Win32 system tray icon (zero WinForms dependency) so Kikitan can start silently on login,
/// hide to tray on close, and keep microphone passthrough + VR OSC controls running in the background.
/// </summary>
public sealed class TrayIconService : IDisposable
{
    private const uint WM_USER = 0x0400;
    private const uint WM_TRAYICON = WM_USER + 1;
    private const uint WM_NULL = 0x0000;
    private const uint WM_QUIT = 0x0012;
    private const uint WM_LBUTTONUP = 0x0202;
    private const uint WM_LBUTTONDBLCLK = 0x0203;
    private const uint WM_RBUTTONUP = 0x0205;

    private const uint NIM_ADD = 0x00000000;
    private const uint NIM_DELETE = 0x00000002;
    private const uint NIF_MESSAGE = 0x00000001;
    private const uint NIF_ICON = 0x00000002;
    private const uint NIF_TIP = 0x00000004;

    private const uint MF_STRING = 0x00000000;
    private const uint MF_SEPARATOR = 0x00000800;
    private const uint TPM_RIGHTBUTTON = 0x0002;
    private const uint TPM_RETURNCMD = 0x0100;

    private const uint CMD_SHOW = 1001;
    private const uint CMD_TOGGLE_LISTEN = 1002;
    private const uint CMD_TOGGLE_TTS = 1003;
    private const uint CMD_CLEAR_OVERLAY = 1004;
    private const uint CMD_EXIT = 1005;

    private readonly string _iconPath;
    private readonly Func<bool> _isListeningProvider;
    private readonly Func<bool> _isTtsEnabledProvider;

    private Thread? _thread;
    private uint _threadId;
    private IntPtr _hwnd;
    private IntPtr _hIcon;
    private WndProcDelegate? _wndProc;
    private volatile bool _disposed;
    private bool _iconAdded;

    public event Action? OnShowWindow;
    public event Action? OnToggleListening;
    public event Action? OnToggleTts;
    public event Action? OnClearOverlay;
    public event Action? OnExitRequested;

    public TrayIconService(string iconPath, Func<bool> isListeningProvider, Func<bool> isTtsEnabledProvider)
    {
        _iconPath = iconPath;
        _isListeningProvider = isListeningProvider;
        _isTtsEnabledProvider = isTtsEnabledProvider;

        if (OperatingSystem.IsWindows())
        {
            _thread = new Thread(TrayThreadMain)
            {
                IsBackground = true,
                Name = "KikitanTrayIconThread"
            };
            _thread.Start();
        }
    }

    private void TrayThreadMain()
    {
        try
        {
            _threadId = GetCurrentThreadId();
            _wndProc = TrayWndProc;

            string className = $"KikitanTrayClass_{Guid.NewGuid():N}";
            var wc = new WNDCLASSEXW
            {
                cbSize = (uint)Marshal.SizeOf<WNDCLASSEXW>(),
                lpfnWndProc = Marshal.GetFunctionPointerForDelegate(_wndProc),
                hInstance = GetModuleHandle(null),
                lpszClassName = className
            };

            if (RegisterClassExW(ref wc) == 0)
            {
                Log.Warning($"[TRAY] RegisterClassExW failed: err={Marshal.GetLastWin32Error()}");
                return;
            }

            _hwnd = CreateWindowExW(0, className, "KikitanTrayWindow", 0, 0, 0, 0, 0, IntPtr.Zero, IntPtr.Zero, wc.hInstance, IntPtr.Zero);
            if (_hwnd == IntPtr.Zero)
            {
                Log.Warning($"[TRAY] CreateWindowExW failed: err={Marshal.GetLastWin32Error()}");
                return;
            }

            if (File.Exists(_iconPath))
            {
                _hIcon = LoadImageW(IntPtr.Zero, _iconPath, 1 /* IMAGE_ICON */, 0, 0, 0x0010 /* LR_LOADFROMFILE */ | 0x0040 /* LR_DEFAULTSIZE */);
            }
            if (_hIcon == IntPtr.Zero)
            {
                _hIcon = LoadIconW(IntPtr.Zero, (IntPtr)32512 /* IDI_APPLICATION */);
            }

            var nid = new NOTIFYICONDATAW
            {
                cbSize = (uint)Marshal.SizeOf<NOTIFYICONDATAW>(),
                hWnd = _hwnd,
                uID = 1,
                uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP,
                uCallbackMessage = WM_TRAYICON,
                hIcon = _hIcon,
                szTip = "Kikitan Translator (左键显示 / 右键菜单)"
            };

            _iconAdded = Shell_NotifyIconW(NIM_ADD, ref nid);
            if (!_iconAdded)
            {
                Log.Warning("[TRAY] Shell_NotifyIconW(NIM_ADD) returned false");
            }

            while (!_disposed && GetMessageW(out var msg, IntPtr.Zero, 0, 0) > 0)
            {
                TranslateMessage(ref msg);
                DispatchMessageW(ref msg);
            }
        }
        catch (Exception ex)
        {
            Log.Warning($"[TRAY] Tray icon thread terminated: {ex.Message}");
        }
        finally
        {
            RemoveIcon();
            if (_hwnd != IntPtr.Zero) { DestroyWindow(_hwnd); _hwnd = IntPtr.Zero; }
            if (_hIcon != IntPtr.Zero) { DestroyIcon(_hIcon); _hIcon = IntPtr.Zero; }
        }
    }

    private IntPtr TrayWndProc(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam)
    {
        if (msg == WM_TRAYICON)
        {
            uint mouseMsg = (uint)(lParam.ToInt64() & 0xFFFF);
            if (mouseMsg is WM_LBUTTONUP or WM_LBUTTONDBLCLK)
            {
                ThreadPool.QueueUserWorkItem(_ => OnShowWindow?.Invoke());
                return IntPtr.Zero;
            }
            if (mouseMsg == WM_RBUTTONUP)
            {
                ShowContextMenu(hWnd);
                return IntPtr.Zero;
            }
        }

        return DefWindowProcW(hWnd, msg, wParam, lParam);
    }

    private void ShowContextMenu(IntPtr hWnd)
    {
        IntPtr menu = CreatePopupMenu();
        if (menu == IntPtr.Zero) return;

        try
        {
            bool listening = _isListeningProvider();
            bool tts = _isTtsEnabledProvider();

            AppendMenuW(menu, MF_STRING, (UIntPtr)CMD_SHOW, "显示主界面");
            AppendMenuW(menu, MF_SEPARATOR, UIntPtr.Zero, null);
            AppendMenuW(menu, MF_STRING, (UIntPtr)CMD_TOGGLE_LISTEN, listening ? "暂停实时翻译" : "开启实时翻译");
            AppendMenuW(menu, MF_STRING, (UIntPtr)CMD_TOGGLE_TTS, tts ? "关闭外语 TTS 声传" : "开启外语 TTS 声传");
            AppendMenuW(menu, MF_STRING, (UIntPtr)CMD_CLEAR_OVERLAY, "清空桌面悬浮窗");
            AppendMenuW(menu, MF_SEPARATOR, UIntPtr.Zero, null);
            AppendMenuW(menu, MF_STRING, (UIntPtr)CMD_EXIT, "退出 Kikitan Translator");

            GetCursorPos(out var pt);
            SetForegroundWindow(hWnd);
            uint cmd = TrackPopupMenuEx(menu, TPM_RETURNCMD | TPM_RIGHTBUTTON, pt.X, pt.Y, hWnd, IntPtr.Zero);
            PostMessageW(hWnd, WM_NULL, IntPtr.Zero, IntPtr.Zero);

            switch (cmd)
            {
                case CMD_SHOW:
                    ThreadPool.QueueUserWorkItem(_ => OnShowWindow?.Invoke());
                    break;
                case CMD_TOGGLE_LISTEN:
                    ThreadPool.QueueUserWorkItem(_ => OnToggleListening?.Invoke());
                    break;
                case CMD_TOGGLE_TTS:
                    ThreadPool.QueueUserWorkItem(_ => OnToggleTts?.Invoke());
                    break;
                case CMD_CLEAR_OVERLAY:
                    ThreadPool.QueueUserWorkItem(_ => OnClearOverlay?.Invoke());
                    break;
                case CMD_EXIT:
                    ThreadPool.QueueUserWorkItem(_ => OnExitRequested?.Invoke());
                    break;
            }
        }
        finally
        {
            DestroyMenu(menu);
        }
    }

    private void RemoveIcon()
    {
        if (!_iconAdded || _hwnd == IntPtr.Zero) return;
        _iconAdded = false;
        try
        {
            var nid = new NOTIFYICONDATAW
            {
                cbSize = (uint)Marshal.SizeOf<NOTIFYICONDATAW>(),
                hWnd = _hwnd,
                uID = 1
            };
            Shell_NotifyIconW(NIM_DELETE, ref nid);
        }
        catch { }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        RemoveIcon();
        if (_threadId != 0 && OperatingSystem.IsWindows())
        {
            PostThreadMessageW(_threadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
        }
        try { _thread?.Join(400); } catch { }
    }

    private delegate IntPtr WndProcDelegate(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int X; public int Y; }

    [StructLayout(LayoutKind.Sequential)]
    private struct MSG
    {
        public IntPtr hwnd;
        public uint message;
        public UIntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public POINT pt;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct WNDCLASSEXW
    {
        public uint cbSize;
        public uint style;
        public IntPtr lpfnWndProc;
        public int cbClsExtra;
        public int cbWndExtra;
        public IntPtr hInstance;
        public IntPtr hIcon;
        public IntPtr hCursor;
        public IntPtr hbrBackground;
        public string? lpszMenuName;
        public string lpszClassName;
        public IntPtr hIconSm;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct NOTIFYICONDATAW
    {
        public uint cbSize;
        public IntPtr hWnd;
        public uint uID;
        public uint uFlags;
        public uint uCallbackMessage;
        public IntPtr hIcon;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)]
        public string szTip;
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern bool Shell_NotifyIconW(uint dwMessage, ref NOTIFYICONDATAW lpData);

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern ushort RegisterClassExW(ref WNDCLASSEXW lpwcx);

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr CreateWindowExW(uint exStyle, string className, string windowName, uint style,
        int x, int y, int width, int height, IntPtr parent, IntPtr menu, IntPtr instance, IntPtr param);

    [DllImport("user32.dll")]
    private static extern bool DestroyWindow(IntPtr hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr DefWindowProcW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern sbyte GetMessageW(out MSG lpMsg, IntPtr hWnd, uint min, uint max);

    [DllImport("user32.dll")]
    private static extern bool TranslateMessage(ref MSG lpMsg);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr DispatchMessageW(ref MSG lpMsg);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool PostThreadMessageW(uint idThread, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool PostMessageW(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr LoadImageW(IntPtr hInst, string name, uint type, int cx, int cy, uint fuLoad);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr LoadIconW(IntPtr hInst, IntPtr iconName);

    [DllImport("user32.dll")]
    private static extern bool DestroyIcon(IntPtr hIcon);

    [DllImport("user32.dll")]
    private static extern IntPtr CreatePopupMenu();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool AppendMenuW(IntPtr hMenu, uint uFlags, UIntPtr uIDNewItem, string? lpNewItem);

    [DllImport("user32.dll")]
    private static extern uint TrackPopupMenuEx(IntPtr hMenu, uint uFlags, int x, int y, IntPtr hWnd, IntPtr lptpm);

    [DllImport("user32.dll")]
    private static extern bool DestroyMenu(IntPtr hMenu);

    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr GetModuleHandle(string? lpModuleName);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();
}
