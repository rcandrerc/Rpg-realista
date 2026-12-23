import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
src = np.asarray(Image.open('/tmp/am/mini.png').convert('RGB')).astype(np.float32)
h, w, _ = src.shape
src = src[14:h-10, 14:w-12].copy()
h, w, _ = src.shape
r, g, b = src[..., 0], src[..., 1], src[..., 2]
st = (r > 140) & (g < 110) & (b < 110) & (r - g > 60)
red = np.zeros_like(st)
for y0 in np.where(st.sum(1) > 0.3 * w)[0]: red[max(0,y0-2):y0+3, :] = True
for x0 in np.where(st.sum(0) > 0.3 * h)[0]: red[:, max(0,x0-2):x0+3] = True
# dilate red mask 1px
m = red.copy()
for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
    m |= np.roll(np.roll(red, dx, 1), dy, 0)
img = src.copy()
for _ in range(12):
    ok = ~m
    acc = np.zeros_like(img); cnt = np.zeros(m.shape, np.float32)
    for dx in (-2,-1,0,1,2):
        for dy in (-2,-1,0,1,2):
            acc += np.roll(np.roll(img*ok[...,None], dx, 1), dy, 0)
            cnt += np.roll(np.roll(ok.astype(np.float32), dx, 1), dy, 0)
    fill = acc / np.maximum(cnt, 1)[..., None]
    newly = m & (cnt > 0)
    img[newly] = fill[newly]; m = m & ~newly
    if not m.any(): break
import os
if os.path.exists('/tmp/am/img2.npy') and not globals().get('SEM_LOBO'):
    img = np.load('/tmp/am/img2.npy')
