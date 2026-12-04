extends Node3D
# Teste do personagem do Tripo: praça, espantalho e ela. Joystick anda (empurrar longe = correr),
# arrastar a metade direita gira a câmera, botões Golpe e Magia. Nada aqui entra no Age of Embers.

const MODELO := "res://moca.glb"
const VEL_ANDAR := 1.6
const VEL_CORRER := 4.6

var heroi: Node3D
var anim: AnimationPlayer
var nomes := {} # idle/walk/run/slash/cast -> nome real da animação
var cam: Camera3D
var cam_yaw := 0.0
var cam_pitch := -0.28
var cam_dist := 3.6
var joy_dedo := -1
var joy_centro := Vector2.ZERO
var joy_vec := Vector2.ZERO
var cam_dedo := -1
var cam_ultimo := Vector2.ZERO
var pinca := {}
var acao_ate := 0.0
var espantalho: Node3D
var balanco := 0.0
var fps_label: Label
var solidos := [] # [centro xz, raio]
var joy_base: Panel
var joy_bola: Panel
const JOY_RAIO := 110.0

func _ready() -> void:
	_ambiente()
	_praca()
	_espantalho()
	_heroi()
	_camera()
	_interface()

# ---------------- mundo ----------------
func _ambiente() -> void:
	var ceu := ProceduralSkyMaterial.new()
	ceu.sky_top_color = Color(0.32, 0.52, 0.82)
	ceu.sky_horizon_color = Color(0.78, 0.82, 0.86)
	ceu.ground_horizon_color = Color(0.62, 0.6, 0.55)
	ceu.ground_bottom_color = Color(0.25, 0.24, 0.22)
	ceu.sun_angle_max = 20.0
	var sky := Sky.new()
	sky.sky_material = ceu
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.6
	env.ambient_light_color = Color(0.85, 0.8, 0.74)
	env.ambient_light_sky_contribution = 0.45
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.9
	env.glow_enabled = true
	env.glow_intensity = 0.2
	env.glow_bloom = 0.05
	env.fog_enabled = true
	env.fog_light_color = Color(0.75, 0.8, 0.86)
	env.fog_density = 0.004
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.08
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sol := DirectionalLight3D.new()
	sol.rotation_degrees = Vector3(-48, -35, 0)
	sol.light_energy = 1.15
	sol.light_color = Color(1.0, 0.95, 0.86)
	sol.shadow_enabled = true
	sol.shadow_blur = 1.5
	sol.directional_shadow_max_distance = 30.0
	sol.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	add_child(sol)
	var contra := DirectionalLight3D.new() # luz de recorte atrás (cabelo e ombros)
	contra.rotation_degrees = Vector3(-20, 150, 0)
	contra.light_energy = 0.45
	contra.light_color = Color(0.7, 0.8, 1.0)
	add_child(contra)

func _ruido(freq: float, cor_a: Color, cor_b: Color, normal := false) -> NoiseTexture2D:
	var n := FastNoiseLite.new()
	n.noise_type = FastNoiseLite.TYPE_CELLULAR
	n.frequency = freq
	n.cellular_return_type = FastNoiseLite.RETURN_DISTANCE2_DIV
	var t := NoiseTexture2D.new()
	t.width = 512
	t.height = 512
	t.seamless = true
	t.noise = n
	if normal:
		t.as_normal_map = true
		t.bump_strength = 6.0
	else:
		var g := Gradient.new()
		g.set_color(0, cor_a)
		g.set_color(1, cor_b)
		t.color_ramp = g
	return t

