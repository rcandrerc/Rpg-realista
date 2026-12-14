# Golem de lava (Golem de Magma do jogo, André 2026-12-05)

Malha do Tripo sem esqueleto (`lava monster 3d model.glb`, mandado pelo André) virou `client/public/assets/monstros/mixamo/GolemLava.glb`
com o esqueleto mixamorig do Pumpkinhulk (mesmos eixos de osso, só a posição das juntas muda), então as animações Mixamo do
golem antigo entram iguais pelo `client/exportar-bestiario-godot.html`.

1. `pip install bpy scipy pillow numpy` (bpy 5.3).
2. Pesos por calor num molde voxel 20x: `python3 -I pesos_blender.py -- LAVA.glb pesos.npz` (juntas em `juntas.py`).
3. `python3 -I montar.py LAVA.glb client/public/assets/monstros/mixamo/Pumpkinhulk.glb pesos.npz GolemLava.glb`
   (cm como o Pumpkinhulk, texturas 1024, brilho = só as rachaduras laranja da textura, olhos `olho_e`/`olho_d` na cabeça).

Dedos não deformam (garras presas na mão).

## Pesos do rig do Tripo (André 2026-12-14: "é melhor ficar uma coisa bem feita")

Desde 2026-12-14 a pele do `GolemLava.glb` usa os **pesos do rig automático do Tripo** (bípede, ossos Mixamo), feito na conta
do André pelo conector (malha do jogo importada no Tripo). Esqueleto, juntas, olhos, malha e textura continuam os de antes, então
as animações e o tamanho no jogo não mudam: só a pele dobra melhor nos ombros, quadril e joelhos.

1. Exportar o rig do Tripo em GLB e tirar o meshopt: `npx @gltf-transform/cli@4 copy rig.glb rig_ok.glb`.
2. `python3 -I tripo_para_jogo.py rig_ok.glb Pumpkinhulk.glb 202 GolemLava tripo_cm.glb GolemLava.glb` (põe o rig do Tripo em cm,
   frente +z, ossos na ordem do Pumpkinhulk).
3. `python3 -I pesos_tripo.py GolemLava.glb tripo_cm.glb saida.glb` (cada vértice pega os pesos do vértice igual do Tripo) e
   `npx @gltf-transform/cli@4 copy saida.glb GolemLava.glb` (tira os bytes velhos).

Juntas e eixos do próprio Tripo foram testados e ficaram piores com as animações Mixamo do jogo (corpo torto, pernas abertas):
por isso só os pesos vieram. O rig cru do Tripo fica nas fontes (`tripo/golem-de-magma/tripo-rig/`).
