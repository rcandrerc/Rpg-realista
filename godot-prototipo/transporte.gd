extends Node
const ZonaInicial = preload("res://zona_inicial.gd") # rota segura do pack (preco)
const Idioma = preload("res://idioma.gd") # inglês (idioma.gd): texto montado também sai traduzido
const Triplanar = preload("res://triplanar.gd") # material triplanar que compila na PowerVR (Moto G54): 1 varying só
const Malhas = preload("res://malhas.gd") # juntar malhas sem ler da placa (o jogo não espera o desenho)
# FASE 1 (André 2026-11-08/09): packs e transportes, cópia do Quimera. Quem decide é o servidor (shared/transporte.js);
# aqui ficam os modelos (pack nas costas, packs no chão, carrinho, barquinho e navio), o botão do veículo, o painel do
# pack e do carrinho (como o #packc do Quimera), a janela do mercador e o jeito de dirigir (andar.gd passo_veiculo).
# Números em dados/habilidades.json "packs", "packRegras" e "veiculos" (shared/dados.js).
#
# Modelos: madeira de verdade (medieval_wood, mesma textura das casas) e pano trançado (T_Trim_Cloth) nas faixas, lonas
# e na vela; aro de ferro nas rodas. Nada de cor chapada.

var m # main.gd
var PK: Dictionary # packs
var PR: Dictionary # packRegras
var V: Dictionary # veiculos
var veic := {} # id do dono + tipo ("c:ID") -> {no, tipo, packs_txt, ...} (carrinhos, barcos e navios do mundo)
var chao := {} # g -> {no, k, x, z} packs largados
var costas := {} # id do jogador ("eu" = o herói) -> Node3D do pack nas costas
var _painel: PanelContainer
var _painel_txt: RichTextLabel
var _largar: Button
var _busca := 0.0
var _perto_g := "" # pack do chão ao alcance (botão Pegar)
var _botao_estado := "" # o que o botão do veículo faz agora
var comb_local := -1.0 # combustível que o app conta enquanto dirige (o servidor corrige no "prog")
var _mt_madeira: Material # madeira e lona triplanar: o que vai na malha (Triplanar.de, PowerVR)
var _mt_madeira_esc: Material
var _mt_madeira_molde: StandardMaterial3D # os moldes: casco, faixas e cintas saem deles e passam pelo Triplanar.de
var _mt_madeira_esc_molde: StandardMaterial3D
var _mt_ferro: StandardMaterial3D
var _mt_pano: StandardMaterial3D # a lona de molde (faixa e couro saem dela, cada um passa pelo Triplanar.de)
var _mt_corda: Material

# Criar pack com outro nas costas (André 2026-11-30: "enquanto a barra de craft tá rolando o personagem vai até o
# carrinho, põe o pack e volta... odeio coisas teleportando da minha mão"): o servidor manda na barrinha (fabricando.ida)
# o ponto do lado do carrinho (x, z), o carrinho (cx, cz) e de onde ele saiu (vx, vz). O herói anda sozinho até lá (o
# joystick tem prioridade e a ida segue quando solta), põe o pack ('por_carrinho', o mesmo do botão) e volta. O pack
# novo só sai quando ele volta (o servidor espera, PACK_REGRAS.carrinho.espera).
var pack_ida := {} # {x, z, cx, cz, vx, vz, fase: "ida" | "pondo" | "volta", t, px, pz}
const IDA_ENCOSTOU := 3.2 # m do carrinho: chegou pra pôr
const IDA_CHEGOU := 0.6 # m do lugar de onde saiu: voltou
const IDA_PONDO := 0.6 # s parado no carrinho pondo o pack
const IDA_PRESO := 1.2 # s sem andar: tenta pôr (se estiver a até V.carrinho.carregar m) ou desiste da perna

func comecar_ida(ida: Dictionary) -> void:
	pack_ida = {"x": float(ida.x), "z": float(ida.z), "cx": float(ida.get("cx", ida.x)), "cz": float(ida.get("cz", ida.z)),
		"vx": float(ida.vx), "vz": float(ida.vz), "fase": "ida", "t": 0.0, "px": 0.0, "pz": 0.0}
	if m.rota and m.rota.ativo: # a ida ao carrinho passa na frente do "Ir para"
		m.rota.ativo = false

func parar_ida() -> void:
	pack_ida = {}

func ida_ativa() -> bool:
	return not pack_ida.is_empty() and m.heroi != null

func _por_no_carrinho() -> void:
	m.rede("pack", {"acao": "por_carrinho"})
	m.sons.tocar("pano", -6.0)
	pack_ida.fase = "pondo" # um instante parado de frente pro carrinho, pondo o pack na caçamba
	pack_ida.t = 0.0

# o "joystick" da ida e da volta (main.gd direcao_joystick, quando o jogador não mexe)
func direcao_ida() -> Vector3:
	if not ida_ativa():
		return Vector3.ZERO
	var h: Vector3 = m.heroi.position
	var dt := get_process_delta_time()
	var alvo := Vector2(pack_ida.x, pack_ida.z) if pack_ida.fase == "ida" else Vector2(pack_ida.vx, pack_ida.vz)
	var p := Vector2(h.x, h.z)
	var ate_carro := p.distance_to(Vector2(pack_ida.cx, pack_ida.cz))
	if pack_ida.fase == "pondo":
		m.mov.ry = lerp_angle(m.mov.ry, atan2(float(pack_ida.cx) - h.x, float(pack_ida.cz) - h.z), minf(1.0, dt * 10.0))
		pack_ida.t += dt
		if pack_ida.t >= IDA_PONDO:
			pack_ida.fase = "volta"
			pack_ida.t = 0.0
			pack_ida.px = p.x
			pack_ida.pz = p.y
		return Vector3.ZERO
	if pack_ida.fase == "ida" and (ate_carro <= IDA_ENCOSTOU or p.distance_to(alvo) < 0.5):
		_por_no_carrinho()
		return Vector3.ZERO
	if pack_ida.fase == "volta" and p.distance_to(alvo) < IDA_CHEGOU:
		pack_ida = {} # voltou: a barrinha termina no servidor
		return Vector3.ZERO
	# preso (balcão, parede, gente): não anda há IDA_PRESO s
	if p.distance_to(Vector2(pack_ida.px, pack_ida.pz)) > 0.3:
		pack_ida.px = p.x
		pack_ida.pz = p.y
		pack_ida.t = 0.0
	else:
		pack_ida.t += dt
		if pack_ida.t > IDA_PRESO:
			if pack_ida.fase == "ida" and ate_carro <= float(V.carrinho.carregar):
				_por_no_carrinho()
			else:
				pack_ida = {}
			return Vector3.ZERO
	var d := alvo - p
	var forca: float = 0.6 if d.length() < 1.5 else 1.0
	return Vector3(d.x, 0.0, d.y).normalized() * forca

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	PK = m.P.dados.get("packs", {})
	PR = m.P.dados.get("packRegras", {})
	V = m.P.dados.get("veiculos", {})
	_materiais()
	# botões no fim da lista do HUD (os índices de cima são usados em mostrar_build), na coluna dos botões de ação
	m.hud._botao("veiculo", Vector2(585, 160), 30, "it_carrinho", m.hud.COR_TROCA) # dirigir, descer, colocar o barco
	m.hud.botoes[-1].oculto = true
	m.hud._botao("pegar_pack", Vector2(585, 250), 28, "it_pack", m.hud.COR_TROCA) # pack no chão ao alcance
	m.hud.botoes[-1].oculto = true
	# Atracar (André 2026-12-07): no leme perto do lugar do cais; o navio vai sozinho e encosta (andar.gd _atracar_auto)
	m.hud._botao("atracar", Vector2(585, 250), 30, "atracar", m.hud.COR_TROCA)
	m.hud.botoes[-1].oculto = true
	# Destravar (André 2026-12-17): o navio mercante ou o carrinho travado reaparece no lugar livre mais perto, com a carga
	m.hud._botao("destravar", Vector2(585, 340), 30, "destravar", m.hud.COR_TROCA)
	m.hud.botoes[-1].oculto = true
	_montar_painel()

# ---------- materiais ----------
func _materiais() -> void:
	# madeira: a faixa de veio quente do topo do T_WoodTrim (Quaternius, a mesma das casas), recortada e repetida
	var wt: Image = preload("res://imagem_cpu.gd").ler(load("res://construcao3d/T_WoodTrim_BaseColor.png")) # pelo arquivo, não pela placa
	if wt.is_compressed():
		wt.decompress()
	var veio := ImageTexture.create_from_image(wt.get_region(Rect2i(0, 8, wt.get_width(), int(wt.get_height() * 0.2))))
	var wn: Image = preload("res://imagem_cpu.gd").ler(load("res://construcao3d/T_WoodTrim_Normal.png")) # pelo arquivo, não pela placa
	if wn.is_compressed():
		wn.decompress()
	var veio_n := ImageTexture.create_from_image(wn.get_region(Rect2i(0, 8, wn.get_width(), int(wn.get_height() * 0.2))))
	var madeira := StandardMaterial3D.new()
	madeira.albedo_texture = veio
	madeira.normal_enabled = true
	madeira.normal_texture = veio_n
	madeira.roughness = 0.82
	madeira.uv1_triplanar = true
	madeira.uv1_scale = Vector3(0.7, 3.2, 0.7)
	var madeira_esc: StandardMaterial3D = madeira.duplicate()
	madeira_esc.albedo_color = Color(0.58, 0.44, 0.34)
	_mt_madeira_molde = madeira
	_mt_madeira_esc_molde = madeira_esc
	_mt_madeira = Triplanar.de(madeira)
	_mt_madeira_esc = Triplanar.de(madeira_esc)
	_mt_ferro = StandardMaterial3D.new()
	_mt_ferro.albedo_color = Color(0.32, 0.31, 0.3)
	_mt_ferro.metallic = 0.8
	_mt_ferro.roughness = 0.45
	# pano de lona: trama de verdade (fios cruzados com variação), feita uma vez aqui
	_mt_pano = StandardMaterial3D.new()
	_mt_pano.albedo_texture = _tex_lona()
	_mt_pano.roughness = 0.95
	_mt_pano.uv1_triplanar = true
	_mt_pano.uv1_scale = Vector3(3, 3, 3)
	_mt_pano.cull_mode = BaseMaterial3D.CULL_DISABLED
	var corda: StandardMaterial3D = _mt_pano.duplicate()
	corda.albedo_color = Color(0.72, 0.58, 0.4)
	_mt_corda = Triplanar.de(corda)

func _tex_lona() -> ImageTexture:
	var n := 128
	var img := Image.create(n, n, false, Image.FORMAT_RGB8)
	var rnd := RandomNumberGenerator.new()
	rnd.seed = 77
	var fio := []
	for i in n:
		fio.append(rnd.randf_range(-0.05, 0.05))
	for y in n:
		for x in n:
			var cima: bool = ((x / 2) + (y / 2)) % 2 == 0 # trama: um fio por cima, outro por baixo
			var f: float = fio[y] if cima else fio[x]
			var borda: float = 0.9 if (x % 2 == 0 if cima else y % 2 == 0) else 1.0
			var v: float = (0.9 + f + rnd.randf_range(-0.03, 0.03)) * borda
			img.set_pixel(x, y, Color(0.93 * v, 0.88 * v, 0.77 * v))
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)

func _caixa(pai: Node3D, tam: Vector3, pos: Vector3, mt: Material, rot := Vector3.ZERO) -> MeshInstance3D:
	var b := BoxMesh.new()
	b.size = tam
	var mi := MeshInstance3D.new()
	mi.mesh = b
	mi.material_override = mt
	mi.position = pos
	mi.rotation = rot
	pai.add_child(mi)
	return mi

func _cil(pai: Node3D, r: float, h: float, pos: Vector3, mt: Material, rot := Vector3.ZERO, lados := 16) -> MeshInstance3D:
	var c := CylinderMesh.new()
	c.top_radius = r
	c.bottom_radius = r
	c.height = h
	c.radial_segments = lados
	var mi := MeshInstance3D.new()
	mi.mesh = c
	mi.material_override = mt
	mi.position = pos
	mi.rotation = rot
	pai.add_child(mi)
	return mi

# ---------- o pack: caixote de madeira com faixa de pano na cor do pack e cordas (Quimera gL) ----------
func modelo_pack(k: String) -> Node3D:
	var g := Node3D.new()
	for p in _pecas_pack(_faixa_pack(k)):
		_caixa(g, p[0], p[1], p[2])
	return g

# as peças do pack, na ordem: [tamanho da caixa, posição no pack, material]. O pack no chão e nas costas (modelo_pack) e
# os packs em cima do carrinho e no convés do navio (_por_packs) saem daqui: mudou o pack, muda nos dois
func _pecas_pack(faixa: Material) -> Array:
	return [
		[Vector3(0.56, 0.5, 0.42), Vector3(0, 0.25, 0), _mt_madeira], # o caixote
		[Vector3(0.5, 0.18, 0.44), Vector3(0, 0.52, 0), faixa], # a faixa de pano na cor do pack
		[Vector3(0.05, 0.52, 0.44), Vector3(-0.17, 0.26, 0), _mt_madeira_esc], # as duas tábuas
		[Vector3(0.05, 0.52, 0.44), Vector3(0.17, 0.26, 0), _mt_madeira_esc],
		[Vector3(0.6, 0.04, 0.46), Vector3(0, 0.4, 0), _mt_corda], # a corda
	]

# a faixa de pano na cor do pack (um material novo a cada chamada)
func _faixa_pack(k: String) -> Material:
	var faixa: StandardMaterial3D = _mt_pano.duplicate()
	faixa.albedo_color = Color(str(PK.get(k, {}).get("cor", "#a0703a"))).lightened(0.15)
	return Triplanar.de(faixa)

# FPS parte 48: os packs dos veículos usam uma faixa só para cada cor (a mesma conta de _faixa_pack, feita uma vez) e
# uma caixa só para cada tamanho de peça
var _faixas_cor := {} # cor do pack -> material da faixa
var _caixas_pack := {} # tamanho -> BoxMesh
func _faixa_cor(k: String) -> Material:
	var cor := str(PK.get(k, {}).get("cor", "#a0703a"))
	if not _faixas_cor.has(cor):
		_faixas_cor[cor] = _faixa_pack(k)
	return _faixas_cor[cor]

func _caixa_pack(tam: Vector3) -> BoxMesh:
	if not _caixas_pack.has(tam):
		var b := BoxMesh.new()
		b.size = tam
		_caixas_pack[tam] = b
	return _caixas_pack[tam]

# ---------- carrinho de carga = "trenzinho" (André 2026-11-09, modelo do Quimera e desenho de conceito aprovado):
# trator com caldeira de barril deitada na frente (tampa de ferro, chaminé), banco do motorista com volante, rodas da
# frente pequenas e de trás grandes; atrás, engatada, a mini carreta de um eixo com os engradados de ripas, que vira
# sozinha nas curvas (articulada). Nv 1: 2 packs · Nv 2: 4 (cintas de bronze) · Nv 3: 6 (aro de ferro e chaminé maior) ·
# Nv 4: 8 (bandeirinhas). "Só faz mais realista": madeira e pano com textura de verdade, ferro e bronze metálicos.
# Desempenho (Poco X7): as peças paradas de mesmo material viram 1 malha só (_juntar); rodas, volante e packs à parte.
const CARRO_BANCO := Vector3(0, 1.0, -0.36) # onde o quadril senta (no "corpo" do trator)
const CARRO_PE := Vector3(0.15, 0.62, 0.02) # pés no assoalho (x = cada lado)
const CARRO_VOLANTE := Vector3(0, 1.2, -0.04) # centro do volante
const CARRO_VOLANTE_INCL := -0.93 # o volante deitado virado para o motorista
const CARRO_ENGATE := Vector3(0, 0.52, -0.82) # onde a carreta engata (no trator)
const CARRETA_LANCA := 0.55 # do engate até a frente da caçamba
const PACK_PASSO := Vector2(0.62, 0.62) # um engradado (largura, comprimento)
var _mt_bronze: StandardMaterial3D
var _mt_ferro_esc: StandardMaterial3D

# lugares dos packs na carreta por nível: [fileira, coluna, andar]
func _lugares_carreta(nv: int) -> Array:
	var l := []
	var fileiras: int = 1 if nv <= 1 else 2
	for f in fileiras:
		for c in 2:
			l.append([f, c, 0])
	if nv >= 3:
		for c in 2:
			l.append([0, c, 1])
	if nv >= 4:
		for c in 2:
			l.append([1, c, 1])
	return l

func _materiais_carrinho() -> void:
	if _mt_bronze:
		return
	_mt_bronze = StandardMaterial3D.new()
	_mt_bronze.albedo_color = Color(0.62, 0.43, 0.2)
	_mt_bronze.metallic = 0.85
	_mt_bronze.roughness = 0.4
	# ferro fosco (metálico demais fica preto chapado sem reflexo no celular)
	_mt_ferro_esc = StandardMaterial3D.new()
	_mt_ferro_esc.albedo_color = Color(0.3, 0.29, 0.28)
	_mt_ferro_esc.metallic = 0.45
	_mt_ferro_esc.roughness = 0.55

# roda de madeira com raios, cubo e aro de ferro (o pivô vira em y; a roda gira em x)
func _roda(pai: Node3D, pos: Vector3, rr: float, larg: float, raios: int, aro_grosso: bool, frente: bool, lista: Array) -> void:
	var piv := Node3D.new()
	piv.position = pos
	piv.set_meta("frente", frente)
	pai.add_child(piv)
	var r := Node3D.new()
	r.name = "roda"
	r.set_meta("r", rr)
	piv.add_child(r)
	var t := TorusMesh.new() # aro de madeira (as cambotas)
	t.inner_radius = rr - 0.07
	t.outer_radius = rr - 0.015
	t.rings = 24
	t.ring_segments = 6
	var mi := MeshInstance3D.new()
	mi.mesh = t
	mi.material_override = _mt_madeira
	mi.rotation.z = PI / 2
	mi.scale = Vector3(1, larg / 0.055, 1)
	r.add_child(mi)
	var t2 := TorusMesh.new() # aro de ferro por fora (Nv 3+: mais grosso)
	t2.inner_radius = rr - (0.035 if aro_grosso else 0.022)
	t2.outer_radius = rr
	t2.rings = 24
	t2.ring_segments = 6
	var mi2 := MeshInstance3D.new()
	mi2.mesh = t2
	mi2.material_override = _mt_ferro_esc
	mi2.rotation.z = PI / 2
	mi2.scale = Vector3(1, larg * (1.2 if aro_grosso else 1.0) / maxf(0.01, t2.outer_radius - t2.inner_radius), 1)
	r.add_child(mi2)
	_cil(r, rr * 0.2, larg * 1.6, Vector3.ZERO, _mt_madeira_esc, Vector3(0, 0, PI / 2), 12) # cubo
	_cil(r, rr * 0.09, larg * 1.9, Vector3.ZERO, _mt_bronze, Vector3(0, 0, PI / 2), 8)
	# FPS parte 47: os raios são a mesma caixa repetida em volta do cubo. Cada um era uma malha à parte (56 por carrinho:
	# 56 chamadas de desenho e, com a roda girando, 56 posições mandadas ao desenho a cada quadro). Agora os raios da roda
	# são as instâncias de um MultiMesh só: a mesma caixa, o mesmo material e a mesma posição de cada raio (a mesma
	# Transform3D que o nó tinha). A madeira triplanar conta na caixa de cada raio, como antes: o veio sai igual.
	var cx := BoxMesh.new()
	cx.size = Vector3(0.035, rr * 0.82, 0.045)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = cx
	mm.instance_count = raios
	for i in raios:
		var a := float(i) * TAU / float(raios)
		mm.set_instance_transform(i, Transform3D(Basis.from_euler(Vector3(a, 0, 0)), Vector3(0, cos(a), sin(a)) * rr * 0.5))
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.material_override = _mt_madeira
	r.add_child(mmi)
	lista.append(piv)

# engradado de ripas em volta de um pack: 4 esteios, ripas em cima e embaixo e o X dos lados
func _engradado(pai: Node3D, c: Vector3) -> void:
	var w := 0.6
	var h := 0.56
	var d := 0.58
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_caixa(pai, Vector3(0.045, h, 0.045), c + Vector3(sx * w * 0.5, h * 0.5, sz * d * 0.5), _mt_madeira)
	for y in [0.03, h]:
		for sx in [-1.0, 1.0]:
			_caixa(pai, Vector3(0.035, 0.045, d), c + Vector3(sx * w * 0.5, y, 0), _mt_madeira)
		for sz in [-1.0, 1.0]:
			_caixa(pai, Vector3(w, 0.045, 0.035), c + Vector3(0, y, sz * d * 0.5), _mt_madeira)
	var diag := Vector2(d, h).length()
	for sx in [-1.0, 1.0]: # X nos lados compridos
		for g in [-1.0, 1.0]:
			_caixa(pai, Vector3(0.025, diag * 0.95, 0.04), c + Vector3(sx * w * 0.5, h * 0.5, 0), _mt_madeira_esc, Vector3(g * atan2(d, h), 0, 0))
	var diag2 := Vector2(w, h).length()
	for g in [-1.0, 1.0]: # X atrás
		_caixa(pai, Vector3(diag2 * 0.95, 0.025, 0.04), c + Vector3(0, h * 0.5, -d * 0.5), _mt_madeira_esc, Vector3(0, 0, g * (PI / 2 - atan2(w, h))))

func modelo_carrinho(nv: int) -> Node3D:
	_materiais_carrinho()
	var cinta: Material = _mt_bronze if nv >= 2 else _mt_ferro_esc
	var g := Node3D.new()
	var rodas: Array = []
	var corpo := Node3D.new()
	corpo.name = "corpo"
	g.add_child(corpo)
	var fixo := Node3D.new() # tudo o que não mexe: vira 1 malha por material
	corpo.add_child(fixo)
	# chassi: duas longarinas de madeira com cantoneira de ferro, travessas e o eixo da frente
	for lado in [-1.0, 1.0]:
		_caixa(fixo, Vector3(0.1, 0.14, 2.2), Vector3(lado * 0.36, 0.5, 0.25), _mt_madeira_esc)
		_caixa(fixo, Vector3(0.11, 0.03, 2.2), Vector3(lado * 0.36, 0.58, 0.25), _mt_ferro_esc)
	for z in [-0.78, -0.3, 0.4, 1.15]:
		_caixa(fixo, Vector3(0.82, 0.08, 0.1), Vector3(0, 0.5, z), _mt_madeira_esc)
	_cil(fixo, 0.04, 1.0, Vector3(0, 0.3, 1.0), _mt_ferro_esc, Vector3(0, 0, PI / 2), 8)
	_cil(fixo, 0.05, 1.3, Vector3(0, 0.5, -0.36), _mt_ferro_esc, Vector3(0, 0, PI / 2), 8)
	# caldeira de barril deitada: aduelas (madeira no sentido do comprimento), cintas, tampa de ferro com a porta
	_cil(fixo, 0.37, 1.12, Vector3(0, 0.98, 0.68), _mt_madeira, Vector3(PI / 2, 0, 0), 18)
	_cil(fixo, 0.39, 0.5, Vector3(0, 0.98, 0.68), _mt_madeira, Vector3(PI / 2, 0, 0), 18) # barriga do barril
	for z in [0.2, 0.42, 0.94, 1.16]:
		_cil(fixo, 0.385 if absf(z - 0.68) > 0.4 else 0.4, 0.05, Vector3(0, 0.98, z), cinta, Vector3(PI / 2, 0, 0), 18)
	_cil(fixo, 0.36, 0.06, Vector3(0, 0.98, 1.25), _mt_ferro_esc, Vector3(PI / 2, 0, 0), 18) # tampa da frente
	_cil(fixo, 0.17, 0.04, Vector3(0, 0.95, 1.29), _mt_ferro_esc, Vector3(PI / 2, 0, 0), 14) # porta da fornalha
	_cil(fixo, 0.025, 0.06, Vector3(0.12, 0.95, 1.31), _mt_bronze, Vector3(PI / 2, 0, 0), 8) # trinco
	_cil(fixo, 0.36, 0.06, Vector3(0, 0.98, 0.1), _mt_ferro_esc, Vector3(PI / 2, 0, 0), 18) # tampa de trás
	for lado in [-1.0, 1.0]: # berço que segura o barril
		_caixa(fixo, Vector3(0.08, 0.3, 0.1), Vector3(lado * 0.3, 0.68, 0.3), _mt_madeira_esc)
		_caixa(fixo, Vector3(0.08, 0.3, 0.1), Vector3(lado * 0.3, 0.68, 1.05), _mt_madeira_esc)
	# chaminé (Nv 3+: mais alta, com a boca larga)
	var alta: float = 0.85 if nv >= 3 else 0.6
	_cil(fixo, 0.075, alta, Vector3(0, 1.3 + alta * 0.5, 1.0), _mt_ferro_esc, Vector3.ZERO, 12)
	_cil(fixo, 0.1, 0.05, Vector3(0, 1.32, 1.0), cinta, Vector3.ZERO, 12)
	_cil(fixo, 0.12 if nv >= 3 else 0.09, 0.07, Vector3(0, 1.3 + alta, 1.0), _mt_ferro_esc, Vector3.ZERO, 12)
	var cano := Node3D.new()
	cano.name = "cano" # a fumaça sai daqui
	cano.position = Vector3(0, 1.36 + alta, 1.0)
	corpo.add_child(cano)
	# cabine aberta: assoalho, banco com almofada de couro e encosto, caixa de lenha do lado
	_caixa(fixo, Vector3(0.95, 0.06, 0.75), Vector3(0, 0.6, -0.33), _mt_madeira)
	_caixa(fixo, Vector3(0.7, 0.3, 0.36), Vector3(0, 0.76, -0.42), _mt_madeira)
	var couro_m: StandardMaterial3D = _mt_pano.duplicate()
	couro_m.albedo_color = Color(0.36, 0.2, 0.12)
	couro_m.roughness = 0.7
	var couro := Triplanar.de(couro_m)
	_caixa(fixo, Vector3(0.66, 0.08, 0.36), Vector3(0, 0.93, -0.41), couro)
	_caixa(fixo, Vector3(0.66, 0.4, 0.07), Vector3(0, 1.14, -0.62), couro, Vector3(-0.15, 0, 0))
	_caixa(fixo, Vector3(0.72, 0.05, 0.09), Vector3(0, 1.35, -0.65), _mt_madeira_esc, Vector3(-0.15, 0, 0))
	for lado in [-1.0, 1.0]:
		_caixa(fixo, Vector3(0.05, 0.34, 0.5), Vector3(lado * 0.46, 0.79, -0.33), _mt_madeira_esc) # guardas laterais
	# para-lamas das rodas grandes
	for lado in [-1.0, 1.0]:
		_caixa(fixo, Vector3(0.22, 0.04, 0.9), Vector3(lado * 0.64, 1.02, -0.36), _mt_madeira_esc)
		_caixa(fixo, Vector3(0.2, 0.3, 0.04), Vector3(lado * 0.64, 0.88, -0.82), _mt_madeira_esc)
	# volante: coluna e aro (gira com a direção)
	_cil(fixo, 0.025, 0.6, (Vector3(0, 0.62, 0.3) + CARRO_VOLANTE) * 0.5, _mt_ferro_esc, Vector3(-0.52, 0, 0), 8)
	var vol := Node3D.new()
	vol.name = "volante"
	vol.position = CARRO_VOLANTE
	vol.rotation.x = CARRO_VOLANTE_INCL
	corpo.add_child(vol)
	var aro := Node3D.new()
	aro.name = "aro"
	vol.add_child(aro)
	var t := TorusMesh.new()
	t.inner_radius = 0.15
	t.outer_radius = 0.185
	t.rings = 20
	t.ring_segments = 6
	var mi := MeshInstance3D.new()
	mi.mesh = t
	mi.material_override = _mt_madeira_esc
	aro.add_child(mi)
	for i in 2:
		_caixa(aro, Vector3(0.32, 0.02, 0.025), Vector3.ZERO, _mt_ferro_esc, Vector3(0, float(i) * PI / 2, 0))
	# rodas do trator: as da frente pequenas (viram), as de trás grandes
	var rd := Node3D.new()
	rd.name = "rodas"
	g.add_child(rd)
	for lado in [-1.0, 1.0]:
		_roda(rd, Vector3(lado * 0.5, 0.3, 1.0), 0.3, 0.09, 8, nv >= 3, true, rodas)
		_roda(rd, Vector3(lado * 0.62, 0.5, -0.36), 0.5, 0.11, 10, nv >= 3, false, rodas)
	# engate
	_cil(fixo, 0.05, 0.08, CARRO_ENGATE, _mt_ferro_esc, Vector3.ZERO, 10)
	_juntar(fixo)
	# ---- a carreta (articulada no engate) ----
	var car := Node3D.new()
	car.name = "carreta"
	car.position = CARRO_ENGATE
	g.add_child(car)
	var cfix := Node3D.new()
	car.add_child(cfix)
	var lug := _lugares_carreta(nv)
	var fileiras: int = 1 if nv <= 1 else 2
	var comp: float = float(fileiras) * PACK_PASSO.y + 0.12
	var z0 := -CARRETA_LANCA # frente da caçamba
	var zc: float = z0 - comp * 0.5
	for lado in [-1.0, 1.0]: # lança em V até o engate
		var de := Vector3(lado * 0.4, 0.0, z0)
		var meio := (de + Vector3(0, 0, -0.04)) * 0.5
		var lanca := _caixa(cfix, Vector3(0.06, 0.07, de.length()), meio, _mt_madeira_esc)
		lanca.basis = Basis.looking_at(de - Vector3(0, 0, -0.04), Vector3.UP)
	_cil(cfix, 0.045, 0.06, Vector3(0, 0.0, -0.02), _mt_ferro_esc, Vector3.ZERO, 10) # olhal
	_caixa(cfix, Vector3(1.3, 0.07, comp), Vector3(0, 0.08, zc), _mt_madeira) # piso
	for lado in [-1.0, 1.0]:
		_caixa(cfix, Vector3(0.08, 0.12, comp + 0.1), Vector3(lado * 0.6, 0.01, zc), _mt_madeira_esc) # longarinas
		_caixa(cfix, Vector3(0.05, 0.16, comp), Vector3(lado * 0.66, 0.2, zc), _mt_madeira) # guarda baixa
	_caixa(cfix, Vector3(1.3, 0.16, 0.05), Vector3(0, 0.2, z0 - comp), _mt_madeira)
	_cil(cfix, 0.045, 1.5, Vector3(0, -0.07, zc), _mt_ferro_esc, Vector3(0, 0, PI / 2), 8) # eixo
	for lado in [-1.0, 1.0]:
		_caixa(cfix, Vector3(0.24, 0.04, 0.95), Vector3(lado * 0.76, 0.42, zc), _mt_madeira_esc) # para-lamas
	var lugares := []
	for l in lug:
		var c := Vector3((float(l[1]) - 0.5) * PACK_PASSO.x, 0.12 + float(l[2]) * 0.58, z0 - 0.06 - PACK_PASSO.y * 0.5 - float(l[0]) * PACK_PASSO.y)
		_engradado(cfix, c)
		lugares.append(c + Vector3(0, 0.02, 0))
	if nv >= 4: # bandeirinhas nos cantos de cima
		var flamula_m: StandardMaterial3D = _mt_pano.duplicate()
		flamula_m.albedo_color = Color(0.85, 0.2, 0.15)
		var flamula := Triplanar.de(flamula_m)
		for sx in [-1.0, 1.0]:
			for f in fileiras:
				var base := Vector3(sx * 0.62, 1.28, z0 - 0.06 - float(f) * PACK_PASSO.y * 1.0 - (0.0 if f == 0 else 0.55))
				_cil(cfix, 0.012, 0.6, base + Vector3(0, 0.3, 0), _mt_ferro_esc, Vector3.ZERO, 6)
				_caixa(cfix, Vector3(0.01, 0.13, 0.2), base + Vector3(0, 0.52, -0.1), flamula)
	_juntar(cfix)
	for lado in [-1.0, 1.0]:
		_roda(car, Vector3(lado * 0.76, -0.07, zc), 0.45, 0.1, 10, nv >= 3, false, rodas)
	var pk := Node3D.new()
	pk.name = "packs"
	pk.set_meta("lugares", lugares)
	car.add_child(pk)
	g.set_meta("rodas", rodas)
	g.set_meta("carreta_eixo", absf(zc)) # do engate até o eixo da carreta
	_sombra(g)
	return g

