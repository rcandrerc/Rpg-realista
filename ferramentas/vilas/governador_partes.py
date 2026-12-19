#!/usr/bin/env python3
# Cidade viva parte 2 (André 2026-12-18: "todos os prédios de entrar"): a Casa do Governador do predios_cidade.glb
# (New-Game-Anime-fontes cidade_cla) ganha mais dois nós, cortados na altura do teto do térreo:
#   governador_terreo = o térreo (piso, paredes até CORTE m, portas e janelas de baixo)
#   governador_cima   = o andar de cima, a torre e os telhados
#   governador_porta_e / governador_porta_d = as duas folhas da porta da frente, com a origem na dobradiça (o app as
#     desenha abertas para dentro: no glb a porta é fechada e o herói passava através dela)
# O app (vilas_mundo.gd) desenha os dois no lugar do governador inteiro e esconde o de cima com o herói lá dentro
# (como a Casa do Comércio do Rio Claro). Rode de novo se o glb do governador mudar:
#   python3 ferramentas/vilas/governador_partes.py
# Só acrescenta (nada do glb muda); sem os nós o app continua desenhando o governador inteiro.
import json, struct, sys
import numpy as np

ARQ = 'godot-prototipo/vilas3d/predios_cidade.glb'
CORTE = 3.4  # o teto do térreo: o reboco do andar de cima começa em 3,5 m (o piso do térreo está a 0,3 m)
ORIGEM = 'governador'
# o vão da porta da frente (no espaço do modelo: frente +z): as folhas (madeira e ferragens) e o fundo escuro do vão
PORTA = dict(x=0.86, z0=3.6, z1=4.1, y0=0.25, y1=2.95)
DOBRA = {'governador_porta_e': (-0.85, 3.9), 'governador_porta_d': (0.85, 3.9)}

def na_porta(v):
    return all(abs(a[0]) < PORTA['x'] and PORTA['z0'] < a[2] < PORTA['z1'] and PORTA['y0'] < a[1] < PORTA['y1'] for a in v)

def ler(caminho):
    b = open(caminho, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    g = json.loads(b[20:20 + n])
    p = 20 + n
    nb = struct.unpack('<I', b[p:p + 4])[0]
    return g, bytearray(b[p + 8:p + 8 + nb])

def acc(g, binb, i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]
    nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    st = v.get('byteStride'); isz = np.dtype(dt).itemsize
    if st and st != nc * isz:
        raw = np.frombuffer(bytes(binb), dtype=np.uint8, count=st * a['count'], offset=off).reshape(a['count'], st)
        return raw[:, :nc * isz].copy().view(dt).reshape(a['count'], nc).astype(np.float64 if dt == np.float32 else np.int64)
    return np.frombuffer(bytes(binb), dtype=dt, count=a['count'] * nc, offset=off).reshape(a['count'], nc).astype(np.float64 if dt == np.float32 else np.int64)

def cortar(V, lado):
    # V: [(pos, nor, uv)] de um triângulo; lado +1 = fica o que está abaixo do corte, -1 = o de cima
    def dentro(v): return (CORTE - v[0][1]) * lado >= 0
    out = []
    for i in range(3):
        a, b = V[i], V[(i + 1) % 3]
        if dentro(a): out.append(a)
        if dentro(a) != dentro(b):
            t = (CORTE - a[0][1]) / (b[0][1] - a[0][1])
            out.append(tuple(a[k] + (b[k] - a[k]) * t for k in range(3)))
    return [(out[0], out[j], out[j + 1]) for j in range(1, len(out) - 1)]

def main():
    g, binb = ler(ARQ)
    nomes = [n.get('name') for n in g['nodes']]
    if 'governador_terreo' in nomes:
        print('já tem governador_terreo: nada a fazer'); return
    no = g['nodes'][nomes.index(ORIGEM)]
    malha = g['meshes'][no['mesh']]
    novos = {}
    for parte, lado in (('governador_terreo', 1), ('governador_cima', -1), ('governador_porta_e', 0), ('governador_porta_d', 0)):
        prims = []
        for p in malha['primitives']:
            mat = g['materials'][p['material']]['name']
            P = acc(g, binb, p['attributes']['POSITION']); N = acc(g, binb, p['attributes']['NORMAL'])
            U = acc(g, binb, p['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in p['attributes'] else None
            I = acc(g, binb, p['indices']).reshape(-1, 3)
            pos, nor, uv = [], [], []
            for t in I:
                V = [(P[k], N[k], U[k] if U is not None else np.zeros(2)) for k in t]
                ys = [v[0][1] for v in V]
                porta = na_porta([v[0] for v in V])
                if lado == 0: # uma folha da porta: só madeira e ferro, do lado dela, com a dobradiça na origem
                    lx = np.mean([v[0][0] for v in V])
                    if not (porta and mat in ('Madeira', 'Ferro') and (lx < 0) == parte.endswith('_e')): continue
                    dx, dz = DOBRA[parte]
                    tris = [tuple((v[0] - np.array([dx, 0, dz]), v[1], v[2]) for v in V)]
                elif lado > 0 and porta and mat in ('Madeira', 'Ferro', 'Vidro'): tris = [] # o vão fica aberto
                elif (lado > 0 and max(ys) <= CORTE) or (lado < 0 and min(ys) >= CORTE): tris = [tuple(V)]
                elif (lado > 0 and min(ys) >= CORTE) or (lado < 0 and max(ys) <= CORTE): tris = []
                else: tris = cortar(V, lado)
                for tr in tris:
                    for v in tr:
                        pos.append(v[0]); n = v[1]; nor.append(n / (np.linalg.norm(n) or 1)); uv.append(v[2])
            if not pos: continue
            prims.append((p, np.array(pos, np.float32), np.array(nor, np.float32), np.array(uv, np.float32) if U is not None else None))
        novos[parte] = prims
    # acrescenta os dados no fim do buffer (sem índices: triângulos soltos)
    def vista(arr, alvo=34962):
        while len(binb) % 4: binb.append(0)
        off = len(binb); dados = arr.tobytes(); binb.extend(dados)
        g['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': len(dados), 'target': alvo})
        return len(g['bufferViews']) - 1
    def acessor(arr, tipo):
        bv = vista(arr); a = {'bufferView': bv, 'componentType': 5126, 'count': len(arr), 'type': tipo}
        if tipo == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        g['accessors'].append(a); return len(g['accessors']) - 1
    for parte, prims in novos.items():
        ps = []
        for p, pos, nor, uv in prims:
            at = {'POSITION': acessor(pos, 'VEC3'), 'NORMAL': acessor(nor, 'VEC3')}
            if uv is not None: at['TEXCOORD_0'] = acessor(uv, 'VEC2')
            ps.append({'attributes': at, 'mode': 4, 'material': p['material']})
        g['meshes'].append({'name': parte, 'primitives': ps})
        nd = {'name': parte, 'mesh': len(g['meshes']) - 1}
        for k in ('translation', 'rotation', 'scale'):
            if k in no: nd[k] = no[k]
        g['nodes'].append(nd)
        g['scenes'][g.get('scene', 0)]['nodes'].append(len(g['nodes']) - 1)
        print(parte, sum(len(x[1]) // 3 for x in prims), 'triângulos')
    while len(binb) % 4: binb.append(0)
    g['buffers'][0]['byteLength'] = len(binb)
    js = json.dumps(g, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb)
    open(ARQ, 'wb').write(out)

if __name__ == '__main__':
    main()
