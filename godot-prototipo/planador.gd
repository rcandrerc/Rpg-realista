extends Node3D
# Planador "Asas de Brasa" (protótipo, André 2026-12-21; PLANADOR em shared/dados.js): a asa vermelha com costelas
# douradas e borda de brasa presa na barra que a heroína segura com as duas mãos, o rastro de brasas atrás e as correntes
# de vento (coluna de brasas e folhas subindo em espiral, visível de longe). Quem anda é o andar.gd (planando,
# na_corrente); aqui é só o visual. Malhas feitas aqui mesmo, sem arquivo novo: poucos triângulos para o celular.

const ENVERGADURA := 1.7 # metade da largura da asa (m)
const CORDA := 1.15 # fundo da asa no meio (m); nas pontas fica com 40%
const ARCO := 0.32 # o meio da asa sobe tanto acima das pontas (m)
const ALTURA_ASA := 0.62 # da barra até o nariz da asa (m)
const ABRE := 0.22 # s para abrir ou fechar
const LONGE_CORRENTE := 160.0 # m: corrente mais longe que isso fica escondida

const VERMELHO := Color("b8261f")
const VINHO := Color("5e1019")
const OURO := Color("e8b04a")
const BRASA := Color("ff8a3a")

var jogo # main.gd
var _asa: Node3D
var _rastro: CPUParticles3D
var _abertura := 0.0 # 0 fechado, 1 aberto
var _correntes: Array = [] # [{no, c}]
var _conferir_t := 0.0

func _init(j) -> void:
	jogo = j

func _ready() -> void:
	_asa = _montar_asa()
	_asa.visible = false
	add_child(_asa)
	_rastro = _montar_rastro()
	add_child(_rastro)
	for c in jogo.mundo.get("planador", {}).get("correntes", []):
		var no := _montar_corrente(c)
		add_child(no)
		_correntes.append({"no": no, "c": c})

func passo(dt: float) -> void:
	var mov = jogo.mov
	_abertura = move_toward(_abertura, 1.0 if mov.planando else 0.0, dt / ABRE)
	_asa.visible = _abertura > 0.01
	_rastro.emitting = mov.planando
	if _asa.visible:
		_por_na_mao(mov)
	_conferir_t -= dt
	if _conferir_t <= 0.0:
		_conferir_t = 1.0
		var h: Vector3 = jogo.heroi.global_position
		for e in _correntes:
			var perto: bool = Vector2(h.x - float(e.c.x), h.z - float(e.c.z)).length() < LONGE_CORRENTE
			e.no.visible = perto
			for p in e.no.find_children("*", "CPUParticles3D", false, false):
				p.emitting = perto

# a barra fica entre as duas mãos; a asa vira com o corpo e inclina nas curvas
func _por_na_mao(mov) -> void:
	var meio: Vector3 = jogo.heroi.global_position + Vector3(0, 2.0, 0)
	if jogo.mao_direita >= 0:
		meio = (jogo.ponto_mao() + jogo.ponto_mao_esq()) * 0.5
	var b := Basis(Vector3.UP, mov.ry)
	b = b * Basis(Vector3.FORWARD, clampf(-float(mov.giro) * 0.18, -0.45, 0.45)) # inclina para dentro da curva
	b = b * Basis(Vector3.RIGHT, -0.12) # nariz um pouco para cima
	var k: float = ease(_abertura, 0.4)
	_asa.global_transform = Transform3D(b * Basis.from_scale(Vector3(k, lerpf(0.4, 1.0, k), lerpf(0.6, 1.0, k))), meio)
	_rastro.global_position = meio + b * Vector3(0, ALTURA_ASA, -CORDA * 0.45)

