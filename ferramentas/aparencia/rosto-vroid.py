# Rosto de um VRM do VRoid Studio num GLB pequeno, só com o rosto (André 2026-12-15: escolher olhos, íris, nariz e boca
# no criador; o corpo continua o mesmo). O VRM inteiro tem ~12 MB; aqui fica só a malha do rosto, um pedaço por
# material (FaceMouth, EyeIris, EyeHighlight, Face SKIN, EyeWhite, FaceBrow, FaceEyelash, FaceEyeline: é como o
# rosto.gd espera, igual ao GLB dos corpos), com o esqueleto, a textura de cor de cada material e só os 4 blend shapes
# que o jogo usa (expressao.gd). Sem a extensão VRM e sem "unlit": o rosto.gd põe o acabamento toon do jogo.
# O VRM 0.x olha para -Z e os GLB do jogo (exportar.js, three-vrm) para +Z: o rosto gira meia volta (eixo Y) aqui,
# nos vértices, no nó raiz (Root, primeiro osso) e nas matrizes de ligação.
#
# Com --cabelo (André 2026-12-15, "não existe mais cabelos masculinos?"): leva também o cabelo (malhas Hair*), para
# virar penteado (penteado.gd usa o cabelo e o rosto do doador, o rosto para medir o crânio).
#
# uso: python3 ferramentas/aparencia/rosto-vroid.py entrada.vrm saida.glb [--cabelo]
import array
import json
import struct
import sys

FORMAS = ["Fcl_EYE_Close", "Fcl_EYE_Angry", "Fcl_BRW_Angry", "Fcl_MTH_Angry"]


def ler(caminho):
    b = open(caminho, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + n])
    m = struct.unpack("<I", b[20 + n:24 + n])[0]
    return j, b[28 + n:28 + n + m]


