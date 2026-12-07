# Chão de grama "graminha fofa" (André 2026-12-07, proposta B, igual ao chão do RPG offline): a foto do Poly Haven
# (forrest_ground_01, CC0) sem o filtro de pintura (pintar.py junta as cores em manchas, com cara de camuflagem),
# só tingida de verde: mistura a foto com o brilho dela vezes a cor (a conta tinta() do terreno.gdshader do RPG
# offline, em cor linear) e desfaz o tom_grama que o chao.gdshader/terreno_mundo.gdshader multiplicam por cima.
# Mesmo tamanho do pintado (512): o celular não paga nada a mais.
# Uso: python3 ferramentas/pintar-texturas/tingir-chao.py   (precisa de Pillow e numpy)
import os
import numpy as np
from PIL import Image

RAIZ = os.path.join(os.path.dirname(__file__), '..', '..', 'client', 'public', 'assets', 'cenario')
FOTO = os.path.join(RAIZ, 'chao', 'forrest_ground_01_diff_1k.jpg')
SAIDA = os.path.join(RAIZ, 'pintado', 'forrest_ground_01_foto.jpg')
COR = (0.50, 0.72, 0.29)  # proposta B (a A era 0.42, 0.62, 0.26, a cor do RPG offline)
FORCA = 0.85
TOM_GRAMA = (0.91, 0.94, 0.85)  # uniform tom_grama dos shaders do chão

lin = lambda x: np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
srgb = lambda x: np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.clip(x, 0, None), 1 / 2.4) - 0.055)
t = lin(np.asarray(Image.open(FOTO).convert('RGB').resize((512, 512), Image.LANCZOS), np.float32) / 255)
brilho = (t @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
o = t * (1 - FORCA) + brilho * lin(np.array(COR, np.float32)) * 1.7 * FORCA
o = o / lin(np.array(TOM_GRAMA, np.float32))
Image.fromarray((np.clip(srgb(np.clip(o, 0, 1)), 0, 1) * 255 + 0.5).astype(np.uint8)).save(SAIDA, quality=92)
print('gravou', SAIDA)
