# Grão e relevo na textura (André 2026-12-14: golem de pedra e dragão pareciam "desenho chapado" perto do golem de magma).
# Sem mexer no shader (mapa de normais custaria varyings: PowerVR do G54): o relevo vai pintado na cor.
#  - grão: ruído fino em várias escalas (como os pontinhos do magma) + o próprio detalhe fino da textura reforçado;
#  - relevo: sombra/luz de um "alto-relevo" tirado do claro/escuro da textura e cavidades mais escuras;
#  - contraste: meios-tons um pouco mais escuros.
# Uso: grao.py ENTRADA.jpg SAIDA.jpg [lado=2048] [forca=1.0]
import sys, numpy as np
from PIL import Image, ImageFilter
ent, sai = sys.argv[1:3]; lado = int(sys.argv[3]) if len(sys.argv) > 3 else 2048; F = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
I = Image.open(ent).convert('RGB')
if I.size[0] != lado: I = I.resize((lado, lado), Image.LANCZOS)
a = np.asarray(I).astype(np.float32) / 255
L = a @ np.array([0.299, 0.587, 0.114], np.float32)
from scipy.ndimage import gaussian_filter
def borra(x, r): return gaussian_filter(x.astype(np.float32), r)
rng = np.random.default_rng(7)
def ruido(c):
    n = rng.random((lado // c + 2, lado // c + 2)).astype(np.float32)
    return np.asarray(Image.fromarray(n, 'F').resize((lado, lado), Image.BICUBIC), np.float32)[:lado, :lado]
k = lado / 2048
gr = (ruido(max(1, int(2 * k))) * 0.5 + ruido(int(5 * k)) * 0.3 + ruido(int(14 * k)) * 0.2) - 0.5  # grão fino
H = borra(L, 1.2 * k) + gr * 0.18  # altura: claro = alto
gy, gx = np.gradient(H)
luz = np.clip(1 + (-gx - gy) * 9.0 * F / k, 0.55, 1.45)  # alto-relevo, luz de cima/esquerda
cav = np.clip(1 - (borra(H, 6 * k) - H) * 2.2 * F, 0.55, 1.1)  # fendas mais escuras
det = L - borra(L, 2.5 * k)
fino = np.clip(1 + det * 1.6 * F + gr * 0.35 * F, 0.6, 1.4)
m = (luz * cav * fino)[..., None]
out = np.clip(a * m, 0, 1) ** (1 + 0.15 * F)  # meios-tons um pouco mais escuros
Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(sai, quality=90)
print(sai, lado)
