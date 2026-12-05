# Golem de lava (Golem de Magma do jogo, André 2026-12-05)

Malha do Tripo sem esqueleto (`lava monster 3d model.glb`, mandado pelo André) virou `client/public/assets/monstros/mixamo/GolemLava.glb`
com o esqueleto mixamorig do Pumpkinhulk (mesmos eixos de osso, só a posição das juntas muda), então as animações Mixamo do
golem antigo entram iguais pelo `client/exportar-bestiario-godot.html`.

1. `pip install bpy scipy pillow numpy` (bpy 5.3).
2. Pesos por calor num molde voxel 20x: `python3 -I pesos_blender.py -- LAVA.glb pesos.npz` (juntas em `juntas.py`).
3. `python3 -I montar.py LAVA.glb client/public/assets/monstros/mixamo/Pumpkinhulk.glb pesos.npz GolemLava.glb`
   (cm como o Pumpkinhulk, texturas 1024, brilho = só as rachaduras laranja da textura, olhos `olho_e`/`olho_d` na cabeça).

Dedos não deformam (garras presas na mão).
