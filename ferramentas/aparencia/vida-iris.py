#!/usr/bin/env python3
# Vida nos olhos do VRoid (André 2026-12-16: "os olhos 1 e 2 estão no padrão brilhosos e com vida", os outros "sem
# volume e brilho" mesmo com o brilho do #1534). A íris da Ruiva é clara e luminosa embaixo (a luz entra pela parte de
# baixo da íris); as do VRoid Studio são marrom-escuro por inteiro, e com a cor da Aparência por cima ficam mais escuras
# ainda. Aqui cada íris ganha: mais luz (gama), mais cor (saturação) e um brilho que sobe da parte de baixo, como na
# Ruiva. Os reflexos brancos (o brilho grande e os pontinhos) ficam como estão.
# Uso: vida-iris.py <png> [png...]  (grava por cima; rode uma vez por arquivo)
import sys
import numpy as np
from PIL import Image

GAMA = 0.78 # < 1 clareia os meios-tons
SAT = 1.3
SOBE = 0.55 # força do brilho de baixo

def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def vida(arq):
    im = np.asarray(Image.open(arq).convert('RGBA')).astype(np.float32) / 255.0
    rgb, a = im[..., :3], im[..., 3]
    h, w = a.shape
    brilho = np.zeros((h, w), np.float32)
    for x0, x1 in ((0, w // 2), (w // 2, w)): # um olho em cada metade
        ys, xs = np.nonzero(a[:, x0:x1] > 0.5)
        if len(ys) == 0:
            continue
        cy0, cy1, cx0, cx1 = ys.min(), ys.max(), xs.min() + x0, xs.max() + x0
        y, x = np.mgrid[0:h, x0:x1].astype(np.float32)
        yn = (y - cy0) / max(cy1 - cy0, 1)
        xn = (x - (cx0 + cx1) / 2) / max((cx1 - cx0) / 2, 1)
        brilho[:, x0:x1] = suave(0.4, 0.95, yn) * (1 - suave(0.55, 1.0, np.abs(xn))) * (1 - suave(0.92, 1.05, yn))
    lum = rgb.max(axis=2)
    cinza = rgb.mean(axis=2, keepdims=True)
    reflexo = (lum > 0.88) & ((rgb.max(axis=2) - rgb.min(axis=2)) < 0.18) # branco do brilho: não mexe
    novo = cinza + (rgb - cinza) * SAT
    novo = np.clip(novo, 0, 1) ** GAMA
    novo = novo * (1 + SOBE * brilho[..., None]) + 0.06 * brilho[..., None]
    novo = np.where(reflexo[..., None], rgb, np.clip(novo, 0, 1))
    out = np.dstack([novo, a])
    Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(arq)
    print('ok', arq)

for f in sys.argv[1:]:
    vida(f)
