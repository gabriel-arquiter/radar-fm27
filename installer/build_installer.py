"""Gera dist\\Instalar Radar FM27.exe (instalador único).

Uso: python build_installer.py
Monta o pacote a partir de:
  - BepInEx da pasta do jogo desta máquina (sem interop/cache/dados, que cada PC gera ou cria sozinho)
  - plugin RadarFM27.dll (compilado de app/RadarPlugin) + página (app/web)
  - app Radar FM27.exe (Launcher.cs) + inicio.html + ícone
"""
import os, re, shutil, subprocess, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
ROOT = os.path.dirname(APP)
GAME = os.environ.get("RADAR_GAME_DIR", r"D:\SteamLibrary\steamapps\common\Football Manager 27")
DOTNET = os.environ.get("DOTNET", r"D:\ferramentas\dotnet\dotnet.exe")
FW = r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319"
CSC = os.path.join(FW, "csc.exe")
BUILD = os.path.join(HERE, "build")
DIST = os.path.join(ROOT, "dist")
VERSION = open(os.path.join(APP, "VERSION"), encoding="utf-8").read().strip()
REPO = os.environ.get("RADAR_REPO", "gabriel-arquiter/radar-fm27")
# fora do repositório (que é a pasta app\) e fora do AppData: apps empacotados do Windows redirecionam o AppData
KEY_DIR = os.environ.get("RADAR_KEY_DIR", os.path.join(ROOT, "chave-publicacao"))
KEY_PRIV = os.path.join(KEY_DIR, "chave-atualizacao-PRIVADA.xml")
KEY_PUB = os.path.join(KEY_DIR, "chave-atualizacao-publica.xml")


def run(cmd):
    print(">", " ".join(cmd) if isinstance(cmd, list) else cmd)
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = (r.stdout or "") + (r.stderr or "")
    if r.returncode != 0 or re.search(r"error CS|error MSB", out):
        print(out[-4000:]); sys.exit("falhou")
    return out


def clean(d):
    # só apaga dentro da pasta de build do instalador
    assert os.path.abspath(d).startswith(os.path.abspath(HERE)) and d.endswith("build")
    if os.path.isdir(d): shutil.rmtree(d)


def csc(out, sources, refs, icon, target="winexe", resources=()):
    cmd = [CSC, "/nologo", "/optimize+", f"/target:{target}", f"/out:{out}", f"/win32icon:{icon}"]
    cmd += [f"/reference:{os.path.join(FW, r)}" for r in refs]
    cmd += [f"/resource:{r},{os.path.basename(r)}" for r in resources]
    cmd += sources
    run(cmd)


