extends Node3D
# Terras Livres do Crônicas de Yukmei (André 2026-12-16: "tipo Minecraft, editar terreno, construir, sem ser em blocos"): o chão é um campo de
# densidade (um número por ponto de uma grade de 1 m; positivo = terra, negativo = ar) e a malha sai lisa pelo
# "surface nets": cada célula que tem terra e ar nos cantos ganha um ponto no meio do corte, e os pontos vizinhos viram
# quadrinhos. Cavar, erguer, aplainar e os blocos lisos mexem nesses números, então tudo se emenda sem degrau de cubo.
# O mundo é uma ilha de 128 x 128 m (8 x 8 pedaços de 16 m, 3 de altura), com um rio no meio para as pontes.
# Só os pedaços mexidos guardam números; o resto sai da altura do relevo (rápido e leve no celular).
# As malhas saem em segundo plano (WorkerThreadPool): o celular não trava enquanto cava.

const N := 16 # células por pedaço (em cada eixo)
const CX := 8
const CY := 3
const CZ := 8
const LIM := 3.0 # a densidade fica entre -LIM e LIM (metros até a superfície, mais ou menos)
const AGUA := 12.0 # altura do nível da água
const SEMENTE := 1612 # mesma ilha sempre
const MAX_TAREFAS := 4 # malhas montando ao mesmo tempo

# materiais (canal da cor do vértice): 0 natural (grama em cima, terra no barranco), 1 rocha, 2 areia,
# 3 pedra lavrada (bloco de pedra), 4 terra batida (caminho)
const NATURAL := 0
const ROCHA := 1
const AREIA := 2
const LAVRADA := 3
const CAMINHO := 4

const S := N + 1 # pontos por eixo num pedaço guardado
const S2 := S * S
const P := N + 2 # pontos por eixo com a borda de 1 (de -1 a N) para emendar com o vizinho
const P2 := P * P
const C := N + 1 # células por eixo na montagem (de -1 a N-1)
const C2 := C * C

var LX := CX * N # pontos de 0 a LX
var LY := CY * N
var LZ := CZ * N

var altura := PackedFloat32Array() # (LX+1) * (LZ+1): o relevo de antes de mexer
var base_mat := PackedByteArray() # material de cima de cada coluna
var dens := {} # Vector3i -> PackedFloat32Array (S^3), só nos pedaços mexidos
var mats := {} # Vector3i -> PackedByteArray (S^3)
var nos := {} # Vector3i -> {mi, corpo, forma}
var fila: Array[Vector3i] = [] # pedaços esperando malha nova (o mais perto do herói primeiro)
var na_fila := {}
var tarefas := {} # id da tarefa -> {k, res}
var material: ShaderMaterial
var foco := Vector3.ZERO # onde o herói está (a fila monta primeiro o que está perto)
var mudou := false # tem coisa para salvar
var ultima_caixa: Array = [] # [a, b] da última mexida (para medir o volume antes e depois)

func _init() -> void:
	name = "TerrenoLiso"

func preparar() -> void:
	_gerar_relevo()
	_gerar_cavernas()
	material = ShaderMaterial.new()
	material.shader = load("res://mundo_livre/terreno_liso.gdshader")
	for p in [["t_grama", "forrest_ground_01"], ["t_terra", "brown_mud_leaves_01"], ["t_rocha", "rocky_terrain_02"],
			["t_areia", "stony_dirt_path"], ["t_lavrada", "stacked_stone_wall"], ["t_caminho", "cobblestone_floor_01"]]:
		material.set_shader_parameter(p[0], load("res://mundo_livre/tex/%s.jpg" % p[1]))

# ---------------------------------------------------------------- relevo da ilha

