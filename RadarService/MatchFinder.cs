using System;
using System.Collections.Generic;
using System.Linq;

namespace RadarFM;

// Procura partidas já jogadas que o Radar não guardou. Duas fontes do próprio FM: a lista de últimas partidas da
// Central de Dados e, uma vez por sessão, a lista de jogos da temporada na Forma de cada jogador do elenco.
// Os caminhos são ligados na hora (o aviso de "última partida" do FM não se renova durante a sessão). Só leitura.
public class MatchFinder
{
    const string T = "game.GameCurrentManager.Team";
    const int FixtureKey = 1718907494;   // a partida dentro de cada item da lista da Central de Dados
    readonly Fm fm; readonly string club; readonly bool deep, verify; readonly Func<string, double?, bool> has;
    readonly List<string> bound = new(), nodes = new();
    public readonly List<(string root, string key)> Found = new();
    public bool DeepDone; public int Seen;

    // verify: confere também o placar e o xG das que já estão guardadas (o save recarregado faz o mesmo jogo acontecer de novo)
    public MatchFinder(Fm fm, string club, bool deep, bool verify, Func<string, double?, bool> has) { this.fm = fm; this.club = club; this.deep = deep; this.verify = verify; this.has = has; }
    void B(string p) { fm.Bind(p); bound.Add(p); }
    void Node(string n, SI.Core.TypedValue v) { fm.Set(n, v); nodes.Add(n); }

    static SI.Core.TypedValue Field(SI.Core.TypedValue v, int key)
    {
        var d = v?.Get()?.TryCast<SI.Bindable.DynamicReference>(); if (d == null) return null;
        var en = d.GetEnumerator(); while (en.MoveNext()) if (en.Current.Key == key) return en.Current.Value;
        return null;
    }

    public IEnumerator<int> Run()
    {
        var roots = new List<string>();
        B(T + ".DataHubLastMatchFixtureDropdown");
        for (int w = 0; w < 200 && (w < 20 || fm.List(T + ".DataHubLastMatchFixtureDropdown") == null); w++) yield return 1;
        var l = fm.List(T + ".DataHubLastMatchFixtureDropdown");
        for (int i = 0; l != null && i < Math.Min(l.Count, 60); i++)
        {
            var f = Field(l[i], FixtureKey); if (f == null || f.IsNull) continue;
            Node("radar.mf" + i, f); roots.Add("radar.mf" + i);
        }
        if (deep)
        {
            var sq = fm.List(T + ".Players"); int n = sq == null ? 0 : Math.Min(sq.Count, 60);
            for (int i = 0; i < n; i++) { Node("radar.mp" + i, sq[i]); B($"radar.mp{i}.Form"); B($"radar.mp{i}.Form.PlayerFormFixturesList"); yield return 1; }
            int got = -1; for (int w = 0, same = 0; n > 0 && w < 400 && same < 60; w++) { yield return 1; var c = Enumerable.Range(0, n).Count(i => fm.List($"radar.mp{i}.Form.PlayerFormFixturesList") != null); same = c == got ? same + 1 : 0; got = c; }
            for (int i = 0; i < n; i++)
            {
                var fl = fm.List($"radar.mp{i}.Form.PlayerFormFixturesList");
                for (int j = 0; fl != null && j < Math.Min(fl.Count, 80); j++) { var nd = $"radar.mg{i}x{j}"; Node(nd, fl[j]); roots.Add(nd + ".Fixture"); }
                yield return 1;
            }
            DeepDone = got > 0;
        }
        // data primeiro (a mesma partida aparece para vários jogadores); o resto só de uma de cada
        for (int i = 0; i < roots.Count; i++) { B(roots[i] + ".FixtureDate"); if (i % 40 == 39) yield return 1; }
        for (int w = 0; w < 300 && (w < 30 || roots.Any(r => fm.Text(r + ".FixtureDate") == "")); w++) yield return 1;
        var one = new Dictionary<string, string>();
        foreach (var r in roots) { var d = fm.Text(r + ".FixtureDate"); if (d.Contains("Data1") && !one.ContainsKey(d) && (verify || !has(d + "|", null))) one[d] = r; }
        Seen = roots.Select(r => fm.Text(r + ".FixtureDate")).Where(d => d.Contains("Data1")).Distinct().Count();
        int nb = 0; foreach (var r in one.Values) { foreach (var f in new[] { ".Result", ".HomeTeam.Name", ".AwayTeam.Name", ".HomeExpectedGoals" }) B(r + f); if (++nb % 10 == 0) yield return 1; }
        for (int w = 0; one.Count > 0 && w < 300 && (w < 30 || one.Values.Any(r => fm.Text(r + ".Result") == "" || fm.Text(r + ".AwayTeam.Name") == "")); w++) yield return 1;
        // só jogos do time principal (a Forma traz os do clube anterior de quem chegou no meio da temporada)
        foreach (var (d, r) in one)
        {
            var res = fm.Text(r + ".Result"); if (!res.Any(char.IsDigit) || fm.Text(r + ".HomeTeam.Name") != club && fm.Text(r + ".AwayTeam.Name") != club) continue;
            double? xg = double.TryParse(fm.Text(r + ".HomeExpectedGoals"), System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var x) && x > 0 ? x : null;
            if (!has(d + "|" + res, xg)) Found.Add((r, d + "|" + res));
        }
    }

    // os nós ficam até as partidas achadas serem lidas
    public void End() { foreach (var p in bound) fm.Unbind(p); foreach (var n in nodes) fm.Remove(n); bound.Clear(); nodes.Clear(); }
}
