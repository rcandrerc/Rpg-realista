# Armadura padrão (André 2026-12-19: "vou querer Arcana"; cores fixas por raridade, ninguém mais escolhe a cor do set).
# Pinta a roupa do VRoid Studio (lore/armadura_f e armadura_m, feitas pelo lore-prep.gd) em 5 raridades:
# lore/armadura_<f|m>_r0..r4 (cor, relevo n_, metal m_ e brilho e_ de cada peça; lore.gd lê as chaves relevo/metal/brilho).
#   python3 ferramentas/aparencia/armadura-pinta.py            (precisa de numpy, opencv-python e pillow)
# Lê as texturas do molde (lore/armadura_f e _m): rode antes o lore-prep.gd com os .vrm (New-Game-Anime-fontes
# vroid/estudio/roupas) e apague as t*.png do molde depois (o jogo só usa as das raridades).
# Comum cru, Raro verde e bronze, Épico azul e prata, Lendário carmesim e ouro, Mítico marfim, ouro e violeta estrelado
# com um filete que brilha. As áreas saem da cor do molde: dourado vira metal, branco vira o pano principal, etc.
import os, json
import numpy as np, cv2
from PIL import Image

LORE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'godot-prototipo', 'lore')
ORIG = '/tmp/armadura-orig'  # cópia das texturas do molde (o lore-prep grava por cima ao refazer)

def META(sh): return (max(8, sh[1] // 2), max(8, sh[0] // 2))  # relevo, metal e brilho em meia resolução (celular)

def u8(a): return np.clip(a, 0, 255).astype(np.uint8)

def orig(id, tex):
    d = os.path.join(ORIG, id); os.makedirs(d, exist_ok=True)
    p = os.path.join(d, tex)
    if not os.path.exists(p):
        Image.open(os.path.join(LORE, id, tex)).save(p)
    return np.array(Image.open(p).convert('RGBA')).astype(np.float32)

def lum(a): return 0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]

def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)