func _gerar_relevo() -> void:
	var r := FastNoiseLite.new()
	r.seed = SEMENTE
	r.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	r.frequency = 0.018
	r.fractal_octaves = 4
	var m := FastNoiseLite.new() # morro do canto
	m.seed = SEMENTE + 7
	m.frequency = 0.04
	m.fractal_type = FastNoiseLite.FRACTAL_RIDGED
	m.fractal_octaves = 3
	var pd := FastNoiseLite.new() # manchas de pedra no chão
	pd.seed = SEMENTE + 3
	pd.frequency = 0.07
	altura.resize((LX + 1) * (LZ + 1))
	base_mat.resize((LX + 1) * (LZ + 1))
	var centro := Vector2(LX * 0.5, LZ * 0.5)
	for z in LZ + 1:
		for x in LX + 1:
			var d := Vector2(x, z).distance_to(centro)
			var ilha := 1.0 - smoothstep(38.0, 62.0, d) # 1 no meio, 0 na beira (mar)
			var h := AGUA - 7.0 + ilha * (8.6 + (r.get_noise_2d(x, z) * 0.5 + 0.5) * 6.0)
			# morro de pedra ao nordeste (para escalar, cavar túnel e fazer mirante)
			var dm := Vector2(x, z).distance_to(Vector2(LX * 0.72, LZ * 0.28))
			var morro := (1.0 - smoothstep(6.0, 26.0, dm)) * (14.0 + m.get_noise_2d(x, z) * 6.0)
			h += morro * ilha
			# rio que corta a ilha de norte a sul, fazendo curva (lugar das pontes)
			var rio_x := LX * 0.5 + 14.0 * sin(z / 17.0) - 6.0
			var dr := absf(x - rio_x)
			var fundo := AGUA - 2.6
			h = lerpf(h, minf(h, fundo), (1.0 - smoothstep(3.5, 13.0, dr)) * smoothstep(0.0, 0.25, ilha))
			h = clampf(h, 2.0, LY - 6.0)
			var i := x + z * (LX + 1)
			altura[i] = h
			var mt := NATURAL
			if h < AGUA + 1.1:
				mt = AREIA
			elif morro > 9.0 or pd.get_noise_2d(x, z) > 0.55:
				mt = ROCHA
			base_mat[i] = mt

# ---------------------------------------------------------------- cavernas (André 2026-12-16: "a gente vai explorando")
# túneis tortos cavados por "minhocas": duas bocas na encosta do morro de pedra e outras galerias bem embaixo da ilha.
# Ficam guardados como distância até a parede só nos pontos perto dos túneis (pouca memória, leitura rápida nas malhas).
var caverna := {} # índice do ponto -> distância com sinal até a parede (negativo = dentro do túnel)
var bocas: Array[Vector3] = [] # onde cada caverna da encosta começa (para achar e para teste)

func _idx(x: int, y: int, z: int) -> int:
	return x + (LX + 1) * (z + (LZ + 1) * y)

var salao := Vector3.ZERO # salão do guardião, no fundo do morro (as bocas levam até ele)

func _gerar_cavernas() -> void:
	var r := RandomNumberGenerator.new()
	r.seed = SEMENTE + 11
	var morro := Vector2(LX * 0.72, LZ * 0.28)
	salao = Vector3(morro.x, AGUA + 6.0, morro.y)
	# salão largo: três bolhas juntas
	_cavar_esfera(salao, 5.0)
	_cavar_esfera(salao + Vector3(3.2, -0.8, 1.2), 4.0)
	_cavar_esfera(salao + Vector3(-2.8, -0.6, -1.8), 3.8)
	# bocas na encosta do morro (acima do mar), descendo para dentro até o salão
	for k in 2:
		var ang := deg_to_rad(165.0 + 75.0 * k) + r.randf_range(-0.15, 0.15)
		var dist := 15.0
		var p2 := morro + Vector2(cos(ang), sin(ang)) * dist
		# chega para dentro até a encosta ter altura para a boca ficar bem acima da água
		while altura_em(p2.x, p2.y) < AGUA + 7.0 and dist > 7.0:
			dist -= 1.0
			p2 = morro + Vector2(cos(ang), sin(ang)) * dist
		var h := altura_em(p2.x, p2.y)
		var ini := Vector3(p2.x, h - 0.6, p2.y)
		bocas.append(ini)
		var dir := Vector3(morro.x - p2.x, 0, morro.y - p2.y).normalized()
		_minhoca(r, ini, atan2(dir.x, dir.z), -0.2, 60, false, salao)
	# galeria funda que sai do salão e se perde pelo morro
	_minhoca(r, salao, r.randf() * TAU, 0.0, 36, true)

func _minhoca(r: RandomNumberGenerator, p: Vector3, giro: float, incl: float, passos: int, funda: bool, alvo = null) -> void:
	var fase := r.randf() * TAU
	for i in passos:
		var raio := 1.75 + 0.5 * sin(i * 0.23 + fase)
		_cavar_esfera(p, raio)
		if alvo != null:
			var falta: Vector3 = alvo - p
			if falta.length() < 3.0:
				return
			# vai virando para o salão, com um pouco de curva solta
			giro = lerp_angle(giro, atan2(falta.x, falta.z), 0.18) + r.randf_range(-0.15, 0.15)
			incl = clampf(lerpf(incl, atan2(falta.y, Vector2(falta.x, falta.z).length()), 0.2), -0.4, 0.3)
		else:
			giro += r.randf_range(-0.28, 0.28)
			incl = clampf(incl + r.randf_range(-0.12, 0.12), -0.35, 0.3)
		if i < 7 and not funda:
			incl = minf(incl, -0.12) # a boca desce para dentro do morro
		p += Vector3(sin(giro) * cos(incl), sin(incl), cos(giro) * cos(incl)) * 1.1
		var h := altura_em(p.x, p.z)
		# sempre acima do mar (a água é um plano: túnel abaixo dela ficaria alagado)
		if p.y < AGUA + 2.2:
			p.y = AGUA + 2.2
			incl = absf(incl) * 0.5
		if (funda or i > 9) and p.y > h - 4.0: # não fura o chão de cima (árvores e casas ficam firmes)
			p.y = h - 4.0
			incl = -absf(incl)
		if alvo == null and h < AGUA + 6.5 and i > 9: # saiu de baixo do morro: termina
			return
		if p.x < 6 or p.z < 6 or p.x > LX - 6 or p.z > LZ - 6:
			return

