# Dragão humanoide (no lugar do dragão quadrúpede, André 2026-12-21)

O "demon dragon" do Tripo, rigado pelo André no Tripo (rig genérico: bone_1..bone_59, com asas e rabo, sem nomes de
braço/perna; por isso as animações humanoides do Tripo/Mixamo falhavam nele), vira
`client/public/assets/monstros/mixamo/Dragao.glb` com o esqueleto mixamorig do Pumpkinhulk (como o lagarto e o golem de lava):
juntas onde o rig do Tripo pôs as dele, pesos da pele do rig do Tripo. O exportador (`client/exportar-bestiario-godot.html`,
`MIXAMO.Dragao`) põe as animações de brutamontes do Warrok e grava `dragao.glb` (tipo `dragao`: Cinzaréu e Dragão de Cinzas).

    npx @gltf-transform/cli copy "demon dragon 3d model.glb" a.glb      # tira o meshopt
    npx @gltf-transform/cli dequantize a.glb b.glb
    python3 -I montar_dragao.py b.glb client/public/assets/monstros/mixamo/Pumpkinhulk.glb Dragao.glb textura_2048.jpg

- O Tripo deixou o dragão olhando para +x: o script gira -90° no y.
- Asas e rabo ganham ossos próprios (`dragaoAsaE0..3`, `dragaoAsaD0..3`, `dragaoCauda0..4`) que as animações não mexem:
  `godot-prototipo/balanco_dragao.gd` bate as asas devagar e balança o rabo.
- Saiote da frente vai com o quadril; dedos e garras na mão.
- Brilho: a textura de emissão sai dos pixels de fogo (núcleo do peito, rachaduras).
- Textura reduzida de 4096 para 2048 (celular). O original do André fica nas fontes (tripo/dragao-humanoide/).
