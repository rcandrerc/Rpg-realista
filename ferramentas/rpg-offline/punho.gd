extends SkeletonModifier3D
# Punho fechado: depois das animações, dobra os dedos em volta do cabo da arma.
# Nos ossos da Yukmei os dedos da mão direita apontam para -X e a palma para -Y:
# fechar = girar em volta do Z local (esquerda espelhada).
var direita := true
var esquerda := false
var _dedos := {"right": [], "left": []} # [índice, ângulo]
var _polegar := {"right": [], "left": []}

const DOBRA := [1.25, 1.45, 0.9] # falange 1, 2, 3 (radianos)
var EIXO_POLEGAR := Vector3.UP

func preparar(sk: Skeleton3D) -> void:
	for lado in [["right", "R", 1.0], ["left", "L", -1.0]]:
		var l: Array = []
		for dedo in ["Index", "Middle", "Ring", "Little"]:
			for k in 3:
				var i := sk.find_bone("J_Bip_%s_%s%d" % [lado[1], dedo, k + 1])
				if i >= 0:
					l.append([i, float(lado[2]) * DOBRA[k]])
		_dedos[lado[0]] = l
		var p: Array = []
		for k in 3:
			var i := sk.find_bone("J_Bip_%s_Thumb%d" % [lado[1], k + 1])
			if i >= 0:
				p.append([i, float(lado[2]) * [0.0, 0.5, 0.6][k]])
		_polegar[lado[0]] = p

func _process_modification_with_delta(_delta: float) -> void:
	var sk := get_skeleton()
	if sk == null:
		return
	for lado in ["right", "left"]:
		if (lado == "right" and not direita) or (lado == "left" and not esquerda):
			continue
		for d in _dedos[lado]:
			var i: int = d[0]
			sk.set_bone_pose_rotation(i, sk.get_bone_pose_rotation(i) * Quaternion(Vector3.BACK, float(d[1])))
		for d in _polegar[lado]:
			var i: int = d[0]
			sk.set_bone_pose_rotation(i, sk.get_bone_pose_rotation(i) * Quaternion(EIXO_POLEGAR, float(d[1])))
