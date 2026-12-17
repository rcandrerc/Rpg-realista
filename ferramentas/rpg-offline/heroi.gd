extends Node3D
# A Yukmei: corpo VRoid (yukmei.vrm), animações Mixamo já passadas para o esqueleto dela (anims/yukmei.res),
# arma na mão direita (espada ou cajado na raridade equipada) e traje pela raridade do peitoral.
const VrmCarregar = preload("res://vrm_carregar.gd")
const RoupaTroca = preload("res://roupa_troca.gd")
const CabeloTroca = preload("res://cabelo_troca.gd")
const E = preload("res://estado.gd")
const PoseMontada = preload("res://pose_montada.gd")
const Punho = preload("res://punho.gd")

var corpo: Node3D
var esq: Skeleton3D
var anim: AnimationPlayer
var atual := ""
var acao_ate := 0.0
var mao: BoneAttachment3D
var mao_e: BoneAttachment3D
var cabeca: BoneAttachment3D
var tiara_no: Node3D = null
var tiara_atual := -2
var TIARA_ALT := 0.115
var TIARA_FRENTE := 0.0
var TIARA_R := 0.112
var arma_e: Node3D
const ADAGA_POS_E := Vector3(0.02, 0.07, 0.02)
const ADAGA_ROT_E := Vector3(0, 180, 90)
var arma_no: Node3D
var arma_atual := ""
var traje_atual := ""
var cabelo_atual := ""
var pecas_atuais := {}
var morto := false
# montaria
var cavalo: Node3D
var cav_anim: AnimationPlayer
var cav_atual := ""
var montado := false
var _pose: SkeletonModifier3D
var _punho: SkeletonModifier3D
var _passo := 0.0
const CAV_ESC := 0.27
const SELA := 0.45 # quanto o corpo sobe na sela

var _aura: CPUParticles3D
# aura escolhida na Aparência: faíscas que sobem em volta dela (deixam rastro quando corre)
func por_aura(cor) -> void:
	if cor == null:
		if _aura:
			_aura.queue_free()
			_aura = null
		return
	if _aura == null:
		_aura = CPUParticles3D.new()
		_aura.amount = 40
		_aura.lifetime = 1.4
		_aura.local_coords = false
		_aura.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
		_aura.emission_sphere_radius = 0.45
		_aura.direction = Vector3(0, 1, 0)
		_aura.spread = 25.0
		_aura.initial_velocity_min = 0.3
		_aura.initial_velocity_max = 0.8
		_aura.gravity = Vector3(0, 0.6, 0)
		_aura.scale_amount_min = 0.5
		_aura.scale_amount_max = 1.0
		var curva := Curve.new()
		curva.add_point(Vector2(0, 0.2))
		curva.add_point(Vector2(0.25, 1))
		curva.add_point(Vector2(1, 0))
		_aura.scale_amount_curve = curva
		var q := QuadMesh.new()
		q.size = Vector2(0.15, 0.15)
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		m.albedo_texture = preload("res://mapa.gd")._bolinha()
		q.material = m
		_aura.mesh = q
		_aura.position = Vector3(0, 0.8, 0)
		add_child(_aura)
		# brilho redondo no chão, embaixo dela
		var chao := MeshInstance3D.new()
		var pq := PlaneMesh.new()
		pq.size = Vector2(1.9, 1.9)
		var mc := m.duplicate() as StandardMaterial3D
		mc.billboard_mode = BaseMaterial3D.BILLBOARD_DISABLED
		pq.material = mc
		chao.mesh = pq
		chao.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		chao.position = Vector3(0, -0.76, 0)
		chao.name = "chao"
		_aura.add_child(chao)
	(_aura.mesh.material as StandardMaterial3D).albedo_color = Color(cor) * Color(1.8, 1.8, 1.8, 1.0)
	var ch := _aura.get_node("chao") as MeshInstance3D
	(ch.mesh.material as StandardMaterial3D).albedo_color = Color(Color(cor).r, Color(cor).g, Color(cor).b, 0.55)

var _titulo: Label3D
# título escolhido nas conquistas, flutuando sobre a cabeça
func por_titulo(t: String) -> void:
	if _titulo == null:
		_titulo = Label3D.new()
		_titulo.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		_titulo.font_size = 34
		_titulo.pixel_size = 0.005
		_titulo.outline_size = 10
		_titulo.modulate = Color(1.0, 0.85, 0.4)
		_titulo.outline_modulate = Color(0.12, 0.06, 0.02, 0.9)
		_titulo.position = Vector3(0, 1.62, 0)
		_titulo.no_depth_test = false
		add_child(_titulo)
	_titulo.text = "« %s »" % t if t != "" else ""
	_titulo.visible = t != ""

func _ready() -> void:
	corpo = VrmCarregar.carregar("res://yukmei.vrm")
	add_child(corpo)
	esq = VrmCarregar._esqueleto(corpo)
	anim = AnimationPlayer.new()
	corpo.add_child(anim)
	anim.add_animation_library("y", load("res://anims/yukmei.res"))
	_rolamento_no_lugar()
	tocar("idle")
	var humano: Dictionary = corpo.get_meta("humano", {})
	mao = BoneAttachment3D.new()
	mao.bone_name = humano.get("rightHand", "J_Bip_R_Hand")
	esq.add_child(mao)
	mao_e = BoneAttachment3D.new()
	mao_e.bone_name = humano.get("leftHand", "J_Bip_L_Hand")
	esq.add_child(mao_e)
	cabeca = BoneAttachment3D.new()
	cabeca.bone_name = humano.get("head", "J_Bip_C_Head")
	esq.add_child(cabeca)
	# dedos fechados em volta do cabo da arma
	_punho = Punho.new()
	esq.add_child(_punho)
	_punho.preparar(esq)
	for m in corpo.find_children("*", "MeshInstance3D", true, false):
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON

func agora() -> float:
	return E.relogio

func ocupado() -> bool:
	return agora() < acao_ate

func tocar(nome: String, mistura := 0.2, vel := 1.0) -> void:
	if atual == nome and anim.is_playing():
		anim.speed_scale = vel
		return
	atual = nome
	anim.play("y/" + nome, mistura, 1.0)
	anim.speed_scale = vel

