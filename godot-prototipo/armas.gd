extends RefCounted
# Espada A e Cajado A do herói (direção de arte, 2026-11-03; escolha do André): modelos em armas3d/ (feitos por
# ferramentas/armas/modelar.py). Aqui cada material do modelo vira o shader toon das armas (arma.gdshader), com
# contorno, e o cajado na mão solta uma chama pintada no topo (as mesmas partículas toon das magias novas).

const SH := preload("res://arma.gdshader")
const CONTORNO := 0.0028 # m

# cores de cada material: modo, claro, médio, sombra, riscos/força
const PECAS := {
	"aco": {"modo": 0, "c": ["cfd6df", "9aa5b4", "5a6373"], "riscos": 0.3, "espelho": 0.35}, # v2: acetinado, não cromo
	"fio": {"modo": 0, "c": ["ffffff", "c9d3e2", "56617a"]}, # fio claro nas duas bordas
	"ouro": {"modo": 0, "c": ["ffe39a", "dba64a", "8a5a22"]},
	"ferro": {"modo": 0, "c": ["c9ced6", "7c828e", "343840"]},
	"cabo": {"modo": 1, "c": ["ffffff"]},
	"madeira": {"modo": 1, "c": ["ffffff"]},
	"runa": {"modo": 2, "c": ["8fe0ff", "", "1a2c58"], "miolo": "b8ecff", "forca": 0.4},
	"gema": {"modo": 2, "c": ["3f9cff", "", "123a8a"], "miolo": "bfe8ff", "forca": 0.6, "miolo_mix": 0.25, "brilho": 0.3},
	"fogo": {"modo": 2, "c": ["ff7a18", "", "a82806"], "miolo": "ffd34a", "forca": 0.6, "pulsa": 1.0, "brilho": 0.2, "miolo_k": 0.35, "miolo_mix": 0.3}, # v2: FOGO laranja, miolo amarelo pequeno
}
static var _mats := {}
static var _malhas := {} # malha original -> cópia com os materiais das armas
static var _contorno: StandardMaterial3D

# o topo da chama do cajado, no espaço do cajado (m)
const TOPO_CHAMA := Vector3(0, 1.03, 0) # dentro da ponta do cristal de fogo (1,105 m): a chama sai dele

# Cajado na mão (pedido do André, 2026-11-03: "tá fora da mão, parece que tá no punho" e "pode ser um pouquinho
# menor"): o cajado ficava com o meio no osso da mão, que nos corpos VRoid fica no punho. Agora o meio dele vai na
# palma (entre o punho e a junta do dedo do meio, puxado para dentro da mão fechada) e ele fica 15% menor.
const ESCALA_CAJADO := 0.85
const INCLINA_CAJADO := Vector3(0.18, 0, 0) # em pé, um pouco inclinado para a frente (como no site)
const INCLINA_FORA := 0.17 # ~10° com o topo para fora do corpo: a chama fica ao lado da cabeça, não na frente do rosto (direção de arte)
const PALMA_JUNTA := 1.0 # do punho até a junta do dedo do meio
const PALMA_DEDO := 0.4 # e mais um tanto na direção do dedo dobrado (para dentro da mão fechada)

# osso de um dedo da mesma mão (VRoid J_Bip_R_Hand -> J_Bip_R_Middle1; Mixamo RightHand -> RightHandMiddle1)
static func _osso_dedo(esq: Skeleton3D, mao: int, dedo: String) -> int:
	var n := esq.get_bone_name(mao)
	for c in [n.replace("Hand", dedo), n + dedo, n.replace("_Hand", "_" + dedo)]:
		var i := esq.find_bone(c)
		if i >= 0 and i != mao:
			return i
	return -1

# ponto da palma (espaço do mundo): onde o cajado fica preso
static func palma(esq: Skeleton3D, mao: int) -> Vector3:
	var p: Vector3 = esq.get_bone_global_pose(mao).origin
	var j1 := _osso_dedo(esq, mao, "Middle1")
	if j1 >= 0:
		var a: Vector3 = esq.get_bone_global_pose(j1).origin
		p = p.lerp(a, PALMA_JUNTA)
		var j2 := _osso_dedo(esq, mao, "Middle2")
		if j2 >= 0:
			p += (esq.get_bone_global_pose(j2).origin - a) * PALMA_DEDO
	# mão fechada em volta do cajado (mao_fechada.gd): o meio dele vai no furo do punho
	var furo = esq.get_meta("furo_mao_%d" % mao) if esq.has_meta("furo_mao_%d" % mao) else null
	if furo is Array and float(furo[1]) > 0.0:
		p = p.lerp(furo[0], float(furo[1]))
	return esq.global_transform * p

