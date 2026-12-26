extends Node3D
# Mato alto de verdade (André 2026-11-10: "os matos crescendo assim, mais mato mesmo, em vez de ser um chão pintado de
# verde", foto de referência com capim alto, samambaia e moita). A cor continua a do jogo (pintadinha); o que muda é
# que o chão ganha volume: touceiras de capim com folhas de verdade, umas mais altas, e samambaias soltas.
#
# Desempenho primeiro (Poco X7 e celulares mais fracos, como o Note 10 Lite):
# - só existe mato PERTO do herói: o chão em volta é picado em quadrados de CEL m e só os que ficam a menos de "raio"
#   metros ganham mato; andando, os de trás voltam para a fila e os da frente nascem (no máximo ORCAMENTO_US de conta
#   por quadro, nada de engasgo);
# - cada quadrado é um MultiMesh (a placa de vídeo desenha todas as touceiras de uma vez) e a câmera só desenha os
#   quadrados que vê; o capim são 3 cartas cruzadas com folhinhas desenhadas (12 triângulos por touceira); sem sombra;
# - longe a touceira encolhe até sumir (mato.gdshader), então não aparece a borda do círculo;
# - Qualidade gráfica (grafico.gd): Alta = mais denso e mais longe; Média menos; Baixa só um pouco em volta do herói,
#   sem samambaia.
# Onde nasce: no chão de grama. Não nasce em estrada e trilha, na água (lago, mar, rio e a beirada de terra deles), na
# areia da praia, em encosta de pedra, embaixo de casa, pedra, móvel (o chão ali é mais alto que o terreno) nem dentro
# dos lotes com construção ou horta. O sorteio de cada quadrado é sempre o mesmo (semente pelo quadrado).

# Mato de longe (André 2026-11-30: "dá pra ver o mapa logo a uns 10 metros sem grama, e enquanto eu tô caminhando a
# grama vai aparecendo... nas partes mais distantes a grama aparecer como um bloco só"). Duas mudanças:
# - o mato encolhe pela distância do HERÓI, não da câmera: a câmera fica ~13 m atrás e no alto, então o capim da frente
#   já começava a sumir uns 10 m à frente do herói. Os quadrados já existiam até raio + 4 m do herói: mesmo custo;
# - camada de longe (camada 1): quadrados maiores (CEL_LONGE), touceiras grandes e espalhadas, só capim, que crescem
#   onde o mato de perto encolhe e somem em "longe" m. De longe parece um tapete de capim, com poucas touceiras
#   (poucos triângulos, ~1 chamada de desenho por quadrado de 32 m). A Baixa não tem (longe 0).
const CEL := 16.0
const CEL_LONGE := 32.0
const CELS := [CEL, CEL_LONGE]
const ORCAMENTO_US := 1300 # conta de mato por quadro (µs); o resto fica para o próximo quadro
# André 2026-12-01 (vídeo do Poco: "em volta aparece, mas fora não aparece nada"): a camada de longe só andava quando a
# de perto não tinha nada na fila; correndo no celular a de perto sempre tinha, e a de longe nunca nascia. Agora cada
# camada tem a sua conta por quadro (a de longe, ORCAMENTO_LONGE_US)
const ORCAMENTO_LONGE_US := 700
const ORCAMENTOS := [ORCAMENTO_US, ORCAMENTO_LONGE_US]
const CACHE_MAX := 600 # quadrados já sorteados guardados (voltar por onde passou não refaz a conta)
# André 2026-11-30 ("pode diminuir só o raio do jogador mesmo, em volta do jogador, e o resto tudo ser textura"): o
# mato de verdade ficou num raio menor (Alta 30 -> 20 m, Média 22 -> 16; metade das touceiras na Alta) e o resto é a
# camada de longe.
# por nível de qualidade (grafico.gd BAIXA, MEDIA, ALTA): raio em m, touceiras por m² e samambaias por m²; longe = até
# onde vai a camada de longe (0 = sem) e dens_l = touceiras grandes por m² nela
# André 2026-12-01 ("não tô vendo em volta a grama, nem que seja a de mentira"): longe 5x mais cheio (Alta 0,1 -> 0,5,
# Média 0,3) e até 70 m na Alta: +~40 mil triângulos e +~20 chamadas de desenho na foto de teste (de ~460 mil / 650)
const NIVEIS := [
	{"raio": 14.0, "dens": 0.55, "sam": 0.0, "longe": 0.0, "dens_l": 0.0},
	{"raio": 16.0, "dens": 0.95, "sam": 0.02, "longe": 44.0, "dens_l": 0.3},
	{"raio": 20.0, "dens": 1.4, "sam": 0.035, "longe": 70.0, "dens_l": 0.5},
]