# a rolada do Mixamo anda 5 m sozinha (o quadril vai para a frente); o jogo também move a heroína,
# aí ela ia longe e voltava num estalo. Tira o avanço da animação e guarda a curva para o jogo seguir.
# André 2026-12-17: igual ao Age of Embers (rolamento de ~1 s que anda ~4,2 m, rápido no começo); antes era 0,66 s
const ROLA_VEL := 1.32
const ROLA_DUR := 1.0
const ROLA_DIST := 4.2
var rola_curva := PackedFloat32Array()
var rola_tempos := PackedFloat32Array()
func _rolamento_no_lugar() -> void:
	var a: Animation = anim.get_animation("y/roll")
	if a == null:
		return
	for t in a.get_track_count():
		if a.track_get_type(t) != Animation.TYPE_POSITION_3D:
			continue
		var n := a.track_get_key_count(t)
		if n < 2:
			continue
		var p0: Vector3 = a.track_get_key_value(t, 0)
		var pn: Vector3 = a.track_get_key_value(t, n - 1)
		var total := pn.z - p0.z
		if a.has_meta("no_lugar"):
			total = float(a.get_meta("total"))
		rola_curva.clear()
		rola_tempos.clear()
		for i in n:
			var p: Vector3 = a.track_get_key_value(t, i)
			if a.has_meta("no_lugar"):
				rola_curva.append(float(a.get_meta("curva")[i]))
			else:
				rola_curva.append(clampf((p.z - p0.z) / maxf(0.001, total), 0.0, 1.0))
				a.track_set_key_value(t, i, Vector3(p0.x, p.y, p0.z))
			rola_tempos.append(a.track_get_key_time(t, i))
		a.set_meta("no_lugar", true)
		a.set_meta("total", total)
		a.set_meta("curva", rola_curva)
		break

# quanto da rolada já andou (0..1) depois de k (0..1) do tempo dela
func rola_frac(k: float) -> float:
	if rola_curva.is_empty():
		return ease(k, 0.5)
	return _curva_em(k * ROLA_DUR * ROLA_VEL) / maxf(0.01, _curva_em(ROLA_DUR * ROLA_VEL))

func _curva_em(s: float) -> float:
	var i := rola_tempos.bsearch(s)
	if i <= 0:
		return rola_curva[0]
	if i >= rola_tempos.size():
		return rola_curva[rola_curva.size() - 1]
	var u := (s - rola_tempos[i - 1]) / maxf(0.0001, rola_tempos[i] - rola_tempos[i - 1])
	return lerpf(rola_curva[i - 1], rola_curva[i], u)

# ação de uma vez (golpe, magia, rolar...). Devolve a duração usada.
func acao(nome: String, dur := -1.0, vel := 1.0, mistura := 0.1, inicio := 0.0) -> float:
	var a: Animation = anim.get_animation("y/" + nome)
	if a == null:
		return 0.0
	if dur < 0.0:
		dur = (a.length - inicio) / vel
	atual = nome
	anim.play("y/" + nome, mistura, 1.0)
	anim.speed_scale = vel
	anim.seek(inicio, true)
	acao_ate = agora() + dur
	return dur

# locomoção pela velocidade de verdade (m/s): a passada acompanha o chão, sem o pé escorregar.
# Velocidade natural de cada animação (medida no pé de apoio, com a animação a 1x):
const PASSO_ANDAR := 1.02
const PASSO_TROTE := 1.47
const PASSO_CORRER := 3.89
var nado := "" # "nado" (crawl), "boiar" ou "mergulho" (embaixo da água): jogo.gd _vertical
var aereo := 0 # 1 subindo no pulo, 2 caindo
var _giro_nado := 0.0
func mover(m: float, em_luta: bool, vel := -1.0) -> void:
	_process_punho()
	_rosto(get_process_delta_time())
	_corpo_nado(get_process_delta_time(), vel)
	if montado:
		_cavalgar(m, vel)
		return
	if morto or ocupado():
		return
	if nado != "":
		# na água: crawl nadando, boiando em pé parada; embaixo da água o nado submerso (ActorCore)
		if nado == "mergulho":
			tocar("mergulho", 0.35, clampf(0.6 + maxf(vel, 0.0) * 0.25, 0.6, 1.3))
		elif nado == "nado":
			tocar("nado", 0.35, clampf(maxf(vel, 0.5) / 2.0, 0.7, 1.3))
		else:
			tocar("boiar", 0.4)
		return
	if aereo == 1:
		if atual != "pulo":
			atual = "pulo"
			anim.play("y/pulo", 0.08, 1.0)
			anim.seek(0.52, true) # do impulso em diante (o agachar fica de fora: o pulo sai na hora)
			anim.speed_scale = 1.0
		return
	if aereo == 2:
		tocar("queda", 0.3)
		return
	if vel < 0.0:
		vel = m * 5.2
	if m < 0.08 or vel < 0.12:
		if _parada_longa(em_luta):
			return
		tocar(("gs_luta" if E.arma_tipo() == "montante" else "luta") if em_luta else "idle", 0.25)
	elif vel < 1.7:
		tocar("walk", 0.2, clampf(vel / PASSO_ANDAR, 0.55, 1.7))
	elif vel < 2.5:
		tocar("trot", 0.2, clampf(vel / PASSO_TROTE, 0.9, 1.75))
	else:
		tocar("run", 0.2, clampf(vel / PASSO_CORRER, 0.72, 1.8))
	if m >= 0.08 and vel >= 0.12:
		_parada_desde = -1.0

# parada um tempo fora da luta, ela se espreguiça (de vez em quando, sem prender: mexeu o joystick, ela anda)
var _parada_desde := -1.0
var _proxima_espreguicada := 14.0
func _parada_longa(em_luta: bool) -> bool:
	if em_luta:
		_parada_desde = -1.0
		return false
	if _parada_desde < 0.0:
		_parada_desde = agora()
	if atual == "espreguicar" and anim.is_playing():
		return true
	if agora() - _parada_desde > _proxima_espreguicada and anim.has_animation("y/espreguicar"):
		_parada_desde = agora()
		_proxima_espreguicada = randf_range(18.0, 30.0)
		tocar("espreguicar", 0.4)
		return true
	return false

# ---------------- montaria (Horse, Quaternius CC0) ----------------
# cores: [corpo, crina]
const CAVALOS := {
	"castanho": [Color(0.41, 0.27, 0.21), Color(0.13, 0.13, 0.13)],
	"negro": [Color(0.09, 0.08, 0.08), Color(0.03, 0.03, 0.03)],
	"branco": [Color(0.86, 0.84, 0.8), Color(0.6, 0.58, 0.55)],
	"fogo": [Color(0.55, 0.16, 0.08), Color(1.0, 0.45, 0.1)],
}