# junta as malhas filhas de mesmo material numa só (menos chamadas de desenho no celular). Ronda 2026-12-08: pela
# malhas.gd Junta (os mesmos vértices do SurfaceTool), que lê cada formato de peça da placa uma vez só por abertura do
# jogo; o SurfaceTool.append_from lia de volta cada peça, e cada leitura faz o jogo esperar o desenho
func _juntar(pai: Node3D) -> void:
	var por_mt := {}
	for c in pai.get_children():
		if c is MeshInstance3D and c.visible and c.get_child_count() == 0:
			var mt: Material = c.material_override
			if not por_mt.has(mt):
				var j = Malhas.Junta.new()
				j.normais_pela_base = true # as normais como o SurfaceTool fazia (o rolo de corda do navio é esticado)
				por_mt[mt] = j
			por_mt[mt].append_from(c.mesh, 0, c.transform)
	for c in pai.get_children():
		if c is MeshInstance3D and c.get_child_count() == 0:
			pai.remove_child(c)
			c.free()
	for mt in por_mt:
		var mi := MeshInstance3D.new()
		mi.mesh = por_mt[mt].commit()
		mi.material_override = mt
		pai.add_child(mi)

# ---------- barquinho a remo (2 pessoas): casco curvo de tábuas (feito aqui, seção por seção), amurada, faixas das
# tábuas, bancos, assoalho e o remo de pá que o herói segura sentado (André 2026-11-09) ----------
const BARCO_BANCO := Vector3(0, 0.33, -0.22) # quadril no banco do meio (no "corpo" do barco)
const BARCO_PE := Vector3(0.15, 0.03, 0.32)
const BARCO_L := 1.35 # meio comprimento do casco
const BARCO_W := 0.52 # meia largura no meio (1 m de boca: a pá entra logo fora da amurada)
const BARCO_AFUNDA := -0.1 # o "corpo" do barco em relação à linha d'água (quilha ~25 cm embaixo)
const REMO_PINO := Vector3(0.55, 0.47, 0.14) # tolete (x = cada lado), no "corpo"
const REMO_DENTRO := 0.4 # do tolete ao punho
const REMO_FORA := 1.55 # do tolete à ponta da pá

# tampa invisível no casco, na linha d'água: escreve só a profundidade antes da água (render_priority menor), então a
# água não aparece dentro do barco afundado. Fica um dedo para dentro do casco (senão abria um buraco na água de fora).
var _mt_seco: ShaderMaterial
func _tampa_seca(corpo: Node3D) -> void:
	if _mt_seco == null:
		var sh := Shader.new()
		sh.code = "shader_type spatial;\nrender_mode unshaded, depth_draw_always, cull_disabled, shadows_disabled;\nvoid fragment() { ALBEDO = vec3(0.0); ALPHA = 0.0; }\n"
		_mt_seco = ShaderMaterial.new()
		_mt_seco.shader = sh
		_mt_seco.render_priority = -2
	# 2026-11-13 (André: "às vezes a textura da água tá sobrepondo o fundo do barco quando eu tô remando"): com 3 cm a
	# popa afundava a tampa quando a proa sobe na remada e o casco deita na curva (até ~10 cm). Agora 14 cm acima da
	# água, ainda bem abaixo da amurada (30 cm) e do banco.
	var yw := -BARCO_AFUNDA + 0.14
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := 24
	var meio: Array = [] # [z, meia largura] onde o casco corta a altura yw
	for i in n + 1:
		var z: float = -BARCO_L + 2.0 * BARCO_L * float(i) / float(n)
		var sc: Array = _barco_secao(z)
		var k: float = (yw - float(sc[2])) / maxf(0.001, float(sc[1]) - float(sc[2]))
		if k <= 0.0:
			continue
		var w: float = float(sc[0]) * sin(acos(clampf(1.0 - k, -1.0, 1.0))) - 0.015
		if w > 0.0:
			meio.append([z, w])
	for i in meio.size() - 1:
		var a: Array = meio[i]
		var b: Array = meio[i + 1]
		for v in [Vector3(-a[1], yw, a[0]), Vector3(a[1], yw, a[0]), Vector3(b[1], yw, b[0]), Vector3(-a[1], yw, a[0]), Vector3(b[1], yw, b[0]), Vector3(-b[1], yw, b[0])]:
			st.add_vertex(v)
	var mi := MeshInstance3D.new()
	mi.name = "seco"
	mi.mesh = st.commit()
	mi.material_override = _mt_seco
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	corpo.add_child(mi)
func _barco_secao(z: float) -> Array: # [meia largura, altura da amurada, altura da quilha]
	var u: float = clampf(absf(z) / BARCO_L, 0.0, 1.0)
	var w: float = BARCO_W * pow(maxf(0.0, 1.0 - pow(u, 2.2)), 0.6)
	return [maxf(w, 0.008), 0.4 + 0.16 * u * u, -0.14 + 0.36 * pow(u, 4.0)]

func _barco_ponto(z: float, t: float, fora := 0.0) -> Vector3: # t: -1 (amurada esq) .. 0 (quilha) .. 1 (amurada dir)
	var sc: Array = _barco_secao(z)
	var f: float = t * PI * 0.5
	var p := Vector3(float(sc[0]) * sin(f), float(sc[2]) + (float(sc[1]) - float(sc[2])) * (1.0 - cos(f)), z)
	if fora != 0.0: # um pouco para fora da superfície (as faixas das tábuas)
		p += Vector3(sin(f), -cos(f), 0).normalized() * fora
	return p

func _malha_casco(t0: float, t1: float, fora: float, nt: int, nz: int, mt: Material) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for iz in nz:
		var za: float = -BARCO_L + 2.0 * BARCO_L * float(iz) / float(nz)
		var zb: float = -BARCO_L + 2.0 * BARCO_L * float(iz + 1) / float(nz)
		for it in nt:
			var ta: float = lerpf(t0, t1, float(it) / float(nt))
			var tb: float = lerpf(t0, t1, float(it + 1) / float(nt))
			var a := _barco_ponto(za, ta, fora)
			var b := _barco_ponto(za, tb, fora)
			var c := _barco_ponto(zb, tb, fora)
			var d := _barco_ponto(zb, ta, fora)
			for v in [a, c, b, a, d, c]:
				st.add_vertex(v)
	st.generate_normals()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = mt
	return mi

func modelo_barquinho() -> Node3D:
	var g := Node3D.new()
	var corpo := Node3D.new()
	corpo.name = "corpo"
	# 2026-11-09 (André: "parece que o barco tá voando na água"): o casco fica afundado ~25 cm (antes a quilha mal
	# encostava). A água de dentro some com a tampa invisível "seco" na linha d'água (_tampa_seca).
	corpo.position.y = BARCO_AFUNDA
	g.add_child(corpo)
	var casco_m: StandardMaterial3D = _mt_madeira_molde.duplicate()
	casco_m.cull_mode = BaseMaterial3D.CULL_DISABLED # o mesmo casco por fora e por dentro
	casco_m.uv1_scale = Vector3(0.9, 0.9, 2.6) # veio ao longo das tábuas
	var casco_mt := Triplanar.de(casco_m)
	corpo.add_child(_malha_casco(-1.0, 1.0, 0.0, 12, 22, casco_mt))
	# faixas das tábuas (mais escuras, um dedo para fora) e a amurada grossa no alto
	var faixa_m: StandardMaterial3D = _mt_madeira_esc_molde.duplicate()
	faixa_m.cull_mode = BaseMaterial3D.CULL_DISABLED
	var faixa_mt := Triplanar.de(faixa_m)
	for lado in [-1.0, 1.0]:
		for t in [0.42, 0.72]:
			corpo.add_child(_malha_casco(lado * t, lado * (t + 0.035), 0.006, 1, 22, faixa_mt))
		corpo.add_child(_malha_casco(lado * 0.965, lado * 1.0, 0.018, 1, 22, faixa_mt))
	# amurada: tábua deitada em cima da borda, de ponta a ponta
	var n := 14
	for i in n:
		var za: float = -BARCO_L * 0.92 + 2.0 * BARCO_L * 0.92 * float(i) / float(n)
		var zb: float = -BARCO_L * 0.92 + 2.0 * BARCO_L * 0.92 * float(i + 1) / float(n)
		for lado in [-1.0, 1.0]:
			var a := _barco_ponto(za, lado)
			var b := _barco_ponto(zb, lado)
			var meio := (a + b) * 0.5
			var seg := _caixa(corpo, Vector3(0.07, 0.035, a.distance_to(b) + 0.02), meio + Vector3(0, 0.015, 0), _mt_madeira_esc)
			seg.basis = Basis.looking_at(b - a, Vector3.UP)
	# proa e popa: as pontas de madeira subindo
	_cil(corpo, 0.035, 0.42, Vector3(0, 0.42, BARCO_L - 0.02), _mt_madeira_esc, Vector3(0.25, 0, 0), 8)
	_cil(corpo, 0.035, 0.4, Vector3(0, 0.4, -BARCO_L + 0.02), _mt_madeira_esc, Vector3(-0.25, 0, 0), 8)
	# assoalho, cavernas (costelas) e bancos
	_caixa(corpo, Vector3(0.44, 0.03, 1.6), Vector3(0, -0.05, 0), _mt_madeira_esc)
	for z in [-0.8, -0.4, 0.0, 0.4, 0.8]:
		var sc: Array = _barco_secao(z)
		_caixa(corpo, Vector3(float(sc[0]) * 1.05, 0.04, 0.05), Vector3(0, -0.02, z), _mt_madeira_esc)
	for z in [BARCO_BANCO.z, 0.62, -0.95]:
		var sc2: Array = _barco_secao(z)
		_caixa(corpo, Vector3(float(sc2[0]) * 2.0 - 0.05, 0.05, 0.26), Vector3(0, 0.22, z), _mt_madeira)
	# 2026-11-09 (André: "a remada não tá legal"): no lugar do remo de pá de canoa (trocava de lado por cima da proa a
	# cada remada), dois remos de verdade nos toletes da amurada, remando de frente (empurrando, como os pescadores):
	# as duas pás entram juntas, empurram a água para trás e voltam por cima, deitadas. transporte.gd _remar move.
	for lado in [-1.0, 1.0]:
		var pino := Vector3(lado * REMO_PINO.x, REMO_PINO.y, REMO_PINO.z)
		_cil(corpo, 0.016, 0.12, pino + Vector3(0, -0.02, 0.035), _mt_ferro, Vector3.ZERO, 6) # tolete (dois pinos)
		_cil(corpo, 0.016, 0.12, pino + Vector3(0, -0.02, -0.035), _mt_ferro, Vector3.ZERO, 6)
		_caixa(corpo, Vector3(0.09, 0.04, 0.16), pino + Vector3(0, -0.07, 0), _mt_madeira_esc) # calço do tolete
		var remo := Node3D.new()
		remo.name = "remo_d" if lado > 0 else "remo_e"
		remo.position = pino
		corpo.add_child(remo)
		# o remo deitado no eixo local +X (para fora), origem no tolete: punho para dentro, pá para fora
		var ext := REMO_FORA + 0.08
		_cil(remo, 0.022, REMO_DENTRO + ext, Vector3((ext - REMO_DENTRO) * 0.5 * lado, 0, 0), _mt_madeira_esc, Vector3(0, 0, PI / 2), 8)
		_cil(remo, 0.026, 0.14, Vector3(-(REMO_DENTRO - 0.02) * lado, 0, 0), _mt_corda, Vector3(0, 0, PI / 2), 8) # punho
		_cil(remo, 0.03, 0.05, Vector3(0.0, 0, 0), _mt_corda, Vector3(0, 0, PI / 2), 8) # couro onde roça no tolete
		var pa := _caixa(remo, Vector3(0.46, 0.022, 0.15), Vector3((REMO_FORA - 0.12) * lado, 0, 0), _mt_madeira)
		pa.name = "pa"
	_tampa_seca(corpo)
	_sombra(g)
	return g

# ---------- navio mercante (André 2026-11-21: "eu queria que ele ficasse próximo disso aí"): escuna de dois mastros,
# modelo nosso no estilo das fotos de referência. Casco curvo de tábuas feito aqui (seção por seção, como o barquinho),
# faixa de tábuas pintadas de azul embaixo da borda, amurada com balaústres e corrimão, convés de tábuas, gurupés com
# bujarrona, duas velas latinas de carangueja (retangulares com a ponta de cima inclinada, verga em cima e retranca
# embaixo) de lona clara com costuras, cordame, leme de roda na popa, enfeites dourados na proa (volutas e o medalhão da
# rosa dos ventos) e o lampião da popa. Os packs do porão aparecem empilhados no convés entre os mastros.
# Medidas no "corpo": a água fica em y = NAV_AGUA (o nó fica 0,25 m abaixo do nível, como antes); proa em +z.
const NAV_L := 6.4 # meio comprimento (proa em +L, espelho de popa em -L)
const NAV_W := 1.8 # meia boca no meio
const NAV_AGUA := 0.25 # linha d'água no "corpo"
const NAV_CONVES := 1.15 # o piso do convés no "corpo"
const NAV_MASTRO_F := 2.8 # z do mastro de vante
const NAV_MASTRO_R := -1.0 # z do mastro grande
const NAV_LEME := Vector3(0, 0, -4.6) # roda do leme (o herói pilota atrás dela)
var _mt_azul: StandardMaterial3D
var _mt_ouro: StandardMaterial3D
var _mt_cabo: StandardMaterial3D
var _mt_vela: StandardMaterial3D
var _mt_conves: StandardMaterial3D
var _mt_tabua: StandardMaterial3D
var _mt_tabua_esc: StandardMaterial3D
var _mt_vidro: StandardMaterial3D
var _mt_marinho: StandardMaterial3D
var _mt_mastro: StandardMaterial3D

func _materiais_navio() -> void:
	if _mt_azul != null:
		return
	# tábuas do casco e do convés: o veio da madeira (o mesmo das casas) cortado em tábuas de 22 cm, cada uma com o seu
	# tom, a junta escura entre elas e uma emenda de topo em lugar diferente (feito uma vez aqui, 256 x 128)
	var src: Image = (_mt_madeira_molde.albedo_texture as ImageTexture).get_image()
	if src.is_compressed():
		src.decompress()
	var W := 256
	var H := 128
	var tab := Image.create(W, H, false, Image.FORMAT_RGB8)
	var rnd := RandomNumberGenerator.new()
	rnd.seed = 23
	var sw := src.get_width()
	var sh := src.get_height()
	for k in 4:
		var tom: float = rnd.randf_range(0.82, 1.08)
		var off: int = rnd.randi_range(0, sw - 1)
		var emenda: int = rnd.randi_range(20, W - 20)
		for y in 32:
			var sy: int = clampi(int(float(y) / 32.0 * float(sh - 1)), 0, sh - 1)
			for x in W:
				var c := src.get_pixel((x * 4 + off) % sw, sy)
				var f: float = tom
				if y < 1 or y > 30:
					f *= 0.45
				if x == emenda:
					f *= 0.5
				tab.set_pixel(x, k * 32 + y, Color(c.r * f, c.g * f, c.b * f))
	tab.generate_mipmaps()
	var tex_tab := ImageTexture.create_from_image(tab)
	_mt_tabua = StandardMaterial3D.new()
	_mt_tabua.albedo_texture = tex_tab
	_mt_tabua.roughness = 0.85
	_mt_tabua.cull_mode = BaseMaterial3D.CULL_DISABLED
	_mt_tabua_esc = _mt_tabua.duplicate()
	_mt_tabua_esc.albedo_color = Color(0.56, 0.42, 0.33)
	_mt_conves = _mt_tabua.duplicate()
	_mt_conves.albedo_color = Color(1.0, 0.93, 0.82)
	# tábuas pintadas de azul: a tinta gasta deixa o veio aparecer
	var az := Image.create(W, H, false, Image.FORMAT_RGB8)
	for y in H:
		for x in W:
			var c := tab.get_pixel(x, y)
			var l: float = clampf(c.r * 0.3 + c.g * 0.59 + c.b * 0.11, 0.0, 1.0)
			var v: float = 0.5 + l * 0.75
			az.set_pixel(x, y, Color(0.4 * v, 0.6 * v, 0.7 * v))
	az.generate_mipmaps()
	_mt_azul = _mt_tabua.duplicate()
	_mt_azul.albedo_texture = ImageTexture.create_from_image(az)
	_mt_azul.roughness = 0.75
	_mt_ouro = StandardMaterial3D.new()
	_mt_ouro.albedo_color = Color(0.93, 0.68, 0.24)
	_mt_ouro.metallic = 0.9
	_mt_ouro.roughness = 0.32
	_mt_marinho = StandardMaterial3D.new()
	_mt_marinho.albedo_color = Color(0.1, 0.17, 0.3)
	_mt_marinho.roughness = 0.5
	_mt_cabo = StandardMaterial3D.new()
	_mt_cabo.albedo_color = Color(0.16, 0.13, 0.1)
	_mt_cabo.roughness = 0.9
	_mt_vidro = StandardMaterial3D.new()
	# André 2026-11-21 ("tira essa luz traseira"): as janelas da popa são vidro escuro, sem luz
	_mt_vidro.albedo_color = Color(0.1, 0.14, 0.18)
	_mt_vidro.metallic = 0.3
	_mt_vidro.roughness = 0.15
	_mt_mastro = StandardMaterial3D.new() # mastros e paus lisos (o veio triplanar listrava os cilindros)
	_mt_mastro.albedo_color = Color(0.4, 0.27, 0.17)
	_mt_mastro.roughness = 0.75
	# lona da vela: a trama do pano mais as costuras dos panos (faixas paralelas à valuma) e o reforço da borda
	var n := 128
	var img := Image.create(n, n, false, Image.FORMAT_RGB8)
	rnd.seed = 91
	for y in n:
		var fio: float = rnd.randf_range(-0.025, 0.025)
		for x in n:
			var cima: bool = ((x / 2) + (y / 2)) % 2 == 0
			var v: float = 0.95 + fio + rnd.randf_range(-0.025, 0.025) - (0.03 if cima else 0.0)
			var tp: float = fmod(float(y) * VELA_PANOS / float(n), 1.0) # posição dentro do pano (0 e 1 = costuras)
			var costura: float = 1.0 - 0.22 * clampf(1.0 - absf(tp * float(n) / VELA_PANOS - 1.0) / 1.2, 0.0, 1.0)
			costura *= 0.74 + 0.26 * pow(sin(PI * tp), 0.6) # cada pano estufado: claro no meio, escuro junto da costura
			var borda: float = 0.86 if x < 2 or x > n - 3 or y < 2 or y > n - 3 else 1.0
			v *= costura * borda
			img.set_pixel(x, y, Color(0.74 * v, 0.68 * v, 0.55 * v))
	img.generate_mipmaps()
	_mt_vela = StandardMaterial3D.new()
	_mt_vela.albedo_texture = ImageTexture.create_from_image(img)
	_mt_vela.roughness = 0.95
	_mt_vela.cull_mode = BaseMaterial3D.CULL_DISABLED

# seção do casco em z: [meia largura, altura da borda, altura da quilha]
func _nav_secao(z: float) -> Array:
	var u: float = clampf(z / NAV_L, -1.0, 1.0)
	var w: float
	if u >= 0.0: # proa fina
		w = NAV_W * pow(maxf(0.0, 1.0 - pow(u, 2.1)), 0.55)
	else: # popa cheia, fecha no espelho
		w = NAV_W * (1.0 - 0.4 * pow(-u, 2.4))
	var borda: float = NAV_CONVES + 0.34 + 0.42 * pow(maxf(u, 0.0), 2.0) + 0.16 * pow(maxf(-u, 0.0), 2.0)
	var quilha: float = -0.8 + 1.15 * pow(maxf(u, 0.0), 3.0) + 0.6 * pow(maxf(-u, 0.0), 3.0)
	return [maxf(w, 0.01), borda, quilha]

func _nav_ponto(z: float, t: float, fora := 0.0) -> Vector3: # t: -1 (borda esq) .. 0 (quilha) .. 1 (borda dir)
	var sc: Array = _nav_secao(z)
	var f: float = t * PI * 0.5
	var s: float = sin(f)
	var p := Vector3(float(sc[0]) * signf(s) * pow(absf(s), 0.7), float(sc[2]) + (float(sc[1]) - float(sc[2])) * (1.0 - cos(f)), z)
	if fora != 0.0:
		p += Vector3(signf(s), -cos(f) * 0.6, 0).normalized() * fora
	return p

# a prancha de embarque (escondida; aparece com o navio atracado daquele lado): do convés, no vão da escada, até o cais
# (NAV_PRANCHA: x de dentro, x da ponta no cais e o y do tablado no "corpo": shared/dados.js ATRACA, cais y1 0,6)
const NAV_PRANCHA := Vector3(1.35, 2.95, 0.6 - (-0.05 - NAV_AGUA))
func _prancha_navio(lado: float) -> Node3D:
	var g := Node3D.new()
	g.name = "prancha_%d" % int(lado)
	g.visible = false
	var zm: float = (NAV_VAO.x + NAV_VAO.y) * 0.5
	var a := Vector3(lado * NAV_PRANCHA.x, NAV_CONVES + 0.05, zm)
	var b := Vector3(lado * NAV_PRANCHA.y, NAV_PRANCHA.z + 0.05, zm)
	var tab := _caixa(g, Vector3(0.7, 0.06, a.distance_to(b)), (a + b) * 0.5, _mt_madeira)
	tab.basis = Basis.looking_at(b - a, Vector3.UP)
	for k in 5: # as ripas de pisar
		var p := a.lerp(b, 0.12 + 0.19 * float(k)) + Vector3(0, 0.04, 0)
		var r := _caixa(g, Vector3(0.66, 0.03, 0.05), p, _mt_madeira_esc)
		r.basis = tab.basis
	for dz in [-0.33, 0.33]: # as duas cordas de segurar, dos batentes até dois paus no cais
		var pc := Vector3(b.x, NAV_PRANCHA.z, zm + dz)
		_caixa(g, Vector3(0.07, 0.9, 0.07), pc + Vector3(0, 0.45, 0), _mt_madeira_esc)
		_pau(g, Vector3(lado * absf(_nav_ponto(zm + dz, lado).x), float(_nav_secao(zm + dz)[1]) + 0.48, zm + dz), pc + Vector3(0, 0.85, 0), 0.018, 0.018, _mt_corda, 4)
	return g

# meia largura do convés (por dentro do casco) na altura y
func _nav_largura(z: float, y: float) -> float:
	var sc: Array = _nav_secao(z)
	var k: float = clampf((y - float(sc[2])) / maxf(0.001, float(sc[1]) - float(sc[2])), 0.0, 1.0)
	return float(sc[0]) * pow(sin(acos(1.0 - k)), 0.7)

# vao: a amurada abre no vão das escadas dos lados (André 2026-11-30: "abrir a cerquinha onde tem a escada"): nas fatias
# de NAV_VAO o costado para na altura do convés (t = NAV_VAO_T)
const NAV_VAO := Vector2(-2.4, -1.6) # z do vão (shared/dados.js VEICULOS.navio.solido.escada ± 0,4)
const NAV_VAO_T := 0.9 # o t do costado na altura do convés, no vão
func _nav_malha(t0: float, t1: float, fora: float, nt: int, nz: int, mt: Material, vao := false) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for iz in nz:
		var za: float = -NAV_L + 2.0 * NAV_L * float(iz) / float(nz)
		var zb: float = -NAV_L + 2.0 * NAV_L * float(iz + 1) / float(nz)
		var corta: bool = vao and za >= NAV_VAO.x - 0.01 and zb <= NAV_VAO.y + 0.01
		for it in nt:
			var ta: float = lerpf(t0, t1, float(it) / float(nt))
			var tb: float = lerpf(t0, t1, float(it + 1) / float(nt))
			if corta:
				if minf(absf(ta), absf(tb)) >= NAV_VAO_T:
					continue
				ta = signf(ta) * minf(absf(ta), NAV_VAO_T)
				tb = signf(tb) * minf(absf(tb), NAV_VAO_T)
			var a := _nav_ponto(za, ta, fora)
			var b := _nav_ponto(za, tb, fora)
			var c := _nav_ponto(zb, tb, fora)
			var d := _nav_ponto(zb, ta, fora)
			var uv := {a: Vector2(za / 4.0, ta * 2.6), b: Vector2(za / 4.0, tb * 2.6), c: Vector2(zb / 4.0, tb * 2.6), d: Vector2(zb / 4.0, ta * 2.6)}
			for v in [a, c, b, a, d, c]:
				st.set_uv(uv[v])
				st.add_vertex(v)
	st.generate_normals()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = mt
	return mi

# um pau (mastro, verga, cabo) de a até b, mais fino em b
func _pau(pai: Node3D, a: Vector3, b: Vector3, r0: float, r1: float, mt: Material, lados := 8) -> MeshInstance3D:
	var c := CylinderMesh.new()
	c.bottom_radius = r0
	c.top_radius = r1
	c.height = a.distance_to(b)
	c.radial_segments = lados
	c.rings = 1
	var mi := MeshInstance3D.new()
	mi.mesh = c
	mi.material_override = mt
	var y := (b - a).normalized()
	var x := y.cross(Vector3.FORWARD if absf(y.dot(Vector3.FORWARD)) < 0.9 else Vector3.RIGHT).normalized()
	mi.transform = Transform3D(Basis(x, y, x.cross(y)), (a + b) * 0.5)
	pai.add_child(mi)
	return mi

# vela de pano: quadrilátero A (punho da amura, embaixo no mastro), B (boca, em cima no mastro), C (pique), D (punho
# da escota), com barriga (o vento enche o pano para o lado "lado"). André 2026-11-21 ("a vela tá muito reta, não parece
# uma vela... efeito de tecido, sem deixar pesado"): a barriga é funda e fica mais perto do mastro (como pano cheio de
# vento: de um lado a curva para fora, do outro para dentro), a valuma e a esteira fazem curva para fora, e cada pano
# entre duas costuras estufa um pouco (as faixas de luz e sombra da referência). Malha só (14 x 24): continua leve.
const VELA_PANOS := 7.0 # quantos panos (faixas entre costuras) de baixo até em cima
func _vela_pano(pai: Node3D, A: Vector3, B: Vector3, C: Vector3, D: Vector3, barriga: float, lado: Vector3) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var nu := 14
	var nv := 24
	var pts := []
	# para onde a valuma (D->C) e a esteira (A->D) fazem curva para fora, no plano da vela
	var meio: Vector3 = (A + B + C + D) * 0.25
	var fora_val: Vector3 = (D.lerp(C, 0.5) - meio)
	fora_val = (fora_val - lado * fora_val.dot(lado)).normalized()
	var fora_est: Vector3 = (A.lerp(D, 0.5) - meio)
	fora_est = (fora_est - lado * fora_est.dot(lado)).normalized()
	var comp_val: float = D.distance_to(C)
	var comp_est: float = A.distance_to(D)
	for i in nu + 1:
		var u: float = float(i) / float(nu) # do mastro (0) para a valuma (1)
		var lin := []
		for j in nv + 1:
			var v: float = float(j) / float(nv) # de baixo (0) para cima (1)
			var p: Vector3 = (A.lerp(D, u)).lerp(B.lerp(C, u), v)
			# valuma e esteira em arco (pano solto que o vento enche)
			p += fora_val * comp_val * 0.07 * sin(PI * v) * pow(u, 3.0)
			p += fora_est * comp_est * 0.05 * sin(PI * u) * pow(1.0 - v, 4.0)
			# barriga: funda, com o ponto mais fundo a ~40% do mastro, e menor perto da carangueja e da retranca
			var perfil: float = sin(PI * pow(u, 0.75))
			var alto: float = pow(sin(PI * clampf(v * 0.92 + 0.04, 0.0, 1.0)), 0.7)
			var b: float = barriga * perfil * alto
			# cada pano estufa entre as costuras (faixas na diagonal, paralelas à retranca)
			var pano: float = absf(sin(PI * v * VELA_PANOS))
			b += barriga * 0.12 * pano * perfil
			p += lado * b
			lin.append(p)
		pts.append(lin)
	for i in nu:
		for j in nv:
			var q := [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]
			for e in q:
				st.set_uv(Vector2(float(e[0]) / float(nu), 1.0 - float(e[1]) / float(nv)))
				st.add_vertex(pts[e[0]][e[1]])
	st.generate_normals()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = _mt_vela
	pai.add_child(mi)
	return mi

# mastro com a vela de carangueja: z do mastro, altura da boca, do pique e do topo, comprimento da retranca. A vela, a
# retranca e a carangueja giram juntas um pouco para o lado (o vento enche de lado, como no mar de verdade).
func _mastro_vela(corpo: Node3D, zm: float, boca: float, pique: float, topo: float, retranca: float, giro: float) -> void:
	var D := NAV_CONVES
	_pau(corpo, Vector3(0, D - 0.4, zm), Vector3(0, D + boca + 0.4, zm), 0.15, 0.11, _mt_mastro, 12)
	_pau(corpo, Vector3(0, D + boca + 0.2, zm), Vector3(0, D + topo, zm), 0.08, 0.05, _mt_mastro, 10) # mastaréu
	_caixa(corpo, Vector3(0.36, 0.3, 0.36), Vector3(0, D + boca + 0.3, zm), _mt_madeira) # pega do mastaréu
	_caixa(corpo, Vector3(1.6, 0.07, 0.12), Vector3(0, D + boca + 0.05, zm), _mt_mastro) # vaus (onde as enxárcias abrem)
	_cil(corpo, 0.07, 0.12, Vector3(0, D + topo + 0.04, zm), _mt_ouro, Vector3.ZERO, 10) # pomo dourado no topo
	_cil(corpo, 0.22, 0.25, Vector3(0, D + 0.12, zm), _mt_mastro, Vector3.ZERO, 12) # calço no convés
	var rig := Node3D.new()
	rig.position = Vector3(0, 0, zm)
	rig.rotation.y = giro
	corpo.add_child(rig)
	var r := 0.16
	var A := Vector3(0, D + 2.05, -r)
	var B := Vector3(0, D + boca, -r)
	var C := Vector3(0, D + pique, -retranca * 0.6) # carangueja bem em pé (como na referência: vela quase triângulo)
	# a retranca sobe para trás (André 2026-11-21: "a nossa tá reta, mas ela é inclinada pra cima"), ~20°
	var sobe: float = 0.36 # metros que sobe por metro de retranca
	var Dc := Vector3(0, D + 2.15 + retranca * sobe, -retranca)
	_pau(rig, Vector3(0, D + 2.0, -0.12), Vector3(0, D + 2.0 + (retranca + 0.3) * sobe, -retranca - 0.3), 0.075, 0.06, _mt_mastro) # retranca
	_pau(rig, Vector3(0, D + boca - 0.05, -0.12), C + (C - B).normalized() * 0.3, 0.065, 0.045, _mt_mastro) # carangueja
	_vela_pano(rig, A, B, C, Dc, 0.2 * retranca + 0.35, Vector3(signf(giro), 0, 0) * -1.0)
	# argolas da vela no mastro e as amarras no pau de cima e de baixo (os pontinhos escuros da referência)
	for i in 7:
		var y: float = lerpf(D + 2.25, D + boca - 0.15, float(i) / 6.0)
		_cil(rig, 0.18, 0.05, Vector3(0, y, 0), _mt_cabo, Vector3.ZERO, 10)
	for i in 6:
		var u: float = (float(i) + 0.5) / 6.0
		_caixa(rig, Vector3(0.1, 0.1, 0.06), B.lerp(C, u) + Vector3(0, 0.05, 0), _mt_cabo)
		_caixa(rig, Vector3(0.11, 0.1, 0.06), A.lerp(Dc, u) + Vector3(0, -0.03, 0), _mt_cabo)
	# adriças: do topo do mastro até a carangueja; escota: da ponta da retranca até o convés
	_pau(rig, Vector3(0, D + topo - 0.3, 0.05), B.lerp(C, 0.45) + Vector3(0, 0.05, 0), 0.012, 0.012, _mt_cabo, 4)
	_pau(rig, Vector3(0, D + topo - 0.6, 0.05), B.lerp(C, 0.85) + Vector3(0, 0.05, 0), 0.012, 0.012, _mt_cabo, 4)
	_pau(rig, Dc + Vector3(0, -0.05, -0.1), Vector3(0, D + 0.05, -retranca + 0.4), 0.014, 0.014, _mt_cabo, 4)
	_juntar(rig)

# os 16 lugares do porão (4 colunas x 4 fileiras), em volta do meio da área de carga; o 1º na frente, à esquerda
func _lugares_porao() -> Array:
	var l := []
	for fila in 4:
		for col in 4:
			l.append(Vector3((float(col) - 1.5) * 0.64, 0.0, (1.5 - float(fila)) * 0.64))
	return l

