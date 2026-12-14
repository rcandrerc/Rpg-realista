extends SceneTree
# Foto do cofre do clã SÓ no Baú do Clã (André 2026-12-14): menu do clã só com o saldo + janela do Baú do Clã com Depositar/Sacar. Uso: como ver-cla-dentro-foto.gd
# Foto do clã bot por dentro (André 2026-12-02): tocar no clã no Ver clãs entra nele; a tela do clã (aba Clã do líder) com
# "Sair do clã", o menu de um membro com "Voltar ao clã" e a faixa do Ver com "Voltar ao clã". Sem servidor.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 --resolution 720x1500 -s ../ferramentas/ver-cla-dentro-foto.gd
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
var sons = null
var lentidao = null
var mundo = {}
var base_cla = null
func on(): return true
func rede(_a, _b = null): pass
func aviso(_t = ""): pass
func tocar(_a, _b = 0.0): pass
"""
func _initialize() -> void:
	DisplayServer.window_set_size(Vector2i(720, 900))
	root.size = Vector2i(720, 900)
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
	m.sons = m
	m.P = load("res://progresso.gd").new()
	m.menu = load("res://menu.gd").new(m)
	m.add_child(m.menu)
	await esperar(10)
	m.P.prog["nivel"] = 40
	m.P.prog["ouro"] = 3450
	m.P.cla = {"n": "Brasil", "nv": 4, "max": 4, "cofre": 6200, "semana": 900, "prox": 3600000, "perto": true, "base": {"nv": 2, "x": 40, "z": 30, "tem": "Paliçada", "taxa": 500, "centro": 12, "raio": 30, "prox": 300000000, "atraso": 0, "lotes": []},
		"m": [], "eu": {"nome": "Yukmei", "nv": 40, "hp": 500, "hpM": 600, "mp": 90, "mpM": 100, "vg": 70, "vgM": 100, "morto": 0},
		"bauCla": {}, "plantas": [], "arvores": [], "veic": {"carrinho": 0, "mercante": 0}, "funcoes": [], "recursos": [], "tiers": [], "rec": {}, "log": [],
		"dep": [100, 1000, 10000], "clas": [], "sobe": null, "jantar": null, "baseNiveis": []}
	var cv := CanvasLayer.new()
	cv.layer = 30
	root.add_child(cv)
	var jan := PanelContainer.new()
	jan.add_theme_stylebox_override("panel", load("res://menu.gd").caixa(Color(0.075, 0.065, 0.055, 0.97), Color(0.6, 0.48, 0.27), 2, 10, 14))
	jan.position = Vector2(20, 20)
	jan.custom_minimum_size = Vector2(680, 0)
	cv.add_child(jan)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 6)
	jan.add_child(vb)
	m.menu.conteudo = vb
	m.menu.montar_cla()
	await esperar(15)
	await foto("1-menu-cla-so-saldo")
	jan.visible = false
	var cons = load("res://construcao.gd").new(m)
	cons.tela = CanvasLayer.new()
	cons.tela.layer = 31
	root.add_child(cons.tela)
	cons._montar_tela_bau()
	var itens := []
	for i in 40:
		itens.append(null)
	itens[0] = {"k": "ferro", "n": 12}
	itens[1] = {"k": "madeira", "n": 40}
	m.P.prog["mochila"] = [{"k": "ferro", "n": 5}, {"k": "madeira", "n": 9}]
	cons.do_bau({"cla": 1, "abrir": true, "itens": itens, "slots": 40, "cofre": 6200})
	await esperar(15)
	await foto("2-bau-do-cla-com-cofre")
	m.menu.pedir_ouro("Sacar", 6200, "Ouro no cofre", func(n): print("sacar ", n))
	var c: Control = m.menu._confirma
	m.menu.remove_child(c)
	var cam := CanvasLayer.new()
	cam.layer = 40
	root.add_child(cam)
	cam.add_child(c)
	await esperar(10)
	for n in c.find_children("*", "LineEdit", true, false):
		n.text = "2000"
		n.text_changed.emit("2000")
	await esperar(10)
	await foto("3-bau-sacar-popup")
	quit()
