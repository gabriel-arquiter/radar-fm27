using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;

namespace RadarFM;

// Ficha financeira do clube na memória do FM (classe CLUB_FINANCE do próprio jogo).
// Achar: a tabela de fichas é um bloco contínuo; o Radar amostra a memória, encontra o bloco e escolhe a ficha cujos
// quatro números (saldo, verba, teto e gasto da folha) são iguais aos que o FM mostra na tela. Uma só pode servir.
// Ler e gravar passam por ReadProcessMemory/WriteProcessMemory: endereço ruim devolve erro em vez de derrubar o jogo.
// Sem dependência do BepInEx, para poder ser testado de fora do jogo.
public sealed class FinMem
{
    [StructLayout(LayoutKind.Sequential)] struct MBI { public ulong Base, AllocBase; public uint AP, p1; public ulong Size; public uint State, Prot, Type, p2; }
    [DllImport("kernel32")] static extern nint OpenProcess(uint a, bool i, int pid);
    [DllImport("kernel32")] static extern nint VirtualQueryEx(nint h, ulong a, out MBI m, nint n);
    [DllImport("kernel32")] static extern bool ReadProcessMemory(nint h, ulong a, byte[] b, nint n, out nint g);
    [DllImport("kernel32")] static extern bool WriteProcessMemory(nint h, ulong a, byte[] b, nint n, out nint g);
    [DllImport("psapi", CharSet = CharSet.Unicode)] static extern uint GetMappedFileNameW(nint h, ulong a, StringBuilder s, uint n);

    const string Cls = ".?AVCLUB_FINANCE@db@@";
    const int Size = 0x8b8, OBal = 0xc, OTra = 0x7c4, OWag = 0x808, OSpe = 0x814, OHist = 0x40, HistMax = 60;
    readonly nint h; ulong vt; int[] known; public bool Wrote => known != null; public ulong Addr { get; private set; } public string Why { get; private set; } = "";
    public FinMem(int pid, bool write = false) { h = OpenProcess(write ? 0x0438u : 0x0410u, false, pid); }

    byte[] Rd(ulong a, int n) { var b = new byte[n]; return ReadProcessMemory(h, a, b, n, out var g) && g == n ? b : null; }
    static int I(byte[] b, int o) => BitConverter.ToInt32(b, o);