def rosto(entrada, saida, cabelo=False):
    j, binario = ler(entrada)
    face = next(i for i, m in enumerate(j["meshes"]) if m["name"].startswith("Face"))
    no_face = next(i for i, n in enumerate(j["nodes"]) if n.get("mesh") == face)
    levar = [(face, no_face)]
    if cabelo:
        levar += [(n["mesh"], i) for i, n in enumerate(j["nodes"]) if "mesh" in n and j["meshes"][n["mesh"]]["name"].startswith("Hair")]
        if len(levar) == 1:
            raise SystemExit("sem malha de cabelo")
    malha = j["meshes"][face]
    nomes = malha.get("extras", {}).get("targetNames") or malha["primitives"][0].get("extras", {}).get("targetNames")
    manter = [nomes.index(f) for f in FORMAS if f in nomes]

    novo_bin = bytearray()
    vistas, acessores, imagens, texturas, materiais, malhas = [], [], [], [], [], []
    mapa_acc, mapa_img, mapa_tex, mapa_mat = {}, {}, {}, {}

    def vista(iv):
        v = j["bufferViews"][iv]
        while len(novo_bin) % 4:
            novo_bin.append(0)
        ini = v.get("byteOffset", 0)
        nova = {"buffer": 0, "byteOffset": len(novo_bin), "byteLength": v["byteLength"]}
        for k in ("byteStride", "target"):
            if k in v:
                nova[k] = v[k]
        novo_bin.extend(binario[ini:ini + v["byteLength"]])
        vistas.append(nova)
        return len(vistas) - 1

    def acessor(ia):
        if ia not in mapa_acc:
            a = dict(j["accessors"][ia])
            if "sparse" in a:
                raise SystemExit("acessor esparso não tratado")
            a["bufferView"] = vista(a["bufferView"])
            acessores.append(a)
            mapa_acc[ia] = len(acessores) - 1
        return mapa_acc[ia]

    def textura(it):
        if it not in mapa_tex:
            src = j["textures"][it]["source"]
            if src not in mapa_img:
                im = j["images"][src]
                imagens.append({"name": im.get("name", ""), "mimeType": im["mimeType"], "bufferView": vista(im["bufferView"])})
                mapa_img[src] = len(imagens) - 1
            texturas.append({"source": mapa_img[src], "sampler": 0})
            mapa_tex[it] = len(texturas) - 1
        return mapa_tex[it]

    def material(im):
        if im not in mapa_mat:
            m = j["materials"][im]
            pbr = m.get("pbrMetallicRoughness", {})
            novo = {"name": m["name"], "alphaMode": m.get("alphaMode", "OPAQUE"), "doubleSided": m.get("doubleSided", False),
                    "pbrMetallicRoughness": {"baseColorFactor": pbr.get("baseColorFactor", [1, 1, 1, 1]), "metallicFactor": 0, "roughnessFactor": 1}}
            if "alphaCutoff" in m:
                novo["alphaCutoff"] = m["alphaCutoff"]
            if "baseColorTexture" in pbr:
                novo["pbrMetallicRoughness"]["baseColorTexture"] = {"index": textura(pbr["baseColorTexture"]["index"])}
            materiais.append(novo)
            mapa_mat[im] = len(materiais) - 1
        return mapa_mat[im]

    dono = [] # malha nova -> nó de origem (a pele dele)
    for im, ino in levar:
        e_face = im == face
        for p in j["meshes"][im]["primitives"]:
            q = {"attributes": {k: acessor(v) for k, v in p["attributes"].items()}, "indices": acessor(p["indices"]),
                 "material": material(p["material"]), "mode": p.get("mode", 4)}
            mm = {"name": j["materials"][p["material"]]["name"], "primitives": [q]}
            if e_face and manter:
                q["targets"] = [{k: acessor(v) for k, v in p["targets"][t].items()} for t in manter]
                mm["extras"] = {"targetNames": [nomes[t] for t in manter]}
            malhas.append(mm)
            dono.append(ino)

    # meia volta no Y: vértices, normais e deformações com x e z trocados de sinal
    def girar(ia, vec4=False):
        a = acessores[ia]
        v = vistas[a["bufferView"]]
        ini = v["byteOffset"] + a.get("byteOffset", 0)
        k = 4 if vec4 else 3
        passo = v.get("byteStride", k * 4) // 4
        f = array.array("f")
        f.frombytes(bytes(novo_bin[ini:ini + (a["count"] - 1) * passo * 4 + k * 4]))
        for i in range(a["count"]):
            f[i * passo] = -f[i * passo]
            f[i * passo + 2] = -f[i * passo + 2]
        novo_bin[ini:ini + len(f) * 4] = f.tobytes()
        if "min" in a:
            mn, mx = a["min"], a["max"]
            a["min"] = [-mx[0], mn[1], -mx[2]] + mn[3:]
            a["max"] = [-mn[0], mx[1], -mn[2]] + mx[3:]
    girados = set()
    for mm in malhas:
        q = mm["primitives"][0]
        for nome_at, ia in list(q["attributes"].items()) + [(k, v) for t in q.get("targets", []) for k, v in t.items()]:
            if nome_at in ("POSITION", "NORMAL", "TANGENT") and ia not in girados:
                girados.add(ia)
                girar(ia, nome_at == "TANGENT")

    nos = []
    for i, n in enumerate(j["nodes"]):
        c = {k: v for k, v in n.items() if k not in ("mesh", "skin", "extensions", "extras")}
        nos.append(c)
    raiz = j["skins"][j["nodes"][no_face]["skin"]].get("skeleton", 0)
    if any(k in nos[raiz] for k in ("rotation", "matrix")):
        raise SystemExit("nó raiz já girado: não tratado")
    nos[raiz]["rotation"] = [0, 1, 0, 0]
    if "translation" in nos[raiz]:
        t = nos[raiz]["translation"]
        nos[raiz]["translation"] = [-t[0], t[1], -t[2]]
    skins, mapa_skin = [], {}
    for ino in dict.fromkeys(dono):
        pele = j["nodes"][ino]["skin"]
        if pele in mapa_skin:
            continue
        sk = j["skins"][pele]
        skin = {"joints": sk["joints"], "inverseBindMatrices": acessor(sk["inverseBindMatrices"])}
        # matrizes de ligação (colunas, 4x4): M * R, com R = meia volta no Y (colunas 0 e 2 trocam de sinal)
        a = acessores[skin["inverseBindMatrices"]]
        ini = vistas[a["bufferView"]]["byteOffset"] + a.get("byteOffset", 0)
        f = array.array("f")
        f.frombytes(bytes(novo_bin[ini:ini + a["count"] * 64]))
        for i in range(a["count"]):
            for c in (0, 2):
                for r in range(4):
                    f[i * 16 + c * 4 + r] = -f[i * 16 + c * 4 + r]
        novo_bin[ini:ini + a["count"] * 64] = f.tobytes()
        if "skeleton" in sk:
            skin["skeleton"] = sk["skeleton"]
        skins.append(skin)
        mapa_skin[pele] = len(skins) - 1
    raizes = list(j["scenes"][j.get("scene", 0)]["nodes"])
    usados = set()
    for k in range(len(malhas)):
        ino = dono[k]
        sk = mapa_skin[j["nodes"][ino]["skin"]]
        if ino not in usados:
            usados.add(ino)
            nos[ino]["mesh"] = k
            nos[ino]["skin"] = sk
        else:
            nos.append({"name": "%s_%d" % (j["nodes"][ino]["name"], k), "mesh": k, "skin": sk})
            raizes.append(len(nos) - 1)
    # tira os nós de malha que ficaram vazios da cena? Não: são só nós soltos (o corpo e o cabelo sem malha)
    while len(novo_bin) % 4:
        novo_bin.append(0)
    g = {"asset": {"version": "2.0", "generator": "rosto-vroid.py (rpg-realista)"}, "scene": 0,
         "scenes": [{"nodes": raizes}], "nodes": nos, "meshes": malhas, "skins": skins, "materials": materiais,
         "textures": texturas, "images": imagens, "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}],
         "accessors": acessores, "bufferViews": vistas, "buffers": [{"byteLength": len(novo_bin)}]}
    js = json.dumps(g, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(novo_bin)
    with open(saida, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
        f.write(struct.pack("<II", len(novo_bin), 0x004E4942) + novo_bin)
    return len(malhas), [nomes[t] for t in manter], total


if __name__ == "__main__":
    print(rosto(sys.argv[1], sys.argv[2], "--cabelo" in sys.argv))
