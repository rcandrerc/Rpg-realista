# troca a imagem 0 (cor) de um .glb por um .jpg: Uso: ENTRADA.glb COR.jpg SAIDA.glb
import sys, json, struct

def load(p):
    d = open(p, 'rb').read(); l = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + l]); o = 20 + l; bl = struct.unpack('<I', d[o:o + 4])[0]
    return j, d[o + 8:o + 8 + bl]
a, img, sai = sys.argv[1:4]
j, b = load(a); novo = {j['images'][0]['bufferView']: open(img, 'rb').read()}; j['images'][0]['mimeType'] = 'image/jpeg'
out = bytearray()
for k, v in enumerate(j['bufferViews']):
    dado = novo.get(k) or b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
    while len(out) % 4: out += b'\0'
    v['byteOffset'] = len(out); v['byteLength'] = len(dado); out += dado
while len(out) % 4: out += b'\0'
j['buffers'][0]['byteLength'] = len(out)
js = json.dumps(j, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
open(sai, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out))
