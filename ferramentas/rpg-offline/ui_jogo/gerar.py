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
MAD=((176,112,56),(112,66,28),(70,40,16),(36,20,8))
OUR=((255,220,110),(222,150,32),(140,88,14),(60,36,6))
VER=((126,222,92),(52,150,40),(28,88,20),(14,44,10))
VERM=((240,112,84),(178,48,30),(104,24,14),(50,10,6))
ESC=((44,58,78),(22,30,42),(12,16,24),(6,8,12))
for nome,c,grao in (('madeira',MAD,0.9),('ouro',OUR,0.2),('verde',VER,0.0),('vermelho',VERM,0.0)):
    botao(nome,c[0],c[1],c[2],c[3],grao=grao,seed=3)
    botao(nome+'_apertado',c[0],c[1],c[2],c[3],grao=grao,seed=3,pressed=True)
botao('visor',ESC[0],ESC[1],ESC[2],ESC[3],labio=3,brilho=25)
# painel: madeira escura com borda dourada e cravos nos cantos
def painel(W=160,H=160):
    w,h=W*K,H*K; im=Image.new('RGBA',(w,h),(0,0,0,0)); o=4*K; rr=22*K
    sh=Image.new('RGBA',(w,h),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle([o,o+3*K,w-o,h-o],rr,fill=(0,0,0,140))
    im=Image.alpha_composite(im,sh.filter(ImageFilter.GaussianBlur(4*K)))
    cw,ch=w-2*o,h-2*o-3*K
    g=veios(grad(cw,ch,(74,48,26),(44,28,14)),1.2,7)
    m=Image.new('L',(cw,ch),0); ImageDraw.Draw(m).rounded_rectangle([0,0,cw-1,ch-1],rr,fill=255)
    im.paste(g,(o,o),m)
    d=ImageDraw.Draw(im)
    d.rounded_rectangle([o,o,o+cw-1,o+ch-1],rr,outline=(30,16,6,255),width=4*K)
    d.rounded_rectangle([o+5*K,o+5*K,o+cw-6*K,o+ch-6*K],rr-6*K,outline=(214,170,90,255),width=3*K)
    d.rounded_rectangle([o+10*K,o+10*K,o+cw-11*K,o+ch-11*K],rr-10*K,outline=(0,0,0,70),width=2*K)
    for cx,cy in ((o+16*K,o+16*K),(o+cw-17*K,o+16*K),(o+16*K,o+ch-17*K),(o+cw-17*K,o+ch-17*K)):
        d.ellipse([cx-5*K,cy-5*K,cx+5*K,cy+5*K],fill=(232,196,110,255),outline=(90,60,20,255),width=K)
        d.ellipse([cx-2*K,cy-3*K,cx+1*K,cy],fill=(255,245,210,255))
    im.resize((W,H),Image.LANCZOS).save(OUT+'painel.png')
painel()
print('ok')
