using System.Diagnostics;
using System.Runtime.InteropServices;
using KikitanTranslator.Utility;
using Serilog;

namespace KikitanTranslator.Photino;

public enum HotkeyAction
{
    ToggleListening,
    ToggleDesktopTranslation,
    ClearOverlay,
    CyclePreset,
    QuickPhrase1,
    QuickPhrase2,
    QuickPhrase3,
    QuickPhrase4,
    QuickPhrase5
}

/// <summary>
/// Non-blocking Windows low-level keyboard &amp; mouse observer hook for Push-to-Talk and global
/// VRChat hotkeys. Always forwards input via CallNextHookEx so games never lose keystrokes.
/// </summary>
public sealed class GlobalHotkeyService : IDisposable
{
    private sealed record ParsedHotkey(int VkCode, bool Ctrl, bool Shift, bool Alt, bool IsMouseXButton);

    private readonly object _lock = new();
    private HotkeyBindings _bindings = new();
    private ParsedHotkey? _pttHotkey;
    private readonly List<(HotkeyAction Action, ParsedHotkey Combo)> _actionHotkeys = [];
    private volatile bool _pttCurrentlyDown;
    private volatile bool _recordingSuspended;
    private readonly HashSet<int> _heldActionVks = [];

    private Thread? _hookThread;
    private uint _hookThreadId;
    private IntPtr _kbHook = IntPtr.Zero;
    private IntPtr _mouseHook = IntPtr.Zero;
    private HookProc? _kbProc;
    private HookProc? _mouseProc;
    private volatile bool _disposed;

    public event Action<bool>? OnPttStateChanged;
    public event Action<HotkeyAction>? OnActionTriggered;

    public GlobalHotkeyService()
    {
        UpdateBindings(AppConfig.ConfigObject?.Hotkeys ?? new HotkeyBindings());
        if (OperatingSystem.IsWindows())
        {
            StartHookThread();
        }
    }

    public void SetRecordingSuspended(bool suspended)
    {
        _recordingSuspended = suspended;
        if (suspended && _pttCurrentlyDown)
        {
            _pttCurrentlyDown = false;
            ThreadPool.QueueUserWorkItem(_ => OnPttStateChanged?.Invoke(false));
        }
    }

    public void UpdateBindings(HotkeyBindings? bindings)
    {
        lock (_lock)
        {
            _bindings = bindings ?? new HotkeyBindings();
            _pttHotkey = _bindings.PttEnabled ? ParseHotkey(_bindings.PttKey) : null;
            _actionHotkeys.Clear();

            AddAction(HotkeyAction.ToggleListening, _bindings.ToggleListening);
            AddAction(HotkeyAction.ToggleDesktopTranslation, _bindings.ToggleDesktopTranslation);
            AddAction(HotkeyAction.ClearOverlay, _bindings.ClearOverlay);
            AddAction(HotkeyAction.CyclePreset, _bindings.CyclePreset);
            AddAction(HotkeyAction.QuickPhrase1, _bindings.QuickPhrase1);
            AddAction(HotkeyAction.QuickPhrase2, _bindings.QuickPhrase2);
            AddAction(HotkeyAction.QuickPhrase3, _bindings.QuickPhrase3);
            AddAction(HotkeyAction.QuickPhrase4, _bindings.QuickPhrase4);
            AddAction(HotkeyAction.QuickPhrase5, _bindings.QuickPhrase5);

            if (!_bindings.PttEnabled && _pttCurrentlyDown)
            {
                _pttCurrentlyDown = false;
                ThreadPool.QueueUserWorkItem(_ => OnPttStateChanged?.Invoke(false));
            }
        }
    }

    private void AddAction(HotkeyAction action, string? spec)
    {
        var parsed = ParseHotkey(spec);
        if (parsed != null) _actionHotkeys.Add((action, parsed));
    }

    private void StartHookThread()
    {
        _hookThread = new Thread(HookThreadMain)
        {
            IsBackground = true,
            Name = "KikitanGlobalHotkeyHook"
        };
        _hookThread.Start();
    }

