using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;

namespace RadarFM;

// Roda um pouco a cada quadro do jogo (thread principal), dentro de um orçamento de tempo,
// para nunca travar o FM. Faz a varredura da base em lotes e a leitura do elenco.
public class Engine
{
    public double BudgetMs = 4.0;          // tempo máximo por quadro
    // Ajustáveis em teste (/api/_tune/nome=valor): tamanho dos lotes e espera mínima/estabilidade (em passos de ~15 ms).
    // Medido em 2026-12-01 (40 mil índices): lotes 5000/1000 e espera 10/4 leem 3x mais rápido que 1500/400 e 30/12,
    // com os mesmos campos completos.
    public int LightBatch = 5000;          // pessoas por lote na fase 1
    public int FullBatch = 1000;           // jogadores por lote na fase 2
    public int MinWait = 10, StableNeed = 4;
    public int Reused, FullTotal;          // releitura incremental: linhas reaproveitadas e quantas foram relidas
    const int WaitFrames = 8;              // espera mínima para o motor responder
    const int MaxWaitFrames = 240;         // limite de segurança (~4 s)
    const int EndGap = 4000;               // índices vazios seguidos = fim da base

    Fm fm;
    readonly Stopwatch frameSw = new();
    readonly Stopwatch scanSw = new();
    readonly Stopwatch stepSw = new();

    // Estado público (lido pela thread do servidor)
    public volatile string Phase = "aguardando"; public volatile int SaveRev; bool saveGone;
    public volatile int Scanned, Players, WithMinutes, LastIndex;
    public volatile string HumanClub = "", HumanName = "", GameDate = "";
    public double ScanSeconds => scanSw.Elapsed.TotalSeconds;
    public volatile bool ScanRequested, SquadRequested = true;
    public volatile ConcurrentDictionary<int, Dictionary<string, object>> Rows = new();
    ConcurrentDictionary<int, Dictionary<string, object>> scanRows;   // releitura em andamento
    public volatile List<Dictionary<string, object>> Squad = new();
    public volatile List<Dictionary<string, object>> Opponent = new();
    public volatile bool OppRequested, EnrichRequested;
    // Base (times do clube além do principal: Sub-20, Sub-17, B): jogadores com o nome do time em "team"
    public volatile List<Dictionary<string, object>> Youth = new();
    public volatile int YouthRev; public volatile bool YouthRequested; public volatile string YouthNote = "";
    const string ClubTeams = "game.GameCurrentManager.Club.Teams";
    int youthStage, youthAt; readonly Queue<(int i, string name)> youthQueue = new(); List<Dictionary<string, object>> youthOut;
    public volatile int Rev;
    public volatile int SquadRev;          // muda quando o elenco é relido (condição muda todo dia)
    int dateCheck, frame, squadRetryAt, squadTries;
    bool staticBound;
    // Última partida: lida uma vez por jogo novo
    IEnumerator<int> matchIt; MatchReader matchJob; string lastFixtureKey = "", matchKeyPending;
    // partidas que escaparam: procura na lista do FM a cada leitura do elenco, no fim de cada partida e de tempos em tempos
    MatchFinder finder; IEnumerator<int> finderIt; bool oldMatch, wasLive, deepDone; int deepSave = -1, deepTries; readonly Stopwatch finderSw = new(); readonly Dictionary<string, int> matchTries = new();
    public string FinderInfo = ""; public volatile bool FindRequested;
    // calendário e tabela: relidos depois de cada leitura do elenco (uma vez por dia de jogo)
    IEnumerator<int> leagueIt; LeagueReader leagueJob;
    public volatile bool LeagueRequested;
    public volatile Dictionary<string, object> League = new();
    public volatile int LeagueRev;
    // Empréstimos: a página pede uma lista de índices; cada um volta com situação de empréstimo, clube e atributos
    public readonly ConcurrentQueue<List<int>> LoanQueue = new();
    public readonly ConcurrentDictionary<int, Dictionary<string, object>> Loans = new();
    public volatile int LoanRev, LoanPending;
    readonly ConcurrentDictionary<int, int> loanTries = new();
    // dinheiro do clube (lido na thread do jogo a cada checagem de dia): orçamento de salários e de transferências
    public volatile Dictionary<string, object> Money = new();
    public volatile int MatchRev;
    public LiveReader Live;
    string dayKey = "";
    // Sondagem de caminhos (diagnóstico): /api/_probe/<caminho> pede, /api/_probe devolve.
    public readonly ConcurrentQueue<string> ProbeQueue = new();
    public readonly ConcurrentQueue<(string path, int val)> SetQueue = new();
    // diagnóstico: entra em objetos aninhados (dicionário por chave, lista por índice) e guarda o valor como nó
    public readonly ConcurrentQueue<(string path, long[] steps, string node)> DigQueue = new();
    // diagnóstico só de leitura: lista os eventos da tela aberta do FM (UiScan)
    public volatile string UiScanRequested; public volatile string UiScanResult = "";
    public volatile int UiClickRequested = -1;
    public volatile string UiActionRequested;   // "opcoes", "sel:<i>", "confirmar", "cancelar"
    public readonly ConcurrentDictionary<string, string> ProbeResults = new();
    readonly List<(string path, int at)> probing = new();               // muda sempre que as linhas mudam (a página recarrega)
    public volatile string Note = "";      // aviso para a página (ex.: leitura incompleta descartada)
    readonly Queue<int> enrichQueue = new();
    readonly Dictionary<int, int> enrichTries = new();
    int enrichTotal, enrichDone, prevCount;
    public DateTime? LastScanEnd;
    public volatile string Source = "";    // "ao vivo" ou "do disco"
    bool triedLoad;

    // Lote em andamento
    class Batch
    {
        public List<int> Indexes;
        public Columns.Col[] Cols;
        public string Prefix;
        public string Base;   // caminho do time (elenco próprio ou adversário)
        public int BindCursor, ReadCursor, UnbindCursor, Wait, Waited, LastFilled = -1, Stable, Retries;
        public List<string> Paths = new();
        public Dictionary<int, Dictionary<string, object>> Out = new();
        public int Stage; // 0 criar nós, 1 bind, 2 esperar, 3 ler, 4 desfazer, 5 pronto
        public Dictionary<int, int> Refs = new();   // índice interno do FM de cada pessoa da lista (para abrir a ficha)
        public Dictionary<int, int> SlotOf;
        public Stopwatch Sw = Stopwatch.StartNew();
        public string N(int i) => Prefix + (SlotOf != null && SlotOf.TryGetValue(i, out var j) ? j : i);
    }
    Batch current;
    int nextIndex, lastValid;
    readonly Queue<int> fullQueue = new();
    bool lightDone;

