extends RefCounted
# Chão com pedras e casas: a mesma conta do servidor (shared/terreno.js), com os dados de dados/mundo.json
# (gerado por client/exportar-godot/mundo.mjs). Pedra baixa se sobe andando, alta se escala; telhado dá para andar em cima.

const ACIMA := 0.5 # peça suspensa vira chão quando a base dela está até isso acima dos pés

# o chão mudou de altura numa área (a cidade do clã nivela o chão: base_cla.gd _chao_das_bases). Tudo que fica em cima
# do chão escuta este aviso e vai para a altura nova sozinho (André 2026-12-21: "sempre que houvesse uma planificação...
# automaticamente tudo que tivesse perto não ficasse flutuando"): mato, árvores plantadas, lotes, pedras e enfeites do
# cenário, pedras das encostas, pedras e galhos soltos e veios. Coisa nova no chão? Escute aqui também.
signal chao_mudou(areas: Array) # [Rect2] (x, z)

var m: Dictionary # mundo.json inteiro
var solidos: Array = []
var casas: Array = [] # só as peças de casa (para o teto)
var grades: Array = []
# relevo (lagos e montanha, 2026-11-05): a mesma conta de shared/relevo.js, com os dados do mundo.json
var lagos: Array = []
var agua := {"nivel": -0.05, "peito": 1.2, "lento": 0.62, "raso": 0.82}
var monte := {} # grade da montanha: x0, z0, passo, n, h (PackedFloat32Array)
var tampos := {} # topo dos obstáculos baixos (por_tampos), numa grade de 6 m
# Caverna da Montanha (2026-11-06): o túnel por baixo da montanha (shared/caverna.js), amostras a cada metro
# {s, x, z, y (chão), l (meia largura andável), teto, dx, dz} e uma grade de 4 m com os trechos de cada casa
var tunel: Array = []
var tunel_grade := {}
var tunel_caixa := Rect2()
var porta := 12.0 # s do selo
const TUNEL_G := 4.0
# Parte 8 (2026-11-09): as cavernas do mundo grande (mundo.json cavernas_mundo), cada uma {id, nome, A, grade, caixa,
# folga, salas}. A conta é a mesma do túnel da dungeon; o selo e o passe são só da dungeon.
var tuneis_mundo: Array = []

# FASE 3 (shared/mundo.js): a grade do mundo grande, os continentes em volta do mapa de hoje (dados/mundo_grade.json).
# Na terra soma na altura; no mar vira água (no_lago devolve o MAR). Mesma conta de shared/relevo.js.
var mundo_g := {} # x0, z0, passo, nx, nz, h (PackedFloat32Array, m), terra (texto de dígitos)
const MAR := {"nome": "Mar", "mar": true, "id": "mar"}
func _carregar_mundo() -> void:
	if not FileAccess.file_exists("res://dados/mundo_grade.json"):
		return
	var g = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo_grade.json"))
	if typeof(g) != TYPE_DICTIONARY:
		return
	var h := PackedFloat32Array()
	h.resize(g.h.size())
	for i in g.h.size():
		h[i] = float(g.h[i]) * 0.1
	mundo_g = {"x0": float(g.x0), "z0": float(g.z0), "passo": float(g.passo), "nx": int(g.nx), "nz": int(g.nz), "h": h, "terra": str(g.terra), "terras": g.terras,
		"estrada": str(g.get("estrada", "")), "dEstrada": str(g.get("dEstrada", "")), "lugares": g.get("lugares", []), "estradas": g.get("estradas", []),
		"rio": str(g.get("rio", "")), "rios": g.get("rios", []), "pontes": g.get("pontes", [])}

# altura da grade do mundo (bilinear); fora dela é mar fundo
# 2026-11-09: a máscara de 1 m do mundo grande (client/exportar-godot/mascara_mundo.mjs): R estradas, G mapa andável de
# hoje, B onde o chão é o mapa de hoje. Liga num material (chao, terreno_mundo ou minimapa) os uniforms dela.
func ligar_mascara(mat: ShaderMaterial) -> bool:
	if mundo_g.is_empty() or not ResourceLoader.exists("res://relevo/mundo_mascara.png"):
		return false
	mat.set_shader_parameter("mascara_mundo", load("res://relevo/mundo_mascara.png"))
	mat.set_shader_parameter("mascara_area", area_mascara(load("res://relevo/mundo_mascara.png").get_width()))
	mat.set_shader_parameter("com_mascara", 1.0)
	return true

# o pedaço do mundo que a máscara cobre: x0, z0, largura e fundo em m. O meio de cada pixel é um ponto do mundo, então a
# imagem passa meio pixel da grade de cada lado (2026-12-26: com 2 m por pixel a conta seguia a de 1 m, até 0,5 m torta)
func area_mascara(largura_px: int) -> Vector4:
	var lx: float = (int(mundo_g.nx) - 1) * float(mundo_g.passo)
	var px := roundf(lx / maxf(1.0, largura_px - 1))
	return Vector4(float(mundo_g.x0) - px * 0.5, float(mundo_g.z0) - px * 0.5, lx + px, (int(mundo_g.nz) - 1) * float(mundo_g.passo) + px)

# FPS (Poco do André, 08/12): a altura do chão é perguntada dezenas de vezes por quadro (a sonda de parede correndo
# pede 31 pontos) e cada leitura mundo_g.x0, monte.passo, L.R... é uma busca no dicionário. O tamanho das grades do
# mundo e da montanha e a caixa dos lagos ficam copiados aqui em variáveis com tipo (mundo_g, monte e lagos só são
# montados no _init): os mesmos números e a mesma conta, sem as buscas. As alturas (h) não: a base do clã aplaina o
# chão trocando o mundo_g.h (base_cla.gd _chao_das_bases), então elas são lidas do dicionário a cada vez
var _mg := false # tem grade do mundo (= not mundo_g.is_empty())
var _mg_x0 := 0.0
var _mg_z0 := 0.0
var _mg_passo := 1.0
var _mg_nx := 0
var _mg_nz := 0
var _mt := false # tem grade da montanha (= not monte.is_empty())
var _mt_x0 := 0.0
var _mt_z0 := 0.0
var _mt_passo := 1.0
var _mt_n := 0
var _lg_cx := PackedFloat64Array() # x, z, R de cada lago (a caixa do no_lago), na ordem de lagos
var _tem_relevo := false # lagos, montanha ou mundo (a altura soma o relevo)
func _ler_grades() -> void:
	_mg = not mundo_g.is_empty()
	if _mg:
		_mg_x0 = mundo_g.x0
		_mg_z0 = mundo_g.z0
		_mg_passo = mundo_g.passo
		_mg_nx = mundo_g.nx
		_mg_nz = mundo_g.nz
	_mt = not monte.is_empty()
	if _mt:
		_mt_x0 = monte.x0
		_mt_z0 = monte.z0
		_mt_passo = monte.passo
		_mt_n = monte.n
	_lg_cx = PackedFloat64Array()
	for L in lagos:
		_lg_cx.append(L.x)
		_lg_cx.append(L.z)
		_lg_cx.append(L.R)
	_tem_relevo = not lagos.is_empty() or not monte.is_empty() or not mundo_g.is_empty()

func altura_mundo(x: float, z: float) -> float:
	if not _mg:
		return 0.0
	var fx: float = (x - _mg_x0) / _mg_passo
	var fz: float = (z - _mg_z0) / _mg_passo
	var nx: int = _mg_nx
	if fx < 0.0 or fz < 0.0 or fx >= nx - 1 or fz >= _mg_nz - 1:
		return -7.0
	var ix := int(fx)
	var iz := int(fz)
	var ax := fx - ix
	var az := fz - iz
	var k := iz * nx + ix
	var h: PackedFloat32Array = mundo_g.h
	return (h[k] * (1.0 - ax) + h[k + 1] * ax) * (1.0 - az) + (h[k + nx] * (1.0 - ax) + h[k + nx + 1] * ax) * az

# terra andável do mundo grande (shared/dados.js andavelMundo): seco ou com água até a cintura, numa das terras
func terra_mundo(x: float, z: float) -> bool:
	if mundo_g.is_empty() or altura_mundo(x, z) <= -0.9:
		return false
	var i := int(round((x - float(mundo_g.x0)) / float(mundo_g.passo)))
	var j := int(round((z - float(mundo_g.z0)) / float(mundo_g.passo)))
	if i < 0 or j < 0 or i >= int(mundo_g.nx) or j >= int(mundo_g.nz):
		return false
	return true # parede invisível (André 2026-12-07): vale o chão que se vê, mesmo em célula marcada como mar (shared/dados.js andavelMundo)

# nado no mar (André 2026-11-18: "igualzinho nos lagos"): o mar dentro da grade do mundo, a MAR_BORDA m da borda dela
# (fora da grade o mar não acaba), mais a areia baixa da beira (até MAR_AREIA de altura, com mar a MAR_PERTO m). Mesma conta de shared/relevo.js marNadavel: o servidor confere. Só depois da terra (andar.gd)
const MAR_BORDA := 24.0
const MAR_AREIA := 0.9
const MAR_PERTO := 3.0
func mar_nadavel(x: float, z: float) -> bool:
	if mundo_g.is_empty():
		return false
	var b: float = MAR_BORDA / float(mundo_g.passo)
	var fx: float = (x - float(mundo_g.x0)) / float(mundo_g.passo)
	var fz: float = (z - float(mundo_g.z0)) / float(mundo_g.passo)
	if fx < b or fz < b or fx > int(mundo_g.nx) - 1 - b or fz > int(mundo_g.nz) - 1 - b:
		return false
	var h := altura_mundo(x, z)
	if h < 0.0:
		return true
	if h > MAR_AREIA:
		return false
	var p := MAR_PERTO
	return altura_mundo(x + p, z) < 0.0 or altura_mundo(x - p, z) < 0.0 or altura_mundo(x, z + p) < 0.0 or altura_mundo(x, z - p) < 0.0

# FASE 3, Parte 7b: em cima de um cais de madeira (mundo.cais) também se anda, mesmo por cima do mar (shared/simulacao.js naCais)
# o cais (Dictionary) em que (x, z) está, com a folga de sempre; null = nenhum
func cais_em(x: float, z: float, folga: float = 0.3):
	for c in m.get("cais", []):
		var ox: float = x - float(c.x)
		var oz: float = z - float(c.z)
		var ry: float = float(c.ry)
		if absf(ox * sin(ry) + oz * cos(ry)) <= float(c.d) / 2.0 + folga and absf(ox * cos(ry) - oz * sin(ry)) <= float(c.w) / 2.0 + folga:
			return c
	return null