# tem túnel logo abaixo deste ponto do chão (árvore não nasce em cima de buraco)
func oco_embaixo(x: float, z: float) -> bool:
	var xi := clampi(int(round(x)), 0, LX)
	var zi := clampi(int(round(z)), 0, LZ)
	var h := altura_em(xi, zi)
	for dx in [-1, 0, 1]:
		for dz in [-1, 0, 1]:
			for y in range(int(h) - 3, int(h) + 2):
				var cv = caverna.get(_idx(clampi(xi + dx, 0, LX), clampi(y, 0, LY), clampi(zi + dz, 0, LZ)))
				if cv != null and float(cv) < 0.3:
					return true
	return false

func _cavar_esfera(c: Vector3, raio: float) -> void:
	var a := (c - Vector3.ONE * (raio + 1.5)).floor()
	var b := (c + Vector3.ONE * (raio + 1.5)).ceil()
	for y in range(maxi(1, int(a.y)), mini(LY - 1, int(b.y)) + 1):
		for z in range(maxi(0, int(a.z)), mini(LZ, int(b.z)) + 1):
			for x in range(maxi(0, int(a.x)), mini(LX, int(b.x)) + 1):
				var sd := Vector3(x, y, z).distance_to(c) - raio
				if sd > 1.5:
					continue
				var i := _idx(x, y, z)
				caverna[i] = minf(float(caverna.get(i, 9.0)), sd)

func altura_em(x: float, z: float) -> float:
	var xi := clampi(int(round(x)), 0, LX)
	var zi := clampi(int(round(z)), 0, LZ)
	return altura[xi + zi * (LX + 1)]

# densidade de antes de mexer num ponto da grade
func _d0(x: int, y: int, z: int) -> float:
	if y <= 0:
		return LIM
	if y >= LY:
		return -LIM
	var h := altura[clampi(x, 0, LX) + clampi(z, 0, LZ) * (LX + 1)]
	var d := clampf(h - y, -LIM, LIM)
	if x >= 0 and z >= 0 and x <= LX and z <= LZ:
		var cv = caverna.get(_idx(x, y, z))
		if cv != null:
			d = minf(d, clampf(cv, -LIM, LIM))
	return d

func _m0(x: int, y: int, z: int) -> int:
	var i := clampi(x, 0, LX) + clampi(z, 0, LZ) * (LX + 1)
	if y < altura[i] - 2.5:
		return ROCHA # cavou fundo: pedra
	return base_mat[i]

# ---------------------------------------------------------------- ler e mexer

func _chave_dono(x: int, y: int, z: int) -> Vector3i:
	return Vector3i(clampi(x / N, 0, CX - 1) if x < LX else CX - 1, clampi(y / N, 0, CY - 1) if y < LY else CY - 1,
			clampi(z / N, 0, CZ - 1) if z < LZ else CZ - 1)

func densidade(x: int, y: int, z: int) -> float:
	if x < 0 or z < 0 or x > LX or z > LZ or y <= 0 or y >= LY:
		return _d0(x, y, z)
	var k := _chave_dono(x, y, z)
	var a = dens.get(k)
	if a == null:
		return _d0(x, y, z)
	return a[(x - k.x * N) + (y - k.y * N) * S + (z - k.z * N) * S2]

func material_em(x: int, y: int, z: int) -> int:
	if x < 0 or z < 0 or x > LX or z > LZ or y <= 0 or y >= LY:
		return _m0(x, y, z)
	var k := _chave_dono(x, y, z)
	var a = mats.get(k)
	if a == null:
		return _m0(x, y, z)
	return a[(x - k.x * N) + (y - k.y * N) * S + (z - k.z * N) * S2]

