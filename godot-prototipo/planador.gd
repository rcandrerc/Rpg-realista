extends Node3D
# Planador "Asas de Brasa" (protótipo, André 2026-12-21; PLANADOR em shared/dados.js): a asa vermelha de morcego com
# costelas douradas e borda de brasa, com a heroína DEITADA EM CIMA dela, de bruços, as mãos na barra da frente (André
# 21/12: "em vez de ficar embaixo que nem uma asa delta, voar em cima deitado", como no ArcheAge); o rastro de brasas
# atrás e as correntes de vento (coluna de brasas e folhas subindo em espiral, visível de longe). Quem anda é o andar.gd
# (planando, na_corrente); aqui é só o visual. Malhas feitas aqui mesmo, sem arquivo novo: poucos triângulos para o celular.
# O corpo deita pelo osso do quadril (Deitar, por cima da animação "parede_balanca", braços esticados acima da cabeça):
# o herói (nó) continua em pé no lugar de sempre, então câmera, nome e sombra não mudam.

const ENVERGADURA := 2.3 # metade da largura da asa (m)
const NARIZ := 1.3 # m: a ponta da frente fica tanto à frente do quadril
const CAUDA := 0.85 # m: o meio da borda de trás fica tanto atrás do quadril
const PONTA := -0.55 # m: as pontas das asas ficam tanto atrás do quadril (asa em flecha, de morcego)
const DIEDRO := 0.85 # m: as pontas sobem tanto acima do meio (asa em V; André 21/12)
const BOJO := 0.17 # m: o pano estufa para cima entre as costelas, empurrado pelo vento (como a vela do navio)
const BARRIGA := 0.4 # m: a asa fica tanto abaixo do quadril (o corpo fica por cima, apoiado nos braços)
const DEITA := deg_to_rad(80.0) # quanto o corpo deita (90 = reto); o resto vira nariz um pouco para cima
const ERGUE_CABECA := deg_to_rad(55.0) # pescoço e cabeça erguem tanto (olha para a frente, não para o chão)
const PERNAS_RETAS := 0.75 # quanto as pernas voltam para a pose reta (1 = retas como em pé)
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
var _deitar = null # Deitar no esqueleto do herói (troca junto quando o corpo troca)
var _rola := 0.0 # inclinação nas curvas (rad), suave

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
	_rola = lerpf(_rola, clampf(-float(mov.giro) * 0.18, -0.45, 0.45), minf(1.0, dt * 5.0))
	_deitar_corpo()
	if _asa.visible:
		_por_embaixo(mov)
	_conferir_t -= dt
	if _conferir_t <= 0.0:
		_conferir_t = 1.0
		var h: Vector3 = jogo.heroi.global_position
		for e in _correntes:
			var perto: bool = Vector2(h.x - float(e.c.x), h.z - float(e.c.z)).length() < LONGE_CORRENTE
			e.no.visible = perto
			for p in e.no.find_children("*", "CPUParticles3D", false, false):
				p.emitting = perto

# o corpo deita de bruços pelo quadril, junto com a asa abrindo
func _deitar_corpo() -> void:
	var esq: Skeleton3D = jogo.heroi_esq
	if esq == null:
		return
	if _deitar == null or not is_instance_valid(_deitar) or _deitar.get_skeleton() != esq:
		_deitar = Deitar.new()
		esq.add_child(_deitar) # por último: depois da animação e de quem mexe no tronco
		_deitar.preparar(esq)
		var q: int = esq.find_bone("J_Bip_C_Hips")
		if q >= 0:
			_deitar.altura = (esq.global_transform * esq.get_bone_global_rest(q).origin).y - jogo.heroi.global_position.y
	var k: float = ease(_abertura, 0.4)
	_deitar.peso = k
	_deitar.rola = _rola
	_deitar.active = k > 0.0

