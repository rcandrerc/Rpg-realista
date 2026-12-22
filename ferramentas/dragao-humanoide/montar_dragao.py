# Dragão humanoide (demon dragon do Tripo, André 2026-12-21) -> esqueleto mixamorig do jogo, para as animações Mixamo de
# monstro entrarem iguais (mesma ideia do lagarto e do golem de lava: eixos dos ossos do Pumpkinhulk, juntas onde o rig do
# Tripo pôs as dele). O André rigou no Tripo, que deu o rig genérico (bone_1..bone_59 com asas e rabo, sem nomes de
# braço/perna): por isso as animações humanoides falhavam nele. Os PESOS da pele vêm desse rig; asas vão no peito, rabo e
# saiote no quadril, dedos e garras na mão.
# Uso: python3 -I montar_dragao.py DRAGAO_TRIPO.glb Pumpkinhulk.glb SAIDA.glb (GLB sem meshopt: gltf-transform copy antes)
import sys,json,struct,io,numpy as np
import os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','golem-lava'))
from gltf import load,worlds
from PIL import Image
TR,PUMP,OUT=sys.argv[1:4]; TEX=sys.argv[4] if len(sys.argv)>4 else None
S=315.0  # metros do Tripo -> cm (~2 m, como as animações Mixamo; a altura final o exportador acerta)
tj,tb=load(TR); pj,pb=load(PUMP)
Wt,_=worlds(tj); tn={n.get('name'):i for i,n in enumerate(tj['nodes'])}
Wp,_=worlds(pj); pn={n.get('name'):i for i,n in enumerate(pj['nodes'])}
ORDEM=[pj['nodes'][i]['name'][9:] for i in pj['skins'][0]['joints']]
T=lambda n: Wt[tn[n]][:3,3].astype(np.float64)
# o Tripo deixou o dragão olhando para +x (esquerda dele em -z); o Mixamo olha para +z com a esquerda em +x: gira -90° no y
GIRO=np.array([[0,0,-1],[0,1,0],[1,0,0]],float)
T=lambda n: GIRO@Wt[tn[n]][:3,3].astype(np.float64)
md=lambda a,b,k=0.5: T(a)*(1-k)+T(b)*k
J={'Hips':(T('bone_1')+T('bone_9'))/2}
J['Spine']=(J['Hips']+T('tripo::Spine_0'))/2; J['Spine1']=T('tripo::Spine_0'); J['Spine2']=T('tripo::Head_0')
J['Neck']=T('tripo::Head_1'); J['Head']=T('tripo::Head_2'); J['HeadTop_End']=J['Head']+np.array([0,0.06,0]); J['RightEye']=J['Head']+np.array([-0.012,0,0.035])
# lado: esquerda do dragão = bone_1..4 (perna), bone_15..28 (braço), bone_46..49 (asa); direita = +8/+16/+4
LADO={'Left':{'UpLeg':'bone_1','Leg':'bone_2','Foot':'bone_3','ToeBase':'bone_4','Shoulder':'bone_15','Arm':'bone_16','ForeArm':'bone_17','Hand':'bone_18',
              'dedos':{'Thumb':('bone_25','bone_26'),'Index':('bone_19','bone_20'),'Middle':('bone_23','bone_24'),'Ring':('bone_21','bone_22')}},
      'Right':{'UpLeg':'bone_9','Leg':'bone_10','Foot':'bone_11','ToeBase':'bone_12','Shoulder':'bone_31','Arm':'bone_32','ForeArm':'bone_33','Hand':'bone_34',
              'dedos':{'Thumb':('bone_41','bone_42'),'Index':('bone_35','bone_36'),'Middle':('bone_39','bone_40'),'Ring':('bone_37','bone_38')}}}
for sd,L_ in LADO.items():
    for k in ('UpLeg','Leg','Foot','ToeBase','Shoulder','Arm','ForeArm','Hand'): J[sd+k]=T(L_[k])
    J[sd+'Toe_End']=J[sd+'ToeBase']+np.array([0,0,0.03])
    for f,(p1,p2) in L_['dedos'].items():
        a_,b_=T(p1),T(p2); d=b_-a_
        for i in (1,2,3,4): J[sd+'Hand%s%d'%(f,i)]=a_+d*(i-1)
    a_,b_=T(L_['dedos']['Ring'][0]),T(L_['dedos']['Ring'][1]); off=np.array([0,-0.006,0])
    for i in (1,2,3,4): J[sd+'HandPinky%d'%i]=a_+off+(b_-a_)*(i-1)
