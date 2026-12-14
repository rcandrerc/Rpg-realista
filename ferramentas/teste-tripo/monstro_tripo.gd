extends Node3D
# Monstro do Tripo como mob na pracinha (André 2026-12-08: demônio e dragão humanoide "pra eu lutar contra lá").
# Malha do Tripo com esqueleto mixamorig e as animações de monstro do jogo (golpes.json.gz), montada nas fontes em
# tripo/demonio e tripo/dragao-humanoide. Comportamento simples igual a um mob do jogo: vaga perto de casa, vê o herói,
# corre até ele, golpeia (acerto em 45% do golpe, como COMBATE.acerto), apanha, morre e volta depois de um tempo.
# Nada aqui entra no Age of Embers sem o OK do André.

const SHADER := preload("res://monstro.gdshader")

var nome := "Monstro"
var arquivo := ""
var vida_max := 1200.0
var dano := Vector2(60, 100)
var raio := 0.6 # corpo (colisão e alcance)
var alcance := 2.3
var vel_andar := 1.3
var vel_correr := 3.6
var ve := 14.0 # distância em que vê o herói
var corrente := 30.0 # longe de casa assim, desiste e volta
var cor_olho := Color("ff3a2a")
var brilho_forca := 1.4
var escala := 1.0
var altura := 0.0 # > 0: escala o modelo até essa altura (m)
# bola de fogo de longe (líder do bando, ideia do André 2026-12-14): cai onde o herói estava, círculo de aviso no chão
var tiro := false
var tiro_dano := Vector2(90, 140)
var tiro_raio := 2.4
var tiro_cd := 6.0
var _cd_tiro := 2.0

var vida := 0.0
var casa := Vector3.ZERO
var estado := "vagar" # vagar, perseguir, golpe, apanhar, morto, voltar
var t := 0.0
var alvo_vagar := Vector3.ZERO
var cd := 0.0
var golpes_levados := 0
var corpo_no: Node3D
var ap: AnimationPlayer
var barra: Node3D
var barra_fundo: MeshInstance3D
var barra_cheia: MeshInstance3D
var alto := 2.4
var _golpe_ate := 0.0
var _acerto_em := 0.0
var _acertou := false
var principal # main.gd (herói, dano no herói)

func preparar(cfg: Dictionary, pos: Vector3, dono) -> void:
	principal = dono
	for k in cfg:
		set(k, cfg[k])
	casa = pos
	position = pos
	vida = vida_max
	var cena: PackedScene = load(arquivo)
	corpo_no = cena.instantiate()
	add_child(corpo_no)
	corpo_no.scale = Vector3.ONE * escala
	ap = _achar_anim(corpo_no)
	for n in ["parada", "alerta", "andar", "corrida"]:
		if ap and ap.has_animation(n):
			ap.get_animation(n).loop_mode = Animation.LOOP_LINEAR
	var aabb := AABB()
	var primeiro := true
	for m in corpo_no.find_children("*", "MeshInstance3D", true, false):
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		var b: AABB = (corpo_no.global_transform.affine_inverse() * m.global_transform) * m.get_aabb()
		aabb = b if primeiro else aabb.merge(b)
		primeiro = false
	alto = aabb.end.y if not primeiro else 2.4
	if altura > 0.0 and alto > 0.01:
		corpo_no.scale = Vector3.ONE * altura / alto
		alto = altura
	else:
		alto *= escala
	_estilo()
	_barra()
	_tocar("rugir" if ap and ap.has_animation("rugir") else "parada", 0.0)
	t = 2.0
	alvo_vagar = casa

func _achar_anim(n: Node) -> AnimationPlayer:
	if n is AnimationPlayer:
		return n
	for c in n.get_children():
		var a := _achar_anim(c)
		if a:
			return a
	return null