func _praca() -> void:
	# grama em volta
	var grama := MeshInstance3D.new()
	var pg := PlaneMesh.new()
	pg.size = Vector2(120, 120)
	grama.mesh = pg
	var mg := StandardMaterial3D.new()
	var ng := FastNoiseLite.new()
	ng.frequency = 0.05
	var tg := NoiseTexture2D.new()
	tg.seamless = true
	tg.noise = ng
	var gg := Gradient.new()
	gg.set_color(0, Color(0.18, 0.3, 0.1))
	gg.set_color(1, Color(0.35, 0.48, 0.18))
	tg.color_ramp = gg
	mg.albedo_texture = tg
	mg.uv1_scale = Vector3(30, 30, 1)
	mg.roughness = 0.95
	grama.material_override = mg
	add_child(grama)
	# piso de pedra da praça
	var piso := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	cil.top_radius = 14.0
	cil.bottom_radius = 14.2
	cil.height = 0.12
	cil.radial_segments = 64
	piso.mesh = cil
	piso.position.y = 0.06
	var mp := StandardMaterial3D.new()
	mp.albedo_texture = _ruido(0.02, Color(0.24, 0.22, 0.2), Color(0.46, 0.43, 0.39))
	mp.normal_enabled = true
	mp.normal_texture = _ruido(0.02, Color.BLACK, Color.WHITE, true)
	mp.uv1_scale = Vector3(6, 6, 1)
	mp.roughness = 0.85
	piso.material_override = mp
	add_child(piso)
	# fonte no meio-fundo e colunas em volta
	var pedra := StandardMaterial3D.new()
	pedra.albedo_color = Color(0.5, 0.47, 0.43)
	pedra.roughness = 0.8
	pedra.normal_enabled = true
	pedra.normal_texture = mp.normal_texture
	var fonte := MeshInstance3D.new()
	var fc := CylinderMesh.new()
	fc.top_radius = 2.2
	fc.bottom_radius = 2.4
	fc.height = 0.7
	fonte.mesh = fc
	fonte.material_override = pedra
	fonte.position = Vector3(0, 0.45, -8)
	solidos.append([Vector2(0, -8), 2.6])
	add_child(fonte)
	var agua := MeshInstance3D.new()
	var ac := CylinderMesh.new()
	ac.top_radius = 2.0
	ac.bottom_radius = 2.0
	ac.height = 0.05
	agua.mesh = ac
	var ma := StandardMaterial3D.new()
	ma.albedo_color = Color(0.2, 0.4, 0.55, 0.85)
	ma.metallic = 0.3
	ma.roughness = 0.05
	ma.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	agua.material_override = ma
	agua.position = Vector3(0, 0.78, -8)
	add_child(agua)
	for i in 10:
		var a := TAU * i / 10.0
		var col := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.3
		cm.bottom_radius = 0.38
		cm.height = 4.0
		col.mesh = cm
		col.material_override = pedra
		col.position = Vector3(cos(a) * 13.0, 2.0, sin(a) * 13.0)
		solidos.append([Vector2(col.position.x, col.position.z), 0.7])
		add_child(col)

func _espantalho() -> void:
	espantalho = Node3D.new()
	espantalho.position = Vector3(0, 0.12, -3.5)
	solidos.append([Vector2(0, -3.5), 0.55])
	add_child(espantalho)
	var madeira := StandardMaterial3D.new()
	madeira.albedo_color = Color(0.4, 0.27, 0.15)
	madeira.roughness = 0.9
	var palha := StandardMaterial3D.new()
	palha.albedo_color = Color(0.85, 0.72, 0.38)
	palha.roughness = 1.0
	var pano := StandardMaterial3D.new()
	pano.albedo_color = Color(0.55, 0.2, 0.15)
	pano.roughness = 0.95
	var corpo := Node3D.new()
	corpo.name = "Corpo"
	espantalho.add_child(corpo)
	var poste := MeshInstance3D.new()
	var pm := CylinderMesh.new()
	pm.top_radius = 0.06
	pm.bottom_radius = 0.07
	pm.height = 2.0
	poste.mesh = pm
	poste.material_override = madeira
	poste.position.y = 1.0
	corpo.add_child(poste)
	var braco := MeshInstance3D.new()
	var bm := CylinderMesh.new()
	bm.top_radius = 0.045
	bm.bottom_radius = 0.045
	bm.height = 1.5
	braco.mesh = bm
	braco.material_override = madeira
	braco.rotation_degrees.z = 90
	braco.position.y = 1.45
	corpo.add_child(braco)
	var tronco := MeshInstance3D.new()
	var tm := CapsuleMesh.new()
	tm.radius = 0.25
	tm.height = 0.8
	tronco.mesh = tm
	tronco.material_override = pano
	tronco.position.y = 1.25
	corpo.add_child(tronco)
	var cabeca := MeshInstance3D.new()
	var cbm := SphereMesh.new()
	cbm.radius = 0.2
	cbm.height = 0.42
	cabeca.mesh = cbm
	cabeca.material_override = palha
	cabeca.position.y = 1.85
	corpo.add_child(cabeca)
	var chapeu := MeshInstance3D.new()
	var chm := CylinderMesh.new()
	chm.top_radius = 0.02
	chm.bottom_radius = 0.32
	chm.height = 0.3
	chapeu.mesh = chm
	chapeu.material_override = palha
	chapeu.position.y = 2.1
	corpo.add_child(chapeu)