    private void HookThreadMain()
    {
        try
        {
            _hookThreadId = GetCurrentThreadId();
            _kbProc = KeyboardHookCallback;
            _mouseProc = MouseHookCallback;

            IntPtr hModule = GetModuleHandle(Process.GetCurrentProcess().MainModule?.ModuleName);
            _kbHook = SetWindowsHookEx(WH_KEYBOARD_LL, _kbProc, hModule, 0);
            _mouseHook = SetWindowsHookEx(WH_MOUSE_LL, _mouseProc, hModule, 0);

            if (_kbHook == IntPtr.Zero)
            {
                Log.Warning($"[HK] Failed to install keyboard hook (err={Marshal.GetLastWin32Error()})");
            }
            if (_mouseHook == IntPtr.Zero)
            {
                Log.Warning($"[HK] Failed to install mouse hook (err={Marshal.GetLastWin32Error()})");
            }

            while (!_disposed && GetMessage(out var msg, IntPtr.Zero, 0, 0) > 0)
            {
                TranslateMessage(ref msg);
                DispatchMessage(ref msg);
            }
        }
        catch (Exception ex)
        {
            Log.Warning($"[HK] Global hotkey hook thread terminated: {ex.Message}");
        }
        finally
        {
            if (_kbHook != IntPtr.Zero) { UnhookWindowsHookEx(_kbHook); _kbHook = IntPtr.Zero; }
            if (_mouseHook != IntPtr.Zero) { UnhookWindowsHookEx(_mouseHook); _mouseHook = IntPtr.Zero; }
        }
    }