    public void Tick(SI.Bindable.Bindings b)
    {
        // O jogo chama Update várias vezes por quadro (às vezes milhares por segundo, conforme a tela).
        // As esperas são contadas em passos: limita a ~60 passos por segundo para valerem como quadros.
        if (stepSw.IsRunning && stepSw.Elapsed.TotalMilliseconds < 15) return;
        stepSw.Restart();
        frameSw.Restart();
        if (fm == null)
        {
            fm = new Fm(b);
        }
        if (fm.GameGuid == 0 && !fm.DetectGuid()) { Phase = "aguardando um save carregado"; return; }

        // Depois de saber o clube, tenta abrir a última leitura salva em disco.
        if (!triedLoad && HumanClub != "" && Rows.IsEmpty && !scanSw.IsRunning)
        {
            triedLoad = true;
            var club = HumanClub; var mgr = HumanName;
            Store.LoadAsync(club, mgr).ContinueWith(t =>
            {
                if (t.IsCompletedSuccessfully && t.Result != null && Rows.IsEmpty && !scanSw.IsRunning)
                {
                    foreach (var row in t.Result.Rows)
                        if (row.TryGetValue("idx", out var i)) { row["idx"] = (int)(double)i; Rows[(int)(double)i] = row; }
                    LastScanEnd = t.Result.SavedAt;
                    Source = "do disco";
                    Rev++;
                    if (Phase == "elenco lido" || Phase.StartsWith("leitura incompleta")) Phase = "pronto";
                    // base de uma versão anterior do Radar: completa clube e liga atuais
                    if (Rows.Values.Any(NeedsEnrich)) EnrichRequested = true;
                }
                // primeira vez neste save (nada salvo): começa a ler a base sozinho
                else if (t.IsCompletedSuccessfully && t.Result == null && Rows.IsEmpty) ScanRequested = true;
            });
        }

        frame++;
        if (squadRetryAt > 0 && frame >= squadRetryAt) { squadRetryAt = 0; SquadRequested = true; }
        // gravador de caminhos da interface (diagnóstico); o patch é aplicado na thread do jogo
        // escrita de diagnóstico: /api/_set/<caminho>=<inteiro>
        // aplicar o treino sugerido pelos controles da tela de treino do FM
        TacticRead.Tick(HumanClub, HumanName);
        // partida ao vivo (só lê enquanto o FM está num jogo)
        Live ??= new LiveReader(fm);
        try { Live.Tick(); } catch { }
        OpenPerson.Tick(fm, Live?.Result is { } opl && opl.TryGetValue("live", out var opv) && opv is true);
        Finance.Tick(fm, Live?.Result is { } fnl && fnl.TryGetValue("live", out var fnv) && fnv is true, HumanClub, HumanName, GameDate);
        IndivTrain.Tick(fm, Live?.Result is { } inl && inl.TryGetValue("live", out var inv) && inv is true);
        { var was = TrainApply.State; TrainApply.Tick(fm, Live?.Result is { } tnl && tnl.TryGetValue("live", out var tnv) && tnv is true); if (was == "aplicando" && TrainApply.State != "aplicando") SquadRequested = true; }
        if (UiScanRequested != null) { var f = UiScanRequested; UiScanRequested = null; UiScanResult = UiScan.Dump(f); }
        if (UiActionRequested != null)
        {
            var a = UiActionRequested; UiActionRequested = null;
            UiScanResult = a == "opcoes" ? UiScan.PickerOptions() : a == "cats" ? UiScan.Categories() : a.StartsWith("cat:") && int.TryParse(a.Substring(4), out var ci) ? UiScan.CategorySelect(ci) : a.StartsWith("sel:") && int.TryParse(a.Substring(4), out var si) ? UiScan.PickerSelect(si)
                : a == "confirmar" ? UiScan.PickerButton(true) : a == "cancelar" ? UiScan.PickerButton(false)
                : a == "arvore" ? UiScan.PickerTree() : a.StartsWith("dia:") && int.TryParse(a.Substring(4), out var di) ? UiScan.CardAncestors(di)
                : a.StartsWith("dado:") && int.TryParse(a.Substring(5), out var dd) ? UiScan.CardData(dd)
                : a == "calendario" ? UiScan.Calendar() : a == "botoes" ? string.Join(Environment.NewLine, UiScan.Buttons().Select(x => x.text))
                : a.StartsWith("clicar:") ? UiScan.ClickText(a.Substring(7)) : a.StartsWith("textos:") ? UiScan.Texts(a.Substring(7)) : a == "campos" ? string.Join(Environment.NewLine, UiScan.Pitches().Select(x => $"{x.pitch} {x.slot} {x.player} {x.abbr} {x.x:0.000} {x.y:0.000}")) + Environment.NewLine + string.Join(Environment.NewLine, UiScan.PanelInfo) : a.StartsWith("caminhos:") ? string.Join(Environment.NewLine, UiScan.BindingPaths(a.Substring(9)).OrderByDescending(x => x.Value).Take(400).Select(x => $"{x.Value} {x.Key}")) : a.StartsWith("pb:") && int.TryParse(a.Substring(3), out var pbk) ? UiScan.ClickPitch(pbk) : a.StartsWith("sub:") && a.Split('|') is var sp && sp.Length == 3 && int.TryParse(sp[1], out var sk) && int.TryParse(sp[2], out var su) ? UiScan.SubTree(sp[0].Substring(4), sk, su) : a == "gc" ? UiScan.Collect() : a == "fechar" ? (UiScan.ClosePanel() ? "fechado" : "sem painel") : a == "funcoes" ? UiScan.RoleButtons() : a == "campo" ? string.Join(Environment.NewLine, UiScan.PitchSpots().Select(x => $"{x.slot} {x.x:0.000} {x.y:0.000}")) : a == "vagas" ? string.Join(Environment.NewLine, UiScan.RoleButtonList().Select((x, i) => $"{i} {x.slot} {(x.ip ? "IP" : "OOP")} {x.abbr}")) : a.StartsWith("rb:") && int.TryParse(a.Substring(3), out var rbk) ? UiScan.ClickRole(rbk) : "ação desconhecida";
        }
        if (UiClickRequested >= 0) { var k = UiClickRequested; UiClickRequested = -1; UiScanResult = UiScan.ClickCard(k); }
        while (DigQueue.TryDequeue(out var dg))
        {
            try
            {
                var tv = fm.Get(dg.path);
                foreach (var st in dg.steps)
                {
                    if (tv == null) break;
                    var o = tv.Get();
                    var dr = o?.TryCast<SI.Bindable.DynamicReference>();
                    if (dr != null)
                    {
                        SI.Core.TypedValue found = null; var en = dr.GetEnumerator();
                        while (en.MoveNext()) if (en.Current.Key == (int)st) { found = en.Current.Value; break; }
                        tv = found; continue;
                    }
                    var ls = o?.TryCast<Il2CppSystem.Collections.Generic.List<SI.Core.TypedValue>>();
                    tv = ls != null && st >= 0 && st < ls.Count ? ls[(int)st] : null;
                }
                if (tv != null) { fm.Set(dg.node, tv); ProbeResults["dig:" + dg.node] = "ok " + Fm.Clean(tv.AsString() ?? ""); }
                else ProbeResults["dig:" + dg.node] = "não achou";
            }
            catch (Exception e) { ProbeResults["dig:" + dg.node] = "erro: " + e.Message; }
        }
        while (SetQueue.TryDequeue(out var sv))
        {
            try { fm.Set(sv.path, fm.Make(sv.val)); ProbeResults["set:" + sv.path] = "ok " + sv.val; }
            catch (Exception e) { ProbeResults["set:" + sv.path] = "erro: " + (e.InnerException ?? e).Message; }
        }
        while (ProbeQueue.TryDequeue(out var pp))
        {
            // "#3.Campo" = jogador 3 do elenco
            var real = pp;
            if (pp.StartsWith("#"))
            {
                var dot = pp.IndexOf('.'); int n = int.Parse(pp.Substring(1, dot - 1));
                var lst = fm.List(TeamPath + ".Players");
                if (lst != null && n < lst.Count) fm.Set("radar.pq" + n, lst[n]);
                real = "radar.pq" + n + pp.Substring(dot);
            }
            // "@123456.Campo" = pessoa pelo índice interno do FM (o "idx" da base)
            else if (pp.StartsWith("@"))
            {
                var dot = pp.IndexOf('.'); int n = int.Parse(pp.Substring(1, dot - 1));
                fm.Set("radar.px" + n, fm.Person(n));
                real = "radar.px" + n + pp.Substring(dot);
            }
            fm.Bind(real); probing.Add((pp, frame)); ProbeResults[pp] = "(esperando)";
        }
        for (int k = probing.Count - 1; k >= 0; k--)
            if (frame - probing[k].at >= 90)
            {
                var key = probing[k].path; var real = key;
                if (key.StartsWith("#")) { var dot = key.IndexOf('.'); real = "radar.pq" + key.Substring(1, dot - 1) + key.Substring(dot); }
                else if (key.StartsWith("@")) { var dot = key.IndexOf('.'); real = "radar.px" + key.Substring(1, dot - 1) + key.Substring(dot); }
                var v = fm.Get(real); ProbeResults[key] = v == null ? "(null)" : v.IsNull ? "(vazio)" : fm.Text(real);
                // Referência dinâmica: lista as propriedades do objeto (diagnóstico)
                if (v != null && !v.IsNull && ProbeResults[key].Contains("DynamicReference"))
                {
                    try
                    {
                        var o = v.Get(); var dr = o?.TryCast<SI.Bindable.DynamicReference>();
                        var sb2 = new System.Text.StringBuilder("dyn:");
                        if (dr != null)
                        {
                            var en = dr.GetEnumerator();
                            while (en.MoveNext())
                            {
                                var kv = en.Current; string tv; try { tv = Fm.Clean(kv.Value?.AsString() ?? "null"); } catch { tv = "?"; }
                                sb2.Append($" {kv.Key}={(tv.Length > 120 ? tv.Substring(0, 120) : tv)};");
                                // um nível abaixo (diagnóstico): dicionário dentro do dicionário, ou os 3 primeiros itens de uma lista
                                try
                                {
                                    var inner = kv.Value?.Get()?.TryCast<SI.Bindable.DynamicReference>();
                                    if (inner != null)
                                    {
                                        sb2.Append(" {");
                                        var e2 = inner.GetEnumerator();
                                        while (e2.MoveNext()) { string t2; try { t2 = Fm.Clean(e2.Current.Value?.AsString() ?? "null"); } catch { t2 = "?"; } sb2.Append($" {e2.Current.Key}={(t2.Length > 80 ? t2.Substring(0, 80) : t2)};"); }
                                        sb2.Append(" }");
                                    }
                                    var il = kv.Value?.Get()?.TryCast<Il2CppSystem.Collections.Generic.List<SI.Core.TypedValue>>();
                                    if (il != null)
                                    {
                                        sb2.Append($" [lista {il.Count}:");
                                        for (int q = 0; q < Math.Min(il.Count, 8); q++)
                                        {
                                            var d3 = il[q]?.Get()?.TryCast<SI.Bindable.DynamicReference>();
                                            if (d3 == null) { string t3; try { t3 = Fm.Clean(il[q]?.AsString() ?? "null"); } catch { t3 = "?"; } sb2.Append($" ({t3})"); continue; }
                                            sb2.Append(" (");
                                            var e3 = d3.GetEnumerator();
                                            while (e3.MoveNext())
                                            {
                                                string t4; try { t4 = Fm.Clean(e3.Current.Value?.AsString() ?? "null"); } catch { t4 = "?"; }
                                                sb2.Append($"{e3.Current.Key}={(t4.Length > 60 ? t4.Substring(0, 60) : t4)}; ");
                                                var d5 = e3.Current.Value?.Get()?.TryCast<SI.Bindable.DynamicReference>();
                                                if (d5 != null) { sb2.Append("<"); var e5 = d5.GetEnumerator(); while (e5.MoveNext()) { string t5; try { t5 = Fm.Clean(e5.Current.Value?.AsString() ?? "null"); } catch { t5 = "?"; } sb2.Append($"{e5.Current.Key}={(t5.Length > 50 ? t5.Substring(0, 50) : t5)},"); } sb2.Append("> "); }
                                            }
                                            sb2.Append(")");
                                        }
                                        sb2.Append(" ]");
                                    }
                                }
                                catch { }
                            }
                            ProbeResults[key] = sb2.ToString();
                            goto dumped;
                        }
                        object target = (object)dr ?? o;
                        foreach (var pr in target.GetType().GetProperties())
                        {
                            if (pr.GetIndexParameters().Length > 0) continue;
                            string val; try { val = pr.GetValue(target)?.ToString() ?? "null"; } catch (Exception ex) { val = "!" + ex.GetType().Name; }
                            sb2.Append($" {pr.Name}={(val.Length > 80 ? val.Substring(0, 80) : val)};");
                        }
                        ProbeResults[key] = sb2.ToString();
                    }
                    catch (Exception ex) { ProbeResults[key] += " (dump falhou: " + ex.Message + ")"; }
                    dumped:;
                }
                var l = v == null || v.IsNull ? null : fm.List(real);
                if (l != null)
                {
                    var sb = new System.Text.StringBuilder($"lista[{l.Count}]");
                    for (int j = 0; j < Math.Min(l.Count, 60); j++)
                    {
                        string t; try { t = Fm.Clean(l[j].AsString() ?? ""); } catch { t = "?"; }
                        string ty; try { ty = l[j].Get()?.GetIl2CppType()?.FullName ?? ""; } catch { ty = ""; }
                        sb.Append($" | {t} <{ty}>");
                        fm.Set($"radar.pl{j}", l[j]);   // itens viram nós radar.pl0.. para sondar campos
                    }
                    ProbeResults[key] = sb.ToString();
                }
                probing.RemoveAt(k);
            }
        // Dia novo no jogo: relê o elenco (condição, ritmo e lesões mudam a cada dia).
        if (current == null && HumanClub != "" && ++dateCheck % 60 == 0)
        {
            MarketCheck();
            ReadMoney();
            // outro save carregado sem fechar o FM: o código da partida muda, ou ela some por um instante
            int g0 = fm.GameGuid; bool there = fm.DetectGuid();
            if (there && (g0 != fm.GameGuid || saveGone)) { SaveRev++; SquadRequested = true; }
            saveGone = !there;
            var d = fm.Text("game.CurrentGameDate");   // "GameDate { Data1 = ... }": muda todo dia
            // a data do jogo traz a hora também (byte de baixo): o elenco só é relido quando muda o DIA
            var day = DecodeDay(d)?.ToString("yyyy-MM-dd") ?? d;
            if (d != "") { if (dayKey != "" && day != dayKey) SquadRequested = true; dayKey = day; SetDay(d); }
            // próximo adversário mudou (acabou um jogo, ou entrou um amistoso no calendário): relê elenco, adversário e calendário já
            var opp = fm.Text(TeamPath + ".NextMatchOpponent.Name");
            if (opp != "" && Next.TryGetValue("opponent", out var known) && known != "" && opp != known) SquadRequested = true;
            var fx = fm.Text(MatchReader.L + ".FixtureDate");
            var fk = fx + "|" + fm.Text(MatchReader.L + ".Result");
            // só com o resultado já lido: sem ele a mesma partida ganhava uma segunda chave (e aparecia duas vezes)
            if (fx.Contains("Data1") && !fk.EndsWith("|") && fk != lastFixtureKey && matchIt == null)
            {
                lastFixtureKey = fk;
                if (!Matches.Has(HumanClub, HumanName, fk)) { matchJob = new MatchReader(fm); matchIt = matchJob.Run(); matchKeyPending = fk; Phase = Phase == "pronto" ? "lendo a última partida" : Phase; }
            }
        }
        if (current == null && matchIt != null)
        {
            bool more;
            try { more = matchIt.MoveNext(); } catch (Exception e) { more = false; matchJob.Abort(); matchJob.Result = null; Note = "Falha ao ler a partida: " + e.Message; }
            if (!more)
            {
                var res = matchJob.Result; var wasOld = oldMatch; oldMatch = false;
                // partida antiga sem escalação ou placar: não guarda pela metade
                if (wasOld && res != null && !(res.ContainsKey("homeScore") && res.ContainsKey("awayScore") && res.GetValueOrDefault("sides") is Dictionary<string, object> sdo && sdo.GetValueOrDefault("home") is Dictionary<string, object> sho && sho.ContainsKey("lu"))) { FinderInfo += " | incompleta: " + matchKeyPending; if (!(res.ContainsKey("homeScore") && res.ContainsKey("awayScore") && Matches.Stale(HumanClub, HumanName, matchKeyPending))) res = null; }   // sem detalhes, mas com o placar certo: melhor que a versão que não vale mais
                if (res != null)
                {
                    res["id"] = matchKeyPending;
                    // o FM trocou de partida no meio da leitura: a chave sai do que foi lido, nunca por cima de outro jogo
                    if (res.GetValueOrDefault("date") is string rd && !matchKeyPending.StartsWith(rd)) res["id"] = $"{rd}|{res.GetValueOrDefault("homeScore")} - {res.GetValueOrDefault("awayScore")}";
                    if (res.TryGetValue("date", out var dt)) { var gd = DecodeDay(dt as string); if (gd != null) res["day"] = gd.Value.ToString("yyyy-MM-dd"); }
                    res["mine"] = (res.GetValueOrDefault("home") as string) == HumanClub ? "home" : (res.GetValueOrDefault("away") as string) == HumanClub ? "away" : null;
                    Matches.Add(HumanClub, HumanName, res);
                    MatchRev++;
                    if (!wasOld) SquadRequested = true;   // depois do jogo: condição, ritmo, notas e o próximo adversário mudam
                }
                matchIt = null; matchJob = null;
                if (Phase == "lendo a última partida") Phase = "pronto";
            }
            return;
        }
        if (FindStep()) return;
        if (current == null && leagueIt != null)
        {
            bool more;
            try { more = leagueIt.MoveNext(); } catch (Exception e) { more = false; leagueJob.Abort(); leagueJob.Result = null; Note = "Falha ao ler o calendário: " + e.Message; }
            if (!more)
            {
                if (leagueJob.Result != null)
                {
                    if (leagueJob.Result.TryGetValue("fixtures", out var fl) && fl is List<object> fxs)
                        foreach (var o in fxs) if (o is Dictionary<string, object> f && f.TryGetValue("date", out var dt)) { var gd = DecodeDay(dt as string); if (gd != null) f["day"] = gd.Value.ToString("yyyy-MM-dd"); }
                    League = leagueJob.Result; LeagueRev++;
                }
                leagueIt = null; leagueJob = null;
            }
            return;
        }
        if (current == null && LeagueRequested && !SquadRequested && !OppRequested)
        {
            LeagueRequested = false;
            leagueJob = new LeagueReader(fm); leagueIt = leagueJob.Run().GetEnumerator();
            return;
        }
        if (current == null)
        {
            if (SquadRequested) { StartSquad(); }
            else if (OppRequested) StartOpponent();
            else if (!InMatch && LoanQueue.TryDequeue(out var li)) current = new Batch { Indexes = li, Cols = Columns.Loan, Prefix = "radar.ln" };
            else if (YouthRequested || youthStage > 0) YouthStep();
            else if (ScanRequested && !scanSw.IsRunning) StartScan();
            else if (BenchRequested > 0 && !scanSw.IsRunning) { benchLimit = BenchRequested; BenchRequested = 0; ResetPerf(); Diff.Clear(); StartScan(); }
            else if (EnrichRequested && !scanSw.IsRunning && !Rows.IsEmpty) StartEnrich();
            if (scanSw.IsRunning && current == null) NextScanBatch();
            else if (current == null && enrichQueue.Count > 0 && !InMatch) NextEnrichBatch();
        }
        if (current != null) Work();
    }

