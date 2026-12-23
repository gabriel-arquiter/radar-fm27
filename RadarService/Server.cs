using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Threading;

namespace RadarFM;

// Servidor HTTP mínimo, só em 127.0.0.1 (ninguém de fora do PC acessa).
// Roda numa thread própria; nunca chama o jogo diretamente, só lê o estado do Engine.
public class Server
{
    public const int Port = 8765;
    readonly Engine engine;
    readonly string webRoot;
    TcpListener listener;
    Thread thread;
    public volatile bool StopRequested;

    public Server(Engine engine, string webRoot, bool dev = false) { this.engine = engine; this.webRoot = webRoot; Dev = dev; Graphics = FindGraphics(); }

    // Modo de desenvolvimento (BepInEx\radar-dev-web.txt): libera as rotas de diagnóstico (_probe, _set, _spy...).
    // Na instalação normal elas não existem: _set escreve no jogo e _spy instala ganchos.
    public readonly bool Dev;

    // Segurança: o servidor só atende quem fala com ele como 127.0.0.1/localhost (contra DNS rebinding) e
    // a API só responde à própria página do Radar. Outro site aberto no navegador não lê o save nem aciona nada;
    // ele só consegue saber se o Radar está no ar (/api/ping), que a tela de espera do app usa.
    static string Header(string head, string name)
    {
        foreach (var line in head.Split("\r\n"))
            if (line.StartsWith(name + ":", StringComparison.OrdinalIgnoreCase)) return line.Substring(name.Length + 1).Trim();
        return null;
    }
    static bool LocalHost(string host) => host == $"127.0.0.1:{Port}" || host == $"localhost:{Port}" || host == "127.0.0.1" || host == "localhost";
    static bool SameOrigin(string head)
    {
        var origin = Header(head, "Origin");
        if (origin != null && origin != $"http://127.0.0.1:{Port}" && origin != $"http://localhost:{Port}") return false;
        var site = Header(head, "Sec-Fetch-Site");
        return site == null || site == "same-origin" || site == "none";
    }

    // Pasta "graphics" do FM: a pasta de dados do usuário (pode ter sido movida) ou a padrão em Documentos.
    public readonly string Graphics;
    static string FindGraphics()
    {
        var docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
        var cands = new List<string> { Environment.GetEnvironmentVariable("RADAR_FM_GRAPHICS") ?? "" };
        foreach (var d in DriveInfo.GetDrives())
            try { if (d.IsReady && d.DriveType == DriveType.Fixed) cands.AddRange(Directory.GetDirectories(d.RootDirectory.FullName, "Football Manager 27*").Select(x => Path.Combine(x, "graphics"))); } catch { }
        cands.Add(Path.Combine(docs, "Sports Interactive", "Football Manager 27", "graphics"));
        cands.Add(Path.Combine(docs, "Sports Interactive", "Football Manager 2027", "graphics"));
        return cands.FirstOrDefault(c => c != "" && (Directory.Exists(Path.Combine(c, "facepack")) || Directory.Exists(Path.Combine(c, "logos"))));
    }

    // pastas onde o FM guarda os saves: ao lado dos gráficos, em Documentos e nas pastas de dados movidas para outro disco
    IEnumerable<string> GamesDirs()
    {
        var L = new List<string>(); if (!string.IsNullOrEmpty(Graphics)) L.Add(Path.Combine(Path.GetDirectoryName(Graphics.TrimEnd('\\', '/')), "games"));
        foreach (var n in new[] { "Football Manager 27", "Football Manager 2027" }) L.Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Sports Interactive", n, "games"));
        foreach (var d in DriveInfo.GetDrives()) try { if (d.IsReady && d.DriveType == DriveType.Fixed) L.AddRange(Directory.GetDirectories(d.RootDirectory.FullName, "Football Manager 27*").Select(x => Path.Combine(x, "games"))); } catch { }
        return L.Distinct(StringComparer.OrdinalIgnoreCase);
    }

