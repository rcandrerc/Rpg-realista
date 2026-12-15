# Executa um pedido do Claude na tela do VRoid Studio (máquina Windows do GitHub) e guarda o resultado numa pasta,
# que a ação acao/index.js envia como artefato. Pedido: {"passos": [...], "ls": [pastas], "arquivos": [caminhos]}.
# Passo: {"t": "clique"|"mover"|"arrastar"|"rolar"|"tecla"|"texto"|"esperar", ...}.
import json, os, shutil, subprocess, sys, time
import pyautogui
from PIL import ImageGrab

pyautogui.FAILSAFE = False
pedido = json.load(open(sys.argv[1], encoding="utf-8"))
saida = sys.argv[2]
os.makedirs(saida, exist_ok=True)
log = []
for a in pedido.get("passos", []):
    t = a.get("t")
    try:
        if t == "clique":
            pyautogui.click(a["x"], a["y"], clicks=a.get("n", 1), button=a.get("b", "left"))
        elif t == "mover":
            pyautogui.moveTo(a["x"], a["y"])
        elif t == "arrastar":
            pyautogui.moveTo(a["x"], a["y"])
            pyautogui.dragTo(a["x2"], a["y2"], duration=a.get("d", 0.4), button=a.get("b", "left"))
        elif t == "rolar":
            pyautogui.moveTo(a["x"], a["y"])
            pyautogui.scroll(a["n"])
        elif t == "tecla":
            pyautogui.hotkey(*a["k"])
        elif t == "texto":
            pyautogui.write(a["s"], interval=0.02)
        elif t == "ps":
            r = subprocess.run(["pwsh", "-NoProfile", "-Command", a["c"]], capture_output=True, text=True, timeout=a.get("lim", 300))
            log.append(["ps", r.returncode, r.stdout[-4000:], r.stderr[-2000:]])
        elif t == "foto":
            ImageGrab.grab().convert("RGB").save(os.path.join(saida, a.get("nome", "f%d" % len(log)) + ".jpg"), "JPEG", quality=85)
        time.sleep(a.get("espera", 0.4))
        log.append([t, "ok"])
    except Exception as e:
        log.append([t, repr(e)])
for d in pedido.get("ls", []):
    try:
        r = []
        for raiz, pastas, nomes in os.walk(os.path.expandvars(d)):
            for n in nomes:
                c = os.path.join(raiz, n)
                r.append([c, os.path.getsize(c)])
            if len(r) > 3000:
                break
        log.append(["ls", d, r])
    except Exception as e:
        log.append(["ls", d, repr(e)])
for c in pedido.get("arquivos", []):
    try:
        shutil.copy(os.path.expandvars(c), saida)
        log.append(["arquivo", c, "ok"])
    except Exception as e:
        log.append(["arquivo", c, repr(e)])
ImageGrab.grab().convert("RGB").save(os.path.join(saida, "tela.jpg"), "JPEG", quality=int(pedido.get("q", 80)))
json.dump(log, open(os.path.join(saida, "log.json"), "w", encoding="utf-8"))
