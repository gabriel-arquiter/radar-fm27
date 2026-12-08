using System;
using System.Runtime.InteropServices;
using System.Threading;

namespace RadarFM;

// Alt+A com o FM em primeiro plano chama o Analista da janela do Radar.
// Só lê o estado das teclas no Windows, numa thread própria: não instala gancho, não engole a tecla e não toca no jogo.
// O contador começa no relógio (ms): depois de reiniciar o FM, o número novo fica longe do antigo e não vale como toque.
public static class Hotkey
{
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);

    static long count = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    static bool Down(int k) => (GetAsyncKeyState(k) & 0x8000) != 0;

    public static void Start(Func<bool> stop)
    {
        new Thread(() =>
        {
            bool was = true;   // tecla já apertada ao iniciar não conta
            while (!stop())
            {
                try
                {
                    bool now = Down(0x41) && Down(0x12) && !Down(0x11) && !Down(0x10);   // A + Alt, sem Ctrl nem Shift
                    if (now && !was) { GetWindowThreadProcessId(GetForegroundWindow(), out var pid); if (pid == (uint)Environment.ProcessId) Interlocked.Increment(ref count); }
                    was = now;
                }
                catch { }
                Thread.Sleep(30);
            }
        }) { IsBackground = true, Name = "RadarFM.Hotkey" }.Start();
    }

    // espera até 20 s por um toque novo; quem chega sem número recebe o atual na hora
    public static (long n, bool hit) Wait(long seen, Func<bool> stop)
    {
        var end = Environment.TickCount64 + 20000;
        while (true)
        {
            long n = Interlocked.Read(ref count), d = n - seen;
            if (d != 0) return (n, d > 0 && d <= 3);
            if (stop() || Environment.TickCount64 > end) return (n, false);
            Thread.Sleep(40);
        }
    }
}
