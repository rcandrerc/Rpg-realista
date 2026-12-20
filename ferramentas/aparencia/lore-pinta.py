# Pintura das roupas de Lore feitas no VRoid Studio (André 2026-12-17: protótipos modernos e de aventureiro aprovados).
# Rode depois do lore-prep.gd, que grava godot-prototipo/lore/<id>/t*.png com as cores do molde do VRoid:
#   python3 ferramentas/aparencia/lore-pinta.py [id ...]
# tinge() troca a cor de uma área da textura mantendo o sombreado e as dobras do pano (luminância relativa).
import os, sys
import numpy as np
from PIL import Image

LORE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'godot-prototipo', 'lore')

def ld(p): return np.array(Image.open(p).convert('RGBA')).astype(np.float32)
def sv(a, p): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(p)

def hsv(a):
    r, g, b = [a[..., i] / 255 for i in range(3)]
    mx = np.max(a[..., :3], -1) / 255; mn = np.min(a[..., :3], -1) / 255; d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-6), 0)
    return h, s, mx

def mascara(a, h=None, s=None, v=None):
    H, S, V = hsv(a); m = a[..., 3] > 0
    if h: m &= ((H >= h[0]) & (H <= h[1])) if h[0] <= h[1] else ((H >= h[0]) | (H <= h[1]))
    if s: m &= (S >= s[0]) & (S <= s[1])
    if v: m &= (V >= v[0]) & (V <= v[1])
    return m

def tinge(a, m, rgb, contraste=1.3):
    L = 0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]
    ref = max(np.median(L[m]), 1) if m.any() else 128
    k = (L / ref - 1) * contraste + 1
    for i in range(3): a[..., i] = np.where(m, np.clip(rgb[i] * k, 0, 255), a[..., i])
    return a

def cor(id, tex, rgb, contraste=1.3, **filtro):
    p = os.path.join(LORE, id, tex); a = ld(p)
    m = mascara(a, **filtro) if filtro else a[..., 3] > 0
    sv(tinge(a, m, rgb, contraste), p)

def faixas(id, tex, x0, x1, linhas):
    # faixas retas na frente da peça (x0..x1 = painel da frente na textura, fração da largura)
    p = os.path.join(LORE, id, tex); a = ld(p); H, W = a.shape[:2]
    for y0, y1, rgb in linhas:
        reg = a[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)]
        vis = reg[..., 3] > 0
        for i in range(3): reg[..., i] = np.where(vis, rgb[i], reg[..., i])
    sv(a, p)

def sol(id, tex, cx, cy, r):
    # estampa de pôr do sol (círculo em degradê laranja-rosa com listras e horizonte)
    p = os.path.join(LORE, id, tex); a = ld(p); H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]; cx, cy, r = cx * W, cy * H, r * W
    t = np.clip((yy - (cy - r)) / (2 * r), 0, 1)
    c = np.stack([255 - 20 * t, 175 - 115 * t, 60 + 70 * t], -1)
    sel = (np.hypot(xx - cx, yy - cy) < r) & (a[..., 3] > 0) & ~((yy > cy) & (((yy - cy) / (r * 0.14)).astype(int) % 2 == 1))
    for i in range(3): a[..., i] = np.where(sel, c[..., i], a[..., i])
    hz = (abs(yy - (cy + r * 1.12)) < r * 0.03) & (abs(xx - cx) < r * 1.4)
    for i, v in enumerate((240, 230, 215)): a[..., i] = np.where(hz, v, a[..., i])
    sv(a, p)

COURO_ESCURO = (105, 66, 40)
LINHO = (222, 208, 178)

def moletom_azul():
    cor('moletom_azul', 't2.png', (38, 50, 88))
    faixas('moletom_azul', 't2.png', 0.31, 0.69, [(.575, .605, (235, 120, 40)), (.61, .618, (240, 235, 225)), (.623, .631, (240, 235, 225))])
    cor('moletom_azul', 't1.png', (235, 120, 40), 1.2, h=(.95, .05), s=(.4, 1))