var m # main.gd
var T # terreno.gd
var _mat: ShaderMaterial
var _malha_capim: ArrayMesh
var _mat_sam: ShaderMaterial # a samambaia é de malha (sem a textura do capim)
var _mat_longe: ShaderMaterial # capim da camada de longe (cresce onde o de perto encolhe)
var _malha_longe: ArrayMesh
var _malha_samambaia: ArrayMesh
var _malha_flor: ArrayMesh # flores das fazendas de plantio (2026-12-26)
var _mascara: Image # relevo/mundo_mascara.png: R estradas, B chão do mapa de hoje
var _masc_area := Vector4()
var _nivel := -1
var P: Dictionary = NIVEIS[2]
# cada coisa abaixo tem uma por camada ([perto, longe]); as chaves são o quadrado (Vector2i) no tamanho da camada
var _vivos := [{}, {}] # Vector2i -> [MultiMeshInstance3D capim, samambaia ou null, flores ou null]
var _cache := [{}, {}] # Vector2i -> [buffer capim, buffer samambaia, sinal do chão, buffer flores]
var _fila := [[], []] # quadrados a montar, do mais perto para o mais longe
var _fazendo := [{}, {}] # quadrado sendo sorteado aos poucos: {k, i, capim, sam, rng}
var _centro := [Vector2i(999999, 999999), Vector2i(999999, 999999)]
var _sinal_obst := -1 # soma de peças e hortas de todos os lotes: igual = nada mudou, nem olha lote por lote
var _sinais := {} # lote -> sinal (peças e horta); mudou: só os quadrados daquele lote são sorteados de novo
var _refazer := [{}, {}] # quadrados na tela que estão sendo sorteados de novo (o mato velho fica até o novo ficar pronto)
var _t_sinal := 0.0
# o chão de cada quadrado quando o mato foi sorteado (5 pontos): se mudar depois (base nivelada, estrada, qualquer
# coisa), o quadrado é sorteado de novo (André 2026-11-23: "um monte de coisa voando")
var _sig := [{}, {}] # Vector2i -> float
var _t_sig := 0.0
var _sig_i := 0
var _sig_L := 0
func _sig_chao(k: Vector2i, L := 0) -> float:
	var s := 0.0
	var c: float = CELS[L]
	for d in [Vector2(0.5, 0.5), Vector2(0.15, 0.15), Vector2(0.85, 0.15), Vector2(0.15, 0.85), Vector2(0.85, 0.85)]:
		s += T.chao_relevo((k.x + d.x) * c, (k.y + d.y) * c)
	return s
func _conferir_chao(dt: float) -> void:
	_t_sig -= dt
	if _t_sig > 0.0:
		return
	_t_sig = 0.25
	_sig_L = 1 - _sig_L # uma camada de cada vez
	var L := _sig_L
	if _vivos[L].is_empty():
		return
	var ks: Array = _vivos[L].keys()
	_sig_i = (_sig_i + 1) % ks.size()
	var k: Vector2i = ks[_sig_i]
	if _refazer[L].has(k) or not _sig[L].has(k):
		return
	if absf(_sig_chao(k, L) - float(_sig[L][k])) > 0.25:
		_cache[L].erase(k)
		_refazer[L][k] = true
		_fila[L].push_front(k)
var _matas: Array = [] # áreas de mata do mapa de hoje (chão de floresta: mato mais ralo)
var _livres: Array = [] # MultiMeshInstance3D sem uso (reaproveitados)

func _init(jogo) -> void:
	m = jogo
	T = jogo.terreno
	name = "Mato"

func _ready() -> void:
	T.chao_mudou.connect(chao_mudou_areas)
	_fazendas = fazendas(m.P.dados)
	_mat = ShaderMaterial.new()
	_mat.shader = load("res://mato.gdshader")
	_mat.set_shader_parameter("grama_tex", load("res://modelos/forrest_ground_01.jpg"))
	_mat_sam = _mat.duplicate()
	_mat.set_shader_parameter("capim_tex", load("res://mato_capim.png"))
	_mat.set_shader_parameter("com_textura", true)
	_malha_capim = _touceira_capim()
	_malha_samambaia = _touceira_samambaia()
	_malha_flor = _touceira_flor()
	_mat_longe = _mat.duplicate()
	_malha_longe = _malha_capim.duplicate()
	_malha_longe.surface_set_material(0, _mat_longe)
	if not T.mundo_g.is_empty() and ResourceLoader.exists("res://relevo/mundo_mascara.png"):
		_mascara = preload("res://imagem_cpu.gd").ler(load("res://relevo/mundo_mascara.png")) # pelo arquivo, não pela placa (Mali-G72)
		if _mascara.is_compressed():
			_mascara.decompress()
		_masc_area = T.area_mascara(_mascara.get_width())
	for o in m.mundo.get("areas", []):
		if o.get("mata", false):
			_matas.append(o)

# ---------- malhas (uma touceira de cada, feita aqui: nada de arquivo de modelo) ----------

# Capim (2026-11-10, André: "parecendo uns fiapos de plástico, eu queria mais uns bush fininhos, igual a da foto"):
# em vez de folhas de malha, 3 cartas cruzadas com a textura mato_capim.png (centenas de folhinhas finas desenhadas,
# ferramentas/mato/textura_mato.py), recortadas no shader. Cada carta tem 2 gomos na altura para o vento dobrar.
# 12 triângulos por touceira (a de malha tinha 70): bem mais leve para a placa de vídeo.
# 1 m de largura e 1 m de altura (a escala de cada touceira ajusta). UV.x 0-1 na carta (o shader escolhe a metade
# da textura pela touceira), UV.y = altura (0 no pé, 1 em cima).
func _touceira_capim() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for q in 3:
		var ang := PI * q / 3.0 + 0.2
		var lado := Vector3(cos(ang), 0.0, sin(ang)) * 0.5
		var nrm := Vector3(-lado.z, 0.0, lado.x).normalized()
		for g in 2:
			var t0 := g / 2.0
			var t1 := (g + 1) / 2.0
			var a := -lado + Vector3(0, t0, 0)
			var b := lado + Vector3(0, t0, 0)
			var c := lado + Vector3(0, t1, 0)
			var e := -lado + Vector3(0, t1, 0)
			for v in [[a, 0.0, t0], [b, 1.0, t0], [c, 1.0, t1], [a, 0.0, t0], [c, 1.0, t1], [e, 0.0, t1]]:
				st.set_normal(nrm)
				st.set_uv(Vector2(v[1], v[2]))
				st.add_vertex(v[0])
	st.index()
	var mesh := st.commit()
	mesh.surface_set_material(0, _mat)
	return mesh

