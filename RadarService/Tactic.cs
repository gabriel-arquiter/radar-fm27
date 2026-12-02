using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;
using UnityEngine.UIElements;

namespace RadarFM;

// Lê a tática do FM na própria tela de Tácticas: para cada vaga, o jogador e as funções com e sem a bola.
// O nome completo de cada função vem do painel lateral que o FM abre ao clicar na sigla (só mostra a ficha
// da função; nada é trocado). Roda um passo por vez na thread do jogo.
public static class TacticRead
{
    public static volatile bool Requested;
    public static volatile string State = "parado";
    public static volatile string Error = "";
    public static volatile int Rev;
    static int step; static readonly Stopwatch sw = new();
    static int bi; static bool navigated;
    static string prevName = "", cand = ""; static long candAt;
    // rótulo da posição que o FM mostra no painel ("Aplicar a") para cada código de vaga
    public static string PosLabel(string slot)
    {
        if (slot == "GK") return "GR";
        string side(string t) => t.EndsWith("R") && !t.EndsWith("CR") ? "(D)" : t.EndsWith("L") && !t.EndsWith("CL") ? "(E)" : "(C)";
        if (slot.StartsWith("WB")) return "DA " + side(slot);
        if (slot.StartsWith("DM")) return "MD";
        if (slot.StartsWith("AM")) return "MO " + side(slot);
        if (slot.StartsWith("ST")) return "PL (C)";
        if (slot.StartsWith("D")) return "D " + side(slot);
        if (slot.StartsWith("M")) return "M " + side(slot);
        return "";
    }
    static string club = "", manager = "";
    static Dictionary<string, object> last;     // última leitura (também gravada em disco por save)
    static string lastFor;

    static string FileFor(string c, string m)
    {
        var key = string.Concat((m + "_" + c).Select(ch => char.IsLetterOrDigit(ch) ? ch : '_'));
        return Path.Combine(Store.Dir, $"tatica_{key}.json");
    }
    public static object Get(string c, string m)
    {
        var f = FileFor(c, m);
        if (lastFor != f)
        {
            lastFor = f; last = null;
            try { if (File.Exists(f)) last = JsonSerializer.Deserialize<Dictionary<string, object>>(File.ReadAllText(f)); } catch { }
        }
        return new { state = State, error = Error, rev = Rev, tactic = last };
    }

