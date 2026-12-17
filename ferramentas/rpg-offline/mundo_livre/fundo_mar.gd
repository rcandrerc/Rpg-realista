extends RefCounted
# Fundo do mar da ilha (André 2026-12-16, junto com o nado): conchas, estrelas-do-mar e ostras no fundo, para pegar
# mergulhando. A ostra às vezes tem pérola. Os modelos são feitos aqui (também tiram a foto dos ícones, icones.gd).

static var _mats := {}

static func _mat(c: Color, rug := 0.5, brilho := 0.0) -> StandardMaterial3D:
	var k := "%s|%.2f|%.2f" % [c.to_html(), rug, brilho]
	if _mats.has(k):
		return _mats[k]
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rug
	if brilho > 0.0: # um pouco de luz própria: aparece na água turva
		m.emission_enabled = true
		m.emission = c
		m.emission_energy_multiplier = brilho
	_mats[k] = m
	return m

static func _peca(n: Node3D, malha: Mesh, mat: Material, pos := Vector3.ZERO, rot := Vector3.ZERO, esc := Vector3.ONE) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = malha
	mi.material_override = mat
	mi.position = pos
	mi.rotation_degrees = rot
	mi.scale = esc
	n.add_child(mi)
	return mi

static func _esf(r: float, h: float, hemi := false) -> SphereMesh:
	var e := SphereMesh.new()
	e.radius = r
	e.height = h
	e.is_hemisphere = hemi
	e.radial_segments = 16
	e.rings = 8
	return e

# tipo: "concha", "estrela" ou "ostra" (com_perola: a pérola aparece entre as duas metades)
static func modelo(tipo: String, com_perola := false) -> Node3D:
	var n := Node3D.new()
	match tipo:
		"concha": # vieira: leque com gomos, rosada
			var cor := Color(0.98, 0.78, 0.7)
			for k in 7:
				var a: float = deg_to_rad(-60.0 + k * 20.0)
				var g := _peca(n, _esf(0.06, 0.05), _mat(cor.darkened(0.08 * (k % 2)), 0.45, 0.25), Vector3(sin(a) * 0.09, 0.02, cos(a) * 0.09 - 0.02), Vector3(0, rad_to_deg(a), 0), Vector3(0.55, 0.7, 1.9))
				g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			_peca(n, _esf(0.045, 0.04), _mat(cor.darkened(0.15), 0.5, 0.2), Vector3(0, 0.01, -0.07))
		"estrela": # estrela-do-mar laranja de cinco braços
			var cor2 := Color(1.0, 0.5, 0.25)
			for k in 5:
				var a2: float = TAU * k / 5.0
				_peca(n, _esf(0.05, 0.05), _mat(cor2, 0.7, 0.3), Vector3(sin(a2) * 0.08, 0.015, cos(a2) * 0.08), Vector3(0, rad_to_deg(a2), 0), Vector3(0.7, 0.5, 2.2))
			_peca(n, _esf(0.06, 0.05), _mat(cor2.darkened(0.1), 0.7, 0.3), Vector3(0, 0.02, 0))
		"ostra": # duas metades escuras entreabertas; dentro, a pérola brilhando
			var casca := _mat(Color(0.32, 0.3, 0.34), 0.8)
			_peca(n, _esf(0.13, 0.08, true), casca, Vector3(0, 0.0, 0), Vector3(180, 0, 0), Vector3(1.0, 0.6, 0.8))
			_peca(n, _esf(0.13, 0.08, true), casca, Vector3(0, 0.03, -0.05), Vector3(-30, 0, 0), Vector3(1.0, 0.6, 0.8))
			_peca(n, _esf(0.1, 0.02), _mat(Color(0.85, 0.82, 0.88), 0.3), Vector3(0, 0.01, 0.0), Vector3.ZERO, Vector3(1.0, 1.0, 0.8))
			if com_perola:
				_peca(n, _esf(0.035, 0.07), _mat(Color(0.97, 0.96, 1.0), 0.15, 0.9), Vector3(0, 0.04, 0.01))
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).visibility_range_end = 45.0
	# uma malha só por material (menos chamadas de desenho no celular), sem sombra: é pequenininho
	preload("res://mundo_livre/fundir.gd").fundir(n, 0)
	return n

