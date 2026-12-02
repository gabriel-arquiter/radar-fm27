using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Text;

namespace RadarFM;

// Aplica a semana sugerida no FM pelos próprios controles da tela de treino (Treino → Visão Geral):
// clica no cartão da sessão, escolhe a categoria e a sessão na janela e confirma — o mesmo que a pessoa faria.
// Nada é escrito direto nos dados do jogo. Roda um passo por vez na thread do jogo, com esperas entre os passos.
public static class TrainApply
{
    public record Change(int Y, int M, int D, int Slot, string Name);

    static readonly Queue<Change> todo = new();
    static readonly List<Change> applied = new();
    static readonly List<string> log = new();
    static readonly Stopwatch sw = new();
    static Change cur;
    static int step, catTry, total, done, skipped, failed;
    public static volatile string Request;      // pedido do servidor: "aaaa-mm-dd.slot.Nome|..."
    public static volatile string State = "parado";
    static long runId;

    // Sessões como estão no calendário do FM na última leitura (o resumo da semana que o jogo expõe só se atualiza depois)
    static Dictionary<string, string[]> cal = new();
    static void SnapCal()
    {
        var d = new Dictionary<string, string[]>();
        foreach (var k in UiScan.CalendarCards)
        {
            if (k.y == 0 || k.m == 0 || k.day == 0 || k.slot > 2) continue;
            var key = $"{k.y:0000}-{k.m:00}-{k.day:00}";
            if (!d.TryGetValue(key, out var a)) d[key] = a = new string[3];
            a[k.slot] = k.text;
        }
        if (d.Count > 0) lock (log) cal = d;
    }
    public static object Status()
    {
        lock (log) return new { state = State, id = runId, total, done, skipped, failed, log = log.ToArray(), cal };
    }
    static void Log(string s) { lock (log) log.Add(s); }