func _criar(k: Vector3i) -> void:
	var d := PackedFloat32Array()
	var mt := PackedByteArray()
	d.resize(S * S2)
	mt.resize(S * S2)
	for lz in S:
		for ly in S:
			for lx in S:
				var x := k.x * N + lx
				var y := k.y * N + ly
				var z := k.z * N + lz
				var i := lx + ly * S + lz * S2
				d[i] = _d0(x, y, z)
				mt[i] = _m0(x, y, z)
	dens[k] = d
	mats[k] = mt

# escreve um ponto em todos os pedaços que guardam ele (o ponto da divisa fica nos dois lados)
func _por(x: int, y: int, z: int, v: float, mt: int) -> void:
	var xs := [x / N] if (x % N != 0 or x == 0) else [x / N - 1, x / N]
	var ys := [y / N] if (y % N != 0 or y == 0) else [y / N - 1, y / N]
	var zs := [z / N] if (z % N != 0 or z == 0) else [z / N - 1, z / N]
	for cz in zs:
		if cz < 0 or cz >= CZ:
			continue
		for cy in ys:
			if cy < 0 or cy >= CY:
				continue
			for cx in xs:
				if cx < 0 or cx >= CX:
					continue
				var k := Vector3i(cx, cy, cz)
				if not dens.has(k):
					_criar(k)
				var i: int = (x - cx * N) + (y - cy * N) * S + (z - cz * N) * S2
				dens[k][i] = v
				if mt >= 0:
					mats[k][i] = mt

# pedaços que precisam de malha nova quando os pontos da caixa [a, b] mudam (a borda de 1 do vizinho conta)
func _sujar(a: Vector3i, b: Vector3i) -> void:
	for cz in range(maxi(0, (a.z - 1) / N - 1), mini(CZ, (b.z + 1) / N + 1)):
		for cy in range(maxi(0, (a.y - 1) / N - 1), mini(CY, (b.y + 1) / N + 1)):
			for cx in range(maxi(0, (a.x - 1) / N - 1), mini(CX, (b.x + 1) / N + 1)):
				var k := Vector3i(cx, cy, cz)
				var o := k * N
				# a malha do pedaço lê os pontos de o-1 até o+N
				if b.x < o.x - 1 or a.x > o.x + N or b.y < o.y - 1 or a.y > o.y + N or b.z < o.z - 1 or a.z > o.z + N:
					continue
				pedir_malha(k, true)
	mudou = true