# ---------------------------------------------------------------- algas (2026-12-17, junto com os cardumes)
# Tufos de alga no fundo do mar balançando com a correnteza. Cada tufo são 3 fitas cruzadas; ficam num MultiMesh por
# pedaço de 20 m, que some de longe (no celular só desenha o que está perto).
static var _malha_alga: ArrayMesh
static var _mat_alga: ShaderMaterial
const SHADER_ALGA := """
shader_type spatial;
render_mode cull_disabled;
varying float h;
void vertex() {
	h = VERTEX.y;
	float fase = INSTANCE_CUSTOM.x * 6.2831;
	float t = TIME * (0.9 + INSTANCE_CUSTOM.y * 0.6);
	float k = h * h;
	VERTEX.x += (sin(t + fase) * 0.22 + sin(t * 2.3 + fase * 1.7) * 0.06) * k;
	VERTEX.z += cos(t * 0.8 + fase) * 0.14 * k;
}
void fragment() {
	vec3 c = COLOR.rgb * mix(0.45, 1.15, h);
	ALBEDO = c;
	ROUGHNESS = 0.7;
	EMISSION = c * 0.18;
}
"""

static func _alga_malha() -> ArrayMesh:
	if _malha_alga:
		return _malha_alga
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segs := 6
	for f in 3:
		var a := f * PI / 3.0 + 0.2
		var d := Vector3(cos(a), 0, sin(a))
		var off := Vector3(-d.z, 0, d.x) * (0.06 * (f - 1))
		for i in segs:
			var y0 := float(i) / segs
			var y1 := float(i + 1) / segs
			var w0 := 0.065 * (1.0 - y0 * 0.8)
			var w1 := 0.065 * (1.0 - y1 * 0.8)
			var cv0 := Vector3(sin(y0 * 3.0 + f) * 0.05, 0, 0)
			var cv1 := Vector3(sin(y1 * 3.0 + f) * 0.05, 0, 0)
			var p0 := off + cv0 + Vector3(0, y0, 0) - d * w0
			var p1 := off + cv0 + Vector3(0, y0, 0) + d * w0
			var p2 := off + cv1 + Vector3(0, y1, 0) + d * w1
			var p3 := off + cv1 + Vector3(0, y1, 0) - d * w1
			var n := Vector3(-d.z, 0.2, d.x).normalized()
			for v in [p0, p1, p2, p0, p2, p3]:
				st.set_normal(n)
				st.add_vertex(v)
	_malha_alga = st.commit()
	_mat_alga = ShaderMaterial.new()
	var sh := Shader.new()
	sh.code = SHADER_ALGA
	_mat_alga.shader = sh
	return _malha_alga

# pontos: [{pos: Vector3 (no chão), alt: float, cor: Color, fase: float}]
static func algas(pontos: Array) -> Node3D:
	var raiz := Node3D.new()
	raiz.name = "Algas"
	var malha := _alga_malha()
	var pedacos := {}
	for p in pontos:
		var pos: Vector3 = p.pos
		var k := Vector2i(floori(pos.x / 20.0), floori(pos.z / 20.0))
		if not pedacos.has(k):
			pedacos[k] = []
		pedacos[k].append(p)
	for k in pedacos:
		var lista: Array = pedacos[k]
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.use_custom_data = true
		mm.mesh = malha
		mm.instance_count = lista.size()
		var meio := Vector3.ZERO
		for p in lista:
			meio += p.pos
		meio /= float(lista.size())
		for i in lista.size():
			var p: Dictionary = lista[i]
			var b := Basis(Vector3.UP, float(p.fase) * TAU).scaled(Vector3(1.0 + float(p.alt) * 0.08, float(p.alt), 1.0 + float(p.alt) * 0.08))
			mm.set_instance_transform(i, Transform3D(b, (p.pos as Vector3) - meio - Vector3(0, 0.05, 0)))
			mm.set_instance_color(i, p.cor)
			mm.set_instance_custom_data(i, Color(float(p.fase), fmod(float(p.fase) * 7.3, 1.0), 0, 0))
		var mi := MultiMeshInstance3D.new()
		mi.multimesh = mm
		mi.material_override = _mat_alga
		mi.position = meio
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.visibility_range_end = 42.0
		mi.visibility_range_end_margin = 6.0
		mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
		raiz.add_child(mi)
	return raiz
