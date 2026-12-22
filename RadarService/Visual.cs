using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

namespace RadarFM;

// Uniformes e rostos do Criador: imagens numa pasta só do Radar dentro de "graphics" (radar-criador), com o config.xml
// que o FM usa para achar cada uma. Nunca escreve nem apaga fora dessa pasta.
public static class Visual
{
    static readonly object L = new();
    static readonly Regex Name = new(@"^(kit|tex|face)_(\d{1,12})_(home|away|third|x)\.png$");
    static string Dir(string graphics) => Path.Combine(graphics, "radar-criador");
    static string Target(string kind, string uid, string type) => kind switch
    {
        "kit" => $"graphics/pictures/team/{uid}/kits/{type}",
        "tex" => $"graphics/pictures/team/{uid}/kit_textures/{type}",
        _ => $"graphics/pictures/person/{uid}/portrait",
    };

    public static object List(string graphics)
    {
        var stadiums = Stadiums(); if (graphics == null || !Directory.Exists(Dir(graphics))) return new { files = Array.Empty<object>(), stadiums };
        return new { files = Directory.GetFiles(Dir(graphics), "*.png").Select(f => (f, m: Name.Match(Path.GetFileName(f)))).Where(x => x.m.Success)
            .Select(x => new { kind = x.m.Groups[1].Value, uid = x.m.Groups[2].Value, type = x.m.Groups[3].Value, at = File.GetLastWriteTime(x.f).ToString("dd/MM HH:mm") }).ToArray(), stadiums };
    }
    // pacotes de estádio 3D de outras pessoas que já estão no jogo (só conta, não mexe)
    static object[] Stadiums()
    {
        var L = new List<object>();
        try
        {
            var plugins = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "BepInEx", "plugins");
            void Add(string name, string dir, string pat) { var d = Path.Combine(plugins, dir); if (Directory.Exists(d)) L.Add(new { name, count = Directory.EnumerateFiles(d, pat, SearchOption.AllDirectories).Count(f => !f.EndsWith("_assentos.json", StringComparison.OrdinalIgnoreCase)) }); }
            Add("Tao Stadiums", Path.Combine("TaoMods", "TaoStadiumMod", "estadios"), "*.json"); Add("CustomStadium", "CustomStadium", "*.bundle"); Add("StadiumInjection", "StadiumInjection", "*.bundle");
        }
        catch { }
        return L.ToArray();
    }

    // ---------- As camisas de verdade, do pacote de uniformes que a pessoa instalou ----------
    // A busca lê os config.xml da pasta kits uma vez por clube, fora da thread do FM: a primeira pode levar um minuto.
    static readonly Dictionary<long, Dictionary<string, string>> real = new();
    static readonly HashSet<long> looking = new();
    public static object Base(string graphics, long uid)
    {
        lock (real)
        {
            if (real.TryGetValue(uid, out var k)) return new { state = "pronto", kits = k.Keys.ToArray() };
            if (graphics != null && looking.Add(uid)) System.Threading.Tasks.Task.Run(() => Find(graphics, uid));
            return new { state = graphics == null ? "pronto" : "procurando", kits = Array.Empty<string>() };
        }
    }
    public static string RealFile(long uid, string type) { lock (real) return real.TryGetValue(uid, out var k) && k.TryGetValue(type, out var f) ? f : null; }
    public static void Find(string graphics, long uid)
    {
        var got = new Dictionary<string, string>();
        try
        {
            var root = Path.Combine(graphics, "kits"); var rx = new Regex("from=\"([^\"]+)\"\\s+to=\"graphics/pictures/team/" + uid + "/kits/(home|away|third)\"");
            if (Directory.Exists(root))
                foreach (var cfg in Directory.EnumerateFiles(root, "config.xml", SearchOption.AllDirectories))
                {
                    foreach (Match m in rx.Matches(File.ReadAllText(cfg)))
                    {
                        var f = Path.GetFullPath(Path.Combine(Path.GetDirectoryName(cfg), m.Groups[1].Value + ".png"));
                        if (f.StartsWith(Path.GetFullPath(graphics), StringComparison.OrdinalIgnoreCase) && File.Exists(f)) got.TryAdd(m.Groups[2].Value, f);
                    }
                    if (got.Count == 3) break;
                }
        }
        catch { }
        lock (real) { real[uid] = got; looking.Remove(uid); }
    }

    // devolve "" se deu certo, ou o motivo
    public static string Save(string graphics, string kind, string uid, string type, byte[] png)
    {
        var file = $"{kind}_{uid}_{type}.png";
        if (graphics == null) return "não achei a pasta graphics do FM";
        if (!Name.IsMatch(file) || (kind == "face") != (type == "x")) return "pedido inválido";
        if (png == null || png.Length < 100 || png[0] != 0x89 || png[1] != (byte)'P' || png[2] != (byte)'N' || png[3] != (byte)'G') return "a imagem não chegou inteira";
        lock (L)
        {
            Directory.CreateDirectory(Dir(graphics));
            var p = Path.Combine(Dir(graphics), file);
            File.WriteAllBytes(p + ".tmp", png); File.Move(p + ".tmp", p, true);
            Config(graphics);
        }
        return "";
    }

    public static string Delete(string graphics, string kind, string uid, string type)
    {
        var file = $"{kind}_{uid}_{type}.png";
        if (graphics == null || !Name.IsMatch(file)) return "pedido inválido";
        lock (L) { var p = Path.Combine(Dir(graphics), file); if (File.Exists(p)) File.Delete(p); if (Directory.Exists(Dir(graphics))) Config(graphics); }
        return "";
    }

    static void Config(string graphics)
    {
        var sb = new StringBuilder("<record>\n\t<boolean id=\"preload\" value=\"false\"/>\n\t<boolean id=\"amap\" value=\"false\"/>\n\t<list id=\"maps\">\n");
        foreach (var f in Directory.GetFiles(Dir(graphics), "*.png").OrderBy(x => x, StringComparer.Ordinal))
        {
            var m = Name.Match(Path.GetFileName(f)); if (!m.Success) continue;
            sb.Append($"\t\t<record from=\"{Path.GetFileNameWithoutExtension(f)}\" to=\"{Target(m.Groups[1].Value, m.Groups[2].Value, m.Groups[3].Value)}\"/>\n");
        }
        sb.Append("\t</list>\n</record>\n");
        var c = Path.Combine(Dir(graphics), "config.xml");
        File.WriteAllText(c + ".tmp", sb.ToString(), new UTF8Encoding(false)); File.Move(c + ".tmp", c, true);
    }
}
