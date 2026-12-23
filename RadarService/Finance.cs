using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Json;

namespace RadarFM;

// Finanças do clube, estrutura, estádio e contrato do técnico, lidas da mesma árvore que as telas do FM usam.
// Só leitura e só quando a página pede: liga os caminhos, espera os valores, copia e desliga tudo.
// O resultado fica no disco (por técnico e clube) para a tela abrir com o FM fechado. Só na thread do jogo.
public static class Finance
{
    const string C = "game.GameCurrentManager.Club.", T = "game.GameCurrentManager.Team.", P = "game.GameCurrentManager.";
    static readonly string[] ClubF = {
        "OverallBalance", "FinancialStatus", "NetDebt", "TotalDebt", "OriginalLoanDebt", "TransferDebt", "TransferBudget", "OriginalTransferBudget", "TransferBudgetNextSeason",
        "WageBudget", "WageBudgetNextSeason", "CurrentWageSpending", "CommittedWageSpending", "RemainingWageBudget", "RemainingWageBudgetWithText", "TransferIncomePercent", "TotalWageCostsThisMonth", "YouthGrantIncome", "FuturePaymentsToReimburse",
        "TotalIncomeThisMonth", "TotalIncomeLastMonth", "TotalIncomeThisSeason", "TotalIncomeLastSeason", "TotalExpenditureThisMonth", "TotalExpenditureLastMonth", "TotalExpenditureThisSeason", "TotalExpenditureLastSeason", "TotalSponsorshipIncomeThisSeason",
        "ProjectionBalance.ProjectionEndOfSeasonOne", "ProjectionBalance.ProjectionEndOfSeasonTwo", "ProjectionBalance.ProjectionEndOfSeasonThree", "ProjectionProfitLoss.ProjectionEndOfSeasonOne", "ProjectionProfitLoss.ProjectionEndOfSeasonTwo", "ProjectionProfitLoss.ProjectionEndOfSeasonThree",
        "TrainingFacilityRating.Rating", "TrainingFacilityRating.DescriptionShort", "YouthFacilityRating.Rating", "YouthFacilityRating.DescriptionShort", "CorporateFacilityRating.Rating", "CorporateFacilityRating.DescriptionShort",
        "YouthCoaching", "YouthCoachingLevel", "YouthRecruitment", "YouthSetupCategory", "DaysUntilYouthIntake", "IntakeDate", "YouthCandidatesCount",
        "AverageOrExpectedAttendance", "SeasonTicketHolders", "SeasonTicketPrice", "MatchTicketPrice", "ShirtsSoldThisYear", "ChairmanStatusString", "Reputation" };
    static readonly string[] TeamF = { "Stadium.Name", "Stadium.Capacity", "Stadium.City.Name", "Stadium.OwnedByString", "Stadium.Rent", "Stadium.Condition", "Stadium.PitchCondition", "Stadium.YearBuilt", "Stadium.YearRebuilt", "Stadium.Surface", "AverageAttendance", "PlannedStadiumWorks.DescriptionShort" };
    static readonly string[] ManF = { "HumanTotalCareerEarnings", "ContextContractWeeklyWage", "LastContractWage", "CoachingQualificationDisplayValue", "CoachingBadges.CoachingQualificationBadgeString", "CoachingBadges.CoachingQualificationHint", "CoachingBadges.IsTakingCoachingCourse" };
    static readonly (string path, string key, string[] f)[] Lists = {
        ("DebtsAndLoansData", "debts", new[] { "Title", "OriginalDebt", "RemainingDebt", "PayablePerMonth", "Interest", "StartDate", "EndDate" }),
        ("SponsorshipsData", "sponsors", new[] { "Name", "Duration", "DateString", "EndDate", "SponsorshipValuePerSeason", "PropertyValue" }),
        ("IncomeBreakdownThisMonth", "inMonth", Row), ("IncomeBreakdownLastMonth", "inLast", Row), ("IncomeBreakdownThisSeason", "inSeason", Row), ("IncomeBreakdownLastSeason", "inPrev", Row),
        ("ExpenditureBreakdownThisMonth", "outMonth", Row), ("ExpenditureBreakdownLastMonth", "outLast", Row), ("ExpenditureBreakdownThisSeason", "outSeason", Row), ("ExpenditureBreakdownLastSeason", "outPrev", Row) };
    static string[] Row => new[] { "Name", "PropertyValue", "DisplayValue", "Percentage" };