    static string Clean(string t) => Regex.Replace(t ?? "", "<[^>]+>", "").Trim();
    static VisualElement Find(Func<VisualElement, bool> pred)
    {
        VisualElement hit = null;
        void Go(VisualElement e, int d) { if (e == null || hit != null || d > 90) return; if (pred(e)) { hit = e; return; } int n = 0; try { n = e.hierarchy.childCount; } catch { } for (int k = 0; k < n && hit == null; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } } }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppInterop.Runtime.Il2CppType.Of<UIDocument>())) { Go(o.TryCast<UIDocument>()?.rootVisualElement, 0); if (hit != null) break; } } catch { }
        return hit;
    }
    static string OwnText(VisualElement e) { try { var te = e.TryCast<TextElement>(); return te?.text ?? ""; } catch { return ""; } }

    public static void Tick(string humanClub, string humanName)
    {
        if (Requested && State != "lendo") { Requested = false; club = humanClub; manager = humanName; Error = ""; State = "lendo"; step = 0; navigated = false; sw.Restart(); }
        if (State != "lendo") return;
        try { Step(); }
        catch (Exception e) { Error = "erro inesperado: " + (e.InnerException ?? e).Message; State = "erro"; }
    }

    // um item por função a ler: campo 0 = com bola, 1 = sem bola
    static List<(int pitch, string slot, string player, string abbr, double x, double y, VisualElement btn)> spots;
    static Dictionary<string, Dictionary<string, object>> byPlayer;

    static void Step()
    {
        switch (step)
        {
            case 0:   // a tela de Tácticas está aberta? se não, abre pelo menu do FM
            {
                if (sw.ElapsedMilliseconds < 300) return;
                if (UiScan.ClickText("Ambos").StartsWith("clicado")) { step = 1; sw.Restart(); return; }
                if (!navigated) { navigated = true; UiScan.ClickText("TÁCTICAS"); sw.Restart(); return; }
                if (sw.ElapsedMilliseconds > 6000) { Error = "não achei o campo da tática: abra no FM Tácticas → Esquema Táctico"; State = "erro"; }
                return;
            }
            case 1:   // modo "Ambos": os dois campos do FM, com e sem a bola
            {
                if (sw.ElapsedMilliseconds < 800) return;
                spots = UiScan.Pitches().Where(p => p.player != "" && p.btn != null).ToList();
                if (spots.Select(p => p.pitch).Distinct().Count() < 2)
                {
                    if (sw.ElapsedMilliseconds < 5000) return;
                    Error = "não consegui ver os dois campos (com e sem a bola) da tática"; State = "erro"; return;
                }
                byPlayer = new();
                foreach (var p in spots)
                {
                    if (!byPlayer.TryGetValue(p.player, out var s)) s = byPlayer[p.player] = new Dictionary<string, object> { ["player"] = p.player };
                    s[p.pitch == 0 ? "ip" : "oop"] = new Dictionary<string, object> { ["slot"] = p.slot, ["abbr"] = p.abbr, ["x"] = Math.Round(p.x, 3), ["y"] = Math.Round(p.y, 3) };
                }
                bi = 0; step = 2; prevName = ""; cand = "";
                return;
            }
            case 2:   // abre a ficha de cada função (painel lateral) e lê o nome completo e a capacidade do jogador
            {
                if (bi >= spots.Count) { UiScan.ClosePanel(); sw.Restart(); step = 4; return; }
                spots[bi].btn.TryCast<SI.Bindable.SIButton>()?.SimulateButtonClick(false);
                sw.Restart(); step = 3;
                return;
            }
            case 3:   // espera o painel mostrar esta vaga e esta fase, com o nome estável em duas leituras
            {
                if (sw.ElapsedMilliseconds < 350) return;
                var sp = spots[bi];
                var want = sp.pitch == 0 ? "Função com posse de bola" : "Função sem posse de bola";
                var phase = Find(e => OwnText(e) == want);
                var nameEl = Find(e => e.name == "selected-tactic-name");
                var posEl = Find(e => e.name == "label" && e.parent?.name == "dropdown-base-regular-trailing-icon-label");
                string nm = nameEl != null ? Clean(OwnText(nameEl)) : "", pos = posEl != null ? Clean(OwnText(posEl)) : "";
                bool ok = phase != null && nm != "" && pos == PosLabel(sp.slot) && (nm != prevName || sw.ElapsedMilliseconds > 1500);
                if (ok && nm == cand) { if (sw.ElapsedMilliseconds - candAt < 200) return; }
                else if (ok) { cand = nm; candAt = sw.ElapsedMilliseconds; return; }
                else { cand = ""; if (sw.ElapsedMilliseconds < 5000) return; }
                var d = (Dictionary<string, object>)byPlayer[sp.player][sp.pitch == 0 ? "ip" : "oop"];
                if (ok)
                {
                    d["role"] = nm; prevName = nm;
                    var ab = Find(e => e.name == "stars-and-text");
                    if (ab != null) d["fit"] = Clean(UiScan.TextOf(ab, 40));
                    var opts = new List<string>();
                    void Go(VisualElement e, int dd) { if (e == null || dd > 90 || opts.Count > 40) return; if (e.name == "TacticalRole") { var t = Clean(OwnText(e)); if (t != "" && !opts.Contains(t)) opts.Add(t); } int n = 0; try { n = e.hierarchy.childCount; } catch { } for (int k = 0; k < n; k++) { try { Go(e.hierarchy[k], dd + 1); } catch { } } }
                    try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppInterop.Runtime.Il2CppType.Of<UIDocument>())) Go(o.TryCast<UIDocument>()?.rootVisualElement, 0); } catch { }
                    if (opts.Count > 0) d["options"] = opts;
                }
                cand = ""; bi++; step = 2;
                return;
            }
            case 4:   // nome da tática e gravação
            {
                if (sw.ElapsedMilliseconds < 300) return;
                var tn = Find(e => e.name == "text" && e.parent?.name == "text-icon");
                var res = new Dictionary<string, object>
                {
                    ["name"] = tn != null ? Clean(OwnText(tn)) : "",
                    ["readAt"] = DateTime.Now.ToString("dd/MM HH:mm"),
                    ["players"] = byPlayer.Values.ToList(),
                };
                var miss = byPlayer.Values.Sum(s => new[] { "ip", "oop" }.Count(k => !s.TryGetValue(k, out var v) || !((Dictionary<string, object>)v).ContainsKey("role")));
                try
                {
                    Directory.CreateDirectory(Store.Dir);
                    var f = FileFor(club, manager);
                    File.WriteAllText(f + ".tmp", JsonSerializer.Serialize(res));
                    File.Move(f + ".tmp", f, true);
                    lastFor = null;
                }
                catch { }
                Error = miss > 0 ? $"{miss} função(ões) sem o nome completo" : "";
                Rev++; State = "pronto";
                return;
            }
        }
    }
}