    public string Debug { get { var c = current; return c == null ? $"livre f{frame}" : $"{c.Prefix} etapa {c.Stage} espera {c.Waited} tent {c.Retries} bind {c.BindCursor}/{c.Paths.Count} leu {c.ReadCursor} f{frame}"; } }
    // "GameDate { Data1 = 265683981 }": ano nos bits 17+, dia do ano (1 = 1º de janeiro) nos bits 8–16, hora nos 8 de baixo.
    public DateTime? GameDay;
    void SetDay(string text)
    {
        var d = DecodeDay(text);
        if (d == null) return;
        GameDay = d;
        GameDate = d.Value.ToString("dd/MM/yyyy");
    }
    public static DateTime? DecodeDay(string text)
    {
        var m = System.Text.RegularExpressions.Regex.Match(text ?? "", @"Data1 = (\d+)");
        if (!m.Success) return null;
        long v = long.Parse(m.Groups[1].Value);
        int y = (int)(v >> 17), doy = (int)((v >> 8) & 0x1FF);
        if (y < 1900 || y > 2200 || doy < 1 || doy > 366) return null;
        return new DateTime(y, 1, 1).AddDays(doy - 1);
    }
    public double ScanBudgetMs = 7.0;      // durante a releitura (pedida pelo usuário)
    bool Out() => scanSw.IsRunning ? frameSw.Elapsed.TotalMilliseconds > ScanBudgetMs : frameSw.Elapsed.TotalMilliseconds > BudgetMs;

