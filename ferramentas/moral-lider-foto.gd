extends SceneTree
# Foto do perfil de um líder bot com a moral do dia (André 2026-12-02: "quando eu clico lá em Dário... não aparece moral
# nenhuma"). Sem servidor: os perfis vêm de FOTO_PERFIS (JSON gerado pelo shared/simulacao.js perfilVer).
# Uso: FOTO_SAIDA=/pasta FOTO_PERFIS=/arq.json xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/moral-lider-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
const FALSO := """extends Node
var P
var menu
var troca
var hud
var visual := "cabelo_m"
var tempo := 0.0
var teste := false
var online = null
var chat = null
var h := {"modo": "Espada", "vida": 100.0, "mana": 50.0}
func rede(_a, _b = null): pass
var bloqueado := false
func on(): return true
func aviso(_t = ""): pass
func nova_arma(_k): return Node3D.new()
func modelo(_v):
	var pai := Node3D.new()
	var n := Node3D.new()
	pai.add_child(n)
	return n
"""
func _initialize() -> void:
	root.size = Vector2i(720, 1280)
	var fundo := ColorRect.new()
	fundo.color = Color(0.22, 0.3, 0.2)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(fundo)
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
	m.troca = load("res://troca.gd").new(m)
	m.add_child(m.troca)
	await esperar(10)
	var perfis = JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("FOTO_PERFIS")))
	for id in ["dario", "kael"]:
		var p: Dictionary = perfis[id]
		m.troca.mostrar_equip({"nome": p.nome, "nivel": p.nivel, "equip": p.equip, "perfil": p.perfil})
		await esperar(12)
		await foto("perfil-" + id)
	quit()
