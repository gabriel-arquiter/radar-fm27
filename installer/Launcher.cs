// Radar FM27.exe: abre o Radar numa janela própria (modo aplicativo do Edge, que já vem no Windows)
// e, antes disso, procura uma versão nova no GitHub e aplica sozinho.
// Compilado com o csc do .NET Framework (C# 5), sem dependências. AppInfo.cs é gerado pelo build (versão e repositório).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using System.Drawing;
using Microsoft.Win32;

static class Launcher
{
    const string RegKey = @"Software\Radar FM27";
    const string UninstKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\RadarFM27";

    [STAThread]
    static int Main(string[] args)
    {
        // modo administrador, pedido só quando a pasta do jogo é protegida: aplica o pacote e sai
        if (args.Length == 2 && args[0] == "/aplicar") { try { Apply(args[1]); return 0; } catch { return 1; } }

        // /fm: chamado pelo próprio FM ao abrir (só com dois monitores). Não atualiza (poderia pedir permissão por cima do
        // jogo), não mexe numa janela já aberta e devolve o foco ao FM depois de pôr o Radar no outro monitor.
        bool fromFm = args.Length == 1 && args[0] == "/fm";
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        string query = "";
        if (!fromFm) { try { query = CheckUpdate(); } catch (Exception e) { Log("falhou: " + e); } }
        // uma janela só: sem atualização, traz para a frente a que já está aberta (e fecha as repetidas);
        // com atualização, fecha as antigas (estão com a versão velha) e abre uma nova
        List<IntPtr> open = RadarWindows();
        if (fromFm && open.Count > 0) { AwayFromFm(open[0], true); return 0; }   // já aberta: só sai de cima do FM
        if (open.Count > 0 && query == "")
        {
            AwayFromFm(open[0], false);
            for (int i = 1; i < open.Count; i++) PostMessage(open[i], 0x0010, IntPtr.Zero, IntPtr.Zero);
            if (IsIconic(open[0])) ShowWindow(open[0], 9);
            SetForegroundWindow(open[0]);
            return 0;
        }
        if (open.Count > 0) CloseRadarWindows(open);
        string start = Path.Combine(dir, "inicio.html");
        string url = File.Exists(start) ? new Uri(start).AbsoluteUri + query : "http://127.0.0.1:8765/";
        string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Radar FM27", "janela");
        string browser = FindBrowser();
        try
        {
            if (browser != null)
            {
                Directory.CreateDirectory(profile);
                // a janela fica na segunda tela enquanto você joga: o Edge não pode tratá-la como escondida nem
                // desacelerar a página (senão os avisos da partida só chegam quando você clica nela)
                string a = "--app=\"" + url + "\" --user-data-dir=\"" + profile + "\" --start-maximized --no-first-run --no-default-browser-check --disable-sync" +
                    " --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling --autoplay-policy=no-user-gesture-required" +
                    " --disable-features=Translate,msImplicitSignin,msEdgeImplicitSignin,msSigninPromo,msEdgeOnRampFRE,msWelcomePage,CalculateNativeWinOcclusion,IntensiveWakeUpThrottling";
                Process.Start(new ProcessStartInfo(browser, a) { UseShellExecute = false });
                // espera a janela nova e, com o FM aberto em outro monitor, leva a janela para longe dele
                for (int i = 0; i < 60; i++) { Thread.Sleep(250); List<IntPtr> w = RadarWindows(); if (w.Count > 0) { AwayFromFm(w[0], fromFm); break; } }
            }
            else Process.Start(url);
        }
        catch (Exception e)
        {
            MessageBox.Show("Não consegui abrir o Radar: " + e.Message + "\n\nAbra no navegador: http://127.0.0.1:8765", "Radar FM27", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        return 0;
    }

    // ---------- Monitor: o Radar fica na tela que não tem o FM ----------
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool repaint);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();

    static IntPtr FmWindow()
    {
        foreach (Process p in Process.GetProcessesByName("fm")) { try { if (p.MainWindowHandle != IntPtr.Zero) return p.MainWindowHandle; } catch { } }
        return IntPtr.Zero;
    }

    // Com dois monitores e o FM aberto: se a janela do Radar estiver no monitor do FM, vai maximizada para o outro.
    // backToFm: devolve o foco ao jogo (quando foi o FM que abriu o Radar).
    static void AwayFromFm(IntPtr radar, bool backToFm)
    {
        try
        {
            Screen[] all = Screen.AllScreens; IntPtr fm = FmWindow();
            if (all.Length < 2 || fm == IntPtr.Zero || IsIconic(fm)) return;   // FM minimizado: não dá para saber onde ele fica
            Screen fmScreen = Screen.FromHandle(fm);
            if (Screen.FromHandle(radar).DeviceName == fmScreen.DeviceName)
            {
                Screen to = null; foreach (Screen s in all) if (s.DeviceName != fmScreen.DeviceName) { to = s; break; }
                if (to != null)
                {
                    Rectangle wa = to.WorkingArea;
                    ShowWindow(radar, 9);   // restaura antes de mover (maximizada não sai do monitor)
                    MoveWindow(radar, wa.X + 40, wa.Y + 40, Math.Max(400, wa.Width - 80), Math.Max(300, wa.Height - 80), true);
                    ShowWindow(radar, 3);
                }
            }
            if (backToFm) { for (int i = 0; i < 4 && GetForegroundWindow() != fm; i++) { SetForegroundWindow(fm); Thread.Sleep(150); } }
        }
        catch (Exception e) { Log("mover a janela falhou: " + e.Message); }
    }

    // ---------- Janela do Radar já aberta ----------
    // Janela do modo aplicativo do Edge/Chrome: o título é só o da página ("Radar FM27"), sem o " - Microsoft Edge"
    // das janelas normais do navegador, então uma aba comum com o Radar não conta.
    delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);