# mesmo visual dos monstros do Mixamo no jogo (estilo_mixamo do main.gd: 3 faixas de luz, borda quente, contorno, olhos)
func _estilo() -> void:
	var contorno := StandardMaterial3D.new()
	contorno.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	contorno.cull_mode = BaseMaterial3D.CULL_FRONT
	contorno.grow = true
	contorno.grow_amount = 0.02
	contorno.albedo_color = Color(0.1, 0.07, 0.06)
	for mi in corpo_no.find_children("*", "MeshInstance3D", true, false):
		for i in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(i)
			if not (m is BaseMaterial3D):
				continue
			var s := ShaderMaterial.new()
			s.shader = SHADER
			s.set_shader_parameter("textura", m.albedo_texture)
			s.set_shader_parameter("borda_forca", 0.15)
			if m.emission_texture:
				s.set_shader_parameter("brilho", m.emission_texture)
				s.set_shader_parameter("brilho_forca", brilho_forca)
			s.next_pass = contorno
			mi.set_surface_override_material(i, s)
	for o in corpo_no.find_children("olho_*", "", true, false):
		var p := MeshInstance3D.new()
		var esf := SphereMesh.new()
		esf.radius = 0.022
		esf.height = 0.044
		esf.radial_segments = 8
		esf.rings = 4
		p.mesh = esf
		var mo := StandardMaterial3D.new()
		mo.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mo.albedo_color = cor_olho
		mo.emission_enabled = true
		mo.emission = cor_olho
		mo.emission_energy_multiplier = 2.0
		p.material_override = mo
		p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		o.add_child(p)

func _barra() -> void:
	barra = Node3D.new()
	add_child(barra)
	barra.position.y = alto + 0.35
	var rotulo := Label3D.new()
	rotulo.text = nome
	rotulo.font_size = 44
	rotulo.outline_size = 12
	rotulo.modulate = Color(1, 0.82, 0.7)
	rotulo.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	rotulo.position.y = 0.2
	barra.add_child(rotulo)
	for i in 2:
		var mi := MeshInstance3D.new()
		var q := QuadMesh.new()
		q.size = Vector2(1.0, 0.09)
		mi.mesh = q
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		m.albedo_color = Color(0.08, 0.05, 0.04, 0.85) if i == 0 else Color(0.85, 0.22, 0.16)
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA if i == 0 else BaseMaterial3D.TRANSPARENCY_DISABLED
		m.render_priority = i
		m.no_depth_test = true
		mi.material_override = m
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		barra.add_child(mi)
		if i == 0:
			barra_fundo = mi
		else:
			barra_cheia = mi

func _tocar(n: String, mistura := 0.2, vel := 1.0) -> void:
	if ap == null or not ap.has_animation(n):
		return
	if ap.current_animation != n:
		ap.play(n, mistura)
	ap.speed_scale = vel

func vivo() -> bool:
	return estado != "morto"

func centro() -> Vector3:
	return global_position + Vector3(0, alto * 0.55, 0)

# o herói acertou
func levar(qto: float) -> void:
	if not vivo():
		return
	vida = max(0.0, vida - qto)
	golpes_levados += 1
	_atualizar_barra()
	if vida <= 0.0:
		estado = "morto"
		t = 9.0
		_tocar("morrer", 0.15)
		barra.visible = false
		return
	if estado in ["vagar", "voltar"]:
		estado = "perseguir"
	# apanha (encolhe) a cada 4 golpes, fora do meio de um golpe dele (firmeGolpes do jogo)
	if golpes_levados % 4 == 0 and estado != "golpe":
		estado = "apanhar"
		t = 0.7
		_tocar("apanhar", 0.08)

func _atualizar_barra() -> void:
	var k := vida / vida_max
	barra_cheia.scale.x = max(0.001, k)
	barra_cheia.position.x = -(1.0 - k) * 0.5

func reviver() -> void:
	vida = vida_max
	golpes_levados = 0
	global_position = casa
	estado = "vagar"
	t = 4.0
	barra.visible = true
	_atualizar_barra()
	visible = true
	_tocar("rugir", 0.0)

