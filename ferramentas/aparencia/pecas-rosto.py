# Peças soltas do rosto tiradas dos VRM do VRoid Studio (André 2026-12-15: escolher íris, nariz e boca no criador,
# moça e rapaz): íris (a textura EyeIris inteira) e nariz e boca, que o VRoid desenha na pele do rosto (Face SKIN).
# O nariz e a boca saem como adesivos (PNG com transparência) do retângulo deles na pele; o jogo (rosto_pecas.gd)
# apaga o nariz ou a boca que a pele já tem e cola o escolhido por cima. Peças repetidas (o mesmo preset em dois VRM)
# entram uma vez só. A pele do VRoid Studio 2 tem o mesmo desenho (UV) na moça e no rapaz e na Ruiva.
#
# uso: python3 ferramentas/aparencia/pecas-rosto.py pasta_saida a.vrm b.vrm ...
import hashlib
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image

# retângulos na pele de 1024 (x0, y0, x1, y1): os mesmos do rosto_pecas.gd
NARIZ = (464, 568, 560, 728)
BOCA = (430, 752, 596, 800)
PELE_LISA = np.array([250.0, 235.0, 222.0]) # cor da pele do VRoid em volta do nariz e da boca (mediana dos rostos)


def texturas(caminho):
    b = open(caminho, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + n])
    bn = b[28 + n:]
    r = {}
    for m in j["materials"]:
        t = m.get("pbrMetallicRoughness", {}).get("baseColorTexture")
        if t is None:
            continue
        im = j["images"][j["textures"][t["index"]]["source"]]
        v = j["bufferViews"][im["bufferView"]]
        ini = v.get("byteOffset", 0)
        r[m["name"].split("_")[3]] = Image.open(io.BytesIO(bn[ini:ini + v["byteLength"]])).convert("RGBA")
    return r


def adesivo(pele, ret):
    # cor para transparência contra a pele lisa: o traço fica, a pele em volta some
    p = np.asarray(pele.crop(ret)).astype(np.float64)[:, :, :3]
    d = p - PELE_LISA
    lim = np.where(d > 0, 255.0 - PELE_LISA, PELE_LISA)
    a = np.clip(np.max(np.abs(d) / lim, axis=2), 0.0, 1.0)
    a = np.where(a < 0.02, 0.0, a)
    cor = PELE_LISA + d / np.maximum(a, 1e-3)[:, :, None]
    cor = np.clip(cor, 0, 255)
    rgba = np.dstack([cor, a * 255.0]).round().astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def principal():
    saida = sys.argv[1]
    os.makedirs(saida, exist_ok=True)
    vistos = {"iris": [], "nariz": [], "boca": []}
    for caminho in sys.argv[2:]:
        t = texturas(caminho)
        pecas = {"iris": t["EyeIris"].resize((512, 256), Image.LANCZOS), "nariz": adesivo(t["Face"], NARIZ), "boca": adesivo(t["Face"], BOCA)}
        for k, im in pecas.items():
            h = hashlib.md5(im.tobytes()).hexdigest()
            if h in vistos[k]:
                continue
            vistos[k].append(h)
            nome = "%s_%d.png" % (k, len(vistos[k]))
            im.save(os.path.join(saida, nome), optimize=True)
            print(nome, "de", os.path.basename(caminho))
    print({k: len(v) for k, v in vistos.items()})


if __name__ == "__main__":
    principal()
