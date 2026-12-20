#!/usr/bin/env python3
# A porta do Celeiro (André 2026-12-19: "essa porta, quando se abre, ela fica ainda uma estrutura, tá meio bugada"): no
# predios_cidade.glb as travessas, as diagonais e as dobradiças do portão ficam na face de fora das folhas, até 0,42 m
# para fora da linha da porta (z 5,05), e o predios_partes.py só passa para as folhas o que fica até 0,25 m dela. Essas
# peças ficavam no térreo (celeiro_terreo) e apareciam paradas no vão com o portão aberto. Aqui o térreo e as duas folhas
# do Celeiro são feitos de novo a partir do prédio inteiro ("celeiro", que não muda), do mesmo jeito do predios_partes.py,
# com o vão da porta indo até a face de fora do portão; os nós celeiro_terreo/porta0/porta1 passam a usar as malhas novas.
# O resto do glb (os outros prédios, o andar de cima do Celeiro) fica como está. Rodar de novo não muda mais nada:
#   python3 ferramentas/vilas/porta_celeiro.py
import importlib.util, os
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('partes', os.path.join(AQUI, 'predios_partes.py'))
pp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pp)

FORA = 0.45 # m para fora da linha da porta (o portão vai até 0,42)
LADO = 0.04 # folga nas pontas do vão (as dobradiças passam 3 cm da linha da porta)

def na_porta(v, D):
    x0, x1 = D['porta']; z = D['z']
    return all(x0 - LADO < a[0] < x1 + LADO and z - 0.35 < a[2] < z + FORA and -0.05 < a[1] < D.get('alto', 2.95) for a in v)

def main():
    g, binb = pp.ler(pp.ARQ)
    nomes = [n.get('name') for n in g['nodes']]
    D = pp.DENTRO['cid_celeiro']
    # já feito? o térreo não tem mais nada do portão fora da linha da porta
    t = g['nodes'][nomes.index('celeiro_terreo')]
    sobra = 0
    for pr in g['meshes'][t['mesh']]['primitives']:
        if g['materials'][pr['material']]['name'] not in ('Madeira', 'Ferro'):
            continue
        P = pp.acc(g, binb, pr['attributes']['POSITION']).reshape(-1, 3, 3)
        sobra += sum(1 for tri in P if na_porta(tri, D))
    if sobra == 0:
        print('nada a fazer (o portão do Celeiro já sai inteiro com as folhas)')
        return
    pp.CORTE = D['corte']
    pp.na_porta = na_porta
    novos = {}
    pp.partes(g, binb, g['nodes'][nomes.index('celeiro')], 'celeiro', D, novos)
    novos.pop('celeiro_cima', None) # o andar de cima não muda
    # as malhas novas no fim do buffer; os nós de antes passam a apontar para elas (o gravar do predios_partes cria nós novos)
    nos_antes = len(g['nodes'])
    cena = g['scenes'][g.get('scene', 0)]['nodes']
    cena_antes = list(cena)
    gravar = pp.gravar
    def so_malhas(g2, b2, nv):
        gravar(g2, b2, nv)
    # grava acrescentando, depois troca: os nós novos viram os de antes
    import json, struct
    orig_open = open
    pp_open = []
    novos_ordem = list(novos.keys())
    def falso_open(*a, **k):
        return orig_open(os.devnull, 'wb') if a and a[0] == pp.ARQ and 'w' in (a[1] if len(a) > 1 else k.get('mode', 'r')) else orig_open(*a, **k)
    pp.open = falso_open
    gravar(g, binb, novos)
    del pp.open
    for i, parte in enumerate(novos_ordem):
        novo = g['nodes'][nos_antes + i]
        g['nodes'][nomes.index(parte)]['mesh'] = novo['mesh']
    del g['nodes'][nos_antes:]
    g['scenes'][g.get('scene', 0)]['nodes'] = cena_antes
    while len(binb) % 4: binb.append(0)
    g['buffers'][0]['byteLength'] = len(binb)
    js = json.dumps(g, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb)
    orig_open(pp.ARQ, 'wb').write(out)
    print('porta do Celeiro refeita:', ', '.join(novos_ordem))

main()