    // posição da tabela virtual da classe, lida do arquivo do jogo (vale para qualquer versão que mantenha o nome)
    // o arquivo tem 400 MB: fica mapeado (o Windows descarta as páginas quando precisa) e o resultado é guardado por versão
    public static string CacheFile = "";
    static unsafe ulong VtRva(string dll)
    {
        var fi = new FileInfo(dll); var sig = $"{fi.Length} {fi.LastWriteTimeUtc.Ticks} ";
        try { if (CacheFile != "" && File.Exists(CacheFile)) { var c = File.ReadAllText(CacheFile); if (c.StartsWith(sig) && ulong.TryParse(c.Substring(sig.Length), out var r) && r > 0) return r; } } catch { }
        ulong rva; using var mm = System.IO.MemoryMappedFiles.MemoryMappedFile.CreateFromFile(dll, FileMode.Open, null, 0, System.IO.MemoryMappedFiles.MemoryMappedFileAccess.Read); using var view = mm.CreateViewAccessor(0, 0, System.IO.MemoryMappedFiles.MemoryMappedFileAccess.Read);
        byte* ptr = null; view.SafeMemoryMappedViewHandle.AcquirePointer(ref ptr); try { rva = Scan(new ReadOnlySpan<byte>(ptr, checked((int)fi.Length))); } finally { view.SafeMemoryMappedViewHandle.ReleasePointer(); }
        try { if (rva > 0 && CacheFile != "") File.WriteAllText(CacheFile, sig + rva); } catch { }
        return rva;
    }
    static ulong Scan(ReadOnlySpan<byte> b)
    {
        static uint U(ReadOnlySpan<byte> x, int o) => MemoryMarshal.Read<uint>(x.Slice(o));
        int pe = (int)U(b, 0x3c), n = MemoryMarshal.Read<ushort>(b.Slice(pe + 6)), o = pe + 24 + MemoryMarshal.Read<ushort>(b.Slice(pe + 20)); var ib = MemoryMarshal.Read<ulong>(b.Slice(pe + 48));
        var S = new (uint va, uint sz, uint raw)[n]; for (int i = 0; i < n; i++) S[i] = (U(b, o + 40 * i + 12), U(b, o + 40 * i + 16), U(b, o + 40 * i + 20));
        int at = b.IndexOf(Encoding.ASCII.GetBytes(Cls + "\0")); if (at < 0) return 0;
        uint td = 0; foreach (var s in S) if (at >= s.raw && at < s.raw + s.sz) td = (uint)(at - s.raw + s.va - 16);
        var cols = new List<ulong>();
        foreach (var s in S) { var w = MemoryMarshal.Cast<byte, uint>(b.Slice((int)s.raw, (int)(s.sz & ~3u))); for (int i = 0; i + 5 < w.Length; i++) if (w[i + 3] == td && w[i] == 1 && w[i + 1] == 0 && w[i + 5] == s.va + 4u * (uint)i) cols.Add(ib + s.va + 4u * (uint)i); }
        foreach (var s in S) { var q = MemoryMarshal.Cast<byte, ulong>(b.Slice((int)s.raw, (int)(s.sz & ~7u))); foreach (var c in cols) { int i = q.IndexOf(c); if (i >= 0) return s.va + 8ul * (ulong)i + 8; } }
        return 0;
    }
    IEnumerable<MBI> Regions() { ulong a = 0; while (a < 0x7FFFFFFFFFFF && VirtualQueryEx(h, a, out var m, Marshal.SizeOf<MBI>()) != 0) { if (m.State == 0x1000) yield return m; a = m.Base + m.Size; } }

    bool Mod(string dll)
    {
        if (vt != 0) return true; var s = new StringBuilder(600); ulong last = 1, bs = 0;
        foreach (var m in Regions()) { if (m.Type != 0x1000000 || m.AllocBase == last) continue; last = m.AllocBase; if (GetMappedFileNameW(h, m.AllocBase, s, 600) > 0 && s.ToString().EndsWith("game_plugin.dll", StringComparison.OrdinalIgnoreCase)) { bs = m.AllocBase; break; } }
        if (bs == 0) { Why = "não encontrei o motor do FM na memória"; return false; }
        var r = VtRva(dll); if (r == 0) { Why = "esta versão do FM mudou a ficha financeira"; return false; }
        vt = bs + r; return true;
    }
    bool Is(byte[] b, int o, int[] v) => BitConverter.ToUInt64(b, o) == vt && I(b, o + OBal) == v[0] && I(b, o + OTra) == v[1] && I(b, o + OWag) == v[2] && I(b, o + OSpe) == v[3];

