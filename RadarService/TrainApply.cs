using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using TV = SI.Core.TypedValue;

namespace RadarFM;

// Treino do time (calendário) lido e aplicado por trás, sem abrir tela no FM.
// Leitura: TrainingCalendar.MonthEvents, com o mês como registro { valor = índice do mês } (número solto derruba o FM).
// Escrita: os mesmos quatro eventos que a tela Treino → Visão Geral manda (começar, escolher o cartão, trocar a sessão,
// gravar a semana), uma sessão por vez e conferida relendo o calendário. Só na thread do jogo.
public static class TrainApply
{
    record Change(DateTime Day, int Slot, string Name) { public int Tries; public bool Temp; }
    record Ses(TV date, TV slot, TV type, string code, string name, bool can);

    const string T = "game.GameCurrentManager.Team", R = "rtt";
    const uint KDate = 1131498817, KEvents = 1764833643, KSlot = 1382758229, KType = 1330735726, KName = 1781943364, KCan = 1299866233, KKind = 1332900694, KDayIx = 930237294, KText = 1903577654, KVal = 1886680684, KOff = 926037610;
    const int Cats = 5, MaxMonth = 14;

    static readonly LinkedList<Change> todo = new();
    static readonly List<string> log = new();
    static readonly Stopwatch sw = new();
    static readonly List<string> nodes = new(), binds = new();
    static readonly Dictionary<string, (string code, int cat)> codes = new();
    static Change cur; static string curCode; static int curCat, curDayIx;
    static int step, total, done, skipped, failed, baseIx, fixes; static Fm pinned; static DateTime today;
    public static volatile string Request;      // "aaaa-mm-dd.slot.Nome|..."
    public static volatile string State = "parado", ReadState = "parado";
    public static volatile bool ReadRequested, StopRequested;
    static long runId, readId; static double peak;
    static Dictionary<string, string[]> cal = new(); static string[] locked = Array.Empty<string>(); static string calAt = "", readErr = "";

    public static object Status() { lock (log) return new { state = State, id = runId, total, done, skipped, failed, log = log.ToArray(), cal, locked, calAt, read = ReadState, readId, readErr, peakMs = Math.Round(peak, 1) }; }
    static void Log(string s) { lock (log) log.Add(s); }
    public static bool Busy => State == "aplicando" || ReadState == "lendo";

