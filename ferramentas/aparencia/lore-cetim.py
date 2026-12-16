#!/usr/bin/env python3
# Roupas de Lore pintadas por nós (André 2026-12-16): cetim plissado tingível nos 3 moldes do Crônicas de Yukmei
# (casaco longo = "sombrio", vestido = "branco", vestido curto = "vivi"). A textura "Elegant Dress" do Crônicas não pode
# ir para o jogo (licença proíbe redistribuir o arquivo, e o repositório e o site são públicos): esta é desenhada aqui,
# do zero, no mesmo mapa de UV das blusas do VRoid. As dobras vêm da textura do vestido branco (CC0); o plissado, o
# brilho do cetim e as faixas douradas são desenhados por conta. Cada molde guarda o próprio recorte (alfa).
# Uso: python3 ferramentas/aparencia/lore-cetim.py  (grava godot-prototipo/lore/<molde>/)
import json, os, shutil, sys
import numpy as np
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'godot-prototipo', 'lore')
MOLDES = {'casaco': 'sombrio', 'vestido': 'branco', 'curto': 'vivi'}
# André 2026-12-16: "n quero todas as cores de um vestido só, coloca uma cor e a gente pinta na escolha": cada molde
# sai uma vez, em cinza, e a cor vem da Aparência (CRIADOR.lore_cor; Lore._material multiplica). Renda, mangas e
# faixas douradas ficam numa camada à parte, que não tinge.
CINZA = (0.62, 0.62, 0.62)
PADRAO = {'casaco': 0x7a3ac0, 'vestido': 0x2e9a4a, 'curto': 0xc0202c} # cor de quem ainda não escolheu (as do Crônicas)
OURO = np.array([0.72, 0.55, 0.24])
CINTURA = (506, 522) # faixa dourada na cintura (linha da textura, 1024)
BARRA = (946, 968) # faixa dourada na barra da saia
SAIA = 520 # da cintura para baixo: plissado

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
    fase = x / w * 2 * np.pi * 34 + 6.0 * n1 + 1.5 * n2 + 0.8 * np.sin(y / 160.0 + x / 70.0)
    prega = 0.5 + 0.5 * np.sin(fase)
    prega2 = 0.5 + 0.5 * np.sin(fase * 2.3 + 4.0 * n1)
    t_saia = np.clip(0.45 * dobra + 0.4 * prega + 0.15 * prega2, 0, 1)
    brilho_saia = (prega ** 6) * (0.4 + 0.6 * n2) * (0.5 + 0.5 * dobra)
    # corpete: cetim liso com brilho largo
    seda = 0.5 + 0.5 * np.sin((x + y * 0.6) / 52.0)
    t_corpo = 0.7 * dobra + 0.3 * seda
    saia = y >= SAIA
    t = np.where(saia, t_saia, t_corpo)
    escuro, claro = c * 0.22, np.clip(c * 1.4 + 0.04, 0, 1)
    tt = t[..., None]
    rgb = np.where(tt < 0.5, escuro + (c - escuro) * (tt / 0.5), c + (claro - c) * ((tt - 0.5) / 0.5))
    brilho = np.where(saia, brilho_saia, (seda ** 10) * (0.35 + 0.65 * dobra) * 0.5)
    rgb = rgb + brilho[..., None] * 0.24 * (0.4 + 0.6 * claro)
    pano = np.clip(rgb, 0, 1)
    # por cima do pano (camada que não tinge, Lore._material: detail): renda preta no corpete, mangas pretas de tule
    # e faixas douradas. mascara = quanto essa camada cobre o pano.
    det = np.zeros_like(pano)
    masc = np.zeros((h, w), np.float32)
    corpo = (~saia) & (x >= MANGA[0]) & (x < MANGA[1])
    renda = _renda(x, y) * corpo
    preto = np.array([0.06, 0.05, 0.06])
    det = np.where(renda[..., None] > 0, preto, det)
    masc = np.maximum(masc, renda * 0.88)
    manga = ((x < MANGA[0]) | (x >= MANGA[1])) & ~saia # embaixo dos cantos fica a saia de trás
    tule = preto + 0.10 * dobra[..., None] + 0.05 * (seda ** 8)[..., None]
    tule = tule * (0.85 + 0.15 * _renda(x * 0.5, y * 0.5)[..., None])
    det = np.where(manga[..., None], tule, det)
    masc = np.where(manga, 1.0, masc)
    for a, b in (CINTURA, BARRA): # faixas douradas com uma linha escura em cima e embaixo
        f = (y >= a) & (y < b)
        meio = 1.0 - np.abs((y - (a + b) / 2) / ((b - a) / 2))
        ouro = OURO * (0.55 + 0.45 * meio[..., None]) * (0.8 + 0.2 * dobra[..., None])
        det = np.where(f[..., None], ouro, det)
        masc = np.where(f, 1.0, masc)
        for yy in (a, b - 1):
            det[int(yy)] = det[int(yy)] * 0.35
    return pano, np.clip(det, 0, 1), masc

def sapato(arq, cor):
    im = np.asarray(Image.open(arq).convert('RGBA'), dtype=np.float32) / 255.0
    l = im[..., :3] @ np.array([0.3, 0.59, 0.11])
    c = np.array(cor) * 0.75
    rgb = np.clip(c[None, None] * (0.35 + 1.1 * l[..., None]), 0, 1)
    return np.dstack([rgb, im[..., 3]])

def main():
    for f in os.listdir(RAIZ): # as 12 de antes (molde_cor) viraram 3 tingíveis
        if f.split('_')[0] in MOLDES and f.split('_')[-1] in ('verde', 'vermelho', 'roxo', 'preto'):
            shutil.rmtree(os.path.join(RAIZ, f))
    for molde, doador in MOLDES.items():
        dd = json.load(open(os.path.join(RAIZ, doador, 'dados.json')))
        alfa = np.asarray(Image.open(os.path.join(RAIZ, doador, 't0.png')).convert('RGBA'))[..., 3]
        if molde == 'curto': # os recortes do peito da Vivi deixavam ver a blusa branca de baixo
            alfa = np.full_like(alfa, 255)
        pasta = os.path.join(RAIZ, molde)
        os.makedirs(pasta, exist_ok=True)
        pano, det, masc = pintar(CINZA)
        Image.fromarray(np.dstack([(pano * 255).astype(np.uint8), alfa])).save(os.path.join(pasta, 't0.png'))
        Image.fromarray((det * 255).astype(np.uint8)).save(os.path.join(pasta, 't0_det.png'))
        Image.fromarray((masc * 255).astype(np.uint8)).save(os.path.join(pasta, 't0_masc.png'))
        pecas = []
        for p in dd['pecas']:
            q = dict(p, cor=[1, 1, 1])
            if p['textura'] == 't0.png':
                q.update(tingir=True, detalhe='t0_det.png', mascara='t0_masc.png')
            elif '_Shoes_' in p['nome']:
                s = (sapato(os.path.join(RAIZ, doador, p['textura']), CINZA) * 255).astype(np.uint8)
                Image.fromarray(s).save(os.path.join(pasta, p['textura']))
                q['tingir'] = True
            else:
                q['textura'] = '%s/%s' % (doador, p['textura']) # peça sem pintura: a do molde
            pecas.append(q)
        json.dump({'id': molde, 'molde': doador, 'cor_padrao': PADRAO[molde], 'pecas': pecas}, open(os.path.join(pasta, 'dados.json'), 'w'))
        print(pasta)

if __name__ == '__main__':
    main()