# ---------------- ela ----------------
func _heroi() -> void:
	var cena: PackedScene = load(MODELO)
	heroi = cena.instantiate()
	add_child(heroi)
	heroi.position = Vector3(0, 0.12, 0)
	_ajustar_altura(heroi, 1.72)
	anim = _achar_anim(heroi)
	if anim:
		for n in anim.get_animation_list():
			var b := n.to_lower()
			for chave in ["idle", "walk", "run", "slash", "cast"]:
				if b.contains(chave) and not nomes.has(chave):
					nomes[chave] = n
			if b.contains("idle") or b.contains("walk") or b.contains("run"):
				anim.get_animation(n).loop_mode = Animation.LOOP_LINEAR
		print("animações: ", anim.get_animation_list(), " -> ", nomes)
		_tocar("idle")
	for m in _malhas(heroi):
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON

func _ajustar_altura(n: Node3D, alvo: float) -> void:
	var aabb := AABB()
	var primeiro := true
	for m in _malhas(n):
		var b: AABB = m.global_transform * m.get_aabb()
		aabb = b if primeiro else aabb.merge(b)
		primeiro = false
	if aabb.size.y > 0.01:
		var s := alvo / aabb.size.y
		n.scale *= s
		n.position.y += 0.12 - aabb.position.y * s

func _malhas(n: Node) -> Array:
	var r := []
	if n is MeshInstance3D:
		r.append(n)
	for c in n.get_children():
		r.append_array(_malhas(c))
	return r

func _achar_anim(n: Node) -> AnimationPlayer:
	if n is AnimationPlayer:
		return n
	for c in n.get_children():
		var a := _achar_anim(c)
		if a:
			return a
	return null

func _tocar(chave: String, mistura := 0.2) -> void:
	if anim == null or not nomes.has(chave):
		return
	if anim.current_animation != nomes[chave]:
		anim.play(nomes[chave], mistura)

# ---------------- câmera ----------------
func _camera() -> void:
	cam = Camera3D.new()
	cam.fov = 55
	add_child(cam)
	_mover_camera(1.0)

func _mover_camera(t: float) -> void:
	var alvo := heroi.global_position + Vector3(0, 1.2, 0)
	var off := Vector3(0, 0, cam_dist).rotated(Vector3.RIGHT, cam_pitch).rotated(Vector3.UP, cam_yaw)
	cam.global_position = cam.global_position.lerp(alvo + off, t)
	cam.look_at(alvo, Vector3.UP)

# ---------------- interface ----------------
func _interface() -> void:
	var ui := CanvasLayer.new()
	add_child(ui)
	fps_label = Label.new()
	fps_label.position = Vector2(20, 14)
	fps_label.add_theme_font_size_override("font_size", 26)
	fps_label.add_theme_color_override("font_outline_color", Color.BLACK)
	fps_label.add_theme_constant_override("outline_size", 6)
	ui.add_child(fps_label)
	joy_base = _bolinha(JOY_RAIO * 2, Color(1, 1, 1, 0.12))
	joy_bola = _bolinha(90, Color(1, 1, 1, 0.35))
	joy_base.visible = false
	joy_bola.visible = false
	ui.add_child(joy_base)
	ui.add_child(joy_bola)
	var tela := get_viewport().get_visible_rect().size
	ui.add_child(_botao("Golpe", Vector2(tela.x - 200, tela.y - 200), 150, _golpe))
	ui.add_child(_botao("Magia", Vector2(tela.x - 360, tela.y - 150), 120, _magia))
	var dica := Label.new()
	dica.text = "Joystick: esquerda (longe = correr)  ·  Câmera: arraste a direita  ·  Zoom: pinça"
	dica.position = Vector2(20, tela.y - 40)
	dica.add_theme_font_size_override("font_size", 18)
	dica.add_theme_color_override("font_outline_color", Color.BLACK)
	dica.add_theme_constant_override("outline_size", 5)
	ui.add_child(dica)