func modelo_navio() -> Node3D:
	_materiais_navio()
	var g := Node3D.new()
	var corpo := Node3D.new()
	corpo.name = "corpo"
	g.add_child(corpo)
	var D := NAV_CONVES
	var casco_mt: StandardMaterial3D = _mt_tabua_esc # fundo escuro; obras mortas (em cima) na madeira mais clara
	var obras_mt: StandardMaterial3D = _mt_tabua
	var esc_m: StandardMaterial3D = _mt_madeira_esc_molde.duplicate()
	esc_m.cull_mode = BaseMaterial3D.CULL_DISABLED
	esc_m.albedo_color = Color(0.42, 0.31, 0.23)
	var esc_dup := Triplanar.de(esc_m)
	# casco: fundo escuro, tábuas claras, a faixa azul, cintas escuras e a borda
	corpo.add_child(_nav_malha(-0.74, 0.74, 0.0, 12, 32, casco_mt))
	for lado in [-1.0, 1.0]:
		corpo.add_child(_nav_malha(lado * 0.74, lado * 0.8, 0.0, 1, 32, obras_mt))
		corpo.add_child(_nav_malha(lado * 0.8, lado * 0.93, 0.0, 2, 32, _mt_azul, true))
		corpo.add_child(_nav_malha(lado * 0.93, lado * 1.0, 0.0, 1, 32, obras_mt, true))
		corpo.add_child(_nav_malha(lado * 0.775, lado * 0.805, 0.03, 1, 32, esc_dup)) # cinta de baixo
		corpo.add_child(_nav_malha(lado * 0.925, lado * 0.95, 0.03, 1, 32, esc_dup, true)) # cinta de cima
		corpo.add_child(_nav_malha(lado * 0.86, lado * 1.0, -0.035, 2, 32, _mt_tabua, true)) # forro da amurada, por dentro
	# espelho de popa: fecha o casco atrás, com a faixa dourada e duas janelinhas acesas
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var ze := -NAV_L
	var centro := Vector3(0, (float(_nav_secao(ze)[1]) + float(_nav_secao(ze)[2])) * 0.5, ze)
	var nt := 16
	for i in nt:
		var a := _nav_ponto(ze, -1.0 + 2.0 * float(i) / float(nt))
		var b := _nav_ponto(ze, -1.0 + 2.0 * float(i + 1) / float(nt))
		for v in [centro, a, b]:
			st.add_vertex(v)
	var topo_e: float = float(_nav_secao(ze)[1])
	var w_e: float = float(_nav_secao(ze)[0])
	for v in [Vector3(-w_e, topo_e, ze), Vector3(w_e, topo_e, ze), centro]:
		st.add_vertex(v)
	st.generate_normals()
	var esp := MeshInstance3D.new()
	esp.mesh = st.commit()
	esp.material_override = esc_dup
	corpo.add_child(esp)
	_caixa(corpo, Vector3(w_e * 2.0 + 0.1, 0.09, 0.08), Vector3(0, topo_e - 0.05, ze - 0.03), _mt_ouro)
	_caixa(corpo, Vector3(w_e * 1.7, 0.06, 0.06), Vector3(0, topo_e - 0.55, ze - 0.03), _mt_ouro)
	for lx in [-0.5, 0.5]:
		_caixa(corpo, Vector3(0.34, 0.26, 0.05), Vector3(lx, topo_e - 0.3, ze - 0.03), _mt_vidro)
		_caixa(corpo, Vector3(0.42, 0.05, 0.07), Vector3(lx, topo_e - 0.15, ze - 0.04), _mt_ouro)
		_caixa(corpo, Vector3(0.42, 0.05, 0.07), Vector3(lx, topo_e - 0.45, ze - 0.04), _mt_ouro)
	# convés: tábuas ao longo do navio (fatias em z com a largura de dentro do casco)
	var sd := SurfaceTool.new()
	sd.begin(Mesh.PRIMITIVE_TRIANGLES)
	var nz := 30
	for i in nz:
		var za: float = -NAV_L + 0.06 + (2.0 * NAV_L - 0.5) * float(i) / float(nz)
		var zb: float = -NAV_L + 0.06 + (2.0 * NAV_L - 0.5) * float(i + 1) / float(nz)
		var wa: float = _nav_largura(za, D) - 0.02
		var wb: float = _nav_largura(zb, D) - 0.02
		for v in [Vector3(-wa, D, za), Vector3(wb, D, zb), Vector3(-wb, D, zb), Vector3(-wa, D, za), Vector3(wa, D, za), Vector3(wb, D, zb)]:
			sd.set_normal(Vector3.UP)
			sd.set_uv(Vector2(v.z / 4.0, v.x / 0.88))
			sd.add_vertex(v)
	var conv := MeshInstance3D.new()
	conv.mesh = sd.commit()
	conv.material_override = _mt_conves
	corpo.add_child(conv)
	# amurada: balaústres e o corrimão em cima da borda, de ponta a ponta; trincaniz (tábua por dentro, no pé)
	var nb := 18
	for lado in [-1.0, 1.0]:
		for i in nb:
			var za: float = -NAV_L + 0.15 + (2.0 * NAV_L - 0.75) * float(i) / float(nb)
			var zb: float = -NAV_L + 0.15 + (2.0 * NAV_L - 0.75) * float(i + 1) / float(nb)
			if zb > NAV_VAO.x and za < NAV_VAO.y: # o vão da escada: aberto (os batentes vêm depois)
				if za < NAV_VAO.x - 0.05:
					_caixa(corpo, Vector3(0.07, 0.5, 0.07), _nav_ponto(za, lado) + Vector3(-lado * 0.04, 0.24, 0), _mt_madeira_esc)
				continue
			var a := _nav_ponto(za, lado) + Vector3(-lado * 0.04, 0.48, 0)
			var b := _nav_ponto(zb, lado) + Vector3(-lado * 0.04, 0.48, 0)
			var seg := _caixa(corpo, Vector3(0.1, 0.06, a.distance_to(b) + 0.03), (a + b) * 0.5, _mt_madeira_esc)
			seg.basis = Basis.looking_at(b - a, Vector3.UP)
			var pe := _nav_ponto(za, lado) + Vector3(-lado * 0.04, 0, 0)
			_caixa(corpo, Vector3(0.07, 0.5, 0.07), pe + Vector3(0, 0.24, 0), _mt_madeira_esc)
			var tb := _nav_ponto(za, lado) + Vector3(-lado * 0.05, 0.02, 0) # capa da borda
			var tb2 := _nav_ponto(zb, lado) + Vector3(-lado * 0.05, 0.02, 0)
			var cap := _caixa(corpo, Vector3(0.14, 0.04, tb.distance_to(tb2) + 0.03), (tb + tb2) * 0.5, _mt_madeira)
			cap.basis = Basis.looking_at(tb2 - tb, Vector3.UP)
		# o vão das escadas (André 2026-11-30): o corrimão e a borda acabam em dois batentes grossos com pomo dourado; a
		# soleira cobre o corte do costado; o corrimão chega até os batentes
		for zv in [NAV_VAO.x, NAV_VAO.y]:
			var pv := _nav_ponto(zv, lado) + Vector3(-lado * 0.06, 0, 0)
			_caixa(corpo, Vector3(0.13, pv.y + 0.55 - D, 0.13), Vector3(pv.x, (D + pv.y + 0.55) * 0.5, zv), _mt_madeira_esc)
			_cil(corpo, 0.07, 0.06, Vector3(pv.x, pv.y + 0.58, zv), _mt_ouro, Vector3.ZERO, 10)
			var zf: float = zv + (-0.35 if zv < -2.0 else 0.35) # o corrimão do batente até o balaústre de fora do vão
			var pa := Vector3(pv.x, pv.y + 0.48, zv)
			var pb := _nav_ponto(zf, lado) + Vector3(-lado * 0.04, 0.48, 0)
			var cr := _caixa(corpo, Vector3(0.1, 0.06, pa.distance_to(pb) + 0.03), (pa + pb) * 0.5, _mt_madeira_esc)
			cr.basis = Basis.looking_at(pb - pa, Vector3.UP)
			var ka := _nav_ponto(zv, lado) + Vector3(-lado * 0.05, 0.02, 0)
			var kb := _nav_ponto(zf, lado) + Vector3(-lado * 0.05, 0.02, 0)
			var kc := _caixa(corpo, Vector3(0.14, 0.04, ka.distance_to(kb) + 0.03), (ka + kb) * 0.5, _mt_madeira)
			kc.basis = Basis.looking_at(kb - ka, Vector3.UP)
		var zm: float = (NAV_VAO.x + NAV_VAO.y) * 0.5
		var wd: float = _nav_largura(zm, D)
		var wf: float = absf(_nav_ponto(zm, NAV_VAO_T).x) + 0.06
		_caixa(corpo, Vector3(wf - wd + 0.12, 0.06, NAV_VAO.y - NAV_VAO.x + 0.04), Vector3(lado * (wd + wf) * 0.5, D + 0.02, zm), _mt_madeira) # soleira
	# proa: roda de proa, gurupé com a bujarrona, volutas e o medalhão dourados, beque e a âncora
	var proa := _nav_ponto(NAV_L, 1.0)
	var bico := Vector3(0, proa.y + 0.1, NAV_L + 0.1)
	_pau(corpo, Vector3(0, D + 0.4, NAV_L - 1.2), bico + Vector3(0, 0.75, 3.4), 0.12, 0.06, _mt_mastro, 10) # gurupé
	_cil(corpo, 0.07, 0.1, bico + Vector3(0, 0.79, 3.45), _mt_ouro, Vector3(-1.35, 0, 0), 8)
	_pau(corpo, Vector3(0, -0.1, NAV_L - 0.15), bico, 0.11, 0.1, _mt_madeira_esc, 8) # roda de proa
	var pomo := SphereMesh.new()
	pomo.radius = 0.13
	pomo.height = 0.26
	pomo.radial_segments = 12
	pomo.rings = 6
	var pomo_mi := MeshInstance3D.new()
	pomo_mi.mesh = pomo
	pomo_mi.material_override = _mt_ouro
	pomo_mi.position = bico + Vector3(0, 0.08, 0.02)
	corpo.add_child(pomo_mi)
	_pau(corpo, bico + Vector3(0, 0.75, 3.35), Vector3(0, NAV_AGUA + 0.15, NAV_L + 0.25), 0.02, 0.02, _mt_cabo, 4) # cabresto
	for lado in [-1.0, 1.0]:
		# volutas: dois caracóis dourados de cada lado da roda de proa, com a folha de cima
		for k in 2:
			var tor := TorusMesh.new()
			tor.inner_radius = 0.13 - 0.04 * k
			tor.outer_radius = 0.23 - 0.06 * k
			tor.rings = 12
			tor.ring_segments = 6
			var vo := MeshInstance3D.new()
			vo.mesh = tor
			vo.material_override = _mt_ouro
			vo.position = Vector3(lado * (0.16 + 0.04 * k), bico.y - 0.3 - 0.28 * k, NAV_L - 0.02 - 0.12 * k)
			vo.rotation = Vector3(0, 0, PI * 0.5)
			corpo.add_child(vo)
		_pau(corpo, Vector3(lado * 0.14, bico.y - 0.75, NAV_L - 0.3), Vector3(lado * 0.1, bico.y + 0.05, NAV_L + 0.05), 0.05, 0.03, _mt_ouro, 6)
		# medalhão da rosa dos ventos no costado da proa (aro dourado, fundo azul-escuro, estrela de oito pontas)
		var zm: float = NAV_L * 0.62
		var pm := _nav_ponto(zm, lado * 0.9) + Vector3(lado * 0.03, 0.02, 0)
		var giro: float = atan2(_nav_ponto(zm + 0.2, lado * 0.9).x - _nav_ponto(zm - 0.2, lado * 0.9).x, 0.4)
		var med := Node3D.new()
		med.position = pm
		med.rotation = Vector3(0, giro, lado * PI * 0.5)
		corpo.add_child(med)
		_cil(med, 0.36, 0.06, Vector3.ZERO, _mt_ouro, Vector3.ZERO, 20)
		_cil(med, 0.29, 0.07, Vector3.ZERO, _mt_marinho, Vector3.ZERO, 20)
		for i in 8:
			var raio: float = 0.27 if i % 2 == 0 else 0.17
			var ponta := _caixa(med, Vector3(0.06, 0.11, raio), Vector3(0, 0, 0), _mt_ouro)
			ponta.rotation.y = float(i) * PI / 4.0
			ponta.position = Vector3(sin(ponta.rotation.y), 0, cos(ponta.rotation.y)) * raio * 0.45 + Vector3(0, 0.01, 0)
		_cil(med, 0.05, 0.1, Vector3.ZERO, _mt_ouro, Vector3.ZERO, 10)
		_juntar(med)
		# âncora de ferro pendurada no costado, na frente do medalhão
		var pa := _nav_ponto(NAV_L * 0.8, lado * 0.97) + Vector3(lado * 0.08, -0.1, 0)
		_caixa(corpo, Vector3(0.05, 0.7, 0.06), pa + Vector3(0, -0.3, 0), _mt_ferro)
		_caixa(corpo, Vector3(0.05, 0.06, 0.5), pa + Vector3(0, 0.02, 0), _mt_ferro)
		for dz in [-1.0, 1.0]: # os braços em curva para cima, com as unhas
			_pau(corpo, pa + Vector3(0, -0.66, 0), pa + Vector3(0, -0.5, dz * 0.28), 0.03, 0.03, _mt_ferro, 6)
			_pau(corpo, pa + Vector3(0, -0.5, dz * 0.28), pa + Vector3(0, -0.34, dz * 0.3), 0.035, 0.015, _mt_ferro, 6)
		_cil(corpo, 0.06, 0.03, pa + Vector3(0, 0.08, 0), _mt_ferro, Vector3(0, 0, PI * 0.5), 8)
	# mastros e velas
	var D2 := Vector3(0, D, 0)
	_mastro_vela(corpo, NAV_MASTRO_F, 6.6, 9.7, 10.2, 2.9, 0.5)
	_mastro_vela(corpo, NAV_MASTRO_R, 7.2, 10.9, 11.3, 5.3, 0.42)
	# bujarrona: do gurupé até o topo do mastro de vante, punho da escota perto da proa
	var tbuj := bico + Vector3(0, 0.6, 2.7)
	var cbuj := Vector3(0, D + 9.2, NAV_MASTRO_F + 0.15)
	var ebuj := Vector3(0, D + 1.2, NAV_L - 1.6)
	_vela_pano(corpo, tbuj, cbuj, cbuj, ebuj, 0.75, Vector3(-1, 0, 0)).name = "bujarrona"
	_pau(corpo, bico + Vector3(0, 0.75, 3.35), Vector3(0, D + 10.0, NAV_MASTRO_F), 0.016, 0.016, _mt_cabo, 4) # estai
	_pau(corpo, Vector3(0, D + 10.0, NAV_MASTRO_F), Vector3(0, D + 7.3, NAV_MASTRO_R), 0.016, 0.016, _mt_cabo, 4) # estai do grande
	# enxárcias: de cada lado de cada mastro, dos vaus até a borda (três por lado), com as bigotas no costado
	for zm in [[NAV_MASTRO_F, 6.6], [NAV_MASTRO_R, 7.2]]:
		for lado in [-1.0, 1.0]:
			for k in 3:
				var zb: float = float(zm[0]) - 0.5 + 0.45 * float(k)
				var pb := _nav_ponto(zb, lado) + Vector3(lado * 0.06, -0.15, 0)
				_pau(corpo, Vector3(lado * 0.75, D + float(zm[1]), float(zm[0])), pb, 0.014, 0.014, _mt_cabo, 4)
				_cil(corpo, 0.06, 0.05, pb, _mt_madeira_esc, Vector3(0, 0, PI * 0.5), 8)
		# brandal: do topo para trás, no costado
		for lado in [-1.0, 1.0]:
			var pb2 := _nav_ponto(float(zm[0]) - 1.6, lado) + Vector3(lado * 0.06, -0.1, 0)
			_pau(corpo, Vector3(0, D + float(zm[1]) + 2.6, float(zm[0])), pb2, 0.012, 0.012, _mt_cabo, 4)
	# flâmula no topo do mastro grande (vermelho e dourado)
	var fl := StandardMaterial3D.new()
	fl.albedo_color = Color(0.72, 0.14, 0.12)
	fl.cull_mode = BaseMaterial3D.CULL_DISABLED
	fl.roughness = 0.9
	var sf := SurfaceTool.new()
	sf.begin(Mesh.PRIMITIVE_TRIANGLES)
	var ft := Vector3(0, D + 11.15, NAV_MASTRO_R - 0.05)
	for v in [ft, ft + Vector3(0, -0.45, 0), ft + Vector3(0.12, -0.18, -1.5)]:
		sf.add_vertex(v)
	sf.generate_normals()
	var flm := MeshInstance3D.new()
	flm.mesh = sf.commit()
	flm.material_override = fl
	corpo.add_child(flm)
	# leme de roda: coluna, a roda com raios e manetes, o abrigo da bússola na frente
	var lp := Vector3(0, D, NAV_LEME.z)
	_caixa(corpo, Vector3(0.24, 0.95, 0.2), lp + Vector3(0, 0.47, 0), _mt_madeira_esc)
	_caixa(corpo, Vector3(0.5, 0.08, 0.36), lp + Vector3(0, 0.04, 0), _mt_madeira_esc)
	var roda := Node3D.new()
	roda.name = "roda_leme"
	roda.position = lp + Vector3(0, 1.08, -0.15)
	corpo.add_child(roda)
	var aro := TorusMesh.new()
	aro.inner_radius = 0.4
	aro.outer_radius = 0.46
	aro.rings = 24
	aro.ring_segments = 6
	var aro_mi := MeshInstance3D.new()
	aro_mi.mesh = aro
	aro_mi.material_override = _mt_madeira
	aro_mi.rotation.x = PI * 0.5
	roda.add_child(aro_mi)
	for i in 8:
		var ang := float(i) * TAU / 8.0
		var dir := Vector3(sin(ang), cos(ang), 0)
		_pau(roda, Vector3.ZERO, dir * 0.62, 0.022, 0.018, _mt_madeira_esc, 6)
		_cil(roda, 0.03, 0.12, dir * 0.6, _mt_madeira, Vector3(0, 0, ang), 6)
	_cil(roda, 0.08, 0.14, Vector3.ZERO, _mt_ouro, Vector3(PI * 0.5, 0, 0), 10)
	_caixa(corpo, Vector3(0.34, 0.4, 0.3), lp + Vector3(0, 0.2, 0.75), _mt_madeira) # bitácula
	_cil(corpo, 0.13, 0.14, lp + Vector3(0, 0.47, 0.75), _mt_ouro, Vector3.ZERO, 12)
	# André 2026-11-21: "tira essa luz traseira" (o lampião da popa saiu, remoção pedida por ele)
	# no convés: escotilha do porão (grade), barris, rolos de cabo e malaguetas
	_caixa(corpo, Vector3(1.3, 0.16, 1.0), D2 + Vector3(0, 0.08, -2.6), _mt_madeira_esc)
	for i in 5:
		_caixa(corpo, Vector3(1.2, 0.03, 0.05), D2 + Vector3(0, 0.17, -2.98 + float(i) * 0.19), _mt_madeira)
		_caixa(corpo, Vector3(0.05, 0.03, 0.9), D2 + Vector3(-0.48 + float(i) * 0.24, 0.17, -2.6), _mt_madeira)
	for b in [Vector3(-1.15, 0, -1.9), Vector3(-1.1, 0, -1.35), Vector3(1.15, 0, -1.7), Vector3(1.1, 0, 4.2)]:
		_cil(corpo, 0.24, 0.6, D2 + b + Vector3(0, 0.3, 0), _mt_madeira, Vector3.ZERO, 12)
		_cil(corpo, 0.25, 0.04, D2 + b + Vector3(0, 0.12, 0), _mt_ferro, Vector3.ZERO, 12)
		_cil(corpo, 0.25, 0.04, D2 + b + Vector3(0, 0.48, 0), _mt_ferro, Vector3.ZERO, 12)
	for c in [Vector3(0.75, 0, 4.6), Vector3(-0.9, 0, -3.8)]:
		var rolo := TorusMesh.new()
		rolo.inner_radius = 0.1
		rolo.outer_radius = 0.26
		rolo.rings = 14
		rolo.ring_segments = 6
		var rm := MeshInstance3D.new()
		rm.mesh = rolo
		rm.material_override = _mt_corda
		rm.position = D2 + c + Vector3(0, 0.06, 0)
		rm.scale = Vector3(1, 0.7, 1)
		corpo.add_child(rm)
	# escada de corda de cada lado, para subir da água (ao lado do mastro grande)
	for lado in [-1.0, 1.0]:
		var zc := NAV_MASTRO_R - 1.0
		# o costado abre no vão (André 2026-11-30): a escada sai da soleira, na altura do convés
		var topo := Vector3(_nav_ponto(zc, lado * NAV_VAO_T).x + lado * 0.1, D + 0.04, zc)
		for k in 5:
			var y: float = topo.y - 0.12 - float(k) * 0.24
			_caixa(corpo, Vector3(0.05, 0.04, 0.5), Vector3(topo.x + lado * 0.02 * k, y, zc), _mt_madeira)
		for dz in [-0.24, 0.24]:
			_pau(corpo, topo + Vector3(0, 0, dz), Vector3(topo.x + lado * 0.1, NAV_AGUA - 0.1, zc + dz), 0.015, 0.015, _mt_corda, 4)
	# André 2026-11-21: uma escada igual às dos lados no espelho de popa, entre as duas janelas
	var tp := Vector3(0, float(_nav_secao(-NAV_L)[1]), -NAV_L - 0.08)
	for k in 6:
		_caixa(corpo, Vector3(0.5, 0.04, 0.05), Vector3(0, tp.y - 0.12 - float(k) * 0.24, tp.z - 0.02 * k), _mt_madeira)
	for dx in [-0.24, 0.24]:
		_pau(corpo, tp + Vector3(dx, 0, 0), Vector3(dx, NAV_AGUA - 0.1, tp.z - 0.1), 0.015, 0.015, _mt_corda, 4)
	# os 16 lugares do porão no convés, entre os mastros (André 2026-11-21: "não vi os lugares pra guardar os packs, quero
	# eles visualmente mostrados"): um estrado de madeira por lugar (4 x 4), com a borda de cabo em volta da área de
	# carga e as argolas de amarrar. Vazio mostra o estrado; com pack, o caixote fica em cima dele.
	var zc_p: float = (NAV_MASTRO_F + NAV_MASTRO_R) * 0.5 - 0.1
	for q in _lugares_porao():
		var c3: Vector3 = D2 + Vector3(q.x, 0.0, zc_p + q.z)
		for dx in [-0.21, 0.21]: # os dois barrotes de baixo
			_caixa(corpo, Vector3(0.07, 0.05, 0.5), c3 + Vector3(dx, 0.025, 0), _mt_mastro)
		for k in 4: # as tábuas de cima
			_caixa(corpo, Vector3(0.56, 0.025, 0.1), c3 + Vector3(0, 0.0625, -0.195 + float(k) * 0.13), _mt_madeira_esc)
		_caixa(corpo, Vector3(0.6, 0.012, 0.54), c3 + Vector3(0, 0.006, 0), _mt_cabo) # sombra escura embaixo: o lugar se destaca do convés
	var bx: float = 1.32
	var bz0: float = zc_p - 1.27
	var bz1: float = zc_p + 1.27
	for lado in [-1.0, 1.0]: # cabo da borda da área de carga, nos quatro lados, com as argolas de ferro nos cantos
		_pau(corpo, D2 + Vector3(lado * bx, 0.06, bz0), D2 + Vector3(lado * bx, 0.06, bz1), 0.04, 0.04, _mt_corda, 6)
		_pau(corpo, D2 + Vector3(-bx, 0.06, zc_p + lado * 1.27), D2 + Vector3(bx, 0.06, zc_p + lado * 1.27), 0.04, 0.04, _mt_corda, 6)
		for lz in [bz0, bz1]:
			_cil(corpo, 0.07, 0.03, D2 + Vector3(lado * bx, 0.03, lz), _mt_ferro, Vector3.ZERO, 10)
	_juntar(corpo)
	# a prancha do cais (André 2026-11-30): atracado, uma prancha do vão da escada (do lado do cais) até o tablado
	for lado in [-1.0, 1.0]:
		corpo.add_child(_prancha_navio(lado))
	var pk := Node3D.new()
	pk.name = "packs"
	pk.position = D2 + Vector3(0, 0.075, zc_p)
	pk.set_meta("lugares", _lugares_porao())
	pk.set_meta("alinhado", true) # um em cada estrado, certinho, como carga amarrada
	corpo.add_child(pk)
	_sombra(g)
	return g

func _sombra(g: Node3D) -> void:
	for c in g.find_children("*", "MeshInstance3D", true, false):
		(c as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON

# packs empilhados na caçamba (2 por fileira) ou no porão (4 por fileira)
func _por_packs(no: Node3D, lista: Array, por_fila: int, passo: Vector2, base_y: float) -> void:
	# FPS parte 33: chamado a cada foto (20 por segundo) para cada veículo; procurar "packs" passava pelos ~90 nós dele toda
	# vez. O nó nasce com o veículo (veiculo_no) e é sempre o mesmo: procurado uma vez e guardado no próprio veículo (o
	# get_meta com padrão nulo imprime erro quando não tem: por isso o has_meta antes)
	var pk = no.get_meta("packs_no") if no.has_meta("packs_no") else null
	if not is_instance_valid(pk):
		pk = no.find_child("packs", true, false)
		if pk == null:
			return
		no.set_meta("packs_no", pk)
	var lug: Array = pk.get_meta("lugares", [])
	var txt := ",".join(PackedStringArray(lista.map(func(k): return str(k))))
	if pk.get_meta("txt", "-") == txt:
		return
	pk.set_meta("txt", txt)
	for c in pk.get_children():
		c.queue_free()
	# FPS parte 48: cada pack eram as 5 caixas de _pecas_pack, cada uma uma malha à parte, num nó dele: 10 a 40 chamadas de
	# desenho por carrinho (até 80 no navio) e, com a carreta andando e virando, 6 nós por pack refazendo a posição a cada
	# quadro. Agora a mesma peça de todos os packs do veículo é uma instância de um MultiMesh só: a mesma caixa, o mesmo
	# material e a mesma posição de antes (a do nó do pack vezes a da peça). A faixa vai num MultiMesh por cor, com o
	# material que modelo_pack monta para aquela cor. A madeira e o pano triplanares contam na caixa de cada peça, como antes.
	var grupos := {} # caixa e material -> [caixa, material, posições na ordem dos packs]
	var alinhado: bool = pk.get_meta("alinhado", false)
	for i in lista.size():
		var col := i % por_fila
		var fila := i / por_fila
		var pos: Vector3 = lug[i] if i < lug.size() else Vector3((col - (por_fila - 1) * 0.5) * passo.x, base_y, -fila * passo.y)
		var ry: float = (float(i % 3) - 1.0) * 0.05 if alinhado else float(i) * 0.3 - floor(float(i) * 0.3)
		var t := Transform3D(Basis.from_euler(Vector3(0, ry, 0)), pos) # o que o nó do pack tinha (position e rotation.y)
		for p in _pecas_pack(_faixa_cor(str(lista[i]))):
			var cx := _caixa_pack(p[0])
			var chave := "%d %d" % [cx.get_instance_id(), (p[2] as Material).get_instance_id()]
			if not grupos.has(chave):
				grupos[chave] = [cx, p[2], []]
			(grupos[chave][2] as Array).append(t * Transform3D(Basis(), p[1]))
	for g: Array in grupos.values():
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = g[0]
		mm.instance_count = (g[2] as Array).size()
		for j in mm.instance_count:
			mm.set_instance_transform(j, g[2][j])
		var mmi := MultiMeshInstance3D.new()
		mmi.multimesh = mm
		mmi.material_override = g[1]
		pk.add_child(mmi)

# ---------- painel do pack e do carrinho (Quimera #packc), em cima à esquerda embaixo da vida ----------
# o painel do pack (o que vai nas costas) também muda de lugar e tamanho no modo de editar a interface
# (André 2026-11-12, editar_hud.gd id "pack")
const PAINEL_POS := Vector2(16, 150)
var _painel_d := Vector2.ZERO
var _painel_s := 1.0

var _painel_livre := true # false: segue a coluna da esquerda, embaixo da missão (missao_ativa.gd, André 2026-11-14)

func posicionar(d: Vector2, s: float, livre := true) -> void:
	_painel_d = d
	_painel_s = s
	_painel_livre = livre
	if _painel:
		if livre:
			_painel.position = PAINEL_POS + d
		_painel.scale = Vector2(s, s)

# lugar na coluna da esquerda (missao_ativa.gd chama todo quadro); só vale enquanto o jogador não mudou o pack de lugar
func na_coluna(p: Vector2) -> void:
	if not _painel_livre and _painel and _painel.position != p:
		_painel.position = p

func area() -> Rect2:
	return _painel.get_global_rect() if _painel and _painel.visible else Rect2()

func _montar_painel() -> void:
	var cl := CanvasLayer.new()
	cl.layer = 5
	add_child(cl)
	_painel = PanelContainer.new()
	_painel.position = PAINEL_POS + _painel_d
	_painel.scale = Vector2(_painel_s, _painel_s)
	_painel.mouse_filter = Control.MOUSE_FILTER_STOP
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.09, 0.07, 0.05, 0.72)
	sb.border_color = Color(0.85, 0.7, 0.4, 0.6)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(8)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	_painel.add_theme_stylebox_override("panel", sb)
	cl.add_child(_painel)
	var h := HBoxContainer.new()
	_painel.add_child(h)
	_painel_txt = RichTextLabel.new()
	_painel_txt.bbcode_enabled = true
	_painel_txt.fit_content = true
	_painel_txt.scroll_active = false
	_painel_txt.custom_minimum_size = Vector2(230, 0)
	_painel_txt.add_theme_font_size_override("normal_font_size", 13)
	_painel_txt.add_theme_font_size_override("bold_font_size", 14)
	_painel_txt.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(_painel_txt)
	_largar = Button.new()
	_largar.text = "Largar"
	_largar.focus_mode = Control.FOCUS_NONE
	_largar.add_theme_font_size_override("font_size", 13)
	_largar.pressed.connect(func(): m.rede("pack", {"acao": "largar"}))
	h.add_child(_largar)
	_painel.visible = false

func _atualizar_painel() -> void:
	var p: Dictionary = m.P.prog
	var t := ""
	var pk = p.get("pack")
	if pk is Dictionary and PK.has(str(pk.get("k", ""))):
		t += ("[b][color=#ffe7a8]%s[/color][/b]\n[color=#cbbfa8]" + Idioma.t("Feito em: %s · leve pra longe") + "[/color]") % [Idioma.frase(str(PK[pk.k].nome)), Idioma.frase(str(_onde(pk)))]
	var c = p.get("carrinho")
	if c is Dictionary and m.mov.veiculo.get("k", "") == "carrinho":
		var gal: float = (comb_local if comb_local >= 0.0 else float(c.get("comb", 0))) / float(V.carrinho.galao)
		t += ("\n" if t != "" else "") + ("[b]" + Idioma.t("Carrinho") + "[/b]\n[color=#cbbfa8]" + Idioma.t("Combustível: %s galão · Vida: %d/%d · Packs: %d/%d") + "[/color]") % [
			Idioma.decimal(String.num(snappedf(gal, 0.1))), int(c.get("vida", 0)), int(V.carrinho.vida), (c.get("packs", []) as Array).size(), capacidade(c)]
	var nv = p.get("navio")
	if nv is Dictionary and m.mov.veiculo.get("k", "") == "navio":
		t += ("\n" if t != "" else "") + ("[b]" + Idioma.t("Navio mercante") + "[/b]\n[color=#cbbfa8]" + Idioma.t("Porão: %d/%d packs") + "[/color]") % [(nv.get("porao", []) as Array).size(), int(V.navio.porao)]
	var editando: bool = m.hud.editando
	if t == "" and editando: # no modo de editar aparece mesmo sem pack, para dar para mover
		t = "[b][color=#ffe7a8]" + Idioma.t("Pack nas costas") + "[/color][/b]\n[color=#cbbfa8]" + Idioma.t("Aparece aqui quando você carrega um pack") + "[/color]"
	if _painel_txt.text != t: # os pedaços já vêm no idioma (a frase inteira com [b][color] não bate com o dicionário)
		_painel_txt.text = t
	_painel.visible = t != "" and (editando or not m.menu.aberto())
	_largar.visible = pk is Dictionary

# onde o pack foi feito: o mercador mais perto da origem
func _onde(pk: Dictionary) -> String:
	var melhor := "perto daqui"
	var dm := 30.0
	for n in m.npcs_pack: # as fichas: o mestre longe não tem corpo na cena (main.npc_so_de_perto)
		var d := Vector2(float(n.x) - float(pk.ox), float(n.z) - float(pk.oz)).length()
		if d < dm:
			dm = d
			melhor = str(n.nome).get_slice(",", 0)
	return melhor

func capacidade(c: Dictionary) -> int:
	return int(V.carrinho.capacidade) * clampi(int(c.get("lv", 1)), 1, int(V.carrinho.nivelMax))