# a asa fica debaixo da barriga, vira com o corpo, sobe o nariz um pouco e inclina nas curvas
func _por_embaixo(mov) -> void:
	var b := Basis(Vector3.UP, mov.ry)
	b = b * Basis(Vector3.FORWARD, _rola) # inclina para dentro da curva
	b = b * Basis(Vector3.RIGHT, -(PI * 0.5 - DEITA)) # nariz um pouco para cima
	var quadril: Vector3 = jogo.heroi.global_position + Vector3(0, 0.95, 0)
	if _deitar != null and _deitar.altura > 0.0:
		quadril = jogo.heroi.global_position + Vector3(0, _deitar.altura, 0)
	var k: float = ease(_abertura, 0.4)
	_asa.global_transform = Transform3D(b * Basis.from_scale(Vector3(k, lerpf(0.4, 1.0, k), lerpf(0.6, 1.0, k))), quadril)
	_rastro.global_position = quadril + b * Vector3(0, -BARRIGA, -CAUDA)

# Deita o corpo inteiro pelo osso do quadril (raiz do corpo): por cima da animação, o tronco vai para a frente até
# ficar de bruços, a cabeça para onde voa, as pernas esticadas para trás; o quadril fica parado na altura de pé.
class Deitar extends SkeletonModifier3D:
	var peso := 0.0
	var rola := 0.0
	var altura := 0.0 # m do chão até o quadril (o planador põe a asa ali)
	var _quadril := -1
	var _eixo := Vector3.RIGHT # em volta dele o corpo deita (espaço do esqueleto)
	var _frente := Vector3.BACK
	var _pos_quadril := Vector3.ZERO
	var _pescoco := -1
	var _cabeca := -1
	var _pernas: Array = [] # coxas, canelas e pés: voltam para perto da pose reta (pernas esticadas para trás)
	var _bracos: Array = [] # [braço, antebraço, mão, lado de fora] de cada lado
	var _cima := Vector3.UP

	func preparar(esq: Skeleton3D) -> void:
		_quadril = esq.find_bone("J_Bip_C_Hips")
		if _quadril < 0:
			return
		_pescoco = esq.find_bone("J_Bip_C_Neck")
		_cabeca = esq.find_bone("J_Bip_C_Head")
		_pernas.clear()
		for n in ["L_UpperLeg", "R_UpperLeg", "L_LowerLeg", "R_LowerLeg", "L_Foot", "R_Foot"]:
			var o := esq.find_bone("J_Bip_" + n)
			if o >= 0:
				_pernas.append(o)
		var p := func(n: String) -> Vector3: return esq.get_bone_global_rest(esq.find_bone(n)).origin
		var cima: Vector3 = (p.call("J_Bip_C_Head") - p.call("J_Bip_C_Hips")).normalized()
		var lado: Vector3 = (p.call("J_Bip_R_UpperArm") - p.call("J_Bip_L_UpperArm")).normalized()
		_frente = cima.cross(lado).normalized()
		if (p.call("J_Bip_R_ToeBase") - p.call("J_Bip_R_Foot")).dot(_frente) < 0.0:
			_frente = -_frente
		_eixo = cima.cross(_frente).normalized() # girar em volta dele leva a cabeça para a frente
		_cima = cima
		_bracos.clear()
		for l in [["R", 1.0], ["L", -1.0]]:
			var b := [esq.find_bone("J_Bip_%s_UpperArm" % l[0]), esq.find_bone("J_Bip_%s_LowerArm" % l[0]), esq.find_bone("J_Bip_%s_Hand" % l[0]), lado * float(l[1])]
			if b[0] >= 0 and b[1] >= 0 and b[2] >= 0:
				_bracos.append(b)
		_pos_quadril = esq.get_bone_rest(_quadril).origin

	func _process_modification() -> void:
		var s := get_skeleton()
		if s == null or _quadril < 0 or peso <= 0.0:
			return
		var pai := s.get_bone_parent(_quadril)
		var pg := s.get_bone_global_pose(pai).basis if pai >= 0 else Basis()
		var giro := Quaternion(_frente, rola * peso) * Quaternion(_eixo, DEITA * peso)
		var atual := s.get_bone_pose_rotation(_quadril)
		var global_q := (pg * Basis(atual)).get_rotation_quaternion()
		var nova := (pg.inverse() * Basis(giro * global_q)).get_rotation_quaternion()
		s.set_bone_pose_rotation(_quadril, nova)
		# o balanço da animação no quadril vira sobe e desce deitado: segura no lugar de pé
		s.set_bone_pose_position(_quadril, s.get_bone_pose_position(_quadril).lerp(_pos_quadril, peso))
		# pernas quase retas, juntas, esticadas para trás (a animação de pendurada dobra os joelhos)
		for o in _pernas:
			s.set_bone_pose_rotation(o, s.get_bone_pose_rotation(o).slerp(s.get_bone_rest(o).basis.get_rotation_quaternion(), PERNAS_RETAS * peso))
		# cabeça erguida olhando para onde voa (deitada de bruços, o rosto ficaria para baixo)
		_girar(s, _pescoco, -ERGUE_CABECA * 0.45 * peso)
		_girar(s, _cabeca, -ERGUE_CABECA * 0.55 * peso)
		# braços para baixo (André 21/12), um pouco abertos, as mãos nas alças debaixo dos ombros, cotovelo meio dobrado
		for b in _bracos:
			var fora: Vector3 = b[3]
			_apontar(s, b[0], b[1], (-_cima * 0.9 + fora * 0.3 + _frente * 0.1).normalized())
			_apontar(s, b[1], b[2], (-_cima * 0.85 + _frente * 0.4 + fora * 0.05).normalized())

	# gira o osso para ele (do osso até o filho) apontar para "alvo" (direção no espaço do corpo deitado: o giro do
	# quadril vem junto, então "para baixo" é para baixo de verdade)
	func _apontar(s: Skeleton3D, o: int, filho: int, alvo: Vector3) -> void:
		var g := s.get_bone_global_pose(o)
		var eixo: Vector3 = s.get_bone_global_pose(filho).origin - g.origin
		if eixo.length() < 1e-5:
			return
		var giro := Quaternion(eixo.normalized(), alvo).slerp(Quaternion(), 1.0 - peso)
		var pai := s.get_bone_parent(o)
		var pg := s.get_bone_global_pose(pai).basis if pai >= 0 else Basis()
		s.set_bone_pose_rotation(o, (pg.inverse() * Basis(giro) * g.basis).get_rotation_quaternion())

	func _girar(s: Skeleton3D, o: int, ang: float) -> void:
		if o < 0:
			return
		var pai := s.get_bone_parent(o)
		var pg := s.get_bone_global_pose(pai).basis if pai >= 0 else Basis()
		var eixo := (pg.inverse() * _eixo).normalized()
		s.set_bone_pose_rotation(o, Quaternion(eixo, ang) * s.get_bone_pose_rotation(o))

