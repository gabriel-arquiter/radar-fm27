using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;

namespace RadarFM;

// Histórico do elenco, um arquivo por save: condição/ritmo de cada dia de jogo
// e os atributos sempre que algum muda. O FM não guarda isso de forma legível, então o Radar registra.
public static class History
{
    public class Day { public string d { get; set; } public double? c { get; set; } public double? s { get; set; } public double? f { get; set; } public double? l { get; set; } public double? w { get; set; } public double? v { get; set; } }
    public class AttrSnap { public string d { get; set; } public Dictionary<string, string> a { get; set; } }
    public class Player
    {
        public string name { get; set; }
        public string pos { get; set; }
        public string last { get; set; }   // último dia em que estava no elenco
        public List<Day> days { get; set; } = new();
        public List<AttrSnap> attrs { get; set; } = new();
    }
    public class Doc
    {
        public string club { get; set; }
        public string manager { get; set; }
        public string since { get; set; }
        public string today { get; set; }
        public Dictionary<string, Player> players { get; set; } = new();
    }

    static readonly object L = new();
    static string loadedFor;
    static Doc doc;

    static string FileFor(string club, string manager)
    {
        var key = string.Concat((manager + "_" + club).Select(c => char.IsLetterOrDigit(c) ? c : '_'));
        return Path.Combine(Store.Dir, $"hist_{key}.json");
    }

    static void Ensure(string club, string manager)
    {
        var path = FileFor(club, manager);
        if (loadedFor == path && doc != null) return;
        loadedFor = path;
        doc = null;
        try { if (File.Exists(path)) doc = JsonSerializer.Deserialize<Doc>(File.ReadAllText(path)); } catch { }
        doc ??= new Doc { club = club, manager = manager };
        foreach (var ph in doc.players.Values) Collapse(ph);
    }

    // Fotos seguidas iguais (ou incompletas) não são mudança: deixa só a primeira de cada sequência.
    static bool Same(Dictionary<string, string> x, Dictionary<string, string> y) => x.Count == y.Count && x.All(kv => y.TryGetValue(kv.Key, out var v) && v == kv.Value);
    static void Collapse(Player ph)
    {
        int max = ph.attrs.Count == 0 ? 0 : ph.attrs.Max(a => a.a.Count);
        ph.attrs.RemoveAll(a => a.a.Count < max);
        for (int i = ph.attrs.Count - 1; i > 0; i--) if (Same(ph.attrs[i].a, ph.attrs[i - 1].a)) ph.attrs.RemoveAt(i);
    }

    // "5m R$ - 60m R$" -> 32.500 (meio da faixa, na moeda do jogador). m = mil, M = milhões.
    public static double? ValueMid(string t)
    {
        if (string.IsNullOrEmpty(t)) return null;
        var ms = System.Text.RegularExpressions.Regex.Matches(t, @"([\d.,]+)\s*(mil|mi|m|M|k|B|b)?");
        var vals = new List<double>();
        foreach (System.Text.RegularExpressions.Match m in ms)
        {
            if (!double.TryParse(m.Groups[1].Value.Replace(".", "").Replace(",", "."), System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var n)) continue;
            var u = m.Groups[2].Value;
            n *= u == "m" || u == "mil" || u == "k" ? 1e3 : u == "M" || u == "mi" ? 1e6 : u == "B" || u == "b" ? 1e9 : 1;
            vals.Add(n);
        }
        return vals.Count == 0 ? null : vals.Average();
    }

    static double? Num(Dictionary<string, object> r, string k) => r.TryGetValue(k, out var v) && v is double d ? d : null;

    // Chamado quando o elenco é relido (thread do jogo): copia os valores e grava em segundo plano.
    public static void Record(string club, string manager, DateTime? gameDay, List<Dictionary<string, object>> rows)
    {
        if (gameDay == null || string.IsNullOrEmpty(club) || rows.Count == 0) return;
        var day = gameDay.Value.ToString("yyyy-MM-dd");
        var copy = rows.Select(r => new Dictionary<string, object>(r)).ToList();
        Task.Run(() =>
        {
            lock (L)
            {
                try
                {
                    Ensure(club, manager);
                    doc.since ??= day;
                    doc.today = day;
                    foreach (var r in copy)
                    {
                        if (!r.TryGetValue("uid", out var u) || u is not double uid) continue;
                        var key = ((long)uid).ToString();
                        if (!doc.players.TryGetValue(key, out var ph)) doc.players[key] = ph = new Player();
                        ph.name = r.TryGetValue("name", out var n) ? n as string : ph.name;
                        ph.pos = r.TryGetValue("pos", out var p) ? p as string : ph.pos;
                        ph.last = day;
                        if (r.ContainsKey("cond"))
                        {
                            var dd = new Day { d = day, c = Num(r, "cond"), s = Num(r, "sharp"), f = Num(r, "fatigue"), l = Num(r, "load"), w = Num(r, "wage"), v = ValueMid(r.TryGetValue("valueText", out var vt) ? vt as string : null) };
                            if (ph.days.Count > 0 && ph.days[^1].d == day) ph.days[^1] = dd; else ph.days.Add(dd);
                        }
                        var a = r.Where(kv => kv.Key.Length > 1 && kv.Key[0] == 'a' && char.IsUpper(kv.Key[1]) && kv.Value is string)
                                 .ToDictionary(kv => kv.Key.Substring(1), kv => (string)kv.Value);
                        if (a.Count < 44) continue;   // leitura incompleta: não registra (são 47 atributos)
                        var lastA = ph.attrs.Count > 0 ? ph.attrs[^1] : null;
                        bool same = lastA != null && lastA.a.Count == a.Count && a.All(kv => lastA.a.TryGetValue(kv.Key, out var v) && v == kv.Value);
                        if (same) continue;
                        if (lastA != null && lastA.d == day) ph.attrs[^1] = new AttrSnap { d = day, a = a };
                        else ph.attrs.Add(new AttrSnap { d = day, a = a });
                        Collapse(ph);
                    }
                    Directory.CreateDirectory(Store.Dir);
                    var path = FileFor(club, manager);
                    File.WriteAllText(path + ".tmp", JsonSerializer.Serialize(doc));
                    File.Move(path + ".tmp", path, true);
                }
                catch { }
            }
        });
    }

    public static byte[] Json(string club, string manager)
    {
        lock (L)
        {
            if (string.IsNullOrEmpty(club)) return JsonSerializer.SerializeToUtf8Bytes(new Doc());
            Ensure(club, manager);
            return JsonSerializer.SerializeToUtf8Bytes(doc);
        }
    }
}
