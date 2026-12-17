extends SceneTree
# Entrada (2026-12-17): o cabelo trocado (penteado.gd _montar) ficou mais rápido sem mudar a conta. Confere, bit a bit,
# contra as versões de antes (copiadas aqui):
# 1) _raio (sem a função anônima por célula) em direções aleatórias, nos polos, no corte de ±PI e em grades aleatórias;
# 2) _pesos (sem dicionário e sem sort_custom por vértice) com pesos aleatórios, empates, pesos zero, mais de 4 ossos
#    e ossos repetidos; e com os pesos de verdade das malhas de cabelo de cabelos/vc*.glb (as que estão no repositório).
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/penteado_conta.gd

const Penteado = preload("res://penteado.gd")
const Malhas = preload("res://malhas.gd")

var falhas := 0

func _falha(t: String) -> void:
	falhas += 1
	if falhas <= 20:
		print("FALHOU ", t)

# ---- como era antes ----
static func _raio_antes(R: PackedFloat32Array, d: Vector3) -> float:
	var GT: int = Penteado.GRADE_T
	var GF: int = Penteado.GRADE_F
	var l := maxf(d.length(), 1e-6)
	var tt := acos(clampf(d.y / l, -1.0, 1.0)) / PI * GT - 0.5
	var ff := (atan2(d.x, d.z) + PI) / TAU * GF - 0.5
	var t0 := floori(tt)
	var f0 := floori(ff)
	var at := tt - t0
	var af := ff - f0
	var v := func(t: int, f: int) -> float:
		return R[clampi(t, 0, GT - 1) * GF + posmod(f, GF)]
	return lerpf(lerpf(v.call(t0, f0), v.call(t0, f0 + 1), af), lerpf(v.call(t0 + 1, f0), v.call(t0 + 1, f0 + 1), af), at)

static func _pesos_antes(Bd, Wd, kd: int, bind_junta: Array, n: int, B: PackedInt32Array, W: PackedFloat32Array) -> void:
	for i in n:
		var soma := {}
		for j in kd:
			var w: float = Wd[i * kd + j]
			if w > 0.0:
				var o: int = bind_junta[Bd[i * kd + j]]
				soma[o] = soma.get(o, 0.0) + w
		if soma.is_empty():
			soma[0] = 1.0
		var ks := soma.keys()
		ks.sort_custom(func(x, y): return soma[x] > soma[y])
		var tot := 0.0
		for j in mini(ks.size(), 4):
			tot += soma[ks[j]]
		for j in mini(ks.size(), 4):
			B[i * 4 + j] = ks[j]
			W[i * 4 + j] = soma[ks[j]] / tot

func _comparar_pesos(rotulo: String, Bd, Wd, kd: int, bj: Array, n: int) -> void:
	var B1 := PackedInt32Array(); var W1 := PackedFloat32Array()
	var B2 := PackedInt32Array(); var W2 := PackedFloat32Array()
	for x in [B1, W1, B2, W2]:
		x.resize(n * 4)
	_pesos_antes(Bd, Wd, kd, bj, n, B1, W1)
	Penteado._pesos(Bd, Wd, kd, bj, n, B2, W2)
	if B1 != B2:
		for i in B1.size():
			if B1[i] != B2[i]:
				_falha("%s: osso %d diferente (%d x %d)" % [rotulo, i, B1[i], B2[i]])
				break
	if W1 != W2:
		for i in W1.size():
			if W1[i] != W2[i]:
				_falha("%s: peso %d diferente (%s x %s)" % [rotulo, i, W1[i], W2[i]])
				break

func _initialize() -> void:
	var casos := 0
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261217
	var n_grade: int = Penteado.GRADE_T * Penteado.GRADE_F
	# 1) _raio
	for g in 6:
		var R := PackedFloat32Array()
		R.resize(n_grade)
		for i in n_grade:
			R[i] = rng.randf_range(0.0, 0.2)
		var dirs: Array[Vector3] = [Vector3.UP, Vector3.DOWN, Vector3(0, 0, -1), Vector3(-1e-9, 0.3, -1), Vector3(1e-9, 0.3, -1), Vector3.ZERO, Vector3(1e-8, 0, 0)]
		for i in 20000:
			dirs.append(Vector3(rng.randfn(), rng.randfn(), rng.randfn()) * rng.randf_range(0.001, 0.3))
		for d in dirs:
			var a := _raio_antes(R, d)
			var b: float = Penteado._raio(R, d)
			if a != b:
				_falha("_raio %s: %s x %s" % [d, a, b])
			casos += 1
	# 2) _pesos aleatórios (empates, zeros, ossos repetidos, até 8 por vértice)
	for kd in [0, 1, 2, 4, 8]:
		var n := 3000
		var Bd := PackedInt32Array(); var Wd := PackedFloat32Array()
		Bd.resize(n * kd); Wd.resize(n * kd)
		var nb := 12
		for i in n * kd:
			Bd[i] = rng.randi_range(0, nb - 1)
			var r := rng.randf()
			Wd[i] = 0.0 if r < 0.2 else (0.25 if r < 0.45 else (0.5 if r < 0.55 else rng.randf()))
		var bj: Array = []
		for j in nb:
			bj.append(rng.randi_range(0, 5)) # vários binds caem no mesmo osso (soma)
		_comparar_pesos("aleatório kd=%d" % kd, Bd, Wd, kd, bj, n)
		casos += n
	# pesos de verdade dos cabelos do repositório
	var reais := 0
	for k in range(1, 8):
		var cam := "res://cabelos/vc%d.glb" % k
		if not ResourceLoader.exists(cam):
			continue
		var no: Node3D = (load(cam) as PackedScene).instantiate()
		for mi in no.find_children("*", "MeshInstance3D", true, false):
			if mi.mesh == null or mi.skin == null:
				continue
			for sfc in mi.mesh.get_surface_count():
				var a: Array = Malhas.arrays(mi.mesh, sfc)
				var V = a[Mesh.ARRAY_VERTEX]
				var Bd = a[Mesh.ARRAY_BONES]
				var Wd = a[Mesh.ARRAY_WEIGHTS]
				if V == null or Bd == null or Wd == null or V.size() == 0:
					continue
				var kd: int = Bd.size() / V.size()
				var bj: Array = []
				for j in mi.skin.get_bind_count():
					bj.append(j % 7)
				_comparar_pesos("%s %s/%d" % [cam.get_file(), mi.name, sfc], Bd, Wd, kd, bj, V.size())
				casos += V.size()
				reais += 1
		no.free()
	if reais == 0:
		_falha("nenhuma malha de cabelo com pesos em cabelos/")
	print("PENTEADO_CONTA %s: %d casos (%d malhas reais), %d falhas" % ["ok" if falhas == 0 else "FALHOU", casos, reais, falhas])
	quit(1 if falhas else 0)
