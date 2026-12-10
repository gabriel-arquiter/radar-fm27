using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;

namespace RadarFM;

// Treino individual (foco, intensidade, Função CPB e Função SPB) lido e aplicado por trás, sem abrir tela no FM.
// Leitura: PlayerTraining só existe com o time, o técnico e quem avalia no mesmo escopo, então tudo fica sob "rtr".
// Escrita: o mesmo evento que os seletores da tela Treino → Treino Individual mandam ao jogo, com o registro que o
// próprio FM entregou e só a opção escolhida trocada. Cada troca é conferida relendo o valor.
// Só na thread do jogo.
public static class IndivTrain
{
    const string T = "game.GameCurrentManager.Team", R = "rtr";
    static readonly string[] F = { "AdditionalFocus", "TrainingIntensityOrRest", "TrainingPosition", "OOPTraining" };
    // chaves dos registros do FM
    const uint RowText = 1903577654, RowVal = 1886680684, RowData = 1383036740, Kids = 876950356, PosMask = 1349481321;

    // k = código do FM (não muda com o idioma). Na Função CPB é "posição.função"
    public record Opt(string k, string name, string group, bool rec);
    public record Val(string k, string name, bool can, bool auto);
    public record Row(string uid, string name, string rating, string load, Val focus, Val intensity, Val cpb, Val spb, Opt[] focusOpts, Opt[] intensityOpts, Opt[] cpbOpts, Opt[] spbOpts, string team);
    record Job(string uid, string field, string key);

    public static volatile string Request;       // "ler" ou "uid.campo.chave|..."
    public static volatile string State = "parado";
    static long runId; static string at = ""; static int step, n; static Fm pinned;
    static readonly object gate = new();
    static Row[] rows = Array.Empty<Row>(); static readonly List<string> log = new();
    static readonly Queue<Job> todo = new(); static Job cur; static string curWas, curName; static int total, done, failed; static string mode = "ler";
    static readonly List<string> nodes = new(), binds = new();
    // cada jogador lido: o nó dele (rtr.pN no principal, rtyT.pN nos times de base) e o time
    static readonly List<(string node, string team)> slots = new();
    const string Teams = "game.GameCurrentManager.Club.Teams";
    static readonly List<int> youthTeams = new();
    static readonly Stopwatch sw = new(), idle = new();   // idle = tempo desde a última aplicação

    public static object Status() { lock (gate) return new { state = State, id = runId, at, idle = idle.IsRunning ? idle.ElapsedMilliseconds : -1, mode, total, done, failed, rows, log = log.ToArray() }; }
    static void Log(string s) { lock (gate) log.Add(s); }

    static void B(Fm fm, string p) { fm.Bind(p); binds.Add(p); }
    static void Node(Fm fm, string p, SI.Core.TypedValue v) { fm.Set(p, v); nodes.Add(p); }
    static void Clean(Fm fm) { foreach (var b in binds) fm.Unbind(b); foreach (var x in nodes) fm.Remove(x); binds.Clear(); nodes.Clear(); sw.Reset(); }
    static void End(Fm fm, string st, string why = null) { if (why != null) Log(why); Clean(fm); if (mode == "aplicar") idle.Restart(); State = st; }

    public static SI.Bindable.DynamicReference Rec(SI.Core.TypedValue v) { try { return v == null || v.IsNull ? null : v.Get()?.TryCast<SI.Bindable.DynamicReference>(); } catch { return null; } }
    static SI.Core.TypedValue Get(SI.Bindable.DynamicReference r, uint k) { if (r == null) return null; var en = r.GetEnumerator(); while (en.MoveNext()) if (en.Current.Key == k) return en.Current.Value; return null; }
    static string S(SI.Core.TypedValue v) { try { return v == null || v.IsNull ? "" : Fm.Clean(v.AsString() ?? ""); } catch { return ""; } }
    static Il2CppSystem.Collections.Generic.List<SI.Core.TypedValue> L(SI.Core.TypedValue v) { try { return v?.Get()?.TryCast<Il2CppSystem.Collections.Generic.List<SI.Core.TypedValue>>(); } catch { return null; } }