func na_cais(x: float, z: float, folga: float = 0.3) -> bool:
	for c in m.get("cais", []):
		var ox: float = x - float(c.x)
		var oz: float = z - float(c.z)
		var ry: float = float(c.ry)
		if absf(ox * sin(ry) + oz * cos(ry)) <= float(c.d) / 2.0 + folga and absf(ox * cos(ry) - oz * sin(ry)) <= float(c.w) / 2.0 + folga:
			return true
	return false

# "Ir para" montado (André 2026-11-09): de qual terra é (x, z) pela grade do mundo (mundo_grade.json "terra":
# 1, 2, 3... = a ordem de "terras", continentes e ilha), 0 = mar e -1 = sem mundo grande (aí ninguém bloqueia).
# Vale para qualquer mapa novo: só lê a grade, nada de coordenada fixa.
func terra_id(x: float, z: float) -> int:
	if mundo_g.is_empty():
		return -1
	var i := int(round((x - float(mundo_g.x0)) / float(mundo_g.passo)))
	var j := int(round((z - float(mundo_g.z0)) / float(mundo_g.passo)))
	if i < 0 or j < 0 or i >= int(mundo_g.nx) or j >= int(mundo_g.nz):
		return 0
	return int(str(mundo_g.terra).unicode_at(j * int(mundo_g.nx) + i)) - 48

# em cima de uma ponte de madeira do rio (mundo_grade.json pontes): ali não tem água no caminho
func na_ponte(x: float, z: float) -> bool:
	for c in mundo_g.get("pontes", []):
		var ox: float = x - float(c.x)
		var oz: float = z - float(c.z)
		var ry: float = float(c.ry)
		if absf(ox * sin(ry) + oz * cos(ry)) <= float(c.d) / 2.0 + 1.0 and absf(ox * cos(ry) - oz * sin(ry)) <= float(c.w) / 2.0 + 0.5:
			return true
	return false

const RIO_AGUA := 8 # grade "rio" 0-9: 9 no leito; daqui para cima é a água do rio (o resto é o barranco)
# tem água no chão em (x, z) que o lobo não atravessa: leito do rio, lago ou mar com mais de meio metro (fora de ponte e cais)
func agua_no_caminho(x: float, z: float) -> bool:
	if na_ponte(x, z) or na_cais(x, z):
		return false
	var L := no_lago(x, z)
	if not L.is_empty() and float(L.fundo) > 0.5:
		return true
	var rio: String = mundo_g.get("rio", "")
	if rio != "":
		var i := int(round((x - float(mundo_g.x0)) / float(mundo_g.passo)))
		var j := int(round((z - float(mundo_g.z0)) / float(mundo_g.passo)))
		if i >= 0 and j >= 0 and i < int(mundo_g.nx) and j < int(mundo_g.nz):
			return rio.unicode_at(j * int(mundo_g.nx) + i) - 48 >= RIO_AGUA
	return false

# água do rio em (x, z), fora da ponte (André 2026-12-03: o "Ir" nunca atravessa rio pela água, só pela ponte). = shared/rota.js noRio
# FPS (toque no mapa lento, 2026-12-03): a rota confere milhares de pontos; a grade fica guardada em bytes (1 = água)
# na primeira chamada, sem ler o dicionário e a String do mundo a cada ponto. Mesma resposta de antes.
var _rio_b := PackedByteArray() # os dígitos da grade "rio" em ASCII ("0" = 48)
var _rio_g := [0.0, 0.0, 1.0, 0, 0] # x0, z0, passo, nx, nz
var _rio_mundo = null # o mundo_g de onde a grade saiu (mundo novo: refaz)
func no_rio(x: float, z: float) -> bool:
	if not is_same(_rio_mundo, mundo_g):
		_rio_mundo = mundo_g
		var rio: String = mundo_g.get("rio", "")
		_rio_b = rio.to_ascii_buffer()
		if rio != "":
			_rio_g = [float(mundo_g.x0), float(mundo_g.z0), float(mundo_g.passo), int(mundo_g.nx), int(mundo_g.nz)]
	if _rio_b.is_empty():
		return false
	var i := int(round((x - _rio_g[0]) / _rio_g[2]))
	var j := int(round((z - _rio_g[1]) / _rio_g[2]))
	if i < 0 or j < 0 or i >= _rio_g[3] or j >= _rio_g[4]:
		return false
	return _rio_b[j * _rio_g[3] + i] - 48 >= RIO_AGUA and not na_ponte(x, z)

# mar fundo (não dá pé) em (x, z), fora do cais: a pé ou no lobo não se passa
func mar_fundo(x: float, z: float) -> bool:
	var L := no_lago(x, z)
	return not L.is_empty() and L.lago.get("mar", false) and float(L.fundo) > 0.9 and not na_cais(x, z)

func _init(mundo: Dictionary) -> void:
	m = mundo
	_carregar_mundo()
	_carregar_dungeons()
	for l in m.get("lagos", []):
		lagos.append({"x": float(l.x), "z": float(l.z), "rx": float(l.rx), "rz": float(l.rz), "giro": float(l.giro), "fundo": float(l.fundo),
			"lobos": l.lobos, "R": maxf(float(l.rx), float(l.rz)) * 1.4, "c": cos(float(l.giro)), "s": sin(float(l.giro)), "nome": str(l.get("nome", "")),
			"beira": l.get("beira", [0.3, 1.2]), "prainhas": l.get("prainhas", [])})
	if m.has("agua"):
		agua = m.agua
	var gm = m.get("montanha_grade")
	if gm != null:
		monte = {"x0": float(gm.x0), "z0": float(gm.z0), "passo": float(gm.passo), "n": int(gm.n), "h": PackedFloat32Array(gm.h)}
	var cv = m.get("caverna")
	if cv != null:
		porta = float(cv.porta)
		for a in cv.amostras:
			tunel.append({"s": float(a.s), "x": float(a.x), "z": float(a.z), "y": float(a.y), "l": float(a.l), "teto": float(a.teto), "dx": float(a.dx), "dz": float(a.dz), "incl": float(a.get("incl", 0.0))})
		_grade_tunel(float(cv.folga))
	for cm in m.get("cavernas_mundo", []):
		var A2: Array = []
		for a in cm.amostras:
			A2.append({"s": float(a.s), "x": float(a.x), "z": float(a.z), "y": float(a.y), "l": float(a.l), "teto": float(a.teto), "dx": float(a.dx), "dz": float(a.dz), "incl": float(a.get("incl", 0.0))})
		var g := _montar_grade(A2, float(cm.folga))
		tuneis_mundo.append({"id": str(cm.id), "nome": str(cm.nome), "A": A2, "grade": g.grade, "caixa": g.caixa, "folga": float(cm.folga), "salas": cm.salas})
	for g in m.grades:
		grades.append({"x0": float(g.x0), "z0": float(g.z0), "passo": float(g.passo), "nx": int(g.nx), "nz": int(g.nz), "h": PackedFloat32Array(g.h)})
	for s in m.solidos:
		var r: Dictionary = s.duplicate()
		for k in r.keys():
			if typeof(r[k]) == TYPE_FLOAT or typeof(r[k]) == TYPE_INT:
				r[k] = float(r[k])
		if not r.casa:
			r.g = grades[int(r.grade)]
		solidos.append(r)
		if r.casa:
			casas.append(r)
	_ler_grades()

func altura_casa(c: Dictionary, x: float, z: float) -> float:
	if c.has("cel"):
		return altura_telhado(c, x, z)
	var dx: float = x - c.x
	var dz: float = z - c.z
	if dx * dx + dz * dz > c.R * c.R:
		return -1.0
	var lx: float = dx * c.cos - dz * c.sen
	var lz: float = dx * c.sen + dz * c.cos
	if abs(lx) > c.hw or abs(lz) > c.hd:
		return -1.0
	return c.y1 + c.sobe * (1.0 - abs(lz) / c.hd) + float(c.get("incl", 0.0)) * lz # incl: rampa da ponte (shared/terreno.js)

# telhado das casas que o jogador constrói (construcao.gd _refazer_pisos): a mesma conta do servidor
# (shared/terreno.js alturaTelhado). Sobe com a distância até a borda de fora, com beiral.
static func altura_telhado(c: Dictionary, x: float, z: float) -> float:
	if x < c.x0 or x > c.x1 or z < c.z0 or z > c.z1:
		return -1.0
	if c.has("rampa"):
		return altura_rampa(c, x, z)
	var d := INF
	for s in c.seg:
		var vx: float = s[2] - s[0]
		var vz: float = s[3] - s[1]
		var t := clampf(((x - s[0]) * vx + (z - s[1]) * vz) / (vx * vx + vz * vz), 0.0, 1.0)
		d = minf(d, Vector2(x - s[0] - vx * t, z - s[1] - vz * t).length())
	var dentro := false
	for q in c.cel:
		if absf(x - q[0]) <= c.g + 0.001 and absf(z - q[1]) <= c.g + 0.001:
			dentro = true
			break
	if not dentro:
		if d > c.beiral:
			return -1.0
		d = -d
	return c.base + 0.2 + c.inclina * minf(d, c.max / c.inclina)