# Ferramentas (centro em metros, raio em metros). forca: quanto muda por toque (1 = forte).
# modo: "cavar", "erguer", "aplainar" (até a altura alvo), "suavizar", "pintar" (material), "bloco" (caixa lisa)
func mexer(modo: String, centro: Vector3, raio: float, forca := 1.0, mt := -1, alvo_y := 0.0, giro := 0.0) -> bool:
	var r := ceili(raio) + 1
	var a := Vector3i(int(floor(centro.x)) - r, int(floor(centro.y)) - r, int(floor(centro.z)) - r)
	var b := Vector3i(int(ceil(centro.x)) + r, int(ceil(centro.y)) + r, int(ceil(centro.z)) + r)
	a = Vector3i(clampi(a.x, 0, LX), clampi(a.y, 1, LY - 2), clampi(a.z, 0, LZ))
	b = Vector3i(clampi(b.x, 0, LX), clampi(b.y, 1, LY - 2), clampi(b.z, 0, LZ))
	if a.x > b.x or a.y > b.y or a.z > b.z:
		return false
	if modo == "aplainar":
		a.y = clampi(int(floor(alvo_y)) - r - 1, 1, LY - 2)
		b.y = clampi(int(ceil(alvo_y)) + r + 2, 1, LY - 2)
	ultima_caixa = [a, b]
	var novos: Array = [] # [x, y, z, valor, material]
	var cs := cos(giro)
	var sn := sin(giro)
	for z in range(a.z, b.z + 1):
		for y in range(a.y, b.y + 1):
			for x in range(a.x, b.x + 1):
				var p := Vector3(x, y, z)
				var dist := p.distance_to(centro)
				var d := densidade(x, y, z)
				var nv := d
				var nm := -1
				match modo:
					"cavar":
						if dist > raio + 0.5:
							continue
						# esfera de ar: densidade = distância até a casca (negativa dentro)
						nv = minf(d, lerpf(d, (dist - raio), clampf(forca, 0.0, 1.0)))
					"erguer":
						if dist > raio + 0.5:
							continue
						nv = maxf(d, lerpf(d, (raio - dist), clampf(forca, 0.0, 1.0)))
						if nv > d and d <= 0.5:
							nm = mt if mt >= 0 else -1
					"aplainar":
						var dxz := Vector2(x - centro.x, z - centro.z).length()
						if dxz > raio + 0.5:
							continue
						var peso := clampf(1.0 - (dxz - raio * 0.6) / (raio * 0.4 + 0.5), 0.0, 1.0) * clampf(forca, 0.0, 1.0)
						var plano := clampf(alvo_y - y, -LIM, LIM)
						nv = lerpf(d, plano, peso)
						if plano > 0.0 and d <= 0.0 and mt >= 0:
							nm = mt
					"suavizar":
						if dist > raio + 0.5:
							continue
						var soma := 0.0
						for o in [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0), Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]:
							soma += densidade(x + o.x, y + o.y, z + o.z)
						var peso2 := (1.0 - clampf(dist / (raio + 0.5), 0.0, 1.0)) * clampf(forca, 0.0, 1.0)
						nv = lerpf(d, (soma / 6.0 + d) * 0.5, peso2)
					"pintar":
						if dist > raio + 0.5 or absf(d) > 1.6:
							continue
						nm = mt
					"bloco":
						# caixa de cantos redondos (raio = meio lado), girada em Y: se emenda lisa no que já tem
						var q := p - centro
						var lq := Vector3(q.x * cs + q.z * sn, q.y, -q.x * sn + q.z * cs)
						var meio := Vector3(raio, raio, raio)
						var arred := 0.45
						var qd := (lq.abs() - meio + Vector3.ONE * arred)
						var fora := Vector3(maxf(qd.x, 0.0), maxf(qd.y, 0.0), maxf(qd.z, 0.0)).length() + minf(maxf(qd.x, maxf(qd.y, qd.z)), 0.0) - arred
						if fora > 1.5:
							continue
						nv = maxf(d, clampf(-fora, -LIM, LIM))
						if -fora > -0.6:
							nm = mt
				nv = clampf(nv, -LIM, LIM)
				if absf(nv - d) > 0.001 or (nm >= 0 and nm != material_em(x, y, z)):
					novos.append([x, y, z, nv, nm])
	if novos.is_empty():
		return false
	var mn := Vector3i(LX, LY, LZ)
	var mx := Vector3i.ZERO
	for n in novos:
		_por(n[0], n[1], n[2], n[3], n[4])
		mn = Vector3i(mini(mn.x, n[0]), mini(mn.y, n[1]), mini(mn.z, n[2]))
		mx = Vector3i(maxi(mx.x, n[0]), maxi(mx.y, n[1]), maxi(mx.z, n[2]))
	_sujar(mn, mx)
	return true

# ---------------------------------------------------------------- blocos da grade (modo sobrevivência)
# André 2026-12-16: "um grid pra ficar mais fácil de cavar, construir e destruir, e os blocos respeitando esse grid,
# um tamanho só". Cada ponto da grade de 1 m é um bloco (de p - 0,5 a p + 0,5). Tirar = o ponto vira ar; pôr = vira
# terra. Os vizinhos ficam no máximo a 1 de distância do zero, para a borda cair no meio do caminho entre os pontos:
# o buraco e o bloco saem com 1 m certinho (sem isso, um bloco ao lado do céu aberto ficava pequeno e torto).

func solido(p: Vector3i) -> bool:
	return densidade(p.x, p.y, p.z) > 0.0

func dentro(p: Vector3i) -> bool:
	return p.x >= 0 and p.z >= 0 and p.x <= LX and p.z <= LZ and p.y >= 1 and p.y <= LY - 2

const VIZ6 := [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0), Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]

# tira o bloco do ponto p; devolve o material que saiu (-1 se não tinha bloco)
func tirar_bloco(p: Vector3i) -> int:
	if not dentro(p) or not solido(p):
		return -1
	var mt := material_em(p.x, p.y, p.z)
	_por(p.x, p.y, p.z, -1.0, -1)
	for o in VIZ6:
		var q: Vector3i = p + o
		if dentro(q):
			var d := densidade(q.x, q.y, q.z)
			if d > 1.0:
				_por(q.x, q.y, q.z, 1.0, -1)
	_sujar(p - Vector3i.ONE, p + Vector3i.ONE)
	return mt

# põe um bloco do material mt no ponto p (tem que estar vazio)
func por_bloco(p: Vector3i, mt: int) -> bool:
	if not dentro(p) or solido(p):
		return false
	_por(p.x, p.y, p.z, 1.0, mt)
	for o in VIZ6:
		var q: Vector3i = p + o
		if dentro(q):
			var d := densidade(q.x, q.y, q.z)
			if d < -1.0:
				_por(q.x, q.y, q.z, -1.0, -1)
	_sujar(p - Vector3i.ONE, p + Vector3i.ONE)
	return true

