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

## Corrida com patas reais (2026-12-05)

- André: "as patas estão horríveis, parece que estão quebradas". `lobo_patas.gd` (SkeletonModifier3D) faz o passo na
  hora, pata por pata: no apoio a pata fica parada no chão (não desliza), no ar dobra e volta; IK de duas juntas com o
  joelho de trás para a frente e o cotovelo para trás (nada dobra ao contrário); passo, trote e galope rotatório pela
  velocidade; coluna encolhe e estica, escápula acompanha a pata da frente, cabeça firme.
- As pernas deste lobo são curtas para o corpo: o caminho da pata no chão é limitado ao que a perna alcança e, passando
  disso, o ritmo sobe (galope a 9 m/s ≈ 3,6 passadas/s, como cão de corrida).
- É o primeiro jeito do botão "Corrida"; os A-D do lobo do jogo continuam no botão para comparar.

## Elfa guerreira (André, 2026-12-04)

- `elfa.glb`: elfa guerreira que o André fez no Tripo. Veio sem esqueleto (69 pedaços); ganhou esqueleto Mixamo
  (65 ossos `mixamorig`) e pesos com `elfa_rig_blender.py` (bpy do Blender 5.3). Abre primeiro no app.
- Ela usa só as animações do jogo (pasta `anims/`, passadas pelo `retarget.gd`); não tem as do Tripo.
- Botão "Personagem" no alto troca entre a elfa e a moça no mesmo lugar.

## Yukmei, personagem do VRoid Studio (André, 2026-12-06)

- `yukmei.vrm`: VRM 1.0 que o André fez no VRoid Studio (PC), de roupa de baixo de propósito, cabelo claro para tingir
  no jogo. Vai cru no pacote (`include_filter` `*.vrm`) e abre primeiro no botão "Personagem" (Yukmei, elfa, moça).
- Só integração técnica, nada repintado: `vrm_carregar.gd` lê o .vrm na hora com o GLTFDocument do Godot; materiais
  MToon (o sombreado do VRoid) pelo `vrm/mtoon_import.gd` e `addons/Godot-MToon-Shader/` (cópias do godot-vrm, MIT,
  sem class_name porque o boot só conhece as classes do APK); molas do cabelo e do busto no SpringBoneSimulator3D com
  os números e colisores do próprio VRM (VRMC_springBone).
- Cada material do VRoid fica separado (rosto, olhos, pele, roupa, sapato, cabelo): base para trocar roupa por
  material e tingir o cabelo quando vier a versão vestida.
- Animações do jogo (`anims/`) pelo `retarget.gd`, agora com `mapa` (osso do Mixamo -> osso humano do VRM, tabela
  `MIXAMO_VRM` no main.gd). Ela fica com a altura do VRoid (não estica para 1,72 m).
- O app abre a pé; o lobo continua no botão "Montar no lobo".
- Cabelo mais calmo (André: "molas meio descontroladas"): os números do VRM antes não valiam (por junta o Godot volta
  ao padrão; agora é um valor por cadeia). O VRoid exportou o cabelo sem peso (gravidade 0) e ele voava reto correndo:
  no app o cabelo ganha peso 1, firmeza x2,5 e freio x1,6 (`vrm_carregar.gd`, constantes no topo). Prender as molas ao
  quadril foi testado e piorou (chicoteia ao virar).

## Aparência da Yukmei (2026-12-06)

- André: "pode remover os outros personagens, deixa só a Yukmei". Elfa e moça saíram (`elfa.glb`, `moca.glb` no
  histórico do git; `elfa_rig_blender.py` fica). O botão no alto virou "Aparência".
- `aparencia_painel.gd`: menu como o do jogo: penteado, cor do cabelo, olhos, pele (cores e conta de tinta do
  jogo, `tingir_cor` em `addons/Godot-MToon-Shader/mtoon_common.gdshaderinc`) e altura. Guarda em `user://aparencia.json`.
- `cabelo_troca.gd` + `cabelos/<id>/`: os cabelos de moça do jogo (vivi, vita, victoria, shino, shibu, shibu_sombrio)
  com as molas originais do VRM (no jogo o .glb "baked" perdeu as molas). Encaixe pelo rosto (uma escala só, meia
  volta do VRM 0.x). Gerar de novo: `godot --headless --path ferramentas/teste-tripo -s prep_cabelos.gd`.
- Traje (2026-12-06): `roupa_troca.gd` + `roupas/<forma>/` (gerados por `prep_roupas.gd`). Moldes de roupa dos
  modelos VRoid CC0 (opengameart "VRoid Studio CC0 models": casaco = AvatarSample_D_Darkness, vestido =
  HairSample_Female, curto = AvatarSample_E). Texturas `roupas/textura_*.png` = "Elegant dress with transparent
  sleeves" (The_Gambling_Jester, Booth 3002254), reduzidas para 1024. A roupa é presa osso a osso no corpo dela e
  empurrada para fora da pele dela (`_por_fora`). Só na pracinha.
- Elfa 2 (2026-12-06): Tripo do André, careca e menor (1,62 m). O .glb do Tripo vem com EXT_meshopt_compression
  (o bpy não abre): `node desmesh_tripo.mjs ENTRADA.glb SAIDA.glb` descomprime com o decodificador do three.js; depois
  `python elfa2_rig_blender.py -- SAIDA.glb moca.glb elfa2.blend` (moca.glb do histórico do git) dá o esqueleto Mixamo.
  Ela olhava para +X no Tripo: o script gira (rotation_mode XYZ, senão o giro é ignorado).
- Corpo no menu Aparência: Yukmei ou Elfa. Na elfa os penteados são o da Yukmei + os 6 do jogo, encaixados pelo alto
  e pela profundidade da cabeça (`_cabeca_medida`, x0,8). Traje só na Yukmei.
- Tela da Aparência: ao abrir o menu, só a personagem em fundo liso; um dedo gira 360, pinça dá zoom, dois dedos
  movem o ponto olhado. "Voltar à praça" ou Fechar sai.
- Encaixe na elfa (2026-12-06): a franja sobe até a sobrancelha dela (até 3 cm) e todo ponto do cabelo que entra na
  cabeça/pescoço sai pela normal da pele (6 mm de folga), em `cabelo_troca.gd` (`_ponta_franja`, `_por_fora`).
- Peças de roupa (2026-12-06): `prep_pecas.gd` tira cada peça (Tops, Bottoms, Onepiece, Shoes, Accessory) dos 11
  VRoid CC0 para roupas/pecas/<id>/ + lista.json, e grava os gabaritos para pintar em project-files/vroid-gratis/gabaritos.
  No menu: Parte de cima, Parte de baixo, Sapato, Acessório (só na Yukmei). Recorte: transparente na textura some.
  Ossos novos de cada peça entram com o encaixe na frente do nome (duas saias não brigam). Sapato novo esconde o dela.
- Cabelo na elfa justo: por direção a partir do centro da cabeça mede a folga do cabelo e puxa até 6 mm da pele.