    public static void Tick(Fm fm, bool live)
    {
        var rq = Request;
        if (rq != null)
        {
            Request = null;
            if (State != "lendo") 
            {
                lock (gate) log.Clear();
                todo.Clear(); cur = null; total = done = failed = 0;
                if (rq != "ler") foreach (var j in rq.Split('|', StringSplitOptions.RemoveEmptyEntries)) { var q = j.Split(':'); if (q.Length == 3 && q[1] is "focus" or "intensity" or "cpb" or "spb") todo.Enqueue(new Job(q[0], q[1], q[2])); }
                total = todo.Count; mode = total > 0 ? "aplicar" : "ler"; if (total > 250) todo.Clear();
                runId++; step = 0; Clean(fm); State = "lendo"; sw.Restart();
            }
        }
        if (State != "lendo") return;
        if (live) { End(fm, "erro", "Há uma partida em andamento."); return; }
        try { Step(fm); } catch (Exception e) { End(fm, "erro", "Erro inesperado: " + (e.InnerException ?? e).Message); }
    }

    static void Step(Fm fm)
    {
        switch (step)
        {
            case 0:
                // caminhos que outros leitores também usam: ficam ligados (desligar aqui desligaria para todos)
                if (pinned != fm) { pinned = fm; foreach (var b in new[] { "game.GameCurrentManager", T, T + ".AssistantManagerOrBestCoach", T + ".TeamTraining.TrainingSquad", Teams }) fm.Pin(b); }
                step = 1; sw.Restart(); return;
            case 1:
            {
                if (sw.ElapsedMilliseconds < 300) return;
                var sq = fm.List(T + ".TeamTraining.TrainingSquad"); var judge = fm.Get(T + ".AssistantManagerOrBestCoach"); var team = fm.Get(T); var man = fm.Get("game.GameCurrentManager");
                if (sq == null || sq.Count == 0 || judge == null || judge.IsNull || team == null || man == null) { if (sw.ElapsedMilliseconds > 6000) End(fm, "erro", "O FM não entregou o elenco do treino."); return; }
                // a lista de times do clube (principal + base) chega depois das outras na primeira leitura: espera até 4 s
                var tl = Engine.Elems(fm.Get(Teams));
                if (tl.Count < 2 && sw.ElapsedMilliseconds < 4000) return;
                Node(fm, R + ".human", man); Node(fm, R + ".team", team); Node(fm, R + ".judge", judge);
                slots.Clear(); youthTeams.Clear();
                for (int i = 0; i < Math.Min(sq.Count, 80); i++) AddSlot(fm, R, i, sq[i], "");
                // times de base (Sub-20...): cada um com o próprio escopo, porque o treino depende do time e de quem avalia nele
                for (int t = 1; t < tl.Count && t < 5; t++)
                {
                    if (tl[t] == null || tl[t].IsNull) continue;
                    var y = "rty" + t; Node(fm, y + ".team", tl[t]); B(fm, y + ".team.Name"); B(fm, y + ".team.TeamTraining.TrainingSquad"); B(fm, y + ".team.AssistantManagerOrBestCoach"); B(fm, y + ".team.Players");
                    youthTeams.Add(t);
                }
                step = youthTeams.Count > 0 ? 10 : 2; sw.Restart(); return;
            }
            case 10:   // jogadores dos times de base
            {
                if (sw.ElapsedMilliseconds < 500) return;
                // espera o elenco de cada time de base (até 4 s)
                if (sw.ElapsedMilliseconds < 4000 && youthTeams.Any(t => Engine.Elems(fm.Get($"rty{t}.team.TeamTraining.TrainingSquad")).Count == 0 && Engine.Elems(fm.Get($"rty{t}.team.Players")).Count == 0)) return;
                foreach (var t in youthTeams)
                {
                    var y = "rty" + t; var sq = Engine.Elems(fm.Get(y + ".team.TeamTraining.TrainingSquad")); if (sq.Count == 0) sq = Engine.Elems(fm.Get(y + ".team.Players"));
                    var judge = fm.Get(y + ".team.AssistantManagerOrBestCoach"); var tn = fm.Text(y + ".team.Name");
                    if (sq.Count == 0 || judge == null || judge.IsNull) continue;
                    Node(fm, y + ".human", fm.Get("game.GameCurrentManager")); Node(fm, y + ".judge", judge);
                    for (int i = 0; i < Math.Min(sq.Count, 40) && slots.Count < 140; i++) AddSlot(fm, y, i, sq[i], tn == "" ? "base" : tn);
                }
                step = 2; sw.Restart(); return;
            }
            case 2:
            {
                if (sw.ElapsedMilliseconds < 700) return;
                bool Ok(string p) => F.All(f => Rec(fm.Get($"{p}.PlayerTraining.{f}")) != null);
                int ready = slots.Count(x => Ok(x.node));
                if (ready < slots.Count && sw.ElapsedMilliseconds < 6000) return;
                if (ready == 0) { End(fm, "erro", "O FM não entregou o treino individual."); return; }
                // quem o FM não entregou (base sem treino individual liberado, por exemplo) sai da lista
                slots.RemoveAll(x => !Ok(x.node)); n = slots.Count;
                Snap(fm); if (todo.Count == 0) { End(fm, "pronto"); return; }
                step = 3; sw.Restart(); return;
            }
            case 3:   // manda a próxima troca
            {
                if (todo.Count == 0) { Snap(fm); End(fm, failed > 0 ? "concluído com falhas" : "concluído"); return; }
                cur = todo.Dequeue(); int i = Find(cur.uid); if (i < 0) { Fail("não está no elenco de treino"); return; }
                var row = rows[i]; var now = Cur(row, cur.field); var opt = Opts(row, cur.field).FirstOrDefault(o => o.k == cur.key);
                curWas = now.name; curName = opt?.name ?? cur.key;
                if (opt == null) { Fail("o FM não oferece essa opção"); return; }
                if (!now.can) { Fail("o FM não deixa mudar agora"); return; }
                if (Send(fm, i)) { step = 4; sw.Restart(); } return;
            }
            case 4:   // confere relendo o valor
            {
                if (sw.ElapsedMilliseconds < 120) return;
                int i = Find(cur.uid); var v = Read(fm, i, cur.field);
                if (v.k == cur.key || cur.field == "intensity" && v.auto && cur.key == AutoKey) { done++; Log($"✓ {rows[i].name}: {Label[cur.field]} {curWas} → {curName}"); step = 3; return; }
                if (sw.ElapsedMilliseconds < 2500) return;
                Fail($"o FM não aceitou {curName}"); return;
            }
        }
    }