# ---------- preço (a mesma conta de shared/transporte.js, só para mostrar; quem paga é o servidor) ----------
func _fator_dist(d: float) -> float:
	var D: Dictionary = PR.dist
	if d <= float(D.curto):
		return clampf(float(D.a) + d * float(D.porM), float(D.a), float(D.maxCurto))
	return minf(float(D.max), float(D.maxCurto) + (d - float(D.curto)) * float(D.porMLongo))

func _fator_area(x: float, z: float) -> float:
	var nv := 1
	var dm: float = float(PR.areas.raio)
	var forte: float = float(PR.areas.get("forte", 0)) # André 2026-11-16: o campo mais forte a até forte m (shared/transporte.js)
	var nv_forte := 0
	for c in m.mundo.get("caca", []):
		var d := Vector2(float(c.x) - x, float(c.z) - z).length()
		if d < dm:
			dm = d
			nv = int(c.get("nivel", 1))
		if forte > 0.0 and d < forte:
			nv_forte = maxi(nv_forte, int(c.get("nivel", 1)))
	if forte > 0.0:
		nv = maxi(1, nv_forte)
	var f := 1.0
	var A: Dictionary = PR.areas
	for i in (A.niveis as Array).size():
		if nv >= int(A.niveis[i]):
			f = float(A.fator[i])
	return f

func _k_mercador() -> float:
	var nv: int = m.P.prof_nivel("mer") if m.P.has_method("prof_nivel") else 1
	return float(nv - 1) / 19.0

# S zona segura, C PvP do continente, I Ilha do Meio, A Aurora (shared/transporte.js zonaPack)
func _zona_pack(x: float, z: float) -> String:
	# a terra vem do desenho do mapa, a mesma do servidor (dados.packRegras.zonas.terra, client/exportar-godot/mundo.mjs).
	# Antes eram faixas de z do mapa velho e o mapa mostrava um preço diferente do pago (André 2026-12-25)
	var G: Dictionary = PR.zonas.get("terra", {})
	if not G.is_empty():
		var i := floori((x - float(G.x0)) / float(G.passo))
		var j := floori((z - float(G.z0)) / float(G.passo))
		var linhas: Array = G.linhas
		if j >= 0 and j < linhas.size():
			for trecho in str(linhas[j]).split(";", false): # "primeiro i,último i,I ou A"
				var t := trecho.split(",")
				if i >= int(t[0]) and i <= int(t[1]):
					return str(t[2])
	return "S" if ZonaInicial.dentro(x, z) else "C"

# o que soma ao preço além da profissão (shared/transporte.js precoPack): o título de venda em uso
func _bonus_venda() -> float:
	var tit = m.P.prog.get("tit")
	if not (tit is Dictionary):
		return 0.0
	var uso = tit.get("uso")
	if uso == null or not (tit.get("tem", []) as Array).has(uso):
		return 0.0
	var T: Dictionary = m.P.dados.get("titulos", {}).get(str(uso), {})
	return float(T.get("b", {}).get("venda", 0.0))

# vantagem de pack do rank da Guilda (shared/guilda.js vantagensGuilda) e o pack roubado da outra raça
func _extra_entrega(pk: Dictionary) -> float:
	var f := 1.0
	var g = m.P.prog.get("guilda")
	if g is Dictionary:
		var ranks: Array = m.P.dados.get("ranks", [])
		var pack := 0.0
		for i in mini(int(g.get("r", 0)) + 1, ranks.size()):
			pack = float(ranks[i].get("v", {}).get("pack", pack))
		f += pack
	if int(pk.get("rb", 0)) == 1:
		f *= 1.0 + float(PR.get("roubado", 0.0))
	return f

func preco(pk: Dictionary, nx: float, nz: float) -> int:
	if not PK.has(str(pk.get("k", ""))):
		return 0
	# rota segura (shared/transporte.js packSeguro, André 2026-12-03): pack feito E entregue dentro da área inicial paga o
	# preço fixo. Antes o app mostrava a conta cheia (Joca -> Marta 2.500) e o servidor pagava 300
	var S: Dictionary = PR.get("segura", {})
	if bool(S.get("ligada", false)) and ZonaInicial.dentro(float(pk.ox), float(pk.oz)) and ZonaInicial.dentro(nx, nz):
		return int(round(float(S.preco) * (1.0 + float(PR.mercador.preco) * _k_mercador() + _bonus_venda()) * _extra_entrega(pk)))
	var d := Vector2(nx - float(pk.ox), nz - float(pk.oz)).length()
	# tabela por zonas (shared/transporte.js precoPack, André 2026-12-03): zona de onde saiu x zona do mercador
	var Z: Dictionary = PR.get("zonas", {})
	if bool(Z.get("ligada", false)):
		var a := _zona_pack(float(pk.ox), float(pk.oz))
		var b := _zona_pack(nx, nz)
		var T: Dictionary = Z.tabela
		var base: float = float(T.get(a + b, T.get(b + a, 0)))
		var ta := "C" if a == "S" else a
		var tb := "C" if b == "S" else b
		var curto := 1.0 if (a == "S" and b == "S") or ta != tb else minf(1.0, d / float(Z.curto))
		return int(round(round(base * curto * (1.0 + float(PR.mercador.preco) * _k_mercador() + _bonus_venda())) * _extra_entrega(pk)))
	var area := maxf(_fator_area(float(pk.ox), float(pk.oz)), _fator_area(nx, nz))
	var navio: float = float(PR.navio) if float(pk.get("nav", 0)) >= float(PR.navioMin) else 1.0
	return int(round(float(PK[pk.k].base) * _fator_dist(d) * float(PR.k) * (1.0 + float(PR.mercador.preco) * _k_mercador()) * area * float(PR.extra) * navio))

func custo(k: String) -> Dictionary:
	var r := {}
	var km := _k_mercador()
	for c in PK[k].custo:
		r[c] = maxi(1, int(round(float(PK[k].custo[c]) * (1.0 - float(PR.mercador.material) * km))))
	return r

# o pack que esse mercador faz e o material dele (já com o desconto da profissão): conversa.gd desenha em ícones
func receita_mercador(n) -> Dictionary:
	if not (n is Dictionary):
		return {}
	var k := str(n.get("info", {}).get("merch", ""))
	if not PK.has(k):
		return {}
	return {"k": k, "nome": str(PK[k].nome), "custo": custo(k)}

# ---------- janela do mercador (conversa.gd chama quando o NPC é de pack) ----------
# devolve [fala, opções [[texto, ícone, Callable]]]
func opcoes_mercador(n: Dictionary) -> Array:
	var info: Dictionary = n.get("info", {})
	var k := str(info.get("merch", ""))
	if not PK.has(k):
		return ["...", []]
	var p: Dictionary = m.P.prog
	var nx: float = n.no.position.x
	var nz: float = n.no.position.z
	# o material aparece desenhado em cima, com tem/precisa (conversa.gd _itens_passe, igual ao passe do Gaspar)
	# André 2026-12-02: quanto paga em cada mercador vai em cartões (conversa.gd, destinos_mercador), com a queda e o valor de agora
	var fala := "Eu faço o %s com o material aí em cima. Embaixo, quanto cada mercador paga agora por ele (mais longe e área mais forte = mais caro)." % PK[k].nome
	# André 2026-11-12: dois botões separados, sempre na janela. "Criar pack" (a barrinha de criar) e "Entregar pack",
	# que só acende com um pack nas costas que não foi feito aqui, já com o ouro que vai receber.
	# [texto, ícone, Callable, aceso]
	var ops := []
	ops.append(["Criar pack (%s de vigor)" % (Idioma.decimal(str(m.P.vigor_pack()).trim_suffix(".0")) if m.P.has_method("vigor_pack") else str(int(PR.vigor))), "it_pack", func(): m.rede("pack", {"acao": "fazer", "npc": n.id}), true])
	var entregar := func(pk, de: String, i: int) -> void:
		var onde: String = {"costas": "", "carrinho": " (carrinho)", "porao": " (porão)"}[de]
		if not (pk is Dictionary) or not PK.has(str(pk.get("k", ""))):
			if de == "costas": # sem pack nas costas: o botão fica, apagado
				ops.append(["Entregar pack", "it_ouro", func(): m.hud.aviso("Traga um pack nas costas feito em outro mercador"), false])
			return
		if Vector2(nx - float(pk.ox), nz - float(pk.oz)).length() < float(PR.perto):
			ops.append(["Entregar pack%s (feito aqui)" % onde, "it_ouro", func(): m.hud.aviso("Esse pack foi feito aqui. Leve pra outro mercador: quanto mais longe, mais paga!"), false])
			return
		var qd := queda(str(n.id), str(pk.k))
		var caiu := " (−%d%%)" % int(round((1.0 - qd) * 100.0)) if qd < 0.995 else ""
		ops.append(["Entregar pack%s · +%d ouro%s" % [onde, int(round(preco(pk, nx, nz) * qd)), caiu], "it_ouro", func(): m.rede("pack", {"acao": "entregar", "npc": n.id, "de": de, "i": i}); m.sons.tocar("moedas", -4.0), true])
	entregar.call(p.get("pack"), "costas", 0)
	var c2 = p.get("carrinho")
	if c2 is Dictionary and _perto_de(c2.get("chao"), nx, nz, float(V.carrinho.entregar)) or m.mov.veiculo.get("k", "") == "carrinho":
		var cp: Array = (c2 as Dictionary).get("packs", []) if c2 is Dictionary else []
		for i in cp.size():
			entregar.call(cp[i], "carrinho", i)
	var nv = p.get("navio")
	if nv is Dictionary and dist_casco(nv.get("chao"), m.heroi.position.x, m.heroi.position.z) <= float(V.navio.get("entregarCasco", 6.0)) + 0.5:
		var pp: Array = nv.get("porao", [])
		for i in pp.size():
			entregar.call(pp[i], "porao", i)
	return [fala, ops]

# André 2026-12-02 ("mostrar o percentual de queda que já teve e o valor atualizado que a gente vai receber"): o mercado
# cheio do servidor (shared/transporte.js mercadoK), por jogador, todos os packs juntos: 1.0 = sem queda
func queda(npc_id: String, k: String) -> float:
	var M: Dictionary = PR.get("mercado", {})
	var D = m.P.prog.get("pkD", {})
	var e = D.get("*") if D is Dictionary else null # regra F (André 2026-12-02): todos os packs juntos, em qualquer mercador
	if M.is_empty() or not (e is Array) or e.size() < 2:
		return 1.0
	var agora := Time.get_unix_time_from_system() * 1000.0
	var nn := maxf(0.0, float(e[0]) - maxf(0.0, agora - float(e[1])) / (float(M.volta) * 1000.0))
	return maxf(float(M.minimo), 1.0 - float(M.cai) * maxf(0.0, nn - float(M.livres)))

# os mercadores que compram o pack feito aqui: [{nome, valor (já com a queda), queda (0..1 que caiu)}], do que paga mais
func destinos_mercador(n: Dictionary) -> Array:
	var k := str(n.get("info", {}).get("merch", ""))
	if not PK.has(k):
		return []
	var nx: float = n.no.position.x
	var nz: float = n.no.position.z
	var lista := []
	for o in m.npcs_pack: # as fichas: o mestre longe não tem corpo na cena (main.npc_so_de_perto)
		if str(o.id) == str(n.get("id", "")):
			continue
		var qd := queda(str(o.id), k)
		lista.append({"nome": str(o.nome).get_slice(",", 0), "valor": int(round(preco({"k": k, "ox": nx, "oz": nz}, float(o.x), float(o.z)) * qd)), "queda": 1.0 - qd})
	lista.sort_custom(func(a, b): return a.valor > b.valor)
	return lista

func _perto_de(q, x: float, z: float, d: float) -> bool:
	return q is Dictionary and Vector2(float(q.x) - x, float(q.z) - z).length() <= d

# distância de (x, z) até o costado do navio q ({x, z, ry} = o meio), 0 no convés: a mesma conta do servidor
# (shared/transporte.js distCasco). André 2026-11-28: o porão só de perto do casco (V.navio.casco), não do meio a 18 m.
func dist_casco(q, x: float, z: float) -> float:
	if not (q is Dictionary):
		return INF
	var B: Array = V.navio.solido.boca
	var z0: float = float(B[0][0])
	var z1: float = float(B[B.size() - 1][0])
	var dx: float = x - float(q.x)
	var dz: float = z - float(q.z)
	var r: float = float(q.get("ry", 0.0))
	var lx: float = dx * cos(r) - dz * sin(r)
	var lz: float = dx * sin(r) + dz * cos(r)
	var zc: float = clampf(lz, z0, z1)
	var w: float = float(B[0][1])
	for i in range(1, B.size()):
		if zc <= float(B[i][0]):
			var t: float = (zc - float(B[i - 1][0])) / (float(B[i][0]) - float(B[i - 1][0]))
			w = lerpf(float(B[i - 1][1]), float(B[i][1]), t)
			break
	w += 0.28
	var ez: float = (z0 - 0.25 - lz) if lz < z0 - 0.25 else ((lz - z1 - 0.6) if lz > z1 + 0.6 else 0.0)
	return Vector2(maxf(0.0, absf(lx) - w), ez).length()

# o herói está de pé no convés (ou na prancha) do navio dele? (André 2026-11-30: o porão só a bordo)
func a_bordo_meu() -> bool:
	var eu := str(m.online.meu_id) if m.online and "meu_id" in m.online else ""
	var v: Dictionary = veic.get("n:" + eu, {})
	if v.is_empty() or v.get("no") == null:
		return false
	var deck: float = float(m.terreno.agua.nivel) + float(V.navio.solido.conves)
	var no: Node3D = v.no
	return m.mov.y > deck - 0.3 and dist_casco({"x": no.position.x, "z": no.position.z, "ry": no.rotation.y}, m.mov.x, m.mov.z) <= 1.2

# o herói está em cima ou do lado de algum navio da tela (a até folga m do costado)? Usado pelo andar.gd: no navio só a
# escada de corda sobe (André 2026-11-28: "tá insuportável ficar escalando vela, leme sem querer")
func perto_de_navio(x: float, z: float, folga: float = 1.2) -> bool:
	for chave in veic:
		var v: Dictionary = veic[chave]
		if v.tipo != "n" or v.get("no") == null:
			continue
		var no: Node3D = v.no
		if dist_casco({"x": no.position.x, "z": no.position.z, "ry": no.rotation.y}, x, z) <= folga:
			return true
	return false

# ---------- janela do carrinho (André 2026-11-09: "nada de lista": ícones e lugares) ----------
# Combustível: um lugar só, onde os galões empilham até 8 (tocar = põe 1 galão da mochila; "Encher" põe até lotar).
# Carga: um lugar por pack; os que o carrinho ainda não leva aparecem com cadeado e o nível da melhoria que abre.
# Embaixo: Dirigir, Consertar, Melhorar e Guardar, cada um com o seu ícone. A janela se refaz quando o "prog" chega.
var _jan_carrinho := false
func abrir_carrinho() -> void:
	var c = m.P.prog.get("carrinho")
	if not (c is Dictionary):
		return
	if _jan:
		_jan.queue_free()
	if not (_jan and is_instance_valid(_jan)):
		_aberta_ms = Time.get_ticks_msec() # janela nova (refazer com o "prog" não conta)
	_jan_carrinho = true
	_jan_navio = false
	var C: Dictionary = V.carrinho
	var dirigindo: bool = m.mov.veiculo.get("k", "") == "carrinho"
	var lv := int(c.get("lv", 1))
	var cp: Array = c.get("packs", [])
	var pk = m.P.prog.get("pack")
	var quebrado: bool = c.get("quebrado", false)
	_jan = CanvasLayer.new()
	_jan.layer = 16
	add_child(_jan)
	var fundo := ColorRect.new()
	fundo.color = Color(0, 0, 0, 0.35)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.gui_input.connect(_toque_fundo)
	_jan.add_child(fundo)
	var pc := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.12, 0.09, 0.06, 0.96)
	sb.border_color = Color(0.85, 0.7, 0.4)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(16)
	sb.set_content_margin_all(14)
	pc.add_theme_stylebox_override("panel", sb)
	_jan.add_child(pc)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	pc.add_child(vb)
	# topo: ícone, nome e nível, barra de vida e o X
	var topo := HBoxContainer.new()
	topo.add_theme_constant_override("separation", 10)
	vb.add_child(topo)
	topo.add_child(_icone(m.hud.icone("it_carrinho"), 40))
	var tv := VBoxContainer.new()
	tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(tv)
	tv.add_child(_rotulo("Carrinho de carga · Nv %d" % lv, 18, Color("#ffe7a8")))
	var vida := float(c.get("vida", 0)) / float(C.vida)
	tv.add_child(_barra(vida, Color("#c0392b") if quebrado else Color("#5fae4a"), "QUEBRADO" if quebrado else "Vida %d/%d" % [int(c.get("vida", 0)), int(C.vida)], 300))
	var x := Button.new()
	x.text = "✕"
	x.focus_mode = Control.FOCUS_NONE
	x.custom_minimum_size = Vector2(44, 44)
	x.add_theme_font_size_override("font_size", 20)
	x.pressed.connect(_fechar_janela)
	topo.add_child(x)
	# meio: combustível (1 lugar) | carga (lugares por nível)
	var meio := HBoxContainer.new()
	meio.add_theme_constant_override("separation", 18)
	vb.add_child(meio)
	var vc := VBoxContainer.new()
	vc.add_theme_constant_override("separation", 6)
	meio.add_child(vc)
	vc.add_child(_rotulo("Combustível", 14, Color("#cbbfa8")))
	var comb: float = comb_local if dirigindo and comb_local >= 0.0 else float(c.get("comb", 0))
	var max_comb: float = float(C.galao) * float(C.tanque)
	var galoes: int = int(ceil(comb / float(C.galao) - 0.01))
	var na_mochila: int = m.P.contar("galao")
	var slot_c := _slot(Vector2(96, 96), m.hud.icone("it_galao"), "%d/%d" % [galoes, int(C.tanque)], Color("#e0a040") if galoes > 0 else Color(0.5, 0.42, 0.3),
		func(): _abastecer(1, comb, max_comb, na_mochila))
	vc.add_child(slot_c)
	vc.add_child(_barra(comb / max_comb, Color("#e0a040"), "%d m" % int(comb), 96))
	var encher := Button.new()
	encher.text = "Encher"
	encher.focus_mode = Control.FOCUS_NONE
	encher.custom_minimum_size = Vector2(96, 36)
	encher.disabled = comb >= max_comb - 1.0 or na_mochila <= 0
	encher.pressed.connect(func(): _abastecer(int(C.tanque), comb, max_comb, na_mochila))
	vc.add_child(encher)
	vc.add_child(_rotulo("Na mochila: %d" % na_mochila, 12, Color("#a89a80")))
	var vg := VBoxContainer.new()
	vg.add_theme_constant_override("separation", 6)
	meio.add_child(vg)
	var cap := capacidade(c)
	vg.add_child(_rotulo("Carga · %d/%d packs" % [cp.size(), cap], 14, Color("#cbbfa8")))
	var grade := GridContainer.new()
	grade.columns = 4
	grade.add_theme_constant_override("h_separation", 8)
	grade.add_theme_constant_override("v_separation", 8)
	vg.add_child(grade)
	var total: int = int(C.capacidade) * int(C.nivelMax)
	for i in total:
		if i < cp.size():
			var k := str(cp[i].get("k", ""))
			var nome := Idioma.frase(str(PK.get(k, {}).get("nome", "Pack"))).replace("Pack de ", "").trim_suffix(" Pack")
			var sl := _slot(Vector2(72, 72), m.hud.icone("it_pack"), nome, Color(str(PK.get(k, {}).get("cor", "#a0703a"))),
				func(): _tirar_pack(i))
			grade.add_child(sl)
		elif i < cap:
			var vz := _slot(Vector2(72, 72), null, "vazio", Color(0.5, 0.42, 0.3), func(): _por_pack())
			grade.add_child(vz)
		else:
			var nv_abre: int = i / int(C.capacidade) + 1
			var tr := _slot(Vector2(72, 72), m.hud.icone("cadeado"), "Nv %d" % nv_abre, Color(0.32, 0.28, 0.22),
				func(): m.hud.aviso("Melhore o carrinho pro Nv %d na bancada pra abrir este lugar" % nv_abre))
			tr.modulate = Color(1, 1, 1, 0.55)
			grade.add_child(tr)
	vg.add_child(_rotulo("Toque num pack pra pegar nas costas; num lugar vazio pra pôr o das costas.", 12, Color("#a89a80")))
	# embaixo: ações com ícone
	var acoes := HBoxContainer.new()
	acoes.add_theme_constant_override("separation", 10)
	acoes.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_child(acoes)
	var custo_txt := _rotulo("", 12, Color("#cbbfa8"))
	custo_txt.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	custo_txt.custom_minimum_size = Vector2(480, 0)
	var custo_ic: Control = null # André 2026-11-15: o que precisa em ícone tenho/preciso (igual às receitas), não em lista
	if quebrado:
		acoes.add_child(_acao("Consertar", "cs_desmontar", func(): m.rede("veiculo", {"acao": "consertar"})))
		custo_ic = _custo_icones("Consertar o quebrado", C.get("consertoQuebrado", {"lenha": 8, "barra_ferro": 1}))
	else:
		if not dirigindo:
			acoes.add_child(_acao("Dirigir", "it_carrinho", func(): m.rede("veiculo", {"acao": "subir", "k": "carrinho"}); _fechar_janela()))
		if float(c.get("vida", 0)) < float(C.vida):
			acoes.add_child(_acao("Consertar", "cs_desmontar", func(): m.rede("veiculo", {"acao": "consertar"})))
		if lv < int(C.nivelMax):
			var cu: Dictionary = C.melhorar[lv + 1]
			acoes.add_child(_acao("Melhorar", "cs_bancada", func(): m.rede("veiculo", {"acao": "melhorar"})))
			custo_ic = _custo_icones("Melhorar pro Nv %d · %d packs · na bancada" % [lv + 1, int(C.capacidade) * (lv + 1)], cu)
		if not dirigindo:
			acoes.add_child(_acao("Guardar", "topo_mochila", func(): m.rede("veiculo", {"acao": "guardar", "k": "carrinho"}); _fechar_janela()))
	if custo_txt.text != "":
		vb.add_child(custo_txt)
	if custo_ic:
		vb.add_child(custo_ic)
	m.hud.bloqueado = true
	await get_tree().process_frame
	if is_instance_valid(pc):
		pc.position = (pc.get_viewport_rect().size - pc.size) * 0.5

# custo (melhorar/consertar) em ícones no padrão das receitas: moldura verde/vermelha e "tenho/preciso" embaixo;
# o ouro entra como mais um ícone (moedas). Tocar no ícone mostra o nome (menu.icone_material).
func _custo_icones(titulo: String, cu: Dictionary) -> Control:
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 4)
	var tt := _rotulo(titulo, 13, Color("#cbbfa8"))
	tt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(tt)
	var fila := HBoxContainer.new()
	fila.add_theme_constant_override("separation", 8)
	fila.alignment = BoxContainer.ALIGNMENT_CENTER
	col.add_child(fila)
	for it in cu:
		var k := str(it)
		var precisa := int(cu[it])
		if k == "ouro":
			fila.add_child(_icone_ouro(int(m.P.prog.get("ouro", 0)), precisa))
		elif m.P.dados.itens.has(k):
			fila.add_child(m.menu.icone_material(k, m.P.contar(k), precisa))
	return col

func _icone_ouro(tem: int, precisa: int) -> Control:
	var ok := tem >= precisa
	var bx := VBoxContainer.new()
	bx.add_theme_constant_override("separation", 0)
	var q := Button.new()
	q.focus_mode = Control.FOCUS_NONE
	q.custom_minimum_size = Vector2(40, 40)
	q.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	var st: StyleBoxFlat = m.menu.caixa(Color(0.045, 0.04, 0.036, 1), Color(0.45, 0.78, 0.45, 0.8) if ok else Color(0.88, 0.5, 0.42, 0.8), 1, 6)
	for e in ["normal", "hover", "pressed"]:
		q.add_theme_stylebox_override(e, st)
	var ic := _icone(m.menu.icone_tex("it_ouro"), 32)
	ic.set_anchors_preset(Control.PRESET_FULL_RECT)
	ic.offset_left = 4
	ic.offset_top = 4
	ic.offset_right = -4
	ic.offset_bottom = -4
	q.add_child(ic)
	q.pressed.connect(func(): m.menu.balao_nome(q, Idioma.frase("Ouro"), Color("ffd36a")))
	bx.add_child(q)
	var n := _rotulo("%s/%s" % [_curto(tem), _curto(precisa)], 11, Color(0.45, 0.78, 0.45) if ok else Color("e0806a"))
	n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bx.add_child(n)
	return bx

# 25000 → "25.000" (ouro com ponto de milhar, cabe embaixo do ícone)
func _curto(v: int) -> String:
	var t := str(absi(v))
	var r := ""
	while t.length() > 3:
		r = Idioma.milhar() + t.substr(t.length() - 3) + r
		t = t.substr(0, t.length() - 3)
	return t + r

func _abastecer(n: int, comb: float, max_comb: float, na_mochila: int) -> void:
	if comb >= max_comb - 1.0:
		m.hud.aviso("Tanque cheio")
		return
	if na_mochila <= 0:
		m.hud.aviso("Sem combustível na mochila (crie na bancada: 3 milho + 1 carvão)")
		return
	m.rede("veiculo", {"acao": "abastecer", "n": n})
	m.sons.tocar("pesca_splash", -14.0)

func _tirar_pack(i: int) -> void:
	if m.P.prog.get("pack") is Dictionary:
		m.hud.aviso("Você já tem um pack nas costas")
		return
	m.rede("pack", {"acao": "tirar_carrinho", "i": i})

func _por_pack() -> void:
	if not (m.P.prog.get("pack") is Dictionary):
		m.hud.aviso("Traga um pack nas costas pra pôr no carrinho")
		return
	m.rede("pack", {"acao": "por_carrinho"})

func _rotulo(t: String, tam: int, cor: Color) -> Label:
	var l := Label.new()
	l.text = Idioma.frase(t)
	l.add_theme_font_size_override("font_size", tam)
	l.add_theme_color_override("font_color", cor)
	return l

func _icone(tex: Texture2D, tam: float) -> TextureRect:
	var r := TextureRect.new()
	r.texture = tex
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	r.custom_minimum_size = Vector2(tam, tam)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r

# barra com texto por cima (vida, combustível)
func _barra(f: float, cor: Color, texto: String, larg: float) -> Control:
	var pb := ProgressBar.new()
	pb.min_value = 0.0
	pb.max_value = 1.0
	pb.value = clampf(f, 0.0, 1.0)
	pb.show_percentage = false
	pb.custom_minimum_size = Vector2(larg, 18)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.05, 0.04, 0.03, 0.9)
	bg.set_corner_radius_all(5)
	var fg := StyleBoxFlat.new()
	fg.bg_color = cor
	fg.set_corner_radius_all(5)
	pb.add_theme_stylebox_override("background", bg)
	pb.add_theme_stylebox_override("fill", fg)
	var l := _rotulo(texto, 12, Color.WHITE)
	l.set_anchors_preset(Control.PRESET_FULL_RECT)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.add_theme_constant_override("outline_size", 4)
	pb.add_child(l)
	return pb

# um lugar (quadrado com borda na cor do que tem dentro, ícone e o texto embaixo)
func _slot(tam: Vector2, tex: Texture2D, texto: String, cor: Color, fn: Callable) -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = tam
	for estado in ["normal", "hover", "pressed"]:
		var st := StyleBoxFlat.new()
		st.bg_color = Color(0.06, 0.05, 0.04, 0.95) if estado != "pressed" else Color(0.2, 0.15, 0.08, 0.95)
		st.border_color = cor
		st.set_border_width_all(2)
		st.set_corner_radius_all(8)
		b.add_theme_stylebox_override(estado, st)
	if tex:
		var ic := _icone(tex, tam.x * 0.62)
		ic.position = Vector2(tam.x * 0.19, tam.y * 0.06)
		ic.size = Vector2(tam.x * 0.62, tam.x * 0.62)
		b.add_child(ic)
	var l := _rotulo(texto, 12 if tam.x < 90 else 15, Color.WHITE)
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.add_theme_constant_override("outline_size", 4)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM if tex else VERTICAL_ALIGNMENT_CENTER
	l.clip_text = true
	l.position = Vector2(2, 0)
	l.size = Vector2(tam.x - 4, tam.y - 4)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if not tex:
		l.add_theme_color_override("font_color", Color(0.6, 0.55, 0.45))
	b.add_child(l)
	b.pressed.connect(fn)
	return b

# botão de ação com ícone grande e o nome embaixo
func _acao(nome: String, ic: String, fn: Callable) -> Button:
	var b := _slot(Vector2(84, 74), m.hud.icone(ic), nome, Color(0.85, 0.7, 0.4), fn)
	return b

# janela do navio (André 2026-11-21: "acrescentar o menu igual dos carrinhos... não vai ter gasolina, claro, mas vai
# ter a opção de dirigir"): a mesma cara da janela do carrinho, sem combustível e sem vida. O porão: um lugar por pack
# (16); tocar num pack põe nas costas, tocar num lugar vazio põe o das costas. Embaixo: Pilotar, Carregar e
# Descarregar o carrinho e Guardar; no leme, Sair do leme (o navio fica parado ali e você anda no convés) e Descer (na
# margem, como antes). Refaz quando o "prog" chega.
var _jan_navio := false
func abrir_navio() -> void:
	var nv = m.P.prog.get("navio")
	if not (nv is Dictionary):
		return
	if _jan:
		_jan.queue_free()
	if not (_jan and is_instance_valid(_jan)):
		_aberta_ms = Time.get_ticks_msec()
	_jan_carrinho = false
	_jan_navio = true
	var no_leme: bool = m.mov.veiculo.get("k", "") == "navio"
	var pp: Array = nv.get("porao", [])
	var cap: int = int(V.navio.porao)
	var c = m.P.prog.get("carrinho")
	var cp: Array = (c as Dictionary).get("packs", []) if c is Dictionary else []
	_jan = CanvasLayer.new()
	_jan.layer = 16
	add_child(_jan)
	var fundo := ColorRect.new()
	fundo.color = Color(0, 0, 0, 0.35)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.gui_input.connect(_toque_fundo)
	_jan.add_child(fundo)
	var pc := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.12, 0.09, 0.06, 0.96)
	sb.border_color = Color(0.85, 0.7, 0.4)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(16)
	sb.set_content_margin_all(14)
	pc.add_theme_stylebox_override("panel", sb)
	_jan.add_child(pc)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	pc.add_child(vb)
	# topo: ícone, nome, a barra do porão e o X
	var topo := HBoxContainer.new()
	topo.add_theme_constant_override("separation", 10)
	vb.add_child(topo)
	topo.add_child(_icone(m.hud.icone("it_navio"), 40))
	var tv := VBoxContainer.new()
	tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(tv)
	tv.add_child(_rotulo("Navio mercante" + (" · no leme" if no_leme else ""), 18, Color("#ffe7a8")))
	tv.add_child(_barra(float(pp.size()) / float(cap), Color("#6fb7c9"), "Porão %d/%d packs" % [pp.size(), cap], 300))
	# casco (André 2026-11-21, emboscadas): vida do navio; avariado não zarpa até consertar
	var vmax: float = float(V.navio.get("vida", 6000))
	var vida_n: float = float(nv.get("vida", vmax))
	var avariado: bool = bool(nv.get("quebrado", false))
	tv.add_child(_barra(vida_n / vmax, Color("#c0392b") if avariado else Color("#5fae4a"), "AVARIADO" if avariado else "Casco %d/%d" % [int(vida_n), int(vmax)], 300))
	var x := Button.new()
	x.text = "✕"
	x.focus_mode = Control.FOCUS_NONE
	x.custom_minimum_size = Vector2(44, 44)
	x.add_theme_font_size_override("font_size", 20)
	x.pressed.connect(_fechar_janela)
	topo.add_child(x)
	# meio: o porão (8 por fileira, 2 fileiras)
	var grade := GridContainer.new()
	grade.columns = 8
	grade.add_theme_constant_override("h_separation", 8)
	grade.add_theme_constant_override("v_separation", 8)
	vb.add_child(grade)
	for i in cap:
		if i < pp.size():
			var k := str(pp[i].get("k", ""))
			var nome := Idioma.frase(str(PK.get(k, {}).get("nome", "Pack"))).replace("Pack de ", "").trim_suffix(" Pack")
			var sl := _slot(Vector2(66, 66), m.hud.icone("it_pack"), nome, Color(str(PK.get(k, {}).get("cor", "#a0703a"))),
				func(): _tirar_porao(i))
			grade.add_child(sl)
		else:
			var vz := _slot(Vector2(66, 66), null, "vazio", Color(0.5, 0.42, 0.3), func(): _por_porao())
			grade.add_child(vz)
	# André 2026-11-30: o porão só a bordo (pela prancha do cais ou pela escada)
	if no_leme or a_bordo_meu():
		vb.add_child(_rotulo("Toque num pack pra pegar nas costas; num lugar vazio pra pôr o das costas.", 12, Color("#a89a80")))
	else:
		vb.add_child(_rotulo("Pra mexer no porão, suba no navio: pela prancha (atracado no cais) ou pela escada.", 13, Color("#ffd27a")))
	# embaixo: ações com ícone
	var acoes := HBoxContainer.new()
	acoes.add_theme_constant_override("separation", 10)
	acoes.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_child(acoes)
	if not no_leme and not avariado:
		acoes.add_child(_acao("Pilotar", "it_navio", func(): m.rede("veiculo", {"acao": "subir", "k": "navio"}); _fechar_janela()))
	if avariado or vida_n < vmax:
		acoes.add_child(_acao("Consertar", "cs_desmontar", func(): m.rede("veiculo", {"acao": "consertar_navio"})))
	# Carregar/Descarregar o carrinho inteiro de uma vez saiu (André 2026-11-30, remoção aprovada: "carregar e descarregar
	# o mercante só por cima"): os packs vão nas costas pela prancha, ou com os recrutas (De Carrinho, Pra Mercante)
	if no_leme:
		acoes.add_child(_acao("Sair do leme", "it_navio", func(): m.rede("veiculo", {"acao": "largar_leme", "suave": 1}); _fechar_janela()))
		acoes.add_child(_acao("Descer", "it_navio", func(): m.rede("veiculo", {"acao": "descer"}); _fechar_janela()))
	else:
		acoes.add_child(_acao("Guardar", "topo_mochila", func(): m.rede("veiculo", {"acao": "guardar", "k": "navio"}); _fechar_janela()))
	if avariado or vida_n < vmax:
		vb.add_child(_custo_icones("Consertar o casco" + (" avariado" if avariado else ""), V.navio.get("consertoQuebrado" if avariado else "consertoParcial", {"lenha": 10})))
	if c is Dictionary and not cp.is_empty():
		vb.add_child(_rotulo("Carrinho: %d packs. Leve pela prancha nas costas, ou mande os recrutas (De Carrinho, Pra Mercante)." % cp.size(), 12, Color("#a89a80")))
	m.hud.bloqueado = true
	await get_tree().process_frame
	if is_instance_valid(pc):
		pc.position = (pc.get_viewport_rect().size - pc.size) * 0.5