DED={'Index':'','Middle':'','Ring':'','Pinky':'','Thumb':''}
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
# ossos extras (rabo e asas): as animações Mixamo não mexem neles; o jogo balança no código (godot-prototipo/balanco_dragao.gd).
# Giro de descanso = o do modelo (x esquerda, y cima, z frente), então o balanço gira em eixos do corpo.
EXTRA={}
for k,t in enumerate(['tripo::Tail_0','tripo::Tail_1','tripo::Tail_2','tripo::Tail_3','tripo::Tail_4']): EXTRA['dragaoCauda%d'%k]=(t,'Hips' if k==0 else 'dragaoCauda%d'%(k-1))
for sd,b0 in (('E',46),('D',50)):
    for k in range(4): EXTRA['dragaoAsa%s%d'%(sd,k)]=('bone_%d'%(b0+k),'Spine2' if k==0 else 'dragaoAsa%s%d'%(sd,k-1))
for n,(t,pai) in EXTRA.items():
    M=np.eye(4); M[:3,3]=T(t)*S; NW[n]=M; PAR[n]=pai
TODOS=ORDEM+list(EXTRA)
# pesos do Tripo -> osso Mixamo
ESQ={**{'bone_%d'%i:'Left' for i in list(range(1,5))+list(range(15,29))+list(range(46,50))},
     **{'bone_%d'%i:'Right' for i in list(range(9,13))+list(range(31,46))+list(range(50,54))}}
def mix(n):
    if n.startswith('tripo::Tail'): return 'dragaoCauda'+n[-1]
    if n=='bone_59': return 'dragaoCauda4'
    if n in ('tripo::Root','bone_5','bone_6','bone_7','bone_8'): return 'Hips'  # saiote da frente vai com o quadril
    if n=='tripo::Spine_0': return 'Spine1'
    if n=='tripo::Head_0': return 'Spine2'
    if n=='tripo::Head_1': return 'Neck'
    if n=='tripo::Head_2': return 'Head'
    k=int(n.split('_')[1]); sd=ESQ[n]
    if k>=46: return 'dragaoAsa%s%d'%('E' if k<50 else 'D',(k-46)%4)
    for nome,osso in LADO[sd].items():
        if osso==n: return sd+nome
    if k in (27,43): return sd+'ForeArm'
    if k in (28,44,45): return sd+'Shoulder' if k!=44 else sd+'Arm'
    return sd+'Hand'  # dedos e garras
nomes_t=[tj['nodes'][i]['name'] for i in tj['skins'][0]['joints']]
mapa=np.array([TODOS.index(mix(n)) for n in nomes_t])
def acc(i):
    a=tj['accessors'][i]; bv=tj['bufferViews'][a['bufferView']]
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; dt={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}[a['componentType']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0); sz=np.dtype(dt).itemsize*n; st=bv.get('byteStride',sz)
    if st!=sz: r=np.stack([np.frombuffer(tb,dt,count=n,offset=o+i*st) for i in range(a['count'])]); return r if n>1 else r[:,0]
    r=np.frombuffer(tb,dt,count=a['count']*n,offset=o); return r.reshape(-1,n) if n>1 else r
pr=tj['meshes'][0]['primitives'][0]; at=pr['attributes']
pos=acc(at['POSITION']).astype(np.float64); nor=acc(at['NORMAL']); uv=acc(at['TEXCOORD_0']); idx=acc(pr['indices'])
TJ=mapa[acc(at['JOINTS_0']).astype(int)]; TW=acc(at['WEIGHTS_0']).astype(np.float64)
Wv=np.zeros((len(pos),len(TODOS)))
for k in range(4): np.add.at(Wv,(np.arange(len(pos)),TJ[:,k]),TW[:,k])
top=np.argsort(-Wv,1)[:,:4]; tw=np.take_along_axis(Wv,top,1); tw[tw<0.01]=0; tw/=tw.sum(1,keepdims=True)
nodes=[]; ix={}
for n in TODOS: ix[n]=len(nodes); nodes.append({'name':n if n.startswith('dragao') else 'mixamorig'+n})
for n in TODOS:
    loc=NW[n] if n=='Hips' else np.linalg.inv(NW[PAR[n]])@NW[n]
    nodes[ix[n]]['matrix']=[float(x) for x in loc.T.flatten()]
for n in TODOS:
    ch=[ix[c] for c in TODOS if PAR.get(c)==n]
    if ch: nodes[ix[n]]['children']=ch