# Telhado em rampa (André 2026-11-05, o esquema do Quimera): mesma conta de shared/terreno.js rampasTelhado.
# cel = [[x, z, r]]; cada quadrado sobe `sobe` m por quadrado seguido na mesma direção (Girar); duas rampas de frente
# uma para a outra fecham numa ponta no meio do vão (sempre triângulo).
const DIR_TELHADO := [Vector2(0, 1), Vector2(1, 0), Vector2(0, -1), Vector2(-1, 0)]
static func rampas_telhado(cel: Array, passo: float, sobe: float) -> Array:
	var mapa := {}
	for q in cel:
		mapa[Vector2i(roundi(float(q[0]) * 100.0), roundi(float(q[1]) * 100.0))] = int(q[2]) & 3
	var k := func(x: float, z: float) -> Vector2i:
		return Vector2i(roundi(x * 100.0), roundi(z * 100.0))
	var seguidos := func(x: float, z: float, r: int) -> int:
		var d: Vector2 = DIR_TELHADO[r]
		var n := 0
		for i in range(1, 40):
			if mapa.get(k.call(x - d.x * passo * i, z - d.y * passo * i), -1) == r:
				n += 1
			else:
				break
		return n
	var l: Array = []
	for q in cel:
		var x := float(q[0])
		var z := float(q[1])
		var r := int(q[2]) & 3
		var d: Vector2 = DIR_TELHADO[r]
		var n: int = seguidos.call(x, z, r)
		var h0: float = n * sobe
		var h1 := h0 + sobe
		var hm := h0 + sobe / 2.0
		var rf: int = mapa.get(k.call(x + d.x * passo, z + d.y * passo), -1)
		# Sempre pontudo (André 2026-11-05: "queria q ficasse sempre em triângulo"): rampa que encontra outra virada
		# para ela vira um telhado de duas águas só, com a ponta no meio do vão inteiro (mesma inclinação). Vão ímpar:
		# a ponta fica no meio do quadrado do meio (hm), nunca mais reto em cima. Mesma conta do servidor (terreno.js).
		var f := 0
		while f < 40 and mapa.get(k.call(x + d.x * passo * (f + 1), z + d.y * passo * (f + 1)), -1) == r:
			f += 1
		var xo := x + d.x * passo * (f + 1)
		var zo := z + d.y * passo * (f + 1)
		var ro: int = mapa.get(k.call(xo, zo), -1)
		if ro == ((r + 2) & 3):
			var S: float = (n + 1 + f + 1 + int(seguidos.call(xo, zo, ro))) * passo # o vão todo (m)
			var i := sobe / passo # quanto sobe por metro
			var t0 := n * passo
			h0 = i * minf(t0, S - t0)
			h1 = i * minf(t0 + passo, S - t0 - passo)
			hm = i * S / 2.0 if absf(t0 + passo / 2.0 - S / 2.0) < passo / 2.0 - 0.000001 else (h0 + h1) / 2.0
		var plano := absf(h1 - h0) < 0.01 and absf(hm - h0) < 0.01
		l.append({"x": x, "z": z, "r": r, "dx": d.x, "dz": d.y, "h0": h0, "h1": h1, "hm": hm, "plano": plano,
			"atras": mapa.has(k.call(x - d.x * passo, z - d.y * passo)), "frente": rf >= 0,
			"esq": mapa.has(k.call(x - d.y * passo, z + d.x * passo)), "dir": mapa.has(k.call(x + d.y * passo, z - d.x * passo))})
	return l

# altura da rampa a u metros do meio do quadrado (h0 na beira de baixo, hm no meio, h1 na de cima; o beiral segue a reta)
static func altura_na_rampa(q: Dictionary, u: float, g: float) -> float:
	if u < 0.0:
		return q.h0 + (q.hm - q.h0) * (u + g) / g
	return q.hm + (q.h1 - q.hm) * minf(u, g) / g

# altura do telhado em rampa num ponto (-1 = fora); beiral para fora onde não tem vizinho
static func altura_rampa(c: Dictionary, x: float, z: float) -> float:
	var h := -1.0
	var g: float = c.g
	var b: float = c.beiral
	for q in c.rampa:
		var ox: float = x - q.x
		var oz: float = z - q.z
		var u: float = ox * q.dx + oz * q.dz
		var v: float = ox * q.dz - oz * q.dx
		if u < -g - (0.0 if q.atras else b) - 0.001 or u > g + (0.0 if q.frente else b * 0.6) + 0.001:
			continue
		if v > g + (0.0 if q.dir else b) + 0.001 or v < -g - (0.0 if q.esq else b) - 0.001:
			continue
		var a: float = c.base + 0.2 + altura_na_rampa(q, u, g)
		if a > h:
			h = a
	return h

# para onde olhar ao agarrar a parede de uma casa (de frente para a parede mais perto)
func de_frente_para(c: Dictionary, x: float, z: float) -> float:
	var dx: float = x - c.x
	var dz: float = z - c.z
	var lx: float = dx * c.cos - dz * c.sen
	var lz: float = dx * c.sen + dz * c.cos
	var nx := 0.0
	var nz := 0.0
	if abs(lx) / c.hw > abs(lz) / c.hd:
		nx = -sign(lx)
	else:
		nz = -sign(lz)
	return atan2(nx * c.cos + nz * c.sen, -nx * c.sen + nz * c.cos)

# altura de uma pedra (ou peça de casa) num ponto; -1 fora dela. y = altura dos pés de quem pergunta
func altura_na(r: Dictionary, x: float, z: float, y := INF) -> float:
	if r.base > y + ACIMA:
		return -1.0
	if r.casa:
		return altura_casa(r, x, z)
	var dx: float = x - r.x
	var dz: float = z - r.z
	if dx * dx + dz * dz > r.R * r.R:
		return -1.0
	var g: Dictionary = r.g
	var lx: float = (dx * r.cos - dz * r.sen) / r.s
	var lz: float = (dx * r.sen + dz * r.cos) / r.s
	var fx: float = (lx - g.x0) / g.passo
	var fz: float = (lz - g.z0) / g.passo
	if fx < 0 or fz < 0 or fx > g.nx - 1 or fz > g.nz - 1:
		return -1.0
	var ix: int = min(g.nx - 2, int(floor(fx)))
	var iz: int = min(g.nz - 2, int(floor(fz)))
	var ax: float = fx - ix
	var az: float = fz - iz
	var hh: PackedFloat32Array = g.h
	var n: int = g.nx
	var v: float = (hh[iz * n + ix] * (1 - ax) + hh[iz * n + ix + 1] * ax) * (1 - az) + (hh[(iz + 1) * n + ix] * (1 - ax) + hh[(iz + 1) * n + ix + 1] * ax) * az
	return v / 100.0 * r.s + r.y0

# ---------- relevo: lagos e montanha (shared/relevo.js) ----------
# 1 = na margem do lago; menos que 1 = dentro
static func margem_lago(L: Dictionary, x: float, z: float) -> float:
	var dx: float = x - L.x
	var dz: float = z - L.z
	var u: float = dx * L.c + dz * L.s
	var v: float = -dx * L.s + dz * L.c
	var ang := atan2(v / L.rz, u / L.rx)
	var k := 1.0
	for l in L.lobos:
		k *= 1.0 + float(l[1]) * sin(float(l[0]) * ang + float(l[2]))
	return Vector2(u / L.rx, v / L.rz).length() / k

static func _suave(a: float, b: float, t: float) -> float:
	var u := clampf((t - a) / (b - a), 0.0, 1.0)
	return u * u * (3.0 - 2.0 * u)

# {lago, fundo, d} ou vazio fora da água
func no_lago(x: float, z: float) -> Dictionary:
	if _lago_em(x, z):
		return {"lago": _ag_L, "fundo": _ag_fundo, "d": _ag_d}
	if _mg: # o mar (FASE 3)
		var hm := altura_mundo(x, z)
		if hm < 0.0:
			return {"lago": MAR, "fundo": -hm, "d": 0.5}
	return {}

# o lago em (x, z), a mesma conta do no_lago sem montar o dicionário (FPS, 08/12): true e o lago, o fundo e o d em _ag_*
var _ag_L: Dictionary = {}
var _ag_fundo := 0.0
var _ag_d := 0.0
func _lago_em(x: float, z: float) -> bool:
	if _lg_cx.size() != lagos.size() * 3:
		_ler_grades()
	for i in lagos.size():
		var k := i * 3
		if absf(x - _lg_cx[k]) > _lg_cx[k + 2] or absf(z - _lg_cx[k + 1]) > _lg_cx[k + 2]:
			continue
		var L: Dictionary = lagos[i]
		var d := margem_lago(L, x, z)
		if d >= 1.0:
			continue
		var f: float = L.fundo
		var p: float = f * (0.12 * _suave(1.0, 0.85, d) + 0.88 * _suave(0.85, 0.35, d)) if f > 1.5 else f * _suave(1.0, 0.55, d) * (0.55 + 0.45 * _suave(0.55, 0.1, d))
		_ag_L = L
		_ag_fundo = p
		_ag_d = d
		return true
	return false

# na água de um lago ou do mar? (= not no_lago(x, z).is_empty(), sem montar o dicionário)
func na_agua(x: float, z: float) -> bool:
	return _lago_em(x, z) or (_mg and altura_mundo(x, z) < 0.0)

func altura_montanha(x: float, z: float) -> float:
	return maxf(0.0, altura_mundo(x, z)) + _so_montanha(x, z)

func _so_montanha(x: float, z: float) -> float:
	if not _mt:
		return 0.0
	var fx: float = (x - _mt_x0) / _mt_passo
	var fz: float = (z - _mt_z0) / _mt_passo
	var n: int = _mt_n
	if fx < 0.0 or fz < 0.0 or fx >= n - 1 or fz >= n - 1:
		return 0.0
	var ix := int(fx)
	var iz := int(fz)
	var ax := fx - ix
	var az := fz - iz
	var k := iz * n + ix
	var h: PackedFloat32Array = monte.h
	return (h[k] * (1.0 - ax) + h[k + 1] * ax) * (1.0 - az) + (h[k + n] * (1.0 - ax) + h[k + n + 1] * ax) * az

# altura de verdade do chão (desenho): montanha em cima, leito do lago embaixo
func relevo(x: float, z: float) -> float:
	var L := no_lago(x, z)
	return altura_montanha(x, z) - (float(L.fundo) if not L.is_empty() else 0.0)

# onde os pés ficam: igual ao relevo, menos na água funda (boia com a água no peito)
# (FPS, 08/12: a altura do mundo sai uma vez só, para a montanha e para o mar, e o lago vem do _lago_em sem dicionário)
func chao_relevo(x: float, z: float) -> float:
	var hm := altura_mundo(x, z)
	var mt := maxf(0.0, hm) + _so_montanha(x, z) # (= altura_montanha)
	var f: float # o fundo da água (no_lago)
	if _lago_em(x, z):
		f = _ag_fundo
	elif _mg and hm < 0.0: # o mar
		f = -hm
	else:
		return mt
	return maxf(mt - f, minf(mt, float(agua.nivel)) - float(agua.peito))

# quanto da água cobre quem está em (x, y, z) (0 = seco)
func agua_no_corpo(x: float, z: float, y: float) -> float:
	if (lagos.is_empty() and mundo_g.is_empty()) or not na_agua(x, z):
		return 0.0
	if y < float(agua.nivel) and not dentro_caverna(x, z, y + 0.3).is_empty():
		return 0.0 # dungeon debaixo do mar (Coração de Cristal, 2026-12-03): lá embaixo é rocha seca, não água
	return maxf(0.0, float(agua.nivel) - y)

