#!/usr/bin/env python3
# Roupas de Lore pintadas por nós (André 2026-12-16): cetim plissado em 4 cores nos 3 moldes do Crônicas de Yukmei
# (casaco longo = "sombrio", vestido = "branco", vestido curto = "vivi"). A textura "Elegant Dress" do Crônicas não pode
# ir para o jogo (licença proíbe redistribuir o arquivo, e o repositório e o site são públicos): esta é desenhada aqui,
# do zero, no mesmo mapa de UV das blusas do VRoid. As dobras vêm da textura do vestido branco (CC0); o plissado, o
# brilho do cetim e as faixas douradas são desenhados por conta. Cada molde guarda o próprio recorte (alfa).
# Uso: python3 ferramentas/aparencia/lore-cetim.py  (grava godot-prototipo/lore/<molde>_<cor>/)
import json, os, sys
import numpy as np
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'godot-prototipo', 'lore')
MOLDES = {'casaco': 'sombrio', 'vestido': 'branco', 'curto': 'vivi'}
CORES = {'verde': (0.08, 0.27, 0.15), 'vermelho': (0.40, 0.06, 0.09), 'roxo': (0.24, 0.10, 0.37), 'preto': (0.10, 0.09, 0.12)}
OURO = np.array([0.72, 0.55, 0.24])
CINTURA = (506, 522) # faixa dourada na cintura (linha da textura, 1024)
BARRA = (946, 968) # faixa dourada na barra da saia
SAIA = 520 # da cintura para baixo: plissado

def pintar(cor):
    L = np.asarray(Image.open(os.path.join(RAIZ, 'branco', 't0.png')).convert('L'), dtype=np.float32)
    dobra = np.clip((L - 150.0) / 75.0, 0.0, 1.0) # 0 = fundo da dobra, 1 = alto
    h, w = L.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    fase = x / w * 2 * np.pi * 46 + 2.6 * np.sin(y / 85.0) + 1.2 * np.sin(x / 37.0)
    prega = 0.5 + 0.5 * np.sin(fase)
    prega_suave = 0.5 + 0.35 * (prega - 0.5) # plissado discreto (o forte parecia listra de pijama)
    seda = 0.5 + 0.5 * np.sin((x + y * 0.6) / 52.0) # brilho largo na parte de cima
    saia = y >= SAIA
    t = np.where(saia, 0.6 * dobra + 0.4 * prega_suave, 0.7 * dobra + 0.3 * seda)
    brilho = np.where(saia, prega ** 12, seda ** 10) * (0.35 + 0.65 * dobra)
    c = np.array(cor)
    escuro, claro = c * 0.35, np.clip(c * 1.45 + 0.05, 0, 1)
    rgb = np.where(t[..., None] < 0.5, escuro + (c - escuro) * (t[..., None] / 0.5), c + (claro - c) * ((t[..., None] - 0.5) / 0.5))
    rgb = rgb + brilho[..., None] * 0.16 * (0.5 + 0.5 * claro)
    for a, b in (CINTURA, BARRA): # faixas douradas com uma linha escura em cima e embaixo
        f = (y >= a) & (y < b)
        meio = 1.0 - np.abs((y - (a + b) / 2) / ((b - a) / 2))
        ouro = OURO * (0.55 + 0.45 * meio[..., None]) * (0.8 + 0.2 * dobra[..., None])
        rgb = np.where(f[..., None], ouro, rgb)
        for yy in (a, b - 1):
            rgb[int(yy)] = rgb[int(yy)] * 0.35
    return np.clip(rgb, 0, 1)

def sapato(arq, cor):
    im = np.asarray(Image.open(arq).convert('RGBA'), dtype=np.float32) / 255.0
    l = im[..., :3] @ np.array([0.3, 0.59, 0.11])
    c = np.array(cor) * 0.75
    rgb = np.clip(c[None, None] * (0.35 + 1.1 * l[..., None]), 0, 1)
    return np.dstack([rgb, im[..., 3]])

def main():
    for molde, doador in MOLDES.items():
        dd = json.load(open(os.path.join(RAIZ, doador, 'dados.json')))
        alfa = np.asarray(Image.open(os.path.join(RAIZ, doador, 't0.png')).convert('RGBA'))[..., 3]
        if molde == 'curto': # os recortes do peito da Vivi deixavam ver a blusa branca de baixo
            alfa = np.full_like(alfa, 255)
        for nome_cor, cor in CORES.items():
            pasta = os.path.join(RAIZ, '%s_%s' % (molde, nome_cor))
            os.makedirs(pasta, exist_ok=True)
            rgb = (pintar(cor) * 255).astype(np.uint8)
            Image.fromarray(np.dstack([rgb, alfa])).save(os.path.join(pasta, 't0.png'))
            pecas = []
            for p in dd['pecas']:
                q = dict(p, cor=[1, 1, 1])
                if '_Shoes_' in p['nome']:
                    s = (sapato(os.path.join(RAIZ, doador, p['textura']), cor) * 255).astype(np.uint8)
                    Image.fromarray(s).save(os.path.join(pasta, p['textura']))
                elif p['textura'] != 't0.png':
                    q['textura'] = '%s/%s' % (doador, p['textura']) # peça sem pintura: a do molde
                pecas.append(q)
            json.dump({'id': '%s_%s' % (molde, nome_cor), 'molde': doador, 'pecas': pecas}, open(os.path.join(pasta, 'dados.json'), 'w'))
            print(pasta)

if __name__ == '__main__':
    main()