# Samambaia: 6 frondes em arco saindo do pé, cada uma com a haste e os folíolos (pares de triângulos) diminuindo até a
# ponta. Mais larga que alta (0,6 m de raio a escala 1).
func _touceira_samambaia() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng := RandomNumberGenerator.new()
	rng.seed = 2220
	var n := 6
	for f in n:
		var ang := TAU * f / n + rng.randf_range(-0.3, 0.3)
		var dir := Vector3(cos(ang), 0.0, sin(ang))
		var lado := Vector3(-dir.z, 0.0, dir.x)
		var comp := rng.randf_range(0.45, 0.6)
		var sobe := rng.randf_range(0.32, 0.45)
		var pts: Array = []
		var segs := 7
		for s in segs + 1:
			var t := float(s) / segs
			# arco: sobe e depois cai, como a fronde da samambaia
			pts.append(dir * comp * t + Vector3(0.0, sobe * sin(t * PI * 0.8) * (1.0 - 0.25 * t), 0.0))
		var nrm := (Vector3.UP * 1.0 + dir * 0.3).normalized()
		for s in segs:
			var t := float(s) / segs
			var a: Vector3 = pts[s]
			var b: Vector3 = pts[s + 1]
			var hw := 0.012 * (1.0 - t)
			# haste
			_tri(st, a - lado * hw, a + lado * hw, b, t * 0.7 + 0.3, t * 0.7 + 0.3, (t + 1.0 / segs) * 0.7 + 0.3, nrm)
			if s == 0:
				continue
			# folíolos dos dois lados, para fora e um pouco para a frente, caindo
			var fol := 0.13 * sin(PI * (0.15 + 0.85 * t)) + 0.02
			for sg: float in [-1.0, 1.0]:
				var base := a.lerp(b, 0.15)
				var p := base + lado * sg * fol + dir * fol * 0.35 + Vector3(0.0, -fol * 0.25, 0.0)
				var q := a.lerp(b, 0.85)
				var h := 0.55 + 0.45 * t
				_tri(st, base, p, q, h, 1.0, h, nrm)
	st.index()
	var mesh := st.commit()
	mesh.surface_set_material(0, _mat_sam)
	return mesh

# ---------- fazendas de plantio (André 2026-12-26: "deveria ser a área mais rica, bonita e fértil") ----------
# Dentro delas o capim é mais verde, nascem moitas de flores e o chão tem faixas de terra arada escura (só desenho: a
# regra de plantar não muda), onde o mato não nasce. O chão é do terreno_mundo.gdshader, com a mesma conta de terra_arada.
const FLOR_CAMADA := 0.72 # quanto da sorte das touceiras vira flor onde a mancha de flores passa (1 = nenhuma)
const FLORES := [Color(0.95, 0.78, 0.16), Color(0.93, 0.9, 0.86), Color(0.85, 0.22, 0.2), Color(0.55, 0.36, 0.85), Color(0.95, 0.5, 0.65)]

# x, z e raio de cada fazenda (shared/dados.js FAZENDAS_PLANTIO, vai em habilidades.json)
static func fazendas(P0: Dictionary) -> PackedVector3Array:
	var r := PackedVector3Array()
	for f in P0.get("fazendas", []):
		r.append(Vector3(float(f.x), float(f.z), float(f.r)))
	return r

var _fazendas := PackedVector3Array()
func _na_fazenda(x: float, z: float, folga := 0.0) -> bool:
	for f in _fazendas:
		if Vector2(x - f.x, z - f.y).length() < f.z - 6.0 + folga:
			return true
	return false

# as faixas de terra arada (-1 a 1; terra acima de ~0,33): a mesma conta do terreno_mundo.gdshader
static func terra_arada(x: float, z: float) -> float:
	return sin(x * 0.19 + sin(z * 0.13) * 1.6) * 0.5 + sin(z * 0.23 + sin(x * 0.11) * 1.9) * 0.5

# Moita de flores: 4 hastes, cada uma com uma flor de 5 pétalas (44 triângulos). A cor é a da instância
func _touceira_flor() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng := RandomNumberGenerator.new()
	rng.seed = 26
	var n := 4
	for f in n:
		var ang := TAU * f / n + rng.randf_range(-0.4, 0.4)
		var o := Vector3(cos(ang), 0.0, sin(ang)) * rng.randf_range(0.08, 0.32)
		var t := o * 1.25 + Vector3(0.0, rng.randf_range(0.34, 0.56), 0.0)
		var l := Vector3(-sin(ang), 0.0, cos(ang)) * 0.012
		_tri(st, o - l, o + l, t, 0.0, 0.0, 0.18, Vector3.UP)
		var r := rng.randf_range(0.055, 0.08)
		for p in 5:
			var a := TAU * p / 5.0 + ang
			var d := Vector3(cos(a), 0.25, sin(a)) * r
			var w := Vector3(-sin(a), 0.0, cos(a)) * r * 0.42
			_tri(st, t, t + d * 0.7 - w, t + d * 0.7 + w, 0.55, 1.0, 1.0, Vector3.UP)
			_tri(st, t + d * 0.7 - w, t + d * 1.15, t + d * 0.7 + w, 1.0, 1.0, 1.0, Vector3.UP)
	st.index()
	var mesh := st.commit()
	mesh.surface_set_material(0, _mat_sam)
	return mesh

func _tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, ha: float, hb: float, hc: float, nrm: Vector3) -> void:
	for v in [[a, ha], [b, hb], [c, hc]]:
		st.set_normal(nrm)
		st.set_uv(Vector2(0.0, v[1]))
		st.add_vertex(v[0])

# ---------- todo quadro: quais quadrados em volta do herói têm mato ----------

var ms := 0.0 # tempo do mato por quadro (média), aparece no Teste (André 2026-11-11, auditoria de FPS)
func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:mato", us_parte)
		if us_parte >= 1000:
			L_parte.ev("mato", t0_parte)

func _process_parte(dt: float) -> void:
	var t0 := Time.get_ticks_usec()
	_passo(dt)
	ms = lerp(ms, (Time.get_ticks_usec() - t0) / 1000.0, 0.05)
	# (o registro das travadas recebe o "mato" uma vez só, em _process: aqui ele contava em dobro, 2026-12-24)