# FPS (André 2026-11-07: "perdas muito grandes de FPS na vila e na hora da construção"): altura(), teto() e rocha_em()
# passavam por TODOS os sólidos a cada chamada (pedras e casas da vila e, desde as Terras da Estrada, cada fundação,
# parede e telhado construído). Elas são chamadas centenas de vezes por quadro (herói, câmera, monstros, efeitos), então
# cada casa nova deixava o jogo inteiro mais lento. Agora cada sólido fica numa grade de 4 m (nas casas que o círculo
# dele toca) e a conta só olha os da casa do ponto. O resultado é o mesmo: fora do círculo (R) o sólido não conta.
# Quem mexe em solidos/casas chama solidos_mudaram() (construcao.gd); mudar o tamanho da lista também refaz a grade.
const SOL_G := 4.0
const _NADA: Array = []
var _sol_grade := {}
var _casas_grade := {}
var _sol_n := -1
var _casas_n := -1
var _sol_sujo := true
# FPS (09/12, parte 12; robô: tranco de 100 a 350 ms a cada minuto com os bots montando as casas): cada peça nova de
# um terreno refaz os pisos dele (construcao._refazer_pisos_de) e a grade de TODOS os sólidos do mundo era refeita duas
# vezes por aviso, só para achar o chão embaixo das peças (construcao._chao), que pula os pisos das obras de qualquer
# jeito. _so_obra = desde que a grade foi feita só os pisos das obras mudaram (com a lista deste tamanho): para quem
# pula as obras (solidos_em_fora_obra) a grade continua certa. Quem olha as obras (altura, teto...) refaz como antes.
var _so_obra := false
var _so_obra_n := -1
var _so_obra_cn := -1

# muda a cada troca de sólido (prédio novo, cidade ou base mudada de lugar): quem guarda conta do chão (rota.gd _cache) refaz
var solidos_ver := 0

func solidos_mudaram() -> void:
	solidos_ver += 1
	_sol_sujo = true
	_so_obra = false

# a grade está certa para tudo o que não é piso de obra: feita com a lista de agora, ou só os pisos das obras mudaram
func grade_certa_fora_obra() -> bool:
	if not (_sol_sujo or solidos.size() != _sol_n or casas.size() != _casas_n):
		return true
	return _so_obra and solidos.size() == _so_obra_n and casas.size() == _so_obra_cn

# construcao._refazer_pisos_de: só os pisos das obras mudaram na lista (certa = a grade estava certa fora das obras antes)
func pisos_de_obra_mudaram(certa: bool) -> void:
	solidos_mudaram()
	if certa:
		_so_obra = true
		_so_obra_n = solidos.size()
		_so_obra_cn = casas.size()

# a grade está certa para tudo, também para os pisos das obras (feita ou acertada com a lista de agora)
func grade_toda_certa() -> bool:
	return not (_sol_sujo or solidos.size() != _sol_n or casas.size() != _casas_n)

# FPS parte 27 (09/12; teste com 79 terrenos: a grade de 4 m de todos os sólidos do mundo, refeita do zero na consulta
# seguinte a cada peça que um bot põe, custava 26 a 46 ms no PC). construcao._refazer_pisos_de, com a grade toda certa
# antes da troca e os pisos das obras no fim das duas listas (solidos e casas), antes e depois. antes = os pisos que
# estavam na grade; novos = os dicionários feitos agora; pisos = todos os de agora, na ordem das listas (os que ficaram
# são os mesmos dicionários, na mesma ordem). Só as casas da grade que um piso que saiu ou entrou toca são refeitas,
# cada uma do jeito da grade do zero: primeiro os sólidos que não são piso de obra, na ordem da lista, e depois os pisos
# que tocam a casa, na ordem da lista. O número de cada sólido (_i) fica o da posição dele na lista, como na grade do
# zero (os que não são piso não mudam de lugar).
func obras_trocadas(antes: Array, novos: Array, pisos: Array) -> void:
	var n0 := solidos.size() - pisos.size() # onde os pisos começam na lista dos sólidos
	var pn := pisos.size()
	for k in pn:
		pisos[k]._i = n0 + k
	var velhos: Array = [] # os de antes que não estão mais na lista (o número deles não aponta para eles mesmos)
	for r in antes:
		var k: int = int(r.get("_i", -1)) - n0
		if not (k >= 0 and k < pn and is_same(pisos[k], r)):
			velhos.append(r)
	var add := {} # casa -> pisos novos que tocam a casa
	var mexe := {} # casa -> true (tocada por piso velho ou novo)
	for par in [[velhos, false], [novos, true]]:
		for r in par[0]:
			var R: float = float(r.get("R", 0.0)) + 0.01
			for i in range(floori((float(r.x) - R) / SOL_G), floori((float(r.x) + R) / SOL_G) + 1):
				for j in range(floori((float(r.z) - R) / SOL_G), floori((float(r.z) + R) / SOL_G) + 1):
					var c := Vector2i(i, j)
					mexe[c] = true
					if par[1]:
						if not add.has(c):
							add[c] = []
						add[c].append(r)
	for g: Dictionary in [_sol_grade, _casas_grade]:
		for c in mexe:
			var l: Array = []
			var ps: Array = []
			for r in g.get(c, _NADA):
				if not r.get("obra", false):
					l.append(r)
					continue
				var k: int = int(r.get("_i", -1)) - n0 # piso que ficou: o número novo aponta para ele mesmo na lista
				if k >= 0 and k < pn and is_same(pisos[k], r):
					ps.append(r)
			ps.append_array(add.get(c, _NADA))
			if ps.size() > 1:
				ps.sort_custom(func(a, b): return int(a._i) < int(b._i))
			l.append_array(ps)
			if l.is_empty():
				g.erase(c)
			else:
				g[c] = l
	for c in mexe:
		_sol_pre.erase(c)
		_casas_pre.erase(c)
	_sol_sujo = false
	_so_obra = false
	_sol_n = solidos.size()
	_casas_n = casas.size()

# As paredes das bases (da_base) trocadas (base_cla._por_solidos). André 2026-12-25, Poco: cada aviso de cidade com
# parede mexida custava 100-155 ms (b:solidos) e o passo seguinte do herói mais 45-70 (h:mov): a grade de 4 m de todos
# os sólidos do mundo era refeita do zero (solidos_mudaram -> _refazer_grade_sol). As listas ficam como antes (sem as da
# base, na mesma ordem, e as novas no fim); com a grade certa antes, só as casas que as paredes velhas e novas tocam
# mudam, e cada uma fica igual à da grade do zero: as da base saem (as outras peças ficam na ordem) e as novas entram no
# fim, na ordem da lista. Teste ferramentas/testes/grade_bases_trocadas.gd
func trocar_da_base(tinha: bool, novos: Array) -> void:
	var certa := grade_toda_certa()
	var velhos: Array = []
	var i0 := solidos.size()
	var i0c := casas.size()
	if tinha: # tira as da base no lugar (sem trocar o Array e sem função por peça: milhares de sólidos)
		i0 = _tirar_da_base(solidos, velhos if certa else null)
		i0c = _tirar_da_base(casas, null)
	var n0 := solidos.size()
	var n0c := casas.size()
	solidos.append_array(novos)
	casas.append_array(novos)
	if not certa:
		solidos_mudaram()
		return
	# as que ficaram (o mesmo dicionário: base igual) não mudam de casa; só as que saíram e as que entraram mexem. Quem é
	# o mesmo: o número (_i) da grade certa de antes aponta para ele (o Godot acha o dicionário como chave pelo conteúdo)
	var por_i := {}
	for r in velhos:
		por_i[int(r._i)] = r
	var ficou_v: Array = []
	var ficou_n: Array = []
	var entra: Array = []
	var fica_i := {} # _i de antes das que ficaram
	for r in novos:
		var v = por_i.get(int(r.get("_i", -1)))
		if v != null and is_same(v, r):
			ficou_n.append(int(r._i))
			fica_i[int(r._i)] = true
		else:
			entra.append(r)
	var sai: Array = []
	for r in velhos:
		if fica_i.has(int(r._i)):
			ficou_v.append(int(r._i))
		else:
			sai.append(r)
	for i in range(i0, solidos.size()): # os de antes da primeira que saiu ficam com o número
		solidos[i]._i = i # (como na grade do zero)
	var tudo_muda := ficou_v != ficou_n # as que ficaram trocaram de ordem: mexe em todas
	if tudo_muda:
		sai = velhos
		entra = novos
	var mexe := {} # casa -> as que entraram e tocam a casa
	# o que estava depois das da base na lista (os pisos das obras) agora vem antes delas: as casas que eles tocam também
	var depois: Array = solidos.slice(i0, n0)
	depois.append_array(casas.slice(i0c, n0c))
	for par in [[sai, false], [entra, true], [depois, false]]:
		for r in par[0]:
			var R: float = float(r.get("R", 0.0)) + 0.01
			for i in range(floori((float(r.x) - R) / SOL_G), floori((float(r.x) + R) / SOL_G) + 1):
				for j in range(floori((float(r.z) - R) / SOL_G), floori((float(r.z) + R) / SOL_G) + 1):
					var c := Vector2i(i, j)
					if not mexe.has(c):
						mexe[c] = []
					if par[1]:
						mexe[c].append(r)
	for g: Dictionary in [_sol_grade, _casas_grade]:
		for c in mexe:
			var l: Array = []
			var pb: Array = [] # as da base que ficam na casa
			for r in g.get(c, _NADA):
				if not r.has("da_base"):
					l.append(r)
				elif not tudo_muda and int(r._i) < solidos.size() and is_same(solidos[int(r._i)], r): # ficou (a que saiu não está no número dela)
					pb.append(r)
			if not (mexe[c] as Array).is_empty():
				pb.append_array(mexe[c])
				if pb.size() > 1 and not tudo_muda:
					pb.sort_custom(func(a, b): return int(a._i) < int(b._i))
			l.append_array(pb)
			if l.is_empty():
				g.erase(c)
			else:
				g[c] = l
	for c in mexe:
		_sol_pre.erase(c)
		_casas_pre.erase(c)
	solidos_ver += 1
	_sol_sujo = false
	_so_obra = false
	_sol_n = solidos.size()
	_casas_n = casas.size()

