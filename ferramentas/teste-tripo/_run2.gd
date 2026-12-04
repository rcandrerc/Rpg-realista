extends Node3D
# só no PC: lobo de lado (andar e galope), sem andar pelo mapa
func _ready():
	var l = load("res://lobo_lava.gd").new()
	add_child(l)
	var env = WorldEnvironment.new(); env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR; env.environment.background_color = Color(0.6,0.65,0.7)
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color(1,1,1); env.environment.ambient_light_energy = 0.5
	add_child(env)
	var sol = DirectionalLight3D.new(); sol.rotation_degrees = Vector3(-50, -30, 0); add_child(sol)
	var c = Camera3D.new(); add_child(c)
	c.position = Vector3(4.2, 0.8, 0.0); c.look_at(Vector3(0, 0.65, 0))
	for nome in ["parado", "andar", "galope"]:
		var mis = {"parado": 0.0, "andar": 0.4, "galope": 1.0}[nome]
		for f in 40:
			l.mover(mis); await get_tree().process_frame
		for k in 10:
			l.mover(mis)
			await get_tree().process_frame
			await RenderingServer.frame_post_draw
			get_viewport().get_texture().get_image().save_png("/tmp/lobo/l_%s_%d.png" % [nome, k])
			l.mover(mis); await get_tree().process_frame
	get_tree().quit()
