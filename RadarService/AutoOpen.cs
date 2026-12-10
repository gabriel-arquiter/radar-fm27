using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace RadarFM;

// Abre a janela do Radar sozinha quando o FM abre, mas só com dois monitores (com um só, ela cobriria o jogo).
// Chama o app do Radar com /fm: ele abre a janela no monitor sem o FM e devolve o foco ao jogo.
// Uma vez por sessão do FM (a variável de ambiente sobrevive à troca do serviço). Já aberta, a janela só sai de cima do jogo.
// Desliga com HKCU\Software\Radar FM27\AbrirComFM = 0.
public static class AutoOpen
{
    delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);

    const string Flag = "RADAR_FM27_AUTOABERTO";
    public static string Last = "";

    public static void Start(Func<bool> stop)
    {
        if (Environment.GetEnvironmentVariable(Flag) == "1") { Last = "já feito nesta sessão do FM"; return; }
        Environment.SetEnvironmentVariable(Flag, "1");
        new Thread(() =>
        {
            try { Last = Run(stop); } catch (Exception e) { Last = "falhou: " + e.Message; }
        }) { IsBackground = true, Name = "RadarFM.AutoOpen" }.Start();
    }

    static string Run(Func<bool> stop)
    {
        string app = null; int on = 1;
        using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Radar FM27"))
        {
            if (k != null) { app = k.GetValue("App") as string; if (k.GetValue("AbrirComFM") is int v) on = v; }
        }
        if (on == 0) return "desligado no registro";
        // registro primeiro; senão, a pasta padrão do instalador
        var exe = app == null ? null : Path.Combine(app, "Radar FM27.exe");
        if (exe == null || !File.Exists(exe))
            exe = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Radar FM27", "Radar FM27.exe");
        if (!File.Exists(exe)) return "app do Radar não encontrado (registro: " + (app ?? "vazio") + "; " + exe + ")";
        // espera a janela do FM existir (para saber em que monitor ele está) e o jogo assentar
        var me = Process.GetCurrentProcess();
        for (int i = 0; i < 120 && !stop(); i++) { me.Refresh(); if (me.MainWindowHandle != IntPtr.Zero) break; Thread.Sleep(1000); }
        Thread.Sleep(4000);
        if (stop()) return "parado";
        if (GetSystemMetrics(80) < 2) return "um monitor só: não abre por cima do jogo";
        bool open = RadarOpen();
        Process.Start(new ProcessStartInfo(exe, "/fm") { UseShellExecute = false });   // aberta ou não: o app põe no monitor sem o FM
        return open ? "a janela já estava aberta: levada para o monitor sem o FM" : "abriu a janela do Radar";
    }

    static bool RadarOpen()
    {
        bool found = false;
        EnumWindows((h, l) =>
        {
            if (!IsWindowVisible(h)) return true;
            var t = new StringBuilder(256); GetWindowText(h, t, 256);
            if (t.ToString() != "Radar FM27") return true;
            GetWindowThreadProcessId(h, out var pid);
            try { var n = Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); if (n == "msedge" || n == "chrome") { found = true; return false; } } catch { }
            return true;
        }, IntPtr.Zero);
        return found;
    }
}