func _bolinha(d: float, cor: Color) -> Panel:
	var p := Panel.new()
	p.size = Vector2(d, d)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb := StyleBoxFlat.new()
	sb.bg_color = cor
	sb.set_corner_radius_all(int(d / 2))
	sb.border_color = Color(1, 1, 1, 0.5)
	sb.set_border_width_all(2)
	p.add_theme_stylebox_override("panel", sb)
	return p

func _botao(txt: String, pos: Vector2, d: float, f: Callable) -> Button:
	var b := Button.new()
	b.text = txt
	b.position = pos
	b.size = Vector2(d, d)
	b.add_theme_font_size_override("font_size", 28)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.1, 0.1, 0.15, 0.55)
	sb.set_corner_radius_all(int(d / 2))
	sb.border_color = Color(1, 0.85, 0.5, 0.9)
	sb.set_border_width_all(3)
	b.add_theme_stylebox_override("normal", sb)
	b.add_theme_stylebox_override("hover", sb)
	var sp := sb.duplicate()
	sp.bg_color = Color(0.5, 0.35, 0.1, 0.7)
	b.add_theme_stylebox_override("pressed", sp)
	b.pressed.connect(f)
	return b

func _input(ev: InputEvent) -> void:
	var meio := get_viewport().get_visible_rect().size.x * 0.5
	if ev is InputEventScreenTouch:
		if ev.pressed:
			if ev.position.x < meio and joy_dedo == -1:
				joy_dedo = ev.index
				joy_centro = ev.position
				joy_base.visible = true
				joy_bola.visible = true
				joy_base.position = joy_centro - joy_base.size / 2
				joy_bola.position = joy_centro - joy_bola.size / 2
			elif ev.position.x >= meio:
				pinca[ev.index] = ev.position
				if cam_dedo == -1:
					cam_dedo = ev.index
					cam_ultimo = ev.position
		else:
			if ev.index == joy_dedo:
				joy_dedo = -1
				joy_vec = Vector2.ZERO
				joy_base.visible = false
				joy_bola.visible = false
			pinca.erase(ev.index)
			if ev.index == cam_dedo:
				cam_dedo = -1
	elif ev is InputEventScreenDrag:
		if ev.index == joy_dedo:
			var d: Vector2 = ev.position - joy_centro
			if d.length() > JOY_RAIO:
				d = d.normalized() * JOY_RAIO
			joy_vec = d / JOY_RAIO
			joy_bola.position = joy_centro + d - joy_bola.size / 2
		elif pinca.size() >= 2 and pinca.has(ev.index):
			var ks := pinca.keys()
			var antes: float = (pinca[ks[0]] - pinca[ks[1]]).length()
			pinca[ev.index] = ev.position
			var depois: float = (pinca[ks[0]] - pinca[ks[1]]).length()
			cam_dist = clamp(cam_dist * antes / max(depois, 1.0), 1.4, 9.0)
		elif ev.index == cam_dedo:
			var dd: Vector2 = ev.position - cam_ultimo
			cam_ultimo = ev.position
			cam_yaw -= dd.x * 0.006
			cam_pitch = clamp(cam_pitch - dd.y * 0.004, -1.1, 0.25)
			if pinca.has(ev.index):
				pinca[ev.index] = ev.position

func _golpe() -> void:
	if Time.get_ticks_msec() / 1000.0 < acao_ate:
		return
	_virar_para_espantalho()
	_tocar("slash", 0.1)
	var dur := 1.0
	if anim and nomes.has("slash"):
		dur = anim.get_animation(nomes["slash"]).length
	acao_ate = Time.get_ticks_msec() / 1000.0 + dur
	if heroi.global_position.distance_to(espantalho.global_position) < 2.2:
		get_tree().create_timer(dur * 0.45).timeout.connect(_acertar)

