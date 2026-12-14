extends Node3D
# Dragão boss do Tripo (André 2026-12-14: "experimentar ele como o dragão final lá do World Boss" + "skill de fogo que ele
# solte pela boca"). Quadrúpede com asas, rig do próprio Tripo (65 ossos, sem animação): tudo é animado aqui no código
# (respirar, andar, asas, cauda, mordida, rugido, apanhar, morrer) e o sopro de fogo é partícula + luz + dano em cone.
# Brilho do fogo do corpo = textura de emissão tirada dos pixels de fogo (fontes tripo/dragao-boss/brilho_dragao.py).
# Mesma API do monstro_tripo.gd (main.gd não sabe a diferença). Nada disso entra no Age of Embers sem o OK do André.

const SHADER := preload("res://monstro.gdshader")

var nome := "Dragão das Cinzas"
var arquivo := "res://dragao_boss.glb"
var escala := 7.0
var vida_max := 9000.0
var dano := Vector2(110, 170) # mordida
var dano_fogo := Vector2(38, 52) # a cada 0,25 s dentro do jato
var raio := 1.6
var alcance := 4.6
var vel_andar := 1.6
var vel_correr := 4.2
var ve := 22.0
var corrente := 40.0
var brilho_forca := 2.2
var fogo_alcance := 11.0
var fogo_angulo := 20.0 # meia abertura do cone, graus

var vida := 0.0
var casa := Vector3.ZERO
var estado := "vagar" # vagar, perseguir, mordida, sopro, rugir, apanhar, morto, voltar
var t := 0.0
var t_estado := 0.0 # tempo dentro do estado atual
var dur_estado := 1.0
var alvo_vagar := Vector3.ZERO
var cd := 0.0
var cd_fogo := 3.0
var golpes_levados := 0
var corpo_no: Node3D
var sk: Skeleton3D
var barra: Node3D
var barra_cheia: MeshInstance3D
var alto := 3.7
var principal
var _acertou := false
var _tique_fogo := 0.0
var _vel_atual := 0.0
var _fase_passo := 0.0
var _tempo := 0.0
var _mats: Array[ShaderMaterial] = []
var _boca: Node3D
var _fogo: CPUParticles3D
var _fumaca: CPUParticles3D
var _luz: OmniLight3D
var _giro_sopro := 0.0 # varredura do pescoço durante o sopro

# ossos (nomes do rig do Tripo; esqueleto: frente = +X, cima = +Y, lado esquerdo = +Z)
var B := {}
var _rest := {} # osso -> [rotação local de descanso, base global de descanso]
const OSSOS := {
	"raiz": "tripo__Root", "peito1": "bone_1", "peito2": "bone_2", "pescoco": "tripo__Head_0", "cabeca": "tripo__Head_1",
	"ombro_d": "bone_4", "cotov_d": "bone_5", "pulso_d": "bone_6",
	"ombro_e": "bone_8", "cotov_e": "bone_9", "pulso_e": "bone_10",
	"quadril_d": "bone_46", "joelho_d": "bone_47", "tornoz_d": "bone_48",
	"quadril_e": "tripo__Tail_1", "joelho_e": "tripo__Tail_2", "tornoz_e": "bone_54",
	"asa_e": "bone_19", "asa_e2": "bone_20", "asa_d": "bone_27", "asa_d2": "bone_28",
}
const CAUDA := ["bone_35", "bone_36", "bone_37", "bone_38", "bone_39", "bone_40", "bone_41", "bone_42", "bone_43"]
const LADO := Vector3(0, 0, 1) # eixo de "levantar" (rotação no plano de frente/cima)
const CIMA := Vector3(0, 1, 0)
const FRENTE := Vector3(1, 0, 0)
const BOCA_MALHA := Vector3(0.0009, 0.372, 0.463) # ponta do focinho na malha em descanso (calculada pela pele)

func preparar(cfg: Dictionary, pos: Vector3, dono) -> void:
	principal = dono
	for k in cfg:
		set(k, cfg[k])
	casa = pos
	position = pos
	vida = vida_max
	corpo_no = (load(arquivo) as PackedScene).instantiate()
	corpo_no.scale = Vector3.ONE * escala
	add_child(corpo_no)
	sk = corpo_no.find_children("*", "Skeleton3D", true, false)[0]
	for chave in OSSOS:
		_registrar(chave, OSSOS[chave])
	for n in CAUDA:
		_registrar(n, n)
	var aabb := AABB()
	for m in corpo_no.find_children("*", "MeshInstance3D", true, false):
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		aabb = m.get_aabb()
	alto = aabb.end.y * escala
	_estilo()
	_barra()
	_montar_fogo()
	estado = "rugir"
	t_estado = 0.0
	dur_estado = 2.2
	alvo_vagar = casa

