using System;
using System.Collections.Concurrent;
using System.Linq;
using System.Reflection;
using HarmonyLib;
using SI.Bindable;

namespace RadarFM;

// Diagnóstico: grava, por um tempo, os caminhos que a interface do FM liga (Bind) e escreve (Set).
// Serve para descobrir como uma tela do jogo altera dados (ex.: trocar uma sessão de treino).
// /api/_spy/<segundos>[/<filtro>] liga; /api/_spylog devolve o que foi gravado.
public static class Spy
{
    static Harmony h;
    static DateTime until;
    static string filter = "";
    public static readonly ConcurrentQueue<string> Log = new();

    public static void Start(int seconds, string flt)
    {
        until = DateTime.Now.AddSeconds(seconds);
        filter = (flt ?? "").ToLowerInvariant();
        while (Log.TryDequeue(out _)) { }
        if (h != null) return;
        h = new Harmony("radar.spy");
        var pre = new HarmonyMethod(typeof(Spy).GetMethod(nameof(Pre), BindingFlags.Static | BindingFlags.NonPublic));
        foreach (var m in typeof(Bindings).GetMethods())
        {
            var ps = m.GetParameters();
            if (m.IsGenericMethod || ps.Length == 0 || !ps[0].ParameterType.FullName.Replace("&", "").StartsWith("Il2CppSystem.ReadOnlySpan")) continue;
            if ((m.Name == "Set" && ps.Length == 4) || (m.Name == "Bind" && ps.Length == 3))
                try { h.Patch(m, prefix: pre); Log.Enqueue("ok patch " + m); } catch (Exception e) { Log.Enqueue("falhou " + m + ": " + e.Message); }
        }
        // lista os métodos de escrita do Bindings (para achar outro ponto de escuta)
        foreach (var m in typeof(Bindings).GetMethods().Where(x => x.Name.Contains("Set") || x.Name.Contains("Notify") || x.Name.Contains("Change") || x.Name.Contains("Write")))
            Log.Enqueue("metodo " + m);
        // Não escutar Set/SetInternal por chave: são chamados milhares de vezes por quadro
        // e escutá-los derrubou o FM (01/12/2026). Só os pontos de entrada por texto (seguros).
    }

    public static void Stop() { try { h?.UnpatchSelf(); } catch { } h = null; }

    public static string KeyText(object k)
    {
        if (k == null) return "null";
        var t = k.GetType();
        var parts = t.GetProperties(BindingFlags.Public | BindingFlags.Instance).Where(p => p.GetIndexParameters().Length == 0 && p.PropertyType.IsPrimitive)
            .Select(p => { try { return p.Name + "=" + p.GetValue(k); } catch { return p.Name + "=?"; } });
        return string.Join(",", parts);
    }
    static void PreKey(MethodBase __originalMethod, object[] __args)
    {
        if (DateTime.Now > until) return;
        try
        {
            var tv = __args.OfType<SI.Core.TypedValue>().FirstOrDefault();
            string val = tv == null ? "" : Fm.Clean(tv.AsString() ?? "") + " <" + (tv.Get()?.GetIl2CppType()?.FullName ?? "?") + ">";
            var path = __args.Length > 1 && __args[1] != null && __args[1].GetType().FullName.StartsWith("Il2CppSystem.ReadOnlySpan") ? " +" + __args[1] : "";
            if (path.Contains("radar.")) return;
            if (Log.Count < 4000) Log.Enqueue($"{DateTime.Now:HH:mm:ss} {__originalMethod.Name.ToLower()}[key {KeyText(__args[0])}]{path} = {val}");
        }
        catch (Exception e) { if (Log.Count < 4000) Log.Enqueue("erro " + e.Message); }
    }

    static void Pre(MethodBase __originalMethod, object[] __args)
    {
        if (DateTime.Now > until) return;
        try
        {
            var path = __args[0]?.ToString() ?? "";
            if (path.StartsWith("radar.")) return;   // os do próprio Radar
            var lp = path.ToLowerInvariant();
            if (filter != "" && !filter.Split('|').Any(f => lp.Contains(f))) return;
            string val = "";
            if (__originalMethod.Name == "Set" && __args.Length > 1 && __args[1] is SI.Core.TypedValue tv)
            {
                try { val = " = " + Fm.Clean(tv.AsString() ?? "") + " <" + (tv.Get()?.GetIl2CppType()?.FullName ?? "?") + ">"; } catch { val = " = ?"; }
            }
            if (Log.Count < 4000) Log.Enqueue($"{DateTime.Now:HH:mm:ss} {__originalMethod.Name.ToLower()} {path}{val}");
        }
        catch { }
    }
}
