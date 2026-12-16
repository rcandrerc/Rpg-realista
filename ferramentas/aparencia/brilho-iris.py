#!/usr/bin/env python3
# Brilho dos olhos (André 2026-12-16: "algumas continuam com aspecto sem brilho"). Os olhos do VRoid Studio trazem só
# pontinhos de brilho, e a camada de brilho (EyeHighlight) de cada formato de olho tem o desenho UV dela: o brilho grande
# da Ruiva posto nela caía fora da íris em vários formatos. A textura da íris tem o mesmo desenho em todo olho do VRoid,
# então o brilho grande da Ruiva vai pintado na própria íris (rostos/vf*__02.png, vm*__02.png e iris_N.png).
# Uso: brilho-iris.py <brilho da Ruiva 1024x512 (modelos/ruiva_3.png)> <png> [png...]  (grava por cima; rode uma vez)
import sys
from PIL import Image, ImageChops

ESCALA = 0.82
DESCE = 0.07
brilho = Image.open(sys.argv[1]).convert("RGBA")
for f in sys.argv[2:]:
    iris = Image.open(f).convert("RGBA")
    # um pouco menor e mais para baixo que na Ruiva: nos olhos mais fechados a pálpebra cobria o brilho do alto da íris
    W, H = iris.size
    p = brilho.resize((int(W * ESCALA), int(H * ESCALA)), Image.LANCZOS)
    b = Image.new("RGBA", iris.size, (0, 0, 0, 0))
    b.paste(p, (int((W - p.width) / 2), int((H - p.height) / 2 + H * DESCE)))
    a = b.getchannel("A").point(lambda v: int(v * 0.85))
    b.putalpha(a)
    alfa = iris.getchannel("A")
    # só onde a íris existe (fora dela a textura é transparente e o brilho não pode aparecer no branco do olho)
    b.putalpha(ImageChops.darker(a, alfa))
    out = iris.copy()
    out.alpha_composite(b)
    out.putalpha(alfa)
    out.save(f)
    print("ok", f)