# quanto de terra (m³, mais ou menos) tem a caixa: para Aplainar e Suavizar cobrarem ou darem terra
func volume(a: Vector3i, b: Vector3i) -> float:
	var v := 0.0
	for z in range(a.z, b.z + 1):
		for y in range(a.y, b.y + 1):
			for x in range(a.x, b.x + 1):
				v += clampf(densidade(x, y, z) + 0.5, 0.0, 1.0)
	return v

# ---------------------------------------------------------------- malha

# pedaço com terra e ar? (os intocados sem superfície nem entram na fila)
func tem_superficie(k: Vector3i) -> bool:
	if dens.has(k):
		return true
	var y0 := k.y * N - 1
	var y1 := k.y * N + N
	var mn := 1e9
	var mx := -1e9
	for z in range(k.z * N - 1, k.z * N + N + 1):
		for x in range(k.x * N - 1, k.x * N + N + 1):
			var h := altura[clampi(x, 0, LX) + clampi(z, 0, LZ) * (LX + 1)]
			mn = minf(mn, h)
			mx = maxf(mx, h)
	return not (mx < y0 - 0.01 or mn > y1 + 0.01)

func todos() -> Array[Vector3i]:
	var l: Array[Vector3i] = []
	for cz in CZ:
		for cy in CY:
			for cx in CX:
				l.append(Vector3i(cx, cy, cz))
	return l

func pedir_malha(k: Vector3i, frente := false) -> void:
	if na_fila.has(k):
		if frente:
			fila.erase(k)
			fila.push_front(k)
		return
	na_fila[k] = true
	if frente:
		fila.push_front(k)
	else:
		fila.append(k)

func pendentes() -> int:
	return fila.size() + tarefas.size()

# lê os pontos de -1 a N do pedaço (com a borda dos vizinhos) para a montagem em segundo plano
func _ler(k: Vector3i) -> Array:
	var pd := PackedFloat32Array()
	var pm := PackedByteArray()
	pd.resize(P * P2)
	pm.resize(P * P2)
	var fontes := [] # 8 vizinhos: índice ox + oy*2 + oz*4 (0 = o mesmo, 1 = o de trás)
	for oz in 2:
		for oy in 2:
			for ox in 2:
				var kk := k - Vector3i(ox, oy, oz)
				fontes.append([dens.get(kk), mats.get(kk)])
	var bx := k.x * N
	var by := k.y * N
	var bz := k.z * N
	var i := 0
	for lz in P:
		var tz := 1 if lz == 0 else 0
		var iz := N - 1 if lz == 0 else lz - 1
		for ly in P:
			var ty := 1 if ly == 0 else 0
			var iy := N - 1 if ly == 0 else ly - 1
			for lx in P:
				var tx := 1 if lx == 0 else 0
				var f: Array = fontes[tx + ty * 2 + tz * 4]
				var wx := bx + lx - 1
				var wy := by + ly - 1
				var wz := bz + lz - 1
				if f[0] != null:
					var ix := N - 1 if lx == 0 else lx - 1
					var j := ix + iy * S + iz * S2
					pd[i] = f[0][j]
					pm[i] = f[1][j]
				else:
					pd[i] = _d0(wx, wy, wz)
					pm[i] = _m0(wx, wy, wz)
				i += 1
	return [pd, pm]

