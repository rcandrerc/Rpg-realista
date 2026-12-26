extends Node3D
# Planador "Asas de Brasa" (protótipo, André 2026-12-21; PLANADOR em shared/dados.js; desde 21/12 o modelo do André,
# montarias3d/planador.glb, feito no Tripo): a asa preta de morcego com
# dedos e borda dourados, com a heroína DEITADA EM CIMA dela, de bruços, os braços para baixo nas alças (André
# 21/12: "em vez de ficar embaixo que nem uma asa delta, voar em cima deitado", como no ArcheAge). Sem rastro de
# brasas atrás (André 21/12: "parece coisa de Minecraft", tirado). As correntes de vento (coluna de brasas e folhas subindo em espiral, visível de longe). Quem anda é o andar.gd
# (planando, na_corrente); aqui é só o visual. Malhas feitas aqui mesmo, sem arquivo novo: poucos triângulos para o celular.
# O corpo deita pelo osso do quadril (Deitar, por cima da animação "parede_balanca", braços esticados acima da cabeça):
# o herói (nó) continua em pé no lugar de sempre, então câmera, nome e sombra não mudam.

# Desenho da asa (André 21/12, foto de referência: asa de morcego/dragão): o braço sai do corpo até o PULSO (o ponto mais
# à frente), dele saem os DEDOS (costelas douradas) até a borda de trás, que faz um arco para dentro entre cada dedo;
# o primeiro dedo é a ponta longa e fina. Atrás do corpo, uma cauda pequena recortada. Espaço da asa: origem no
# quadril, x = direita, z = frente. Os pontos são do lado direito (o esquerdo é o espelho).
const ENVERGADURA := 2.7 # m: do meio até a ponta
const RAIZ_FRENTE := Vector2(0.16, 0.42) # (x, z) onde a borda da frente sai do corpo
const RAIZ_TRAS := Vector2(0.16, -0.55) # onde a borda de trás chega no corpo
const PULSO := Vector2(1.0, 0.78) # o pulso da asa (dobra da borda da frente)
const DEDOS := [Vector2(2.7, -0.35), Vector2(2.2, -0.95), Vector2(1.55, -1.2), Vector2(0.85, -1.05)] # pontas dos dedos
const ARCO_TRAS := 0.26 # quanto a borda entra entre dois dedos (fração da distância entre eles)
const CAUDA := 1.3 # m: a cauda vai até tanto atrás do quadril
const DIEDRO := 0.85 # m: as pontas sobem tanto acima do meio (asa em V; André 21/12)
const BOJO := 0.27 # m: o pano estufa para cima no meio de cada gomo, empurrado pelo vento (como a vela do navio; André 21/12: "leve barriga, vento batendo por baixo")
const BARRIGA := 0.4 # m: a asa fica tanto abaixo do quadril (o corpo fica por cima, apoiado nos braços)
const DEITA := deg_to_rad(80.0) # quanto o corpo deita (90 = reto); o resto vira nariz um pouco para cima
const ERGUE_CABECA := deg_to_rad(55.0) # pescoço e cabeça erguem tanto (olha para a frente, não para o chão)
const PERNAS_RETAS := 0.75 # quanto as pernas voltam para a pose reta (1 = retas como em pé)
const ABRE := 0.22 # s para abrir ou fechar
const LONGE_CORRENTE := 160.0 # m: corrente mais longe que isso fica escondida

const VERMELHO := Color("221a17") # pano preto (André 21/12: preta com dourado, como a foto dele)
const VINHO := Color("0c0908")
const OURO := Color("e8b04a")
const BRASA := Color("ff8a3a")

