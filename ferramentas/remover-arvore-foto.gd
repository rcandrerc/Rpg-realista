extends SceneTree
# Remover a árvore que ainda cresce (André 2026-12-26), no app de verdade (main.tscn, sem servidor; precisa de modelos/, por isso roda à mão): o botão só aparece ao
# lado de uma muda, nunca da adulta nem na cidade de outro clã; tocar abre o aviso (vigor e semente perdida) e só o
# "Remover" manda o pedido; quando o servidor responde [id], a muda some sem deixar toco. Com FOTO_SAIDA, tira as fotos.
# Rodar: LANG=pt_BR.UTF-8 xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 --render-thread safe -s ../ferramentas/remover-arvore-foto.gd
var m
var falhas := 0
var saida := OS.get_environment("FOTO_SAIDA")

func ok(c: bool, msg: String) -> void:
	print("ok " if c else "FALHOU ", msg)
	falhas += 0 if c else 1

func esperar(k: int) -> void:
	for i in k:
		await process_frame

func foto(n: String) -> void:
	if saida == "":
		return
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + n + ".png")

func oculto() -> bool:
	return m.hud._com_acao("remover_arvore")[0].oculto


func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(60)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	var c := Vector2(-106.0, -83.0) # fazenda da Clareira
	m.mov.por_em(Vector3(c.x, 0, c.y))
	m.heroi.position = m.mov.posicao()
	m.cam.pitch = 0.45
	m.cam.dist = 7.0
	var pl = m.plantio
	pl.atualizar([["p1", "carvalho", c.x + 1.3, c.y - 0.4, 0.4, 1.0, 3600.0 * 90.0], ["p2", "betula", c.x + 12.0, c.y, 0.0, 1.0, 0.0]])
	m.P.prog.vigor = {"v": 50.0, "t": m.P.agora_ms(), "m": 100}
	await esperar(60)
	pl._ver_remover()
	ok(pl._perto_id == "p1" and not oculto(), "ao lado da muda o botão aparece")
	await foto("botao")
	var antes: int = pl.get_child_count()
	pl.pedir_remover()
	await esperar(5)
	var cf = m.menu._confirma
	ok(cf != null and is_instance_valid(cf), "tocar abre o aviso")
	await foto("aviso")
	var txt := ""
	for l in cf.find_children("*", "Label", true, false):
		txt += l.text + " "
	ok("semente" in txt and str(int(m.P.dados.plantio.remover)) in txt, "o aviso diz o vigor e que perde a semente: " + txt)
	ok(pl.arvores.has("p1"), "sem confirmar, nada sai")
	pl.atualizar([["p1"]]) # a resposta do servidor
	await esperar(3)
	ok(not pl.arvores.has("p1") and pl.get_child_count() == antes - 1 and not m.trabalho.queda.caida("p1"), "removida: some sem toco")
	m.menu.fechar_confirma()
	pl._ver_remover()
	ok(oculto(), "sem muda por perto o botão some")
	await foto("depois")
	m.mov.por_em(Vector3(c.x + 11.0, 0, c.y))
	m.heroi.position = m.mov.posicao()
	pl._ver_remover()
	ok(oculto(), "ao lado da adulta o botão não aparece")
	m.P.prog.vigor = {"v": 2.0, "t": m.P.agora_ms(), "m": 100}
	pl.atualizar([["p3", "betula", c.x + 11.5, c.y + 1.0, 0.0, 1.0, 3600.0]])
	pl._ver_remover()
	pl.pedir_remover()
	ok(pl._perto_id == "p3" and (m.menu._confirma == null or not is_instance_valid(m.menu._confirma)), "sem vigor: só o aviso, sem a janela")
	var B := {"k": "nX", "x": c.x + 11.0, "z": c.y, "cid": {"raio": 40.0}}
	m.base_cla.bases = [B]
	pl._ver_remover()
	ok(oculto(), "na cidade de outro clã o botão não aparece")
	m.base_cla.meu = "nX"
	pl._ver_remover()
	ok(not oculto(), "na minha cidade aparece")
	print("PLANTIO_REMOVER falhas=", falhas)
	quit(1 if falhas else 0)