func _registrar(chave: String, osso: String) -> void:
	var i := sk.find_bone(osso)
	if i < 0:
		i = sk.find_bone(osso.replace("__", "::"))
	if i < 0:
		push_warning("dragão: osso não achado " + osso)
		return
	B[chave] = i
	_rest[i] = [sk.get_bone_rest(i).basis.get_rotation_quaternion(), sk.get_bone_global_rest(i).basis.orthonormalized()]

# gira o osso em torno de um eixo do esqueleto (não do osso), a partir da pose de descanso
func _girar(chave: String, eixo: Vector3, ang: float, junto := Quaternion.IDENTITY) -> Quaternion:
	if not B.has(chave):
		return junto
	var i: int = B[chave]
	var g: Basis = _rest[i][1]
	return junto * Quaternion((g.inverse() * eixo).normalized(), ang)

func _por(chave: String, q: Quaternion) -> void:
	if B.has(chave):
		var i: int = B[chave]
		sk.set_bone_pose_rotation(i, _rest[i][0] * q)

func _estilo() -> void:
	var contorno := StandardMaterial3D.new()
	contorno.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	contorno.cull_mode = BaseMaterial3D.CULL_FRONT
	contorno.grow = true
	contorno.grow_amount = 0.004
	contorno.albedo_color = Color(0.08, 0.05, 0.04)
	for mi in corpo_no.find_children("*", "MeshInstance3D", true, false):
		for i in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(i)
			if not (m is BaseMaterial3D):
				continue
			var s := ShaderMaterial.new()
			s.shader = SHADER
			s.set_shader_parameter("textura", m.albedo_texture)
			s.set_shader_parameter("borda_forca", 0.18)
			s.set_shader_parameter("borda_cor", Color(1.0, 0.5, 0.25))
			if m.emission_texture:
				s.set_shader_parameter("brilho", m.emission_texture)
				s.set_shader_parameter("brilho_forca", brilho_forca)
			s.next_pass = contorno
			mi.set_surface_override_material(i, s)
			_mats.append(s)

func _barra() -> void:
	barra = Node3D.new()
	add_child(barra)
	barra.position.y = alto + 0.6
	var rotulo := Label3D.new()
	rotulo.text = nome
	rotulo.font_size = 64
	rotulo.outline_size = 16
	rotulo.modulate = Color(1, 0.7, 0.4)
	rotulo.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	rotulo.position.y = 0.3
	barra.add_child(rotulo)
	for i in 2:
		var mi := MeshInstance3D.new()
		var q := QuadMesh.new()
		q.size = Vector2(2.4, 0.16)
		mi.mesh = q
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		m.albedo_color = Color(0.08, 0.05, 0.04, 0.85) if i == 0 else Color(0.95, 0.35, 0.1)
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA if i == 0 else BaseMaterial3D.TRANSPARENCY_DISABLED
		m.render_priority = i
		m.no_depth_test = true
		mi.material_override = m
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		barra.add_child(mi)
		if i == 1:
			barra_cheia = mi

