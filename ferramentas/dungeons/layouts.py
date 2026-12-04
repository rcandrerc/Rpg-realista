# Exporta os mapas aprovados (mapas.py, André 2026-12-03) para JSON: python3 ferramentas/dungeons/layouts.py saida.json
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mapas
out = {}
for D in mapas.DUNGEONS:
  cam, ramos = mapas.gerar(D)
  todos = cam + ramos
  idx = {id(c): i for i, c in enumerate(todos)}
  nos = [dict(x=round(c['x'], 2), y=round(c['y'], 2), r=round(c['r'], 2), h=round(c['h'], 2), tipo=c['tipo']) for c in todos]
  ar = []
  for i in range(1, len(cam)):
    e = dict(a=i - 1, b=i)
    if cam[i].get('obs'): e['obs'] = cam[i]['obs']
    ar.append(e)
  for r in ramos: ar.append(dict(a=idx[id(r['pai'])], b=idx[id(r)], ramo=True))
  for r, c in D['_lacos']: ar.append(dict(a=idx[id(r)], b=idx[id(c)], laco=True))
  out[D['n']] = dict(nome=D['nome'], nv=D['nv'], fog=D['fog'], ondasEm=D['ondasEm'][:D['ondas']], elite=D['elite'], nos=nos, arestas=ar, n=len(cam))
json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'layouts.json', 'w'))
for k, v in out.items(): print(k, v['nome'], len(v['nos']), 'main', v['n'], 'arestas', len(v['arestas']), 'fog', v['fog'], 'elite', v['elite'])