func _passo(dt: float) -> void:
	if m.heroi == null:
		return
	var nv: int = m.grafico.nivel if m.grafico else 2
	if nv != _nivel:
		_nivel = nv
		P = NIVEIS[nv]
		for mt in [_mat, _mat_sam]:
			mt.set_shader_parameter("encolhe_de", P.raio * 0.7)
			mt.set_shader_parameter("encolhe_ate", P.raio)
		# a de longe cresce onde a de perto encolhe e some em "longe"
		_mat_longe.set_shader_parameter("surge_de", P.raio * 0.7)
		_mat_longe.set_shader_parameter("surge_ate", P.raio)
		_mat_longe.set_shader_parameter("encolhe_de", float(P.longe) * 0.8)
		_mat_longe.set_shader_parameter("encolhe_ate", float(P.longe))
		_limpar(false) # a densidade mudou: sorteia de novo
	var hp: Vector3 = m.heroi.global_position
	# FPS (09/12): o ponto onde o herói pisa só vai para a placa de vídeo quando muda (parado é o mesmo)
	var pisa := Vector4(hp.x, hp.y, hp.z, 0.9)
	for mt in [_mat, _mat_sam, _mat_longe]:
		var pisa_ant = mt.get_shader_parameter(&"pisa")
		if typeof(pisa_ant) != TYPE_VECTOR4 or pisa_ant != pisa:
			mt.set_shader_parameter(&"pisa", pisa)
	_t_sinal -= dt
	if _t_sinal <= 0.0:
		_t_sinal = 2.0
		var sn := _sinal_obstaculos()
		if sn != _sinal_obst:
			_sinal_obst = sn
			_conferir_lotes()
	for L in 2:
		var c := Vector2i(floori(hp.x / CELS[L]), floori(hp.z / CELS[L]))
		if c != _centro[L]:
			_centro[L] = c
			_refazer_fila(hp, L)
	_conferir_chao(dt)
	_trabalhar()

# raio da camada: perto = "raio"; longe = "longe" (0 = sem camada de longe)
func _raio(L: int) -> float:
	return float(P.raio) if L == 0 else float(P.longe)

func _refazer_fila(hp: Vector3, L := 0) -> void:
	var cel: float = CELS[L]
	var raio := _raio(L)
	var r: float = raio + 4.0 if raio > 0.0 else 0.0 # o quadrado nasce um pouco antes de a touceira começar a aparecer
	# a de longe não precisa dos quadrados de perto, onde ela ainda não cresceu (surge_de)
	var r_dentro: float = maxf(0.0, float(P.raio) * 0.7 - 2.0) if L == 1 else -1.0
	var n := int(ceil(r / cel))
	var quer := {}
	for j in range(-n, n + 1):
		for i in range(-n, n + 1):
			var k: Vector2i = _centro[L] + Vector2i(i, j)
			var mx := (k.x + 0.5) * cel
			var mz := (k.y + 0.5) * cel
			# distância do herói ao ponto mais perto do quadrado
			var dx := maxf(0.0, absf(hp.x - mx) - cel * 0.5)
			var dz := maxf(0.0, absf(hp.z - mz) - cel * 0.5)
			if dx * dx + dz * dz > r * r:
				continue
			if r_dentro > 0.0: # quadrado inteiro dentro do círculo onde a de longe ainda não aparece
				var fx := absf(hp.x - mx) + cel * 0.5
				var fz := absf(hp.z - mz) + cel * 0.5
				if fx * fx + fz * fz < r_dentro * r_dentro:
					continue
			quer[k] = dx * dx + dz * dz
	var vivos: Dictionary = _vivos[L]
	for k in vivos.keys():
		if not quer.has(k):
			_soltar(k, L)
	var refazer: Dictionary = _refazer[L]
	var fila: Array = quer.keys().filter(func(k): return not vivos.has(k) or refazer.has(k))
	fila.sort_custom(func(a, b): return quer[a] < quer[b])
	_fila[L] = fila
	if not _fazendo[L].is_empty() and not quer.has(_fazendo[L].k):
		_fazendo[L] = {}

func _trabalhar() -> void:
	for L in 2:
		_trabalhar_camada(L)

func _trabalhar_camada(L: int) -> void:
	var t0 := Time.get_ticks_usec()
	while Time.get_ticks_usec() - t0 < ORCAMENTOS[L]:
		if _fazendo[L].is_empty():
			if _fila[L].is_empty():
				return
			var k: Vector2i = _fila[L].pop_front()
			if _vivos[L].has(k) and not _refazer[L].has(k):
				continue
			if _cache[L].has(k):
				var cc: Array = _cache[L][k]
				_mostrar(k, cc[0], cc[1], cc[2], L, cc[3])
				continue
			var rng := RandomNumberGenerator.new()
			rng.seed = hash(Vector3i(k.x, k.y, 20261110 + L))
			var cel: float = CELS[L]
			var dens: float = NIVEIS[2].dens if L == 0 else float(P.dens_l)
			_fazendo[L] = {"sig": _sig_chao(k, L), "k": k, "i": 0, "n": int(cel * cel * dens), "capim": PackedFloat32Array(),
				"sam": PackedFloat32Array(), "flor": PackedFloat32Array(), "faz": _na_fazenda((k.x + 0.5) * cel, (k.y + 0.5) * cel, cel), "rng": rng, "L": L, "lotes": _lotes_perto(Rect2(k.x * cel, k.y * cel, cel, cel))}
		_sortear_um_pouco(t0, L)