def clusters(a, k=4):
    m = a[..., 3] > 127
    px = a[m][:, :3]
    lab = cv2.cvtColor(u8(px)[None], cv2.COLOR_RGB2LAB)[0].astype(np.float32)
    lab[:, 0] *= 0.5  # luz pesa menos que a cor (sombra não vira outra região)
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5)
    sub = lab[:: max(1, len(lab) // 60000)]
    _, _, cen = cv2.kmeans(sub, k, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    d = ((lab[:, None, :] - cen[None]) ** 2).sum(-1)
    lb = d.argmin(1)
    out = np.full(a.shape[:2], -1, np.int32); out[m] = lb
    info = []
    for i in range(k):
        s = lb == i
        info.append((i, int(s.sum()), px[s].mean(0).astype(int).tolist() if s.any() else None))
    return out, info

def tinge(a, m, rgb, contraste=1.0, ref=None):
    """troca a cor da área m mantendo dobras e sombras (luminância relativa)."""
    L = lum(a)
    if ref is None: ref = max(np.median(L[m]), 1) if m.any() else 128
    k = (L / ref - 1) * contraste + 1
    k = np.clip(k, 0.35, 1.6)
    for i in range(3): a[..., i] = np.where(m, np.clip(rgb[i] * k, 0, 255), a[..., i])
    return a

def borda(alpha, w):
    """faixa de largura w px junto às bordas das ilhas de UV (barra/debrum)."""
    m = (alpha > 127).astype(np.uint8)
    d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    return d, (m > 0) & (d <= w)

def ruido(sh, esc, seed=1):
    rng = np.random.default_rng(seed)
    h, w = sh
    small = rng.random((max(2, h // esc), max(2, w // esc))).astype(np.float32)
    return cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC)

def couro_grao(sh, seed=3):
    return 0.6 * ruido(sh, 3, seed) + 0.4 * ruido(sh, 12, seed + 1)

# ornamento (arabesco) desenhado num ladrilho, repetido na peça
def ladrilho_arabesco(n=96, esp=2):
    t = np.zeros((n, n), np.uint8)
    c = n // 2
    for s in (1, -1):
        cv2.ellipse(t, (c + s * n // 4, c), (n // 5, n // 7), 0, 0, 360, 255, esp, cv2.LINE_AA)
        cv2.ellipse(t, (c + s * n // 4, c - n // 7), (n // 10, n // 12), 0, 180, 360, 255, esp, cv2.LINE_AA)
        cv2.ellipse(t, (c + s * n // 4, c + n // 7), (n // 10, n // 12), 0, 0, 180, 255, esp, cv2.LINE_AA)
    cv2.circle(t, (c, c), n // 14, 255, esp, cv2.LINE_AA)
    cv2.line(t, (c, c - n // 3), (c, c + n // 3), 255, esp, cv2.LINE_AA)
    for s in (1, -1):
        cv2.ellipse(t, (c, c + s * n // 3), (n // 12, n // 18), 0, 0, 360, 255, esp, cv2.LINE_AA)
    cv2.circle(t, (0, 0), n // 10, 255, esp, cv2.LINE_AA)
    cv2.circle(t, (n, 0), n // 10, 255, esp, cv2.LINE_AA)
    cv2.circle(t, (0, n), n // 10, 255, esp, cv2.LINE_AA)
    cv2.circle(t, (n, n), n // 10, 255, esp, cv2.LINE_AA)
    return t.astype(np.float32) / 255

def ladrilho_damasco(n=128):
    t = np.zeros((n, n), np.uint8)
    c = n // 2
    pts = []
    for i in range(40):
        a = i / 39 * np.pi
        r = n * 0.32 * np.sin(a) ** 1.5
        pts.append((c + r * np.cos(a * 2) * 0.55, c - n * 0.36 + a / np.pi * n * 0.72))
    p = np.array(pts, np.int32)
    cv2.polylines(t, [p], False, 255, 2, cv2.LINE_AA)
    p2 = p.copy(); p2[:, 0] = 2 * c - p2[:, 0]
    cv2.polylines(t, [p2], False, 255, 2, cv2.LINE_AA)
    cv2.circle(t, (c, c), n // 12, 255, -1, cv2.LINE_AA)
    for s in (1, -1):
        cv2.ellipse(t, (c + s * n // 5, c - n // 6), (n // 9, n // 16), s * 30, 0, 360, 255, 2, cv2.LINE_AA)
        cv2.ellipse(t, (c + s * n // 5, c + n // 6), (n // 9, n // 16), -s * 30, 0, 360, 255, 2, cv2.LINE_AA)
    sh = np.roll(np.roll(t, n // 2, 0), n // 2, 1)
    t = np.maximum(t, (sh * 0.6).astype(np.uint8))
    return cv2.GaussianBlur(t, (3, 3), 0).astype(np.float32) / 255

def repete(tile, sh):
    h, w = sh; n = tile.shape[0]
    return np.tile(tile, (h // n + 1, w // n + 1))[:h, :w]

def acolchoado(sh, passo=40, esp=2):
    h, w = sh
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    a = np.abs(((xx + yy) % passo) - passo / 2)
    b = np.abs(((xx - yy) % passo) - passo / 2)
    g = np.minimum(np.clip((passo / 2 - a) / esp, 0, 1), 1)  # 1 longe da costura
    g2 = np.clip((passo / 2 - b) / esp, 0, 1)
    costura = 1 - np.minimum(g, g2)
    # almofada: sobe no meio de cada losango
    alm = (np.minimum(a, b) / (passo / 2))
    return costura, alm

def normal_de_altura(hgt, forca=4.0):
    gx = cv2.Sobel(hgt, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(hgt, cv2.CV_32F, 0, 1, ksize=3)
    n = np.dstack([-gx * forca, gy * forca, np.ones_like(hgt)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    rgb = (n + 1) * 127.5
    return u8(rgb)

def metal_cor(base, L, brilho=1.0):
    """cor metálica com reflexo variando pela luz original (dá volume ao frisos)"""
    k = np.clip(0.55 + 0.8 * (L / 255), 0.4, 1.4) * brilho
    return base[None, None, :] * k[..., None]

class Peca:
    """uma textura da armadura: cor, altura (relevo), metal (R=metal, G=aspereza) e brilho (emissão)"""
    def __init__(self, id, tex):
        self.id, self.tex = id, tex
        self.a = orig(id, tex)
        self.L0 = lum(self.a)
        self.sh = self.a.shape[:2]
        self.vis = self.a[..., 3] > 127
        self.alt = np.zeros(self.sh, np.float32)
        self.met = np.zeros(self.sh, np.float32)
        self.asp = np.full(self.sh, 0.85, np.float32)
        self.emi = np.zeros(self.sh + (3,), np.float32)
        self.d, _ = borda(self.a[..., 3], 1)

    def pinta(self, m, rgb, contraste=1.0, ref=None):
        tinge(self.a, m & self.vis, hexrgb(rgb) if isinstance(rgb, str) else rgb, contraste, ref)

    def textura(self, m, padrao, rgb, forca=0.5, alt=0.0):
        m = m & self.vis
        c = hexrgb(rgb) if isinstance(rgb, str) else rgb
        for i in range(3):
            self.a[..., i] = np.where(m, self.a[..., i] * (1 - padrao * forca) + c[i] * padrao * forca * (lum(self.a) / 128 + 0.3), self.a[..., i])
        self.alt += np.where(m, padrao * alt, 0)

    def metal(self, m, rgb, asp=0.3, alt=0.0, bisel=True):
        m = m & self.vis
        c = hexrgb(rgb)
        L = self.L0.copy()
        if bisel:
            k = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.0)
            L = 140 + 100 * (k - 0.5) + (self.L0 - np.median(self.L0[m]) if m.any() else 0) * 0.4
        col = metal_cor(c, L)
        for i in range(3): self.a[..., i] = np.where(m, col[..., i], self.a[..., i])
        self.met = np.where(m, 1.0, self.met)
        self.asp = np.where(m, asp, self.asp)
        if alt:
            self.alt += cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5) * alt

    def brilho(self, m, rgb, forca=1.0):
        m = m & self.vis
        c = (hexrgb(rgb) if isinstance(rgb, str) else rgb) * forca
        for i in range(3): self.emi[..., i] = np.where(m, np.maximum(self.emi[..., i], c[i]), self.emi[..., i])

    def grossa(self, minimo):
        """ilhas de UV largas (onde cabe bordado): distância máxima até a borda >= minimo"""
        n, lb = cv2.connectedComponents(self.vis.astype(np.uint8))
        mx = np.zeros(n, np.float32)
        np.maximum.at(mx, lb.ravel(), self.d.ravel())
        return self.vis & (mx[lb] >= minimo)

    def faixa(self, w0, w1, limite=None):
        m = (self.d > w0) & (self.d <= w1) & self.vis
        if limite is not None: m &= limite
        return m

    def grava(self, saida_id, pedaco, extra=None):
        d = os.path.join(LORE, saida_id); os.makedirs(d, exist_ok=True)
        b = os.path.splitext(self.tex)[0]
        Image.fromarray(u8(self.a)).save(os.path.join(d, self.tex))
        hg = cv2.GaussianBlur(self.alt, (0, 0), 0.8)
        hg += (ruido(self.sh, 2, 9) - 0.5) * 0.012  # trama fina do pano
        nm = normal_de_altura(hg, 3.0)
        fora = cv2.dilate((~self.vis).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        fora &= cv2.erode((~self.vis).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0  # fora da peça: liso (arquivo menor)
        nm[fora] = (128, 128, 255)
        Image.fromarray(nm).resize(META(self.sh), Image.LANCZOS).save(os.path.join(d, 'n_' + b + '.png'))
        pedaco['relevo'] = 'n_' + b + '.png'; pedaco['relevo_forca'] = 1.0
        if self.met.any():
            mt = np.dstack([self.met * 255, self.asp * 255, np.zeros(self.sh)])
            Image.fromarray(u8(mt)).resize(META(self.sh), Image.LANCZOS).save(os.path.join(d, 'm_' + b + '.png'))
            pedaco['metal'] = 'm_' + b + '.png'
        else:
            pedaco.pop('metal', None)
        if self.emi.max() > 0:
            Image.fromarray(u8(self.emi)).resize(META(self.sh), Image.LANCZOS).save(os.path.join(d, 'e_' + b + '.png'))
            pedaco['brilho'] = 'e_' + b + '.png'; pedaco['brilho_forca'] = 4.0
        else:
            pedaco.pop('brilho', None)

# ---------------------------------------------------------------- raridades
RAR = [
    dict(nome='comum', pano='8a7458', pano2='4e4034', couro='5c4030', escuro='2c2520', linho='d2c6ac', metal='8c8984', masp=0.55,
         debrum=None, costura='c8b48c', bordado=None, damasco=0, brilho=None),
    dict(nome='raro', pano='2e5230', pano2='3a3226', couro='4a3220', escuro='1e1a14', linho='d8d0b4', metal='c08a48', masp=0.35,
         debrum='bronze', costura='d0a060', bordado=None, damasco=0, brilho=None),
    dict(nome='epico', pano='1f3f8a', pano2='262c3e', couro='2c241e', escuro='16161c', linho='e6e8f0', metal='d4d8e0', masp=0.22,
         debrum='prata', costura='d8dce4', bordado='d4d8e0', damasco=0.10, brilho=None),
    dict(nome='lendario', pano='8a0f1c', pano2='1a1214', couro='2e1612', escuro='120c0c', linho='f0e2c0', metal='e8b84c', masp=0.18,
         debrum='ouro', costura='e8c060', bordado='f0c050', damasco=0.16, brilho=None),
    dict(nome='mitico', pano='f4f0e6', pano2='1e1648', couro='efe6d2', escuro='1e1648', linho='fbf8f0', metal='f2c45a', masp=0.16,
         debrum='ouro', costura='f2c45a', bordado='f2c45a', damasco=0.22, brilho=('5ae0ff', 'b070ff')),
]

def hsv_img(a):
    hsv = cv2.cvtColor(u8(a[..., :3]), cv2.COLOR_RGB2HSV).astype(np.float32)
    return hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255

def papeis(a, resto='pano'):
    """papel de cada pixel pela cor original: metal (dourado), linho (claro), escuro, e o resto"""
    H, S, V = hsv_img(a)
    vis = a[..., 3] > 127
    metal = vis & (((S > 0.3) & (V > 0.55) & (H > 25) & (H < 70)) | ((S > 0.45) & (V > 0.6) & (H >= 70) & (H < 170)))
    linho = vis & ~metal & (V > 0.8) & (S < 0.2)
    escuro = vis & ~metal & ~linho & (V < 0.2)
    r = {'metal': metal, 'linho': linho, 'escuro': escuro}
    r[resto] = vis & ~metal & ~linho & ~escuro
    return r

def pinta_peca(id, tex, saida, rar, mapa, ornamento=True):
    """mapa: {'resto': papel, 'escuro': papel, 'linho': papel, 'sem_debrum': bool, 'larg': fator}"""
    R = RAR[rar]
    P = Peca(id, tex)
    pp = papeis(P.a, mapa.get('resto', 'pano'))
    m_por = {}
    for k, m in pp.items():
        alvo = mapa.get(k, k)
        m_por[alvo] = m_por.get(alvo, np.zeros(P.sh, bool)) | m
    esc = mapa.get('larg', 1.0) * P.sh[1] / 1024
    rng = np.random.default_rng(7)
    for papel, m in m_por.items():
        if not m.any(): continue
        if papel == 'metal':
            P.metal(m, R['metal'], R['masp'], alt=0.6, bisel=False)
            continue
        cor = R.get(papel, R['pano'])
        P.pinta(m, cor, contraste=1.0 if papel != 'linho' else 0.7)
        if papel in ('couro', 'escuro'):
            g = couro_grao(P.sh)
            P.textura(m, g, cor, forca=0.07, alt=0.1)
        if papel == 'pano' and R['damasco'] and ornamento and R['nome'] != 'mitico':
            t = repete(ladrilho_damasco(int(96 * esc) // 2 * 2), P.sh)
            clr = np.clip(hexrgb(cor) * 1.35 + 20, 0, 255)
            P.textura(m, t, clr, forca=R['damasco'] * 0.6, alt=0.06)
        if papel == 'pano' and R['nome'] == 'mitico' and ornamento:
            # fio de ouro fino em damasco só no pano principal
            t = repete(ladrilho_damasco(int(150 * esc) // 2 * 2), P.sh)
            P.metal(m & (t > 0.62) & P.grossa(70 * esc), R['metal'], 0.25, alt=0.2, bisel=False)
        if papel == 'pano' and R['nome'] == 'mitico':
            # perolado: brilho que muda de cor (azul, lilás, dourado) em manchas grandes
            n1 = ruido(P.sh, 160, 11); n2 = ruido(P.sh, 220, 12)
            irid = np.dstack([200 + 55 * n2, 205 + 40 * n1, 255 * np.ones(P.sh)])
            for i in range(3): P.a[..., i] = np.where(m, P.a[..., i] * (0.82 + 0.18 * irid[..., i] / 255), P.a[..., i])
            # estrelinhas
            est = (rng.random(P.sh) > 0.9993) & m
            est = cv2.dilate(est.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
            P.brilho(est, 'e8f4ff', 0.7)
        if papel == 'pano2' and R['nome'] == 'mitico':
            est = (rng.random(P.sh) > 0.9985) & m
            big = (rng.random(P.sh) > 0.99975) & m
            e1 = cv2.dilate(est.astype(np.uint8), np.ones((2, 2), np.uint8)) > 0
            e2 = cv2.dilate(big.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_CROSS, (7, 7))) > 0
            P.brilho(e1, '9ad8ff', 0.5); P.brilho(e2, 'e0c0ff', 0.8)
        # costura pespontada perto da borda (couro e pano)
        if papel in ('couro', 'escuro', 'pano', 'pano2') and not mapa.get('sem_costura'):
            dpos = P.d
            yy, xx = np.mgrid[0:P.sh[0], 0:P.sh[1]]
            tr = (((xx + yy) // max(3, int(6 * esc))) % 2 == 0)
            linha = m & (dpos > 7 * esc) & (dpos <= 9 * esc) & tr
            P.pinta(linha, R['costura'], contraste=0.5)
            P.alt += np.where(linha, 0.4, 0)
    # debrum (barra de metal ou fio) na borda das peças de pano e couro
    roupa = np.zeros(P.sh, bool)
    for papel in ('pano', 'pano2', 'couro', 'escuro'):
        if papel in m_por: roupa |= m_por[papel]
    if R['debrum'] and not mapa.get('sem_debrum') and roupa.any():
        w = 5 * esc * (1.6 if rar >= 3 else 1.0)
        deb = roupa & (P.d <= w)
        P.metal(deb, R['metal'], R['masp'] + 0.1, alt=1.0)
        if R['bordado'] and ornamento and False:
            arab = repete(ladrilho_arabesco(int(56 * esc) // 2 * 2, max(1, int(2 * esc))), P.sh)
            faixa = roupa & P.grossa(90 * esc) & (P.d > w + 3 * esc) & (P.d <= w + 3 * esc + 28 * esc * (1.3 if rar >= 3 else 1.0))
            fio = faixa & (arab > 0.4)
            P.metal(fio, R['bordado'], R['masp'] + 0.2, alt=0.7, bisel=False)
        if R['brilho']:
            c1, c2 = hexrgb(R['brilho'][0]), hexrgb(R['brilho'][1])
            t = ruido(P.sh, 90, 5)[..., None]
            cor = c1 * (1 - t) + c2 * t
            luz = roupa & (P.d > w + 0.5 * esc) & (P.d <= w + 5 * esc)
            for i in range(3): P.emi[..., i] = np.where(luz, cor[..., i] * 0.9, P.emi[..., i])
            for i in range(3): P.a[..., i] = np.where(luz, cor[..., i], P.a[..., i])
            if False:
                # o bordado do mítico acende fraquinho
                for i in range(3): P.emi[..., i] = np.where(fio, np.maximum(P.emi[..., i], cor[..., i] * 0.35), P.emi[..., i])
    return P

def pinta_roupa(id, rar, mapas, saida=None, ornamento=True):
    saida = saida or '%s_r%d' % (id, rar)
    d = json.load(open(os.path.join(LORE, id, 'dados.json')))
    pecas = []
    for p in d['pecas']:
        q = dict(p)
        mp = mapas.get(p['textura'])
        if mp is None:
            mp = next((v for k, v in mapas.items() if k in p['nome']), mapas.get('*', {}))
        if mp is None:
            pecas.append(q); continue
        P = pinta_peca(id, p['textura'], saida, rar, mp, ornamento)
        q['cor'] = [1, 1, 1]
        P.grava(saida, q)
        pecas.append(q)
    for p in pecas:
        if p.get('relevo') is None and mapas.get(p['textura'], 1) is None:
            # sem pintura: copia a textura original
            Image.open(os.path.join(LORE, id, p['textura'])).save(os.path.join(LORE, saida, p['textura']))
    extra = {k: d[k] for k in ('pe_fechado',) if k in d}
    json.dump(dict(molde=id, pecas=pecas, **extra), open(os.path.join(LORE, saida, 'dados.json'), 'w'))
    return saida


# papel de cada parte do casaco do VRoid (pelo nome da superfície)
ARCANA = {'Tops_01_CLOTH_01': {'resto': 'pano2', 'linho': 'pano'}, 'Tops_01_CLOTH_02': {'resto': 'pano2', 'escuro': 'pano2'},
          'Tops_01_CLOTH_03': {'resto': 'pano2', 'linho': 'pano2'}, 'Tops_01_CLOTH_04': {'resto': 'pano2'},
          'Shoes': {'resto': 'couro', 'escuro': 'couro'}, 'Onepiece': {'resto': 'couro'},
          'Socks': {'resto': 'escuro', 'escuro': 'escuro', 'sem_debrum': True}}

if __name__ == '__main__':
    import sys
    for corpo in (sys.argv[1:] or ['armadura_f', 'armadura_m']):
        # bota fechada: o pé da pele some dentro dela (lore.gd _pe_dentro); o lore-prep apaga a marca ao refazer
        p = os.path.join(LORE, corpo, 'dados.json'); dm = json.load(open(p)); dm['pe_fechado'] = True
        json.dump(dm, open(p, 'w'))
        for r in range(5):
            print(pinta_roupa(corpo, r, ARCANA))
