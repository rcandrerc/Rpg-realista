extends SceneTree
# Junta em anims/yukmei.res o pulo (Mixamo: pulo_impulso e queda) e a natação do ActorCore (comprada pelo André em
# 2026-11-16: crawl na superfície, nado submerso e boiar parada). Os .fbx ficam no repositório de fontes
# (mixamo/movimento e actorcore/natacao) e não vão para cá (anims_src/ está no .gitignore).
# Rodar: copie os .fbx para anims_src/ e  godot --headless --path ferramentas/rpg-offline -s prep_nado.gd
#
# O ActorCore usa o esqueleto CC_Base (Character Creator, Z para cima). Como no actorcore.mjs do Age of Embers, cada
# osso passa pela diferença de rotação de mundo em relação à pose de descanso do arquivo (pose em T, igual à da
# Yukmei), girada para o "para a frente" dela.
const VrmCarregar = preload("res://vrm_carregar.gd")
const Retarget = preload("res://retarget.gd")
const MIXAMO_VRM := {
	"Hips": "hips", "Spine": "spine", "Spine1": "chest", "Spine2": "upperChest", "Neck": "neck", "Head": "head",
	"LeftShoulder": "leftShoulder", "LeftArm": "leftUpperArm", "LeftForeArm": "leftLowerArm", "LeftHand": "leftHand",
	"RightShoulder": "rightShoulder", "RightArm": "rightUpperArm", "RightForeArm": "rightLowerArm", "RightHand": "rightHand",
	"LeftUpLeg": "leftUpperLeg", "LeftLeg": "leftLowerLeg", "LeftFoot": "leftFoot", "LeftToeBase": "leftToes",
	"RightUpLeg": "rightUpperLeg", "RightLeg": "rightLowerLeg", "RightFoot": "rightFoot", "RightToeBase": "rightToes",
}
# osso do CC_Base -> osso humanoide do VRM
static func mapa_cc() -> Dictionary:
	var m := {"CC_Base_Hip": "hips", "CC_Base_Waist": "spine", "CC_Base_Spine01": "chest", "CC_Base_Spine02": "upperChest",
		"CC_Base_NeckTwist01": "neck", "CC_Base_Head": "head"}
	for par in [["L", "left"], ["R", "right"]]:
		var s: String = par[0]
		var v: String = par[1]
		m["CC_Base_%s_Clavicle" % s] = v + "Shoulder"
		m["CC_Base_%s_Upperarm" % s] = v + "UpperArm"
		m["CC_Base_%s_Forearm" % s] = v + "LowerArm"
		m["CC_Base_%s_Hand" % s] = v + "Hand"
		m["CC_Base_%s_Thigh" % s] = v + "UpperLeg"
		m["CC_Base_%s_Calf" % s] = v + "LowerLeg"
		m["CC_Base_%s_Foot" % s] = v + "Foot"
		m["CC_Base_%s_ToeBase" % s] = v + "Toes"
		var falanges := ["Proximal", "Intermediate", "Distal"]
		for d in [["Index", "Index"], ["Mid", "Middle"], ["Ring", "Ring"], ["Pinky", "Little"]]:
			for k in 3:
				m["CC_Base_%s_%s%d" % [s, d[0], k + 1]] = v + d[1] + falanges[k]
		for k in 3:
			m["CC_Base_%s_Thumb%d" % [s, k + 1]] = v + "Thumb" + ["Metacarpal", "Proximal", "Distal"][k]
	return m

var h: Node3D
var dst: Skeleton3D
var humano := {}

func _initialize() -> void:
	h = VrmCarregar.carregar("res://yukmei.vrm")
	root.add_child(h)

var _q_ := 0
func _process(_dt: float) -> bool:
	_q_ += 1
	if _q_ == 3:
		_assar()
	return _q_ > 3