var _pulo_montar := 1.0
func montar(tipo: String) -> void:
	if montado:
		return
	if cavalo == null or String(cavalo.get_meta("tipo", "")) != tipo:
		if cavalo:
			cavalo.queue_free()
		cavalo = Node3D.new()
		cavalo.set_meta("tipo", tipo)
		var c: Node3D = (load("res://modelos/montaria/Horse.fbx") as PackedScene).instantiate()
		c.scale = Vector3.ONE * CAV_ESC
		cavalo.add_child(c)
		var cores: Array = CAVALOS.get(tipo, CAVALOS.castanho)
		for mi in c.find_children("*", "MeshInstance3D", true, false):
			if not _malha_cavalo_lisa.has((mi as MeshInstance3D).mesh):
				_malha_cavalo_lisa[(mi as MeshInstance3D).mesh] = _suavizar((mi as MeshInstance3D).mesh)
			(mi as MeshInstance3D).mesh = _malha_cavalo_lisa[(mi as MeshInstance3D).mesh]
			var me: Mesh = (mi as MeshInstance3D).mesh
			for sf in me.get_surface_count():
				var mt = me.surface_get_material(sf)
				if mt is StandardMaterial3D:
					var cp: StandardMaterial3D = mt.duplicate()
					var escuro: bool = (mt as StandardMaterial3D).albedo_color.r < 0.2
					cp.albedo_color = cores[1] if escuro else cores[0]
					cp.roughness = 0.75
					if tipo == "fogo" and escuro:
						cp.emission_enabled = true
						cp.emission = Color(1.0, 0.4, 0.05)
						cp.emission_energy_multiplier = 1.6
					mi.set_surface_override_material(sf, cp)
			(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		cav_anim = c.find_children("*", "AnimationPlayer", true, false)[0]
		for a in ["Armature|Idle", "Armature|Walk", "Armature|Run", "Armature|WalkSlow"]:
			var an := cav_anim.get_animation(a)
			if an:
				an.loop_mode = Animation.LOOP_LINEAR
		add_child(cavalo)
	cavalo.visible = true
	montado = true
	cav_atual = ""
	_inclina = 0.0
	_rampa = 0.0
	cavalo.rotation.z = 0.0
	cavalo.rotation.x = 0.0
	if _pose == null:
		_pose = PoseMontada.new()
		esq.add_child(_pose)
		_pose.preparar(esq, corpo.get_meta("humano", {}))
	_pose.active = true
	# a cavalo a arma vai para as costas (aparece, mas não atrapalha as rédeas)
	guardar_arma(true)
	mostrar_arma(true)
	acao_ate = 0.0
	atual = ""
	tocar("idle", 0.0)
	corpo.position.y = SELA
	# entrada: o cavalo surge crescendo com um tranco e ela sobe de um pulo na sela
	cavalo.scale = Vector3.ONE * 0.55
	var tw := create_tween()
	tw.tween_property(cavalo, "scale", Vector3.ONE, 0.32).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_pulo_montar = 0.0
	create_tween().tween_property(self, "_pulo_montar", 1.0, 0.38)

# arma guardada nas costas (na vila): cabo para cima por cima do ombro direito
var costas: BoneAttachment3D = null
var arma_guardada := false
var COSTAS_POS := Vector3(0.0, 0.05, -0.16)
var COSTAS_ROT := Vector3(0, 0, -150)
func guardar_arma(v: bool) -> void:
	if v == arma_guardada or arma_no == null:
		return
	arma_guardada = v
	if costas == null:
		costas = BoneAttachment3D.new()
		costas.bone_name = "J_Bip_C_UpperChest" if esq.find_bone("J_Bip_C_UpperChest") >= 0 else "J_Bip_C_Chest"
		esq.add_child(costas)
	for par in [[arma_no, mao, 0], [arma_e, mao_e, 1]]:
		var a: Node3D = par[0]
		if a == null:
			continue
		if v:
			a.set_meta("t_mao", a.transform)
			a.reparent(costas, false)
			if arma_atual.begins_with("adagas"):
				# adagas: as duas na cintura, atrás, deitadas e cruzadas
				a.position = Vector3(0.1 if par[2] == 0 else -0.1, -0.24, -0.17)
				a.rotation_degrees = Vector3(0, 0, 70 if par[2] == 0 else -70)
			else:
				a.position = COSTAS_POS
				a.rotation_degrees = COSTAS_ROT
		else:
			a.reparent(par[1], false)
			a.transform = a.get_meta("t_mao", a.transform)

func mostrar_arma(v: bool) -> void:
	if arma_no:
		arma_no.visible = v
	if arma_e:
		arma_e.visible = v

func desmontar() -> void:
	if not montado:
		return
	montado = false
	if cavalo:
		cavalo.visible = false
	if _pose:
		_pose.active = false
	mostrar_arma(true)
	corpo.position = Vector3.ZERO
	corpo.rotation = Vector3.ZERO
	atual = ""
	tocar("idle", 0.1)

# velocidade natural das patas do cavalo (casco de apoio medido com a animação a 1x)
const CASCO_PASSO := 1.0
const CASCO_GALOPE := 3.9
func _cavalgar(m: float, vel := -1.0) -> void:
	var a := "Armature|Idle"
	var v := 1.0
	if vel >= 0.0:
		if vel >= 0.12 and vel < 2.3:
			a = "Armature|Walk"
			v = clampf(vel / CASCO_PASSO, 0.6, 2.0)
		elif vel >= 2.3:
			a = "Armature|Run"
			v = clampf(vel / CASCO_GALOPE, 0.75, 2.3)
	elif m >= 0.08 and m < 0.5:
		a = "Armature|Walk"
		v = lerp(0.9, 1.6, m / 0.5)
	elif m >= 0.5:
		a = "Armature|Run"
		v = lerp(0.85, 1.1, (m - 0.5) / 0.5)
	if cav_atual != a:
		cav_atual = a
		cav_anim.play(a, 0.25)
	cav_anim.speed_scale = v
	tocar("idle", 0.2)
	# o corpo acompanha o passo do cavalo
	# fase tirada da própria animação do cavalo: o pulo dela na sela cai junto com as patas (antes corria solto e desencontrava)
	if cav_anim.current_animation_length > 0.01:
		_passo = fmod(cav_anim.current_animation_position / cav_anim.current_animation_length, 1.0)
	var amp := 0.0 if a == "Armature|Idle" else (0.025 if a == "Armature|Walk" else 0.07)
	corpo.position.y = SELA + absf(sin(_passo * TAU * 2.0)) * amp
	# pulo para a sela ao montar (sobe acima e assenta)
	if _pulo_montar < 1.0:
		corpo.position.y += sin(_pulo_montar * PI) * 0.55 - (1.0 - _pulo_montar) * 0.35
	# no galope ela se curva para a frente, como quem cavalga de verdade
	_frente_gal = lerpf(_frente_gal, 0.22 if a == "Armature|Run" else (0.04 if a == "Armature|Walk" else 0.0), minf(1.0, get_process_delta_time() * 4.0))
	corpo.rotation.x = sin(_passo * TAU * 2.0) * amp * 0.6 + _frente_gal
	# sem curva, a inclinação volta ao meio
	_inclina = lerpf(_inclina, 0.0, minf(1.0, get_process_delta_time() * 2.5))
	cavalo.rotation.z = _inclina
	corpo.rotation.z = _inclina * 0.8
	# morro: o cavalo empina na subida e abaixa o focinho na descida; ela vai junto na sela
	cavalo.rotation.x = -_rampa
	if absf(_rampa) > 0.002:
		corpo.position = Basis(Vector3.RIGHT, -_rampa) * Vector3(0, corpo.position.y, 0)
		corpo.rotation.x -= _rampa * 0.85
	else:
		corpo.position.z = 0.0

var _frente_gal := 0.0
# declive do chão sob o cavalo (radianos, + = subindo); suavizado
var _rampa := 0.0
func rampa_cavalo(ang: float) -> void:
	_rampa = lerpf(_rampa, clampf(ang, -0.3, 0.3), minf(1.0, get_process_delta_time() * 7.0))

# cavalo low poly com sombreado liso: soma as normais dos vértices na mesma posição (some o "facetado")
static var _malha_cavalo_lisa := {}
static func _suavizar(me: Mesh) -> Mesh:
	if not me is ArrayMesh:
		return me
	var nm := ArrayMesh.new()
	for sf in me.get_surface_count():
		var arr: Array = me.surface_get_arrays(sf)
		var vs: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var ns: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
		if ns.size() != vs.size():
			return me
		var soma := {}
		var chaves: Array[Vector3i] = []
		chaves.resize(vs.size())
		for i in vs.size():
			var k := Vector3i((vs[i] * 2000.0).round())
			chaves[i] = k
			soma[k] = soma.get(k, Vector3.ZERO) + ns[i]
		var novas := PackedVector3Array()
		novas.resize(vs.size())
		for i in vs.size():
			var n: Vector3 = soma[chaves[i]]
			novas[i] = n.normalized() if n.length() > 0.0001 else ns[i]
		arr[Mesh.ARRAY_NORMAL] = novas
		arr[Mesh.ARRAY_TANGENT] = null
		var fl: int = me.surface_get_format(sf) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS
		nm.add_surface_from_arrays(me.surface_get_primitive_type(sf), arr, [], {}, fl)
		nm.surface_set_material(sf, me.surface_get_material(sf))
	return nm

# o cavalo deita para dentro da curva (mais no galope) e volta devagar
var _inclina := 0.0
func inclinar_cavalo(giro_s: float, vel: float) -> void:
	if cavalo == null:
		return
	var alvo := clampf(-giro_s * vel * 0.018, -0.22, 0.22)
	_inclina = lerpf(_inclina, alvo, minf(1.0, get_process_delta_time() * 6.0))
	cavalo.rotation.z = _inclina
	corpo.rotation.z = _inclina * 0.8

func morrer() -> void:
	desmontar()
	morto = true
	acao("morte", 999.0)

func reviver() -> void:
	morto = false
	acao_ate = 0.0
	atual = ""
	tocar("idle", 0.0)

# ---------------- elmo: tiara de metal na testa (não esconde o rosto nem o cabelo), joia pela raridade ----------------
const COR_JOIA := [Color(0.75, 0.75, 0.8), Color(0.3, 0.9, 0.4), Color(0.3, 0.55, 1.0), Color(0.75, 0.35, 1.0), Color(1.0, 0.7, 0.2), Color(1.0, 0.25, 0.25)]
func por_tiara(rar: int) -> void:
	if rar == tiara_atual:
		return
	tiara_atual = rar
	if tiara_no:
		tiara_no.queue_free()
		tiara_no = null
	if rar < 0 or cabeca == null:
		return
	tiara_no = Node3D.new()
	cabeca.add_child(tiara_no)
	tiara_no.position = Vector3(0, TIARA_ALT, TIARA_FRENTE)
	tiara_no.rotation_degrees = Vector3(-12, 0, 0)
	var metal := StandardMaterial3D.new()
	metal.albedo_color = Color(0.85, 0.75, 0.45) if rar >= 3 else Color(0.78, 0.8, 0.85)
	metal.metallic = 0.3
	metal.roughness = 0.35
	metal.rim_enabled = true
	metal.rim = 0.4
	var aro := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = TIARA_R - 0.006
	tm.outer_radius = TIARA_R
	tm.rings = 32
	tm.ring_segments = 8
	aro.mesh = tm
	aro.material_override = metal
	aro.scale = Vector3(1.0, 1.0, 1.12)
	tiara_no.add_child(aro)
	# ponta em V na frente com a joia
	var ponta := MeshInstance3D.new()
	var pm := PrismMesh.new()
	pm.size = Vector3(0.04, 0.036, 0.008)
	ponta.mesh = pm
	ponta.material_override = metal
	ponta.position = Vector3(0, 0.014, TIARA_R * 1.12 - 0.001)
	tiara_no.add_child(ponta)
	var joia := MeshInstance3D.new()
	var jm := SphereMesh.new()
	jm.radius = 0.008
	jm.height = 0.016
	jm.radial_segments = 12
	jm.rings = 6
	joia.mesh = jm
	var mj := StandardMaterial3D.new()
	mj.albedo_color = COR_JOIA[clampi(rar, 0, 5)]
	mj.emission_enabled = true
	mj.emission = COR_JOIA[clampi(rar, 0, 5)]
	mj.emission_energy_multiplier = 0.6 + 0.2 * rar
	mj.roughness = 0.15
	joia.material_override = mj
	joia.position = Vector3(0, 0.012, TIARA_R * 1.12 + 0.005)
	tiara_no.add_child(joia)

# ---------------- anel: aro no dedo anelar esquerdo, pedra na cor da raridade ----------------
var anel_no: BoneAttachment3D = null
var anel_atual := -2
func por_anel(rar: int) -> void:
	if rar == anel_atual:
		return
	anel_atual = rar
	if anel_no:
		anel_no.queue_free()
		anel_no = null
	if rar < 0 or esq.find_bone("J_Bip_L_Ring1") < 0:
		return
	anel_no = BoneAttachment3D.new()
	anel_no.bone_name = "J_Bip_L_Ring1"
	esq.add_child(anel_no)
	var metal := StandardMaterial3D.new()
	metal.albedo_color = Color(0.9, 0.78, 0.4) if rar >= 3 else Color(0.82, 0.84, 0.9)
	metal.metallic = 0.3
	metal.roughness = 0.3
	var aro := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.0085
	tm.outer_radius = 0.0115
	tm.rings = 16
	tm.ring_segments = 6
	aro.mesh = tm
	aro.material_override = metal
	aro.rotation_degrees = Vector3(0, 0, 90)
	aro.position = Vector3(0.016, 0, 0)
	anel_no.add_child(aro)
	var pedra := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.0045
	sm.height = 0.009
	sm.radial_segments = 8
	sm.rings = 4
	pedra.mesh = sm
	var mp := StandardMaterial3D.new()
	mp.albedo_color = COR_JOIA[clampi(rar, 0, 5)]
	mp.emission_enabled = true
	mp.emission = COR_JOIA[clampi(rar, 0, 5)]
	mp.emission_energy_multiplier = 0.8 + 0.2 * rar
	pedra.material_override = mp
	pedra.position = Vector3(0.016, 0.012, 0)
	anel_no.add_child(pedra)

# ---------------- luvas: casca fina sobre as mãos (os triângulos presos aos ossos da mão, um pouco para fora) ----------------
const COR_LUVAS := [Color(0.42, 0.3, 0.2), Color(0.25, 0.4, 0.22), Color(0.22, 0.3, 0.5), Color(0.38, 0.22, 0.48), Color(0.62, 0.48, 0.18), Color(0.55, 0.12, 0.12)]
var luvas_atual := -2
var _luvas_mi: MeshInstance3D = null
var _luvas_mat: ShaderMaterial = null
func por_luvas(rar: int) -> void:
	if rar == luvas_atual:
		return
	luvas_atual = rar
	if _luvas_mi == null and rar >= 0:
		_criar_luvas()
	if _luvas_mi == null:
		return
	_luvas_mi.visible = rar >= 0
	if rar >= 0:
		var cor: Color = COR_LUVAS[clampi(rar, 0, 5)]
		# o modo gráfico leve troca o material por uma cópia sem contorno: pinta os dois
		for mt in [_luvas_mat, _luvas_mi.get_surface_override_material(0)]:
			if mt is ShaderMaterial:
				mt.set_shader_parameter("_Color", cor)
				mt.set_shader_parameter("_ShadeColor", cor.darkened(0.35))

func _criar_luvas() -> void:
	var pele: MeshInstance3D = null
	var sf_p := -1
	var mat_p: ShaderMaterial = null
	for mi in corpo.find_children("*", "MeshInstance3D", true, false):
		var me: Mesh = (mi as MeshInstance3D).mesh
		if me == null or (mi as MeshInstance3D).skin == null or mi.has_meta("traje") or mi.has_meta("penteado"):
			continue
		for sf in me.get_surface_count():
			var mt = me.surface_get_material(sf)
			if mt is ShaderMaterial and "Body" in String(mt.resource_name) and "SKIN" in String(mt.resource_name):
				pele = mi
				sf_p = sf
				mat_p = mt
	if pele == null:
		return
	var sk: Skin = pele.skin
	var mao := {}
	for b in sk.get_bind_count():
		var nb := String(sk.get_bind_name(b))
		if nb == "" and sk.get_bind_bone(b) >= 0:
			nb = esq.get_bone_name(sk.get_bind_bone(b))
		for k in ["Hand", "Thumb", "Index", "Middle", "Ring", "Little"]:
			if k in nb:
				mao[b] = true
	var arr: Array = (pele.mesh as ArrayMesh).surface_get_arrays(sf_p)
	var vs: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var ns: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
	var uv: PackedVector2Array = arr[Mesh.ARRAY_TEX_UV]
	var ossos = arr[Mesh.ARRAY_BONES]
	var pesos = arr[Mesh.ARRAY_WEIGHTS]
	var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
	var nv := vs.size()
	var por: int = 0 if nv == 0 else (int(ossos.size()) / nv)
	var e_mao := PackedByteArray()
	e_mao.resize(nv)
	for v in nv:
		var w := 0.0
		for j in por:
			if mao.has(int(ossos[v * por + j])):
				w += float(pesos[v * por + j])
		e_mao[v] = 1 if w >= 0.5 else 0
	# novo índice só com os vértices da mão
	var mapa := {}
	var nvs := PackedVector3Array()
	var nns := PackedVector3Array()
	var nuv := PackedVector2Array()
	var nos: Variant = PackedInt32Array() if ossos is PackedInt32Array else PackedFloat32Array()
	var npe := PackedFloat32Array()
	var nidx := PackedInt32Array()
	for t in idx.size() / 3:
		var tri := [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]
		if not (e_mao[tri[0]] and e_mao[tri[1]] and e_mao[tri[2]]):
			continue
		for v in tri:
			if not mapa.has(v):
				mapa[v] = nvs.size()
				nvs.append(vs[v] + ns[v] * 0.0025)
				nns.append(ns[v])
				nuv.append(uv[v])
				for j in por:
					nos.append(ossos[v * por + j])
					npe.append(pesos[v * por + j])
			nidx.append(mapa[v])
	if nidx.is_empty():
		return
	var na := []
	na.resize(Mesh.ARRAY_MAX)
	na[Mesh.ARRAY_VERTEX] = nvs
	na[Mesh.ARRAY_NORMAL] = nns
	na[Mesh.ARRAY_TEX_UV] = nuv
	na[Mesh.ARRAY_BONES] = nos
	na[Mesh.ARRAY_WEIGHTS] = npe
	na[Mesh.ARRAY_INDEX] = nidx
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, na, [], {}, Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS if por == 8 else 0)
	_luvas_mat = mat_p.duplicate()
	var branca := Image.create(4, 4, false, Image.FORMAT_RGBA8)
	branca.fill(Color(1, 1, 1))
	var tb := ImageTexture.create_from_image(branca)
	_luvas_mat.set_shader_parameter("_MainTex", tb)
	_luvas_mat.set_shader_parameter("_ShadeTexture", tb)
	if _luvas_mat.next_pass is ShaderMaterial:
		_luvas_mat.next_pass = _luvas_mat.next_pass.duplicate()
	am.surface_set_material(0, _luvas_mat)
	_luvas_mi = MeshInstance3D.new()
	_luvas_mi.name = "Luvas"
	_luvas_mi.mesh = am
	_luvas_mi.skin = sk
	pele.get_parent().add_child(_luvas_mi)
	_luvas_mi.transform = pele.transform
	_luvas_mi.skeleton = _luvas_mi.get_path_to(pele.get_node(pele.skeleton))
	_luvas_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