    public static string Norm(string t)
    {
        var f = (t ?? "").Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var ch in f) if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark && char.IsLetter(ch)) sb.Append(char.ToLowerInvariant(ch));
        return sb.ToString();
    }

    static SI.Bindable.DynamicReference Rec(TV v) => IndivTrain.Rec(v);
    static TV Get(SI.Bindable.DynamicReference r, uint k) { if (r == null) return null; var en = r.GetEnumerator(); while (en.MoveNext()) if (en.Current.Key == k) return en.Current.Value; return null; }
    static string S(TV v) { try { return v == null || v.IsNull ? "" : Fm.Clean(v.AsString() ?? ""); } catch { return ""; } }
    static Il2CppSystem.Collections.Generic.List<TV> L(TV v) { try { return v?.Get()?.TryCast<Il2CppSystem.Collections.Generic.List<TV>>(); } catch { return null; } }
    static TV Pack(params (uint k, TV v)[] kv) { var r = new SI.Bindable.DynamicReference(); foreach (var (k, v) in kv) r[k] = v; return TV.Create<SI.Bindable.DynamicReference>(r); }
    // data do FM: ano << 17 | dia do ano << 8 | hora
    static DateTime? Day(TV v) { var m = Regex.Match(S(v), @"Data1 = (\d+)"); if (!m.Success) return null; var n = int.Parse(m.Groups[1].Value); int y = n >> 17, d = n >> 8 & 0x1FF; return y < 1900 || y > 2300 || d < 1 || d > 366 ? null : new DateTime(y, 1, 1).AddDays(d - 1); }

    static void B(Fm fm, string p) { fm.Bind(p); binds.Add(p); }
    static void Node(Fm fm, string p, TV v) { fm.Set(p, v); nodes.Add(p); }
    static void Clean(Fm fm) { foreach (var b in binds) fm.Unbind(b); foreach (var x in nodes) fm.Remove(x); binds.Clear(); nodes.Clear(); }
    static string Cal(string root) => $"{R}.{root}.human.TrainingCalendar";
    static void End(Fm fm, string err = null)
    {
        if (err == null) Snap(fm);
        Clean(fm); cur = null; todo.Clear(); sw.Reset();
        if (State == "aplicando") { if (err != null) Log(err); State = err != null ? "erro" : failed > 0 ? "concluído com falhas" : "concluído"; }
        if (ReadState == "lendo") { readErr = err ?? ""; ReadState = err != null ? "erro" : "pronto"; }
    }

    static bool Start(string req)
    {
        todo.Clear(); cur = null; lock (log) log.Clear(); total = done = skipped = failed = 0; runId++;
        foreach (var part in req.Split('|', StringSplitOptions.RemoveEmptyEntries))
        {
            var p = part.Split('.', 3);
            if (p.Length < 3 || !DateTime.TryParseExact(p[0], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt) || !int.TryParse(p[1], out var sl) || sl < 0 || sl > 2) continue;
            var name = p[2].Trim(); if (name.Length is > 0 and <= 60) todo.AddLast(new Change(dt, sl, name));
        }
        total = todo.Count;
        if (total == 0 || total > 150) { State = "erro"; Log(total == 0 ? "Nenhuma troca válida no pedido." : "Trocas demais num pedido só."); todo.Clear(); return false; }
        State = "aplicando"; return true;
    }

    public static void Tick(Fm fm, bool live)
    {
        if (!Busy)
        {
            StopRequested = false;
            var rq = Request; Request = null; bool go = rq != null && Start(rq);
            if (!go && ReadRequested) { ReadState = "lendo"; readId++; go = true; }
            ReadRequested = false; if (!go) return;
            Clean(fm); peak = 0; step = fixes = 0; baseIx = -1; sw.Restart();
        }
        if (live) { End(fm, "Há uma partida em andamento."); return; }
        if (StopRequested && State == "aplicando")   // termina a troca em andamento e larga o resto
        {
            StopRequested = false;
            if (todo.Count > 0) { Log($"– parado por você: {todo.Count} {(todo.Count == 1 ? "sessão ficou" : "sessões ficaram")} como {(todo.Count == 1 ? "estava" : "estavam")}"); skipped += todo.Count; todo.Clear(); }
        }
        var t = Stopwatch.GetTimestamp();
        try { Step(fm); } catch (Exception e) { End(fm, "Erro inesperado: " + (e.InnerException ?? e).Message); }
        peak = Math.Max(peak, (Stopwatch.GetTimestamp() - t) * 1000.0 / Stopwatch.Frequency);   // maior parada que causou no quadro do jogo
    }

    static int Months => Math.Min(3, MaxMonth - baseIx + 1);
    static void OpenMonths(Fm fm)
    {
        TV man = fm.Get("game.GameCurrentManager"), team = fm.Get(T);
        for (int i = 0; i < Months; i++) { Node(fm, $"{R}.m{i}.human", man); Node(fm, $"{R}.m{i}.team", team); Node(fm, $"{R}.m{i}.monthindex", Pack((KVal, fm.Make(baseIx + i)))); B(fm, Cal("m" + i)); B(fm, Cal("m" + i) + ".MonthEvents"); }
        for (int c = 0; c < Cats; c++) { Node(fm, $"{R}.c{c}.human", man); Node(fm, $"{R}.c{c}.team", team); Node(fm, $"{R}.c{c}.trainingsessioncategory", fm.Make(c)); B(fm, Cal("c" + c)); B(fm, Cal("c" + c) + ".TrainingSessionsForCategoryDropdown"); }
        B(fm, Cal("c0") + ".TrainingEditSelection"); B(fm, Cal("c0") + ".GeneralTrainingHumanControlled");
    }

    static void Step(Fm fm)
    {
        switch (step)
        {
            case 0:
                if (pinned != fm) { pinned = fm; foreach (var b in new[] { "game.GameCurrentManager", T, "game.CurrentGameDate" }) fm.Pin(b); }
                if (sw.ElapsedMilliseconds < 200) return;
                if (Day(fm.Get("game.CurrentGameDate")) is not { } d || fm.Get(T) is not { IsNull: false }) { if (sw.ElapsedMilliseconds > 5000) End(fm, "O FM não entregou a data do jogo."); return; }
                today = d; if (baseIx < 0) baseIx = d.Month - 1;
                OpenMonths(fm); step = 1; sw.Restart(); return;
            case 1:
            {
                if (sw.ElapsedMilliseconds < 400) return;
                bool ok = Enumerable.Range(0, Months).All(i => L(fm.Get(Cal("m" + i) + ".MonthEvents")) is { Count: > 20 }) && Enumerable.Range(0, Cats).All(c => L(fm.Get(Cal("c" + c) + ".TrainingSessionsForCategoryDropdown")) is { Count: > 0 });
                if (!ok) { if (sw.ElapsedMilliseconds > 8000) End(fm, "O FM não entregou o calendário de treino."); return; }
                // o índice conta os meses do calendário do FM: confere no meio do mês e acerta se começar em outro ano
                var mid = Day(Get(Rec(L(fm.Get(Cal("m0") + ".MonthEvents"))[15]), KDate)); int off = mid == null ? 0 : (today.Year - mid.Value.Year) * 12 + today.Month - mid.Value.Month;
                if (mid == null || off != 0 && (fixes++ > 0 || baseIx + off < 0 || baseIx + off > MaxMonth)) { End(fm, "O calendário do FM veio em outro mês."); return; }
                if (off != 0) { baseIx += off; Clean(fm); step = 0; sw.Restart(); return; }
                codes.Clear();
                for (int c = 0; c < Cats; c++) { var l = L(fm.Get(Cal("c" + c) + ".TrainingSessionsForCategoryDropdown")); for (int i = 0; i < l.Count; i++) { var r = Rec(l[i]); codes[Norm(S(Get(r, KText)))] = (S(Get(r, KVal)), c); } }
                Snap(fm); if (State != "aplicando") { End(fm); return; }
                step = 2; return;
            }
            case 2:   // começa a próxima troca
            {
                if (todo.Count == 0) { End(fm); return; }
                cur = todo.First.Value; todo.RemoveFirst(); var s = Find(fm, cur);
                if (s == null) { Skip("é dia de jogo, ou fora dos meses que o FM mostra"); return; }
                if (!codes.TryGetValue(Norm(cur.Name), out var c)) { Fail($"o FM não tem a sessão {cur.Name}"); return; }
                if (s.code == c.code) { skipped++; Log($"= {Label}: já estava {cur.Name}"); return; }
                if (!s.can) { Skip("o FM não deixa mudar esse dia"); return; }
                curCode = c.code; curCat = c.cat; curDayIx = ((int)cur.Day.DayOfWeek + 6) % 7;
                var sel = Pack((KDate, s.date), (KSlot, s.slot), (KType, s.type));
                if (!Send(fm, FM.GamePlugin.InteropEventIDs.EventFmxBeginTrainingWeekEditFromCard, sel) || !Send(fm, FM.GamePlugin.InteropEventIDs.EventFmxSelectTrainingSession, sel)) { End(fm, "O FM não deu acesso ao calendário."); return; }
                step = 3; sw.Restart(); return;
            }
            case 3:   // o FM marcou o cartão: troca a sessão e grava a semana
            {
                if (sw.ElapsedMilliseconds < 80) return;
                var e = Rec(fm.Get(Cal("c0") + ".TrainingEditSelection"));
                if (S(Get(e, KDayIx)) != curDayIx.ToString() || S(Get(e, KSlot)) != cur.Slot.ToString()) { if (sw.ElapsedMilliseconds > 2500) { Cancel(fm); Fail("o FM não abriu essa sessão"); } return; }
                var l = L(fm.Get(Cal("c" + curCat) + ".TrainingSessionsForCategoryDropdown")); SI.Bindable.DynamicReference row = null;
                for (int i = 0; l != null && i < l.Count; i++) { var r = Rec(l[i]); if (S(Get(r, KVal)) == curCode) row = r; }
                if (row == null) { Cancel(fm); Fail("o FM não oferece essa sessão"); return; }
                if (S(Get(row, KOff)) == "True")   // bloqueada (por exemplo, já está nesse dia): tenta de novo depois das outras
                {
                    Cancel(fm);
                    if (cur.Tries++ == 0 && todo.Count > 0) { todo.AddLast(cur); cur = null; step = 5; sw.Restart(); }
                    // duas ou mais sessões que só trocam de lugar entre si: libera uma com Descanso e tenta a volta toda
                    else if (cur.Tries == 2 && Ring(fm)) { cur.Tries = 3; todo.AddLast(cur); todo.AddFirst(new Change(cur.Day, cur.Slot, RestName) { Temp = true }); cur = null; step = 5; sw.Restart(); }
                    else Fail($"o FM não permite {cur.Name} nesse dia agora");
                    return;
                }
                Send(fm, FM.GamePlugin.InteropEventIDs.EventFmxConfirmTrainingSessionFromCard, Pack((KType, Get(row, KVal))));
                Send(fm, FM.GamePlugin.InteropEventIDs.EventFmxCommitTrainingWeekFromCard, Nothing);
                step = 4; sw.Restart(); return;
            }
            case 4:   // confere relendo o calendário
            {
                if (sw.ElapsedMilliseconds < 60) return;
                if (Find(fm, cur)?.code == curCode) { if (!cur.Temp) { done++; Log($"✓ {Label}: {cur.Name}"); } cur = null; step = 2; return; }
                if (sw.ElapsedMilliseconds > 3000) Fail($"o FM não aceitou {cur.Name}");
                return;
            }
            case 5: if (sw.ElapsedMilliseconds > 120) step = 2; return;
        }
    }

    static string RestName => codes.Where(c => c.Value.code == "300").Select(c => c.Key).FirstOrDefault() ?? "descanso";
    // quem tem a sessão que eu quero quer a de outro, e assim por diante, até voltar em mim
    static bool Ring(Fm fm)
    {
        string Want(Change c) => codes.TryGetValue(Norm(c.Name), out var z) ? z.code : "?";
        var have = todo.Select(c => (c, code: Find(fm, c)?.code)).ToList(); var mine = Find(fm, cur)?.code; var at = cur;
        for (int i = 0; i <= have.Count; i++)
        {
            var w = Want(at); if (at != cur && w == mine) return true;
            var nx = have.Where(h => h.code == w && Math.Abs((h.c.Day - at.Day).TotalDays) < 8).OrderBy(h => Math.Abs((h.c.Day - at.Day).TotalDays)).FirstOrDefault().c;
            if (nx == null) return false; at = nx;
        }
        return false;
    }

    static string Label => $"{cur.Day:dd/MM} sessão {cur.Slot + 1}";
    static void Fail(string why) { failed++; Log($"✗ {Label}: {why}"); cur = null; step = 5; sw.Restart(); }
    static void Skip(string why) { skipped++; Log($"– {Label}: {why}"); cur = null; }
    static TV Nothing => TV.Create<SI.Bindable.NullReference>(SI.Bindable.NullReference.Instance);
    static void Cancel(Fm fm) => Send(fm, FM.GamePlugin.InteropEventIDs.EventFmxCancelTrainingWeekEditFromCard, Nothing);
    static bool Send(Fm fm, FM.GamePlugin.InteropEventIDs ev, TV data)
    {
        var to = fm.Get(Cal("m0"))?.Get()?.TryCast<SI.Interop.InteropReference>(); var bus = FM.Game.PluginContextActionsModule.m_interopSubsystem;
        if (to == null || bus == null || data == null) return false;
        bus.SendEvent((uint)ev, to, data); return true;
    }
    static Ses Read(TV date, TV v)
    {
        var r = Rec(v); if (r == null || S(Get(r, KKind)) != "1000") return null;   // 1000 = sessão de treino; jogo tem outro código
        return new Ses(date, Get(r, KSlot), Get(r, KType), S(Get(r, KType)), S(Get(r, KName)), S(Get(r, KCan)) == "True");
    }
    static IEnumerable<(DateTime day, Ses s)> All(Fm fm)
    {
        var seen = new HashSet<DateTime>();
        for (int i = 0; i < Months; i++)
        {
            var l = L(fm.Get(Cal("m" + i) + ".MonthEvents"));
            for (int k = 0; l != null && k < l.Count; k++)
            {
                var r = Rec(l[k]); var dv = Get(r, KDate); if (Day(dv) is not { } d || !seen.Add(d)) continue;   // as semanas das pontas aparecem nos dois meses
                var ev = L(Get(r, KEvents)); for (int j = 0; ev != null && j < ev.Count; j++) if (Read(dv, ev[j]) is { } s) yield return (d, s);
            }
        }
    }
    static Ses Find(Fm fm, Change c) { foreach (var (d, s) in All(fm)) if (d == c.Day && S(s.slot) == c.Slot.ToString()) return s; return null; }
    static void Snap(Fm fm)
    {
        var d = new Dictionary<string, string[]>(); var lk = new List<string>();
        foreach (var (day, s) in All(fm))
        {
            if (!int.TryParse(S(s.slot), out var sl) || sl < 0 || sl > 2) continue;
            var key = day.ToString("yyyy-MM-dd"); if (!d.TryGetValue(key, out var a)) d[key] = a = new string[3];
            a[sl] = s.name; if (!s.can && day >= today) lk.Add(key + "." + sl);
        }
        if (d.Count > 0) lock (log) { cal = d; locked = lk.ToArray(); calAt = DateTime.Now.ToString("dd/MM HH:mm"); }
    }
}