    // ---------- Elenco do técnico humano ----------
    const string TeamPath = "game.GameCurrentManager.Team";
    // Próximo jogo do time humano (lido junto com o elenco).
    static readonly Dictionary<string, string> NextFields = new()
    {
        ["opponent"] = "NextMatchOpponent.Name",
        ["opponentRep"] = "NextMatchOpponent.Club.Reputation",
        ["myRep"] = "Club.Reputation",
        ["competition"] = "NextMatchCompetition.Name",
        ["where"] = "NextMatchLocationString",
        ["when"] = "NextMatchDaysText",
        ["threat"] = "NextOppositionThreatLevelAssessment",
        ["team"] = "Name",
    };
    public volatile Dictionary<string, string> Next = new();
    // Treino no FM (só leitura): semana atual (dia + 3 sessões, de segunda a domingo), nota média e avaliação do mês
    // Compreensão tática que o FM mede em cada área (0 a 100), pelo nome da sessão de treino correspondente
    const string UndPath = "game.GameCurrentManager.Team.ProjectedLineup.TacticalEffectiveness.TacticalUnderstanding.";
    static readonly Dictionary<string, string> Understanding = new()
    {
        ["Build Up"] = "BuildUpStrategy", ["Chance Creation"] = "ChanceCreation", ["In Possession Shape"] = "InPossessionShape", ["Passing Style"] = "PassingStyle",
        ["Line of Engagement"] = "LineOfEngagement", ["Out Of Possession Shape"] = "OutOfPossessionShape", ["Pressing Intensity"] = "PressingIntensity", ["Pressing Trap"] = "PressingTrap",
    };
    static readonly string[] TrainFields = { "CurrentWeekTraining", "AverageTrainingRating", "TrainingPerformanceMonthlyString", "LastWeekTrainingTemplateName" };
    public volatile Dictionary<string, object> Training = new();
    void StartSquad()
    {
        SquadRequested = false;
        fm.Bind(TeamPath + ".Players");
        if (!staticBound)
        {
        staticBound = true;
        // fixos: nenhum leitor pode desligar (ver Fm.Pin)
        fm.Pin("game.GameCurrentManager.Club.Name");
        fm.Pin("game.GameCurrentManager.Name");
        fm.Pin("game.CurrentGameDateString");
        fm.Pin("game.CurrentGameDate");
        fm.Pin(MatchReader.L + ".FixtureDate"); fm.Pin(MatchReader.L + ".Result");
        foreach (var f in NextFields) fm.Pin(TeamPath + "." + f.Value);
        foreach (var f in TrainFields) fm.Pin(TeamPath + ".TeamTraining." + f);
        foreach (var f in Understanding.Values) fm.Pin(UndPath + f + ".OverallEffectiveness");
        }
        current = new Batch { Prefix = "radar.sq", Base = TeamPath, Cols = Columns.Team, Stage = -1, Wait = WaitFrames };
    }

    // ---------- Elenco do próximo adversário ----------
    void StartOpponent()
    {
        OppRequested = false;
        var b = TeamPath + ".NextMatchOpponent";
        fm.Bind(b + ".Players");
        current = new Batch { Prefix = "radar.op", Base = b, Cols = Columns.Team, Stage = -1, Wait = WaitFrames };
    }

