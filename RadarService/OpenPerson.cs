using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using Il2CppInterop.Runtime;

namespace RadarFM;

// Abre a ficha de um jogador dentro do FM, com a mesma tela e o mesmo parâmetro que o jogo usa quando se clica no
// nome de alguém num texto. Só mostra a tela: não muda nada no save. Roda na thread do jogo.
public static class OpenPerson
{
    const string Node = "ropen";
    static volatile string request; static volatile string result;
    static readonly object gate = new(); static readonly Stopwatch sw = new();
    // código -> índice de quem veio pelas listas de time (elenco, base e adversário não têm índice na página)
    public static readonly System.Collections.Concurrent.ConcurrentDictionary<string, int> Known = new();
    static int idx; static string uid = ""; static bool busy;
    static FM.UI.EmbeddedDataHandler.PersonReferenceClickedHandler how;

    // pedido "índice.uid"; devolve "" quando abriu, ou o motivo
    public static string Run(string ask)
    {
        lock (gate)
        {
            result = null; request = ask;
            for (int i = 0; i < 80 && result == null; i++) Thread.Sleep(50);
            request = null; return result ?? "o FM não respondeu";
        }
    }

    public static void Tick(Fm fm, bool live)
    {
        var rq = request;
        if (rq != null && !busy)
        {
            request = null; var p = rq.Split('.');
            if (p.Length != 2 || !int.TryParse(p[0], out idx) || idx > 0xFFFFFF || !long.TryParse(p[1], out _)) { result = "pedido inválido"; return; }
            if (Known.TryGetValue(p[1], out var kn)) idx = kn;
            else if (idx < 0) { result = "o Radar ainda está lendo o elenco"; return; }
            if (live) { result = "há uma partida em andamento"; return; }
            uid = p[1]; busy = true; sw.Restart();
            fm.Set(Node, fm.Person(idx)); fm.Bind(Node + ".UniqueId");
            return;
        }
        if (!busy || sw.ElapsedMilliseconds < 60) return;
        // confere se o índice ainda é dessa pessoa antes de abrir
        var got = fm.Text(Node + ".UniqueId");
        if (got == "" && sw.ElapsedMilliseconds < 2500) return;
        try { result = got != uid ? "jogador não encontrado neste save" : Open(fm) ? "" : "o FM ainda não carregou essa tela"; }
        catch (Exception e) { result = "o FM recusou: " + (e.InnerException ?? e).Message; }
        fm.Unbind(Node + ".UniqueId"); fm.Remove(Node); busy = false;
    }

    static bool Open(Fm fm)
    {
        if (how == null || how.WasCollected)
            foreach (var o in UnityEngine.Resources.FindObjectsOfTypeAll(Il2CppType.Of<FM.UI.EmbeddedDataHandler>())) { var h = o.TryCast<FM.UI.EmbeddedDataHandler>()?.m_personReferenceClickedHandler; if (h?.m_playerPanelRef != null) how = h; }
        var pm = SI.Bindable.PanelManager.Instance;
        if (how?.m_playerPanelRef == null || pm == null || string.IsNullOrEmpty(how.m_playerParamName)) return false;
        pm.Open(how.m_playerPanelRef, how.m_playerParamName, fm.Person(idx), null, null, SI.Bindable.RebindMethod.None);
        Front(); return true;
    }

    // Traz o FM para a frente. O Windows só deixa quem está em primeiro plano trocar de janela (senão pisca o ícone),
    // então o pedido é feito em nome da janela atual, numa thread à parte, para nunca segurar a do jogo.
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    static IntPtr win;
    static IntPtr Window()
    {
        // a janela do jogo, não a do console do BepInEx
        if (win == IntPtr.Zero) win = FindWindowEx(IntPtr.Zero, IntPtr.Zero, "UnityWndClass", null);
        for (var h = win; h != IntPtr.Zero; h = FindWindowEx(IntPtr.Zero, h, "UnityWndClass", null)) { GetWindowThreadProcessId(h, out var pid); if (pid == (uint)Environment.ProcessId) return win = h; }
        return win = IntPtr.Zero;
    }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string name);
    static void Front() => new Thread(() =>
    {
        try
        {
            var h = Window(); if (h == IntPtr.Zero) return;
            if (IsIconic(h)) ShowWindowAsync(h, 9);
            var f = GetForegroundWindow(); if (f == h) return;
            uint me = GetCurrentThreadId(), other = f == IntPtr.Zero ? 0 : GetWindowThreadProcessId(f, out _);
            bool on = other != 0 && other != me && AttachThreadInput(me, other, true);
            try { BringWindowToTop(h); SetForegroundWindow(h); } finally { if (on) AttachThreadInput(me, other, false); }
        }
        catch { }
    }) { IsBackground = true }.Start();
}
