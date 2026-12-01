// Instalar Radar FM27.exe: instalador e desinstalador num arquivo só (C# 5, .NET Framework 4.x, que já vem no Windows).
// O pacote (payload.zip) vai embutido no próprio exe:
//   bepinex/  -> pasta do jogo (só se o BepInEx ainda não estiver instalado)
//   plugin/   -> <jogo>\BepInEx\plugins\RadarFM27
//   app/      -> %LocalAppData%\Programs\Radar FM27
// Argumentos: /desinstalar  /silencioso  /jogo=<pasta>  /app=<pasta>  /sematalhos
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Security.Principal;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Program
{
    public const string Name = "Radar FM27", Version = AppInfo.Version, SteamAppId = "4530370";
    public const string RegKey = @"Software\Radar FM27";
    public const string UninstKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\RadarFM27";
    public static bool Silent, NoShortcuts;
    public static string ArgGame, ArgApp;

    [STAThread]
    static int Main(string[] args)
    {
        bool uninstall = false;
        foreach (string a in args)
        {
            string l = a.ToLowerInvariant();
            if (l == "/desinstalar") uninstall = true;
            else if (l == "/silencioso") Silent = true;
            else if (l == "/sematalhos") NoShortcuts = true;
            else if (l.StartsWith("/jogo=")) ArgGame = a.Substring(6).Trim('"');
            else if (l.StartsWith("/app=")) ArgApp = a.Substring(5).Trim('"');
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try
        {
            if (uninstall) return Uninstall.Run() ? 0 : 1;
            if (Silent)
            {
                string game = ArgGame ?? Setup.FindGame();
                if (game == null) { Console.Error.WriteLine("FM27 não encontrado"); return 2; }
                Setup.Install(game, ArgApp ?? Setup.DefaultAppDir(), null);
                return 0;
            }
            Application.Run(new SetupForm());
            return 0;
        }
        catch (Exception e)
        {
            if (!Silent) MessageBox.Show(e.Message, Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
            else Console.Error.WriteLine(e);
            return 1;
        }
    }

    public static bool CanWrite(string dir)
    {
        try
        {
            string t = Path.Combine(dir, ".radar-teste-" + Guid.NewGuid().ToString("N"));
            File.WriteAllText(t, "ok"); File.Delete(t); return true;
        }
        catch { return false; }
    }

    public static bool IsAdmin()
    {
        return new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator);
    }

    // Reabre como administrador (pasta do jogo protegida, ex.: dentro de Arquivos de Programas).
    public static void Relaunch(string extraArgs)
    {
        var psi = new ProcessStartInfo(Application.ExecutablePath, extraArgs) { UseShellExecute = true, Verb = "runas" };
        Process.Start(psi);
    }

    // FM aberto a partir desta pasta (outra instalação aberta não atrapalha)
    public static bool FmRunning(string game)
    {
        foreach (Process p in Process.GetProcessesByName("fm"))
        {
            try { if (string.Equals(Path.GetDirectoryName(p.MainModule.FileName).TrimEnd(Path.DirectorySeparatorChar), Path.GetFullPath(game).TrimEnd(Path.DirectorySeparatorChar), StringComparison.OrdinalIgnoreCase)) return true; }
            catch { return true; }
        }
        return false;
    }
}

static class Setup
{
    public static string DefaultAppDir()
    {
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", Program.Name);
    }

    // Procura o FM27 nas bibliotecas do Steam (registro + libraryfolders.vdf) e em pastas comuns.
    public static string FindGame()
    {
        var libs = new List<string>();
        try
        {
            string steam = Registry.GetValue(@"HKEY_CURRENT_USER\Software\Valve\Steam", "SteamPath", null) as string;
            if (!string.IsNullOrEmpty(steam))
            {
                steam = steam.Replace('/', '\\');
                libs.Add(steam);
                string vdf = Path.Combine(steam, @"steamapps\libraryfolders.vdf");
                if (File.Exists(vdf))
                    foreach (Match m in Regex.Matches(File.ReadAllText(vdf), "\"path\"\\s+\"([^\"]+)\""))
                        libs.Add(m.Groups[1].Value.Replace("\\\\", "\\"));
            }
        }
        catch { }
        foreach (DriveInfo d in DriveInfo.GetDrives())
        {
            try
            {
                if (!d.IsReady || d.DriveType != DriveType.Fixed) continue;
                libs.Add(Path.Combine(d.RootDirectory.FullName, "SteamLibrary"));
                libs.Add(Path.Combine(d.RootDirectory.FullName, @"Program Files (x86)\Steam"));
                libs.Add(Path.Combine(d.RootDirectory.FullName, @"Program Files\Steam"));
                libs.Add(Path.Combine(d.RootDirectory.FullName, "Steam"));
                libs.Add(Path.Combine(d.RootDirectory.FullName, @"Games\Steam"));
            }
            catch { }
        }
        foreach (string lib in libs.Distinct(StringComparer.OrdinalIgnoreCase))
        {
            try
            {
                string common = Path.Combine(lib, @"steamapps\common");
                // pasta pelo manifesto do app (nome exato da instalação)
                string mf = Path.Combine(lib, @"steamapps\appmanifest_" + Program.SteamAppId + ".acf");
                if (File.Exists(mf))
                {
                    Match m = Regex.Match(File.ReadAllText(mf), "\"installdir\"\\s+\"([^\"]+)\"");
                    if (m.Success && IsGame(Path.Combine(common, m.Groups[1].Value))) return Path.Combine(common, m.Groups[1].Value);
                }
                if (IsGame(Path.Combine(common, "Football Manager 27"))) return Path.Combine(common, "Football Manager 27");
                if (IsGame(Path.Combine(common, "Football Manager 2027"))) return Path.Combine(common, "Football Manager 2027");
            }
            catch { }
        }
        return null;
    }

    public static bool IsGame(string dir)
    {
        return !string.IsNullOrEmpty(dir) && File.Exists(Path.Combine(dir, "fm.exe")) && File.Exists(Path.Combine(dir, "GameAssembly.dll"));
    }

    public static bool HasBepInEx(string game)
    {
        return File.Exists(Path.Combine(game, @"BepInEx\core\BepInEx.Unity.IL2CPP.dll")) && File.Exists(Path.Combine(game, "winhttp.dll"));
    }

    public static ZipArchive OpenPayload()
    {
        Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip");
        if (s == null) throw new Exception("Pacote do instalador não encontrado (payload.zip).");
        return new ZipArchive(s, ZipArchiveMode.Read);
    }

    // progress(texto, fração 0..1)
    public static void Install(string game, string appDir, Action<string, double> progress)
    {
        if (progress == null) progress = delegate { };
        if (!IsGame(game)) throw new Exception("Essa pasta não tem o Football Manager 27 (fm.exe).");
        if (Program.FmRunning(game)) throw new Exception("Feche o Football Manager 27 antes de instalar.");
        bool hadBep = HasBepInEx(game);
        string pluginDir = Path.Combine(game, @"BepInEx\plugins\RadarFM27");
        // versão anterior do plugin: troca a página inteira (arquivos antigos não ficam para trás)
        if (Directory.Exists(Path.Combine(pluginDir, "web"))) Directory.Delete(Path.Combine(pluginDir, "web"), true);
        using (ZipArchive zip = OpenPayload())
        {
            var entries = zip.Entries.Where(e => !hadBep || !e.FullName.StartsWith("bepinex/")).ToList();
            int i = 0;
            foreach (ZipArchiveEntry e in entries)
            {
                i++;
                string dest;
                if (e.FullName.StartsWith("bepinex/")) dest = Path.Combine(game, e.FullName.Substring(8));
                else if (e.FullName.StartsWith("plugin/")) dest = Path.Combine(pluginDir, e.FullName.Substring(7));
                else if (e.FullName.StartsWith("app/")) dest = Path.Combine(appDir, e.FullName.Substring(4));
                else continue;
                dest = dest.Replace('/', '\\');
                if (e.FullName.EndsWith("/")) { Directory.CreateDirectory(dest); continue; }
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                if (i % 25 == 0 || i == entries.Count)
                    progress(e.FullName.StartsWith("bepinex/") ? "Instalando o BepInEx (carregador de plugins)…" : e.FullName.StartsWith("plugin/") ? "Instalando o plugin do Radar…" : "Instalando o app…", (double)i / entries.Count * 0.9);
                using (Stream src = e.Open())
                using (FileStream dst = File.Create(dest)) src.CopyTo(dst);
            }
        }
        progress("Criando atalhos…", 0.95);
        // o próprio instalador fica como desinstalador
        string self = Application.ExecutablePath, uninst = Path.Combine(appDir, "Desinstalar Radar FM27.exe");
        if (!string.Equals(Path.GetFullPath(self), Path.GetFullPath(uninst), StringComparison.OrdinalIgnoreCase)) File.Copy(self, uninst, true);
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(Program.RegKey))
        {
            k.SetValue("Jogo", game);
            k.SetValue("App", appDir);
            // só marca o BepInEx como "nosso" na primeira instalação (para a desinstalação saber se pode removê-lo)
            if (k.GetValue("BepInExPeloRadar") == null) k.SetValue("BepInExPeloRadar", hadBep ? 0 : 1, RegistryValueKind.DWord);
            k.SetValue("Versao", Program.Version);
        }
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(Program.UninstKey))
        {
            k.SetValue("DisplayName", Program.Name);
            k.SetValue("DisplayVersion", Program.Version);
            k.SetValue("Publisher", Program.Name);
            k.SetValue("DisplayIcon", Path.Combine(appDir, "radar.ico"));
            k.SetValue("InstallLocation", appDir);
            k.SetValue("UninstallString", "\"" + uninst + "\" /desinstalar");
            k.SetValue("NoModify", 1, RegistryValueKind.DWord);
            k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        }
        if (!Program.NoShortcuts)
        {
            string exe = Path.Combine(appDir, "Radar FM27.exe"), ico = Path.Combine(appDir, "radar.ico");
            Shortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Radar FM27.lnk"), exe, ico);
            string menu = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Radar FM27");
            Directory.CreateDirectory(menu);
            Shortcut(Path.Combine(menu, "Radar FM27.lnk"), exe, ico);
            Shortcut(Path.Combine(menu, "Desinstalar Radar FM27.lnk"), uninst, ico, "/desinstalar");
        }
        progress("Pronto.", 1);
    }

    public static void Shortcut(string lnk, string target, string icon, string args = "")
    {
        Type t = Type.GetTypeFromProgID("WScript.Shell");
        object shell = Activator.CreateInstance(t);
        object sc = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnk });
        Type st = sc.GetType();
        st.InvokeMember("TargetPath", BindingFlags.SetProperty, null, sc, new object[] { target });
        st.InvokeMember("Arguments", BindingFlags.SetProperty, null, sc, new object[] { args });
        st.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, sc, new object[] { Path.GetDirectoryName(target) });
        st.InvokeMember("IconLocation", BindingFlags.SetProperty, null, sc, new object[] { icon + ",0" });
        st.InvokeMember("Description", BindingFlags.SetProperty, null, sc, new object[] { "Radar FM27" });
        st.InvokeMember("Save", BindingFlags.InvokeMethod, null, sc, null);
    }
}

