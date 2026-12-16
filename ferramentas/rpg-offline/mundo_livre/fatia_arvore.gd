extends RefCounted
# Árvore cortada como no Age of Embers (godot-prototipo/queda_arvore.gd, André 2026-12-16: "o corte das árvores ...
# tenta fazer igual o do age of embers"): a malha da própria árvore é cortada na altura do toco. O pé fica no chão
# como toco, com a mesma casca, e um corte de madeira clara por cima; o resto (tronco e copa) é o que tomba, com o
# corte por baixo. As metades são feitas uma vez por modelo e repartidas por todas as árvores iguais.

const CORTE_M := 0.5 # m acima do pé do modelo (a árvore fica 0,15 m enterrada: o toco sai uns 0,35 m do chão)

static var _partes := {} # caminho -> {"l": [{mesh, t, mats}], "alto": m do topo no espaço do modelo}
static var _metades := {} # "caminho|i|cima|corte" -> {mesh, mapa}
static var mat_corte: StandardMaterial3D

static func _mat_corte() -> StandardMaterial3D:
	if mat_corte == null:
		mat_corte = StandardMaterial3D.new()
		mat_corte.albedo_color = Color("d9b98a") # a mesma madeira clara do Age of Embers
		mat_corte.roughness = 0.9
		mat_corte.cull_mode = BaseMaterial3D.CULL_DISABLED
	return mat_corte

# as malhas do modelo, com o lugar de cada uma em relação à raiz do modelo e o material de cada superfície
static func partes(caminho: String, cena: PackedScene) -> Dictionary:
	if _partes.has(caminho):
		return _partes[caminho]
	var r := {"l": [], "alto": 0.0}
	if cena == null:
		_partes[caminho] = r
		return r
	var raiz: Node3D = cena.instantiate()
	var alto := 0.0
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		var m3 := mi as MeshInstance3D
		if m3.mesh == null:
			continue
		var t := Transform3D.IDENTITY
		var nd: Node = m3
		while nd != raiz and nd != null:
			t = (nd as Node3D).transform * t
			nd = nd.get_parent()
		var mats := []
		for s in m3.mesh.get_surface_count():
			mats.append(m3.get_active_material(s))
		r.l.append({"mesh": m3.mesh, "t": t, "mats": mats})
		alto = maxf(alto, (t * m3.get_aabb()).end.y)
	r.alto = alto
	raiz.free()
	_partes[caminho] = r
	return r

# o toco (cima = false) ou o que cai (cima = true), sem escala: quem chama põe no lugar, no giro e na escala da árvore.
# corte = altura do corte no espaço do modelo. Devolve null se o modelo não tem o que cortar.
static func montar(caminho: String, cena: PackedScene, corte: float, cima: bool, mats_copia: Array = []) -> Node3D:
	var P := partes(caminho, cena)
	var raiz: Node3D = null
	var i := 0
	for p in P.l:
		var k := "%s|%d|%s|%.3f" % [caminho, i, cima, corte]
		i += 1
		if not _metades.has(k):
			_metades[k] = _cortar(p.mesh, p.t, corte, cima)
		var f: Dictionary = _metades[k]
		if f.mesh == null:
			continue
		if raiz == null:
			raiz = Node3D.new()
		var mi := MeshInstance3D.new()
		mi.mesh = f.mesh
		mi.transform = p.t
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		for j in f.mapa.size():
			var orig: int = f.mapa[j]
			var mt = _mat_corte() if orig < 0 else p.mats[orig]
			if cima and mt is BaseMaterial3D: # o que cai apaga no fim: uma cópia do material
				mt = (mt as BaseMaterial3D).duplicate()
				mt.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_DISABLED
				mt.set_meta("alfa", mt.albedo_color.a)
				mats_copia.append(mt)
			if mt != null:
				mi.set_surface_override_material(j, mt)
		raiz.add_child(mi)
	return raiz

# raio do tronco na altura do corte (espaço do modelo); 0 se não deu para cortar
static func raio(caminho: String, cena: PackedScene, corte: float) -> float:
	var P := partes(caminho, cena)
	var r := 0.0
	var i := 0
	for p in P.l:
		var k := "%s|%d|%s|%.3f" % [caminho, i, false, corte]
		i += 1
		if not _metades.has(k):
			_metades[k] = _cortar(p.mesh, p.t, corte, false)
		r = maxf(r, float(_metades[k].get("raio", 0.0)))
	return r

