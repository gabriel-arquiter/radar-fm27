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
        if (graphics == null || !Directory.Exists(Dir(graphics))) return new { files = Array.Empty<object>() };
        return new { files = Directory.GetFiles(Dir(graphics), "*.png").Select(f => (f, m: Name.Match(Path.GetFileName(f)))).Where(x => x.m.Success)
            .Select(x => new { kind = x.m.Groups[1].Value, uid = x.m.Groups[2].Value, type = x.m.Groups[3].Value, at = File.GetLastWriteTime(x.f).ToString("dd/MM HH:mm") }).ToArray() };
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
