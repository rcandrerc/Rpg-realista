extends SceneTree
const Idioma = preload("res://idioma.gd")
# Fotos de mirar carrinho e mercante (André 2026-12-07): o nome do dono em cima de cada veículo (meu verde, da minha raça
# azul, da outra raça vermelho), a barra de vida quando apanhou, a marca no chão e o quadro do alvo à esquerda. Sem
# servidor: a foto da carga é montada aqui (shared/transporte.js fotoCarga manda igual).
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/mirar-veiculo-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
const NOMES := {"eu": ["Yukmei", "chama"], "kira": ["Kira", "geada"], "dario": ["Dário", "chama"], "gael": ["Gael", "geada"]}
func carga(veic: Array) -> void:
	m.transporte.atualizar({"packs": [], "veic": veic, "nomes": NOMES})
func mirar(id: String) -> void:
	await esperar(5)
	for c in m.transporte.veic:
		var v: Dictionary = m.transporte.veic[c]
		if v.has("alvo") and str(v.alvo.id) == id:
			m.h.alvo_fixo = v.alvo
			m.h.alvo_botao = true
			return
	print("SEM ALVO ", id)
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(15.0)
	m.online.meu_id = "eu"
	m.online.ligado = true
	m.online.eu_guerra = true
	m.online.eu_raca = ""
	Idioma.trocar("pt")
	m.hud.nome = "Yukmei"
	# 1) estrada fora da área inicial: carrinho da Kira (Geada) com 2 packs, já apanhou (64%); o meu e o do Dário (Chama) atrás
	var h := Vector3(210.0, 0, 140.0)
	m.mov.por_em(Vector3(h.x, m.chao_em(h.x, h.z), h.z), true)
	m.heroi.position = m.mov.posicao()
	await esperar(60)
	var p: Vector3 = m.heroi.position
	var lista := [["c", "kira", p.x + 2.2, p.z - 5.0, 2.4, 2, ["lenha", "couro"], 0, 0, 0, 0, 64, 0],
		["c", "eu", p.x - 5.5, p.z - 8.0, 0.8, 3, ["lenha"], 0, 0, 0, 0, 100, 0],
		["c", "dario", p.x + 7.0, p.z - 11.0, 1.6, 1, ["carne"], 0, 0, 0, 0, 100, 0]]
	for k in 80:
		carga(lista)
		await process_frame
	await mirar("veic:c:kira")
	for e in m.inimigos: # foto limpa: os monstros do campo ao lado saem de cena
		if is_instance_valid(e.no):
			e.no.visible = false
	for k in 40:
		carga(lista)
		await process_frame
	m.cam.colocar(m.heroi.position)
	m.cam.yaw = float(OS.get_environment("YAW1")) if OS.get_environment("YAW1") != "" else PI * 0.15
	m.cam.pitch = 0.3
	m.cam.dist = 10.0
	for k in 30:
		carga(lista)
		await process_frame
	await foto("1-carrinho-mirado")
	# o golpe: número em cima do carrinho
	m.transporte.dano({"alvo": "veic:c:kira", "n": 245, "de": "eu"}, true)
	lista[0][11] = 54
	for k in 3:
		carga(lista)
		await process_frame
	await foto("2-carrinho-golpe")
	# 2) mercante da Geada (Gael) com pack no porão, na água; eu na beira
	var C := Vector3(96.75, 0, 446.23)
	var f := Vector3(sin(0.5236), 0, cos(0.5236))
	var lado := Vector3(cos(0.5236), 0, -sin(0.5236))
	var ponta: Vector3 = C + f * 8.0
	m.mov.por_em(Vector3(ponta.x, m.chao_em(ponta.x, ponta.z), ponta.z), true)
	m.heroi.position = m.mov.posicao()
	m.h.alvo_fixo = null
	m.h.alvo_botao = false
	var nav: Vector3 = ponta + lado * 5.2 - f * 1.0
	var l2 := [["n", "gael", nav.x, nav.z, 0.5236, 1, ["lenha", "couro", "carne"], 0, 0, 0, 0, 81, 0]]
	for k in 90:
		carga(l2)
		await process_frame
	await mirar("veic:n:gael")
	for k in 40:
		carga(l2)
		await process_frame
	m.cam.colocar(m.heroi.position)
	m.cam.pitch = 0.22
	m.cam.dist = 15.0
	for yy in [4.71]:
		m.cam.yaw = yy
		for k in 20:
			carga(l2)
			await process_frame
		await foto("3-mercante-mirado-%d" % int(yy * 100))
	quit()
