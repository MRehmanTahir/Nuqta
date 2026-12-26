using System.Runtime.InteropServices; using System.Text;
delegate IntPtr Hook(int n, IntPtr w, IntPtr l);
struct RECT { public int L, T, R, B; public int W => R - L; public int H => B - T; } struct POINT { public int X, Y; }
struct MSG { public IntPtr h; public uint m; public IntPtr w, l; public uint t; public POINT p; }
struct MSLL { public POINT pt; public uint data, flags, time; public IntPtr extra; } struct KBLL { public uint vk, scan, flags, time; public IntPtr extra; }
struct CURSORINFO { public int cb, flags; public IntPtr cur; public POINT pt; }
[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct MONINFO { public int cb; public RECT mon, work; public uint flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dev; }
static class N {
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int how); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n); public static string Title(IntPtr h) { var s = new StringBuilder(300); GetWindowText(h, s, 300); return s.ToString(); }
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] public static extern bool SetWindowDisplayAffinity(IntPtr h, uint a);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i); [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p); [DllImport("user32.dll")] public static extern bool GetCursorInfo(ref CURSORINFO c); [DllImport("user32.dll")] public static extern IntPtr LoadCursor(IntPtr i, IntPtr id);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p); [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint f); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern IntPtr SetWindowsHookEx(int id, Hook cb, IntPtr m, uint t); [DllImport("user32.dll")] public static extern IntPtr CallNextHookEx(IntPtr h, int n, IntPtr w, IntPtr l); [DllImport("user32.dll")] public static extern bool UnhookWindowsHookEx(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b); [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int k); [DllImport("kernel32.dll")] public static extern IntPtr GetModuleHandle(string n);
  public delegate bool MonCb(IntPtr m, IntPtr dc, ref RECT r, IntPtr d); [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MonCb cb, IntPtr d); [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool GetMonitorInfo(IntPtr m, ref MONINFO i);
  public delegate bool WinCb(IntPtr h, IntPtr l); [DllImport("user32.dll")] public static extern bool EnumWindows(WinCb cb, IntPtr l); [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h); [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int cb); [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int cb);
  [DllImport("winmm.dll")] public static extern uint timeBeginPeriod(uint ms); [DllImport("shcore.dll")] public static extern int GetDpiForMonitor(IntPtr m, int t, out uint x, out uint y);
  public record Mon(IntPtr Handle, RECT Rect, RECT Work, string Name, bool Primary, double Scale);
  public static List<Mon> Monitors() { var l = new List<Mon>(); EnumDisplayMonitors(0, 0, (IntPtr m, IntPtr dc, ref RECT r, IntPtr d) => { var i = new MONINFO { cb = Marshal.SizeOf<MONINFO>() }; GetMonitorInfo(m, ref i); GetDpiForMonitor(m, 0, out var x, out _); l.Add(new Mon(m, i.mon, i.work, i.dev, (i.flags & 1) != 0, x / 96.0)); return true; }, 0); return l; }
  static readonly uint me = (uint)Environment.ProcessId; [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r); [DllImport("user32.dll")] static extern IntPtr GetKeyboardLayout(uint thread); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int ToUnicodeEx(uint vk, uint scan, byte[] state, StringBuilder s, int n, uint flags, IntPtr layout);
  /// Does Ctrl+Alt with this key write a letter on the keyboard in use (AltGr on many of them)? Then it is not ours to take.
  public static bool Types(uint vk, uint scan) { var k = new byte[256]; k[17] = k[18] = k[162] = k[165] = 0x80; var s = new StringBuilder(8); return ToUnicodeEx(vk, scan, k, s, 8, 4, GetKeyboardLayout(GetWindowThreadProcessId(GetForegroundWindow(), out _))) != 0 && s.Length > 0 && !char.IsControl(s[0]); }
  public static bool Ours(POINT p) { GetWindowThreadProcessId(WindowFromPoint(p), out var id); return id == me; }
  /// Visible top-level windows, front first, in real pixels.
  public static List<RECT> Windows() { var l = new List<RECT>(); EnumWindows((h, _) => { GetWindowThreadProcessId(h, out var id); if (id == me || !IsWindowVisible(h) || IsIconic(h) || GetWindowTextLength(h) == 0) return true; if (DwmGetWindowAttribute(h, 14, out int cloak, 4) == 0 && cloak != 0) return true; if (DwmGetWindowAttribute(h, 9, out RECT r, 16) == 0 && r.W > 80 && r.H > 60) l.Add(r); return true; }, 0); return l; }
}