func _magia() -> void:
	if Time.get_ticks_msec() / 1000.0 < acao_ate:
		return
	_virar_para_espantalho()
	_tocar("cast", 0.1)
	var dur := 1.2
	if anim and nomes.has("cast"):
		dur = anim.get_animation(nomes["cast"]).length
	acao_ate = Time.get_ticks_msec() / 1000.0 + dur
	get_tree().create_timer(dur * 0.5).timeout.connect(_bola_de_fogo)

func _virar_para_espantalho() -> void:
	var d := espantalho.global_position - heroi.global_position
	d.y = 0
	if d.length() > 0.1:
		heroi.rotation.y = atan2(d.x, d.z)

func _bola_de_fogo() -> void:
	var bola := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.15
	sm.height = 0.3
	bola.mesh = sm
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(1.0, 0.5, 0.15)
	m.emission_enabled = true
	m.emission = Color(1.0, 0.45, 0.1)
	m.emission_energy_multiplier = 6.0
	bola.material_override = m
	var luz := OmniLight3D.new()
	luz.light_color = Color(1, 0.55, 0.2)
	luz.light_energy = 2.0
	luz.omni_range = 3.0
	bola.add_child(luz)
	add_child(bola)
	var ini := heroi.global_position + Vector3(0, 1.3, 0) + heroi.global_transform.basis.z * 0.5
	var fim := espantalho.global_position + Vector3(0, 1.3, 0)
	bola.global_position = ini
	var tw := create_tween()
	tw.tween_property(bola, "global_position", fim, ini.distance_to(fim) / 12.0)
	tw.tween_callback(func(): bola.queue_free(); _acertar())

func _acertar() -> void:
	balanco = 1.0
	var t := Label3D.new()
	t.text = str(randi_range(80, 160))
	t.font_size = 96
	t.modulate = Color(1, 0.9, 0.3)
	t.outline_size = 18
	t.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	t.no_depth_test = true
	add_child(t)
	t.global_position = espantalho.global_position + Vector3(randf_range(-0.3, 0.3), 2.2, 0)
	var tw := create_tween()
	tw.set_parallel()
	tw.tween_property(t, "global_position:y", t.global_position.y + 1.0, 0.8)
	tw.tween_property(t, "modulate:a", 0.0, 0.8)
	tw.chain().tween_callback(t.queue_free)

func _process(dt: float) -> void:
	fps_label.text = "%d FPS" % Engine.get_frames_per_second()
	var agora := Time.get_ticks_msec() / 1000.0
	var teclado := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	var v := joy_vec if joy_vec.length() > teclado.length() else teclado
	if agora >= acao_ate:
		if v.length() > 0.1:
			var correr := v.length() > 0.75
			var dir := Vector3(v.x, 0, v.y).rotated(Vector3.UP, cam_yaw)
			var vel := VEL_CORRER if correr else VEL_ANDAR
			heroi.global_position += dir.normalized() * vel * dt
			var p := Vector2(heroi.global_position.x, heroi.global_position.z)
			if p.length() > 12.5:
				p = p.normalized() * 12.5
			for so in solidos:
				var d: Vector2 = p - so[0]
				if d.length() < so[1]:
					p = so[0] + d.normalized() * so[1]
			heroi.global_position.x = p.x
			heroi.global_position.z = p.y
			var alvo := atan2(dir.x, dir.z)
			heroi.rotation.y = lerp_angle(heroi.rotation.y, alvo, min(1.0, dt * 10.0))
			_tocar("run" if correr else "walk")
		else:
			_tocar("idle")
	# espantalho balança ao apanhar
	if balanco > 0.0:
		balanco = max(0.0, balanco - dt * 1.5)
		espantalho.get_node("Corpo").rotation.x = sin(agora * 25.0) * 0.12 * balanco
	_mover_camera(min(1.0, dt * 8.0))
