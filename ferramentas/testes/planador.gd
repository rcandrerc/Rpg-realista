extends SceneTree
# Planador "Asas de Brasa" (protótipo, André 2026-12-21) no andar.gd, no mapa de verdade:
#  1) pulo duplo perto do chão: o pulo seguinte abre o planador, ele desce devagar e pousa logo (fecha sozinho);
#  2) na corrente de vento: sobe até o alto dela e não passa (o servidor recusa acima), saindo dela desce devagar
#     (PLANADOR.desce) sem gastar estamina;
#  3) pulo de novo fecha; dash fecha; montado não abre.
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/planador.gd   (CI: scripts-godot.yml)

const Andar = preload("res://andar.gd")
const DT := 1.0 / 30.0
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func _initialize() -> void:
	_rodar.call_deferred()

# chão, pulo, mortal e o pulo que abre o planador
func abrir(mov, p: Vector3) -> String:
	mov.por_em(p)
	var r1: String = mov.pular()
	mov.passo(0.15, 0.0, 0.0, false, true)
	var r2: String = mov.pular()
	mov.passo(0.1, 0.0, 0.0, false, true)
	var r3: String = mov.pular()
	return "%s %s %s" % [r1, r2, r3]

# o salão 1 da primeira dungeon
func mundo_dungeon_no(T) -> Dictionary:
	for D in T.dungeons:
		if D.has("nos") and D.nos.size() > 1:
			return D.nos[1]
	return {}