# boca presa no osso da cabeça; o jato sai para a frente do focinho (-Z da boca)
func _montar_fogo() -> void:
	var anexo := BoneAttachment3D.new()
	anexo.bone_name = sk.get_bone_name(B.get("cabeca", 0))
	sk.add_child(anexo)
	_boca = Node3D.new()
	anexo.add_child(_boca)
	# em descanso: ponta do focinho e frente do corpo (+Z) no espaço do corpo
	var p_corpo := corpo_no.transform * BOCA_MALHA
	var frente := (corpo_no.transform.basis * Vector3(0, -0.12, 1)).normalized()
	var alvo := Transform3D(Basis.looking_at(frente, Vector3.UP), p_corpo)
	var caminho := Transform3D()
	var n: Node = sk
	while n != corpo_no:
		caminho = (n as Node3D).transform * caminho
		n = n.get_parent()
	_boca.transform = (corpo_no.transform * caminho * sk.get_bone_global_rest(B.get("cabeca", 0))).affine_inverse() * alvo

	var bolinha := GradientTexture2D.new()
	var gr := Gradient.new()
	gr.set_color(0, Color(1, 1, 1, 1))
	gr.set_color(1, Color(1, 1, 1, 0))
	bolinha.gradient = gr
	bolinha.fill = GradientTexture2D.FILL_RADIAL
	bolinha.fill_from = Vector2(0.5, 0.5)
	bolinha.fill_to = Vector2(0.5, 0.0)
	bolinha.width = 64
	bolinha.height = 64

	_fogo = _particulas(bolinha, false)
	_fogo.amount = 140
	_fogo.lifetime = 0.62
	_fogo.spread = 9.0
	_fogo.initial_velocity_min = 15.0
	_fogo.initial_velocity_max = 19.0
	_fogo.damping_min = 6.0
	_fogo.damping_max = 9.0
	_fogo.gravity = Vector3(0, 2.5, 0)
	var cs := Curve.new()
	cs.add_point(Vector2(0, 0.25))
	cs.add_point(Vector2(0.5, 1.4))
	cs.add_point(Vector2(1, 2.2))
	_fogo.scale_amount_curve = cs
	_fogo.scale_amount_min = 0.9
	_fogo.scale_amount_max = 1.3
	var cr := Gradient.new()
	cr.offsets = PackedFloat32Array([0.0, 0.18, 0.5, 0.8, 1.0])
	cr.colors = PackedColorArray([Color(1, 0.95, 0.6, 0.9), Color(1, 0.7, 0.15, 0.85), Color(1, 0.38, 0.06, 0.7), Color(0.75, 0.15, 0.03, 0.4), Color(0.15, 0.06, 0.03, 0)])
	_fogo.color_ramp = cr
	add_child(_fogo)

	_fumaca = _particulas(bolinha, false)
	_fumaca.amount = 24
	_fumaca.lifetime = 1.4
	_fumaca.spread = 14.0
	_fumaca.initial_velocity_min = 7.0
	_fumaca.initial_velocity_max = 10.0
	_fumaca.damping_min = 4.0
	_fumaca.damping_max = 5.0
	_fumaca.gravity = Vector3(0, 2.0, 0)
	var cs2 := Curve.new()
	cs2.add_point(Vector2(0, 0.6))
	cs2.add_point(Vector2(1, 3.2))
	_fumaca.scale_amount_curve = cs2
	var cr2 := Gradient.new()
	cr2.offsets = PackedFloat32Array([0.0, 0.3, 1.0])
	cr2.colors = PackedColorArray([Color(0.4, 0.33, 0.28, 0), Color(0.36, 0.3, 0.27, 0.28), Color(0.3, 0.27, 0.25, 0)])
	_fumaca.color_ramp = cr2
	add_child(_fumaca)

	_luz = OmniLight3D.new()
	_luz.light_color = Color(1, 0.55, 0.2)
	_luz.omni_range = 12.0
	_luz.light_energy = 0.0
	_luz.shadow_enabled = false
	add_child(_luz)

func _particulas(tex: Texture2D, somar: bool) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	p.emitting = false
	p.local_coords = false
	p.direction = Vector3(0, 0, -1)
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	p.emission_sphere_radius = 0.25
	var q := QuadMesh.new()
	q.size = Vector2(1, 1)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD if somar else BaseMaterial3D.BLEND_MODE_MIX
	m.vertex_color_use_as_albedo = true
	m.albedo_texture = tex
	m.disable_receive_shadows = true
	q.material = m
	p.mesh = q
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return p

func vivo() -> bool:
	return estado != "morto"

func centro() -> Vector3:
	return global_position + Vector3(0, alto * 0.5, 0)

func levar(qto: float) -> void:
	if not vivo():
		return
	vida = max(0.0, vida - qto)
	golpes_levados += 1
	_atualizar_barra()
	if vida <= 0.0:
		_mudar("morto", 12.0)
		_soprar(false)
		barra.visible = false
		return
	if estado in ["vagar", "voltar"]:
		_mudar("rugir", 2.2)
	elif golpes_levados % 8 == 0 and estado in ["perseguir"]: # boss só se encolhe de vez em quando
		_mudar("apanhar", 0.6)