func _tirar_porao(i: int) -> void:
	if m.P.prog.get("pack") is Dictionary:
		m.hud.aviso("Você já tem um pack nas costas")
		return
	m.rede("pack", {"acao": "tirar_porao", "i": i})

func _por_porao() -> void:
	if not (m.P.prog.get("pack") is Dictionary):
		m.hud.aviso("Traga um pack nas costas pra pôr no porão")
		return
	m.rede("pack", {"acao": "por_porao"})

# janelinha simples de opções (a mesma cara da janela do NPC)
var _jan: CanvasLayer
func _janela(titulo: String, ops: Array) -> void:
	if not (_jan and is_instance_valid(_jan)):
		_aberta_ms = Time.get_ticks_msec()
	_jan_carrinho = false
	_jan_navio = false
	if _jan:
		_jan.queue_free()
	_jan = CanvasLayer.new()
	_jan.layer = 16
	add_child(_jan)
	var fundo := ColorRect.new()
	fundo.color = Color(0, 0, 0, 0.35)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.gui_input.connect(_toque_fundo)
	_jan.add_child(fundo)
	var pc := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.12, 0.09, 0.06, 0.95)
	sb.border_color = Color(0.85, 0.7, 0.4)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(16)
	sb.set_content_margin_all(14)
	pc.add_theme_stylebox_override("panel", sb)
	pc.set_anchors_preset(Control.PRESET_CENTER)
	_jan.add_child(pc)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 6)
	pc.add_child(vb)
	var lt := Label.new()
	lt.text = Idioma.frase(titulo)
	lt.add_theme_font_size_override("font_size", 17)
	lt.add_theme_color_override("font_color", Color("#ffe7a8"))
	vb.add_child(lt)
	for o in ops:
		var b := Button.new()
		b.text = Idioma.frase(str(o[0]))
		b.focus_mode = Control.FOCUS_NONE
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.custom_minimum_size = Vector2(320, 38)
		b.add_theme_font_size_override("font_size", 15)
		var fn: Callable = o[1]
		b.pressed.connect(func(): fn.call(); _fechar_janela())
		vb.add_child(b)
	var sair := Button.new()
	sair.text = "Fechar"
	sair.focus_mode = Control.FOCUS_NONE
	sair.custom_minimum_size = Vector2(320, 38)
	sair.pressed.connect(_fechar_janela)
	vb.add_child(sair)
	m.hud.bloqueado = true
	await get_tree().process_frame
	pc.position = (pc.get_viewport_rect().size - pc.size) * 0.5

# tocar fora da janela fecha. No PC (André 2026-11-14: "no pc qd clico no botao de açao nada acontece") o clique do
# mouse vira toque (emulate_touch_from_mouse): o toque abre a janela pelo botão da HUD e o mesmo clique, logo depois,
# cai no fundo novo e fechava na hora. Nos primeiros 0,3 s da janela o fundo não fecha.
var _aberta_ms := 0
func _toque_fundo(ev: InputEvent) -> void:
	if ev is InputEventMouseButton and ev.pressed and Time.get_ticks_msec() - _aberta_ms > 300:
		_fechar_janela()

func _fechar_janela() -> void:
	_jan_palete = ""
	_jan_carrinho = false
	_jan_navio = false
	if _jan:
		_jan.queue_free()
		_jan = null
	if not m.menu.aberto():
		m.hud.bloqueado = false

# ---------- palete de packs (André 2026-11-23: "quando chegar perto do pallet, apareceu o botão de interação ... abre
# aquele menu igualzinho do carrinho, e eu boto os packs lá, ou tiro") ----------
# Paletes encostados formam um grupo só (os encaixados lado a lado): a janela mostra todos os lugares do grupo, 5 por
# palete. Tocar num pack = pegar nas costas; num lugar vazio = pôr o das costas (o servidor confere: shared/transporte.js
# palete_por e pegar; só o clã dono da base pega).
var _jan_palete := "" # id de um palete do grupo aberto ("" = fechada)
var _pal_ass := ""
func _paletes() -> Array:
	var l := []
	if m.construcao == null:
		return l
	for id in m.construcao.lotes:
		for p in m.construcao.lotes[id].pecas:
			if str(p.k) == "palete":
				l.append(p)
	return l

func palete_perto(x: float, z: float) -> String:
	var dm: float = float(m.P.dados.get("palete", {}).get("perto", 2.2)) + 0.6
	var id := ""
	for p in _paletes():
		var d := Vector2(float(p.x) - x, float(p.z) - z).length()
		if d < dm:
			dm = d
			id = str(p.id)
	return id

# o grupo do palete id: os que se encostam (lado com lado, na mesma direção ou não)
func _grupo_palete(id: String) -> Array:
	var todos := _paletes()
	var grupo := []
	var fila := []
	for p in todos:
		if str(p.id) == id:
			fila.append(p)
	while not fila.is_empty():
		var a = fila.pop_back()
		if grupo.has(a):
			continue
		grupo.append(a)
		var ra: Rect2 = m.construcao.ret_peca("palete", float(a.x), float(a.z), int(a.r)).grow(0.12)
		for b in todos:
			if not grupo.has(b) and ra.intersects(m.construcao.ret_peca("palete", float(b.x), float(b.z), int(b.r))):
				fila.append(b)
	grupo.sort_custom(func(a, b): return float(a.x) + float(a.z) * 0.001 < float(b.x) + float(b.z) * 0.001)
	return grupo

func _lugares_palete(p) -> Array:
	var l := []
	for q in m.P.dados.get("palete", {}).get("lugar", []):
		var a := float(q[0])
		var b := float(q[1])
		l.append(Vector2(float(p.x) + b, float(p.z) + a) if int(p.r) % 2 == 1 else Vector2(float(p.x) + a, float(p.z) + b))
	return l

# os packs do grupo, lugar por lugar: [{p, sl, g, k}] (g "" = vazio)
func _lugares_grupo(id: String) -> Array:
	var r := []
	for p in _grupo_palete(id):
		var lug := _lugares_palete(p)
		for sl in lug.size():
			var g := ""
			for gg in chao:
				if chao[gg].get("pal", false) and Vector2(chao[gg].x, chao[gg].z).distance_to(lug[sl]) < 0.12:
					g = gg
					break
			r.append({"p": str(p.id), "sl": sl, "g": g, "k": chao[g].k if g != "" else ""})
	return r

func _pal_assinatura() -> String:
	if _jan_palete == "":
		return ""
	var t := ""
	for e in _lugares_grupo(_jan_palete):
		t += e.g + ","
	return t + str(m.P.prog.get("pack") is Dictionary)

func abrir_palete(id: String) -> void:
	if id == "":
		return
	if _jan:
		_jan.queue_free()
	if not (_jan and is_instance_valid(_jan)):
		_aberta_ms = Time.get_ticks_msec()
	_jan_carrinho = false
	_jan_navio = false
	_jan_palete = id
	_pal_ass = _pal_assinatura()
	var lugares := _lugares_grupo(id)
	var cheios := 0
	for e in lugares:
		if e.g != "":
			cheios += 1
	_jan = CanvasLayer.new()
	_jan.layer = 16
	add_child(_jan)
	var fundo := ColorRect.new()
	fundo.color = Color(0, 0, 0, 0.35)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.gui_input.connect(_toque_fundo)
	_jan.add_child(fundo)
	var pc := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.12, 0.09, 0.06, 0.96)
	sb.border_color = Color(0.85, 0.7, 0.4)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(16)
	sb.set_content_margin_all(14)
	pc.add_theme_stylebox_override("panel", sb)
	_jan.add_child(pc)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	pc.add_child(vb)
	var topo := HBoxContainer.new()
	topo.add_theme_constant_override("separation", 10)
	vb.add_child(topo)
	topo.add_child(_icone(m.hud.icone("cs_palete"), 40))
	var tv := VBoxContainer.new()
	tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(tv)
	var n_pal: int = lugares.size() / max(1, (m.P.dados.get("palete", {}).get("lugar", [1, 1, 1, 1, 1]) as Array).size())
	tv.add_child(_rotulo("Paletes de packs" if n_pal > 1 else "Palete de packs", 18, Color("#ffe7a8")))
	tv.add_child(_barra(float(cheios) / float(max(1, lugares.size())), Color("#6fb7c9"), "Carga %d/%d packs" % [cheios, lugares.size()], 300))
	var x := Button.new()
	x.text = "✕"
	x.focus_mode = Control.FOCUS_NONE
	x.custom_minimum_size = Vector2(44, 44)
	x.add_theme_font_size_override("font_size", 20)
	x.pressed.connect(_fechar_janela)
	topo.add_child(x)
	var sc := ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.custom_minimum_size = Vector2(5 * 80, min(3, int(ceil(lugares.size() / 5.0))) * 80)
	vb.add_child(sc)
	var grade := GridContainer.new()
	grade.columns = 5
	grade.add_theme_constant_override("h_separation", 8)
	grade.add_theme_constant_override("v_separation", 8)
	sc.add_child(grade)
	for e in lugares:
		if e.g != "":
			var k := str(e.k)
			var nome := Idioma.frase(str(PK.get(k, {}).get("nome", "Pack"))).replace("Pack de ", "").trim_suffix(" Pack")
			var g: String = e.g
			grade.add_child(_slot(Vector2(72, 72), m.hud.icone("it_pack"), nome, Color(str(PK.get(k, {}).get("cor", "#a0703a"))), func(): _tirar_palete(g)))
		else:
			var pid: String = e.p
			var sl: int = e.sl
			grade.add_child(_slot(Vector2(72, 72), null, "vazio", Color(0.5, 0.42, 0.3), func(): _por_palete(pid, sl)))
	vb.add_child(_rotulo("Toque num pack pra pegar nas costas; num lugar vazio pra pôr o das costas. No palete o pack não some.", 12, Color("#a89a80")))
	m.hud.bloqueado = true
	await get_tree().process_frame
	if is_instance_valid(pc):
		pc.position = (pc.get_viewport_rect().size - pc.size) * 0.5

func _tirar_palete(g: String) -> void:
	if m.P.prog.get("pack") is Dictionary:
		m.hud.aviso("Você já tem um pack nas costas")
		return
	m.rede("pack", {"acao": "pegar", "g": g})
	m.sons.tocar("pano", -8.0)

func _por_palete(pid: String, sl: int) -> void:
	if not (m.P.prog.get("pack") is Dictionary):
		m.hud.aviso("Traga um pack nas costas pra pôr no palete")
		return
	m.rede("pack", {"acao": "palete_por", "p": pid, "sl": sl})
	m.sons.tocar("pano", -8.0)

# ---------- Atracar (André 2026-12-07) ----------
var _pode_atracar := false # no leme perto de um lugar livre do cais (o servidor diz na foto, veic[10])
func usar_atracar() -> void:
	if m.mov.veiculo.get("k", "") != "navio" or m.mov.veiculo.has("auto"):
		return
	m.rede("veiculo", {"acao": "atracar"})

# ---------- Destravar (André 2026-12-17: "um botão pra meio que resumonar o navio ou carrinho quando estiver travado") ----------
# O botão aparece dirigindo o carrinho ou no leme do navio parado há DESTRAVA_PARADO s, ou a pé perto do meu carrinho ou
# navio parado (shared/dados.js DESTRAVAR.perto). O servidor confere tudo (recarga, combate, inimigo perto), faz a barra
# de DESTRAVAR.barra s (dano cancela) e põe o veículo no lugar livre mais perto, até DESTRAVAR.raio m, com a carga dentro.
const DESTRAVA_PARADO := 1.0 # s parado dirigindo até o botão aparecer
var destrava := {} # barra em andamento: {"t": s, "dur": s, "k": "navio"|"carrinho"}
var _destrava_k := "" # o veículo que o botão destrava agora ("" = botão escondido)
var _parado_t := 0.0
var _parado_p := Vector2.ZERO
func destrava_ativo() -> bool:
	return not destrava.is_empty()
func destrava_prog() -> float:
	return clampf(float(destrava.t) / maxf(0.1, float(destrava.dur)), 0.0, 1.0) if destrava_ativo() else -1.0
func destrava_txt() -> String:
	return "Destravando o navio" if destrava.get("k", "") == "navio" else "Destravando o carrinho"
func usar_destravar() -> void:
	if _destrava_k == "" and not destrava_ativo():
		return
	m.rede("veiculo", {"acao": "destravar", "k": destrava.get("k", _destrava_k)}) # de novo durante a barra: desiste
# qual veículo o botão destrava (a cada 0,25 s, junto com os outros botões)
func _qual_destrava(meu_k: String, hp: Vector3, passo: float) -> String:
	if meu_k == "carrinho" or meu_k == "navio":
		var p := Vector2(m.mov.x, m.mov.z)
		if p.distance_to(_parado_p) > 0.15 or m.mov.veiculo.has("auto"):
			_parado_t = 0.0
			_parado_p = p
		else:
			_parado_t += passo
		return meu_k if _parado_t >= DESTRAVA_PARADO else ""
	_parado_t = 0.0
	if meu_k != "" or not m.mov.chao:
		return ""
	var perto: Dictionary = m.P.dados.get("destravar", {}).get("perto", {"carrinho": 6.0, "navio": 18.0})
	var melhor := ""
	var dm := INF
	for k in ["carrinho", "navio"]:
		var v = m.P.prog.get(k)
		var c = v.get("chao") if v is Dictionary else null
		if not c is Dictionary:
			continue
		var d := Vector2(float(c.x) - hp.x, float(c.z) - hp.z).length()
		if d <= float(perto.get(k, 6.0)) and d < dm:
			dm = d
			melhor = k
	return melhor
func _evento_destrava(ev: Dictionary) -> void:
	var fase := str(ev.get("fase", ""))
	if fase == "comeca":
		destrava = {"t": 0.0, "dur": float(ev.get("dur", 5.0)), "k": str(ev.get("k", ""))}
		m.sons.tocar("pano", -8.0)
		return
	destrava = {}
	if fase != "feito":
		return
	if ev.has("x") and m.mov.veiculo.get("k", "") == str(ev.get("k", "")): # no leme ou dirigindo: vou junto com o veículo
		m.mov.veiculo.erase("auto")
		m.mov.veiculo.v = 0.0
		m.mov.x = float(ev.x)
		m.mov.z = float(ev.z)
		m.mov.ry = float(ev.get("ry", m.mov.ry))
		if str(ev.k) == "carrinho":
			m.mov.y = float(ev.get("y", m.mov.y))
		m.mov.vx = 0.0
		m.mov.vz = 0.0
	_parado_t = 0.0
	if m.fx:
		m.fx.fumaca_chao(m.mov.x, m.mov.z, 2.0, 18, "d8d2c4", 1.0)

# o navio parou no lugar (andar.gd _atracar_auto): larga o leme ali (o servidor confere e amarra, sem pular)
func atracou() -> void:
	m.rede("veiculo", {"acao": "largar_leme", "ja": 1})

# ---------- botão do veículo ----------
func usar_botao() -> void:
	match _botao_estado:
		"descer":
			m.rede("veiculo", {"acao": "descer"})
		"carrinho":
			abrir_carrinho()
		"navio":
			abrir_navio()
		"palete":
			abrir_palete(palete_perto(m.heroi.position.x, m.heroi.position.z))
		"barquinho":
			m.rede("veiculo", {"acao": "colocar", "k": "barquinho"})

func pegar_pack() -> void:
	if _perto_g != "":
		m.rede("pack", {"acao": "pegar", "g": _perto_g})
		m.sons.tocar("pano", -8.0)

func _estado_botao() -> String:
	var hp: Vector3 = m.heroi.position
	if not m.mov.veiculo.is_empty():
		return "navio" if m.mov.veiculo.k == "navio" and _abrir_do_leme else "descer"
	if m.mov.na_dungeon(hp.x, hp.z, hp.y): # na dungeon não tem veículo; o parado lá em cima não conta (André 2026-12-26)
		return ""
	var p: Dictionary = m.P.prog
	var c = p.get("carrinho")
	if c is Dictionary and _perto_de(c.get("chao"), hp.x, hp.z, float(V.carrinho.perto)):
		return "carrinho"
	var nv = p.get("navio")
	if nv is Dictionary and dist_casco(nv.get("chao"), hp.x, hp.z) <= float(V.navio.get("casco", 3.0)):
		return "navio"
	if palete_perto(hp.x, hp.z) != "":
		return "palete"
	# dentro de caverna/dungeon não tem barco (o Coração de Cristal fica debaixo do mar; André 2026-12-07)
	if m.P.contar("barquinho") > 0 and not m.terreno.na_cais(hp.x, hp.z) and m.terreno.dentro_caverna(hp.x, hp.z, hp.y + 0.3).is_empty() and _agua_perto(hp.x, hp.z, float(V.barquinho.fundo)):
		return "barquinho"
	return ""
var _abrir_do_leme := true # no leme o botão abre a janela do navio (porão e Ancorar), André 2026-11-21

func _agua_perto(x: float, z: float, fundo: float) -> bool:
	for r in [1.0, 2.5, 4.0]:
		for i in 8:
			var a := float(i) * TAU / 8.0
			var L: Dictionary = m.terreno.no_lago(x + sin(a) * r, z + cos(a) * r)
			if not L.is_empty() and float(L.fundo) >= fundo:
				return true
	return false

# ---------- o que vem do servidor ----------
# foto: carga = {packs: [[g, k, x, z]], veic: [[tipo, dono, x, z, ry, nv, packs, quebrado, dirigindo]]}
func atualizar(carga) -> void:
	if not (carga is Dictionary):
		return
	var vistos := {}
	for e in carga.get("packs", []):
		var g := str(e[0])
		vistos[g] = true
		if not chao.has(g):
			var no := modelo_pack(str(e[1]))
			m.add_child(no)
			var x := float(e[2])
			var z := float(e[3])
			# em cima do palete de packs (5º número = 1, André 2026-11-23): sobe a altura do palete e fica alinhado
			var no_palete: bool = (e as Array).size() > 4 and int(e[4]) == 1
			no.position = Vector3(x, m.terreno.altura(x, z) + (float(m.P.dados.get("palete", {}).get("alto", 0.16)) if no_palete else 0.0), z)
			no.rotation.y = 0.0 if no_palete else fmod(x * 7.0, TAU)
			chao[g] = {"no": no, "k": str(e[1]), "x": x, "z": z, "pal": no_palete}
	if _jan_palete != "" and _jan and is_instance_valid(_jan) and _pal_assinatura() != _pal_ass:
		abrir_palete.call_deferred(_jan_palete)
	for g in chao.keys():
		if not vistos.has(g):
			chao[g].no.queue_free()
			chao.erase(g)
	var vv := {}
	if carga.has("nomes") and carga.nomes is Dictionary: # nome e raça dos donos (de tempos em tempos; o app guarda)
		for k in carga.nomes:
			nomes_donos[str(k)] = carga.nomes[k]
	var eu := str(m.online.meu_id) if m.online and "meu_id" in m.online else ""
	for e in carga.get("veic", []):
		var tipo := str(e[0])
		var dono := str(e[1])
		var chave := tipo + ":" + dono
		vv[chave] = true
		var v: Dictionary = veic.get(chave, {})
		var nv := int(e[5])
		if v.is_empty() or int(v.get("nv", 0)) != nv:
			if not v.is_empty():
				_guardar_veic(v)
			v = _tirar_veic(tipo, nv)
			if v.is_empty():
				var no: Node3D = veiculo_no(tipo, nv)
				m.add_child(no)
				v = {"no": no, "tipo": tipo, "nv": nv}
			v.dono = dono
			veic[chave] = v
		v.x = float(e[2])
		v.z = float(e[3])
		v.ry = float(e[4])
		v.dirigindo = int(e[8]) == 1
		v.quebrado = int(e[7]) == 1
		v.eu = dono == eu
		v.vida_pct = int(e[11]) if (e as Array).size() > 11 else 100 # % de vida (servidor, shared/transporte.js fotoCarga)
		v.seguro = (e as Array).size() > 12 and int(e[12]) == 1 # na zona segura: ninguém mira
		v.n_packs = (e[6] as Array).size()
		_placa(v, chave)
		if tipo == "c":
			_por_packs(v.no, e[6], 2, Vector2(0.62, 0.55), 0.6)
		elif tipo == "n":
			_por_packs(v.no, e[6], 4, Vector2(0.62, 0.55), 0.0)
			v.n_packs = (e[6] as Array).size()
			var atr: int = int(e[9]) if (e as Array).size() > 9 else 0 # atracado no cais: o lado da prancha (André 2026-11-30)
			if v.eu:
				_pode_atracar = (e as Array).size() > 10 and int(e[10]) == 1 # no leme perto do lugar do cais (botão Atracar)
			if atr != int(v.get("atr", 0)) or not v.has("atr"):
				v.atr = atr
				for lado in [-1, 1]:
					var pr: Node3D = v.no.get_node_or_null("corpo/prancha_%d" % lado)
					if pr:
						pr.visible = atr == lado
	for k in veic.keys():
		if not vv.has(k):
			_guardar_veic(veic[k])
			veic.erase(k)

# ---------- placa e alvo do carrinho e do mercante (André 2026-12-07: "tem que acrescentar target ao carrinho e ao
# mercante para a gente poder mirar. Pelo menos eles miram, mas eu não consigo. E o nome de quem é o proprietário") ----------
# Placa: o nome do dono em cima do veículo, como nos heróis (main.gd barra_vida), com a barra de vida quando apanhou.
# Cor: o meu verde; dos outros a mesma do nome dos heróis (online.gd cor_nome: minha raça azul, a outra vermelho). Some a 60 m como os nomes dos heróis.
# Alvo: o carrinho PARADO e o mercante da outra raça, com ou sem pack (André 2026-12-07), fora da zona segura, com
# eu na zona de guerra: a MESMA regra dos bots (o servidor confere tudo de novo: shared/transporte.js veiculoAtacavel).
# O alvo é um ponto (nó vazio filho do main.gd, como o corpo dos outros) que fica no veículo; no mercante, no costado
# mais perto do herói (13 m de navio: a espada alcança a lateral, não o meio). Atualizado 10 vezes por segundo.
var nomes_donos := {} # id do dono -> [nome, raça] (foto, carga.nomes)
const PLACA_Y := {"c": 2.05, "n": 3.6}
const COR_MEU := Color(0.72, 1.0, 0.7)
const COR_ALIADO := Color(0.78, 0.9, 1.0)
const COR_INIMIGO := Color(1.0, 0.55, 0.45)
func _raca_dono(dono: String) -> String:
	var d = nomes_donos.get(dono)
	if d is Array and d.size() > 1:
		return str(d[1])
	var o = m.online.outros.get(dono) if m.online else null
	return str(o.get("raca", "")) if o is Dictionary else ""

func _mesma_raca(r: String) -> bool: # o app guarda "" para a Chama (online.gd eu_raca)
	var a := "" if r == "chama" else r
	var b := "" if str(m.online.eu_raca) == "chama" else str(m.online.eu_raca)
	return a == b

func _placa(v: Dictionary, _chave: String) -> void:
	if not (v.tipo == "c" or v.tipo == "n"):
		return
	# FPS: a foto chega 20 vezes por segundo para cada veículo; o texto e a cor só mudam quando muda o dono, o nome ou a
	# minha raça, e a barra só quando muda a vida
	var d = nomes_donos.get(str(v.dono))
	var nome: String = str(d[0]) if d is Array and d.size() > 0 else ""
	var k: String = str(v.dono) + "|" + nome + "|" + str(m.online.eu_raca if m.online else "") + ("|eu" if v.eu else "")
	if not is_instance_valid(v.get("placa")) or v.get("placa_no") != v.no:
		for f in v.no.get_children(): # veio da guarda com a placa de outro dono: refaz
			if f.has_meta("placa"):
				f.queue_free()
		var antes: int = v.no.get_child_count()
		var barra: MeshInstance3D = m.barra_vida(v.no, "", COR_INIMIGO)
		m.nome_legivel(v.no)
		var y: float = PLACA_Y[v.tipo]
		for i in range(antes, v.no.get_child_count()):
			var f: Node3D = v.no.get_child(i)
			f.set_meta("placa", true)
			f.position.y = y
			if f is Label3D:
				v.placa = f
				f.no_depth_test = v.tipo == "n" # no mercante a vela tapava o nome
		v.placa_no = v.no
		v.barra = barra
		v.barra_fundo = barra.get_parent().get_child(barra.get_index() - 1)
		v.placa_k = ""
		v.placa_pct = -1
	if v.placa_k != k:
		v.placa_k = k
		var cor: Color = COR_MEU if v.eu else m.online.cor_nome(_raca_dono(str(v.dono))) if m.online else COR_ALIADO # a mesma cor do nome dos heróis
		v.placa_txt = "" if nome == "" else (Idioma.t("Carrinho de %s") if v.tipo == "c" else Idioma.t("Mercante de %s")) % nome
		v.placa.text = v.placa_txt
		v.placa.modulate = cor
		(v.barra.material_override as StandardMaterial3D).albedo_color = cor.darkened(0.15)
		v.placa_pct = -1
	var pct: int = int(v.get("vida_pct", 100)) if not v.quebrado else 100
	if pct != v.placa_pct:
		v.placa_pct = pct
		v.barra.visible = pct < 100
		v.barra_fundo.visible = pct < 100
		v.barra.scale.x = maxf(0.001, pct / 100.0)

# pode mirar agora (a mesma conta do servidor, só para o app não oferecer o que o servidor recusa)
func _atacavel(v: Dictionary) -> bool:
	if v.eu or v.quebrado or v.seguro or not (m.online and m.online.ligado and m.online.eu_guerra):
		return false
	if v.tipo == "c" and v.dirigindo: # quem dirige é gente: mira nele (o carrinho apanha por ele)
		return false
	if not (v.tipo == "c" or v.tipo == "n") or not v.no.visible:
		return false
	var dono := str(v.dono)
	if not nomes_donos.has(dono) and not m.online.outros.has(dono): # ainda não sei a raça do dono
		return false
	return not _mesma_raca(_raca_dono(dono))

func _alvo_de(v: Dictionary) -> Dictionary:
	if not v.has("alvo"):
		var p := Node3D.new()
		p.name = "alvo_veic"
		p.scale = Vector3.ONE * (2.4 if v.tipo == "c" else 1.4) # a marca no chão (combate.gd marcar) em volta do carrinho
		m.add_child(p)
		var id := "veic:%s:%s" % [str(v.tipo), str(v.dono)]
		v.alvo = {"no": p, "estado": "vivo", "duelo": true, "veic": true, "id": id, "tipo_v": str(v.tipo), "dono": str(v.dono)}
	return v.alvo

func _soltar_alvo(v: Dictionary) -> void:
	if v.has("alvo"):
		v.alvo.estado = "morto"
		if is_instance_valid(v.alvo.no):
			v.alvo.no.queue_free()
		v.erase("alvo")

var _alvo_t := 0.0
# 10 vezes por segundo: os alvos de veículo seguem o veículo (e o costado mais perto do herói)
func _passo_alvos(dt: float) -> void:
	_alvo_t -= dt
	if _alvo_t > 0.0:
		return
	_alvo_t = 0.1
	var hp: Vector3 = m.heroi.position
	for chave in veic:
		var v: Dictionary = veic[chave]
		if not _atacavel(v):
			if v.has("alvo"):
				v.alvo.estado = "morto"
				v.alvo.no.visible = false
			continue
		var a := _alvo_de(v)
		a.estado = "vivo"
		a.no.visible = true
		var c: Vector3 = v.no.global_position
		if v.tipo == "n": # costado mais perto (shared/transporte.js pontoCasco; mesmas medidas do convés: _nav_largura)
			var s := sin(float(v.ry))
			var co := cos(float(v.ry))
			var dx: float = hp.x - c.x
			var dz: float = hp.z - c.z
			var lz: float = clampf(dx * s + dz * co, -NAV_L + 0.1, NAV_L - 0.6)
			var w: float = _nav_largura(lz, NAV_CONVES) + 0.28
			var lx: float = clampf(dx * co - dz * s, -w, w)
			a.no.position = Vector3(c.x + lx * co + lz * s, clampf(hp.y, c.y, c.y + NAV_CONVES + 1.0), c.z - lx * s + lz * co)
		else:
			a.no.position = Vector3(c.x, c.y, c.z)

# o alvo de veículo mais perto (main.gd mais_perto: só quando não tem monstro nem gente)
func alvo_veic(pos: Vector3, max_d: float, filtro := Callable()):
	var melhor = null
	var md := max_d
	for chave in veic:
		var v: Dictionary = veic[chave]
		if not v.has("alvo") or str(v.alvo.estado) == "morto":
			continue
		var d: float = v.alvo.no.position.distance_to(pos)
		if d < md and (not filtro.is_valid() or filtro.call(v.alvo.no.position)):
			md = d
			melhor = v.alvo
	return melhor

# todos os alvos de veículo até max_d (botão Trocar alvo e o toque na tela)
func alvos_veic(pos: Vector3, max_d: float) -> Array:
	var l: Array = []
	for chave in veic:
		var v: Dictionary = veic[chave]
		if v.has("alvo") and str(v.alvo.estado) != "morto" and v.alvo.no.position.distance_to(pos) <= max_d:
			l.append(v.alvo)
	return l

func _veic_do_alvo(e) -> Dictionary:
	if not (e is Dictionary) or not e.get("veic", false):
		return {}
	var v: Dictionary = veic.get(str(e.tipo_v) + ":" + str(e.dono), {})
	return v if v.get("alvo") == e else {}

# main.gd alvo_pk_ok: o veículo mirado ainda vale
func alvo_valido(e) -> bool:
	var v := _veic_do_alvo(e)
	return not v.is_empty() and str(e.estado) != "morto" and _atacavel(v)

# alvo_quadro.gd: o quadro do alvo à esquerda (nome do dono e vida em %)
func quadro(e) -> Dictionary:
	var v := _veic_do_alvo(e)
	if v.is_empty() or str(e.estado) == "morto":
		return {}
	return {"nome": str(v.get("placa_txt", "")) if str(v.get("placa_txt", "")) not in ["", "-"] else Idioma.frase("Carrinho de carga" if v.tipo == "c" else "Navio mercante"),
		"nivel": 0, "vida": float(v.get("vida_pct", 100)), "max": 100.0, "cor": COR_INIMIGO}

