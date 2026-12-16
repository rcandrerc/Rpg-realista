# Crônicas de Yukmei (RPG offline)

Pedido do André em 2026-12-07: um RPG offline novo, nascido da pracinha (`ferramentas/teste-tripo`), com a Yukmei.
App separado do Age of Embers (`com.rcandrerc.cronicasyukmei`, instala ao lado), não toca no jogo nem no servidor.
Vive no ramo `claude/project-thread-a1ry13` (fora da main, como a pracinha).

## Jogo
- Matar monstros, subir até o nível 300, 6 mundos (Nv 1-50, 50-100, ... 250-300), cada um com acampamento,
  estrada até a arena do chefe, rio com pontes, lagos, ruínas, pedreira, florestas, 4 regiões com nível crescente.
- Masmorras (uma por mundo, 10 andares): salas com ondas, portas que abrem ao limpar, guardião no fim, prêmios.
- Equipamento em 8 encaixes, 6 raridades (Comum a Mítico) com atributos sorteados, aprimorar até +20 (chance cai
  depois do +5), reforjar atributos. Estilo pela arma: espada (corpo a corpo) ou cajado (magia), 6 habilidades cada (4 no botão, troca em Herói > Habilidades).
- Mochila, baú, forja (fundir, forjar, aprimorar, reforjar), bancada (chaves), alquimia (poções), loja.
- Coleta: mineração, corte e colheita, cada uma com nível próprio. Salva sozinho (user://save.json).

## Terras Livres (André 2026-12-16: "tipo Minecraft, sem ser em blocos")
- Ilha à parte (botão Construir no alto da tela, Portal dos Mundos > Terras Livres, ou Menu > Terras Livres) onde a Yukmei cava, ergue, aplaina, alisa e pinta
  o chão, põe blocos lisos de terra e de pedra (se emendam sozinhos) e constrói com peças que se encaixam: piso, fundação,
  paredes (madeira, enxaimel, pedra), porta que abre, janela, telhado de palha, empena, escada, pilar, viga, ponte de
  tábuas, arco de ponte de pedra, arco, mureta, corrimão, rampa e tocha.
- Modo sobrevivência (André 2026-12-16: "estilo o modo survival do Minecraft"): grade de 1 m (`terreno_liso.gd`
  `tirar_bloco`/`por_bloco`), barra de itens com espada, picareta, pá (Cavar, Aplainar, Suavizar, Caminho), machado,
  blocos de terra, pedra e areia e a peça escolhida; o que sai vai para a mochila das Terras e as peças custam material
  (`dados_livres.gd`). Monstros do primeiro mundo (`monstros_livres.gd`) no nível dela; XP vai para o save do jogo.
  Ferramentas feitas em código (`ferramentas3d.gd`); ícones tirados por `icones.gd` (rodar com tela) em `mundo_livre/icones/`.
- `mundo_livre/terreno_liso.gd`: campo de densidade de 1 m em pedaços de 16 m, malha lisa por "surface nets" montada em
  segundo plano; só os pedaços mexidos guardam números. `pecas.gd`: peças feitas em código e os pontos de encaixe.
  `terras_livres.gd`: câmera, ferramentas, salvar (`user://terras_livres.save`, à parte do save.json). `jogador.gd`: a
  Yukmei (heroi.gd) andando pela física do Godot. `tela.gd`: joystick, barra, janelas, mira e anel de quebrar (vários dedos).
- Desde a terceira rodada (André 2026-12-16: "queria que tudo continuasse igual como era o jogo e só adicionasse
  recursos"; "matar monstros e ao mesmo tempo mexer no terreno"; "a barrinha de 10 opções ficou perfeita") é um lugar
  do jogo: `jogo.ir_para("livre")` monta `mapa.montar_livre()` (terreno e peças no mapa, chão por raio para baixo e
  paredes por esfera na altura do peito em `_chao_livre`/`_limitar_livre`, ninhos dos monstros do primeiro mundo) e
  `mundo_livre/construcao.gd` soma a barra de 10 espaços (os toques passam pelo `hud.gd`, ids `cons_*`). Com ferramenta,
  bloco ou peça na mão o `jogo.atacar()` pergunta primeiro a `construcao.usar_mao()`; monstro perto na frente = golpe
  normal. Save `user://terras_livres.save` versão 3 (lê as anteriores; as peças antigas andam para o novo centro).
- Metas do construtor (`construcao.gd` METAS, contas no save), minério da pedra funda (sorteio fixo por bloco, só rocha
  natural: pôr e quebrar não rende) e 6 tesouros enterrados com brilho (`_tesouros`), prêmios na mochila e no ouro do jogo.
- Desde 2026-12-16 à tarde o jogo é só a ilha (André: "quero apagar o jogo todo e deixar a gente começando só nessa
  ilha, tipo Minecraft, sobrevivência"; remoção pedida por ele): título, Continuar e renascer vão para `ir_para("livre")`,
  o Menu não leva mais à vila nem a outros mundos e a ilha não tem portal. O código da vila, mundos, loja, masmorras e
  arena continua nos arquivos (e no histórico do git), só que nada leva até lá. Progressão por nível
  (`dados_livres.gd` NIVEL_PECA), estações (Baú, Bancada, Forja e Alquimia, modelos Quaternius da vila de antes;
  Forja e Alquimia abrem as janelas do jogo), botão de ação para árvore, arbusto e porta, queda da árvore com toco
  (tempos e sons do `queda_arvore.gd` do Age of Embers).
- Sobrevivência (2026-12-16 à noite): o minério da pedra sai de uma conta fixa por bloco (`construcao.minerio_de`),
  repetida no `terreno_liso.gdshader` para pintar as pintas na pedra antes de quebrar. Arbusto dá erva do jogo e às
  vezes semente; árvore dá Tora de Carvalho e às vezes muda (`_colheu`). Estações sem modelo montadas em código
  (`_modelo_estacao`): Fogueira (cura perto, janela `ui._j_fogueira` só com os pratos) e Canteiro (plantar, regar,
  colher). Muda cresce em tempo real e vira árvore salva em `plantadas`. Pesca na beira: `_agua_na_frente` e a pesca do
  jogo (`jogo._pescar_comecar` com `frente`). Metas guardadas pelo id (`meta_id`) para poder pôr metas novas no meio.
  Cama (`_deitar`/`_acordar`): pula a noite e `mapa.montar_livre` põe a entrada do lado dela. Chuva, noite, Lua de
  Sangue, espectros, hordas e monstro dourado valem também para `lugar == "livre"`.
  Cavernas (`terreno_liso._gerar_cavernas`): túneis por "minhoca" guardados como distância até a parede só perto deles
  (`caverna`, lido no `_d0`), sempre acima do mar e dentro do morro; árvore não nasce em cima (`oco_embaixo`). Forno
  (nível 5) abre a forja só com as barras (`ui._j_forno`).
- A ilha separada da primeira e da segunda rodada (`terras_livres.tscn`, `terras_livres.gd`, `tela.gd`, `jogador.gd`,
  `monstros_livres.gd`) ficou no repositório, mas o jogo não leva mais para ela.

## Arquivos
- `dados.gd` todos os números (mundos, monstros, itens, receitas, curvas); `estado.gd` o save e as contas;
  `mapa.gd` monta vila, mundos e masmorras (sem física: grade de alturas + círculos sólidos); `jogo.gd` o laço,
  combate, IA, coleta e saque; `hud.gd` o HUD desenhado; `ui.gd` as janelas; `heroi.gd` a Yukmei; `monstro.gd`.
- `anims/yukmei.res`: animações Mixamo das fontes passadas para o esqueleto dela (`prep_anims.gd`; os .fbx não vão
  para o repositório).
- Atualiza sozinho ao abrir (`boot.gd`, release `rpg-offline`): APK novo só quando muda o motor ou o boot.

## Recursos (todos livres para uso comercial, menos a Yukmei)
- Yukmei: VRoid Studio do André; o .vrm foi exportado com licença pessoal: reexportar com uso comercial antes de vender.
- Monstros (`modelos/monstros2`, desde 2026-12-07): Easy Enemy Pack e Animated Dinosaurs (Quaternius, CC0); Warrok, Maw e
  Pumpkinhulk (Mixamo, as mesmas malhas do jogo 3D) e o Golem de Magma do André (Tripo); animações Mixamo de monstro passadas
  pelo `prep_monstros.gd` para `anims/mx_*.res` (os .fbx ficam fora do repositório). Bichos da vila: Ultimate Monsters (Quaternius, CC0). Natureza: Stylized Nature MegaKit; objetos: Fantasy Props MegaKit;
  vila: Medieval Village MegaKit (Quaternius, CC0, já montados em `vilas.glb` do jogo). Masmorra e pepitas: KayKit (CC0).
  Cactos, palmeiras, pinheiros nevados, tocos e troncos: 150 LowPoly Nature Models (Quaternius, CC0, `modelos/natureza2`).
  Pontes, cercas e carroça: Medieval Village MegaKit (Quaternius, CC0, `modelos/aldeia`).
  Peixes que pulam nos rios: Lowpoly Animated Fish (Quaternius, CC0, `modelos/peixes`, do New-Game-Anime-fontes).
  Moinho de vento das Colinas do Moinho: TowerWindmill do Lowpoly Farm Buildings (Quaternius, CC0, `modelos/fazenda`, do New-Game-Anime-fontes).
  Demônio, Dragão Guerreiro e Colosso de Pedra: monstros do Tripo feitos pelo André (fontes, ramo claude/demonio-dragao-tripo, tripo/*/…-com-esqueleto.glb), no esqueleto Mixamo com as animações de monstro embutidas (`modelos/monstros2`).
- Moradores da vila (`modelos/npc`, desde 2026-12-07): Universal Base Characters + Modular Character Outfits Fantasy
  (Quaternius, CC0; texturas reduzidas para 1024/512). Só a cabeça e as mãos do corpo base ficam (`npc.gd`);
  animações Mixamo passadas pelo `prep_npc.gd` para `anims/npc.res`.
- Montante (`modelos/armas/Claymore.fbx`): Lowpoly Medieval Weapons (Quaternius, CC0).
- Adagas (`modelos/armas/Dagger.fbx`): Lowpoly Medieval Weapons (Quaternius, CC0).
- Cavalos (`modelos/montaria/Horse.fbx`): LowPoly Animated Animals (Quaternius, CC0); pose de montaria em `pose_montada.gd`.
- Pasto da vila (`modelos/animais/`: vaca, ovelha, porco, lhama): LowPoly Animated Animals (Quaternius, CC0).
- Texturas do chão: Poly Haven (CC0). Terras Livres (`mundo_livre/tex`): as versões pintadas da Poly Haven do jogo 3D (`client/public/assets/cenario/pintado`, CC0). Sons: Kenney (CC0). Som ambiente (`sons/amb_*`): OpenGameArt CC0, "Birds and Wind - Ambient" (Spring Spring) e o vento de "Icy Heights" (Écrivain); voz dos monstros (`sons/mon_*`): "80 CC0 creature SFX #2" (rubberduck, CC0); chuva (`sons/amb_chuva`): "Rain (loopable)" (Ylmir, CC0); trovão (`sons/amb_trovao`): "Rain (long) + thunder" (wuxiascrub, CC0); grilos (`sons/amb_grilos`): "Crickets Ambient Noise" (Wolfgang_, CC0); ver `sons/LICENCA-opengameart.txt`. Músicas: Pixabay (licença Pixabay; chefe: "Eye of the Storm", Forgotten Hero Records) e kiluaboy (CC0).
- Texturas dos efeitos das magias (texturas/fx): Kenney Particle Pack (CC0), do repositório New-Game-Anime-fontes (pacotes_cc0/kenney_particle-pack).
- Sons das habilidades (`sons/esp_*`, `q_*`, `faisca_*`, `acerto_*`, `explosao`, `pouso_forte`): os mesmos do jogo 3D
  (`godot-prototipo/sons`, CC0/Pixabay), créditos em `sons/LICENCAS-jogo3d.md`.
- Animações: Mixamo. Fonte: Alegreya Sans (OFL). Arma: espada e cajado do jogo (`equip2/armas3_r*.glb`).
- Ícones dos itens (`icones/`): os mesmos ícones pintados da mochila do jogo 3D (`godot-prototipo/icones/itens/`,
  próprios, ver a tabela de recursos do README do jogo); as variações de tier são tintas no código.
- Ícones das habilidades e botões (`icones/hab/*.svg`): os mesmos traços do jogo 3D (`godot-prototipo/icones/*.svg`, próprios).
- Pesca (cais do lago): sons `sons/pesca_*.ogg` e ícones dos peixes (`icones/lambari.png` etc.) são os do jogo 3D (próprios/CC0, ver README do jogo).