# sorteia touceiras do quadrado em andamento até acabar o tempo do quadro. O sorteio é sempre o da Alta (mesma
# semente); a Média e a Baixa ficam com a fração do começo da lista (o mesmo mato, só mais ralo).
func _sortear_um_pouco(t0: int, L := 0) -> void:
	var f: Dictionary = _fazendo[L]
	_lotes_cel = f.get("lotes") # cada camada sorteia o seu quadrado: os lotes perto dele
	var k: Vector2i = f.k
	var cel: float = CELS[L]
	var rng: RandomNumberGenerator = f.rng
	var frac: float = P.dens / NIVEIS[2].dens
	var frac_sam: float = P.sam / NIVEIS[2].sam
	while f.i < f.n:
		if Time.get_ticks_usec() - t0 >= ORCAMENTOS[L]:
			return
		f.i += 1
		var x := (k.x + rng.randf()) * cel
		var z := (k.y + rng.randf()) * cel
		var sorte := rng.randf()
		var giro := rng.randf() * TAU
		var esc := rng.randf()
		var esc_y := rng.randf()
		var tom := rng.randf()
		var tipo := rng.randf()
		var y := _chao_de_grama(x, z, sorte)
		if is_nan(y):
			continue
		var faz: bool = f.faz and _na_fazenda(x, z)
		if faz and terra_arada(x, z) > 0.3 + sorte * 0.06:
			continue # terra arada: sem mato por cima
		if L == 1:
			# longe: só capim, touceiras grandes e baixas (de longe lêem como um tapete de capim, não como fiapos)
			var sl := lerpf(1.7, 2.4, esc)
			var bl := Basis(Vector3.UP, giro).scaled(Vector3(sl, lerpf(0.5, 0.75, esc_y), sl))
			var cl := _cor_capim(tom, x, z)
			cl.a = 1.0 if tipo > 0.75 else 0.0
			_por(f.capim, bl, Vector3(x, y - 0.04, z), cl)
			continue
		if tipo < NIVEIS[2].sam / NIVEIS[2].dens:
			if sorte < frac_sam:
				var s := lerpf(0.75, 1.25, esc)
				var b := Basis(Vector3.UP, giro).scaled(Vector3(s, s * lerpf(0.85, 1.15, esc_y), s))
				_por(f.sam, b, Vector3(x, y - 0.02, z), _cor_samambaia(tom))
			continue
		if sorte >= frac:
			continue
		if faz and frac_sam > 0.0 and tom > FLOR_CAMADA and sin(x * 0.23 + sin(z * 0.17) * 2.0) + sin(z * 0.31) > -0.25:
			var sf := lerpf(1.0, 1.5, esc)
			var cf: Color = FLORES[posmod(floori(x / 7.0) * 3 + floori(z / 7.0) * 5 + (1 if giro > 4.6 else 0), FLORES.size())]
			_por(f.flor, Basis(Vector3.UP, giro).scaled(Vector3(sf, sf, sf)), Vector3(x, y - 0.02, z), cf)
			continue
		# capim: a maioria até o joelho, algumas touceiras mais altas (como na foto); 1 em 4 é o capim de beira
		# (folhas largas e pendões, a metade direita da textura: alfa da cor = 1)
		var s := lerpf(1.0, 1.5, esc)
		var alto := lerpf(0.4, 0.68, esc_y)
		if esc_y > 0.8:
			alto = lerpf(0.8, 1.05, (esc_y - 0.8) / 0.2)
		var b := Basis(Vector3.UP, giro).scaled(Vector3(s, alto, s))
		var cor: Color = m.hsl(lerpf(0.26, 0.31, tom), 0.58, lerpf(0.27, 0.38, tom)) if faz else _cor_capim(tom, x, z)
		cor.a = 1.0 if tipo > 0.75 else 0.0
		_por(f.capim, b, Vector3(x, y - 0.04, z), cor)
	_cache[L][k] = [f.capim, f.sam, f.sig, f.flor]
	if _cache[L].size() > CACHE_MAX:
		_cache[L].erase(_cache[L].keys()[0])
	_fazendo[L] = {}
	_mostrar(k, f.capim, f.sam, f.sig, L, f.flor)

# PALETA da grama do jogo (main.gd montar_grama: hsl 0,22-0,27 / 0,45-0,62 / 0,3-0,46), em manchas: umas touceiras
# mais secas, amareladas, como na foto
func _cor_capim(t: float, x: float, z: float) -> Color:
	var mancha := sin(x * 0.07 + sin(z * 0.05) * 2.0) * 0.5 + 0.5
	var h := lerpf(0.27, 0.2, mancha * 0.6 + t * 0.4)
	var c: Color = m.hsl(h, lerpf(0.45, 0.6, t), lerpf(0.3, 0.44, t))
	if t > 0.9:
		c = m.hsl(0.15, 0.42, 0.48) # palha seca solta
	return c

func _cor_samambaia(t: float) -> Color:
	return m.hsl(lerpf(0.25, 0.3, t), lerpf(0.42, 0.55, t), lerpf(0.28, 0.38, t))

func _por(buf: PackedFloat32Array, b: Basis, o: Vector3, c: Color) -> void:
	buf.append_array(PackedFloat32Array([b.x.x, b.y.x, b.z.x, o.x, b.x.y, b.y.y, b.z.y, o.y, b.x.z, b.y.z, b.z.z, o.z, c.r, c.g, c.b, c.a]))

