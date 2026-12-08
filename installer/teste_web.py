"""Teste automático da página do Radar, antes de cada versão.

Uso: python teste_web.py   (o FM precisa estar aberto com um save, e o Radar respondendo em 127.0.0.1:8765)
Abre a página num Chrome/Edge sem janela com ?selftest=1: o teste (web/teste.js) passa por todas as telas com os
dados reais e com cada dado faltando, e devolve as falhas. Sai com código 1 se alguma tela quebrar ou mostrar
NaN/undefined/null. O build_installer.py chama este teste e para se ele falhar (RADAR_PULAR_TESTE=1 pula).
"""
import json, os, re, shutil, subprocess, sys, tempfile, urllib.request

URL = os.environ.get("RADAR_URL", "http://127.0.0.1:8765")
BROWSERS = [r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"]


def main():
    try:
        st = json.load(urllib.request.urlopen(URL + "/api/status", timeout=5))
    except Exception as e:
        print(f"Teste: o Radar não respondeu em {URL} ({e}). Abra o FM com um save e rode de novo.")
        return 2
    if st.get("live"):
        print("Teste: há uma partida ao vivo; rode o teste depois dela.")
        return 2
    exe = next((b for b in BROWSERS if os.path.isfile(b)), None)
    if not exe:
        print("Teste: Chrome ou Edge não encontrado.")
        return 2
    prof = tempfile.mkdtemp(prefix="radar-teste-")
    try:
        cmd = [exe, "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", f"--user-data-dir={prof}",
               "--window-size=1500,1000", "--virtual-time-budget=180000", "--dump-dom", URL + "/?selftest=1#inicio"]
        r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=600)
    except subprocess.TimeoutExpired:
        print("Teste: o navegador não terminou em 10 minutos.")
        return 1
    finally:
        shutil.rmtree(prof, ignore_errors=True)
    m = re.search(r'<pre id="selftest">(.*?)</pre>', r.stdout or "", re.S)
    if not m:
        print("Teste: a página não devolveu resultado.")
        print((r.stderr or "")[-1500:])
        return 1
    txt = m.group(1).replace("&quot;", '"').replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")
    res = json.loads(txt)
    print(f"Teste: {res.get('telas', 0)} telas em {res.get('cenarios', 0)} cenários, {res.get('total', 0)} falha(s).")
    for f in res.get("falhas", []):
        print(f"  [{f.get('cen')}] {f.get('tela')}: {f.get('erro')}")
    return 0 if res.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