    static readonly Dictionary<string, string> Label = new() { ["focus"] = "foco", ["intensity"] = "intensidade", ["cpb"] = "função CPB", ["spb"] = "função SPB" };
    public const string AutoKey = "-1";
    static void Fail(string why) { failed++; Log($"✗ {(Find(cur.uid) is var i && i >= 0 ? rows[i].name : cur.uid)}: {Label[cur.field]}: {why}"); step = 3; }
    static int Find(string uid) => Array.FindIndex(rows, r => r.uid == uid);
    static string P(int i) => slots[i].node;
    static void AddSlot(Fm fm, string scope, int i, SI.Core.TypedValue v, string team)
    {
        var p = $"{scope}.p{i}"; Node(fm, p, v); B(fm, p + ".Name"); B(fm, p + ".UniqueId");
        foreach (var f in new[] { "", ".TrainingRating", ".Workload" }) B(fm, p + ".PlayerTraining" + f);
        foreach (var f in F) B(fm, p + ".PlayerTraining." + f);
        B(fm, p + ".PlayerTraining.IndividualTrainingIntensityList"); B(fm, p + ".PlayerTraining.IndividualTrainingPositionList"); B(fm, p + ".PlayerTraining.IndividualTrainingAdditionalFocusList");
        slots.Add((p, team));
    }
    static Val Cur(Row r, string f) => f switch { "focus" => r.focus, "intensity" => r.intensity, "cpb" => r.cpb, _ => r.spb };
    static Opt[] Opts(Row r, string f) => f switch { "focus" => r.focusOpts, "intensity" => r.intensityOpts, "cpb" => r.cpbOpts, _ => r.spbOpts };