static class Uninstall
{
    public static bool Run()
    {
        string game = null, appDir = null; bool ourBep = false;
        using (RegistryKey k = Registry.CurrentUser.OpenSubKey(Program.RegKey))
        {
            if (k != null)
            {
                game = k.GetValue("Jogo") as string;
                appDir = k.GetValue("App") as string;
                object b = k.GetValue("BepInExPeloRadar");
                ourBep = b is int && (int)b == 1;
            }
        }
        if (Program.ArgGame != null) game = Program.ArgGame;
        if (Program.ArgApp != null) appDir = Program.ArgApp;
        if (appDir == null) appDir = Setup.DefaultAppDir();
        if (!Program.Silent && MessageBox.Show("Remover o Radar FM27 deste computador?", Program.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return false;
        if (game != null && Directory.Exists(game) && !Program.CanWrite(game) && !Program.IsAdmin()) { Program.Relaunch("/desinstalar"); return true; }
        if (game != null && Program.FmRunning(game)) { if (!Program.Silent) MessageBox.Show("Feche o Football Manager 27 e tente de novo.", Program.Name); return false; }
        bool removeBep = false;
        if (ourBep && !Program.Silent)
            removeBep = MessageBox.Show("Remover também o BepInEx (o carregador de plugins que o Radar instalou)?\n\n" +
                "Escolha Não se você usa outros mods com BepInEx. Se escolher Sim, a base de jogadores salva pelo Radar também é apagada.",
                Program.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes;
        if (game != null)
        {
            Try(() => Directory.Delete(Path.Combine(game, @"BepInEx\plugins\RadarFM27"), true));
            if (removeBep)
            {
                foreach (string f in new[] { "winhttp.dll", "doorstop_config.ini", ".doorstop_version", "changelog.txt" }) Try(() => File.Delete(Path.Combine(game, f)));
                Try(() => Directory.Delete(Path.Combine(game, "dotnet"), true));
                Try(() => Directory.Delete(Path.Combine(game, "BepInEx"), true));
            }
        }
        Try(() => File.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Radar FM27.lnk")));
        Try(() => Directory.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Radar FM27"), true));
        Try(() => Registry.CurrentUser.DeleteSubKeyTree(Program.UninstKey, false));
        Try(() => Registry.CurrentUser.DeleteSubKeyTree(Program.RegKey, false));
        Try(() => Directory.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Radar FM27"), true));
        // a pasta do app contém este exe: apaga logo depois de fechar
        if (Directory.Exists(appDir))
        {
            string cmd = "/c ping 127.0.0.1 -n 3 > nul & rmdir /s /q \"" + appDir + "\"";
            Process.Start(new ProcessStartInfo("cmd.exe", cmd) { CreateNoWindow = true, UseShellExecute = false, WindowStyle = ProcessWindowStyle.Hidden });
        }
        if (!Program.Silent) MessageBox.Show("Radar FM27 removido.", Program.Name, MessageBoxButtons.OK, MessageBoxIcon.Information);
        return true;
    }

    static void Try(Action a) { try { a(); } catch { } }
}

class SetupForm : Form
{
    readonly TextBox path = new TextBox();
    readonly Button browse = new Button(), install = new Button(), cancel = new Button();
    readonly Label status = new Label();
    readonly ProgressBar bar = new ProgressBar();
    readonly Label info = new Label();

    public SetupForm()
    {
        Text = "Instalar Radar FM27";
        Font = new Font("Segoe UI", 10f);
        BackColor = Color.White;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(600, 390);
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

        var title = new Label { Text = "Radar FM27", Font = new Font("Segoe UI Semibold", 20f), AutoSize = true, Location = new Point(28, 22) };
        var sub = new Label { Text = "Assistente de dados para o Football Manager 27, numa janela própria.", ForeColor = Color.FromArgb(74, 81, 96), AutoSize = true, Location = new Point(31, 66) };
        var lbl = new Label { Text = "Pasta do Football Manager 27", AutoSize = true, Location = new Point(31, 112), Font = new Font("Segoe UI Semibold", 10f) };
        path.Location = new Point(32, 138); path.Size = new Size(430, 28);
        browse.Text = "Procurar…"; browse.Location = new Point(472, 136); browse.Size = new Size(98, 32);
        info.Location = new Point(31, 182); info.Size = new Size(540, 92); info.ForeColor = Color.FromArgb(74, 81, 96);
        info.Text = "Vai instalar:\n• o BepInEx (carregador de plugins), se ainda não estiver no jogo;\n• o plugin do Radar, que lê os dados do jogo enquanto você joga;\n• o app Radar FM27, com atalho na área de trabalho e no menu Iniciar.";
        status.Location = new Point(31, 284); status.Size = new Size(540, 22); status.ForeColor = Color.FromArgb(74, 81, 96);
        bar.Location = new Point(32, 310); bar.Size = new Size(538, 8); bar.Maximum = 1000;
        install.Text = "Instalar"; install.Location = new Point(352, 336); install.Size = new Size(110, 36);
        install.BackColor = Color.FromArgb(17, 20, 28); install.ForeColor = Color.White; install.FlatStyle = FlatStyle.Flat;
        cancel.Text = "Cancelar"; cancel.Location = new Point(470, 336); cancel.Size = new Size(100, 36);
        Controls.AddRange(new Control[] { title, sub, lbl, path, browse, info, status, bar, install, cancel });

        string found = Program.ArgGame ?? Setup.FindGame();
        path.Text = found ?? "";
        status.Text = found != null ? "Encontrei o FM27 na pasta acima." : "Não encontrei o FM27 sozinho: escolha a pasta onde está o fm.exe.";
        browse.Click += delegate
        {
            using (var d = new FolderBrowserDialog { Description = "Escolha a pasta do Football Manager 27 (onde está o fm.exe)" })
                if (d.ShowDialog(this) == DialogResult.OK) path.Text = d.SelectedPath;
        };
        cancel.Click += delegate { Close(); };
        install.Click += delegate { Start(); };
        AcceptButton = install;
    }

    void Start()
    {
        string game = path.Text.Trim();
        if (!Setup.IsGame(game)) { MessageBox.Show(this, "Essa pasta não tem o Football Manager 27 (fm.exe).", Text); return; }
        if (Program.FmRunning(game)) { MessageBox.Show(this, "Feche o Football Manager 27 antes de instalar.", Text); return; }
        if (!Program.CanWrite(game) && !Program.IsAdmin())
        {
            if (MessageBox.Show(this, "A pasta do jogo é protegida pelo Windows. Vou pedir permissão de administrador para instalar.", Text, MessageBoxButtons.OKCancel) != DialogResult.OK) return;
            Program.Relaunch("/jogo=\"" + game + "\"");
            Close(); return;
        }
        install.Enabled = browse.Enabled = path.Enabled = false; cancel.Enabled = false;
        string appDir = Program.ArgApp ?? Setup.DefaultAppDir();
        var th = new Thread(() =>
        {
            try
            {
                Setup.Install(game, appDir, (t, f) => BeginInvoke((Action)(() => { status.Text = t; bar.Value = (int)(f * 1000); })));
                BeginInvoke((Action)Done);
            }
            catch (Exception e)
            {
                BeginInvoke((Action)(() =>
                {
                    MessageBox.Show(this, "Não deu para instalar: " + e.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
                    install.Enabled = browse.Enabled = path.Enabled = cancel.Enabled = true;
                }));
            }
        });
        th.IsBackground = true; th.Start();
    }

    void Done()
    {
        bar.Value = 1000;
        status.Text = "Instalado.";
        MessageBox.Show(this,
            "Pronto! Agora:\n\n" +
            "1. Abra o FM27 pelo Steam. Na primeira vez ele demora de 1 a 3 minutos a mais (o BepInEx prepara os arquivos dele).\n" +
            "2. Carregue o seu save.\n" +
            "3. Abra o Radar FM27 pelo atalho na área de trabalho.\n\n" +
            "Na primeira vez o Radar lê a base de jogadores do save; isso leva uns minutos com o jogo aberto.",
            Text, MessageBoxButtons.OK, MessageBoxIcon.Information);
        Close();
    }
}
