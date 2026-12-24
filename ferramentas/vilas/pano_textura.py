# Textura de pano cru (o toldo da venda e as roupas do varal da vila inicial; André 2026-12-24: "podia ter uma barriga
# assim caindo pra parecer mais um tecido, com algumas dobrinhas"). Feita aqui (sem asset de fora), quase branca: a cor
# vem do material. Trama fina, dobras caindo no sentido de v (sombra de um lado, luz do outro), amassados tortos e um
# grão. Repete em u e v, semente fixa.
# Uso: python3 pano_textura.py saida.jpg
import math, random, sys
from PIL import Image

N = 256
random.seed(21)
dobras = [(random.randrange(N), random.uniform(5, 13), random.uniform(0.05, 0.12), random.uniform(0, 6.28), random.uniform(2, 7)) for _ in range(9)]
amassados = [(random.randrange(N), random.randrange(N), random.uniform(-0.8, 0.8), random.uniform(18, 46), random.uniform(0.03, 0.07)) for _ in range(16)]
volta = lambda d: (d + N / 2) % N - N / 2
im = Image.new('L', (N, N))
px = im.load()
for y in range(N):
    for x in range(N):
        s = 0.9
        for c, larg, forca, fase, torto in dobras: # a crista clara de um lado e o vão escuro do outro
            t = volta(x - c - torto * math.sin(y / N * 2 * math.pi + fase)) / larg
            s += -forca * 1.5 * t * math.exp(-t * t)
        for cx, cy, ang, comp, forca in amassados:
            dx, dy = volta(x - cx), volta(y - cy)
            a = (dx * math.cos(ang) + dy * math.sin(ang)) / comp
            b = (-dx * math.sin(ang) + dy * math.cos(ang)) / 5
            if abs(a) < 3 and abs(b) < 3:
                s += -forca * 1.6 * b * math.exp(-b * b - a * a)
        s += 0.012 * ((x % 2) + (y % 2) - 1) + random.uniform(-0.012, 0.012)
        px[x, y] = max(0, min(255, int(s * 255)))
im.convert('RGB').save(sys.argv[1], quality=88)