# ---------------- visual do equipamento ----------------
const PECA_BOTAS := E.VISUAL_BOTAS
const PECA_CALCA := E.VISUAL_CALCA
const PECA_AMULETO := E.VISUAL_AMULETO
func vestir(equip: Dictionary) -> void:
	var arma = equip.get("arma")
	var chave := ""
	if arma is Dictionary:
		chave = "%s_%d" % [arma.base, clampi(int(arma.rar), 0, 4)]
	if chave != arma_atual:
		arma_atual = chave
		arma_guardada = false
		if arma_no:
			arma_no.queue_free()
			arma_no = null
		if arma_e:
			arma_e.queue_free()
			arma_e = null
		if arma is Dictionary and arma.base == "adagas":
			arma_no = _montante(int(arma.rar), "res://modelos/armas/Dagger.fbx", 0.5)
			mao.add_child(arma_no)
			arma_e = _montante(int(arma.rar), "res://modelos/armas/Dagger.fbx", 0.5)
			arma_e.position = ADAGA_POS_E
			arma_e.rotation_degrees = ADAGA_ROT_E
			mao_e.add_child(arma_e)
		elif arma is Dictionary and arma.base == "montante":
			arma_no = _montante(int(arma.rar))
			mao.add_child(arma_no)
		elif arma is Dictionary:
			var c: Node = (load("res://modelos/armas/armas3_r%d.glb" % clampi(int(arma.rar), 0, 4)) as PackedScene).instantiate()
			var m: Node3D = c.find_child(arma.base, true, false)
			if m:
				m.get_parent().remove_child(m)
				m.owner = null
				arma_no = Node3D.new()
				arma_no.add_child(m)
				m.transform = Transform3D.IDENTITY
				pintar_arma(m)
				mao.add_child(arma_no)
				# cabo na palma, lâmina para a frente do punho
				arma_no.position = Vector3(-0.02, 0.07, 0.02)
				arma_no.rotation_degrees = Vector3(0, 180, -90)
				if arma.base == "cajado":
					arma_no.position = Vector3(-0.02, 0.07, 0.02)
				if int(arma.rar) >= 5:
					_brilho(m, Color(1, 0.3, 0.3))
			c.queue_free()
		if arma is Dictionary and arma_no:
			_empunhar(arma_no, String(arma.base))
	_brilho_aprimorado(int(arma.get("up", 0)) if arma is Dictionary else 0)
	var ap: Dictionary = E.s.get("aparencia", {})
	var el = equip.get("elmo")
	por_tiara(int(el.rar) if el is Dictionary else -1)
	var an = equip.get("anel")
	por_anel(int(an.rar) if an is Dictionary else -1)
	var lv = equip.get("luvas")
	por_luvas(int(lv.rar) if lv is Dictionary else -1)
	var peito = equip.get("peito")
	var traje := "curto/red"
	if peito is Dictionary:
		traje = ["curto/green", "curto/red", "vestido/purple", "casaco/black", "casaco/red", "casaco/purple"][clampi(int(peito.rar), 0, 5)]
	if String(ap.get("traje", "auto")) != "auto":
		traje = ap.traje
	for enc in ["pes", "acessorio", "baixo"]:
		var idp: String = ap.get(enc, "auto")
		if idp == "auto":
			# pelo equipamento: botas viram sapato, amuleto vira o laço/gravata do pescoço, calça vira calça (muda com a raridade)
			var slot_v: String = {"pes": "botas", "acessorio": "amuleto", "baixo": "calca"}[enc]
			var peca = equip.get(slot_v)
			idp = ""
			if peca is Dictionary:
				idp = {"pes": PECA_BOTAS, "acessorio": PECA_AMULETO, "baixo": PECA_CALCA}[enc][clampi(int(peca.rar), 0, 5)]
		if idp != pecas_atuais.get(enc, ""):
			pecas_atuais[enc] = idp
			RoupaTroca.vestir_peca(corpo, enc, idp)
	var cab: String = ap.get("cabelo", "")
	if cab != cabelo_atual:
		cabelo_atual = cab
		CabeloTroca.aplicar(corpo, cab)
	if traje != traje_atual:
		traje_atual = traje
		var p := traje.split("/")
		RoupaTroca.aplicar(corpo, p[0], p[1])
	_leve()

