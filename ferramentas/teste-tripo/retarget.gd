extends RefCounted
class_name Retarget
# Passa uma animação do Mixamo (pose T) para o esqueleto Mixamo do Tripo (pose A).
# Os nomes dos ossos são os mesmos; o que muda é a pose de descanso. Primeiro "endireita" a pose A dela para a
# pose T do Mixamo (cada osso dos braços, pernas e coluna aponta para o mesmo lado que no Mixamo), depois aplica
# o movimento de cada osso no espaço do mundo. Sem isso o braço entra no corpo.

const FILHO := {
	"Spine": "Spine1", "Spine1": "Spine2", "Spine2": "Neck", "Neck": "Head",
	"LeftShoulder": "LeftArm", "LeftArm": "LeftForeArm", "LeftForeArm": "LeftHand", "LeftHand": "LeftHandMiddle1",
	"RightShoulder": "RightArm", "RightArm": "RightForeArm", "RightForeArm": "RightHand", "RightHand": "RightHandMiddle1",
	"LeftUpLeg": "LeftLeg", "LeftLeg": "LeftFoot", "LeftFoot": "LeftToeBase",
	"RightUpLeg": "RightLeg", "RightLeg": "RightFoot", "RightFoot": "RightToeBase",
}

var src: Skeleton3D
var dst: Skeleton3D
var gs := {} # nome -> rotação global de descanso (Mixamo)
var gt := {} # nome -> rotação global de descanso dela, já endireitada para a pose T
var pre := "mixamorig_"
# esqueleto com outros nomes (VRoid, 2026-12-06): osso do Mixamo (sem prefixo) -> nome no esqueleto dela.
# Vazio = mesmos nomes (moça, elfa).
var mapa := {}
var _inv := {}

func _init(s: Skeleton3D, d: Skeleton3D, m := {}) -> void:
	src = s
	dst = d
	mapa = m
	for k in mapa:
		_inv[mapa[k]] = k
	for i in src.get_bone_count():
		gs[src.get_bone_name(i)] = src.get_bone_global_rest(i).basis.orthonormalized().get_rotation_quaternion()
	for i in dst.get_bone_count():
		_alinhar(i)

# nome do osso dela para um osso do Mixamo (com prefixo)
func _nd(mixamo: String) -> String:
	if mapa.is_empty():
		return mixamo
	return String(mapa.get(mixamo.trim_prefix(pre), ""))

# nome do Mixamo (com prefixo) para um osso dela; "" se não tem par
func _nm(dela: String) -> String:
	if mapa.is_empty():
		return dela
	return pre + String(_inv[dela]) if _inv.has(dela) else ""

func _rest_local(sk: Skeleton3D, i: int) -> Quaternion:
	return sk.get_bone_rest(i).basis.orthonormalized().get_rotation_quaternion()

func _alinhar(i: int) -> Quaternion:
	var nome := dst.get_bone_name(i)
	if gt.has(nome):
		return gt[nome]
	var p := dst.get_bone_parent(i)
	var g: Quaternion
	if p < 0:
		g = dst.get_bone_global_rest(i).basis.orthonormalized().get_rotation_quaternion()
	else:
		g = _alinhar(p) * _rest_local(dst, i)
	var curto := _nm(nome).trim_prefix(pre)
	if FILHO.has(curto):
		var c := dst.find_bone(_nd(pre + FILHO[curto]))
		var cs := src.find_bone(pre + FILHO[curto])
		var js := src.find_bone(pre + curto)
		if c >= 0 and cs >= 0 and js >= 0:
			var dir_t: Vector3 = g * dst.get_bone_rest(c).origin
			var dir_s: Vector3 = gs[pre + curto] * src.get_bone_rest(cs).origin
			if dir_t.length() > 0.00001 and dir_s.length() > 0.00001:
				g = Quaternion(dir_t.normalized(), dir_s.normalized()) * g
	gt[nome] = g
	return g

func converter(a: Animation, caminho_dst: String, em_lugar := true) -> Animation:
	var r := Animation.new()
	r.length = a.length
	r.step = a.step
	var hs := src.find_bone(pre + "Hips")
	var hd := dst.find_bone(_nd(pre + "Hips"))
	var k: float = dst.get_bone_global_rest(hd).origin.y / max(0.001, src.get_bone_global_rest(hs).origin.y)
	for t in a.get_track_count():
		var cam := String(a.track_get_path(t))
		var nome := cam.get_slice(":", 1)
		var i := src.find_bone(nome)
		var j := dst.find_bone(_nd(nome))
		if i < 0 or j < 0:
			continue
		var tipo := a.track_get_type(t)
		if tipo == Animation.TYPE_ROTATION_3D:
			var ps := src.get_bone_parent(i)
			var gp_s: Quaternion = gs[src.get_bone_name(ps)] if ps >= 0 else Quaternion.IDENTITY
			var pd := dst.get_bone_parent(j)
			var gp_t: Quaternion = gt[dst.get_bone_name(pd)] if pd >= 0 else Quaternion.IDENTITY
			var rs := _rest_local(src, i)
			var nt := r.add_track(Animation.TYPE_ROTATION_3D)
			r.track_set_path(nt, caminho_dst + ":" + dst.get_bone_name(j))
			for kk in a.track_get_key_count(t):
				var q: Quaternion = a.track_get_key_value(t, kk)
				var dw: Quaternion = gp_s * q * rs.inverse() * gp_s.inverse()
				r.rotation_track_insert_key(nt, a.track_get_key_time(t, kk), (gp_t.inverse() * dw * gt[dst.get_bone_name(j)]).normalized())
		elif tipo == Animation.TYPE_POSITION_3D and nome == pre + "Hips":
			var o_s: Vector3 = src.get_bone_rest(i).origin
			var o_d: Vector3 = dst.get_bone_rest(j).origin
			var nt := r.add_track(Animation.TYPE_POSITION_3D)
			r.track_set_path(nt, caminho_dst + ":" + dst.get_bone_name(j))
			for kk in a.track_get_key_count(t):
				var v: Vector3 = (a.track_get_key_value(t, kk) as Vector3) - o_s
				if em_lugar:
					v.x = 0.0
					v.z = 0.0
				r.position_track_insert_key(nt, a.track_get_key_time(t, kk), o_d + v * k)
	return r
