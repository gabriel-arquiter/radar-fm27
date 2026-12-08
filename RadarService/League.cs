using System;
using System.Collections.Generic;
using System.Globalization;

namespace RadarFM;

// Calendário e tabela do time humano: os próximos 5 jogos (data, mando, adversário, competição)
// e a tabela da liga principal. Só leitura, em passos curtos na thread do jogo (como o MatchReader).
public class LeagueReader
{
    const string T = "game.GameCurrentManager.Team";
    const int FixtureKey = 1464423249;   // chave da partida dentro de cada item de Next5FixturesData
    readonly Fm fm;
    readonly List<string> bound = new(), nodes = new();
    public Dictionary<string, object> Result;

    public LeagueReader(Fm fm) { this.fm = fm; }

    void B(string p) { fm.Bind(p); bound.Add(p); }
    double? N(string p) => double.TryParse(fm.Text(p), NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? Math.Round(d, 4) : null;
    string S(string p) { var s = fm.Text(p); return s == "" ? null : s; }

    IEnumerable<int> Wait(Func<bool> ok, int min = 20, int max = 240)
    {
        for (int w = 0; w < max; w++) { yield return 1; if (w >= min && ok()) break; }
        for (int w = 0; w < 8; w++) yield return 1;
    }

    static readonly string[] FixF = { "FixtureDate", "HomeTeam.Name", "HomeTeam.UniqueId", "HomeTeam.Club.Reputation", "AwayTeam.Name", "AwayTeam.UniqueId", "AwayTeam.Club.Reputation", "Competition.Name" };
    // linha de LeagueCombinedTable: um dicionário pronto, casa e fora separados (as chaves são os nomes de 4 letras do FM)
    const int KTeam = 1415930221, KPos = 2054452848, KPld = 1735421028, KPts = 1735159666, KGd = 1818715238, KFate = 1717662821, KFateAbbr = 1851878757, KFateName = 1684370275, KZone = 1349613671, KZoneName = 1466127682, KStage = 1937006951;
    static readonly (string name, int home, int away)[] Sums = { ("won", 1752657774, 1635217262), ("drawn", 1751413358, 1633972846), ("lost", 1751936883, 1634496371), ("goalsfor", 1751543666, 1634103154), ("goalsagainst", 1751213921, 1633773409) };

    static Dictionary<int, SI.Core.TypedValue> Dict(SI.Core.TypedValue v)
    {
        var d = new Dictionary<int, SI.Core.TypedValue>(); var dr = v?.Get()?.TryCast<SI.Bindable.DynamicReference>(); if (dr == null) return d;
        var en = dr.GetEnumerator(); while (en.MoveNext()) if (en.Current.Value != null) d[(int)en.Current.Key] = en.Current.Value;
        return d;
    }
    static string Str(Dictionary<int, SI.Core.TypedValue> d, int k) { try { return d.TryGetValue(k, out var v) && !v.IsNull ? Fm.Clean(v.AsString() ?? "") : ""; } catch { return ""; } }
    static double Num(Dictionary<int, SI.Core.TypedValue> d, int k) => double.TryParse(Str(d, k), NumberStyles.Float, CultureInfo.InvariantCulture, out var x) ? x : 0;

    public IEnumerable<int> Run()
    {
        var r = new Dictionary<string, object>();
        B(T + ".Next5FixturesData"); B(T + ".LeaguePosition"); B(T + ".MediaExpectedPosition"); B(T + ".SetupLeague.Name");
        foreach (var s in Wait(() => fm.List(T + ".Next5FixturesData") != null)) yield return s;
        r["position"] = N(T + ".LeaguePosition");
        r["expected"] = N(T + ".MediaExpectedPosition");
        r["league"] = S(T + ".SetupLeague.Name");

        // próximos jogos: cada item é um dicionário {partida, adversário}; a partida vira um nó para ler os campos
        var fixtures = new List<object>(); r["fixtures"] = fixtures;
        var fl = fm.List(T + ".Next5FixturesData");
        var fnodes = new List<string>();
        if (fl != null)
            for (int j = 0; j < fl.Count; j++)
            {
                try
                {
                    var dr = fl[j].Get()?.TryCast<SI.Bindable.DynamicReference>();
                    if (dr == null) continue;
                    var en = dr.GetEnumerator();
                    while (en.MoveNext())
                        if (en.Current.Key == FixtureKey && en.Current.Value != null)
                        {
                            var node = "radar.nx" + j; fm.Set(node, en.Current.Value); nodes.Add(node); fnodes.Add(node);
                            foreach (var f in FixF) B(node + "." + f);
                        }
                }
                catch { }
            }
        if (fnodes.Count > 0)
            foreach (var s in Wait(() => fm.Text(fnodes[^1] + ".AwayTeam.Name") != "", 15)) yield return s;
        foreach (var node in fnodes)
            fixtures.Add(new Dictionary<string, object>
            {
                ["date"] = S(node + ".FixtureDate"),
                ["home"] = S(node + ".HomeTeam.Name"), ["homeUid"] = N(node + ".HomeTeam.UniqueId"), ["homeRep"] = N(node + ".HomeTeam.Club.Reputation"),
                ["away"] = S(node + ".AwayTeam.Name"), ["awayUid"] = N(node + ".AwayTeam.UniqueId"), ["awayRep"] = N(node + ".AwayTeam.Club.Reputation"),
                ["comp"] = S(node + ".Competition.Name"),
            });

        // tabela: fases atuais das competições dos próximos jogos (ex.: estadual) e da liga do cadastro. Vale a primeira fase de
        // pontos corridos com o seu time; no mata-mata, a fase de pontos já encerrada (CurrentLiveTableDefaultStage). LeagueTable vem vazia sem o contexto do tipo de tabela; LeagueCombinedTable não precisa dele.
        var me = fm.Text(T + ".Name"); if (me == "") { B(T + ".Name"); foreach (var s in Wait(() => fm.Text(T + ".Name") != "", 5, 60)) yield return s; me = fm.Text(T + ".Name"); }
        var bases = new List<string>(); var seen = new HashSet<string>();
        foreach (var node in fnodes) if (seen.Add(fm.Text(node + ".Competition.Name"))) bases.Add(node + ".Competition");
        bases.Add(T + ".SetupLeague");
        var table = new List<object>(); r["table"] = table; int ns = 0;
        foreach (var b in bases)
        {
            var lp = b + ".CurrentStages"; var dp = b + ".CurrentLiveTableDefaultStage"; B(lp); B(dp);
            foreach (var s in Wait(() => fm.List(lp) != null && fm.Get(dp) != null, 10, 90)) yield return s;
            var cand = new List<(SI.Core.TypedValue v, bool done)>();
            var sl = fm.List(lp); if (sl != null) for (int i = 0; i < Math.Min(sl.Count, 4); i++) cand.Add((sl[i], false));
            if (Dict(fm.Get(dp)).TryGetValue(KStage, out var dv)) cand.Add((dv, sl != null));
            foreach (var (sv, done) in cand)
            {
                if (table.Count > 0) break;
                var st = "radar.ls" + (ns++); fm.Set(st, sv); nodes.Add(st); B(st + ".IsLeagueStage"); B(st + ".StageName");
                foreach (var s in Wait(() => fm.Text(st + ".IsLeagueStage") != "", 10, 90)) yield return s;
                if (fm.Text(st + ".IsLeagueStage") != "True") continue;
                var tp = st + ".LeagueCombinedTable"; var zp = st + ".LeagueTableColorGroups"; B(tp); B(zp);
                // a lista chega vazia e só depois é preenchida
                foreach (var s in Wait(() => fm.List(tp) is { Count: >= 4 } && fm.List(zp) != null, 10, 900)) yield return s;
                var tl = fm.List(tp); if (tl == null || tl.Count < 4) continue;
                var rd = new List<(string node, Dictionary<int, SI.Core.TypedValue> d)>();
                for (int j = 0; j < Math.Min(tl.Count, 40); j++)
                {
                    var d = Dict(tl[j]); if (!d.TryGetValue(KTeam, out var tv)) continue;
                    var tn = $"radar.lt{ns}_{j}"; fm.Set(tn, tv); nodes.Add(tn); B(tn + ".Name"); B(tn + ".UniqueId"); rd.Add((tn, d));
                }
                if (rd.Count == 0) continue;
                foreach (var s in Wait(() => rd.TrueForAll(x => fm.Text(x.node + ".Name") != "" && fm.Text(x.node + ".UniqueId") != ""), 15)) yield return s;
                var rows = new List<object>(); bool mine = false;
                foreach (var (tn, d) in rd)
                {
                    var name = S(tn + ".Name"); if (name == null) continue;
                    if (name == me) mine = true;
                    var f = d.TryGetValue(KFate, out var fv) ? Dict(fv) : new();
                    var row = new Dictionary<string, object> { ["team"] = name, ["uid"] = N(tn + ".UniqueId"), ["tableposition"] = Num(d, KPos), ["points"] = Num(d, KPts), ["played"] = Num(d, KPld), ["gd"] = Num(d, KGd), ["fate"] = Str(f, KFateAbbr), ["fateName"] = Str(f, KFateName), ["zone"] = Num(d, KZone) };
                    foreach (var (k, h, a) in Sums) row[k] = Num(d, h) + Num(d, a);
                    rows.Add(row);
                }
                if (!mine) continue;
                table.AddRange(rows);
                var zones = new List<object>(); r["zones"] = zones; r["tableDone"] = done;   // zonas coloridas da tabela (Qual., Desp.)
                var zl = fm.List(zp); if (zl != null) for (int j = 0; j < Math.Min(zl.Count, 12); j++) { var d = Dict(zl[j]); zones.Add(new Dictionary<string, object> { ["id"] = Num(d, KZone), ["name"] = Str(d, KZoneName) }); }
                B(b + ".Name"); foreach (var s in Wait(() => fm.Text(b + ".Name") != "", 2, 60)) yield return s;
                r["tableComp"] = S(b + ".Name"); r["tableStage"] = S(st + ".StageName");
            }
            if (table.Count > 0) break;
        }
        foreach (var p in bound) fm.Unbind(p);
        foreach (var n in nodes) fm.Remove(n);
        Result = r;
    }

    public void Abort()
    {
        foreach (var p in bound) fm.Unbind(p);
        foreach (var n in nodes) fm.Remove(n);
    }
}