# gráficos leve/médio: sem contorno (desenha a malha duas vezes) e cabelo sem sombra própria
func _leve() -> void:
	if E.graficos() >= 2:
		return
	for mi in corpo.find_children("*", "MeshInstance3D", true, false):
		var me: Mesh = mi.mesh
		if me == null:
			continue
		for sf in me.get_surface_count():
			var mt: Material = mi.get_active_material(sf)
			if mt and mt.next_pass:
				var cp: Material = mt.duplicate()
				cp.next_pass = null
				mi.set_surface_override_material(sf, cp)
		var nm := String(mi.name).to_lower()
		if nm.contains("hair") or nm.contains("cabelo") or nm.contains("face") or nm.contains("rosto"):
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

# montante: Claymore (Quaternius, CC0) com ~1,5 m, cor da lâmina pela raridade
const MONTANTE_POS := Vector3(-0.02, 0.07, 0.02)
const MONTANTE_ROT := Vector3(0, 180, -90)
func _montante(rar: int, arquivo := "res://modelos/armas/Claymore.fbx", tam := 1.5) -> Node3D:
	var raiz := Node3D.new()
	var c: Node3D = (load(arquivo) as PackedScene).instantiate()
	raiz.add_child(c)
	var ab := AABB()
	var primeiro := true
	for mi in c.find_children("*", "MeshInstance3D", true, false):
		var b: AABB = (mi as MeshInstance3D).get_aabb()
		b = (c.global_transform.affine_inverse() * (mi as Node3D).global_transform) * b if mi.is_inside_tree() else (mi as Node3D).transform * b
		ab = b if primeiro else ab.merge(b)
		primeiro = false
	var eixo := ab.get_longest_axis_index()
	var comp: float = ab.size[eixo]
	var esc: float = tam / max(comp, 0.001)
	c.scale = Vector3.ONE * esc
	# deita a lâmina no eixo Y do suporte, com o cabo na origem (ponta mais longe do cabo)
	var centro := ab.get_center()
	var base := centro
	base[eixo] = ab.position[eixo]
	c.position = -base * esc
	if eixo == 0:
		raiz.set_meta("ajuste", Vector3(0, 0, 90))
	elif eixo == 2:
		raiz.set_meta("ajuste", Vector3(-90, 0, 0))
	var giro: Vector3 = raiz.get_meta("ajuste", Vector3.ZERO)
	var meio := Node3D.new()
	raiz.remove_child(c)
	meio.add_child(c)
	meio.rotation_degrees = giro
	raiz.add_child(meio)
	# cabo um pouco abaixo da mão (0,25 m do comprimento fica para trás)
	meio.position = Vector3(0, -0.25, 0)
	raiz.position = MONTANTE_POS
	raiz.rotation_degrees = MONTANTE_ROT
	var cores := [Color(0.85, 0.85, 0.88), Color(0.7, 0.95, 0.7), Color(0.65, 0.8, 1.0), Color(0.85, 0.65, 1.0), Color(1.0, 0.8, 0.4), Color(1.0, 0.4, 0.4)]
	for mi in c.find_children("*", "MeshInstance3D", true, false):
		for sf in (mi as MeshInstance3D).mesh.get_surface_count():
			var mt = (mi as MeshInstance3D).get_active_material(sf)
			if mt is BaseMaterial3D:
				var m2: BaseMaterial3D = mt.duplicate()
				m2.albedo_color = m2.albedo_color * cores[clampi(rar, 0, 5)]
				m2.metallic = max(m2.metallic, 0.6)
				m2.roughness = min(m2.roughness, 0.4)
				if rar >= 3:
					m2.emission_enabled = true
					m2.emission = cores[clampi(rar, 0, 5)] * 0.35
				(mi as MeshInstance3D).set_surface_override_material(sf, m2)
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	return raiz