func _assar() -> void:
	humano = h.get_meta("humano", {})
	dst = VrmCarregar._esqueleto(h)
	var caminho := String(h.get_path_to(dst))
	var lib: AnimationLibrary = load("res://anims/yukmei.res")
	# --- pulo (Mixamo, pelo retarget de sempre). A subida é do jogo: o quadril não sobe acima do descanso
	var mapa := {}
	for k in MIXAMO_VRM:
		if humano.has(MIXAMO_VRM[k]):
			mapa[k] = humano[MIXAMO_VRM[k]]
	var rt = null
	for par in [["pulo", "pulo_impulso"], ["queda", "queda"]]:
		var cena: Node = (load("res://anims_src/%s.fbx" % par[1]) as PackedScene).instantiate()
		var sk: Skeleton3D = cena.find_children("*", "Skeleton3D", true, false)[0]
		var ap: AnimationPlayer = cena.find_children("*", "AnimationPlayer", true, false)[0]
		if rt == null:
			rt = Retarget.new(sk, dst, mapa)
		else:
			rt.src = sk
		var a: Animation = rt.converter(ap.get_animation(ap.get_animation_list()[0]), caminho, true)
		_sem_subir(a, dst.get_bone_rest(dst.find_bone(humano.hips)).origin.y)
		a.loop_mode = Animation.LOOP_LINEAR if par[0] == "queda" else Animation.LOOP_NONE
		_por(lib, par[0], a)
		cena.free()
	# --- natação (ActorCore)
	for par in [["nado_ini", "freestyle-1s", false], ["nado", "freestyle-2l", true], ["nado_fim", "freestyle-3e", false],
			["mergulho_ini", "submerge-1s", false], ["mergulho", "submerge-2l", true], ["mergulho_fim", "submerge-3e", false],
			["boiar", "above-water-float-idle", true]]:
		var a2: Animation = converter_ac("res://anims_src/%s.fbx" % par[1], caminho)
		a2.loop_mode = Animation.LOOP_LINEAR if par[2] else Animation.LOOP_NONE
		_quadril_no_lugar(a2, dst.get_bone_rest(dst.find_bone(humano.hips)).origin.y)
		_por(lib, par[0], a2)
	print("salvo ", ResourceSaver.save(lib, "res://anims/yukmei.res", ResourceSaver.FLAG_COMPRESS))

func _por(lib: AnimationLibrary, nome: String, a: Animation) -> void:
	if lib.has_animation(nome):
		lib.remove_animation(nome)
	lib.add_animation(nome, a)
	print(nome, " ", a.length)

func _sem_subir(a: Animation, y0: float) -> void:
	for t in a.get_track_count():
		if a.track_get_type(t) != Animation.TYPE_POSITION_3D:
			continue
		for k in a.track_get_key_count(t):
			var v: Vector3 = a.track_get_key_value(t, k)
			if v.y > y0:
				v.y = y0
				a.track_set_key_value(t, k, v)

# o quadril do ActorCore sobe e desce muito (o mergulho vai metros para baixo): quem leva o corpo para cima e para
# baixo na água é o jogo; aqui fica só o balanço em volta do meio (no máximo 15 cm)
func _quadril_no_lugar(a: Animation, y0: float) -> void:
	for t in a.get_track_count():
		if a.track_get_type(t) != Animation.TYPE_POSITION_3D:
			continue
		var n := a.track_get_key_count(t)
		var soma := 0.0
		for k in n:
			soma += (a.track_get_key_value(t, k) as Vector3).y
		var meio := soma / maxf(1.0, n)
		for k in n:
			var v: Vector3 = a.track_get_key_value(t, k)
			v.y = y0 + clampf(v.y - meio, -0.15, 0.15)
			a.track_set_key_value(t, k, v)

static func _q(b: Basis) -> Quaternion:
	return b.orthonormalized().get_rotation_quaternion()