    // ---------- Times de base do clube (só leitura) ----------
    // Club.Teams é uma lista de times: o 0 é o principal. Cada outro vai para um nó do Radar ("radar.yttN"),
    // de onde a lista de jogadores é lida igual ao elenco. O FM pode só preencher a lista depois que a tela do time abre.
    (int i, string name) youthCur; readonly List<string> YouthEmpty = new();
    public static List<SI.Core.TypedValue> Elems(SI.Core.TypedValue tv)
    {
        var r = new List<SI.Core.TypedValue>();
        var o = tv?.Get(); if (o == null) return r;
        var ls = o.TryCast<Il2CppSystem.Collections.Generic.List<SI.Core.TypedValue>>();
        if (ls != null) { for (int k = 0; k < ls.Count; k++) r.Add(ls[k]); return r; }
        var dr = o.TryCast<SI.Bindable.DynamicReference>();
        if (dr != null) { var en = dr.GetEnumerator(); while (en.MoveNext()) r.Add(en.Current.Value); }
        return r;
    }
    void YouthStep()
    {
        if (YouthRequested)
        {
            YouthRequested = false;
            fm.Bind(ClubTeams); youthStage = 1; youthAt = frame + 30; youthQueue.Clear(); YouthEmpty.Clear();
            youthOut = new List<Dictionary<string, object>>(); youthCur = default;
            return;
        }
        if (frame < youthAt) return;
        try
        {
            if (youthStage == 1)
            {
                var teams = Elems(fm.Get(ClubTeams));
                for (int i = 1; i < teams.Count && i < 6; i++)
                {
                    if (teams[i] == null) continue;
                    fm.Set($"radar.ytt{i}", teams[i]);
                    fm.Bind($"radar.ytt{i}.Name"); fm.Bind($"radar.ytt{i}.Players");
                    youthQueue.Enqueue((i, ""));
                }
                if (youthQueue.Count == 0) { YouthNote = "o clube não tem time de base no FM"; youthStage = 0; Youth = youthOut; YouthRev++; return; }
                youthStage = 2; youthAt = frame + 40;
                return;
            }
            if (youthStage == 2)
            {
                if (youthQueue.Count == 0)
                {
                    youthStage = 0;
                    var got = youthOut ?? new();
                    YouthNote = got.Count > 0 ? "" : YouthEmpty.Count > 0 ? "lista vazia no FM: " + string.Join(", ", YouthEmpty) : "sem jogadores na base";
                    if (got.Count > 0 || Youth.Count == 0) { Youth = got; YouthRev++; }
                    return;
                }
                var (i, _) = youthQueue.Dequeue();
                var name = fm.Text($"radar.ytt{i}.Name");
                youthCur = (i, name == "" ? $"Time {i + 1}" : name);
                current = new Batch { Prefix = $"radar.yt{i}p", Base = $"radar.ytt{i}", Cols = Columns.Team, Stage = -1, Wait = WaitFrames };
            }
        }
        catch (Exception e) { YouthNote = "erro ao ler a base: " + e.Message; youthStage = 0; }
    }

    // ---------- Varredura da base ----------
    void StartScan()
    {
        ScanRequested = false;
        prevCount = Rows.Count;
        Note = "";
        scanRows = new ConcurrentDictionary<int, Dictionary<string, object>>();
        nextIndex = 0; lastValid = 0; lightDone = false;
        fullQueue.Clear();
        Scanned = Players = WithMinutes = Reused = FullTotal = 0;
        scanSw.Restart();
        Phase = "lendo a base";
    }

    void NextScanBatch()
    {
        if (!lightDone)
        {
            if (nextIndex > lastValid + EndGap || benchLimit > 0 && nextIndex >= benchLimit) { lightDone = true; FullTotal = fullQueue.Count; }
            else
            {
                var idx = Enumerable.Range(nextIndex, LightBatch).ToList();
                nextIndex += LightBatch;
                current = new Batch { Indexes = idx, Cols = Columns.Light, Prefix = "radar.l" };
                return;
            }
        }
        if (fullQueue.Count > 0)
        {
            var idx = new List<int>();
            while (idx.Count < FullBatch && fullQueue.Count > 0) idx.Add(fullQueue.Dequeue());
            current = new Batch { Indexes = idx, Cols = Columns.Full, Prefix = "radar.f" };
            Phase = $"lendo estatísticas ({FullTotal - fullQueue.Count}/{FullTotal})";
            return;
        }
        scanSw.Stop();
        if (benchLimit > 0)
        {
            var fresh0 = scanRows;
            // qualidade: quantos jogadores vieram com pelo menos os mesmos campos que a base salva tem
            int cmp = 0, same = 0; double fNew = 0, fOld = 0;
            foreach (var kv in fresh0)
                if (Rows.TryGetValue(kv.Key, out var old)) { cmp++; fNew += kv.Value.Count; fOld += old.Count; if (kv.Value.Count >= old.Count - 2) same++; }
            BenchResult = string.Join("; ", Diff) + " || " + $"{benchLimit} índices, {Players} jogadores, {WithMinutes} com minutos ({Reused} reaproveitados): {scanSw.Elapsed.TotalSeconds:0.0} s; campos completos em {same}/{cmp} (média {(cmp > 0 ? fNew / cmp : 0):0.0} contra {(cmp > 0 ? fOld / cmp : 0):0.0} na base) · {Perf()}";
            benchLimit = 0; scanRows = null; Phase = "pronto"; return;
        }
        // Leitura que veio com bem menos jogadores que a anterior (jogo ocupado ou minimizado):
        // não grava por cima; volta para a base salva.
        var fresh = scanRows; scanRows = null;
        if (prevCount > 0 && fresh.Count < prevCount * 0.6)
        {
            Note = $"A releitura trouxe só {fresh.Count} jogadores (a anterior tinha {prevCount}). Mantive a base anterior. Tente de novo com o FM aberto na tela.";
            // a base anterior continua valendo: volta a "pronto", senão o treino automático e o mercado param até reabrir o FM
            Phase = "pronto";
            return;
        }
        MarketDone();
        Rows = fresh;   // troca de uma vez: a página nunca fica sem base
        LastScanEnd = DateTime.Now;
        Source = "ao vivo";
        Phase = "pronto";
        Rev++;
        Store.SaveAsync(HumanClub, HumanName, Rows.Values.ToList(), null);
    }

    // ---------- Complemento da base (clube, liga e contrato atuais) ----------
    // falta clube/liga: base de versão antiga (sem clubUid) ou clube que não chegou na leitura
    static bool NeedsEnrich(Dictionary<string, object> r) => !r.ContainsKey("clubUid") && (!r.ContainsKey("enr") || r.ContainsKey("divUid"));

    // Mercado em dia: a cada 14 dias do save, fora de partida, relê clube, contrato, salário, valor e idade de toda a
    // base, sem trocar as estatísticas (no começo da temporada elas virariam números de 2 ou 3 jogos).
    const int MarketEvery = 14;
    bool marketRun, marketKnown; public volatile int MarketDay;   // dia do save da última atualização (aaaammdd)
    static int DayNum(DateTime d) => d.Year * 10000 + d.Month * 100 + d.Day;
    bool InMatch => Live?.Result is { } r && r.TryGetValue("live", out var v) && v is true;
    void MarketCheck()
    {
        if (marketRun || EnrichRequested || enrichQueue.Count > 0 || scanSw.IsRunning || Rows.IsEmpty || GameDay == null || Squad.Count == 0 || Phase != "pronto" || InMatch) return;
        if (!marketKnown)
        {
            marketKnown = true;
            try { using var doc = System.Text.Json.JsonDocument.Parse(Notes.Get(HumanClub, HumanName, "meta")); if (doc.RootElement.TryGetProperty("marketDay", out var e) && e.TryGetInt32(out var d)) MarketDay = d; } catch { }
        }
        // também quando o save volta no tempo (outro save do mesmo clube)
        if (MarketDay > 0) { var last = new DateTime(MarketDay / 10000, MarketDay / 100 % 100, MarketDay % 100); if (Math.Abs((GameDay.Value - last).TotalDays) < MarketEvery) return; }
        marketRun = true; EnrichRequested = true;
    }
    void MarketDone()
    {
        marketRun = false; if (GameDay == null) return;
        MarketDay = DayNum(GameDay.Value); marketKnown = true;
        try { Notes.Set(HumanClub, HumanName, "meta", "marketDay", MarketDay.ToString()); } catch { }
    }

