# Troca só os PESOS da pele de um GLB do jogo (esqueleto mixamorig) pelos do rig do Tripo da mesma malha:
# cada vértice pega os pesos do vértice mais perto da malha do Tripo (as duas na mesma caixa), osso pelo nome.
# Uso: pesos_tripo.py JOGO.glb TRIPO_RIG.glb SAIDA.glb
import sys,json,struct,numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from gltf import load
from scipy.spatial import cKDTree
JG,TR,OUT=sys.argv[1:4]
gj,gb=load(JG); tj,tb=load(TR)
def acc(j,b,i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]; dt={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}[a['componentType']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0)
    r=np.frombuffer(b,dtype=dt,count=a['count']*n,offset=o); return r.reshape(a['count'],n) if n>1 else r
gp=gj['meshes'][0]['primitives'][0]['attributes']; tp=tj['meshes'][0]['primitives'][0]['attributes']
P=acc(gj,gb,gp['POSITION']).astype(np.float64); Q=acc(tj,tb,tp['POSITION']).astype(np.float64)
TJ=acc(tj,tb,tp['JOINTS_0']).astype(int); TW=acc(tj,tb,tp['WEIGHTS_0']).astype(np.float64)
tn=[tj['nodes'][i]['name'] for i in tj['skins'][0]['joints']]
gn=[gj['nodes'][i]['name'] for i in gj['skins'][0]['joints']]
mapa=np.array([gn.index(n) for n in tn])
# mesma caixa (a do Tripo pode estar girada 180° e em outra escala)
def norm(X): lo=X.min(0); hi=X.max(0); return (X-lo)/(hi-lo)
# as duas já no mesmo espaço (cm, frente +z: TRIPO_RIG aqui é a saída do tripo_para_jogo.py); só centra x/z pela média
Q=Q-[Q[:,0].mean()-P[:,0].mean(),0,Q[:,2].mean()-P[:,2].mean()]
d,ii=cKDTree(Q).query(P); best=(d.mean(),ii,d.max())
print('distância média %.2f cm máx %.2f cm'%(best[0],best[2]))
ii=best[1]
J=mapa[TJ[ii]]; W=TW[ii]; W=W/W.sum(1,keepdims=True)
J=J.astype(np.uint8); W=W.astype(np.float32)
for at,arr in (('JOINTS_0',J),('WEIGHTS_0',W)):
    a=gj['accessors'][gp[at]]; bv=gj['bufferViews'][a['bufferView']]
    a['componentType']=5121 if at=='JOINTS_0' else 5126
    data=arr.tobytes(); bv['byteOffset']=len(gb)+((-len(gb))%4); gb=gb+b'\0'*((-len(gb))%4)+data; bv['byteLength']=len(data); a.pop('byteOffset',None); bv.pop('byteStride',None)
gb=gb+b'\0'*((-len(gb))%4); gj['buffers']=[{'byteLength':len(gb)}]
js=json.dumps(gj,separators=(',',':')).encode(); js+=b' '*((-len(js))%4)
open(OUT,'wb').write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(gb))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(gb),0x004E4942)+gb)
print('ok',OUT)