# o servidor confirmou um golpe no veículo (evento "dano" com alvo "veic:..."): o número sai em cima dele
func dano(ev: Dictionary, meu: bool) -> void:
	var a := str(ev.alvo).split(":", true, 2)
	if a.size() < 3:
		return
	var v: Dictionary = veic.get(a[1] + ":" + a[2], {})
	if v.is_empty():
		return
	var p: Vector3 = v.alvo.no.position if v.has("alvo") else v.no.global_position
	var crit: bool = ev.get("crit", false) == true
	m.fx.numero(p + Vector3(0, 1.0, 0), ev.n, Color(1, 0.72, 0.25) if crit else Color(1, 0.95, 0.6), crit)
	if meu:
		m.trabalho.combate()

# Veículos guardados (André 2026-11-15, travadas): montar carrinho, barco ou navio é feito peça por peça aqui no jogo e
# levava ~240 ms num quadro no Poco X7 toda vez que um aparecia (rx:carga). Quem sai da visão fica escondido e o
# próximo do mesmo tipo e nível usa o mesmo, como os corpos dos jogadores (online.gd _soltar_corpo).
const VEIC_GUARDADOS := 2
var _veic_guardados := {} # "tipo:nv" -> [v]
func _guardar_veic(v: Dictionary) -> void:
	_soltar_alvo(v) # o alvo de mirar era do dono de antes
	if not is_instance_valid(v.get("no")):
		return
	var k := "%s:%d" % [str(v.tipo), int(v.nv)]
	var l: Array = _veic_guardados.get(k, [])
	if l.size() >= VEIC_GUARDADOS:
		v.no.queue_free()
		return
	v.no.visible = false
	v.dirigindo = false
	l.append(v)
	_veic_guardados[k] = l

# Registros do Poco X7 (2026-11-16, versão 2420, porto em -403,67): mesmo com a guarda acima, o PRIMEIRO barco ou navio
# visto ainda montava peça por peça num quadro (rx:carga 330 ms). Atrás da capa (aquecer.gd) nasce um de cada (o
# carrinho no nível do seu), aparece na frente da câmera (os materiais ficam prontos) e vai direto para a guarda.
func aquecer_em(p: Vector3, lado: Vector3) -> Array:
	var l: Array = []
	var nv := 1
	var c = m.P.prog.get("carrinho") if m.P and m.P.prog is Dictionary else null
	if c is Dictionary:
		nv = maxi(1, int(c.get("lv", 1)))
	var i := 0
	for par in [["c", nv], ["b", 1], ["n", 1]]:
		var no: Node3D = veiculo_no(par[0], par[1]) # o molde de cada um fica pronto aqui, atrás da capa
		m.add_child(no)
		no.global_position = p + lado * (float(i) - 1.0) * 4.0
		l.append({"no": no, "tipo": par[0], "nv": par[1]})
		i += 1
	return l

func guardar_aquecidos(l: Array) -> void:
	for v in l:
		_guardar_veic(v)

# Ronda 2026-12-08 (Poco do André, 08:45 às 10:21): a foto traz os veículos de todo mundo, em qualquer lugar do mapa, e cada
# carrinho ou navio novo era montado peça por peça (~110 nós, ~90 malhas) num quadro só: 284-319 ms (rx:carga). Agora
# o primeiro de cada tipo e nível vira o molde (fica fora do mundo) e os outros saem cópia dele: nós novos com as mesmas
# malhas e materiais (no PC, 2-4 ms a cópia contra 6-52 ms montando). A lista das rodas (meta "rodas") aponta para as
# rodas do molde: a cópia ganha a dela, achada pelos mesmos índices dos filhos.
var _moldes := {} # "tipo:nv" -> [molde (Node3D fora da árvore), caminhos das rodas (índices dos filhos)]
func veiculo_no(tipo: String, nv: int) -> Node3D:
	var k := "%s:%d" % [tipo, nv]
	var e = _moldes.get(k)
	if e == null or not is_instance_valid(e[0]):
		var molde: Node3D = modelo_carrinho(nv) if tipo == "c" else modelo_barquinho() if tipo == "b" else modelo_navio()
		var cam: Array = []
		for piv in molde.get_meta("rodas", []):
			cam.append(_indices_ate(molde, piv))
		e = [molde, cam]
		_moldes[k] = e
	var no: Node3D = (e[0] as Node3D).duplicate()
	if not (e[1] as Array).is_empty():
		var rodas: Array = []
		for c: PackedInt32Array in e[1]:
			var n: Node = no
			for i in c:
				n = n.get_child(i)
			rodas.append(n)
		no.set_meta("rodas", rodas)
	return no

func _indices_ate(raiz: Node, n: Node) -> PackedInt32Array:
	var l := PackedInt32Array()
	while n != raiz:
		l.insert(0, n.get_index())
		n = n.get_parent()
	return l

func _notification(what: int) -> void:
	if what == NOTIFICATION_PREDELETE: # os moldes ficam fora da árvore: saem junto com o transporte
		for k in _moldes:
			if is_instance_valid(_moldes[k][0]):
				(_moldes[k][0] as Node).free()
		_moldes.clear()

func _tirar_veic(tipo: String, nv: int) -> Dictionary:
	var l: Array = _veic_guardados.get("%s:%d" % [tipo, nv], [])
	while not l.is_empty():
		var v: Dictionary = l.pop_back()
		if is_instance_valid(v.get("no")):
			v.no.visible = true
			v.vel = 0.0
			v.erase("partes") # as caixas do carrinho são refeitas no lugar novo
			v.erase("parado_k") # e assenta de novo no lugar novo (_assentado)
			v.erase("pula_dt") # FPS parte 34: o tempo somado do escondido era do dono de antes
			v.erase("movel")
			if v.has("pontos"):
				v.pontos = [] # o rastro do barco começa de novo onde ele aparece
			return v
	return {}

# morreu dirigindo (André 2026-12-08: "quando eu morro na água, no barco ou no mercante, renasço dentro da terra e não
# consigo sair"): o servidor solta o veículo na morte (shared/transporte.js morreuComCarga) sem mandar "desceu"; o app
# seguia achando que estava no barquinho/navio e, renascido no totem em terra, o barco prendia o herói na altura da água
# (debaixo do chão) sem poder sair dela. Na morte e ao levantar o app desce do veículo como o servidor.
func soltar_na_morte() -> void:
	if m.mov.veiculo.is_empty() and not m.P.dirigindo_carrinho and not m.P.dirigindo_navio:
		return
	m.mov.veiculo = {}
	m.P.dirigindo_carrinho = false
	m.P.dirigindo_navio = false
	m.P.carrinho_no_mundo()
	comb_local = -1.0
	if _jan_carrinho or _jan_navio:
		_fechar_janela()

func evento(ev: Dictionary) -> void:
	match str(ev.get("acao", "")):
		"destrava": # botão Destravar: começou a barra, cancelou ou o veículo apareceu no lugar livre (André 2026-12-17)
			_evento_destrava(ev)
		"atracar": # o servidor escolheu o lugar: o navio desliza até lá (andar.gd _atracar_auto)
			if m.mov.veiculo.get("k", "") != "navio":
				return
			m.mov.veiculo.auto = {"pts": [Vector2(float(ev.ax), float(ev.az)), Vector2(float(ev.x), float(ev.z))], "ry": float(ev.ry),
				"vel": float(ev.get("vel", 2.6)), "i": 0, "v": maxf(0.0, float(m.mov.veiculo.get("v", 0.0)))}
			if _jan_navio:
				_fechar_janela()
			m.hud.aviso("Atracando no cais...")
		"subiu":
			var k := str(ev.k)
			m.mov.x = float(ev.x)
			m.mov.z = float(ev.z)
			m.mov.ry = float(ev.get("ry", m.mov.ry))
			m.mov.vx = 0.0
			m.mov.vz = 0.0
			m.mov.veiculo = {"k": k, "v": 0.0}
			m.P.dirigindo_carrinho = k == "carrinho"
			m.P.dirigindo_navio = k == "navio"
			m.P.carrinho_no_mundo()
			m.mov.disparada = false
			comb_local = float(m.P.prog.get("carrinho", {}).get("comb", 0)) if k == "carrinho" else -1.0
			if m.montaria != null:
				m.montar_lobo(false, false)
			m.sons.tocar("pano", -6.0)
		"desceu":
			m.mov.veiculo = {}
			m.P.dirigindo_carrinho = false
			m.P.dirigindo_navio = false
			m.P.carrinho_no_mundo()
			m.mov.x = float(ev.x)
			m.mov.z = float(ev.z)
			if int(ev.get("leme", 0)) == 1: # largou o leme no meio da água: fica de pé no convés, atrás da roda
				m.mov.y = float(m.terreno.agua.nivel) + float(V.navio.solido.conves)
				m.mov.vy = 0.0
				comb_local = -1.0
				return
			if int(ev.get("nado", 0)) == 1: # desmontou o barquinho (ou guardou o navio pela mochila) na água: fica nadando ali
				m.mov.y = maxf(m.terreno.altura(m.mov.x, m.mov.z), float(m.terreno.agua.nivel) - 1.0)
				m.mov.vy = 0.0
				comb_local = -1.0
				return
			if str(ev.get("k", "")) == "carrinho": # o carrinho agora é sólido: desce do lado da cabine, não dentro dele
				var lado := _lado_livre(m.mov.x, m.mov.z, m.mov.ry)
				m.mov.x = lado.x
				m.mov.z = lado.y
			m.mov.y = m.terreno.altura(m.mov.x, m.mov.z)
			m.mov.vy = 0.0
			comb_local = -1.0
		"quebrou":
			m.mov.veiculo = {}
			m.P.dirigindo_carrinho = false
			m.P.carrinho_no_mundo()
			m.sons.tocar("arvore_queda", -6.0)
		"dano":
			if m.fx and m.fx.has_method("numero"):
				m.fx.numero(m.heroi.position + Vector3(0, 1.6, 0), "-%d %s" % [int(ev.n), "navio" if str(ev.get("k", "")) == "navio" else "carrinho"], Color("#ffb35a"))

# o "prog" chegou (o servidor é quem sabe): combustível de verdade
func prog_chegou() -> void:
	if m.conversa: # o pack saiu da barrinha ou foi entregue: material e botões refazem na janela do mercador
		m.conversa.atualizar_pack()
	if _jan_carrinho and _jan and is_instance_valid(_jan):
		abrir_carrinho.call_deferred() # a janela mostra o que o servidor mandou (combustível, packs, vida, nível)
	elif _jan_navio and _jan and is_instance_valid(_jan):
		abrir_navio.call_deferred() # o porão como o servidor mandou
	elif _jan_palete != "" and _jan and is_instance_valid(_jan) and _pal_assinatura() != _pal_ass:
		abrir_palete.call_deferred(_jan_palete) # o pack das costas foi/voltou
	var c = m.P.prog.get("carrinho")
	if c is Dictionary and m.mov.veiculo.get("k", "") == "carrinho":
		comb_local = float(c.get("comb", 0))

# combustível que o app conta enquanto dirige (o servidor gasta igual: 1 por metro)
func gastou(d: float) -> void:
	if comb_local >= 0.0:
		comb_local = maxf(0.0, comb_local - d)

func tem_combustivel() -> bool:
	return comb_local > 0.0

# ---------- quadro a quadro ----------
func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	if Engine.has_meta("lentidao"):
		var L = Engine.get_meta("lentidao")
		var us := Time.get_ticks_usec() - t0_parte
		L.soma("transporte", us) # média por quadro no resumo de cada minuto (FPS 08/12: a parte que mais pesava)
		if us >= 1000: # quadro lento (lentidao.gd)
			L.ev("transporte", t0_parte)

# FPS parte 33 (2026-12-14, Poco do André: o "transporte" pesa ~0,4 ms por quadro já com 0 a 1 veículo dirigido e sobe
# ~0,07 ms a cada um): µs de cada pedaço no resumo de cada minuto (lentidao.gd tr_pt, fora das "partes"). tr:veiculos = a
# volta pelos veículos e os recados; tr:gente = gente no convés, o herói no banco, as poses sentadas e os packs nas
# costas; o resto do "transporte" = alvos, botões e painel
func _pedaco(nome: String, t0: int) -> int:
	var agora := Time.get_ticks_usec()
	if Engine.has_meta("lentidao"):
		Engine.get_meta("lentidao").soma(nome, agora - t0)
	return agora

# FPS parte 36: no mesmo tr_pt, quantos veículos por quadro (a média do minuto: uma CONTAGEM, não µs) fizeram a conta
# inteira ao alcance da câmera (tela) e quantos desses estão longe do herói (tela_longe, além de VEIC_LONGE). Para saber
# quantos carrinhos o celular mostra de verdade com a conta de todo quadro
func _contar(nome: String, n: int) -> void:
	if Engine.has_meta("lentidao"):
		Engine.get_meta("lentidao").soma(nome, n)

# quantos veículos o app mexe e quantos estão sendo dirigidos (resumo de cada minuto, lentidao.gd)
func contagem() -> Vector2i:
	var n := 0
	for chave in veic:
		if veic[chave].dirigindo:
			n += 1
	return Vector2i(veic.size(), n)

func _process_parte(dt: float) -> void:
	if not destrava.is_empty():
		destrava.t = float(destrava.t) + dt
	_fitas_fora.clear() # as fitas escondidas no quadro passado já foram conferidas antes do desenho (ou não teve desenho)
	_veic_fora.clear() # os veículos também (_fora_alcance)
	if m.heroi == null or V.is_empty():
		return
	_passo_alvos(dt)
	# meu veículo segue o herói (o servidor manda a posição dele 20 vezes por segundo; a minha eu já sei)
	var hp: Vector3 = m.heroi.position
	var meu_k: String = m.mov.veiculo.get("k", "")
	var sentados := {} # id do jogador ("eu" = o herói) -> veículo onde ele está sentado (carrinho e barquinho)
	# carrinho sólido: as caixas do quadro passado saem do chão enquanto os carrinhos se mexem (o carrinho pisa no relevo,
	# não em cima dele mesmo) e voltam no fim, nas posições novas
	var moveis_novos: Array = []
	m.terreno.moveis = []
	var meu_no: Node3D = null # o carrinho/barco que eu dirijo
	var a_pe: bool = meu_k == "" and m.mov.chao and m.mov.esc == null and m.mov.vy <= 0.0
	var t_pd := Time.get_ticks_usec() # FPS parte 33: os pedaços do transporte no resumo (_pedaco)
	var quadro := Engine.get_process_frames() # FPS parte 34: o quadro de cada carrinho escondido (PULA_N)
	var n_tela := 0 # FPS parte 36: quantos fazem a conta inteira ao alcance da câmera neste quadro (_contar)
	var n_tela_longe := 0
	for chave in veic:
		var v: Dictionary = veic[chave]
		var no: Node3D = v.no
		# FPS (Poco do André, 08/12: parado na base Brasil, o "transporte" pesava 36 a 111 ms por segundo, com os carrinhos
		# dos líderes parados nas bases): carrinho parado que já assentou (_assentado) não tem nada para mexer no quadro, a
		# conta de baixo daria o mesmo. As caixas dele seguem no chão (terreno.gd moveis)
		if v.tipo == "c" and not v.dirigindo and _assentado(v, dt):
			if v.has("movel"):
				moveis_novos.append(v.movel)
				continue
			if _fora_alcance(v, no.position):
				_veic_fora.append(v)
				continue
			# assentou além do alcance da câmera (_fora_alcance) e a câmera chegou: a conta inteira já neste quadro
		# FPS parte 34 (2026-12-14, Poco do André: o "transporte" sobe ~0,07 ms por quadro a cada veículo dirigido, e as
		# caravanas dos bots andam quase sempre escondidas além de tudo o que a câmera pode mostrar, v.fora): o carrinho
		# dirigido escondido faz a conta inteira a cada PULA_N quadros (cada um no seu quadro), com o tempo somado (dtv).
		# Nos outros quadros ele só entra na lista dos escondidos (o _rever_fitas confere com a câmera logo antes do
		# desenho e mostra já o que ela alcança; aí a conta volta a ser todo quadro) e o motorista segue sentado. O que
		# aparece na tela e os meus seguem com a conta todo quadro, igual a antes.
		# FPS parte 38 (2026-12-14, PC com 18 veículos dirigidos como no Poco: os barcos e navios escondidos faziam a conta
		# inteira todo quadro, por causa do rastro): o barco dirigido escondido também faz a conta 1 quadro em PULA_N, desde
		# que o rastro dele também esteja escondido (fita.visible falso: nada dele na tela). O rastro ganha ponto só nesse
		# quadro (lá longe, além de ~500 m: a 30 quadros por segundo, os pontos ficam até ~0,2 m mais espaçados no barquinho e
		# ~0,4 m no navio, e somem com o tempo do rastro, RASTRO_VIDA). Nos outros quadros os pontos velhos saem como antes e
		# o barco entra nas listas do _rever_fitas com o último rastro: a câmera chegou, o barco e o rastro aparecem logo
		# antes do desenho e a conta volta a ser todo quadro.
		var dtv := dt
		if v.has("pula_dt"):
			dtv += float(v.pula_dt)
			v.erase("pula_dt")
		if v.dirigindo and not v.eu and v.get("fora", false) and (v.tipo == "c" or not _fita_na_tela(v)):
			if not v.has("pula_fase"):
				v.pula_fase = randi() % PULA_N
			if (quadro + int(v.pula_fase)) % PULA_N != 0:
				v.pula_dt = dtv
				_veic_fora.append(v)
				if v.has("fita_fora"):
					var pts_f: Array = v.fita_fora[1] # (a mesma lista do v.pontos, como no _rastro)
					while pts_f.size() > 0 and m.tempo - float(pts_f[0][2]) > RASTRO_VIDA:
						pts_f.pop_front()
					_fitas_fora.append(v)
				if v.tipo != "n" and m.online and m.online.outros.has(v.dono): # (no navio o piloto fica de pé no leme)
					sentados[str(v.dono)] = v
				continue
		var d2: float = Vector2(no.position.x - hp.x, no.position.z - hp.z).length_squared() # longe do herói (VEIC_LONGE)
		# em pé em cima dele (André 2026-11-13: "se tiver duas pessoas, um ficar em cima"): o herói vai junto. Só confere
		# até PISA_PERTO m (FPS 08/12): as caixas de qualquer veículo ficam a menos de 10 m do meio dele
		var pisa = null
		if a_pe and (v.tipo == "c" or v.tipo == "n") and v.has("partes") and d2 < PISA_PERTO * PISA_PERTO:
			for pt in v.partes:
				if absf(m.mov.y - Terreno.topo_parte(pt, m.mov.x, m.mov.z)) < 0.08:
					pisa = pt.qual
		var alvo := Vector3(v.x, 0, v.z)
		var ry: float = v.ry
		var dirigindo_eu: bool = v.eu and v.dirigindo and meu_k == _K_VEIC[v.tipo]
		if dirigindo_eu:
			alvo = Vector3(m.mov.x, 0, m.mov.z)
			ry = m.mov.ry
		elif v.dirigindo and m.online and m.online.outros.has(v.dono):
			var o: Dictionary = m.online.outros[v.dono]
			alvo = Vector3(o.no.position.x, 0, o.no.position.z)
			ry = o.no.rotation.y
			if v.tipo == "n": # o piloto está no leme, atrás do meio do navio (shared/transporte.js centroNavio)
				alvo -= Vector3(sin(ry), 0, cos(ry)) * float(V.navio.get("leme", NAV_LEME.z - 0.55))
		var agua: bool = v.tipo != "c"
		var longe: bool = not dirigindo_eu and d2 > VEIC_LONGE * VEIC_LONGE
		alvo.y = float(m.terreno.agua.nivel) - (0.25 if v.tipo == "n" else 0.0) if agua else _chao_veic(v, alvo.x, alvo.z, longe)
		# FPS parte 33 (2026-12-14, Poco do André: o "transporte" sobe ~0,07 ms por quadro a cada veículo dirigido, 14
		# dirigidos = 1,4 ms): pôr a posição ou o giro no nó passa por TODOS os nós do veículo (~90 malhas do carrinho), mesmo
		# escondido e mesmo com o mesmo valor. Agora só põe quando o número é outro; o carrinho longe da câmera (sem
		# inclinação: incl_dy 0) não tira mais "0" da altura todo quadro. Os números são os mesmos de antes.
		# FPS parte 36 (2026-12-14, Poco do André: 15 veículos dirigidos, a volta deles 1,4 a 1,8 ms por quadro): cada vez
		# que o nó do veículo ganha posição ou giro, o Godot passa por TODOS os nós dele (~125 no carrinho: o trator, as 6
		# rodas com os raios, a carreta e os packs). O carrinho na tela recebia 6 por quadro (tirar a altura da inclinação,
		# a posição, o giro e a inclinação: frente, lado e altura). Agora as contas são as mesmas, num Vector3 daqui (o
		# mesmo arredondamento do nó), e o nó recebe só o resultado: a posição uma vez e o giro uma vez, e nada quando o
		# número final é o mesmo de antes (o carrinho dirigido parado não mexe em nada).
		var pos0 := no.position
		var rot0 := no.rotation
		var pos := pos0
		var rot := rot0
		if v.tipo == "c": # tira a altura que o _inclinar_carrinho somou no quadro passado (a conta segue do chão do meio)
			var dy0: float = float(v.get("incl_dy", 0.0))
			if dy0 != 0.0:
				pos.y -= dy0
			v.incl_dy = 0.0
		var antes := pos
		var ry_antes := rot.y
		var p_nova: Vector3 = alvo if dirigindo_eu or antes.distance_to(alvo) > 6.0 else antes.lerp(alvo, minf(1.0, dtv * 12.0))
		if p_nova != antes:
			pos = p_nova
		var ry_nova: float = lerp_angle(ry_antes, ry, minf(1.0, dtv * 12.0))
		if ry_nova != ry_antes:
			rot.y = ry_nova
		var fora: bool = longe and _fora_alcance(v, pos, 0.0 if v.get("fora", false) else VEIC_FOLGA)
		if fora != bool(v.get("fora", false)):
			v.fora = fora
			_mostrar_corpo(no, not fora)
		if fora:
			_veic_fora.append(v)
		elif v.tipo == "c":
			var incl := _inclinar_carrinho(v, pos, rot.y, dtv, longe)
			rot.x = incl.x
			rot.z = incl.z
			pos.y += incl.y
			v.incl_dy = incl.y
		if not _igual(pos, pos0):
			no.position = pos
		if not _igual(rot, rot0):
			no.rotation = rot
		# velocidade e giro de verdade (servem para o meu e para o dos outros: rodas, volante e remada)
		var vel: float = Vector2(pos.x - antes.x, pos.z - antes.z).length() / maxf(dtv, 0.001)
		if vel > 12.0:
			vel = 0.0 # pulou para a posição nova (chegou agora): não é velocidade
		v.vel = lerpf(float(v.get("vel", 0.0)), vel, minf(1.0, dtv * 6.0))
		v.giro = lerpf(float(v.get("giro", 0.0)), clampf(angle_difference(ry_antes, rot.y) / maxf(dtv, 0.001), -3.0, 3.0), minf(1.0, dtv * 6.0))
		if not fora:
			n_tela += 1
			if longe:
				n_tela_longe += 1
		if fora:
			_longe_da_camera(v, no, dtv, d2)
		elif v.tipo == "c":
			var partes_antes: Array = v.get("partes", [])
			v.partes = _partes(v)
			v.movel = {"x": no.position.x, "z": no.position.z, "r2": 16.0, "partes": v.partes}
			if not dirigindo_eu:
				moveis_novos.append(v.movel)
			if pisa != null:
				_levar(partes_antes, v.partes, pisa)
		elif v.tipo == "n": # navio sólido (André 2026-11-21): convés, amurada, mastros e a carga viram chão e parede
			var partes_n: Array = v.get("partes", [])
			v.partes = [_parte("navio", no, caixas_navio(int(v.get("n_packs", 0)), int(v.get("atr", 0))))]
			if not dirigindo_eu:
				moveis_novos.append({"x": no.position.x, "z": no.position.z, "r2": 49.0, "partes": v.partes})
			if pisa != null:
				_levar(partes_n, v.partes, pisa)
		var corpo: Node3D = null if fora else no.get_node_or_null("corpo")
		if corpo:
			if v.tipo == "c":
				_motor(v, no, corpo, dtv, d2)
				_rodas_volante(v, no, corpo, dtv, longe)
			else: # balança na água
				_boiar(v, corpo, dtv)
				if v.tipo == "b":
					_remar(v, corpo, dtv)
				_rastro(v, no, dtv)
		if v.tipo == "c":
			_mexeu(v, no)
		# quem está sentado nele (o carrinho e o barquinho; no navio o herói fica de pé no leme)
		if v.dirigindo and v.tipo != "n":
			if dirigindo_eu:
				sentados["eu"] = v
				meu_no = no
			elif m.online and m.online.outros.has(v.dono):
				sentados[str(v.dono)] = v
	m.terreno.moveis = moveis_novos
	_mandar_recados()
	_contar("tr:tela", n_tela)
	_contar("tr:tela_longe", n_tela_longe)
	t_pd = _pedaco("tr:veiculos", t_pd)
	if not _veic_fora.is_empty() and not _rever_ligado:
		_rever_ligado = true
		RenderingServer.frame_pre_draw.connect(_rever_fitas)
	_no_conves(dt)
	if meu_k == "":
		_escada_navio()
	# o herói no veículo: sentado no banco do carrinho ou do barco (sentar.gd), de pé no leme do navio
	if meu_k != "":
		var dy := 0.0
		var atras := 0.0
		if meu_k == "carrinho": # o quadril vai no banco (sentar.gd); o corpo fica em cima do assoalho
			dy = 0.15
			atras = CARRO_BANCO.z
		elif meu_k == "barquinho": # no banco do meio (o quadril vai no banco pelo sentar.gd; o casco afundou 0,2 m)
			dy = 0.12 + BARCO_AFUNDA - 0.1
			atras = BARCO_BANCO.z
		else: # no convés, de pé atrás da roda do leme (navio novo, André 2026-11-21)
			dy = NAV_CONVES - NAV_AGUA
			atras = float(V.navio.get("leme", NAV_LEME.z - 0.55)) # shared/dados.js VEICULOS.navio.leme
		if meu_k == "carrinho" and meu_no != null: # no banco do trator, deitado junto com ele na ladeira e na ponte
			m.heroi.position = meu_no.transform * Vector3(0, dy, atras)
			atras = 0.0
		else:
			m.heroi.position.y = (float(m.terreno.agua.nivel) if meu_k != "carrinho" else m.heroi.position.y) + dy
		if atras != 0.0:
			m.heroi.position.x += sin(m.mov.ry) * atras
			m.heroi.position.z += cos(m.mov.ry) * atras
	_poses_sentado(sentados)
	# pack nas costas: o meu e o dos outros jogadores
	_costas("eu", m.heroi, m.P.prog.get("pack"), m.heroi_esq if "heroi_esq" in m else null)
	if m.online:
		for id in m.online.outros:
			var o: Dictionary = m.online.outros[id]
			_costas(str(id), o.no, o.get("pack_k"), o.get("esq"))
	_pedaco("tr:gente", t_pd)
	# botões e painel (4 vezes por segundo, é barato)
	_busca -= dt
	if _busca <= 0.0:
		_busca = 0.25
		_botao_estado = _estado_botao()
		m.hud.mostrar_botao("veiculo", _botao_estado != "" and m.h.morto <= 0.0)
		m.hud.mostrar_botao("atracar", meu_k == "navio" and _pode_atracar and not m.mov.veiculo.has("auto") and m.h.morto <= 0.0)
		_destrava_k = _qual_destrava(meu_k, hp, 0.25) if m.h.morto <= 0.0 else ""
		m.hud.mostrar_botao("destravar", _destrava_k != "" or destrava_ativo())
		m.hud.icone_botao("veiculo", "cs_palete" if _botao_estado == "palete" else ("it_" + (meu_k if _botao_estado == "descer" else _botao_estado) if _botao_estado != "" else "it_carrinho"))
		_perto_g = ""
		if not m.P.prog.get("pack") is Dictionary and meu_k == "":
			var dm: float = float(PR.get("pegar", 2.5))
			for g in chao:
				if chao[g].get("pal", false):
					continue # o do palete sai pela janela dele (botão de interação)
				var d := Vector2(chao[g].x - hp.x, chao[g].z - hp.z).length()
				if d < dm:
					dm = d
					_perto_g = g
		m.hud.mostrar_botao("pegar_pack", _perto_g != "")
		_atualizar_painel()

# Carrinho assentado (FPS, Poco do André 08/12): ninguém dirige, o servidor manda o mesmo lugar, quebrado ou não igual, e o
# nó não mexeu (_mexeu) por PARADO_S segundos (as molas do quadro a quadro já pararam: a mais lenta, a velocidade das
# rodas, é dt * 6). Aí o quadro dele não refaz nada: chão, inclinação, rodas, motor e caixas dariam o mesmo. A cada
# PARADO_CONFERE segundos ele faz a conta inteira de novo num quadro: se o chão embaixo mudou (base, casa nova), o nó
# mexe e ele volta a fazer a conta todo quadro até assentar de novo.
const PARADO_S := 2.0
const PARADO_CONFERE := 0.5
func _assentado(v: Dictionary, dt: float) -> bool:
	var k := Vector4(float(v.x), float(v.z), float(v.ry), 1.0 if v.quebrado else 0.0)
	if not v.has("parado_k") or v.parado_k != k:
		v.parado_k = k
		v.parado_t = 0.0
		return false
	v.parado_t = float(v.get("parado_t", 0.0)) + dt
	if float(v.parado_t) < PARADO_S or not (v.has("movel") or v.get("fora", false)):
		return false
	# cada um num pedaço diferente do meio segundo: os carrinhos que assentaram juntos não conferem todos no mesmo quadro
	v.confere_t = float(v.get("confere_t", randf() * PARADO_CONFERE)) - dt
	if float(v.confere_t) > 0.0:
		return true
	v.confere_t = PARADO_CONFERE
	return false

func _mexeu(v: Dictionary, no: Node3D) -> void:
	var xf: Transform3D = no.transform
	if not v.has("parado_xf") or not (v.parado_xf as Transform3D).is_equal_approx(xf):
		v.parado_t = 0.0
	v.parado_xf = xf

# FPS (parte 14, Poco do André 09/12: o "transporte" era o maior pedaço dos scripts no celular, 2 a 3,4 ms por quadro com
# 15 a 25 veículos dos bots pelo mapa): o veículo além de tudo o que a câmera pode mostrar (_alcance_camera, o mesmo das
# fitas do rastro, mais o raio dele inteiro, VEIC_RAIO) não faz a inclinação, as rodas, o volante, a carreta, o motor, o
# balanço e a remada (ninguém vê) nem as caixas sólidas (o herói não chega lá); o corpo, as rodas e a carreta ficam
# escondidos (o Godot deixa de mandar a posição das ~90 malhas dele para o desenho a cada quadro; lá elas não apareciam
# mesmo). O nó segue a foto do servidor como sempre (posição, giro, chão, velocidade), o carrinho parado assenta do mesmo
# jeito e o rastro dos barcos segue anotando a fita. Logo antes do desenho (_rever_fitas) os escondidos são conferidos de
# novo com a câmera como ela vai ser desenhada (o relevo acerta o alcance depois daqui): o que ela alcança aparece já.
# Quando ele volta ao alcance, a conta inteira volta no mesmo quadro (a inclinação e a carreta acertam como quando um
# veículo chega).
const VEIC_RAIO := {"c": 10.0, "b": 5.0, "n": 25.0} # m do nó até a ponta mais longe (carreta, remo, mastro, gurupés)
const VEIC_FOLGA := 10.0 # some só VEIC_FOLGA m além da divisa e aparece na divisa: na beirada não fica piscando
const FRUSTO_DE := 50.0 # m da câmera: mais perto, só a distância esconde (sombras e o que o herói pisa)
const FRUSTO_FOLGA := 30.0 # m a mais em volta do que a câmera vê (a câmera girando rápido já acha o veículo pronto)
const PULA_N := 4 # FPS parte 34: o carrinho dirigido escondido faz a conta inteira 1 quadro em cada PULA_N (_process_parte)

# o rastro do barco está aparecendo? (FPS parte 38: só o barco sem nada na tela pula quadros)
func _fita_na_tela(v: Dictionary) -> bool:
	var fita = v.get("fita")
	return fita != null and is_instance_valid(fita) and (fita as MeshInstance3D).visible

