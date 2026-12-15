extends RefCounted
# Cabelo com brilho e pontas coloridas (André 2026-12-15, "como no Crônicas de Yukmei"): o cabelo do VRoid ganha
# o anel de luz dos fios, a sombra colorida do desenho e uma segunda cor nas pontas (Aparência > Pontas do cabelo).
# Para saber onde é ponta, cada vértice do cabelo leva na cor do vértice (COLOR.r, a malha do VRoid não usa) o quanto
# ele desce do alto da cabeça, de 0 (cocuruto) a 1 (a ponta mais baixa). Nada de varying: o PowerVR (Moto G54) só
# aguenta um por shader (rpg-realista-powervr-varyings).
# O penteado de outro modelo (penteado.gd) já sai com essa cor; o cabelo do próprio corpo ganha uma cópia da malha
# com ela aqui (uma vez por malha: a cópia é dividida entre todos os corpos iguais).
# Quem chama: Aparencia.aplicar, depois do penteado.
const Malhas = preload("res://malhas.gd")
const Penteado = preload("res://penteado.gd")

static var _copias := {} # instance id da malha original -> malha com a cor das pontas

# o quanto cada vértice desce do alto da cabeça (P no espaço do esqueleto, mapa de Penteado._mapa). Medir pela
# distância ao couro cabeludo pintava o cocuruto dos cabelos curtos e volumosos (Shibu): a ponta é o que fica mais baixo
static func longe_do_couro(P: PackedVector3Array, mapa: Array) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	out.resize(P.size())
	var topo: float = (mapa[2] as AABB).end.y
	for i in P.size():
		out[i] = maxf(topo - P[i].y, 0.0)
	return out

# 0 no alto da cabeça, 1 na ponta mais baixa do cabelo
static func cores(longe: PackedFloat32Array, maximo: float) -> PackedColorArray:
	var c := PackedColorArray()
	c.resize(longe.size())
	var m := maxf(maximo, 0.04)
	for i in longe.size():
		c[i] = Color(clampf(longe[i] / m, 0.0, 1.0), 0.0, 0.0, 1.0)
	return c

# o cabelo do próprio corpo (malhas só de cabelo do VRoid) com a cor das pontas
static func preparar(no: Node3D) -> void:
	var esq := Penteado._esqueleto(no)
	var rosto := Penteado._rosto(no)
	if esq == null or rosto == null:
		return
	var proprios: Array = Penteado._cabelos_proprios(no)
	if proprios.is_empty():
		return
	var falta := []
	for mi: MeshInstance3D in proprios:
		if mi.mesh.has_meta("pontas"):
			continue
		var id: int = mi.mesh.get_instance_id()
		if _copias.has(id):
			mi.mesh = _copias[id]
		else:
			falta.append(mi)
	if falta.is_empty():
		return
	var vira := Penteado._vira(esq)
	var mapa := Penteado._mapa(rosto, esq, vira)
	var lista := []
	var maximo := 0.0
	for mi: MeshInstance3D in falta:
		for s in mi.mesh.get_surface_count():
			var L := longe_do_couro(Penteado._descanso(mi, esq, s, vira), mapa)
			for v in L:
				maximo = maxf(maximo, v)
			lista.append([mi, s, L])
	var novas := {}
	for item in lista:
		var mi: MeshInstance3D = item[0]
		if not novas.has(mi):
			var am := ArrayMesh.new()
			am.set_meta("pontas", true)
			novas[mi] = am
		var s: int = item[1]
		var a: Array = Malhas.arrays(mi.mesh, s).duplicate()
		a[Mesh.ARRAY_COLOR] = cores(item[2], maximo)
		var bs: Array = []
		var am2: ArrayMesh = novas[mi]
		am2.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, bs)
		var k := am2.get_surface_count() - 1
		am2.surface_set_name(k, mi.mesh.surface_get_name(s))
		am2.surface_set_material(k, mi.mesh.surface_get_material(s))
	for mi: MeshInstance3D in novas:
		_copias[mi.mesh.get_instance_id()] = novas[mi]
		mi.mesh = novas[mi]