# tira as da base da lista; devolve onde a primeira estava (o tamanho que fica, se nenhuma)
func _tirar_da_base(l: Array, velhos) -> int:
	var k := 0
	var i0 := -1
	for i in l.size():
		var r = l[i]
		if r.has("da_base"):
			if i0 < 0:
				i0 = i
			if velhos != null:
				velhos.append(r)
			continue
		if k != i:
			l[k] = r
		k += 1
	l.resize(k)
	return i0 if i0 >= 0 else k

# os sólidos que podem ter chão no ponto, para quem pula os pisos das obras (construcao._chao): sem refazer a grade só
# porque eles mudaram (os outros sólidos da casa de 4 m são os mesmos, na mesma ordem)
func solidos_em_fora_obra(x: float, z: float) -> Array:
	if _so_obra and solidos.size() == _so_obra_n and casas.size() == _so_obra_cn:
		return _sol_grade.get(Vector2i(floori(x / SOL_G), floori(z / SOL_G)), _NADA)
	return solidos_em(x, z)

func _refazer_grade_sol() -> void:
	solidos_ver += 1 # a lista mudou de tamanho (peça entrou ou saiu)
	_sol_sujo = false
	_so_obra = false
	_sol_n = solidos.size()
	_casas_n = casas.size()
	_sol_grade = {}
	_casas_grade = {}
	_sol_pre = {}
	_casas_pre = {}
	for i in solidos.size():
		solidos[i]._i = i # número do sólido, para quem junta de várias casas não repetir (main.gd distancia_livre)
	for par in [[solidos, _sol_grade], [casas, _casas_grade]]:
		var g: Dictionary = par[1]
		for r in par[0]:
			var R: float = float(r.get("R", 0.0)) + 0.01
			for i in range(floori((float(r.x) - R) / SOL_G), floori((float(r.x) + R) / SOL_G) + 1):
				for j in range(floori((float(r.z) - R) / SOL_G), floori((float(r.z) + R) / SOL_G) + 1):
					var c := Vector2i(i, j)
					if not g.has(c):
						g[c] = []
					g[c].append(r)

# os sólidos que podem ter chão no ponto (na mesma ordem da lista solidos)
func solidos_em(x: float, z: float) -> Array:
	if _sol_sujo or solidos.size() != _sol_n or casas.size() != _casas_n:
		_refazer_grade_sol()
	return _sol_grade.get(Vector2i(floori(x / SOL_G), floori(z / SOL_G)), _NADA)

func casas_em(x: float, z: float) -> Array:
	if _sol_sujo or solidos.size() != _sol_n or casas.size() != _casas_n:
		_refazer_grade_sol()
	return _casas_grade.get(Vector2i(floori(x / SOL_G), floori(z / SOL_G)), _NADA)

# FPS (Poco do André, 08/12): na vila cada ponto tem ~8 peças na casa de 4 m e a altura chamava altura_na de todas
# (uma chamada e várias buscas no dicionário por peça), mesmo das que nem chegam no ponto. Agora cada casa da grade
# guarda, na primeira consulta, os números das peças dela (na mesma ordem) e a altura (e o teto) pula, antes de chamar,
# a peça que daria -1 de qualquer jeito, com a mesma conta de altura_na/altura_casa: a base acima de y + ACIMA, o ponto
# fora do círculo (R) e, na peça de casa, fora da caixa girada (cos, sen, hw, hd). O telhado construído (cel) não tem
# círculo nem essa caixa na conta dele (altura_telhado olha x0..x1): R², hw e hd = INF, nunca é pulado por isso; a pedra
# não tem a caixa (hw = hd = INF). As peças não mudam depois de entrar na lista (quem mexe troca a peça e chama
# solidos_mudaram(), que apaga isto): o resultado é o mesmo.
const PRE := 8 # números por peça: x, z, R², base, cos, sen, hw, hd
var _sol_pre := {} # casa da grade -> PackedFloat64Array (PRE por peça de _sol_grade[casa])
var _casas_pre := {} # o mesmo para _casas_grade (teto)
static func _pre_pecas(l: Array) -> PackedFloat64Array:
	var p := PackedFloat64Array()
	p.resize(l.size() * PRE)
	for i in l.size():
		var r: Dictionary = l[i]
		var k := i * PRE
		var R = r.get("R")
		var cel: bool = r.casa and r.has("cel")
		var caixa: bool = r.casa and not cel and R != null and r.has("cos") and r.has("sen") and r.has("hw") and r.has("hd")
		p[k] = r.x
		p[k + 1] = r.z
		p[k + 2] = INF if R == null or cel else float(R) * float(R)
		p[k + 3] = r.base
		p[k + 4] = float(r.cos) if caixa else 0.0
		p[k + 5] = float(r.sen) if caixa else 0.0
		p[k + 6] = float(r.hw) if caixa else INF
		p[k + 7] = float(r.hd) if caixa else INF
	return p

var n_altura := 0 # chamadas da altura desde o começo (resumo de cada minuto, lentidao.gd: quantas por quadro)
func altura(x: float, z: float, y := INF) -> float:
	n_altura += 1
	var h := chao_relevo(x, z) if _tem_relevo else 0.0
	# caverna da montanha: dentro do túnel e abaixo do teto dele, o chão é o da caverna
	var cv := chao_caverna(x, z, y)
	var topo := INF # fase 2 das dungeons (2026-12-03): lá embaixo, casa ou pedra em cima da rocha não vira chão
	if not is_nan(cv) and cv < h:
		h = cv
		var dc := dentro_caverna(x, z, y)
		if not dc.is_empty():
			topo = float(dc.y) + float(dc.teto)
	if _sol_sujo or solidos.size() != _sol_n or casas.size() != _casas_n:
		_refazer_grade_sol()
	var c := Vector2i(floori(x / SOL_G), floori(z / SOL_G)) # (= solidos_em)
	var l: Array = _sol_grade.get(c, _NADA)
	if not l.is_empty():
		var pv = _sol_pre.get(c)
		if pv == null:
			pv = _pre_pecas(l)
			_sol_pre[c] = pv
		var pre: PackedFloat64Array = pv
		var yb := y + ACIMA
		for i in l.size():
			var k := i * PRE
			if pre[k + 3] > yb: # (altura_na: base acima, -1)
				continue
			var dx := x - pre[k]
			var dz := z - pre[k + 1]
			if dx * dx + dz * dz > pre[k + 2]: # (altura_na/altura_casa: fora do círculo, -1)
				continue
			var lx := dx * pre[k + 4] - dz * pre[k + 5]
			var lz := dx * pre[k + 5] + dz * pre[k + 4]
			if absf(lx) > pre[k + 6] or absf(lz) > pre[k + 7]: # (altura_casa: fora da caixa, -1)
				continue
			var a := altura_na(l[i], x, z, y)
			if a > h and a >= 0.0 and a < topo: # -1 = fora da peça (no lago o chão fica abaixo de -1)
				h = a
	if not tampos.is_empty():
		h = maxf(h, tampo_em(x, z))
	if not moveis.is_empty():
		h = maxf(h, movel_em(x, z))
	return h

# Carrinhos no mundo (André 2026-11-13: "não quero passar por dentro dele"; "outras pessoas também podem pular em cima"):
# transporte.gd põe aqui, a cada quadro, as caixas de cada carrinho perto (menos o que eu dirijo). O topo delas vira chão:
# o andar.gd não deixa entrar (degrau alto), pula ou escala e fica em cima. Cada um: {x, z, r2, partes: [{c, s, x, z, y,
# caixas}]} (c/s = cosseno e seno do giro da peça, x/z/y = onde ela está; caixas como shared/transporte.js caixasCarrinho).
# FPS (Poco do André, 08/12): a lista tem os carrinhos e navios do mundo inteiro (os dos bots também) e cada consulta
# da altura passava por todos. Com mais de MOV_DIRETO deles, uma grade de MOV_G m (refeita quando o transporte.gd troca
# a lista, uma vez por quadro) guarda cada um nas casas que o círculo dele (r2) toca; a consulta só olha os da casa do
# ponto. Fora do círculo ele não conta mesmo e o maior topo não depende da ordem: a resposta é a mesma.
# FPS parte 49: com a lista nova a cada quadro, a grade era montada de novo a cada quadro para umas 2 a 6 consultas, e
# montar custa o mesmo que umas 8 consultas olhando a lista toda (PC, de 5 a 45 veículos). Agora a grade só é montada
# na 9ª consulta da mesma lista, ou já na 1ª quando a lista anterior passou de 8 consultas (o movimento é parecido de
# um quadro para o outro); antes disso a consulta olha a lista toda. A resposta é a mesma pelos dois caminhos.
var moveis: Array = []
const MOV_G := 16.0
const MOV_DIRETO := 4
const MOV_ANTES_DA_GRADE := 8
var _mov_lista: Array = [] # a lista de onde a grade saiu
var _mov_n := -1
var _mov_grade := {}
var _mov_vista: Array = [] # a lista das consultas contadas (FPS parte 49)
var _mov_vista_n := -1
var _mov_vezes := 0 # consultas nessa lista
var _mov_vezes_antes := 0 # consultas na lista anterior
func _grade_moveis() -> void:
	_mov_lista = moveis
	_mov_n = moveis.size()
	_mov_grade = {}
	for mv in moveis:
		var r: float = sqrt(float(mv.r2)) + 0.01
		for i in range(floori((float(mv.x) - r) / MOV_G), floori((float(mv.x) + r) / MOV_G) + 1):
			for j in range(floori((float(mv.z) - r) / MOV_G), floori((float(mv.z) + r) / MOV_G) + 1):
				var c := Vector2i(i, j)
				if not _mov_grade.has(c):
					_mov_grade[c] = []
				_mov_grade[c].append(mv)

func movel_em(x: float, z: float) -> float:
	var l: Array = moveis
	if moveis.size() > MOV_DIRETO:
		if not is_same(_mov_vista, moveis) or _mov_vista_n != moveis.size():
			_mov_vezes_antes = _mov_vezes
			_mov_vista = moveis
			_mov_vista_n = moveis.size()
			_mov_vezes = 0
		_mov_vezes += 1
		if _mov_vezes > MOV_ANTES_DA_GRADE or _mov_vezes_antes > MOV_ANTES_DA_GRADE:
			if not is_same(_mov_lista, moveis) or _mov_n != moveis.size():
				_grade_moveis()
			l = _mov_grade.get(Vector2i(floori(x / MOV_G), floori(z / MOV_G)), _NADA)
	var h := -INF
	for mv in l:
		var ddx: float = x - mv.x
		var ddz: float = z - mv.z
		if ddx * ddx + ddz * ddz > mv.r2:
			continue
		for pt in mv.partes:
			h = maxf(h, topo_parte(pt, x, z))
	return h