# queda_arvore.gd _cortar, com o plano do corte no espaço do modelo (d = altura do vértice no modelo - corte). mapa[j]
# = a superfície da malha original da superfície j (-1 = o corte, madeira clara)
static func _cortar(mesh: Mesh, t: Transform3D, corte: float, cima: bool) -> Dictionary:
	var am := ArrayMesh.new()
	var mapa := []
	var bordas := PackedVector3Array() # pares de pontos no plano do corte (espaço da malha)
	var sinal := 1.0 if cima else -1.0
	var dist := func(v: Vector3) -> float: return ((t * v).y - corte) * sinal
	for s in mesh.get_surface_count():
		if mesh.surface_get_primitive_type(s) != Mesh.PRIMITIVE_TRIANGLES:
			continue
		var a := mesh.surface_get_arrays(s)
		var vs: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var ns = a[Mesh.ARRAY_NORMAL]
		var tg = a[Mesh.ARRAY_TANGENT]
		var cs = a[Mesh.ARRAY_COLOR]
		var uv = a[Mesh.ARRAY_TEX_UV]
		var uv2 = a[Mesh.ARRAY_TEX_UV2]
		var idx = a[Mesh.ARRAY_INDEX]
		# superfície toda de um lado (a folhagem, quase sempre): vai inteira ou fica de fora
		var lados := 0
		for v in vs:
			lados |= 1 if float(dist.call(v)) >= 0.0 else 2
			if lados == 3:
				break
		if lados == 2:
			continue
		if lados == 1:
			var inteira := []
			inteira.resize(Mesh.ARRAY_MAX)
			for q in [Mesh.ARRAY_VERTEX, Mesh.ARRAY_NORMAL, Mesh.ARRAY_TANGENT, Mesh.ARRAY_COLOR, Mesh.ARRAY_TEX_UV, Mesh.ARRAY_TEX_UV2, Mesh.ARRAY_INDEX]:
				inteira[q] = a[q]
			am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, inteira)
			mapa.append(s)
			continue
		var ov := PackedVector3Array()
		var on := PackedVector3Array()
		var otg := PackedFloat32Array()
		var ocs := PackedColorArray()
		var ouv := PackedVector2Array()
		var ouv2 := PackedVector2Array()
		var n_tri: int = (idx.size() if idx != null else vs.size()) / 3
		var tri := [0, 0, 0]
		var d := [0.0, 0.0, 0.0]
		for k in n_tri:
			var dentro := 0
			for q in 3:
				tri[q] = idx[k * 3 + q] if idx != null else k * 3 + q
				d[q] = float(dist.call(vs[tri[q]]))
				if d[q] >= 0.0:
					dentro += 1
			if dentro == 0:
				continue
			var poli := [] # [i, j, t]: o ponto entre os vértices i e j
			if dentro == 3:
				poli = [[tri[0], tri[0], 0.0], [tri[1], tri[1], 0.0], [tri[2], tri[2], 0.0]]
			else:
				for q in 3:
					var i0: int = tri[q]
					var i1: int = tri[(q + 1) % 3]
					var d0: float = d[q]
					var d1: float = d[(q + 1) % 3]
					if d0 >= 0.0:
						poli.append([i0, i0, 0.0])
					if (d0 >= 0.0) != (d1 >= 0.0):
						var tt := d0 / (d0 - d1)
						poli.append([i0, i1, tt])
						bordas.append(vs[i0].lerp(vs[i1], tt))
			for q in range(1, poli.size() - 1):
				for e in [poli[0], poli[q], poli[q + 1]]:
					var i: int = e[0]
					var j: int = e[1]
					var w: float = e[2]
					ov.append(vs[i].lerp(vs[j], w))
					if ns != null:
						on.append((ns[i] as Vector3).lerp(ns[j], w).normalized())
					if tg != null:
						for c in 4:
							otg.append(lerpf(tg[i * 4 + c], tg[j * 4 + c], w))
					if cs != null:
						ocs.append((cs[i] as Color).lerp(cs[j], w))
					if uv != null:
						ouv.append((uv[i] as Vector2).lerp(uv[j], w))
					if uv2 != null:
						ouv2.append((uv2[i] as Vector2).lerp(uv2[j], w))
		if ov.is_empty():
			continue
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = ov
		if ns != null:
			arr[Mesh.ARRAY_NORMAL] = on
		if tg != null:
			arr[Mesh.ARRAY_TANGENT] = otg
		if cs != null:
			arr[Mesh.ARRAY_COLOR] = ocs
		if uv != null:
			arr[Mesh.ARRAY_TEX_UV] = ouv
		if uv2 != null:
			arr[Mesh.ARRAY_TEX_UV2] = ouv2
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		mapa.append(s)
	# o corte: um leque do meio do tronco até cada pedaço da borda (para cima no toco, para baixo no que cai)
	if bordas.size() >= 6:
		var centro := Vector3.ZERO
		for b in bordas:
			centro += b
		centro /= float(bordas.size())
		var sobe: Vector3 = (t.basis.transposed() * Vector3.UP).normalized() # o "para cima" do modelo, na malha
		var nrm: Vector3 = -sobe if cima else sobe
		var tv := PackedVector3Array()
		var tn := PackedVector3Array()
		for i in range(0, bordas.size() - 1, 2):
			var b0 := bordas[i]
			var b1 := bordas[i + 1]
			if (b0 - centro).cross(b1 - centro).dot(nrm) > 0.0: # Godot: a frente é no sentido horário
				var x := b0
				b0 = b1
				b1 = x
			tv.append(centro)
			tv.append(b0)
			tv.append(b1)
			for q in 3:
				tn.append(nrm)
		var ta := []
		ta.resize(Mesh.ARRAY_MAX)
		ta[Mesh.ARRAY_VERTEX] = tv
		ta[Mesh.ARRAY_NORMAL] = tn
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, ta)
		mapa.append(-1)
	# raio do tronco no corte (espaço do modelo, no chão): para a heroína parar com o machado encostando na casca
	var raio := 0.0
	if bordas.size() >= 6:
		var cm := Vector3.ZERO
		for b in bordas:
			cm += t * b
		cm /= float(bordas.size())
		for b in bordas:
			var q: Vector3 = t * b - cm
			raio = maxf(raio, Vector2(q.x, q.z).length())
	if am.get_surface_count() == 0:
		return {"mesh": null, "mapa": [], "raio": raio}
	return {"mesh": am, "mapa": mapa, "raio": raio}