var _veic_fora: Array = [] # os escondidos neste quadro (conferidos de novo antes do desenho)
func _fora_alcance(v: Dictionary, p: Vector3, folga := 0.0) -> bool:
	_alcance_camera()
	if _cam_lim < 0.0:
		return false
	var r: float = float(VEIC_RAIO.get(v.tipo, 25.0))
	var d: float = _cam_pos.distance_to(p)
	if d - r - folga > _cam_lim:
		return true
	# FPS 2026-12-23 (Poco do André, app 5593: 9 veículos por quadro faziam a conta inteira, todos longe do herói, e o
	# "transporte" pesava 1,1 a 1,5 ms por quadro): o alcance acima é uma esfera em volta da câmera, então quem estava atrás
	# ou do lado dela (sem chance de aparecer) também fazia a conta toda. Agora, além de FRUSTO_DE m da câmera (bem além da
	# sombra, ~20 m, e de qualquer sombra comprida que entre na tela), quem está fora do que a câmera vê, com FRUSTO_FOLGA m
	# a mais para cada lado, também fica escondido. Logo antes do desenho (_rever_fitas) a mesma conta é feita com a câmera
	# como vai ser desenhada: virou a câmera, aparece já, como acontece com quem chega pela distância
	if d - r > FRUSTO_DE:
		for pl in _cam_lados:
			if (pl as Plane).distance_to(p) > r + FRUSTO_FOLGA + folga:
				return true
	return false

func _mostrar_corpo(no: Node3D, sim: bool) -> void:
	for nome in ["corpo", "rodas", "carreta", "espuma_casco"]:
		var n: Node3D = no.get_node_or_null(nome)
		if n:
			n.visible = sim

func _longe_da_camera(v: Dictionary, no: Node3D, dt: float, d2: float) -> void:
	v.erase("partes") # sem caixas (voltam no quadro em que ele volta ao alcance)
	v.erase("movel")
	if v.tipo != "c":
		_rastro(v, no, dt)
	elif v.has("som"): # o som do motor (só nasce perto) some como sempre
		var corpo: Node3D = no.get_node_or_null("corpo")
		if corpo:
			_motor(v, no, corpo, dt, d2)
	else:
		_ligou(v)

# Carrinho sólido (André 2026-11-13): as caixas de shared/transporte.js caixasCarrinho, no trator e na carreta (que gira
# no engate). terreno.gd usa o topo delas como chão. A conta da carreta é a mesma do servidor.
const Terreno = preload("res://terreno.gd")
var _caixas := {} # nv -> {trator, carreta}
func caixas(nv: int) -> Dictionary:
	if _caixas.has(nv):
		return _caixas[nv]
	var S: Dictionary = V.carrinho.solido
	var K: Dictionary = S.cacamba
	var fileiras: int = 1 if nv <= 1 else 2
	var fundo: float = float(K.frente) - fileiras * float(K.fileira) - 2.0 * float(K.folga)
	var carreta: Array = [S.lanca, [S.rodas[0], S.rodas[1], fundo, K.frente, S.rodas[2]]]
	for f in fileiras:
		var andar2: bool = (nv >= 3 and f == 0) or (nv >= 4 and f == 1)
		var z0: float = fundo if f == fileiras - 1 else float(K.frente) - float(K.folga) - (f + 1) * float(K.fileira)
		var z1: float = float(K.frente) if f == 0 else float(K.frente) - float(K.folga) - f * float(K.fileira)
		carreta.append([-float(K.meia), float(K.meia), z0, z1, float(K.topo) + (float(K.andar2) if andar2 else 0.0)])
	_caixas[nv] = {"trator": S.trator, "carreta": carreta}
	return _caixas[nv]

# Escada de corda (André 2026-11-21, navio sólido): nadando do lado do vão da amurada e indo para o navio, o herói sobe
# a escada e fica de pé no convés, logo para dentro do vão (o costado é alto demais para a escalada do andar.gd).
var _escada_t := 0.0
func _escada_navio() -> void:
	if m.hud.mover.length() < 0.3 or Time.get_ticks_msec() < _escada_t:
		return
	var S: Dictionary = V.navio.solido
	var deck: float = float(m.terreno.agua.nivel) + float(S.conves)
	if m.mov.y > deck - 0.3:
		return
	var esc: float = float(S.escada)
	for chave in veic:
		var v: Dictionary = veic[chave]
		if v.tipo != "n" or not v.has("partes"):
			continue
		var pt: Dictionary = v.partes[0]
		var dx: float = m.mov.x - float(pt.x)
		var dz: float = m.mov.z - float(pt.z)
		var lx: float = dx * float(pt.c) - dz * float(pt.s)
		var lz: float = dx * float(pt.s) + dz * float(pt.c)
		var popa: float = float(S.boca[0][0])
		if absf(lx) < 0.6 and lz < popa and lz > popa - 1.5: # a escada da popa: nadando para a frente do navio
			if Vector2(sin(m.mov.ry), cos(m.mov.ry)).dot(Vector2(float(pt.s), float(pt.c))) < 0.3:
				continue
			_subir_escada(pt, 0.0, popa + 0.45, deck)
			return
		if absf(lz - esc) > 0.7:
			continue
		var w := 1.6
		for i in range(1, (S.boca as Array).size()):
			if esc <= float(S.boca[i][0]):
				w = float(S.boca[i][1])
				break
		if absf(lx) < w or absf(lx) > w + 1.5:
			continue
		var para := Vector2(-signf(lx) * cos(float(pt.a)), signf(lx) * sin(float(pt.a))) # para dentro do navio (mundo)
		if Vector2(sin(m.mov.ry), cos(m.mov.ry)).dot(para) < 0.3:
			continue
		_subir_escada(pt, signf(lx) * (w - 0.55), esc, deck)
		return

# põe o herói de pé no convés em (lx, lz) do navio pt
func _subir_escada(pt: Dictionary, nlx: float, nlz: float, deck: float) -> void:
	m.mov.x = float(pt.x) + nlx * float(pt.c) + nlz * float(pt.s)
	m.mov.z = float(pt.z) - nlx * float(pt.s) + nlz * float(pt.c)
	m.mov.y = deck
	m.mov.vy = 0.0
	m.mov.chao = true
	m.mov.mergulho = 0.0
	m.heroi.position = m.mov.posicao()
	m.sons.tocar("pano", -6.0)
	_escada_t = Time.get_ticks_msec() + 800

# Navio sólido (André 2026-11-21: "eu posso subir em cima dele. Outras pessoas podem subir e ir comigo"): as caixas
# [xmin, xmax, zmin, zmax, topo] no espaço do nó do navio (a água fica em NAV_AGUA), da tabela de shared/dados.js
# VEICULOS.navio.solido: o convés (chão), a amurada dos dois lados (parede, com o vão da escada de corda), proa e
# popa fechadas, os mastros, a roda do leme, a escotilha e a carga empilhada (sobe com os packs). Fora da escada, quem
# nada não sobe (o costado é alto); pela escada: o degrau na água e depois o convés (escalada curta do andar.gd).
var _caixas_navio := {} # quantos packs -> caixas
func caixas_navio(n_packs: int, atr := 0) -> Array:
	var faixa: int = clampi(n_packs, 0, int(V.navio.porao))
	var chave: int = faixa * 3 + clampi(atr, -1, 1) + 1
	if _caixas_navio.has(chave):
		return _caixas_navio[chave]
	var S: Dictionary = V.navio.solido
	var D: float = NAV_AGUA + float(S.conves)
	var alto: float = D + float(S.alta)
	var B: Array = S.boca
	var esc: float = float(S.escada)
	var l: Array = []
	for i in range(1, B.size()):
		var za: float = float(B[i - 1][0])
		var zb: float = float(B[i][0])
		var w: float = minf(float(B[i - 1][1]), float(B[i][1]))
		var wm: float = maxf(float(B[i - 1][1]), float(B[i][1]))
		l.append([-wm, wm, za, zb, D]) # convés (a parte mais larga também: a amurada fica por cima)
		for lado in [-1.0, 1.0]:
			var x0: float = w if lado > 0 else -wm - 0.28
			var x1: float = wm + 0.28 if lado > 0 else -w
			# o vão da escada: a amurada abre 0,8 m e fica o degrau na água. André 2026-11-30: o vão cai bem na divisa de
			# dois pedaços (escada = -2,0 = um z da boca) e antes nenhum dos dois abria (a parede ficava inteira)
			if esc + 0.4 > za and esc - 0.4 < zb:
				if za < esc - 0.4:
					l.append([x0, x1, za, esc - 0.4, alto])
				if zb > esc + 0.4:
					l.append([x0, x1, esc + 0.4, zb, alto])
				var xd0: float = wm + 0.05 if lado > 0 else -wm - 0.6
				var xd1: float = wm + 0.6 if lado > 0 else -wm - 0.05
				l.append([xd0, xd1, esc - 0.35, esc + 0.35, NAV_AGUA + 0.2])
			else:
				l.append([x0, x1, za, zb, alto])
	var proa: Array = B[B.size() - 1]
	var popa: Array = B[0]
	l.append([-float(proa[1]) - 0.2, float(proa[1]) + 0.2, float(proa[0]), float(proa[0]) + 0.6, alto]) # proa fechada
	# espelho de popa, com o vão da escada de trás no meio (0,7 m) e o degrau na água
	l.append([-float(popa[1]) - 0.2, -0.35, float(popa[0]) - 0.25, float(popa[0]), alto])
	l.append([0.35, float(popa[1]) + 0.2, float(popa[0]) - 0.25, float(popa[0]), alto])
	l.append([-0.35, 0.35, float(popa[0]) - 0.6, float(popa[0]) - 0.05, NAV_AGUA + 0.2])
	for zm in [NAV_MASTRO_F, NAV_MASTRO_R]:
		l.append([-0.2, 0.2, zm - 0.2, zm + 0.2, D + 11.0])
	l.append([-0.32, 0.32, NAV_LEME.z - 0.3, NAV_LEME.z + 0.2, D + 1.55]) # roda do leme
	l.append([-0.2, 0.2, NAV_LEME.z + 0.6, NAV_LEME.z + 0.9, D + 0.55]) # bitácula
	l.append([-0.65, 0.65, -3.1, -2.1, D + 0.17]) # escotilha (degrauzinho)
	# a área de carga: os estrados (degrauzinho) e um caixote em cima de cada lugar ocupado
	var zc: float = (NAV_MASTRO_F + NAV_MASTRO_R) * 0.5 - 0.1
	l.append([-1.3, 1.3, zc - 1.25, zc + 1.25, D + 0.075])
	var lug: Array = _lugares_porao()
	for i in faixa:
		var q: Vector3 = lug[i]
		l.append([q.x - 0.29, q.x + 0.29, zc + q.z - 0.22, zc + q.z + 0.22, D + 0.075 + 0.62])
	if atr != 0: # atracado: a prancha do vão até o cais (o pé fica um tiquinho mais baixo, em cima do tablado)
		var s := float(signi(atr))
		var xi: float = NAV_PRANCHA.x - 0.15
		var xm: float = 2.35
		var xf: float = NAV_PRANCHA.y
		l.append([minf(s * xi, s * xm), maxf(s * xi, s * xm), esc - 0.36, esc + 0.36, D])
		l.append([minf(s * xm, s * xf), maxf(s * xm, s * xf), esc - 0.36, esc + 0.36, D - 0.12])
	_caixas_navio[chave] = l
	return l

func _parte(qual: String, n: Node3D, cx: Array) -> Dictionary:
	var T: Transform3D = n.global_transform
	var a: float = atan2(T.basis.z.x, T.basis.z.z)
	return {"qual": qual, "x": T.origin.x, "z": T.origin.z, "y": T.origin.y, "c": cos(a), "s": sin(a), "a": a, "caixas": cx}

func _partes(v: Dictionary) -> Array:
	var cx: Dictionary = caixas(int(v.nv))
	var l: Array = [_parte("trator", v.no, cx.trator)]
	var car: Node3D = v.no.get_node_or_null("carreta")
	if car:
		l.append(_parte("carreta", car, cx.carreta))
	return l

# onde o motorista pisa ao descer: do lado da cabine (o lado com o chão mais baixo, sem parede)
func _lado_livre(x: float, z: float, ry: float) -> Vector2:
	var melhor := Vector2(x, z)
	var hm := INF
	for lx in [-1.15, 1.15, -1.5, 1.5]:
		var lz: float = CARRO_BANCO.z
		var p := Vector2(x + lx * cos(ry) + lz * sin(ry), z - lx * sin(ry) + lz * cos(ry))
		var h: float = m.terreno.altura(p.x, p.y) - m.terreno.altura(x, z)
		if h < hm - 0.05:
			hm = h
			melhor = p
	return melhor

# o herói em pé em cima da peça "qual" vai junto com ela (anda, sobe e gira como a peça)
func _levar(antes: Array, agora: Array, qual: String) -> void:
	var p0 = null
	var p1 = null
	for pt in antes:
		if pt.qual == qual:
			p0 = pt
	for pt in agora:
		if pt.qual == qual:
			p1 = pt
	if p0 == null or p1 == null:
		return
	var dx: float = m.mov.x - p0.x
	var dz: float = m.mov.z - p0.z
	var lx: float = dx * p0.c - dz * p0.s
	var lz: float = dx * p0.s + dz * p0.c
	var nx: float = p1.x + lx * p1.c + lz * p1.s
	var nz: float = p1.z - lx * p1.s + lz * p1.c
	if Vector2(nx - m.mov.x, nz - m.mov.z).length() > 1.0:
		return # o carrinho pulou de lugar (chegou agora na tela): não leva o herói junto
	var d := Vector3(nx - m.mov.x, p1.y - p0.y, nz - m.mov.z)
	m.mov.x = nx
	m.mov.z = nz
	m.mov.y += d.y
	m.mov.ry += angle_difference(p0.a, p1.a)
	m.heroi.position += d # já neste quadro (o main.gd andou o herói antes do carrinho se mexer)

# Carrinho acompanha o chão (André 2026-11-17: "numa descida ele fica com as rodas da frente meio flutuando; queria que
# acompanhasse"): o trator deita para a frente/trás pelo chão embaixo do eixo da frente e do de trás e para o lado pelo
# chão embaixo das rodas da esquerda e da direita; a altura é a da linha entre os eixos (as rodas encostam). Na lombada
# o meio não afunda no chão. Suave (mola curta), e só refaz a conta quando ele se mexe (parado não custa nada).
const CARRO_EIXO_F := 1.0 # z do eixo da frente (rodas pequenas)
const CARRO_EIXO_T := -0.36 # z do eixo de trás (rodas grandes)
const CARRO_BITOLA := 0.56 # meia distância entre as rodas (esquerda/direita)
const CARRO_INCL_MAX := 0.5 # rad (~29°): mais que isso nem estrada de montanha tem
# FPS (Poco do André, 08/12: "o meu FPS não passa de 30"): os carrinhos dos bots andando longe custavam quase o mesmo
# que o do lado (~0,3 ms cada por quadro no PC: 7 consultas do chão, inclinação, carreta, motor e fumaça). Longe do herói
# (mais de VEIC_LONGE m), onde centímetros não aparecem: o chão embaixo dele, a inclinação e a da carreta só são pedidos de
# novo depois de andar VEIC_PASSO m ou virar VEIC_GIRO rad (no meio valem os últimos, e a mola de sempre suaviza); sem o
# som do motor (já não se ouvia além de 32 m, o max_distance dele), o tremor (1 cm) e o giro das rodas e do volante (a
# roda tem uns 5 pixels lá); a fumaça só até FUMACA_LONGE m (lá a baforada tem 2 a 3 pixels). A carreta segue virando e
# deitando todo quadro. Perto do herói, tudo como antes.
const VEIC_LONGE := 60.0
const PISA_PERTO := 30.0
const _K_VEIC := {"c": "carrinho", "b": "barquinho", "n": "navio"}
const VEIC_PASSO := 0.4
const VEIC_GIRO := 0.1
const SOM_PERTO := 50.0 # o som do motor nasce a menos disso e some além de VEIC_LONGE (sem liga-desliga na divisa)
const FUMACA_LONGE := 100.0

# chão embaixo do meio do carrinho (longe: o último, até andar VEIC_PASSO m)
func _chao_veic(v: Dictionary, x: float, z: float, longe: bool) -> float:
	var p := Vector2(x, z)
	if longe and v.has("chao_p") and (v.chao_p as Vector2).distance_squared_to(p) < VEIC_PASSO * VEIC_PASSO:
		return float(v.chao_y)
	var h: float = m.terreno.altura(x, z)
	v.chao_p = p
	v.chao_y = h
	return h

func _chao_xz(pos: Vector3, ry: float, lx: float, lz: float) -> float:
	var s := sin(ry)
	var c := cos(ry)
	return m.terreno.altura(pos.x + lx * c + lz * s, pos.z - lx * s + lz * c)

# FPS parte 36: o mesmo número até no sinal do zero. O nó novo sai do molde com -0.0 em algum giro e a conta de sempre
# punha +0.0 por cima no primeiro quadro; o "==" acha os dois iguais e deixaria o -0.0 (o resto da conta não muda, mas
# assim o nó fica byte a byte como antes). Só compara os bytes quando os números já são iguais (o carrinho parado)
static func _igual(a: Vector3, b: Vector3) -> bool:
	return a == b and var_to_bytes(a) == var_to_bytes(b)

# FPS parte 36: a conta de sempre com a posição e o giro do quadro (pos, ry), sem mexer no nó; devolve a inclinação
# (x = frente em rad, y = altura, z = lado em rad) e quem chama põe no nó junto com a posição e o giro
func _inclinar_carrinho(v: Dictionary, pos: Vector3, ry: float, dt: float, longe := false) -> Vector3:
	var chave := Vector3(pos.x, ry, pos.z)
	var lim := 0.0004
	if longe: # longe do herói (FPS 08/12): a conta de novo só depois de andar VEIC_PASSO m ou virar VEIC_GIRO rad
		chave.y *= VEIC_PASSO / VEIC_GIRO
		lim = VEIC_PASSO * VEIC_PASSO
	var alvo: Vector3 = v.get("incl_alvo", Vector3.ZERO) # x = frente (rad), y = altura, z = lado (rad)
	if not v.has("incl_chave") or v.get("incl_longe", false) != longe or (v.incl_chave as Vector3).distance_squared_to(chave) > lim:
		v.incl_chave = chave
		v.incl_longe = longe
		var hf: float = (_chao_xz(pos, ry, -CARRO_BITOLA, CARRO_EIXO_F) + _chao_xz(pos, ry, CARRO_BITOLA, CARRO_EIXO_F)) * 0.5
		var hte: float = _chao_xz(pos, ry, -CARRO_BITOLA, CARRO_EIXO_T)
		var htd: float = _chao_xz(pos, ry, CARRO_BITOLA, CARRO_EIXO_T)
		var ht: float = (hte + htd) * 0.5
		var entre: float = CARRO_EIXO_F - CARRO_EIXO_T
		var y: float = ht + (hf - ht) * (-CARRO_EIXO_T / entre) # a linha entre os eixos, no z = 0 do trator
		y = maxf(y, pos.y - 0.12) # lombada: o chassi não entra no chão
		alvo = Vector3(clampf(-atan2(hf - ht, entre), -CARRO_INCL_MAX, CARRO_INCL_MAX), y - pos.y,
			clampf(atan2(htd - hte, CARRO_BITOLA * 2.0), -CARRO_INCL_MAX, CARRO_INCL_MAX))
		v.incl_alvo = alvo
	var atual: Vector3 = v.get("incl", alvo)
	if (v.get("incl_pos", pos) as Vector3).distance_to(pos) > 6.0:
		atual = alvo # chegou agora ou pulou de lugar: já deitado certo
	atual = atual.lerp(alvo, minf(1.0, dt * 10.0))
	v.incl = atual
	v.incl_pos = pos
	return atual

# a carreta deita sozinha pelo chão embaixo do eixo dela (presa no engate do trator, que já deitou)
func _inclinar_carreta(v: Dictionary, no: Node3D, rel: float, dt: float, longe := false) -> Vector2:
	var L: float = float(no.get_meta("carreta_eixo", 1.0))
	var H: Vector3 = no.global_transform * CARRO_ENGATE
	var eixo: Vector3 = v.get("eixo", H)
	var a: float = no.rotation.y + rel
	var lx := Vector3(cos(a), 0, -sin(a)) * 0.76
	var hl: float
	var hr: float
	var ck := Vector3(eixo.x, a * (VEIC_PASSO / VEIC_GIRO), eixo.z)
	if longe and v.has("car_ck") and (v.car_ck as Vector3).distance_squared_to(ck) < VEIC_PASSO * VEIC_PASSO:
		hl = float(v.car_hl) # longe do herói (FPS 08/12): o chão de quando o eixo andou VEIC_PASSO m
		hr = float(v.car_hr)
	else:
		hl = m.terreno.altura(eixo.x - lx.x, eixo.z - lx.z)
		hr = m.terreno.altura(eixo.x + lx.x, eixo.z + lx.z)
		v.car_ck = ck
		v.car_hl = hl
		v.car_hr = hr
	var hA: float = (hl + hr) * 0.5
	# eixo da carreta: 0,07 abaixo e L atrás do engate; a roda (raio 0,45) encosta no chão
	var sobe: float = clampf((hA + 0.45 - H.y + 0.07) / maxf(L, 0.1), -0.9, 0.9)
	var frente: float = asin(sobe) # + = traseira mais alta que o engate: a frente da carreta desce
	var lado: float = atan2(hr - hl, 1.52)
	# já vem deitada do trator: só o que falta
	var cr := cos(rel)
	var sr := sin(rel)
	var alvo := Vector2(clampf(frente - (no.rotation.x * cr - no.rotation.z * sr), -0.6, 0.6), clampf(lado - (no.rotation.z * cr + no.rotation.x * sr), -0.5, 0.5))
	var at: Vector2 = v.get("incl_car", alvo)
	at = at.lerp(alvo, minf(1.0, dt * 10.0))
	v.incl_car = at
	return at # frente (x) e lado (y): quem chama põe na carreta junto com o giro dela

# motor do carrinho (André 2026-11-09: "tremor quando liga e barulho de motor de tratorzinho"): ligado enquanto
# alguém dirige. Ao ligar toca a partida (manivela, falha, pega) e o tremor vem forte; depois a marcha lenta em laço,
# com o tom e o tremor subindo com a velocidade, e baforadas de fumaça na chaminé a cada batida. Som 3D no carrinho
# (o dos outros jogadores também se ouve, mais baixo longe). Sons: ferramentas/sons/motor.py.
const MOTOR_BATIDAS := 8.5 # batidas por segundo na marcha lenta (o mesmo do som)
var _motor_laco: AudioStream
func _motor(v: Dictionary, no: Node3D, corpo: Node3D, dt: float, d2 := 0.0) -> void:
	var ligado: bool = _ligou(v)
	var anda: float = absf(float(m.mov.veiculo.get("v", 0.0))) if v.eu and m.mov.veiculo.get("k", "") == "carrinho" else float(v.get("vel", 0.0))
	var rapido: float = clampf(anda / float(V.carrinho.vel), 0.0, 1.0)
	var som: AudioStreamPlayer3D = v.get("som")
	if ligado and som == null and d2 < SOM_PERTO * SOM_PERTO and not m.sons.mudo:
		if _motor_laco == null and ResourceLoader.exists("res://sons/motor_lento.ogg"):
			_motor_laco = (load("res://sons/motor_lento.ogg") as AudioStream).duplicate()
			if "loop" in _motor_laco:
				_motor_laco.set("loop", true)
		som = AudioStreamPlayer3D.new()
		som.unit_size = 5.0
		som.max_distance = 32.0
		som.position = Vector3(0, 0.9, 0.7)
		no.add_child(som)
		v.som = som
		v.liga_t = 0.0
		if m.tempo - float(v.ligou_t) > 0.5 and _motor_laco: # ligou longe e chegou perto: sem a partida de novo
			v.liga_t = 3.0
			som.stream = _motor_laco
			som.volume_db = -6.0 + rapido * 3.0 + m.sons.volume_geral
			som.pitch_scale = 1.0 + rapido * 0.55
			som.play()
		elif ResourceLoader.exists("res://sons/motor_partida.ogg"):
			som.stream = load("res://sons/motor_partida.ogg")
			som.volume_db = -4.0 + m.sons.volume_geral
			som.play()
	elif som != null and (not ligado or d2 > VEIC_LONGE * VEIC_LONGE): # desligou, ou foi para longe (FPS 08/12)
		var tw := create_tween()
		tw.tween_property(som, "volume_db", som.volume_db - 30.0, 0.35)
		tw.tween_callback(som.queue_free)
		v.erase("som")
		som = null
	var tremor := 0.0
	if som != null:
		v.liga_t = float(v.get("liga_t", 0.0)) + dt
		if som.stream != _motor_laco and (not som.playing or float(v.liga_t) > 2.2) and _motor_laco:
			som.stream = _motor_laco
			som.play()
		som.pitch_scale = lerpf(som.pitch_scale, 1.0 + rapido * 0.55, minf(1.0, dt * 3.0))
		som.volume_db = lerpf(som.volume_db, -6.0 + rapido * 3.0 + m.sons.volume_geral, minf(1.0, dt * 4.0))
		# tremor: forte na partida (falha e pega), depois a batida do cilindro sacudindo o trator inteiro
		var partida: float = clampf(1.0 - (float(v.liga_t) - 0.6) / 0.9, 0.0, 1.0) if float(v.liga_t) > 0.5 else 0.3
		tremor = 1.0 + partida * 2.0 + rapido * 0.4
		var f: float = MOTOR_BATIDAS * som.pitch_scale
		var bate: float = pow(maxf(0.0, sin(m.tempo * TAU * f)), 6.0) # um tranco por batida
		corpo.position.y = bate * 0.012 * tremor
		corpo.rotation.z = (sin(m.tempo * TAU * f * 0.5) * 0.004 + bate * 0.003) * tremor
		corpo.rotation.x = -bate * 0.004 * tremor
		# baforada na chaminé (a cada 2 batidas, menos longe da câmera)
		v.fuma_t = float(v.get("fuma_t", 0.0)) - dt
		var cano: Node3D = corpo.get_node_or_null("cano")
		if cano and float(v.fuma_t) <= 0.0 and m.fx and m.fx.has_method("part"):
			v.fuma_t = 2.0 / f
			var p: Vector3 = cano.global_position
			m.fx.part(m.fx.FUMA, p.x, p.y, p.z, randf_range(-0.15, 0.15), randf_range(0.6, 1.0), randf_range(-0.15, 0.15),
				randf_range(0.8, 1.3), 0.12, 0.45 + partida * 0.3, "8a857e", "4a4642", 0.45, 0.4, 1.2)
	elif ligado and d2 < FUMACA_LONGE * FUMACA_LONGE: # longe (sem som nem tremor, FPS 08/12): só a baforada, no ritmo do motor
		var f: float = MOTOR_BATIDAS * (1.0 + rapido * 0.55)
		v.fuma_t = float(v.get("fuma_t", 0.0)) - dt
		var cano: Node3D = corpo.get_node_or_null("cano")
		if cano and float(v.fuma_t) <= 0.0 and m.fx and m.fx.has_method("part"):
			v.fuma_t = 2.0 / f
			var p: Vector3 = cano.global_position
			m.fx.part(m.fx.FUMA, p.x, p.y, p.z, randf_range(-0.15, 0.15), randf_range(0.6, 1.0), randf_range(-0.15, 0.15),
				randf_range(0.8, 1.3), 0.12, 0.45, "8a857e", "4a4642", 0.45, 0.4, 1.2)
	if som == null: # parado (ou longe): sem tremor. Só escreve o que mudou (cada escrita refaz a posição das peças todas)
		var r := Vector3(-0.08, 0.0, 0.18) if v.quebrado else Vector3.ZERO # Vector3: como o nó guarda (float de 32 bits)
		if corpo.position.y != 0.0 or corpo.rotation.x != r.x or corpo.rotation.z != r.z:
			corpo.position.y = 0.0
			corpo.rotation.z = r.z
			corpo.rotation.x = r.x

# ligado = alguém dirige e não quebrou; anota quando o motor pegou (o som que nasce depois, chegando perto, já vem na
# marcha lenta). Também longe da câmera (_longe_da_camera)
func _ligou(v: Dictionary) -> bool:
	var ligado: bool = v.dirigindo and not v.quebrado
	if not ligado:
		v.erase("ligou_t")
	elif not v.has("ligou_t"):
		v.ligou_t = m.tempo
	return ligado

# rodas girando pelo chão andado, as da frente e o volante virando com a curva
func _rodas_volante(v: Dictionary, no: Node3D, corpo: Node3D, dt: float, longe := false) -> void:
	var anda: float = float(m.mov.veiculo.get("v", 0.0)) if v.eu and m.mov.veiculo.get("k", "") == "carrinho" else float(v.get("vel", 0.0))
	var vira: float = clampf(float(v.get("giro", 0.0)) / 2.4, -1.0, 1.0) # 2,4 rad/s = volante todo virado
	v.volante = lerpf(float(v.get("volante", 0.0)), vira, minf(1.0, dt * 8.0))
	if not longe: # longe do herói (FPS 08/12): a roda tem uns 5 pixels, o giro dela e o volante não aparecem
		for piv in no.get_meta("rodas", []):
			if piv.get_meta("frente", false):
				piv.rotation.y = float(v.volante) * 0.45
			var r: Node3D = piv.get_node_or_null("roda")
			if r:
				r.rotation.x += anda * dt / float(r.get_meta("r", 0.42))
		var aro: Node3D = corpo.get_node_or_null("volante/aro")
		if aro:
			aro.rotation.y = -float(v.volante) * 1.6
	# carreta articulada: o eixo dela é puxado pelo engate (como reboque de verdade), então ela fecha a curva por dentro
	var car: Node3D = no.get_node_or_null("carreta")
	if car:
		var L: float = float(no.get_meta("carreta_eixo", 1.0))
		var H: Vector3 = no.global_transform * CARRO_ENGATE
		var frente := Vector3(sin(no.rotation.y), 0, cos(no.rotation.y))
		var A: Vector3 = v.get("eixo", H - frente * L)
		var d := Vector3(H.x - A.x, 0, H.z - A.z)
		if d.length() > L * 3.0 or d.length() < 0.001: # chegou agora ou pulou de lugar: carreta reta atrás
			d = frente * L
		d = d.normalized()
		v.eixo = H - d * L
		var rel: float = clampf(angle_difference(no.rotation.y, atan2(d.x, d.z)), -1.3, 1.3)
		v.eixo = H - Vector3(sin(no.rotation.y + rel), 0, cos(no.rotation.y + rel)) * L
		# FPS parte 36: o giro da carreta (rel) e a inclinação dela vão para o nó de uma vez só, e só quando mudam (cada
		# escrita passa pelos ~45 nós da carreta: as 2 rodas com os raios, a caçamba e os packs)
		var at := _inclinar_carreta(v, no, rel, dt, longe)
		var cr_nova := Vector3(at.x, rel, at.y + (-0.1 if v.quebrado else 0.0))
		if not _igual(cr_nova, car.rotation):
			car.rotation = cr_nova

# barco na água (2026-11-09, André: "parece que o barco tá voando"): sobe e desce devagar com a ondinha (duas ondas
# misturadas, não um vaivém de relógio), a proa sobe um pouco com a velocidade e dá um tranco a cada remada, e o
# casco deita para fora na curva. No navio tudo bem menor (é pesado).
func _boiar(v: Dictionary, corpo: Node3D, dt: float) -> void:
	var nav: bool = v.tipo == "n"
	var k: float = (0.08 if int(v.get("atr", 0)) != 0 else 0.35) if nav else 1.0 # atracado: amarrado, quase não balança
	var t: float = m.tempo
	var fx: float = float(v.x) * 0.37
	var fz: float = float(v.z) * 0.29
	var vel: float = float(v.get("vel", 0.0))
	var rapido: float = clampf(vel / float(V.navio.vel if nav else V.barquinho.vel), 0.0, 1.0)
	v.tranco = lerpf(float(v.get("tranco", 0.0)), float(v.get("empurra", 0.0)), minf(1.0, dt * 5.0))
	var base: float = 0.0 if nav else BARCO_AFUNDA
	corpo.position.y = base + (sin(t * 1.15 + fx) * 0.022 + sin(t * 1.9 + fz) * 0.01) * k
	var inclina: float = clampf(float(v.get("giro", 0.0)), -1.2, 1.2) * rapido * 0.05 # deita para fora da curva
	corpo.rotation.z = (sin(t * 1.3 + fz) * 0.028 + sin(t * 2.3 + fx) * 0.01) * k + inclina * k
	corpo.rotation.x = (sin(t * 0.9 + fx) * 0.018) * k - rapido * 0.035 * k - float(v.tranco) * 0.025 * k

