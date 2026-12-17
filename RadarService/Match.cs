using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;

namespace RadarFM;

// Lê a última partida do time humano: placar, xG, chutes por zona, rede de passes,
// posição média de cada jogador (com e sem a bola), posse por terço e notas.
// Roda como uma sequência de passos (cada "yield" = um passo do motor), na thread do jogo.
public class MatchReader
{
    public const string L = "game.GameCurrentManager.Team.LastFixture";
    readonly Fm fm;
    readonly List<string> bound = new(), nodes = new();
    public Dictionary<string, object> Result;

    readonly string R;   // a partida a ler (a última, ou uma antiga achada pelo MatchFinder)
    public MatchReader(Fm fm, string root = L) { this.fm = fm; R = root; }

    void B(string p) { fm.Bind(p); bound.Add(p); }
    double? N(string p)
    {
        var s = fm.Text(p);
        return double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? Math.Round(d, 4) : null;
    }
    string T(string p) { var s = fm.Text(p); return s == "" ? null : s; }

    static readonly string[] Zones =
    {
        "LocationSixYardBox", "LocationPenaltyBoxNearSpot", "LocationPenaltyBoxLeftClose", "LocationPenaltyBoxRightClose",
        "LocationPenaltyBoxLeftCorner", "LocationPenaltyBoxRightCorner", "LocationOutsideBoxLeftCentral", "LocationOutsideBoxRightCentral",
        "LocationOutsideBoxFarFromGoal", "LocationOutsideBoxWideLeft", "LocationOutsideBoxWideRight", "LocationOutsideBoxLeftCornerFlag", "LocationOutsideBoxRightCornerFlag",
    };
    static readonly string[] ShotF = { "ExpectedGoals", "Goals", "ShotAttempts", "ShotsOnTarget", "ShotsBlocked", "ShotsMissed", "ShotsSaved" };
    static readonly string[] PassThirds = { "DefensiveThirdPassesCompleted", "MiddleThirdPassesCompleted", "FinalThirdPassesCompleted", "PassCompleted" };
    static readonly string[] PossThirds = { "DefensiveThirdPossession", "MiddleThirdPossession", "FinalThirdPossession" };
    static readonly Dictionary<string, string> Basics = new()
    {
        ["date"] = "FixtureDate", ["comp"] = "Competition.Name", ["home"] = "HomeTeam.Name", ["away"] = "AwayTeam.Name",
        ["homeUid"] = "HomeTeam.UniqueId", ["awayUid"] = "AwayTeam.UniqueId", ["homeScore"] = "HomeScore", ["awayScore"] = "AwayScore",
        ["homeXg"] = "HomeExpectedGoals", ["awayXg"] = "AwayExpectedGoals", ["homePoss"] = "HomePossession", ["awayPoss"] = "AwayPossession",
        ["homeShots"] = "HomeShots", ["awayShots"] = "AwayShots", ["homeSot"] = "HomeShotsOnTarget", ["awaySot"] = "AwayShotsOnTarget",
        ["summary"] = "ActionZonesVisualisation.PerformanceSummary",
    };
    // listas de cada lado: tipo -> caminho
    static readonly (string kind, string path)[] Lists =
    {
        ("lu", "Lineup"), ("pm", "PassMap.SubjectTeamPlayerData"), ("ev", "EventInfos"),
        ("ac", "AveragePositionMap.CombinedPlayerData"), ("ai", "AveragePositionMap.InPossessionPlayerData"), ("ao", "AveragePositionMap.OutOfPossessionPlayerData"),
    };

    // Espera até a condição ou o limite de passos.
    IEnumerable<int> Wait(Func<bool> ok, int min = 20, int max = 300)
    {
        for (int w = 0; w < max; w++)
        {
            yield return 1;
            if (w >= min && ok()) break;
        }
        for (int w = 0; w < 8; w++) yield return 1;   // folga para os últimos campos
    }