# cores dos materiais das armas (os mesmos valores do jogo 3D, equip2.gd): modo, cor, cor2, brilho, metal, aspereza, força do brilho
const MAT_ARMA := {"ferro": [1, "8e8a84", "202020", "000000", 0.85, 0.55, 1.0],
	"ferro_fio": [1, "c8c6c0", "303030", "000000", 0.9, 0.35, 1.0],
	"couro_escuro": [0, "3e2a1c", "000000", "000000", 0.0, 0.8, 1.0],
	"madeira": [0, "6a4a30", "000000", "000000", 0.0, 0.8, 1.0],
	"pedra": [0, "6e6e72", "000000", "000000", 0.0, 0.8, 1.0],
	"aco": [1, "8c939e", "4a5a70", "000000", 0.95, 0.3, 1.0],
	"aco_fio": [1, "eef2f8", "606a78", "000000", 1.0, 0.18, 1.0],
	"aco_escuro": [1, "5a6170", "202838", "000000", 0.9, 0.4, 1.0],
	"pano": [2, "1f4e9c", "000000", "000000", 0.0, 0.9, 1.0],
	"gema_azul": [3, "1a5ad0", "b0e0ff", "3a9aff", 0.0, 0.1, 2.2],
	"aco_azul": [1, "283352", "6a4aa8", "000000", 0.95, 0.28, 1.0],
	"ouro": [1, "e0b04a", "7a4a10", "000000", 1.0, 0.25, 1.0],
	"runa": [7, "7a2ad0", "000000", "c070ff", 0.0, 0.4, 2.4],
	"gema_roxa": [3, "7a2ad0", "e0b0ff", "b04aff", 0.0, 0.1, 2.2],
	"brasa_linha": [7, "ff6a10", "000000", "ff6010", 0.0, 0.4, 3.5],
	"obsidiana": [4, "24201e", "6a2a10", "ff5a10", 0.7, 0.35, 3.0],
	"bronze": [1, "b0703a", "5a2a10", "000000", 1.0, 0.3, 1.0],
	"brasa": [3, "ff6a10", "ffd060", "ff4a00", 0.0, 0.2, 4.0],
	"luz_brasa": [7, "ffd060", "000000", "ffc040", 0.0, 0.4, 3.5],
	"cristal": [6, "1a5a8a", "6ae8ff", "ffffff", 0.0, 0.05, 1.6],
	"cristal_fio": [6, "2a7aaa", "b0f4ff", "ffffff", 0.0, 0.05, 2.2],
	"luz_branca": [7, "ffffff", "000000", "d8fbff", 0.0, 0.4, 2.2],
	"perola": [5, "e8ecf4", "7ad8ff", "000000", 0.6, 0.22, 1.2],
	"ouro_claro": [1, "f4dc9a", "a08040", "000000", 1.0, 0.2, 1.0]}