# guarda do cajado parada (direção de arte 2026-11-04): quase em pé, ~14° para a frente e um pouco para dentro,
# com a chama à frente da cabeça, e a mão mais para cima no cabo (a ponteira desce até perto do chão)
const INCLINA_GUARDA := Vector3(0.3, 0, 0)
const INCLINA_GUARDA_DENTRO := -0.09 # negativo = topo para fora: a chama ao lado da cabeça, sem cobrir o rosto
const DESCE_GUARDA := 0.12 # m que o cajado escorrega na mão na guarda

# onde o cajado fica com ele na mão: meio na palma, em pé seguindo o corpo (raiz), 15% menor
static func pose_na_mao(esq: Skeleton3D, mao: int, raiz: Node3D, guarda := 0.0) -> Transform3D:
	var b: Basis = raiz.global_transform.basis
	var s: float = b.get_scale().x * ESCALA_CAJADO
	var p := palma(esq, mao)
	var lado: float = (raiz.global_transform.affine_inverse() * p).x # de que lado do corpo está a mão
	var inc := INCLINA_CAJADO + Vector3(0, 0, INCLINA_FORA if lado < 0.0 else -INCLINA_FORA)
	var g: float = clamp(guarda, 0.0, 1.0)
	if g > 0.0:
		var ig := INCLINA_GUARDA + Vector3(0, 0, -INCLINA_GUARDA_DENTRO if lado < 0.0 else INCLINA_GUARDA_DENTRO)
		inc = inc.lerp(ig, g)
	var base: Basis = b.orthonormalized() * Basis.from_euler(inc)
	if g > 0.0:
		p -= base.y * DESCE_GUARDA * b.get_scale().x * g
	return Transform3D(base * Basis.from_scale(Vector3.ONE * s), p)

# o cajado preso no osso da mão (jogadores online, menu do personagem, criador): a cada quadro vai para a palma e
# fica em pé. Fica dentro do próprio cajado; quando o cajado volta para as costas, não faz nada.
class Segurar extends Node:
	var esq: Skeleton3D
	var mao := -1
	var pose: Callable # Armas.pose_na_mao (a classe de dentro não enxerga as funções de fora)
	var fechada = null # mao_fechada.gd: dedos fechados em volta do cajado (só enquanto está na mão)
	func _process(_dt: float) -> void:
		var caj := get_parent() as Node3D
		var ba := caj.get_parent() as BoneAttachment3D if caj else null
		if ba == null or esq == null or not is_instance_valid(esq) or ba.bone_name.contains("UpperChest"):
			if is_instance_valid(fechada):
				fechada.peso = 0.0 # cajado nas costas: mão solta
			return
		if mao < 0 or esq.get_bone_name(mao) != ba.bone_name:
			mao = esq.find_bone(ba.bone_name)
			if is_instance_valid(fechada):
				fechada.queue_free()
			fechada = null
		if mao >= 0:
			caj.global_transform = pose.call(esq, mao, esq.owner if esq.owner is Node3D else esq)
			if not is_instance_valid(fechada): # dedos em volta do cajado (mao_fechada.gd)
				fechada = preload("res://mao_fechada.gd").new()
				fechada.name = "MaoFechada"
				esq.add_child(fechada)
				fechada.preparar(esq, mao)
			fechada.peso = 1.0

static func segurar(esq: Skeleton3D, cajado: Node3D) -> void:
	var s: Segurar = cajado.get_node_or_null("Segurar")
	if s == null:
		s = Segurar.new()
		s.name = "Segurar"
		cajado.add_child(s)
	s.esq = esq
	s.pose = pose_na_mao

