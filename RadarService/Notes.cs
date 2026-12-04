using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;

namespace RadarFM;

// Anotações da tela guardadas no PC (por técnico e clube), para não depender do navegador:
// as previsões do Radar (e o placar de acertos), o último escudo visto e o que mais a tela quiser lembrar.
// Cada espaço ("ns") é um dicionário chave → JSON pequeno. Limites para um arquivo nunca crescer sem fim.
public static class Notes
{
    const int MaxKey = 100, MaxValue = 4000, MaxEntries = 400;
    static readonly object L = new();

    static string Safe(string s) => string.Concat((s ?? "").Select(c => char.IsLetterOrDigit(c) ? c : '_'));
    static string FileFor(string club, string manager, string ns) => Path.Combine(Store.Dir, $"notes_{Safe(manager + "_" + club)}_{Safe(ns)}.json");
    public static bool ValidNs(string ns) => !string.IsNullOrEmpty(ns) && ns.Length <= 24 && ns.All(c => c >= 'a' && c <= 'z');

    static Dictionary<string, JsonElement> Load(string path)
    {
        try { if (File.Exists(path)) return JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(File.ReadAllText(path)) ?? new(); }
        catch { }
        return new();
    }

    public static string Get(string club, string manager, string ns)
    {
        if (string.IsNullOrEmpty(club)) return "{}";
        lock (L) return JsonSerializer.Serialize(Load(FileFor(club, manager, ns)));
    }

    // value vazio apaga a chave
    public static bool Set(string club, string manager, string ns, string key, string value)
    {
        if (string.IsNullOrEmpty(club) || string.IsNullOrEmpty(key) || key.Length > MaxKey || (value ?? "").Length > MaxValue) return false;
        JsonElement el = default;
        if (!string.IsNullOrEmpty(value)) { try { el = JsonDocument.Parse(value).RootElement.Clone(); } catch { return false; } }
        lock (L)
        {
            var path = FileFor(club, manager, ns);
            var d = Load(path);
            if (string.IsNullOrEmpty(value)) d.Remove(key); else d[key] = el;
            // passou do limite: sai a chave mais antiga em ordem alfabética (as chaves de data começam pelo dia)
            foreach (var k in d.Keys.OrderBy(k => k, StringComparer.Ordinal).Take(Math.Max(0, d.Count - MaxEntries)).ToList()) d.Remove(k);
            Directory.CreateDirectory(Store.Dir);
            File.WriteAllText(path + ".tmp", JsonSerializer.Serialize(d));
            File.Move(path + ".tmp", path, true);
        }
        return true;
    }
}