func _virar_para(p: Vector3, dt: float, rapido := 6.0) -> void:
	var d := p - global_position
	d.y = 0
	if d.length() > 0.05:
		rotation.y = lerp_angle(rotation.y, atan2(d.x, d.z), min(1.0, dt * rapido))

func _andar_para(p: Vector3, vel: float, dt: float) -> void:
	var d := p - global_position
	d.y = 0
	if d.length() < 0.05:
		return
	_virar_para(p, dt)
	var frente := Vector3(sin(rotation.y), 0, cos(rotation.y))
	global_position += frente * vel * dt * clampf(frente.dot(d.normalized()) + 0.3, 0.0, 1.0)

func passo(dt: float, heroi_pos: Vector3, heroi_vivo: bool) -> void:
	t -= dt
	cd -= dt
	_cd_tiro -= dt
	var dh := heroi_pos - global_position
	dh.y = 0
	var dist := dh.length()
	match estado:
		"morto":
			if t < 4.0:
				visible = int(t * 8.0) % 2 == 0 if t > 3.0 else false
			if t <= 0.0:
				reviver()
		"apanhar":
			if t <= 0.0:
				estado = "perseguir"
		"tiro":
			_virar_para(heroi_pos, dt, 4.0)
			var agora2 := Time.get_ticks_msec() / 1000.0
			if not _acertou and agora2 >= _acerto_em:
				_acertou = true
				_lancar(heroi_pos)
			if agora2 >= _golpe_ate:
				estado = "perseguir"
				cd = 0.5
		"golpe":
			_virar_para(heroi_pos, dt, 3.0)
			var agora := Time.get_ticks_msec() / 1000.0
			if not _acertou and agora >= _acerto_em:
				_acertou = true
				var frente := Vector3(sin(rotation.y), 0, cos(rotation.y))
				if heroi_vivo and dist < alcance + 0.5 and frente.dot(dh.normalized()) > 0.3:
					principal.heroi_apanha(randf_range(dano.x, dano.y), self)
			if agora >= _golpe_ate:
				estado = "perseguir"
				cd = randf_range(0.6, 1.3)
		"vagar", "voltar":
			if heroi_vivo and dist < ve and estado == "vagar":
				estado = "perseguir"
				return
			if estado == "voltar" and global_position.distance_to(casa) < 1.5:
				estado = "vagar"
			if t <= 0.0:
				t = randf_range(3.0, 6.0)
				alvo_vagar = casa + Vector3(randf_range(-5, 5), 0, randf_range(-5, 5))
			var ir := casa if estado == "voltar" else alvo_vagar
			if global_position.distance_to(ir) > 0.6:
				var v := vel_correr if estado == "voltar" else vel_andar
				_tocar("corrida" if estado == "voltar" else "andar", 0.25, 1.0)
				_andar_para(ir, v, dt)
			else:
				_tocar("parada", 0.3)
		"perseguir":
			if not heroi_vivo or global_position.distance_to(casa) > corrente:
				estado = "voltar"
				return
			if tiro and _cd_tiro <= 0.0 and dist > alcance + 2.0 and dist < 18.0:
				_atirar()
				return
			if dist <= alcance:
				_virar_para(heroi_pos, dt, 8.0)
				if cd <= 0.0:
					_golpear()
				else:
					_tocar("alerta", 0.25)
			else:
				_tocar("corrida" if dist > 4.0 else "andar", 0.25)
				_andar_para(heroi_pos, vel_correr if dist > 4.0 else vel_andar * 1.3, dt)

func _golpear() -> void:
	var g: String = ["golpe1", "golpe2", "golpe3"].pick_random()
	if ap == null or not ap.has_animation(g):
		return
	estado = "golpe"
	ap.play(g, 0.12)
	ap.speed_scale = 1.0
	var dur := ap.get_animation(g).length
	var agora := Time.get_ticks_msec() / 1000.0
	_golpe_ate = agora + dur
	_acerto_em = agora + dur * 0.45
	_acertou = false

