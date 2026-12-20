extends SceneTree
# Fotos dos rostos do VRoid no herói (André 2026-12-15, Aparência nova): rosto de perto, de frente e de 3/4.
# FOTO_LISTA="corpo:rosto:iris:nariz:boca:penteado:forma:olho,..." (vazio = o do corpo; o rosto vale mesmo fora do criador).
# Saída em FOTO_SAIDA (padrão /tmp/fotos-rosto).
# VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json xvfb-run -a godot --audio-driver Dummy --rendering-driver vulkan \
#   --rendering-method mobile --path godot-prototipo -s ../ferramentas/aparencia/cabelos-foto.gd
const Armadura := preload("res://armadura.gd")
var m
var saida := "/tmp/fotos-rosto"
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
		var no: Node3D = m.modelo(pp[0])
		no.position = base
		Armadura.vestir(no, Armadura.de_texto(""))
		var ap := {}
		for k in ["rosto", "iris", "nariz", "boca", "penteado", "forma", "olho"]:
			var i: int = ["rosto", "iris", "nariz", "boca", "penteado", "forma", "olho"].find(k) + 1
			if pp.size() > i and pp[i] != "":
				ap[k] = int(pp[i]) if pp[i].is_valid_int() else pp[i]
		if OS.get_environment("FOTO_OLHOS") != "": # cor dos olhos (hex, da lista CRIADOR.olhos)
			ap["olhos"] = OS.get_environment("FOTO_OLHOS").hex_to_int()
		m.Aparencia.aplicar(no, m.Aparencia.valida(ap, m.P.dados.criador))
		if ap.has("rosto") and no.get_meta("rosto", "") != ap.rosto:
			preload("res://rosto.gd").aplicar(no, ap.rosto) # rosto fora da lista do criador (teste)
		if OS.get_environment("FOTO_DEBUG") != "":
			for mi: MeshInstance3D in no.find_children("*", "MeshInstance3D", true, false):
				if mi.mesh and mi.mesh.get_surface_count() > 0:
					var ns := []
					for i in mi.mesh.get_surface_count():
						ns.append(str(mi.mesh.surface_get_name(i)))
					print("MALHA ", mi.name, " ", ns, " pecas=", mi.mesh.has_meta("pecas_base"), " ov=", mi.get_surface_override_material(0), " mo=", mi.material_override)
		if OS.get_environment("FOTO_SEM") != "":
			for mi: MeshInstance3D in no.find_children("*", "MeshInstance3D", true, false):
				if mi.mesh and mi.mesh.get_surface_count() > 0 and OS.get_environment("FOTO_SEM") in str(mi.mesh.surface_get_name(0)):
					mi.visible = false
		var anim: AnimationPlayer = no.find_child("AnimationPlayer", true, false)
		if anim.has_animation("parada"):
			anim.play("parada")
			anim.seek(0.4, true)
			anim.pause()
		await esperar(12)
		var esq: Skeleton3D = no.find_children("*", "Skeleton3D", true, false)[0]
		var cab := (esq.global_transform * esq.get_bone_global_pose(esq.find_bone("J_Bip_C_Head"))).origin
		var nome := spec.replace(":", "_")
		for ang in ([[0.0, "a"]] if OS.get_environment("FOTO_FRENTE") != "" else [[0.0, "a"], [-PI / 5, "b"]]):
			no.rotation.y = ang[0]
			await esperar(4)
			var c := cab + Vector3(0, 0.06, 0)
			cam.global_position = c + Vector3(0, 0.0, 1.3)
			cam.look_at(c)
			fundo.global_position = c + Vector3(0, 0, -10)
			await esperar(2)
			await foto("%s-%s" % [nome, ang[1]])
		no.queue_free()
		await esperar(3)
	quit()
