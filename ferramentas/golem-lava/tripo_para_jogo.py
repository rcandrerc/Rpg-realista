# Monstro com rig do Tripo (bípede, ossos mixamorig:) -> GLB do jogo: esqueleto com os EIXOS do Pumpkinhulk (as animações
# Mixamo do jogo entram direto, como no GolemLava), juntas e PESOS do rig do Tripo, em cm, olhos olho_e/olho_d.
# Uso: tripo_para_jogo.py TRIPO_RIG.glb Pumpkinhulk.glb ALTURA_CM NOME_MALHA SAIDA.glb [VELHO.glb (olhos por caixa)]
import sys,json,struct,io,numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from gltf import load,worlds
from PIL import Image
TR,PUMP,ALT,NOME,OUT=sys.argv[1:6]; VELHO=sys.argv[6] if len(sys.argv)>6 else None
ALT=float(ALT)
tj,tb=load(TR); pj,pb=load(PUMP)
def acc(j,b,i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]; dt={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}[a['componentType']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride')
    if st and st!=n*np.dtype(dt).itemsize:
        raw=np.frombuffer(b,dtype=np.uint8,count=st*a['count'],offset=o).reshape(a['count'],st)[:,:n*np.dtype(dt).itemsize]
        return raw.copy().view(dt).reshape(a['count'],n)
    r=np.frombuffer(b,dtype=dt,count=a['count']*n,offset=o)
    return r.reshape(a['count'],n) if n>1 else r
TW,_=worlds(tj)
mn=[i for i,n in enumerate(tj['nodes']) if 'mesh' in n][0]
pr=tj['meshes'][tj['nodes'][mn]['mesh']]['primitives'][0]
pos=acc(tj,tb,pr['attributes']['POSITION']).astype(np.float64); nor=acc(tj,tb,pr['attributes']['NORMAL']).astype(np.float64)
uv=acc(tj,tb,pr['attributes']['TEXCOORD_0']); idx=acc(tj,tb,pr['indices']).astype(np.uint32)
TJ=acc(tj,tb,pr['attributes']['JOINTS_0']).astype(int); TWt=acc(tj,tb,pr['attributes']['WEIGHTS_0']).astype(np.float64)
sk=tj['skins'][0]; ibm=acc(tj,tb,sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
nomes=[tj['nodes'][i]['name'].replace('mixamorig:','') for i in sk['joints']]
# vértices e juntas no mesmo espaço (o da malha, onde vale o bind)
J={n:np.linalg.inv(ibm[k])[:3,3] for k,n in enumerate(nomes)}
# frente = +z (dedos do pé na frente do tornozelo); senão gira 180° em y
fz=(J['LeftToe_End'][2]+J['RightToe_End'][2])/2-(J['LeftFoot'][2]+J['RightFoot'][2])/2
G=np.diag([-1,1,-1.0]) if fz<0 else np.eye(3)
pos=pos@G.T; nor=nor@G.T; J={n:G@v for n,v in J.items()}
y0=pos[:,1].min(); S=ALT/(pos[:,1].max()-y0)
pos=(pos-[0,y0,0])*S; J={n:(v-[0,y0,0])*S for n,v in J.items()}
print('frente',fz>0,'escala',S,'altura',pos[:,1].max())
W,par=worlds(pj); nm={n.get('name'):i for i,n in enumerate(pj['nodes'])}
ORDEM=[pj['nodes'][i]['name'][9:] for i in pj['skins'][0]['joints']]
PAR={}
for n in ORDEM:
    i=nm['mixamorig'+n]
    if i in par and pj['nodes'][par[i]].get('name','').startswith('mixamorig'): PAR[n]=pj['nodes'][par[i]]['name'][9:]
# olho: na frente da cabeça (só posição; não deforma)
if 'RightEye' not in J: J['RightEye']=J['Head']*0.5+J['HeadTop_End']*0.5+np.array([-0.04*ALT/2,0,0.08*ALT/2])
# pesos: junta do Tripo -> mesma junta no esqueleto do jogo
mapa=np.array([ORDEM.index(n) for n in nomes])
jidx=mapa[TJ]; tw=TWt/np.maximum(TWt.sum(1,keepdims=True),1e-9)
pw=lambda n: W[nm['mixamorig'+n]]
def rmin(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b
    if np.linalg.norm(v)<1e-9: return np.eye(3)
    vx=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+vx+vx@vx/(1+c)
PONTA={'Hips':'Spine','Spine':'Spine1','Spine1':'Spine2','Spine2':'Neck','Neck':'Head','Head':'HeadTop_End'}
for sd in ('Left','Right'):
    PONTA.update({sd+'Shoulder':sd+'Arm',sd+'Arm':sd+'ForeArm',sd+'ForeArm':sd+'Hand',sd+'Hand':sd+'HandMiddle1',sd+'UpLeg':sd+'Leg',sd+'Leg':sd+'Foot',sd+'Foot':sd+'ToeBase',sd+'ToeBase':sd+'Toe_End'})
    for f in ('Index','Middle','Ring','Pinky','Thumb'):
        for i in (1,2,3): PONTA[sd+'Hand%s%d'%(f,i)]=sd+'Hand%s%d'%(f,i+1)
# pose do Pumpkinhulk: cada osso do Tripo girado (menor rotação) até a direção do mesmo osso no Pumpkinhulk, e a malha
# vai junto pelos pesos do Tripo. Assim os eixos do Pumpkinhulk servem certinho e as animações Mixamo entram direto.
REPOSE=bool(os.environ.get('REPOSE'))
A={}
for n in ORDEM:
    if REPOSE and n in PONTA and n in J and PONTA[n] in J and n!='Hips': A[n]=rmin(J[PONTA[n]]-J[n], pw(PONTA[n])[:3,3]-pw(n)[:3,3])
A['Hips']=np.eye(3)
for n in ORDEM:
    if n not in A:
        q=PAR[n]
        while q not in A: q=PAR[q]
        A[n]=A[q]
NJ={'Hips':J['Hips']}
for n in ORDEM:
    if n!='Hips': pass
def nj(n):
    if n in NJ: return NJ[n]
    NJ[n]=nj(PAR[n])+A[PAR[n]]@(J[n]-J[PAR[n]]); return NJ[n]
for n in ORDEM: nj(n)
Mb=np.stack([np.r_[np.c_[A[n],NJ[n]-A[n]@J[n]],[[0,0,0,1]]] for n in ORDEM])
Mv=np.einsum('vk,vkij->vij',tw,Mb[jidx])
pos=np.einsum('vij,vj->vi',Mv[:,:3,:3],pos)+Mv[:,:3,3]
nor=np.einsum('vij,vj->vi',Mv[:,:3,:3],nor); nor/=np.linalg.norm(nor,axis=1,keepdims=True)
sy=pos[:,1].min(); pos[:,1]-=sy
J0=dict(J); J={n:v-[0,sy,0] for n,v in NJ.items()}
delta={}
for n in ORDEM:
    if n in PONTA and n in J and PONTA[n] in J: delta[n]=rmin(pw(PONTA[n])[:3,3]-pw(n)[:3,3], J[PONTA[n]]-J[n])
for n in ORDEM:
    if n not in delta:
        p=PAR[n]
        while p not in delta: p=PAR[p]
        delta[n]=delta[p]
NW={}
for n in ORDEM:
    R=pw(n)[:3,:3]; R=R/np.linalg.norm(R,axis=0)
    M=np.eye(4); M[:3,:3]=delta[n]@R; M[:3,3]=J[n]; NW[n]=M
nodes=[]; ix={}
for n in ORDEM: ix[n]=len(nodes); nodes.append({'name':'mixamorig'+n})
for n in ORDEM:
    loc=NW[n] if n=='Hips' else np.linalg.inv(NW[PAR[n]])@NW[n]
    nodes[ix[n]]['matrix']=[float(x) for x in loc.T.flatten()]
for n in ORDEM:
    ch=[ix[c] for c in ORDEM if PAR.get(c)==n]
    if ch: nodes[ix[n]]['children']=ch
# olhos: os do modelo velho levados pela caixa da malha (mesma malha, outra escala), ou na frente da cabeça
olhos=[]
if VELHO:
    vj,vb=load(VELHO); VW,_=worlds(vj)
    vm=[i for i,n in enumerate(vj['nodes']) if 'mesh' in n][0]; vp=vj['meshes'][vj['nodes'][vm]['mesh']]['primitives'][0]['attributes']['POSITION']
    a=vj['accessors'][vp]; lo=np.array(a['min']); hi=np.array(a['max'])
    vh=[i for i,n in enumerate(vj['nodes']) if n.get('name')=='mixamorigHead'][0]
    k=(pos[:,1].max()-pos[:,1].min())/(hi[1]-lo[1])
    for i,n in enumerate(vj['nodes']):
        if n.get('name') in ('olho_e','olho_d'):
            p=J['Head']+(VW[i][:3,3]-VW[vh][:3,3])*k; p[0]=VW[i][0,3]*k; olhos.append((n['name'],p))
else:
    h=J['Head']; t=J['HeadTop_End']; c=h+(t-h)*0.45
    zf=pos[(np.abs(pos[:,1]-c[1])<ALT*0.02)&(np.abs(pos[:,0])<ALT*0.03)][:,2].max()
    for nome,x in (('olho_e',ALT*0.012),('olho_d',-ALT*0.012)): olhos.append((nome,np.array([x,c[1],zf-ALT*0.005])))
for nome,p in olhos:
    q=np.linalg.inv(NW['Head'])@np.array([*p,1])
    nodes[ix['Head']]['children'].append(len(nodes)); nodes.append({'name':nome,'translation':[float(v) for v in q[:3]]})
mesh_node=len(nodes); nodes.append({'name':NOME,'mesh':0,'skin':0})
root=len(nodes); nodes.append({'name':('Golem' if NOME=='GolemLava' else NOME+'_raiz'),'children':[ix['Hips'],mesh_node]})
def img(k):
    im=tj['images'][tj['textures'][k]['source']]; bv=tj['bufferViews'][im['bufferView']]
    return Image.open(io.BytesIO(bytes(tb[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]))).convert('RGB').resize((1024,1024),Image.LANCZOS)
mat=tj['materials'][pr.get('material',0)]
im=img(mat['pbrMetallicRoughness']['baseColorTexture']['index']); bc=io.BytesIO(); im.save(bc,'JPEG',quality=90); cor=bc.getvalue()
a=np.asarray(im).astype(np.float32)/255; r,g,b=a[...,0],a[...,1],a[...,2]; mx=a.max(2); mi=a.min(2); sat=(mx-mi)/(mx+1e-4)
k=np.clip((r-0.35)/0.4,0,1)*np.clip((sat-0.45)/0.3,0,1)
em=(a*k[...,None]*255).astype(np.uint8); bb=io.BytesIO(); Image.fromarray(em).save(bb,'JPEG',quality=88); brilho=bb.getvalue()
ibmn=np.stack([np.linalg.inv(NW[n]).T.flatten() for n in ORDEM]).astype(np.float32)
bufs=[]; views=[]; accs=[]
def add(data,target=None):
    o=sum(len(x) for x in bufs); pad=(-len(data))%4; bufs.append(data+b'\0'*pad); v={'buffer':0,'byteOffset':o,'byteLength':len(data)}
    if target: v['target']=target
    views.append(v); return len(views)-1
def addacc(arr,ct,tp,target=34962,mm=False):
    arr=np.ascontiguousarray(arr); v=add(arr.tobytes(),target); a={'bufferView':v,'componentType':ct,'count':len(arr),'type':tp}
    if mm: a['min']=[float(x) for x in arr.min(0)]; a['max']=[float(x) for x in arr.max(0)]
    accs.append(a); return len(accs)-1
aP=addacc(pos.astype(np.float32),5126,'VEC3',mm=True); aN=addacc(nor.astype(np.float32),5126,'VEC3'); aU=addacc(uv.astype(np.float32),5126,'VEC2')
aJ=addacc(jidx.astype(np.uint8),5121,'VEC4'); aW=addacc(tw.astype(np.float32),5126,'VEC4'); aI=addacc(idx,5125,'SCALAR',34963)
aB=addacc(ibmn,5126,'MAT4',None)
v1=add(cor); v2=add(brilho)
gl={'asset':{'version':'2.0','generator':'rpg-realista tripo_para_jogo (rig do Tripo + eixos do Pumpkinhulk)'},'scene':0,'scenes':[{'nodes':[root]}],'nodes':nodes,
   'meshes':[{'name':NOME,'primitives':[{'attributes':{'POSITION':aP,'NORMAL':aN,'TEXCOORD_0':aU,'JOINTS_0':aJ,'WEIGHTS_0':aW},'indices':aI,'material':0}]}],
   'skins':[{'joints':[ix[n] for n in ORDEM],'inverseBindMatrices':aB,'skeleton':ix['Hips']}],
   'materials':[{'name':NOME.lower(),'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':0.9},'emissiveTexture':{'index':1},'emissiveFactor':[1,1,1]}],
   'textures':[{'source':0,'sampler':0},{'source':1,'sampler':0}],'samplers':[{'magFilter':9729,'minFilter':9987}],
   'images':[{'bufferView':v1,'mimeType':'image/jpeg'},{'bufferView':v2,'mimeType':'image/jpeg'}],
   'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':sum(len(x) for x in bufs)}]}
js=json.dumps(gl,separators=(',',':')).encode(); js+=b' '*((-len(js))%4); bin_=b''.join(bufs)
open(OUT,'wb').write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bin_))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bin_),0x004E4942)+bin_)
print('ok',OUT,'verts',len(pos),'olhos',[(n,p.round(1).tolist()) for n,p in olhos])
