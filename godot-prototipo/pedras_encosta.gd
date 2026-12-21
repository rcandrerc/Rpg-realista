extends Node3D
# Pedras soltas nas encostas (revisão do mapa, André 2026-12-08: "as encostas do outro jogo têm pedra e árvore em cima,
# as nossas parecem artificiais"). Seixos e lascas de pedra meio enterrados onde o chão vira rocha (a mesma inclinação em
# que terreno_mundo.gdshader e montanha.gdshader pintam pedra) e uns poucos nas encostas de grama. Só desenho: não são
# sólidos (são baixos, o herói passa por cima como passa no capim) e nada vai para o servidor.
# Leve no celular: só perto do herói (RAIO m), uma malha só para todas (1 desenho), sem sombra; cada quadrado de CEL m
# é sorteado uma vez (semente fixa pelo quadrado: volta sempre igual) e guardado; a malha junta os quadrados perto e é
# refeita só quando o herói anda PASSO_REFAZ m. O sorteio de um quadrado por quadro.

const CEL := 24.0
const RAIO := 72.0 # quadrados até aqui do herói
const LONGE := 78.0 # a malha some daqui em diante
const PASSO_REFAZ := 12.0
const TENTA := 110 # pontos sorteados por quadrado
const CACHE_MAX := 400

var m # main.gd
var T # terreno.gd
var _cache := {} # Vector2i -> PackedFloat32Array (12 floats de transformação + 4 de cor por pedra)
var _mmi: MultiMeshInstance3D
var _ultimo := Vector3(INF, 0, INF)
var _falta: Array = [] # quadrados perto ainda sem sorteio
var _mascara: Image
var _masc_area := Vector4.ZERO
var _cavernas: Array = [] # [Vector2 boca]

func _init(jogo) -> void:
	m = jogo
	T = jogo.terreno
	name = "PedrasEncosta"

func _ready() -> void:
	T.chao_mudou.connect(chao_mudou_areas)
	var mt := StandardMaterial3D.new()
	mt.albedo_texture = load("res://relevo/rocky_terrain_02_foto.jpg")
	mt.vertex_color_use_as_albedo = true
	mt.diffuse_mode = BaseMaterial3D.DIFFUSE_BURLEY
	mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	mt.roughness = 1.0
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = _malha()
	mm.mesh.surface_set_material(0, mt)
	_mmi = MultiMeshInstance3D.new()
	_mmi.multimesh = mm
	_mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_mmi.visibility_range_end = LONGE
	add_child(_mmi)
	if not T.mundo_g.is_empty() and ResourceLoader.exists("res://relevo/mundo_mascara.png"):
		_mascara = preload("res://imagem_cpu.gd").ler(load("res://relevo/mundo_mascara.png"))
		if _mascara.is_compressed():
			_mascara.decompress()
		_masc_area = Vector4(float(T.mundo_g.x0) - 0.5, float(T.mundo_g.z0) - 0.5,
			(int(T.mundo_g.nx) - 1) * float(T.mundo_g.passo) + 1.0, (int(T.mundo_g.nz) - 1) * float(T.mundo_g.passo) + 1.0)
	for L in T.mundo_g.get("lugares", []):
		if str(L.get("tipo", "")) == "caverna":
			_cavernas.append(Vector2(float(L.x), float(L.z)))

func _process(_dt: float) -> void:
	if m.heroi == null or not visible:
		return
	var h: Vector3 = m.heroi.global_position
	if not _falta.is_empty():
		var k: Vector2i = _falta.pop_back()
		if not _cache.has(k):
			_cache[k] = _sortear(k)
		if _falta.is_empty():
			_juntar(h)
		return
	if Vector2(h.x - _ultimo.x, h.z - _ultimo.z).length() < PASSO_REFAZ:
		return
	_ultimo = h
	var c := Vector2i(floori(h.x / CEL), floori(h.z / CEL))
	var n := int(ceil(RAIO / CEL))
	for j in range(c.y - n, c.y + n + 1):
		for i in range(c.x - n, c.x + n + 1):
			var k := Vector2i(i, j)
			if not _cache.has(k) and _perto(k, h):
				_falta.append(k)
	if _falta.is_empty():
		_juntar(h)