func _atualizar_barra() -> void:
	var k := vida / vida_max
	barra_cheia.scale.x = max(0.001, k)
	barra_cheia.position.x = -(1.0 - k) * 1.2

func reviver() -> void:
	vida = vida_max
	golpes_levados = 0
	global_position = casa
	corpo_no.rotation = Vector3.ZERO
	corpo_no.position = Vector3.ZERO
	barra.visible = true
	visible = true
	_atualizar_barra()
	_mudar("rugir", 2.2)

func _mudar(e: String, dur: float) -> void:
	estado = e
	t_estado = 0.0
	dur_estado = dur
	_acertou = false

func _virar_para(p: Vector3, dt: float, rapido := 2.2) -> void:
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
	var v := vel * clampf(frente.dot(d.normalized()) + 0.3, 0.0, 1.0)
	global_position += frente * v * dt
	_vel_atual = v

func _soprar(ligar: bool) -> void:
	_fogo.emitting = ligar
	_fumaca.emitting = ligar

func passo(dt: float, heroi_pos: Vector3, heroi_vivo: bool) -> void:
	_tempo += dt
	t -= dt
	t_estado += dt
	cd -= dt
	cd_fogo -= dt
	_vel_atual = 0.0
	var dh := heroi_pos - global_position
	dh.y = 0
	var dist := dh.length()
	match estado:
		"morto":
			if t_estado > dur_estado - 3.0:
				visible = int(t_estado * 8.0) % 2 == 0 if t_estado < dur_estado - 1.5 else false
			if t_estado >= dur_estado:
				reviver()
		"rugir", "apanhar":
			if heroi_vivo:
				_virar_para(heroi_pos, dt, 1.5)
			if t_estado >= dur_estado:
				_mudar("perseguir" if heroi_vivo else "voltar", 0.0)
		"mordida":
			_virar_para(heroi_pos, dt, 1.5)
			if not _acertou and t_estado >= dur_estado * 0.5:
				_acertou = true
				var frente := Vector3(sin(rotation.y), 0, cos(rotation.y))
				if heroi_vivo and dist < alcance + 0.6 and frente.dot(dh.normalized()) > 0.5:
					principal.heroi_apanha(randf_range(dano.x, dano.y), self)
			if t_estado >= dur_estado:
				_mudar("perseguir", 0.0)
				cd = randf_range(0.8, 1.6)
		"sopro":
			_passo_sopro(dt, heroi_pos, heroi_vivo)
		"vagar", "voltar":
			if heroi_vivo and dist < ve and estado == "vagar":
				_mudar("rugir", 2.2)
				return
			if estado == "voltar" and global_position.distance_to(casa) < 2.0:
				_mudar("vagar", 0.0)
			if t <= 0.0:
				t = randf_range(4.0, 8.0)
				alvo_vagar = casa + Vector3(randf_range(-8, 8), 0, randf_range(-8, 8))
			var ir := casa if estado == "voltar" else alvo_vagar
			if global_position.distance_to(ir) > 1.0:
				_andar_para(ir, vel_correr if estado == "voltar" else vel_andar, dt)
		"perseguir":
			if not heroi_vivo or global_position.distance_to(casa) > corrente:
				_mudar("voltar", 0.0)
				return
			# o jato de fogo é a skill dele: de média distância, ou de vez em quando colado no herói
			if cd_fogo <= 0.0 and dist < fogo_alcance - 1.0 and (dist > alcance + 0.5 or randf() < 0.012):
				_mudar("sopro", 4.2)
				_giro_sopro = 0.0
				return
			if dist <= alcance:
				_virar_para(heroi_pos, dt, 2.5)
				if cd <= 0.0:
					_mudar("mordida", 1.1)
			else:
				var correr := dist > 7.0
				_andar_para(heroi_pos, vel_correr if correr else vel_andar * 1.3, dt)
	_animar(dt)

