using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;

namespace RadarFM;

// Partida ao vivo: enquanto o FM está num jogo (game.IsDuringMatch), lê a cada ~2 s o placar, o tempo, as
// estatísticas dos dois times e, por jogador, condição, nota, moral, linguagem corporal, cartões, lesão e o
// comentário de desempenho do FM. Só lê caminhos de dados (Bind/Text), como o resto do Radar.
public class LiveReader
{
    const int MatchPlayerKey = 1886157170;   // MatchPlayerReference dentro de cada item de match.MatchPlayers
    readonly Fm fm;
    readonly HashSet<string> bound = new();
    readonly List<string> nodes = new();
    readonly Stopwatch sw = Stopwatch.StartNew(), nodesSw = new();
    bool during, watching;
    public volatile Dictionary<string, object> Result;
    public volatile int Rev;

    public LiveReader(Fm fm) { this.fm = fm; }

    void B(string p) { if (bound.Add(p)) fm.Bind(p); }
    double? N(string p) => double.TryParse(fm.Text(p), NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? Math.Round(d, 3) : null;
    string S(string p) { var s = Fm.Clean(fm.Text(p) ?? ""); return s == "" || s == "(null)" ? null : s; }
    bool? Bo(string p) { var s = fm.Text(p); return s == "True" ? true : s == "False" ? false : null; }

    static readonly string[] TeamF = { "MatchTitle", "MatchHomeScore", "MatchAwayScore", "MatchTime", "MatchStatePeriod", "MatchHomeTeamName", "MatchAwayTeamName",
        "IsHomeTeamHuman", "IsManaging", "MatchIsLive", "HomePossession", "AwayPossession", "HomeShots", "AwayShots", "HomeShotsOnTarget", "AwayShotsOnTarget",
        "HomeExpectedGoals", "AwayExpectedGoals", "HomeCorners", "AwayCorners", "HomeFouls", "AwayFouls", "HomeTeam.UniqueId", "AwayTeam.UniqueId", "Competition.Name" };
    // campos ainda não mapeados: guardados em texto bruto ("raw") para mapear na próxima partida
    static readonly string[] RawF = { "XgValue", "MatchMomentum", "MatchDugoutEventCount", "MatchDugoutTimelineEvent0", "MatchDugoutTimelineEvent1", "MatchDugoutTimelineEvent2",
        "MatchLastFiveMinutesPossession", "MatchLatestScores", "HomeEventInfos", "AwayEventInfos", "Incidents", "MatchAnalysisFeedback", "Tactic.SubsRemaining", "Tactic.MentalityString",
        "Tactic.FormationName", "MatchCurrentTimeSlice", "MatchInjuryTime", "AddedTime", "MatchHighlightCommentary", "MatchIsInReplay" };
    static readonly string[] StatF = { "Player.Name", "Player.UniqueId", "TotalRating", "Goals", "Assists", "ShotAttempts", "ShotsOnTarget", "ExpectedGoals", "KeyPasses",
        "PassCompletionPercentage", "PassAttempts", "TackleCompleted", "Interceptions", "PossessionLost", "PossessionWon", "DistanceRan", "Sprints", "PressuresCompleted",
        "YellowCardedInMatch", "RedCardedInMatch", "ChancesCreated", "Player.Condition", "PlayerTeamSelectionIndex", "IncidentType", "MatchTime", "Position" };
    static readonly string[] MpF = { "Condition", "MatchRating", "Morale", "BodyLanguage", "IsSub", "CameOnMinute", "CameOffMinute", "MatchWasSubbedOff", "MatchInjuryType",
        "Performance", "Sharpness", "IsCaptain", "YellowCardedInMatch", "RedCardedInMatch", "UniqueId", "MatchWasSubbedOn", "Position" };

    // Chamado a cada passo do motor (thread do jogo)
    public void Tick()
    {
        if (sw.ElapsedMilliseconds < 2000) return;
        sw.Restart();
        B("game.IsDuringMatch");
        bool now = fm.Text("game.IsDuringMatch") == "True";
        if (!now)
        {
            if (during) { Stop(); during = false; if (Result != null) { var r = new Dictionary<string, object>(Result) { ["live"] = false, ["ended"] = true }; Result = r; Rev++; } }
            return;
        }
        if (!during) { during = true; watching = false; nodesSw.Restart(); hist.Clear(); lastMin = -1; foreach (var f in TeamF) B("match." + f); foreach (var f in RawF) B("match." + f); }
        // listas de jogadores: refeitas a cada 20 s (substituições mudam quem está em campo)
        if (!watching || nodesSw.ElapsedMilliseconds > 20000) { if (SetNodes()) { watching = true; nodesSw.Restart(); } }
        try { Snapshot(); } catch { }
    }

    static string Short(string t) => string.IsNullOrEmpty(t) || t == "(null)" ? null : t.Length > 120 ? t.Substring(0, 120) : t;

    bool SetNodes()
    {
        var home = fm.List("match.MatchHomeTeamPlayers"); var away = fm.List("match.MatchAwayTeamPlayers"); var mps = fm.List("match.MatchPlayers");
        B("match.MatchHomeTeamPlayers"); B("match.MatchAwayTeamPlayers"); B("match.MatchPlayers");
        if (home == null || away == null) return false;
        void Stats(Il2CppSystem.Collections.Generic.List<SI.Core.TypedValue> l, string pre)
        {
            for (int i = 0; i < l.Count && i < 30; i++) { var n = $"radar.{pre}{i}"; fm.Set(n, l[i]); if (!nodes.Contains(n)) nodes.Add(n); foreach (var f in StatF) B(n + "." + f); }
            hCount[pre] = Math.Min(l.Count, 30);
        }
        Stats(home, "lh"); Stats(away, "la");
        int m = 0;
        if (mps != null)
            for (int i = 0; i < mps.Count && i < 60; i++)
            {
                try
                {
                    var dr = mps[i].Get()?.TryCast<SI.Bindable.DynamicReference>(); if (dr == null) continue;
                    var en = dr.GetEnumerator();
                    while (en.MoveNext())
                        if (en.Current.Key == MatchPlayerKey && en.Current.Value != null)
                        {
                            var n = $"radar.lm{m++}"; fm.Set(n, en.Current.Value); if (!nodes.Contains(n)) nodes.Add(n);
                            foreach (var f in MpF) B(n + "." + f);
                        }
                }
                catch { }
            }
        hCount["lm"] = m;
        // posição média de cada jogador no jogo (a mesma do painel Análise do FM), dos dois lados: geral, com a bola e sem a bola
        foreach (var side in new[] { "Home", "Away" }) foreach (var kind in new[] { "Combined", "InPossession", "OutOfPossession" })
        {
            var path = $"match.{side}AveragePositionMap.{kind}PlayerData"; B(path); var key = $"lap{side[0]}{kind[0]}";
            int c = 0;
            try
            {
                var ap = fm.List(path);
                if (ap != null)
                    for (int j = 0; j < ap.Count && j < 30; j++)
                    {
                        var n = $"radar.{key}x{j}"; fm.Set(n, ap[j]); if (!nodes.Contains(n)) nodes.Add(n);
                        B(n + ".Player.UniqueId"); B(n + ".AveragePosition"); c++;
                    }
            }
            catch { }
            hCount[key] = c;
        }
        return true;
    }

    // uid -> (largura, comprimento) em metros a partir do centro; comprimento positivo = para o ataque do time
    Dictionary<long, double[]> AvgPos(string side)
    {
        var d = new Dictionary<long, double[]>();
        for (int j = 0; j < hCount.GetValueOrDefault("lap" + side); j++)
        {
            var n = $"radar.lap{side}x{j}";
            try
            {
                var uid = N(n + ".Player.UniqueId"); if (uid == null) continue;
                var dr = fm.Get(n + ".AveragePosition")?.Get()?.TryCast<SI.Bindable.DynamicReference>(); if (dr == null) continue;
                double? x = null, y = null;
                var en = dr.GetEnumerator();
                while (en.MoveNext())
                {
                    var kv = en.Current;
                    if (!double.TryParse(kv.Value?.AsString() ?? "", NumberStyles.Float, CultureInfo.InvariantCulture, out var v)) continue;
                    if (kv.Key == 0x6d457551) x = Math.Round(v, 2); else if (kv.Key == 0x38447a42) y = Math.Round(v, 2);
                }
                if (x != null && y != null && !(x == 0 && y == 0)) d[(long)uid.Value] = new[] { x.Value, y.Value };
            }
            catch { }
        }
        return d;
    }
    readonly Dictionary<string, int> hCount = new();
    readonly List<object> hist = new(); int lastMin = -1;

    void Snapshot()
    {
        var r = new Dictionary<string, object> { ["live"] = true, ["at"] = DateTime.Now.ToString("HH:mm:ss") };
        foreach (var f in TeamF)
        {
            var p = "match." + f;
            r[char.ToLowerInvariant(f[0]) + f.Substring(1)] = f.StartsWith("Is") || f == "MatchIsLive" ? Bo(p) : f is "MatchTitle" or "MatchTime" or "MatchStatePeriod" or "MatchHomeTeamName" or "MatchAwayTeamName" or "Competition.Name" ? S(p) : N(p);
        }
        // dados de partida por jogador (condição, moral...), pelo id
        var mp = new Dictionary<long, Dictionary<string, object>>();
        for (int i = 0; i < hCount.GetValueOrDefault("lm"); i++)
        {
            var n = $"radar.lm{i}"; var uid = N(n + ".UniqueId"); if (uid == null) continue;
            var bl = fm.Text(n + ".BodyLanguage") ?? "";
            var blm = System.Text.RegularExpressions.Regex.Match(bl, @"1966109272=([^;]+);");
            mp[(long)uid.Value] = new Dictionary<string, object>
            {
                ["cond"] = N(n + ".Condition"), ["rating"] = N(n + ".MatchRating"), ["morale"] = N(n + ".Morale"), ["body"] = blm.Success ? blm.Groups[1].Value.Trim() : null,
                ["sub"] = Bo(n + ".IsSub"), ["on"] = N(n + ".CameOnMinute"), ["off"] = N(n + ".CameOffMinute"), ["subbedOff"] = Bo(n + ".MatchWasSubbedOff"),
                ["injury"] = N(n + ".MatchInjuryType"), ["perf"] = S(n + ".Performance"), ["sharp"] = N(n + ".Sharpness"), ["captain"] = Bo(n + ".IsCaptain"),
                ["yellow"] = Bo(n + ".YellowCardedInMatch"), ["red"] = Bo(n + ".RedCardedInMatch"), ["subOn"] = Bo(n + ".MatchWasSubbedOn"), ["mpos"] = Short(fm.Text(n + ".Position")),
            };
        }
        List<object> Team(string pre)
        {
            var l = new List<object>();
            var ap = AvgPos(pre == "lh" ? "HC" : "AC"); var ip = AvgPos(pre == "lh" ? "HI" : "AI"); var op = AvgPos(pre == "lh" ? "HO" : "AO");
            for (int i = 0; i < hCount.GetValueOrDefault(pre); i++)
            {
                var n = $"radar.{pre}{i}"; var name = S(n + ".Player.Name"); if (name == null) continue;
                var uid = N(n + ".Player.UniqueId");
                var p = new Dictionary<string, object>
                {
                    ["name"] = name, ["uid"] = uid, ["rating"] = N(n + ".TotalRating"), ["goals"] = N(n + ".Goals"), ["assists"] = N(n + ".Assists"),
                    ["shots"] = N(n + ".ShotAttempts"), ["sot"] = N(n + ".ShotsOnTarget"), ["xg"] = N(n + ".ExpectedGoals"), ["kp"] = N(n + ".KeyPasses"),
                    ["passPct"] = N(n + ".PassCompletionPercentage"), ["passes"] = N(n + ".PassAttempts"), ["tackles"] = N(n + ".TackleCompleted"), ["int"] = N(n + ".Interceptions"),
                    ["lost"] = N(n + ".PossessionLost"), ["won"] = N(n + ".PossessionWon"), ["dist"] = N(n + ".DistanceRan"), ["sprints"] = N(n + ".Sprints"),
                    ["press"] = N(n + ".PressuresCompleted"), ["chances"] = N(n + ".ChancesCreated"), ["yellow"] = Bo(n + ".YellowCardedInMatch"), ["red"] = Bo(n + ".RedCardedInMatch"),
                    ["cond"] = N(n + ".Player.Condition"),
                    // vaga no time em campo (0–10); −1 = saiu. Incidente: 1 entrou, 2 saiu (com o minuto)
                    ["tsi"] = N(n + ".PlayerTeamSelectionIndex"), ["inc"] = N(n + ".IncidentType"), ["incMin"] = N(n + ".MatchTime"),
                };
                if (uid != null && ap.TryGetValue((long)uid.Value, out var xy)) { p["ax"] = xy[0]; p["ay"] = xy[1]; }
                if (uid != null && ip.TryGetValue((long)uid.Value, out xy)) { p["ix"] = xy[0]; p["iy"] = xy[1]; }
                if (uid != null && op.TryGetValue((long)uid.Value, out xy)) { p["ox"] = xy[0]; p["oy"] = xy[1]; }
                // posição na formação, como o FM mostra na barra do jogo
                p["pos"] = Short(fm.Text(n + ".Position"));
                if (uid != null && mp.TryGetValue((long)uid.Value, out var m)) foreach (var kv in m) if (kv.Value != null && (!p.ContainsKey(kv.Key) || p[kv.Key] == null || kv.Key is "cond" or "rating")) p[kv.Key] = kv.Value;
                l.Add(p);
            }
            return l;
        }
        r["home"] = Team("lh"); r["away"] = Team("la");
        var raw = new Dictionary<string, object>();
        foreach (var f in RawF) { var t = fm.Text("match." + f); if (!string.IsNullOrEmpty(t) && t != "(null)") raw[f] = t.Length > 1500 ? t.Substring(0, 1500) : t; }
        r["raw"] = raw;
        // histórico minuto a minuto (para tendência, ritmo de cansaço e quem está por cima)
        int min = 0; var mt = r["matchTime"] as string; if (mt != null) { var c = mt.IndexOf(':'); if (c > 0) int.TryParse(mt.Substring(0, c), out min); }
        if (min != lastMin)
        {
            lastMin = min;
            double Sum(List<object> l, string k) => l.Sum(o => o is Dictionary<string, object> d && d.TryGetValue(k, out var v) && v is double x ? x : 0);
            var h = (List<object>)r["home"]; var a = (List<object>)r["away"];
            var pl = new Dictionary<string, object>();
            foreach (var o in h.Concat(a)) if (o is Dictionary<string, object> d && d.TryGetValue("uid", out var u) && u is double uid)
                pl[((long)uid).ToString()] = new object[] { d.GetValueOrDefault("rating"), d.GetValueOrDefault("cond"), d.GetValueOrDefault("tsi") };
            hist.Add(new Dictionary<string, object> { ["m"] = min, ["hs"] = r.GetValueOrDefault("matchHomeScore"), ["as"] = r.GetValueOrDefault("matchAwayScore"),
                ["hxg"] = Math.Round(Sum(h, "xg"), 3), ["axg"] = Math.Round(Sum(a, "xg"), 3), ["hsh"] = Sum(h, "shots"), ["ash"] = Sum(a, "shots"), ["hsot"] = Sum(h, "sot"), ["asot"] = Sum(a, "sot"), ["p"] = pl });
            if (hist.Count > 200) hist.RemoveAt(0);
        }
        r["hist"] = hist.ToList();
        Result = r; Rev++;
    }

    void Stop()
    {
        foreach (var p in bound) if (p != "game.IsDuringMatch") fm.Unbind(p);
        bound.RemoveWhere(p => p != "game.IsDuringMatch");
        foreach (var n in nodes) fm.Remove(n);
        nodes.Clear(); hCount.Clear(); watching = false;
    }
}
