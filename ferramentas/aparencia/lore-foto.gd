extends SceneTree
# Fotos das roupas de Lore no corpo do jogo (corpo inteiro, 4 ângulos; FOTO_ANIM=combo2 tira também no golpe;
# FOTO_ICONE=1 + FOTO_SO_LORE=1 = figura do álbum com fundo transparente). FOTO_LISTA="corpo|lore[|armadura];..."
# VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json xvfb-run -a godot --audio-driver Dummy --rendering-driver vulkan \
#   --rendering-method mobile --path godot-prototipo -s ../ferramentas/aparencia/lore-foto.gd
const Armadura := preload("res://armadura.gd")
const Aparencia := preload("res://aparencia.gd")
var m
var saida := "/tmp/fotos-lore"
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
	if OS.get_environment("FOTO_SAIDA") != "":
		saida = OS.get_environment("FOTO_SAIDA")
	DirAccess.make_dir_recursive_absolute(saida)
	var dados: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://dados/habilidades.json"))
	var criador: Dictionary = dados.get("criador", {})
	m = Node3D.new()
	root.add_child(m)
	var we := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.75, 0.75, 0.8)
	env.ambient_light_energy = 0.35
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	we.environment = env
	m.add_child(we)
	var sol := DirectionalLight3D.new()
	sol.rotation = Vector3(-0.8, 0.5, 0)
	sol.light_energy = 0.9
	sol.shadow_enabled = true
	m.add_child(sol)
	vp = SubViewport.new()
	vp.size = Vector2i(500, 800)
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	vp.msaa_3d = Viewport.MSAA_4X
	vp.world_3d = root.world_3d
	root.add_child(vp)
	cam = Camera3D.new()
	cam.fov = 24
	vp.add_child(cam)
	cam.current = true
	await esperar(5)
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
	if OS.get_environment("FOTO_ICONE") != "":
		vp.transparent_bg = true
		fundo.visible = false
		env.background_mode = Environment.BG_CLEAR_COLOR
	var angs := [[0.0, "frente"], [-PI / 4, "34"], [PI / 2, "lado"], [PI, "costas"]]
	if OS.get_environment("FOTO_ANG") == "1":
		angs = [[-PI / 5, "34"]]
	for spec in OS.get_environment("FOTO_LISTA").split(";"):
		var pp: PackedStringArray = spec.split("|")
		var no: Node3D = load("res://modelos/%s.glb" % pp[0]).instantiate()
		m.add_child(no)
		no.position = base
		Armadura.vestir(no, Armadura.de_texto(pp[2] if pp.size() > 2 else ""))
		Aparencia.aplicar(no, Aparencia.valida({"lore": pp[1]}, criador))
		Armadura.vestir(no, Armadura.de_texto(pp[2] if pp.size() > 2 else ""))
		if OS.get_environment("FOTO_SO_LORE") != "":
			for mi in no.find_children("*", "MeshInstance3D", true, false):
				if not mi.has_meta("lore"):
					mi.visible = false
		if OS.get_environment("FOTO_DEBUG") != "":
			var e0: Skeleton3D = no.find_children("*", "Skeleton3D", true, false)[0]
			print("META lore=", no.get_meta("lore", "?"), " filhos=", e0.get_children().map(func(x): return x.name))
			for mi in no.find_children("*", "MeshInstance3D", true, false):
				if mi.visible and mi.mesh:
					var ns := []
					for s in mi.mesh.get_surface_count():
						var mt = mi.mesh.surface_get_material(s)
						ns.append(mi.mesh.surface_get_name(s) + "/" + (mt.resource_name if mt else ""))
					print("MALHA ", mi.name, " ", ns)
		var anim: AnimationPlayer = no.find_child("AnimationPlayer", true, false)
		var poses := [["parada", 0.4]]
		if OS.get_environment("FOTO_ANIM") != "":
			poses.append([OS.get_environment("FOTO_ANIM"), float(OS.get_environment("FOTO_T") if OS.get_environment("FOTO_T") != "" else "0.3")])
		for po in poses:
			if anim.has_animation(po[0]):
				anim.play(po[0])
				anim.seek(po[1], true)
				anim.pause()
			await esperar(12)
			var nome: String = (pp[0] + "-" + pp[1].replace("+", "_") + ("-arm" if pp.size() > 2 else "")) + ("" if po[0] == "parada" else "-" + po[0])
			for ang in angs:
				no.rotation.y = ang[0]
				await esperar(4)
				var c: Vector3 = base + Vector3(0, 0.82, 0)
				var dist := 4.6
				if OS.get_environment("FOTO_ICONE") != "":
					var bb := AABB()
					var primeiro := true
					for mi in no.find_children("*", "MeshInstance3D", true, false):
						if mi.has_meta("lore") and mi.visible:
							var b2: AABB = mi.global_transform * mi.get_aabb()
							bb = b2 if primeiro else bb.merge(b2)
							primeiro = false
					c = bb.get_center()
					dist = maxf(bb.size.y, bb.size.x) / (2.0 * tan(deg_to_rad(cam.fov * 0.5))) * 1.25 + 0.3
				cam.global_position = c + Vector3(0, 0.1, dist)
				cam.look_at(c)
				fundo.global_position = c + Vector3(0, 0, -10)
				await esperar(2)
				await foto("%s-%s" % [nome, ang[1]])
		no.queue_free()
		await esperar(2)
	quit()