    // campo → (dado do FM, chave da linha escolhida, evento do seletor da tela)
    static (string path, uint row, FM.GamePlugin.InteropEventIDs ev) Def(string f) => f switch
    {
        "focus" => ("AdditionalFocus", 1916366157, FM.GamePlugin.InteropEventIDs.EventFmxPlayerTrainingFocusChanged),
        "intensity" => ("TrainingIntensityOrRest", 1648910647, FM.GamePlugin.InteropEventIDs.EventFmxPlayerTrainingIntensityLevelChanged),
        "cpb" => ("TrainingPosition", 1484020313, FM.GamePlugin.InteropEventIDs.EventFmxPlayerTrainingPositionChanged),
        _ => ("OOPTraining", 1177831020, FM.GamePlugin.InteropEventIDs.EventFmxPlayerOOPTrainingRoleChanged),
    };
    static string Key(SI.Bindable.DynamicReference row, string f) { if (row == null) return ""; var v = S(Get(row, RowVal)); return f == "cpb" ? S(Get(row, PosMask)) + "." + v : v; }
    static Val Read(Fm fm, int i, string f)
    {
        var d = Def(f); var r = Rec(fm.Get($"{P(i)}.PlayerTraining.{d.path}")); var row = Rec(Get(r, d.row));
        return new Val(Key(row, f), S(Get(row, RowText)), S(Get(r, 1299866233)) == "True", f == "intensity" && S(Get(r, 1916301153)) == "True");
    }
    // Todas as linhas escolhíveis do campo, com o registro original de cada uma (é ele que volta no evento)
    static List<(Opt o, SI.Core.TypedValue v)> Choices(Fm fm, int i, string f)
    {
        var res = new List<(Opt, SI.Core.TypedValue)>(); var p = $"{P(i)}.PlayerTraining";
        var rec = Rec(fm.Get(p + "." + Def(f).path));
        if (f == "focus")
        {
            // as linhas do foco vêm da lista do seletor; "recomendado" vem dos tipos
            var tl = L(Get(rec, 1147235651)); var good = new HashSet<string>();
            for (int k = 0; tl != null && k < tl.Count; k++) { var t = Rec(tl[k]); if (S(Get(t, 1382247284)) == "True") good.Add(S(Get(t, 1903577653))); }
            Walk(fm.List(p + ".IndividualTrainingAdditionalFocusList"), "", f, res, good);
        }
        else Walk(f == "intensity" ? fm.List(p + ".IndividualTrainingIntensityList") : f == "cpb" ? fm.List(p + ".IndividualTrainingPositionList") : L(Get(rec, 1933001795)), "", f, res, null);
        return res;
    }
    static void Walk(Il2CppSystem.Collections.Generic.List<SI.Core.TypedValue> l, string group, string f, List<(Opt, SI.Core.TypedValue)> res, HashSet<string> good)
    {
        for (int k = 0; l != null && k < l.Count; k++)
        {
            var r = Rec(l[k]); if (r == null) continue;
            var dv = Get(r, RowData); var data = Rec(dv); var kids = L(Get(r, Kids));
            if (kids != null && kids.Count > 0) { Walk(kids, S(Get(data, RowText)), f, res, good); continue; }
            var v = data != null ? dv : l[k]; var rr = data ?? r;
            var inner = Rec(Get(rr, RowVal)); if (inner != null) rr = inner;   // função CPB: a linha guarda posição e função por dentro, mas vai inteira no evento
            var key = Key(rr, f);
            if (key == "" || key == "null" || res.Any(x => x.Item1.k == key)) continue;
            res.Add((new Opt(key, S(Get(rr, RowText)), group, good != null && good.Contains(key)), v));
        }
    }
    static void Snap(Fm fm)
    {
        var l = new List<Row>();
        for (int i = 0; i < n; i++)
        {
            var p = P(i); Opt[] O(string f) => Choices(fm, i, f).Select(x => x.o).ToArray();
            l.Add(new Row(fm.Text(p + ".UniqueId"), fm.Text(p + ".Name"), fm.Text(p + ".PlayerTraining.TrainingRating"), fm.Text(p + ".PlayerTraining.Workload"),
                Read(fm, i, "focus"), Read(fm, i, "intensity"), Read(fm, i, "cpb"), Read(fm, i, "spb"), O("focus"), O("intensity"), O("cpb"), O("spb"), slots[i].team));
        }
        lock (gate) { rows = l.ToArray(); at = DateTime.Now.ToString("dd/MM HH:mm"); }
    }
    static bool Send(Fm fm, int i)
    {
        var d = Def(cur.field); var p = $"{P(i)}.PlayerTraining";
        var target = fm.Get(p)?.Get()?.TryCast<SI.Interop.InteropReference>(); var rec = Rec(fm.Get(p + "." + d.path)); var pick = Choices(fm, i, cur.field).First(x => x.o.k == cur.key).v;
        var bus = FM.Game.PluginContextActionsModule.m_interopSubsystem;
        if (target == null || rec == null || bus == null) { Fail("o FM não deu acesso ao jogador"); return false; }
        // a intensidade manda só a linha escolhida; os outros mandam o registro inteiro com a linha trocada
        var data = pick;
        if (cur.field != "intensity") { var copy = new SI.Bindable.DynamicReference(rec.Cast<SI.Core.Record>()); copy[d.row] = pick; data = SI.Core.TypedValue.Create<SI.Bindable.DynamicReference>(copy); }
        bus.SendEvent((uint)d.ev, target, data);
        return true;
    }
}