func _atirar() -> void:
	var g := "rugir" if ap and ap.has_animation("rugir") else "golpe1"
	estado = "tiro"
	ap.play(g, 0.12)
	ap.speed_scale = 1.6
	var dur := ap.get_animation(g).length / 1.6
	var agora := Time.get_ticks_msec() / 1000.0
	_golpe_ate = agora + min(dur, 1.6)
	_acerto_em = agora + min(dur, 1.6) * 0.5
	_acertou = false
	_cd_tiro = tiro_cd

# bola de fogo em arco até onde o herói está agora; o círculo no chão avisa onde cai (1,1 s de voo)
func _lancar(alvo: Vector3) -> void:
	var cena: Node = principal
	var ini := global_position + Vector3(0, alto * 0.9, 0)
	var fim := Vector3(alvo.x, global_position.y + 0.05, alvo.z)
	var aviso := MeshInstance3D.new()
	var disco := CylinderMesh.new()
	disco.top_radius = tiro_raio
	disco.bottom_radius = tiro_raio
	disco.height = 0.02
	disco.radial_segments = 32
	aviso.mesh = disco
	var ma := StandardMaterial3D.new()
	ma.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ma.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ma.albedo_color = Color(1, 0.35, 0.1, 0.35)
	aviso.material_override = ma
	aviso.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	cena.add_child(aviso)
	aviso.global_position = fim
	var bola := MeshInstance3D.new()
	var esf := SphereMesh.new()
	esf.radius = 0.35
	esf.height = 0.7
	esf.radial_segments = 12
	esf.rings = 6
	bola.mesh = esf
	var mb := StandardMaterial3D.new()
	mb.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mb.albedo_color = Color(1, 0.6, 0.15)
	mb.emission_enabled = true
	mb.emission = Color(1, 0.45, 0.1)
	mb.emission_energy_multiplier = 3.0
	bola.material_override = mb
	bola.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var luz := OmniLight3D.new()
	luz.light_color = Color(1, 0.5, 0.2)
	luz.light_energy = 2.0
	luz.omni_range = 5.0
	bola.add_child(luz)
	cena.add_child(bola)
	bola.global_position = ini
	var voo := 1.1
	var tw := bola.create_tween()
	tw.tween_method(func(k: float) -> void:
		if is_instance_valid(bola):
			bola.global_position = ini.lerp(fim, k) + Vector3(0, sin(k * PI) * 4.0, 0)
		if is_instance_valid(aviso):
			ma.albedo_color.a = 0.25 + 0.35 * k
		, 0.0, 1.0, voo)
	tw.tween_callback(func() -> void:
		if is_instance_valid(principal) and principal.heroi_vida > 0.0:
			var hp: Vector3 = principal.corpo().global_position
			if Vector2(hp.x - fim.x, hp.z - fim.z).length() < tiro_raio + 0.3:
				principal.heroi_apanha(randf_range(tiro_dano.x, tiro_dano.y), self)
		_explodir(fim)
		bola.queue_free()
		aviso.queue_free())

func _explodir(p: Vector3) -> void:
	var fx := MeshInstance3D.new()
	var esf := SphereMesh.new()
	esf.radius = 1.0
	esf.height = 2.0
	esf.radial_segments = 16
	esf.rings = 8
	fx.mesh = esf
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(1, 0.55, 0.15, 0.85)
	fx.material_override = m
	fx.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	principal.add_child(fx)
	fx.global_position = p
	fx.scale = Vector3.ONE * 0.3
	var tw := fx.create_tween().set_parallel()
	tw.tween_property(fx, "scale", Vector3(tiro_raio, tiro_raio * 0.6, tiro_raio), 0.35)
	tw.tween_property(m, "albedo_color:a", 0.0, 0.45)
	tw.chain().tween_callback(fx.queue_free)