# sopro: 0,9 s enchendo (cabeça sobe, peito incha), 2,6 s de jato varrendo, 0,7 s fechando
func _passo_sopro(dt: float, heroi_pos: Vector3, heroi_vivo: bool) -> void:
	const ENCHE := 0.9
	const JATO := 2.6
	if t_estado < ENCHE:
		_virar_para(heroi_pos, dt, 2.5)
	elif t_estado < ENCHE + JATO:
		if not _fogo.emitting:
			_soprar(true)
		_virar_para(heroi_pos, dt, 0.9) # vira devagar: dá para fugir correndo de lado
		_giro_sopro = sin((t_estado - ENCHE) / JATO * TAU) * 0.35
		_tique_fogo -= dt
		if _tique_fogo <= 0.0:
			_tique_fogo = 0.25
			if heroi_vivo and _no_cone(heroi_pos):
				principal.heroi_apanha(randf_range(dano_fogo.x, dano_fogo.y), self)
	else:
		if _fogo.emitting:
			_soprar(false)
	var acesa := t_estado > ENCHE and t_estado < ENCHE + JATO + 0.2
	_luz.light_energy = (3.0 + sin(_tempo * 37.0) * 0.8 + sin(_tempo * 13.0) * 0.6) if acesa else move_toward(_luz.light_energy, 0.0, dt * 10.0)
	if t_estado >= dur_estado:
		_soprar(false)
		_mudar("perseguir", 0.0)
		cd_fogo = randf_range(7.0, 10.0)
		cd = 0.6

func _no_cone(p: Vector3) -> bool:
	var o := _boca.global_position
	var dir := -_boca.global_transform.basis.z
	var v := p + Vector3(0, 0.9, 0) - o
	var vh := Vector2(v.x, v.z)
	var dirh := Vector2(dir.x, dir.z)
	if vh.length() > fogo_alcance or vh.length() < 0.01 or dirh.length() < 0.01:
		return false
	return rad_to_deg(abs(dirh.angle_to(vh))) < fogo_angulo or vh.length() < 2.0