    // Fecha as janelas do Radar e espera o Edge do Radar (perfil próprio) sair de vez: se ele continuar vivo, a janela
    // nova é entregue ao processo antigo e as opções novas da janela não valem. Preso depois de 8 s: encerra.
    static void CloseRadarWindows(List<IntPtr> open)
    {
        List<int> pids = new List<int>();
        foreach (IntPtr h in open) { uint pid; GetWindowThreadProcessId(h, out pid); if (pid != 0 && !pids.Contains((int)pid)) pids.Add((int)pid); PostMessage(h, 0x0010, IntPtr.Zero, IntPtr.Zero); }
        foreach (int pid in pids)
        {
            try
            {
                Process p = Process.GetProcessById(pid);
                if (!p.WaitForExit(8000)) { Log("o Edge do Radar não fechou; encerrando"); p.Kill(); p.WaitForExit(3000); }
            }
            catch { }
        }
        Thread.Sleep(500);
    }

    static List<IntPtr> RadarWindows()
    {
        List<IntPtr> found = new List<IntPtr>();
        try
        {
            EnumWindows(delegate (IntPtr h, IntPtr l)
            {
                if (!IsWindowVisible(h)) return true;
                StringBuilder t = new StringBuilder(256); GetWindowText(h, t, 256);
                if (t.ToString() != "Radar FM27") return true;
                uint pid; GetWindowThreadProcessId(h, out pid);
                try
                {
                    string n = Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant();
                    if (n == "msedge" || n == "chrome") found.Add(h);
                }
                catch { }
                return true;
            }, IntPtr.Zero);
        }
        catch { }
        return found;   // em ordem de cima para baixo: a primeira é a que estava mais à frente
    }

    // ---------- Atualização automática ----------
    // Última versão publicada em github.com/<AppInfo.Repo>/releases: se for mais nova, baixa radar-update.zip
    // (plugin/ e app/) e troca os arquivos. A DLL do plugin em uso pelo FM é renomeada para .old (o Windows deixa)
    // e a nova vale a partir da próxima vez que o FM abrir.
    static string CheckUpdate()
    {
        string installed = RegGet("Versao") ?? AppInfo.Version;
        CleanOld();
        ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072;   // TLS 1.2
        string json = Get("https://api.github.com/repos/" + AppInfo.Repo + "/releases/latest");
        Match tag = Regex.Match(json, "\"tag_name\"\\s*:\\s*\"v?([0-9.]+)\"");
        Match asset = Regex.Match(json, "\"browser_download_url\"\\s*:\\s*\"([^\"]*radar-update\\.zip)\"");
        Match sig = Regex.Match(json, "\"browser_download_url\"\\s*:\\s*\"([^\"]*radar-update\\.zip\\.sig)\"");
        if (!tag.Success || !asset.Success || !Newer(tag.Groups[1].Value, installed)) return "";
        if (!sig.Success) { Log("versão " + tag.Groups[1].Value + " sem assinatura: ignorada"); return ""; }
        string zip = Path.Combine(Path.GetTempPath(), "radar-update-" + tag.Groups[1].Value + ".zip");
        using (WebClient wc = new WebClient())
        {
            wc.Headers.Add("User-Agent", "RadarFM27-updater");
            wc.DownloadFile(asset.Groups[1].Value, zip);
            wc.Headers.Add("User-Agent", "RadarFM27-updater");
            wc.DownloadFile(sig.Groups[1].Value, zip + ".sig");
        }
        Log("baixado " + tag.Groups[1].Value + " (instalada " + installed + ")");
        if (CanWrite()) Apply(zip);
        else
        {
            // pasta do jogo protegida (ex.: Arquivos de Programas): pede permissão só para aplicar
            Process p = Process.Start(new ProcessStartInfo(Application.ExecutablePath, "/aplicar \"" + zip + "\"") { Verb = "runas", UseShellExecute = true });
            p.WaitForExit();
            if (p.ExitCode != 0) return "";
        }
        try { File.Delete(zip); File.Delete(zip + ".sig"); } catch { }
        Log("aplicado " + tag.Groups[1].Value);
        return "?atualizado=" + tag.Groups[1].Value;
    }

