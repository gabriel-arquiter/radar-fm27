using System;
using System.IO;
using Il2CppInterop.Runtime.Injection;
using UnityEngine;

namespace RadarFM;

// Aviso da partida desenhado na própria tela do FM (o balão do Windows fica atrás do jogo em tela cheia).
// Uma faixa colorida no topo, por alguns segundos, só desenhada (não pega clique nem teclado).
// Proteção: o componente só é criado no primeiro aviso, e antes de criar e de desenhar pela primeira vez fica
// uma marca em radar-run\aviso-no-fm.txt. Se o FM fechar nesse ponto, na próxima abertura o aviso fica desligado.
public class RadarOverlay : MonoBehaviour
{
    public RadarOverlay(IntPtr ptr) : base(ptr) { }

    const double Secs = 9;
    static volatile string title, body, tone;
    static long at;
    static GameObject go;
    static bool failed, drewOnce;
    public static volatile string State = "pronto";
    static Texture2D texBad, texGood, texInfo, texShade;
    static GUIStyle stTag, stTitle, stBody;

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

    // thread do servidor: guarda o aviso para o próximo quadro
    public static bool Show(string tn, string ti, string bo)
    {
        if (failed) return false;
        title = ti; body = bo; tone = tn; at = DateTime.UtcNow.Ticks;
        return true;
    }

    // thread do jogo (a cada passo do motor): cria o componente quando chega o primeiro aviso
    public static void Tick()
    {
        if (failed || go != null || title == null) return;
        try
        {
            WriteMark("criando");
            if (!ClassInjector.IsTypeRegisteredInIl2Cpp<RadarOverlay>()) ClassInjector.RegisterTypeInIl2Cpp<RadarOverlay>();
            go = new GameObject("RadarFM27Aviso");
            UnityEngine.Object.DontDestroyOnLoad(go);
            go.hideFlags = HideFlags.HideAndDontSave;
            go.AddComponent<RadarOverlay>();
            WriteMark("desenhando");
            State = "criado";
        }
        catch (Exception e) { failed = true; State = "desligado: " + e.GetType().Name + " " + e.Message; WriteMark("erro"); }
    }

    public static void Cleanup()
    {
        try { if (go != null) UnityEngine.Object.Destroy(go); } catch { }
        go = null;
    }

    static Texture2D Tex(Color c)
    {
        var t = new Texture2D(1, 1); t.SetPixel(0, 0, c); t.Apply(); t.hideFlags = HideFlags.HideAndDontSave; return t;
    }
    static GUIStyle Style(int size, bool bold, float a)
    {
        var s = new GUIStyle { fontSize = size, wordWrap = true, fontStyle = bold ? FontStyle.Bold : FontStyle.Normal, alignment = TextAnchor.UpperLeft, richText = false };
        try { var f = GUI.skin.label.font; if (f != null) s.font = f; } catch { }
        s.normal.textColor = new Color(1, 1, 1, a);
        return s;
    }

    void OnGUI()
    {
        if (failed) return;
        var ti = title; if (ti == null) return;
        try
        {
            double age = (DateTime.UtcNow.Ticks - at) / 1e7;
            if (age > Secs || age < 0) { title = null; return; }
            float s = Mathf.Clamp(Screen.height / 1080f, .75f, 2.5f);
            if (texBad == null) { texBad = Tex(new Color(.77f, .17f, .23f, .97f)); texGood = Tex(new Color(.05f, .5f, .25f, .97f)); texInfo = Tex(new Color(.11f, .31f, .85f, .97f)); texShade = Tex(new Color(0, 0, 0, .35f)); }
            if (stTitle == null || stTitle.fontSize != (int)(28 * s)) { stTag = Style((int)(13 * s), true, .8f); stTitle = Style((int)(28 * s), true, 1); stBody = Style((int)(19 * s), false, .95f); }
            float alpha = age > Secs - 1 ? (float)(Secs - age) : age < .25 ? (float)(age / .25) : 1f;
            float w = Mathf.Min(680 * s, Screen.width - 40 * s), pad = 22 * s;
            var bo = body ?? "";
            float bh = bo == "" ? 0 : 58 * s, h = pad + 20 * s + 38 * s + bh + pad;
            var r = new Rect((Screen.width - w) / 2, 96 * s, w, h);
            var keep = GUI.color;
            GUI.color = new Color(1, 1, 1, alpha);
            GUI.DrawTexture(new Rect(r.x + 4 * s, r.y + 6 * s, r.width, r.height), texShade);
            GUI.DrawTexture(r, tone == "good" ? texGood : tone == "info" ? texInfo : texBad);
            GUI.Label(new Rect(r.x + pad, r.y + pad, w - 2 * pad, 20 * s), "RADAR FM27", stTag);
            GUI.Label(new Rect(r.x + pad, r.y + pad + 20 * s, w - 2 * pad, 40 * s), ti, stTitle);
            if (bh > 0) GUI.Label(new Rect(r.x + pad, r.y + pad + 60 * s, w - 2 * pad, bh), bo, stBody);
            GUI.color = keep;
            if (!drewOnce) { drewOnce = true; WriteMark("ok"); State = "funcionando"; }
        }
        catch (Exception e) { failed = true; State = "desligado: " + e.GetType().Name + " " + e.Message; WriteMark("erro"); }
    }
}