static func preparar(arma: Node3D) -> void:
	if _contorno == null:
		_contorno = StandardMaterial3D.new()
		_contorno.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_contorno.cull_mode = BaseMaterial3D.CULL_FRONT
		_contorno.grow = true
		_contorno.grow_amount = CONTORNO
		_contorno.albedo_color = Color(0.1, 0.07, 0.06)
	for mi in arma.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		# o material vai na própria malha (cópia), não por cima com override: a aparência do herói (aparencia.gd)
		# limpa os overrides de tudo que está dentro do corpo, e as armas ficam presas nele
		var orig: Mesh = mi.mesh
		var k := orig.get_instance_id()
		if not _malhas.has(k):
			var nm: Mesh = orig.duplicate()
			for i in nm.get_surface_count():
				var m = nm.surface_get_material(i)
				if m != null and PECAS.has(String(m.resource_name)):
					nm.surface_set_material(i, _material(String(m.resource_name), m))
			_malhas[k] = nm
		mi.mesh = _malhas[k]

static func _material(nome: String, orig: Material) -> ShaderMaterial:
	if _mats.has(nome):
		return _mats[nome]
	var P: Dictionary = PECAS[nome]
	var s := ShaderMaterial.new()
	s.shader = SH
	s.set_shader_parameter("modo", P.modo)
	var c: Array = P.c
	s.set_shader_parameter("claro", Color(c[0]))
	if c.size() > 1 and c[1] != "":
		s.set_shader_parameter("medio", Color(c[1]))
	if c.size() > 2:
		s.set_shader_parameter("sombra", Color(c[2]))
	if P.has("miolo"):
		s.set_shader_parameter("miolo", Color(P.miolo))
	s.set_shader_parameter("riscos", P.get("riscos", 0.0))
	s.set_shader_parameter("forca", P.get("forca", 0.4))
	s.set_shader_parameter("pulsa", P.get("pulsa", 0.0))
	s.set_shader_parameter("espelho", P.get("espelho", 1.0))
	s.set_shader_parameter("brilho", P.get("brilho", 0.42))
	s.set_shader_parameter("miolo_k", P.get("miolo_k", 0.55))
	s.set_shader_parameter("miolo_mix", P.get("miolo_mix", 1.0))
	if orig is BaseMaterial3D and orig.albedo_texture:
		s.set_shader_parameter("tex", orig.albedo_texture)
		s.set_shader_parameter("tem_tex", true)
	if P.modo != 2: # o que brilha fica sem contorno (lê como luz)
		s.next_pass = _contorno
	_mats[nome] = s
	return s

# chama pintada saindo do topo do cajado: ~25 partículas vivas no máximo, em loop suave.
# v3 (direção de arte): a chama nasce do cristal (as primeiras sobrepõem ~3 cm a ponta), sobe a ~0,4 m/s e cada
# partícula encolhe até 0, formando uma gota alongada de ~25 cm que afina para cima; amarelo junto do cristal,
# laranja no meio, vermelho-escuro só nas pontas que se soltam; de vez em quando escapa uma faísca.
static var _acum := 0.0
static func chama(mg, cajado: Node3D, dt: float) -> void:
	if mg == null or not cajado.is_inside_tree():
		return
	_acum += dt * 40.0 # 40 por segundo x ~0,6 s de vida = ~24 vivas
	var topo: Vector3 = cajado.global_transform * TOPO_CHAMA
	var cima: Vector3 = cajado.global_transform.basis.y.normalized()
	while _acum >= 1.0:
		_acum -= 1.0
		var j := Vector3(randf_range(-1, 1), randf_range(-0.5, 0.5), randf_range(-1, 1)) * 0.012
		var lado := Vector3(randf_range(-0.04, 0.04), 0, randf_range(-0.04, 0.04))
		var ponta := randf() < 0.2 # as que se soltam e esfriam até o vermelho-escuro
		mg.p(mg.LUZ, topo + j, cima * randf_range(0.36, 0.46) + lado, randf_range(0.5, 0.7), randf_range(0.11, 0.15), 0.0,
			"ffc23a", "a8200a" if ponta else "ff5a10", 1.0, mg.C_FUMACA2 if randf() < 0.5 else mg.C_FUMACA, 0.0, 0.3,
			randf_range(-0.8, 0.8), 0.12, false, 0.0, -1.0, mg.TOON)
	if randf() < dt * 2.5: # faísca escapando de vez em quando
		mg.p(mg.LUZ, topo + cima * 0.08, cima * randf_range(0.7, 1.1) + Vector3(randf_range(-0.25, 0.25), 0, randf_range(-0.25, 0.25)),
			randf_range(0.4, 0.6), 0.022, 0.008, "fff2b0", "ff6a1a", 1.0, mg.C_TRACO, 0.5, 1.0, 0.0, 0.02)

