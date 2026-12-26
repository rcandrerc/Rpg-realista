extends SceneTree
# Foto do botão "IA do Keingeam" em Configurações (André 2026-12-24; só na conta dele). Jogo de verdade, sem servidor (a
# resposta do servidor é de mentira).
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/ia-keingeam-foto.gd
const FALSO := """extends Node
var P
var hud
var voz = null
var musica = null
var grafico = null
var online = null
var volta = null
var bloqueado := false
var chat = null
var construcao = null
var menu = null
var menu_topo
var arena_pvp = null
var criador = null
var vibracao := true
func on(): return true
func rede(a, b = null): print("REDE ", a, " ", b)
func aviso(_t = ""): pass
func ver_rotulo(): pass
func vibrar(_n): pass
"""
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	var sc := GDScript.new()
	sc.source_code = FALSO
	sc.reload()
	var m = Node.new()
	m.set_script(sc)
	root.add_child(m)
	m.hud = m
	m.P = load("res://progresso.gd").new()
	m.P.ver_clas = true
	var topo = load("res://menu_topo.gd").new(m)
	root.add_child(topo)
	for i in 5:
		await process_frame
	topo.set_process(false) # sem o jogo de verdade, só a janela
	for caso in [["desligada", {"on": false, "chave": true, "resta": 750, "total": 750}], ["ligada", {"on": true, "chave": true, "resta": 612, "total": 750}], ["acabou", {"on": true, "chave": true, "resta": 0, "total": 750}], ["fora", {"on": false, "chave": true, "resta": 750, "total": 750, "online": false, "chamado": 0}], ["chamado", {"on": false, "chave": true, "resta": 750, "total": 750, "online": true, "chamado": 118}]]:
		m.P.kein_ia = caso[1]
		topo.abrir("config") if not topo.janela.visible else topo.ia_mudou()
		for i in 12:
			await process_frame
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png(saida + "/ia-keingeam-" + caso[0] + ".png")
	quit()