const CANTOS := [Vector3(0, 0, 0), Vector3(1, 0, 0), Vector3(0, 1, 0), Vector3(1, 1, 0), Vector3(0, 0, 1), Vector3(1, 0, 1), Vector3(0, 1, 1), Vector3(1, 1, 1)]
const ARESTAS := [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
const CORES_MAT := [Color(0, 0, 0, 0), Color(1, 0, 0, 0), Color(0, 1, 0, 0), Color(0, 0, 1, 0), Color(0, 0, 0, 1)]

# surface nets (roda fora da linha principal): devolve [vértices, normais, cores, índices, faces da colisão]
static func montar(pd: PackedFloat32Array, pm: PackedByteArray) -> Array:
	var vidx := PackedInt32Array()
	vidx.resize(C * C2)
	vidx.fill(-1)
	var vs := PackedVector3Array()
	var ns := PackedVector3Array()
	var cs := PackedColorArray()
	var off := [0, 1, P, P + 1, P2, P2 + 1, P2 + P, P2 + P + 1]
	var dd := PackedFloat32Array()
	dd.resize(8)
	for c in C:
		for b in C:
			for a in C:
				var base := a + b * P + c * P2
				var solido := 0
				for q in 8:
					var v := pd[base + off[q]]
					dd[q] = v
					if v > 0.0:
						solido |= 1 << q
				if solido == 0 or solido == 255:
					continue
				var soma := Vector3.ZERO
				var cont := 0
				for e in ARESTAS:
					var d0 := dd[e[0]]
					var d1 := dd[e[1]]
					if (d0 > 0.0) != (d1 > 0.0):
						var t := d0 / (d0 - d1)
						soma += CANTOS[e[0]].lerp(CANTOS[e[1]], t)
						cont += 1
				var pos: Vector3 = soma / float(cont) + Vector3(a - 1, b - 1, c - 1)
				var g := Vector3(
					(dd[1] - dd[0]) + (dd[3] - dd[2]) + (dd[5] - dd[4]) + (dd[7] - dd[6]),
					(dd[2] - dd[0]) + (dd[3] - dd[1]) + (dd[6] - dd[4]) + (dd[7] - dd[5]),
					(dd[4] - dd[0]) + (dd[5] - dd[1]) + (dd[6] - dd[2]) + (dd[7] - dd[3]))
				var nn := -g.normalized() if g.length_squared() > 0.000001 else Vector3.UP
				# material: o do canto mais "dentro" (mais terra) da célula
				var melhor := 0
				for q in range(1, 8):
					if dd[q] > dd[melhor]:
						melhor = q
				vidx[a + b * C + c * C2] = vs.size()
				vs.append(pos)
				ns.append(nn)
				cs.append(CORES_MAT[clampi(pm[base + off[melhor]], 0, 4)])
	var idx := PackedInt32Array()
	var faces := PackedVector3Array()
	# arestas do próprio pedaço: ponto de base p (0..N-1 em cada eixo), índice com borda = p + 1
	for z in N:
		for y in N:
			for x in N:
				var i0 := (x + 1) + (y + 1) * P + (z + 1) * P2
				var d0 := pd[i0]
				var s0 := d0 > 0.0
				# eixo x: células (x+1, y..y+1, z..z+1) no índice de célula (célula c = ponto c - 1, índice c + 1)
				var dx := pd[i0 + 1]
				if s0 != (dx > 0.0):
					_quad(vidx, vs, idx, faces, Vector3i(x + 1, y, z), Vector3i(x + 1, y + 1, z), Vector3i(x + 1, y + 1, z + 1), Vector3i(x + 1, y, z + 1), Vector3(1, 0, 0) if s0 else Vector3(-1, 0, 0))
				var dy := pd[i0 + P]
				if s0 != (dy > 0.0):
					_quad(vidx, vs, idx, faces, Vector3i(x, y + 1, z), Vector3i(x + 1, y + 1, z), Vector3i(x + 1, y + 1, z + 1), Vector3i(x, y + 1, z + 1), Vector3(0, 1, 0) if s0 else Vector3(0, -1, 0))
				var dz := pd[i0 + P2]
				if s0 != (dz > 0.0):
					_quad(vidx, vs, idx, faces, Vector3i(x, y, z + 1), Vector3i(x + 1, y, z + 1), Vector3i(x + 1, y + 1, z + 1), Vector3i(x, y + 1, z + 1), Vector3(0, 0, 1) if s0 else Vector3(0, 0, -1))
	return [vs, ns, cs, idx, faces]

static func _quad(vidx: PackedInt32Array, vs: PackedVector3Array, idx: PackedInt32Array, faces: PackedVector3Array, c0: Vector3i, c1: Vector3i, c2: Vector3i, c3: Vector3i, dir: Vector3) -> void:
	var a := vidx[c0.x + c0.y * C + c0.z * C2]
	var b := vidx[c1.x + c1.y * C + c1.z * C2]
	var c := vidx[c2.x + c2.y * C + c2.z * C2]
	var d := vidx[c3.x + c3.y * C + c3.z * C2]
	if a < 0 or b < 0 or c < 0 or d < 0:
		return
	# Godot: frente = sentido horário. A ordem das 4 células em volta da aresta é sempre a mesma, então o lado da frente
	# depende só do eixo e de que lado é terra (conta fixa, não olha a forma: quadrado dobrado não vira do avesso).
	# Na ordem dada, a frente aponta para -x, +y e -z; "dir" é para onde a face deve olhar (do sólido para o ar).
	var vira := (dir.x > 0.0) or (dir.y < 0.0) or (dir.z > 0.0)
	if vira:
		var t := b
		b = d
		d = t
	var va := vs[a]
	var vb := vs[b]
	var vc := vs[c]
	var vd := vs[d]
	# corta pela diagonal mais curta (menos dobra)
	if va.distance_squared_to(vc) <= vb.distance_squared_to(vd):
		idx.append_array([a, b, c, a, c, d])
		faces.append_array([va, vb, vc, va, vc, vd])
	else:
		idx.append_array([a, b, d, b, c, d])
		faces.append_array([va, vb, vd, vb, vc, vd])

func _process(_dt: float) -> void:
	# termina as malhas prontas
	for id in tarefas.keys():
		if WorkerThreadPool.is_task_completed(id):
			WorkerThreadPool.wait_for_task_completion(id)
			var t: Dictionary = tarefas[id]
			tarefas.erase(id)
			_aplicar(t.k, t.res)
	# começa as próximas (as perto do herói primeiro)
	if fila.size() > 1 and tarefas.size() < MAX_TAREFAS:
		_ordenar_fila()
	var por_quadro := 0
	while not fila.is_empty() and tarefas.size() < MAX_TAREFAS and por_quadro < 3:
		var k: Vector3i = fila.pop_front()
		na_fila.erase(k)
		por_quadro += 1
		if not tem_superficie(k):
			_aplicar(k, [])
			continue
		var lido := _ler(k)
		var t := {"k": k, "res": []}
		var id := WorkerThreadPool.add_task(func(): t.res = montar(lido[0], lido[1]), false, "malha do terreno")
		tarefas[id] = t

var _ordem_t := 0
func _ordenar_fila() -> void:
	_ordem_t += 1
	if _ordem_t % 10 != 0 and fila.size() > 40:
		return
	var f := foco
	fila.sort_custom(func(a: Vector3i, b: Vector3i) -> bool:
		return (Vector3(a) * N + Vector3.ONE * N * 0.5).distance_squared_to(f) < (Vector3(b) * N + Vector3.ONE * N * 0.5).distance_squared_to(f))

# monta tudo agora (testes e carregamento sem pressa)
func montar_ja(chaves: Array) -> void:
	for k in chaves:
		if tem_superficie(k):
			var lido := _ler(k)
			_aplicar(k, montar(lido[0], lido[1]))
		else:
			_aplicar(k, [])

func _aplicar(k: Vector3i, res: Array) -> void:
	var no = nos.get(k)
	if res.is_empty() or (res[3] as PackedInt32Array).is_empty():
		if no:
			no.mi.queue_free()
			no.corpo.queue_free()
			nos.erase(k)
		return
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = res[0]
	arr[Mesh.ARRAY_NORMAL] = res[1]
	arr[Mesh.ARRAY_COLOR] = res[2]
	arr[Mesh.ARRAY_INDEX] = res[3]
	var malha := ArrayMesh.new()
	malha.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	malha.surface_set_material(0, material)
	var forma := ConcavePolygonShape3D.new()
	forma.backface_collision = true
	forma.set_faces(res[4])
	if no == null:
		var mi := MeshInstance3D.new()
		mi.position = Vector3(k) * N
		add_child(mi)
		var corpo := StaticBody3D.new()
		corpo.position = mi.position
		corpo.set_meta("terreno", true)
		var cs := CollisionShape3D.new()
		corpo.add_child(cs)
		add_child(corpo)
		no = {"mi": mi, "corpo": corpo, "forma": cs}
		nos[k] = no
	no.mi.mesh = malha
	no.forma.shape = forma

func esperar_tudo() -> void:
	for id in tarefas.keys():
		WorkerThreadPool.wait_for_task_completion(id)
		_aplicar(tarefas[id].k, tarefas[id].res)
	tarefas.clear()

func _exit_tree() -> void:
	for id in tarefas.keys():
		WorkerThreadPool.wait_for_task_completion(id)
	tarefas.clear()

# ---------------------------------------------------------------- salvar

func salvar() -> Dictionary:
	var out := {}
	for k in dens:
		var d: PackedFloat32Array = dens[k]
		out["%d,%d,%d" % [k.x, k.y, k.z]] = [d.to_byte_array().compress(FileAccess.COMPRESSION_DEFLATE), (mats[k] as PackedByteArray).compress(FileAccess.COMPRESSION_DEFLATE)]
	return out

func carregar(dados: Dictionary) -> void:
	for chave in dados:
		var p: PackedStringArray = str(chave).split(",")
		if p.size() != 3:
			continue
		var k := Vector3i(int(p[0]), int(p[1]), int(p[2]))
		var par = dados[chave]
		if not (par is Array) or par.size() != 2:
			continue
		var bd: PackedByteArray = (par[0] as PackedByteArray).decompress(S * S2 * 4, FileAccess.COMPRESSION_DEFLATE)
		var bm: PackedByteArray = (par[1] as PackedByteArray).decompress(S * S2, FileAccess.COMPRESSION_DEFLATE)
		if bd.size() != S * S2 * 4 or bm.size() != S * S2:
			continue
		dens[k] = bd.to_float32_array()
		mats[k] = bm
