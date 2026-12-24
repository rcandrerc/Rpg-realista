extends SceneTree
# Abertura lisa (André 2026-12-24: "tá bem bonita, mas tá dando umas travadinhas ainda"): atrás da animação o jogo montava
# ~2100 peças da entrada e rodava inteiro. Com a tela de login de verdade (online.gd) e um
# jogo de mentira que monta peças por quadro (o CI não tem os modelos do jogo inteiro) confere:
# (1) do começo da animação ao fim nada é montado, o jogo fica parado e o mundo não é desenhado;
# (2) a música e a conexão seguem andando;
# (3) com o painel na tela tudo volta: jogo rodando, mundo desenhado, fila andando;
# (4) tocar em Entrar com o painel ainda aparecendo solta na hora, e a tela saindo da árvore nunca deixa o jogo preso.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/abertura_lisa.gd   (CI: scripts-godot.yml)
const LIMITE_MS := 60000
var falhas := 0

func criar_npc() -> void: # os moradores: fila de verdade os reconhece pelo nome (main.gd npc_na_fila)
	pass

func criar_vaga() -> void:
	pass

class Jogo extends Node: # o mínimo do main.gd que a tela de login usa; monta 2 peças por quadro
	var _a_criar: Array = []
	var hud := Node.new()
	var musica := Musica.new()
	var sons = null
	var lentidao = null
	var aquecer = null
	var tela_unica = null
	var menu_topo = null
	func _init() -> void:
		add_child(hud)
		add_child(musica)
	func _process(_dt: float) -> void:
		for i in mini(2, _a_criar.size()):
			_a_criar.pop_front().call()
	func npc_na_fila() -> bool:
		return not _a_criar.is_empty() and str(_a_criar[0].get_method()) == "criar_npc"
	func npcs_por_ultimo() -> void:
		pass

class Musica extends Node:
	func _init() -> void:
		process_mode = Node.PROCESS_MODE_ALWAYS
	func calar(_sim: bool) -> void:
		pass

class Tela extends "res://online.gd": # sem servidor: só monta a tela e abre o login
	func _ready() -> void:
		rede = load("res://rede.gd").new()
		add_child(rede)
		rede.set_process(false)
		montar_tela()
		cobrir("Conectando…")
		mostrar_login()
	func _process(_dt: float) -> void:
		pass

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func _initialize() -> void:
	_rodar.call_deferred()

func _fim() -> void:
	print("ABERTURA_LISA ", "ok" if falhas == 0 else "%d falha(s)" % falhas)
	quit(1 if falhas > 0 else 0)

func _rodar() -> void:
	var m := Jogo.new()
	for i in 30:
		m._a_criar.append(criar_npc)
	for i in 3000:
		m._a_criar.append(criar_vaga)
	root.add_child(m)
	var on := Tela.new(m)
	m.add_child(on)
	var a = on.abertura
	while not a._comecou and Time.get_ticks_msec() < LIMITE_MS:
		await process_frame
	await process_frame
	var fila: int = m._a_criar.size()
	var quadros := 0
	var parado := true
	var sem_mundo := true
	while not a.acabou and Time.get_ticks_msec() < LIMITE_MS:
		parado = parado and paused
		sem_mundo = sem_mundo and root.disable_3d
		quadros += 1
		await process_frame
	ok(a.acabou, "a animação chega ao fim com o jogo parado (%d quadros)" % quadros)
	ok(not m.npc_na_fila(), "moradores montados antes da animação")
	ok(fila > 0 and m._a_criar.size() == fila, "nada é montado durante a animação (fila %d -> %d)" % [fila, m._a_criar.size()])
	ok(parado, "jogo parado do começo ao fim da animação")
	ok(sem_mundo, "mundo escondido não é desenhado")
	ok(on.rede.can_process() and m.musica.can_process(), "conexão e música seguem andando")
	ok(on.painel.can_process(), "botões do painel respondem enquanto ele aparece")
	ok(a.medida.ab_quadros >= quadros - 2 and a.medida.ab_quadros > 0, "medida da animação para o registro da entrada: %s" % a.medida)
	var t0 := Time.get_ticks_msec()
	while paused and Time.get_ticks_msec() - t0 < 5000:
		await process_frame
	ok(not paused and not root.disable_3d, "painel na tela: jogo e mundo de volta")
	ok(is_equal_approx(on.painel.modulate.a, 1.0), "painel inteiro na tela")
	for i in 3:
		await process_frame
	ok(m._a_criar.size() < fila, "a fila da entrada volta a andar (%d)" % m._a_criar.size())
	# tocou em Entrar com o painel ainda aparecendo
	a.acabou = false
	on._segurar_jogo(true)
	ok(paused, "segura de novo")
	a.acabou = true
	on.cobrir("Entrando…")
	ok(not paused and not root.disable_3d, "Entrar solta o jogo na hora")
	# a capa saiu, ou a tela saiu da árvore
	a.acabou = false
	on._segurar_jogo(true)
	on._abertura_comecou()
	on.capa.visible = false
	ok(not paused and not root.disable_3d, "capa fora: jogo solto")
	on.capa.visible = true
	on._segurar_jogo(true)
	on._abertura_comecou()
	ok(paused and root.disable_3d, "segura com a capa de volta")
	on.get_parent().remove_child(on)
	ok(not paused and not root.disable_3d, "tela fora da árvore: jogo solto")
	on.free()
	_fim()