static var _mat_arma := {}
static func pintar_arma(n: Node) -> void:
	for mi in n.find_children("*", "MeshInstance3D", true, false) + ([n] if n is MeshInstance3D else []):
		var me: Mesh = (mi as MeshInstance3D).mesh
		for sf in me.get_surface_count():
			var mt: Material = me.surface_get_material(sf)
			var nm: String = mt.resource_name if mt else ""
			if not MAT_ARMA.has(nm):
				continue
			if not _mat_arma.has(nm):
				var d: Array = MAT_ARMA[nm]
				var m := StandardMaterial3D.new()
				m.albedo_color = Color(String(d[1])).lightened(0.12 if int(d[0]) == 1 else 0.0)
				m.metallic = minf(float(d[4]), 0.3) # metal cheio fica preto sem reflexo do céu (celular)
				m.roughness = float(d[5])
				m.metallic_specular = 0.6
				if int(d[0]) in [4, 6]:
					# obsidiana e cristal: o brilho é só um toque da segunda cor
					m.emission_enabled = true
					m.emission = Color(String(d[2]))
					m.emission_energy_multiplier = 0.45
				elif String(d[3]) != "000000":
					m.emission_enabled = true
					m.emission = Color(String(d[3]))
					m.emission_energy_multiplier = float(d[6]) * 0.6
				elif int(d[0]) in [3, 6]:
					m.emission_enabled = true
					m.emission = Color(String(d[2]))
					m.emission_energy_multiplier = 0.35
				if int(d[0]) == 1 and Color(String(d[2])).v > 0.05:
					m.rim_enabled = true
					m.rim = 0.4
					m.rim_tint = 0.6
				_mat_arma[nm] = m
			(mi as MeshInstance3D).set_surface_override_material(sf, _mat_arma[nm])

func _brilho(n: Node, cor: Color) -> void:
	for mi in n.find_children("*", "MeshInstance3D", true, false) + ([n] if n is MeshInstance3D else []):
		var m := StandardMaterial3D.new()
		m.albedo_color = cor
		m.emission_enabled = true
		m.emission = cor
		m.emission_energy_multiplier = 1.5
		(mi as MeshInstance3D).material_overlay = null
		var o := StandardMaterial3D.new()
		o.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		o.albedo_color = Color(cor.r, cor.g, cor.b, 0.25)
		o.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		o.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		(mi as MeshInstance3D).material_overlay = o

func ponta_arma() -> Vector3:
	if arma_no:
		return arma_no.global_transform * Vector3(0, 0.8, 0)
	return global_position + Vector3(0, 1.2, 0)