# ---------- a asa ----------
func _montar_asa() -> Node3D:
	var raiz := Node3D.new()
	raiz.name = "AsasDeBrasa"
	var pano := MeshInstance3D.new()
	pano.mesh = _malha_pano()
	pano.material_override = _material_pano()
	pano.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	raiz.add_child(pano)
	var ouro := StandardMaterial3D.new()
	ouro.albedo_color = OURO
	ouro.metallic = 0.8
	ouro.roughness = 0.35
	var nariz := _ponto_asa(0.0, 0.0)
	for u in [-1.0, -0.66, -0.33, 0.0, 0.33, 0.66, 1.0]: # costelas do nariz até a borda de trás
		raiz.add_child(_vara(nariz, _ponto_asa(u, 1.0), 0.018, ouro))
	for u in [-1.0, 1.0]: # borda da frente
		raiz.add_child(_vara(nariz, _ponto_asa(u, 0.0), 0.022, ouro))
	var madeira := StandardMaterial3D.new()
	madeira.albedo_color = Color("4a2c1a")
	madeira.roughness = 0.7
	raiz.add_child(_vara(Vector3(-0.42, 0, 0), Vector3(0.42, 0, 0), 0.024, madeira)) # a barra das mãos
	var cordas := StandardMaterial3D.new()
	cordas.albedo_color = Color("2b1a12")
	for u in [-0.66, -0.33, 0.33, 0.66]:
		raiz.add_child(_vara(Vector3(0.4 * signf(u), 0, 0), _ponto_asa(u, 0.55), 0.006, cordas))
	var joia := MeshInstance3D.new() # a brasa no nariz
	var esf := SphereMesh.new()
	esf.radius = 0.05
	esf.height = 0.1
	esf.radial_segments = 8
	esf.rings = 4
	joia.mesh = esf
	var mj := StandardMaterial3D.new()
	mj.albedo_color = BRASA
	mj.emission_enabled = true
	mj.emission = BRASA
	mj.emission_energy_multiplier = 3.0
	joia.material_override = mj
	joia.position = nariz
	raiz.add_child(joia)
	return raiz

# u: -1 ponta esquerda a 1 ponta direita; v: 0 borda da frente a 1 borda de trás (recortada em ondas)
func _ponto_asa(u: float, v: float) -> Vector3:
	var corda: float = CORDA * lerpf(1.0, 0.4, absf(u))
	var frente: float = 0.55 * CORDA * (1.0 - absf(u)) # a frente vai para trás nas pontas (asa em flecha)
	var onda: float = 0.08 * absf(sin(u * PI * 3.0)) * v
	var z: float = frente - corda * v + onda
	var y: float = ALTURA_ASA + ARCO * (1.0 - u * u) - 0.12 * v * (1.0 - absf(u))
	return Vector3(u * ENVERGADURA, y, z)

func _malha_pano() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var nu := 16
	var nv := 5
	for i in nu:
		for j in nv:
			var q := [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]
			for p in q:
				var u: float = -1.0 + 2.0 * float(p[0]) / nu
				var v: float = float(p[1]) / nv
				# UV.x = perto da borda (pontas e borda de trás brilham), UV.y = do meio para a ponta
				st.set_uv(Vector2(maxf(v, absf(u)), absf(u)))
				st.add_vertex(_ponto_asa(u, v))
	st.generate_normals()
	return st.commit()

func _material_pano() -> ShaderMaterial:
	var sh := Shader.new()
	sh.code = """
shader_type spatial;
render_mode cull_disabled;
uniform vec3 vermelho : source_color;
uniform vec3 vinho : source_color;
uniform vec3 brasa : source_color;
void fragment() {
	float borda = smoothstep(0.82, 1.0, UV.x);
	ALBEDO = mix(vermelho, vinho, UV.y * 0.8 + borda * 0.4);
	// pano: listras finas das costuras
	ALBEDO *= 0.88 + 0.12 * step(0.5, fract(UV.y * 9.0));
	ROUGHNESS = 0.78;
	float pisca = 0.75 + 0.25 * sin(TIME * 7.0 + UV.y * 20.0);
	EMISSION = brasa * borda * pisca * 2.2 + vermelho * 0.08;
}
"""
	var mat := ShaderMaterial.new()
	mat.shader = sh
	mat.set_shader_parameter("vermelho", VERMELHO)
	mat.set_shader_parameter("vinho", VINHO)
	mat.set_shader_parameter("brasa", BRASA)
	return mat

