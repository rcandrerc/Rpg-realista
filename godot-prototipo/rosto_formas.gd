# Formato do rosto (André 2026-12-15: "5 tipos de rosto, 5 tipos de olho, 5 tipos de boca... combando isso tudo";
# "manter sempre o corpo da ruiva e o corpo do menino"). Queixo, mandíbula e bochechas mudam; olhos, corpo e pescoço
# não. Os 5 formatos saíram dos controles "Face Shape" do VRoid Studio (ferramentas/aparencia/formas-rosto.py,
# rostos/formas.json): para cada vértice da pele do rosto do VRoid, quanto ele anda em cada formato.
# Aqui cada vértice de cada malha do rosto na cabeça (o do corpo ou o trocado em rosto.gd) anda o quanto anda o vértice
# dos vértices do VRoid mais perto dele (média pesada pela distância dos 4 mais perto, para não fazer degrau), em
# coordenadas normalizadas pela caixa da pele do rosto, eixo por eixo (a Ruiva e o rapaz têm cabeças de tamanhos
# diferentes; o rosto próprio do rapaz é de um VRoid antigo, com outra malha e olhando para -Z: a caixa e o lado da
# frente resolvem). Os vértices de cada blend shape andam junto (no Godot as formas guardam a posição inteira).
# A malha deformada é uma cópia guardada (uma por malha base e formato): os outros corpos com o mesmo rosto não mudam.
# Quem chama: Aparencia.aplicar ("forma"), depois do rosto.gd e antes do rosto_pecas.gd.
extends RefCounted
const Malhas = preload("res://malhas.gd")
const ARQUIVO := "res://rostos/formas.json"
const CELULA := 0.03 # grade de busca (coordenadas normalizadas)

static var _dados = null # {"pontos": PackedVector3Array, "formas": [PackedVector3Array], "grade": {Vector3i: [i]}}
static var _copias := {} # "id da malha base|formato" -> ArrayMesh
static var _caixa := {} # id da malha da pele -> [centro, tamanho por eixo, olha para -Z]
const VIZINHOS := 4
# os formatos do VRoid Studio mudam pouco o rosto (o rosto inteiro anda 1-5 %): no jogo vão com o dobro
const FORCA := 2.0

static func quantos() -> int:
	var d = _ler()
	return 0 if d == null else (d.formas as Array).size()

static func _ler():
	if _dados != null:
		return _dados if _dados is Dictionary else null
	_dados = false
	if not ResourceLoader.exists(ARQUIVO) and not FileAccess.file_exists(ARQUIVO):
		return null
	var j = JSON.parse_string(FileAccess.get_file_as_string(ARQUIVO))
	if not (j is Dictionary):
		return null
	var pts := PackedVector3Array()
	var lp: Array = j.pontos
	for i in range(0, lp.size(), 3):
		pts.append(Vector3(lp[i], lp[i + 1], lp[i + 2]))
	var formas := []
	for f in j.formas:
		var d := PackedVector3Array()
		for i in range(0, f.size(), 3):
			d.append(Vector3(f[i], f[i + 1], f[i + 2]))
		formas.append(d)
	var grade := {}
	for i in pts.size():
		var k := Vector3i((pts[i] / CELULA).floor())
		if not grade.has(k):
			grade[k] = []
		grade[k].append(i)
	_dados = {"pontos": pts, "formas": formas, "grade": grade}
	return _dados

# malha original de uma malha do rosto (sem a cópia de formato nem a de peças)
static func _origem(m: Mesh) -> Mesh:
	while m != null:
		if m.has_meta("forma_base"):
			m = m.get_meta("forma_base")
		elif m.has_meta("pecas_base"):
			m = m.get_meta("pecas_base")
		else:
			break
	return m

static func _e_rosto(m: Mesh) -> bool:
	if not (m is ArrayMesh) or m.get_surface_count() == 0: # malha pronta (cilindro, esfera) não tem nome de superfície
		return false
	var n := str(m.surface_get_name(0))
	return n.contains("_FACE") or n.contains("_EYE") or n.contains("_Face_00_SKIN")

