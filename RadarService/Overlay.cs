using System;
using System.IO;
using System.Runtime.InteropServices;
using Il2CppInterop.Runtime;
using UnityEngine;
using UnityEngine.UIElements;

namespace RadarFM;

// Aviso da partida desenhado na própria tela do FM (o balão do Windows fica atrás do jogo em tela cheia).
// Um cartão pequeno num canto, por alguns segundos, feito com a interface do próprio jogo (UI Toolkit), com som do
// Windows. Só o × recebe clique: no resto do cartão o mouse passa para o jogo, e o teclado nunca é tocado.
// Proteção: antes de mostrar fica uma marca em radar-run\aviso-no-fm.txt, trocada por "ok" quando o cartão já está na
// tela. Se o FM fechar nesse meio-tempo, na próxima abertura o aviso fica desligado.
public static class RadarOverlay
{
    const double Secs = 8, In = .28, Out = .35;
    const string BoxName = "radar-fm27-aviso";
    sealed class Msg { public string Tone, Title, Body, Pos, Img; public long At; }
    static volatile Msg next;
    static VisualElement box, bar, close;
    static Texture2D tex;
    static long shownAt, checkedAt, sweepAt;
    static bool failed, proven, swept, left, wasDown;
    static float scale, edge, panelW, panelH;
    public static volatile string State = "pronto", Diag = "";

    static string Mark => Path.Combine(BepInEx.Paths.BepInExRootPath, "radar-run", "aviso-no-fm.txt");
    static string ReadMark() { try { return File.Exists(Mark) ? File.ReadAllText(Mark).Trim() : ""; } catch { return ""; } }
    static void WriteMark(string s) { try { Directory.CreateDirectory(Path.GetDirectoryName(Mark)); File.WriteAllText(Mark, s); } catch { } }

    // chamado uma vez quando o serviço sobe: se a última tentativa travou o FM, desliga
    public static void Boot()
    {
        var m = ReadMark();
        if (m == "criando" || m == "desenhando") { failed = true; State = "desligado: o FM fechou na última tentativa de mostrar o aviso (" + m + ")"; WriteMark("travou-" + m); }
        else if (m.StartsWith("travou")) { failed = true; State = "desligado: o FM fechou numa tentativa anterior de mostrar o aviso"; }
    }

    // thread do servidor: guarda o aviso para o próximo quadro. pos: tr, tl, br ou bl; img: arquivo png (escudo ou foto)
    public static bool Show(string tone, string title, string body, string pos = "tr", string img = null, bool sound = false)
    {
        if (failed) return false;
        next = new Msg { Tone = tone, Title = title, Body = body ?? "", Pos = pos, Img = img, At = DateTime.UtcNow.Ticks };
        if (sound) Chime.Play(tone);
        return true;
    }

    // thread do jogo (a cada passo do motor, até milhares por segundo: sem aviso, sai na primeira linha)
    public static void Tick()
    {
        if (next == null && box == null && swept) return;
        long now = DateTime.UtcNow.Ticks;
        if (!swept) { if (sweepAt == 0) sweepAt = now + 30_000_000; if (now > sweepAt) { swept = true; Sweep(); } if (next == null && box == null) return; }
        try
        {
            var m = next;
            if (m != null)
            {
                next = null;
                if (failed || (now - m.At) / 1e7 > Secs) return;
                Remove(); Sweep();
                if (!proven) WriteMark("criando");
                Build(m);
                shownAt = checkedAt = DateTime.UtcNow.Ticks; GetAsyncKeyState(1); wasDown = true;
                if (!proven) WriteMark("desenhando");
                return;
            }
            if (Clicked()) { Remove(); State = "funcionando"; if (!proven) { proven = true; WriteMark("ok"); } return; }   // sempre: um toque no touchpad dura poucos milésimos
            if (now - checkedAt < 160_000) return;   // 60 vezes por segundo
            checkedAt = now;
            double age = (now - shownAt) / 1e7;
            if (!proven && age > 1) { proven = true; WriteMark("ok"); }
            if (age > Secs) { Remove(); State = "funcionando"; return; }
            Animate(age);
        }
        catch (Exception e) { failed = true; State = "desligado: " + e.GetType().Name + " " + e.Message; WriteMark("erro"); try { Remove(); } catch { } }
    }