    void StartEnrich()
    {
        EnrichRequested = false;
        enrichQueue.Clear(); enrichTries.Clear();
        // quem ainda não foi completado, ou tem liga mas o clube não chegou (sem clube = livre, não insiste)
        foreach (var kv in Rows)
            if (marketRun || NeedsEnrich(kv.Value)) enrichQueue.Enqueue(kv.Key);
        enrichTotal = enrichQueue.Count; enrichDone = 0;
        if (enrichTotal == 0) { marketRun = false; return; }
        Phase = $"completando clubes (0/{enrichTotal})";
    }
    void NextEnrichBatch()
    {
        var idx = new List<int>();
        while (idx.Count < FullBatch && enrichQueue.Count > 0) idx.Add(enrichQueue.Dequeue());
        current = new Batch { Indexes = idx, Cols = Columns.Enrich, Prefix = "radar.e" };
    }
    void FinishEnrich(Batch c)
    {
        foreach (var (i, row) in c.Out)
        {
            if (!row.ContainsKey("clubUid") && !row.ContainsKey("division"))
            {
                // não chegou: tenta de novo mais tarde (até 2 vezes)
                enrichTries.TryGetValue(i, out var t);
                if (t < 2) { enrichTries[i] = t + 1; enrichQueue.Enqueue(i); continue; }
            }
            enrichDone++;
            if (!Rows.TryGetValue(i, out var cur)) continue;
            // parou de jogar, ou o FM reaproveitou o lugar para outra pessoa: sai da base
            if (row.TryGetValue("isPlayer", out var ip) && (string)ip == "False"
                || row.TryGetValue("uid", out var nu) && cur.TryGetValue("uid", out var cu) && cu != null && Convert.ToInt64(nu) != Convert.ToInt64(cu)) { Rows.TryRemove(i, out _); continue; }
            row.Remove("isPlayer");
            // cópia nova: o servidor pode estar lendo a linha antiga em outra thread
            var merged = new Dictionary<string, object>(cur);
            // ficou sem clube: some o clube antigo (só com a confirmação do FM de que não há contrato)
            if (!row.ContainsKey("clubUid") && !row.ContainsKey("club") && row.TryGetValue("contractEnd", out var ce) && (string)ce == "N/D")
                foreach (var k in new[] { "club", "clubUid", "division", "divUid", "wage" }) merged.Remove(k);
            foreach (var kv in row) merged[kv.Key] = kv.Value;
            if (row.ContainsKey("age")) merged["enr"] = 1;
            if (merged.TryGetValue("club", out var club) && (string)club == HumanClub) merged["mine"] = true; else merged.Remove("mine");
            Rows[i] = merged;
        }
        Phase = $"completando clubes ({enrichDone}/{enrichTotal})";
        if (enrichQueue.Count == 0)
        {
            // leitura que tirou gente demais: não grava (na próxima abertura volta a base do disco)
            if (marketRun && Rows.Count < enrichTotal * 0.6) { marketRun = false; MarketDay = GameDay == null ? 0 : DayNum(GameDay.Value); Note = "A atualização do mercado veio incompleta e não foi gravada."; Phase = "pronto"; return; }
            if (marketRun) MarketDone();
            Phase = "pronto"; Note = "";
            LastScanEnd = DateTime.Now;
            Rev++;
            Store.SaveAsync(HumanClub, HumanName, Rows.Values.ToList(), null);
        }
    }

    // Medição: tempo de relógio e de processamento por etapa de cada tipo de lote (para otimizar a leitura).
    public readonly Dictionary<string, double> WallMs = new(), CpuMs = new();
    public readonly Dictionary<string, int> BatchCount = new();
    static string KindOf(Batch c) => c.Cols == Columns.Light ? "leve" : c.Cols == Columns.Full ? "completa" : c.Cols == Columns.Enrich ? "complemento" : c.Prefix == "radar.sq" ? "elenco" : "adversario";
    void Work()
    {
        var c = current; int s0 = c.Stage; var k = KindOf(c);
        var cpu = Stopwatch.StartNew();
        WorkStep();
        cpu.Stop();
        lock (WallMs)
        {
            CpuMs[k + s0] = CpuMs.GetValueOrDefault(k + s0) + cpu.Elapsed.TotalMilliseconds;
            if (c.Stage != s0 || current != c)
            {
                WallMs[k + s0] = WallMs.GetValueOrDefault(k + s0) + c.Sw.Elapsed.TotalMilliseconds; c.Sw.Restart();
                if (current != c) BatchCount[k] = BatchCount.GetValueOrDefault(k) + 1;
            }
        }
    }
    public string Perf()
    {
        lock (WallMs)
            return string.Join(" | ", BatchCount.Select(b => $"{b.Key}: {b.Value} lotes; " + string.Join(", ",
                Enumerable.Range(0, 5).Where(st => WallMs.ContainsKey(b.Key + st)).Select(st => $"e{st} {WallMs[b.Key + st] / 1000:0.0}s (cpu {CpuMs.GetValueOrDefault(b.Key + st) / 1000:0.0}s)"))));
    }
    public void ResetPerf() { lock (WallMs) { WallMs.Clear(); CpuMs.Clear(); BatchCount.Clear(); } }

