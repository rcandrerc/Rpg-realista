# Envelhece uma textura do kit para a vila inicial rústica (André 2026-12-24: "casas... precisando de um pouco de
# manutenção... as palhas envelhecidas por tempo, a telha do telhado também envelhecida por tempo, com mofo, musgo"):
# tira um pouco da cor, escurece em manchas e põe musgo verde em manchas soltas. Manchas de ruído suave (feitas aqui,
# semente fixa: o vilas.glb sai igual toda vez).
# Uso: python3 envelhecer.py entrada.png saida.png modo   (modo: telha, reboco, madeira, palha)
import random, sys
from PIL import Image, ImageChops, ImageEnhance, ImageFilter

ent, sai, modo = sys.argv[1], sys.argv[2], sys.argv[3]
random.seed({'telha': 11, 'reboco': 12, 'madeira': 13, 'palha': 14}[modo])
im = Image.open(ent).convert('RGB')
if max(im.size) > 1024:
    im = im.resize((1024, 1024), Image.LANCZOS)
N = im.size[0]

def manchas(celula, borra):
    # ruído em grade grossa, ampliado e borrado: manchas redondas que repetem na borda
    g = max(2, N // celula)
    p = Image.new('L', (g, g))
    p.putdata([random.randint(0, 255) for _ in range(g * g)])
    p = p.resize((N, N), Image.BICUBIC).filter(ImageFilter.GaussianBlur(borra))
    return p

# quanto tira de cor, quanto escurece nas manchas e quanto musgo (0..1)
cor, sujo, musgo = {'telha': (0.38, 0.6, 0.8), 'reboco': (0.8, 0.35, 0.18), 'madeira': (0.7, 0.35, 0.12), 'palha': (0.75, 0.5, 0.35)}[modo]
im = ImageEnhance.Color(im).enhance(cor)
if modo == 'telha': # a telha nova do kit é laranja vivo: puxa para o marrom-avermelhado da telha velha
    im = ImageChops.multiply(im, Image.new('RGB', im.size, (170, 140, 125)))
escuro = manchas(64, 18).point(lambda v: max(0, v - 120) * 2)
im = Image.composite(ImageChops.multiply(im, Image.new('RGB', im.size, (95, 85, 70))), im, escuro.point(lambda v: int(v * sujo)))
verde = manchas(24 if modo == 'telha' else 48, 10).point(lambda v: max(0, v - 150) * 3)
pinta = manchas(12, 2).point(lambda v: 255 if v > (110 if modo == 'telha' else 150) else 0)
alfa = ImageChops.multiply(verde, pinta.filter(ImageFilter.GaussianBlur(1.5))).point(lambda v: int(min(255, v * 1.6) * musgo))
im = Image.composite(Image.new('RGB', im.size, (78, 102, 44)), im, alfa)
im.save(sai, quality=88)
