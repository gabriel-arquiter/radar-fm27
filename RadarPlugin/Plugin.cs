using BepInEx;
using BepInEx.Unity.IL2CPP;

namespace RadarFM;

// Plugin definitivo: sobe o Radar (motor + servidor em 127.0.0.1:8765) quando o FM abre.
[BepInPlugin("radar.fm27", "Radar FM27", RadarVersao.Valor)]   // versão do arquivo VERSION
public class RadarPlugin : BasePlugin
{
    public override void Load()
    {
        try { SetAsideOldServices(); } catch (System.Exception e) { Log.LogWarning("radar-run: " + e.Message); }
        try { Log.LogInfo(RadarScript.Entry.Run()); }
        catch (System.Exception e) { Log.LogError("Radar FM27 não iniciou: " + e); }
    }

    // O Radar Host (só no PC de desenvolvimento) executa toda svc*.dll de radar-run quando o FM abre, e ela desliga
    // este plugin para assumir o lugar. Uma DLL de teste mais velha que o plugin instalado vai para "antigos".
    void SetAsideOldServices()
    {
        var run = System.IO.Path.Combine(Paths.BepInExRootPath, "radar-run");
        if (!System.IO.Directory.Exists(run)) return;
        var mine = System.IO.File.GetLastWriteTimeUtc(typeof(RadarPlugin).Assembly.Location);
        foreach (var f in System.IO.Directory.GetFiles(run, "svc*.dll"))
        {
            if (System.IO.File.GetLastWriteTimeUtc(f) >= mine) continue;
            var old = System.IO.Path.Combine(run, "antigos"); System.IO.Directory.CreateDirectory(old);
            System.IO.File.Move(f, System.IO.Path.Combine(old, System.IO.Path.GetFileName(f)), true);
            Log.LogInfo("DLL de teste antiga guardada: " + System.IO.Path.GetFileName(f));
        }
    }
}
