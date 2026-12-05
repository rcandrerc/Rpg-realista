import sys,json,struct,io,numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from gltf import load,worlds
from juntas import J,PAR,DEFORMA,PONTA
from PIL import Image
LAVA,PUMP,PESOS,OUT=sys.argv[1:5]
S=270.0  # metros do Tripo -> cm (como o Pumpkinhulk e as animações Mixamo)
lj,lb=load(LAVA); pj,pb=load(PUMP)
W,par=worlds(pj); nm={n.get('name'):i for i,n in enumerate(pj['nodes'])}
ORDEM=[pj['nodes'][i]['name'][9:] for i in pj['skins'][0]['joints']]
def acc(j,b,i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]; dt={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}[a['componentType']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0)
    return np.frombuffer(lb if j is lj else pb,dtype=dt,count=a['count']*n,offset=o).reshape(a['count'],n) if n>1 else np.frombuffer(lb if j is lj else pb,dtype=dt,count=a['count'],offset=o)
pr=lj['meshes'][0]['primitives'][0]
pos=acc(lj,lb,pr['attributes']['POSITION']).astype(np.float64)
nor=acc(lj,lb,pr['attributes']['NORMAL']); uv=acc(lj,lb,pr['attributes']['TEXCOORD_0']); idx=acc(lj,lb,pr['indices'])
# pesos: média dos 6 vizinhos do molde (voxel) pelo inverso da distância
from scipy.spatial import cKDTree
P=np.load(PESOS); t=cKDTree(P['co'][P['w'].sum(1)>0]); Wp=P['w'][P['w'].sum(1)>0]
d,ii=t.query(pos,k=6); wd=1/(d+1e-4); Wv=(Wp[ii]*wd[:,:,None]).sum(1)/wd.sum(1)[:,None]
top=np.argsort(-Wv,1)[:,:4]; tw=np.take_along_axis(Wv,top,1); tw[tw<0.02]=0; tw/=tw.sum(1,keepdims=True)
jidx=np.array([ORDEM.index(DEFORMA[k]) for k in range(len(DEFORMA))])[top]
# esqueleto: posição do golem, eixos do Pumpkinhulk girados pela menor rotação que leva o osso dele ao do golem
pw=lambda n: W[nm['mixamorig'+n]]
L=lambda n: np.array(J[n])*S
def rmin(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b
    if np.linalg.norm(v)<1e-9: return np.eye(3)
    vx=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+vx+vx@vx/(1+c)
delta={}
for n in ORDEM:
    if n in PONTA: delta[n]=rmin(pw(PONTA[n])[:3,3]-pw(n)[:3,3], L(PONTA[n])-L(n))
for n in ORDEM:
    if n not in delta:
        p=PAR[n]
        while p not in delta: p=PAR[p]
        delta[n]=delta[p]
NW={}
for n in ORDEM:
    R=pw(n)[:3,:3]; R=R/np.linalg.norm(R,axis=0)
    M=np.eye(4); M[:3,:3]=delta[n]@R; M[:3,3]=L(n); NW[n]=M
nodes=[]; ix={}
for n in ORDEM: ix[n]=len(nodes); nodes.append({'name':'mixamorig'+n})
for n in ORDEM:
    loc=NW[n] if n=='Hips' else np.linalg.inv(NW[PAR[n]])@NW[n]
    nodes[ix[n]]['matrix']=[float(x) for x in loc.T.flatten()]
for n in ORDEM:
    ch=[ix[c] for c in ORDEM if PAR.get(c)==n]
    if ch: nodes[ix[n]]['children']=ch
# olhos acesos (pontos do main.gd estilo_mixamo), presos na cabeça
for nome,x in (('olho_e',0.021),('olho_d',-0.021)):
    p=np.linalg.inv(NW['Head'])@np.array([x*S,0.668*S,0.108*S,1])
    nodes[ix['Head']]['children'].append(len(nodes)); nodes.append({'name':nome,'translation':[float(v) for v in p[:3]]})
mesh_node=len(nodes); nodes.append({'name':'GolemLava','mesh':0,'skin':0})
root=len(nodes); nodes.append({'name':'Golem','children':[ix['Hips'],mesh_node]})
# textura + brilho (só as rachaduras de lava acendem)
img=lj['images'][0]; bv=lj['bufferViews'][img['bufferView']]; cor=bytes(lb[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']])
im=Image.open(io.BytesIO(cor)).convert('RGB').resize((1024,1024),Image.LANCZOS); bc=io.BytesIO(); im.save(bc,'JPEG',quality=90); cor=bc.getvalue(); a=np.asarray(im).astype(np.float32)/255
r,g,b=a[...,0],a[...,1],a[...,2]; mx=a.max(2); mn=a.min(2); sat=(mx-mn)/(mx+1e-4)
k=np.clip((r-0.35)/0.4,0,1)*np.clip((sat-0.45)/0.3,0,1)
em=(a*k[...,None]*1.0*255).astype(np.uint8); bb=io.BytesIO(); Image.fromarray(em).save(bb,'JPEG',quality=88); brilho=bb.getvalue()
ibm=np.stack([np.linalg.inv(NW[n]).T.flatten() for n in ORDEM]).astype(np.float32)
bufs=[]; views=[]; accs=[]
def add(data,target=None):
    o=sum(len(x) for x in bufs); pad=(-len(data))%4; bufs.append(data+b'\0'*pad); v={'buffer':0,'byteOffset':o,'byteLength':len(data)}
    if target: v['target']=target
    views.append(v); return len(views)-1
def addacc(arr,ct,tp,target=34962,mm=False):
    v=add(arr.tobytes(),target); a={'bufferView':v,'componentType':ct,'count':len(arr),'type':tp}
    if mm: a['min']=[float(x) for x in arr.min(0)]; a['max']=[float(x) for x in arr.max(0)]
    accs.append(a); return len(accs)-1
aP=addacc((pos*S).astype(np.float32),5126,'VEC3',mm=True); aN=addacc(nor.astype(np.float32),5126,'VEC3'); aU=addacc(uv.astype(np.float32),5126,'VEC2')
aJ=addacc(jidx.astype(np.uint8),5121,'VEC4'); aW=addacc(tw.astype(np.float32),5126,'VEC4'); aI=addacc(idx.astype(np.uint32),5125,'SCALAR',34963)
aB=addacc(ibm,5126,'MAT4',None)
v1=add(cor); v2=add(brilho)
g={'asset':{'version':'2.0','generator':'rpg-realista golem-lava (Tripo + esqueleto Mixamo)'},'scene':0,'scenes':[{'nodes':[root]}],'nodes':nodes,
   'meshes':[{'name':'GolemLava','primitives':[{'attributes':{'POSITION':aP,'NORMAL':aN,'TEXCOORD_0':aU,'JOINTS_0':aJ,'WEIGHTS_0':aW},'indices':aI,'material':0}]}],
   'skins':[{'joints':[ix[n] for n in ORDEM],'inverseBindMatrices':aB,'skeleton':ix['Hips']}],
   'materials':[{'name':'golem_lava','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':0.9},'emissiveTexture':{'index':1},'emissiveFactor':[1,1,1]}],
   'textures':[{'source':0,'sampler':0},{'source':1,'sampler':0}],'samplers':[{'magFilter':9729,'minFilter':9987}],
   'images':[{'bufferView':v1,'mimeType':'image/jpeg'},{'bufferView':v2,'mimeType':'image/jpeg'}],
   'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':sum(len(x) for x in bufs)}]}
js=json.dumps(g,separators=(',',':')).encode(); js+=b' '*((-len(js))%4); bin_=b''.join(bufs)
out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bin_))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bin_),0x004E4942)+bin_
open(OUT,'wb').write(out); print('ok',len(out),'sem peso',int((tw.sum(1)<0.99).sum()), 'img',im.size)
