# Ferramenta (André 21/12: "ele abriu a parte da frente... que ela feche"): fecha a ponta da asa do planador em
# triângulo. Uso: python3 ferramentas/planador/fechar_ponta.py entrada.glb saida.glb 0.8 (0.8 = quanto fecha na ponta)
import json,struct,sys,numpy as np
src,dst,fator=sys.argv[1],sys.argv[2],float(sys.argv[3])
b=bytearray(open(src,'rb').read())
l=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+l]); bin0=20+l+8
pr=j['meshes'][0]['primitives'][0]; a=j['accessors'][pr['attributes']['POSITION']]; bv=j['bufferViews'][a['bufferView']]
st=bv.get('byteStride',12); off=bin0+bv.get('byteOffset',0)+a.get('byteOffset',0); n=a['count']
P=np.array([struct.unpack_from('<3f',b,off+i*st) for i in range(n)],dtype=np.float64)
# só a FRENTE (André 21/12: "era pra alterar só a frente, que tava muito comprida pra frente"): depois do pulso, o
# que passa da linha pulso -> ponta para a frente volta para perto dela; a traseira fica como o André fez
XW=0.20
for lado in (1,-1):
    perto=np.abs(P[:,0]*lado-XW)<0.012
    zW=P[perto,2].max()*0.0+np.median(P[perto & (P[:,2]>np.percentile(P[perto,2],80)),2]) # frente do pulso
    iT=np.argmax(P[:,0]*lado); zT=P[iT,2]; xmax=P[iT,0]*lado
    m=P[:,0]*lado>XW
    t=np.clip((P[m,0]*lado-XW)/(xmax-XW),0,1)
    zl=zW*(1-t)+zT*t
    z=P[m,2]
    frente=z>zl
    z[frente]=zl[frente]+(z[frente]-zl[frente])*(1-fator)
    P[m,2]=z
    print('lado',lado,'zW %.3f zT %.3f xmax %.3f mexidos %d' % (zW,zT,xmax,frente.sum()))
for i in range(n): struct.pack_into('<3f',b,off+i*st,*P[i])
a['min']=P.min(0).tolist(); a['max']=P.max(0).tolist()
js=json.dumps(j,separators=(',',':')).encode()
js+=b' '*((4-len(js)%4)%4)
out=b[:12]+struct.pack('<II',len(js),0x4E4F534A)+js+b[20+l:]
out[8:12]=struct.pack('<I',len(out))
open(dst,'wb').write(out)
print('ok',n)
