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
	return n
