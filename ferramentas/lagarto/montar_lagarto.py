# Lagarto guerreiro (Reptilian Warrior do Tripo, André 2026-12-14) -> esqueleto mixamorig do jogo, para as animações Mixamo
# do Maw entrarem iguais (mesma ideia do golem de lava: eixos dos ossos do Pumpkinhulk, juntas na posição do rig do Tripo).
# Os PESOS da pele vêm do rig do próprio Tripo (ossos de torção, dedos e olhos somados no osso Mixamo do mesmo lugar).
# Uso: python3 -I montar_lagarto.py LAGARTO_TRIPO.glb Pumpkinhulk.glb SAIDA.glb [TEXTURA.jpg]
import sys,json,struct,io,numpy as np
import os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','golem-lava'))
from gltf import load,worlds
from PIL import Image
TR,PUMP,OUT=sys.argv[1:4]; TEX=sys.argv[4] if len(sys.argv)>4 else None
S=200.0  # metros do Tripo -> cm (como as animações Mixamo; a altura final o exportador acerta)
tj,tb=load(TR); pj,pb=load(PUMP)
Wt,_=worlds(tj); tn={n.get('name'):i for i,n in enumerate(tj['nodes'])}
Wp,_=worlds(pj); pn={n.get('name'):i for i,n in enumerate(pj['nodes'])}
ORDEM=[pj['nodes'][i]['name'][9:] for i in pj['skins'][0]['joints']]
T=lambda n: Wt[tn[n]][:3,3].astype(np.float64)
# juntas (metros do Tripo, y para cima, frente +z; L_ do Tripo = Left do Mixamo, lado +x)
J={'Hips':T('Hip'),'Spine':T('Waist'),'Spine1':T('Spine01'),'Spine2':T('Spine02'),'Neck':T('NeckTwist01'),'Head':T('Head'),'RightEye':T('R_Eye')}
J['HeadTop_End']=T('Head')+np.array([0,0.09,0.02])
DED={'Index':'Index','Middle':'Mid','Ring':'Ring','Pinky':'Pinky','Thumb':'Thumb'}
for sd,t in (('Left','L_'),('Right','R_')):
    for a,b_ in (('Shoulder','Clavicle'),('Arm','Upperarm'),('ForeArm','Forearm'),('Hand','Hand'),('UpLeg','Thigh'),('Leg','Calf'),('Foot','Foot'),('ToeBase','ToeBase')):
        J[sd+a]=T(t+b_)
    J[sd+'Toe_End']=J[sd+'ToeBase']+np.array([0,0,0.05])
    for f,g in DED.items():
        for i in (1,2,3): J[sd+'Hand%s%d'%(f,i)]=T(t+g+str(i))
        J[sd+'Hand%s4'%f]=2*J[sd+'Hand%s3'%f]-J[sd+'Hand%s2'%f]
falta=[n for n in ORDEM if n not in J]; assert not falta, falta
PAR={}
for n in ORDEM:
    for c in pj['nodes'][pn['mixamorig'+n]].get('children',[]):
        cn=pj['nodes'][c]['name']
        if cn.startswith('mixamorig'): PAR[cn[9:]]=n
PONTA={'Hips':'Spine','Spine':'Spine1','Spine1':'Spine2','Spine2':'Neck','Neck':'Head','Head':'HeadTop_End'}
for sd in ('Left','Right'):
    PONTA.update({sd+'Shoulder':sd+'Arm',sd+'Arm':sd+'ForeArm',sd+'ForeArm':sd+'Hand',sd+'Hand':sd+'HandMiddle1',sd+'UpLeg':sd+'Leg',sd+'Leg':sd+'Foot',sd+'Foot':sd+'ToeBase',sd+'ToeBase':sd+'Toe_End'})
    for f in DED:
        for i in (1,2,3): PONTA[sd+'Hand%s%d'%(f,i)]=sd+'Hand%s%d'%(f,i+1)