# olhos acesos (pontos do main.gd estilo_mixamo), presos na cabeça, na frente do rosto
nodes[ix['Head']].setdefault('children',[])
for nome,lx in (('olho_e',0.012),('olho_d',-0.012)):
    p=np.linalg.inv(NW['Head'])@np.append((J['Head']+[lx,0.0,0.035])*S,1)
    nodes[ix['Head']]['children'].append(len(nodes)); nodes.append({'name':nome,'translation':[float(v) for v in p[:3]]})
mesh_node=len(nodes); nodes.append({'name':'Dragao','mesh':0,'skin':0})
root=len(nodes); nodes.append({'name':'DragaoRaiz','children':[ix['Hips'],mesh_node]})
if TEX: cor=open(TEX,'rb').read(); im=Image.open(io.BytesIO(cor))
else:
    img=tj['images'][0]; bv=tj['bufferViews'][img['bufferView']]; cor=bytes(tb[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]); im=Image.open(io.BytesIO(cor))
ibm=np.stack([np.linalg.inv(NW[n]).T.flatten() for n in TODOS]).astype(np.float32)
bufs=[]; views=[]; accs=[]
def add(data,target=None):
    o=sum(len(x) for x in bufs); pad=(-len(data))%4; bufs.append(data+b'\0'*pad); v={'buffer':0,'byteOffset':o,'byteLength':len(data)}
    if target: v['target']=target
    views.append(v); return len(views)-1
def addacc(arr,ct,tp,target=34962,mm=False):
    v=add(arr.tobytes(),target); a={'bufferView':v,'componentType':ct,'count':len(arr),'type':tp}
    if mm: a['min']=[float(x) for x in arr.min(0)]; a['max']=[float(x) for x in arr.max(0)]
    accs.append(a); return len(accs)-1
pos=pos@GIRO.T; nor=nor@GIRO.T.astype(np.float32)
aP=addacc((pos*S).astype(np.float32),5126,'VEC3',mm=True); aN=addacc(nor.astype(np.float32),5126,'VEC3'); aU=addacc(uv.astype(np.float32),5126,'VEC2')
aJ=addacc(top.astype(np.uint8),5121,'VEC4'); aW=addacc(tw.astype(np.float32),5126,'VEC4'); aI=addacc(idx.astype(np.uint32),5125,'SCALAR',34963)
aB=addacc(ibm,5126,'MAT4',None); v1=add(cor)
# brilho: só os pixels de fogo (núcleo do peito, rachaduras de lava) acendem, pela textura de emissão (main.gd estilo_mixamo 'brilho')
px=np.asarray(im.convert('RGB')).astype(np.float32)/255; r,g_,b_=px[...,0],px[...,1],px[...,2]
fogo=np.clip((r-0.45)/0.3,0,1)*np.clip((r-1.5*g_)/0.2,0,1)*(r>b_*1.6)
eb=io.BytesIO(); Image.fromarray((px*fogo[...,None]*255).astype(np.uint8)).resize((512,512),Image.LANCZOS).save(eb,'JPEG',quality=88); v2=add(eb.getvalue())
g={'asset':{'version':'2.0','generator':'rpg-realista dragao humanoide (Tripo + esqueleto Mixamo)'},'scene':0,'scenes':[{'nodes':[root]}],'nodes':nodes,
   'meshes':[{'name':'Dragao','primitives':[{'attributes':{'POSITION':aP,'NORMAL':aN,'TEXCOORD_0':aU,'JOINTS_0':aJ,'WEIGHTS_0':aW},'indices':aI,'material':0}]}],
   'skins':[{'joints':[ix[n] for n in TODOS],'inverseBindMatrices':aB,'skeleton':ix['Hips']}],
   'materials':[{'name':'dragao','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':0.9},'emissiveTexture':{'index':1},'emissiveFactor':[1,1,1]}],
   'textures':[{'source':0,'sampler':0},{'source':1,'sampler':0}],'samplers':[{'magFilter':9729,'minFilter':9987}],
   'images':[{'bufferView':v1,'mimeType':'image/jpeg'},{'bufferView':v2,'mimeType':'image/jpeg'}],
   'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':sum(len(x) for x in bufs)}]}
js=json.dumps(g,separators=(',',':')).encode(); js+=b' '*((-len(js))%4); bin_=b''.join(bufs)
out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bin_))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bin_),0x004E4942)+bin_
open(OUT,'wb').write(out); print('ok',len(out),'img',im.size,'vértices',len(pos))
