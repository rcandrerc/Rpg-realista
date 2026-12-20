extends SceneTree
# rostinhos do povo da cidade (André 2026-12-20): gera godot-prototipo/icones/pintados/povo_N.png (salva em /tmp/povo; copie para lá). Uso: xvfb-run godot --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/aparencia/povo-rostos.gd. 12 fotos de frente, 128 px, dos corpos do cidade_viva com cabelo e pele variados
const Aparencia = preload("res://aparencia.gd")
const VisualNpc = preload("res://visual_npc.gd")
const CV = preload("res://cidade_viva.gd")
var m
const CABELOS := [0x5a3a22, 0x2a2018, 0x8a6a4a, 0x5a1e24, 0x1a1410, 0xb08a50, 0x6a4a2a, 0x3a2a1a, 0x9a4a24, 0x2a1a12, 0x7a6a5a, 0x4a3020]
const PELES := [0xf2d2b8, 0xe0b08a, 0xc68c64, 0xf6dcc8, 0x9a6a48, 0xe8c0a0, 0xd8a47c, 0xf0ccb0, 0xb07c58, 0xeac4a6, 0xd09870, 0xf4d6c0]
func _initialize() -> void:
	change_scene_to_file("res://main.tscn")
	_go()
func _esp(n: int) -> void:
	for i in n:
		await process_frame
func _go() -> void:
	await _esp(30)
	m = current_scene
	var t := 0
	while (m == null or m.get("heroi") == null) and t < 3000:
		await _esp(10)
		t += 10
		m = current_scene
	await create_timer(15.0).timeout
	var vp := SubViewport.new()
	vp.size = Vector2i(128, 128)
	vp.own_world_3d = true
	vp.msaa_3d = Viewport.MSAA_4X
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(vp)
	var amb := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.16, 0.13, 0.1)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.85, 0.8, 0.72)
	env.ambient_light_energy = 0.7
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	amb.environment = env
	vp.add_child(amb)
	var sol := DirectionalLight3D.new()
	sol.light_energy = 1.1
	sol.rotation = Vector3(-0.5, 0.5, 0)
	vp.add_child(sol)
	var cam := Camera3D.new()
	cam.fov = 30.0
	cam.near = 0.05
	vp.add_child(cam)
	for k in 12:
		var R: Array = CV.ROUPAS[k % CV.ROUPAS.size()]
		var info: Dictionary = (R[1] as Dictionary).duplicate(true)
		var corpo: Node3D = m.modelo(str(R[0]))
		corpo.get_parent().remove_child(corpo)
		vp.add_child(corpo)
		corpo.position = Vector3.ZERO
		corpo.rotation = Vector3.ZERO
		Aparencia.aplicar(corpo, {"cabelo": CABELOS[k], "roupa": info.tinta.roupa, "calca": info.tinta.calca, "pele": PELES[k], "altura": 1.0})
		VisualNpc.vestir(corpo, "", info)
		var cab := Vector3(0, 1.45, 0)
		var esq: Skeleton3D = m.esqueleto(corpo)
		if esq:
			for i in esq.get_bone_count():
				var nb := esq.get_bone_name(i).to_lower()
				if nb.ends_with("head") or nb == "cabeca":
					cab = esq.global_transform * esq.get_bone_global_rest(i).origin
					break
		cam.look_at_from_position(cab + Vector3(0, 0.03, 0.62), cab + Vector3(0, 0.02, 0), Vector3.UP)
		await create_timer(1.0).timeout
		await RenderingServer.frame_post_draw
		vp.get_texture().get_image().save_png("/tmp/povo/povo_%d.png" % (k + 1))
		print("FOTO povo_", k + 1)
		corpo.queue_free()
		await _esp(3)
	quit()
