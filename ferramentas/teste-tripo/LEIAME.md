# Teste do personagem do Tripo

Projeto Godot separado (não entra no Age of Embers). Pedido do André em 2026-12-04: ver a qualidade de um modelo
do Tripo (modelo, textura e movimento) no Poco X7 Pro.

- `moca.glb`: moça sci-fi recriada no Tripo (Recriar), retopologia 50 mil triângulos, rig humanoide Mixamo,
  5 animações (idle, walk, run, slash, cast_a_spell), texturas reduzidas de 8k para 4k (cor) e 2k (normal).
  O GLB original (8k) está no repositório fontes em `tripo/`.
- `main.gd`: praça, espantalho e ela. Joystick na metade esquerda (longe = correr), arrastar a direita gira a
  câmera, pinça dá zoom, botões Golpe e Magia.
- APK: `.github/workflows/teste-tripo.yml` gera `com.rcandrerc.testetripo` (instala ao lado do jogo) e publica no
  release `teste-tripo`.

## Elfa guerreira (André, 2026-12-04)

- `elfa.glb`: elfa guerreira que o André fez no Tripo. Veio sem esqueleto (69 pedaços); ganhou esqueleto Mixamo
  (65 ossos `mixamorig`) e pesos com `elfa_rig_blender.py` (bpy do Blender 5.3). Abre primeiro no app.
- Ela usa só as animações do jogo (pasta `anims/`, passadas pelo `retarget.gd`); não tem as do Tripo.
- Botão "Personagem" no alto troca entre a elfa e a moça no mesmo lugar.