    static void Animate(double age)
    {
        float k = age < In ? 1 - Mathf.Pow(1 - (float)(age / In), 3) : age > Secs - Out ? (float)((Secs - age) / Out) : 1;
        box.style.opacity = new StyleFloat(Mathf.Clamp01(k));
        var x = Px(edge - (age < In ? (1 - k) * 60 * scale : 0));
        if (left) box.style.left = x; else box.style.right = x;
        bar.style.width = new StyleLength(new Length(100 * (1 - (float)(age / Secs)), LengthUnit.Percent));
    }

    public static void Cleanup() { next = null; Remove(); }
    static void Remove()
    {
        var b = box; box = bar = close = null; try { b?.RemoveFromHierarchy(); } catch { }
        var t = tex; tex = null; try { if (t != null) UnityEngine.Object.Destroy(t); } catch { }
    }
    // tira da tela cartão esquecido por um serviço anterior (troca de versão com o FM aberto)
    static void Sweep()
    {
        try
        {
            foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>()))
            {
                var t = o.TryCast<UIDocument>()?.rootVisualElement?.panel?.visualTree; if (t == null) continue;
                for (int i = t.childCount - 1; i >= 0; i--) { var c = t[i]; if (c != null && c.name == BoxName) c.RemoveFromHierarchy(); }
            }
        }
        catch { }
    }

    // ---------- clique no × ----------
    // Lido do Windows (posição do mouse e botão), só com o FM em primeiro plano e o cartão na tela.
    [StructLayout(LayoutKind.Sequential)] struct PT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct RC { public int L, T, R, B; }
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out PT p);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool ScreenToClient(IntPtr h, ref PT p);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out RC r);
    static bool Clicked()
    {
        short v = GetAsyncKeyState(1); bool down = (v & 0x8000) != 0, hit = (down && !wasDown) || (!down && !wasDown && (v & 1) != 0); wasDown = down;
        if (!hit) return false;
        var h = GetForegroundWindow(); GetWindowThreadProcessId(h, out var pid); if (pid != (uint)Environment.ProcessId) return false;
        if (!GetCursorPos(out var p) || !ScreenToClient(h, ref p) || !GetClientRect(h, out var r) || r.R <= 0 || r.B <= 0) return false;
        float x = p.X * panelW / r.R, y = p.Y * panelH / r.B, pad = 4 * scale; var c = close.worldBound;
        return x >= c.x - pad && x <= c.x + c.width + pad && y >= c.y - pad && y <= c.y + c.height + pad;
    }

    // ---------- desenho ----------
    // A camada mais alta da interface desenhada direto na tela (a principal do FM vai para uma textura), e um texto
    // visível para copiar a fonte do jogo
    static VisualElement Top(out TextElement sample, out TextElement reading)
    {
        VisualElement best = null; float order = float.MinValue; sample = reading = null;
        foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>()))
        {
            try
            {
                var d = o.TryCast<UIDocument>(); var root = d?.rootVisualElement; var t = root?.panel?.visualTree; if (t == null) continue;
                if (sample == null) sample = FindText(root, 0, null);
                if (reading == null) reading = FindText(root, 0, "ABCSocial-Regular");
                var ps = d.panelSettings;
                if (ps.targetTexture == null && t.worldBound.width > 200 && ps.sortingOrder > order) { order = ps.sortingOrder; best = t; }
            }
            catch { }
        }
        return best;
    }
    static TextElement FindText(VisualElement e, int d, string font)
    {
        if (e == null || d > 40) return null;
        try { var te = e.TryCast<TextElement>(); if (te != null && !string.IsNullOrWhiteSpace(te.text) && te.worldBound.width > 10 && (font == null || (te.resolvedStyle.unityFontDefinition.fontAsset?.name ?? "").Contains(font))) return te; } catch { }
        int n = 0; try { n = e.hierarchy.childCount; } catch { }
        for (int i = 0; i < n; i++) { var r = FindText(e.hierarchy[i], d + 1, font); if (r != null) return r; }
        return null;
    }

    static StyleLength Px(float v) => new StyleLength(v);
    static Label Text(string s, float size, Color c, bool bold, TextElement sample)
    {
        var l = new Label(s) { pickingMode = PickingMode.Ignore, enableRichText = false };
        var st = l.style;
        if (sample != null) try { st.unityFontDefinition = new StyleFontDefinition(sample.resolvedStyle.unityFontDefinition); } catch { }
        st.fontSize = Px(size); st.color = new StyleColor(c); st.whiteSpace = new StyleEnum<WhiteSpace>(WhiteSpace.Normal);
        st.marginTop = st.marginBottom = st.marginLeft = st.marginRight = Px(0); st.paddingTop = st.paddingBottom = st.paddingLeft = st.paddingRight = Px(0);
        if (bold) st.unityFontStyleAndWeight = new StyleEnum<FontStyle>(FontStyle.Bold);
        return l;
    }
    static VisualElement Div() => new VisualElement { pickingMode = PickingMode.Ignore };
    static void Round(IStyle st, float r) { st.borderTopLeftRadius = st.borderTopRightRadius = st.borderBottomLeftRadius = st.borderBottomRightRadius = Px(r); }
    static string Cut(string t, int n) { if (t.Length <= n) return t; int k = t.LastIndexOf(' ', n); return t.Substring(0, k > n / 2 ? k : n).TrimEnd(' ', ',', '.', ':', ';') + "…"; }

    static VisualElement Image(string file, float size)
    {
        try
        {
            if (file == null || !File.Exists(file)) return null;
            var t = new Texture2D(2, 2);
            if (!ImageConversion.LoadImage(t, File.ReadAllBytes(file))) { UnityEngine.Object.Destroy(t); Diag = "imagem: não carregou"; return null; }
            t.hideFlags = HideFlags.HideAndDontSave; tex = t;
            var i = Div(); var st = i.style; float k = Mathf.Min(size / t.width, size / t.height);
            st.width = Px(t.width * k); st.height = Px(t.height * k); st.backgroundImage = new StyleBackground(t);
            var w = Div(); w.style.width = Px(size); w.style.height = Px(size); w.style.flexShrink = new StyleFloat(0f); w.style.alignItems = new StyleEnum<Align>(Align.Center); w.style.justifyContent = new StyleEnum<Justify>(Justify.Center);
            w.Add(i); return w;
        }
        catch (Exception e) { Diag = "imagem: " + e.GetType().Name + " " + e.Message; return null; }
    }

    static void Build(Msg m)
    {
        var top = Top(out var sample, out var reading); if (top == null) throw new InvalidOperationException("sem tela do FM");
        panelW = top.worldBound.width; panelH = top.worldBound.height;
        float s = scale = Mathf.Clamp(panelH / 1080f, .6f, 2.5f); edge = 20 * s; left = m.Pos.EndsWith("l");
        var c = m.Tone == "good" ? new Color(.16f, .8f, .42f) : m.Tone == "info" ? new Color(.36f, .6f, 1f) : new Color(1f, .33f, .38f);
        // "Gol seu: 1×0" vira etiqueta pequena e placar grande
        string tag = m.Tone == "bad" ? "ATENÇÃO" : "RADAR FM27", title = m.Title; int k = title.IndexOf(": ", StringComparison.Ordinal);
        bool score = k > 0 && k <= 14 && title.Length - k <= 9 && title.IndexOf('×') > k;
        if (score) { tag = title.Substring(0, k).ToUpperInvariant(); title = title.Substring(k + 2).Replace("×", " × "); }

        var b = Div(); b.name = BoxName; var st = b.style;
        st.position = new StyleEnum<Position>(Position.Absolute); st.width = Px(Mathf.Min(400 * s, panelW * .4f));
        if (m.Pos.StartsWith("b")) st.bottom = Px(110 * s); else st.top = Px(128 * s);   // abaixo da caixa "Repetição" do FM
        st.backgroundColor = new StyleColor(new Color(.05f, .065f, .11f, 1f)); st.overflow = new StyleEnum<Overflow>(Overflow.Hidden);
        Round(st, 12 * s); st.borderLeftWidth = new StyleFloat(5 * s); st.borderLeftColor = new StyleColor(c);
        st.borderTopWidth = st.borderRightWidth = st.borderBottomWidth = new StyleFloat(Mathf.Max(1, s)); st.borderTopColor = st.borderRightColor = st.borderBottomColor = new StyleColor(new Color(.16f, .19f, .28f));
        st.opacity = new StyleFloat(0f);

        var row = Div(); var rs = row.style; rs.flexDirection = new StyleEnum<FlexDirection>(FlexDirection.Row); rs.alignItems = new StyleEnum<Align>(Align.Center);
        rs.paddingLeft = Px(14 * s); rs.paddingRight = Px(40 * s); rs.paddingTop = Px(12 * s); rs.paddingBottom = Px(15 * s);
        var im = Image(m.Img, 58 * s); if (im != null) { im.style.marginRight = Px(14 * s); row.Add(im); }
        var col = Div(); col.style.flexGrow = new StyleFloat(1f); col.style.flexShrink = new StyleFloat(1f);
        col.Add(Text(tag, 13 * s, c, true, sample));
        col.Add(Text(Cut(title, 70), (score ? 34 : 20) * s, Color.white, true, sample));
        if (m.Body.Trim() != "") { var t = Text(Cut(m.Body.Trim(), 130), 15 * s, new Color(.8f, .84f, .92f), false, reading ?? sample); t.style.marginTop = Px(2 * s); col.Add(t); }
        row.Add(col); b.Add(row);

        // × de fechar: o único pedaço que recebe clique
        var x = new VisualElement { name = "radar-fm27-fechar", pickingMode = PickingMode.Position }; var xs = x.style;
        xs.position = new StyleEnum<Position>(Position.Absolute); xs.top = Px(6 * s); xs.right = Px(6 * s); xs.width = xs.height = Px(28 * s); Round(xs, 8 * s);
        xs.backgroundColor = new StyleColor(new Color(1, 1, 1, .1f)); xs.alignItems = new StyleEnum<Align>(Align.Center); xs.justifyContent = new StyleEnum<Justify>(Justify.Center);
        x.Add(Text("×", 20 * s, Color.white, true, sample)); b.Add(x);

        // tempo que falta para o cartão sumir
        var p = Div(); var ps = p.style; ps.position = new StyleEnum<Position>(Position.Absolute); ps.left = Px(0); ps.bottom = Px(0); ps.height = Px(3 * s); ps.backgroundColor = new StyleColor(c); b.Add(p);

        box = b; bar = p; close = x;
        Animate(0); top.Add(b); b.BringToFront();
        State = "na tela";
    }
}