    public IEnumerator<int> Run()
    {
        foreach (var p in Basics.Values) B($"{R}.{p}");
        foreach (var side in new[] { "Home", "Away" })
        {
            foreach (var f in ShotF) B($"{R}.{side}ShotMap.{f}");
            foreach (var z in Zones) { B($"{R}.{side}ShotMap.ShotLocationPitch.{z}.SubjectStatValue"); B($"{R}.{side}ShotMap.ShotLocationPitch.{z}.XgValue"); }
            foreach (var t in PassThirds) B($"{R}.{side}PassMap.PassCompletionData.{t}");
            foreach (var t in PossThirds) B($"{R}.ActionZonesVisualisation.{side}TeamActionZonesData.{t}");
            foreach (var (_, path) in Lists) B($"{R}.{side}{path}");
        }
        foreach (var s in Wait(() => fm.List($"{R}.HomeLineup") != null && fm.List($"{R}.AwayLineup") != null && fm.Text($"{R}.AwayShotMap.ShotAttempts") != "")) yield return s;

        var r = new Dictionary<string, object>();
        foreach (var (k, p) in Basics)
        {
            if (k.EndsWith("Uid") || k.EndsWith("Score") || k.EndsWith("Xg") || k.EndsWith("Poss") || k.EndsWith("Shots") || k.EndsWith("Sot")) { var v = N($"{R}.{p}"); if (v != null) r[k] = v; }
            else { var v = T($"{R}.{p}"); if (v != null) r[k] = v; }
        }
        var sides = new Dictionary<string, object>();
        r["sides"] = sides;
        var items = new List<(string side, string kind, int j, string node)>();
        foreach (var side in new[] { "Home", "Away" })
        {
            var sd = new Dictionary<string, object>();
            sides[side.ToLowerInvariant()] = sd;
            var shots = new Dictionary<string, object>();
            foreach (var f in ShotF) { var v = N($"{R}.{side}ShotMap.{f}"); if (v != null) shots[f] = v; }
            var zones = new Dictionary<string, object>();
            foreach (var z in Zones)
            {
                var n = N($"{R}.{side}ShotMap.ShotLocationPitch.{z}.SubjectStatValue"); var x = N($"{R}.{side}ShotMap.ShotLocationPitch.{z}.XgValue");
                if (n != null) zones[z.Replace("Location", "")] = new Dictionary<string, object> { ["n"] = n, ["xg"] = x ?? 0 };
            }
            shots["zones"] = zones;
            sd["shots"] = shots;
            var pt = new Dictionary<string, object>();
            foreach (var t in PassThirds) { var v = N($"{R}.{side}PassMap.PassCompletionData.{t}"); if (v != null) pt[t] = v; }
            sd["passThirds"] = pt;
            var po = new Dictionary<string, object>();
            foreach (var t in PossThirds) { var v = N($"{R}.ActionZonesVisualisation.{side}TeamActionZonesData.{t}"); if (v != null) po[t] = v; }
            sd["possThirds"] = po;
            // itens das listas viram nós próprios
            foreach (var (kind, path) in Lists)
            {
                var lst = fm.List($"{R}.{side}{path}");
                if (lst == null) continue;
                for (int j = 0; j < lst.Count; j++)
                {
                    var node = $"radar.m{side[0]}{kind}{j}";
                    fm.Set(node, lst[j]); nodes.Add(node);
                    items.Add((side, kind, j, node));
                    var who = kind == "pm" ? ".PlayerMatchData.Player" : ".Player";
                    B(node + who + ".Name"); B(node + who + ".UniqueId");
                    if (kind == "lu") { B(node + ".Rating"); B(node + ".PlayerEvents"); }
                    else if (kind == "ev") { B(node + ".EventType"); B(node + ".TimeString"); B(node + ".Player2.Name"); B(node + ".Player2.UniqueId"); }
                    else if (kind == "pm") { B(node + ".TotalPassCombinations"); B(node + ".PassCompletionPercentage"); B(node + ".PassCombinations"); }
                    else { B(node + ".SquadNumber"); B(node + ".AveragePosition"); }
                }
            }
        }
        if (items.Count > 0)
        {
            var last = items[^1];
            foreach (var s in Wait(() => fm.Text(last.node + ".Player.Name") != "" || fm.Text(last.node + ".PlayerMatchData.Player.Name") != "")) yield return s;
        }
        var combos = new List<(Dictionary<string, object> owner, string node)>();
        foreach (var it in items)
        {
            var sd = (Dictionary<string, object>)sides[it.side.ToLowerInvariant()];
            var who = it.kind == "pm" ? ".PlayerMatchData.Player" : ".Player";
            var row = new Dictionary<string, object>();
            var nm = T(it.node + who + ".Name"); if (nm != null) row["name"] = nm;
            var uid = N(it.node + who + ".UniqueId"); if (uid != null) row["uid"] = uid;
            if (it.kind == "lu")
            {
                var v = N(it.node + ".Rating"); if (v != null) row["rating"] = v;
                var el = fm.List(it.node + ".PlayerEvents");
                if (el != null && el.Count > 0)
                {
                    var codes = new List<object>();
                    for (int k = 0; k < el.Count; k++) { try { if (double.TryParse(el[k].AsString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var c)) codes.Add(c); } catch { } }
                    row["ev"] = codes;
                }
            }
            else if (it.kind == "ev")
            {
                row["type"] = N(it.node + ".EventType");
                row["time"] = T(it.node + ".TimeString");
                var n2 = T(it.node + ".Player2.Name"); if (n2 != null) row["name2"] = n2;
                var u2 = N(it.node + ".Player2.UniqueId"); if (u2 != null) row["uid2"] = u2;
            }
            else if (it.kind == "pm")
            {
                row["passes"] = N(it.node + ".TotalPassCombinations");
                row["pct"] = N(it.node + ".PassCompletionPercentage");
                var cl = fm.List(it.node + ".PassCombinations");
                var cs = new List<object>(); row["to"] = cs;
                if (cl != null)
                    for (int k = 0; k < cl.Count; k++)
                    {
                        var cn = it.node + "c" + k;
                        fm.Set(cn, cl[k]); nodes.Add(cn);
                        B(cn + ".Player.Name"); B(cn + ".Player.UniqueId"); B(cn + ".PassMapSize");
                        var c = new Dictionary<string, object>(); cs.Add(c); combos.Add((c, cn));
                    }
            }
            else
            {
                var n = N(it.node + ".SquadNumber"); if (n != null) row["num"] = n;
                // posição média: dicionário com largura ('mEuQ') e comprimento ('8DzB'), em metros a partir do centro
                try
                {
                    var dr = fm.Get(it.node + ".AveragePosition")?.Get()?.TryCast<SI.Bindable.DynamicReference>();
                    if (dr != null)
                    {
                        var en = dr.GetEnumerator();
                        while (en.MoveNext())
                        {
                            var kv = en.Current;
                            if (!double.TryParse(kv.Value?.AsString() ?? "", NumberStyles.Float, CultureInfo.InvariantCulture, out var d)) continue;
                            if (kv.Key == 0x6d457551) row["x"] = Math.Round(d, 2);
                            else if (kv.Key == 0x38447a42) row["y"] = Math.Round(d, 2);
                        }
                    }
                }
                catch { }
            }
            var key = it.kind;
            if (!sd.TryGetValue(key, out var lo)) sd[key] = lo = new List<object>();
            ((List<object>)lo).Add(row);
        }
        if (combos.Count > 0)
        {
            var lc = combos[^1].node;
            foreach (var s in Wait(() => fm.Text(lc + ".Player.Name") != "", 15, 240)) yield return s;
            foreach (var (c, cn) in combos)
            {
                var nm = T(cn + ".Player.Name"); if (nm != null) c["name"] = nm;
                var uid = N(cn + ".Player.UniqueId"); if (uid != null) c["uid"] = uid;
                c["w"] = N(cn + ".PassMapSize");
            }
        }
        foreach (var p in bound) fm.Unbind(p);
        foreach (var n in nodes) fm.Remove(n);
        r["v"] = 2;   // versão do formato (partidas antigas são relidas)
        Result = r;
    }

