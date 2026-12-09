// Travar direção (André 2026-12-08: "um cadeadinho que eu travasse em linha reta; se eu mexesse o joystick, destravava").
// Confere no código do jogo: o botão existe, o joystick destrava na hora (toque novo ou arrastar o dedo), soltar o dedo
// não destrava, a direção fica presa no mundo (girar a câmera não entorta) e vale a pé e de veículo.
// Fotos no jogo: ferramentas/travar-direcao-foto.gd
import { readFileSync } from 'node:fs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const raiz = new URL('../../', import.meta.url).pathname;
const hud = readFileSync(raiz + 'godot-prototipo/hud.gd', 'utf8');
const main = readFileSync(raiz + 'godot-prototipo/main.gd', 'utf8');
const pc = readFileSync(raiz + 'ferramentas/pc/controles_pc.gd', 'utf8');
ok(!/_botao\("travar"/.test(hud), 'cadeado fora da fileira de baixo (André: botão demais)');
ok(/if not trava and pra_cima and -d\.y >= TRAVA_PEGA:\n\t+return/.test(hud) && /_trava_seg >= TRAVA_SEGURAR:\n\t+_trava_seg = 0\.0\n\t+apertou\.emit\("travar"\)/.test(hud), 'segurar o dedo no cadeado por TRAVA_SEGURAR trava (não trava na hora)');
ok(/const TRAVA_SEGURAR := 1\.5/.test(hud) && /draw_arc\(p, r \+ 5\.0/.test(hud), 'anel de progresso de 1,5 s em volta do cadeado');
ok(/_desenhar_cadeado\(_joy_ctl\)/.test(hud), 'cadeado desenhado em cima do joystick');
ok(/const ACOES_PERTO := \["falar", "coletar", "pescar", "veiculo"/.test(hud) && /_acoes_pos\.has\(b\.acao\)/.test(hud), 'botões de ação de perto numa fileira embaixo do herói');
ok(/for bt in \["pular", "dash", "rolar", "disparada"\]:\n\t\thud\.mostrar_botao\(bt, a_pe\)/.test(main), 'no veículo somem pular, dash, rolar e disparada');
ok(/destravar\(\) # tocou no joystick[^\n]*\n\t+_toques\[ev\.index\] = "joy"/.test(hud), 'toque novo no joystick destrava');
ok(/if trava and ev\.index == _trava_dedo:[\s\S]{0,200}destravar\(\)/.test(hud), 'arrastar o dedo que segurava destrava');
ok(/if ev\.index == _trava_dedo:\n\t+_trava_dedo = -1[^\n]*\n\t+elif not trava:\n\t+mover = Vector2\.ZERO/.test(hud), 'soltar o dedo não destrava');
ok(/if qual == "travar":[^\n]*\n\t+alternar_trava\(\)/.test(main), 'apertar o cadeado liga e desliga');
ok(/func atualizar_heroi\(dt: float\) -> void:\n\tpasso_trava\(\)/.test(main), 'trava aplicada todo quadro antes de andar');
ok(/Vector3\(sin\(_trava_ang\), 0\.0, cos\(_trava_ang\)\)\.rotated\(Vector3\.UP, -cam\.yaw\)/.test(main), 'direção presa no mundo, não na câmera');
ok(/if h\.morto > 0\.0 or \(hud\.bloqueado and not so_mapa\) or veic != _trava_veic or mov\.veiculo\.has\("auto"\)/.test(main), 'destrava ao morrer, abrir menu, subir/descer do veículo e atracar');
ok(/hud\.destravar\(\)/.test(pc), 'no PC, apertar tecla de andar destrava');
// André 2026-12-09: abrir e fechar o mapa mantém o cadeado (pausa enquanto aberto, volta a andar ao fechar)
ok(/if not \(minimapa and minimapa\.aberto\):[^\n]*\n\t+destravar\(\) # menu abriu/.test(hud), 'abrir o mapa não solta o cadeado (soltar_tudo)');
ok(/var so_mapa: bool = hud\.bloqueado and minimapa\.aberto and not menu\.aberto\(\)/.test(main) && !/hud\.mover = Vector2\.ZERO\n\t+elif/.test(main), 'mapa aberto: cadeado fica e o herói segue andando');