# o chão mudou de altura (aviso terreno.chao_mudou: a cidade do clã nivelou o chão; André 2026-12-21: "várias pedras
# flutuando"): os quadrados dessas áreas saem do desenho e são sorteados de novo no chão novo (a encosta que virou platô
# fica sem pedra, como qualquer chão plano)
func chao_mudou_areas(areas: Array) -> void:
	var tirou := false
	for k: Vector2i in _cache.keys():
		var q := Rect2(k.x * CEL, k.y * CEL, CEL, CEL)
		for a: Rect2 in areas:
			if a.intersects(q):
				_cache.erase(k)
				tirou = true
				break
	if not tirou:
		return
	_ultimo = Vector3(INF, 0, INF) # a próxima volta pede o sorteio dos quadrados perto que saíram
	if m.heroi != null:
		_juntar(m.heroi.global_position)

func _perto(k: Vector2i, h: Vector3) -> bool:
	var cx := (k.x + 0.5) * CEL
	var cz := (k.y + 0.5) * CEL
	return Vector2(cx - h.x, cz - h.z).length() < RAIO + CEL * 0.71

func _juntar(h: Vector3) -> void:
	var buf := PackedFloat32Array()
	for k in _cache:
		if _perto(k, h):
			buf.append_array(_cache[k])
	var mm := _mmi.multimesh
	mm.instance_count = 0
	if buf.is_empty():
		return
	mm.instance_count = buf.size() / 16
	mm.buffer = buf
	if _cache.size() > CACHE_MAX:
		for k in _cache.keys():
			if not _perto(k, h):
				_cache.erase(k)

# chão de terra em volta: inclinação (m por m) pelo chão de 1,5 m para cada lado
func _incl(x: float, z: float) -> float:
	var gx: float = T.chao_relevo(x + 1.5, z) - T.chao_relevo(x - 1.5, z)
	var gz: float = T.chao_relevo(x, z + 1.5) - T.chao_relevo(x, z - 1.5)
	return Vector2(gx, gz).length() / 3.0

func _livre(x: float, z: float, y: float) -> bool:
	if y < 1.6: # praia, beira do mar e dos lagos
		return false
	if _mascara:
		var i := int((x - _masc_area.x) / _masc_area.z * _mascara.get_width())
		var j := int((z - _masc_area.y) / _masc_area.w * _mascara.get_height())
		if i >= 0 and j >= 0 and i < _mascara.get_width() and j < _mascara.get_height():
			if _mascara.get_pixel(i, j).r > 0.05: # estrada e trilha (com a borda)
				return false
	if T.no_rio(x, z) or not T.no_lago(x, z).is_empty() or T.no_tunel(x, z, 3.0).size() > 0:
		return false
	for b in _cavernas:
		if Vector2(x, z).distance_squared_to(b) < 18.0 * 18.0:
			return false
	if m.vilas_mundo != null and m.vilas_mundo.sem_mato(x, z):
		return false
	if m.base_cla != null and (m.base_cla.sem_mato(x, z) or m.base_cla.na_estrada(x, z)):
		return false
	if m.no_totem(x, z) or m.peso_vila(x, z) > 0.05:
		return false
	if T.altura(x, z) > y + 0.05: # casa, móvel, cais, pedra grande
		return false
	return true

