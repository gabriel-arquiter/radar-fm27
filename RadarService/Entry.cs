using System;
using System.IO;
using System.Net.Http;
using HarmonyLib;
using SI.Bindable;

// O Radar Host (plugin de desenvolvimento) procura RadarScript.Entry.Run().
namespace RadarScript;

public static class Entry
{
    static Harmony harmony;
    static RadarFM.Engine engine;
    static RadarFM.Server server;
    static bool stopped;

    public static string Run()
    {
        // 1) Para uma versão anterior do serviço, se estiver rodando.
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(1.5) };
            http.GetAsync($"http://127.0.0.1:{RadarFM.Server.Port}/api/_stop").Wait(1500);
        }
        catch { }

        // 2) Remove escutas antigas dos testes.
        // o espião de bindings (removido em 1.3.4) derrubou o FM: desfaz qualquer gancho que tenha sobrado no processo
        try { new Harmony("radar.spy").UnpatchSelf(); } catch { }
        try { new Harmony("radar.cleanup").Unpatch(AccessTools.Method(typeof(FM.GamePlugin.GameInteropSubsystem), "OpenChannel"), HarmonyPatchType.All, "*"); } catch { }

        // 3) Sobe o motor (thread do jogo) e o servidor (thread própria).
        // Página: a do plugin instalado (BepInEx\plugins\RadarFM27\web). Em desenvolvimento,
        // BepInEx\radar-dev-web.txt aponta para a pasta de trabalho (edições aparecem na hora).
        var webRoot = Path.Combine(BepInEx.Paths.PluginPath, "RadarFM27", "web");
        bool devMode = false;
        try
        {
            var dev = Path.Combine(BepInEx.Paths.BepInExRootPath, "radar-dev-web.txt");
            if (File.Exists(dev)) { var d = File.ReadAllText(dev).Trim(); if (Directory.Exists(d)) { webRoot = d; devMode = true; } }
        }
        catch { }
        try { RadarFM.RadarOverlay.Boot(); } catch { }
        engine = new RadarFM.Engine();
        server = new RadarFM.Server(engine, webRoot, devMode);
        for (int i = 0; ; i++)
        {
            try { server.Start(); break; }
            catch when (i < 10) { System.Threading.Thread.Sleep(200); }
        }
        harmony = new Harmony("radar.service." + DateTime.Now.Ticks);
        harmony.Patch(AccessTools.Method(typeof(Bindings), "Update"), prefix: new HarmonyMethod(typeof(Entry).GetMethod(nameof(Tick))));
        return $"Radar FM rodando em http://127.0.0.1:{RadarFM.Server.Port} (página em {webRoot})";
    }

    public static void Tick(Bindings __instance)
    {
        if (stopped) return;
        if (server.StopRequested)
        {
            stopped = true;
            try { engine.Cleanup(); } catch { }
            try { RadarFM.RadarOverlay.Cleanup(); } catch { }
            harmony.UnpatchSelf();
            engine = null; server = null;   // solta a base de jogadores: a versão nova carrega a dela
            return;
        }
        try { RadarFM.RadarOverlay.Tick(); } catch { }
        try { engine.Tick(__instance); }
        catch (Exception e)
        {
            engine.Phase = "erro: " + e.GetType().Name + " " + e.Message;
            try { engine.Cleanup(); } catch { }
            try { File.AppendAllText(Path.Combine(BepInEx.Paths.BepInExRootPath, "radar-run", "servico-erros.txt"), DateTime.Now + " " + e + "\n"); } catch { }
        }
    }
}
