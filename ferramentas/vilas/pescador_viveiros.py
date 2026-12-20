#!/usr/bin/env python3
# O Pescador com viveiros de peixe no lugar da canoa (André 2026-12-20: "às vezes a cidade não vai ficar na beira do rio...
# essa cabana do pescador já vinha com uns viveiros de criação de peixe, como se fossem uns laguinhos, atrás, em volta").
# O prédio é feito no New-Game-Anime-fontes (cidade_cla/fonte/predios.mjs, função viveiros): dois tanques de tábua com água
# e peixes do lado da cabana, a passarela entre eles, o balde de ração e o puçá; em obra, só a moldura dos tanques. Aqui os
# nós "pescador" e "pescador_obra" do predios_cidade.glb passam a usar as malhas novas do fontes (cidade_cla/glb/pescador*.glb,
# os materiais casados pelo nome) e o térreo, o andar de cima e a folha da porta ("pescador_terreo/_cima/_porta0") são
# feitos de novo do prédio inteiro, como no predios_partes.py. O resto do glb fica como está. Rodar de novo não muda nada:
#   FONTES=/caminho/New-Game-Anime-fontes python3 ferramentas/vilas/pescador_viveiros.py
import importlib.util, os, json, struct
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('partes', os.path.join(AQUI, 'predios_partes.py'))
pp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pp)
FONTES = os.environ.get('FONTES') or os.path.abspath(os.path.join(AQUI, '..', '..', '..', 'New-Game-Anime-fontes'))
GLB = os.path.join(FONTES, 'cidade_cla', 'glb')

def mats(g, mesh):
    return [g['materials'][p['material']]['name'] for p in g['meshes'][mesh]['primitives']]

def main():
    g, binb = pp.ler(pp.ARQ)
    nomes = [n.get('name') for n in g['nodes']]
    if 'Agua' in mats(g, g['nodes'][nomes.index('pescador')]['mesh']):
        print('nada a fazer (o Pescador já tem os viveiros)'); return
    idx = {m['name']: i for i, m in enumerate(g['materials'])}
    def vista(arr, alvo):
        while len(binb) % 4: binb.append(0)
        off = len(binb); dados = arr.tobytes(); binb.extend(dados)
        g['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': len(dados), 'target': alvo})
        return len(g['bufferViews']) - 1
    def acessor(arr, tipo, comp=5126, alvo=34962):
        a = {'bufferView': vista(arr, alvo), 'componentType': comp, 'count': len(arr), 'type': tipo}
        if tipo == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        g['accessors'].append(a); return len(g['accessors']) - 1
    # 1) o prédio inteiro e a obra: as malhas do fontes
    for nome in ('pescador', 'pescador_obra'):
        gs, bs = pp.ler(os.path.join(GLB, nome + '.glb'))
        ps = []
        for p in gs['meshes'][0]['primitives']:
            m = gs['materials'][p['material']]['name']
            assert m in idx, 'material sem par no predios_cidade.glb: ' + m
            at = {'POSITION': acessor(pp.acc(gs, bs, p['attributes']['POSITION']).astype(np.float32), 'VEC3'),
                  'NORMAL': acessor(pp.acc(gs, bs, p['attributes']['NORMAL']).astype(np.float32), 'VEC3')}
            if 'TEXCOORD_0' in p['attributes']: at['TEXCOORD_0'] = acessor(pp.acc(gs, bs, p['attributes']['TEXCOORD_0']).astype(np.float32), 'VEC2')
            ind = acessor(pp.acc(gs, bs, p['indices']).reshape(-1).astype(np.uint32), 'SCALAR', 5125, 34963)
            ps.append({'attributes': at, 'indices': ind, 'mode': 4, 'material': idx[m]})
        g['meshes'].append({'name': nome, 'primitives': ps})
        g['nodes'][nomes.index(nome)]['mesh'] = len(g['meshes']) - 1
        print(nome, sum(gs['accessors'][p['indices']]['count'] // 3 for p in gs['meshes'][0]['primitives']), 'triângulos (fontes)')
    # 2) térreo, andar de cima e folha da porta, do prédio inteiro novo (como o predios_partes.py e o porta_celeiro.py)
    D = pp.DENTRO['cid_pescador']
    pp.CORTE = D['corte']
    novos = {}
    pp.partes(g, binb, g['nodes'][nomes.index('pescador')], 'pescador', D, novos)
    nos_antes = len(g['nodes'])
    cena = g['scenes'][g.get('scene', 0)]
    cena_antes = list(cena['nodes'])
    ordem = list(novos.keys())
    orig_open = open
    pp.open = lambda *a, **k: orig_open(os.devnull, 'wb') if a and a[0] == pp.ARQ else orig_open(*a, **k)
    pp.gravar(g, binb, novos)
    del pp.open
    for i, parte in enumerate(ordem):
        g['nodes'][nomes.index(parte)]['mesh'] = g['nodes'][nos_antes + i]['mesh']
    del g['nodes'][nos_antes:]
    cena['nodes'] = cena_antes
    while len(binb) % 4: binb.append(0)
    g['buffers'][0]['byteLength'] = len(binb)
    js = json.dumps(g, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb)
    orig_open(pp.ARQ, 'wb').write(out)
    print('Pescador com viveiros:', ', '.join(['pescador', 'pescador_obra'] + ordem))

main()
