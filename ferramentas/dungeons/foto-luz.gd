extends SceneTree
# Fotos da luz dentro das dungeons (tochas, lava; André 2026-12-07 "tá muito escuro"). Sem servidor: só o herói parado
# em pontos do caminho de cada dungeon (salões e meio dos corredores), com a câmera atrás olhando para o próximo salão.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 --render-thread safe \
#   -s ../ferramentas/dungeons/foto-luz.gd   (FOTO_DG=velados só uma; FOTO_PONTOS=4 quantos pontos por dungeon)
var m
var T
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(n: int) -> void:
	for i in n:
		await process_frame
func foto(nome: String) -> void:
	if m.menu and m.menu.raiz.visible:
		m.menu.fechar()
	await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_jpg(saida + "/" + nome + ".jpg", 0.9)
	print("foto ", nome)
func pos(D: Dictionary, x: float, z: float, y0: float) -> Vector3:
	var h: Dictionary = T.no_dungeon(x, z)
	return Vector3(x, float(h.get("y", y0)), z)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	T = m.terreno
	var so := OS.get_environment("FOTO_DG")
	var np := int(OS.get_environment("FOTO_PONTOS")) if OS.get_environment("FOTO_PONTOS") != "" else 4
	for D in T.dungeons:
		if so != "" and str(D.id) != so:
			continue
		# caminho: as arestas na ordem, pegando pontos no meio do corredor (o trecho mais escuro) e nos salões
		var ar: Array = D.arestas
		var passo := maxi(1, ar.size() / np)
		var k := 0
		for ei in range(0, ar.size(), passo):
			var e = ar[ei]
			var a = D.nos[int(e.a)]
			var b = D.nos[int(e.b)]
			var pa := Vector2(float(a.x), float(a.z))
			var pb := Vector2(float(b.x), float(b.z))
			var meio := pa.lerp(pb, 0.5)
			var p := pos(D, meio.x, meio.y, float(a.y))
			var alvo := pos(D, pb.x, pb.y, float(b.y))
			m.mov.por_em(p, true)
			m.heroi.position = m.mov.posicao()
			m.mov.ry = atan2(alvo.x - p.x, alvo.z - p.z)
			m.cam.yaw = atan2(p.x - alvo.x, p.z - alvo.z)
			m.cam.colocar(m.heroi.position)
			await esperar(150)
			for c in m.get_children():
				if str(c.name) == "Dungeon_" + str(D.id):
					var md := 1e9
					for F in c._tochas:
						md = minf(md, F.p.distance_to(p))
					print("ponto ", k, " ", p, " aresta ", e, " tocha mais perto a ", md, " m")
					if OS.get_environment("FOTO_DEBUG") != "":
						for F in c._tochas:
							if F.p.distance_to(p) < 16.0:
								print("   tocha ", F.p, " w ", F.w)
			await foto("%s-%02d" % [str(D.id), k])
			k += 1
			if k >= np:
				break
		# de perto: uma tocha (e uma lava, se tiver) vista a 4 m
		var dn = null
		for c in m.get_children():
			if str(c.name) == "Dungeon_" + str(D.id):
				dn = c
		if dn != null and OS.get_environment("FOTO_TOCHA") != "":
			var fontes: Array = [["tocha", dn._tochas]]
			if not dn._lavas.is_empty():
				fontes.append(["lava", dn._lavas])
			for par in fontes:
				var F: Dictionary = par[1][int(par[1].size() / 3)]
				var w: Vector2 = F.w
				var dd: Vector3 = F.dentro
				var p := pos(D, w.x + dd.x * 4.5, w.y + dd.z * 4.5, float(F.p.y) - 2.0)
				var alvo: Vector3 = F.p
				m.mov.por_em(p, true)
				m.heroi.position = m.mov.posicao()
				m.mov.ry = atan2(alvo.x - p.x, alvo.z - p.z)
				m.cam.yaw = atan2(p.x - alvo.x, p.z - alvo.z)
				m.cam.colocar(m.heroi.position)
				await esperar(150)
				await foto("%s-%s" % [str(D.id), par[0]])
	quit()