// Toque curto do aviso, pelo Windows (não depende do som do FM nem de clicar na página)
static class Chime
{
    [DllImport("winmm.dll")] static extern bool PlaySound(IntPtr data, IntPtr mod, uint flags);
    static readonly System.Collections.Generic.Dictionary<string, IntPtr> wavs = new();
    public static void Play(string tone)
    {
        try
        {
            lock (wavs)
            {
                if (!wavs.TryGetValue(tone, out var p))
                {
                    var w = Wav(tone == "good" ? new[] { 523.25, 659.25, 783.99 } : tone == "info" ? new[] { 659.25, 783.99 } : new[] { 587.33, 440.0 });
                    p = Marshal.AllocHGlobal(w.Length); Marshal.Copy(w, 0, p, w.Length); wavs[tone] = p;   // fica na memória: o Windows toca depois que a chamada volta
                }
                PlaySound(p, IntPtr.Zero, 0x0001 | 0x0002 | 0x0004);   // assíncrono, sem som padrão, da memória
            }
        }
        catch { }
    }
    static byte[] Wav(double[] notes)
    {
        const int R = 44100; const double Step = .13, Ring = .55;
        int n = (int)(R * (Step * (notes.Length - 1) + Ring)); var ms = new MemoryStream(); var w = new BinaryWriter(ms);
        w.Write(0x46464952); w.Write(36 + n * 2); w.Write(0x45564157); w.Write(0x20746D66); w.Write(16); w.Write((short)1); w.Write((short)1); w.Write(R); w.Write(R * 2); w.Write((short)2); w.Write((short)16); w.Write(0x61746164); w.Write(n * 2);
        for (int i = 0; i < n; i++)
        {
            double v = 0;
            for (int k = 0; k < notes.Length; k++)
            {
                double t = (double)i / R - k * Step; if (t < 0 || t > Ring) continue;
                double env = Math.Min(1, t / .008) * Math.Exp(-t * 7) * Math.Min(1, (Ring - t) / .05);
                v += env * (Math.Sin(2 * Math.PI * notes[k] * t) + .25 * Math.Sin(4 * Math.PI * notes[k] * t));
            }
            w.Write((short)(Math.Clamp(v * .2, -1, 1) * 32767));
        }
        return ms.ToArray();
    }
}
