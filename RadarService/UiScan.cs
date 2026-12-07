using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using Il2CppInterop.Runtime;
using Il2CppInterop.Runtime.InteropTypes;
using UnityEngine.UIElements;

namespace RadarFM;

// Diagnóstico SÓ DE LEITURA: percorre a tela aberta do FM (árvore da interface) e lista os eventos
// que cada botão/lista manda para o jogo (EventToPluginContext: ID do comando, alvo e dado).
// Não chama nada e não instala gancho nenhum: só lê propriedades.
public static class UiScan
{
    // Cartões de sessão do calendário de treino achados na última leitura (para o clique do teste)
    public static readonly List<(SI.Bindable.SIButton btn, string text)> Cards = new();

    // Texto visível de um elemento (junta os rótulos de dentro dele)
    public static string TextOf(VisualElement ve, int max = 160)
    {
        var sb = new StringBuilder();
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 12 || sb.Length > max) return;
            try { var te = e.TryCast<TextElement>(); if (te != null && !string.IsNullOrWhiteSpace(te.text)) sb.Append(te.text.Trim()).Append(" | "); } catch { }
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int i = 0; i < n; i++) { try { Go(e.hierarchy[i], d + 1); } catch { } }
        }
        Go(ve, 0);
        return sb.ToString().TrimEnd(' ', '|');
    }

    // Janela de escolha da sessão (achada na última leitura): lista de opções e botões Confirmar/Cancelar
    public static SI.Bindable.SIRadioGroup Picker; public static SI.Bindable.SIButton PickerConfirm, PickerCancel;

    public static string PickerOptions()
    {
        if (Picker == null) return "janela de sessão não encontrada (leia a tela de novo com ela aberta)";
        var sb = new StringBuilder(); int i = 0;
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 14) return;
            string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { }
            if (tn.Contains("Radio") && !tn.Contains("Group")) { sb.AppendLine($"{i}: [{tn}] {TextOf(e, 80)}"); i++; return; }
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < n; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        Go(Picker, 0);
        return sb.Length == 0 ? "nenhuma opção" : sb.ToString();
    }
    // Estrutura da janela de sessão (diagnóstico): tipos, nomes e textos, subindo alguns níveis a partir da lista
    public static string PickerTree(int up = 7)
    {
        if (Picker == null) return "sem janela";
        VisualElement root = Picker; for (int k = 0; k < up && root.parent != null; k++) root = root.parent;
        var sb = new StringBuilder();
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 16 || sb.Length > 20000) return;
            string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { }
            string own = ""; try { var te = e.TryCast<TextElement>(); if (te != null) own = te.text; } catch { }
            if (tn.StartsWith("SI") || tn.StartsWith("FM") || !string.IsNullOrWhiteSpace(own)) sb.AppendLine(new string(' ', d) + tn + (string.IsNullOrEmpty(e.name) ? "" : "#" + e.name) + (string.IsNullOrWhiteSpace(own) ? "" : " «" + own.Trim() + "»"));
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < n; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        Go(root, 0);
        return sb.ToString();
    }
    // Texto dos ancestrais de um cartão (para achar o dia dele)
    public static string CardAncestors(int k)
    {
        if (k < 0 || k >= Cards.Count) return "?";
        var sb = new StringBuilder(); VisualElement e = Cards[k].btn;
        for (int i = 1; i <= 18 && e != null; i++) { e = e.parent; if (e == null) break; string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { } sb.AppendLine($"{i} {tn}#{e.name}: {TextOf(e, 140)}"); }
        return sb.ToString();
    }

    // Dado ligado aos itens dinâmicos acima do cartão (onde deve estar a data e a sessão)
    public static string CardData(int k)
    {
        if (k < 0 || k >= Cards.Count) return "?";
        var sb = new StringBuilder(); VisualElement e = Cards[k].btn;
        for (int i = 1; i <= 18 && e != null; i++)
        {
            e = e.parent; if (e == null) break;
            SI.Bindable.DynamicItem di = null; try { di = e.TryCast<SI.Bindable.DynamicItem>(); } catch { }
            if (di == null) continue;
            foreach (var (nm, tv) in new[] { ("m_value", (SI.Core.TypedValue)null), ("m_currentItem", null) })
            {
                object raw = null; string pt = "";
                try { var pr = typeof(SI.Bindable.DynamicItem).GetProperty(nm); pt = pr?.PropertyType.Name ?? "sem prop"; raw = pr?.GetValue(di); } catch (Exception ex) { pt += " !" + ex.GetType().Name; }
                var v = raw as SI.Core.TypedValue;
                if (v == null) { sb.AppendLine($"{i} {e.name}.{nm} <{pt}>: {Show(raw)}"); continue; }
                sb.Append($"{i} {e.name}.{nm}: {Fm.Clean(v.AsString() ?? "")}");
                try
                {
                    var dr = v.Get()?.TryCast<SI.Bindable.DynamicReference>();
                    if (dr != null) { var en = dr.GetEnumerator(); while (en.MoveNext()) { string t; try { t = Fm.Clean(en.Current.Value?.AsString() ?? "null"); } catch { t = "?"; } sb.Append($" | {en.Current.Key}={(t.Length > 70 ? t.Substring(0, 70) : t)}"); } }
                }
                catch { }
                sb.AppendLine();
            }
        }
        return sb.ToString();
    }

    // Calendário na ordem da tela: número do dia, depois as sessões daquele dia (com ano e mês resolvidos).
    public static readonly List<(int y, int m, int day, int slot, string text, SI.Bindable.SIButton btn)> CalendarCards = new();
    static readonly string[] MonAbbr = { "jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez" };
    static readonly string[] MonFull = { "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro" };
    public static VisualElement FindNamed(string name)
    {
        VisualElement hit = null;
        void Find(VisualElement e, int d) { if (e == null || hit != null || d > 60) return; if (e.name == name) { hit = e; return; } int n = 0; try { n = e.hierarchy.childCount; } catch { } for (int k = 0; k < n && hit == null; k++) { try { Find(e.hierarchy[k], d + 1); } catch { } } }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) { Find(o.TryCast<UIDocument>()?.rootVisualElement, 0); if (hit != null) break; } } catch { }
        return hit;
    }
    public static string Calendar()
    {
        CalendarCards.Clear();
        var cardSet = new HashSet<IntPtr>(Cards.Select(c => c.btn.Pointer));
        var cal = FindNamed("TrainingOverviewCalendar");
        if (cal == null) return "calendário não encontrado (abra Treino → Visão Geral)";
        // mês e ano do seletor ("Fevereiro de 2027")
        var head = TextOf(cal, 60).ToLowerInvariant();
        int y = 0, m = 0;
        var hm = System.Text.RegularExpressions.Regex.Match(head, @"([a-zç]+) de (\d{4})");
        if (hm.Success) { m = Array.IndexOf(MonFull, hm.Groups[1].Value) + 1; y = int.Parse(hm.Groups[2].Value); }
        int day = 0, slot = 0, lastDay = 0; bool first = true;
        var dayRx = new System.Text.RegularExpressions.Regex(@"^(\d{1,2})(?:\s+([A-Za-zÀ-ú]{3}))?$");
        var sb = new StringBuilder();
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 60) return;
            if (cardSet.Contains(e.Pointer))
            {
                var t = TextOf(e, 60);
                CalendarCards.Add((y, m, day, slot, t, e.TryCast<SI.Bindable.SIButton>()));
                sb.AppendLine($"{y}-{m:00}-{day:00} s{slot + 1} {t}"); slot++;
                return;
            }
            try
            {
                var te = e.TryCast<TextElement>();
                if (te != null)
                {
                    var mt = dayRx.Match((te.text ?? "").Trim());
                    if (mt.Success && m > 0)
                    {
                        day = int.Parse(mt.Groups[1].Value); slot = 0;
                        if (mt.Groups[2].Success)
                        {
                            int nm = Array.IndexOf(MonAbbr, mt.Groups[2].Value.ToLowerInvariant()) + 1;
                            if (nm > 0) { if (nm < m && m - nm > 6) y++; else if (nm > m && nm - m > 6) y--; m = nm; }
                        }
                        else if (first && day > 20) { m--; if (m == 0) { m = 12; y--; } }   // dias do mês anterior no começo da grade
                        else if (day < lastDay) { m++; if (m == 13) { m = 1; y++; } }       // virou o mês sem rótulo
                        lastDay = day; first = false;
                    }
                }
            }
            catch { }
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < n; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        Go(cal, 0);
        return $"mês no seletor: {head}" + Environment.NewLine + sb.ToString();
    }

    // Grupo de categorias da janela (Compreensão táctica, Preparação do Jogo, ..., Físico e recuperação): o outro SIRadioGroup dela
    public static SI.Bindable.SIRadioGroup CategoryGroup()
    {
        if (Picker == null) return null;
        VisualElement root = Picker; for (int k = 0; k < 7 && root.parent != null; k++) root = root.parent;
        SI.Bindable.SIRadioGroup found = null;
        void Go(VisualElement e, int d)
        {
            if (e == null || found != null || d > 20) return;
            if (e.Pointer != Picker.Pointer) { string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { } if (tn == "SIRadioGroup") { found = e.TryCast<SI.Bindable.SIRadioGroup>(); return; } }
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < n && found == null; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        Go(root, 0);
        return found;
    }
    public static List<string> RadioLabels(VisualElement g)
    {
        var r = new List<string>();
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 14) return;
            string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { }
            if (tn.Contains("Radio") && !tn.Contains("Group")) { r.Add(TextOf(e, 80)); return; }
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < n; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        Go(g, 0);
        return r;
    }
    public static string Categories() { var g = CategoryGroup(); return g == null ? "categorias não encontradas" : string.Join(Environment.NewLine, RadioLabels(g).Select((t, i) => $"{i}: {t}")); }
    public static string CategorySelect(int i)
    {
        var g = CategoryGroup(); if (g == null) return "categorias não encontradas";
        try { g.SelectValue(i, true, false, false); return "categoria " + i; } catch (Exception e) { return "erro: " + (e.InnerException ?? e).Message; }
    }

    // Botões visíveis com texto (diagnóstico) e clique por texto exato
    public static List<(SI.Bindable.SIButton btn, string text)> Buttons()
    {
        var r = new List<(SI.Bindable.SIButton, string)>();
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 80 || r.Count > 2000) return;
            string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { }
            if (tn == "SIButton") { var t = TextOf(e, 80); if (t != "") { try { r.Add((e.TryCast<SI.Bindable.SIButton>(), t)); } catch { } } }
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < n; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) Go(o.TryCast<UIDocument>()?.rootVisualElement, 0); } catch { }
        return r;
    }
    // Botão visível com esse texto, sem diferença de maiúscula e acento ("TREINO", "Treino"). Nunca o "Continuar" do FM.
    public static bool ClickNorm(string norm)
    {
        var b = Buttons().FirstOrDefault(x => TrainApply.Norm(x.text) == norm && Shown(x.btn));
        if (b.btn == null || b.btn.name == "buttons-controls-pc-default") return false;
        try { b.btn.SimulateButtonClick(false); return true; } catch { return false; }
    }
    public static string ClickText(string text)
    {
        var all = Buttons().Where(x => x.text == text).ToList(); var b = all.FirstOrDefault(x => Shown(x.btn)); if (b.btn == null && all.Count > 0) b = all[0];
        if (b.btn == null) return "não achei botão com o texto: " + text;
        try { b.btn.SimulateButtonClick(false); return "clicado: " + text; } catch (Exception e) { return "erro: " + (e.InnerException ?? e).Message; }
    }
    // Textos de uma parte da tela (nome do elemento), em ordem, com o tipo e o nome de cada um
    public static string Texts(string name)
    {
        VisualElement root = name == "" ? null : FindNamed(name);
        var sb = new StringBuilder();
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 80 || sb.Length > 60000) return;
            string own = ""; try { var te = e.TryCast<TextElement>(); if (te != null) own = te.text; } catch { }
            if (!string.IsNullOrWhiteSpace(own)) { string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { } sb.AppendLine($"{d} {e.parent?.name}/{e.name} «{own.Trim()}»"); }
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < n; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        if (root != null) Go(root, 0);
        else try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) Go(o.TryCast<UIDocument>()?.rootVisualElement, 0); } catch { }
        return sb.ToString();
    }

    // Botões de função do campo da tática: tudo o que dá para ler deles (tooltip, eventos, dado ligado)
    public static string RoleButtons()
    {
        var sb = new StringBuilder(); int n0 = 0;
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 90 || n0 > 4) return;
            if (e.name == "RoleButton")
            {
                n0++;
                string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { }
                sb.AppendLine($"[{tn}] «{TextOf(e, 40)}» tooltip=«{e.tooltip}»");
                for (var p = e; p != null && p.parent != null; p = p.parent) { string pt = ""; try { pt = p.GetIl2CppType()?.Name ?? ""; } catch { } sb.Append(pt + "#" + p.name + " < "); if (sb.Length > 200000) break; if (pt == "DynamicItem") break; }
                sb.AppendLine();
                var t0 = new StringBuilder(); int f = 0, v = 0; InspectElement(e, tn, "RB", t0, "", ref f, 50); sb.Append(t0);
                int n = 0; try { n = e.hierarchy.childCount; } catch { }
                for (int k = 0; k < n; k++) { try { var c = e.hierarchy[k]; string ct = c.GetIl2CppType()?.Name ?? ""; var t1 = new StringBuilder(); f = 0; InspectElement(c, ct, " child " + ct + "#" + c.name, t1, "", ref f, 50); sb.Append(t1); } catch { } }
                return;
            }
            int m = 0; try { m = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < m; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) Go(o.TryCast<UIDocument>()?.rootVisualElement, 0); } catch { }
        return sb.ToString();
    }

    public static List<(VisualElement btn, string slot, bool ip, string abbr)> RoleButtonList()
    {
        var r = new List<(VisualElement, string, bool, string)>();
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 90) return;
            if (e.name == "RoleButton")
            {
                string slot = "", ph = "";
                for (var p = e.parent; p != null; p = p.parent)
                {
                    string pt = ""; try { pt = p.GetIl2CppType()?.Name ?? ""; } catch { }
                    if (ph == "" && (p.name == "IP" || p.name == "OOP")) ph = p.name;
                    if (pt == "FMPitchIndicator") { slot = p.name; break; }
                }
                r.Add((e, slot, ph == "IP", TextOf(e, 20)));
                return;
            }
            int m = 0; try { m = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < m; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) Go(o.TryCast<UIDocument>()?.rootVisualElement, 0); } catch { }
        return r;
    }
    public static string ClickRole(int k)
    {
        var l = RoleButtonList(); if (k < 0 || k >= l.Count) return "não há";
        try { l[k].btn.TryCast<SI.Bindable.SIButton>().SimulateButtonClick(false); return $"clicado {l[k].slot} {(l[k].ip ? "IP" : "OOP")} {l[k].abbr}"; } catch (Exception e) { return "erro: " + (e.InnerException ?? e).Message; }
    }

    // Onde o FM desenha cada vaga no campo da tática: (vaga, x ao longo do campo 0–100 a partir do próprio gol, y na largura 0–100)
    public static List<(string slot, double x, double y)> PitchSpots()
    {
        var r = new List<(string, double, double)>();
        VisualElement pitch = null;
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 90) return;
            string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { }
            if (tn == "FMTacticsPanel" && pitch == null) pitch = e;
            if (tn == "FMPitchIndicator" && pitch != null)
            {
                try
                {
                    var wb = e.worldBound; var pb = pitch.worldBound;
                    if (wb.width > 0 && pb.width > 0 && e.resolvedStyle.display == DisplayStyle.Flex && e.resolvedStyle.visibility == Visibility.Visible)
                        r.Add((e.name, (wb.center.x - pb.xMin) / pb.width, (wb.center.y - pb.yMin) / pb.height));
                }
                catch { }
                return;
            }
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < n; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) Go(o.TryCast<UIDocument>()?.rootVisualElement, 0); } catch { }
        return r;
    }

    public static bool Shown(VisualElement e)
    {
        for (var p = e; p != null; p = p.parent) { try { if (p.resolvedStyle.display == DisplayStyle.None || p.resolvedStyle.visibility == Visibility.Hidden || p.resolvedStyle.opacity < 0.05f) return false; } catch { } }
        return true;
    }
    // Campos da tática desenhados agora (no modo "Ambos" são dois: com e sem a bola). Para cada vaga ocupada:
    // campo, vaga, jogador, sigla visível e centro (x na largura, y no comprimento, 0–1 dentro do campo).
    public static readonly List<string> PanelInfo = new();
    public static List<(int pitch, string slot, string player, string abbr, double x, double y, VisualElement btn)> Pitches()
    {
        PanelInfo.Clear();
        var r = new List<(int, string, string, string, double, double, VisualElement)>();
        var panels = new List<VisualElement>();
        void FindP(VisualElement e, int d) { if (e == null || d > 90) return; string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { } if (tn.StartsWith("FMTactics")) { PanelInfo.Add($"{e.name} shown={Shown(e)} wb={e.worldBound}"); if (Shown(e) && e.worldBound.width > 1) panels.Add(e); return; } int n = 0; try { n = e.hierarchy.childCount; } catch { } for (int k = 0; k < n; k++) { try { FindP(e.hierarchy[k], d + 1); } catch { } } }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) FindP(o.TryCast<UIDocument>()?.rootVisualElement, 0); } catch { }
        for (int pi = 0; pi < panels.Count; pi++)
        {
            var pb = panels[pi].worldBound;
            void Go(VisualElement e, int d)
            {
                if (e == null || d > 90) return;
                string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { }
                if (tn == "FMPitchIndicator")
                {
                    string abbr = "", player = ""; VisualElement rb = null;
                    void In(VisualElement c, int dd) { if (c == null || dd > 40) return; if (c.name == "RoleButton" && abbr == "" && Shown(c)) { abbr = TextOf(c, 20); rb = c; } if (c.name == "PlayerNameText" && player == "" && Shown(c)) { try { player = System.Text.RegularExpressions.Regex.Replace(c.TryCast<TextElement>()?.text ?? "", "<[^>]+>", "").Trim(); } catch { } } int n2 = 0; try { n2 = c.hierarchy.childCount; } catch { } for (int k = 0; k < n2; k++) { try { In(c.hierarchy[k], dd + 1); } catch { } } }
                    In(e, 0);
                    if (abbr != "" || player != "") { var wb = e.worldBound; r.Add((pi, e.name, player, abbr, (wb.center.x - pb.xMin) / pb.width, (wb.center.y - pb.yMin) / pb.height, rb)); }
                    return;
                }
                int n = 0; try { n = e.hierarchy.childCount; } catch { }
                for (int k = 0; k < n; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
            }
            Go(panels[pi], 0);
        }
        return r;
    }
    // Caminhos de dados que a tela usa (propriedades BindingPath dos elementos SI/FM), com contagem: mostra de onde a tela tira cada número
    static readonly Dictionary<Type, System.Reflection.PropertyInfo[]> PathProps = new();
    public static Dictionary<string, int> BindingPaths(string filter)
    {
        var res = new Dictionary<string, int>(); int seen = 0;
        void Go(VisualElement e, int d)
        {
            if (e == null || d > 90 || seen > 120000) return;
            seen++;
            string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { }
            if (tn.StartsWith("Binding") || tn.StartsWith("SI") || tn.StartsWith("FM") || tn.StartsWith("Bindable"))
            {
                var wt = AllTypes.FirstOrDefault(t => t.Name == tn);
                if (wt != null)
                {
                    if (!PathProps.TryGetValue(wt, out var props))
                        PathProps[wt] = props = wt.GetProperties().Where(p => p.GetIndexParameters().Length == 0 && (p.PropertyType.Name.Contains("BindingPath") || p.PropertyType.Name.Contains("BindingVariable") || p.PropertyType.Name.Contains("List"))).ToArray();
                    if (props.Length > 0)
                    {
                        object typed = null; try { typed = Activator.CreateInstance(wt, e.Pointer); } catch { }
                        if (typed != null)
                            foreach (var p in props)
                            {
                                object v = null; try { v = p.GetValue(typed); } catch { }
                                if (v == null) continue;
                                var items = new List<object>();
                                if (p.PropertyType.Name.Contains("List")) { try { var lt = v.GetType(); int c = (int)lt.GetProperty("Count").GetValue(v); for (int i = 0; i < c && i < 40; i++) items.Add(lt.GetProperty("Item").GetValue(v, new object[] { i })); } catch { } }
                                else items.Add(v);
                                foreach (var it in items)
                                {
                                    var s = Show(it);
                                    foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(s, "path:\"([^\"]+)\""))
                                    {
                                        var path = m.Groups[1].Value;
                                        if (filter != "" && path.IndexOf(filter, StringComparison.OrdinalIgnoreCase) < 0) continue;
                                        res[path] = res.TryGetValue(path, out var n) ? n + 1 : 1;
                                    }
                                }
                            }
                    }
                }
            }
            int k = 0; try { k = e.hierarchy.childCount; } catch { }
            for (int i = 0; i < k; i++) { try { Go(e.hierarchy[i], d + 1); } catch { } }
        }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) Go(o.TryCast<UIDocument>()?.rootVisualElement, 0); } catch { }
        return res;
    }
    public static string ClickPitch(int k)
    {
        var l = Pitches(); if (k < 0 || k >= l.Count || l[k].btn == null) return "não há";
        try { l[k].btn.TryCast<SI.Bindable.SIButton>().SimulateButtonClick(false); return $"clicado {l[k].player} {l[k].abbr}"; } catch (Exception e) { return "erro: " + (e.InnerException ?? e).Message; }
    }
    // Subárvore de um elemento (diagnóstico): acha o k-ésimo elemento com o nome, sobe "up" níveis e lista tipos, nomes, visibilidade e texto
    public static string SubTree(string name, int k, int up)
    {
        var hits = new List<VisualElement>();
        void F(VisualElement e, int d) { if (e == null || d > 90) return; if (e.name == name) hits.Add(e); int n = 0; try { n = e.hierarchy.childCount; } catch { } for (int i = 0; i < n; i++) { try { F(e.hierarchy[i], d + 1); } catch { } } }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) F(o.TryCast<UIDocument>()?.rootVisualElement, 0); } catch { }
        if (k >= hits.Count) return $"só {hits.Count}";
        VisualElement r = hits[k]; for (int i = 0; i < up && r.parent != null; i++) r = r.parent;
        var sb = new StringBuilder();
        void G(VisualElement e, int d)
        {
            if (e == null || d > 14) return;
            string tn = ""; try { tn = e.GetIl2CppType()?.Name ?? ""; } catch { }
            string vis = ""; try { vis = e.resolvedStyle.display == DisplayStyle.None ? " [none]" : e.resolvedStyle.visibility == Visibility.Hidden ? " [hidden]" : e.resolvedStyle.opacity < 0.05f ? " [transp]" : ""; } catch { }
            string own = ""; try { own = e.TryCast<TextElement>()?.text ?? ""; } catch { }
            sb.AppendLine(new string(' ', d * 2) + tn + "#" + e.name + vis + (own != "" ? " «" + own + "»" : "") + (e.ClassListContains("") ? "" : ""));
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int i = 0; i < n; i++) { try { G(e.hierarchy[i], d + 1); } catch { } }
        }
        G(r, 0);
        return sb.ToString();
    }
    // Solta os objetos criados pelas varreduras da tela: cada elemento lido vira um "embrulho" que segura o objeto do jogo
    // até o coletor rodar; sem isso a memória do FM cresce a cada leitura.
    public static string Collect()
    {
        var before = GC.GetTotalMemory(false);
        Matched.Clear(); Cards.Clear(); CalendarCards.Clear();
        GC.Collect(); GC.WaitForPendingFinalizers(); GC.Collect();
        try { Il2CppSystem.GC.Collect(); } catch { }
        return $"gerenciada: {before / 1048576} MB → {GC.GetTotalMemory(true) / 1048576} MB";
    }
    public static readonly List<VisualElement> Matched = new();   // elementos achados pelo filtro da última leitura
    // Fecha o painel aberto por cima da tela (o "X"), pelo mesmo evento do botão
    // Só o botão cujo evento é fechar o painel (o "Continuar" do FM tem o mesmo nome e avançaria o jogo)
    static bool IsCloseButton(VisualElement e)
    {
        var sb = new StringBuilder(); int f = 0;
        try { InspectElement(e, "SIButton", "", sb, "", ref f, 10); } catch { return false; } finally { Matched.Clear(); }
        var t = sb.ToString();
        return t.Contains("PanelHistoryClose") && !t.Contains("Continue") && !t.Contains("Holiday") && !t.Contains("Processing");
    }
    public static bool ClosePanel()
    {
        // o "X" dos painéis do FM: SIButton "buttons-controls-pc-default" dentro de "input-switch" (evento PanelHistoryClose).
        // Procura só pelo nome, sem ler eventos por reflexão (a varredura completa pesa na memória do FM).
        SI.Bindable.SIButton hit = null;
        void Go(VisualElement e, int d)
        {
            if (e == null || hit != null || d > 90) return;
            if (e.name == "buttons-controls-pc-default" && e.parent?.name == "input-switch" && Shown(e) && IsCloseButton(e)) { try { hit = e.TryCast<SI.Bindable.SIButton>(); } catch { } if (hit != null) return; }
            int n = 0; try { n = e.hierarchy.childCount; } catch { }
            for (int k = 0; k < n && hit == null; k++) { try { Go(e.hierarchy[k], d + 1); } catch { } }
        }
        try { foreach (var o in UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>())) { Go(o.TryCast<UIDocument>()?.rootVisualElement, 0); if (hit != null) break; } } catch { }
        if (hit == null) return false;
        try { hit.SimulateButtonClick(false); return true; } catch { return false; }
    }

    public static string PickerSelect(int i)
    {
        if (Picker == null) return "sem janela";
        try { Picker.SelectValue(i, true, false, false); return "selecionada a opção " + i; } catch (Exception e) { return "erro: " + (e.InnerException ?? e).Message; }
    }
    public static string PickerButton(bool confirm)
    {
        var b = confirm ? PickerConfirm : PickerCancel;
        if (b == null) return "botão não encontrado";
        try { b.SimulateButtonClick(false); return confirm ? "confirmado" : "cancelado"; } catch (Exception e) { return "erro: " + (e.InnerException ?? e).Message; }
    }

    // Clique "por dentro" num cartão (o mesmo método que o FM usa para o controle): abre a escolha da sessão
    public static string ClickCard(int k)
    {
        if (k < 0 || k >= Cards.Count) return "cartão inexistente";
        try { Cards[k].btn.SimulateButtonClick(false); return "clicado: " + Cards[k].text; }
        catch (Exception e) { return "erro: " + (e.InnerException ?? e).Message; }
    }
    static readonly string[] EventProps = { "Events", "RightClickEvents", "SelectionEvents", "LeftClickEvents", "CheckedEvents", "UncheckedEvents", "NavigatableHandleClickSubmitEvents", "InputChangedEvents", "OnSubmitEvents" };

    static readonly Dictionary<string, Type> TypeCache = new();
    static List<Type> allTypes;
    static List<Type> AllTypes => allTypes ??= AppDomain.CurrentDomain.GetAssemblies()
        .Where(a => { var n = a.GetName().Name ?? ""; return n.StartsWith("SI.") || n.StartsWith("FM."); })
        .SelectMany(a => { try { return a.GetTypes(); } catch { return Array.Empty<Type>(); } })
        .Where(t => typeof(Il2CppObjectBase).IsAssignableFrom(t)).ToList();

    public static string Dump(string filter, int max = 400)
    {
        var sb = new StringBuilder();
        int found = 0, visited = 0;
        Cards.Clear(); Picker = null; PickerConfirm = PickerCancel = null; Matched.Clear();
        try
        {
            var docs = UnityEngine.Object.FindObjectsOfType(Il2CppType.Of<UIDocument>());
            sb.AppendLine($"documentos: {docs.Length}");
            foreach (var o in docs)
            {
                var doc = o.TryCast<UIDocument>();
                var root = doc?.rootVisualElement;
                if (root == null) continue;
                Walk(root, "", sb, filter, ref found, ref visited, max);
                if (found >= max) break;
            }
        }
        catch (Exception e) { sb.AppendLine("erro: " + e.Message); }
        sb.AppendLine($"elementos vistos: {visited}, eventos listados: {found}");
        return sb.ToString();
    }

    static void Walk(VisualElement ve, string path, StringBuilder sb, string filter, ref int found, ref int visited, int max)
    {
        if (ve == null || found >= max || visited > 200000) return;
        visited++;
        string tn = "";
        try { tn = ve.GetIl2CppType()?.Name ?? ""; } catch { }
        var here = path + "/" + (string.IsNullOrEmpty(ve.name) ? tn : ve.name);
        if (tn.StartsWith("SI") || tn.StartsWith("FM") || tn.Contains("Selector") || tn.Contains("Combobox") || tn.Contains("Trigger"))
            InspectElement(ve, tn, here, sb, filter, ref found, max);
        int n = 0;
        try { n = ve.hierarchy.childCount; } catch { }
        for (int i = 0; i < n && found < max; i++)
        {
            VisualElement c = null;
            try { c = ve.hierarchy[i]; } catch { }
            Walk(c, here.Length > 300 ? here.Substring(here.Length - 300) : here, sb, filter, ref found, ref visited, max);
        }
    }

    // Lê as listas de eventos do elemento (pelo tipo real dele, via a classe de interop correspondente)
    static void InspectElement(VisualElement ve, string tn, string path, StringBuilder sb, string filter, ref int found, int max)
    {
        if (!TypeCache.TryGetValue(tn, out var wrapperType))
        {
            // só tipos que têm alguma lista de eventos; procurado uma vez por nome de tipo
            wrapperType = AllTypes.FirstOrDefault(t => t.Name == tn && EventProps.Any(pn => t.GetProperty(pn) != null));
            TypeCache[tn] = wrapperType;
        }
        if (wrapperType == null) return;
        object typed;
        try { typed = Activator.CreateInstance(wrapperType, ve.Pointer); } catch { return; }
        foreach (var pn in EventProps)
        {
            var p = wrapperType.GetProperty(pn);
            if (p == null) continue;
            object list; try { list = p.GetValue(typed); } catch { continue; }
            if (list == null) continue;
            var lt = list.GetType();
            int count; try { count = (int)lt.GetProperty("Count").GetValue(list); } catch { continue; }
            for (int i = 0; i < count && found < max; i++)
            {
                object ctx; try { ctx = lt.GetProperty("Item").GetValue(list, new object[] { i }); } catch { continue; }
                if (ctx is not Il2CppObjectBase cob) continue;
                string ctn = ""; try { ctn = cob.ObjectClass != IntPtr.Zero ? Il2CppInterop.Runtime.IL2CPP.il2cpp_class_get_name(cob.ObjectClass) is var np && np != IntPtr.Zero ? System.Runtime.InteropServices.Marshal.PtrToStringAnsi(np) : "" : ""; } catch { }
                var line = new StringBuilder($"{path} [{tn}.{pn}#{i}] {ctn}");
                if (ctn.StartsWith("EventToPlugin"))
                {
                    var et = ctn == "EventToPluginBoundIdContext" ? typeof(FM.GamePlugin.EventToPluginBoundIdContext) : typeof(FM.GamePlugin.EventToPluginContext);
                    object ec; try { ec = Activator.CreateInstance(et, cob.Pointer); } catch { continue; }
                    foreach (var fn in new[] { "m_id", "m_idBindingValue", "m_dataToSendBinding", "m_idBinding", "m_targetReference", "m_bindingValueReference", "m_targetHandler" })
                    {
                        var fp = et.GetProperty(fn); if (fp == null) continue;
                        string v; try { v = Show(fp.GetValue(ec)); } catch (Exception e) { v = "!" + e.GetType().Name; }
                        line.Append($" {fn}<{fp.PropertyType.Name}>={v}");
                    }
                }
                if (ctn == "EventToPluginContext" && line.ToString().Contains("EventFmxSelectTrainingSession") && pn == "Events")
                {
                    try
                    {
                        var btn = ve.TryCast<SI.Bindable.SIButton>();
                        var day = ve.parent?.parent?.parent;
                        var txt = TextOf(ve) + "  @  " + TextOf(day, 80);
                        if (btn != null) { Cards.Add((btn, txt)); line.Insert(0, $"CARTAO#{Cards.Count - 1} «{txt}» "); }
                    }
                    catch { }
                }
                var ls = line.ToString();
                try
                {
                    if (ls.Contains("EventFmxConfirmTrainingSessionFromCard")) Picker = ve.TryCast<SI.Bindable.SIRadioGroup>();
                    if (ls.Contains("EventFmxCommitTrainingWeekFromCard")) PickerConfirm = ve.TryCast<SI.Bindable.SIButton>();
                    if (ls.Contains("EventFmxCancelTrainingWeekEditFromCard")) PickerCancel = ve.TryCast<SI.Bindable.SIButton>();
                }
                catch { }
                var s = line.ToString();
                if (filter != "" && s.IndexOf(filter, StringComparison.OrdinalIgnoreCase) < 0) continue;
                Matched.Add(ve);
                sb.AppendLine(s); found++;
            }
        }
    }

    static string Show(object v, int depth = 0)
    {
        if (v == null) return "null";
        try
        {
            var vt = v.GetType();
            // estrutura (valor): abre os campos/propriedades públicos, um nível
            if (vt.IsValueType && !vt.IsPrimitive && !vt.IsEnum && depth < 2)
            {
                var parts = new List<string>();
                foreach (var f in vt.GetFields()) { try { parts.Add(f.Name + "=" + Show(f.GetValue(v), depth + 1)); } catch { } }
                foreach (var pr in vt.GetProperties()) { if (pr.GetIndexParameters().Length > 0) continue; try { parts.Add(pr.Name + "=" + Show(pr.GetValue(v), depth + 1)); } catch { } }
                return "{" + string.Join(", ", parts) + "}";
            }
            // caminho de dados do FM (BindingPath): mostra o texto do caminho
            var pathProp = vt.GetProperty("Path") ?? vt.GetProperty("m_path");
            if (pathProp != null && depth < 2) { try { return "path:" + Show(pathProp.GetValue(v), depth + 1); } catch { } }
            if (v is string str) return "\"" + str + "\"";
            if (v is Il2CppObjectBase b)
            {
                var s = b.ToString();
                try { var cs = b.Cast<Il2CppSystem.Object>().ToString(); if (!string.IsNullOrEmpty(cs)) s = cs; } catch { }
                return s.Length > 160 ? s.Substring(0, 160) : s;
            }
            return v.ToString();
        }
        catch { return "?"; }
    }
}
