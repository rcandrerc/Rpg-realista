# Lê o desenho do André (mapa-andre-mini.png, visão de cima) e grava shared/mapa-novo.js: a classe de cada
# quadrado de 12,15 m (0 mar, 1 grama, 2 mata, 3 montanha, 4 gelo, 5 deserto), em linhas RLE.
# Âncora: o pixel (32,114) do desenho aparado = (0, 0) do mundo (a Clareira de hoje fica onde o André marcou).
# Uso: python3 -I gerar_mascara.py   (da pasta ferramentas/mapa-novo)
import numpy as np, os
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__))
src = np.asarray(Image.open(os.path.join(AQUI, 'mapa-andre-mini.png')).convert('RGB')).astype(np.float32)
h, w, _ = src.shape
src = src[14:h-10, 14:w-12].copy(); h, w, _ = src.shape
r, g, b = src[..., 0], src[..., 1], src[..., 2]
# a moldura vermelha do minimapa: tira e preenche com os vizinhos
st = (r > 140) & (g < 110) & (b < 110) & (r - g > 60)
m = np.zeros_like(st)
for y0 in np.where(st.sum(1) > 0.3 * w)[0]: m[max(0, y0-2):y0+3, :] = True
for x0 in np.where(st.sum(0) > 0.3 * h)[0]: m[:, max(0, x0-2):x0+3] = True
img = src.copy()
for _ in range(12):
    ok = ~m; acc = np.zeros_like(img); cnt = np.zeros(m.shape, np.float32)
    for dx in (-2, -1, 0, 1, 2):
        for dy in (-2, -1, 0, 1, 2):
            acc += np.roll(np.roll(img * ok[..., None], dx, 1), dy, 0); cnt += np.roll(np.roll(ok.astype(np.float32), dx, 1), dy, 0)
    novo = m & (cnt > 0); img[novo] = (acc / np.maximum(cnt, 1)[..., None])[novo]; m &= ~novo
    if not m.any(): break
r, g, b = img[..., 0], img[..., 1], img[..., 2]
mx = img.max(2); mn = img.min(2); sat = (mx - mn) / np.maximum(mx, 1)
agua = (b > r + 15) & (b > g - 5)
neve = (r > 185) & (g > 185) & (b > 185) & ~agua
deserto = (r > 170) & (g > 140) & (b < 150) & (r - b > 45) & ~agua & ~neve
montanha = (sat < 0.18) & (mx > 95) & (mx < 200) & ~agua & ~neve
mata = (g > r + 4) & (mx < 115) & ~agua
cls = np.ones((h, w), np.uint8)
cls[mata] = 2; cls[montanha] = 3; cls[deserto] = 5; cls[neve] = 4; cls[agua] = 0
# limpa pixels soltos (moda 3x3)
def moda(c):
    out = c.copy(); cont = np.zeros((6,) + c.shape, np.int16)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            s = np.roll(np.roll(c, dx, 1), dy, 0)
            for k in range(6): cont[k] += (s == k)
    best = cont.argmax(0); muda = cont.max(0) >= 6; out[muda] = best[muda]; return out
cls = moda(moda(cls))
# Ilha do Meio maior (o desenho tinha uns 300 x 180 m; André 2026-12-23: "se ficar um pouquinho diferente não tem
# problema"): elipse de grama de ~870 x 160 m no lugar da ilhota, com estreito dos dois lados
yy, xx = np.mgrid[0:h, 0:w]
ilha = ((xx - 182) / 36.0) ** 2 + ((yy - 136.5) / 6.6) ** 2 < 1
cls[ilha & (cls == 0)] = 1
PASSO = 12.1537; AX, AY = 32, 114
linhas = []
for y in range(h):
    row = cls[y]; partes = []; i = 0
    while i < w:
        j = i
        while j < w and row[j] == row[i]: j += 1
        partes.append('%d%s' % (j - i, 'abcdef'[row[i]])); i = j
    linhas.append(''.join(partes))
x0 = -AX * PASSO; z0 = -AY * PASSO
js = ('// GERADO por ferramentas/mapa-novo/gerar_mascara.py a partir do desenho do André (2026-12-23). Não editar à mão.\n'
      '// Classe de cada quadrado de %.4f m: a mar, b grama, c mata, d montanha, e gelo, f deserto (RLE por linha, norte primeiro).\n'
      'export const MAPA_NOVO = { x0: %.2f, z0: %.2f, passo: %.4f, nx: %d, nz: %d, linhas: [\n%s\n] };\n') % (
      PASSO, x0, z0, PASSO, w, h, ',\n'.join("  '%s'" % l for l in linhas))
dst = os.path.join(AQUI, '..', '..', 'shared', 'mapa-novo.js')
open(dst, 'w').write(js)
tot = {k: int((cls == i).sum()) for i, k in enumerate(['mar', 'grama', 'mata', 'montanha', 'gelo', 'deserto'])}
print('grade', w, 'x', h, 'km', round(w * PASSO / 1000, 2), round(h * PASSO / 1000, 2), 'bytes', len(js), {k: round(v * PASSO * PASSO / 1e6, 2) for k, v in tot.items()})
pal = np.array([[40, 80, 160], [120, 170, 80], [50, 110, 50], [140, 130, 120], [240, 240, 245], [220, 190, 120]], np.uint8)
Image.fromarray(pal[cls]).resize((w * 3, h * 3), Image.NEAREST).save('/tmp/am/classes.png')