func _sortear(k: Vector2i) -> PackedFloat32Array:
	var buf := PackedFloat32Array()
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(Vector3i(k.x, k.y, 20261208))
	for n in TENTA:
		var x := (k.x + rng.randf()) * CEL
		var z := (k.y + rng.randf()) * CEL
		var sorte := rng.randf()
		var tam := rng.randf()
		var giro := rng.randf() * TAU
		var tom := rng.randf()
		var incl := _incl(x, z)
		# rocha a partir de ~0,6 (a pedra do chão começa ali); na encosta de grama (0,25-0,6) bem poucas
		var chance := 0.0
		if incl > 0.55:
			chance = lerpf(0.4, 0.9, clampf((incl - 0.55) / 0.5, 0.0, 1.0))
		elif incl > 0.25:
			chance = 0.06
		if sorte > chance or incl > 1.8:
			continue
		var y: float = T.chao_relevo(x, z)
		if not _livre(x, z, y):
			continue
		# pedras miúdas na maioria, umas lascas maiores na rocha
		var r := lerpf(0.22, 0.6, tam * tam) if incl < 0.8 or tam < 0.85 else lerpf(0.7, 1.05, (tam - 0.85) / 0.15)
		var alto := r * lerpf(0.45, 0.8, rng.randf())
		# deita na encosta (inclina metade do chão) e enterra o pé no lado de baixo
		var nrm := Vector3(T.chao_relevo(x - 0.8, z) - T.chao_relevo(x + 0.8, z), 1.6, T.chao_relevo(x, z - 0.8) - T.chao_relevo(x, z + 0.8)).normalized()
		var up := Vector3.UP.lerp(nrm, 0.6).normalized()
		var b := Basis(Vector3.UP, giro)
		var eixo := Vector3.UP.cross(up)
		if eixo.length() > 0.001:
			b = Basis(eixo.normalized(), Vector3.UP.angle_to(up)) * b
		b = b.scaled(Vector3(r, alto, r * lerpf(0.7, 1.1, tom)))
		var o := Vector3(x, y - alto * 0.35 - incl * r * 0.35, z)
		buf.append_array([b.x.x, b.y.x, b.z.x, o.x, b.x.y, b.y.y, b.z.y, o.y, b.x.z, b.y.z, b.z.z, o.z])
		var c := lerpf(0.92, 1.22, tom)
		buf.append_array([c, c * lerpf(0.97, 1.0, tom), c * lerpf(0.9, 1.0, 1.0 - tom), 1.0])
	return buf

# seixo de ~1 m (a escala vem de cada pedra): 8 lados, 3 anéis e o topo, um pouco torto; o pé desce abaixo do chão
func _malha() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var lados := 8
	var aneis := [[-0.7, 0.92], [0.15, 1.0], [0.6, 0.78], [0.92, 0.38]] # [altura, raio]
	var anel := func(j: int, i: int) -> Vector3:
		var a := TAU * (i % lados) / lados
		var rr: float = aneis[j][1] * (1.0 + 0.16 * sin(i * 2.7 + j * 1.3) + 0.08 * cos(i * 5.1))
		var h: float = aneis[j][0] + 0.06 * sin(i * 1.9 + j)
		return Vector3(sin(a) * rr, h, cos(a) * rr)
	var topo := Vector3(0.08, 1.0, -0.05)
	for i in lados:
		for j in aneis.size() - 1:
			var a0: Vector3 = anel.call(j, i)
			var a1: Vector3 = anel.call(j, i + 1)
			var b0: Vector3 = anel.call(j + 1, i)
			var b1: Vector3 = anel.call(j + 1, i + 1)
			var u0 := float(i) / lados
			var u1 := float(i + 1) / lados
			for v in [[a0, Vector2(u0, j * 0.33)], [b1, Vector2(u1, (j + 1) * 0.33)], [a1, Vector2(u1, j * 0.33)],
					[a0, Vector2(u0, j * 0.33)], [b0, Vector2(u0, (j + 1) * 0.33)], [b1, Vector2(u1, (j + 1) * 0.33)]]:
				st.set_uv(v[1])
				st.add_vertex(v[0])
		var c0: Vector3 = anel.call(aneis.size() - 1, i)
		var c1: Vector3 = anel.call(aneis.size() - 1, i + 1)
		for v in [[c0, Vector2(float(i) / lados, 1.0)], [topo, Vector2(0.5, 1.2)], [c1, Vector2(float(i + 1) / lados, 1.0)]]:
			st.set_uv(v[1])
			st.add_vertex(v[0])
	st.generate_normals()
	return st.commit()
