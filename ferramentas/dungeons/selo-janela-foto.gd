extends SceneTree
# Janela do selo (André 2026-12-14): no app de verdade ligado no servidor de teste, o herói chega no selo de cada gruta,
# toca o botão do selo e a janela abre (nome, nível, texto, baú em ícones, passe). Tira a foto de cada uma e, na
# Coração de Cristal, toca "Usar passe e entrar" e confere que o time foi para o salão 1 (o fluxo de antes). Sai com 1
# se algo falhou.
# Uso:
#   ROBO_TESTE=x DADOS=/tmp/dados PORT=2567 node ferramentas/dungeons/servidor-foto.mjs &
#   RPG_SESSAO=<sessão de POST /conta/robo {teste:x}> RPG_SERVIDOR=http://localhost:2567 FOTO_SAIDA=/pasta xvfb-run -a godot \
#     --path godot-prototipo --rendering-driver opengl3 --render-thread safe -s ../ferramentas/dungeons/selo-janela-foto.gd
var m
var T
var falhas := 0
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		printerr("FALHOU ", msg)

func esperar(n: int) -> void:
	for i in n:
		await process_frame

func foto(nome: String) -> void:
	await esperar(3)
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_jpg(saida + "/" + nome + ".jpg", 0.92)
	print("foto ", nome)

func amostra(A: Array, sv: float) -> Vector3:
	var best = A[0]
	for a in A:
		if absf(float(a.s) - sv) < absf(float(best.s) - sv):
			best = a
	return Vector3(float(best.x), float(best.y), float(best.z))

func por(p: Vector3, olhar := Vector3.INF) -> void:
	m.mov.por_em(p, true)
	m.heroi.position = m.mov.posicao()
	if olhar != Vector3.INF:
		m.mov.ry = atan2(olhar.x - p.x, olhar.z - p.z)
		m.cam.yaw = atan2(p.x - olhar.x, p.z - olhar.z)
	m.cam.colocar(m.heroi.position)

# o túnel de uma dungeon: o da montanha (id "") é terreno.tunel; as grutas estão em tuneis_mundo
func tunel_de(D: Dictionary) -> Array:
	if str(D.tunel) == "":
		return T.tunel
	for t in T.tuneis_mundo:
		if str(t.id) == str(D.tunel):
			return t.A
	return []

func botao_selo() -> bool:
	for b in m.hud.botoes:
		if b.acao == "selo":
			return not b.oculto
	return false

func achar_botao(no: Node, texto: String) -> Button:
	if no == null:
		return null
	if no is Button and str(no.get_meta("pt", "")) == texto:
		return no
	for c in no.get_children():
		var b := achar_botao(c, texto)
		if b:
			return b
	return null

func achar_rotulo(no: Node, texto: String) -> bool:
	if no == null:
		return false
	if no is Label and no.text == texto:
		return true
	for c in no.get_children():
		if achar_rotulo(c, texto):
			return true
	return false

func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(60)
	m.online.rede.sessao = OS.get_environment("RPG_SESSAO")
	m.online.rede.conta = {"nome": "Robo"}
	m.online.rede.entrar_na_sala()
	for i in 3000:
		await esperar(1)
		if m.on() and m._a_criar.is_empty() and m.P.prog.get("nivel", 1) > 1:
			break
	ok(m.on(), "app ligado no servidor de teste")
	m.online.esconder_login()
	load("res://idioma.gd").trocar("pt") # as fotos em português (o xvfb pode abrir em inglês)
	T = m.terreno
	await esperar(60)
	var ordem := ["montanha", "velados", "rio", "cristal", "forja", "vesper"]
	if OS.get_environment("FOTO_SO") != "": # só algumas (ex.: FOTO_SO=velados,cristal)
		ordem = OS.get_environment("FOTO_SO").split(",")
	for id in ordem:
		var D: Dictionary = {}
		for g in T.dungeons:
			if str(g.id) == id:
				D = g
		var A := tunel_de(D)
		ok(not D.is_empty() and not A.is_empty() and not D.get("info", {}).is_empty(), "%s: dados da janela no dungeons.json" % id)
		if A.is_empty():
			continue
		por(amostra(A, float(D.porta) - 2.0), amostra(A, float(D.porta) + 1.0))
		var viu := false
		for i in 240:
			await esperar(1)
			if botao_selo() and m.caverna_do_selo() != null and m.caverna_do_selo()._distancia(m.heroi.position) < 2.0:
				viu = true
				break
		ok(viu, "%s: na frente do selo o botão do selo aparece" % id)
		await esperar(150) # o aviso de "saiu da área inicial" do teleporte some antes da foto
		if m.menu.raiz.visible: # janela que abriu sozinha (ex.: "Funde o seu clã") não entra na foto
			m.menu.fechar()
		m._tentar("selo")
		await esperar(10)
		var j: Control = m.menu._selo_j
		ok(j != null and is_instance_valid(j), "%s: o botão do selo abre a janela" % id)
		ok(achar_rotulo(j, str(D.nome)), "%s: a janela é desta dungeon (%s)" % [id, D.nome])
		await foto("selo-" + id)
		if id != "cristal":
			m.menu.fechar_selo()
			ok(m.menu._selo_j == null and not m.hud.bloqueado, "%s: Agora não fecha a janela e solta o joystick" % id)
			continue
		# Coração de Cristal: "Usar passe e entrar" faz o de antes (o servidor gasta o passe e leva para o salão 1)
		var tem_antes: int = m.P.contar(str(D.passe))
		var b := achar_botao(j, "Usar passe e entrar")
		ok(b != null, "com passe na mochila o botão diz Usar passe e entrar")
		if b:
			b.pressed.emit()
		for i in 600:
			await esperar(1)
			if m.mundo_dg.ativo and m.mundo_dg._fase == 0:
				break
		var hp: Vector3 = m.heroi.position
		var n1 = D.nos[1]
		ok(m.mov.na_dungeon(hp.x, hp.z, hp.y) and Vector2(hp.x - float(n1.x), hp.z - float(n1.z)).length() < float(n1.r) + 3.0, "entrou: o herói está no salão 1")
		await esperar(30)
		ok(m.P.contar(str(D.passe)) == tem_antes - 1, "gastou um passe (%d -> %d)" % [tem_antes, m.P.contar(str(D.passe))])
		await foto("selo-cristal-dentro")
		m.rede("sair_dg")
		await esperar(120)
	quit(1 if falhas > 0 else 0)
