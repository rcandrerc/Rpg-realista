# Pedra das encostas como a do RPG offline (André 2026-12-08, opção A): a foto do Poly Haven (rocky_terrain_02, CC0)
# sem o filtro de pintura (pintar.py deixava manchas), só o brilho da foto pintado de cinza, com o mesmo brilho médio da
# pedra pintada de antes (relevo/rocky_terrain_02.jpg), para não mudar a mistura com a grama nem o ruído do shader.
# Mesmo tamanho (512): o celular não paga nada a mais. Vale só nas encostas (mundo_terreno.gd e a montanha em
# relevo.gd); caverna e dungeon seguem com a pintada.
# Uso: python3 ferramentas/pintar-texturas/tingir-pedra.py   (precisa de Pillow e numpy)
import os
import numpy as np
from PIL import Image

AQUI = os.path.dirname(__file__)
FOTO = os.path.join(AQUI, '..', '..', 'client', 'public', 'assets', 'cenario', 'relevo', 'rocky_terrain_02_diff_1k.jpg')
REF = os.path.join(AQUI, '..', '..', 'godot-prototipo', 'relevo', 'rocky_terrain_02.jpg')
SAIDA = os.path.join(AQUI, '..', '..', 'godot-prototipo', 'relevo', 'rocky_terrain_02_foto.jpg')
COR = (0.55, 0.55, 0.52)  # opção A (a cor da pedra do RPG offline); a B era 0.60, 0.55, 0.47

lin = lambda x: np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
srgb = lambda x: np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.clip(x, 0, None), 1 / 2.4) - 0.055)
ler = lambda p: lin(np.asarray(Image.open(p).convert('RGB').resize((512, 512), Image.LANCZOS), np.float32) / 255)
w = np.array([0.299, 0.587, 0.114], np.float32)
t, ref = ler(FOTO), ler(REF)
c = lin(np.array(COR, np.float32))
o = (t @ w)[..., None] * c / (c @ w)
o *= (ref @ w).mean() / (o @ w).mean()
Image.fromarray((np.clip(srgb(np.clip(o, 0, 1)), 0, 1) * 255 + 0.5).astype(np.uint8)).save(SAIDA, quality=92)
print('gravou', SAIDA)