# rastro na água atrás do barco e do navio (2026-11-09, André: "o barquinho na água precisava fazer um rastro"):
# uma fita colada na água pelo caminho que a popa fez (pontos a cada ~0,3 m, vivem RASTRO_VIDA s), que abre em V
# como esteira de verdade (~20° de cada lado) com espuma nas bordas e a água mexida no meio sumindo. Mais a espuma
# da proa e em volta do casco na linha d'água (agua_fx.gdshader modo 2), mais forte com a velocidade.
const RASTRO_VIDA := 4.5 # (rastro_barco.gdshader faz a conta com o mesmo número)
var _mt_rastro: ShaderMaterial # o molde: cada fita leva uma cópia (a popa e o relógio de cada uma, _montar_fita)
# FPS (Poco do André 08/12: o "transporte" era o maior pedaço dos scripts, ~2,2 ms por quadro com 12 a 20 veículos; com
# 15 de teste no PC o rastro era 43% dele, ~80 µs por barco a cada quadro): quando nenhum ponto da fita alcança o que a
# câmera pode mostrar (_fora_da_camera) ela nem é montada: fica escondida e os pontos seguem sendo anotados, para voltar
# inteira. Logo antes do desenho (_rever_fitas) as escondidas são conferidas de novo com a câmera como ela vai ser
# desenhada (o relevo acerta o alcance depois daqui, a câmera pode pular). A fita à vista é montada como sempre
# (_montar_fita). A espuma do casco só recebe o número quando ele muda.
func _rastro(v: Dictionary, no: Node3D, dt: float) -> void:
	var nav: bool = v.tipo == "n"
	var fita: MeshInstance3D = v.get("fita")
	if fita == null or not is_instance_valid(fita):
		if _mt_rastro == null:
			_mt_rastro = ShaderMaterial.new()
			_mt_rastro.shader = load("res://rastro_barco.gdshader")
			_mt_rastro.render_priority = 1 # depois da água
		fita = MeshInstance3D.new()
		fita.name = "rastro"
		fita.top_level = true
		fita.mesh = ArrayMesh.new()
		var mt: ShaderMaterial = Malhas.copia(_mt_rastro) # FPS parte 32: sem esperar o desenho (malhas.gd copia)
		mt.set_shader_parameter(&"largura", Vector2(1.1, 6.0) if nav else Vector2(0.32, 2.6)) # _larga_fita
		fita.material_override = mt
		fita.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		fita.extra_cull_margin = 60.0
		no.add_child(fita)
		v.fita = fita
		v.pontos = []
		v.erase("fita_ass") # malha nova, vazia
		# espuma em volta do casco
		var col := MeshInstance3D.new()
		col.name = "espuma_casco"
		var q := PlaneMesh.new()
		q.size = Vector2(NAV_W * 2.0 + 0.3, NAV_L * 2.0 + 0.4) if nav else Vector2(1.45, 3.15)
		col.mesh = q
		var mc := ShaderMaterial.new()
		mc.shader = load("res://agua_fx.gdshader")
		mc.set_shader_parameter("modo", 2)
		mc.set_shader_parameter("alfa", 0.0)
		mc.set_shader_parameter("faixa", 0.35 if nav else 0.14)
		mc.set_shader_parameter("meio", 2.0 if nav else 0.8)
		mc.render_priority = 1
		col.material_override = mc
		col.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		col.position = Vector3(0, (0.25 if nav else 0.0) + 0.012, 0) # o navio fica 0,25 m abaixo do nível
		no.add_child(col)
		v.espuma_casco = mc
		v.erase("esp_alfa") # material novo: os números vão de novo
		v.erase("esp_forca")
	var vel: float = float(v.get("vel", 0.0))
	var rapido: float = clampf(vel / float(V.navio.vel if nav else V.barquinho.vel), 0.0, 1.0)
	var alfa: float = 0.12 + rapido * 0.4
	if not v.has("esp_alfa") or float(v.esp_alfa) != alfa:
		v.esp_alfa = alfa
		_recados.append_array([v.espuma_casco, &"alfa", alfa])
	if not v.has("esp_forca"):
		v.esp_forca = true
		_recados.append_array([v.espuma_casco, &"forca", 1.0])
	var agora: float = m.tempo
	var frente := Vector3(sin(no.rotation.y), 0, cos(no.rotation.y))
	var popa: Vector3 = no.global_position - frente * ((NAV_L if nav else BARCO_L) * 0.92)
	popa.y = float(m.terreno.agua.nivel) + 0.015
	var pts: Array = v.pontos
	if pts.is_empty() or (pts[pts.size() - 1][0] as Vector3).distance_to(popa) > (0.6 if nav else 0.3):
		if pts.size() > 0 and (pts[pts.size() - 1][0] as Vector3).distance_to(popa) > 6.0:
			pts.clear() # pulou de lugar (entrou agora): não liga os pontos
		pts.append([popa, frente, agora, rapido])
	while pts.size() > 0 and agora - float(pts[0][2]) > RASTRO_VIDA:
		pts.pop_front()
	var cabeca: Array = [popa, frente, agora, rapido]
	if _fora_da_camera(popa, pts, _larga_fita(nav), _raio_fita(v, popa, pts)):
		fita.visible = false
		v.fita_fora = [cabeca, pts]
		_fitas_fora.append(v)
		if not _rever_ligado:
			_rever_ligado = true
			RenderingServer.frame_pre_draw.connect(_rever_fitas)
		return
	_montar_fita(v, cabeca, pts)

# a maior meia largura da fita (a de _montar_fita: meia largura na popa + o V aberto todo + idade até 1 × 0,4) e uma folga
func _larga_fita(nav: bool) -> float:
	return (1.1 + 6.0 if nav else 0.32 + 2.6) + 0.4 + 0.05

# a tira de antes, da ponta (colada na popa) para o fim, dois vértices por ponto (um de cada lado).
# FPS (parte 15, Poco do André 09/12: com 15 veículos de teste no PC a fita à vista era ~45% do transporte, ~90 µs por
# barco a cada quadro, refeita vértice a vértice): a malha leva só o que cada ponto anotou (lugar, frente, quando
# nasceu e a velocidade) e é refeita só quando os pontos mudam (um novo a cada 0,3 m do barco ou 0,6 m do navio, ~1 a
# cada 4 quadros a 30 por segundo, e o mais velho que sai). A cada quadro vão para a placa só a popa, a frente, a
# velocidade e o relógio de agora (cabeca, numa chamada só) e ela faz a conta de antes (rastro_barco.gdshader): a idade, o V
# que abre com a distância da popa, a meia largura e a ponta colada na popa. Mesma fita.
func _montar_fita(v: Dictionary, cabeca: Array, pts: Array) -> void:
	var fita: MeshInstance3D = v.fita
	fita.visible = true
	var rapido: float = cabeca[3]
	var am: ArrayMesh = fita.mesh
	if pts.is_empty() or (pts.size() < 2 and rapido < 0.05): # sem fita (só com a ponta também não desenhava nada)
		if v.has("fita_ass"):
			v.erase("fita_ass")
			am.clear_surfaces()
		return
	var agora: float = cabeca[2]
	var t0: float = pts[0][2]
	var t1: float = pts[pts.size() - 1][2]
	var ass = v.get("fita_ass")
	if ass == null or not is_same(ass[0], pts) or ass[1] != pts.size() or ass[2] != t0 or ass[3] != t1:
		_refazer_fita(am, pts, agora)
		v.fita_ass = [pts, pts.size(), t0, t1, agora]
	var popa: Vector3 = cabeca[0]
	var f: Vector3 = cabeca[1]
	_recados.append_array([fita.material_override, &"cabeca", Projection(Vector4(popa.x, popa.y, popa.z, agora - float(v.fita_ass[4])), Vector4(f.x, f.z, _cor8(rapido), 0.0), Vector4.ZERO, Vector4.ZERO)])

# Os recados do rastro para a placa (as malhas refeitas, os números de cada fita e a espuma do casco) vão todos juntos,
# depois do laço dos veículos (e no fim do _rever_fitas), ainda antes do desenho deste quadro: o desenho roda noutra
# linha e cada recado avulso a acordava (~11 µs no PC); em sequência, os outros saem quase de graça.
var _malhas_novas: Array = [] # ArrayMesh, arrays, ArrayMesh, arrays...
var _recados: Array = [] # material, nome, valor, material, nome, valor...
func _mandar_recados() -> void:
	for i in range(0, _malhas_novas.size(), 2):
		var am: ArrayMesh = _malhas_novas[i]
		am.clear_surfaces()
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLE_STRIP, _malhas_novas[i + 1], [], {}, Mesh.ARRAY_CUSTOM_RG_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	_malhas_novas.clear()
	for i in range(0, _recados.size(), 3):
		(_recados[i] as ShaderMaterial).set_shader_parameter(_recados[i + 1], _recados[i + 2])
	_recados.clear()

# a malha da fita: a ponta (dois vértices marcados com COLOR.r = 1, que a placa cola na popa) e os pontos do mais novo
# para o mais velho, dois vértices por ponto (UV.x: o lado), com o lugar (VERTEX), quando nasceu (UV.y, em segundos
# desde "base", o relógio na montagem), a velocidade (COLOR.a) e a frente do barco ali (CUSTOM0)
func _refazer_fita(am: ArrayMesh, pts: Array, base: float) -> void:
	var n: int = 2 * pts.size() + 2
	var vs := PackedVector3Array()
	vs.resize(n)
	var uv := PackedVector2Array()
	uv.resize(n)
	var cs := PackedColorArray()
	cs.resize(n)
	var fr := PackedFloat32Array()
	fr.resize(2 * n)
	var ponta: Vector3 = pts[pts.size() - 1][0]
	vs[0] = ponta
	vs[1] = ponta
	uv[0] = Vector2(0.0, 0.0)
	uv[1] = Vector2(1.0, 0.0)
	cs[0] = Color(1, 1, 1, 1)
	cs[1] = Color(1, 1, 1, 1)
	var j := 2
	for i in range(pts.size() - 1, -1, -1):
		var p: Array = pts[i]
		var f: Vector3 = p[1]
		var nasceu: float = float(p[2]) - base
		var c := Color(0, 1, 1, float(p[3]))
		vs[j] = p[0]
		vs[j + 1] = p[0]
		uv[j] = Vector2(0.0, nasceu)
		uv[j + 1] = Vector2(1.0, nasceu)
		cs[j] = c
		cs[j + 1] = c
		fr[2 * j] = f.x
		fr[2 * j + 1] = f.z
		fr[2 * j + 2] = f.x
		fr[2 * j + 3] = f.z
		j += 2
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = vs
	arr[Mesh.ARRAY_TEX_UV] = uv
	arr[Mesh.ARRAY_COLOR] = cs
	arr[Mesh.ARRAY_CUSTOM0] = fr
	_malhas_novas.append_array([am, arr]) # vai para a placa junto com os números (_mandar_recados)

# a velocidade como a COLOR da malha chega na placa (8 bits, cortada para baixo): a ponta usa a mesma de antes
static func _cor8(x: float) -> float:
	return floorf(clampf(Color(0, 0, 0, x).a * 255.0, 0.0, 255.0)) / 255.0

# as fitas escondidas neste quadro, conferidas de novo logo antes do desenho (RenderingServer.frame_pre_draw) com a
# câmera como ela vai ser desenhada: a que entrou no alcance é montada ali mesmo, com a ponta e os pontos deste quadro
var _fitas_fora: Array = []
var _rever_ligado := false
func _rever_fitas() -> void:
	if _fitas_fora.is_empty() and _veic_fora.is_empty():
		return
	var lista: Array = _fitas_fora
	_fitas_fora = []
	var veics: Array = _veic_fora
	_veic_fora = []
	if not is_inside_tree():
		return
	_cam_quadro = -1 # a câmera e o alcance como vão ser desenhados
	for v in lista:
		var fita = v.get("fita")
		if fita == null or not is_instance_valid(fita) or (fita as MeshInstance3D).visible or not v.has("fita_fora"):
			continue
		var cabeca: Array = v.fita_fora[0]
		var pts: Array = v.fita_fora[1]
		if not _fora_da_camera(cabeca[0], pts, _larga_fita(v.tipo == "n"), _raio_fita(v, cabeca[0], pts)):
			_montar_fita(v, cabeca, pts)
	_mandar_recados()
	# os veículos escondidos neste quadro (_fora_alcance) que a câmera alcança agora aparecem já (a conta inteira volta
	# no próximo quadro)
	for v in veics:
		var no = v.get("no")
		if v.get("fora", false) and is_instance_valid(no) and no is Node3D and not _fora_alcance(v, (no as Node3D).position):
			v.fora = false
			_mostrar_corpo(no, true)

# Até onde a câmera pode mostrar alguma coisa (FPS, rastro dos barcos): um ponto a mais de far × K da câmera não cai
# dentro do que ela vê, para nenhum lado que ela olhe (K = 1 / cosseno do meio da diagonal do campo de visão: o canto
# mais aberto da tela no plano de longe), mais o deslocamento (h_offset/v_offset) e uma folga para os arredondamentos.
# Uma conta por quadro.
const CAM_FOLGA := 20.0
var _cam_quadro := -1
var _cam_pos := Vector3.ZERO
var _cam_lados: Array = [] # os lados do que a câmera vê (_alcance_camera)
var _cam_lim := -1.0 # < 0: sem câmera em perspectiva (mostra tudo)
func _alcance_camera() -> void:
	var q := Engine.get_process_frames()
	if q == _cam_quadro:
		return
	_cam_quadro = q
	_cam_lim = -1.0
	var cam := get_viewport().get_camera_3d()
	if cam == null or cam.projection != Camera3D.PROJECTION_PERSPECTIVE:
		return
	var tam := get_viewport().get_visible_rect().size
	var asp: float = tam.x / maxf(1.0, tam.y)
	var t: float = tan(deg_to_rad(cam.fov) * 0.5)
	var tv: float = t if cam.keep_aspect == Camera3D.KEEP_HEIGHT else t / maxf(asp, 0.001)
	var th: float = t * asp if cam.keep_aspect == Camera3D.KEEP_HEIGHT else t
	_cam_lim = cam.far * sqrt(1.0 + tv * tv + th * th) + absf(cam.h_offset) + absf(cam.v_offset) + CAM_FOLGA
	_cam_pos = cam.global_position
	# os 4 lados do que a câmera vê (sem o perto e o longe: o longe já é o _cam_lim), normais para fora (_fora_alcance)
	_cam_lados.clear()
	var fr := cam.get_frustum()
	for i in fr.size():
		if i >= 2: # get_frustum: perto, longe, esquerda, cima, direita, baixo
			_cam_lados.append(fr[i])

# a fita inteira (todos os pontos a até r da popa, mais a meia largura) fica além do alcance da câmera?
func _fora_da_camera(popa: Vector3, pts: Array, larga: float, raio := -1.0) -> bool:
	_alcance_camera()
	if _cam_lim < 0.0:
		return false
	var d: float = _cam_pos.distance_to(popa) - larga
	if d <= _cam_lim:
		return false
	# FPS parte 33: raio (_raio_fita) é um limite de cima para a distância da popa ao ponto mais longe; se nem ele alcança
	# a câmera, o laço abaixo daria "fora" do mesmo jeito, sem olhar os ~60 a 130 pontos (2 vezes por quadro por barco)
	if raio >= 0.0 and d - raio > _cam_lim:
		return true
	var r2 := 0.0
	for p in pts:
		r2 = maxf(r2, popa.distance_squared_to(p[0]))
	return d - sqrt(r2) > _cam_lim

# FPS parte 33: o ponto mais longe da fita está a no máximo isto da popa: a distância da popa ao ponto mais novo mais a
# maior distância do ponto mais novo a qualquer ponto (desigualdade do triângulo), mais 1 cm para os arredondamentos. A
# maior distância é refeita só quando entra um ponto novo (~1 a cada 4 quadros andando); o ponto velho que sai pela frente
# da lista só deixa o limite mais folgado (continua valendo).
func _raio_fita(v: Dictionary, popa: Vector3, pts: Array) -> float:
	if pts.is_empty():
		return 0.01
	var ult: Array = pts[pts.size() - 1]
	var c = v.get("fita_r")
	if c == null or not is_same(c[0], ult):
		var pn: Vector3 = ult[0]
		var r2 := 0.0
		for p in pts:
			r2 = maxf(r2, pn.distance_squared_to(p[0]))
		c = [ult, sqrt(r2)]
		v.fita_r = c
	return popa.distance_to(ult[0]) + float(c[1]) + 0.01

# remada do barquinho (2026-11-09, André: "a remada não tá legal"): dois remos nos toletes, remando de frente
# (empurrando). Uma volta (fase 0..1): pega (as pás entram na água, em pé), empurrada (as pás varrem para trás e o barco
# ganha velocidade, o tronco vai para a frente), solta (as pás saem pingando) e volta (as pás deitadas passam por cima
# da água para a frente). Na curva o remo de dentro varre menos (o barco vira para o lado dele). Parado: os remos
# atravessados, pás fora da água. "empurra" (0..1) vai para o andar.gd: o barco ganha velocidade só com as pás na água.
const REMO_AGUA := 0.45 # parte da volta com as pás na água
func _remar(v: Dictionary, corpo: Node3D, dt: float) -> void:
	var remos := [corpo.get_node_or_null("remo_d"), corpo.get_node_or_null("remo_e")]
	if remos[0] == null or remos[1] == null:
		return
	var meu: bool = v.eu and m.mov.veiculo.get("k", "") == "barquinho"
	var anda: float = absf(float(m.mov.veiculo.get("v", 0.0))) if meu else float(v.get("vel", 0.0))
	var vira: float = clampf(float(v.get("giro", 0.0)) / 0.9, -1.0, 1.0)
	var quer: bool = v.dirigindo and (anda > 0.25 or absf(vira) > 0.3 or (meu and float(m.mov.veiculo.get("quer", 0.0)) > 0.1))
	v.rema = move_toward(float(v.get("rema", 0.0)), 1.0 if quer else 0.0, dt * 2.0)
	var fase: float = float(v.get("fase", 0.0))
	var rapido: float = clampf(anda / float(V.barquinho.vel), 0.0, 1.0)
	var antes := fase
	if float(v.rema) > 0.05 or fase > 0.0:
		fase += dt * (0.6 + 0.35 * rapido)
		if fase >= 1.0:
			fase = fase - 1.0 if float(v.rema) > 0.05 else 0.0 # parando: termina a volta e fica
	v.fase = fase
	var w: float = smoothstep(0.0, 1.0, float(v.rema))
	# na água: entra rápido na pega, sai na solta
	var na_agua: float = smoothstep(0.0, 0.07, fase) * (1.0 - smoothstep(REMO_AGUA - 0.06, REMO_AGUA + 0.04, fase))
	var varre := 0.0 # 0 = pá na frente, 1 = pá atrás
	if fase < REMO_AGUA:
		varre = smoothstep(0.0, 1.0, fase / REMO_AGUA)
	else:
		varre = 1.0 - smoothstep(0.0, 1.0, (fase - REMO_AGUA) / (1.0 - REMO_AGUA))
	v.empurra = na_agua * w
	if meu:
		m.mov.veiculo["empurra"] = v.empurra # o andar.gd só acelera com as pás na água
	var yw: float = -corpo.position.y # a linha d'água no "corpo" (o balanço mexe junto)
	var maos := [Vector3.ZERO, Vector3.ZERO] # [lado +x, lado -x] do barco
	for i in 2:
		var lado: float = 1.0 if i == 0 else -1.0
		var remo: Node3D = remos[i]
		var pino := Vector3(lado * REMO_PINO.x, REMO_PINO.y, REMO_PINO.z)
		# curva para o lado +x (vira > 0): o remo de +x varre pouco e o de -x varre tudo
		var forca: float = 1.0 - clampf(vira * lado, 0.0, 1.0) * 0.85
		var al: float = lerpf(0.55, -0.5, varre) * forca + (1.0 - forca) * 0.05 # ângulo da varrida (rad, + = pá na frente)
		# pá na água: a ponta afunda ~8 cm; na volta passa ~15 cm acima da água
		var queda_agua: float = REMO_PINO.y - (yw - 0.08)
		var queda_ar: float = REMO_PINO.y - (yw + 0.15)
		var be: float = asin(clampf(lerpf(queda_ar, queda_agua, na_agua) / (REMO_FORA - 0.12), -0.9, 0.9))
		var gira: float = lerpf(0.0, PI / 2, smoothstep(0.0, 1.0, na_agua * 1.3)) # pá em pé na água, deitada no ar
		# parado: os remos atravessados, perpendiculares ao barco, as pás um palmo fora da água
		var al0 := 0.0
		var be0: float = asin(clampf((REMO_PINO.y - (yw + 0.1)) / (REMO_FORA - 0.12), -0.9, 0.9))
		al = lerpf(al0, al, w)
		be = lerpf(be0, be, w)
		gira = lerpf(0.0, gira, w)
		var d := Vector3(lado * cos(al) * cos(be), -sin(be), sin(al) * cos(be)) # do tolete para a pá
		var e := d * lado # o eixo +X do remo
		var y := (Vector3.UP - e * e.y).normalized()
		var bs := Basis(e, y, e.cross(y)) * Basis(Vector3.RIGHT, gira * lado)
		remo.transform = Transform3D(bs, pino)
		maos[i] = pino - d * (REMO_DENTRO - 0.04)
		# respingo: a pá entrando (pega) e pingando ao sair (solta); só perto da câmera
		if w > 0.5 and m.fx and m.fx.has_method("part") and corpo.global_position.distance_to(m.camera.global_position if "camera" in m and m.camera else corpo.global_position) < 40.0:
			var pa: Node3D = remo.get_node_or_null("pa")
			if pa:
				var gp: Vector3 = pa.global_position
				var agua_y: float = float(m.terreno.agua.nivel)
				if antes < 0.03 and fase >= 0.03: # pega
					for k in 5:
						m.fx.part(m.fx.FUMA, gp.x, agua_y + 0.02, gp.z, randf_range(-0.5, 0.5), randf_range(0.8, 1.6), randf_range(-0.5, 0.5),
							randf_range(0.35, 0.55), 0.05, 0.02, "f2f8fa", "d8ecf0", 0.75, -6.5, 0.4)
				elif antes < REMO_AGUA and fase >= REMO_AGUA: # solta: a pá sai levantando água
					for k in 7:
						m.fx.part(m.fx.FUMA, gp.x + randf_range(-0.12, 0.12), agua_y + 0.06, gp.z + randf_range(-0.12, 0.12), randf_range(-0.3, 0.3), randf_range(0.6, 1.4), randf_range(-0.6, -0.1),
							randf_range(0.4, 0.6), 0.04, 0.02, "f2f8fa", "d8ecf0", 0.7, -6.5, 0.3)
				if fase > 0.05 and fase < REMO_AGUA and anda > 0.4: # redemoinho da pá na água
					v.poca_t = float(v.get("poca_t", 0.0)) - dt
					if float(v.poca_t) <= 0.0:
						v.poca_t = 0.12
						m.fx.part(m.fx.FUMA, gp.x, agua_y + 0.015, gp.z, 0.0, 0.0, 0.0, 0.9, 0.12, 0.4, "eaf4f6", "cfe6ea", 0.35, 0.0, 0.0)
	v.maos = maos
	# tronco: vai para a frente empurrando e volta; na curva gira um pouco para o remo que trabalha
	var corpo_vai: float = varre if fase < REMO_AGUA else varre
	v.deita = 0.05 + w * (0.06 + 0.2 * corpo_vai)
	v.torce = w * vira * -0.12

# poses de sentado (sentar.gd) no esqueleto de quem está no carrinho ou no barco; tira de quem desceu
const Sentar = preload("res://sentar.gd")
var poses := {} # id -> {pose, esq}
func _poses_sentado(sentados: Dictionary) -> void:
	for id in poses.keys():
		var p: Dictionary = poses[id]
		if not sentados.has(id) or not is_instance_valid(p.esq) or p.esq != _esq_de(id):
			if is_instance_valid(p.pose):
				p.pose.queue_free()
			poses.erase(id)
			if id == "eu":
				m.armar(m.h.modo) # as armas voltam do jeito do modo
			else:
				_armas_outro(id, false)
	for id in sentados:
		var esq = _esq_de(id)
		if not (esq is Skeleton3D) or not is_instance_valid(esq):
			continue
		if not poses.has(id):
			var pose = Sentar.new()
			esq.add_child(pose)
			# depois do inclinar.gd e do braço da espada, antes das molas do cabelo e da saia (como o cavalgar.gd)
			var antes: int = esq.get_child_count() - 1
			for i in esq.get_child_count():
				if esq.get_child(i) is SpringBoneSimulator3D:
					antes = i
					break
			esq.move_child(pose, antes)
			pose.preparar(esq)
			poses[id] = {"pose": pose, "esq": esq}
			if id == "eu":
				m.armar(m.h.modo) # sentado: as duas armas nas costas, mãos no volante ou no remo
			else:
				_armas_outro(id, true)
		_alvos_sentado(poses[id].pose, sentados[id], id)

# outro jogador sentou ou levantou: online.gd arruma as armas de novo (sentado, as duas nas costas; André 2026-11-13:
# "a arma que está na minha mão tem que sair da minha mão e ir para minhas costas")
func _armas_outro(id: String, sentado: bool) -> void:
	if m.online and m.online.outros.has(id):
		var o: Dictionary = m.online.outros[id]
		o.sentado = sentado
		o.modo = "" # o próximo pacote dele arma de novo (online.gd)

func _esq_de(id: String):
	if id == "eu":
		return m.heroi_esq
	if m.online and m.online.outros.has(id):
		return m.online.outros[id].get("esq")
	return null

func _alvos_sentado(pose, v: Dictionary, id := "") -> void:
	var corpo: Node3D = v.no.get_node_or_null("corpo")
	if corpo == null:
		return
	var T: Transform3D = corpo.global_transform
	pose.frente_lobo = T.basis.z.normalized()
	pose.lado_lobo = T.basis.x.normalized()
	pose.cima_lobo = T.basis.y.normalized()
	if v.tipo == "c":
		pose.sela = T * CARRO_BANCO
		for i in 2:
			var sx: float = 1.0 if i == 0 else -1.0
			pose.pe[i] = T * Vector3(sx * CARRO_PE.x, CARRO_PE.y, CARRO_PE.z)
			# mãos no aro, nas "nove e quinze", girando com o volante
			var na_roda := Basis(Vector3.UP, -float(v.get("volante", 0.0)) * 1.6) * Vector3(sx * 0.17, 0.025, 0.0)
			pose.pegada[i] = T * (CARRO_VOLANTE + Basis(Vector3.RIGHT, CARRO_VOLANTE_INCL) * na_roda)
		pose.deita = 0.1
		pose.torce = 0.0
	else:
		pose.sela = T * BARCO_BANCO
		for i in 2:
			var sx2: float = 1.0 if i == 0 else -1.0
			pose.pe[i] = T * Vector3(sx2 * BARCO_PE.x, BARCO_PE.y, BARCO_PE.z)
			var maos: Array = v.get("maos", [Vector3(0.24, 0.5, 0.16), Vector3(-0.24, 0.5, 0.16)])
			pose.pegada[i] = T * maos[i]
		pose.deita = float(v.get("deita", 0.06))
		pose.torce = float(v.get("torce", 0.0))
		# o herói pescando com as animações do KayKit (pesca.gd): os braços e o tronco ficam com a animação
		var pescando: bool = id == "eu" and m.pesca != null and m.pesca.st != "" and m.pesca._kk
		pose.maos = not pescando
		if pescando:
			pose.deita = 0.0
			pose.torce = 0.0

func _costas(id: String, corpo: Node3D, pk, esq) -> void:
	var k := ""
	if pk is Dictionary:
		k = str(pk.get("k", ""))
	elif pk is String:
		k = pk
	var no: Node3D = costas.get(id)
	if k == "" or not PK.has(k) or corpo == null or not is_instance_valid(corpo) or not corpo.visible:
		if no:
			no.visible = false
		return
	if no == null or no.get_meta("k", "") != k:
		if no:
			no.queue_free()
		no = modelo_pack(k)
		no.set_meta("k", k)
		no.scale = Vector3.ONE * 0.95
		m.add_child(no)
		costas[id] = no
	no.visible = true
	var ry: float = corpo.rotation.y
	var alto := 0.62
	var atras := 0.36
	if id == "eu" and m.mov.veiculo.get("k", "") == "carrinho":
		alto = 0.36
		atras = 0.3
	# o fundo do caixote fica um palmo abaixo do peito (Quimera: nas costas, com as alças)
	var base := corpo.position + Vector3(0, alto + 0.33, 0)
	if esq is Skeleton3D and is_instance_valid(esq): # preso no peito de cima do esqueleto: acompanha o corpo correndo e agachado
		var i: int = (esq as Skeleton3D).find_bone("J_Bip_C_UpperChest")
		if i >= 0:
			var peito: Vector3 = (esq as Skeleton3D).get_bone_global_pose(i).origin
			# sentado no barquinho ou no carrinho (André 2026-11-21: "muito alto qd sentado no barquinho"): a pose de fora
			# é a da animação em pé; vale o peito já sentado que o sentar.gd guardou
			var ps = poses.get(id)
			if ps is Dictionary and ps.get("esq") == esq and is_instance_valid(ps.get("pose")) and ps.pose.peito_ok:
				peito = ps.pose.peito_final
			base = (esq as Skeleton3D).global_transform * peito - Vector3(0, 0.38, 0)
			# nadando (André 2026-12-01: "quando eu nado com o pack nas costas, o pack tá sumindo"): o corpo deita na água
			# e o caixote ficava em pé, abaixo do peito, dentro d'água. Com o corpo deitado ele segue a coluna (quadril ->
			# peito) e fica em cima das costas, por cima da água
			var iq: int = (esq as Skeleton3D).find_bone("J_Bip_C_Hips")
			if iq >= 0:
				var gt: Transform3D = (esq as Skeleton3D).global_transform
				var col: Vector3 = gt * peito - gt * (esq as Skeleton3D).get_bone_global_pose(iq).origin
				if col.length() > 0.05 and col.normalized().y < 0.7:
					col = col.normalized()
					var dir := Vector3(cos(ry), 0, -sin(ry)) # o lado direito do corpo: o eixo em que ele deita
					var costa := col.cross(dir).normalized() # para onde as costas olham (em pé: para trás; deitado: para cima)
					var b := Basis(dir, col, dir.cross(col)).orthonormalized()
					no.transform = Transform3D(b.scaled(Vector3.ONE * 0.95), gt * peito - col * 0.3 + costa * (atras - 0.06))
					return
	no.position = base + Vector3(-sin(ry) * atras, 0, -cos(ry) * atras)
	no.rotation = Vector3(0, ry, 0) # saiu da água: o caixote volta a ficar em pé

# Recrutas e bots a bordo (André 2026-11-23: "meus parças ficam trêmulos no mercante andando no mar, caminhando e
# parados"): o navio na tela anda com o herói (na hora) e o corpo dos outros vinha da posição do mundo do servidor
# (atrasada e entre fotos); com o navio andando, um escorregava em cima do outro. Agora o servidor manda o lugar deles NO
# navio (online.gd o.bd = [dono, lx, lz, giro]) e eles ficam presos no navio que está na tela, como o herói.
func _no_conves(dt: float) -> void:
	if m.online == null or not ("outros" in m.online):
		return
	var deck: float = float(m.terreno.agua.nivel) + float(V.navio.solido.conves)
	for id in m.online.outros:
		var o: Dictionary = m.online.outros[id]
		var bd = o.get("bd")
		if not (bd is Array) or (bd as Array).size() < 4:
			o.erase("bd_l")
			continue
		var v: Dictionary = veic.get("n:" + str(bd[0]), {})
		if v.is_empty() or o.get("no") == null:
			continue
		var nav: Node3D = v.no
		# o servidor já pôs ele longe do navio (desceu e foi andando, André 2026-11-28: a Flora "parecia presa no
		# mercante" e fez a ordem): o lugar no navio é velho, ele volta a andar pela posição do mundo
		var al = o.get("alvo")
		if al is Vector3 and Vector2((al as Vector3).x - nav.position.x, (al as Vector3).z - nav.position.z).length() > 10.0:
			o.erase("bd")
			o.erase("bd_l")
			continue
		var l := Vector2(float(bd[1]), float(bd[2]))
		# o lugar no navio muda aos passinhos (20 fotos por segundo): desliza até ele; chegou agora ou pulou longe: vai direto
		var lv = o.get("bd_l")
		if not (lv is Vector2) or str(o.get("bd_n", "")) != str(bd[0]) or (lv as Vector2).distance_to(l) > 3.0:
			lv = l
		else:
			lv = (lv as Vector2).lerp(l, minf(1.0, dt * 10.0))
		o.bd_l = lv
		o.bd_n = str(bd[0])
		var ry: float = nav.rotation.y
		var s := sin(ry)
		var c := cos(ry)
		var no: Node3D = o.no
		no.position = Vector3(nav.position.x + lv.x * c + lv.y * s, deck, nav.position.z - lv.x * s + lv.y * c)
		no.rotation.y = lerp_angle(no.rotation.y, ry + float(bd[3]), minf(1.0, dt * 15.0))

