extends SceneTree
# Primeira abertura da aba Clã depois de entrar (André 2026-12-25, Poco: 300-450 ms). online.gd _soltar_capa chama
# menu.preparar_cla com a capa ainda na tela. Usa o atualizar/abrir/fechar de verdade e confere:
# (1) sem o clã ainda, não faz nada e pode tentar de novo; (2) com o clã, monta uma vez, fecha e não muda a aba de abrir;
# (3) abrir na aba Personagem esconde os blocos e ir para o Clã usa os mesmos; (4) o clã de exemplo do aquecimento
# (aquecer_passo) não deixa bloco para trás; (5) o clã que chega do servidor no meio do aquecimento não é perdido;
# (6) os corpos dos recrutas para o primeiro "Ver menu" (preparar_corpo).
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/menu_cla_primeira.gd   (CI: scripts-godot.yml)
const FALSO := """extends Node
var P
var menu
var hud
var tempo := 0.0
var teste := false
var online = null
var heroi = null
var chat = null
var lentidao = null
var tela_unica = null
var construcao = null
var trabalho = null
var bloqueado := false
var nome := 'Yukmei'
var visual := 'ruiva'
var aparencia := {}
var h := {'modo': 'Espada', 'vida': 100.0, 'vidaMax': 100.0, 'mana': 50.0, 'manaMax': 50.0}
func modelo(_a = null, _b = null):
	var n := Node3D.new()
	add_child(n)
	return n
func on(): return true
func rede(_a, _b = null): pass
func aviso(_t = ''): pass
func perto_da_loja(): return false
"""
var m
var falhas := 0
func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func blocos() -> Array:
	return m.menu.conteudo.get_children().filter(func(c): return c.has_meta("cla_chave"))

func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	var sc := GDScript.new()
	sc.source_code = FALSO
	sc.reload()
	m = Node.new()
	m.set_script(sc)
	root.add_child(m)
	m.hud = m
	m.P = load("res://progresso.gd").new()
	m.menu = load("res://menu.gd").new(m)
	m.add_child(m.menu)
	for i in 5:
		await process_frame
	m.P.cla = {}
	ok(not m.menu.preparar_cla() and blocos().is_empty(), "sem o clã ainda: não monta")
	var st := {"hp": 300, "hpM": 400, "mp": 50, "mpM": 80, "vg": 60, "vgM": 100, "morto": 0}
	var ms := []
	for k in 4:
		ms.append({"id": "r%d" % k, "nome": "Recruta %d" % k, "tier": "Soldado", "nv": 30 + k, "sem": 120, "on": 1, "fn": {"k": "livre"}}.merged(st))
	m.P.cla = {"n": "Brasa Viva", "cofre": 2400, "semana": 600, "prox": 3600000, "max": 6, "nv": 3, "eu": {"nome": "Yukmei", "nv": 42}.merged(st),
		"m": ms, "funcoes": [{"id": "livre", "nome": "Livre"}], "recursos": [], "tiers": [], "log": [{"txt": "Exemplo", "v": 10}], "dep": [100, 1000], "clas": []}
	var t0 := Time.get_ticks_usec()
	ok(m.menu.preparar_cla(), "com o clã: monta atrás da capa")
	var t_prep := Time.get_ticks_usec() - t0
	var prontos := blocos()
	ok(prontos.size() >= 10 and not m.menu.aberto() and m.menu.aba == "status", "%d blocos prontos, menu fechado, aba de abrir igual" % prontos.size())
	ok(not m.menu.preparar_cla(), "só uma vez")
	for i in 3:
		await process_frame
	m.menu.abrir("status")
	ok(blocos().size() == prontos.size() and blocos().all(func(c): return not c.visible), "Personagem aberto: blocos escondidos")
	await process_frame
	m.menu.aba = "cla"
	t0 = Time.get_ticks_usec()
	m.menu.atualizar()
	var t_abre := Time.get_ticks_usec() - t0
	var agora := blocos()
	var iguais := agora.filter(func(c): return c in prontos and c.visible).size()
	ok(iguais == prontos.size() and agora.size() == prontos.size(), "primeira abertura usa os blocos prontos (%d de %d)" % [iguais, prontos.size()])
	print("MENU_CLA_PRIMEIRA preparar %.1f ms, abrir %.1f ms" % [t_prep / 1000.0, t_abre / 1000.0])
	m.menu.fechar()
	# o fim do aquecimento larga os blocos do clã de exemplo
	var meu: Dictionary = m.P.cla
	m.menu._aquecendo = true
	m.menu._mostrar_raiz()
	m.menu.aquecer_passo(1)
	ok(blocos().size() > 10, "aquecimento: clã de exemplo montado")
	m.menu.aquecer_passo(2)
	m.menu.aquecer_fim()
	ok(blocos().is_empty() and not m.menu.aberto(), "aquecimento: nenhum bloco de exemplo guardado (%d)" % blocos().size())
	ok(is_same(m.P.cla, meu), "aquecimento: o clã de antes volta")
	# o clã de verdade chega do servidor no meio do aquecimento (Poco 25/12, app 6094): ele fica, e a aba é montada com ele
	for quando in [0, 1, 2]:
		m.P.cla = {}
		m.menu._cla_preparada = false
		m.menu._aquecendo = true
		m.menu._mostrar_raiz()
		for passo in 3:
			if passo > 0:
				m.menu.aquecer_passo(passo)
			if passo == quando:
				m.P.cla = meu
		m.menu.aquecer_fim()
		ok(is_same(m.P.cla, meu) and m.menu.preparar_cla() and blocos().size() == prontos.size(), "clã chegou depois do passo %d: fica e a aba é montada" % quando)
		m.menu._cla_largar()
	# (6) os corpos dos recrutas para o "Ver menu" (evento claCorpos): um por chamada, jogados fora, resposta ruim não quebra
	ok(not m.menu.preparar_corpo(), "sem a resposta do servidor: a capa não espera")
	m.menu.corpos_do_servidor({"l": [{"visual": "ruiva", "aparencia": {}, "prog": {"equip": {}}}, null, {"visual": "ruiva"}, {"visual": "ruiva", "prog": {}}]})
	var filhos: int = m.get_child_count()
	ok(m.menu.preparar_corpo() and m.menu.preparar_corpo() and not m.menu.preparar_corpo(), "corpos: um por quadro, só os que têm ficha")
	await process_frame
	await process_frame
	ok(m.get_child_count() == filhos, "corpos: nenhum fica na cena")
	m.menu.corpos_do_servidor({"l": [{"prog": {}}]})
	m.menu._corpos_gasto = m.menu.CORPOS_MS
	ok(not m.menu.preparar_corpo(), "corpos: passou do tempo, a capa sai")
	print("MENU_CLA_PRIMEIRA falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)