r, g, b = img[..., 0], img[..., 1], img[..., 2]
agua = (b > r + 15) & (b > g - 5)
neve = (r > 185) & (g > 185) & (b > 185) & ~agua
terra = ~agua
# escala: terra sem neve ~ 9.5 km2
px_area = (terra & ~neve).sum()
KM2 = 9.5
mpp = 12.1537 if not globals().get('SEM_LOBO') else (KM2 * 1e6 / px_area) ** 0.5   # metros por pixel do mini
WM, HM = w * mpp, h * mpp
print('m/px mini %.1f  mundo %.2f x %.2f km  terra %.2f km2 (com gelo %.2f)' % (mpp, WM/1000, HM/1000, px_area*mpp*mpp/1e6, terra.sum()*mpp*mpp/1e6))
U = 3  # upscale
big = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((w*U, h*U), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
W, H = big.size
base = big.convert('RGBA')
ov = Image.new('RGBA', (W, H), (0,0,0,0))
d = ImageDraw.Draw(ov)
FB = '/home/user/rpg-realista/godot-prototipo/fontes/AlegreyaSans-Bold.ttf'
f1, f2, f3, f4 = [ImageFont.truetype(FB, s) for s in (30, 20, 16, 13)]
P = lambda x, y: (x*U, y*U)   # coords no mini (452x301 aparado)
def zona(pts, fill, outline, wl=3, dash=False):
    q = [P(*p) for p in pts]
    d.polygon(q, fill=fill)
    q2 = q + [q[0]]
    if dash:
        for i in range(len(q2)-1):
            (x0,y0),(x1,y1) = q2[i], q2[i+1]
            L = ((x1-x0)**2+(y1-y0)**2)**0.5; n = max(1,int(L/14))
            for k in range(0, n, 2):
                d.line([(x0+(x1-x0)*k/n, y0+(y1-y0)*k/n),(x0+(x1-x0)*min(k+1,n)/n, y0+(y1-y0)*min(k+1,n)/n)], fill=outline, width=wl)
    else:
        d.line(q2, fill=outline, width=wl)
def rot(x, y, t, f=f3, c=(25,20,15,255)):
    d.text(P(x,y), t, font=f, fill=c, anchor='mm', stroke_width=3, stroke_fill=(255,250,235,235))
# zonas por nível
SEG = [(125,98),(165,92),(215,92),(230,94),(228,118),(220,122),(200,121),(170,122),(140,126),(122,116)]
zona(SEG, (120,220,90,45), (40,120,30,255), 4, dash=True)
PVPL = [(232,92),(300,88),(308,120),(300,185),(240,190),(232,150)]
zona(PVPL, (220,60,50,40), (180,30,30,230), 3, dash=True)
PVPO = [(12,96),(120,92),(122,126),(110,150),(100,205),(40,215),(10,180)]
zona(PVPO, (220,60,50,40), (180,30,30,230), 3, dash=True)
ILHA_L = [(312,85),(450,80),(452,215),(330,215),(312,150)]
zona(ILHA_L, (230,140,40,35), (190,100,20,230), 3, dash=True)
AUR1 = [(110,160),(245,158),(300,205),(255,240),(200,250),(120,245),(105,200)]
zona(AUR1, (90,140,230,35), (30,70,170,230), 3, dash=True)
AUR2 = [(120,245),(200,250),(255,240),(300,205),(380,215),(360,300),(100,300)]
zona(AUR2, (140,60,200,35), (90,30,150,230), 3, dash=True)
# estradas
EST = [[(152,106),(163,116),(175,123)], [(175,123),(187,116),(198,106)], [(198,106),(220,106),(245,112),(270,122),(290,128)], [(152,106),(130,108),(110,112),(85,119),(60,125)],
       [(188,151),(190,168),(190,185)], [(190,185),(165,205),(150,215)], [(190,185),(225,200),(250,215)], [(150,215),(160,240),(165,260)], [(316,118),(340,130),(360,140),(380,150)]]
for e in EST: d.line([P(*p) for p in e], fill=(120,80,40,230), width=4, joint='curve')
# florestas de plantio
def plantio(x, y, rx=7, ry=5):
    d.ellipse([P(x-rx,y-ry), P(x+rx,y+ry)], fill=(30,90,30,170), outline=(10,50,10,255), width=2)
for (x,y) in [(138,100),(166,98),(160,115),(212,100),(184,98),(190,115),(198,172),(150,215),(240,225),(335,135)]:
    plantio(x,y)
# cidades de clã: segura (amarelo) e risco (branco)
def lote(x, y, c):
    s = 4.5; d.rectangle([P(x-s,y-s), P(x+s,y+s)], outline=c, width=3)
# vilas iniciais, portos, totens
def vila(x, y, nome):
    d.ellipse([P(x-4.5,y-4.5), P(x+4.5,y+4.5)], fill=(250,210,90,255), outline=(60,40,10,255), width=3)
    rot(x, y-10, nome, f3)
vila(152,106,'Clareira'); vila(198,106,'Juncal')
def porto(x, y, nome, dy=9):
    d.rectangle([P(x-2.5,y-2.5), P(x+2.5,y+2.5)], fill=(110,70,30,255), outline=(30,15,0,255), width=2)
    rot(x, y+dy, nome, f4)
porto(175,123,'Porto de Vael', -7); porto(188,149,'Porto de Aurora'); porto(181,132,'Cais da Ilha', 7); porto(316,118,'Cais Leste', 9)
def totem(x, y):
    q = [P(x,y-3.5), P(x+2.5,y), P(x,y+3.5), P(x-2.5,y)]
    d.polygon(q, fill=(110,220,250,255), outline=(20,80,110,255))
for (x,y) in [(152,113),(198,113),(290,128),(60,125),(190,185),(250,215),(165,260),(380,150)]: totem(x,y)
# nomes das zonas
rot(188,85,'Zona segura  Nv 1-30', f2, (20,90,20,255))
rot(55,200,'PvP Oeste  Nv 30-50', f3, (150,20,20,255))
rot(272,180,'PvP Leste  Nv 30-50', f3, (150,20,20,255))
rot(212,138,'Ilha do Meio  Nv 50-60', f4, (120,70,0,255))
rot(395,200,'Ilha Leste  Nv 60-75 (PvP)', f3, (120,60,0,255))
rot(175,198,'Aurora Norte  Nv 60-80', f2, (20,50,140,255))
rot(250,282,'Aurora Sul + Deserto  Nv 80-100', f3, (80,20,120,255))
G1=[(2,2),(150,2),(150,60),(125,88),(15,92),(2,60)]
zona(G1,(200,230,255,40),(40,90,170,240),3,dash=True)
G2=[(150,2),(200,2),(200,60),(150,60)]
zona(G2,(170,190,255,40),(60,40,170,240),3,dash=True)
G4=[(200,2),(330,2),(330,70),(300,86),(232,90),(200,60)]
zona(G4,(200,230,255,40),(40,90,170,240),3,dash=True)
G3=[(330,2),(450,2),(450,78),(330,70)]
zona(G3,(220,170,255,40),(110,30,150,240),3,dash=True)
rot(70,40,'Gelo Oeste  Nv 100-150', f2, (20,60,140,255))
rot(175,20,'Picos  Nv 150-200', f3, (50,30,140,255))
rot(270,40,'Gelo Leste  Nv 100-150', f2, (20,60,140,255))
rot(392,30,'Gelo do Mar  Nv 200-300', f3, (100,20,130,255))
d.line([P(290,128),P(292,100),P(280,80)], fill=(120,80,40,230), width=4)
rot(302,96,'passagem', f4)
d.line([P(60,125),P(55,100),P(70,80)], fill=(120,80,40,230), width=4)
rot(48,95,'passagem', f4)
rot(60,250,'Ilhas do Oeste (pesca/piratas)', f4)
# legenda
LX, LY = 8, H - 200
d.rectangle([LX, LY, LX+300, H-8], fill=(255,250,235,235), outline=(60,50,30,255), width=2)
d.text((LX+8, LY+6), 'SEU MAPA em 2D: %.1f x %.1f km' % (WM/1000, HM/1000), font=f3, fill=(0,0,0,255))
d.text((LX+8, LY+24), 'terra %.1f km² sem o gelo (hoje 2,3)' % (px_area*mpp*mpp/1e6), font=f4, fill=(0,0,0,255))
items = [((250,210,90,255),'vila inicial (bloco igual nas duas)'), ((30,90,30,255),'floresta de plantio (corta e planta)'),
                  ((110,220,250,255),'totem'), ((110,70,30,255),'porto / cais'), ((120,80,40,255),'estrada')]
y = LY + 44
for c, t in items:
    d.rectangle([LX+10, y+2, LX+24, y+14], fill=c, outline=(0,0,0,255)); d.text((LX+32, y), t, font=f4, fill=(0,0,0,255)); y += 19
d.text((LX+10, y+2), 'árvores do seu desenho = enfeite fixo (não corta)', font=f4, fill=(0,0,0,255))
L = 500 / mpp * U
d.line([(W-30-L, H-22), (W-30, H-22)], fill=(0,0,0,255), width=4); d.text((W-30-L/2, H-38), '500 m', font=f4, fill=(0,0,0,255), anchor='mm', stroke_width=2, stroke_fill=(255,255,255,255))
out = Image.alpha_composite(base, ov).convert('RGB')
out.save('/tmp/am/mapa-andre-2d.png')
print(out.size)