# ---------- a asa ----------
# Espaço da asa: origem no quadril, x = direita, y = cima, z = frente (para onde voa).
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
	# espinha do meio (debaixo do corpo) e a borda da frente até a ponta, em gomos
	raiz.add_child(_vara(_ponto_asa(0.0, 0.0), _ponto_asa(0.0, 1.0), 0.022, ouro))
	for lado in [-1.0, 1.0]:
		var antes := _ponto_asa(0.0, 0.0)
		for i in range(1, 7):
			var u: float = lado * float(i) / 6.0
			var p := _ponto_asa(u, 0.0)
			raiz.add_child(_vara(antes, p, lerpf(0.03, 0.014, absf(u)), ouro))
			antes = p
		# costelas: do "pulso" na borda da frente até a borda de trás (os dedos da asa de morcego)
		var pulso := _ponto_asa(lado * 0.45, 0.0)
		for u in [0.34, 0.66]:
			raiz.add_child(_vara(pulso, _ponto_asa(lado * u, 1.0), 0.013, ouro))
		raiz.add_child(_vara(_ponto_asa(lado * 0.16, 0.0), _ponto_asa(lado * 0.12, 1.0), 0.013, ouro))
	# as alças das mãos: um punho de madeira em cada lado, debaixo dos ombros, preso no pano por um pé
	var madeira := StandardMaterial3D.new()
	madeira.albedo_color = Color("4a2c1a")
	madeira.roughness = 0.7
	for lado in [-1.0, 1.0]:
		var m := Vector3(ALCA.x * lado, ALCA.y, ALCA.z)
		raiz.add_child(_vara(m + Vector3(0, 0, -0.09), m + Vector3(0, 0, 0.09), 0.02, madeira))
		var pe := _ponto_asa(m.x / ENVERGADURA, clampf((NARIZ - m.z) / (NARIZ + CAUDA), 0.0, 1.0))
		raiz.add_child(_vara(m, pe, 0.014, ouro))
	var joia := MeshInstance3D.new() # a brasa no nariz
	var esf := SphereMesh.new()
	esf.radius = 0.06
	esf.height = 0.12
	esf.radial_segments = 8
	esf.rings = 4
	joia.mesh = esf
	var mj := StandardMaterial3D.new()
	mj.albedo_color = BRASA
	mj.emission_enabled = true
	mj.emission = BRASA
	mj.emission_energy_multiplier = 3.0
	joia.material_override = mj
	joia.position = _ponto_asa(0.0, 0.0)
	raiz.add_child(joia)
	return raiz

