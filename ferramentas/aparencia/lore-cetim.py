#!/usr/bin/env python3
# Roupas de Lore pintadas por nós (André 2026-12-16): cetim plissado em 4 cores nos 3 moldes do Crônicas de Yukmei
# (casaco longo = "sombrio", vestido = "branco", vestido curto = "vivi"). A textura "Elegant Dress" do Crônicas não pode
# ir para o jogo (licença proíbe redistribuir o arquivo, e o repositório e o site são públicos): esta é desenhada aqui,
# do zero, no mesmo mapa de UV das blusas do VRoid (16/12, foto do André: dobras largas de tafetá, mangas pretas de
# veludo, corpete e barra de renda preta, fita preta na cintura). As dobras vêm da textura do vestido branco (CC0); o
# brilho do cetim, a renda e a fita são desenhados por conta. Cada molde guarda o próprio recorte (alfa).
# Uso: python3 ferramentas/aparencia/lore-cetim.py  (grava godot-prototipo/lore/<molde>_<cor>/)
import json, os, sys
import numpy as np
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'godot-prototipo', 'lore')
MOLDES = {'casaco': 'sombrio', 'vestido': 'branco', 'curto': 'vivi'}
CORES = {'verde': (0.04, 0.23, 0.09), 'vermelho': (0.38, 0.02, 0.04), 'roxo': (0.21, 0.05, 0.33), 'preto': (0.12, 0.11, 0.14)}

CINTURA = (506, 522) # faixa dourada na cintura (linha da textura, 1024)
BARRA = (946, 968) # faixa dourada na barra da saia
SAIA = 520 # da cintura para baixo: plissado
PREGAS = 13 # dobras largas e fundas em volta da saia (eram 34 pregas finas)
RENDA_BARRA = 900 # renda preta da barra começa aqui

MANGA = (262, 762) # acima da cintura, fora desta faixa de x, ficam as mangas (mapa das blusas do VRoid)

def _ruido(h, w, escala, semente, alto=1):
    # alto > 1 estica o ruído na vertical (prega corre de cima para baixo)
    g = np.random.default_rng(semente).random((h // (escala * alto) + 2, w // escala + 2)).astype(np.float32)
    return np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), dtype=np.float32) / 255.0

def _renda(x, y):
    # renda preta desenhada: flores de 4 pétalas numa malha de losangos, com furinhos (0 = furo, 1 = linha)
    u, v = (x % 28.0) - 14.0, (y % 28.0) - 14.0
    r = np.sqrt(u * u + v * v)
    ang = np.arctan2(v, u)
    petala = np.abs(r - (6.0 + 2.5 * np.cos(4 * ang))) < 1.3
    miolo = r < 1.8
    malha = (np.abs(((x + y) % 14.0) - 7.0) < 0.7) | (np.abs(((x - y) % 14.0) - 7.0) < 0.7)
    return (petala | miolo | (malha & (r > 9.5))).astype(np.float32)

def pintar(cor):
    L = np.asarray(Image.open(os.path.join(RAIZ, 'branco', 't0.png')).convert('L'), dtype=np.float32)
    dobra = np.clip((L - 150.0) / 75.0, 0.0, 1.0) # 0 = fundo da dobra, 1 = alto
    h, w = L.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    c = np.array(cor)
    # saia: cetim com pregas soltas e irregulares (largura e torção variam com ruído), brilho forte no alto da prega
    n1, n2 = _ruido(h, w, 48, 1, 6), _ruido(h, w, 12, 2, 10)
    fase = x / w * 2 * np.pi * PREGAS + 6.0 * n1 + 1.5 * n2 + 0.8 * np.sin(y / 160.0 + x / 70.0)
    prega = 0.5 + 0.5 * np.sin(fase)
    prega2 = 0.5 + 0.5 * np.sin(fase * 2.3 + 4.0 * n1)
    t_saia = np.clip(0.45 * dobra + 0.4 * prega + 0.15 * prega2, 0, 1)
    brilho_saia = (prega ** 4) * (0.5 + 0.5 * n2) * (0.5 + 0.5 * dobra) * 1.8 # tafetá: reflexo largo e forte
    # corpete: cetim liso com brilho largo
    seda = 0.5 + 0.5 * np.sin((x + y * 0.6) / 52.0)
    t_corpo = 0.7 * dobra + 0.3 * seda
    saia = y >= SAIA
    t = np.where(saia, t_saia, t_corpo)
    escuro, claro = c * 0.12, np.clip(c * 2.1 + 0.06, 0, 1) # dobra funda e alto bem claro (foto do André 16/12)
    tt = t[..., None]
    rgb = np.where(tt < 0.5, escuro + (c - escuro) * (tt / 0.5), c + (claro - c) * ((tt - 0.5) / 0.5))
    brilho = np.where(saia, brilho_saia, (seda ** 10) * (0.35 + 0.65 * dobra) * 0.5)
    rgb = rgb + brilho[..., None] * 0.24 * (0.4 + 0.6 * claro)
    # renda preta por cima do corpete (deixa ver o cetim pelos furos)
    corpo = (~saia) & (x >= MANGA[0]) & (x < MANGA[1])
    renda = _renda(x, y) * corpo
    rgb = np.where(corpo[..., None], rgb * 0.62, rgb) # corpete mais escuro que a saia (o brilho fica na saia)
    preto = np.array([0.05, 0.04, 0.05]) + c * 0.12
    rgb = rgb * (1 - 0.88 * renda[..., None]) + preto * 0.88 * renda[..., None]
    # mangas pretas de veludo (foto do André 16/12): quase preto, brilho cinza fraco na dobra, sem a cor do vestido
    manga = ((x < MANGA[0]) | (x >= MANGA[1])) & ~saia # embaixo dos cantos fica a saia de trás
    veludo = np.array([0.03, 0.028, 0.032]) + 0.10 * (dobra ** 2)[..., None] + 0.05 * (seda ** 8)[..., None]
    rgb = np.where(manga[..., None], veludo, rgb)
    # cintura: fita preta de cetim; barra: renda preta larga em cima da cor, com a borda preta
    f = (y >= CINTURA[0]) & (y < CINTURA[1])
    meio = 1.0 - np.abs((y - sum(CINTURA) / 2) / ((CINTURA[1] - CINTURA[0]) / 2))
    rgb = np.where(f[..., None], np.array([0.04, 0.035, 0.04]) + 0.16 * (meio ** 3)[..., None], rgb)
    f = (y >= RENDA_BARRA) & (y < BARRA[1])
    r = _renda(x * 0.8, y * 0.8) * f
    rgb = rgb * (1 - 0.9 * r[..., None]) + np.array([0.03, 0.025, 0.03]) * 0.9 * r[..., None]
    f = (y >= BARRA[1] - 8) & (y < BARRA[1])
    rgb = np.where(f[..., None], np.array([0.03, 0.025, 0.03]), rgb)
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