# ---------- brilho do reforço (André 2026-11-24: "efeito de brilho nas armas à medida que o reforço aumenta") ----------
# Sem modelo novo: cada malha da arma ganha uma casca fina (brilho_reforco.gdshader) que soma luz. A cor muda por faixa
# de +10 e a força cresce com o +N; do +20 em diante saem faíscas da lâmina (Armas.faiscas). +0 = arma como sempre.
const SH_BRILHO := preload("res://brilho_reforco.gdshader")
const BRILHO_FAIXAS := [ # [a partir do +N, cor da borda/chama, cor do miolo (brasa)]. André: "pode puxar pro azul"
	[1, "8fc8ff", "ffffff"], # azul gelo
	[10, "2a86ff", "d8f0ff"], # azul
	[20, "00b4ff", "c8faff"], # azul ciano elétrico
	[30, "3a4dff", "d0d8ff"], # azul profundo
	[40, "5a2cff", "e0f4ff"], # azul violeta, miolo branco (máximo)
]
# no espaço da arma: [comprimento, onde começa o brilho, trecho das faíscas (de, até)]
const BRILHO_FORMA := {"espada": [0.95, 0.2, 0.25, 0.9], "cajado": [1.1, 0.7, 0.85, 1.05]}
static var _mats_brilho := {}

static func faixa_brilho(e: int) -> Array:
	var f: Array = BRILHO_FAIXAS[0]
	for x in BRILHO_FAIXAS:
		if e >= int(x[0]):
			f = x
	return f

static func forca_brilho(e: int) -> float:
	return 0.0 if e <= 0 else 0.55 + 1.05 * pow(clampf(e / 40.0, 0.0, 1.0), 0.8)

static func _mat_brilho(e: int, tipo: String) -> ShaderMaterial:
	var k := "%s%d" % [tipo, e]
	if _mats_brilho.has(k):
		return _mats_brilho[k]
	var forma: Array = BRILHO_FORMA.get(tipo, BRILHO_FORMA.espada)
	var s := ShaderMaterial.new()
	s.shader = SH_BRILHO
	s.render_priority = 1
	s.set_shader_parameter("cor", Color(faixa_brilho(e)[1]))
	s.set_shader_parameter("miolo", Color(faixa_brilho(e)[2]))
	s.set_shader_parameter("forca", forca_brilho(e))
	s.set_shader_parameter("comprimento", forma[0])
	s.set_shader_parameter("inicio", forma[1])
	s.set_shader_parameter("onda", 0.8 + e / 40.0 * 0.8)
	s.set_shader_parameter("casca", 0.012 + 0.03 * clampf(e / 40.0, 0.0, 1.0)) # a aura engrossa com o reforço
	_mats_brilho[k] = s
	return s

# põe (ou tira) o brilho do +e na arma. Chamar depois de trocar o modelo (Equip2.armas). As cascas ficam guardadas e só
# apagam no +0 (não são liberadas: o flash do golpe guarda a lista de malhas do corpo).
static func brilho_reforco(arma: Node3D, e: int, tipo := "espada") -> void:
	if arma == null:
		return
	arma.set_meta("reforco_e", e)
	arma.set_meta("reforco_tipo", tipo)
	var mat: ShaderMaterial = _mat_brilho(e, tipo) if e > 0 else null
	for mi in arma.find_children("*", "MeshInstance3D", true, false):
		if mi.name == "BrilhoReforco":
			continue
		var b := mi.get_node_or_null("BrilhoReforco") as MeshInstance3D
		if mat == null:
			if b:
				b.visible = false
			continue
		if b == null:
			b = MeshInstance3D.new()
			b.name = "BrilhoReforco"
			b.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.add_child(b)
		b.mesh = mi.mesh
		b.material_override = mat
		b.visible = true

