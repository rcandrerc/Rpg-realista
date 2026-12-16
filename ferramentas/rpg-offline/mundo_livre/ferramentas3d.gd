extends RefCounted
# Pá, picareta e machado das Terras Livres, montados em código (cabo de madeira, cabeça de ferro com bisel).
# O cabo corre em +Y a partir da mão (y = 0 é onde ela segura), como a espada do jogo: vai na mesma posição da mão.
# Também servem para tirar a foto dos ícones (icones.gd).

static var _mats := {}

static func _mat(qual: String) -> StandardMaterial3D:
	if _mats.has(qual):
		return _mats[qual]
	var m := StandardMaterial3D.new()
	match qual:
		"cabo":
			m.albedo_texture = load("res://mundo_livre/tex/medieval_wood.jpg")
			m.albedo_color = Color(0.85, 0.66, 0.45)
			m.roughness = 0.8
		"ferro":
			m.albedo_color = Color(0.62, 0.64, 0.68)
			m.metallic = 0.75
			m.roughness = 0.35
		"ferro_escuro":
			m.albedo_color = Color(0.32, 0.33, 0.36)
			m.metallic = 0.6
			m.roughness = 0.5
		"couro":
			m.albedo_color = Color(0.36, 0.2, 0.12)
			m.roughness = 0.9
	_mats[qual] = m
	return m

static func _peca(pai: Node3D, malha: Mesh, mat: String, pos: Vector3, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = malha
	mi.material_override = _mat(mat)
	mi.position = pos
	mi.rotation_degrees = rot
	pai.add_child(mi)
	return mi

static func _cabo(pai: Node3D, comp: float, grossura := 0.022) -> void:
	var c := CylinderMesh.new()
	c.top_radius = grossura
	c.bottom_radius = grossura * 1.1
	c.height = comp
	c.radial_segments = 8
	_peca(pai, c, "cabo", Vector3(0, comp * 0.5 - 0.12, 0))
	var pega := CylinderMesh.new()
	pega.top_radius = grossura * 1.25
	pega.bottom_radius = grossura * 1.25
	pega.height = 0.14
	pega.radial_segments = 8
	_peca(pai, pega, "couro", Vector3(0, -0.02, 0))

static func criar(tipo: String) -> Node3D:
	var n := Node3D.new()
	n.name = "Ferramenta_" + tipo
	match tipo:
		"pa":
			_cabo(n, 0.95)
			var lamina := BoxMesh.new()
			lamina.size = Vector3(0.2, 0.26, 0.022)
			_peca(n, lamina, "ferro", Vector3(0, 0.93, 0.01), Vector3(-8, 0, 0))
			var ponta := PrismMesh.new()
			ponta.size = Vector3(0.2, 0.08, 0.022)
			_peca(n, ponta, "ferro", Vector3(0, 1.1, 0.034), Vector3(-172, 0, 0))
			var gola := CylinderMesh.new()
			gola.top_radius = 0.03
			gola.bottom_radius = 0.026
			gola.height = 0.1
			_peca(n, gola, "ferro_escuro", Vector3(0, 0.78, 0))
		"picareta":
			_cabo(n, 0.8)
			for s in [-1.0, 1.0]:
				var braco := PrismMesh.new()
				braco.size = Vector3(0.07, 0.3, 0.05)
				_peca(n, braco, "ferro", Vector3(s * 0.15, 0.66, 0), Vector3(0, 0, -s * 78))
			var meio := BoxMesh.new()
			meio.size = Vector3(0.09, 0.08, 0.07)
			_peca(n, meio, "ferro_escuro", Vector3(0, 0.68, 0))
		"machado":
			_cabo(n, 0.78)
			var lamina2 := PrismMesh.new()
			lamina2.size = Vector3(0.2, 0.2, 0.03)
			_peca(n, lamina2, "ferro", Vector3(0.11, 0.6, 0), Vector3(0, 0, -90))
			var olho := BoxMesh.new()
			olho.size = Vector3(0.07, 0.11, 0.06)
			_peca(n, olho, "ferro_escuro", Vector3(0.01, 0.6, 0))
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	return n