# altura do chão em (x, z) se ali é chão de grama aberto; NAN onde o mato não nasce
func _chao_de_grama(x: float, z: float, sorte: float) -> float:
	var mapa_hoje := true
	var praia := true # perto do mar o chão baixo é areia; longe dele é grama (máscara A, 2026-12-26)
	if _mascara:
		var i := int((x - _masc_area.x) / _masc_area.z * _mascara.get_width())
		var j := int((z - _masc_area.y) / _masc_area.w * _mascara.get_height())
		if i >= 0 and j >= 0 and i < _mascara.get_width() and j < _mascara.get_height():
			var c := _mascara.get_pixel(i, j)
			if c.r > 0.12 + sorte * 0.25: # estrada (a borda fica rala, não reta)
				return NAN
			mapa_hoje = c.b > 0.5
			praia = c.a > 0.75
	if mapa_hoje:
		if m.peso_vila(x, z) > 0.08 + sorte * 0.5 or m.fora_do_plano(x, z): # o capim fica ralo até a terra, sem linha reta
			return NAN
		# chão de floresta: bem mais ralo que o campo
		if sorte > 0.3 and _na_mata(x, z):
			return NAN
	else:
		var hm: float = T.altura_mundo(x, z)
		if hm < (1.7 if praia else 0.05): # areia da praia e beira do mar (terreno_mundo.gdshader praia)
			return NAN
		# encosta de pedra: o chão do mundo vira cascalho e rocha (terreno_mundo.gdshader pr)
		var gx: float = T.altura_mundo(x + 1.5, z) - T.altura_mundo(x - 1.5, z)
		var gz: float = T.altura_mundo(x, z + 1.5) - T.altura_mundo(x, z - 1.5)
		if gx * gx + gz * gz > 1.1 * 1.1:
			return NAN
		if T.mundo_g.get("rio", "") != "":
			var gi := int(round((x - float(T.mundo_g.x0)) / float(T.mundo_g.passo)))
			var gj := int(round((z - float(T.mundo_g.z0)) / float(T.mundo_g.passo)))
			if gi >= 0 and gj >= 0 and gi < int(T.mundo_g.nx) and gj < int(T.mundo_g.nz) and str(T.mundo_g.rio).unicode_at(gj * int(T.mundo_g.nx) + gi) > 48:
				return NAN # rio e barranco
	if not T.no_lago(x, z).is_empty():
		return NAN
	if m.base_cla != null and m.base_cla.na_estrada(x, z, sorte): # a estrada da base do clã (terra batida)
		return NAN
	if m.base_cla != null and m.base_cla.sem_mato(x, z): # rua e praça pintadas da cidade do clã (base_cla.gd _marcar_sem_chao: sem grama por cima)
		return NAN
	var base: float = T.chao_relevo(x, z)
	var h: float = T.altura(x, z)
	if h > base + 0.05: # casa, pedra, móvel, cais...
		return NAN
	if _encosta_em_solido(x, z, base): # 2026-11-11 (André: "as gramas novas se sobressaindo no chão das casas")
		return NAN
	if m.vilas_mundo != null and m.vilas_mundo.sem_mato(x, z): # praça e trilhas de terra das mini vilas
		return NAN
	if _no_lote(x, z) or m.no_totem(x, z): # terreno com obra e pedra do totem de teleporte
		return NAN
	return h

# FPS (09/12, parte 20): cada touceira sorteada passava pelas 181 matas do mapa inteiro (~41 µs no PC, 80% da conta da
# touceira; andando, o capim novo chegava a 2 ms por quadro). Agora cada mata fica numa grade de MATA_G m, nas casas
# que o quadrado em volta do círculo dela toca (com 1 m de folga), e a conta só olha as da casa do ponto, com os mesmos
# números (x, z e rx² da mata). Fora do círculo a mata não conta e a resposta não depende da ordem (o ponto em qualquer
# mata, com sorte > 0,3, fica sem mato): a mesma de antes.
const MATA_G := 32.0
var _matas_grade := {} # casa da grade -> PackedFloat64Array [x, z, rx², ...] das matas que tocam a casa
var _matas_grade_n := -1 # quantas matas havia quando a grade foi feita
func _na_mata(x: float, z: float) -> bool:
	if _matas_grade_n != _matas.size():
		_grade_matas()
	var l = _matas_grade.get(Vector2i(floori(x / MATA_G), floori(z / MATA_G)))
	if l == null:
		return false
	var p: PackedFloat64Array = l
	for k in range(0, p.size(), 3):
		var dx := x - p[k]
		var dz := z - p[k + 1]
		if dx * dx + dz * dz < p[k + 2]:
			return true
	return false

func _grade_matas() -> void:
	_matas_grade = {}
	_matas_grade_n = _matas.size()
	for o in _matas:
		var ox := float(o.x)
		var oz := float(o.z)
		var rx := float(o.rx)
		var r := absf(rx) + 1.0
		for i in range(floori((ox - r) / MATA_G), floori((ox + r) / MATA_G) + 1):
			for j in range(floori((oz - r) / MATA_G), floori((oz + r) / MATA_G) + 1):
				var c := Vector2i(i, j)
				if not _matas_grade.has(c):
					_matas_grade[c] = PackedFloat64Array()
				var p: PackedFloat64Array = _matas_grade[c]
				p.append(ox)
				p.append(oz)
				p.append(rx * rx)
				_matas_grade[c] = p

# a touceira tem ~0,5 m de raio: com o pé fora da casa (ou pedra, móvel, piso) as folhas entravam pelo chão de dentro.
# Agora o mato só nasce a mais de FOLGA_SOLIDO de qualquer peça que vira chão (olha em 8 pontos em volta).
const FOLGA_SOLIDO := 0.75
const _VOLTA := [Vector2(1, 0), Vector2(-1, 0), Vector2(0, 1), Vector2(0, -1), Vector2(0.71, 0.71), Vector2(-0.71, 0.71), Vector2(0.71, -0.71), Vector2(-0.71, -0.71)]
func _encosta_em_solido(x: float, z: float, base: float) -> bool:
	# casa (vila e vilas do mundo): a planta inteira mais a folga, mesmo onde o chão de dentro é na altura do terreno
	for c in T.casas_em(x, z):
		if c.has("cel") or not c.has("hw"):
			continue
		var dx: float = x - float(c.x)
		var dz: float = z - float(c.z)
		if absf(dx * c.cos - dz * c.sen) < float(c.hw) + FOLGA_SOLIDO and absf(dx * c.sen + dz * c.cos) < float(c.hd) + FOLGA_SOLIDO:
			return true
	for v in _VOLTA:
		var px: float = x + v.x * FOLGA_SOLIDO
		var pz: float = z + v.y * FOLGA_SOLIDO
		for r in T.solidos_em(px, pz):
			if T.altura_na(r, px, pz) > base + 0.05:
				return true
	return false