pw=lambda n: Wp[pn['mixamorig'+n]]
L=lambda n: J[n]*S
def rmin(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b
    if np.linalg.norm(v)<1e-9: return np.eye(3)
    vx=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+vx+vx@vx/(1+c)
delta={n:rmin(pw(PONTA[n])[:3,3]-pw(n)[:3,3], L(PONTA[n])-L(n)) for n in ORDEM if n in PONTA}
for n in ORDEM:
    if n not in delta:
        p=PAR[n]
        while p not in delta: p=PAR[p]
        delta[n]=delta[p]
NW={}
for n in ORDEM:
    R=pw(n)[:3,:3]; R=R/np.linalg.norm(R,axis=0)
    M=np.eye(4); M[:3,:3]=delta[n]@R; M[:3,3]=L(n); NW[n]=M
# pesos do Tripo -> osso Mixamo
def mix(n):
    if n in ('BoneRoot','Hip','Pelvis'): return 'Hips'
    if n=='Waist': return 'Spine'
    if n=='Spine01': return 'Spine1'
    if n=='Spine02': return 'Spine2'
    if n.startswith('Neck'): return 'Neck'
    if n in ('Head','FacialBone','L_Eye','R_Eye'): return 'Head'
    sd='Left' if n.startswith('L_') else 'Right'; r=n[2:]
    for k,v in (('Clavicle','Shoulder'),('Upperarm','Arm'),('ElbowShare','ForeArm'),('Forearm','ForeArm'),('Thigh','UpLeg'),('KneeShare','Leg'),('Calf','Leg'),('ToeBase','ToeBase'),('Foot','Foot')):
        if r.startswith(k): return sd+v
    return sd+'Hand'  # mão e dedos (garras presas na mão)
nomes_t=[tj['nodes'][i]['name'] for i in tj['skins'][0]['joints']]
mapa=np.array([ORDEM.index(mix(n)) for n in nomes_t])
def acc(i):
    a=tj['accessors'][i]; bv=tj['bufferViews'][a['bufferView']]
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; dt={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}[a['componentType']]
    r=np.frombuffer(tb,dt,count=a['count']*n,offset=bv.get('byteOffset',0)+a.get('byteOffset',0)); return r.reshape(-1,n) if n>1 else r
pr=tj['meshes'][0]['primitives'][0]; at=pr['attributes']
pos=acc(at['POSITION']).astype(np.float64); nor=acc(at['NORMAL']); uv=acc(at['TEXCOORD_0']); idx=acc(pr['indices'])
TJ=mapa[acc(at['JOINTS_0']).astype(int)]; TW=acc(at['WEIGHTS_0']).astype(np.float64)
Wv=np.zeros((len(pos),len(ORDEM)))
for k in range(4): np.add.at(Wv,(np.arange(len(pos)),TJ[:,k]),TW[:,k])
top=np.argsort(-Wv,1)[:,:4]; tw=np.take_along_axis(Wv,top,1); tw[tw<0.01]=0; tw/=tw.sum(1,keepdims=True)
nodes=[]; ix={}
for n in ORDEM: ix[n]=len(nodes); nodes.append({'name':'mixamorig'+n})
for n in ORDEM:
    loc=NW[n] if n=='Hips' else np.linalg.inv(NW[PAR[n]])@NW[n]
    nodes[ix[n]]['matrix']=[float(x) for x in loc.T.flatten()]
for n in ORDEM:
    ch=[ix[c] for c in ORDEM if PAR.get(c)==n]
    if ch: nodes[ix[n]]['children']=ch
# olhos acesos (pontos do main.gd estilo_mixamo), presos na cabeça, um pouco à frente do olho do Tripo
nodes[ix['Head']].setdefault('children',[])
for nome,o in (('olho_e','L_Eye'),('olho_d','R_Eye')):
    p=np.linalg.inv(NW['Head'])@np.append((T(o)+[0,0,0.012])*S,1)
    nodes[ix['Head']]['children'].append(len(nodes)); nodes.append({'name':nome,'translation':[float(v) for v in p[:3]]})
mesh_node=len(nodes); nodes.append({'name':'Lagarto','mesh':0,'skin':0})
root=len(nodes); nodes.append({'name':'LagartoRaiz','children':[ix['Hips'],mesh_node]})
if TEX: cor=open(TEX,'rb').read(); im=Image.open(io.BytesIO(cor))
else:
    img=tj['images'][0]; bv=tj['bufferViews'][img['bufferView']]; cor=bytes(tb[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]); im=Image.open(io.BytesIO(cor))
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
aJ=addacc(top.astype(np.uint8),5121,'VEC4'); aW=addacc(tw.astype(np.float32),5126,'VEC4'); aI=addacc(idx.astype(np.uint32),5125,'SCALAR',34963)
aB=addacc(ibm,5126,'MAT4',None); v1=add(cor)
g={'asset':{'version':'2.0','generator':'rpg-realista lagarto (Tripo + esqueleto Mixamo)'},'scene':0,'scenes':[{'nodes':[root]}],'nodes':nodes,
   'meshes':[{'name':'Lagarto','primitives':[{'attributes':{'POSITION':aP,'NORMAL':aN,'TEXCOORD_0':aU,'JOINTS_0':aJ,'WEIGHTS_0':aW},'indices':aI,'material':0}]}],
   'skins':[{'joints':[ix[n] for n in ORDEM],'inverseBindMatrices':aB,'skeleton':ix['Hips']}],
   'materials':[{'name':'lagarto','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':0.9}}],
   'textures':[{'source':0,'sampler':0}],'samplers':[{'magFilter':9729,'minFilter':9987}],
   'images':[{'bufferView':v1,'mimeType':'image/jpeg'}],
   'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':sum(len(x) for x in bufs)}]}
js=json.dumps(g,separators=(',',':')).encode(); js+=b' '*((-len(js))%4); bin_=b''.join(bufs)
out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bin_))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bin_),0x004E4942)+bin_
open(OUT,'wb').write(out); print('ok',len(out),'img',im.size,'vértices',len(pos))