    public void Abort()
    {
        foreach (var p in bound) fm.Unbind(p);
        foreach (var n in nodes) fm.Remove(n);
    }
}

// Partidas lidas, um arquivo por save (a mais recente primeiro).
public static class Matches
{
    static readonly object Lk = new();
    static string loadedFor;
    static List<Dictionary<string, object>> list;

    static string FileFor(string club, string manager)
    {
        var key = string.Concat((manager + "_" + club).Select(c => char.IsLetterOrDigit(c) ? c : '_'));
        return Path.Combine(Store.Dir, $"matches_{key}.json");
    }
    static void Ensure(string club, string manager)
    {
        var path = FileFor(club, manager);
        if (loadedFor == path && list != null) return;
        loadedFor = path; list = null;
        try
        {
            if (File.Exists(path))
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(path));
                list = doc.RootElement.EnumerateArray().Select(e => JsonSerializer.Deserialize<Dictionary<string, object>>(e.GetRawText())).ToList();
            }
        }
        catch { }
        list ??= new();
        // a mesma partida gravada duas vezes (versões antigas gravavam antes do resultado chegar): fica a que tem resultado
        static string Id(Dictionary<string, object> m) => m.TryGetValue("id", out var v) ? v?.ToString() ?? "" : "";
        var keep = new List<Dictionary<string, object>>();
        foreach (var m in list)
        {
            var i = keep.FindIndex(k => SameFixture(Id(k), Id(m)));
            if (i < 0) keep.Add(m);
            else if (Id(keep[i]).EndsWith("|") && !Id(m).EndsWith("|")) keep[i] = m;
        }
        list = keep;
    }
    // a mesma partida = mesma data do jogo (a parte antes do "|"; o resultado pode chegar depois)
    static bool SameFixture(string a, string b) { if (a == null || b == null) return false; string D(string x) { var i = x.IndexOf('|'); return i < 0 ? x : x.Substring(0, i); } return D(a) == D(b); }
    // placar de uma chave "data|3 - 1" (null quando o resultado ainda não veio)
    static (double h, double a)? Score(string id)
    {
        var i = (id ?? "").IndexOf('|'); if (i < 0) return null;
        var m = System.Text.RegularExpressions.Regex.Match(id.Substring(i + 1), @"(\d+)\s*-\s*(\d+)");
        return m.Success ? (double.Parse(m.Groups[1].Value), double.Parse(m.Groups[2].Value)) : null;
    }
    static double? Num(Dictionary<string, object> m, string k) => !m.TryGetValue(k, out var o) ? null : o is double d ? d : o is JsonElement { ValueKind: JsonValueKind.Number } e ? e.GetDouble() : null;
    // mesmo jogo, mas disputado de novo depois de recarregar o save: placar ou xG diferentes do que está guardado
    static bool Replayed(Dictionary<string, object> m, string id, double? xg)
    {
        if (Score(id) is { } s && Num(m, "homeScore") is { } h && Num(m, "awayScore") is { } a && (h != s.h || a != s.a)) return true;
        return xg is { } x && Num(m, "homeXg") is { } o && Math.Abs(o - x) > 0.001;
    }
    public static bool Has(string club, string manager, string id, double? xg = null)
    {
        lock (Lk) { Ensure(club, manager); return list.Any(m => m.TryGetValue("id", out var v) && SameFixture(v?.ToString(), id) && m.TryGetValue("v", out var ver) && ver?.ToString() == "2" && !Replayed(m, id, xg)); }
    }
    // guardada com um placar que não vale mais
    public static bool Stale(string club, string manager, string id)
    {
        lock (Lk) { Ensure(club, manager); return list.Any(m => m.TryGetValue("id", out var v) && SameFixture(v?.ToString(), id) && Replayed(m, id, null)); }
    }
    public static void Add(string club, string manager, Dictionary<string, object> m)
    {
        Task.Run(() =>
        {
            lock (Lk)
            {
                try
                {
                    Ensure(club, manager);
                    list.RemoveAll(x => x.TryGetValue("id", out var v) && SameFixture(v?.ToString(), m["id"]?.ToString()));
                    list.Insert(0, m);
                    // a mais recente primeiro, mesmo quando uma antiga é recuperada depois
                    list = list.OrderByDescending(x => x.TryGetValue("day", out var d) ? d?.ToString() ?? "" : "", StringComparer.Ordinal).ToList();
                    Directory.CreateDirectory(Store.Dir);
                    var path = FileFor(club, manager);
                    File.WriteAllText(path + ".tmp", JsonSerializer.Serialize(list));
                    File.Move(path + ".tmp", path, true);
                }
                catch { }
            }
        });
    }
    public static byte[] Json(string club, string manager)
    {
        lock (Lk)
        {
            if (string.IsNullOrEmpty(club)) return JsonSerializer.SerializeToUtf8Bytes(new List<object>());
            Ensure(club, manager);
            return JsonSerializer.SerializeToUtf8Bytes(list);
        }
    }
}
