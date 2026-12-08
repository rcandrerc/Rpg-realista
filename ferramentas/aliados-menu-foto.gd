extends SceneTree
# Fotos do menu de verdade (André 2026-12-07): ícone Missões, aba Aliados (as missões dos clãs aliados, Aceitar e Desistir) e
# a janela do Clã, aba Aliados (só os clãs e a reputação). Sem servidor: lista de exemplo.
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
var h = {"modo": "Espada", "morto": 0.0, "vida": 100, "mana": 50}
var visual = {}
var acao = {}
var bloqueado = false
var lentidao = null
func modelo(_a = null, _b = null):
	var n := Node3D.new()
	var p := Node3D.new()
	p.add_child(n)
	return n
func esqueleto(_a = null): return null
var nome = "Yukmei"
var construcao = null
var aparencia = {}
var trabalho = null
func nova_arma(_a = null, _b = null, _c = null): return Node3D.new()
func perto_da_loja(): return false
func on(): return true
func rede(_a, _b = null): pass
func aviso(_t = ""): pass
"""
const DEG := [["Neutro", 0, 0], ["Conhecido", 100, 3600], ["Amigo", 300, 7200], ["Aliado", 600, 10800], ["Irmão de armas", 900, 18000]]
func cla(id: String, n: String, nv: int, r: int, i: int, prox, semana: int, sobra: int, missao: Dictionary) -> Dictionary:
	return {"id": id, "n": n, "lider": "x", "nvCla": nv, "r": r, "nivel": DEG[i][0], "i": i, "prox": prox, "semana": semana, "sobra": sobra, "noTime": false, "missao": missao, "deg": DEG}
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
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
	m.P.prog.nivel = 40
	if m.P.dados.get("historia") is Dictionary: # como na main depois do #1330: Diárias e Guilda ligadas
		m.P.dados.historia.ligaDiarias = true
		m.P.dados.historia.ligaGuilda = true
	m.menu = load("res://menu.gd").new(m)
	m.add_child(m.menu)
	await esperar(10)
	m.menu.aliados = [
		cla("chama", "Guarda da Chama", 3, 345, 2, 600, 7200, 5400, {"tipo": "escolta", "txt": "Escolta: acompanhar a caravana de pack do líder até o mercador e defender o carrinho", "ativa": true, "n": 0, "meta": 1, "sobra": 2400, "x": 0, "z": 0, "ganha": 45}),
		cla("chama2", "Filhos da Forja", 2, 130, 1, 300, 3600, 3600, {"tipo": "cacada", "txt": "Caçada: matar 20 lobos na Clareira dos Lobos junto com o líder", "ativa": false, "feito": "ok", "ganha": 30}),
		cla("chama3", "Brasas Rubras", 1, 40, 0, 100, 0, 0, {"tipo": "dungeon", "txt": "Dungeon: vencer a Toca dos Velados junto com o líder", "ativa": false, "feito": "", "ganha": 60}),
		cla("chama4", "Asas da Fênix", 1, 0, 0, 100, 0, 0, {"tipo": "cacada", "txt": "Caçada: matar 20 imps na Clareira dos Imps junto com o líder", "ativa": false, "feito": "falhou", "mot": "Você se afastou demais: a missão falhou", "ganha": 30})]
	m.menu.aliados_t = Time.get_ticks_msec()
	m.menu.aliados_parte = "clas"
	for k in ["aliadas", "aliados"]:
		m.menu.abrir(k)
		await esperar(20)
		await foto("menu-" + k)
	m.menu.aliados[0].missao = {"tipo": "escolta", "txt": "Escolta: acompanhar a caravana de pack do líder até o mercador e defender o carrinho", "ativa": false, "feito": "", "ganha": 45}
	m.menu.abrir("aliadas")
	await esperar(20)
	await foto("menu-aliadas-aceitar")
	quit()