    // O pacote só é aplicado se foi assinado com a chave de quem publica o Radar (a pública vem dentro do app).
    // Assim, nem uma conta do GitHub invadida consegue mandar código para quem usa o Radar.
    static bool Signed(string zip)
    {
        try
        {
            if (string.IsNullOrEmpty(AppInfo.PublicKey) || !File.Exists(zip + ".sig")) return false;
            using (RSACryptoServiceProvider rsa = new RSACryptoServiceProvider())
            {
                rsa.PersistKeyInCsp = false;
                rsa.FromXmlString(AppInfo.PublicKey);
                return rsa.VerifyData(File.ReadAllBytes(zip), "SHA256", File.ReadAllBytes(zip + ".sig"));
            }
        }
        catch { return false; }
    }

    static void Apply(string zip)
    {
        if (!Signed(zip)) throw new InvalidOperationException("assinatura do pacote inválida");
        string game = GameDir(), app = AppDir();
        if (game == null) throw new InvalidOperationException("pasta do jogo desconhecida");
        string plugin = Path.Combine(game, @"BepInEx\plugins\RadarFM27");
        string version = null;
        using (ZipArchive z = ZipFile.OpenRead(zip))
        {
            foreach (ZipArchiveEntry e in z.Entries)
            {
                if (e.FullName.EndsWith("/")) continue;
                string dest = e.FullName.StartsWith("plugin/") ? Path.Combine(plugin, e.FullName.Substring(7))
                            : e.FullName.StartsWith("app/") ? Path.Combine(app, e.FullName.Substring(4)) : null;
                if (dest == null) continue;
                dest = Path.GetFullPath(dest.Replace('/', '\\'));
                // nada fora das duas pastas do Radar (um nome com "..\" no pacote não escapa delas)
                string root = Path.GetFullPath(e.FullName.StartsWith("plugin/") ? plugin : app).TrimEnd('\\') + "\\";
                if (!dest.StartsWith(root, StringComparison.OrdinalIgnoreCase)) continue;
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                if (File.Exists(dest))
                {
                    try { File.Delete(dest); }
                    catch (Exception ex)
                    {
                        if (!(ex is IOException) && !(ex is UnauthorizedAccessException)) throw;
                        // em uso (a DLL com o FM aberto, ou este próprio .exe): renomeia e escreve o novo no lugar
                        string old = dest + ".old";
                        if (File.Exists(old)) File.Delete(old);
                        File.Move(dest, old);
                    }
                }
                e.ExtractToFile(dest);
                if (e.FullName == "plugin/version.txt") { using (StreamReader r = new StreamReader(e.Open())) version = r.ReadToEnd().Trim(); }
            }
        }
        if (version != null)
        {
            using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RegKey)) k.SetValue("Versao", version);
            using (RegistryKey k = Registry.CurrentUser.CreateSubKey(UninstKey)) k.SetValue("DisplayVersion", version);
        }
    }

    // a pasta do jogo e a do app aceitam escrita sem administrador?
    static bool CanWrite()
    {
        string game = GameDir(), app = AppDir();
        foreach (string d in new[] { game == null ? null : Path.Combine(game, @"BepInEx\plugins\RadarFM27"), app })
        {
            if (d == null) continue;
            try { Directory.CreateDirectory(d); string t = Path.Combine(d, ".radar-teste"); File.WriteAllText(t, "ok"); File.Delete(t); }
            catch (UnauthorizedAccessException) { return false; }
        }
        return true;
    }

    // registro simples no arquivo radar-atualizacao.log da pasta temporária (para entender uma atualização que não aconteceu)
    static void Log(string msg)
    {
        try { File.AppendAllText(Path.Combine(Path.GetTempPath(), "radar-atualizacao.log"), DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + msg + Environment.NewLine); } catch { }
    }

    // apaga os .old de atualizações anteriores (já não estão em uso)
    static void CleanOld()
    {
        string game = GameDir(), app = AppDir();
        foreach (string d in new[] { game == null ? null : Path.Combine(game, @"BepInEx\plugins\RadarFM27"), app })
        {
            if (d == null || !Directory.Exists(d)) continue;
            foreach (string f in Directory.GetFiles(d, "*.old", SearchOption.AllDirectories)) { try { File.Delete(f); } catch { } }
        }
    }

    static string Get(string url)
    {
        HttpWebRequest r = (HttpWebRequest)WebRequest.Create(url);
        r.UserAgent = "RadarFM27-updater"; r.Timeout = 5000; r.ReadWriteTimeout = 5000;
        r.Accept = "application/vnd.github+json";
        using (WebResponse resp = r.GetResponse())
        using (StreamReader s = new StreamReader(resp.GetResponseStream())) return s.ReadToEnd();
    }

    static bool Newer(string a, string b)
    {
        string[] x = a.Split('.'), y = (b ?? "0").Split('.');
        for (int i = 0; i < Math.Max(x.Length, y.Length); i++)
        {
            int p = i < x.Length ? ParseInt(x[i]) : 0, q = i < y.Length ? ParseInt(y[i]) : 0;
            if (p != q) return p > q;
        }
        return false;
    }
    static int ParseInt(string s) { int v; return int.TryParse(s, out v) ? v : 0; }

    // pasta do app: a anotada na instalação, a padrão, ou a deste programa
    static string AppDir()
    {
        string a = RegGet("App"); if (a != null && Directory.Exists(a)) return a;
        a = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\Radar FM27");
        return File.Exists(Path.Combine(a, "Radar FM27.exe")) ? a : AppDomain.CurrentDomain.BaseDirectory;
    }

    // pasta do jogo: a anotada na instalação; se faltar, a do FM aberto ou a das bibliotecas do Steam onde o Radar já está
    static string gameDir;
    static string GameDir()
    {
        if (gameDir != null) return gameDir;
        List<string> c = new List<string>(); string r = RegGet("Jogo"); if (r != null) c.Add(r);
        foreach (Process p in Process.GetProcessesByName("fm")) { try { c.Add(Path.GetDirectoryName(p.MainModule.FileName)); } catch { } }
        List<string> libs = new List<string>();
        try
        {
            string steam = Registry.GetValue(@"HKEY_CURRENT_USER\Software\Valve\Steam", "SteamPath", null) as string;
            if (!string.IsNullOrEmpty(steam))
            {
                libs.Add(steam.Replace('/', '\\')); string vdf = Path.Combine(libs[0], @"steamapps\libraryfolders.vdf");
                if (File.Exists(vdf)) foreach (Match m in Regex.Matches(File.ReadAllText(vdf), "\"path\"\\s+\"([^\"]+)\"")) libs.Add(m.Groups[1].Value.Replace("\\\\", "\\"));
            }
        }
        catch { }
        foreach (DriveInfo d in DriveInfo.GetDrives()) { try { if (d.IsReady && d.DriveType == DriveType.Fixed) libs.Add(Path.Combine(d.RootDirectory.FullName, "SteamLibrary")); } catch { } }
        foreach (string l in libs) foreach (string n in new[] { "Football Manager 27", "Football Manager 2027" }) c.Add(Path.Combine(l, @"steamapps\common", n));
        foreach (string d in c)
        {
            try { if (!File.Exists(Path.Combine(d, "GameAssembly.dll")) || !Directory.Exists(Path.Combine(d, @"BepInEx\plugins\RadarFM27"))) continue; } catch { continue; }
            if (d != r) { try { using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RegKey)) { k.SetValue("Jogo", d); k.SetValue("App", AppDir()); } Log("pasta do jogo encontrada: " + d); } catch { } }
            return gameDir = d;
        }
        return null;
    }

    static string RegGet(string name)
    {
        try { using (RegistryKey k = Registry.CurrentUser.OpenSubKey(RegKey)) { return k == null ? null : k.GetValue(name) as string; } }
        catch { return null; }
    }

    // Edge (vem no Windows 10/11); se não houver, Chrome.
    static string FindBrowser()
    {
        string[] names = { "msedge.exe", "chrome.exe" };
        foreach (string n in names)
        {
            foreach (RegistryKey root in new[] { Registry.LocalMachine, Registry.CurrentUser })
            {
                try
                {
                    using (RegistryKey k = root.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + n))
                    {
                        string p = k == null ? null : k.GetValue("") as string;
                        if (!string.IsNullOrEmpty(p) && File.Exists(p)) return p;
                    }
                }
                catch { }
            }
        }
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string[] guesses = {
            Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"), Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"), Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
        };
        foreach (string g in guesses) if (File.Exists(g)) return g;
        return null;
    }
}
