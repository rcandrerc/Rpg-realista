extends SceneTree
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/seguir_godot.gd
# Teste do Seguir (André 2026-12-09) com um main de mentira: segue, câmera não solta, joystick/combate soltam, custo zero parado.
class Hud:
	var mover := Vector2.ZERO
	var avisos: Array = []
	func aviso(t): avisos.append(t)
class Rota:
	const OLHA := 2.4
	var ativo := false
	var idas := 0
	func planejar(p): return PackedVector2Array([p])
	func bloqueio(_r): return ""
	func ir(_r, _a, _o, _v): ativo = true; idas += 1
	func parar(_a := ""): ativo = false
class Mov:
	var veiculo := {}
class H:
	var morto := 0.0
class Online:
	var outros := {}
class M:
	var hud = Hud.new()
	var rota = Rota.new()
	var mov = Mov.new()
	var h = H.new()
	var online = Online.new()
	var heroi := Node3D.new()
	func rede(_a, _b): pass
var falhou := false
func ok(c, t):
	print(("ok " if c else "FALHOU ") + t)
	if not c: falhou = true
func _initialize():
	var m := M.new()
	var bot := Node3D.new()
	bot.position = Vector3(20, 0, 0)
	m.online.outros["b1"] = {"no": bot, "nome": "Kira"}
	var S = load("res://seguir.gd").new(m)
	root.add_child(S)
	await process_frame
	ok(not S.is_processing(), "parado: nó desligado")
	S.comecar("b1", "Kira", false)
	ok(S.ativo() and S.is_processing(), "começou a seguir")
	for i in 5: S._process(0.5)
	ok(m.rota.ativo and m.rota.idas >= 1, "vai pela rota atrás dele")
	bot.position = Vector3(40, 0, 10)
	for i in 5: S._process(0.5)
	ok(m.rota.idas >= 2, "replaneja quando ele anda")
	m.heroi.position = Vector3(39, 0, 8)
	S._process(0.5)
	ok(not m.rota.ativo and S.ativo(), "chegou perto: para e segue seguindo")
	m.hud.mover = Vector2(0.5, 0)
	S._process(0.1)
	ok(not S.ativo() and not S.is_processing(), "joystick solta e desliga o nó")
	m.hud.mover = Vector2.ZERO
	S.comecar("b1", "Kira", false)
	S.combate()
	ok(not S.ativo() and str(m.hud.avisos[-1]).begins_with("Em combate"), "combate solta")
	S.comecar("b1", "Kira", false)
	m.mov.veiculo = {"k": "barquinho"}
	m.heroi.position = Vector3(0, 0, 0)
	S._process(0.5)
	ok(S.direto and S.direcao_auto().length() > 0.9, "de barquinho vai reto")
	m.online.outros.erase("b1")
	S._process(0.1)
	ok(not S.ativo(), "ele sumiu: para")
	quit(1 if falhou else 0)
