from PIL import Image, ImageDraw, ImageFilter
import random
OUT='/home/claude/rpg-realista/ferramentas/rpg-offline/ui_jogo/'
K=4  # supersample
def grad(w,h,top,bot):
    im=Image.new('RGBA',(w,h))
    d=ImageDraw.Draw(im)
    for y in range(h):
        t=y/max(h-1,1)
        c=tuple(int(top[i]*(1-t)+bot[i]*t) for i in range(3))+(255,)
        d.line([(0,y),(w,y)],fill=c)
    return im
def veios(im, forca, seed):
    random.seed(seed)
    w,h=im.size
    ov=Image.new('RGBA',(w,h),(0,0,0,0)); d=ImageDraw.Draw(ov)
    for k in range(int(h/(3*K))):
        y=random.randint(0,h); a=random.randint(4,max(6,int(40*forca)))
        cor=(0,0,0,a) if random.random()<0.6 else (255,235,200,a//2)
        pts=[(x, y+ (random.random()-0.5)*3*K) for x in range(0,w+20*K,20*K)]
        d.line(pts,fill=cor,width=random.randint(1,2)*K)
    return Image.alpha_composite(im,ov)
def botao(nome, top, bot, lip, borda, W=96, H=64, r=16, labio=7, pressed=False, grao=0.0, brilho=70, seed=1):
    w,h=W*K,H*K
    im=Image.new('RGBA',(w,h),(0,0,0,0))
    rr=r*K; lb=labio*K; o=3*K
    # sombra suave
    sh=Image.new('RGBA',(w,h),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle([o,o+2*K,w-o,h-o//2],rr,fill=(0,0,0,110))
    sh=sh.filter(ImageFilter.GaussianBlur(3*K)); im=Image.alpha_composite(im,sh)
    corpo_y0 = o + (lb if pressed else 0)
    # lábio (a base 3D)
    if not pressed:
        ImageDraw.Draw(im).rounded_rectangle([o,o+lb,w-o,h-o],rr,fill=lip+(255,),outline=borda+(255,),width=3*K)
    # corpo
    cw=w-2*o; ch=h-2*o-lb
    g=grad(cw,ch,top,bot)
    if grao>0: g=veios(g,grao,seed)
    m=Image.new('L',(cw,ch),0); ImageDraw.Draw(m).rounded_rectangle([0,0,cw-1,ch-1],rr,fill=255)
    im.paste(g,(o,corpo_y0),m)
    d=ImageDraw.Draw(im)
    d.rounded_rectangle([o,corpo_y0,o+cw-1,corpo_y0+ch-1],rr,outline=borda+(255,),width=3*K)
    # brilho em cima
    gl=Image.new('RGBA',(cw,ch),(0,0,0,0)); gd=ImageDraw.Draw(gl)
    gd.rounded_rectangle([5*K,4*K,cw-5*K,int(ch*0.45)],rr-4*K,fill=(255,255,255,brilho))
    gl=gl.filter(ImageFilter.GaussianBlur(1.5*K))
    mm=Image.new('L',(cw,ch),0); ImageDraw.Draw(mm).rounded_rectangle([3*K,3*K,cw-3*K,ch-3*K],rr-3*K,fill=255)
    tmp=Image.new('RGBA',im.size,(0,0,0,0)); tmp.paste(gl,(o,corpo_y0),mm); im=Image.alpha_composite(im,tmp)
    # fio claro por dentro
    ImageDraw.Draw(im).rounded_rectangle([o+3*K,corpo_y0+3*K,o+cw-4*K,corpo_y0+ch-4*K],rr-3*K,outline=(255,255,255,45),width=K)
    im=im.resize((W,H),Image.LANCZOS)
    im.save(OUT+nome+'.png')
# paleta clara e moderna (André 2026-12-18: "parecendo jogo antigo, uma cor mais clara e mais moderninha")
AZU=((110,200,255),(38,132,230),(22,78,160),(14,42,92))
AMA=((255,232,110),(255,176,32),(196,110,10),(110,58,6))
VER=((134,236,96),(48,184,72),(26,118,44),(12,62,24))
VERM=((255,126,104),(232,64,52),(150,30,24),(80,14,10))
ESC=((40,62,104),(22,36,68),(14,22,44),(10,16,34))
for nome,c in (('madeira',AZU),('ouro',AMA),('verde',VER),('vermelho',VERM)):
    botao(nome,c[0],c[1],c[2],c[3],brilho=95)
    botao(nome+'_apertado',c[0],c[1],c[2],c[3],pressed=True,brilho=95)
botao('visor',ESC[0],ESC[1],ESC[2],ESC[3],labio=3,brilho=30)
# painel: cartão claro, quase branco com um toque azul, borda branca e contorno azul-marinho fino
def painel(W=160,H=160):
    w,h=W*K,H*K; im=Image.new('RGBA',(w,h),(0,0,0,0)); o=4*K; rr=26*K
    sh=Image.new('RGBA',(w,h),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle([o,o+4*K,w-o,h-o],rr,fill=(10,30,70,110))
    im=Image.alpha_composite(im,sh.filter(ImageFilter.GaussianBlur(5*K)))
    cw,ch=w-2*o,h-2*o-4*K
    g=grad(cw,ch,(248,252,255),(214,230,248))
    g.putalpha(236)
    m=Image.new('L',(cw,ch),0); ImageDraw.Draw(m).rounded_rectangle([0,0,cw-1,ch-1],rr,fill=255)
    tmp=Image.new('RGBA',im.size,(0,0,0,0)); tmp.paste(g,(o,o),m); im=Image.alpha_composite(im,tmp)
    d=ImageDraw.Draw(im)
    d.rounded_rectangle([o,o,o+cw-1,o+ch-1],rr,outline=(24,52,104,255),width=3*K)
    d.rounded_rectangle([o+4*K,o+4*K,o+cw-5*K,o+ch-5*K],rr-4*K,outline=(255,255,255,255),width=3*K)
    im.resize((W,H),Image.LANCZOS).save(OUT+'painel.png')
painel()
print('ok')
