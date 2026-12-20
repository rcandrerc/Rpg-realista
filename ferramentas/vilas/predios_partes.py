#!/usr/bin/env python3
# Cidade viva (André 2026-12-18: "todos os prédios de entrar"): cada prédio de entrar do predios_cidade.glb
# (New-Game-Anime-fontes cidade_cla) ganha nós a mais, cortados na altura do teto do térreo (CIDADE.dentro em
# shared/dados.js: corte, porta, folhas):
#   <nome>_terreo  = o térreo (piso, paredes até o corte, janelas de baixo; o vão da porta vazio)
#   <nome>_cima    = o andar de cima, a torre e os telhados
#   <nome>_porta0, <nome>_porta1 = as folhas da porta da frente, com a origem na dobradiça (o app as desenha abertas
#     para dentro: no glb a porta é fechada e o herói passava através dela)
# O app (vilas_mundo.gd) desenha as partes no lugar do prédio inteiro e esconde o de cima com o herói lá dentro
# (como a Casa do Comércio do Rio Claro). Rode de novo se o glb mudar (parte do glb do jeito que veio das fontes):
#   python3 ferramentas/vilas/predios_partes.py
# Só acrescenta (nada do glb muda); sem os nós o app continua desenhando o prédio inteiro.
import json, struct, sys
import numpy as np

import subprocess
ARQ = 'godot-prototipo/vilas3d/predios_cidade.glb'
DENTRO = json.loads(subprocess.check_output(['node', '-e', "import('./shared/dados.js').then((m) => console.log(JSON.stringify(m.CIDADE.dentro)))"]))
CORTE = 0.0

def na_porta(v, D):
    # o vão da porta da frente: as folhas (madeira e ferragens) e o fundo escuro (vidro) do vão (até D.alto: o portão do celeiro)
    x0, x1 = D['porta']; z = D['z']
    return all(x0 - 0.02 < a[0] < x1 + 0.02 and z - 0.35 < a[2] < z + 0.25 and -0.05 < a[1] < D.get('alto', 2.95) for a in v)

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
    global CORTE
    g, binb = ler(ARQ)
    nomes = [n.get('name') for n in g['nodes']]
    if any(n.endswith('_terreo') for n in nomes):
        print('o glb já tem as partes: tire-as antes (git checkout do glb) para refazer'); return
    novos = {}
    for chave, D in DENTRO.items():
        origem = chave[4:]  # cid_governador -> governador
        if origem not in nomes:
            print('sem o nó', origem); continue
        CORTE = D['corte']
        partes(g, binb, g['nodes'][nomes.index(origem)], origem, D, novos)
    gravar(g, binb, novos)

def partes(g, binb, no, origem, D, novos):
    malha = g['meshes'][no['mesh']]
    folhas = D['folhas']
    meio = (D['porta'][0] + D['porta'][1]) / 2
    for parte, lado in [(origem + '_terreo', 1), (origem + '_cima', -1)] + [(origem + '_porta%d' % i, 0) for i in range(len(folhas))]:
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
                porta = na_porta([v[0] for v in V], D)
                if lado == 0: # uma folha da porta: só madeira e ferro, do lado dela, com a dobradiça na origem
                    lx = np.mean([v[0][0] for v in V])
                    k = int(parte[-1])
                    if not (porta and mat in ('Madeira', 'Ferro') and (len(folhas) == 1 or (lx < meio) == (k == 0))): continue
                    dx, dz = folhas[k][0], D['z']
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
        if lado > 0: cruzes(g, prims)
        novos[parte] = (prims, no)