# cilindro fino de a até b
func _vara(a: Vector3, b: Vector3, raio: float, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	cil.top_radius = raio
	cil.bottom_radius = raio
	cil.height = a.distance_to(b)
	cil.radial_segments = 6
	cil.rings = 1
	mi.mesh = cil
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var dir := (b - a).normalized()
	var lado := dir.cross(Vector3.FORWARD) if absf(dir.dot(Vector3.FORWARD)) < 0.95 else dir.cross(Vector3.RIGHT)
	var x := lado.normalized()
	mi.transform = Transform3D(Basis(x, dir, x.cross(dir)), (a + b) * 0.5)
	return mi

# ---------- brasas ----------
func _material_brasa() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.vertex_color_use_as_albedo = true
	return m

func _rampa(a: Color, b: Color) -> Gradient:
	var g := Gradient.new()
	g.set_color(0, a)
	g.set_color(1, b)
	return g

func _montar_rastro() -> CPUParticles3D:
	var p := CPUParticles3D.new()
	p.amount = 28
	p.lifetime = 1.1
	p.emitting = false
	p.local_coords = false
	var q := QuadMesh.new()
	q.size = Vector2(0.09, 0.09)
	p.mesh = q
	p.material_override = _material_brasa()
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	p.emission_box_extents = Vector3(ENVERGADURA * 0.7, 0.05, 0.1)
	p.direction = Vector3.UP
	p.spread = 40.0
	p.initial_velocity_min = 0.2
	p.initial_velocity_max = 0.7
	p.gravity = Vector3(0, 0.4, 0)
	p.scale_amount_min = 0.6
	p.scale_amount_max = 1.4
	p.color_ramp = _rampa(Color(1.0, 0.75, 0.35, 1.0), Color(1.0, 0.3, 0.1, 0.0))
	return p

# ---------- corrente de vento ----------
func _montar_corrente(c: Dictionary) -> Node3D:
	var no := Node3D.new()
	no.name = "Corrente_%s" % c.get("id", "")
	no.position = Vector3(float(c.x), jogo.terreno.relevo(float(c.x), float(c.z)), float(c.z))
	var alto := float(c.alto)
	var r := float(c.r)
	# brasas subindo em espiral: dá para ver de longe
	var b := CPUParticles3D.new()
	b.amount = 70
	b.lifetime = alto / 10.0
	b.preprocess = b.lifetime
	var q := QuadMesh.new()
	q.size = Vector2(0.14, 0.14)
	b.mesh = q
	b.material_override = _material_brasa()
	b.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	b.emission_ring_axis = Vector3.UP
	b.emission_ring_radius = r * 0.75
	b.emission_ring_inner_radius = r * 0.2
	b.emission_ring_height = 0.2
	b.direction = Vector3.UP
	b.spread = 6.0
	b.initial_velocity_min = 8.0
	b.initial_velocity_max = 10.0
	b.gravity = Vector3.ZERO
	b.tangential_accel_min = 3.0
	b.tangential_accel_max = 4.0
	b.color_ramp = _rampa(Color(1.0, 0.8, 0.45, 0.9), Color(1.0, 0.45, 0.15, 0.0))
	no.add_child(b)
	# folhas secas girando junto (menos, maiores, sem brilho)
	var f := CPUParticles3D.new()
	f.amount = 18
	f.lifetime = alto / 7.0
	f.preprocess = f.lifetime
	var fq := QuadMesh.new()
	fq.size = Vector2(0.22, 0.12)
	f.mesh = fq
	var fm := StandardMaterial3D.new()
	fm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	fm.vertex_color_use_as_albedo = true
	fm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	fm.cull_mode = BaseMaterial3D.CULL_DISABLED
	f.material_override = fm
	f.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	f.emission_ring_axis = Vector3.UP
	f.emission_ring_radius = r * 0.6
	f.emission_ring_inner_radius = 0.0
	f.emission_ring_height = 0.5
	f.direction = Vector3.UP
	f.spread = 10.0
	f.initial_velocity_min = 6.0
	f.initial_velocity_max = 8.0
	f.gravity = Vector3.ZERO
	f.tangential_accel_min = 4.0
	f.tangential_accel_max = 6.0
	f.angular_velocity_min = -180.0
	f.angular_velocity_max = 180.0
	f.color_ramp = _rampa(Color("d9a441"), Color(0.6, 0.35, 0.15, 0.0))
	no.add_child(f)
	# o vento: um tubo quase invisível com listras subindo e girando
	var tubo := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	cil.top_radius = r
	cil.bottom_radius = r * 0.8
	cil.height = alto
	cil.radial_segments = 20
	cil.rings = 1
	cil.cap_top = false
	cil.cap_bottom = false
	tubo.mesh = cil
	tubo.position.y = alto * 0.5
	tubo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var sh := Shader.new()
	sh.code = """
shader_type spatial;
render_mode unshaded, cull_disabled, blend_add, depth_draw_never;
void fragment() {
	float listra = smoothstep(0.75, 1.0, sin((UV.x * 6.0 + UV.y * 3.0 - TIME * 0.9) * 6.2832) * 0.5 + 0.5);
	float some = smoothstep(0.0, 0.15, UV.y) * smoothstep(1.0, 0.7, UV.y);
	ALBEDO = vec3(1.0, 0.85, 0.65);
	ALPHA = listra * some * 0.16;
}
"""
	var mt := ShaderMaterial.new()
	mt.shader = sh
	tubo.material_override = mt
	no.add_child(tubo)
	return no