# arma aprimorada solta faíscas: +10 azul, +15 roxo, +20 dourado (o rastro fica no ar quando ela golpeia)
var _faiscas: CPUParticles3D
var _faiscas_chave := ""
const COR_APRIMORADO := [Color(0.45, 0.75, 1.0), Color(0.8, 0.45, 1.0), Color(1.0, 0.78, 0.3)]
func _brilho_aprimorado(up: int) -> void:
	var faixa := -1
	if up >= 20: faixa = 2
	elif up >= 15: faixa = 1
	elif up >= 10: faixa = 0
	var chave := "%s|%d" % [arma_atual, faixa]
	if chave == _faiscas_chave and (faixa < 0 or is_instance_valid(_faiscas)):
		return
	_faiscas_chave = chave
	if is_instance_valid(_faiscas):
		_faiscas.queue_free()
	_faiscas = null
	if faixa < 0 or arma_no == null or not arma_no.is_inside_tree():
		return
	# caixa da lâmina no espaço da arma
	var inv := arma_no.global_transform.affine_inverse()
	var cx := AABB()
	var primeiro := true
	for mi in arma_no.find_children("*", "MeshInstance3D", true, false):
		var bb: AABB = (inv * (mi as MeshInstance3D).global_transform) * (mi as MeshInstance3D).get_aabb()
		cx = bb if primeiro else cx.merge(bb)
		primeiro = false
	if primeiro:
		return
	var f := CPUParticles3D.new()
	f.local_coords = false
	f.amount = [24, 36, 50][faixa]
	f.lifetime = 0.7
	f.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	f.emission_box_extents = cx.size * 0.5
	f.position = cx.get_center()
	f.direction = Vector3.UP
	f.spread = 180.0
	f.initial_velocity_min = 0.02
	f.initial_velocity_max = 0.12
	f.gravity = Vector3(0, 0.25, 0)
	f.scale_amount_min = 0.5
	f.scale_amount_max = 1.0
	var curva := Curve.new()
	curva.add_point(Vector2(0, 1))
	curva.add_point(Vector2(1, 0))
	f.scale_amount_curve = curva
	var q := QuadMesh.new()
	q.size = Vector2(0.06, 0.06)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.albedo_color = COR_APRIMORADO[faixa].lightened(0.15)
	# faísca redonda: miolo claro, borda da cor, some nas pontas
	var gr := Gradient.new()
	gr.set_color(0, Color(1, 1, 1, 1))
	gr.set_color(1, Color(1, 1, 1, 0))
	gr.add_point(0.35, Color(1, 1, 1, 0.9))
	var tx := GradientTexture2D.new()
	tx.gradient = gr
	tx.fill = GradientTexture2D.FILL_RADIAL
	tx.fill_from = Vector2(0.5, 0.5)
	tx.fill_to = Vector2(1.0, 0.5)
	tx.width = 32
	tx.height = 32
	m.albedo_texture = tx
	q.material = m
	f.mesh = q
	arma_no.add_child(f)
	_faiscas = f


# empunhadura: o cabo atravessa o punho fechado (de lado a lado da mão, não ao longo dos dedos)
# e a lâmina sai do lado do polegar. Medido no espaço do osso da mão direita da Yukmei:
# dedos para -X, palma para -Y, indicador em +Z.
const PEGA_PONTO := Vector3(-0.05, -0.028, -0.004) # meio do punho fechado
const PEGA_CABO := {"espada": 0.09, "montante": 0.09, "cajado": 0.2, "adagas": 0.16} # do encaixe antigo até o meio do cabo
var pega_giro := {"espada": 90.0, "montante": 90.0, "cajado": 0.0, "adagas": 90.0} # giro da lâmina em volta do próprio eixo
func _empunhar(a: Node3D, base: String) -> void:
	var p := a.position + Vector3(float(PEGA_CABO.get(base, 0.08)), 0, 0)
	var giro := Basis(Vector3.RIGHT, deg_to_rad(float(pega_giro.get(base, 0.0))))
	var t := Transform3D(Basis(Vector3.UP, PI * 0.5) * giro, PEGA_PONTO) * Transform3D(Basis(), -p) * a.transform
	a.transform = t


# fecha a mão que segura arma (a esquerda só com as adagas)
# embaixo da água o nado submerso do ActorCore vai de cabeça para baixo (é o mergulho): nadando para a frente, o
# corpo deita (gira para a frente) e a cabeça vai na frente
func _corpo_nado(dt: float, vel: float) -> void:
	if corpo == null or montado:
		return
	if nado == "" and absf(_giro_nado) < 0.001:
		return
	var quer := 0.0
	if nado == "mergulho" and not ocupado():
		quer = deg_to_rad(-90.0) if vel > 0.2 else deg_to_rad(-35.0)
	_giro_nado = lerp_angle(_giro_nado, quer, minf(1.0, dt * 4.0))
	corpo.rotation.x = _giro_nado
	corpo.position = Vector3(0, 0.9 * (1.0 - cos(_giro_nado)), -0.9 * sin(_giro_nado)) # gira em volta do quadril, não do pé

var punho_forcado := false # a mão direita fechada no cabo da ferramenta (mundo_livre/maos_ferramenta.gd)
func _process_punho() -> void:
	if _punho == null:
		return
	var na_mao := arma_no != null and arma_no.visible and not arma_guardada
	_punho.direita = na_mao or punho_forcado
	_punho.esquerda = na_mao and arma_e != null


# ---------- rosto: piscar e expressões (blend shapes do VRoid) ----------
const EXPRESSOES := {
	"raiva": {"Fcl_ALL_Angry": 0.75},
	"dor": {"Fcl_ALL_Sorrow": 0.55, "Fcl_EYE_Close": 0.55, "Fcl_MTH_A": 0.3},
	"alegria": {"Fcl_ALL_Joy": 0.85},
	"surpresa": {"Fcl_ALL_Surprised": 0.8},
	"concentrada": {"Fcl_BRW_Angry": 0.5, "Fcl_EYE_Angry": 0.3, "Fcl_MTH_Small": 0.4},
}
var _face: MeshInstance3D
var _bs := {}
var _bs_val := {}
var _expr := ""
var _expr_ate := 0.0
var _piscar_em := 2.0
var _piscar_fim := 0.0
func expressao(nome: String, dur: float) -> void:
	if morto and nome != "dor":
		return
	# dor e surpresa passam na frente; raiva não apaga alegria
	if _expr == "alegria" and E.relogio < _expr_ate and nome == "raiva":
		return
	_expr = nome
	_expr_ate = E.relogio + dur

func _rosto(dt: float) -> void:
	if _face == null:
		if corpo == null:
			return
		var fs := corpo.find_children("Face", "MeshInstance3D", true, false)
		if fs.is_empty():
			return
		_face = fs[0]
		var me: Mesh = _face.mesh
		if me is ArrayMesh:
			for i in (me as ArrayMesh).get_blend_shape_count():
				_bs[String((me as ArrayMesh).get_blend_shape_name(i))] = i
	var t := E.relogio
	var alvo := {}
	if morto:
		alvo = {"Fcl_EYE_Close": 1.0, "Fcl_ALL_Sorrow": 0.4}
	elif _expr != "" and t < _expr_ate:
		alvo = EXPRESSOES.get(_expr, {}).duplicate()
	# piscar (só com os olhos abertos)
	if t >= _piscar_em:
		_piscar_fim = t + 0.13
		_piscar_em = t + randf_range(2.2, 5.0)
	if t < _piscar_fim and not alvo.has("Fcl_EYE_Close") and not alvo.has("Fcl_ALL_Joy"):
		alvo["Fcl_EYE_Close"] = 1.0
	var vel := minf(1.0, dt * 14.0)
	var nomes := {}
	for k in _bs_val:
		nomes[k] = true
	for k in alvo:
		nomes[k] = true
	for k in nomes:
		if not _bs.has(k):
			continue
		var v: float = lerpf(float(_bs_val.get(k, 0.0)), float(alvo.get(k, 0.0)), 1.0 if k == "Fcl_EYE_Close" and not morto else vel)
		if v < 0.005 and not alvo.has(k):
			_bs_val.erase(k)
			v = 0.0
		else:
			_bs_val[k] = v
		_face.set_blend_shape_value(_bs[k], v)
