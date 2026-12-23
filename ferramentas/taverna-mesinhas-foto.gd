extends SceneTree
const Idioma = preload("res://idioma.gd")
# Fotos das mesinhas de bar da Taverna (André 2026-12-21: "várias mesinhas pequenas de bar no lugar da mesa de palácio"):
# 2026-12-23 "coloca uns banquinhos no balcão... todo mundo junto": a Taverna vazia por dentro, o jantar do clã servido
# no balcão (recrutas e o herói lado a lado nos banquinhos altos) e de perto.
# Os dados vêm do servidor de verdade (sem rede): node ferramentas/taverna-mesinhas-dados.mjs /tmp/taverna.json.
# Uso: JANTAR_JSON=/x/taverna.json FOTO_SAIDA=/pasta xvfb-run -a godot --fixed-fps 30 --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/taverna-mesinhas-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var D: Dictionary
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
	print("FOTO ", nome)
func camera(alvo: Vector3, yaw: float, pitch: float, dist: float) -> void:
	m.cam.colocar(alvo)
	m.cam.yaw = yaw
	m.cam.pitch = pitch
	m.cam.dist = dist
	await esperar(12)
func recrutas() -> void:
	for i in 10: # um corpo novo por foto do servidor; o seguinte veste e pinta
		for r in D.rec:
			var j: Dictionary = {"id": r.id, "x": r.x, "y": r.y, "z": r.z, "ry": r.ry, "vida": 200, "vidaMax": 200, "morto": false, "anim": r.anim,
				"nome": r.nome, "nivel": 12, "visual": r.get("visual", "ruiva"), "aparencia": r.get("aparencia", {}), "roupa": "peitoral1,calca1,botas1", "modo": "Espada"}
			m.online._novos_foto = 0
			m.online._pesados_foto = 0
			m.online.outro(j)
		await esperar(30)
	print("OUTROS ", m.online.outros.keys())
	for r in D.rec:
		var o = m.online.outros.get(str(r.id))
		if o != null:
			o.no.global_position = Vector3(float(r.x), m.base_cla._chao(float(r.x), float(r.z)), float(r.z))
			o.no.rotation.y = float(r.ry)
# onde ficam o quadril e os pés na pose (para acertar o assento): no espaço do corpo (z = para a frente)
func _medir(no: Node3D, nome: String) -> void:
	var sk: Skeleton3D = no.find_child("*", true, false) as Skeleton3D
	for c in no.find_children("*", "Skeleton3D", true, false):
		sk = c
		break
	if sk == null:
		print("MEDIR ", nome, " sem esqueleto")
		return
	var inv := no.global_transform.affine_inverse()
	var out := []
	for b in sk.get_bone_count():
		var bn := sk.get_bone_name(b).to_lower()
		if bn.contains("hips") or bn.contains("foot") or bn.contains("upperleg") or bn.contains("thigh"):
			var g: Vector3 = inv * (sk.global_transform * sk.get_bone_global_pose(b).origin)
			out.append("%s=(%.2f,%.2f,%.2f)" % [sk.get_bone_name(b), g.x, g.y, g.z])
	print("MEDIR ", nome, " anim ", " ".join(out))
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	D = JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("JANTAR_JSON")))
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	for i in 90:
		await process_frame
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(float(OS.get_environment("FOTO_HORA")) if OS.get_environment("FOTO_HORA") != "" else 19.0)
	Idioma.trocar("pt")
	m.online.meu_id = "A"
	m.online.ligado = true
	m.base_cla.do_servidor(D.bases)
	var M: Dictionary = D.M
	var mx := float(M.x)
	var mz := float(M.z)
	var y := float(M.y)
	var ry := float(M.get("ry", 0.0))
	# a porta da Taverna fica em +z do prédio (giro ry): o herói entra e fica perto do balcão
	var fr := Vector3(sin(ry), 0, cos(ry))
	m.mov.por_em(Vector3(mx, y, mz) + fr * 2.6, true)
	m.heroi.position = m.mov.posicao()
	for k in 200:
		await process_frame
	print("MESA ", M, " minha_mesa ", m.base_cla.minha_mesa())
	var yaw0 := ry # a câmera atrás do herói, olhando para o fundo (o balcão)
	var L: Dictionary = D.sentar
	# 1: a Taverna por dentro com as mesinhas vazias
	await camera(Vector3(mx, y + 0.8, mz), yaw0, 0.55, 5.2)
	await esperar(30)
	await foto("1-mesinhas-vazias")
	await camera(Vector3(mx, y + 0.5, mz), yaw0 - 0.55, 0.62, 4.6)
	await esperar(20)
	await foto("2-mesinhas-de-lado")
	# 3: o jantar do clã servido nas mesinhas: recrutas nos banquinhos, comida e caneca, o herói no banquinho dele
	m.jantar.do_servidor(D.mesa)
	await recrutas()
	m.jantar.do_servidor(D.sentar)
	await esperar(60)
	await camera(Vector3(mx, y + 0.8, mz), yaw0 + 0.4, 0.55, 5.0)
	await esperar(30)
	await foto("3-jantar-no-balcao")
	await camera(Vector3(mx, y + 0.5, mz), yaw0 - 0.55, 0.62, 4.6)
	await esperar(20)
	await foto("4-jantar-de-lado")
	# 5: de perto, o balcão de lado
	var lt := Vector3(float(L.x), y + 1.0, float(L.z))
	await camera(lt, yaw0 + 1.25, 0.22, 3.0)
	await esperar(20)
	await foto("5-balcao-de-perto")
	await camera(lt, yaw0 - 1.25, 0.22, 3.0)
	await esperar(20)
	await foto("6-balcao-outro-lado")
	quit()