    private IntPtr KeyboardHookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0 && !_recordingSuspended)
        {
            int msg = wParam.ToInt32();
            bool isDown = msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN;
            bool isUp = msg == WM_KEYUP || msg == WM_SYSKEYUP;

            if (isDown || isUp)
            {
                int vk = Marshal.ReadInt32(lParam);
                ProcessKeyEvent(vk, isDown, isMouseXButton: false);
            }
        }

        return CallNextHookEx(_kbHook, nCode, wParam, lParam);
    }

    private IntPtr MouseHookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0 && !_recordingSuspended)
        {
            int msg = wParam.ToInt32();
            if (msg == WM_XBUTTONDOWN || msg == WM_XBUTTONUP)
            {
                var info = Marshal.PtrToStructure<MSLLHOOKSTRUCT>(lParam);
                int xButton = (int)((info.mouseData >> 16) & 0xFFFF);
                int vk = xButton == 1 ? VK_XBUTTON1 : (xButton == 2 ? VK_XBUTTON2 : 0);
                if (vk != 0)
                {
                    ProcessKeyEvent(vk, isDown: msg == WM_XBUTTONDOWN, isMouseXButton: true);
                }
            }
        }

        return CallNextHookEx(_mouseHook, nCode, wParam, lParam);
    }

    private void ProcessKeyEvent(int vk, bool isDown, bool isMouseXButton)
    {
        bool ctrl = IsKeyPressed(VK_CONTROL);
        bool shift = IsKeyPressed(VK_SHIFT);
        bool alt = IsKeyPressed(VK_MENU);

        bool pttChanged = false;
        bool nextPttState = _pttCurrentlyDown;
        HotkeyAction? triggeredAction = null;

        lock (_lock)
        {
            // 1. Push-to-Talk hold/release tracking
            if (_pttHotkey != null && _pttHotkey.IsMouseXButton == isMouseXButton && MatchesMainVk(vk, _pttHotkey.VkCode))
            {
                if (isDown && !_pttCurrentlyDown && ModifiersMatch(_pttHotkey, ctrl, shift, alt))
                {
                    _pttCurrentlyDown = true;
                    nextPttState = true;
                    pttChanged = true;
                }
                else if (!isDown && _pttCurrentlyDown)
                {
                    _pttCurrentlyDown = false;
                    nextPttState = false;
                    pttChanged = true;
                }
            }

            // 2. Edge-triggered discrete actions
            if (isDown)
            {
                if (_heldActionVks.Add(vk))
                {
                    foreach (var (action, combo) in _actionHotkeys)
                    {
                        if (combo.IsMouseXButton == isMouseXButton &&
                            MatchesMainVk(vk, combo.VkCode) &&
                            ModifiersMatch(combo, ctrl, shift, alt))
                        {
                            triggeredAction = action;
                            break;
                        }
                    }
                }
            }
            else
            {
                _heldActionVks.Remove(vk);
            }
        }

        if (pttChanged)
        {
            bool stateCopy = nextPttState;
            ThreadPool.QueueUserWorkItem(_ => OnPttStateChanged?.Invoke(stateCopy));
        }

        if (triggeredAction.HasValue)
        {
            var actionCopy = triggeredAction.Value;
            ThreadPool.QueueUserWorkItem(_ => OnActionTriggered?.Invoke(actionCopy));
        }
    }

    private static bool MatchesMainVk(int pressedVk, int targetVk)
    {
        if (pressedVk == targetVk) return true;
        // Support generic modifier bindings matching either left/right key
        return targetVk switch
        {
            VK_CONTROL => pressedVk is VK_LCONTROL or VK_RCONTROL,
            VK_SHIFT => pressedVk is VK_LSHIFT or VK_RSHIFT,
            VK_MENU => pressedVk is VK_LMENU or VK_RMENU,
            _ => false
        };
    }

    private static bool ModifiersMatch(ParsedHotkey combo, bool ctrl, bool shift, bool alt)
    {
        // If the hotkey itself is a bare modifier (e.g. RightAlt for PTT), do not require itself as a separate modifier
        bool needCtrl = combo.Ctrl;
        bool needShift = combo.Shift;
        bool needAlt = combo.Alt;

        if (combo.VkCode is VK_CONTROL or VK_LCONTROL or VK_RCONTROL) ctrl = needCtrl;
        if (combo.VkCode is VK_SHIFT or VK_LSHIFT or VK_RSHIFT) shift = needShift;
        if (combo.VkCode is VK_MENU or VK_LMENU or VK_RMENU) alt = needAlt;

        return ctrl == needCtrl && shift == needShift && alt == needAlt;
    }

    private static bool IsKeyPressed(int vk) => (GetAsyncKeyState(vk) & 0x8000) != 0;

    private static ParsedHotkey? ParseHotkey(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;

        bool ctrl = false, shift = false, alt = false;
        int mainVk = 0;
        bool isMouse = false;

        var parts = raw.Split('+', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        for (int i = 0; i < parts.Length; i++)
        {
            var token = parts[i];
            bool isLast = i == parts.Length - 1;

            if (!isLast)
            {
                if (token.Equals("Ctrl", StringComparison.OrdinalIgnoreCase) || token.Equals("Control", StringComparison.OrdinalIgnoreCase)) { ctrl = true; continue; }
                if (token.Equals("Shift", StringComparison.OrdinalIgnoreCase)) { shift = true; continue; }
                if (token.Equals("Alt", StringComparison.OrdinalIgnoreCase)) { alt = true; continue; }
            }

            if (TryMapTokenToVk(token, out int vk, out bool mouse))
            {
                mainVk = vk;
                isMouse = mouse;
            }
        }

        return mainVk != 0 ? new ParsedHotkey(mainVk, ctrl, shift, alt, isMouse) : null;
    }

    private static bool TryMapTokenToVk(string token, out int vk, out bool isMouse)
    {
        isMouse = false;
        vk = 0;

        if (token.Length == 1)
        {
            char c = char.ToUpperInvariant(token[0]);
            if ((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9'))
            {
                vk = c;
                return true;
            }
        }

        if (token.StartsWith("F", StringComparison.OrdinalIgnoreCase) &&
            int.TryParse(token[1..], out int fn) && fn >= 1 && fn <= 24)
        {
            vk = 0x70 + (fn - 1);
            return true;
        }

        switch (token.ToUpperInvariant())
        {
            case "XBUTTON1":
            case "MOUSE4":
                vk = VK_XBUTTON1; isMouse = true; return true;
            case "XBUTTON2":
            case "MOUSE5":
                vk = VK_XBUTTON2; isMouse = true; return true;
            case "SPACE": vk = 0x20; return true;
            case "TAB": vk = 0x09; return true;
            case "CAPSLOCK": vk = 0x14; return true;
            case "BACKQUOTE":
            case "`":
            case "~": vk = 0xC0; return true;
            case "LEFTALT":
            case "ALTLEFT": vk = VK_LMENU; return true;
            case "RIGHTALT":
            case "ALTRIGHT": vk = VK_RMENU; return true;
            case "ALT": vk = VK_MENU; return true;
            case "LEFTCTRL":
            case "CONTROLLEFT": vk = VK_LCONTROL; return true;
            case "RIGHTCTRL":
            case "CONTROLRIGHT": vk = VK_RCONTROL; return true;
            case "CTRL":
            case "CONTROL": vk = VK_CONTROL; return true;
            case "LEFTSHIFT":
            case "SHIFTLEFT": vk = VK_LSHIFT; return true;
            case "RIGHTSHIFT":
            case "SHIFTRIGHT": vk = VK_RSHIFT; return true;
            case "SHIFT": vk = VK_SHIFT; return true;
            case "INSERT": vk = 0x2D; return true;
            case "DELETE": vk = 0x2E; return true;
            case "HOME": vk = 0x24; return true;
            case "END": vk = 0x23; return true;
            case "PAGEUP": vk = 0x21; return true;
            case "PAGEDOWN": vk = 0x22; return true;
            case "PAUSE": vk = 0x13; return true;
            case "SCROLLLOCK": vk = 0x91; return true;
            case "NUMPAD0": vk = 0x60; return true;
            case "NUMPAD1": vk = 0x61; return true;
            case "NUMPAD2": vk = 0x62; return true;
            case "NUMPAD3": vk = 0x63; return true;
            case "NUMPAD4": vk = 0x64; return true;
            case "NUMPAD5": vk = 0x65; return true;
            case "NUMPAD6": vk = 0x66; return true;
            case "NUMPAD7": vk = 0x67; return true;
            case "NUMPAD8": vk = 0x68; return true;
            case "NUMPAD9": vk = 0x69; return true;
            case "MINUS":
            case "-": vk = 0xBD; return true;
            case "EQUAL":
            case "=": vk = 0xBB; return true;
            case "BRACKETLEFT":
            case "[": vk = 0xDB; return true;
            case "BRACKETRIGHT":
            case "]": vk = 0xDD; return true;
            case "BACKSLASH":
            case "\\": vk = 0xDC; return true;
            case "SEMICOLON":
            case ";": vk = 0xBA; return true;
            case "QUOTE":
            case "'": vk = 0xDE; return true;
            case "COMMA":
            case ",": vk = 0xBC; return true;
            case "PERIOD":
            case ".": vk = 0xBE; return true;
            case "SLASH":
            case "/": vk = 0xBF; return true;
            default:
                return false;
        }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        if (_hookThreadId != 0 && OperatingSystem.IsWindows())
        {
            PostThreadMessage(_hookThreadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
        }
        try { _hookThread?.Join(500); } catch { }
    }

    private delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);

    private const int WH_KEYBOARD_LL = 13;
    private const int WH_MOUSE_LL = 14;
    private const int WM_KEYDOWN = 0x0100;
    private const int WM_KEYUP = 0x0101;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const int WM_SYSKEYUP = 0x0105;
    private const int WM_XBUTTONDOWN = 0x020B;
    private const int WM_XBUTTONUP = 0x020C;
    private const int WM_QUIT = 0x0012;

    private const int VK_XBUTTON1 = 0x05;
    private const int VK_XBUTTON2 = 0x06;
    private const int VK_SHIFT = 0x10;
    private const int VK_CONTROL = 0x11;
    private const int VK_MENU = 0x12;
    private const int VK_LSHIFT = 0xA0;
    private const int VK_RSHIFT = 0xA1;
    private const int VK_LCONTROL = 0xA2;
    private const int VK_RCONTROL = 0xA3;
    private const int VK_LMENU = 0xA4;
    private const int VK_RMENU = 0xA5;

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int x; public int y; }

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

    [StructLayout(LayoutKind.Sequential)]
    private struct MSLLHOOKSTRUCT
    {
        public POINT pt;
        public uint mouseData;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern IntPtr GetModuleHandle(string? lpModuleName);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int vKey);

    [DllImport("user32.dll")]
    private static extern sbyte GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

    [DllImport("user32.dll")]
    private static extern bool TranslateMessage(ref MSG lpMsg);

    [DllImport("user32.dll")]
    private static extern IntPtr DispatchMessage(ref MSG lpMsg);

    [DllImport("user32.dll")]
    private static extern bool PostThreadMessage(uint idThread, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();
}