def main():
    # 0) teste da página com os dados do save aberto: uma tela quebrada ou com NaN não vira versão
    if os.environ.get("RADAR_PULAR_TESTE") != "1":
        r = subprocess.run([sys.executable, os.path.join(HERE, "teste_web.py")])
        if r.returncode != 0:
            sys.exit("teste da página falhou: nada foi gerado (RADAR_PULAR_TESTE=1 pula o teste)")
    clean(BUILD)
    os.makedirs(os.path.join(BUILD, "app"))
    os.makedirs(DIST, exist_ok=True)
    ico = os.path.join(HERE, "radar.ico")
    # chave das atualizações: a privada fica só neste PC (fora do repositório); o app leva a pública
    signer = os.path.join(BUILD, "Assinar.exe")
    csc(signer, [os.path.join(HERE, "Assinar.cs")], [], ico, target="exe")
    if not os.path.exists(KEY_PRIV):
        run([signer, "gerar", KEY_PRIV, KEY_PUB]); print("chave nova criada em", KEY_DIR, "(faça backup)")
    pub = open(KEY_PUB, encoding="utf-8").read().strip()
    info = os.path.join(BUILD, "AppInfo.cs")
    open(info, "w", encoding="utf-8").write(f'static class AppInfo {{ public const string Version = "{VERSION}"; public const string Repo = "{REPO}"; public const string PublicKey = "{pub}"; }}' + "\n")

    # 1) plugin
    run([DOTNET, "build", os.path.join(APP, "RadarPlugin", "RadarPlugin.csproj"), "-c", "Release", "-o", os.path.join(BUILD, "plugin"), f"-p:GameDir={GAME}"])
    plugin_dll = os.path.join(BUILD, "plugin", "RadarFM27.dll")

    # 2) app (janela)
    exe = os.path.join(BUILD, "app", "Radar FM27.exe")
    csc(exe, [os.path.join(HERE, "Launcher.cs"), info], ["System.Windows.Forms.dll", "System.Drawing.dll", "System.IO.Compression.dll", "System.IO.Compression.FileSystem.dll"], ico)
    shutil.copy(os.path.join(HERE, "inicio.html"), os.path.join(BUILD, "app"))
    shutil.copy(ico, os.path.join(BUILD, "app"))
    for f in ["icon.png", "icon.svg", "icon-192.png"]:
        shutil.copy(os.path.join(APP, "web", f), os.path.join(BUILD, "app"))

    # 3) pacote
    payload = os.path.join(BUILD, "payload.zip")
    n = {"bepinex": 0, "plugin": 0, "app": 0}
    with zipfile.ZipFile(payload, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        def add(src, arc, kind):
            z.write(src, arc); n[kind] += 1
        # BepInEx: arquivos da raiz + dotnet + core + unity-libs + config (console desligado)
        for f in ["winhttp.dll", "doorstop_config.ini", ".doorstop_version", "changelog.txt"]:
            add(os.path.join(GAME, f), "bepinex/" + f, "bepinex")
        # unity-libs ficam de fora (bibliotecas da Unity): o BepInEx baixa sozinho na primeira vez que o FM abre
        for sub in ["dotnet", r"BepInEx\core"]:
            base = os.path.join(GAME, sub)
            for dp, _, files in os.walk(base):
                for f in files:
                    full = os.path.join(dp, f)
                    add(full, "bepinex/" + os.path.relpath(full, GAME).replace("\\", "/"), "bepinex")
        for d in ["BepInEx/plugins/", "BepInEx/patchers/", "BepInEx/config/"]:
            z.writestr("bepinex/" + d, ""); n["bepinex"] += 1
        cfg = open(os.path.join(GAME, r"BepInEx\config\BepInEx.cfg"), encoding="utf-8").read()
        cfg = re.sub(r"(\[Logging\.Console\][^\[]*?Enabled = )true", r"\1false", cfg, flags=re.S)
        z.writestr("bepinex/BepInEx/config/BepInEx.cfg", cfg); n["bepinex"] += 1
        z.writestr("bepinex/BepInEx/LEIA-ME BepInEx.txt",
                   "BepInEx 6 (IL2CPP) - carregador de plugins para jogos Unity.\n"
                   "Licença LGPL-2.1. Código e licença: https://github.com/BepInEx/BepInEx\n"
                   "Instalado pelo Radar FM27. Para remover, use o desinstalador do Radar FM27.\n")
        # plugin + página
        add(plugin_dll, "plugin/RadarFM27.dll", "plugin")
        z.writestr("plugin/version.txt", VERSION); n["plugin"] += 1
        web = os.path.join(APP, "web")
        for dp, _, files in os.walk(web):
            for f in files:
                full = os.path.join(dp, f)
                add(full, "plugin/web/" + os.path.relpath(full, web).replace("\\", "/"), "plugin")
        # app
        for f in os.listdir(os.path.join(BUILD, "app")):
            add(os.path.join(BUILD, "app", f), "app/" + f, "app")
    print("pacote:", n, f"{os.path.getsize(payload) / 1e6:.1f} MB")

    # 4) instalador
    out = os.path.join(DIST, "Instalar Radar FM27.exe")
    csc(out, [os.path.join(HERE, "Installer.cs"), info],
        ["System.Windows.Forms.dll", "System.Drawing.dll", "System.IO.Compression.dll", "System.IO.Compression.FileSystem.dll", "System.Core.dll"],
        ico, resources=[payload])
    print("ok:", out, f"{os.path.getsize(out) / 1e6:.1f} MB")

    # 5) pacote de atualização (o app baixa do GitHub Releases): só plugin/ e app/
    upd = os.path.join(DIST, "radar-update.zip")
    with zipfile.ZipFile(payload) as src, zipfile.ZipFile(upd, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as dst:
        for it in src.infolist():
            if it.filename.startswith(("plugin/", "app/")):
                dst.writestr(it, src.read(it.filename))
    run([signer, "assinar", KEY_PRIV, upd, upd + ".sig"])
    print("ok:", upd, f"{os.path.getsize(upd) / 1e6:.1f} MB", "versão", VERSION, "(assinado)")


if __name__ == "__main__":
    main()