var jogo # main.gd
var _asa: Node3D
var _abertura := 0.0 # 0 fechado, 1 aberto
var _correntes: Array = [] # [{no, c}]
var _conferir_t := 0.0
var _deitar = null # Deitar no esqueleto do herói (troca junto quando o corpo troca)
var _rola := 0.0 # inclinação nas curvas (rad), suave
var _bico := 0.0 # bico para baixo (+) ou para cima (-), rad, suave (andar.gd arfagem)
const ROLA := 0.7 # rad de inclinação por rad/s de giro (André 21/12: inclina para o lado da curva)
const ROLA_MAX := 0.5 # ~29°
const BICO := 0.32 # rad de bico com o joystick todo para a frente ou para trás (~18°)

func _init(j) -> void:
	jogo = j

func _ready() -> void:
	_asa = _montar_asa()
	_asa.visible = false
	add_child(_asa)
	for c in jogo.mundo.get("planador", {}).get("correntes", []):
		var no := _montar_corrente(c)
		add_child(no)
		_correntes.append({"no": no, "c": c})

func passo(dt: float) -> void:
	var mov = jogo.mov
	_abertura = move_toward(_abertura, 1.0 if mov.planando else 0.0, dt / ABRE)
	_asa.visible = _abertura > 0.01
	_rola = lerpf(_rola, clampf(float(mov.giro) * ROLA, -ROLA_MAX, ROLA_MAX), minf(1.0, dt * 2.5))
	_bico = lerpf(_bico, float(mov.arfagem) * BICO if mov.planando else 0.0, minf(1.0, dt * 2.5))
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
	_deitar.bico = _bico
	_deitar.active = k > 0.0

# ---------- as asas dos outros (bots e jogadores; André 2026-12-26: "quero que os bots usem gliders") ----------
# online.gd chama a cada quadro para quem o servidor diz que está de asas abertas (pl na foto) e até elas fecharem. A asa é
# uma cópia da do herói (a mesma malha e o mesmo pano, nada carregado de novo) e o corpo deita com o mesmo Deitar; quem só
# passa andando não custa nada. o.asa: { no, deitar, ab, rola, bico, ry, y }
func outro(o: Dictionary, dt: float) -> void:
	var A = o.get("asa")
	var aberta: bool = o.get("planando", false)
	if A == null:
		if not aberta or not is_instance_valid(o.no) or o.get("esq") == null:
			return
		A = {"no": _asa.duplicate(), "deitar": Deitar.new(), "ab": 0.0, "rola": 0.0, "bico": 0.0, "ry": o.no.rotation.y, "y": o.no.position.y}
		add_child(A.no)
		o.esq.add_child(A.deitar) # por último: depois da animação e de quem mexe no tronco
		A.deitar.preparar(o.esq)
		var q: int = o.esq.find_bone("J_Bip_C_Hips")
		if q >= 0:
			A.deitar.altura = (o.esq.global_transform * o.esq.get_bone_global_rest(q).origin).y - o.no.global_position.y
		o.asa = A
	A.ab = move_toward(float(A.ab), 1.0 if aberta else 0.0, dt / ABRE)
	if A.ab <= 0.0 and not aberta:
		soltar_outro(o)
		return
	var k: float = ease(A.ab, 0.4)
	var d: float = maxf(dt, 0.001)
	var giro: float = wrapf(o.no.rotation.y - float(A.ry), -PI, PI) / d
	var desce: float = (float(A.y) - o.no.position.y) / d
	A.ry = o.no.rotation.y
	A.y = o.no.position.y
	A.rola = lerpf(A.rola, clampf(giro * ROLA, -ROLA_MAX, ROLA_MAX), minf(1.0, dt * 2.5))
	A.bico = lerpf(A.bico, clampf((desce - 1.6) / 2.4, -1.0, 1.0) * BICO if aberta else 0.0, minf(1.0, dt * 2.5))
	A.deitar.peso = k
	A.deitar.rola = A.rola
	A.deitar.bico = A.bico
	A.no.visible = o.no.visible and k > 0.01
	if A.no.visible:
		_por_asa(A.no, o.no.global_position, o.no.rotation.y, A.rola, A.bico, A.deitar.altura, k)

