extends SceneTree
# Foto da moral do dia no cartão do líder bot e dos membros antigos (André 2026-12-02: "os líderes também vão ter moral").
# Sem servidor: clãs de exemplo.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/moral-lider-cla-foto.gd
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
var tempo := 0.0
var teste := false
var online = null
var heroi = null
var visual := "ruiva"
func modelo(_v):
	var pai := Node3D.new()
	var n := Node3D.new()
	pai.add_child(n)
	return n
func on(): return true
func rede(_a, _b = null): pass
func aviso(_t = ""): pass
"""
func _initialize() -> void:
	DisplayServer.window_set_size(Vector2i(720, 1280))
	root.size = Vector2i(720, 1280)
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
	await esperar(5)
	var jan := PanelContainer.new()
	jan.add_theme_stylebox_override("panel", load("res://menu.gd").caixa(Color(0.075, 0.065, 0.055, 0.97), Color(0.6, 0.48, 0.27), 2, 10, 14))
	jan.position = Vector2(20, 20)
	jan.custom_minimum_size = Vector2(680, 0)
	var cv := CanvasLayer.new()
	cv.layer = 30
	root.add_child(cv)
	cv.add_child(jan)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 6)
	jan.add_child(vb)
	m.menu.conteudo = vb
	var R = load("res://progresso.gd").new()
	R.prog["nivel"] = 64
	R.prog["ouro"] = 18250
	R.cla = {"n": "Guarda da Chama", "nv": 5, "max": 5, "cofre": 0, "semana": 2400, "prox": 190000000, "perto": false, "bot": 1,
		"eu": {"id": "dario", "dia": 1, "ml": 41, "re": 41, "seta": "baixo", "cor": "#e0b040", "tr": -30, "nome": "Dario", "nv": 64, "hp": 2100, "hpM": 2400, "mp": 300, "mpM": 420, "vg": 80, "vgM": 164, "morto": 0},
		"sobe": {"nv": 6, "lider": 55, "ouro": 20000, "itens": [{"k": "barra_ferro", "nome": "Barra de ferro", "n": 80, "tem": 40}, {"k": "lenha", "nome": "Lenha", "n": 300, "tem": 120}]},
		"m": [
			{"id": "cecilia", "dia": 1, "ml": 88, "re": 88, "seta": "baixo", "cor": "#9ad86a", "tr": -15, "nome": "Cecília", "tier": "Membro", "nv": 58, "sem": 0, "on": 1, "fn": {"k": "grind"}, "hp": 1700, "hpM": 1900, "mp": 200, "mpM": 260, "vg": 60, "vgM": 158, "morto": 0, "fz": "Caçando"},
			{"id": "lia", "nome": "Lia Brasa", "tier": "Membro", "nv": 55, "sem": 0, "on": 1, "fn": {"k": "recurso", "r": "ferro"}, "hp": 1500, "hpM": 1500, "mp": 180, "mpM": 240, "vg": 30, "vgM": 155, "morto": 0, "fz": "Minerando ferro"},
			{"id": "rn1", "dia": 1, "ml": 12, "re": 12, "seta": "lado", "cor": "#d05040", "tr": 0, "nome": "Tomás Brasa", "tier": "Veterano", "nv": 49, "sem": 700, "on": 1, "fn": {"k": "livre"}, "hp": 900, "hpM": 1300, "mp": 100, "mpM": 200, "vg": 10, "vgM": 149, "morto": 0, "fz": "Descansando"},
			{"id": "rn2", "nome": "Íris Fogo", "tier": "Recruta", "nv": 47, "sem": 500, "on": 0, "fn": {"k": "grind"}}],
		"bauCla": {"barra_ferro": 40, "lenha": 120, "pedra": 80}, "plantas": [], "arvores": [], "veic": {"carrinho": 0, "mercante": 0},
		"funcoes": [{"id": "livre", "nome": "Livre"}, {"id": "grind", "nome": "Grind"}, {"id": "recurso", "nome": "Farmar recurso"}], "recursos": [{"k": "ferro", "nome": "Ferro"}],
		"tiers": [], "rec": {}, "log": [], "dep": [100, 1000], "clas": [], "base": {"nv": 3, "x": 410, "z": -220, "tem": "Muro", "taxa": 500, "centro": 14, "raio": 34, "prox": 300000000, "atraso": 0, "lotes": []}, "jantar": null, "baseNiveis": []}
	m.menu.P_rec = R
	m.menu.ver_rec = {"id": "dario", "nome": "Dario", "de": "cla", "mundo": true, "cla": true}
	m.menu.montar_cla()
	await esperar(15)
	await foto("dario-cla-moral")
	quit()
