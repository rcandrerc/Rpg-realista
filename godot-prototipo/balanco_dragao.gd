extends SkeletonModifier3D
# Asas e rabo do dragão humanoide (André 2026-12-21): as animações Mixamo só mexem no corpo; aqui as asas batem devagar
# (monstro pesado, ~0,4 Hz como o André pediu no dragão de antes) e o rabo balança, com a ponta atrasada. Roda depois da
# animação (SkeletonModifier3D). Os ossos dragaoAsa*/dragaoCauda* vêm de ferramentas/dragao-humanoide/montar_dragao.py com
# o giro de descanso do corpo (x esquerda, y cima, z frente), então os giros abaixo são em eixos do corpo.

const ASA_HZ := 0.4
const RABO_HZ := 0.5
var ossos := {}
var fase := randf() * TAU

static func ligar(no: Node3D) -> void:
	for sk in no.find_children("*", "Skeleton3D", true, false):
		if (sk as Skeleton3D).find_bone("dragaoCauda0") >= 0 and sk.find_child("balanco_dragao", false, false) == null:
			var b = load("res://balanco_dragao.gd").new()
			b.name = "balanco_dragao"
			sk.add_child(b)

func _ready() -> void:
	var sk := get_skeleton()
	if sk == null:
		return
	for n in ["dragaoAsaE0", "dragaoAsaE1", "dragaoAsaE2", "dragaoAsaE3", "dragaoAsaD0", "dragaoAsaD1", "dragaoAsaD2", "dragaoAsaD3",
			"dragaoCauda0", "dragaoCauda1", "dragaoCauda2", "dragaoCauda3", "dragaoCauda4"]:
		var i := sk.find_bone(n)
		if i >= 0:
			ossos[n] = i

func _girar(sk: Skeleton3D, n: String, q: Quaternion) -> void:
	if ossos.has(n):
		var i: int = ossos[n]
		sk.set_bone_pose_rotation(i, sk.get_bone_rest(i).basis.get_rotation_quaternion() * q)

func _process_modification() -> void:
	var sk := get_skeleton()
	if sk == null or ossos.is_empty():
		return
	var t := Time.get_ticks_msec() / 1000.0 + fase
	# asas: sobem e descem (giro na frente-trás do corpo), a ponta vai atrás da raiz e abre mais
	for k in 4:
		var bate := sin(t * TAU * ASA_HZ - k * 0.5) * (0.07 + 0.025 * k)
		var recua := sin(t * TAU * ASA_HZ - k * 0.5 + 1.2) * 0.04
		_girar(sk, "dragaoAsaE%d" % k, Quaternion(Vector3.BACK, bate) * Quaternion(Vector3.UP, recua))
		_girar(sk, "dragaoAsaD%d" % k, Quaternion(Vector3.BACK, -bate) * Quaternion(Vector3.UP, -recua))
	# rabo: balança de lado com onda que corre até a ponta, e um leve sobe e desce
	for k in 5:
		var lado := sin(t * TAU * RABO_HZ - k * 0.7) * (0.07 + 0.03 * k)
		var sobe := sin(t * TAU * RABO_HZ * 0.5 - k * 0.6) * 0.05
		_girar(sk, "dragaoCauda%d" % k, Quaternion(Vector3.UP, lado) * Quaternion(Vector3.RIGHT, sobe))