# o corpo foi embora (ou pousou): a asa sai e ele volta a ficar em pé
func soltar_outro(o: Dictionary) -> void:
	var A = o.get("asa")
	if A == null:
		return
	for n in [A.no, A.deitar]:
		if is_instance_valid(n):
			n.queue_free()
	o.erase("asa")

# a asa fica debaixo da barriga, vira com o corpo, sobe o nariz um pouco e inclina nas curvas
func _por_embaixo(mov) -> void:
	_por_asa(_asa, jogo.heroi.global_position, mov.ry, _rola, _bico, _deitar.altura if _deitar != null else 0.0, ease(_abertura, 0.4))

func _por_asa(asa: Node3D, pos: Vector3, ry: float, rola: float, bico: float, altura: float, k: float) -> void:
	var b := Basis(Vector3.UP, ry)
	b = b * Basis(Vector3.FORWARD, rola) # inclina para dentro da curva
	b = b * Basis(Vector3.RIGHT, -(PI * 0.5 - DEITA - bico)) # nariz um pouco para cima; joystick para a frente abaixa
	var quadril: Vector3 = pos + Vector3(0, altura if altura > 0.0 else 0.95, 0)
	asa.global_transform = Transform3D(b * Basis.from_scale(Vector3(k, lerpf(0.4, 1.0, k), lerpf(0.6, 1.0, k))), quadril)

# Deita o corpo inteiro pelo osso do quadril (raiz do corpo): por cima da animação, o tronco vai para a frente até
# ficar de bruços, a cabeça para onde voa, as pernas esticadas para trás; o quadril fica parado na altura de pé.
class Deitar extends SkeletonModifier3D:
	var peso := 0.0
	var rola := 0.0
	var bico := 0.0 # a mais no deitar: bico para baixo (+) ou para cima (-)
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
		var giro := Quaternion(_frente, rola * peso) * Quaternion(_eixo, (DEITA + bico) * peso)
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
		# braços para baixo e para a frente, abertos, as mãos nas alças da borda da frente das asas (modelo do André 21/12)
		for b in _bracos:
			var fora: Vector3 = b[3]
			_apontar(s, b[0], b[1], (-_cima * 0.5 + fora * 0.5 + _frente * 0.5).normalized())
			_apontar(s, b[1], b[2], (-_cima * 0.5 + _frente * 0.8 + fora * 0.1).normalized())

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
# Modelo do André (21/12, Tripo: "o outro é o glider aí pra você substituir"): asa de morcego preta e dourada. No modelo a
# frente já é +z (como aqui; André 21/12: estava ao contrário) e a envergadura vai de -0,47 a 0,47; cresce até ENVERGADURA e o corpinho do meio
# fica logo abaixo da barriga da heroína. Sem o arquivo, vale a asa feita aqui (a de antes).
const MODELO := "res://montarias3d/planador.glb"
const MODELO_MEIA := 0.4717 # meia envergadura no arquivo
const MODELO_TOPO := 0.124 # alto do corpinho do meio no arquivo (onde ela deita)
const MODELO_FRENTE := 0.4 # m: o modelo vai tanto para a frente
const BARRIGA_MODELO := -0.12 # m: o topo do corpinho fica tanto abaixo do quadril (encostado na barriga dela)

