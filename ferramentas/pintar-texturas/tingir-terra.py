# Terra das estradas e trilhas "natural" (André 2026-12-24: "a textura dessa rua muito pintada... fazer o mesmo esquema
# que a gente fez com a grama"): a foto do Poly Haven (stony_dirt_path, CC0) sem o filtro de pintura do pintar.py (as
# manchas borradas), com o desenho de verdade: cascalho, folhinha seca e terra batida. Ela é bem escura e contrastada
# para ler de cima a 3,2 m por repetição: o contraste desce um pouco (de longe não vira chuvisco) e a média vai para
# uma terra batida seca, menos laranja que a pintada. Mesmo tamanho do pintado (512): o celular não paga nada a mais.
# A pintada (pintado/stony_dirt_path.jpg) continua no site e na areia da praia (terreno_mundo.gdshader areia_tex).
# Uso: python3 ferramentas/pintar-texturas/tingir-terra.py [r g b] [contraste]   (precisa de Pillow e numpy)
import os
import sys
import numpy as np
from PIL import Image

RAIZ = os.path.join(os.path.dirname(__file__), '..', '..', 'client', 'public', 'assets', 'cenario')
FOTO = os.path.join(RAIZ, 'vila', 'stony_dirt_path_diff_1k.jpg')
SAIDA = os.path.join(RAIZ, 'pintado', 'stony_dirt_path_foto.jpg')
MEDIA = tuple(float(v) for v in sys.argv[1:4]) if len(sys.argv) >= 4 else (124, 98, 70)  # cor média (sRGB 0-255)
CONTRASTE = float(sys.argv[4]) if len(sys.argv) >= 5 else 0.7
if len(sys.argv) >= 6:
    SAIDA = sys.argv[5]

lin = lambda x: np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
srgb = lambda x: np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.clip(x, 0, None), 1 / 2.4) - 0.055)
t = lin(np.asarray(Image.open(FOTO).convert('RGB').resize((512, 512), Image.LANCZOS), np.float32) / 255)
m = t.reshape(-1, 3).mean(0)
alvo = lin(np.array(MEDIA, np.float32) / 255)
# brilho relativo de cada ponto (com o contraste reduzido) vezes a cor média alvo; 30% da cor própria da foto fica
# (folhinha laranja, pedrinha cinza), o resto vira o tom da terra
rel = t / m
brilho = (rel @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
rel = rel * 0.3 + brilho * 0.7
o = alvo * np.power(np.clip(rel, 0, None), CONTRASTE)
Image.fromarray((np.clip(srgb(np.clip(o, 0, 1)), 0, 1) * 255 + 0.5).astype(np.uint8)).save(SAIDA, quality=92)
print('gravou', SAIDA)
