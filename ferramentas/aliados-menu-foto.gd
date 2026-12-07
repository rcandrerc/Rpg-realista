extends SceneTree
# Fotos da aba Aliados com as duas partes, Missões e Clãs (André 2026-12-07). Sem servidor: lista de exemplo.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/aliados-menu-foto.gd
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
var hud
var missao_ativa = null
var tempo := 0.0
var teste := false
var online = null
var heroi = null
func on(): return true
func rede(_a, _b = null): pass
func aviso(_t = ""): pass
"""
const DEG := [["Neutro", 0, 0], ["Conhecido", 100, 3600], ["Amigo", 300, 7200], ["Aliado", 600, 10800], ["Irmão de armas", 900, 18000]]
func cla(id: String, n: String, nv: int, r: int, i: int, prox, semana: int, sobra: int, missao: Dictionary) -> Dictionary:
	return {"id": id, "n": n, "lider": "x", "nvCla": nv, "r": r, "nivel": DEG[i][0], "i": i, "prox": prox, "semana": semana, "sobra": sobra, "noTime": false, "missao": missao, "deg": DEG}
func _initialize() -> void:
	root.size = Vector2i(720, 1400)
	var fundo := ColorRect.new()
	fundo.color = Color(0.12, 0.13, 0.11)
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
	await esperar(10)
	m.menu.aliados = [
		cla("chama", "Guarda da Chama", 3, 345, 2, 600, 7200, 5400, {"tipo": "escolta", "txt": "Escolta: acompanhar a caravana de pack do líder até o mercador e defender o carrinho", "ativa": true, "n": 0, "meta": 1, "sobra": 2400, "x": 0, "z": 0, "ganha": 45}),
		cla("chama2", "Filhos da Forja", 2, 130, 1, 300, 3600, 3600, {"tipo": "cacada", "txt": "Caçada: matar 20 lobos na Clareira dos Lobos junto com o líder", "ativa": false, "feito": "ok", "ganha": 30}),
		cla("chama3", "Brasas Rubras", 1, 40, 0, 100, 0, 0, {"tipo": "dungeon", "txt": "Dungeon: vencer a Toca dos Velados junto com o líder", "ativa": false, "feito": "", "ganha": 60}),
		cla("chama4", "Asas da Fênix", 1, 0, 0, 100, 0, 0, {"tipo": "cacada", "txt": "Caçada: matar 20 imps na Clareira dos Imps junto com o líder", "ativa": false, "feito": "falhou", "ganha": 30})]
	m.menu.aliados_t = Time.get_ticks_msec()
	var jan := PanelContainer.new()
	jan.add_theme_stylebox_override("panel", load("res://menu.gd").caixa(Color(0.075, 0.065, 0.055, 0.97), Color(0.6, 0.48, 0.27), 2, 10, 14))
	jan.position = Vector2(20, 20)
	jan.custom_minimum_size = Vector2(680, 0)
	var cv := CanvasLayer.new()
	cv.layer = 30
	root.add_child(cv)
	cv.add_child(jan)
	for parte in ["missoes", "clas"]:
		for ch in jan.get_children():
			jan.remove_child(ch)
			ch.queue_free()
		var vb := VBoxContainer.new()
		vb.add_theme_constant_override("separation", 8)
		jan.add_child(vb)
		jan.size = Vector2(680, 0)
		m.menu.conteudo = vb
		m.menu.aliados_parte = parte
		m.menu.montar_aliados()
		await esperar(15)
		await foto("aliados-" + parte)
	quit()