# janela sem a cruz de madeira (André 2026-12-19: "as janelas do fundo da casa do governador, por dentro, estão um buraco
# aberto... tem que pelo menos ter a cruzinha"): o vidro só tem a face de fora (e a cruz pintada nele). No térreo, a janela
# de vidro sem ripa de madeira no meio ganha a cruz: duas ripas (caixas de 7 cm) no plano do vidro, vistas dos dois lados
RIPA = 0.035
def cruzes(g, prims):
    mad = next((i for i, x in enumerate(prims) if g['materials'][x[0]['material']]['name'] == 'Madeira'), None)
    vid = next((x for x in prims if g['materials'][x[0]['material']]['name'] == 'Vidro'), None)
    if mad is None or vid is None: return
    P = vid[1].reshape(-1, 3, 3); N = vid[2].reshape(-1, 3, 3)
    janelas = {}
    for t, n in zip(P, N):  # junta os triângulos do mesmo vidro (mesmo plano, encostados)
        ax = int(np.argmax(np.abs(n[0]))); k = (ax, round(float(t[0][ax]), 2), np.sign(n[0][ax]))
        lo, hi = t.min(0), t.max(0)
        for J in janelas.setdefault(k, []):
            if all(lo[i] <= J[1][i] + 0.01 and hi[i] >= J[0][i] - 0.01 for i in range(3)):
                J[0] = np.minimum(J[0], lo); J[1] = np.maximum(J[1], hi); break
        else: janelas[k].append([lo, hi])
    M = prims[mad][1].reshape(-1, 3, 3)
    cm = M.mean(1)
    novas_p, novas_n, novas_u = [], [], []
    for (ax, plano, sinal), lista in janelas.items():
        if ax == 1: continue
        o = 2 if ax == 0 else 0  # o eixo de lado da janela
        for lo, hi in lista:
            c = (lo + hi) / 2; w = hi[o] - lo[o]; h = hi[1] - lo[1]
            if w < 0.3 or h < 0.3: continue
            perto = (np.abs(cm[:, ax] - plano) < 0.15) & (np.abs(cm[:, o] - c[o]) < w * 0.3) & (np.abs(cm[:, 1] - c[1]) < h * 0.3)
            if perto.any(): continue  # já tem ripa no meio
            meio = plano - sinal * 0.04  # um pouco para dentro do vidro
            for (ho, hy) in [(RIPA, h / 2), (w / 2, RIPA)]:
                caixa(ax, o, meio, c[o], c[1], ho, hy, novas_p, novas_n, novas_u)
    if not novas_p: return
    p, pos, nor, uv = prims[mad]
    prims[mad] = (p, np.concatenate([pos, np.array(novas_p, np.float32)]), np.concatenate([nor, np.array(novas_n, np.float32)]),
                  None if uv is None else np.concatenate([uv, np.array(novas_u, np.float32)]))
    print('  cruz em', len(novas_p) // 72, 'janela(s)')

def caixa(ax, o, a0, co, cy, ho, hy, P, N, U):
    # caixa de meia largura ho (eixo o), meia altura hy, meia espessura RIPA (eixo ax), centro (a0, co, cy)
    def pt(a, b, y):
        v = [0.0, y, 0.0]; v[ax] = a; v[o] = b; return v
    for d in (-1, 1):
        for eixo in ('a', 'b', 'y'):
            # a face perpendicular ao eixo, do lado d; os 4 cantos em volta, na ordem que aponta para fora
            if eixo == 'a': q = [pt(a0 + d * RIPA, co + s * ho, cy + t * hy) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            elif eixo == 'b': q = [pt(a0 + s * RIPA, co + d * ho, cy + t * hy) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            else: q = [pt(a0 + s * RIPA, co + t * ho, cy + d * hy) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            n = [0.0, 0.0, 0.0]; n[{'a': ax, 'b': o, 'y': 1}[eixo]] = float(d)
            q = np.array(q)
            tri = [q[0], q[1], q[2], q[0], q[2], q[3]]
            if np.dot(np.cross(tri[1] - tri[0], tri[2] - tri[0]), n) < 0: tri = [q[0], q[2], q[1], q[0], q[3], q[2]]
            for v in tri: P.append(v); N.append(n)
            for uv in ((0, 0), (1, 0), (1, 1), (0, 0), (1, 1), (0, 1)): U.append((uv[0] * 0.1, uv[1] * 0.5))

def gravar(g, binb, novos):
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
    for parte, (prims, no) in novos.items():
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