    public static string Norm(string t)
    {
        var f = (t ?? "").Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var ch in f) if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark && char.IsLetter(ch)) sb.Append(char.ToLowerInvariant(ch));
        return sb.ToString();
    }

    static bool Start(string req)
    {
        todo.Clear(); applied.Clear(); lock (log) log.Clear();
        total = done = skipped = failed = 0;
        foreach (var part in req.Split('|', StringSplitOptions.RemoveEmptyEntries))
        {
            var p = part.Split('.', 3);
            if (p.Length < 3 || !DateTime.TryParseExact(p[0], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt) || !int.TryParse(p[1], out var sl) || sl < 0 || sl > 2) continue;
            var name = p[2].Trim(); if (name.Length == 0 || name.Length > 60) continue;
            todo.Enqueue(new Change(dt.Year, dt.Month, dt.Day, sl, name));
        }
        total = todo.Count;
        if (total == 0) { State = "erro"; Log("Nenhuma troca válida no pedido."); return false; }
        if (total > 40) { State = "erro"; Log("Trocas demais num pedido só."); todo.Clear(); return false; }
        runId++; State = "aplicando"; step = 0; cur = null;
        return true;
    }

    // Chamado a cada passo do motor (~60 por segundo), na thread do jogo.
    public static void Tick()
    {
        var rq = Request;
        if (rq != null) { Request = null; if (State != "aplicando") Start(rq); }
        if (State != "aplicando") return;
        try { Step(); }
        catch (Exception e) { Fail("erro inesperado: " + (e.InnerException ?? e).Message); CloseIfOpen(); }
    }

    static string Label(Change c) => $"{c.D:00}/{c.M:00} sessão {c.Slot + 1}";
    static void Fail(string why) { failed++; Log($"✗ {(cur != null ? Label(cur) + ": " : "")}{why}"); step = 0; cur = null; }
    static void CloseIfOpen() { try { if (UiScan.PickerCancel != null) UiScan.PickerCancel.SimulateButtonClick(false); } catch { } UiScan.Picker = null; }
    static bool Waited(int ms) => sw.ElapsedMilliseconds >= ms;
    static void Next(int s) { step = s; sw.Restart(); }

    static void Step()
    {
        switch (step)
        {
            case 0:   // próxima troca: lê o calendário de novo (a tela se refaz depois de cada confirmação)
            {
                if (todo.Count == 0) { Next(10); return; }
                cur = todo.Dequeue();
                UiScan.Dump("\u0001", 1);
                UiScan.Calendar(); SnapCal();
                if (UiScan.CalendarCards.Count == 0) { State = "erro"; Log("Abra no FM a tela Treino → Visão Geral (o calendário de treinos) e tente de novo."); todo.Clear(); return; }
                var card = UiScan.CalendarCards.FirstOrDefault(k => k.y == cur.Y && k.m == cur.M && k.day == cur.D && k.slot == cur.Slot);
                if (card.btn == null) { skipped++; Log($"– {Label(cur)}: esse dia não está no calendário aberto no FM"); cur = null; return; }
                var now = Norm(card.text);
                if (now == "jogo" || now.Contains("jogo") && now.Length < 12) { skipped++; Log($"– {Label(cur)}: é dia de jogo, fica como está"); cur = null; return; }
                if (now == Norm(cur.Name)) { skipped++; Log($"= {Label(cur)}: já estava {cur.Name}"); cur = null; return; }
                card.btn.SimulateButtonClick(false);
                catTry = -1; Next(1);
                return;
            }
            case 1:   // espera a janela de escolha abrir
            {
                if (!Waited(500)) return;
                UiScan.Dump("\u0001", 1);
                if (UiScan.Picker == null || UiScan.PickerConfirm == null)
                {
                    if (sw.ElapsedMilliseconds > 6000) Fail("a janela de sessão não abriu (o FM pode não deixar mudar esse dia)");
                    return;
                }
                Next(2);
                return;
            }
            case 2:   // procura a sessão na lista; se não estiver, troca de categoria
            {
                if (!Waited(catTry < 0 ? 0 : 450)) return;
                var labels = UiScan.RadioLabels(UiScan.Picker);
                int idx = labels.FindIndex(l => Norm(l) == Norm(cur.Name));
                if (idx >= 0)
                {
                    UiScan.Picker.SelectValue(idx, true, false, false);
                    Next(3); return;
                }
                var cg = UiScan.CategoryGroup();
                int nCats = cg == null ? 0 : UiScan.RadioLabels(cg).Count;
                catTry++;
                if (cg == null || catTry >= nCats) { Fail($"a sessão \"{cur.Name}\" não aparece em nenhuma categoria"); CloseIfOpen(); return; }
                cg.SelectValue(catTry, true, false, false);
                Next(2);
                return;
            }
            case 3:   // confirma
            {
                if (!Waited(350)) return;
                UiScan.PickerConfirm.SimulateButtonClick(false);
                UiScan.Picker = null;
                applied.Add(cur); done++; Log($"✓ {Label(cur)}: {cur.Name}");
                cur = null; Next(4);
                return;
            }
            case 4:   // dá tempo da tela se refazer antes da próxima troca
                if (Waited(900)) { step = 0; }
                return;
            case 10:  // confere no calendário o que foi aplicado
            {
                if (!Waited(600)) return;
                if (applied.Count > 0)
                {
                    UiScan.Dump("\u0001", 1);
                    UiScan.Calendar(); SnapCal();
                    foreach (var c in applied)
                    {
                        var card = UiScan.CalendarCards.FirstOrDefault(k => k.y == c.Y && k.m == c.M && k.day == c.D && k.slot == c.Slot);
                        if (card.btn != null && Norm(card.text) != Norm(c.Name)) { done--; failed++; Log($"✗ {Label(c)}: o FM não aceitou {c.Name} (ficou {card.text})"); }
                    }
                }
                UiScan.Collect();
                State = failed > 0 ? "concluído com falhas" : "concluído";
                step = 0;
                return;
            }
        }
    }
}