func _montar_asa() -> Node3D:
	var raiz := Node3D.new()
	raiz.name = "AsasDeBrasa"
	var malha := _malha_do_modelo()
	if malha != null:
		return _montar_asa_modelo(raiz, malha)
	var pano := MeshInstance3D.new()
	pano.mesh = _malha_pano()
	pano.material_override = _material_pano()
	pano.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	raiz.add_child(pano)
	var ouro := StandardMaterial3D.new()
	ouro.albedo_color = OURO
	ouro.metallic = 0.8
	ouro.roughness = 0.35
	for lado in [-1.0, 1.0]:
		var w := _ponto(PULSO, lado)
		raiz.add_child(_vara(_ponto(RAIZ_FRENTE, lado), w, 0.03, ouro)) # o braço
		for i in DEDOS.size(): # os dedos, do pulso até a borda de trás, cada um mais fino
			raiz.add_child(_vara(w, _ponto(DEDOS[i], lado), lerpf(0.022, 0.014, float(i) / DEDOS.size()), ouro))
		raiz.add_child(_vara(w, _ponto(RAIZ_TRAS, lado), 0.014, ouro))
	raiz.add_child(_vara(_ponto(Vector2(0, RAIZ_FRENTE.y), 1.0), _ponto(Vector2(0, -CAUDA), 1.0), 0.022, ouro)) # espinha
	# as alças das mãos: um punho de madeira em cada lado, debaixo dos ombros, preso no pano por um pé
	var madeira := StandardMaterial3D.new()
	madeira.albedo_color = Color("4a2c1a")
	madeira.roughness = 0.7
	for lado in [-1.0, 1.0]:
		var m := Vector3(ALCA.x * lado, ALCA.y, ALCA.z)
		raiz.add_child(_vara(m + Vector3(0, 0, -0.09), m + Vector3(0, 0, 0.09), 0.02, madeira))
		raiz.add_child(_vara(m, _ponto(Vector2(ALCA.x, ALCA.z), lado), 0.014, ouro))
	var joia := MeshInstance3D.new() # a brasa no peito da asa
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
	joia.position = _ponto(Vector2(0, RAIZ_FRENTE.y), 1.0)
	raiz.add_child(joia)
	return raiz

# a asa do modelo: malha do arquivo com o pano mexendo no vento (as pontas firmes) e as duas alças das mãos
func _malha_do_modelo() -> Mesh:
	if not ResourceLoader.exists(MODELO):
		return null
	var cena: PackedScene = load(MODELO)
	if cena == null:
		return null
	var n := cena.instantiate()
	var achou: MeshInstance3D = n if n is MeshInstance3D else null
	if achou == null:
		var lista := n.find_children("*", "MeshInstance3D", true, false)
		if not lista.is_empty():
			achou = lista[0]
	var m: Mesh = achou.mesh if achou != null else null
	n.free()
	return m

func _montar_asa_modelo(raiz: Node3D, malha: Mesh) -> Node3D:
	var k := ENVERGADURA / MODELO_MEIA
	var mi := MeshInstance3D.new()
	mi.mesh = malha
	var tex: Texture2D = null
	var mat0 = malha.surface_get_material(0)
	if mat0 is BaseMaterial3D:
		tex = mat0.albedo_texture
	mi.material_override = _material_modelo(tex)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	# vira para a frente (+z), cresce e põe o topo do corpinho logo abaixo da barriga
	var t := Transform3D(Basis().scaled(Vector3(k, k, k)), Vector3(0, BARRIGA_MODELO - MODELO_TOPO * k, MODELO_FRENTE)) # a cabeça do bicho sai na frente dela, as mãos na borda da frente das asas
	mi.transform = t
	raiz.add_child(mi)
	# as alças: um punho de madeira em cada lado onde as mãos chegam, preso por um pé dourado até o pano
	var ouro := StandardMaterial3D.new()
	ouro.albedo_color = OURO
	ouro.metallic = 0.8
	ouro.roughness = 0.35
	var madeira := StandardMaterial3D.new()
	madeira.albedo_color = Color("4a2c1a")
	madeira.roughness = 0.7
	var pts := _pontos_do_modelo(malha, t)
	for lado in [-1.0, 1.0]:
		var c := Vector3(ALCA.x * lado, ALCA.y, ALCA.z)
		raiz.add_child(_vara(c + Vector3(0, 0, -0.09), c + Vector3(0, 0, 0.09), 0.02, madeira))
		raiz.add_child(_vara(c, Vector3(c.x, _topo_em(pts, c.x, c.z, c.y), c.z), 0.014, ouro))
	return raiz