    // Teste de velocidade: lê só os primeiros N índices da base, sem gravar nada, e guarda o tempo total.
    public volatile int BenchRequested; int benchLimit; public volatile string BenchResult = "";
    void WorkStep()
    {
        var c = current;
        // Etapa especial do elenco: espera a lista e monta os índices
        if (c.Stage == -1)
        {
            if (--c.Wait > 0) return;
            if (c.Prefix == "radar.sq")
            {
                HumanClub = fm.Text("game.GameCurrentManager.Club.Name");
                HumanName = fm.Text("game.GameCurrentManager.Name");
                SetDay(fm.Text("game.CurrentGameDate"));
                var next = new Dictionary<string, string>();
                foreach (var f in NextFields) next[f.Key] = fm.Text(TeamPath + "." + f.Value);
                Next = next;
                try
                {
                    var tr = new Dictionary<string, object>();
                    var wk = fm.List(TeamPath + ".TeamTraining.CurrentWeekTraining");
                    if (wk != null) { var l = new List<string>(); for (int k = 0; k < wk.Count; k++) { try { l.Add(Fm.Clean(wk[k].AsString() ?? "")); } catch { l.Add(""); } } tr["week"] = l; }
                    var avg = fm.Text(TeamPath + ".TeamTraining.AverageTrainingRating"); if (avg != "") tr["avg"] = avg;
                    var mon = fm.Text(TeamPath + ".TeamTraining.TrainingPerformanceMonthlyString"); if (mon != "") tr["month"] = mon;
                    var tpl = fm.Text(TeamPath + ".TeamTraining.LastWeekTrainingTemplateName"); if (tpl != "") tr["template"] = tpl;
                    var und = new Dictionary<string, int>();
                    foreach (var f in Understanding)
                        foreach (var v in Elems(fm.Get(UndPath + f.Value + ".OverallEffectiveness")))
                            try { if (int.TryParse(v?.AsString() ?? "", out var n) && n > 0 && n <= 100) { und[f.Key] = n; break; } } catch { }
                    if (und.Count == Understanding.Count) tr["und"] = und;
                    if (tr.Count > 0) Training = tr;
                }
                catch { }
            }
            var lst = fm.List(c.Base + ".Players");
            c.Indexes = new List<int>();
            if (lst != null)
                for (int i = 0; i < lst.Count; i++) { fm.Set($"{c.Prefix}{i}", lst[i]); c.Indexes.Add(i); c.Refs[i] = Fm.IndexOf(lst[i]); }
            if (c.Indexes.Count == 0)
            {
                // lista ainda não chegou (ou não há adversário): tenta de novo mais tarde
                if (c.Prefix == "radar.sq") squadRetryAt = frame + 600;
                if (c.Prefix.StartsWith("radar.yt") && youthCur.name != null) YouthEmpty.Add(youthCur.name);
                current = null; return;
            }
            c.Stage = 1;
        }
        if (c.Stage == 0 || c.Stage == 1 && c.BindCursor == 0 && c.Paths.Count == 0)
        {
            if (c.Base == null)
            {
                c.SlotOf = new Dictionary<int, int>();
                for (int j = 0; j < c.Indexes.Count; j++) c.SlotOf[c.Indexes[j]] = j;
                foreach (var i in c.Indexes) fm.Set(c.N(i), fm.Person(i));
            }
            foreach (var i in c.Indexes)
                foreach (var col in c.Cols) c.Paths.Add($"{c.N(i)}.{col.Path}");
            c.Stage = 1;
        }
        if (c.Stage == 1)
        {
            while (c.BindCursor < c.Paths.Count && !Out()) fm.Bind(c.Paths[c.BindCursor++]);
            if (c.BindCursor >= c.Paths.Count) { c.Stage = 2; c.Waited = 0; }
            return;
        }
        if (c.Stage == 2)
        {
            // Espera adaptativa: lê quando o último campo pedido já chegou (ou no limite de segurança).
            c.Waited++;
            if (c.Waited < WaitFrames) return;
            // Conta quantos campos do último jogador do lote já chegaram; lê quando a contagem
            // fica estável por 6 quadros seguidos (ou no limite de segurança).
            int last = c.Indexes[c.Indexes.Count - 1], filled = 0;
            if (c.Cols == Columns.Enrich)
            {
                // complemento: conta quantos do lote já responderam (idade chega para todo mundo)
                foreach (var i in c.Indexes) { var v = fm.Get(c.N(i) + ".Age"); if (v != null && !v.IsNull) filled++; }
                if (filled < c.Indexes.Count * 0.97 && c.Waited < MaxWaitFrames * 2) { c.LastFilled = filled; return; }
            }
            else
            foreach (var col in c.Cols) { var v = fm.Get(c.N(last) + "." + col.Path); if (v != null && !v.IsNull) filled++; }
            if (filled != c.LastFilled) { c.LastFilled = filled; c.Stable = 0; }
            else c.Stable++;
            // Elencos: só aceita "estável" quando a maior parte dos campos já chegou (jogo ocupado responde devagar).
            bool team = c.Cols == Columns.Team;
            if (team && filled < c.Cols.Length * 0.7 && c.Waited < MaxWaitFrames * 4) return;
            // Elenco e adversário pedem ~110 campos por jogador e os de dois níveis (Clube→código, Divisão,
            // Contrato) chegam por último: esperam como antes (30/12). A base usa a espera curta medida no teste.
            int minW = team ? Math.Max(MinWait, 30) : MinWait, stab = team ? Math.Max(StableNeed, 12) : StableNeed;
            if ((c.Stable < stab || c.Waited < minW) && c.Waited < MaxWaitFrames * (team ? 4 : 1)) return;
            // Checagem final: o fim de contrato (campo em dois níveis) chega por último.
            // Quem não tem contrato vem como "N/D"; vazio = ainda não chegou.
            if (c.Retries < 3 && c.Cols != Columns.Light)
            {
                bool missing = c.Indexes.Any(i => { var v = fm.Get(c.N(i) + ".FullContract.EndDateShortText"); return v == null || v.IsNull; })
                    || team && c.Indexes.Any(i => { var v = fm.Get(c.N(i) + ".Condition"); return v == null || v.IsNull; })
                    || team && c.Indexes.Any(i => { var v = fm.Get(c.N(i) + ".Club.UniqueId"); return v == null || v.IsNull; });
                // tenta de novo esperando de verdade (antes, com a espera curta, as 3 tentativas passavam em segundos)
                if (missing) { c.Retries++; c.Waited = Math.Max(0, minW - 20); c.Stable = 0; return; }
            }
            c.Stage = 3; return;
        }
        if (c.Stage == 3)
        {
            while (c.ReadCursor < c.Indexes.Count && !Out())
            {
                int i = c.Indexes[c.ReadCursor++];
                var row = new Dictionary<string, object>();
                foreach (var col in c.Cols)
                {
                    if (col.Key == "wageText")
                    {
                        // referência dinâmica: o texto formatado ("8,5m R$ p/m") é um dos valores do dicionário
                        try
                        {
                            var dr = fm.Get($"{c.N(i)}.{col.Path}")?.Get()?.TryCast<SI.Bindable.DynamicReference>();
                            if (dr != null)
                            {
                                var en = dr.GetEnumerator();
                                while (en.MoveNext())
                                {
                                    var t = Fm.Clean(en.Current.Value?.AsString() ?? "");
                                    if (System.Text.RegularExpressions.Regex.IsMatch(t, @"\d") && System.Text.RegularExpressions.Regex.IsMatch(t, @"[^\d\s.,]")) { row["wageText"] = t; break; }
                                }
                            }
                        }
                        catch { }
                        continue;
                    }
                    if (col.Path.EndsWith("StatusDetails"))
                    {
                        // situação de empréstimo/transferência: { código, { texto } } ("0 Listado", "1 Indisponível", "2 Indefinido")
                        try
                        {
                            var dr = fm.Get($"{c.N(i)}.{col.Path}")?.Get()?.TryCast<SI.Bindable.DynamicReference>();
                            if (dr != null)
                            {
                                var en = dr.GetEnumerator();
                                while (en.MoveNext())
                                {
                                    if (en.Current.Key == 1329161064) { if (double.TryParse(Fm.Clean(en.Current.Value?.AsString() ?? ""), NumberStyles.Float, CultureInfo.InvariantCulture, out var cd)) row[col.Key] = cd; }
                                    else
                                    {
                                        var inner = en.Current.Value?.Get()?.TryCast<SI.Bindable.DynamicReference>(); if (inner == null) continue;
                                        var e2 = inner.GetEnumerator(); while (e2.MoveNext()) if (e2.Current.Key == 1952807028) row[col.Key + "Text"] = Fm.Clean(e2.Current.Value?.AsString() ?? "");
                                    }
                                }
                            }
                        }
                        catch { }
                        continue;
                    }
                    var s = fm.Text($"{c.N(i)}.{col.Path}");
                    if (col.Number)
                    {
                        if (double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var d)) row[col.Key] = Math.Round(d, 4);
                    }
                    else if (s != "") row[col.Key] = s;
                }
                c.Out[i] = row;
            }
            if (c.ReadCursor >= c.Indexes.Count) c.Stage = 4;
            return;
        }
        if (c.Stage == 4)
        {
            while (c.UnbindCursor < c.Paths.Count && !Out()) fm.Unbind(c.Paths[c.UnbindCursor++]);
            if (c.UnbindCursor >= c.Paths.Count)
            {
                foreach (var i in c.Indexes) fm.Remove(c.N(i));
                Finish(c);
                current = null;
            }
        }
    }

    // O código do clube é um campo em dois níveis que às vezes não chega (jogo ocupado). Sem ele a tela perde
    // o escudo: completa com o último código visto (elenco anterior ou o guardado no PC) e guarda o novo quando vier.
    void FillClubUid(List<Dictionary<string, object>> list)
    {
        object cu = list.Select(r => r.TryGetValue("clubUid", out var v) ? v : null).FirstOrDefault(v => v != null);
        if (cu != null)
        {
            try { if (Notes.Get(HumanClub, HumanName, "meta") is var m && !m.Contains($"\"clubUid\":{Convert.ToString(cu, CultureInfo.InvariantCulture)}")) Notes.Set(HumanClub, HumanName, "meta", "clubUid", Convert.ToString(cu, CultureInfo.InvariantCulture)); } catch { }
            return;
        }
        cu = Squad.Select(r => r.TryGetValue("clubUid", out var v) ? v : null).FirstOrDefault(v => v != null);
        if (cu == null)
        {
            try
            {
                using var doc = System.Text.Json.JsonDocument.Parse(Notes.Get(HumanClub, HumanName, "meta"));
                if (doc.RootElement.TryGetProperty("clubUid", out var e) && e.TryGetDouble(out var d)) cu = d;
            }
            catch { }
        }
        if (cu != null) foreach (var r in list) if (!r.ContainsKey("clubUid")) r["clubUid"] = cu;
    }

    // um passo da procura de partidas perdidas; true = usou este passo
    bool FindStep()
    {
        bool live = Live?.Result is { } lr && lr.TryGetValue("live", out var lv) && lv is true;
        if (live) { wasLive = true; if (finder != null) { finder.End(); finder = null; finderIt = null; } return false; }
        if (wasLive) { wasLive = false; findVerify = true; finderSw.Restart(); FindRequested = false; findAfter = 15; }
        if (current != null || matchIt != null || HumanClub == "" || Squad.Count == 0) return false;
        if (finder == null)
        {
            if (SquadRequested || OppRequested || YouthRequested || youthStage > 0 || ScanRequested || scanSw.IsRunning) return false;
            if (!FindRequested && finderSw.IsRunning && finderSw.Elapsed.TotalSeconds < findAfter) return false;
            FindRequested = false; findAfter = 180; finderSw.Restart();
            if (deepSave != SaveRev) { deepSave = SaveRev; deepDone = false; deepTries = 0; }
            string fc = HumanClub, fn = HumanName;
            bool deep = !deepDone && deepTries++ < 2;
            finder = new MatchFinder(fm, fc, deep, deep || findVerify, (k, xg) => Matches.Has(fc, fn, k, xg)); finderIt = finder.Run(); findVerify = false;
            return true;
        }
        if (finderIt != null)
        {
            bool more; try { more = finderIt.MoveNext(); } catch (Exception e) { FinderInfo = "erro: " + e.Message; finder.End(); finder = null; finderIt = null; return true; }
            if (more) return true;
            finderIt = null; if (finder.DeepDone) deepDone = true;
            FinderInfo = $"{finder.Seen} partidas na lista do FM, {finder.Found.Count} faltando: {string.Join(", ", finder.Found.Select(f => f.key))}";
            return true;
        }
        // lê uma por vez (o laço das partidas cuida da leitura)
        while (finder.Found.Count > 0)
        {
            var (root, key) = finder.Found[0]; finder.Found.RemoveAt(0);
            var tries = matchTries[key] = matchTries.GetValueOrDefault(key) + 1; if (tries > 2) continue;
            matchJob = new MatchReader(fm, root); matchIt = matchJob.Run(); matchKeyPending = key; oldMatch = true;
            return true;
        }
        finder.End(); finder = null;
        return false;
    }
    double findAfter = 5; bool findVerify;

    static readonly string[] MoneyF = { "Reputation", "RemainingWageBudget", "RemainingWageBudgetWithText", "WageBudget", "CurrentWageSpending", "TransferBudget" };
    void ReadMoney()
    {
        const string C = "game.GameCurrentManager.Club.";
        if (!moneyBound) { moneyBound = true; foreach (var f in MoneyF) fm.Bind(C + f); return; }
        var m = new Dictionary<string, object>();
        foreach (var f in MoneyF)
        {
            var s = fm.Text(C + f); if (s == "") continue;
            m[char.ToLowerInvariant(f[0]) + f.Substring(1)] = double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : s;
        }
        if (m.Count > 0) Money = m;
    }
    bool moneyBound;

    void Finish(Batch c)
    {
        if (c.Prefix == "radar.ln")
        {
            // em branco (o jogo estava ocupado, por exemplo avançando o dia): não guarda e tenta de novo até 2 vezes
            var again = new List<int>();
            foreach (var i in c.Indexes)
            {
                if (c.Out.TryGetValue(i, out var row) && row.ContainsKey("name") && (row.ContainsKey("club") || row.ContainsKey("contractEnd"))) { row["idx"] = i;   // sem clube: jogador livre (a página confere com a base)
                    Loans[i] = row; loanTries.TryRemove(i, out _); }
                else if (loanTries.AddOrUpdate(i, 1, (_, t) => t + 1) <= 2) again.Add(i);
            }
            LoanPending = Math.Max(0, LoanPending - c.Indexes.Count);
            if (again.Count > 0) { LoanQueue.Enqueue(again); LoanPending += again.Count; }
            LoanRev++;
            return;
        }
        foreach (var (i, row) in c.Out) if (c.Refs.TryGetValue(i, out var rf) && rf > 0 && row.TryGetValue("uid", out var ru) && ru is double rd) OpenPerson.Known[((long)rd).ToString()] = rf;
        if (c.Prefix == "radar.sq")
        {
            var list = new List<Dictionary<string, object>>();
            foreach (var kv in c.Out.OrderBy(k => k.Key)) { kv.Value["mine"] = true; list.Add(kv.Value); }
            // Leitura incompleta (jogo ocupado): mantém o elenco anterior e tenta de novo em ~10 s.
            int good = list.Count(r => r.ContainsKey("name") && r.ContainsKey("cond") && r.Count >= 40);
            if (good < list.Count * 0.8)
            {
                squadTries++;
                if (squadTries <= 20) squadRetryAt = frame + 600;
                if (Squad.Count > 0) return;
            }
            else squadTries = 0;
            FillClubUid(list);
            Squad = list;
            SquadRev++; FindRequested = true;
            LeagueRequested = true;
            History.Record(HumanClub, HumanName, GameDay, list);
            if (Phase == "aguardando um save carregado" || Phase == "aguardando") Phase = Rows.IsEmpty ? "elenco lido" : "pronto";   // a base salva pode ter carregado antes
            OppRequested = true;
            YouthRequested = true;
            return;
        }
        if (c.Prefix.StartsWith("radar.yt"))
        {
            var name = youthCur.name ?? "";
            foreach (var kv in c.Out.OrderBy(k => k.Key)) { kv.Value["team"] = name; kv.Value["youth"] = true; youthOut?.Add(kv.Value); }
            return;
        }
        if (c.Prefix == "radar.op")
        {
            var opp = c.Out.OrderBy(k => k.Key).Select(k => k.Value).ToList();
            if (opp.Count(r => r.ContainsKey("name") && r.Count >= 30) >= opp.Count * 0.8 || Opponent.Count == 0) Opponent = opp;
            return;
        }
        if (c.Cols == Columns.Enrich) { FinishEnrich(c); return; }
        if (c.Cols == Columns.Light)
        {
            foreach (var (i, row) in c.Out)
            {
                if (!row.TryGetValue("isPlayer", out var ip)) continue;   // índice vazio
                lastValid = Math.Max(lastValid, i);
                Scanned++;
                if ((string)ip != "True") continue;
                Players++;
                if (row.TryGetValue("minutes", out var m) && (double)m > 0)
                {
                    WithMinutes++;
                    // não jogou desde a última leitura, mesmo clube e mesmo salário: as estatísticas são as mesmas
                    if (Rows.TryGetValue(i, out var old) && Same(old, row, "minutes") && Same(old, row, "clubUid") && Same(old, row, "wage") && scanRows != null)
                    { scanRows[i] = old; Reused++; }
                    else
                    {
                        fullQueue.Enqueue(i);
                        if (benchLimit > 0)
                        {
                            var why = old == null ? "novo" : !Same(old, row, "minutes") ? "minutos" : !Same(old, row, "clubUid") ? "clube" : "salário";
                            lock (WallMs) BatchCount["motivo " + why] = BatchCount.GetValueOrDefault("motivo " + why) + 1;
                            if (why != "novo" && Diff.Count < 6) Diff.Add($"{why}: {(old.TryGetValue(why == "minutos" ? "minutes" : why == "clube" ? "clubUid" : "wage", out var ov) ? ov : "-")} → {(row.TryGetValue(why == "minutos" ? "minutes" : why == "clube" ? "clubUid" : "wage", out var nv) ? nv : "-")}");
                        }
                    }
                }
            }
            LastIndex = lastValid;
            Phase = $"procurando jogadores (índice {nextIndex}, {Players} jogadores, {WithMinutes} com minutos)";
            return;
        }
        foreach (var (i, row) in c.Out)
        {
            row["idx"] = i;
            row["enr"] = 1;   // leitura completa já traz clube, liga e contrato atuais
            if (row.TryGetValue("club", out var club) && (string)club == HumanClub) row["mine"] = true;
            (scanRows ?? Rows)[i] = row;
        }
    }

    public readonly List<string> Diff = new();
    static bool Same(Dictionary<string, object> a, Dictionary<string, object> b, string k) =>
        a.TryGetValue(k, out var x) && b.TryGetValue(k, out var y) && x is double dx && y is double dy && Math.Abs(dx - dy) < 0.01;

    public void Cleanup()
    {
        if (current == null || fm == null) return;
        foreach (var p in current.Paths) fm.Unbind(p);
        if (current.Indexes != null) foreach (var i in current.Indexes) fm.Remove(current.N(i));
        current = null;
    }
}