# línguas de fogo subindo da lâmina (v2, André: "incandescente como uma aura / fogo"): desde o +1, mais e maiores com o
# reforço (~6 por segundo no +1, ~50 no +40), na cor da faixa; do +20 em diante também escapam faíscas.
static func faiscas(mg, arma: Node3D, dt: float) -> void:
	if mg == null or arma == null or not arma.is_inside_tree() or not arma.is_visible_in_tree():
		return
	var e := int(arma.get_meta("reforco_e", 0))
	if e <= 0:
		return
	var k := clampf(e / 40.0, 0.0, 1.0)
	var acum: float = float(arma.get_meta("faisca_acum", 0.0)) + dt * (6.0 + 44.0 * k)
	var f := faixa_brilho(e)
	var forma: Array = BRILHO_FORMA.get(String(arma.get_meta("reforco_tipo", "espada")), BRILHO_FORMA.espada)
	var g := arma.global_transform
	var cima: Vector3 = Vector3.UP
	# andando (André 21/12: o rastro de fumaça "quadriculado, parece Minecraft"): cada floco sai com a velocidade da arma e
	# vive menos, então a aura vai junto com o cajado em vez de deixar uma trilha de bolinhas no chão; menos flocos, não mais
	var antes: Vector3 = arma.get_meta("faisca_pos", g.origin)
	arma.set_meta("faisca_pos", g.origin)
	var va: Vector3 = (g.origin - antes) / maxf(dt, 0.001) if dt > 0.0 else Vector3.ZERO
	if va.length() > 20.0: # teleporte ou troca de corpo
		va = Vector3.ZERO
	# André 22/12 ("um raio estranho aparece quando caminho"): a velocidade de um quadro só pula com o balanço da mão;
	# suavizada, as chamas não são jogadas de um lado para o outro
	va = (arma.get_meta("faisca_va", Vector3.ZERO) as Vector3).lerp(va, clampf(dt * 8.0, 0.0, 1.0))
	arma.set_meta("faisca_va", va)
	var anda: float = clampf(Vector2(va.x, va.z).length() / 3.0, 0.0, 1.0)
	# a língua de fogo alonga na direção do voo (estica): com a velocidade do passo somada ela virava um risco de luz
	# de meio metro ou mais na frente do cajado. Andando, ela fica redonda; parada, alonga como sempre
	var estica: float = 0.12 * clampf(1.0 - va.length() / 0.5, 0.0, 1.0)
	while acum >= 1.0:
		acum -= 1.0
		var pos: Vector3 = g * Vector3(randf_range(-0.02, 0.02), randf_range(forma[2], forma[3]), randf_range(-0.02, 0.02))
		var vel: Vector3 = cima * randf_range(0.25, 0.45) + Vector3(randf_range(-0.18, 0.18), 0, randf_range(-0.18, 0.18))
		mg.p(mg.LUZ, pos, vel + va, randf_range(0.25, 0.4), randf_range(0.05, 0.08) + 0.06 * k, 0.0, f[2], f[1], 1.0,
			mg.C_FUMACA2 if randf() < 0.5 else mg.C_FUMACA, 0.0, 0.3, randf_range(-0.8, 0.8), estica, false, 0.0, -1.0, mg.TOON)
		if e >= 20 and randf() < 0.12:
			mg.p(mg.LUZ, pos, cima * randf_range(0.6, 1.0) + Vector3(randf_range(-0.25, 0.25), 0, randf_range(-0.25, 0.25)),
				randf_range(0.4, 0.6), 0.022, 0.006, "ffffff", f[1], 1.0, mg.C_TRACO, 0.5, 1.0, 0.0, 0.02)
	arma.set_meta("faisca_acum", acum)
	# fumaça de aura (v3, André: "uma fumaça aura saindo um pouco da arma"): flocos macios na cor da faixa que saem da
	# lâmina, crescem e se espalham devagar (~1,2 s). ~4 por segundo no +1, ~20 no +40
	var fum: float = float(arma.get_meta("fumaca_acum", 0.0)) + dt * (4.0 + 16.0 * k) * lerpf(1.0, 0.6, anda)
	while fum >= 1.0:
		fum -= 1.0
		var pf: Vector3 = g * Vector3(randf_range(-0.03, 0.03), randf_range(forma[2], forma[3] + 0.05), randf_range(-0.03, 0.03))
		var fora := Vector3(randf_range(-1, 1), 0, randf_range(-1, 1)).normalized() * randf_range(0.08, 0.18)
		mg.p(mg.LUZ, pf, fora + cima * randf_range(0.12, 0.25) + va, randf_range(1.0, 1.5) * lerpf(1.0, 0.4, anda), randf_range(0.07, 0.1) + 0.05 * k,
			randf_range(0.22, 0.3) + 0.12 * k, f[1], f[1], 0.45 + 0.12 * k, mg.C_FUMACA if randf() < 0.5 else mg.C_FUMACA2, -0.05, 0.9 * (1.0 - anda),
			randf_range(-0.6, 0.6), 0.0)
	arma.set_meta("fumaca_acum", fum)