const ALCA := Vector3(0.24, -0.34, 0.5) # onde a mão direita segura (espaço da asa; a esquerda é o espelho)
const COSTELAS := [0.12, 0.34, 0.66, 1.0] # onde as costelas tocam a borda de trás (u); entre elas o pano entra

# u: -1 ponta esquerda a 1 ponta direita; v: 0 borda da frente a 1 borda de trás (recortada em ondas entre as costelas)
func _ponto_asa(u: float, v: float) -> Vector3:
	var a: float = absf(u)
	var frente: float = lerpf(NARIZ, PONTA, pow(a, 0.75))
	var tras: float = lerpf(-CAUDA, PONTA, pow(a, 1.6))
	# entre uma costela e outra o pano da borda de trás entra para a frente (asa de morcego)
	var gomo: float = 0.0
	for i in COSTELAS.size() - 1:
		var c0: float = COSTELAS[i]
		var c1: float = COSTELAS[i + 1]
		if a > c0 and a < c1:
			gomo = 0.22 * (1.0 - a * 0.5) * sin(PI * (a - c0) / (c1 - c0))
	var z: float = lerpf(frente, tras + gomo, v)
	var y: float = -BARRIGA + DIEDRO * pow(a, 1.15) + BOJO * _bojo(a) * sin(PI * v)
	return Vector3(u * ENVERGADURA, y, z)

# 0 em cima das costelas, 1 no meio do pano entre duas costelas (onde o vento estufa mais)
func _bojo(a: float) -> float:
	for i in COSTELAS.size() - 1:
		var c0: float = COSTELAS[i]
		var c1: float = COSTELAS[i + 1]
		if a > c0 and a < c1:
			return sin(PI * (a - c0) / (c1 - c0))
	return 0.0

func _malha_pano() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var nu := 24
	var nv := 5
	for i in nu:
		for j in nv:
			var q := [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]
			for p in q:
				var u: float = -1.0 + 2.0 * float(p[0]) / nu
				var v: float = float(p[1]) / nv
				# UV.x = perto da borda (pontas e borda de trás brilham), UV.y = do meio para a ponta
				st.set_uv(Vector2(maxf(v, absf(u)), absf(u)))
				st.set_uv2(Vector2(_bojo(absf(u)) * sin(PI * v), v)) # quanto aquele ponto do pano tremula no vento
				st.add_vertex(_ponto_asa(u, v))
	st.generate_normals()
	return st.commit()

func _material_pano() -> ShaderMaterial:
	var sh := Shader.new()
	sh.code = """
shader_type spatial;
render_mode cull_disabled;
void vertex() {
	// o pano estufado tremula de leve no vento (só onde está solto, entre as costelas)
	VERTEX.y += UV2.x * 0.025 * sin(TIME * 9.0 + UV2.y * 7.0 + UV.y * 11.0);
}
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
