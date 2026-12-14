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

## Lobo de lava (montaria, 2026-12-04)

- `lobo.glb`: lobo de lava recriado no Tripo pela imagem do André (HD v3.1, ~30 mil triângulos, texturas 2K), rig
  quadrúpede do Tripo e o andar pronto dele. O Tripo não tem corrida de quadrúpede: o trote e o galope são feitos em
  `lobo_lava.gd` a partir do andar (fases das patas trocadas, passada maior, lombo dobrando). As rachaduras de lava
  ganharam um mapa de emissão tirado da própria cor (o Tripo não manda). Original em `tripo/lobo-de-lava/` nas fontes.
- Tamanho e velocidades do lobo do jogo (1,35 m de altura; trote 3 m/s na metade do joystick, galope 9 m/s no fim).
- A Ruiva do jogo vai montada com a pose do `cavalgar.gd` (cópia do `godot-prototipo/cavalgar.gd`). O workflow tira
  o `ruiva.glb` do cache dos modelos do APK do jogo. Botão no alto "Descer do lobo"/"Montar no lobo".
- Nada disso entra no Age of Embers sem o OK do André.

## Atualização dentro do app (2026-12-04)

- O app abre pelo `boot.gd`: lê `conteudo.json` do release `teste-tripo`; se a versão for mais nova, baixa o
  `conteudo.pck` (o app inteiro sem o motor) para `user://` e abre por ele. Sem internet abre o que já tem.
- APK novo só quando muda o motor ou o próprio `boot.gd`. Conteúdo novo: não use `class_name` novo (use preload).
- O APK que o André instala tem a chave oficial (fontes `chaves/android`): sem os secrets no repositório, o workflow
  publica `teste-tripo-base.apk` e o Claude assina de novo (apksigner) e sobe como `teste-tripo.apk`.

## Demônio e dragão humanoide (mobs, 2026-12-08)

- `demonio.glb` e `dragao.glb`: malhas do Tripo que o André mandou (sem esqueleto, pose T, com cauda) montadas no
  esqueleto mixamorig do Pumpkinhulk (eixos iguais) + uma cauda de 5 ossos, pesos por calor no Blender, e as animações
  de monstro do jogo (`golpes.json.gz`: parada, alerta, andar, corrida, apanhar, morrer, golpe1-3, rugir) passadas
  pelo delta no mundo. Scripts e originais nas fontes em `tripo/demonio/` e `tripo/dragao-humanoide/`.
- `monstro_tripo.gd`: mob simples (vaga, vê o herói a 14 m, corre, golpeia com acerto em 45% do golpe, apanha a cada
  4 golpes, morre e volta em 9 s). Visual do jogo (`monstro.gdshader`, contorno, olhos acesos).
- O herói ganhou vida (1500) para apanhar deles; caída volta no centro da praça. Golpe e magia vão no monstro vivo
  mais perto (até 20 m), senão no espantalho.
- 2026-12-08: demônio reduzido para 1,75 m (tamanho de humano, pedido do André); `pedra.glb` = Monstro de Pedra (Tripo,
  cauda, 2,6 m), terceiro mob, atrás da fonte. Original nas fontes em `tripo/monstro-de-pedra/`.

## Dragão boss (2026-12-14)
`dragao_boss.gd` + `dragao_boss.glb`: dragão quadrúpede do Tripo (rig do Tripo, 65 ossos) no fundo da praça (z = -48), 7 m de
comprimento, 9000 de vida. Animação toda no código (respirar, andar em trote diagonal, asas, cauda em onda, rugir, mordida,
apanhar, tombar de lado ao morrer). Skill: **sopro de fogo** (0,9 s enchendo, 2,6 s de jato de 11 m varrendo, dano 38-52 a cada
0,25 s dentro do cone de 20°), recarga 7-10 s. Brilho do fogo do corpo = textura de emissão (fontes tripo/dragao-boss).

## Bando de golens (2026-12-14, ideia do André)
3 Golens de Pedra (`pedra.glb`, 2,3 m) + Golem de Magma líder (`golem_magma.glb` = GolemLava.glb do jogo com as animações
do golem do jogo, 3,2 m) à esquerda da praça. O líder solta **bola de fogo** de longe (`tiro` no monstro_tripo.gd): voa em
arco 1,1 s até onde o herói estava, círculo laranja no chão avisa, raio 2,4 m, dano 90-140, recarga 6 s.