static func aplicar(no: Node3D, forma) -> void:
	var f := int(forma) if forma != null and str(forma).is_valid_int() else 0
	var d = _ler() if f > 0 else null
	if d != null and f > (d.formas as Array).size():
		d = null
	var malhas := []
	var pele: Mesh = null
	for mi: MeshInstance3D in no.find_children("*", "MeshInstance3D", true, false):
		var base := _origem(mi.mesh)
		if not _e_rosto(base):
			continue
		malhas.append([mi, base])
		# a pele do rosto (o rapaz antigo tem duas: a maior é o rosto)
		if str(base.surface_get_name(0)).contains("_Face_00_SKIN") and base.get_blend_shape_count() > 0:
			if pele == null or base.surface_get_array_len(0) > pele.surface_get_array_len(0):
				pele = base
	for par in malhas:
		var mi: MeshInstance3D = par[0]
		var base: Mesh = par[1]
		if d == null or pele == null:
			if mi.mesh.has_meta("forma_base") or (mi.mesh.has_meta("pecas_base") and _origem(mi.mesh) != mi.mesh.get_meta("pecas_base")):
				mi.mesh = base # sem formato: volta a malha original (rosto_pecas.gd põe as peças de novo)
			continue
		var chave := "%d|%d|%d" % [base.get_instance_id(), pele.get_instance_id(), f]
		if not _copias.has(chave):
			_copias[chave] = _deformar(base, _caixa_de(pele), d, f - 1)
		var alvo: Mesh = _copias[chave]
		if mi.mesh != alvo and not (mi.mesh.has_meta("pecas_base") and mi.mesh.get_meta("pecas_base") == alvo):
			mi.mesh = alvo

static func _caixa_de(pele: Mesh) -> Array:
	var id := pele.get_instance_id()
	if not _caixa.has(id):
		var v := Malhas.vertices(pele, 0)
		var lo := Vector3(1e9, 1e9, 1e9)
		var hi := -lo
		for p in v:
			lo = lo.min(p)
			hi = hi.max(p)
		var c := (lo + hi) * 0.5
		var mz := 0.0
		for p in v:
			mz += p.z
		# a pele do rosto é uma casca aberta atrás: a maior parte dos vértices fica do lado da frente
		_caixa[id] = [c, (hi - lo).max(Vector3(0.001, 0.001, 0.001)), mz / maxf(v.size(), 1) < c.z]
	return _caixa[id]

# quanto o ponto p (coordenadas da malha) anda no formato k
static func _desloca(p: Vector3, cx: Array, d: Dictionary, k: int) -> Vector3:
	var q: Vector3 = (p - cx[0]) / (cx[1] as Vector3)
	var vira: bool = cx[2]
	if vira:
		q = Vector3(-q.x, q.y, -q.z)
	var c := Vector3i((q / CELULA).floor())
	var pts: PackedVector3Array = d.pontos
	var achados := [] # [distância², índice]
	for r in [1, 2, 3]:
		achados.clear()
		for dx in range(-r, r + 1):
			for dy in range(-r, r + 1):
				for dz in range(-r, r + 1):
					var l = d.grade.get(c + Vector3i(dx, dy, dz))
					if l != null:
						for i in l:
							achados.append([(pts[i] - q).length_squared(), i])
		if achados.size() >= VIZINHOS:
			break
	if achados.is_empty():
		return Vector3.ZERO # longe da pele do VRoid (não é rosto): não anda
	achados.sort_custom(func(a, b): return a[0] < b[0])
	var soma := Vector3.ZERO
	var peso := 0.0
	var fk: PackedVector3Array = d.formas[k]
	for j in mini(VIZINHOS, achados.size()):
		var w := 1.0 / (float(achados[j][0]) + 1e-6)
		soma += fk[achados[j][1]] * w
		peso += w
	var r := soma / peso
	if vira:
		r = Vector3(-r.x, r.y, -r.z)
	return r * (cx[1] as Vector3) * FORCA

static func _deformar(base: ArrayMesh, cx: Array, d: Dictionary, k: int) -> ArrayMesh:
	var nova := ArrayMesh.new()
	nova.set_meta("forma_base", base)
	nova.blend_shape_mode = base.blend_shape_mode
	for b in base.get_blend_shape_count():
		nova.add_blend_shape(base.get_blend_shape_name(b))
	for s in base.get_surface_count():
		var arr: Array = Malhas.arrays(base, s)
		var bs: Array = Malhas.formas(base, s).duplicate(true)
		var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var mov := PackedVector3Array()
		mov.resize(v.size())
		for i in v.size():
			mov[i] = _desloca(v[i], cx, d, k)
			v[i] += mov[i]
		arr[Mesh.ARRAY_VERTEX] = v
		for f in bs.size():
			var fv: PackedVector3Array = bs[f][Mesh.ARRAY_VERTEX]
			for i in mini(fv.size(), mov.size()):
				fv[i] += mov[i]
			bs[f][Mesh.ARRAY_VERTEX] = fv
		var flags := base.surface_get_format(s) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS
		Malhas.montar_superficie(nova, base.surface_get_primitive_type(s), arr, bs, {}, flags)
		nova.surface_set_name(s, base.surface_get_name(s))
		nova.surface_set_material(s, base.surface_get_material(s))
	return nova