# lotes com obra ou horta que encostam no quadrado em sorteio (_lotes_perto): cada touceira olhava TODOS os lotes do
# mapa (2026-12-01, a grama demorando a nascer no celular online, com as cidades e bases cheias de lotes)
var _lotes_cel = null # null = olha todos
func _lotes_perto(r: Rect2) -> Array:
	var cons = m.get("construcao")
	var l := []
	if cons == null:
		return l
	var g := r.grow(6.0) # galpão (até 5 m do centro da peça) e a touceira de 1 m
	for id in cons.lotes:
		var L: Dictionary = cons.lotes[id]
		if L.pecas.is_empty() and L.horta.is_empty():
			continue
		var d: Dictionary = L.def
		var x0 := float(d.x0)
		var z0 := float(d.z0)
		var x1 := float(d.x1)
		var z1 := float(d.z1)
		var ra: Dictionary = cons._ret_area(L.get("area"))
		if not ra.is_empty():
			x0 = minf(x0, float(ra.x0))
			z0 = minf(z0, float(ra.z0))
			x1 = maxf(x1, float(ra.x1))
			z1 = maxf(z1, float(ra.z1))
		for p in L.pecas: # peça fora do retângulo do lote (galpão perto da borda)
			x0 = minf(x0, float(p.x))
			z0 = minf(z0, float(p.z))
			x1 = maxf(x1, float(p.x))
			z1 = maxf(z1, float(p.z))
		if g.intersects(Rect2(x0, z0, x1 - x0, z1 - z0), true):
			l.append(L)
	return l

# lote com construção ou horta (construcao.gd lotes): ali dentro o mato não nasce
func _no_lote(x: float, z: float) -> bool:
	var cons = m.get("construcao")
	if cons == null:
		return false
	for L0 in (_lotes_cel if _lotes_cel != null else cons.lotes.values()):
		var L: Dictionary = L0
		if L.pecas.is_empty() and L.horta.is_empty():
			continue
		# Galpão do Clã (André 2026-12-01: "o chão ainda é grama"): o capim não nasce dentro dele nem a 1 m em volta
		for p in L.pecas:
			if str(p.k) == "galpao":
				var g_gir: int = int(p.r) & 1
				var g_c: Dictionary = cons.D.construcoes.galpao
				var g_hw: float = (float(g_c.d) if g_gir == 1 else float(g_c.w)) / 2.0 + 1.0
				var g_hd: float = (float(g_c.w) if g_gir == 1 else float(g_c.d)) / 2.0 + 1.0
				if absf(x - float(p.x)) < g_hw and absf(z - float(p.z)) < g_hd:
					return true
		var d: Dictionary = L.def
		if x >= float(d.x0) - 1.0 and x <= float(d.x1) + 1.0 and z >= float(d.z0) - 1.0 and z <= float(d.z1) + 1.0: # 1 m: a touceira não entra no lote
			return true
		# área comum da base do clã (André 2026-11-23: arar ali também): só em volta de cada canteiro, a grama do resto fica
		if L.get("area") is Dictionary and not L.horta.is_empty():
			var fi := floori(x)
			var fj := floori(z)
			for di in [-1, 0, 1]:
				for dj in [-1, 0, 1]:
					if L.horta.has("%d,%d" % [fi + di, fj + dj]):
						return true
	return false

# 2026-11-10 (André: "perda de performance entrando na cidade"): antes qualquer peça ou planta nova em qualquer lote
# (a cidade tem muitos, e a horta muda sozinha) apagava TODO o mato e sorteava tudo de novo, sem parar. Agora só os
# quadrados que encostam no lote que mudou são refeitos, e o mato velho continua na tela até o novo ficar pronto.
func _conferir_lotes() -> void:
	var cons = m.get("construcao")
	if cons == null:
		return
	for id in cons.lotes:
		var L: Dictionary = cons.lotes[id]
		var s: int = _sinal_lote(L)
		var antes: int = _sinais.get(id, -1)
		_sinais[id] = s
		# 2026-11-13 (André: "quando arar o terreno, tem que sumir essa grama alta"): o lote que chega do servidor
		# depois de o mato em volta já ter nascido (entrar no jogo, chegar perto) também refaz os quadrados dele
		if antes == s or (antes == -1 and s == 0):
			continue
		var d: Dictionary = L.def
		var ra: Dictionary = cons._ret_area(L.get("area")) # a área comum da base do clã também (canteiros ali)
		if not ra.is_empty():
			d = {"x0": minf(float(d.x0), float(ra.x0)), "z0": minf(float(d.z0), float(ra.z0)), "x1": maxf(float(d.x1), float(ra.x1)), "z1": maxf(float(d.z1), float(ra.z1))}
		for C in 2: # as duas camadas (perto e longe)
			var cel: float = CELS[C]
			for j in range(floori((float(d.z0) - 1.0) / cel), floori((float(d.z1) + 1.0) / cel) + 1):
				for i in range(floori((float(d.x0) - 1.0) / cel), floori((float(d.x1) + 1.0) / cel) + 1):
					var k := Vector2i(i, j)
					_cache[C].erase(k)
					if not _fazendo[C].is_empty() and _fazendo[C].k == k: # estava sorteando com o lote velho: começa de novo
						_fazendo[C] = {}
						if not _fila[C].has(k):
							_fila[C].push_front(k)
					if _vivos[C].has(k) and not _refazer[C].has(k):
						_refazer[C][k] = true
						_fila[C].push_front(k)