    // depois de uma gravação, a tela do FM continua um tempo com o número antigo: cada campo pode bater com a tela ou com o que o Radar gravou
    bool Same(int[] v) { var n = Now(); if (n == null) return false; for (int i = 0; i < 4; i++) if (n[i] != v[i] && (known == null || n[i] != known[i])) return false; if (known != null && n.SequenceEqual(v)) known = null; return true; }
    // v = saldo, verba de transferências, teto semanal da folha, gasto semanal da folha (libras, como o FM guarda)
    public bool Find(string dll, int[] v, int seconds = 100)
    {
        Why = ""; var sw = Stopwatch.StartNew(); if (h == 0) { Why = "sem acesso à memória do FM"; return false; }
        if (!Mod(dll)) return false; if (Addr != 0) { if (Same(v)) return true; Addr = 0; known = null; }
        if (v[2] == 0 && v[3] == 0 && v[1] == 0) { Why = "o clube não tem verba nem folha para reconhecer a ficha"; return false; }
        var seen = new List<(ulong a, ulong b)>(); var hits = new List<ulong>(); var R = Regions().Where(m => m.Type == 0x20000 && (m.Prot & 0xFF) == 4 && (m.Prot & 0x100) == 0).ToList();
        foreach (var step in new[] { 1ul << 20, 1ul << 17 })
        {
            foreach (var m in R.Where(m => m.Size >= (step == 1ul << 20 ? 1ul << 20 : 1ul << 16)).OrderByDescending(m => m.Size))
                for (ulong o = 0; o + 8192 <= m.Size; o += step)
                {
                    if (sw.Elapsed.TotalSeconds > seconds) { Why = "a busca demorou demais"; return false; }
                    var p = m.Base + o; if (seen.Any(s => p >= s.a && p < s.b)) continue; var b = Rd(p, 8192); if (b == null) continue;
                    var q = MemoryMarshal.Cast<byte, ulong>(b); int k = q.IndexOf(vt); if (k < 0) continue;
                    // achou uma ficha: percorre as vizinhas para trás e para a frente
                    ulong f = p + 8ul * (ulong)k, lo = f, hi = f;
                    for (ulong a = f; ; a -= Size) { var c = Rd(a, Size); if (c == null || BitConverter.ToUInt64(c, 0) != vt) break; lo = a; if (Is(c, 0, v)) hits.Add(a); }
                    for (ulong a = f + Size; ; a += Size) { var c = Rd(a, Size); if (c == null || BitConverter.ToUInt64(c, 0) != vt) break; hi = a; if (Is(c, 0, v)) hits.Add(a); }
                    seen.Add((lo, hi + Size)); if (hits.Count > 0) goto done;
                }
        }
    done:
        if (hits.Count == 1) { Addr = hits[0]; return true; }
        Why = hits.Count == 0 ? "não achei a ficha do seu clube" : "mais de um clube com os mesmos números"; return false;
    }

    // saldo, resultado, entradas e saídas de cada mês fechado, do mais antigo ao mais novo
    public List<int[]> History()
    {
        var L = new List<int[]>(); var b = Addr == 0 ? null : Rd(Addr, Size); if (b == null || BitConverter.ToUInt64(b, 0) != vt) return L;
        for (int i = 0; i < HistMax; i++) { var p = BitConverter.ToUInt64(b, OHist + 8 * i); if (p == 0) break; var e = Rd(p, 48); if (e == null || Math.Abs((long)I(e, 40) - I(e, 44) - I(e, 32)) > 1) break; L.Add(new[] { I(e, 0), I(e, 32), I(e, 40), I(e, 44) }); }
        return L;
    }
    public int[] Now() { var b = Addr == 0 ? null : Rd(Addr, Size); return b == null || BitConverter.ToUInt64(b, 0) != vt ? null : new[] { I(b, OBal), I(b, OTra), I(b, OWag), I(b, OSpe) }; }
    // grava um dos três campos, só se o valor antigo ainda for o esperado, e lê de novo
    public string Write(string key, int was, int now)
    {
        int o = key == "balance" ? OBal : key == "transfer" ? OTra : key == "wage" ? OWag : -1; if (o < 0) return "campo desconhecido"; if (key != "balance" && now < 0 || Math.Abs((long)now) > 2_000_000_000) return "valor fora do limite";
        var n = Now(); if (n == null) return "a ficha do clube mudou de lugar"; int cur = key == "balance" ? n[0] : key == "transfer" ? n[1] : n[2]; if (cur != was) return $"o valor no FM mudou para {cur}"; if (key == "wage" && now < n[3]) return "o teto ficaria abaixo dos salários atuais";
        if (!WriteProcessMemory(h, Addr + (ulong)o, BitConverter.GetBytes(now), 4, out var g) || g != 4) return "o Windows não deixou gravar";
        n = Now(); if (n != null) known = n; return n != null && (key == "balance" ? n[0] : key == "transfer" ? n[1] : n[2]) == now ? "" : "gravei, mas a conferência não bateu";
    }
}
