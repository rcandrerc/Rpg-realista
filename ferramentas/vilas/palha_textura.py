# Textura de palha (telhado de sapê e fardo de feno da vila inicial rústica, André 2026-12-24: "casas de palha").
# Feita aqui (sem asset de fora): fundo dourado, milhares de talos curtos no sentido da água do telhado (v) e as
# fiadas de palha a cada 1/4 da altura, com a sombra embaixo de cada uma. Repete nas bordas (u e v).
# Uso: python3 palha_textura.py saida.png
import random, sys
from PIL import Image, ImageDraw, ImageFilter

N = 512
random.seed(7)
im = Image.new('RGB', (N, N), (138, 104, 52))
d = ImageDraw.Draw(im)
CORES = [(170, 132, 66), (152, 114, 54), (118, 86, 38), (188, 152, 84), (100, 72, 32), (162, 124, 60)]
FIADA = N // 4
for _ in range(9000):
    x = random.randrange(N)
    y = random.randrange(N)
    comp = random.randint(14, 40)
    inc = random.uniform(-3, 3)
    c = random.choice(CORES)
    for dx in (-N, 0, N): # repete nas bordas
        for dy in (-N, 0, N):
            d.line([(x + dx, y + dy), (x + inc + dx, y + comp + dy)], fill=c, width=random.choice((1, 1, 2)))
# fiadas: a ponta de baixo de cada fiada é mais clara e logo abaixo fica a sombra da fiada de cima
for k in range(4):
    yb = (k + 1) * FIADA
    for x in range(0, N, 4): # a sombra embaixo da fiada, torta
        y = yb + random.randint(-2, 2)
        d.line([(x, y % N), (x + 4, y % N)], fill=(70, 50, 22), width=random.choice((2, 3)))
    for x in range(0, N, 3):
        y = yb - 3 - random.randint(0, 6)
        d.line([(x, y - 10), (x + random.uniform(-1, 1), y)], fill=random.choice(CORES[2:5]), width=2)
im = im.filter(ImageFilter.SMOOTH)
im.save(sys.argv[1])