func _sinal_obstaculos() -> int:
	# 2026-11-13: era uma soma, e um canteiro novo num terreno junto com um colhido em outro (a Cecília e o Dario
	# mexem na horta a toda hora) dava a mesma soma: o mato não era refeito e ficava em cima da terra arada
	var l: Array = [T.solidos.size()]
	var cons = m.get("construcao")
	if cons != null:
		for id in cons.lotes:
			l.append(_sinal_lote(cons.lotes[id]))
	return hash(l)

# peças, canteiros e o tamanho do terreno (o dono aumentou o terreno: o mato do pedaço novo também sai)
func _sinal_lote(L: Dictionary) -> int:
	if L.pecas.is_empty() and L.horta.is_empty():
		return 0
	var d: Dictionary = L.def
	return L.pecas.size() * 31 + L.horta.size() + absi(hash([float(d.x0), float(d.z0), float(d.x1), float(d.z1)]) ) % 100003

# ---------- montar e soltar os quadrados ----------

func _mostrar(k: Vector2i, capim: PackedFloat32Array, sam: PackedFloat32Array, sig: float, L := 0, flor := PackedFloat32Array()) -> void:
	if _vivos[L].has(k): # refeito (lote mudou): troca o velho pelo novo
		_soltar(k, L)
	_refazer[L].erase(k)
	_sig[L][k] = sig
	if L == 1:
		_vivos[L][k] = [_instancia(_malha_longe, capim), null, null]
	else:
		_vivos[L][k] = [_instancia(_malha_capim, capim), _instancia(_malha_samambaia, sam) if P.sam > 0.0 else null,
			_instancia(_malha_flor, flor) if P.sam > 0.0 else null]

func _instancia(malha: Mesh, buf: PackedFloat32Array) -> MultiMeshInstance3D:
	if buf.is_empty():
		return null
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = malha
	mm.instance_count = buf.size() / 16
	mm.buffer = buf
	var g: MultiMeshInstance3D = _livres.pop_back() if not _livres.is_empty() else null
	if g == null:
		g = MultiMeshInstance3D.new()
		g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(g)
	g.multimesh = mm
	g.visible = true
	return g

func _soltar(k: Vector2i, L := 0) -> void:
	for g in _vivos[L][k]:
		if g != null:
			g.visible = false
			g.multimesh = null
			_livres.append(g)
	_vivos[L].erase(k)
	_refazer[L].erase(k)
	_sig[L].erase(k)

# Terra arada nova (André 2026-11-13: "quando arar o terreno, tem que sumir essa grama alta"): o capim e a samambaia
# em cima do canteiro (com a terra solta da borda e o tamanho da touceira) somem na hora, sem esperar o quadrado ser
# sorteado de novo. Só mexe nos quadrados que encostam no canteiro (umas centenas de touceiras, uma vez por canteiro).
const FOLGA_TERRA := 0.9 # raio da maior samambaia
const FOLGA_LONGE := 1.3 # raio da maior touceira de longe
func tirar_em(x0: float, z0: float, x1: float, z1: float) -> void:
	for L in 2:
		var fo: float = FOLGA_TERRA if L == 0 else FOLGA_LONGE
		_tirar_em(x0 - fo, z0 - fo, x1 + fo, z1 + fo, L)

func _tirar_em(x0: float, z0: float, x1: float, z1: float, L: int) -> void:
	var cel: float = CELS[L]
	for j in range(floori(z0 / cel), floori(z1 / cel) + 1):
		for i in range(floori(x0 / cel), floori(x1 / cel) + 1):
			var k := Vector2i(i, j)
			_cache[L].erase(k) # voltando aqui, sorteia de novo (o terreno já tira o mato)
			if not _fazendo[L].is_empty() and _fazendo[L].k == k:
				_fazendo[L] = {}
				if not _fila[L].has(k):
					_fila[L].push_front(k)
			if not _vivos[L].has(k):
				continue
			for g in _vivos[L][k]:
				if g == null or g.multimesh == null:
					continue
				var mm: MultiMesh = g.multimesh
				var buf := mm.buffer
				var mexeu := false
				for n in mm.instance_count:
					var x: float = buf[n * 16 + 3]
					var z: float = buf[n * 16 + 11]
					if x > x0 and x < x1 and z > z0 and z < z1 and buf[n * 16 + 5] != 0.0:
						for c in [0, 1, 2, 4, 5, 6, 8, 9, 10]:
							buf[n * 16 + c] = 0.0
						mexeu = true
				if mexeu:
					mm.buffer = buf

# o chão mudou de altura (aviso terreno.chao_mudou): o mato dessas áreas é sorteado de novo
func chao_mudou_areas(areas: Array) -> void:
	for r: Rect2 in areas:
		refazer_area(r.position.x, r.position.y, r.end.x, r.end.y)

# o mato desses quadrados é sorteado de novo (o velho fica até o novo ficar pronto)
func refazer_area(x0: float, z0: float, x1: float, z1: float) -> void:
	for L in 2:
		var cel: float = CELS[L]
		for j in range(floori(z0 / cel), floori(z1 / cel) + 1):
			for i in range(floori(x0 / cel), floori(x1 / cel) + 1):
				var k := Vector2i(i, j)
				_cache[L].erase(k)
				if _vivos[L].has(k):
					_refazer[L][k] = true
				if not _fazendo[L].is_empty() and _fazendo[L].k == k: # estava sorteando com o chão velho (grama voando, André 2026-11-23)
					_fazendo[L] = {}
		if m.heroi != null:
			_refazer_fila(m.heroi.global_position, L)

# troca de qualidade ou obstáculo novo: sorteia tudo de novo
func _limpar(_x := false) -> void:
	for L in 2:
		for k in _vivos[L].keys():
			_soltar(k, L)
		_cache[L].clear()
		_refazer[L].clear()
		_fazendo[L] = {}
		_fila[L] = []
		_centro[L] = Vector2i(999999, 999999)
