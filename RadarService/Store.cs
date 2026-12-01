using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;

namespace RadarFM;

// Guarda a última leitura da base em disco, para o Radar abrir na hora com ela
// na próxima vez que o FM for aberto. Um arquivo por clube/técnico (um por save).
public static class Store
{
    public static string Dir => Path.Combine(BepInEx.Paths.BepInExRootPath, "radar-data");

    static string FileFor(string club, string manager)
    {
        var key = string.Concat((manager + "_" + club).Select(c => char.IsLetterOrDigit(c) ? c : '_'));
        return Path.Combine(Dir, $"base_{key}.json");
    }

    public class Snapshot
    {
        public string Club { get; set; }
        public string Manager { get; set; }
        public DateTime SavedAt { get; set; }
        public List<Dictionary<string, object>> Rows { get; set; }
    }

    // Grava numa thread de fundo (as linhas não mudam depois de prontas).
    public static void SaveAsync(string club, string manager, List<Dictionary<string, object>> rows, Action<string> log)
    {
        var snap = new Snapshot { Club = club, Manager = manager, SavedAt = DateTime.Now, Rows = rows };
        Task.Run(() =>
        {
            try
            {
                Directory.CreateDirectory(Dir);
                var path = FileFor(club, manager);
                var tmp = path + ".tmp";
                using (var fs = File.Create(tmp)) JsonSerializer.Serialize(fs, snap);
                File.Move(tmp, path, true);
                log?.Invoke($"base salva em {path}");
            }
            catch (Exception e) { log?.Invoke("falha ao salvar a base: " + e.Message); }
        });
    }

    // Lê numa thread de fundo e entrega as linhas convertidas para tipos simples.
    public static Task<Snapshot> LoadAsync(string club, string manager) => Task.Run(() =>
    {
        var path = FileFor(club, manager);
        if (!File.Exists(path)) return null;
        using var fs = File.OpenRead(path);
        using var doc = JsonDocument.Parse(fs);
        var root = doc.RootElement;
        var snap = new Snapshot
        {
            Club = root.GetProperty("Club").GetString(),
            Manager = root.GetProperty("Manager").GetString(),
            SavedAt = root.GetProperty("SavedAt").GetDateTime(),
            Rows = new List<Dictionary<string, object>>(),
        };
        foreach (var r in root.GetProperty("Rows").EnumerateArray())
        {
            var row = new Dictionary<string, object>();
            foreach (var p in r.EnumerateObject())
                row[p.Name] = p.Value.ValueKind switch
                {
                    JsonValueKind.Number => p.Value.GetDouble(),
                    JsonValueKind.True => true,
                    JsonValueKind.False => false,
                    JsonValueKind.String => p.Value.GetString(),
                    _ => null,
                };
            snap.Rows.Add(row);
        }
        return snap;
    });
}