def camiseta_sol():
    sol('camiseta_sol', 't2.png', .5, .2, .13)
    cor('camiseta_sol', 't0.png', (150, 128, 88), 1.6)

def moletom_rosa():
    cor('moletom_rosa', 't2.png', (215, 85, 135))
    cor('moletom_rosa', 't1.png', (215, 85, 135), 1.2, h=(.95, .05), s=(.4, 1))

def sobretudo_caramelo():
    for t in ['t2.png', 't3.png']: cor('sobretudo_caramelo', t, (160, 120, 78), h=(.05, .2), s=(.05, 1), v=(.4, 1))

def corsaria():
    for t in ['t2.png', 't4.png']: cor('corsaria', t, LINHO, 1.2, h=(.45, .75), s=(.03, 1))
    for t in ['t3.png', 't6.png', 't7.png']: cor('corsaria', t, COURO_ESCURO, 1.2, h=(.9, .095), s=(.15, 1), v=(0, .8))

def andarilha():
    cor('andarilha', 't2.png', LINHO, 1.2)  # blusa de linho combinando com a saia preta e dourada
    for t in ['t0.png', 't1.png', 't3.png', 't4.png', 't5.png']: cor('andarilha', t, LINHO, 1.1, h=(.45, .7), s=(.04, 1), v=(.6, 1))  # forro azul-claro da saia
    for t in ['t6.png', 't7.png']: cor('andarilha', t, (95, 62, 38), 1.3, h=(.9, .1), s=(.1, 1), v=(0, .85))

def camisa_azul():
    cor('camisa_azul', 't2.png', (120, 165, 220), 1.4)
    cor('camisa_azul', 't0.png', (38, 38, 44), 1.5)

def patrulheiro_verde():
    # casaco verde-mata, partes vermelhas em couro, colete marrom, calça cáqui escura (bota de cadarço do VRoid)
    cor('patrulheiro_verde', 't2.png', (48, 72, 48), 1.4, s=(0, .25), v=(0, .6))
    cor('patrulheiro_verde', 't2.png', (96, 62, 36), 1.2, h=(.9, .05), s=(.35, 1))
    cor('patrulheiro_verde', 't5.png', (80, 52, 30), 1.2, h=(.85, .06), s=(.3, 1))
    cor('patrulheiro_verde', 't3.png', (92, 62, 38), 1.1, h=(.85, .09), s=(.1, 1), v=(.3, .85))
    cor('patrulheiro_verde', 't0.png', (96, 74, 50), 1.5)

def cacador():
    # sobretudo preto com camisa vinho e bota de cadarço preta
    cor('cacador', 't7.png', (82, 24, 30), 1.3, s=(0, .2), v=(.45, 1))
    for t in ['t1.png', 't3.png']: cor('cacador', t, (40, 36, 34), 1.4, h=(0, .11), s=(.2, 1), v=(0, .85))

def moletom_cinza():
    # cinza claro virava branco na luz do jogo: cinza mescla mais escuro
    cor('moletom_cinza', 't0.png', (120, 122, 128), 1.3)

def lutadora_negra():
    # a lutadora com as cores trocadas (André 2026-12-19, kimono "foda" de lutadora): jaqueta preta com o bordado
    # aparecendo e punhos vermelhos
    cor('lutadora_negra', 't2.png', (44, 40, 46), 1.8, h=(.9, .08), s=(.3, 1))
    cor('lutadora_negra', 't3.png', (150, 22, 32), 1.4, v=(0, .5))

RECEITAS = {f.__name__: f for f in [patrulheiro_verde, cacador, moletom_azul, camiseta_sol, moletom_rosa, sobretudo_caramelo, corsaria, andarilha, camisa_azul, moletom_cinza, lutadora_negra]}

if __name__ == '__main__':
    for id in (sys.argv[1:] or RECEITAS):
        RECEITAS[id]()
        print('pintada:', id)
