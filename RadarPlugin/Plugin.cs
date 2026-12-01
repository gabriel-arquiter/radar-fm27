using BepInEx;
using BepInEx.Unity.IL2CPP;

namespace RadarFM;

// Plugin definitivo: sobe o Radar (motor + servidor em 127.0.0.1:8765) quando o FM abre.
[BepInPlugin("radar.fm27", "Radar FM27", RadarVersao.Valor)]   // versão do arquivo VERSION
public class RadarPlugin : BasePlugin
{
    public override void Load()
    {
        try { Log.LogInfo(RadarScript.Entry.Run()); }
        catch (System.Exception e) { Log.LogError("Radar FM27 não iniciou: " + e); }
    }
}
