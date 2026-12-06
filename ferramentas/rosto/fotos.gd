extends SceneTree
# Fotos de corpo e rosto (André 2026-12-06): FOTO_CORPO="ruiva,ruiva:yukmei:yukmei:<pele>:<cabelo>:<olhos>" FOTO_EQUIP=
# FOTO_ANIM=parada_solta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 --render-thread safe \
#   -s ../ferramentas/rosto/fotos.gd  (saída em /tmp/fotos)
const Armadura := preload("res://armadura.gd")
var m
var saida := "/tmp/fotos"
var cam: Camera3D
var vp: SubViewport
func esperar(n: int) -> void:
	for i in n:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	vp.get_texture().get_image().save_png(saida + "/" + nome + ".png")
	print("foto ", nome)
func _initialize() -> void:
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
	vp.size = Vector2i(900, 1400)
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	vp.msaa_3d = Viewport.MSAA_8X
	root.add_child(vp)
	cam = Camera3D.new()
	cam.fov = 22
	vp.add_child(cam)
	cam.current = true
	m.heroi.visible = false
	for cl in m.find_children("*", "CanvasLayer", true, false):
		cl.visible = false
	for no in m.get_children():
		if no is Node3D and not (no is Light3D) and not (no is WorldEnvironment):
			no.visible = false
	var base := Vector3(0, 300, 0)
	var chao := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(40, 40)
	chao.mesh = pm
	var mc := StandardMaterial3D.new()
	mc.albedo_color = Color("8a8178")
	mc.roughness = 1.0
	chao.material_override = mc
	chao.position = base
	m.add_child(chao)
	var fundo := MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(60, 30)
	fundo.mesh = qm
	var mf := StandardMaterial3D.new()
	mf.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mf.albedo_color = Color("5d6b80")
	fundo.material_override = mf
	m.add_child(fundo)
	var anim_nome := OS.get_environment("FOTO_ANIM") if OS.get_environment("FOTO_ANIM") != "" else "parada"
	for spec in (OS.get_environment("FOTO_CORPO") if OS.get_environment("FOTO_CORPO") != "" else "ruiva,yukmei").split(","):
		var pp: PackedStringArray = spec.split(":")
		var corpo := pp[0]
		var no: Node3D = m.modelo(corpo)
		no.position = base
		var ap := {}
		if pp.size() > 1 and pp[1] != "": ap.rosto = pp[1]
		if pp.size() > 2 and pp[2] != "": ap.penteado = pp[2]
		if pp.size() > 3 and pp[3] != "": ap.pele = int(pp[3])
		if pp.size() > 4 and pp[4] != "": ap.cabelo = int(pp[4])
		if pp.size() > 5 and pp[5] != "": ap.olhos = int(pp[5])
		Armadura.vestir(no, Armadura.de_texto(OS.get_environment("FOTO_EQUIP")))
		m.Aparencia.aplicar(no, m.Aparencia.valida(ap, m.P.dados.criador))
		if OS.get_environment("FOTO_OLHO") != "":
			for mi in no.find_children("*", "MeshInstance3D", true, false):
				var ix: int = mi.find_blend_shape_by_name(OS.get_environment("FOTO_OLHO"))
				if ix >= 0: mi.set_blend_shape_value(ix, 1.0)
		corpo = spec.replace(":", "_")
		var anim: AnimationPlayer = no.find_child("AnimationPlayer", true, false)
		if anim.has_animation(anim_nome):
			anim.play(anim_nome)
			anim.seek(0.4, true)
			anim.pause()
		await esperar(12)
		var esq: Skeleton3D = no.find_children("*", "Skeleton3D", true, false)[0]
		var cab := (esq.global_transform * esq.get_bone_global_pose(esq.find_bone("J_Bip_C_Head"))).origin
		var altura := cab.y - base.y
		for ang in [[0.0, "1frente"], [-PI / 5, "2tres4"], [PI, "3costas"]]:
			no.rotation.y = ang[0]
			await esperar(4)
			var c := base + Vector3(0, altura * 0.53, 0)
			cam.fov = 22
			cam.global_position = c + Vector3(0, 0.05, 4.6)
			cam.look_at(c)
			fundo.global_position = c + Vector3(0, 0, -10)
			await esperar(2)
			await foto("%s-corpo-%s" % [corpo, ang[1]])
		no.rotation.y = 0.0
		await esperar(4)
		var cr := cab + Vector3(0, 0.03, 0)
		cam.fov = 18
		cam.global_position = cr + Vector3(0, 0.0, 1.55)
		cam.look_at(cr)
		await esperar(2)
		await foto("%s-rosto" % corpo)
		var bu := base + Vector3(0, altura * 0.72, 0)
		cam.global_position = bu + Vector3(0, 0.02, 1.9)
		cam.look_at(bu)
		no.rotation.y = 0
		await esperar(4)
		await foto("%s-meio" % corpo)
		no.queue_free()
		await esperar(3)
	quit()
