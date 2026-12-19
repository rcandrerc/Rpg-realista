from PIL import Image, ImageDraw, ImageFilter
S=4; W=160*S
im=Image.new('RGBA',(W,W),(0,0,0,0)); d=ImageDraw.Draw(im)
def sc(*v): return [x*S for x in v]
# corpo da caneca (madeira, tábuas verticais)
x0,x1,y0,y1=38,112,42,138
body=Image.new('RGBA',(W,W),(0,0,0,0)); bd=ImageDraw.Draw(body)
bd.rounded_rectangle(sc(x0,y0,x1,y1),radius=10*S,fill=(120,74,40,255))
# tábuas com tom
for i,x in enumerate(range(x0,x1,12)):
    c=(138,88,48) if i%2==0 else (112,68,36)
    bd.rectangle(sc(x+1,y0+2,x+11,y1-2),fill=c+(255,))
    bd.line(sc(x,y0+4,x,y1-4),fill=(70,42,22,255),width=S)
# sombra lateral e brilho (volume)
mask=Image.new('L',(W,W),0); ImageDraw.Draw(mask).rounded_rectangle(sc(x0,y0,x1,y1),radius=10*S,fill=255)
grad=Image.new('RGBA',(W,W),(0,0,0,0)); g=ImageDraw.Draw(grad)
for i in range(x1-x0):
    t=i/(x1-x0)
    a=int(150*max(0,t-0.55)/0.45)
    g.line(sc(x0+i,y0,x0+i,y1),fill=(30,15,5,a),width=S)
    b=int(90*max(0,0.3-abs(t-0.22))/0.3)
    if b: g.line(sc(x0+i,y0,x0+i,y1),fill=(255,220,170,b),width=S)
body.paste(Image.alpha_composite(body,grad),(0,0),mask)
im=Image.alpha_composite(im,body); d=ImageDraw.Draw(im)
# aros de ferro
for y in (54,122):
    d.rounded_rectangle(sc(x0-2,y-5,x1+2,y+5),radius=3*S,fill=(58,56,58,255))
    d.line(sc(x0+2,y-3,x1-2,y-3),fill=(150,150,155,255),width=2*S)
    for rx in (x0+6,x1-6): d.ellipse(sc(rx-2,y-2,rx+2,y+2),fill=(190,190,195,255))
# asa
d.arc(sc(96,58,142,118),start=-80,end=80,fill=(70,42,22,255),width=13*S)
d.arc(sc(96,58,142,118),start=-75,end=75,fill=(128,80,42,255),width=8*S)
# hidromel dourado na boca + espuma transbordando
d.ellipse(sc(x0+2,34,x1-2,52),fill=(214,150,40,255))
d.ellipse(sc(x0+8,37,x1-8,49),fill=(245,190,70,255))
for (cx,cy,r) in [(46,38,11),(60,31,13),(76,29,14),(92,32,12),(104,39,10),(54,44,8),(86,42,9),(70,40,9)]:
    d.ellipse(sc(cx-r,cy-r,cx+r,cy+r),fill=(250,244,222,255))
for (cx,cy,r) in [(56,28,4),(74,25,5),(92,29,3)]:
    d.ellipse(sc(cx-r,cy-r,cx+r,cy+r),fill=(255,255,255,255))
# pingo escorrendo
d.ellipse(sc(41,46,51,64),fill=(250,244,222,255))
# contorno escuro suave
a=im.split()[3].filter(ImageFilter.MaxFilter(5*S//2*2+1))
out=Image.new('RGBA',(W,W),(40,22,10,0)); out.putalpha(a.point(lambda v: 200 if v>0 else 0))
im=Image.alpha_composite(out,im)
im=im.resize((160,160),Image.LANCZOS)
im.save('godot-prototipo/icones/itens/hidromel.png')