# topo de uma peça do carrinho (trator ou carreta) em (x, z); -INF = fora dela
static func topo_parte(pt: Dictionary, x: float, z: float) -> float:
	var h := -INF
	var dx: float = x - pt.x
	var dz: float = z - pt.z
	var lx: float = dx * pt.c - dz * pt.s
	var lz: float = dx * pt.s + dz * pt.c
	for b in pt.caixas:
		if lx >= b[0] and lx <= b[1] and lz >= b[2] and lz <= b[3]:
			h = maxf(h, pt.y + float(b[4]))
	return h

# Obstáculos baixos com tampo (André 2026-11-05: "pular sobre as mesas de craft"): bancada, bigorna, baú, mesa da Rosa,
# tronco caído, pedra pequena... Um círculo {x, z, r, alto} vira chão na altura alto: o herói pula e fica em cima.
# Só conta quem tem alto entre SUBIDA.tampoMin e tampoMax (fogueira e esteio não). Mesma conta de shared/terreno.js porTampos.
func por_tampos(l: Array, minimo: float, maximo: float) -> void:
	tampos = tampos_de(l, minimo, maximo)

# a grade dos tampos da lista (a conta do por_tampos). so = só estas casas de 6 m ({Vector2i: true}; vazio = todas): o
# andar.gd refaz só as casas onde uma peça entrou ou saiu (FPS parte 28)
static func tampos_de(l: Array, minimo: float, maximo: float, so: Dictionary = {}) -> Dictionary:
	var g := {}
	var todas := so.is_empty()
	for k in l:
		if not k.has("alto") or k.has("semTopo"):
			continue
		var a := float(k.alto)
		if a < minimo or a > maximo:
			continue
		var t := {"x": float(k.x), "z": float(k.z), "r": float(k.r), "alto": a}
		for i in range(floori((t.x - t.r) / 6.0), floori((t.x + t.r) / 6.0) + 1):
			for j in range(floori((t.z - t.r) / 6.0), floori((t.z + t.r) / 6.0) + 1):
				var c := Vector2i(i, j)
				if not todas and not so.has(c):
					continue
				if not g.has(c):
					g[c] = []
				g[c].append(t)
	return g

func tampo_em(x: float, z: float) -> float:
	var h := -INF
	for t in tampos.get(Vector2i(floori(x / 6.0), floori(z / 6.0)), _NADA): # (_NADA: sem montar um [] novo a cada chamada)
		var dx: float = x - t.x
		var dz: float = z - t.z
		if t.alto > h and dx * dx + dz * dz <= t.r * t.r:
			h = t.alto
	return h

# a parte de baixo da peça suspensa mais baixa acima de quem está ali (INF se céu aberto)
func teto(x: float, z: float, y: float) -> float:
	var t := INF
	if not _longe_de_caverna(x, z, y):
		var cv := _dentro_caverna_l(_cav_tl, _cav_dl, x, z, y) # (= dentro_caverna)
		if not cv.is_empty():
			t = float(cv.y) + float(cv.teto) # o teto da caverna
	if _sol_sujo or solidos.size() != _sol_n or casas.size() != _casas_n:
		_refazer_grade_sol()
	var c := Vector2i(floori(x / SOL_G), floori(z / SOL_G)) # (= casas_em)
	var l: Array = _casas_grade.get(c, _NADA)
	if l.is_empty():
		return t
	var pv = _casas_pre.get(c)
	if pv == null:
		pv = _pre_pecas(l)
		_casas_pre[c] = pv
	var pre: PackedFloat64Array = pv
	var yb := y + ACIMA
	for i in l.size():
		var k := i * PRE
		var b := pre[k + 3]
		if not (b > yb and b < t): # (r.base > y + ACIMA and r.base < t)
			continue
		var dx := x - pre[k]
		var dz := z - pre[k + 1]
		if dx * dx + dz * dz > pre[k + 2]: # (altura_casa: fora do círculo, -1)
			continue
		var lx := dx * pre[k + 4] - dz * pre[k + 5]
		var lz := dx * pre[k + 5] + dz * pre[k + 4]
		if absf(lx) > pre[k + 6] or absf(lz) > pre[k + 7]: # (altura_casa: fora da caixa, -1)
			continue
		if altura_casa(l[i], x, z) >= 0.0:
			t = b
	return t

func rocha_em(x: float, z: float, y: float):
	var melhor = null
	var h := 0.05
	for r in solidos_em(x, z):
		var a := altura_na(r, x, z, y)
		if a > h:
			h = a
			melhor = r
	return melhor

# maior altura à frente até "ate" metros e a distância até passar de "acima"
func frente(x: float, z: float, ry: float, ate: float, acima, y: float) -> Dictionary:
	var fx := sin(ry)
	var fz := cos(ry)
	var topo := 0.0
	var dist := -1.0
	var d := 0.1
	while d <= ate + 0.0001:
		var h := altura(x + fx * d, z + fz * d, y)
		if h > topo:
			topo = h
		if dist < 0 and acima != null and h > acima:
			dist = d
		d += 0.1
	return {"topo": topo, "dist": dist}

# FPS (08/12, medido no jogo sem tela e sem o sono do Godot): correndo, a sonda de parede do andar.gd (parede_a_frente)
# pede teto() e altura() em 31 pontos a cada quadro (~180 µs no PC) e a linha da câmera (main.gd distancia_livre)
# pede a altura_montanha em ~40 pontos; quase sempre em chão aberto, onde nada bate. As duas contas abaixo dizem, para
# uma caixa inteira de uma vez, o que nenhum ponto dela pode passar; quando não dá para garantir, quem chama faz a conta
# ponto a ponto, como antes. Mexeu na altura(), no teto(), no chao_relevo() ou na altura_montanha()? Mude aqui junto.

# o maior valor que a altura_montanha (e o chao_relevo, que fica abaixo dela: ver caixa_sem_parede) pode dar num ponto da
# caixa x0..x1, z0..z1. Cada ponto é uma média (bilinear) dos 4 cantos da casa dele na grade do mundo e na da montanha,
# então não passa do maior canto das casas que a caixa toca; fora de uma grade ela não conta (o maxf(0, ...) do mundo e
# o 0 da montanha)
func relevo_max_caixa(x0: float, z0: float, x1: float, z1: float) -> float:
	var b := 0.0
	if _mg:
		b = maxf(0.0, _max_cantos(mundo_g.h, _mg_nx, _mg_nz, (x0 - _mg_x0) / _mg_passo, (z0 - _mg_z0) / _mg_passo, (x1 - _mg_x0) / _mg_passo, (z1 - _mg_z0) / _mg_passo))
	if _mt:
		b += maxf(0.0, _max_cantos(monte.h, _mt_n, _mt_n, (x0 - _mt_x0) / _mt_passo, (z0 - _mt_z0) / _mt_passo, (x1 - _mt_x0) / _mt_passo, (z1 - _mt_z0) / _mt_passo))
	return b

# o maior canto das casas de uma grade (nx por nz pontos em h) que a caixa fx0..fx1, fz0..fz1 (em casas) toca. Um ponto
# dentro da grade usa as casas int(fx) e int(fz) (altura_mundo, _so_montanha), que ficam entre as da beirada da caixa;
# -INF quando a caixa inteira fica fora (lá a conta não lê a grade)
static func _max_cantos(h: PackedFloat32Array, nx: int, nz: int, fx0: float, fz0: float, fx1: float, fz1: float) -> float:
	if fx1 < 0.0 or fz1 < 0.0 or fx0 >= nx - 1 or fz0 >= nz - 1:
		return -INF
	var i0 := clampi(floori(fx0), 0, nx - 2)
	var i1 := clampi(floori(fx1), 0, nx - 2) + 1
	var j0 := clampi(floori(fz0), 0, nz - 2)
	var j1 := clampi(floori(fz1), 0, nz - 2) + 1
	var mx := -INF
	for j in range(j0, j1 + 1):
		var k := j * nx
		for i in range(k + i0, k + i1 + 1):
			if h[i] > mx:
				mx = h[i]
	return mx

# true = em todo ponto (x, z) da caixa x0..x1, z0..z1, para quem está na altura y, o teto(x, z, y) dá INF e a
# altura(x, z, y) fica abaixo de h_max (FOLGA_CAIXA m abaixo, por causa do arredondamento da média). false = não dá para
# garantir. Peça por peça da altura() e do teto(): nenhuma caverna nem dungeon responde nas casas dos índices que a caixa
# toca (a mesma conta do _longe_de_caverna; a casa de dungeon ainda não medida não é medida aqui, dá false), nenhum
# sólido nem peça de casa nas casas de 4 m, os tampos dessas casas de 6 m e os carrinhos que alcançam a caixa abaixo do
# limite, e o relevo pelo relevo_max_caixa. A caverna só baixa a altura e a peça de cima só vale com sólido na casa.
const FOLGA_CAIXA := 0.001
func caixa_sem_parede(x0: float, z0: float, x1: float, z1: float, y: float, h_max: float) -> bool:
	var lim := h_max - FOLGA_CAIXA
	if _tun_ix_n != tuneis_mundo.size() or _tun_ix_m != tunel.size():
		_indice_tuneis()
	for i in range(floori(x0 / TUNEL_G), floori(x1 / TUNEL_G) + 1):
		for j in range(floori(z0 / TUNEL_G), floori(z1 / TUNEL_G) + 1):
			if _tun_ix.get(i * 10007 + j) != null:
				return false
	if not dungeons.is_empty():
		if _dg_ix_n != dungeons.size():
			_indice_dungeons()
		for i in range(floori(x0 / DG_G), floori(x1 / DG_G) + 1):
			for j in range(floori(z0 / DG_G), floori(z1 / DG_G) + 1):
				var c := Vector2i(i, j)
				if _dg_ix.get(c, _NADA).is_empty():
					continue
				var tm = _dg_topo.get(c) # (só o já medido: medir aqui gastaria a cota do quadro)
				if tm == null or not (y >= float(tm) - 0.2):
					return false
	if _sol_sujo or solidos.size() != _sol_n or casas.size() != _casas_n:
		_refazer_grade_sol()
	for i in range(floori(x0 / SOL_G), floori(x1 / SOL_G) + 1):
		for j in range(floori(z0 / SOL_G), floori(z1 / SOL_G) + 1):
			var c := Vector2i(i, j)
			if not _sol_grade.get(c, _NADA).is_empty() or not _casas_grade.get(c, _NADA).is_empty():
				return false
	if not tampos.is_empty():
		for i in range(floori(x0 / 6.0), floori(x1 / 6.0) + 1):
			for j in range(floori(z0 / 6.0), floori(z1 / 6.0) + 1):
				for t in tampos.get(Vector2i(i, j), _NADA):
					if t.alto > lim:
						return false
	for mv in moveis:
		var dx: float = clampf(mv.x, x0, x1) - mv.x
		var dz: float = clampf(mv.z, z0, z1) - mv.z
		if dx * dx + dz * dz <= float(mv.r2) + 0.01:
			return false
	if not _tem_relevo:
		return 0.0 <= lim
	# no lago e no mar o chao_relevo fica abaixo da altura_montanha: maxf(mt - fundo, minf(mt, nível) - peito), com o fundo
	# (>= 0 quando o fundo de cada lago é >= 0) e o peito >= 0
	if float(agua.peito) < 0.0:
		return false
	for L in lagos:
		if float(L.fundo) < 0.0:
			return false
	return relevo_max_caixa(x0, z0, x1, z1) <= lim

