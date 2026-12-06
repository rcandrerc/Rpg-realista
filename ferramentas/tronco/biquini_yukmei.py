# André 2026-12-06: a pele do corpo da Ruiva (corpo/pele_ruiva.png) e do tronco enxertado (corpo/tronco_ruiva.png) passam
# a ser a textura do corpo da Yukmei (VRoid Studio do André), que já vem com o biquíni preto do VRoid desenhado. O mapa
# de textura do corpo é o mesmo em todo VRoid, e a mesma pele nos dois tira a mancha de cor na emenda do umbigo.
# Uso: python3 -I ferramentas/tronco/biquini_yukmei.py (da raiz do repositório; precisa do Pillow)
import io, json, struct
import numpy as np
from PIL import Image

def sutia_menor(img, S=0.62):
    # André 2026-12-06 ("biquíni pequenininho"): no peito maior da Ruiva o sutiã cobria o peito todo; as taças
    # encolhem na altura (S) em volta da faixa, e o resto vira pele
    I=np.asarray(img.convert('RGBA')).astype(np.float32)
    H,W=I.shape[:2]; f=W/2048
    def P(v): return int(round(v*f))
    l=I[...,:3]@np.array([0.299,0.587,0.114])/255
    y0,y1=P(462),P(620)
    # 1) pele sem o sutiã: entre a linha de cima e a de baixo do sutiã, interpola coluna a coluna
    pele=I.copy()
    ys=np.arange(y0,y1+1)
    t=((ys-y0)/(y1-y0))[:,None,None]
    pele[y0:y1+1]=I[y0][None]*(1-t)+I[y1][None]*t
    # máscara do pano (escuro) só nas taças (meio da frente), fora a faixa
    w=np.clip((0.62-l)/(0.32),0,1)
    out=I.copy()
    reg=np.zeros_like(w,bool); reg[y0:y1+1,P(740):P(1310)]=True
    out[reg]=pele[reg]
    banda=(P(570),P(592))
    yb=P(581)
    def bil(A,y,x):
        y0_=np.floor(y).astype(int); x0_=np.floor(x).astype(int); fy=y-y0_; fx=x-x0_
        y0_=np.clip(y0_,0,H-2); x0_=np.clip(x0_,0,W-2)
        if A.ndim==3: fy=fy[...,None]; fx=fx[...,None]
        return (A[y0_,x0_]*(1-fy)*(1-fx)+A[y0_+1,x0_]*fy*(1-fx)+A[y0_,x0_+1]*(1-fy)*fx+A[y0_+1,x0_+1]*fy*fx)
    yy,xx=np.mgrid[y0:y1+1,P(740):P(1310)]
    sy=yb+(yy-yb)/S
    ok=(sy>=y0)&(sy<=y1)
    a=bil(w,sy,xx.astype(float))*ok
    cor=bil(I[...,:3],sy,xx.astype(float))
    blk=out[y0:y1+1,P(740):P(1310),:3]
    out[y0:y1+1,P(740):P(1310),:3]=blk*(1-a[...,None])+cor*a[...,None]
    # a faixa (alça que passa por baixo) fica inteira
    for y in range(*banda):
        a=w[y,P(740):P(1310)][:,None]
        out[y,P(740):P(1310),:3]=out[y,P(740):P(1310),:3]*(1-a)+I[y,P(740):P(1310),:3]*a
    return Image.fromarray(np.clip(out,0,255).astype(np.uint8))

b = open('client/public/assets/personagens/vrm/yukmei.vrm', 'rb').read()
n = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + n])
bin0 = 20 + n + 8
mat = next(m for m in j['materials'] if 'Body_00_SKIN' in m['name'])
img = j['images'][j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
bv = j['bufferViews'][img['bufferView']]
pele = Image.open(io.BytesIO(b[bin0 + bv.get('byteOffset', 0):bin0 + bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGBA')
sutia_menor(pele).save('godot-prototipo/corpo/pele_ruiva.png')
sutia_menor(pele.resize((1024, 1024), Image.LANCZOS)).save('godot-prototipo/corpo/tronco_ruiva.png')
print('ok', pele.size)
