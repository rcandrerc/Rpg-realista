#!/usr/bin/env python3
# O toco do Lenhador sem o machado cravado (André 2026-12-19: "quando ele chega lá pra bater a madeira, já tem um machado lá
# enfiado... é melhor não ter machado nenhum e ele chega com o machado dele e bate"). No predios_cidade.glb (New-Game-Anime-
# fontes cidade_cla) o machado é parte da malha do Lenhador: a cabeça (material Ferro) e o cabo (Madeira, acima do topo do
# toco) em cima do toco da frente da casa. Aqui esses triângulos viram degenerados (os três cantos no mesmo ponto: não se
# desenham), sem mexer no tamanho de nada do glb; o toco e o resto do prédio ficam como estão. Vale para o prédio inteiro
# ("lenhador") e para o térreo de entrar ("lenhador_terreo", de predios_partes.py). Rodar de novo não muda mais nada:
#   python3 ferramentas/vilas/toco_sem_machado.py
import struct, importlib.util, os
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('partes', os.path.join(AQUI, 'predios_partes.py'))
pp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pp)

# a caixa do toco no espaço do prédio (frente +z): o toco vai do chão a TOPO m; o machado é o que está acima dele (o cabo
# vai até 1,13 m) e a cabeça de ferro
CAIXA = (0.0, 0.95, 3.2, 4.0) # x0, x1, z0, z1
TOPO = 0.55

def main():
    g, binb = pp.ler(pp.ARQ)
    tirados = 0
    for n in g['nodes']:
        if n.get('name') not in ('lenhador', 'lenhador_terreo') or 'mesh' not in n:
            continue
        for pr in g['meshes'][n['mesh']]['primitives']:
            mat = g['materials'][pr['material']]['name'] if 'material' in pr else ''
            if mat not in ('Ferro', 'Madeira'):
                continue
            P = pp.acc(g, binb, pr['attributes']['POSITION'])
            if 'indices' in pr:
                a = g['accessors'][pr['indices']]
                v = g['bufferViews'][a['bufferView']]
                dt = {5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
                off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
                I = np.frombuffer(bytes(binb), dtype=dt, count=a['count'], offset=off).reshape(-1, 3).copy()
            else:
                I = np.arange(len(P)).reshape(-1, 3)
            T = P[I]
            na_caixa = np.all((T[:, :, 0] > CAIXA[0]) & (T[:, :, 0] < CAIXA[1]) & (T[:, :, 2] > CAIXA[2]) & (T[:, :, 2] < CAIXA[3]), axis=1)
            machado = na_caixa & ((T[:, :, 1].max(axis=1) > TOPO) if mat == 'Madeira' else True)
            # já degenerado (rodado antes): fica como está
            machado &= ~np.all(np.abs(T - T[:, :1, :]).max(axis=2) < 1e-9, axis=1)
            if not machado.any():
                continue
            if 'indices' in pr:
                I[machado] = I[machado][:, :1] # os três cantos no primeiro
                binb[off:off + I.nbytes] = I.astype(dt).tobytes()
            else:
                a = g['accessors'][pr['attributes']['POSITION']]
                v = g['bufferViews'][a['bufferView']]
                off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
                st = v.get('byteStride') or 12
                for t in np.nonzero(machado)[0]:
                    p0 = bytes(binb[off + st * (3 * t):off + st * (3 * t) + 12])
                    for k in (1, 2):
                        binb[off + st * (3 * t + k):off + st * (3 * t + k) + 12] = p0
            tirados += int(machado.sum())
            print(n['name'], mat, 'triângulos do machado tirados:', int(machado.sum()))
    if tirados == 0:
        print('nada a tirar (já estava sem o machado)')
        return
    b = open(pp.ARQ, 'rb').read()
    nj = struct.unpack('<I', b[12:16])[0]
    p = 20 + nj
    nb = struct.unpack('<I', b[p:p + 4])[0]
    assert nb == len(binb)
    open(pp.ARQ, 'wb').write(b[:p + 8] + bytes(binb) + b[p + 8 + nb:])

main()
