extends SceneTree
# Fotos dos penteados na Ruiva (André 2026-12-15, Aparência nova): cabeça de frente, de lado e de costas.
# FOTO_LISTA="penteado:cabelo:ponta,..." (cores em hex, vazio = original). Saída em FOTO_SAIDA (padrão /tmp/fotos-cab).
# VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json xvfb-run -a godot --audio-driver Dummy --rendering-driver vulkan \
#   --rendering-method mobile --path godot-prototipo -s ../ferramentas/aparencia/cabelos-foto.gd
const Armadura := preload("res://armadura.gd")
var m
var saida := "/tmp/fotos-cab"
var cam: Camera3D
var vp: SubViewport
func esperar(n: int) -> void:
	for i in n:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	vp.get_texture().get_image().save_png(saida + "/" + nome + ".png")
	print("foto ", nome)
func _hex(s: String):
	return null if s == "" else s.hex_to_int()
func _initialize() -> void:
	if OS.get_environment("FOTO_SAIDA") != "":
		saida = OS.get_environment("FOTO_SAIDA")
	DirAccess.make_dir_recursive_absolute(saida)
	root.size = Vector2i(560, 900)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(60)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	await esperar(10)
	if m.get("dia") != null:
		m.dia.ajustar(11.0)
	vp = SubViewport.new()
	vp.size = Vector2i(600, 600)
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	vp.msaa_3d = Viewport.MSAA_4X
	root.add_child(vp)
	cam = Camera3D.new()
	cam.fov = 18
	vp.add_child(cam)
	cam.current = true
	m.heroi.visible = false
	for cl in m.find_children("*", "CanvasLayer", true, false):
		cl.visible = false
	for no in m.get_children():
		if no is Node3D and not (no is Light3D) and not (no is WorldEnvironment):
			no.visible = false
	var base := Vector3(0, 300, 0)
	var fundo := MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(60, 30)
	fundo.mesh = qm
	var mf := StandardMaterial3D.new()
	mf.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mf.albedo_color = Color("4d5868")
	fundo.material_override = mf
	m.add_child(fundo)
	for spec in OS.get_environment("FOTO_LISTA").split(","):
		var pp: PackedStringArray = spec.split(":")
		var no: Node3D = m.modelo("ruiva")
		no.position = base
		var ap := {}
		if pp[0] != "": ap.penteado = pp[0]
		if pp.size() > 1: ap.cabelo = _hex(pp[1])
		if pp.size() > 2: ap.ponta = _hex(pp[2])
		if pp.size() > 3 and pp[3] != "": ap.rosto = pp[3]
		Armadura.vestir(no, Armadura.de_texto(""))
		m.Aparencia.aplicar(no, m.Aparencia.valida(ap, m.P.dados.criador))
		var anim: AnimationPlayer = no.find_child("AnimationPlayer", true, false)
		if anim.has_animation("parada"):
			anim.play("parada")
			anim.seek(0.4, true)
			anim.pause()
		await esperar(12)
		var esq: Skeleton3D = no.find_children("*", "Skeleton3D", true, false)[0]
		var cab := (esq.global_transform * esq.get_bone_global_pose(esq.find_bone("J_Bip_C_Head"))).origin
		var nome := spec.replace(":", "_")
		if nome.replace("_", "") == "": nome = "original"
		for ang in [[-PI / 5, "a"], [PI / 2, "b"], [PI, "c"]]:
			no.rotation.y = ang[0]
			await esperar(4)
			var c := cab + Vector3(0, -0.06, 0)
			cam.global_position = c + Vector3(0, 0.08, 2.4)
			cam.look_at(c)
			fundo.global_position = c + Vector3(0, 0, -10)
			await esperar(2)
			await foto("%s-%s" % [nome, ang[1]])
		if OS.get_environment("FOTO_BALANCO") == "corre":
			# correndo (6 m/s com --fixed-fps 30) de lado para a câmera: as pontas ficam para trás; depois para
			no.rotation.y = PI / 2
			cam.global_position = cab + Vector3(0, 0.0, 3.4)
			cam.look_at(cab + Vector3(0, -0.25, 0))
			var cam_jogo := Camera3D.new() # o Balanco (cabelo.gd) só mexe perto da câmera do jogo
			m.add_child(cam_jogo)
			cam_jogo.make_current()
			for i in 30:
				no.position.x += 0.2
				cam.global_position.x += 0.2
				if cam_jogo:
					cam_jogo.global_position = cam.global_position
				await esperar(1)
			await foto("%s-corre" % nome)
			for i in 3:
				if cam_jogo:
					cam_jogo.global_position = cam.global_position
				await esperar(1)
			await foto("%s-freia" % nome)
			cam_jogo.queue_free()
		elif OS.get_environment("FOTO_BALANCO") != "":
			# balanço (cabelo.gd): o corpo de costas anda rápido para o lado e para; fotos durante a freada
			no.rotation.y = PI / 2
			cam.global_position = cab + Vector3(0, 0.02, 2.8)
			cam.look_at(cab + Vector3(0, -0.1, 0))
			for i in 12:
				no.position.x += 0.06
				cam.global_position.x += 0.06
				await esperar(1)
			for i in 6:
				await esperar(1)
				await foto("%s-mexe%d" % [nome, i])
		no.queue_free()
		await esperar(3)
	quit()