    // ---------- ficha financeira na memória: histórico de meses e gravação ----------
    static FinMem mem; static readonly object memGate = new(); static string memWhy = "", hist = "[]"; static volatile bool memBusy;
    static string GameDll => Path.Combine(Path.GetDirectoryName(Process.GetCurrentProcess().MainModule.FileName), "fm_Data", "Plugins", "x86_64", "game_plugin.dll");
    // ligada para todos desde a 2.43.2 (provada em 23/12/2026: o valor voltou do save). Para desligar num PC, crie este arquivo
    static bool Allowed => !File.Exists(Path.Combine(Store.Dir, "nao_gravar_financas.txt"));
    static string PenJson() => JsonSerializer.Serialize(new { on = Allowed, ok = Allowed && mem != null && mem.Addr != 0, busy = memBusy, found = mem != null && mem.Addr != 0, why = memWhy });
    // os quatro números direto da ficha, enquanto a tela do FM não mostra o que o Radar gravou
    static string NowJson() { try { var m = mem; return m != null && m.Wrote && m.Now() is { } n ? JsonSerializer.Serialize(n) : "null"; } catch { return "null"; } }
    // procura fora da linha do jogo, com os números que a tela acabou de mostrar
    static void Locate(int[] v, string file)
    {
        if (memBusy) return; memBusy = true;
        var t = new System.Threading.Thread(() =>
        {
            try
            {
                lock (memGate)
                {
                    FinMem.CacheFile = Path.Combine(Store.Dir, "ficha_financeira.txt"); mem ??= new FinMem(Process.GetCurrentProcess().Id, true); var ok = mem.Find(GameDll, v); memWhy = mem.Why;
                    if (ok) { hist = JsonSerializer.Serialize(mem.History()); try { File.WriteAllText(file + ".meses", hist); } catch { } }
                }
            }
            catch (Exception e) { memWhy = e.Message; }
            finally { memBusy = false; }
        }) { IsBackground = true, Priority = System.Threading.ThreadPriority.BelowNormal, Name = "RadarFinancas" };
        t.Start();
    }
    // pedido de gravação: copia o save, espera a vez na linha do jogo, grava, confere
    sealed class Job { public string Key; public int Was, Now; public string Err; public readonly System.Threading.ManualResetEventSlim Done = new(); }
    static volatile Job job;
    public static object Write(string key, int was, int now, IEnumerable<string> games)
    {
        if (!Allowed) return new { ok = false, error = "a gravação está desligada neste computador" };
        if (mem == null || mem.Addr == 0) return new { ok = false, error = memBusy ? "ainda estou procurando a ficha do clube. Tente em alguns segundos" : "leia as finanças de novo antes de gravar" };
        if (State == "lendo" || job != null) return new { ok = false, error = "o Radar está ocupado. Tente de novo" };
        string copy; try { copy = Backup(games); } catch (Exception e) { return new { ok = false, error = "não consegui copiar o save antes: " + e.Message }; }
        var j = new Job { Key = key, Was = was, Now = now }; job = j;
        if (!j.Done.Wait(8000)) { job = null; return new { ok = false, error = "o FM não respondeu a tempo. Nada foi gravado" }; }
        try { File.AppendAllText(Path.Combine(Store.Dir, "gravacoes.txt"), $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {key} {was} -> {now} {(j.Err == "" ? "ok" : j.Err)}\n"); } catch { }
        return j.Err == "" ? new { ok = true, was, now, copy } : new { ok = false, error = j.Err };
    }
    // guarda uma cópia do save mais recente; se ele não mudou desde a última cópia, não repete
    static string Backup(IEnumerable<string> games)
    {
        var f = games.Where(Directory.Exists).SelectMany(g => new DirectoryInfo(g).GetFiles("*.fm", SearchOption.AllDirectories)).OrderByDescending(x => x.LastWriteTimeUtc).FirstOrDefault() ?? throw new Exception("não encontrei nenhum save. Salve o jogo uma vez e tente de novo");
        var dir = Path.Combine(Store.Dir, "copias"); Directory.CreateDirectory(dir); var to = Path.Combine(dir, f.Name);
        var old = new FileInfo(to); if (old.Exists && old.Length == f.Length && old.LastWriteTimeUtc == f.LastWriteTimeUtc) return f.Name;
        if (new DriveInfo(Path.GetPathRoot(Path.GetFullPath(dir))).AvailableFreeSpace < f.Length * 2) throw new Exception("falta espaço no disco");
        File.Copy(f.FullName, to + ".tmp", true); File.Move(to + ".tmp", to, true); return f.Name;
    }

    public static volatile bool Requested;
    public static volatile string State = "parado";
    static string error = "", loaded = "", cache = "null";
    static int step; static readonly Stopwatch sw = new();
    static readonly List<string> binds = new(), nodes = new();
    static readonly object gate = new();

    static string FileFor(string club, string man) => Path.Combine(Store.Dir, $"financas_{string.Concat((man + "_" + club).Select(c => char.IsLetterOrDigit(c) ? c : '_'))}.json");
    public static string Json(string club, string man)
    {
        lock (gate)
        {
            var key = man + "|" + club;
            if (loaded != key && !string.IsNullOrEmpty(club)) { loaded = key; cache = "null"; try { var f = FileFor(club, man); if (File.Exists(f)) { var t = File.ReadAllText(f); JsonDocument.Parse(t); cache = t; } hist = File.Exists(f + ".meses") ? File.ReadAllText(f + ".meses") : "[]"; JsonDocument.Parse(hist); } catch { cache = "null"; hist = "[]"; } mem = null; memWhy = ""; }
            return $"{{\"state\":{JsonSerializer.Serialize(State)},\"error\":{JsonSerializer.Serialize(error)},\"data\":{cache},\"pen\":{PenJson()},\"months\":{hist},\"now\":{NowJson()}}}";
        }
    }

    static void B(Fm fm, string p) { fm.Bind(p); binds.Add(p); }
    static void End(Fm fm, string st, string why = "") { foreach (var b in binds) fm.Unbind(b); foreach (var n in nodes) fm.Remove(n); binds.Clear(); nodes.Clear(); sw.Reset(); error = why; State = st; }

    public static void Tick(Fm fm, bool live, string club, string man, string date)
    {
        if (string.IsNullOrEmpty(club) && !memBusy) mem = null;   // sem save aberto, o endereço antigo não vale mais
        if (job is { } j) { try { j.Err = live ? "há uma partida em andamento" : string.IsNullOrEmpty(club) ? "nenhum save carregado" : mem == null ? "leia as finanças de novo" : mem.Write(j.Key, j.Was, j.Now); } catch (Exception e) { j.Err = e.Message; } job = null; j.Done.Set(); }
        if (Requested && State != "lendo") { Requested = false; error = ""; step = 0; State = "lendo"; sw.Restart(); }
        if (State != "lendo") return;
        if (live) { End(fm, "erro", "há uma partida em andamento"); return; }
        if (string.IsNullOrEmpty(club)) { End(fm, "erro", "nenhum save carregado"); return; }
        try { Step(fm, club, man, date); } catch (Exception e) { End(fm, "erro", (e.InnerException ?? e).Message); }
    }

    static object Val(string s) => double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : s;

    static void Step(Fm fm, string club, string man, string date)
    {
        if (step == 0)
        {
            foreach (var f in ClubF) if (f is not ("RemainingWageBudget" or "RemainingWageBudgetWithText" or "WageBudget" or "CurrentWageSpending" or "TransferBudget" or "Reputation")) B(fm, C + f); else fm.Bind(C + f);   // estes o Radar vigia o tempo todo: não desligar
            foreach (var f in TeamF) B(fm, T + f); foreach (var f in ManF) B(fm, P + f);
            foreach (var l in Lists) B(fm, C + l.path);
            step = 1; sw.Restart(); return;
        }
        if (step == 1)
        {
            if (sw.ElapsedMilliseconds < 1200 || (fm.Text(C + "OverallBalance") == "" && sw.ElapsedMilliseconds < 6000)) return;
            if (fm.Text(C + "OverallBalance") == "") { End(fm, "erro", "o FM não entregou as finanças do clube"); return; }
            foreach (var l in Lists)
            {
                var L = Engine.Elems(fm.Get(C + l.path));
                for (int i = 0; i < Math.Min(L.Count, 30); i++) { if (L[i] == null || L[i].IsNull) continue; var n = $"radarfn.{l.key}{i}"; fm.Set(n, L[i]); nodes.Add(n); foreach (var f in l.f) B(fm, n + "." + f); }
            }
            step = 2; sw.Restart(); return;
        }
        if (sw.ElapsedMilliseconds < 900) return;
        var v = new Dictionary<string, object>();
        foreach (var f in ClubF) { var s = fm.Text(C + f); if (s != "") v[f] = Val(s); }
        foreach (var f in TeamF) { var s = fm.Text(T + f); if (s != "") v[f] = Val(s); }
        foreach (var f in ManF) { var s = fm.Text(P + f); if (s != "") v[f] = Val(s); }
        var lists = new Dictionary<string, object>();
        foreach (var l in Lists)
        {
            var rows = new List<Dictionary<string, object>>();
            for (int i = 0; i < 30; i++) { var n = $"radarfn.{l.key}{i}"; if (!nodes.Contains(n)) continue; var r = new Dictionary<string, object>(); foreach (var f in l.f) { var s = fm.Text(n + "." + f); if (s != "") r[f] = Val(s); } if (r.Count > 0) rows.Add(r); }
            lists[l.key] = rows;
        }
        var json = JsonSerializer.Serialize(new { date, club, at = DateTime.Now.ToString("dd/MM HH:mm"), v, lists });
        lock (gate) { cache = json; loaded = man + "|" + club; }
        try { var f = FileFor(club, man); Directory.CreateDirectory(Store.Dir); File.WriteAllText(f + ".tmp", json); File.Move(f + ".tmp", f, true); } catch { }
        int N(string k) => v.TryGetValue(k, out var x) && x is double d ? (int)Math.Round(d) : int.MinValue;
        var id = new[] { N("OverallBalance"), N("TransferBudget"), N("WageBudget"), N("CurrentWageSpending") }; if (!id.Contains(int.MinValue)) Locate(id, FileFor(club, man));
        End(fm, "pronto");
    }
}
