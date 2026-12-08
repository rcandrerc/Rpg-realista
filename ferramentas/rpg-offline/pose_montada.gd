extends SkeletonModifier3D
# Pose de montaria: depois das animações, dobra as pernas da Yukmei sobre a sela
# (coxa para a frente e aberta, joelho dobrado) e põe as mãos na rédea.
var ossos := {} # índice do osso -> rotação local

func preparar(sk: Skeleton3D, humano: Dictionary) -> void:
	ossos.clear()
	for lado in [["left", 1.0], ["right", -1.0]]:
		var s: float = lado[1]
		var coxa := sk.find_bone(humano.get(lado[0] + "UpperLeg", ""))
		var canela := sk.find_bone(humano.get(lado[0] + "LowerLeg", ""))
		var pe := sk.find_bone(humano.get(lado[0] + "Foot", ""))
		if coxa >= 0:
			ossos[coxa] = sk.get_bone_rest(coxa).basis.get_rotation_quaternion() * Quaternion(Vector3.RIGHT, -1.25) * Quaternion(Vector3.BACK, s * 0.62)
		if canela >= 0:
			ossos[canela] = sk.get_bone_rest(canela).basis.get_rotation_quaternion() * Quaternion(Vector3.RIGHT, 1.3)
		# braços: mãos à frente da barriga, segurando a rédea
		var braco := sk.find_bone(humano.get(lado[0] + "UpperArm", ""))
		var antebraco := sk.find_bone(humano.get(lado[0] + "LowerArm", ""))
		if braco >= 0:
			ossos[braco] = Quaternion(Vector3.UP, -s * 0.35) * Quaternion(Vector3.BACK, -s * 1.25)
		if antebraco >= 0:
			ossos[antebraco] = Quaternion(Vector3.UP, -s * 1.35)
		if pe >= 0:
			ossos[pe] = sk.get_bone_rest(pe).basis.get_rotation_quaternion() * Quaternion(Vector3.RIGHT, -0.35)

func _process_modification_with_delta(_delta: float) -> void:
	var sk := get_skeleton()
	if sk == null:
		return
	for i in ossos:
		sk.set_bone_pose_rotation(i, ossos[i])