# ---------- Caverna da Montanha (shared/caverna.js: a mesma conta) ----------
func _grade_tunel(folga: float) -> void:
	var g := _montar_grade(tunel, folga)
	tunel_grade = g.grade
	tunel_caixa = g.caixa

func _montar_grade(tunel: Array, folga: float) -> Dictionary:
	var tunel_grade := {}
	var x0 := INF
	var z0 := INF
	var x1 := -INF
	var z1 := -INF
	for k in tunel.size() - 1:
		var a: Dictionary = tunel[k]
		var b: Dictionary = tunel[k + 1]
		var mm: float = maxf(a.l, b.l) + folga + 1.0
		var ax: float = minf(a.x, b.x) - mm
		var bx: float = maxf(a.x, b.x) + mm
		var az: float = minf(a.z, b.z) - mm
		var bz: float = maxf(a.z, b.z) + mm
		x0 = minf(x0, ax)
		z0 = minf(z0, az)
		x1 = maxf(x1, bx)
		z1 = maxf(z1, bz)
		for i in range(floori(ax / TUNEL_G), floori(bx / TUNEL_G) + 1):
			for j in range(floori(az / TUNEL_G), floori(bz / TUNEL_G) + 1):
				var key := i * 10007 + j
				if not tunel_grade.has(key):
					tunel_grade[key] = []
				tunel_grade[key].append(k)
	return {"grade": tunel_grade, "caixa": Rect2(x0, z0, x1 - x0, z1 - z0)}

# FPS (Poco do André, 08/12: "o meu FPS não passa de 30"): a altura do chão (dezenas de vezes por quadro: herói, câmera,
# carrinhos, monstros, efeitos) passava, em TODA chamada, pelas 6 cavernas e (com y) pelas 6 dungeons, mesmo longe de
# todas: ~40% do custo dela. Agora um índice diz quem pode responder em cada lugar: casa de 4 m (a mesma chave das grades
# dos túneis) -> os túneis que têm aquela casa; casa de DG_G m -> as dungeons cuja caixa toca nela. Quem fica de fora
# daria vazio de qualquer jeito (casa fora da grade dele ou ponto fora da caixa) e a ordem é a mesma: a resposta não muda.
var _tun_ix := {} # chave da casa de 4 m (i * 10007 + j) -> índices dos túneis, em ordem (-1 = o da montanha, 0.. = tuneis_mundo)
var _tun_ix_n := -1 # tamanhos de tuneis_mundo e do túnel da montanha quando o índice foi feito (mudou: refaz)
var _tun_ix_m := -1
func _indice_tuneis() -> void:
	_tun_ix_n = tuneis_mundo.size()
	_tun_ix_m = tunel.size()
	_tun_ix = {}
	if not tunel.is_empty():
		for key in tunel_grade:
			_tun_ix[key] = [-1]
	for i in tuneis_mundo.size():
		if (tuneis_mundo[i].A as Array).is_empty():
			continue
		for key in tuneis_mundo[i].grade:
			if not _tun_ix.has(key):
				_tun_ix[key] = []
			_tun_ix[key].append(i)

# onde (x, z) cai em alguma caverna: {s, y, l, teto, d, id} ou vazio fora (extra = metros além da beira andável).
# id "" = a dungeon (Caverna da Montanha, com o selo); senão, a caverna do mundo grande
func no_tunel(x: float, z: float, extra := 0.0) -> Dictionary:
	if _tun_ix_n != tuneis_mundo.size() or _tun_ix_m != tunel.size():
		_indice_tuneis()
	var l = _tun_ix.get(floori(x / TUNEL_G) * 10007 + floori(z / TUNEL_G))
	if l == null:
		return {}
	return _no_tunel_l(l, x, z, extra)

# o resto do no_tunel, com a lista do índice já pega (l = os túneis da casa do ponto)
func _no_tunel_l(l: Array, x: float, z: float, extra: float) -> Dictionary:
	for i in l:
		if i < 0:
			var c := _no_tunel_em(tunel, tunel_grade, tunel_caixa, x, z, extra)
			if not c.is_empty():
				c.id = ""
				return c
		else:
			var t: Dictionary = tuneis_mundo[i]
			var c := _no_tunel_em(t.A, t.grade, t.caixa, x, z, extra)
			if not c.is_empty():
				c.id = t.id
				return c
	return {}

func _no_tunel_em(tunel: Array, tunel_grade: Dictionary, tunel_caixa: Rect2, x: float, z: float, extra: float) -> Dictionary:
	if tunel.is_empty() or not tunel_caixa.has_point(Vector2(x, z)):
		return {}
	var l = tunel_grade.get(floori(x / TUNEL_G) * 10007 + floori(z / TUNEL_G))
	if l == null:
		return {}
	var mk := -1
	var mt := 0.0
	var md := INF
	var mp := Vector2.ZERO # ponto do meio do túnel mais perto
	for k in l:
		var a: Dictionary = tunel[k]
		var b: Dictionary = tunel[k + 1]
		var vx: float = b.x - a.x
		var vz: float = b.z - a.z
		var l2: float = vx * vx + vz * vz
		if l2 <= 0.0:
			l2 = 1.0
		var t := clampf(((x - a.x) * vx + (z - a.z) * vz) / l2, 0.0, 1.0)
		var px: float = a.x + vx * t
		var pz: float = a.z + vz * t
		var d := Vector2(x - px, z - pz).length()
		if d < md:
			md = d
			mk = k
			mt = t
			mp = Vector2(px, pz)
	if mk < 0:
		return {}
	var a: Dictionary = tunel[mk]
	var b: Dictionary = tunel[mk + 1]
	var lm: float = lerpf(a.l, b.l, mt)
	if md > lm + extra:
		return {}
	if (mk == 0 and mt <= 0.0) or (mk == tunel.size() - 2 and mt >= 1.0):
		var fim: Dictionary = a if mk == 0 else b
		var pr: float = (x - fim.x) * fim.dx + (z - fim.z) * fim.dz
		if (mk == 0 and pr < 0.0) or (mk != 0 and pr > 0.0):
			return {}
	# lado: + à esquerda de quem entra; na boca o chão pende de lado como a encosta (incl)
	var lado: float = signf((x - mp.x) * -(b.z - a.z) + (z - mp.y) * (b.x - a.x)) * md
	return {"s": lerpf(a.s, b.s, mt), "y": lerpf(a.y, b.y, mt) + lerpf(a.incl, b.incl, mt) * lado, "l": lm, "teto": lerpf(a.teto, b.teto, mt), "d": md, "lado": lado}

# chão da caverna para quem está na altura y (NAN fora do túnel ou bem acima do teto dele)
# alguma caverna (túnel da vila ou do mundo) toca este retângulo? (main.distancia_livre pula a conta passo a passo
# quando a linha da câmera nem chega perto de caverna: mesmo resultado, a câmera pesava ~1/3 menos)
func caverna_na_caixa(r: Rect2) -> bool:
	if not tunel.is_empty() and tunel_caixa.intersects(r, true):
		return true
	for t in tuneis_mundo:
		if not (t.A as Array).is_empty() and (t.caixa as Rect2).intersects(r, true):
			return true
	for D in dungeons:
		if (D.caixa as Rect2).intersects(r, true):
			return true
	return false

# nenhuma caverna nem dungeon responde em (x, z) para quem está na altura y? Com a casa do ponto vazia nos dois índices
# (os mesmos do no_tunel e do no_dungeon), os dois dariam vazio. FPS (08/12): a altura e o teto perguntavam os dois (e
# montavam dois {} vazios) em todo ponto, e quase nunca tem caverna ali. A dungeon só vale abaixo do teto dela
# (y < topo - 0,2 no chao_caverna e no dentro_caverna): em cima dela, na superfície (y >= o teto mais alto das dungeons
# naquela casa - 0,2, _topo_da_casa), ela também não responde e nem é olhada. As listas dos índices nessa casa ficam em
# _cav_tl e _cav_dl (vazia quando ela não responde), para quem continua a conta não buscar de novo
var _cav_tl = null # os túneis da casa de 4 m do último _longe_de_caverna (null = nenhum)
var _cav_dl: Array = _NADA # as dungeons da casa de DG_G m dele
func _longe_de_caverna(x: float, z: float, y: float) -> bool:
	if _tun_ix_n != tuneis_mundo.size() or _tun_ix_m != tunel.size():
		_indice_tuneis()
	_cav_tl = _tun_ix.get(floori(x / TUNEL_G) * 10007 + floori(z / TUNEL_G))
	_cav_dl = _NADA
	if not dungeons.is_empty():
		if _dg_ix_n != dungeons.size():
			_indice_dungeons()
		var c := Vector2i(floori(x / DG_G), floori(z / DG_G))
		var l: Array = _dg_ix.get(c, _NADA)
		if not l.is_empty() and not (y >= _topo_da_casa(c, l) - 0.2):
			_cav_dl = l
	return _cav_tl == null and _cav_dl.is_empty()

