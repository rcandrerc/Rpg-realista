# Casco de coco do cavalo ("pocotó", André 2026-12-23): a opção C do galope do Quimera (Quimera_Sandbox v5.56,
# tools/sons/galope/c/C0-C2.mp3, recortes de "Coconut Horse Walking" de BorzSounds, freesound 843303, CC0).
# Originais em New-Game-Anime-fontes (sons/quimera/galope-coco/, PR 49).
# Cada arquivo é UMA passada (main.gd toca um som por passada):
#   coco_1..3      galope: 3 batidas (po-co-tó), mais forte no fim, como o Quimera (fases .38/.57/.8, vol .7/.82/1)
#   coco_andar_1..2 passo: 2 batidas fracas iguais
# uso: python3 ferramentas/sons/coco.py <pasta com C0.mp3 C1.mp3 C2.mp3>
import numpy as np, subprocess, sys, os
SR = 44100
src = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "godot-prototipo", "sons")
def rd(p):
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.int16).astype(np.float32) / 32768
C = [rd(os.path.join(src, f"C{i}.mp3")) for i in range(3)]
def passada(nome, batidas, alvo_db):
    n = int((batidas[-1][0] + 0.25) * SR)
    y = np.zeros(n, np.float32)
    for t, h, v in batidas:
        s = int(t * SR); y[s:s + len(h)] += h[:n - s] * v
    rms = np.sqrt((y[y != 0] ** 2).mean()) if (y != 0).any() else 1
    y *= 10 ** (alvo_db / 20) / rms
    y /= max(1.0, np.abs(y).max() / 0.95)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libvorbis", "-q:a", "4",
                    os.path.join(out, nome + ".ogg")], input=y.tobytes(), check=True)
G = [(0.0, .7), (0.057, .82), (0.126, 1.0)]
for k, ordem in enumerate([(0, 1, 2), (1, 2, 0), (2, 0, 1)]):
    passada(f"coco_{k + 1}", [(t, C[i], v) for (t, v), i in zip(G, ordem)], -16.0)
for k, ordem in enumerate([(0, 1), (2, 0)]):
    passada(f"coco_andar_{k + 1}", [(0.0, C[ordem[0]], .5), (0.153, C[ordem[1]], .5)], -21.0)
print("ok")
