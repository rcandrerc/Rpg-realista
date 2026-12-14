# Lagarto guerreiro (no lugar do Maw, André 2026-12-14)

O "Reptilian Warrior" do Tripo (mandado pelo André já com o rig do Tripo e 3 animações de teste, que o jogo não usa) virou
`client/public/assets/monstros/mixamo/Lagarto.glb` com o esqueleto mixamorig do Pumpkinhulk: as juntas ficam onde o rig do Tripo
pôs as dele e os eixos dos ossos são os do Pumpkinhulk girados até o osso novo (como em `ferramentas/golem-lava/montar.py`), então
as animações Mixamo do Maw entram iguais pelo `client/exportar-bestiario-godot.html` (com `chao: true`, pé no chão).

`python3 -I montar_lagarto.py "reptilian warrior 3d model.glb" client/public/assets/monstros/mixamo/Pumpkinhulk.glb Lagarto.glb`

- Pesos da pele: os do rig do Tripo, com os ossos de torção somados no osso Mixamo do mesmo lugar, dedos na mão, olhos e
  rosto na cabeça. O rabo não tem osso no Tripo: vai junto com o quadril.
- Textura 2048 do próprio Tripo (já tem escamas e relevo; não precisou do grão).
- O original e as 3 animações dele ficam nas fontes (`tripo/lagarto-guerreiro/`).
