# Lobo vermelho (montaria, André 2026-12-09)

O lobo de lava que o André fez no Tripo (pracinha do teste do Tripo) virou a montaria do Age of Embers. Ele só corre,
não luta. O lobo cinza continua como bicho de caça e fica de reserva no `montaria.gd` (`lobo_cinza`).

- `assar_lobo.gd`: faz `godot-prototipo/montarias3d/lobo_vermelho.glb` a partir do `lobo.glb` do teste do Tripo
  (`ferramentas/teste-tripo/lobo.glb` nos ramos do teste; original nas fontes em `tripo/lobo-de-lava/`) e do lobo do
  jogo (`modelos/lobo.glb` do ramo `modelos-prontos`). Cada pedaço do vermelho aponta para onde aponta o pedaço igual
  do cinza, quadro a quadro: corpo baixo e esticado no galope, costas que encolhem e esticam, cabeça baixa, rabo para
  trás. Parada própria, em pé, respirando. Texturas em 1K, imagens em JPEG (2 MB).
  Uso: numa pasta com `project.godot`, `jogo.glb` e `tripo.glb`: `godot --headless --path . -s assar_lobo.gd -- saida.glb`.
- 2026-12-09, segunda versão (André: "corrida muito zoada, patas de trás envergadas, as da frente parecem quebradas";
  a parada ficou boa): andar (trote) e corrida (galope rotatório de lobo) são feitos aqui (`_marcha`), com o caminho de
  cada pé no chão e no ar e IK de duas juntas (joelho para a frente, cotovelo para trás, mão enrola só no ar). A cópia
  do cinza (`_assar`) ficou para comparar. Desenhadas para ~2,5 e ~7,9 m/s (trote mais lento a pedido do André) sem a pata deslizar (`PASSO_VERMELHO`).
- Rosto mais vivo: a lava e os olhos respiram parados e acendem na corrida (`_brilho` no `montaria.gd`).
- `video_lobo.gd` e `video_montado.gd`: vídeos de lado no PC (xvfb, `--rendering-driver opengl3 --fixed-fps 30`),
  rodados dentro da pasta do teste do Tripo (o montado usa a Ruiva do `ruiva.vrm` do client e cópias do
  `montaria.gd`/`cavalgar.gd`).
- 2026-12-09 03:10, terceira versão (André: "o corpo tem que mexer como se estivesse pulando, está retão, durão, só as
  patas pulando"): no galope o corpo sobe no voo e desce no apoio, balança como cavalinho (frente sobe quando as de trás
  empurram, traseiro sobe quando as da frente pousam) e a coluna dobra o dobro.