func chao_caverna(x: float, z: float, y := INF) -> float:
	if _longe_de_caverna(x, z, y):
		return NAN # (no_tunel e no_dungeon vazios)
	var dl: Array = _cav_dl
	var c: Dictionary = _no_tunel_l(_cav_tl, x, z, 0.0) if _cav_tl != null else {} # (= no_tunel)
	var h := NAN
	if not c.is_empty() and y < float(c.y) + float(c.teto) - 0.2:
		h = float(c.y)
	# dungeons de grade (shared/dungeon.js, André 2026-12-03): o chão delas vale para quem está abaixo do teto
	if y < INF and not dungeons.is_empty():
		var d := _no_dungeon_l(dl, x, z) # (= no_dungeon)
		if not d.is_empty() and y < float(d.topo) - 0.2 and (is_nan(h) or float(d.y) < h):
			h = float(d.y)
	return h

# dentro da caverna (no túnel e abaixo do teto): o trecho, ou vazio. Na dungeon de grade: {id "", s grande, y, teto, dg}
func dentro_caverna(x: float, z: float, y: float) -> Dictionary:
	if _longe_de_caverna(x, z, y):
		return {} # (no_tunel e no_dungeon vazios)
	return _dentro_caverna_l(_cav_tl, _cav_dl, x, z, y)

# o resto do dentro_caverna, com as listas dos índices já pegas (_longe_de_caverna)
func _dentro_caverna_l(tl, dl: Array, x: float, z: float, y: float) -> Dictionary:
	var c: Dictionary = _no_tunel_l(tl, x, z, 0.0) if tl != null else {} # (= no_tunel)
	if not c.is_empty() and y < float(c.y) + float(c.teto) - 0.2:
		return c
	if not dungeons.is_empty():
		var d := _no_dungeon_l(dl, x, z) # (= no_dungeon)
		if not d.is_empty() and y < float(d.topo) - 0.2:
			return {"id": "", "s": 1e6, "y": d.y, "teto": d.teto, "dg": d.dg}
	return {}

# ---------- Dungeons de grade (shared/dungeon.js: a mesma conta; dados/dungeons.json, gravado pelo exportador) ----------
const DG_ROCHA := -32768
var dungeons: Array = [] # {id, nome, x0, z0, nx, nz, passo, chao: PackedInt32Array, teto: PackedInt32Array, nos, arestas, caixa: Rect2}
var selos := {} # id do túnel da gruta do mundo -> a dungeon dela (porta = s do selo, passe, usa); o da montanha é o id ""
func _carregar_dungeons() -> void:
	if not FileAccess.file_exists("res://dados/dungeons.json"):
		return
	var l = JSON.parse_string(FileAccess.get_file_as_string("res://dados/dungeons.json"))
	if typeof(l) != TYPE_ARRAY:
		return
	for g in l:
		var n := int(g.bytes)
		var bc: PackedByteArray = Marshalls.base64_to_raw(str(g.chao)).decompress(n, FileAccess.COMPRESSION_GZIP)
		var bt: PackedByteArray = Marshalls.base64_to_raw(str(g.teto)).decompress(n, FileAccess.COMPRESSION_GZIP)
		var c := PackedInt32Array()
		var t := PackedInt32Array()
		c.resize(n / 2)
		t.resize(n / 2)
		for k in n / 2:
			c[k] = bc.decode_s16(k * 2)
			t[k] = bt.decode_s16(k * 2)
		var nx := int(g.nx)
		var nz := int(g.nz)
		var ps := float(g.passo)
		dungeons.append({"id": str(g.id), "nome": str(g.nome), "x0": float(g.x0), "z0": float(g.z0), "nx": nx, "nz": nz, "passo": ps,
			"chao": c, "teto": t, "nos": g.nos, "arestas": g.arestas, "fogueiras": g.get("fogueiras", []), "caixa": Rect2(float(g.x0), float(g.z0), (nx - 1) * ps, (nz - 1) * ps),
			"poco": g.get("poco"), "tunel": str(g.get("tunel", "")), "porta": float(g.get("porta", porta)), "passe": str(g.get("passe", "passe_caverna")), "usa": g.get("usa", {}), "gaspar": g.get("gaspar", false) == true, "chefe": int(g.get("chefe", g.nos.size() - 1)), "info": g.get("info", {})}) # chefe: a sala do baú (dungeon.gd _bau)
		# fase 2 (André 2026-12-03): cada gruta do mundo com dungeon tem o selo dela (s no túnel, o passe e o material)
		var dl: Dictionary = dungeons[dungeons.size() - 1]
		if dl.tunel != "":
			selos[dl.tunel] = dl

# o índice das dungeons (FPS, 08/12: ver _indice_tuneis): casa de DG_G m -> as dungeons cuja caixa toca nela, em ordem
const DG_G := 32.0
var _dg_ix := {}
var _dg_ix_n := -1
func _indice_dungeons() -> void:
	_dg_ix_n = dungeons.size()
	_dg_ix = {}
	_dg_topo = {}
	for D in dungeons:
		var r: Rect2 = D.caixa
		for i in range(floori(r.position.x / DG_G), floori(r.end.x / DG_G) + 1):
			for j in range(floori(r.position.y / DG_G), floori(r.end.y / DG_G) + 1):
				var c := Vector2i(i, j)
				if not _dg_ix.has(c):
					_dg_ix[c] = []
				_dg_ix[c].append(D)

# o teto mais alto (m) que o no_dungeon pode dar num ponto da casa c (FPS 08/12, _longe_de_caverna): o maior teto[k] / 100
# entre os pontos da grade que um ponto da casa alcança (o round do no_dungeon, com 1 de folga para cada lado). Na rocha o
# teto é DG_ROCHA, bem abaixo de tudo. Medido só quando a casa é perguntada pela primeira vez, no máximo _dg_topo_lim
# casas por quadro (uns 4 mil números cada): casa ainda não medida dá INF, e a dungeon segue valendo (a conta de antes)
var _dg_topo := {} # casa de DG_G m -> o teto mais alto (m) das dungeons dela, das casas já medidas
var _dg_topo_lim := 2
var _dg_topo_q := -1
var _dg_topo_feitas := 0
func _topo_da_casa(c: Vector2i, l: Array) -> float:
	var tm = _dg_topo.get(c)
	if tm != null:
		return tm
	var q := Engine.get_process_frames()
	if q != _dg_topo_q:
		_dg_topo_q = q
		_dg_topo_feitas = 0
	if _dg_topo_feitas >= _dg_topo_lim:
		return INF
	_dg_topo_feitas += 1
	var t := -INF
	for D in l:
		var ps: float = D.passo
		var nx: int = D.nx
		var i0 := maxi(0, floori((c.x * DG_G - float(D.x0)) / ps) - 1)
		var i1 := mini(nx - 1, ceili(((c.x + 1) * DG_G - float(D.x0)) / ps) + 1)
		var j0 := maxi(0, floori((c.y * DG_G - float(D.z0)) / ps) - 1)
		var j1 := mini(int(D.nz) - 1, ceili(((c.y + 1) * DG_G - float(D.z0)) / ps) + 1)
		if i0 > i1 or j0 > j1:
			continue
		var tp: PackedInt32Array = D.teto
		var mx := DG_ROCHA
		for j in range(j0, j1 + 1):
			var k := j * nx
			for i in range(k + i0, k + i1 + 1):
				if tp[i] > mx:
					mx = tp[i]
		t = maxf(t, mx / 100.0)
	_dg_topo[c] = t
	return t

# chão e teto em (x, z): {y, teto (altura acima do chão), topo (y do teto), dg (id)}, ou vazio na rocha (= noDungeon)
func no_dungeon(x: float, z: float) -> Dictionary:
	if _dg_ix_n != dungeons.size():
		_indice_dungeons()
	return _no_dungeon_l(_dg_ix.get(Vector2i(floori(x / DG_G), floori(z / DG_G)), _NADA), x, z)

# o resto do no_dungeon, com a lista do índice já pega (l = as dungeons da casa do ponto)
func _no_dungeon_l(l: Array, x: float, z: float) -> Dictionary:
	for D in l:
		if not (D.caixa as Rect2).has_point(Vector2(x, z)):
			continue
		var nx: int = D.nx
		var fx: float = (x - float(D.x0)) / float(D.passo)
		var fz: float = (z - float(D.z0)) / float(D.passo)
		var i := int(round(fx))
		var j := int(round(fz))
		if i < 0 or j < 0 or i >= nx or j >= int(D.nz):
			continue
		var ch: PackedInt32Array = D.chao
		var k := j * nx + i
		if ch[k] == DG_ROCHA:
			continue
		var y := ch[k] / 100.0
		var i0 := mini(nx - 2, int(floor(fx)))
		var j0 := mini(int(D.nz) - 2, int(floor(fz)))
		var k0 := j0 * nx + i0
		var c0 := ch[k0]
		var c1 := ch[k0 + 1]
		var c2 := ch[k0 + nx]
		var c3 := ch[k0 + nx + 1]
		if c0 != DG_ROCHA and c1 != DG_ROCHA and c2 != DG_ROCHA and c3 != DG_ROCHA and maxi(maxi(c0, c1), maxi(c2, c3)) - mini(mini(c0, c1), mini(c2, c3)) < 60:
			var ax := fx - i0
			var az := fz - j0
			y = ((c0 * (1.0 - ax) + c1 * ax) * (1.0 - az) + (c2 * (1.0 - ax) + c3 * ax) * az) / 100.0
		var topo: float = (D.teto as PackedInt32Array)[k] / 100.0
		return {"y": y, "teto": topo - y, "topo": topo, "dg": D.id}
	return {}

# passou do selo (do selo para dentro da caverna)? folga > 0 conta o selo um pouco antes (andar.gd para o herói antes da linha)
func alem_do_selo(x: float, z: float, y: float, folga := 0.0) -> bool:
	var c := dentro_caverna(x, z, y + 0.3)
	if c.is_empty():
		return false
	if c.id == "":
		return float(c.s) > porta - folga
	return selos.has(c.id) and float(c.s) > float(selos[c.id].porta) - folga

# a dungeon da gruta (ou da montanha, id "") pelo id do túnel; vazio se a caverna não tem selo
func dungeon_do_tunel(tid: String) -> Dictionary:
	if tid == "":
		for D in dungeons:
			if D.tunel == "":
				return D
		return {}
	return selos.get(tid, {})

# chão "natural" para a conta da encosta íngreme: o da caverna lá dentro, a montanha fora
func chao_relevo_em(x: float, z: float, y: float) -> float:
	var cv := chao_caverna(x, z, y)
	var h := chao_relevo(x, z)
	return cv if not is_nan(cv) and cv < h else h