# vértices da malha já no espaço da asa (para achar onde o pano está debaixo de cada alça)
func _pontos_do_modelo(malha: Mesh, t: Transform3D) -> PackedVector3Array:
	var saida := PackedVector3Array()
	for si in malha.get_surface_count():
		var arr := malha.surface_get_arrays(si)
		for v in arr[Mesh.ARRAY_VERTEX]:
			saida.append(t * v)
	return saida

# o alto do pano debaixo de (x, z): o vértice mais alto num palmo em volta que fique abaixo de "ate"
func _topo_em(pts: PackedVector3Array, x: float, z: float, ate: float) -> float:
	var melhor := ate - 0.25
	for v in pts:
		if absf(v.x - x) < 0.12 and absf(v.z - z) < 0.12 and v.y < ate and v.y > melhor:
			melhor = v.y
	return melhor

func _material_modelo(tex: Texture2D) -> ShaderMaterial:
	var sh := Shader.new()
	sh.code = """
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D cor : source_color, filter_linear_mipmap;
void vertex() {
	// pano solto entre o corpo e as pontas: barriga leve para cima (vento por baixo) e tremula; pontas e meio firmes
	float x = abs(VERTEX.x);
	float solto = smoothstep(0.06, 0.2, x) * (1.0 - smoothstep(0.36, 0.47, x));
	// o esqueleto claro (as costelas, como ferro) não mexe: só o pano escuro entre elas (André 21/12)
	vec3 c = textureLod(cor, UV, 1.0).rgb;
	float claro = dot(c, vec3(0.3, 0.55, 0.15));
	solto *= 1.0 - smoothstep(0.22, 0.4, claro);
	VERTEX.y += solto * (0.008 + 0.0045 * sin(TIME * 9.0 + x * 40.0 + VERTEX.z * 60.0));
}
void fragment() {
	vec4 c = texture(cor, UV);
	ALBEDO = c.rgb;
	ROUGHNESS = 0.55;
	METALLIC = 0.15;
}
"""
	var mat := ShaderMaterial.new()
	mat.shader = sh
	if tex != null:
		mat.set_shader_parameter("cor", tex)
	return mat

const ALCA := Vector3(0.247, -0.17, 0.67) # onde a mão direita segura (espaço da asa; a esquerda é o espelho), medido nos ossos depois do Deitar (André 21/12: falhas na pegada)

# altura do pano em (x, z) sem o bojo: asa em V
func _y(x: float) -> float:
	return -BARRIGA + DIEDRO * pow(clampf(absf(x) / ENVERGADURA, 0.0, 1.0), 1.15)

func _ponto(p: Vector2, lado: float) -> Vector3:
	return Vector3(p.x * lado, _y(p.x), p.y)

# A malha: leque de gomos a partir do pulso. Cada gomo vai de uma borda (a, b) até o pulso; a borda de trás entre dois
# dedos faz o arco para dentro. t: 0 no pulso, 1 na borda; s: de a até b. O meio do gomo estufa (bojo) e tremula.
func _malha_pano() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var bordas: Array = [RAIZ_FRENTE]
	bordas.append_array(DEDOS)
	bordas.append(RAIZ_TRAS)
	# força do bojo em cada gomo: o da frente (braço até a ponta) firme, os do meio mais
	var forca := [0.25, 0.7, 1.0, 0.95, 0.65]
	for lado in [-1.0, 1.0]:
		for g in bordas.size() - 1: # o primeiro gomo (braço até a ponta) tem a borda reta; os outros, o arco
			_gomo(st, lado, bordas[g], bordas[g + 1], 0.0 if g == 0 else ARCO_TRAS, float(forca[g]))
	# o meio debaixo do corpo e a cauda recortada
	var n := 6
	for i in n:
		var z0: float = lerpf(RAIZ_FRENTE.y, RAIZ_TRAS.y, float(i) / n)
		var z1: float = lerpf(RAIZ_FRENTE.y, RAIZ_TRAS.y, float(i + 1) / n)
		_quad(st, Vector3(-RAIZ_FRENTE.x, _y(0), z0), Vector3(RAIZ_FRENTE.x, _y(0), z0), Vector3(RAIZ_FRENTE.x, _y(0), z1), Vector3(-RAIZ_FRENTE.x, _y(0), z1), 0.0)
	_cauda(st)
	st.generate_normals()
	return st.commit()