# ---------------- animação procedural ----------------
func _animar(dt: float) -> void:
	var tt := _tempo
	var resp := sin(tt * 1.1) # respiração (lenta: bicho grande)
	# andar: trote diagonal (pata dianteira direita junto da traseira esquerda)
	var anda := clampf(_vel_atual / vel_correr, 0.0, 1.0)
	# passos de monstro (André 2026-12-14: "parecendo um ratinho... queria passos mais lentos, buf, buf"): a cadência
	# vem do tamanho da passada (PASSADA m por ciclo), não da velocidade crua; mesma velocidade, passos longos e pesados
	_fase_passo += dt * _vel_atual / PASSADA
	var f := _fase_passo * TAU
	_fase_asa += dt * TAU * (0.38 + 0.12 * anda) # asas batendo devagar (uma batida a cada ~2-2,5 s)
	var amp := 0.24 + anda * 0.3
	var pd := sin(f)
	var pe := sin(f + PI)
	var dobra := func(s: float) -> float: return max(0.0, s) * (0.35 + anda * 0.45)
	var mexendo := 1.0 if _vel_atual > 0.05 else 0.0
	_mexendo = move_toward(_mexendo, mexendo, dt * 4.0)
	var m := _mexendo

	# corpo
	var pesc := 0.0 # levanta a cabeça (+) / abaixa (-)
	var pesc_giro := 0.0
	var cab := 0.0
	var asa := 0.04 * resp # + = asas para cima
	var asa2 := 0.0
	var peito := 0.015 * resp
	var queda := 0.0
	match estado:
		"rugir":
			var k := clampf(t_estado / 0.5, 0.0, 1.0) * clampf((dur_estado - t_estado) / 0.5, 0.0, 1.0)
			pesc = 0.55 * k
			cab = 0.25 * k
			asa = k * (0.25 + 0.4 * sin(t_estado * 3.2))
			asa2 = k * 0.3 * sin(t_estado * 3.2 - 0.9)
			peito = 0.06 * k
		"mordida":
			var u := t_estado / dur_estado
			if u < 0.4:
				pesc = 0.35 * (u / 0.4)
				cab = 0.2 * (u / 0.4)
			elif u < 0.55:
				var w := (u - 0.4) / 0.15
				pesc = lerpf(0.35, -0.45, w)
				cab = lerpf(0.2, -0.25, w)
			else:
				var w := (u - 0.55) / 0.45
				pesc = lerpf(-0.45, 0.0, w)
				cab = lerpf(-0.25, 0.0, w)
			asa = 0.12 * sin(u * PI)
		"sopro":
			var s := t_estado
			if s < 0.9:
				var w := s / 0.9
				pesc = 0.5 * w
				cab = 0.2 * w
				peito = 0.09 * w
				asa = 0.3 * w
			elif s < 3.5:
				pesc = 0.05
				cab = -0.12 + 0.04 * sin(tt * 25.0)
				pesc_giro = _giro_sopro
				peito = 0.04
				asa = 0.3 + 0.06 * sin(tt * 2.6)
			else:
				var w := clampf((s - 3.5) / 0.7, 0.0, 1.0)
				pesc = lerpf(0.05, 0.0, w)
				asa = lerpf(0.3, 0.0, w)
		"apanhar":
			var k := sin(clampf(t_estado / dur_estado, 0.0, 1.0) * PI)
			pesc = 0.3 * k
			cab = 0.3 * k
			asa = -0.15 * k
		"morto":
			queda = clampf(t_estado / 1.4, 0.0, 1.0)
			pesc = -0.5 * queda
			cab = -0.3 * queda
			asa = -0.35 * queda
	# andando, a cabeça balança e as asas batem de leve
	pesc += m * 0.06 * sin(f * 2.0)
	asa += m * (0.08 + anda * 0.22) * sin(_fase_asa)
	asa2 += m * (0.05 + anda * 0.15) * sin(_fase_asa - 0.9)

	_por("peito1", _girar("peito1", LADO, peito))
	_por("pescoco", _girar("pescoco", LADO, pesc + 0.03 * resp, _girar("pescoco", CIMA, pesc_giro)))
	_por("cabeca", _girar("cabeca", LADO, cab, _girar("cabeca", CIMA, pesc_giro * 0.5)))
	# asas: a esquerda (+Z) sobe com giro negativo em X, a direita com positivo
	_por("asa_e", _girar("asa_e", FRENTE, -asa))
	_por("asa_d", _girar("asa_d", FRENTE, asa))
	_por("asa_e2", _girar("asa_e2", FRENTE, -asa2))
	_por("asa_d2", _girar("asa_d2", FRENTE, asa2))
	# pernas
	var morto_k := queda
	_por("ombro_d", _girar("ombro_d", LADO, m * amp * pd))
	_por("cotov_d", _girar("cotov_d", LADO, -m * dobra.call(pd) + morto_k * 0.6))
	_por("ombro_e", _girar("ombro_e", LADO, m * amp * pe))
	_por("cotov_e", _girar("cotov_e", LADO, -m * dobra.call(pe) + morto_k * 0.6))
	_por("quadril_d", _girar("quadril_d", LADO, m * amp * pe))
	_por("joelho_d", _girar("joelho_d", LADO, m * dobra.call(pe) - morto_k * 0.5))
	_por("quadril_e", _girar("quadril_e", LADO, m * amp * pd))
	_por("joelho_e", _girar("joelho_e", LADO, m * dobra.call(pd) - morto_k * 0.5))
	# cauda: onda que corre da base até a ponta
	for i in CAUDA.size():
		var fase := tt * (1.1 + anda * 0.9) - i * 0.55
		var a := (0.05 + 0.02 * i) * sin(fase) * (1.0 - queda * 0.8)
		var lev := 0.02 * sin(fase * 0.5 + 1.0)
		_por(CAUDA[i], _girar(CAUDA[i], CIMA, a, _girar(CAUDA[i], LADO, lev)))
	# corpo sobe e desce no passo; morrendo, tomba de lado
	# a cada pisada o corpo afunda de uma vez e sobe devagar (peso)
	var pisa := pow(1.0 - abs(sin(f)), 3.0)
	corpo_no.position.y = m * (0.09 * abs(sin(f)) - 0.05 * pisa) + 0.03 * resp - queda * 0.25
	corpo_no.rotation.z = queda * 1.25
	# brilho do fogo do corpo pulsa (mais forte enchendo/soltando fogo)
	var forte := brilho_forca * (1.0 + 0.15 * sin(tt * 2.3))
	if estado == "sopro":
		forte *= 1.5
	elif estado == "morto":
		forte *= 1.0 - queda * 0.8
	for s in _mats:
		s.set_shader_parameter("brilho_forca", forte)
	# o jato segue a boca (sem herdar a escala do modelo)
	var bt := Transform3D(_boca.global_transform.basis.orthonormalized(), _boca.global_position)
	_fogo.global_transform = bt
	_fumaca.global_transform = bt
	_luz.global_position = bt * Vector3(0, 0, -3.0)

var _mexendo := 0.0
var _fase_asa := 0.0
const PASSADA := 5.0 # m andados por ciclo de passo (o dragão tem escala 7)
