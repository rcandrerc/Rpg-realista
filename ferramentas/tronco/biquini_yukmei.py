# André 2026-12-06: a pele do corpo da Ruiva (corpo/pele_ruiva.png) e do tronco enxertado (corpo/tronco_ruiva.png) passam
# a ser a textura do corpo da Yukmei (VRoid Studio do André), que já vem com o biquíni preto do VRoid desenhado. O mapa
# de textura do corpo é o mesmo em todo VRoid, e a mesma pele nos dois tira a mancha de cor na emenda do umbigo.
# Uso: python3 -I ferramentas/tronco/biquini_yukmei.py (da raiz do repositório; precisa do Pillow)
import io, json, struct
from PIL import Image
b = open('client/public/assets/personagens/vrm/yukmei.vrm', 'rb').read()
n = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + n])
bin0 = 20 + n + 8
mat = next(m for m in j['materials'] if 'Body_00_SKIN' in m['name'])
img = j['images'][j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
bv = j['bufferViews'][img['bufferView']]
pele = Image.open(io.BytesIO(b[bin0 + bv.get('byteOffset', 0):bin0 + bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGBA')
pele.save('godot-prototipo/corpo/pele_ruiva.png')
pele.resize((1024, 1024), Image.LANCZOS).save('godot-prototipo/corpo/tronco_ruiva.png')
print('ok', pele.size)
