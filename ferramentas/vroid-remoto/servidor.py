# Tela remota do VRoid Studio numa máquina Windows do GitHub (André 2026-12-15): o Claude vê a tela e clica daqui.
# Só responde a quem manda a chave (cabeçalho X-Chave). A chave nasce na máquina e só sai no registro cifrada com a
# chave pública do Claude (chave-publica.pem), então ninguém que leia o registro público consegue usar a tela.
import http.server, io, json, os, sys, threading, time, urllib.parse
import pyautogui
from PIL import ImageGrab

pyautogui.FAILSAFE = False
CHAVE = sys.argv[1]
PASTA = os.path.expanduser("~")
fim = threading.Event()

class H(http.server.BaseHTTPRequestHandler):
    def _ok(self, corpo, tipo="application/json"):
        self.send_response(200)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def _chave(self):
        if self.headers.get("X-Chave") != CHAVE:
            self.send_response(403)
            self.end_headers()
            return False
        return True

    def do_GET(self):
        if not self._chave():
            return
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        if u.path == "/tela":
            im = ImageGrab.grab()
            b = io.BytesIO()
            if q.get("png"):
                im.save(b, "PNG")
                self._ok(b.getvalue(), "image/png")
            else:
                im.convert("RGB").save(b, "JPEG", quality=int(q.get("q", ["80"])[0]))
                self._ok(b.getvalue(), "image/jpeg")
        elif u.path == "/ls":
            d = q.get("d", [PASTA])[0]
            r = []
            for n in sorted(os.listdir(d)):
                c = os.path.join(d, n)
                r.append([n, os.path.isdir(c), os.path.getsize(c) if os.path.isfile(c) else 0])
            self._ok(json.dumps(r).encode())
        elif u.path == "/arquivo":
            with open(q["c"][0], "rb") as f:
                self._ok(f.read(), "application/octet-stream")
        else:
            self._ok(b"{}")

    def do_POST(self):
        if not self._chave():
            return
        n = int(self.headers.get("Content-Length", "0"))
        a = json.loads(self.rfile.read(n) or b"{}")
        t = a.get("t")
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
        elif t == "fim":
            fim.set()
        time.sleep(a.get("espera", 0.3))
        self._ok(b'{"ok":true}')

    def log_message(self, *x):
        pass

s = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), H)
threading.Thread(target=s.serve_forever, daemon=True).start()
fim.wait()
s.shutdown()
