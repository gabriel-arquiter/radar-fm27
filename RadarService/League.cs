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
    static readonly string[] RowF = { "Team.Name", "Team.UniqueId", "TablePosition", "LeaguePoints", "LeagueGamesPlayed", "LeagueGamesWon", "LeagueGamesDrawn", "LeagueGamesLost", "LeagueGoalsFor", "LeagueGoalsAgainst" };
    static readonly string[] Stages = { "CurrentStage", "CurrentLiveTableDefaultStage", "DefaultCreatedStage" };

    public IEnumerable<int> Run()
    {
        var r = new Dictionary<string, object>();
        B(T + ".Next5FixturesData"); B(T + ".LeaguePosition"); B(T + ".MediaExpectedPosition"); B(T + ".SetupLeague.Name");
        foreach (var st in Stages) B($"{T}.SetupLeague.{st}.LeagueTable");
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

        // tabela: das competições dos próximos jogos (a liga de verdade, ex.: estadual) e da liga do cadastro;
        // vale a primeira fase com linhas que inclua o seu time (na pré-temporada pode não haver nenhuma)
        var me = fm.Text(T + ".Name");
        var bases = new List<string>();
        foreach (var node in fnodes) bases.Add(node + ".Competition");
        bases.Add(T + ".SetupLeague");
        var cands = new List<string>();
        foreach (var b in bases) foreach (var st in Stages) { var p = $"{b}.{st}.LeagueTable"; if (!cands.Contains(p)) { B(p); cands.Add(p); } }
        foreach (var s in Wait(() => false, 0, 30)) yield return s;
        var table = new List<object>(); r["table"] = table;
        int lt = 0;
        foreach (var cand in cands)
        {
            var tl = fm.List(cand);
            if (tl == null || tl.Count < 4) continue;
            var rnodes = new List<string>();
            for (int j = 0; j < Math.Min(tl.Count, 40); j++)
            {
                var node = "radar.lt" + (lt++); fm.Set(node, tl[j]); nodes.Add(node); rnodes.Add(node);
                foreach (var f in RowF) B(node + "." + f);
            }
            foreach (var s in Wait(() => fm.Text(rnodes[^1] + ".Team.Name") != "", 15)) yield return s;
            var rows = new List<object>(); bool mine = false;
            foreach (var node in rnodes)
            {
                var row = new Dictionary<string, object>();
                foreach (var f in RowF)
                {
                    var k = f == "Team.Name" ? "team" : f == "Team.UniqueId" ? "uid" : f.Replace("League", "").Replace("Games", "").ToLowerInvariant();
                    row[k] = f == "Team.Name" ? S(node + "." + f) : N(node + "." + f);
                }
                if (row["team"] == null) continue;
                if ((string)row["team"] == me) mine = true;
                rows.Add(row);
            }
            if (!mine) continue;
            table.AddRange(rows);
            var comp = cand.Substring(0, cand.LastIndexOf(".LeagueTable")); comp = comp.Substring(0, comp.LastIndexOf('.'));
            r["tableComp"] = S(comp + ".Name");
            break;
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
