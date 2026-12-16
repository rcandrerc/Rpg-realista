extends SceneTree
# Região dos olhos na pele do rosto do VRoid (André 2026-12-16: "formato do rosto e olhos tudo separado"): os
# conjuntos de olho do VRoid Studio mudam a malha da pele só em volta dos olhos. Comparando os 7 rostos de moça
# (rostos/vf0..vf6.glb, iguais fora dos olhos), cada vértice ganha um peso: 1 onde algum formato de olho mexe, caindo
# até 0 a RAIO dali. O rosto.gd usa o peso para pôr os olhos de um rosto na pele de outro (o vértice é achado pela UV,
# que é a mesma em todo rosto do VRoid). Grava rostos/olho_regiao.json: [u, v, peso, ...] dos vértices com peso > 0.
# godot --headless --path godot-prototipo -s ../ferramentas/aparencia/olho-regiao.gd
const Malhas = preload("res://malhas.gd")
const MEXE := 0.0003 # 0,3 mm
const RAIO := 0.012
const MEIO := Vector2(0.008, 0.022) # distância da linha do meio do rosto (x) onde o peso vai de 0 a 1

func pele(arq: String) -> Array:
	var n: Node = load(arq).instantiate()
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		if "Face_00_SKIN" in str(mi.mesh.surface_get_name(0)):
			var a: Array = Malhas.arrays(mi.mesh, 0)
			n.free()
			return [a[Mesh.ARRAY_VERTEX], a[Mesh.ARRAY_TEX_UV]]
	n.free()
	return []

static func chave(uv: Vector2) -> Vector2i:
	return Vector2i(roundi(uv.x * 4096.0), roundi(uv.y * 4096.0))

func _initialize() -> void:
	var base := pele("res://rostos/vf0.glb")
	var V: PackedVector3Array = base[0]
	var U: PackedVector2Array = base[1]
	var mexe := PackedFloat32Array()
	mexe.resize(V.size())
	for k in range(1, 7):
		var o := pele("res://rostos/vf%d.glb" % k)
		var g := {}
		for j in o[1].size():
			g[chave(o[1][j])] = j
		for i in V.size():
			var j = g.get(chave(U[i]))
			if j != null:
				mexe[i] = maxf(mexe[i], V[i].distance_to(o[0][j]))
	var dentro := []
	for i in V.size():
		if mexe[i] > MEXE:
			dentro.append(V[i])
	var saida := []
	var n := 0
	for i in V.size():
		var d := 1e9
		for p in dentro:
			d = minf(d, V[i].distance_to(p))
		# no meio do rosto (ponte do nariz) fica a pele do rosto da cabeça: lá o nariz de um com o olho do outro dobrava
		var w := (1.0 - smoothstep(0.0, RAIO, d)) * smoothstep(MEIO.x, MEIO.y, absf(V[i].x))
		if w > 0.001:
			saida.append_array([snappedf(U[i].x, 0.000001), snappedf(U[i].y, 0.000001), snappedf(w, 0.001)])
			if w > 0.99:
				n += 1
	var f := FileAccess.open("res://rostos/olho_regiao.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(saida))
	print("vértices: ", V.size(), " mexem: ", dentro.size(), " com peso: ", saida.size() / 3, " inteiros: ", n)
	quit()