func _rodar() -> void:
	await process_frame
	var mundo: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	var T = load("res://terreno.gd").new(mundo)
	var P: Dictionary = mundo.planador
	var c: Dictionary = P.correntes[0]
	var mov = Andar.new(T, mundo)

	# 1) perto do chão
	var seq := abrir(mov, Vector3(float(c.x) + 15.0, 0.0, float(c.z)))
	ok(seq == "pulo mortal planador", "pulo, pulo duplo e o terceiro abre o planador (%s)" % seq)
	ok(mov.planando, "planando depois do pulo duplo")
	var t := 0.0
	while not mov.chao and t < 6.0:
		mov.passo(DT, 0.0, 0.0, false, true)
		t += DT
	ok(mov.chao and not mov.planando, "perto do chão pousa e fecha sozinho")
	ok(t < 4.0, "pousa logo quando abre baixo (%.1f s)" % t)

	# 2) na corrente de vento
	seq = abrir(mov, Vector3(float(c.x), 0.0, float(c.z)))
	ok(mov.planando, "abre dentro da corrente (%s)" % seq)
	var topo: float = mov.alto_da_corrente(c)
	var maior := -INF
	t = 0.0
	while t < 6.0:
		mov.passo(DT, 0.0, 0.0, false, true)
		maior = maxf(maior, mov.y)
		t += DT
	ok(maior <= topo + 0.01, "não passa do alto da corrente (%.2f, alto %.2f)" % [maior, topo])
	ok(maior > topo - 1.0, "sobe até o alto da corrente (%.2f de %.2f)" % [maior, topo])
	ok(mov.planando, "segue planando no alto")
	# sai da corrente para a frente (joystick para onde o corpo olha) e desce devagar
	var fx := sin(mov.ry)
	var fz := cos(mov.ry)
	t = 0.0
	while mov.corrente_em(mov.x, mov.z) != null and t < 10.0:
		mov.passo(DT, fx, fz, false, true)
		t += DT
	# joystick solto: plana reto e desce devagar
	for i in 30: # assenta a velocidade de descida
		mov.passo(DT, 0.0, 0.0, false, true)
	var y0: float = mov.y
	for i in 60:
		mov.passo(DT, 0.0, 0.0, false, true)
	var desce: float = (y0 - mov.y) / 2.0
	ok(absf(desce - float(P.desce)) < 0.25, "solto: desce %.2f m/s (PLANADOR.desce %.2f)" % [desce, float(P.desce)])
	ok(absf(mov.velocidade() - float(P.vel)) < 0.8, "solto: anda na velocidade do planador (%.1f m/s)" % mov.velocidade())
	mov.y += 30.0 # altura para mergulhar, subir o bico e virar sem pousar
	# joystick para a frente (André 21/12): bico abaixa, desce mais e anda mais rápido
	for i in 50:
		mov.passo(DT, fx, fz, false, true)
	y0 = mov.y
	for i in 20:
		mov.passo(DT, fx, fz, false, true)
	desce = (y0 - mov.y) / (20 * DT)
	ok(mov.arfagem > 0.9 and desce > float(P.desce) * 1.8 and mov.velocidade() > float(P.vel) * 1.4, "para a frente: mergulha (desce %.2f m/s, %.1f m/s, bico %.2f)" % [desce, mov.velocidade(), mov.arfagem])
	# para trás: bico sobe, perde velocidade e cai mais devagar
	var ry_tras: float = mov.ry
	for i in 150: # quase para trás (10° fora): só levanta o bico, nunca dá a volta (André 21/12)
		mov.passo(DT, -sin(ry_tras + 0.17), -cos(ry_tras + 0.17), false, true)
	y0 = mov.y
	for i in 20:
		mov.passo(DT, -sin(ry_tras + 0.17), -cos(ry_tras + 0.17), false, true)
	desce = (y0 - mov.y) / (20 * DT)
	ok(absf(wrapf(mov.ry - ry_tras, -PI, PI)) < 0.01, "para trás não vira (girou %.3f rad em 5,7 s)" % absf(wrapf(mov.ry - ry_tras, -PI, PI)))
	ok(mov.planando and mov.arfagem < -0.9 and desce < float(P.desce) * 0.7 and mov.velocidade() < float(P.vel) * 0.7, "para trás: devagar e cai devagar (desce %.2f m/s, %.1f m/s)" % [desce, mov.velocidade()])
	# para o lado: vira devagar, sem mexer no bico
	var ry0: float = mov.ry
	for i in 30:
		mov.passo(DT, sin(mov.ry + PI * 0.5), cos(mov.ry + PI * 0.5), false, true)
	var virou: float = absf(wrapf(mov.ry - ry0, -PI, PI))
	ok(virou > 0.25 and virou < float(P.curva) * 1.05 and absf(mov.arfagem) < 0.05, "para o lado: vira devagar (%.2f rad em 1 s, bico %.2f)" % [virou, mov.arfagem])

	# 2b) golpe no ar (André 23/12): o planador fecha, o herói cai do alto e o app avisa o servidor (pl) até pousar
	mov.y += 20.0
	mov.fechar_planador()
	ok(not mov.planando and mov.caindo_do_planador, "golpe no ar: fecha e marca a queda")
	t = 0.0
	while not mov.chao and t < 10.0:
		mov.passo(DT, 0.0, 0.0, false, true)
		t += DT
	ok(mov.chao and not mov.caindo_do_planador and t > 1.0, "cai até o chão e a marca some ao pousar (%.1f s)" % t)
	abrir(mov, Vector3(float(c.x) + 15.0, 0.0, float(c.z)))
	mov.y += 20.0
	# 3) pulo fecha, dash fecha, montado não abre
	ok(mov.pular() == "fecha_planador" and not mov.planando, "pulo de novo fecha")
	abrir(mov, Vector3(float(c.x) + 15.0, 0.0, float(c.z)))
	mov.dash(0.0, 1.0)
	ok(not mov.planando, "dash fecha")
	mov.montado = {"andar": 2.0, "trote": 4.0, "correr": 8.0}
	abrir(mov, Vector3(float(c.x) + 15.0, 0.0, float(c.z)))
	ok(not mov.planando, "montado não abre")
	mov.montado = {}
	# 4) pack nas costas e dungeon (André 26/12): não abre; pack no meio do voo fecha
	mov.com_pack = true
	abrir(mov, Vector3(float(c.x) + 15.0, 0.0, float(c.z)))
	ok(not mov.planando and mov.motivo_sem_montaria() != "", "com pack nas costas não abre")
	mov.com_pack = false
	abrir(mov, Vector3(float(c.x) + 15.0, 0.0, float(c.z)))
	mov.com_pack = true
	mov.passo(DT, 0.0, 0.0, false, true)
	ok(not mov.planando and mov.caindo_do_planador, "pack no meio do voo: fecha e cai")
	mov.com_pack = false
	var D: Dictionary = mundo_dungeon_no(T)
	ok(not D.is_empty(), "achou um salão de dungeon")
	if not D.is_empty():
		mov.por_em(Vector3(float(D.x), float(D.y), float(D.z)), true)
		ok(mov.na_dungeon(mov.x, mov.z, mov.y), "o herói está dentro da dungeon")
		mov.pular()
		mov.passo(0.15, 0.0, 0.0, false, true)
		mov.pular()
		mov.passo(0.1, 0.0, 0.0, false, true)
		var r: String = mov.pular()
		ok(r != "planador" and not mov.planando, "na dungeon o terceiro pulo não abre o planador")

	print("PLANADOR ", "ok" if falhas == 0 else "%d falhas" % falhas)
	quit(1 if falhas > 0 else 0)