func converter_ac(arq: String, caminho_dst: String) -> Animation:
	var cena: Node3D = (load(arq) as PackedScene).instantiate()
	root.add_child(cena)
	var sk: Skeleton3D = cena.find_children("*", "Skeleton3D", true, false)[0]
	var ap: AnimationPlayer = cena.find_children("*", "AnimationPlayer", true, false)[0]
	var nome_a: String = ap.get_animation_list()[0]
	var a: Animation = ap.get_animation(nome_a)
	var MC := mapa_cc()
	var S: Basis = sk.global_transform.basis
	var Sq := _q(S)
	var D: Basis = dst.global_transform.basis
	var Dq := _q(D)
	# descanso do arquivo (pose em T), no mundo
	var wr := {}
	var pr := {}
	for b in MC:
		var i := sk.find_bone(b)
		if i >= 0:
			wr[b] = Sq * _q(sk.get_bone_global_rest(i).basis)
			pr[b] = sk.global_transform * sk.get_bone_global_rest(i).origin
	# a frente de cada um: ombro esquerdo -> direito e quadril -> cabeça (mundo)
	var hu := func(n: String) -> Vector3: return dst.global_transform * dst.get_bone_global_rest(dst.find_bone(humano[n])).origin
	var dir_d: Vector3 = (hu.call("rightUpperArm") - hu.call("leftUpperArm")).normalized()
	var cima_d: Vector3 = (hu.call("head") - hu.call("hips")).normalized()
	var dir_s: Vector3 = ((pr["CC_Base_R_Upperarm"] as Vector3) - (pr["CC_Base_L_Upperarm"] as Vector3)).normalized()
	var cima_s: Vector3 = ((pr["CC_Base_Head"] as Vector3) - (pr["CC_Base_Hip"] as Vector3)).normalized()
	var Bd := Basis(dir_d, cima_d, dir_d.cross(cima_d)).orthonormalized()
	var Bs := Basis(dir_s, cima_s, dir_s.cross(cima_s)).orthonormalized()
	var C: Quaternion = _q(Bd * Bs.inverse())
	var alt_s: float = (pr["CC_Base_Hip"] as Vector3).y - (cena.global_position.y)
	var hips_d := dst.find_bone(humano.hips)
	var alt_d: float = (dst.global_transform * dst.get_bone_global_rest(hips_d).origin).y - h.global_position.y
	var esc: float = alt_d / maxf(0.01, alt_s)
	# ossos dela por ordem (pai antes do filho) e quem é o par de cada um
	var par_d := {} # índice dela -> osso CC
	for b in MC:
		if wr.has(b) and humano.has(MC[b]):
			var j := dst.find_bone(humano[MC[b]])
			if j >= 0:
				par_d[j] = b
	var r := Animation.new()
	var fps := 30.0
	var n := int(round(a.length * fps)) + 1
	r.length = a.length
	r.step = 1.0 / fps
	var trilhas := {}
	for j in par_d:
		var tt := r.add_track(Animation.TYPE_ROTATION_3D)
		r.track_set_path(tt, caminho_dst + ":" + dst.get_bone_name(j))
		trilhas[j] = tt
	var tp := r.add_track(Animation.TYPE_POSITION_3D)
	r.track_set_path(tp, caminho_dst + ":" + dst.get_bone_name(hips_d))
	ap.play(nome_a)
	for f in n:
		var t: float = minf(f / fps, a.length)
		ap.seek(t, true)
		# pose global dela no espaço do esqueleto dela, osso a osso (pai antes)
		var g := {}
		for j in dst.get_bone_count():
			var p := dst.get_bone_parent(j)
			var gp: Quaternion = g[p] if p >= 0 else Quaternion.IDENTITY
			var rest_l: Quaternion = _q(dst.get_bone_rest(j).basis)
			if par_d.has(j):
				var b: String = par_d[j]
				var i := sk.find_bone(b)
				var w: Quaternion = Sq * _q(sk.get_bone_global_pose(i).basis)
				var delta_w: Quaternion = C * (w * (wr[b] as Quaternion).inverse()) * C.inverse()
				var delta_s: Quaternion = Dq.inverse() * delta_w * Dq
				var quer: Quaternion = delta_s * _q(dst.get_bone_global_rest(j).basis)
				var local: Quaternion = (gp.inverse() * quer).normalized()
				g[j] = gp * local
				r.rotation_track_insert_key(trilhas[j], t, local)
			else:
				g[j] = gp * rest_l
		# quadril: sobe e desce como no arquivo (no lugar: sem andar para os lados)
		var ih := sk.find_bone("CC_Base_Hip")
		var ph: Vector3 = sk.global_transform * sk.get_bone_global_pose(ih).origin
		var dv: Vector3 = C * (ph - (pr["CC_Base_Hip"] as Vector3)) * esc
		dv.x = 0.0
		dv.z = 0.0
		var dv_s: Vector3 = D.inverse() * dv
		var pai_h := dst.get_bone_parent(hips_d)
		var bp: Basis = dst.get_bone_global_rest(pai_h).basis if pai_h >= 0 else Basis()
		r.position_track_insert_key(tp, t, dst.get_bone_rest(hips_d).origin + bp.inverse() * dv_s)
	cena.queue_free()
	return r