    public void Start()
    {
        listener = new TcpListener(IPAddress.Loopback, Port);
        listener.Start();
        thread = new Thread(Loop) { IsBackground = true, Name = "RadarFM.Server" };
        thread.Start();
        try { Hotkey.Start(() => StopRequested); } catch { }
        try { AutoOpen.Start(() => StopRequested); } catch { }
    }

    public void Stop()
    {
        StopRequested = true;
        try { listener?.Stop(); } catch { }
    }

    void Loop()
    {
        while (!StopRequested)
        {
            TcpClient client;
            try { client = listener.AcceptTcpClient(); } catch { break; }
            ThreadPool.QueueUserWorkItem(_ => Handle(client));
        }
    }

    void Handle(TcpClient client)
    {
        using (client)
        {
            try
            {
                var stream = client.GetStream();
                stream.ReadTimeout = 5000;
                var head = ReadHead(stream, out var extra);
                if (head == null) return;
                var first = head.Split("\r\n")[0].Split(' ');
                if (first.Length < 2) return;
                var url = Uri.UnescapeDataString(first[1].Split('?')[0]);
                (string, string, byte[]) res;
                bool open = false;   // resposta que qualquer origem pode ler (só o "está no ar")
                if (!LocalHost(Header(head, "Host") ?? "")) res = ("403 Forbidden", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("host não permitido"));
                else if (url.StartsWith("/api/") && !SameOrigin(head))
                {
                    open = true;
                    res = url == "/api/ping" || url == "/api/status"
                        ? Json(new { ok = true, phase = engine.Phase })   // sem nada do save
                        : ("403 Forbidden", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("origem não permitida"));
                }
                // ação que mexe no jogo: só da própria página (cabeçalho que outro site não consegue mandar sem permissão)
                else if ((url.StartsWith("/api/train/apply/") || url == "/api/train/read" || url == "/api/train/stop" || url.StartsWith("/api/train/indiv/") || url.StartsWith("/api/fm/open/") || url.StartsWith("/api/claim/") || url == "/api/tactic/read" || url == "/api/finance/read" || url.StartsWith("/api/finance/write/") || (url.StartsWith("/api/visual/") && url != "/api/visual/list" && !url.StartsWith("/api/visual/base/"))) && Header(head, "X-Radar") != "1") res = ("403 Forbidden", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("não permitido"));
                else if (url == "/api/visual/list") res = Json(Visual.List(Graphics));
                else if (url.StartsWith("/api/visual/base/") && long.TryParse(url.Substring(17), out var kitClub)) res = Json(Visual.Base(Graphics, kitClub));
                else if (url.StartsWith("/api/visual/")) res = VisualPost(first[0], url, head, stream, extra);
                else if (url.StartsWith("/api/kv/")) res = Kv(first[1], head);
                // aviso da partida na tela do FM: /api/overlay/<tom>/<título>/<texto> (só da própria página)
                else if (url.StartsWith("/api/overlay/")) res = Overlay(first[1], head);
                else res = Route(url);
                var (status, type, body) = res;
                // Comprime respostas grandes (a lista de jogadores tem ~30 MB em JSON).
                string enc = "";
                if (body.Length > 64 * 1024 && head.IndexOf("gzip", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    body = url == "/api/players" ? PlayersGz(body) : Gzip(body);
                    enc = "Content-Encoding: gzip\r\n";
                }
                var cache = url.StartsWith("/img/") ? "Cache-Control: max-age=604800\r\n" : "Cache-Control: no-store\r\n";
                var header = $"HTTP/1.1 {status}\r\nContent-Type: {type}\r\nContent-Length: {body.Length}\r\n{enc}" +
                             cache + (open ? "Access-Control-Allow-Origin: *\r\n" : "") + "X-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
                var hb = Encoding.ASCII.GetBytes(header);
                stream.Write(hb, 0, hb.Length);
                stream.Write(body, 0, body.Length);
            }
            catch { }
        }
    }

    // /api/kv/<ns>                     → o dicionário inteiro desse espaço
    // /api/kv/<ns>/set/<chave>/<valor>  → grava (chave e valor codificados em separado; valor vazio apaga). Só da própria página.
    (string, string, byte[]) Kv(string target, string head)
    {
        var parts = target.Split('?')[0].Split('/');   // "", "api", "kv", ns, ["set", chave, valor]
        var bad = ("400 Bad Request", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("pedido inválido"));
        if (parts.Length < 4 || !Notes.ValidNs(parts[3])) return bad;
        string club = engine.HumanClub, mgr = engine.HumanName;
        if (parts.Length == 4) return ("200 OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(Notes.Get(club, mgr, parts[3])));
        if (parts.Length != 7 || parts[4] != "set") return bad;
        if (Header(head, "X-Radar") != "1") return ("403 Forbidden", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("não permitido"));
        bool ok = Notes.Set(club, mgr, parts[3], Uri.UnescapeDataString(parts[5]), Uri.UnescapeDataString(parts[6]));
        return ok ? Json(new { ok = true }) : bad;
    }

    string ImageFile(string kind, long id) => Graphics == null ? null
        : kind == "face" ? Path.Combine(Graphics, "facepack", id + ".png")
        : kind == "club" ? Path.Combine(Graphics, "logos", "Clubs", "Normal", id + "_club.png")
        : kind.StartsWith("kit_") ? Visual.RealFile(id, kind.Substring(4)) : null;

    (string, string, byte[]) Overlay(string target, string head)
    {
        if (Header(head, "X-Radar") != "1") return ("403 Forbidden", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("não permitido"));
        var parts = target.Split('?')[0].Split('/');   // "", "api", "overlay", tom, título, texto e, opcional, canto.som.imagem.uid (ex.: tr.1.club.311971)
        if (parts.Length != 6 && parts.Length != 7) return ("400 Bad Request", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("pedido inválido"));
        string Cut(string x, int n) { x = Uri.UnescapeDataString(x); return x.Length > n ? x.Substring(0, n) : x; }
        var tone = parts[3] is "good" or "info" ? parts[3] : "bad";
        var o = (parts.Length == 7 ? parts[6] : "tr.0").Split('.');
        var pos = o[0] is "tl" or "br" or "bl" ? o[0] : "tr";
        var img = o.Length == 4 && long.TryParse(o[3], out var id) ? ImageFile(o[2], id) : null;
        bool ok = RadarOverlay.Show(tone, Cut(parts[4], 80), Cut(parts[5], 180), pos, img, o.Length > 1 && o[1] == "1");
        return Json(new { ok, state = RadarOverlay.State });
    }

    // /api/visual/<kit|tex|face>/<uid>/<tipo> com a imagem PNG no corpo; /api/visual/del/<espécie>/<uid>/<tipo>
    (string, string, byte[]) VisualPost(string method, string url, string head, NetworkStream s, byte[] extra)
    {
        var bad = ("400 Bad Request", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("pedido inválido"));
        var p = url.Split('/');   // "", "api", "visual", ...
        if (method != "POST") return bad;
        try
        {
            string why;
            if (p.Length == 7 && p[3] == "del") why = Visual.Delete(Graphics, p[4], p[5], p[6]);
            else if (p.Length == 6 && int.TryParse(Header(head, "Content-Length"), out var n) && n > 0 && n <= 6 * 1024 * 1024 && extra.Length <= n)
            {
                var body = new byte[n]; Array.Copy(extra, body, extra.Length); int at = extra.Length;
                while (at < n) { int r = s.Read(body, at, n - at); if (r <= 0) break; at += r; }
                why = at < n ? "a imagem não chegou inteira" : Visual.Save(Graphics, p[3], p[4], p[5], body);
            }
            else return bad;
            return Json(new { ok = why == "", error = why });
        }
        catch (Exception e) { return Json(new { ok = false, error = e.Message }); }
    }

    static string ReadHead(NetworkStream s, out byte[] extra)
    {
        extra = Array.Empty<byte>();
        var buf = new byte[8192]; int n = 0;
        while (n < buf.Length)
        {
            int r = s.Read(buf, n, buf.Length - n);
            if (r <= 0) break;
            n += r;
            var str = Encoding.ASCII.GetString(buf, 0, n);
            int end = str.IndexOf("\r\n\r\n", StringComparison.Ordinal);
            if (end >= 0) { extra = buf.AsSpan(end + 4, n - end - 4).ToArray(); return str.Substring(0, end + 4); }
        }
        return n > 0 ? Encoding.ASCII.GetString(buf, 0, n) : null;
    }

    static byte[] Gzip(byte[] data)
    {
        using var ms = new MemoryStream();
        using (var gz = new System.IO.Compression.GZipStream(ms, System.IO.Compression.CompressionLevel.Fastest)) gz.Write(data, 0, data.Length);
        return ms.ToArray();
    }

    // A lista de jogadores (~38 MB) só muda quando a base é relida: o JSON e a versão comprimida ficam prontos
    // e são refeitos uma vez por versão da base, em segundo plano, assim que ela muda (a página não espera).
    readonly object playersLock = new();
    string playersKey; byte[] playersRaw, playersGz;
    string PlayersKey() => $"{engine.Rows.Count}|{engine.LastScanEnd}|{engine.Rev}";
    void BuildPlayers()
    {
        lock (playersLock)
        {
            var key = PlayersKey();
            if (key == playersKey && playersRaw != null) return;
            var rows = engine.Rows.Values.ToList();
            var cols = Columns.Full.Select(c => c.Key).Concat(new[] { "idx", "mine" }).Distinct().ToArray();
            var raw = JsonSerializer.SerializeToUtf8Bytes(new { cols, rows = rows.Select(r => cols.Select(k => r.TryGetValue(k, out var v) ? v : null).ToArray()) });
            var gz = Gzip(raw);
            playersRaw = raw; playersGz = gz; playersKey = key;
        }
    }
    byte[] PlayersRaw() { BuildPlayers(); return playersRaw; }
    byte[] PlayersGz(byte[] raw) { BuildPlayers(); return playersGz; }
    volatile bool warming;
    void WarmPlayers()
    {
        if (warming || engine.Rows.Count == 0 || PlayersKey() == playersKey) return;
        warming = true;
        ThreadPool.QueueUserWorkItem(_ => { try { BuildPlayers(); } catch { } finally { warming = false; } });
    }

    // Versão da página = arquivo mais recente da pasta web (a página recarrega sozinha quando muda).
    static readonly Dictionary<string, (string who, DateTime until)> claims = new();
    string webv; DateTime webvAt;
    string WebVersion()
    {
        if ((DateTime.Now - webvAt).TotalSeconds < 3 && webv != null) return webv;
        try { webv = Directory.GetFiles(webRoot, "*", SearchOption.AllDirectories).Max(f => File.GetLastWriteTimeUtc(f)).Ticks.ToString(); } catch { webv = ""; }
        webvAt = DateTime.Now;
        return webv;
    }

    (string, string, byte[]) Json(object o) =>
        ("200 OK", "application/json; charset=utf-8", JsonSerializer.SerializeToUtf8Bytes(o));

    (string, string, byte[]) Route(string url)
    {
        switch (url)
        {
            case "/api/status":
                WarmPlayers();
                return Json(new
                {
                    phase = engine.Phase,
                    scanned = engine.Scanned,
                    players = engine.Players,
                    withMinutes = engine.WithMinutes,
                    loaded = engine.Rows.Count,
                    lastIndex = engine.LastIndex,
                    seconds = Math.Round(engine.ScanSeconds, 1),
                    lastScanEnd = engine.LastScanEnd?.ToString("dd/MM HH:mm"),
                    source = engine.Source,
                    next = engine.Next,
                    club = engine.HumanClub,
                    manager = engine.HumanName,
                    gameDate = engine.GameDate,
                    graphics = Graphics != null,
                    rev = engine.Rev, saveRev = engine.SaveRev,
                    squadRev = engine.SquadRev, youthRev = engine.YouthRev, marketDay = engine.MarketDay, overlay = RadarOverlay.State,
                    training = engine.Training,
                    webv = WebVersion(),
                    matchRev = engine.MatchRev,
                    leagueRev = engine.LeagueRev,
                    loanRev = engine.LoanRev, money = engine.Money,
                    tacticRev = TacticRead.Rev,
                    liveRev = engine.Live?.Rev ?? 0,
                    live = engine.Live?.Result is { } lr && lr.TryGetValue("live", out var lvv) && lvv is true,
                    debug = engine.Debug,
                    note = engine.Note,
                });
            case "/api/players":
                return ("200 OK", "application/json; charset=utf-8", PlayersRaw());
            case "/api/matches":
                return ("200 OK", "application/json; charset=utf-8", Matches.Json(engine.HumanClub, engine.HumanName));
            case "/api/league":
                return Json(engine.League);
            case "/api/history":
                return ("200 OK", "application/json; charset=utf-8", History.Json(engine.HumanClub, engine.HumanName));
            case "/api/squad":
                return Json(engine.Squad);
            case "/api/youth":
                return Json(new { rev = engine.YouthRev, note = engine.YouthNote, players = engine.Youth });
            case "/api/opponent":
                return Json(new { next = engine.Next, players = engine.Opponent });
            case "/api/scan":
                engine.ScanRequested = true;
                return Json(new { ok = true });
            case "/api/enrich":
                engine.EnrichRequested = true;
                return Json(new { ok = true });
            case "/api/squad/refresh":
                engine.SquadRequested = true;
                return Json(new { ok = true });
            case "/api/ping":
                return Json(new { ok = true, phase = engine.Phase });
        }
        if (url == "/api/train/read") { if (engine.Live?.Result is { } tl && tl.TryGetValue("live", out var tlv) && tlv is true) return Json(new { ok = false, error = "há uma partida em andamento" }); if (TrainApply.Busy || IndivTrain.State == "lendo") return Json(new { ok = false, error = "já está aplicando" }); TrainApply.ReadRequested = true; return Json(new { ok = true }); }
        if (url == "/api/train/stop") { TrainApply.StopRequested = true; return Json(new { ok = true }); }
        if (url == "/api/train/indiv") return Json(IndivTrain.Status());
        if (url == "/api/train/indiv/read" || url.StartsWith("/api/train/indiv/apply/"))
        {
            if (TrainApply.Busy || IndivTrain.State == "lendo" || TacticRead.State == "lendo") return Json(new { ok = false, error = "o Radar já está usando a tela do FM" });
            if (engine.Live?.Result is { } il && il.TryGetValue("live", out var ilv) && ilv is true) return Json(new { ok = false, error = "há uma partida em andamento" });
            IndivTrain.Request = url.EndsWith("/indiv/read") ? "ler" : url.Substring(23);
            return Json(new { ok = true });
        }
        if (url.StartsWith("/api/hotkey/") && long.TryParse(url.Substring(12), out var hk)) { var h = Hotkey.Wait(hk, () => StopRequested); return Json(new { h.n, h.hit }); }
        if (url.StartsWith("/api/claim/"))
        {
            // /api/claim/<chave>/<segundos>/<quem>: várias telas do Radar abertas ao mesmo tempo, só a primeira leva (quem já tem, renova)
            var cp = url.Substring(11).Split('/');
            if (cp.Length != 3 || !int.TryParse(cp[1], out var cs) || cs < 1 || cs > 3600) return Json(new { first = true });
            lock (claims)
            {
                var now = DateTime.UtcNow; foreach (var k in claims.Where(c => c.Value.until < now).Select(c => c.Key).ToList()) claims.Remove(k);
                bool first = !claims.TryGetValue(cp[0], out var cur) || cur.who == cp[2];
                if (first && claims.Count < 500) claims[cp[0]] = (cp[2], now.AddSeconds(cs));
                return Json(new { first });
            }
        }
        if (url.StartsWith("/api/fm/open/")) { var why = OpenPerson.Run(url.Substring(13)); return Json(new { ok = why == "", error = why }); }
        if (url == "/api/train/status") return Json(TrainApply.Status());
        if (url == "/api/live") { var lv = engine.Live?.Result; return lv != null ? Json(lv) : Json(new { live = false }); }
        // empréstimos: /api/loans = o que já foi checado; /api/loans/check/<idx,idx,...> = checa no FM (só leitura, até 400 por pedido)
        if (url == "/api/loans") return Json(new { rev = engine.LoanRev, pending = engine.LoanPending, money = engine.Money, rows = engine.Loans.Values.ToList() });
        if (url.StartsWith("/api/loans/check/"))
        {
            var ids = url.Substring(17).Split(',').Select(x => int.TryParse(x, out var n) ? n : -1).Where(n => n > 0 && n < 0x1000000).Distinct().Take(400).ToList();
            for (int k = 0; k < ids.Count; k += 100) { var part = ids.Skip(k).Take(100).ToList(); engine.LoanQueue.Enqueue(part); engine.LoanPending += part.Count; }
            return Json(new { ok = true, queued = ids.Count });
        }
        // finanças: /api/finance = última leitura (do disco, com o FM fechado); /api/finance/read = lê agora, só leitura, a pedido da página
        if (url == "/api/finance") return ("200 OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(Finance.Json(engine.HumanClub, engine.HumanName)));
        if (url == "/api/finance/read") { Finance.Requested = true; return Json(new { ok = true }); }
        // grava saldo, verba ou teto: /api/finance/write/<balance|transfer|wage>/<valor atual>/<valor novo>, em libras
        if (url.StartsWith("/api/finance/write/")) { var w = url.Substring(19).Split('/'); return w.Length == 3 && int.TryParse(w[1], out var was) && int.TryParse(w[2], out var now) ? Json(Finance.Write(w[0], was, now, GamesDirs())) : Json(new { ok = false, error = "pedido inválido" }); }
        if (url == "/api/tactic") return Json(TacticRead.Get(engine.HumanClub, engine.HumanName));
        if (url == "/api/tactic/read") { if (TacticRead.State != "lendo") TacticRead.Requested = true; return Json(new { ok = true }); }
        if (url.StartsWith("/api/train/apply/"))
        {
            if (TrainApply.Busy || IndivTrain.State == "lendo") return Json(new { ok = false, error = "já está aplicando" });
            if (engine.Live?.Result is { } al && al.TryGetValue("live", out var alv) && alv is true) return Json(new { ok = false, error = "há uma partida em andamento" });
            TrainApply.Request = url.Substring(17);
            return Json(new { ok = true });
        }
        if (url.StartsWith("/api/_") && !Dev) return ("404 Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("não encontrado"));
        if (url == "/api/_stop") { Stop(); return Json(new { ok = true }); }
        if (url == "/api/_overlay") return Json(new { diag = RadarOverlay.Diag, autoOpen = AutoOpen.Last });
        if (url == "/api/_finder") return Json(new { info = engine.FinderInfo });
        if (url == "/api/_probe") return Json(engine.ProbeResults);
        if (url == "/api/_perf") return Json(new { perf = engine.Perf(), bench = engine.BenchResult, engine.LightBatch, engine.FullBatch, engine.MinWait, engine.StableNeed, engine.ScanBudgetMs });
        if (url.StartsWith("/api/_bench/") && int.TryParse(url.Substring(12), out var bn)) { engine.BenchResult = ""; engine.BenchRequested = bn; return Json(new { ok = true }); }
        if (url.StartsWith("/api/_tune/"))
        {
            var kv = url.Substring(11).Split('='); if (kv.Length != 2 || !double.TryParse(kv[1], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var tv)) return Json(new { ok = false });
            switch (kv[0]) { case "light": engine.LightBatch = (int)tv; break; case "full": engine.FullBatch = (int)tv; break; case "minwait": engine.MinWait = (int)tv; break; case "stable": engine.StableNeed = (int)tv; break; case "budget": engine.ScanBudgetMs = tv; break; default: return Json(new { ok = false }); }
            return Json(new { ok = true });
        }
        if (url.StartsWith("/api/_set/"))
        {
            var kv = url.Substring(10); var eq = kv.LastIndexOf('=');
            if (eq > 0 && int.TryParse(kv.Substring(eq + 1), out var val)) { engine.SetQueue.Enqueue((kv.Substring(0, eq), val)); return Json(new { ok = true }); }
            return Json(new { ok = false });
        }
        // /api/_dig/<caminho>|<passo,passo,...>|<nó>: passo = chave do dicionário ou índice da lista
        if (url.StartsWith("/api/_ui/")) { engine.UiScanResult = ""; engine.UiScanRequested = url.Substring(9); return Json(new { ok = true }); }
        if (url.StartsWith("/api/_uiclick/") && int.TryParse(url.Substring(14), out var ck)) { engine.UiScanResult = ""; engine.UiClickRequested = ck; return Json(new { ok = true }); }
        if (url.StartsWith("/api/_uiact/")) { engine.UiScanResult = ""; engine.UiActionRequested = url.Substring(12); return Json(new { ok = true }); }
        if (url == "/api/_ui") return ("200 OK", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes(engine.UiScanResult ?? ""));
        if (url.StartsWith("/api/_dig/"))
        {
            var parts = url.Substring(10).Split('|');
            if (parts.Length == 3) { engine.DigQueue.Enqueue((parts[0], parts[1].Split(',', StringSplitOptions.RemoveEmptyEntries).Select(long.Parse).ToArray(), parts[2])); return Json(new { ok = true }); }
            return Json(new { ok = false });
        }
        if (url.StartsWith("/api/_probe/")) { foreach (var p in url.Substring(12).Split('|')) engine.ProbeQueue.Enqueue(p); return Json(new { ok = true }); }
        // Fotos (facepack) e escudos, lidos direto da pasta de gráficos do FM: /img/face/<uid> e /img/club/<uid>
        if (url.StartsWith("/img/"))
        {
            var parts = url.Split('/');
            if (parts.Length == 4 && long.TryParse(parts[3], out var id) && Graphics != null)
            {
                var file = ImageFile(parts[2], id);
                if (file != null && File.Exists(file)) return ("200 OK", "image/png", File.ReadAllBytes(file));
            }
            return ("404 Not Found", "text/plain; charset=utf-8", Array.Empty<byte>());
        }
        // Arquivos da página
        var rel = url == "/" ? "index.html" : url.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
        var full = Path.GetFullPath(Path.Combine(webRoot, rel));
        var root = Path.GetFullPath(webRoot).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        if (!full.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(full))
            return ("404 Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("não encontrado"));
        var ext = Path.GetExtension(full).ToLowerInvariant();
        var type = ext switch
        {
            ".html" => "text/html; charset=utf-8",
            ".js" => "text/javascript; charset=utf-8",
            ".css" => "text/css; charset=utf-8",
            ".svg" => "image/svg+xml",
            ".png" => "image/png",
            ".json" => "application/json; charset=utf-8",
            _ => "application/octet-stream",
        };
        return ("200 OK", type, File.ReadAllBytes(full));
    }
}
