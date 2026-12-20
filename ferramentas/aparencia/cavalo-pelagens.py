# Pelagens do cavalo (André 2026-12-20: "malhados, todo preto, todo marrom, todo branco"): recolore a textura do
# corpo do Horse de Henry S (montarias3d/cavalo_6.jpg) sem trocar a arte. Separa o branco do marrom do malhado, tira
# de cada um o detalhe fino do pelo e a sombra larga, e pinta tudo numa cor só (rosa da boca e olho ficam).
# A crina clara/creme sai do cavalo_4.jpg. Uso (precisa de numpy, scipy e Pillow):
#   python3 ferramentas/aparencia/cavalo-pelagens.py godot-prototipo/montarias3d/cavalo_6.jpg godot-prototipo/montarias3d/cavalo_4.jpg godot-prototipo/montarias3d/pelagens
import numpy as np, sys
from PIL import Image, ImageFilter
src=sys.argv[1]; out=sys.argv[3]
im=Image.open(src).convert('RGB'); a=np.asarray(im).astype(np.float32)/255
hsv=np.asarray(im.convert('HSV')).astype(np.float32)/255
H,S,V=hsv[...,0],hsv[...,1],hsv[...,2]
L=(0.3*a[...,0]+0.59*a[...,1]+0.11*a[...,2])+1e-3
def ss(x,a0,b0): t=np.clip((x-a0)/(b0-a0),0,1); return t*t*(3-2*t)
from scipy.ndimage import gaussian_filter
def blur(m,r):
    return gaussian_filter(m.astype(np.float32),r)
def mblur(x,m,r): return np.maximum(blur(x*m,r)/np.maximum(blur(m,r),1e-4),1e-3)
rosa=(((H>0.88)|(H<0.03))&(S>0.25)&(V>0.55)).astype(np.float32)
rosa=np.clip(blur(rosa,2)*2,0,1)
h,w=L.shape; yy,xx=np.mgrid[0:h,0:w]
olho=blur(((xx-w*0.79)**2+(yy-h*0.948)**2<(w*0.045)**2).astype(np.float32),2)
prot=np.clip(rosa+olho,0,1)
branco=ss(L,0.36,0.48)*(1-ss(S,0.2,0.34))
branco=blur(branco,2.5)
marrom=1-branco
mb=(branco>0.5).astype(np.float32); mm=1-mb
# detalhe fino (pelo) e sombra larga de cada parte, cada um medido só dentro da sua cor
det=mb*(L/mblur(L,mb,6))+mm*(L/mblur(L,mm,6))
det=blur(det,0.6)
borda=np.abs(2*branco-1)**3
det=1+(det-1)*borda
sh_bm=None
Lb=(L*mb).sum()/mb.sum(); Lm=(L*mm).sum()/mm.sum()
sh_b=np.clip(mblur(L,mb,24)/Lb,0.55,1.25); sh_m=np.clip(mblur(L,mm,24)/Lm,0.35,1.6)
sh=blur(branco*sh_b+marrom*sh_m,28); sh=sh/np.median(sh)
sh_b=sh; sh_m=sh
def norm(dd,m):
    sd=np.sqrt(((dd-1)**2*m).sum()/m.sum()); return 1+(dd-1)*(0.07/sd)
det=mb*norm(det,mb)+mm*norm(det,mm)
det=1+(det-1)*borda
def cor(c,sh,gs=1.0,gd=1.0):
    s=sh**gs; d=1+(det-1)*gd
    return np.clip(np.array(c)[None,None,:]*(s*d)[...,None],0,1)
def mix(m,x,y): return x*m[...,None]+y*(1-m[...,None])
PRETO=[0.085,0.075,0.07]; BRANCO=[0.80,0.78,0.75]; MARROM=[0.34,0.19,0.11]; BAIO=[0.66,0.50,0.32]
pele=0.5*sh_b+0.5*np.clip(sh_m,0.55,1.3)  # sombra usada quando a cor vira uma só
pel={
 'malhado_preto':mix(branco,a,cor(PRETO,sh_m,0.5,1.2)),
 'preto':mix(branco,cor(PRETO,sh_b,0.8,1.4),cor(PRETO,sh_m,0.5,1.2)),
 'marrom':mix(branco,cor(MARROM,sh_b,1.0,0.9),cor(MARROM,sh_m,0.8,0.9)),
 'branco':mix(branco,cor(BRANCO,sh_b,1.0,0.8),cor(BRANCO,sh_m,0.35,0.6)),
 'baio':mix(branco,cor(BAIO,sh_b,1.0,0.9),cor(BAIO,sh_m,0.7,0.9)),
}
for k,v in pel.items():
    r=mix(prot,a,v)
    Image.fromarray((r*255).astype(np.uint8)).save(f'{out}/cavalo_pelo_{k}.jpg',quality=88)

# crina: o fundo preto das mechas vira a cor escura da crina (senão a crina clara fica riscada de preto)
c=np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(np.float32)/255
L=c.mean(2); p=np.percentile(L[L>0.1],95)
for nome,cc in [('clara',[0.93,0.92,0.89]),('creme',[0.95,0.86,0.66])]:
    r=np.clip(np.array(cc)[None,None,:]*(0.5+0.5*np.clip(L/p,0,1.1)**0.8)[...,None],0,1)
    Image.fromarray((r*255).astype(np.uint8)).save(f'{out}/cavalo_crina_{nome}.jpg',quality=88)