func _gomo(st: SurfaceTool, lado: float, a: Vector2, b: Vector2, arco: float, forca: float) -> void:
	var w := PULSO
	var ns := 6
	var nt := 5
	var p := func(si: int, ti: int) -> Array:
		var s_: float = float(si) / ns
		var t_: float = float(ti) / nt
		var borda: Vector2 = a.lerp(b, s_)
		borda += (w - borda).normalized() * (a.distance_to(b) * arco * sin(PI * s_)) # o arco para dentro
		var q: Vector2 = w.lerp(borda, t_)
		var bojo: float = forca * sin(PI * s_) * sin(PI * minf(t_ * 1.15, 1.0))
		var v := Vector3(q.x * lado, _y(q.x) + BOJO * bojo, q.y)
		return [v, Vector2(t_, q.x / ENVERGADURA), Vector2(bojo, t_)]
	for si in ns:
		for ti in nt:
			var c := [p.call(si, ti), p.call(si + 1, ti), p.call(si + 1, ti + 1), p.call(si, ti + 1)]
			for k in [0, 1, 2, 0, 2, 3]:
				st.set_uv(c[k][1])
				st.set_uv2(c[k][2])
				st.add_vertex(c[k][0])

func _quad(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3, borda: float) -> void:
	for v in [a, b, c, a, c, d]:
		st.set_uv(Vector2(borda, absf(v.x) / ENVERGADURA))
		st.set_uv2(Vector2.ZERO)
		st.add_vertex(v)

# cauda pequena atrás do corpo, em leque, com a borda recortada em 3 pontas
func _cauda(st: SurfaceTool) -> void:
	var raiz := Vector3(0, _y(0), RAIZ_TRAS.y + 0.1)
	var pontas := [Vector2(-0.42, -1.0), Vector2(-0.2, -CAUDA), Vector2(0.2, -CAUDA), Vector2(0.42, -1.0)]
	var y := _y(0) + 0.03
	for i in pontas.size() - 1:
		var a: Vector2 = pontas[i]
		var b: Vector2 = pontas[i + 1]
		var n := 4
		for k in n:
			var s0: float = float(k) / n
			var s1: float = float(k + 1) / n
			var e0: Vector2 = a.lerp(b, s0)
			var e1: Vector2 = a.lerp(b, s1)
			e0.y += 0.12 * sin(PI * s0) # cada recorte entra para a frente
			e1.y += 0.12 * sin(PI * s1)
			for v in [raiz, Vector3(e0.x, y, e0.y), Vector3(e1.x, y, e1.y)]:
				st.set_uv(Vector2(0.0 if v == raiz else 1.0, 0.1))
				st.set_uv2(Vector2.ZERO)
				st.add_vertex(v)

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
uniform vec3 ouro : source_color;
void fragment() {
	float borda = smoothstep(0.82, 1.0, UV.x);
	ALBEDO = mix(vermelho, vinho, UV.y * 0.8 + borda * 0.4);
	// pano: listras finas das costuras
	ALBEDO *= 0.88 + 0.12 * step(0.5, fract(UV.y * 9.0));
	ROUGHNESS = 0.6;
	float pisca = 0.75 + 0.25 * sin(TIME * 7.0 + UV.y * 20.0);
	EMISSION = ouro * borda * pisca * 1.4 + brasa * borda * 0.3;
}
"""
	var mat := ShaderMaterial.new()
	mat.shader = sh
	mat.set_shader_parameter("vermelho", VERMELHO)
	mat.set_shader_parameter("vinho", VINHO)
	mat.set_shader_parameter("brasa", BRASA)
	mat.set_shader_parameter("ouro", OURO)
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
