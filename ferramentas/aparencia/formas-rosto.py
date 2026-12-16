# Formatos do rosto (André 2026-12-15: "5 tipos de rosto, 5 de olho, 5 de boca... combando isso tudo"; o corpo fica o
# mesmo). O VRoid Studio não tem lista pronta de formato de rosto: são os controles "Face Shape" (queixo, mandíbula,
# bochechas). Exportamos o mesmo rapaz com os controles zerados (f0) e com 5 combinações (f1..f5, ver formas.txt);
# a diferença de cada vértice da pele do rosto vira o formato. No jogo (rosto_formas.gd) cada vértice de qualquer
# rosto pega a diferença dos vértices mais perto, em coordenadas da cabeça normalizadas pela caixa da pele do rosto,
# então vale para a Ruiva, o rapaz e os rostos trocados.
#
# uso: python3 ferramentas/aparencia/formas-rosto.py saida.json f0.vrm f1.vrm ... f5.vrm
import json
import struct
import sys


def pele(caminho):
    b = open(caminho, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + n])
    binario = b[28 + n:]
    face = next(m for m in j["meshes"] if m["name"].startswith("Face"))
    for p in face["primitives"]:
        if "_Face_00_SKIN" in j["materials"][p["material"]]["name"]:
            a = j["accessors"][p["attributes"]["POSITION"]]
            v = j["bufferViews"][a["bufferView"]]
            ini = v.get("byteOffset", 0) + a.get("byteOffset", 0)
            passo = v.get("byteStride", 12)
            pts = []
            for i in range(a["count"]):
                x, y, z = struct.unpack_from("<fff", binario, ini + i * passo)
                pts.append((-x, y, -z)) # meia volta no Y, como rosto-vroid.py (o jogo olha para +Z)
            return pts
    raise SystemExit("sem pele do rosto em " + caminho)


def main():
    saida = sys.argv[1]
    base = pele(sys.argv[2])
    formas = [pele(c) for c in sys.argv[3:]]
    lo = [min(p[k] for p in base) for k in range(3)]
    hi = [max(p[k] for p in base) for k in range(3)]
    centro = [(lo[k] + hi[k]) / 2 for k in range(3)]
    tam = [hi[k] - lo[k] for k in range(3)] # por eixo: a cabeça de cada corpo tem proporções um pouco diferentes
    pontos = []
    for p in base:
        pontos += [round((p[k] - centro[k]) / tam[k], 5) for k in range(3)]
    difs = []
    for f in formas:
        if len(f) != len(base):
            raise SystemExit("número de vértices diferente: exporte com o mesmo olho")
        d = []
        for a, b in zip(base, f):
            d += [round((b[k] - a[k]) / tam[k], 5) for k in range(3)]
        difs.append(d)
        print("forma", len(difs), "vértices que mexem:", sum(1 for i in range(0, len(d), 3) if abs(d[i]) + abs(d[i + 1]) + abs(d[i + 2]) > 1e-4),
              "maior:", max(abs(x) for x in d))
    json.dump({"pontos": pontos, "formas": difs}, open(saida, "w"), separators=(",", ":"))


if __name__ == "__main__":
    main()
