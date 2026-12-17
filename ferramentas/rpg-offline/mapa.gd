extends Node3D
# Monta o lugar em que a Yukmei está: a Vila (centro), um dos 6 mundos (mapa aberto) ou um andar de masmorra.
# Sem física: o chão é uma grade de alturas (altura()), as coisas sólidas são círculos (solidos) e, na masmorra,
# o chão andável são retângulos (salas e corredores). Tudo gerado por semente: o mesmo mundo sai sempre igual.
const D = preload("res://dados.gd")
const Est = preload("res://estado.gd")

var tipo := "vila"
var tier := 0
var andar := 1
var tam := 360.0 # lado do mapa (m)
var N := 160 # quadrados por lado
var alt := PackedFloat32Array()
var m_estrada := PackedFloat32Array()
var m_agua := PackedFloat32Array()
var m_praca := PackedFloat32Array()
var nivel_agua := -0.7
var tem_agua := true
var lava := false
var solidos: Array = [] # [Vector2 centro, raio]
var oclusores: Array = [] # masmorra: [nó, Vector2 centro, raio] que somem quando ficam entre a câmera e ela
var caixas: Array = [] # Rect2 andáveis (masmorra)
var pontos := {}
var ninhos: Array = [] # {pos, nv, qtd, raio, chefe?}
var recursos: Array = [] # {tipo, tier, pos, no, vivo, volta, hp}
var estacoes: Array = [] # {id, pos, nome}
var zonas: Array = [] # [t0, t1, nome] ao longo da estrada
var salas: Array = [] # masmorra: {rect, ondas, porta(Rect2 bloqueio), limpa}
var bloqueios: Array = [] # Rect2 que não deixam passar (portas fechadas)
var minimapa: ImageTexture
var minimapa_img: Image
var foto_cima: Texture2D = null # foto de cima do lugar inteiro (Mapa e minimapa), tirada uma vez por visita
var _tirando_foto := false
var rng := RandomNumberGenerator.new()
var ruido := FastNoiseLite.new()
var ruido2 := FastNoiseLite.new()
var estrada_pts: Array = [] # pontos da estrada principal (Vector2)
var _cenas := {}
var _tex := {}
var t_ruido: NoiseTexture2D
var dados_mundo: Dictionary

const ZONAS_NOMES := [
	["Prados Tranquilos", "Colinas do Moinho", "Bosque Antigo", "Ruínas do Rei Cogumelo"],
	["Orla da Mata", "Clareira dos Ecos", "Coração da Floresta", "Ninho da Rainha"],
	["Dunas Vermelhas", "Cânion Seco", "Oásis Perdido", "Trono de Areia"],
	["Encosta Branca", "Vale Congelado", "Lago de Cristal", "Pico Glacial"],
	["Campos de Cinza", "Rios de Lava", "Caldeira", "Covil do Dragão"],
	["Véu Estelar", "Ilhas Flutuantes", "Jardim do Vazio", "Trono do Abismo"],
]

func _init() -> void:
	t_ruido = NoiseTexture2D.new()
	t_ruido.width = 256
	t_ruido.height = 256
	t_ruido.seamless = true
	var n := FastNoiseLite.new()
	n.frequency = 0.02
	n.fractal_octaves = 4
	t_ruido.noise = n
	t_ruido.generate_mipmaps = true

# ================= comum =================
func cena(caminho: String) -> PackedScene:
	if not _cenas.has(caminho):
		_cenas[caminho] = load(caminho)
	return _cenas[caminho]

func tex(caminho: String) -> Texture2D:
	if not _tex.has(caminho):
		_tex[caminho] = load(caminho)
	return _tex[caminho]

func por(caminho: String, pos: Vector3, giro := 0.0, escala := 1.0, pai: Node = null) -> Node3D:
	var n: Node3D = cena(caminho).instantiate()
	(pai if pai else self).add_child(n)
	n.position = pos
	n.rotation.y = giro
	n.scale = Vector3.ONE * escala
	return n

func idx(i: int, j: int) -> int:
	return j * (N + 1) + i

func passo() -> float:
	return tam / N

func altura(x: float, z: float) -> float:
	var p := passo()
	var fx := clampf((x + tam * 0.5) / p, 0.0, N - 0.001)
	var fz := clampf((z + tam * 0.5) / p, 0.0, N - 0.001)
	var i := int(fx)
	var j := int(fz)
	var tx := fx - i
	var tz := fz - j
	var a := alt[idx(i, j)]
	var b := alt[idx(i + 1, j)]
	var c := alt[idx(i, j + 1)]
	var d := alt[idx(i + 1, j + 1)]
	var h: float = lerp(lerp(a, b, tx), lerp(c, d, tx), tz)
	return h

func mascara(arr: PackedFloat32Array, x: float, z: float) -> float:
	var p := passo()
	var i := clampi(int(round((x + tam * 0.5) / p)), 0, N)
	var j := clampi(int(round((z + tam * 0.5) / p)), 0, N)
	return arr[idx(i, j)]

func na_agua(pos: Vector3) -> bool:
	if tipo == "livre":
		return chao(pos) < nivel_agua - 0.15
	return tem_agua and altura(pos.x, pos.z) < nivel_agua - 0.15

# água funda (rio, lago, lava): só passa pela ponte
func funda(pos: Vector3) -> bool:
	if tipo == "livre":
		return chao(pos) < nivel_agua - 0.9
	if not tem_agua or tipo != "mundo":
		return false
	if altura_ponte(Vector2(pos.x, pos.z)) > -100.0:
		return false
	return altura(pos.x, pos.z) < nivel_agua - 0.75

func chao(pos: Vector3) -> float:
	if tipo == "masmorra":
		return 0.0
	if tipo == "livre":
		return _chao_livre(pos)
	var hp := altura_ponte(Vector2(pos.x, pos.z))
	if hp > -100.0:
		return max(altura(pos.x, pos.z), hp)
	return altura(pos.x, pos.z)

# altura do tabuleiro da ponte em q (ou -999 fora de ponte)
func altura_ponte(q: Vector2) -> float:
	for b in pontos.get("pontes", []):
		var l: Vector2 = q - b.a
		var s: float = l.dot(b.dir)
		if s < -1.0 or s > b.L + 1.0:
			continue
		if abs(l.dot(Vector2(-b.dir.y, b.dir.x))) > 2.0:
			continue
		var t := clampf(s / b.L, 0.0, 1.0)
		return lerp(float(b.ha), float(b.hb), t) + float(b.arco) * sin(PI * t) + 0.06
	return -999.0

# empurra para fora do que é sólido e mantém dentro do mapa
func limitar(p: Vector3, raio := 0.35, alt := 1.12, mascara := 1) -> Vector3:
	if tipo == "livre":
		return _limitar_livre(p, raio, alt, mascara)
	var q := Vector2(p.x, p.z)
	if tipo == "masmorra":
		var dentro := false
		for r in caixas:
			if (r as Rect2).grow(-raio).has_point(q):
				dentro = true
				break
		if not dentro:
			# volta para o ponto mais perto dentro de alguma caixa
			var melhor := q
			var md := INF
			for r in caixas:
				var rr: Rect2 = (r as Rect2).grow(-raio)
				var c := Vector2(clampf(q.x, rr.position.x, rr.end.x), clampf(q.y, rr.position.y, rr.end.y))
				var d := c.distance_squared_to(q)
				if d < md:
					md = d
					melhor = c
			q = melhor
		for r in bloqueios:
			var rr: Rect2 = (r as Rect2).grow(raio)
			if rr.has_point(q):
				# sai pelo lado mais perto
				var dl := q.x - rr.position.x
				var dr := rr.end.x - q.x
				var dt := q.y - rr.position.y
				var db := rr.end.y - q.y
				var m: float = min(min(dl, dr), min(dt, db))
				if m == dl: q.x = rr.position.x
				elif m == dr: q.x = rr.end.x
				elif m == dt: q.y = rr.position.y
				else: q.y = rr.end.y
	else:
		var lim := tam * 0.5 - 12.0
		q.x = clampf(q.x, -lim, lim)
		q.y = clampf(q.y, -lim, lim)
		# paredão das montanhas: não sobe onde é íngreme demais
		var borda := tam * 0.5 - 26.0
		if q.length() > borda and tipo == "mundo":
			q = q.normalized() * borda
	for so in _perto(q):
		var d: Vector2 = q - so[0]
		var rr: float = so[1] + raio
		if d.length_squared() < rr * rr:
			q = so[0] + (d.normalized() if d.length() > 0.001 else Vector2(1, 0)) * rr
	return Vector3(q.x, p.y, q.y)

# grade de colisão: cada quadrado de 8 m guarda só os sólidos que o tocam
const CELA := 8.0
var _grade := {}
var _grade_n := -1
var _vazio: Array = []

func _perto(q: Vector2) -> Array:
	if _grade_n != solidos.size():
		if _grade_n > solidos.size() or _grade_n < 0:
			_grade.clear()
			_grade_n = 0
		for i in range(_grade_n, solidos.size()):
			var so: Array = solidos[i]
			var c: Vector2 = so[0]
			var r: float = float(so[1]) + 2.5
			for gx in range(floori((c.x - r) / CELA), floori((c.x + r) / CELA) + 1):
				for gz in range(floori((c.y - r) / CELA), floori((c.y + r) / CELA) + 1):
					var k := Vector2i(gx, gz)
					if not _grade.has(k):
						_grade[k] = []
					_grade[k].append(so)
		_grade_n = solidos.size()
	return _grade.get(Vector2i(floori(q.x / CELA), floori(q.y / CELA)), _vazio)

func livre(q: Vector2, r: float) -> bool:
	if r > 2.5:
		for so in solidos:
			if q.distance_to(so[0]) < so[1] + r:
				return false
		return true
	for so in _perto(q):
		if q.distance_to(so[0]) < so[1] + r:
			return false
	return true

# ================= ambiente (céu, sol, névoa) =================
func ambiente(m: Dictionary, escuro := false) -> void:
	var ceu := ProceduralSkyMaterial.new()
	ceu.sky_top_color = m.ceu_topo
	ceu.sky_horizon_color = m.ceu_horiz
	ceu.ground_horizon_color = m.ceu_horiz.darkened(0.2)
	ceu.ground_bottom_color = m.ceu_topo.darkened(0.6)
	ceu.sun_angle_max = 25.0
	ceu.sky_curve = 0.12
	# nuvens: ruído gerado uma vez (sem imagem nova), no céu inteiro
	ceu.sky_cover = _tex_nuvens()
	ceu.sky_cover_modulate = Color(1, 1, 1, 0.85)
	var sky := Sky.new()
	sky.sky_material = ceu
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY if not escuro else Environment.BG_COLOR
	env.background_color = Color(0.02, 0.02, 0.03)
	if not escuro:
		env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY if not escuro else Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.5, 0.45, 0.42) if escuro else Color(0.85, 0.82, 0.78)
	env.ambient_light_energy = 0.42 if escuro else 0.45
	env.ambient_light_sky_contribution = 0.55
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.0 if escuro else (0.72 if float(m.get("neve", 0.0)) > 0.0 else 0.85)
	var g := Est.graficos()
	env.glow_enabled = g >= 2
	env.glow_intensity = 0.35
	env.glow_bloom = 0.08
	env.glow_hdr_threshold = 0.9
	env.fog_enabled = true
	env.fog_light_color = m.nevoa if not escuro else Color(0.05, 0.04, 0.05)
	env.fog_density = 0.0035 if not escuro else 0.03
	env.fog_sky_affect = 0.35
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.15
	env.adjustment_contrast = 1.05
	var we := WorldEnvironment.new()
	we.environment = env
	env_atual = env
	add_child(we)
	var sol := DirectionalLight3D.new()
	if not escuro:
		_ceu = ceu
		_env = env
		_sol = sol
		_base = {"topo": m.ceu_topo, "horiz": m.ceu_horiz, "sol": m.sol, "nevoa": m.nevoa, "expo": env.tonemap_exposure}
	sol.rotation_degrees = Vector3(-50, -40, 0)
	sol.light_energy = 0.35 if escuro else 1.0
	sol.light_color = m.sol
	sol.shadow_enabled = true
	sol.shadow_blur = 1.2
	sol.directional_shadow_max_distance = [22.0, 32.0, 45.0][g]
	sol.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS if g >= 2 else DirectionalLight3D.SHADOW_ORTHOGONAL
	add_child(sol)
	if not escuro:
		var contra := DirectionalLight3D.new()
		contra.rotation_degrees = Vector3(-25, 140, 0)
		contra.light_energy = 0.2
		contra.light_color = m.ceu_horiz
		add_child(contra)

# ================= dia e noite =================
# k: 0..1 do ciclo (0 = manhã). Dia longo, pôr do sol, noite azulada (sempre dá para ver) e amanhecer.
var _ceu: ProceduralSkyMaterial
var env_atual: Environment = null
var _env: Environment
var _sol: DirectionalLight3D
var _base := {}
var noite := 0.0 # 0 dia .. 1 noite cheia
var sangue := 0.0 # 0..1: lua de sangue (céu e névoa avermelhados à noite)
const _SANGUE := {"topo": Color(0.12, 0.02, 0.04), "horiz": Color(0.42, 0.07, 0.06), "sol": Color(0.9, 0.45, 0.45), "nevoa": Color(0.22, 0.05, 0.06)}
var chuva := 0.0 # 0 seco .. 1 chuva forte (céu fechado, mais névoa, sol fraco)
var relampago := 0.0 # clarão que some rápido
var mat_chao: ShaderMaterial
var mat_agua: ShaderMaterial = null
var mats_janela: Array = []
var _vento_chuva := 0.0
var tremular: Array = [] # [luz, energia, fase]: luzes de fogo que tremem
var _trem_t := 0.0

# fogo de verdade não é luz parada: as tochas tremem um pouco (barato: poucas luzes)
var pas_moinho: Array = [] # [pás, velocidade]
func _process(dt: float) -> void:
	for pm in pas_moinho:
		if is_instance_valid(pm[0]):
			(pm[0] as Node3D).rotate_object_local(Vector3.UP, float(pm[1]) * dt * (1.0 + chuva * 1.5))
	if tremular.is_empty():
		return
	_trem_t += dt
	for tr in tremular:
		var l = tr[0]
		if is_instance_valid(l):
			var ph: float = tr[2] + _trem_t
			l.light_energy = float(tr[1]) * (0.86 + 0.08 * sin(ph * 9.1) + 0.06 * sin(ph * 23.7 + 1.3))
var mats_cristal: Array = [] # cristal da fonte: brilha azul à noite
var molha := true # só a chuva molha o chão
var neblina := 0.0
var cor_tempo := Color(0.42, 0.45, 0.5) # cor do céu/névoa no tempo do mundo (chuva, areia, cinzas...)
const _CREP := {"topo": Color(0.28, 0.3, 0.55), "horiz": Color(1.0, 0.55, 0.32), "sol": Color(1.0, 0.62, 0.38), "nevoa": Color(0.85, 0.58, 0.45)}
const _NOITE := {"topo": Color(0.03, 0.05, 0.14), "horiz": Color(0.13, 0.17, 0.32), "sol": Color(0.55, 0.66, 1.0), "nevoa": Color(0.1, 0.13, 0.26)}
var caverna_escuro := 0.0 # 0 fora, 1 no fundo da caverna (Terras Livres)
func hora(k: float) -> void:
	if _sol == null or _base.is_empty():
		return
	var cr := 0.0 # quanto de crepúsculo
	var nt := 0.0 # quanto de noite
	if k < 0.5:
		pass
	elif k < 0.6:
		cr = smoothstep(0.5, 0.6, k)
	elif k < 0.68:
		cr = 1.0 - smoothstep(0.6, 0.68, k)
		nt = smoothstep(0.6, 0.68, k)
	elif k < 0.88:
		nt = 1.0
	elif k < 0.94:
		nt = 1.0 - smoothstep(0.88, 0.94, k)
		cr = smoothstep(0.88, 0.94, k) * 0.7
	else:
		cr = (1.0 - smoothstep(0.94, 1.0, k)) * 0.7
	noite = nt
	var f := func(chave: String) -> Color:
		var c: Color = _base[chave]
		c = c.lerp(_CREP[chave], cr * 0.85)
		c = c.lerp(_NOITE[chave], nt * 0.85)
		return c.lerp(_SANGUE[chave], nt * sangue * (0.35 if chave == "sol" else 0.65))
	var cinza := cor_tempo
	_ceu.sky_cover_modulate = Color(1, 1, 1).lerp(Color(0.3, 0.33, 0.45), nt).lerp(cinza * 0.9, chuva * 0.7)
	_ceu.sky_cover_modulate.a = lerpf(0.85, 0.5, nt) + chuva * 0.15
	_ceu.sky_top_color = f.call("topo").lerp(cinza * 0.8, chuva * 0.75)
	_ceu.sky_horizon_color = f.call("horiz").lerp(cinza, chuva * 0.7)
	_ceu.ground_horizon_color = _ceu.sky_horizon_color.darkened(0.2)
	_ceu.ground_bottom_color = _ceu.sky_top_color.darkened(0.6)
	_sol.light_color = f.call("sol")
	_sol.light_energy = (lerpf(lerpf(1.0, 0.9, cr), 0.3, nt) * lerpf(1.0, 0.45, chuva) + relampago * 2.5) * (1.0 - 0.85 * caverna_escuro)
	_sol.rotation_degrees.x = lerpf(lerpf(-50.0, -27.0, cr), -42.0, nt)
	_env.fog_light_color = f.call("nevoa").lerp(cinza, chuva * 0.6)
	_env.fog_density = 0.0035 * lerpf(1.0, 3.0, chuva)
	# neblina da madrugada: assenta nos vales dos campos e florestas e some com o sol
	var nb := 0.0
	if tipo != "masmorra" and tier in [0, 1, 5]:
		if k > 0.86:
			nb = smoothstep(0.86, 0.95, k)
		elif k < 0.12:
			nb = 1.0 - smoothstep(0.03, 0.12, k)
	neblina = nb
	_env.fog_height = nivel_agua + 2.6
	_env.fog_height_density = nb * 0.055
	_env.fog_density += nb * 0.003
	if nb > 0.0:
		_env.fog_light_color = _env.fog_light_color.lerp(Color(0.78, 0.8, 0.86) * lerpf(0.55, 1.0, 1.0 - nt), nb * 0.6)
	if mat_chao:
		mat_chao.set_shader_parameter("molhado", chuva if molha else 0.0)
		mat_chao.set_shader_parameter("nuvens", 0.0 if tipo == "masmorra" or _tirando_foto else (1.0 - nt) * (1.0 - cr * 0.5) * (1.0 - chuva * 0.8))
	if mat_agua:
		mat_agua.set_shader_parameter("chuva", chuva if molha else 0.0)
	# na chuva o vento sopra mais forte nas folhas
	if absf(chuva - _vento_chuva) > 0.02:
		_vento_chuva = chuva
		for kv in _vento_mats:
			if _vento_mats[kv]:
				_vento_mats[kv].set_shader_parameter("forca", float(kv[1]) * (1.0 + chuva * 1.6))
	for mj in mats_janela:
		var bm := mj as BaseMaterial3D
		var acesa := clampf(nt + cr * 0.4, 0.0, 1.0)
		bm.emission_enabled = acesa > 0.01
		bm.emission = Color(1.0, 0.55, 0.2)
		bm.emission_energy_multiplier = acesa * 1.6
	for mc in mats_cristal:
		var bc := mc as BaseMaterial3D
		bc.emission_enabled = true
		bc.emission = Color(0.45, 0.8, 1.0)
		bc.emission_energy_multiplier = 0.15 + nt * 1.4
	_env.ambient_light_sky_contribution = lerpf(0.55, 0.25, nt)
	if tipo == "livre": # dentro da caverna escurece (a lanterna dela e as tochas é que clareiam)
		_env.ambient_light_energy = 0.45 * (1.0 - 0.72 * caverna_escuro)
	_env.ambient_light_color = Color(0.85, 0.82, 0.78).lerp(Color(0.45, 0.52, 0.8), nt).lerp(Color(0.55, 0.32, 0.36), nt * sangue * 0.6)
	_env.tonemap_exposure = float(_base.expo) * lerpf(1.0, 0.95, nt)

# ================= malha do chão =================
func _malha_chao(cores: Dictionary) -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var p := passo()
	var meio := tam * 0.5
	for j in N + 1:
		for i in N + 1:
			var k := idx(i, j)
			var x := -meio + i * p
			var z := -meio + j * p
			var hl := alt[idx(max(i - 1, 0), j)]
			var hr := alt[idx(min(i + 1, N), j)]
			var hd := alt[idx(i, max(j - 1, 0))]
			var hu := alt[idx(i, min(j + 1, N))]
			var nrm := Vector3(hl - hr, 2.0 * p, hd - hu).normalized()
			var agua := 0.0
			if tem_agua:
				agua = clampf((nivel_agua + 0.6 - alt[k]) / 1.2, 0.0, 1.0)
			st.set_color(Color(m_estrada[k], agua, 0.0, 1.0 - m_praca[k]))
			st.set_normal(nrm)
			st.set_uv(Vector2(x, z) * 0.1)
			st.add_vertex(Vector3(x, alt[k], z))
	for j in N:
		for i in N:
			var a := idx(i, j)
			var b := idx(i + 1, j)
			var c := idx(i, j + 1)
			var d := idx(i + 1, j + 1)
			st.add_index(a); st.add_index(b); st.add_index(c)
			st.add_index(b); st.add_index(d); st.add_index(c)
	st.generate_tangents()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	var mat := ShaderMaterial.new()
	mat.shader = load("res://terreno.gdshader")
	mat.set_shader_parameter("t_chao", tex("res://texturas/forrest_ground_01_diff_1k.jpg"))
	mat.set_shader_parameter("t_chao_n", tex("res://texturas/forrest_ground_01_nor_gl_1k.jpg"))
	mat.set_shader_parameter("t_pedra", tex("res://texturas/rocky_terrain_02_diff_1k.jpg"))
	mat.set_shader_parameter("t_trilha", tex("res://texturas/stony_dirt_path_diff_1k.jpg"))
	mat.set_shader_parameter("t_trilha_n", tex("res://texturas/stony_dirt_path_nor_gl_1k.jpg"))
	mat.set_shader_parameter("t_calcada", tex("res://texturas/cobblestone_floor_01_diff_1k.jpg"))
	mat.set_shader_parameter("t_ruido", t_ruido)
	mat.set_shader_parameter("c_grama", cores.grama)
	mat.set_shader_parameter("c_terra", cores.terra)
	mat.set_shader_parameter("c_pedra", cores.pedra)
	mat.set_shader_parameter("neve", cores.get("neve", 0.0))
	mat.set_shader_parameter("brilho_lava", 1.0 if lava else 0.0)
	mat_chao = mat
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	if tem_agua:
		var ag := MeshInstance3D.new()
		var pm := PlaneMesh.new()
		pm.size = Vector2(tam, tam)
		pm.subdivide_width = 1
		pm.subdivide_depth = 1
		ag.mesh = pm
		ag.position.y = nivel_agua
		var am := ShaderMaterial.new()
		am.shader = load("res://agua.gdshader")
		am.set_shader_parameter("cor", cores.get("agua", Color(0.18, 0.42, 0.55)))
		am.set_shader_parameter("t_ruido", t_ruido)
		am.set_shader_parameter("lava", 1.0 if lava else 0.0)
		# fundo: quanto de água tem em cada ponto (da grade de alturas) → espuma na margem, raso claro, fundo escuro
		var res := N + 1
		var img_f := Image.create(res, res, false, Image.FORMAT_L8)
		for j in res:
			for i in res:
				img_f.set_pixel(i, j, Color(clampf((nivel_agua - alt[idx(i, j)]) / 4.0, 0.0, 1.0), 0, 0))
		am.set_shader_parameter("t_fundo", ImageTexture.create_from_image(img_f))
		am.set_shader_parameter("meio", tam * 0.5)
		am.set_shader_parameter("passo_g", passo())
		am.set_shader_parameter("res_g", float(res))
		ag.material_override = am
		mat_agua = am
		ag.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(ag)

# carimba um círculo suave numa máscara
func _carimbo(arr: PackedFloat32Array, c: Vector2, r: float, v := 1.0) -> void:
	var p := passo()
	var meio := tam * 0.5
	var i0 := clampi(int((c.x - r + meio) / p), 0, N)
	var i1 := clampi(int((c.x + r + meio) / p) + 1, 0, N)
	var j0 := clampi(int((c.y - r + meio) / p), 0, N)
	var j1 := clampi(int((c.y + r + meio) / p) + 1, 0, N)
	for j in range(j0, j1 + 1):
		for i in range(i0, i1 + 1):
			var d := Vector2(-meio + i * p, -meio + j * p).distance_to(c)
			if d < r:
				var w := v * smoothstep(r, r * 0.45, d)
				var k := idx(i, j)
				arr[k] = max(arr[k], w)

func _curva(ctrl: Array, passo_m := 2.0) -> Array:
	# Catmull-Rom pelos pontos de controle
	var out := []
	for s in ctrl.size() - 1:
		var p0: Vector2 = ctrl[max(s - 1, 0)]
		var p1: Vector2 = ctrl[s]
		var p2: Vector2 = ctrl[s + 1]
		var p3: Vector2 = ctrl[min(s + 2, ctrl.size() - 1)]
		var n := int(max(2.0, p1.distance_to(p2) / passo_m))
		for k in n:
			var t := float(k) / n
			var t2 := t * t
			var t3 := t2 * t
			out.append(0.5 * ((2.0 * p1) + (-p0 + p2) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3))
	out.append(ctrl[-1])
	return out

func _estrada(pts: Array, largura: float) -> void:
	for q in pts:
		_carimbo(m_estrada, q, largura)

# ================= decoração em massa (MultiMesh por pedaços) =================
var _mm_lista := {} # caminho -> {pedaço -> [Transform3D]}
const PEDACO := 64.0

func _malhas_de(caminho: String) -> Array:
	var n: Node = cena(caminho).instantiate()
	var r := []
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var t: Transform3D = Transform3D.IDENTITY
		var x: Node = mi
		while x != n and x is Node3D:
			t = (x as Node3D).transform * t
			x = x.get_parent()
		r.append([mi.mesh, t])
	n.free()
	return r

const ESCALA_MODELO := {"Flower_3_Group": 0.32, "Flower_4_Group": 0.32, "Grass_Common_Tall": 0.6, "Mushroom_Common": 0.5,
	"Plant_1": 0.55, "Fern_1": 0.7, "Grass_Wispy_Short": 0.8, "Bush_Common_Flowers": 0.8, "Bush_Common": 0.8,
	# pacote low poly (n2/): vem pequeno
	"PalmTree_1": 2.3, "PalmTree_2": 2.6, "PalmTree_3": 2.3, "PineTree_Snow_1": 3.0, "PineTree_Snow_2": 2.6, "PineTree_Snow_3": 2.7,
	"CommonTree_Snow_1": 2.8, "CommonTree_Snow_2": 2.5, "BirchTree_1": 2.4, "BirchTree_2": 2.3, "BirchTree_3": 2.3, "BirchTree_Autumn_1": 2.4,
	"BirchTree_Dead_1": 2.6, "Willow_1": 2.8, "Willow_2": 2.6, "Willow_Dead_1": 2.6, "Willow_Dead_2": 2.6, "CommonTree_Dead_1": 2.8,
	"CommonTree_Dead_2": 2.4, "PineTree_Autumn_1": 2.8, "Cactus_1": 1.8, "Cactus_2": 1.8, "Cactus_3": 1.9, "Cactus_4": 2.2, "Cactus_5": 2.2,
	"CactusFlowers_2": 1.6, "CactusFlowers_3": 1.6, "TreeStump": 1.3, "TreeStump_Moss": 1.3, "WoodLog": 1.5, "WoodLog_Moss": 1.5,
	"Rock_1": 2.2, "Rock_2": 2.2, "Rock_3": 2.2, "Rock_Moss_1": 2.0, "Rock_Moss_2": 2.0, "Rock_Moss_3": 2.0,
	"Rock_Snow_1": 2.2, "Rock_Snow_2": 2.2, "Rock_Snow_3": 2.2, "Bush_Snow_1": 1.0, "BushBerries_1": 0.9, "Lilypad": 1.2}

static func nat(nome: String) -> String:
	if nome.begins_with("n2/"):
		return "res://modelos/natureza2/%s.fbx" % nome.substr(3)
	return "res://modelos/natureza/%s.gltf" % nome

func espalhar(caminho: String, t: Transform3D) -> void:
	var e: float = ESCALA_MODELO.get(caminho.get_file().get_basename(), 1.0)
	if e != 1.0:
		t.basis = t.basis.scaled(Vector3.ONE * e)
	if not _mm_lista.has(caminho):
		_mm_lista[caminho] = {}
	var ch := Vector2i(int(floor(t.origin.x / PEDACO)), int(floor(t.origin.z / PEDACO)))
	if not _mm_lista[caminho].has(ch):
		_mm_lista[caminho][ch] = []
	_mm_lista[caminho][ch].append(t)

func _fechar_espalhados(alcance := {}) -> void:
	for caminho in _mm_lista:
		var malhas := _malhas_de(caminho)
		var g := Est.graficos()
		var vis: float = float(alcance.get(caminho, 110.0)) * [0.6, 0.8, 1.0][g]
		var sombra: bool = vis > 60.0 and g > 0
		# modelo pesado: perto usa a malha cheia, longe a versão simplificada (LOD da importação)
		var perto: float = [0.0, 24.0, 50.0][g]
		# modelo pesado: pedaços menores (a câmera e a sombra descartam melhor o que não aparece)
		var pesado := false
		for par in malhas:
			if _malha_baixa(par[0]) != par[0]:
				pesado = true
		var grupos: Array = []
		for ch in _mm_lista[caminho]:
			var lista0: Array = _mm_lista[caminho][ch]
			if not pesado:
				grupos.append(lista0)
				continue
			var sub := {}
			for tr in lista0:
				var k := Vector2i(int(floor(tr.origin.x / 24.0)), int(floor(tr.origin.z / 24.0)))
				if not sub.has(k):
					sub[k] = []
				sub[k].append(tr)
			grupos.append_array(sub.values())
		var miudo := false
		for par in malhas:
			if (par[0] as Mesh).get_aabb().get_longest_axis_size() < 2.5:
				miudo = true
		for lista in grupos:
			for par in malhas:
				var baixa: Mesh = _malha_baixa(par[0])
				# [malha, de, até, sombra]: a sombra perto sai da malha simplificada (quase igual e bem mais leve)
				var faixas := [[par[0], 0.0, vis, 1]]
				if baixa != par[0]:
					var minima: Mesh = _malha_baixa(par[0], 0.12)
					var meio: float = perto + 26.0
					if perto > 0.0:
						faixas = [[par[0], 0.0, perto, 0], [baixa, 0.0, perto, 2], [baixa, perto, meio, 0], [minima, meio, vis, 0]]
					else:
						faixas = [[baixa, 0.0, 30.0, 1], [minima, 30.0, vis, 0]]
				for fx in faixas:
					var mm := MultiMesh.new()
					mm.transform_format = MultiMesh.TRANSFORM_3D
					mm.mesh = fx[0]
					# miúdo e longe: metade basta (a névoa e a distância escondem)
					var usar: Array = lista
					# árvore longe que não simplificou bem (ainda pesada): uma sim, uma não (a névoa disfarça)
					var tris_fx := 0
					for sf in (fx[0] as Mesh).get_surface_count():
						tris_fx += (fx[0] as Mesh).surface_get_array_index_len(sf) / 3
					var ralear: bool = fx[1] > perto and fx[1] > 0.0 and tris_fx > 600
					if (fx[1] > 0.0 and miudo) or ralear:
						usar = []
						for k in lista.size():
							if k % 2 == 0:
								usar.append(lista[k])
					if usar.is_empty():
						continue
					mm.instance_count = usar.size()
					for k in usar.size():
						mm.set_instance_transform(k, usar[k] * par[1])
					# perto da câmera o tronco e a copa somem em pontilhado (não tampam a Yukmei)
					var tam_real: float = (fx[0] as Mesh).get_aabb().get_longest_axis_size() * (par[1] as Transform3D).basis.get_scale().x * (usar[0] as Transform3D).basis.get_scale().x
					if fx[1] == 0.0 and tam_real > 2.2 and int(fx[3]) != 2:
						mm.mesh = _esmaecer(fx[0])
					# folhas e capim balançam no vento (Médio e Alto)
					if Est.graficos() > 0:
						mm.mesh = _com_vento(mm.mesh, 3.0 if miudo else 1.0)
					var mmi := MultiMeshInstance3D.new()
					mmi.set_meta("nome", caminho.get_file().get_basename())
					mmi.multimesh = mm
					mmi.visibility_range_begin = fx[1]
					mmi.visibility_range_end = fx[2]
					mmi.visibility_range_end_margin = 8.0 if fx[2] >= vis else 0.0
					mmi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
					# foto de cima do Mapa: uma faixa só (a do meio, simplificada e sem ralear) e nada de capim miúdo
					var fx_foto: Array = faixas[2] if faixas.size() == 4 else faixas[-1]
					if miudo or fx != fx_foto:
						mmi.set_meta("foto_fora", true)
					mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
					if sombra and fx[3] == 1:
						mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
					elif sombra and fx[3] == 2:
						mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
					add_child(mmi)
	_mm_lista.clear()

# ===== vento nas folhas =====
# Pega o shader que o Godot gera para o material da folha, enfia um balanço no vertex() e copia os parâmetros:
# fica igual ao original (textura, recorte, sombra), só que mexendo. Galho e tronco ficam parados.
const FOLHA := ["Leaves", "Leaf", "Grass", "Flowers", "Green", "Folha", "Foliage", "Bush"]
static var _vento_mats := {}

# capim abre caminho: a posição da Yukmei vai para os materiais de capim (poucos) a cada quadro
static func heroi_no_capim(p: Vector3) -> void:
	for k in _vento_mats:
		var sm = _vento_mats[k]
		if sm and float(k[1]) > 2.0:
			sm.set_shader_parameter("heroi", p)
var _vento_malhas := {}
func _com_vento(me: Mesh, forca: float) -> Mesh:
	var chave := [me, forca]
	if _vento_malhas.has(chave):
		return _vento_malhas[chave]
	var r: Mesh = me
	if me is ArrayMesh:
		var mudou := false
		var nova: ArrayMesh = me.duplicate()
		for sf in nova.get_surface_count():
			var mt: Material = nova.surface_get_material(sf)
			if mt is BaseMaterial3D and _eh_folha(String(mt.resource_name)):
				var mv := _mat_vento(mt as BaseMaterial3D, forca)
				if mv:
					nova.surface_set_material(sf, mv)
					mudou = true
		if mudou:
			r = nova
	_vento_malhas[chave] = r
	return r

static func _eh_folha(n: String) -> bool:
	for f in FOLHA:
		if n.contains(f):
			return true
	return false

static func _mat_vento(mt: BaseMaterial3D, forca: float) -> Material:
	var chave := [mt, forca]
	if _vento_mats.has(chave):
		return _vento_mats[chave]
	var sm := ShaderMaterial.new()
	sm.shader = load("res://folha_vento.gdshader")
	sm.set_shader_parameter("tex", mt.albedo_texture)
	sm.set_shader_parameter("usa_tex", mt.albedo_texture != null)
	sm.set_shader_parameter("cor", mt.albedo_color)
	sm.set_shader_parameter("usa_vcor", mt.vertex_color_use_as_albedo)
	sm.set_shader_parameter("usa_recorte", mt.transparency == BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR)
	sm.set_shader_parameter("recorte", mt.alpha_scissor_threshold)
	sm.set_shader_parameter("forca", forca)
	sm.set_shader_parameter("empurra", 1.0 if forca > 2.0 else 0.0)
	sm.set_shader_parameter("esmaecer", mt.distance_fade_mode != BaseMaterial3D.DISTANCE_FADE_DISABLED)
	sm.set_shader_parameter("esm_min", mt.distance_fade_min_distance)
	sm.set_shader_parameter("esm_max", mt.distance_fade_max_distance)
	_vento_mats[chave] = sm
	return sm

var _esmaecidas := {}
func _esmaecer(me: Mesh) -> Mesh:
	if _esmaecidas.has(me):
		return _esmaecidas[me]
	var r: Mesh = me
	if me is ArrayMesh:
		r = me.duplicate()
		for sf in r.get_surface_count():
			var mt: Material = r.surface_get_material(sf)
			if mt is BaseMaterial3D:
				var c: BaseMaterial3D = mt.duplicate()
				c.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_DITHER
				c.distance_fade_min_distance = 1.2
				c.distance_fade_max_distance = 3.6
				r.surface_set_material(sf, c)
	_esmaecidas[me] = r
	return r

# versão simplificada de uma malha pesada, montada com o LOD que o Godot gerou na importação
var _baixas := {}
func _malha_baixa(me: Mesh, frac := 0.35) -> Mesh:
	var chave := [me, frac]
	if _baixas.has(chave):
		return _baixas[chave]
	var r: Mesh = me
	var total := 0
	for sf in me.get_surface_count():
		total += me.surface_get_array_index_len(sf) / 3
	if total > 700 and me is ArrayMesh:
		var nova := ArrayMesh.new()
		for sf in me.get_surface_count():
			var d: Dictionary = RenderingServer.mesh_get_surface(me.get_rid(), sf)
			var arr: Array = me.surface_get_arrays(sf)
			var cheio: int = int(d.get("index_count", 0))
			var escolhido := PackedByteArray()
			for l in d.get("lods", []):
				var bytes: PackedByteArray = l.index_data
				escolhido = bytes
				var n := bytes.size() / (2 if int(d.vertex_count) <= 65535 else 4)
				if n <= cheio * frac:
					break
			if escolhido.size() > 0 and arr[Mesh.ARRAY_INDEX] != null:
				var largura := 2 if int(d.vertex_count) <= 65535 else 4
				var idx := PackedInt32Array()
				idx.resize(escolhido.size() / largura)
				for i in idx.size():
					idx[i] = escolhido.decode_u16(i * 2) if largura == 2 else escolhido.decode_u32(i * 4)
				arr[Mesh.ARRAY_INDEX] = idx
			nova.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
			nova.surface_set_material(sf, me.surface_get_material(sf))
		r = nova
	_baixas[chave] = r
	return r

func _tr(pos: Vector3, giro: float, esc: float) -> Transform3D:
	return Transform3D(Basis(Vector3.UP, giro).scaled(Vector3.ONE * esc), pos)

# ================= objetos especiais =================
func portal(pos: Vector3, cor: Color, giro := 0.0) -> Node3D:
	var raiz := Node3D.new()
	add_child(raiz)
	raiz.position = pos
	raiz.rotation.y = giro
	var pedra := StandardMaterial3D.new()
	pedra.albedo_texture = tex("res://texturas/stacked_stone_wall_diff_1k.jpg")
	pedra.normal_enabled = true
	pedra.normal_texture = tex("res://texturas/stacked_stone_wall_nor_gl_1k.jpg")
	pedra.uv1_scale = Vector3(2, 2, 2)
	var arco := MeshInstance3D.new()
	var tor := TorusMesh.new()
	tor.inner_radius = 1.55
	tor.outer_radius = 2.05
	tor.rings = 32
	tor.ring_segments = 10
	arco.mesh = tor
	arco.rotation.x = PI * 0.5
	arco.position.y = 2.2
	arco.material_override = pedra
	raiz.add_child(arco)
	var base := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	cil.top_radius = 2.6
	cil.bottom_radius = 2.9
	cil.height = 0.5
	base.mesh = cil
	base.position.y = 0.1
	base.material_override = pedra
	raiz.add_child(base)
	var veu := MeshInstance3D.new()
	var q := QuadMesh.new()
	q.size = Vector2(3.2, 3.2)
	veu.mesh = q
	veu.position.y = 2.2
	var vm := ShaderMaterial.new()
	vm.shader = load("res://portal.gdshader")
	vm.set_shader_parameter("cor", cor)
	veu.material_override = vm
	veu.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	raiz.add_child(veu)
	var luz := OmniLight3D.new()
	luz.light_color = cor
	luz.light_energy = 1.6
	luz.omni_range = 7.0
	luz.position.y = 2.2
	raiz.add_child(luz)
	for k in 2:
		var lado := -1.0 if k == 0 else 1.0
		var pil := MeshInstance3D.new()
		var bx := BoxMesh.new()
		bx.size = Vector3(0.7, 4.6, 0.7)
		pil.mesh = bx
		pil.position = Vector3(lado * 2.3, 2.3, 0)
		pil.material_override = pedra
		raiz.add_child(pil)
		solidos.append([Vector2(pos.x, pos.z) + Vector2(lado * 2.3, 0).rotated(-giro), 0.55])
	return raiz

func fogueira(pos: Vector3) -> void:
	var f := por("res://modelos/props/Torch_Metal.gltf", pos, 0.0, 1.4)
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.6, 0.3)
	luz.light_energy = 1.2
	luz.omni_range = 8.0
	luz.position = Vector3(0, 1.8, 0)
	f.add_child(luz)
	tremular.append([luz, 1.2, randf() * 10.0])
	var fogo := _chama()
	fogo.position = Vector3(0, 1.55, 0)
	f.add_child(fogo)

func _chama() -> GPUParticles3D:
	var pt := GPUParticles3D.new()
	pt.amount = 16
	pt.lifetime = 0.7
	var pm := ParticleProcessMaterial.new()
	pm.direction = Vector3(0, 1, 0)
	pm.spread = 12.0
	pm.initial_velocity_min = 0.35
	pm.initial_velocity_max = 0.8
	pm.gravity = Vector3(0, 0.6, 0)
	pm.scale_min = 0.6
	pm.scale_max = 1.1
	pm.angle_min = -180.0
	pm.angle_max = 180.0
	pm.angular_velocity_min = -60.0
	pm.angular_velocity_max = 60.0
	var cs := Curve.new()
	cs.add_point(Vector2(0, 0.6))
	cs.add_point(Vector2(0.3, 1.0))
	cs.add_point(Vector2(1, 0.2))
	var ct := CurveTexture.new()
	ct.curve = cs
	pm.scale_curve = ct
	var g := Gradient.new()
	g.set_color(0, Color(1, 0.85, 0.45, 1))
	g.set_color(1, Color(0.9, 0.15, 0.03, 0))
	g.add_point(0.4, Color(1, 0.5, 0.12, 0.9))
	var gt := GradientTexture1D.new()
	gt.gradient = g
	pm.color_ramp = gt
	pt.process_material = pm
	var q := QuadMesh.new()
	# chama com textura de fogo de verdade (Kenney Particle Pack, CC0), girando
	q.size = Vector2(0.42, 0.42)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.vertex_color_use_as_albedo = true
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.billboard_keep_scale = true
	m.albedo_texture = load("res://texturas/fx/flame_01.png")
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	q.material = m
	pt.draw_pass_1 = q
	return pt

static var _nuv: NoiseTexture2D
static func _tex_nuvens() -> Texture2D:
	if _nuv:
		return _nuv
	var nz := FastNoiseLite.new()
	nz.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	nz.frequency = 0.006
	nz.fractal_octaves = 5
	nz.fractal_gain = 0.55
	nz.seed = 7
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 0))
	g.set_color(1, Color(1, 1, 1, 1))
	g.set_offset(0, 0.52)
	g.set_offset(1, 0.82)
	_nuv = NoiseTexture2D.new()
	_nuv.width = 1024
	_nuv.height = 512
	_nuv.seamless = true
	_nuv.noise = nz
	_nuv.color_ramp = g
	return _nuv

static var _bol: Texture2D
static func _bolinha() -> Texture2D:
	if _bol:
		return _bol
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 1))
	g.set_color(1, Color(1, 1, 1, 0))
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.fill = GradientTexture2D.FILL_RADIAL
	gt.fill_from = Vector2(0.5, 0.5)
	gt.fill_to = Vector2(0.5, 0.0)
	gt.width = 64
	gt.height = 64
	_bol = gt
	return _bol

func estacao(id: String, nome: String, pos: Vector3) -> void:
	estacoes.append({"id": id, "nome": nome, "pos": pos})

# ================= moradores da vila (Quaternius CC0) =================
const Npc = preload("res://npc.gd")
var moradores: Array = []
func _moradores() -> void:
	var lista := [
		["Brunilda, a ferreira", "Superhero_Female_FullBody", "Female_Peasant", ["Hair_Buns", "Eyebrows_Female"], Color(0.42, 0.26, 0.16),
			Vector3(15.1, 0, -6), -PI * 0.5, "martelar", [],
			["Traga minério da mata que eu derreto em barras na hora!", "Aprimorar até +10 é tranquilo. Depois disso... reze.",
			"Peça Rara ganha um segundo engaste. Lendária, um terceiro. Gemas valem ouro!", "Sem Pedra Rúnica não dá para reforjar, viu?"]],
		["Otávio, o mercador", "Superhero_Male_FullBody", "Male_Peasant", ["Hair_Beard", "Hair_Buzzed", "Eyebrows_Regular"], Color(0.3, 0.2, 0.12),
			Vector3(-14.7, 0, -6), PI * 0.5, "idle", [],
			["Poções fresquinhas! E compro tudo o que você trouxer.", "Tenho filhotes de raptor, uma graça! Mordem, mas são uma graça.",
			"Peixe do cais vende bem. Dourado então, nem se fala!", "Chave de masmorra eu tenho, mas a da Bancada sai mais barata."]],
		["Selene, a alquimista", "Superhero_Female_FullBody", "Female_Ranger", ["Hair_Long", "Eyebrows_Female"], Color(0.92, 0.78, 0.5),
			Vector3(15.4, 0, 8.7), atan2(-1.4, -0.7), "magia", [],
			["Ervas viram poção no meu caldeirão. Elixir do Saber dobra o que você aprende!", "À noite os monstros rendem mais experiência. E são mais bonitos.",
			"Dizem que um bicho dourado aparece nos campos. Se vir, corra atrás!"]],
		["Tomás, guarda do portal", "Superhero_Male_FullBody", "Male_Ranger", ["Hair_SimpleParted", "Eyebrows_Regular"], Color(0.12, 0.1, 0.08),
			Vector3(3.4, 0, -32.5), 0.0, "guarda", [],
			["O portal leva a seis mundos. Cada um mais perigoso que o outro.", "Hordas aparecem de repente nos campos. Fique de olho no mapa.",
			"Um chefe guarda cada mundo. Vença e o caminho se abre."]],
		["Marta", "Superhero_Female_FullBody", "Female_Peasant", ["Hair_Long", "Eyebrows_Female"], Color(0.18, 0.12, 0.1),
			Vector3(7, 0, 4), 0.0, "", [Vector3(7, 0, 4), Vector3(0, 0, 8.5), Vector3(-7, 0, 4), Vector3(-7, 0, -4), Vector3(0, 0, -8.5), Vector3(7, 0, -4)],
			["Que dia bonito na vila!", "Você é a Yukmei? Ouvi falar de você!", "Meu marido foi pescar no cais e até agora nada...",
			"O Abismo Etéreo não tem fundo, sabia? Dizem que ninguém chegou ao fim."]],
	]
	for c in lista:
		_por_morador(c)

func _por_morador(c: Array) -> void:
		var n = Npc.new()
		add_child(n)
		n.montar(c[1], c[2], c[3], c[4])
		var p: Vector3 = c[5]
		n.position = Vector3(p.x, altura(p.x, p.z), p.z)
		n.pontos = c[8]
		n.falas = c[9]
		n.por_nome(c[0])
		if c[7] != "":
			n.no_posto(c[6], c[7])
			solidos.append([Vector2(p.x, p.z), 0.4])
		moradores.append(n)

# placa com nome flutuando
func placa(texto: String, pos: Vector3, cor := Color(1, 0.9, 0.6)) -> Label3D:
	var l := Label3D.new()
	l.text = texto
	l.font_size = 64
	l.pixel_size = 0.006
	l.outline_size = 14
	l.modulate = cor
	l.outline_modulate = Color(0.1, 0.07, 0.04, 0.9)
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = false
	l.position = pos
	l.visibility_range_end = 30.0
	add_child(l)
	return l

# ================= recursos (minério, árvore, erva) =================
func _cor_minerio(t: int) -> Color:
	return D.ITENS["minerio_" + D.MINERIOS[t]].cor

func recurso(tipo_r: String, t: int, pos: Vector3) -> void:
	var no: Node3D
	if tipo_r == "mineracao":
		no = Node3D.new()
		add_child(no)
		no.position = pos
		var r := por("res://modelos/natureza/Rock_Medium_%d.gltf" % (1 + rng.randi() % 3), Vector3.ZERO, rng.randf() * TAU, 0.75, no)
		var cor := _cor_minerio(t)
		# veios coloridos: pedrinhas brilhantes em cima da rocha
		var mat := StandardMaterial3D.new()
		mat.albedo_color = cor
		mat.metallic = 0.7
		mat.roughness = 0.25
		mat.emission_enabled = true
		mat.emission = cor
		mat.emission_energy_multiplier = 0.35
		for k in 6:
			var c := MeshInstance3D.new()
			var sm := SphereMesh.new()
			sm.radius = rng.randf_range(0.12, 0.22)
			sm.height = sm.radius * 1.6
			sm.radial_segments = 6
			sm.rings = 3
			c.mesh = sm
			c.material_override = mat
			var a := rng.randf() * TAU
			c.position = Vector3(cos(a) * 0.75, rng.randf_range(0.5, 1.2), sin(a) * 0.75)
			c.rotation = Vector3(rng.randf(), rng.randf(), rng.randf())
			no.add_child(c)
		solidos.append([Vector2(pos.x, pos.z), 1.0])
	elif tipo_r == "corte":
		var arv: String = dados_mundo.get("corte", dados_mundo.arvores[0]) if dados_mundo.has("arvores") else "CommonTree_1"
		no = por(nat(arv), pos, rng.randf() * TAU, rng.randf_range(0.9, 1.2) * float(ESCALA_MODELO.get(arv.get_file(), 1.0)))
		solidos.append([Vector2(pos.x, pos.z), 0.6])
	else:
		no = Node3D.new()
		add_child(no)
		no.position = pos
		por("res://modelos/natureza/Flower_3_Group.gltf", Vector3.ZERO, rng.randf() * TAU, 0.45, no)
		var cor: Color = D.ITENS[D.ERVAS[t]].cor
		var luz := OmniLight3D.new()
		luz.light_color = cor
		luz.light_energy = 0.6
		luz.omni_range = 2.5
		luz.position.y = 0.6
		luz.distance_fade_enabled = true
		luz.distance_fade_begin = 35.0
		no.add_child(luz)
	recursos.append({"tipo": tipo_r, "tier": t, "pos": pos, "no": no, "vivo": true, "volta": 0.0, "hp": 3})

# ================= VILA =================
func montar_vila() -> void:
	chamines = []
	tipo = "vila"
	tam = 140.0
	N = 70
	dados_mundo = D.MUNDOS[0]
	rng.seed = 777
	ruido.seed = 9
	ruido.frequency = 0.02
	tem_agua = true
	nivel_agua = -1.2
	_grades()
	# praça redonda, ruas em cruz, riacho no leste com ponte
	_carimbo(m_praca, Vector2.ZERO, 26.0)
	for q in _curva([Vector2(0, 0), Vector2(0, 60)]):
		_carimbo(m_praca, q, 4.5)
	for q in _curva([Vector2(0, 0), Vector2(0, -44)]):
		_carimbo(m_praca, q, 4.5)
	for q in _curva([Vector2(0, 0), Vector2(-55, 0)]):
		_carimbo(m_praca, q, 4.0)
	for q in _curva([Vector2(0, 0), Vector2(55, 0)]):
		_carimbo(m_praca, q, 4.0)
	var rio := _curva([Vector2(48, -80), Vector2(44, -20), Vector2(50, 20), Vector2(42, 80)])
	for q in rio:
		_carimbo(m_agua, q, 5.5)
	for j in N + 1:
		for i in N + 1:
			var x := -tam * 0.5 + i * passo()
			var z := -tam * 0.5 + j * passo()
			var k := idx(i, j)
			var r := Vector2(x, z).length()
			var h := ruido.get_noise_2d(x, z) * 2.2
			h *= 1.0 - m_praca[k]
			h += max(0.0, r - 52.0) * 0.35 # colinas em volta
			h = lerp(h, -2.2, m_agua[k])
			alt[k] = h
	ambiente(D.MUNDOS[0])
	_malha_chao(D.MUNDOS[0])
	pontos["pontes"] = []
	_ponte(Vector2(39, 0), Vector2(55, 0))
	var vilas: Node = cena("res://modelos/vila/vilas.glb").instantiate()
	add_child(vilas)
	vilas.visible = false
	# vidros das janelas: acendem à noite (luz de vela lá dentro)
	mats_janela = []
	mats_cristal = []
	for mi in vilas.find_children("*", "MeshInstance3D", true, false):
		var ms: Mesh = (mi as MeshInstance3D).mesh
		if ms == null:
			continue
		for sf in ms.get_surface_count():
			var mt = ms.surface_get_material(sf)
			if mt is BaseMaterial3D and not mats_janela.has(mt) and (String(mt.resource_name).contains("WindowGlass") or String(mt.resource_name).begins_with("Vidro")):
				mats_janela.append(mt)
			elif mt is BaseMaterial3D and String(mt.resource_name).begins_with("Cristal") and not mats_cristal.has(mt):
				mats_cristal.append(mt)
	# centro: fonte
	_predio(vilas, "aurora_fonte", Vector3(0, 0, 0), 0.0, 3.2)
	_jatos_fonte(Vector3(0, altura(0, 0) - 0.05, 0))
	# estações em volta da praça
	_predio(vilas, "forja", Vector3(18, 0, -8), -PI * 0.5, 4.0)
	por("res://modelos/props/Anvil.gltf", Vector3(13.5, altura(13.5, -6), -6), 0.4, 1.3)
	estacao("forja", "Forja", Vector3(13.5, 0, -6))
	placa("Forja", Vector3(13.5, 2.8, -6))
	_predio(vilas, "loja_venda", Vector3(-18, 0, -8), PI * 0.5, 4.0)
	por("res://modelos/props/Stall_Empty.gltf", Vector3(-13, altura(-13, -6), -6), PI * 0.5, 1.1)
	estacao("loja", "Loja", Vector3(-13, 0, -6))
	placa("Loja", Vector3(-13, 3.4, -6))
	por("res://modelos/props/Workbench.gltf", Vector3(-14, altura(-14, 8), 8), PI * 0.5, 1.2)
	estacao("bancada", "Bancada", Vector3(-14, 0, 8))
	placa("Bancada", Vector3(-14, 2.4, 8))
	solidos.append([Vector2(-14, 8), 0.9])
	por("res://modelos/props/Cauldron.gltf", Vector3(14, altura(14, 8), 8), 0.0, 1.4)
	estacao("alquimia", "Alquimia", Vector3(14, 0, 8))
	placa("Alquimia", Vector3(14, 2.4, 8))
	solidos.append([Vector2(14, 8), 0.8])
	fogueira(Vector3(16, altura(16, 10.5), 10.5))
	por("res://modelos/props/Chest_Wood.gltf", Vector3(-5, altura(-5, 12), 12), PI, 1.5)
	estacao("bau", "Baú", Vector3(-5, 0, 12))
	placa("Baú", Vector3(-5, 1.8, 12))
	solidos.append([Vector2(-5, 12), 0.7])
	por("res://modelos/props/Dummy.gltf" if ResourceLoader.exists("res://modelos/props/Dummy.gltf") else "res://modelos/props/WeaponStand.gltf", Vector3(6, altura(6, 13), 13), PI, 1.2)
	# portal dos mundos ao norte, das masmorras ao sul
	var pn := Vector3(0, altura(0, -36), -36)
	portal(pn, Color(0.45, 0.75, 1.0))
	estacao("portal", "Portal dos Mundos", pn)
	placa("Portal dos Mundos", pn + Vector3(0, 5.2, 0), Color(0.6, 0.85, 1.0))
	var pm := Vector3(0, altura(0, 40), 40)
	portal(pm, Color(1.0, 0.45, 0.25), PI)
	estacao("masmorra", "Portal das Masmorras", pm)
	placa("Portal das Masmorras", pm + Vector3(0, 5.2, 0), Color(1.0, 0.7, 0.5))
	pontos["entrada"] = Vector3(0, 0, 6)
	_roda_fortuna(Vector3(-8.0, 0, -14.0))
	_moradores()
	# casas e prédios em volta (anel)
	var predios := ["aurora_casa", "aurora_sobrado", "aurora_pousada", "aurora_sobrado2", "aurora_templo", "aurora_casa",
		"aurora_torre", "aurora_sobrado", "casa_6x6", "pedra_6x6", "aurora_casa", "sobrado_6x6", "aurora_paco", "comercio"]
	var k := 0
	for a in range(0, 360, 26):
		var ang := deg_to_rad(a + 8)
		var r := 34.0 + (k % 2) * 3.0
		var pos := Vector3(sin(ang) * r, 0, cos(ang) * r)
		# deixa as ruas livres
		if abs(pos.x) < 8.0 or abs(pos.z) < 8.0 or pos.x > 36.0:
			continue
		_predio(vilas, predios[k % predios.size()], pos, ang + PI, 5.5)
		k += 1
	# lampiões pela praça
	for a in range(0, 360, 45):
		var ang := deg_to_rad(a + 22)
		var pos := Vector3(sin(ang) * 22.0, 0, cos(ang) * 22.0)
		_lampiao(vilas, pos)
	_bandeirolas()
	_vida_na_vila()
	_quadro(Vector3(8, 0, -14))
	_horta()
	# árvores e enfeites fora
	for n in 220:
		var q := Vector2(rng.randf_range(-66, 66), rng.randf_range(-66, 66))
		if q.length() < 46.0 or mascara(m_agua, q.x, q.y) > 0.1 or mascara(m_praca, q.x, q.y) > 0.1 or HORTA_RET.grow(3.0).has_point(q) or PASTO_RET.grow(3.0).has_point(q):
			continue
		var arv: String = ["CommonTree_1", "CommonTree_3", "CommonTree_5", "Pine_1"][n % 4]
		espalhar("res://modelos/natureza/%s.gltf" % arv, _tr(Vector3(q.x, altura(q.x, q.y) - 0.1, q.y), rng.randf() * TAU, rng.randf_range(0.9, 1.4)))
	for n in 700:
		var q := Vector2(rng.randf_range(-68, 68), rng.randf_range(-68, 68))
		if mascara(m_praca, q.x, q.y) > 0.05 or mascara(m_agua, q.x, q.y) > 0.3 or HORTA_RET.has_point(q):
			continue
		var e: String = ["Grass_Common_Tall", "Flower_3_Group", "Grass_Wispy_Short", "Bush_Common_Flowers"][n % 4]
		espalhar("res://modelos/natureza/%s.gltf" % e, _tr(Vector3(q.x, altura(q.x, q.y), q.y), rng.randf() * TAU, rng.randf_range(0.6, 1.0)))
	_fechar_espalhados({"res://modelos/natureza/Grass_Common_Tall.gltf": 40.0, "res://modelos/natureza/Flower_3_Group.gltf": 40.0,
		"res://modelos/natureza/Grass_Wispy_Short.gltf": 40.0, "res://modelos/natureza/Bush_Common_Flowers.gltf": 50.0})
	vilas.queue_free()
	_otimizar(85.0)
	_gerar_minimapa()

# ================= horta da vila: 6 canteiros de ervas que crescem no tempo real =================
const HORTA_C := Vector2(-42, 13)
# Roda da Fortuna: roda de madeira com fatias coloridas que gira devagar
var roda_3d: Node3D
func _roda_fortuna(p: Vector3) -> void:
	p.y = altura(p.x, p.z)
	var base := Node3D.new()
	add_child(base)
	base.position = p
	base.rotation.y = PI * 0.5 + 0.5
	base.scale = Vector3.ONE * 0.75
	var madeira := StandardMaterial3D.new()
	madeira.albedo_color = Color(0.42, 0.27, 0.15)
	madeira.roughness = 0.85
	for lado in [-0.45, 0.45]:
		var poste := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(0.18, 2.6, 0.18)
		poste.mesh = bm
		poste.material_override = madeira
		poste.position = Vector3(lado, 1.3, 0)
		base.add_child(poste)
	var pe := MeshInstance3D.new()
	var pm := BoxMesh.new()
	pm.size = Vector3(1.4, 0.2, 1.2)
	pe.mesh = pm
	pe.material_override = madeira
	pe.position.y = 0.1
	base.add_child(pe)
	roda_3d = Node3D.new()
	roda_3d.position = Vector3(0, 2.4, 0)
	base.add_child(roda_3d)
	var n: int = Est.RODA.size()
	for i in n:
		var fatia := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.0
		cm.bottom_radius = 0.62
		cm.height = 1.25
		cm.radial_segments = 3
		cm.rings = 1
		fatia.mesh = cm
		var mt := StandardMaterial3D.new()
		mt.albedo_color = Est.RODA[i][1]
		mt.roughness = 0.5
		mt.metallic = 0.2
		fatia.material_override = mt
		var giro := Node3D.new()
		giro.rotation.x = TAU * i / n
		roda_3d.add_child(giro)
		giro.add_child(fatia)
		fatia.position = Vector3(0, 0.62, 0)
		fatia.rotation.z = PI
		fatia.scale = Vector3(0.12, 1.0, 1.0)
	var aro := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 1.22
	tm.outer_radius = 1.36
	aro.mesh = tm
	var ouro := StandardMaterial3D.new()
	ouro.albedo_color = Color(0.86, 0.68, 0.3)
	ouro.metallic = 0.8
	ouro.roughness = 0.3
	aro.material_override = ouro
	aro.rotation.z = PI * 0.5
	roda_3d.add_child(aro)
	var eixo := MeshInstance3D.new()
	var em := CylinderMesh.new()
	em.top_radius = 0.16
	em.bottom_radius = 0.16
	em.height = 1.0
	eixo.mesh = em
	eixo.material_override = ouro
	eixo.rotation.z = PI * 0.5
	roda_3d.add_child(eixo)
	var tw := roda_3d.create_tween().set_loops()
	tw.tween_property(roda_3d, "rotation:x", TAU, 18.0).from(0.0)
	solidos.append([Vector2(p.x, p.z), 0.8])
	estacao("roda", "Roda da Fortuna", p)
	placa("Roda da Fortuna", p + Vector3(0, 3.5, 0), Color(1.0, 0.8, 0.45))

const PASTO_C := Vector2(-40, -36)
const PASTO_RET := Rect2(-48, -44, 16, 16)
const HORTA_RET := Rect2(-48.5, 8.5, 13.0, 9.0)
const HORTA_N := 6
var horta_slots: Array = []
var horta_placa: Label3D
const HORTA_MODELO := {"erva_vida": "Plant_1", "erva_mana": "Fern_1", "flor_deserto": "Flower_3_Group", "lirio_gelo": "Flower_3_Group",
	"flor_cinza": "Mushroom_Common", "flor_astral": "Bush_Common_Flowers"}
func _horta() -> void:
	var raiz := Node3D.new()
	add_child(raiz)
	var terra := StandardMaterial3D.new()
	terra.albedo_color = Color(0.27, 0.18, 0.11)
	terra.roughness = 1.0
	var borda := StandardMaterial3D.new()
	borda.albedo_color = Color(0.45, 0.31, 0.18)
	borda.roughness = 0.9
	horta_slots.clear()
	for i in HORTA_N:
		var c := HORTA_C + Vector2((i % 3 - 1) * 3.4, (i / 3 - 0.5) * 3.0)
		var y := altura(c.x, c.y)
		var cant := Node3D.new()
		raiz.add_child(cant)
		cant.position = Vector3(c.x, y, c.y)
		# moldura de tábuas e terra fofa
		var caixa := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(2.8, 0.3, 2.2)
		caixa.mesh = bm
		caixa.material_override = borda
		caixa.position.y = 0.05
		cant.add_child(caixa)
		var solo := MeshInstance3D.new()
		var sm := BoxMesh.new()
		sm.size = Vector3(2.5, 0.06, 1.9)
		solo.mesh = sm
		solo.material_override = terra
		solo.position.y = 0.21
		cant.add_child(solo)
		# sulcos
		for k in 3:
			var sulco := MeshInstance3D.new()
			var sb := BoxMesh.new()
			sb.size = Vector3(2.4, 0.05, 0.22)
			sulco.mesh = sb
			sulco.material_override = terra
			sulco.position = Vector3(0, 0.25, (k - 1) * 0.6)
			cant.add_child(sulco)
		var vaga := Node3D.new()
		vaga.position.y = 0.24
		cant.add_child(vaga)
		horta_slots.append(vaga)
	# cerquinha
	var cerca := "res://modelos/aldeia/Prop_WoodenFence_Single.gltf"
	if ResourceLoader.exists(cerca):
		for k in 5:
			var x := HORTA_RET.position.x + 1.3 + k * 2.6
			por(cerca, Vector3(x, altura(x, HORTA_RET.position.y), HORTA_RET.position.y), 0.0, 0.8)
			por(cerca, Vector3(x, altura(x, HORTA_RET.end.y), HORTA_RET.end.y), 0.0, 0.8)
	estacao("horta", "Horta", Vector3(HORTA_C.x, 0, HORTA_C.y + 3.6))
	horta_placa = placa("Horta", Vector3(HORTA_C.x, altura(HORTA_C.x, HORTA_C.y) + 2.6, HORTA_C.y))
	horta_atualizar()

# redesenha as plantas conforme o tempo (chamado de tempos em tempos pela vila)
func horta_atualizar() -> void:
	if horta_slots.is_empty():
		return
	var agora := Time.get_unix_time_from_system()
	var prontas := 0
	for i in HORTA_N:
		var vaga: Node3D = horta_slots[i]
		var d: Dictionary = Est.horta_canteiro(i)
		var chave := ""
		var fr := 0.0
		if not d.is_empty():
			fr = clampf((agora - float(d.ini)) / float(d.dur), 0.0, 1.0)
			chave = "%s_%d" % [d.erva, int(fr * 4.0)]
			if fr >= 1.0:
				prontas += 1
		if vaga.get_meta("chave", "") == chave:
			continue
		vaga.set_meta("chave", chave)
		for c in vaga.get_children():
			c.queue_free()
		if chave == "":
			continue
		var modelo := "res://modelos/natureza/%s.gltf" % HORTA_MODELO.get(d.erva, "Plant_1")
		var esc := lerpf(0.2, 0.75, fr) * (0.55 if d.erva in ["flor_cinza"] else 1.0)
		for k in 6:
			var p := Vector3((k % 3 - 1) * 0.75, 0, (k / 3 - 0.5) * 0.9)
			var n := por(modelo, p, k * 1.7, esc, vaga)
			if d.erva == "lirio_gelo":
				_tingir(n, Color(0.7, 0.85, 1.2))
			elif d.erva == "flor_astral":
				_tingir(n, Color(1.0, 0.75, 1.3))
	if horta_placa:
		horta_placa.text = "Horta" if prontas == 0 else "Horta · %d pronta%s!" % [prontas, "s" if prontas > 1 else ""]
		horta_placa.modulate = Color(1, 0.9, 0.6) if prontas == 0 else Color(0.6, 1.0, 0.5)

func _tingir(n: Node, cor: Color) -> void:
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var me: Mesh = mi.mesh
		if me == null:
			continue
		for sf in me.get_surface_count():
			var mt := mi.get_active_material(sf) as BaseMaterial3D
			if mt:
				var cp: BaseMaterial3D = mt.duplicate()
				cp.albedo_color = cp.albedo_color * cor
				mi.set_surface_override_material(sf, cp)

# quadro de caçadas: dois postes, tábua e papéis pregados
func _quadro(pos: Vector3) -> void:
	var raiz := Node3D.new()
	add_child(raiz)
	raiz.position = Vector3(pos.x, altura(pos.x, pos.z), pos.z)
	raiz.rotation.y = -PI * 0.5
	var madeira := StandardMaterial3D.new()
	madeira.albedo_color = Color(0.42, 0.28, 0.16)
	madeira.roughness = 0.85
	for lado in [-1.0, 1.0]:
		var poste := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(0.18, 2.4, 0.18)
		poste.mesh = bm
		poste.material_override = madeira
		poste.position = Vector3(lado * 1.1, 1.2, 0)
		raiz.add_child(poste)
	var tabua := MeshInstance3D.new()
	var bt := BoxMesh.new()
	bt.size = Vector3(2.5, 1.3, 0.1)
	tabua.mesh = bt
	tabua.material_override = madeira
	tabua.position = Vector3(0, 1.6, 0)
	raiz.add_child(tabua)
	var telhado := MeshInstance3D.new()
	var bt2 := BoxMesh.new()
	bt2.size = Vector3(2.9, 0.12, 0.6)
	telhado.mesh = bt2
	telhado.material_override = madeira
	telhado.position = Vector3(0, 2.45, 0.05)
	telhado.rotation.x = 0.25
	raiz.add_child(telhado)
	var papel := StandardMaterial3D.new()
	papel.albedo_color = Color(0.93, 0.88, 0.74)
	for k in 3:
		var f := MeshInstance3D.new()
		var q := QuadMesh.new()
		q.size = Vector2(0.55, 0.7)
		f.mesh = q
		f.material_override = papel
		f.position = Vector3(-0.75 + k * 0.75, 1.6 + (0.08 if k == 1 else -0.04), 0.06)
		f.rotation.z = [0.06, -0.04, 0.08][k]
		raiz.add_child(f)
	estacao("cacadas", "Quadro de Caçadas", Vector3(pos.x, 0, pos.z))
	placa("Caçadas", Vector3(pos.x, 3.2, pos.z))
	solidos.append([Vector2(pos.x, pos.z), 1.0])

# a vila com cara de lugar vivo: bancos na fonte, feira, carroça, horta, campo de treino e bichos soltos
func _vida_na_vila() -> void:
	var P := "res://modelos/props/"
	var A := "res://modelos/aldeia/"
	# bancos em volta da fonte
	for k in 4:
		var ang := k * PI * 0.5 + PI * 0.25
		var q := Vector2(sin(ang), cos(ang)) * 8.5
		por(P + "Bench.gltf", Vector3(q.x, altura(q.x, q.y), q.y), ang + PI, 1.2)
		solidos.append([q, 0.8])
	# feira: barracas com caixotes e barris (lado oeste, entre a loja e a bancada)
	var feira := [Vector2(-22, 3), Vector2(-24, 14), Vector2(-21, -17)]
	for i in feira.size():
		var q: Vector2 = feira[i]
		por(P + ("Stall_Cart_Empty.gltf" if i % 2 == 1 else "Stall_Empty.gltf"), Vector3(q.x, altura(q.x, q.y), q.y), PI * 0.5, 1.1)
		por(P + "Crate_Wooden.gltf", Vector3(q.x + 1.2, altura(q.x + 1.2, q.y + 2.0), q.y + 2.0), 0.3, 1.0)
		por(P + "Barrel.gltf", Vector3(q.x - 0.8, altura(q.x - 0.8, q.y - 2.2), q.y - 2.2), 0.0, 1.0)
		solidos.append([q, 1.6])
	# carroça e caixotes na rua leste
	por(A + "Prop_Wagon.gltf", Vector3(24, altura(24, 5), 5), 0.2, 1.3)
	solidos.append([Vector2(24, 5), 2.2])
	por(A + "Prop_Crate.gltf", Vector3(26.5, altura(26.5, 8), 8), 0.5, 1.0)
	por(A + "Prop_Crate.gltf", Vector3(26.8, altura(26.8, 9.2), 9.2), 1.1, 0.8)
	# horta cercada (sudoeste) com ervas brilhando
	var horta := Vector2(-26, 26)
	for k in 4:
		var lado := Vector2(1, 0).rotated(k * PI * 0.5)
		for j in 3:
			var q: Vector2 = horta + lado * 5.0 + lado.rotated(PI * 0.5) * (j - 1) * 2.05
			por(A + "Prop_WoodenFence_Single.gltf", Vector3(q.x, altura(q.x, q.y), q.y), -atan2(lado.rotated(PI * 0.5).y, lado.rotated(PI * 0.5).x), 1.0)
			solidos.append([q, 0.7])
	for k in 14:
		var q := horta + Vector2(rng.randf_range(-3.5, 3.5), rng.randf_range(-3.5, 3.5))
		por("res://modelos/natureza/Flower_3_Group.gltf", Vector3(q.x, altura(q.x, q.y), q.y), rng.randf() * TAU, 0.4)
	# campo de treino ao lado do boneco
	for k in 2:
		por(P + "Dummy.gltf", Vector3(9 + k * 3.0, altura(9 + k * 3.0, 15), 15), PI, 1.2)
	por(P + "WeaponStand.gltf", Vector3(13.5, altura(13.5, 16), 16), PI, 1.2)
	# estandartes na rua do portal dos mundos
	for k in 3:
		for lado in [-1.0, 1.0]:
			var z := -14.0 - k * 7.0
			por(P + "Banner_1.gltf", Vector3(lado * 4.2, altura(lado * 4.2, z), z), PI * 0.5 * lado, 1.2)
	# canteiros de flores na praça
	for a in range(0, 360, 45):
		var ang := deg_to_rad(a)
		var q := Vector2(sin(ang), cos(ang)) * 25.5
		if abs(q.x) < 6.0 or abs(q.y) < 6.0:
			continue
		por("res://modelos/natureza/Bush_Common_Flowers.gltf", Vector3(q.x, altura(q.x, q.y), q.y), ang, 0.9)
	# pasto cercado com vaca, ovelhas, porco e lhama (Quaternius, CC0)
	var pasto := PASTO_C
	for k in 4:
		var lado := Vector2(1, 0).rotated(k * PI * 0.5)
		for j in 4:
			if k == 0 and j == 1:
				continue # porteira aberta
			var q: Vector2 = pasto + lado * 7.0 + lado.rotated(PI * 0.5) * (j - 1.5) * 3.4
			por(A + "Prop_WoodenFence_Single.gltf", Vector3(q.x, altura(q.x, q.y), q.y), -atan2(lado.rotated(PI * 0.5).y, lado.rotated(PI * 0.5).x), 1.6)
			solidos.append([q, 0.7])
	por(P + "Barrel.gltf", Vector3(pasto.x - 5.5, altura(pasto.x - 5.5, pasto.y - 5.5), pasto.y - 5.5), 0.0, 1.0)
	for n in 10:
		var q := pasto + Vector2(rng.randf_range(-6, 6), rng.randf_range(-6, 6))
		por("res://modelos/natureza/Grass_Common_Tall.gltf", Vector3(q.x, altura(q.x, q.y), q.y), rng.randf() * TAU, 0.8)
	for bi in [["Cow", 0.27], ["Sheep", 0.22], ["Sheep", 0.22], ["Pig", 0.22], ["Llama", 0.26]]:
		var q := pasto + Vector2(rng.randf_range(-4, 4), rng.randf_range(-4, 4))
		var an := Animal.new()
		add_child(an)
		an.montar(cena("res://modelos/animais/%s.fbx" % bi[0]), float(bi[1]), Vector3(q.x, altura(q.x, q.y), q.y), self, bi[0] == "Cow")
	# bichos soltos (galinhas e um cachorro)
	for i in 6:
		var mod := "blob_chicken" if i < 5 else "blob_dog"
		var q := Vector2(rng.randf_range(-30, -18), rng.randf_range(18, 32)) if i < 4 else Vector2(rng.randf_range(10, 20), rng.randf_range(-20, -14))
		var b := Bicho.new()
		add_child(b)
		b.montar(cena("res://modelos/monstros/%s.gltf" % mod), Vector3(q.x, altura(q.x, q.y), q.y), self)

# animal do pasto: fica pastando, vira de lado e às vezes anda (a vaca) ou dá um pulinho (os outros)
class Animal extends Node3D:
	var mapa
	var casa: Vector3
	var alvo: Vector3
	var anim: AnimationPlayer
	var espera := 0.0
	var anda := false
	var seguir: Node3D = null # bicho amigo: vai atrás da Yukmei (Terras Livres)
	var corre := false
	func montar(c: PackedScene, esc: float, pos: Vector3, m, pode_andar: bool) -> void:
		mapa = m
		casa = pos
		position = pos
		alvo = pos
		anda = pode_andar
		rotation.y = randf() * TAU
		var corpo: Node3D = c.instantiate()
		add_child(corpo)
		corpo.scale = Vector3.ONE * esc
		var l := corpo.find_children("*", "AnimationPlayer", true, false)
		if l.size() > 0:
			anim = l[0]
			for n in ["Armature|Idle", "Armature|WalkSlow"]:
				if anim.has_animation(n):
					anim.get_animation(n).loop_mode = Animation.LOOP_LINEAR
			anim.play("Armature|Idle")
			anim.seek(randf() * 2.0)
		espera = randf_range(2.0, 6.0)
	func _seguir() -> void:
		if seguir == null or not is_instance_valid(seguir):
			corre = false
			return
		var dd := Vector3(seguir.position.x - position.x, 0, seguir.position.z - position.z)
		if dd.length() > 24.0: # ficou para trás (pulo, ponte, buraco): aparece perto dela
			position = seguir.position - dd.normalized() * 2.0
			position.y = mapa.chao(position)
			dd = Vector3(seguir.position.x - position.x, 0, seguir.position.z - position.z)
		if dd.length() > 2.8:
			alvo = seguir.position - dd.normalized() * 1.8
			casa = alvo
			corre = true
		elif corre:
			alvo = position
			casa = position
			corre = false
	func _process(dt: float) -> void:
		if anim:
			anim.active = visible
		_seguir()
		var d := Vector3(alvo.x - position.x, 0, alvo.z - position.z)
		if d.length() < 0.25:
			espera -= dt
			if anim and anim.current_animation not in ["Armature|Idle", "Armature|Jump"]:
				anim.play("Armature|Idle", 0.3)
			elif anim and anim.current_animation == "Armature|Jump" and not anim.is_playing():
				anim.play("Armature|Idle", 0.2)
			if espera <= 0.0:
				espera = randf_range(4.0, 10.0)
				alvo = casa + Vector3(randf_range(-3.5, 3.5), 0, randf_range(-3.5, 3.5))
				if not anda:
					alvo = position + (alvo - position).limit_length(1.2)
					if anim and anim.has_animation("Armature|Jump"):
						anim.play("Armature|Jump", 0.15)
			return
		var vel := 4.2 if corre else (0.7 if anda else 1.6)
		var passo: Vector3 = d.normalized() * vel * dt
		# baixo (na altura do corpo) e com a cerca dos bichos (camada 4): cercado segura (2026-12-17)
		var nova: Vector3 = mapa.limitar(position + passo, 0.4, 0.3, 5) if mapa.tipo == "livre" else mapa.limitar(position + passo, 0.4)
		if nova.distance_to(position + passo) > 0.05:
			alvo = position
		position = Vector3(nova.x, mapa.chao(nova) if mapa.tipo == "livre" else mapa.altura(nova.x, nova.z), nova.z)
		rotation.y = lerp_angle(rotation.y, atan2(d.x, d.z), min(1.0, dt * (8.0 if corre else 4.0)))
		if corre and anim: # seguindo: a vaca corre, os outros vão aos pulinhos
			var a_c := "Armature|Run" if anim.has_animation("Armature|Run") else "Armature|Jump"
			if anim.current_animation != a_c or not anim.is_playing():
				anim.play(a_c, 0.15)
			return
		if anda and anim and anim.current_animation != "Armature|WalkSlow" and anim.has_animation("Armature|WalkSlow"):
			anim.play("Armature|WalkSlow", 0.3)

class Bicho extends Node3D:
	var mapa
	var casa: Vector3
	var alvo: Vector3
	var anim: AnimationPlayer
	var espera := 0.0
	var seguir: Node3D = null
	var corre := false
	func montar(c: PackedScene, pos: Vector3, m) -> void:
		mapa = m
		casa = pos
		position = pos
		alvo = pos
		var corpo: Node3D = c.instantiate()
		add_child(corpo)
		corpo.scale = Vector3.ONE * 0.4
		var l := corpo.find_children("*", "AnimationPlayer", true, false)
		if l.size() > 0:
			anim = l[0]
			for n in ["Idle", "Walk"]:
				if anim.has_animation(n):
					anim.get_animation(n).loop_mode = Animation.LOOP_LINEAR
			anim.play("Idle")
		espera = randf_range(0.5, 3.0)
	func _process(dt: float) -> void:
		if seguir != null and is_instance_valid(seguir):
			var dd := Vector3(seguir.position.x - position.x, 0, seguir.position.z - position.z)
			if dd.length() > 24.0:
				position = seguir.position - dd.normalized() * 2.0
				position.y = mapa.chao(position)
				dd = Vector3(seguir.position.x - position.x, 0, seguir.position.z - position.z)
			if dd.length() > 2.4:
				alvo = seguir.position - dd.normalized() * 1.5
				casa = alvo
				corre = true
			elif corre:
				alvo = position
				casa = position
				corre = false
		else:
			corre = false
		var d := Vector3(alvo.x - position.x, 0, alvo.z - position.z)
		if d.length() < 0.3:
			espera -= dt
			if anim and anim.current_animation != "Idle":
				anim.play("Idle", 0.2)
			if espera <= 0.0:
				espera = randf_range(1.5, 5.0)
				alvo = casa + Vector3(randf_range(-5, 5), 0, randf_range(-5, 5)) * (0.4 if seguir != null else 1.0)
			return
		var passo: Vector3 = d.normalized() * (4.0 if corre else 1.1) * dt
		var nova: Vector3 = mapa.limitar(position + passo, 0.3, 0.25, 5) if mapa.tipo == "livre" else mapa.limitar(position + passo, 0.3)
		if nova.distance_to(position + passo) > 0.05:
			alvo = position # bateu em algo: para
		position = Vector3(nova.x, mapa.chao(nova) if mapa.tipo == "livre" else mapa.altura(nova.x, nova.z), nova.z)
		rotation.y = lerp_angle(rotation.y, atan2(d.x, d.z), min(1.0, dt * 6.0))
		if anim and anim.current_animation != "Walk" and anim.has_animation("Walk"):
			anim.play("Walk", 0.2)

# chaminé: o ponto mais alto do prédio, se for estreito (o cume do telhado é comprido e fica de fora)
var chamines: Array = []
static var _chamine_cache := {}
func _chamine_local(nome: String, orig: Node3D):
	if _chamine_cache.has(nome):
		return _chamine_cache[nome]
	# a chaminé é de pedra/tijolo e passa da altura do beiral; o telhado é o ponto mais alto
	var pedra := PackedVector3Array()
	var ymax := -1e9
	for mi in orig.find_children("*", "MeshInstance3D", true, false):
		var ms: Mesh = (mi as MeshInstance3D).mesh
		if ms == null:
			continue
		var t: Transform3D = _transf_ate(mi as Node3D, orig)
		for sf in ms.get_surface_count():
			var mt = ms.surface_get_material(sf)
			var mn := String(mt.resource_name) if mt else ""
			var e_pedra := mn.contains("Brick") or mn.contains("Pedra") or mn.contains("Rock")
			var arr := ms.surface_get_arrays(sf)
			for v in (arr[Mesh.ARRAY_VERTEX] as PackedVector3Array):
				var w := t * v
				ymax = maxf(ymax, w.y)
				if e_pedra:
					pedra.append(w)
	var res = null
	var bb := AABB()
	var nq := 0
	var topo := -1e9
	for q in pedra:
		if q.y > ymax - 1.4:
			bb = AABB(q, Vector3.ZERO) if nq == 0 else bb.expand(q)
			nq += 1
			topo = maxf(topo, q.y)
	if nq > 0 and bb.size.x < 1.8 and bb.size.z < 1.8:
		res = Vector3(bb.get_center().x, topo, bb.get_center().z)
	_chamine_cache[nome] = res
	return res

func _transf_ate(no: Node3D, raiz: Node3D) -> Transform3D:
	var t := Transform3D.IDENTITY
	var c: Node = no
	while c and c != raiz:
		if c is Node3D:
			t = (c as Node3D).transform * t
		c = c.get_parent()
	return t

func _predio(vilas: Node, nome: String, pos: Vector3, giro: float, raio: float) -> void:
	var orig: Node = vilas.find_child(nome, false, false)
	if orig == null:
		return
	var n: Node3D = orig.duplicate()
	add_child(n)
	n.visible = true
	n.position = Vector3(pos.x, altura(pos.x, pos.z) - 0.05, pos.z)
	n.rotation.y = giro
	solidos.append([Vector2(pos.x, pos.z), raio])
	var ch = _chamine_local(nome, orig as Node3D) if (nome.contains("casa") or nome.contains("sobrado") or nome.contains("forja") or nome.contains("pousada")) else null
	if ch != null:
		chamines.append(n.transform * (ch as Vector3))

func _lampiao(vilas: Node, pos: Vector3) -> void:
	var orig: Node = vilas.find_child("poste", false, false)
	if orig == null:
		return
	var n: Node3D = orig.duplicate()
	add_child(n)
	n.visible = true
	n.position = Vector3(pos.x, altura(pos.x, pos.z), pos.z)
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.8, 0.5)
	luz.light_energy = 0.7
	luz.omni_range = 6.0
	luz.position.y = 3.0
	luz.distance_fade_enabled = true
	luz.distance_fade_begin = 45.0
	n.add_child(luz)
	solidos.append([Vector2(pos.x, pos.z), 0.3])

# fonte da praça: quatro jatos d'água saindo do obelisco e caindo na bacia
func _jatos_fonte(base: Vector3) -> void:
	var m := StandardMaterial3D.new()
	m.albedo_texture = load("res://texturas/fx/circle_05.png")
	m.albedo_color = Color(0.35, 0.62, 0.95, 0.9)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	var q := QuadMesh.new()
	q.size = Vector2(0.15, 0.15)
	q.material = m
	var curva := Curve.new()
	curva.add_point(Vector2(0, 0.7))
	curva.add_point(Vector2(0.7, 1.2))
	curva.add_point(Vector2(1, 0.4))
	for k in 4:
		var a := k * TAU / 4.0 + PI * 0.25
		var d := Vector3(cos(a), 0, sin(a))
		var pt := CPUParticles3D.new()
		pt.name = "jato_fonte"
		pt.mesh = q
		pt.amount = [36, 54, 72][Est.graficos()]
		pt.lifetime = 0.62
		pt.local_coords = false
		pt.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		pt.direction = d + Vector3(0, 0.9, 0)
		pt.spread = 5.0
		pt.initial_velocity_min = 2.3
		pt.initial_velocity_max = 2.6
		pt.gravity = Vector3(0, -9.8, 0)
		pt.scale_amount_min = 0.7
		pt.scale_amount_max = 1.2
		pt.scale_amount_curve = curva
		pt.visibility_range_end = 45.0
		add_child(pt)
		pt.position = base + d * 0.42 + Vector3(0, 1.65, 0)
		pt.emitting = true
		# respingo onde o jato cai
		var sp := CPUParticles3D.new()
		sp.name = "jato_fonte"
		sp.mesh = q
		sp.amount = [6, 10, 14][Est.graficos()]
		sp.lifetime = 0.35
		sp.local_coords = false
		sp.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		sp.direction = Vector3.UP
		sp.spread = 40.0
		sp.initial_velocity_min = 0.6
		sp.initial_velocity_max = 1.2
		sp.gravity = Vector3(0, -6.0, 0)
		sp.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
		sp.emission_sphere_radius = 0.12
		sp.scale_amount_curve = curva
		sp.visibility_range_end = 35.0
		add_child(sp)
		sp.position = base + d * 1.25 + Vector3(0, 0.6, 0)
		sp.emitting = true

# cordões de bandeirinhas coloridas de lampião a lampião em volta da praça
func _bandeirolas() -> void:
	var cores := [Color(0.85, 0.18, 0.15), Color(0.95, 0.75, 0.15), Color(0.2, 0.45, 0.85), Color(0.25, 0.65, 0.3), Color(0.95, 0.92, 0.85)]
	var vs := PackedVector3Array()
	var ns := PackedVector3Array()
	var cs := PackedColorArray()
	var uvs := PackedVector2Array()
	var ci := 0
	var lanternas: Array[Vector3] = []
	for k in 8:
		var a1 := deg_to_rad(k * 45 + 22)
		var a2 := deg_to_rad((k + 1) * 45 + 22)
		var p1 := Vector3(sin(a1) * 22.0, 0, cos(a1) * 22.0)
		var p2 := Vector3(sin(a2) * 22.0, 0, cos(a2) * 22.0)
		p1.y = altura(p1.x, p1.z) + 3.35
		p2.y = altura(p2.x, p2.z) + 3.35
		var dir := (p2 - p1).normalized()
		var nrm := dir.cross(Vector3.UP).normalized()
		var L := p1.distance_to(p2)
		var corda := func(t: float) -> Vector3:
			return p1.lerp(p2, t) - Vector3(0, 0.6 * 4.0 * t * (1.0 - t), 0)
		# corda: fita fina escura
		var passos := 24
		for i in passos:
			var a: Vector3 = corda.call(float(i) / passos)
			var b: Vector3 = corda.call(float(i + 1) / passos)
			var e := Vector3(0, 0.025, 0)
			for v in [a + e, b + e, b - e, a + e, b - e, a - e]:
				vs.append(v)
				ns.append(nrm)
				cs.append(Color(0.25, 0.18, 0.12))
				uvs.append(Vector2.ZERO)
		# lanterninhas de papel penduradas (acendem à noite junto com as janelas)
		for tl in [0.3, 0.7]:
			lanternas.append(corda.call(tl) - Vector3(0, 0.3, 0))
		# bandeirinhas
		var n := int(L / 0.62)
		for i in n:
			var t0 := (i + 0.12) / n
			var t1 := (i + 0.88) / n
			var a: Vector3 = corda.call(t0)
			var b: Vector3 = corda.call(t1)
			var ponta := (a + b) * 0.5 - Vector3(0, 0.42, 0)
			var c: Color = cores[ci % cores.size()]
			ci += 1
			for v in [a, b, ponta]:
				vs.append(v)
				ns.append(nrm)
				cs.append(c)
			uvs.append(Vector2(0, 0))
			uvs.append(Vector2(0, 0))
			uvs.append(Vector2(1, 0))
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = vs
	arr[Mesh.ARRAY_NORMAL] = ns
	arr[Mesh.ARRAY_COLOR] = cs
	arr[Mesh.ARRAY_TEX_UV] = uvs
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var mt := ShaderMaterial.new()
	mt.shader = load("res://bandeirola.gdshader")
	am.surface_set_material(0, mt)
	var mi := MeshInstance3D.new()
	mi.name = "bandeirolas"
	mi.mesh = am
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	var lm := StandardMaterial3D.new()
	lm.albedo_color = Color(0.95, 0.45, 0.2)
	lm.roughness = 0.7
	lm.rim_enabled = true
	mats_janela.append(lm)
	var esf := SphereMesh.new()
	esf.radius = 0.15
	esf.height = 0.34
	esf.radial_segments = 10
	esf.rings = 5
	esf.material = lm
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = esf
	mm.instance_count = lanternas.size()
	for i in lanternas.size():
		mm.set_instance_transform(i, Transform3D(Basis(), lanternas[i]))
	var mmi := MultiMeshInstance3D.new()
	mmi.name = "lanternas"
	mmi.multimesh = mm
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mmi)

# ponte de madeira em arco, de margem a margem (a -> b), com corrimão e esteios
func _ponte(a: Vector2, b: Vector2) -> void:
	var dir := (b - a).normalized()
	var L := a.distance_to(b)
	var ha: float = max(altura(a.x, a.y), nivel_agua + 0.35)
	var hb: float = max(altura(b.x, b.y), nivel_agua + 0.35)
	var arco: float = clampf(L * 0.08, 0.4, 1.4)
	pontos.pontes.append({"a": a, "b": b, "dir": dir, "L": L, "ha": ha, "hb": hb, "arco": arco})
	var giro := -atan2(dir.y, dir.x)
	var n := int(ceil(L / 2.0))
	var seg := L / n
	var esteio := StandardMaterial3D.new()
	esteio.albedo_color = Color(0.36, 0.25, 0.16)
	esteio.roughness = 0.9
	var pedra := StandardMaterial3D.new()
	pedra.albedo_texture = tex("res://texturas/stacked_stone_wall_diff_1k.jpg")
	pedra.normal_enabled = true
	pedra.normal_texture = tex("res://texturas/stacked_stone_wall_nor_gl_1k.jpg")
	pedra.uv1_triplanar = true
	pedra.uv1_scale = Vector3(0.5, 0.5, 0.5)
	var raiz := Node3D.new()
	add_child(raiz)
	var hf := func(t: float) -> float: return lerp(ha, hb, t) + arco * sin(PI * t)
	for i in n:
		var t0 := float(i) / n
		var t1 := float(i + 1) / n
		var h0: float = hf.call(t0)
		var h1: float = hf.call(t1)
		var q := a + dir * (seg * (i + 0.5))
		var inc := atan2(h1 - h0, seg)
		var bs := Basis(Vector3.UP, giro) * Basis(Vector3(0, 0, 1), inc)
		var meio := Vector3(q.x, (h0 + h1) * 0.5, q.y)
		for lado in [-1.0, 1.0]:
			# tábuas (duas faixas de 2 m)
			var tb := por("res://modelos/aldeia/Floor_WoodDark.gltf", Vector3.ZERO, 0.0, 1.0, raiz)
			tb.transform = Transform3D(bs.scaled(Vector3(seg / 2.0 + 0.04, 1.0, 1.0)), meio + bs * Vector3(0, 0, lado * 1.0))
			# corrimão
			var cr := por("res://modelos/aldeia/Prop_WoodenFence_Single.gltf", Vector3.ZERO, 0.0, 1.0, raiz)
			cr.transform = Transform3D(bs.scaled(Vector3(seg / 2.06, 1.0, 1.0)), meio + bs * Vector3(0, 0, lado * 2.0))
		# viga de baixo
		var vg := MeshInstance3D.new()
		var bx := BoxMesh.new()
		bx.size = Vector3(seg + 0.05, 0.3, 4.0)
		vg.mesh = bx
		vg.material_override = esteio
		vg.transform = Transform3D(bs, meio + bs * Vector3(0, -0.17, 0))
		raiz.add_child(vg)
		# esteios dentro d'água a cada 2 tábuas
		if i % 2 == 1 and i < n - 1:
			var pj := a + dir * (seg * (i + 1))
			for lado in [-1.0, 1.0]:
				var po := MeshInstance3D.new()
				var cm := CylinderMesh.new()
				cm.top_radius = 0.16
				cm.bottom_radius = 0.2
				var htop: float = hf.call(t1)
				cm.height = htop + 2.6
				cm.radial_segments = 8
				po.mesh = cm
				po.material_override = esteio
				var off: Vector2 = Vector2(-dir.y, dir.x) * float(lado) * 1.85
				po.position = Vector3(pj.x + off.x, htop - cm.height * 0.5, pj.y + off.y)
				raiz.add_child(po)
	# cabeceiras de pedra nas margens
	for k in 2:
		var pt: Vector2 = a if k == 0 else b
		var hh: float = ha if k == 0 else hb
		var cab := MeshInstance3D.new()
		var bx2 := BoxMesh.new()
		bx2.size = Vector3(2.4, 1.6, 5.0)
		cab.mesh = bx2
		cab.material_override = pedra
		var dd := -dir if k == 0 else dir
		cab.transform = Transform3D(Basis(Vector3.UP, giro), Vector3(pt.x + dd.x * 0.6, hh - 0.75, pt.y + dd.y * 0.6))
		raiz.add_child(cab)

func _grades() -> void:
	var tot := (N + 1) * (N + 1)
	alt.resize(tot)
	alt.fill(0.0)
	m_estrada.resize(tot)
	m_estrada.fill(0.0)
	m_agua.resize(tot)
	m_agua.fill(0.0)
	m_praca.resize(tot)
	m_praca.fill(0.0)

# ================= MUNDO =================
func montar_mundo(t: int) -> void:
	tipo = "mundo"
	tier = t
	dados_mundo = D.MUNDOS[t]
	var m: Dictionary = dados_mundo
	tam = 380.0
	N = 170
	lava = m.get("lava", false)
	rng.seed = 1000 + t * 77
	ruido.seed = 31 + t
	ruido.frequency = 0.008
	ruido.fractal_octaves = 4
	ruido2.seed = 77 + t
	ruido2.frequency = 0.03
	tem_agua = true
	nivel_agua = -0.8
	_grades()
	var lado := 1.0 if t % 2 == 0 else -1.0
	# estrada principal: acampamento (sul) -> arena do chefe (norte), serpenteando
	var acamp := Vector2(0, 128)
	var chefe := Vector2(lado * -20.0, -128)
	var ctrl := [acamp, Vector2(lado * 40, 90), Vector2(lado * -35, 48), Vector2(lado * 30, 0), Vector2(lado * -40, -45),
		Vector2(lado * 25, -90), chefe]
	estrada_pts = _curva(ctrl)
	_estrada(estrada_pts, 4.2)
	# ramal para a masmorra (leste/oeste) e para a pedreira
	var p_mas := Vector2(lado * 135, -30)
	var ramal := _curva([Vector2(lado * 30, 0), Vector2(lado * 80, -10), p_mas])
	_estrada(ramal, 3.4)
	var p_ped := Vector2(lado * -125, 70)
	var ramal2 := _curva([Vector2(lado * -35, 55), Vector2(lado * -85, 65), p_ped])
	_estrada(ramal2, 3.0)
	# rio atravessando de lado a lado e um lago
	var rio := _curva([Vector2(-200, 20 + lado * 10), Vector2(-90, 35), Vector2(-20, 20), Vector2(60, 40), Vector2(130, 15), Vector2(200, 30)], 2.0)
	for q in rio:
		_carimbo(m_agua, q, 6.5 + 2.0 * sin(q.x * 0.05))
	var lago := Vector2(lado * 95, 100)
	pontos["lago"] = lago
	_carimbo(m_agua, lago, 26.0)
	_carimbo(m_agua, Vector2(lado * -90, -95), 18.0)
	# praças: acampamento, arena, entrada da masmorra, pedreira
	_carimbo(m_praca, acamp, 15.0)
	_carimbo(m_praca, chefe, 22.0)
	_carimbo(m_praca, p_mas, 9.0)
	# alturas
	for j in N + 1:
		for i in N + 1:
			var x := -tam * 0.5 + i * passo()
			var z := -tam * 0.5 + j * passo()
			var k := idx(i, j)
			var r := Vector2(x, z).length()
			var nn := ruido.get_noise_2d(x, z)
			var h: float = 0.6 + max(nn, 0.0) * 11.0 + nn * 2.0 + ruido2.get_noise_2d(x, z) * 1.2
			h = max(h, 0.15)
			# montanhas na borda (paredão natural)
			# borda irregular (não quadrada), com cristas e vales
			var borda: float = max(abs(x), abs(z)) + ruido2.get_noise_2d(x * 0.25, z * 0.25) * 16.0
			if borda > 146.0:
				var e := borda - 146.0
				var crista: float = 1.0 - abs(ruido.get_noise_2d(x * 4.0, z * 4.0))
				h += pow(e, 1.35) * 0.62 + crista * crista * e * 0.55 + abs(ruido2.get_noise_2d(x * 2.0, z * 2.0)) * 5.0
			h *= 1.0 - 0.75 * m_estrada[k]
			h *= 1.0 - 0.85 * m_praca[k]
			h = lerp(h, -2.4, m_agua[k])
			alt[k] = h
	# arena do chefe: um platô
	for j in N + 1:
		for i in N + 1:
			var x := -tam * 0.5 + i * passo()
			var z := -tam * 0.5 + j * passo()
			var d := Vector2(x, z).distance_to(chefe)
			if d < 24.0:
				alt[idx(i, j)] = lerp(alt[idx(i, j)], 0.6, smoothstep(24.0, 18.0, d))
	ambiente(m)
	_malha_chao(m)
	# pontes onde a estrada cruza o rio
	pontos["pontes"] = []
	for caminho in [estrada_pts, ramal, ramal2]:
		var ini := -1
		for n in caminho.size():
			var q: Vector2 = caminho[n]
			var molhado := mascara(m_agua, q.x, q.y) > 0.12
			if molhado and ini < 0:
				ini = n
			elif not molhado and ini >= 0:
				var pa: Vector2 = caminho[max(ini - 2, 0)]
				var pb: Vector2 = caminho[min(n + 1, caminho.size() - 1)]
				# trecho curvo demais vira reta de margem a margem
				_ponte(pa, pb)
				ini = -1
	# acampamento: portal de volta, fogueira, baú, barracas
	var pa := Vector3(acamp.x, altura(acamp.x, acamp.y), acamp.y + 6)
	portal(pa, Color(0.45, 0.75, 1.0), 0.0)
	estacao("portal", "Portal para a Vila", pa)
	placa("Voltar à Vila", pa + Vector3(0, 5.2, 0), Color(0.6, 0.85, 1.0))
	fogueira(Vector3(acamp.x + 5, altura(acamp.x + 5, acamp.y - 2), acamp.y - 2))
	fogueira(Vector3(acamp.x - 5, altura(acamp.x - 5, acamp.y - 2), acamp.y - 2))
	por("res://modelos/props/Barrel.gltf", Vector3(acamp.x + 7, altura(acamp.x + 7, acamp.y + 3), acamp.y + 3), 0.3, 1.2)
	por("res://modelos/props/Crate_Wooden.gltf", Vector3(acamp.x - 7, altura(acamp.x - 7, acamp.y + 3), acamp.y + 3), 0.6, 1.2)
	por("res://modelos/props/Banner_1.gltf", Vector3(acamp.x + 3, altura(acamp.x + 3, acamp.y + 9), acamp.y + 9), 0.0, 1.3)
	por("res://modelos/props/Banner_1.gltf", Vector3(acamp.x - 3, altura(acamp.x - 3, acamp.y + 9), acamp.y + 9), 0.0, 1.3)
	pontos["entrada"] = Vector3(acamp.x, 0, acamp.y - 4)
	# Totem do Desafio: chama um eco do chefe do mundo
	var pt := Vector3(acamp.x + 9.0, 0, acamp.y - 8.0)
	pt.y = altura(pt.x, pt.z)
	por("res://modelos/masmorra/pillar_decorated.gltf", pt, 0.0, 1.2)
	fogueira(pt + Vector3(1.4, 0, 1.4))
	solidos.append([Vector2(pt.x, pt.z), 0.7])
	estacao("desafio", "Totem do Desafio", pt)
	placa("Totem do Desafio", pt + Vector3(0, 4.2, 0), Color(0.7, 0.85, 1.0))
	# largada da Corrida das Argolas
	var pr := Vector3(acamp.x + 11.0, 0, acamp.y + 1.0)
	pr.y = altura(pr.x, pr.z)
	por("res://modelos/props/Banner_1_Cloth.gltf", pr, PI, 1.3)
	solidos.append([Vector2(pr.x, pr.z), 0.5])
	estacao("corrida", "Corrida das Argolas", pr)
	placa("Corrida das Argolas", pr + Vector3(0, 3.6, 0), Color(1.0, 0.85, 0.45))
	# mercador viajante e batedora no acampamento
	var pl := Vector3(acamp.x - 8.5, 0, acamp.y - 3.5)
	por("res://modelos/props/Stall_Empty.gltf", Vector3(pl.x, altura(pl.x, pl.z), pl.z), PI * 0.5, 1.0)
	estacao("loja", "Mercador Viajante", pl)
	solidos.append([Vector2(pl.x, pl.z), 1.0])
	_por_morador(["Gaspar, mercador viajante", "Superhero_Male_FullBody", "Male_Peasant", ["Hair_Beard", "Hair_SimpleParted", "Eyebrows_Regular"], Color(0.5, 0.48, 0.45),
		Vector3(pl.x - 1.6, 0, pl.z), PI * 0.5, "idle", [],
		["Poção aqui mesmo, sem voltar à vila! Um pouquinho mais cara de alma, mas o preço é o mesmo.", "Vendo o que você achar no caminho. Peso a menos na mochila!",
		"Cuidado com os monstros de nível alto perto do chefe."]])
	var falas_b: Array = [["Os bichos aqui são mansos. Treine aqui antes de ir para o norte.", "O chefe dos campos fica no fim da estrada. Leve poções."],
		["Na mata, aranhas e vespas atacam em bando. Gire a espada!", "As vespas cospem de longe. Role para desviar."],
		["No deserto, o Tirano das Dunas manda. Ele investe em linha reta: saia do caminho!", "Os dinossauros grandes têm muita vida. Use as habilidades."],
		["No gelo, tudo é mais forte. Gemas de defesa ajudam muito.", "Monstros de gelo deixam você lento. Não fique parada."],
		["O vulcão é quente demais para quem não aprimorou o equipamento.", "Os golens de magma batem forte. Desvie e contra-ataque!"],
		["O Abismo Etéreo... poucos voltam daqui. A masmorra daqui não tem fim.", "Depois do nível 300, cada batalha ainda deixa você mais forte."]]
	_por_morador(["Íris, batedora", "Superhero_Female_FullBody", "Female_Ranger", ["Hair_Buns", "Eyebrows_Female"], Color(0.1, 0.08, 0.07),
		Vector3(acamp.x + 3.5, 0, acamp.y + 3.0), PI, "guarda", [], falas_b[clampi(t, 0, 5)]])
	# entrada da masmorra: arco de pedra com portal vermelho
	var pm := Vector3(p_mas.x, altura(p_mas.x, p_mas.y), p_mas.y)
	portal(pm, Color(1.0, 0.4, 0.2), -lado * PI * 0.5)
	estacao("masmorra", D.MASMORRAS[t], pm)
	placa(D.MASMORRAS[t], pm + Vector3(0, 5.2, 0), Color(1.0, 0.7, 0.5))
	for k in 4:
		var a := k * PI * 0.5 + PI * 0.25
		var pp := pm + Vector3(cos(a) * 6.5, 0, sin(a) * 6.5)
		por("res://modelos/masmorra/pillar_decorated.gltf", Vector3(pp.x, altura(pp.x, pp.z), pp.z), a, 1.0)
		solidos.append([Vector2(pp.x, pp.z), 0.6])
	# arena do chefe: colunas em roda, tochas
	var pc := Vector3(chefe.x, altura(chefe.x, chefe.y), chefe.y)
	pontos["chefe"] = pc
	for k in 10:
		var a := k * TAU / 10.0
		var pp := pc + Vector3(cos(a) * 19.0, 0, sin(a) * 19.0)
		if k == 2 or k == 3 or k == 7 or k == 8:
			por("res://modelos/masmorra/rubble_large.gltf", Vector3(pp.x, altura(pp.x, pp.z), pp.z), a, 1.0)
		else:
			por("res://modelos/masmorra/column.gltf", Vector3(pp.x, altura(pp.x, pp.z) - 0.2, pp.z), a, 1.4)
			solidos.append([Vector2(pp.x, pp.z), 0.7])
	for k in 4:
		var a := k * TAU / 4.0 + 0.4
		fogueira(pc + Vector3(cos(a) * 14.0, 0, sin(a) * 14.0) + Vector3(0, altura(pc.x + cos(a) * 14.0, pc.z + sin(a) * 14.0) - pc.y, 0))
	placa(m.nome_chefe, pc + Vector3(0, 7, 0), Color(1, 0.4, 0.35)).visibility_range_end = 60.0
	# zonas pela estrada: nível sobe do acampamento até o chefe
	var nomes: Array = ZONAS_NOMES[t]
	for z in 4:
		zonas.append([z / 4.0, (z + 1) / 4.0, nomes[z]])
	_ruinas()
	_pontos_interesse()
	_ninhos()
	_recursos()
	_vegetacao()
	_otimizar(90.0)
	if m.id == "abismo":
		_ilhas_flutuantes()
		_fendas()
	if m.id == "aurora":
		_moinhos()
	_gerar_minimapa()

# Colinas do Moinho (Campos de Aurora): moinhos de vento da Quaternius (CC0) com as pás girando
func _moinhos() -> void:
	var feitos := 0
	var r := RandomNumberGenerator.new()
	r.seed = 4242
	for alvo in [0.33, 0.42, 0.52]:
		var i0 := int(alvo * (estrada_pts.size() - 1))
		var a: Vector2 = estrada_pts[i0]
		var b: Vector2 = estrada_pts[mini(i0 + 1, estrada_pts.size() - 1)]
		var d := (b - a).normalized()
		var perp := Vector2(-d.y, d.x) * (1.0 if feitos % 2 == 0 else -1.0)
		for tent in 12:
			var q := a + perp * r.randf_range(16.0, 26.0) + d * r.randf_range(-8.0, 8.0)
			if mascara(m_agua, q.x, q.y) > 0.02 or mascara(m_estrada, q.x, q.y) > 0.05 or not livre(q, 4.0):
				continue
			var h := altura(q.x, q.y)
			if absf(altura(q.x + 3, q.y) - h) > 1.2 or absf(altura(q.x, q.y + 3) - h) > 1.2:
				continue
			var n := por("res://modelos/fazenda/TowerWindmill.fbx", Vector3(q.x, h - 0.15, q.y), r.randf() * TAU, 1.35)
			for mi in n.find_children("*", "MeshInstance3D", true, false):
				if String(mi.name).ends_with("Blades"):
					pas_moinho.append([mi, r.randf_range(0.6, 0.9)])
			solidos.append([q, 3.2])
			feitos += 1
			break
		if feitos >= 2:
			break

# Abismo Etéreo: fendas no chão que brilham e soltam faíscas do Véu subindo
func _fendas() -> void:
	var mt := StandardMaterial3D.new()
	mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mt.vertex_color_use_as_albedo = true
	mt.cull_mode = BaseMaterial3D.CULL_DISABLED
	var mp := StandardMaterial3D.new()
	mp.albedo_texture = load("res://texturas/fx/star_06.png")
	mp.albedo_color = Color(0.55, 0.95, 1.0, 0.9)
	mp.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mp.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mp.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	var qp := QuadMesh.new()
	qp.size = Vector2(0.22, 0.22)
	qp.material = mp
	var r := RandomNumberGenerator.new()
	r.seed = 909
	for k in 16:
		var q := _ponto_livre(20.0, 3.0, 0.15)
		if q == Vector2.INF:
			continue
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var dir := Vector2(1, 0).rotated(r.randf() * TAU)
		var L := r.randf_range(5.0, 10.0)
		var n := 9
		var pts: Array[Vector3] = []
		for i in n + 1:
			var t := float(i) / n
			var c := q + dir * (t - 0.5) * L + dir.orthogonal() * r.randf_range(-0.45, 0.45)
			pts.append(Vector3(c.x, altura(c.x, c.y) + 0.04, c.y))
		for i in n:
			var a := pts[i]
			var b := pts[i + 1]
			var t0 := float(i) / n
			var t1 := float(i + 1) / n
			var w0 := sin(t0 * PI) * 0.35 + 0.03
			var w1 := sin(t1 * PI) * 0.35 + 0.03
			var o := Vector3(-dir.y, 0, dir.x)
			# miolo claro e borda roxa escura
			for camada in [[1.0, Color(0.3, 0.12, 0.45)], [0.45, Color(0.75, 1.0, 1.0)]]:
				var f: float = camada[0]
				var cor: Color = camada[1]
				var y := Vector3(0, 0.01 if f < 1.0 else 0.0, 0)
				for v in [a - o * w0 * f + y, a + o * w0 * f + y, b + o * w1 * f + y, a - o * w0 * f + y, b + o * w1 * f + y, b - o * w1 * f + y]:
					st.set_color(cor)
					st.add_vertex(v)
		var mi := MeshInstance3D.new()
		mi.mesh = st.commit()
		mi.material_override = mt
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.visibility_range_end = 70.0
		add_child(mi)
		var pt := CPUParticles3D.new()
		pt.mesh = qp
		pt.amount = [8, 12, 18][Est.graficos()]
		pt.lifetime = 2.6
		pt.local_coords = false
		pt.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		pt.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
		pt.emission_box_extents = Vector3(L * 0.4, 0.05, 0.2)
		pt.direction = Vector3.UP
		pt.spread = 10.0
		pt.initial_velocity_min = 0.5
		pt.initial_velocity_max = 1.2
		pt.gravity = Vector3(0, 0.2, 0)
		var cv := Curve.new()
		cv.add_point(Vector2(0, 0.3))
		cv.add_point(Vector2(0.3, 1.0))
		cv.add_point(Vector2(1, 0.0))
		pt.scale_amount_curve = cv
		pt.visibility_range_end = 55.0
		add_child(pt)
		pt.position = Vector3(q.x, altura(q.x, q.y) + 0.1, q.y)
		pt.rotation.y = -atan2(dir.y, dir.x)
		pt.emitting = true

# Abismo Etéreo: ilhas de pedra flutuando no céu (a região "Ilhas Flutuantes"), subindo e descendo devagar
func _ilhas_flutuantes() -> void:
	var r := RandomNumberGenerator.new()
	r.seed = 5150
	var rochas := ["Rock_Medium_1", "Rock_Medium_2", "Rock_Medium_3"]
	for k in 14:
		var a := k * TAU / 14.0 + r.randf_range(-0.15, 0.15)
		var d := r.randf_range(60.0, 165.0) if k % 3 != 0 else r.randf_range(25.0, 60.0)
		var q := Vector2(cos(a) * d, sin(a) * d)
		var base := maxf(altura(q.x, q.y), nivel_agua)
		var ilha := Node3D.new()
		add_child(ilha)
		ilha.position = Vector3(q.x, base + r.randf_range(28.0, 50.0) + (12.0 if d < 60.0 else 0.0), q.y)
		ilha.rotation.y = r.randf() * TAU
		var e := r.randf_range(5.0, 8.5) * (0.75 if d < 60.0 else 1.0)
		# ponta de baixo: rocha de cabeça para baixo e esticada
		var baixo := por(nat(rochas[k % 3]), Vector3.ZERO, 0.0, 1.0, ilha)
		baixo.rotation = Vector3(PI, r.randf() * TAU, 0)
		baixo.scale = Vector3(e * 1.6, e * 2.4, e * 1.6)
		# tampo: rocha achatada por cima
		var cima := por(nat(rochas[(k + 1) % 3]), Vector3(0, -0.3 * e, 0), r.randf() * TAU, 1.0, ilha)
		cima.scale = Vector3(e * 2.0, e * 0.5, e * 2.0)
		# árvore torta em cima de algumas
		if k % 2 == 0:
			var arv := por(nat(["TwistedTree_1", "TwistedTree_3"][k % 4 / 2]), Vector3(r.randf_range(-0.6, 0.6) * e, 0.35 * e, r.randf_range(-0.6, 0.6) * e), r.randf() * TAU, e * 0.55, ilha)
			arv.scale = Vector3.ONE * e * 0.55
		for n in ilha.find_children("*", "GeometryInstance3D", true, false):
			(n as GeometryInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		# sobe e desce
		var amp := r.randf_range(0.8, 1.8)
		var per := r.randf_range(5.0, 9.0)
		var tw := ilha.create_tween().set_loops()
		tw.set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		tw.tween_property(ilha, "position:y", ilha.position.y + amp, per)
		tw.tween_property(ilha, "position:y", ilha.position.y, per)

# t de 0 (acampamento) a 1 (chefe) para um ponto: pela estrada mais perto
func progresso(q: Vector2) -> float:
	var melhor := 0
	var md := INF
	for n in range(0, estrada_pts.size(), 2):
		var d := q.distance_squared_to(estrada_pts[n])
		if d < md:
			md = d
			melhor = n
	var t: float = float(melhor) / max(1, estrada_pts.size() - 1)
	# longe da estrada fica um pouco mais difícil
	t += clampf((sqrt(md) - 20.0) / 400.0, 0.0, 0.08)
	return clampf(t, 0.0, 1.0)

func nivel_em(q: Vector2) -> int:
	if tipo == "livre":
		return maxi(1, int(Est.s.get("nivel", 1)))
	var nv: Array = dados_mundo.nv
	return int(round(lerp(float(nv[0]), float(nv[1]) - 2.0, progresso(q))))

func zona_em(q: Vector2) -> String:
	if tipo == "livre":
		return "Terras Livres"
	if tipo == "vila":
		return "Vila de Aurora"
	if tipo == "masmorra":
		return "%s · Andar %d" % [D.MASMORRAS[tier], andar]
	var t := progresso(q)
	for z in zonas:
		if t >= z[0] and t <= z[1] + 0.001:
			return z[2]
	return dados_mundo.nome

func _ponto_livre(r_min: float, r_livre: float, longe_estrada := 0.25, tentativas := 40) -> Vector2:
	for _k in tentativas:
		var q := Vector2(rng.randf_range(-155, 155), rng.randf_range(-155, 155))
		if q.distance_to(Vector2(0, 128)) < r_min:
			continue
		if mascara(m_agua, q.x, q.y) > 0.05 or mascara(m_estrada, q.x, q.y) > longe_estrada or mascara(m_praca, q.x, q.y) > 0.1:
			continue
		var p := Vector3(q.x, 0, q.y)
		var h := altura(q.x, q.y)
		if abs(altura(q.x + 2, q.y) - h) > 1.6 or abs(altura(q.x, q.y + 2) - h) > 1.6:
			continue
		if not livre(q, r_livre):
			continue
		return q
	return Vector2.INF

func _ruinas() -> void:
	# ruínas antigas espalhadas: paredes quebradas, colunas e tochas
	for g in 9:
		var q := _ponto_livre(40.0, 8.0, 0.1)
		if q == Vector2.INF:
			continue
		var giro := rng.randf() * TAU
		var pecas := ["wall_broken", "wall", "pillar", "wall_cracked" if ResourceLoader.exists("res://modelos/masmorra/wall_cracked.gltf") else "wall_broken", "rubble_large", "column"]
		for k in 5:
			var off := Vector2(rng.randf_range(-6, 6), rng.randf_range(-6, 6)).rotated(giro)
			var pp := q + off
			var nome: String = pecas[k % pecas.size()]
			por("res://modelos/masmorra/%s.gltf" % nome, Vector3(pp.x, altura(pp.x, pp.y) - 0.15, pp.y), giro + (k % 2) * PI * 0.5, 1.0)
			solidos.append([pp, 1.4 if nome.begins_with("wall") else 0.7])
		# metade das ruínas guarda um baú antigo (com guardiões por perto)
		if g % 2 == 0:
			var pb := Vector3(q.x, altura(q.x, q.y), q.y)
			por("res://modelos/props/Chest_Wood.gltf", pb, giro, 1.3)
			por("res://modelos/props/Coin_Pile.gltf", pb + Vector3(1.2, 0, 0.6).rotated(Vector3.UP, giro), giro, 1.0)
			por("res://modelos/props/Torch_Metal.gltf", pb + Vector3(-1.6, 0, 1.0).rotated(Vector3.UP, giro), 0.0, 1.0)
			var luz := OmniLight3D.new()
			luz.light_color = Color(1.0, 0.75, 0.35)
			luz.light_energy = 1.2
			luz.omni_range = 6.0
			luz.position = pb + Vector3(0, 1.6, 0)
			luz.distance_fade_enabled = true
			luz.distance_fade_begin = 40.0
			add_child(luz)
			estacoes.append({"id": "tesouro", "nome": "Baú antigo", "pos": pb, "chave": "%d_%d" % [tier, g]})
			solidos.append([q, 0.9])
			pontos["tesouros"] = pontos.get("tesouros", []) + [pb]

# lugares para descobrir: cais no lago e acampamentos abandonados
func _pontos_interesse() -> void:
	var A := "res://modelos/aldeia/"
	var P := "res://modelos/props/"
	# cais: da margem do lago para dentro d'água
	if pontos.has("lago") and not lava:
		var lg: Vector2 = pontos.lago
		var ini := Vector2.INF
		var dir := Vector2.ZERO
		var mais_baixo := INF
		# a margem mais baixa (cais rente à água, não lá em cima do barranco)
		for k in 24:
			var d := Vector2(1, 0).rotated(k * TAU / 24.0)
			for r in range(14, 40):
				var q := lg + d * r
				if mascara(m_agua, q.x, q.y) < 0.02:
					var hq := altura(q.x, q.y)
					if livre(q, 1.5) and mascara(m_estrada, q.x, q.y) < 0.1 and hq < mais_baixo:
						mais_baixo = hq
						ini = q
						dir = -d
					break
		if ini != Vector2.INF:
			var giro := -atan2(dir.y, dir.x)
			var hb: float = max(altura(ini.x, ini.y), nivel_agua + 0.35)
			for k in 6:
				var q: Vector2 = ini + dir * (k * 2.0 + 1.0)
				for lado_t in [-1.0, 1.0]:
					var lt: Vector2 = q + Vector2(-dir.y, dir.x) * float(lado_t)
					por(A + "Floor_WoodDark.gltf", Vector3(lt.x, hb, lt.y), giro, 1.0)
				if k % 2 == 1:
					for lado_c in [-1.0, 1.0]:
						var po := MeshInstance3D.new()
						var cm := CylinderMesh.new()
						cm.top_radius = 0.12
						cm.bottom_radius = 0.14
						cm.height = 3.2
						po.mesh = cm
						var mt := StandardMaterial3D.new()
						mt.albedo_color = Color(0.36, 0.25, 0.16)
						po.material_override = mt
						var off: Vector2 = Vector2(-dir.y, dir.x) * float(lado_c) * 1.95
						po.position = Vector3(q.x + off.x, hb - 1.0, q.y + off.y)
						add_child(po)
			var fim: Vector2 = ini + dir * 11.0
			por(P + "Barrel.gltf", Vector3(fim.x, hb, fim.y), 0.3, 0.9)
			# ponta do cais: lugar de pescar
			var pp: Vector2 = ini + dir * 9.0 + Vector2(-dir.y, dir.x) * 0.9
			estacao("pesca", "Pescar", Vector3(pp.x, hb, pp.y))
			placa("Pesca", Vector3(pp.x, hb + 2.4, pp.y), Color(0.6, 0.85, 1.0))
			pontos["pesca_dir"] = dir
			por(P + "Crate_Wooden.gltf", Vector3(ini.x + dir.x * 3 + dir.y * 0.6, hb, ini.y + dir.y * 3 - dir.x * 0.6), giro, 0.8)
			pontos["pontes"].append({"a": ini - dir * 0.5, "b": ini + dir * 12.0, "dir": dir, "L": 12.5, "ha": hb, "hb": hb, "arco": 0.0})
	# acampamentos abandonados: carroça, caixotes, barris e fogueira
	pontos["acampamentos"] = []
	for g in 3:
		var q := _ponto_livre(45.0, 7.0, 0.15)
		if q == Vector2.INF:
			continue
		var giro := rng.randf() * TAU
		var base := Vector3(q.x, altura(q.x, q.y), q.y)
		pontos.acampamentos.append(q)
		por(A + "Prop_Wagon.gltf", base, giro, 1.3)
		solidos.append([q, 2.2])
		for k in 4:
			var off := Vector2(rng.randf_range(2.5, 5.0), 0).rotated(giro + k * 1.6)
			var pp := q + off
			var nome: String = [P + "Crate_Wooden.gltf", P + "Barrel.gltf", A + "Prop_Crate.gltf", P + "Barrel.gltf"][k]
			por(nome, Vector3(pp.x, altura(pp.x, pp.y), pp.y), rng.randf() * TAU, 1.0)
			solidos.append([pp, 0.6])
		var pf := q + Vector2(0, 4.5).rotated(giro)
		fogueira(Vector3(pf.x, altura(pf.x, pf.y), pf.y))
		for k in 3:
			var cerca := q + Vector2(-4.0, -3.0 + k * 2.05).rotated(giro)
			por(A + "Prop_WoodenFence_Single.gltf", Vector3(cerca.x, altura(cerca.x, cerca.y), cerca.y), giro + PI * 0.5, 1.0)

func _ninhos() -> void:
	var lista: Array = dados_mundo.monstros
	# ninhos ao longo da estrada e espalhados
	for k in 46:
		var q := _ponto_livre(30.0, 3.0, 0.6)
		if q == Vector2.INF:
			continue
		var nv := nivel_em(q)
		var tz := progresso(q)
		# monstros mais fortes da lista aparecem mais para o fim do mundo
		var i0 := int(tz * (lista.size() - 2))
		var mod: String = lista[clampi(i0 + rng.randi() % 3, 0, lista.size() - 1)]
		var qtd := 2 + rng.randi() % 3 if tz < 0.3 else 3 + rng.randi() % 3
		ninhos.append({"pos": Vector3(q.x, altura(q.x, q.y), q.y), "nv": nv, "qtd": qtd, "raio": 7.0, "modelo": mod})
	# guardiões dos baús antigos: mais fortes e com chance alta de elite
	for pb in pontos.get("tesouros", []):
		var q := Vector2(pb.x, pb.z)
		var nv := mini(nivel_em(q) + 4, int(dados_mundo.nv[1]))
		var mod: String = lista[clampi(int(progresso(q) * (lista.size() - 1)) + 1, 0, lista.size() - 1)]
		ninhos.append({"pos": pb + Vector3(3, 0, 3), "nv": nv, "qtd": 3, "raio": 6.0, "modelo": mod, "guarda": true})
	# acampamentos abandonados viraram esconderijo de bandidos (nos mundos que têm bandidos)
	var humanos := lista.filter(func(x): return x in ["bandido", "saqueadora", "cultista_brasa", "cultista_abismo"])
	if not humanos.is_empty():
		var g := 0
		for q in pontos.get("acampamentos", []):
			var nv := mini(nivel_em(q) + 3, int(dados_mundo.nv[1]))
			ninhos.append({"pos": Vector3(q.x, altura(q.x, q.y), q.y) + Vector3(0, 0, 3), "nv": nv, "qtd": 4, "raio": 6.0,
				"modelo": humanos[g % humanos.size()], "guarda": true})
			g += 1
	var pc: Vector3 = pontos.chefe
	ninhos.append({"pos": pc, "nv": int(dados_mundo.nv[1]), "qtd": 1, "raio": 4.0, "modelo": dados_mundo.chefe, "chefe": true})

func _recursos() -> void:
	var t := tier
	# pedreira: muitas rochas de minério juntas; mais algumas pelo mapa
	var lado := 1.0 if t % 2 == 0 else -1.0
	var ped := Vector2(lado * -125, 70)
	for k in 12:
		var q := ped + Vector2(rng.randf_range(-16, 16), rng.randf_range(-16, 16))
		if not livre(q, 2.2) or mascara(m_agua, q.x, q.y) > 0.05:
			continue
		recurso("mineracao", t if k % 3 != 0 or t == 0 else t - 1, Vector3(q.x, altura(q.x, q.y), q.y))
	for k in 22:
		var q := _ponto_livre(25.0, 2.5, 0.3)
		if q == Vector2.INF:
			continue
		recurso("mineracao", t, Vector3(q.x, altura(q.x, q.y), q.y))
	for k in 30:
		var q := _ponto_livre(18.0, 2.0, 0.3)
		if q == Vector2.INF:
			continue
		recurso("corte", t, Vector3(q.x, altura(q.x, q.y), q.y))
	for k in 26:
		var q := _ponto_livre(15.0, 1.5, 0.3)
		if q == Vector2.INF:
			continue
		recurso("colheita", t, Vector3(q.x, altura(q.x, q.y), q.y))

func _vegetacao() -> void:
	var m: Dictionary = dados_mundo
	var arvs: Array = m.arvores
	var enf: Array = m.enfeites
	var pedras: Array = m.get("pedras", ["Rock_Medium_1", "Rock_Medium_2", "Rock_Medium_3"])
	var chao_enf: Array = m.get("chao", [])
	# florestas: manchas de ruído; no miolo da mancha a mata fecha
	var mancha := FastNoiseLite.new()
	mancha.seed = 5 + tier
	mancha.frequency = 0.012
	var dens_min: float = m.get("mata", 0.08)
	for n in 4200:
		var q := Vector2(rng.randf_range(-188, 188), rng.randf_range(-188, 188))
		var dens := mancha.get_noise_2d(q.x, q.y)
		var borda: float = max(abs(q.x), abs(q.y))
		if dens < dens_min and borda < 150.0 and rng.randf() > 0.06:
			continue
		if dens < dens_min + 0.12 and borda < 150.0 and rng.randf() < 0.4:
			continue
		if mascara(m_estrada, q.x, q.y) > 0.05 or mascara(m_agua, q.x, q.y) > 0.05 or mascara(m_praca, q.x, q.y) > 0.05:
			continue
		if not livre(q, 1.2):
			continue
		var a: String = arvs[rng.randi() % arvs.size()]
		# palmeiras gostam de beira d'água
		if a.contains("Palm") and mascara(m_agua, q.x, q.y) < 0.001 and dens < 0.3 and rng.randf() < 0.7:
			a = arvs[0]
		var esc := rng.randf_range(0.85, 1.5)
		espalhar(nat(a), _tr(Vector3(q.x, altura(q.x, q.y) - 0.15, q.y), rng.randf() * TAU, esc))
		if borda < 160.0:
			solidos.append([q, 0.55 * esc])
		# sob a mata: tocos, troncos caídos, cogumelos
		if chao_enf.size() > 0 and dens > dens_min + 0.15 and rng.randf() < 0.35:
			var q2 := q + Vector2(rng.randf_range(-3, 3), rng.randf_range(-3, 3))
			if livre(q2, 0.8):
				espalhar(nat(chao_enf[rng.randi() % chao_enf.size()]), _tr(Vector3(q2.x, altura(q2.x, q2.y) - 0.05, q2.y), rng.randf() * TAU, rng.randf_range(0.8, 1.2)))
	# palmeiras na beira dos lagos e do rio
	if m.has("beira"):
		for n in 260:
			var q := Vector2(rng.randf_range(-170, 170), rng.randf_range(-170, 170))
			var w := mascara(m_agua, q.x, q.y)
			if w < 0.001 or w > 0.04 or mascara(m_estrada, q.x, q.y) > 0.05 or not livre(q, 1.5):
				continue
			var b: String = m.beira[rng.randi() % m.beira.size()]
			espalhar(nat(b), _tr(Vector3(q.x, altura(q.x, q.y) - 0.1, q.y), rng.randf() * TAU, rng.randf_range(0.9, 1.3)))
			solidos.append([q, 0.6])
	# rochas grandes (mais ao pé das montanhas)
	for n in 220:
		var q := Vector2(rng.randf_range(-172, 172), rng.randf_range(-172, 172))
		var borda: float = max(abs(q.x), abs(q.y))
		if mascara(m_estrada, q.x, q.y) > 0.1 or mascara(m_praca, q.x, q.y) > 0.05 or not livre(q, 2.0):
			continue
		var esc := rng.randf_range(0.8, 2.2) * (2.2 if borda > 138.0 else 1.0)
		espalhar(nat(pedras[n % pedras.size()]), _tr(Vector3(q.x, altura(q.x, q.y) - 0.3 * esc, q.y), rng.randf() * TAU, esc))
		solidos.append([q, 1.2 * esc if not pedras[0].begins_with("n2/") else 0.7 * esc])
	# capim, flores, samambaias (só perto aparecem)
	for n in 9000:
		var q := Vector2(rng.randf_range(-165, 165), rng.randf_range(-165, 165))
		if mascara(m_estrada, q.x, q.y) > 0.3 or mascara(m_agua, q.x, q.y) > 0.2 or mascara(m_praca, q.x, q.y) > 0.4:
			continue
		var e: String = enf[rng.randi() % enf.size()]
		# moita é pesada (mais de mil triângulos): menos delas que capim e flor
		if e.begins_with("Bush") and rng.randf() < 0.55:
			continue
		espalhar(nat(e), _tr(Vector3(q.x, altura(q.x, q.y) - 0.05, q.y), rng.randf() * TAU, rng.randf_range(0.6, 1.1)))
	# vitórias-régias nos lagos
	if tier < 2:
		for n in 90:
			var q := Vector2(rng.randf_range(-170, 170), rng.randf_range(-170, 170))
			var w := mascara(m_agua, q.x, q.y)
			if w < 0.6:
				continue
			espalhar(nat("n2/Lilypad"), _tr(Vector3(q.x, nivel_agua + 0.02, q.y), rng.randf() * TAU, rng.randf_range(0.8, 1.4)))
	var al := {}
	for e in enf + chao_enf:
		al[nat(e)] = 42.0
	for a in arvs + m.get("beira", []):
		# moita que também é enfeite do chão (milhares delas) fica com o alcance curto
		if not al.has(nat(a)):
			al[nat(a)] = 120.0
	_fechar_espalhados(al)

# ================= MASMORRA =================
func montar_masmorra(t: int, n_andar: int) -> void:
	tipo = "masmorra"
	tier = t
	andar = n_andar
	dados_mundo = D.MUNDOS[t]
	rng.seed = 5000 + t * 100 + n_andar
	tem_agua = false
	tam = 400.0
	N = 2
	_grades()
	var m: Dictionary = dados_mundo
	var escuro := m.duplicate()
	ambiente(escuro, true)
	# breu em volta: nada de vazio aparecendo pelas frestas
	var breu := MeshInstance3D.new()
	var pl := PlaneMesh.new()
	pl.size = Vector2(400, 400)
	breu.mesh = pl
	var mb := StandardMaterial3D.new()
	mb.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mb.albedo_color = Color(0.02, 0.015, 0.02)
	breu.material_override = mb
	breu.position.y = -0.08
	breu.visibility_range_end = 0.0
	add_child(breu)
	var nsalas: int = 5 + mini(n_andar / 3, 3)
	var pos := Vector2(0, 0)
	var dir := Vector2(0, -1)
	var ant: Rect2
	var ant_horiz := false
	for s in nsalas:
		var w := 16.0 + (8.0 if s == nsalas - 1 else 0.0)
		var r := Rect2(pos - Vector2(w, w) * 0.5, Vector2(w, w))
		caixas.append(r)
		var ondas := 0 if s == 0 else (2 if s < nsalas - 1 else 1)
		salas.append({"rect": r, "ondas": ondas, "chefe": s == nsalas - 1, "limpa": s == 0, "porta": null})
		_sala(r, s == nsalas - 1)
		if s > 0:
			var a: Vector2 = ant.get_center()
			var cor: Rect2
			var porta: Rect2
			if dir.y < -0.5:
				cor = Rect2(a.x - 2.0, r.end.y, 4.0, ant.position.y - r.end.y)
				porta = Rect2(cor.position.x, cor.position.y + cor.size.y * 0.5 - 0.5, 4.0, 1.0)
			elif dir.x > 0.5:
				cor = Rect2(ant.end.x, a.y - 2.0, r.position.x - ant.end.x, 4.0)
				porta = Rect2(cor.position.x + cor.size.x * 0.5 - 0.5, cor.position.y, 1.0, 4.0)
			else:
				cor = Rect2(r.end.x, a.y - 2.0, ant.position.x - r.end.x, 4.0)
				porta = Rect2(cor.position.x + cor.size.x * 0.5 - 0.5, cor.position.y, 1.0, 4.0)
			caixas.append(cor)
			_corredor(cor)
			salas[s - 1]["porta"] = porta
			salas[s - 1]["porta_no"] = _grade_porta(porta)
		ant = r
		# próxima sala: quase sempre para o norte; às vezes vira para leste/oeste e depois volta ao norte
		if not ant_horiz and s > 0 and rng.randf() < 0.45:
			dir = Vector2(1, 0) if rng.randf() < 0.5 else Vector2(-1, 0)
			ant_horiz = true
		else:
			dir = Vector2(0, -1)
			ant_horiz = false
		var prox_w := 16.0 + (8.0 if s + 1 == nsalas - 1 else 0.0)
		pos += dir * (w * 0.5 + 9.0 + prox_w * 0.5)
	# portas fechadas viram bloqueio
	for s in salas:
		if s.porta != null:
			bloqueios.append(s.porta)
	pontos["entrada"] = Vector3(caixas[0].get_center().x, 0, caixas[0].get_center().y - 2.0)
	var fim: Rect2 = salas[-1].rect
	pontos["chefe"] = Vector3(fim.get_center().x, 0, fim.get_center().y)
	# portal de saída na primeira sala
	var ps := Vector3(caixas[0].position.x + 3.0, 0, caixas[0].get_center().y + 2.0)
	estacao("portal", "Sair da masmorra", ps)
	var sai := portal(ps, Color(0.45, 0.75, 1.0), PI * 0.5)
	sai.scale = Vector3.ONE * 0.7
	fechar_masmorra()
	_otimizar(48.0)
	_gerar_minimapa()

# Arena dos Campeões: uma sala grande só, com o portal de saída
func montar_arena(t: int) -> void:
	tipo = "masmorra"
	tier = t
	andar = 1
	dados_mundo = D.MUNDOS[t]
	rng.seed = 9100 + t
	tem_agua = false
	tam = 400.0
	N = 2
	_grades()
	ambiente(dados_mundo.duplicate(), true)
	var breu := MeshInstance3D.new()
	var pl := PlaneMesh.new()
	pl.size = Vector2(400, 400)
	breu.mesh = pl
	var mb := StandardMaterial3D.new()
	mb.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mb.albedo_color = Color(0.02, 0.015, 0.02)
	breu.material_override = mb
	breu.position.y = -0.08
	add_child(breu)
	var r := Rect2(Vector2(-16, -16), Vector2(32, 32))
	caixas.append(r)
	salas.append({"rect": r, "ondas": 0, "chefe": false, "limpa": true, "porta": null})
	_sala(r, true)
	# pilares no meio para dar onde se esconder
	for k in 4:
		var a := PI * 0.25 + k * PI * 0.5
		var c := Vector2(cos(a), sin(a)) * 7.5
		oclusores.append([por("res://modelos/masmorra/pillar.gltf", Vector3(c.x, 0, c.y), 0.0, 1.0), c, 0.7])
		solidos.append([c, 0.6])
	pontos["entrada"] = Vector3(0, 0, 10)
	var ps := Vector3(r.position.x + 3.0, 0, 12.0)
	estacao("portal", "Sair da arena", ps)
	var sai := portal(ps, Color(0.45, 0.75, 1.0), PI * 0.5)
	sai.scale = Vector3.ONE * 0.7
	fechar_masmorra()
	_otimizar(48.0)
	_gerar_minimapa()

func _sala(r: Rect2, grande: bool) -> void:
	var piso := "floor_tile_large" if rng.randf() < 0.6 else "floor_tile_large_rocks"
	for x in range(int(r.position.x) + 2, int(r.end.x), 4):
		for y in range(int(r.position.y) + 2, int(r.end.y), 4):
			espalhar("res://modelos/masmorra/%s.gltf" % piso, _tr(Vector3(x, 0, y), 0.0, 1.0))
	# paredes em volta (as aberturas dos corredores ficam livres: parede só onde não tem caixa vizinha)
	_paredes_em_volta(r)
	# tochas nos cantos com luz
	var cantos := [r.position + Vector2(1.2, 1.2), Vector2(r.end.x - 1.2, r.position.y + 1.2), Vector2(r.position.x + 1.2, r.end.y - 1.2), r.end - Vector2(1.2, 1.2)]
	for k in cantos.size():
		var c: Vector2 = cantos[k]
		por("res://modelos/masmorra/pillar.gltf", Vector3(c.x, 0, c.y), 0.0, 1.0)
		solidos.append([c, 0.6])
		if k % 2 == 0 or grande:
			var luz := OmniLight3D.new()
			luz.light_color = Color(1.0, 0.6, 0.3)
			luz.light_energy = 2.1
			luz.omni_range = 12.0
			luz.position = Vector3(c.x, 3.0, c.y)
			luz.distance_fade_enabled = true
			luz.distance_fade_begin = 26.0
			luz.distance_fade_length = 6.0
			add_child(luz)
			tremular.append([luz, 2.1, randf() * 10.0])
			var fogo := _chama()
			fogo.position = Vector3(c.x, 2.6, c.y)
			add_child(fogo)
	_poeira_sala(r)
	# enfeites
	for k in 3:
		var q := Vector2(rng.randf_range(r.position.x + 2, r.end.x - 2), rng.randf_range(r.position.y + 2, r.end.y - 2))
		if q.distance_to(r.get_center()) < 4.0:
			continue
		var e: String = ["barrel_large", "crates_stacked", "rubble_large"][k % 3]
		oclusores.append([por("res://modelos/masmorra/%s.gltf" % e, Vector3(q.x, 0, q.y), rng.randf() * TAU, 1.0), q, 1.1])
		solidos.append([q, 0.8])
	if grande:
		por("res://modelos/masmorra/chest_gold.gltf", Vector3(r.get_center().x, 0, r.position.y + 2.5), 0.0, 1.3)
		for k in 2:
			por("res://modelos/masmorra/banner_patternA_red.gltf", Vector3(r.get_center().x + (k * 2 - 1) * 4.0, 0, r.position.y + 0.6), 0.0, 1.0)

# poeira dourada flutuando no ar da sala, acesa pelas tochas (Kenney Particle Pack CC0)
func _poeira_sala(r: Rect2) -> void:
	var g := Est.graficos()
	if g == 0:
		return
	var pt := GPUParticles3D.new()
	pt.amount = [0, 24, 44][g]
	pt.lifetime = 7.0
	pt.preprocess = 7.0
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(r.size.x * 0.45, 1.3, r.size.y * 0.45)
	pm.direction = Vector3(0, 1, 0)
	pm.spread = 180.0
	pm.initial_velocity_min = 0.03
	pm.initial_velocity_max = 0.12
	pm.gravity = Vector3(0, 0.01, 0)
	pm.turbulence_enabled = true
	pm.turbulence_noise_strength = 0.4
	pm.turbulence_noise_scale = 2.5
	pm.scale_min = 0.5
	pm.scale_max = 1.2
	var cs := Curve.new()
	cs.add_point(Vector2(0, 0))
	cs.add_point(Vector2(0.2, 1))
	cs.add_point(Vector2(0.8, 1))
	cs.add_point(Vector2(1, 0))
	var ct := CurveTexture.new()
	ct.curve = cs
	pm.scale_curve = ct
	pt.process_material = pm
	var q := QuadMesh.new()
	q.size = Vector2(0.11, 0.11)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.albedo_texture = load("res://texturas/fx/circle_05.png")
	m.albedo_color = Color(1.0, 0.78, 0.45, 0.9)
	q.material = m
	pt.draw_pass_1 = q
	pt.visibility_aabb = AABB(Vector3(-r.size.x * 0.5, -2, -r.size.y * 0.5), Vector3(r.size.x, 5, r.size.y))
	pt.position = Vector3(r.get_center().x, 1.6, r.get_center().y)
	add_child(pt)

func _corredor(r: Rect2) -> void:
	var horiz := r.size.x > r.size.y
	var n := int(max(r.size.x, r.size.y) / 4.0 + 0.5)
	for k in n:
		var c := r.position + (Vector2(2 + k * 4, 2) if horiz else Vector2(2, 2 + k * 4))
		espalhar("res://modelos/masmorra/floor_tile_large.gltf", _tr(Vector3(c.x, 0, c.y), 0.0, 1.0))
		for lado in [-1.0, 1.0]:
			var p := c + (Vector2(0, lado * 2.0) if horiz else Vector2(lado * 2.0, 0))
			espalhar("res://modelos/masmorra/wall.gltf", _tr(Vector3(p.x, 0, p.y), 0.0 if horiz else PI * 0.5, 1.0))

func _paredes_em_volta(r: Rect2) -> void:
	# lados: norte, sul, oeste, leste; pula o trecho do meio se algum corredor encosta ali (decidido depois)
	var meio := r.get_center()
	for x in range(int(r.position.x) + 2, int(r.end.x), 4):
		for y in [r.position.y, r.end.y]:
			if abs(x - meio.x) < 2.5:
				# abertura de porta possível: coloca parede baixa fora do caminho só se não houver corredor
				_parede_talvez(Vector2(x, y), 0.0)
				continue
			espalhar("res://modelos/masmorra/wall.gltf", _tr(Vector3(x, 0, y), 0.0, 1.0))
	for y in range(int(r.position.y) + 2, int(r.end.y), 4):
		for x in [r.position.x, r.end.x]:
			if abs(y - meio.y) < 2.5:
				_parede_talvez(Vector2(x, y), PI * 0.5)
				continue
			espalhar("res://modelos/masmorra/wall.gltf", _tr(Vector3(x, 0, y), PI * 0.5, 1.0))

var _talvez: Array = []
func _parede_talvez(q: Vector2, giro: float) -> void:
	_talvez.append([q, giro])

func _fechar_talvez() -> void:
	for t in _talvez:
		var q: Vector2 = t[0]
		var aberto := false
		for c in caixas:
			var r: Rect2 = c
			if r.size.x < 5.0 or r.size.y < 5.0: # é corredor
				if r.grow(0.6).has_point(q):
					aberto = true
		if not aberto:
			espalhar("res://modelos/masmorra/wall.gltf", _tr(Vector3(q.x, 0, q.y), t[1], 1.0))
	_talvez.clear()

func _grade_porta(r: Rect2) -> Node3D:
	var n := por("res://modelos/masmorra/wall_gated.gltf" if ResourceLoader.exists("res://modelos/masmorra/wall_gated.gltf") else "res://modelos/masmorra/wall_broken.gltf",
		Vector3(r.get_center().x, 0, r.get_center().y), 0.0 if r.size.x > r.size.y else PI * 0.5, 1.0)
	return n

func abrir_porta(s: Dictionary) -> void:
	if s.porta != null:
		bloqueios.erase(s.porta)
		if s.has("porta_no") and is_instance_valid(s.porta_no):
			var tw := create_tween()
			tw.tween_property(s.porta_no, "position:y", -4.2, 1.2)
		s.porta = null

func fechar_masmorra() -> void:
	_fechar_talvez()
	_fechar_espalhados({})

# ================= minimapa =================
# celular: o que é pequeno some longe (a névoa esconde) e o que é miúdo não faz sombra
func _otimizar(alcance: float) -> void:
	var g := Est.graficos()
	alcance *= [0.6, 0.8, 1.0][g]
	# luzes pontuais: somem de longe
	for l in find_children("*", "OmniLight3D", true, false):
		var ol := l as OmniLight3D
		ol.shadow_enabled = false
		ol.distance_fade_enabled = true
		ol.distance_fade_begin = [18.0, 28.0, 45.0][g]
		ol.distance_fade_length = 6.0
	for no in find_children("*", "GeometryInstance3D", true, false):
		if no is MultiMeshInstance3D or no is Label3D:
			continue
		var gi := no as GeometryInstance3D
		if gi.visibility_range_end > 0.0:
			continue
		var ab: AABB = (gi as VisualInstance3D).get_aabb()
		var t: float = (ab.size * gi.global_transform.basis.get_scale()).length()
		if t < 30.0:
			gi.visibility_range_end = alcance if t > 3.0 else alcance * 0.6
		if t < (1.4 if g >= 2 else 3.5):
			gi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func _gerar_minimapa() -> void:
	foto_cima = null
	var R := 256
	var img := Image.create(R, R, false, Image.FORMAT_RGBA8)
	var m: Dictionary = dados_mundo
	if tipo == "masmorra":
		img.fill(Color(0, 0, 0, 0))
		for c in caixas:
			var r: Rect2 = c
			for x in range(int(r.position.x), int(r.end.x)):
				for y in range(int(r.position.y), int(r.end.y)):
					var px := int((x + tam * 0.5) / tam * R)
					var py := int((y + tam * 0.5) / tam * R)
					if px >= 0 and py >= 0 and px < R and py < R:
						img.set_pixel(px, py, Color(0.55, 0.5, 0.45, 0.95))
	else:
		for py in R:
			for px in R:
				var x := (px + 0.5) / R * tam - tam * 0.5
				var z := (py + 0.5) / R * tam - tam * 0.5
				var h := altura(x, z)
				var c: Color = m.grama
				if mascara(m_praca, x, z) > 0.4:
					c = Color(0.62, 0.6, 0.56)
				elif mascara(m_estrada, x, z) > 0.4:
					c = m.terra.lightened(0.15)
				if tem_agua and h < nivel_agua:
					c = m.get("agua", Color(0.2, 0.4, 0.6)) if not lava else Color(1.0, 0.4, 0.1)
				var sombra := clampf((altura(x + 2, z + 2) - h) * 0.25, -0.25, 0.25)
				c = c.darkened(sombra) if sombra > 0 else c.lightened(-sombra)
				if h > 8.0:
					c = c.lerp(m.pedra, clampf((h - 8.0) / 10.0, 0.0, 0.8))
				img.set_pixel(px, py, c)
	minimapa_img = img
	minimapa = ImageTexture.create_from_image(img)

# foto de cima do lugar de verdade (câmera ortogonal), para o Mapa e o minimapa
func tirar_foto_cima(px: int) -> void:
	if foto_cima != null or _tirando_foto or tipo in ["masmorra", "livre"]: # Terras Livres: o minimapa desenhado basta (a água de cima saía listrada)
		return
	var regiao := Rect2(0, 0, 1, 1)
	_tirando_foto = true
	if mat_chao:
		mat_chao.set_shader_parameter("nuvens", 0.0)
	var vp := SubViewport.new()
	vp.size = Vector2i(px, px)
	vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	vp.msaa_3d = Viewport.MSAA_2X
	add_child(vp)
	var cam := Camera3D.new()
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	cam.size = regiao.size.x * tam
	cam.near = 1.0
	cam.far = 400.0
	var c := regiao.get_center() * tam - Vector2(tam, tam) * 0.5
	cam.position = Vector3(c.x, 150.0, c.y)
	cam.rotation = Vector3(-PI * 0.5, 0, 0)
	if _env:
		var en: Environment = _env.duplicate()
		en.fog_enabled = false
		en.glow_enabled = false
		en.tonemap_exposure = maxf(en.tonemap_exposure, 0.85)
		# à noite o mapa sai claro do mesmo jeito (só a foto, o mundo continua escuro)
		if _sol and _sol.light_energy < 0.7:
			en.tonemap_exposure *= clampf(0.9 / maxf(_sol.light_energy, 0.1), 1.0, 3.0)
			en.ambient_light_energy = maxf(en.ambient_light_energy, 0.9)
		cam.environment = en
	vp.add_child(cam)
	cam.current = true
	# de cima tudo aparece: tira o "some de longe" só durante a foto (e esconde nomes e balões)
	var guardados := []
	for no in find_children("*", "GeometryInstance3D", true, false):
		var gi := no as GeometryInstance3D
		if gi is Label3D:
			if gi.visible:
				guardados.append([gi, -1.0])
				gi.visible = false
		elif gi.visibility_range_end > 0.0 and not gi.has_meta("foto_fora"):
			guardados.append([gi, gi.visibility_range_end])
			gi.visibility_range_end = 0.0
	vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	await RenderingServer.frame_post_draw
	var img := vp.get_texture().get_image()
	for g in guardados:
		if is_instance_valid(g[0]):
			if float(g[1]) < 0.0:
				g[0].visible = true
			else:
				g[0].visibility_range_end = float(g[1])
	vp.queue_free()
	_tirando_foto = false
	if not is_instance_valid(self) or img == null or img.is_empty():
		return
	img.generate_mipmaps()
	foto_cima = ImageTexture.create_from_image(img)

func mapa_para_uv(p: Vector3) -> Vector2:
	return Vector2((p.x + tam * 0.5) / tam, (p.z + tam * 0.5) / tam)


# ================= TERRAS LIVRES (André 2026-12-16) =================
# "Eu queria que tudo continuasse igual como era o jogo e só adicionasse recursos": as Terras Livres são um lugar do
# jogo como a vila e os mundos (mesmo herói, pulo de rolamento, skills, mochila, luta e monstros do jogo). O chão é o
# campo de densidade de mundo_livre/terreno_liso.gd (cavar e pôr blocos na grade de 1 m) e as peças de construção de
# mundo_livre/pecas.gd; aqui o chão e as paredes saem da física (raio para baixo e esfera na altura do peito).
const TerrenoLivre = preload("res://mundo_livre/terreno_liso.gd")
const PecasLivres = preload("res://mundo_livre/pecas.gd")
const LIVRE_O := Vector3(-64, -12, -64) # o terreno vai de 0 a 128 m e a água em 12: aqui fica centrado e a água em 0
const LIVRE_ARVORES := ["CommonTree_1", "CommonTree_3", "CommonTree_5", "Pine_1", "Bush_Common", "Bush_Common_Flowers"]
var terreno = null
var pecas = null
var arvores_livres: Array = [] # [{no, i, arbusto}]
var _esferas := {}

func montar_livre(salvo: Dictionary) -> void:
	tipo = "livre"
	tier = 0
	dados_mundo = D.MUNDOS[0]
	tem_agua = true
	lava = false
	nivel_agua = 0.0
	tam = 128.0
	N = 128
	_grades()
	ambiente(dados_mundo.duplicate())
	terreno = TerrenoLivre.new()
	terreno.position = LIVRE_O
	add_child(terreno)
	terreno.preparar()
	terreno.material.set_shader_parameter("origem", LIVRE_O)
	terreno.carregar(salvo.get("terreno", {}))
	for j in N + 1:
		for i in N + 1:
			alt[idx(i, j)] = terreno.altura_em(i, j) + LIVRE_O.y
	var agua := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(700, 700)
	agua.mesh = pm
	var am := ShaderMaterial.new()
	am.shader = load("res://mundo_livre/agua_livre.gdshader")
	agua.material_override = am
	agua.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	agua.set_meta("foto_fora", true)
	add_child(agua)
	pecas = PecasLivres.new()
	add_child(pecas)
	pecas.preparar()
	var lp: Array = salvo.get("pecas", [])
	if int(salvo.get("versao", 3)) < 3: # saves da ilha separada: o terreno ia de 0 a 128 e a água em 12
		var conv := []
		for e in lp:
			if e is Array and e.size() >= 5:
				var c: Array = e.duplicate()
				c[1] = float(c[1]) + LIVRE_O.x
				c[2] = float(c[2]) + LIVRE_O.y
				c[3] = float(c[3]) + LIVRE_O.z
				conv.append(c)
		lp = conv
	pecas.carregar(lp)
	var tiradas: Dictionary = salvo.get("arvores_tiradas_d", {})
	_plantar_livre(tiradas)
	_cristais_livres(tiradas)
	_bichos_livres()
	var e := _nascer_livre()
	pontos["entrada"] = e
	# ninhos dos bichos do primeiro mundo, longe de onde ela chega
	rng.seed = 5150
	var lista: Array = dados_mundo.monstros
	var feitos := 0
	for k in 60:
		if feitos >= 7:
			break
		var q := Vector2(rng.randf_range(-52, 52), rng.randf_range(-52, 52))
		var h := altura(q.x, q.y)
		if h < nivel_agua + 0.8 or q.distance_to(Vector2(e.x, e.z)) < 28.0:
			continue
		ninhos.append({"pos": Vector3(q.x, h, q.y), "nv": nivel_em(q), "qtd": 2 + rng.randi() % 2, "raio": 6.0, "modelo": lista[rng.randi() % 5]})
		feitos += 1
	# guardião da caverna: no salão do fundo do morro (um chefe da ilha, mais forte que ela)
	var ps: Vector3 = Vector3(terreno.salao) + LIVRE_O
	ninhos.append({"pos": ps, "nv": mini(nivel_em(Vector2(ps.x, ps.z)) + 3, D.NIVEL_MAX), "qtd": 1, "raio": 2.0, "modelo": "aranha", "chefe": true, "caverna": true})
	# malha já pronta perto de onde ela chega; o resto monta em segundo plano
	# quem tem cama nasce do lado dela (renascer e Continuar); os ninhos continuam onde eram
	for ce in salvo.get("estacoes", []):
		if ce is Array and ce.size() >= 5 and str(ce[0]) == "cama":
			var pc := Vector3(float(ce[1]), float(ce[2]), float(ce[3]))
			e = pc + Basis(Vector3.UP, float(ce[4])) * Vector3(0, 0, 1.3)
			e.y = pc.y + 0.1
			pontos["entrada"] = e
	var el: Vector3 = e - LIVRE_O
	terreno.foco = el
	var perto := []
	var sl: Vector3 = terreno.salao
	for k in terreno.todos():
		var meio: Vector3 = Vector3(k) * terreno.N + Vector3.ONE * terreno.N * 0.5
		# o salão do guardião sai já pronto: ele nasce e anda no chão da caverna, não em cima do morro
		var no_salao: bool = absf(meio.x - sl.x) < terreno.N * 0.5 + 6.0 and absf(meio.y - sl.y) < terreno.N * 0.5 + 6.0 and absf(meio.z - sl.z) < terreno.N * 0.5 + 6.0
		if meio.distance_to(el) < 30.0 or no_salao:
			perto.append(k)
		else:
			terreno.pedir_malha(k)
	terreno.montar_ja(perto)
	_gerar_minimapa()

func _nascer_livre() -> Vector3:
	for r in range(0, 40, 2):
		for a in 12:
			var x: float = -22.0 + cos(a * TAU / 12.0) * r
			var z: float = sin(a * TAU / 12.0) * r
			var h := altura(x, z)
			if h < nivel_agua + 2.0:
				continue
			var plano := true
			for o in [Vector2(2, 0), Vector2(-2, 0), Vector2(0, 2), Vector2(0, -2)]:
				if absf(altura(x + o.x, z + o.y) - h) > 0.8:
					plano = false
			if plano:
				return Vector3(x, h, z)
	return Vector3(-24, 8, 0)

func _plantar_livre(tiradas: Dictionary) -> void:
	# as mesmas árvores da ilha de antes (mesma semente e mesmos números, para o save das cortadas valer)
	var r := RandomNumberGenerator.new()
	r.seed = 7071
	var n := 0
	for i in 220:
		var x := r.randf_range(10.0, terreno.LX - 10.0)
		var z := r.randf_range(10.0, terreno.LZ - 10.0)
		var qual: String = LIVRE_ARVORES[r.randi() % LIVRE_ARVORES.size()]
		var giro := r.randf() * TAU
		var esc := r.randf_range(0.8, 1.25)
		var h: float = terreno.altura_em(x, z)
		if h < terreno.AGUA + 1.5 or terreno.base_mat[clampi(int(round(x)), 0, terreno.LX) + clampi(int(round(z)), 0, terreno.LZ) * (terreno.LX + 1)] != terreno.NATURAL:
			continue
		if Vector2(x, z).distance_to(Vector2(42, 64)) < 8.0:
			continue
		if terreno.oco_embaixo(x, z): # boca de caverna: árvore não fica no ar
			continue
		n += 1
		if n > 90:
			break
		arvore_params[i] = [qual, Vector3(x, h - 0.15, z) + LIVRE_O, giro, esc, ""]
		if tiradas.has(i):
			if not qual.begins_with("Bush"):
				tocos_livres[i] = toco_livre(Vector3(x, h - 0.15, z) + LIVRE_O, esc, qual, giro)
			continue
		arvore_livre(qual, Vector3(x, h - 0.15, z) + LIVRE_O, giro, esc, i)
	# pedras soltas (picareta) e flores e cogumelos (colher com a mão), espalhados pela grama
	var rp := RandomNumberGenerator.new()
	rp.seed = 7073
	var feitas := {"rocha": 0, "flor": 0}
	for k in 400:
		var tipo_c := "rocha" if k % 3 == 0 else "flor"
		if feitas[tipo_c] >= (24 if tipo_c == "rocha" else 40):
			continue
		var x := rp.randf_range(8.0, terreno.LX - 8.0)
		var z := rp.randf_range(8.0, terreno.LZ - 8.0)
		var giro := rp.randf() * TAU
		var esc := rp.randf_range(0.55, 0.85) if tipo_c == "rocha" else rp.randf_range(0.8, 1.2)
		var qual: String = ["Rock_Medium_1", "Rock_Medium_2", "Rock_Medium_3"][k % 3] if tipo_c == "rocha" else ["Flower_3_Group", "Mushroom_Common", "Flower_3_Group"][k % 3]
		var h: float = terreno.altura_em(x, z)
		if h < terreno.AGUA + 1.3 or terreno.oco_embaixo(x, z):
			continue
		var bm: int = terreno.base_mat[clampi(int(round(x)), 0, terreno.LX) + clampi(int(round(z)), 0, terreno.LZ) * (terreno.LX + 1)]
		if bm != terreno.NATURAL and not (tipo_c == "rocha" and bm == terreno.ROCHA):
			continue
		if Vector2(x, z).distance_to(Vector2(42, 64)) < 6.0:
			continue
		var idc: int = (2000 if tipo_c == "rocha" else 3000) + feitas[tipo_c]
		feitas[tipo_c] += 1
		arvore_params[idc] = [qual, Vector3(x, h - 0.1, z) + LIVRE_O, giro, esc, tipo_c]
		if tiradas.has(idc):
			continue
		coisa_livre(tipo_c, qual, Vector3(x, h - 0.1, z) + LIVRE_O, giro, esc, idc)

	# flora nova (André 2026-12-16: mistura de Minecraft e Survivalcraft): coqueiros na praia, salgueiros na beira,
	# bétulas na grama e árvores secas no morro de pedra (a seca dá Madeira Seca). Sorteio próprio: as de antes não mudam.
	var rf := RandomNumberGenerator.new()
	rf.seed = 7076
	var cotas := {"praia": 14, "beira": 6, "betula": 10, "seca": 6}
	var feitos_f := {"praia": 0, "beira": 0, "betula": 0, "seca": 0}
	var tipos_f := ["praia", "beira", "betula", "seca"]
	var id_f := 4000
	for k in 2000:
		var tf: String = tipos_f[k % 4]
		if feitos_f[tf] >= cotas[tf]:
			continue
		var x := rf.randf_range(5.0, terreno.LX - 5.0)
		var z := rf.randf_range(5.0, terreno.LZ - 5.0)
		var giro := rf.randf() * TAU
		var esc := rf.randf_range(0.85, 1.15)
		var nq := rf.randi() % 3
		var h: float = terreno.altura_em(x, z)
		var bm: int = terreno.base_mat[clampi(int(round(x)), 0, terreno.LX) + clampi(int(round(z)), 0, terreno.LZ) * (terreno.LX + 1)]
		var serve := false
		var qual := ""
		match tf:
			"praia":
				serve = h >= terreno.AGUA + 0.35 and h <= terreno.AGUA + 1.6 and bm in [terreno.NATURAL, terreno.AREIA]
				qual = ["n2/PalmTree_1", "n2/PalmTree_2", "n2/PalmTree_3"][nq]
			"beira":
				serve = h >= terreno.AGUA + 1.4 and h <= terreno.AGUA + 2.6 and bm == terreno.NATURAL
				qual = ["n2/Willow_1", "n2/Willow_2", "n2/Willow_1"][nq]
			"betula":
				serve = h >= terreno.AGUA + 3.0 and bm == terreno.NATURAL
				qual = ["n2/BirchTree_1", "n2/BirchTree_2", "n2/BirchTree_Autumn_1"][nq]
			"seca":
				serve = h >= terreno.AGUA + 2.0 and bm == terreno.ROCHA
				qual = ["DeadTree_1", "DeadTree_3", "n2/CommonTree_Dead_1"][nq]
		if not serve or terreno.oco_embaixo(x, z) or Vector2(x, z).distance_to(Vector2(42, 64)) < 7.0:
			continue
		var pw := Vector3(x, h - 0.15, z) + LIVRE_O
		var perto := false
		for ap in arvore_params.values():
			if (ap[1] as Vector3).distance_to(pw) < 2.6:
				perto = true
				break
		if perto:
			continue
		feitos_f[tf] += 1
		arvore_params[id_f] = [qual, pw, giro, esc, ""]
		if tiradas.has(id_f):
			tocos_livres[id_f] = toco_livre(pw, esc, qual, giro)
		else:
			arvore_livre(qual, pw, giro, esc, id_f)
		id_f += 1

	# arbustos de frutinhas (dão Frutas Silvestres, que curam) e vitórias-régias na água rasa: outro sorteio, ids 5000+
	var rb := RandomNumberGenerator.new()
	rb.seed = 7077
	var n_fr := 0
	var n_vr := 0
	for k in 1500:
		if n_fr >= 9 and n_vr >= 16:
			break
		var x := rb.randf_range(5.0, terreno.LX - 5.0)
		var z := rb.randf_range(5.0, terreno.LZ - 5.0)
		var giro := rb.randf() * TAU
		var esc := rb.randf_range(0.85, 1.2)
		var h: float = terreno.altura_em(x, z)
		if k % 2 == 0:
			if n_fr >= 9 or h < terreno.AGUA + 2.0 or terreno.oco_embaixo(x, z):
				continue
			var bm: int = terreno.base_mat[clampi(int(round(x)), 0, terreno.LX) + clampi(int(round(z)), 0, terreno.LZ) * (terreno.LX + 1)]
			if bm != terreno.NATURAL or Vector2(x, z).distance_to(Vector2(42, 64)) < 7.0:
				continue
			var pw := Vector3(x, h - 0.1, z) + LIVRE_O
			var perto := false
			for ap in arvore_params.values():
				if (ap[1] as Vector3).distance_to(pw) < 2.2:
					perto = true
					break
			if perto:
				continue
			var idb := 5000 + n_fr
			n_fr += 1
			arvore_params[idb] = ["n2/BushBerries_1", pw, giro, esc, ""]
			if not tiradas.has(idb):
				arvore_livre("n2/BushBerries_1", pw, giro, esc, idb)
		else:
			if n_vr >= 16 or h > terreno.AGUA - 0.3 or h < terreno.AGUA - 1.4:
				continue
			var vr := por(nat("n2/Lilypad"), Vector3(x, terreno.AGUA + 0.03, z) + LIVRE_O, giro, esc * float(ESCALA_MODELO.Lilypad))
			for mi in vr.find_children("*", "MeshInstance3D", true, false):
				(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			n_vr += 1

# bichos mansos da ilha (os do pasto da vila de antes, Quaternius CC0): ovelhas, vaca, porco, lhama e galinhas
var animais_livres: Array = [] # [{no, tipo, tosquia}]
func _bichos_livres() -> void:
	var r := RandomNumberGenerator.new()
	r.seed = 7074
	var lista := [["Sheep", 0.22], ["Sheep", 0.22], ["Sheep", 0.22], ["Cow", 0.27], ["Pig", 0.22], ["Llama", 0.26], ["galinha", 0], ["galinha", 0], ["galinha", 0], ["galinha", 0]]
	# cavalo selvagem (o último da lista: o save dos bichos guarda pela ordem); depois de domado vira a montaria dela
	if String(Est.s.get("cavalo", "")) == "":
		lista.append(["Horse", 0.27])
	var feitos := 0
	for k in 300:
		if feitos >= lista.size():
			break
		var x := r.randf_range(20.0, terreno.LX - 20.0)
		var z := r.randf_range(20.0, terreno.LZ - 20.0)
		var h: float = terreno.altura_em(x, z)
		if h < terreno.AGUA + 1.5 or terreno.base_mat[clampi(int(round(x)), 0, terreno.LX) + clampi(int(round(z)), 0, terreno.LZ) * (terreno.LX + 1)] != terreno.NATURAL:
			continue
		var bi: Array = lista[feitos]
		var p := Vector3(x, h, z) + LIVRE_O
		animais_livres.append(criar_bicho(String(bi[0]), p))
		feitos += 1
	n_bichos_base = animais_livres.size()

# um bicho manso das Terras Livres (os do começo e os filhotes da criação)
const ESC_BICHO := {"Sheep": 0.22, "Cow": 0.27, "Pig": 0.22, "Llama": 0.26, "Horse": 0.27, "galinha": 0.0}
var n_bichos_base := 0 # os primeiros da lista são os do começo (o save guarda pela ordem); depois vêm os filhotes
func criar_bicho(tp: String, p: Vector3) -> Dictionary:
	var no: Node3D
	if tp == "galinha":
		var b := Bicho.new()
		add_child(b)
		b.montar(cena("res://modelos/monstros/blob_chicken.gltf"), p, self)
		no = b
	else:
		var an := Animal.new()
		add_child(an)
		var arq_a := "res://modelos/montaria/Horse.fbx" if tp == "Horse" else "res://modelos/animais/%s.fbx" % tp
		an.montar(cena(arq_a), float(ESC_BICHO.get(tp, 0.22)), p, self, tp == "Cow" or tp == "Horse")
		no = an
	return {"no": no, "tipo": tp, "tosquia": 0.0, "amizade": 0, "segue": false}

# pedra solta ou flor/cogumelo: entra na mesma lista das árvores (botão de ação, mira e volta depois de 10 minutos)
func coisa_livre(tipo_c: String, qual: String, pos: Vector3, giro: float, esc: float, i: int) -> Dictionary:
	var no: Node3D
	if qual == "cristal":
		no = _cristal(esc)
		no.position = pos
		no.rotation.y = giro
		add_child(no)
	else:
		var caminho := "res://modelos/natureza/%s.gltf" % qual
		if not ResourceLoader.exists(caminho):
			return {}
		no = por(caminho, pos, giro, esc)
	var corpo := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var sf := SphereShape3D.new()
	if tipo_c == "rocha":
		sf.radius = 0.6
		cs.position.y = 0.35
	else: # flor não segura ninguém, mas a mira acha
		corpo.collision_layer = 2
		corpo.collision_mask = 0
		sf.radius = 0.45
		cs.position.y = 0.3
	cs.shape = sf
	corpo.add_child(cs)
	no.add_child(corpo)
	corpo.set_meta("arvore", i)
	var a := {"no": no, "i": i, "arbusto": tipo_c == "flor", "tipo": tipo_c, "qual": qual}
	arvores_livres.append(a)
	return a

# cristal roxo das cavernas (montado aqui): pontas de seis lados que brilham no escuro
static var _mat_cristal: StandardMaterial3D
func _cristal(esc: float) -> Node3D:
	if _mat_cristal == null:
		_mat_cristal = StandardMaterial3D.new()
		_mat_cristal.albedo_color = Color(0.62, 0.35, 0.95)
		_mat_cristal.metallic = 0.2
		_mat_cristal.roughness = 0.15
		_mat_cristal.emission_enabled = true
		_mat_cristal.emission = Color(0.55, 0.25, 1.0)
		_mat_cristal.emission_energy_multiplier = 1.6
	var raiz := Node3D.new()
	var r := RandomNumberGenerator.new()
	r.seed = int(esc * 1000.0)
	for k in 6:
		var c := CylinderMesh.new()
		var alto := r.randf_range(0.35, 0.95) * esc
		c.top_radius = 0.0
		c.bottom_radius = r.randf_range(0.07, 0.13) * esc
		c.height = alto
		c.radial_segments = 6
		c.rings = 1
		var mi := MeshInstance3D.new()
		mi.mesh = c
		mi.material_override = _mat_cristal
		var a := k * TAU / 6.0 + r.randf() * 0.5
		var off := 0.0 if k == 0 else r.randf_range(0.12, 0.3) * esc
		mi.position = Vector3(cos(a) * off, alto * 0.42, sin(a) * off)
		mi.rotation = Vector3(r.randf_range(-0.45, 0.45), 0, r.randf_range(-0.45, 0.45)) if k > 0 else Vector3.ZERO
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		raiz.add_child(mi)
	return raiz

# cristais no chão das cavernas (ids 6000+): quebram com a picareta e dão ametista
func _cristais_livres(tiradas: Dictionary) -> void:
	var t = terreno
	var nxz: int = (t.LX + 1) * (t.LZ + 1)
	var chaves: Array = t.caverna.keys()
	chaves.sort()
	var r := RandomNumberGenerator.new()
	r.seed = 7078
	var postos: Array = []
	for tentativa in 3000:
		if postos.size() >= 10 or chaves.is_empty():
			break
		var idc: int = chaves[r.randi() % chaves.size()]
		var y: int = idc / nxz
		var resto: int = idc % nxz
		var z: int = resto / (t.LX + 1)
		var x: int = resto % (t.LX + 1)
		if y < 2 or float(t.caverna[idc]) > -0.4:
			continue
		if t.solido(Vector3i(x, y, z)) or not t.solido(Vector3i(x, y - 1, z)) or t.solido(Vector3i(x, y + 1, z)):
			continue
		if t.altura_em(x, z) - y < 3.5: # bem dentro, longe da boca
			continue
		var pw := Vector3(x, y - 0.5, z) + LIVRE_O
		var longe := true
		for q in postos:
			if (q as Vector3).distance_to(pw) < 4.0:
				longe = false
				break
		if not longe:
			continue
		var i := 6000 + postos.size()
		postos.append(pw)
		var esc := r.randf_range(0.9, 1.3)
		arvore_params[i] = ["cristal", pw, r.randf() * TAU, esc, "rocha"]
		if not tiradas.has(i):
			coisa_livre("rocha", "cristal", pw, float(arvore_params[i][2]), esc, i)

var arvore_params := {} # i -> [modelo, posição, giro, escala, tipo] (para nascer de novo no meio do jogo)
var tocos_livres := {} # i -> toco da árvore cortada (some quando ela nasce de novo)

# a árvore (ou pedra, ou flor) i nasce de novo no lugar de antes, com um crescimento rápido
func renascer_livre(i: int) -> Dictionary:
	if not arvore_params.has(i):
		return {}
	var pa: Array = arvore_params[i]
	if tocos_livres.has(i):
		if is_instance_valid(tocos_livres[i]):
			tocos_livres[i].queue_free()
		tocos_livres.erase(i)
	var a: Dictionary = arvore_livre(pa[0], pa[1], pa[2], pa[3], i) if String(pa[4]) == "" else coisa_livre(pa[4], pa[0], pa[1], pa[2], pa[3], i)
	if not a.is_empty():
		var no: Node3D = a.no
		var esc_f: Vector3 = no.scale
		no.scale = esc_f * 0.1
		no.create_tween().tween_property(no, "scale", esc_f, 1.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	return a

# uma árvore ou arbusto da ilha que dá para cortar (as da semente e as que nascem de muda plantada)
func arvore_livre(qual: String, pos: Vector3, giro: float, esc: float, i: int) -> Dictionary:
	var caminho := nat(qual) if qual.begins_with("n2/") else "res://modelos/natureza/%s.gltf" % qual
	if not ResourceLoader.exists(caminho):
		return {}
	var no := por(caminho, pos, giro, esc * (float(ESCALA_MODELO.get(qual.substr(3), 1.0)) if qual.begins_with("n2/") else 1.0))
	if i >= 4000: # flora nova da ilha: some de muito longe (o celular agradece)
		for mi in no.find_children("*", "MeshInstance3D", true, false):
			(mi as MeshInstance3D).visibility_range_end = 85.0
	var arbusto := qual.begins_with("Bush") or qual.begins_with("n2/Bush")
	var corpo := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	if arbusto: # não segura ninguém, mas a mira acha
		corpo.collision_layer = 2
		corpo.collision_mask = 0
		var sf := SphereShape3D.new()
		sf.radius = 0.7
		cs.shape = sf
		cs.position.y = 0.5
	else:
		var cil := CylinderShape3D.new()
		cil.radius = 0.35
		cil.height = 4.0
		cs.shape = cil
		cs.position.y = 2.0
	corpo.add_child(cs)
	no.add_child(corpo)
	corpo.set_meta("arvore", i)
	var a := {"no": no, "i": i, "arbusto": arbusto, "tipo": "arbusto" if arbusto else "arvore", "qual": qual}
	arvores_livres.append(a)
	return a

# chão de verdade: o primeiro chão (terra, bloco ou peça) de um degrau acima dos pés para baixo
func _chao_livre(pos: Vector3) -> float:
	var w := get_world_3d()
	if w == null:
		return altura(pos.x, pos.z)
	var st := w.direct_space_state
	var de := pos + Vector3(0, 1.15, 0)
	var r := st.intersect_ray(PhysicsRayQueryParameters3D.create(de, Vector3(pos.x, -40.0, pos.z), 1))
	if not r.is_empty():
		return (r.position as Vector3).y
	# começou dentro do chão (ponto sem altura) ou a malha ainda não saiu: de cima
	r = st.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(pos.x, 60.0, pos.z), Vector3(pos.x, -40.0, pos.z), 1))
	if not r.is_empty():
		return (r.position as Vector3).y
	return altura(pos.x, pos.z)

# não atravessa parede, bloco nem tronco: uma esfera na altura do peito (degrau de até 1 bloco ela sobe sozinha)
func _limitar_livre(p: Vector3, raio: float, alt := 1.12, mascara := 1) -> Vector3:
	var lim := tam * 0.5 - 3.0
	p.x = clampf(p.x, -lim, lim)
	p.z = clampf(p.z, -lim, lim)
	var w := get_world_3d()
	if w == null:
		return p
	var sf: SphereShape3D = _esferas.get(raio)
	if sf == null:
		sf = SphereShape3D.new()
		sf.radius = raio
		_esferas[raio] = sf
	var q := PhysicsShapeQueryParameters3D.new()
	q.shape = sf
	q.collision_mask = mascara
	var st := w.direct_space_state
	for k in 4:
		var c := p + Vector3(0, alt + raio, 0)
		q.transform = Transform3D(Basis(), c)
		var info := st.get_rest_info(q)
		if info.is_empty():
			break
		var pt: Vector3 = info.point
		var d := Vector2(c.x - pt.x, c.z - pt.z)
		if d.length() < 0.001:
			var nn: Vector3 = info.normal
			d = Vector2(nn.x, nn.z)
			if d.length() < 0.001:
				break
			d = d.normalized() * 0.001
		var falta := raio - d.length() + 0.01
		if falta <= 0.0:
			break
		var dn := d.normalized() * falta
		p += Vector3(dn.x, 0, dn.y)
	return p

# toco da árvore cortada (fica até ela nascer de novo)
var _mat_toco: StandardMaterial3D
var _mat_corte: StandardMaterial3D
const FatiaArvore = preload("res://mundo_livre/fatia_arvore.gd")
# escala que o modelo leva além da escala da árvore (os do pacote n2/ vêm pequenos)
func escala_modelo(qual: String) -> float:
	return float(ESCALA_MODELO.get(qual.substr(3), 1.0)) if qual.begins_with("n2/") else 1.0

# altura do corte no espaço do modelo (fatia_arvore.gd): o toco sai uns 0,35 m do chão
func corte_arvore(qual: String) -> float:
	return FatiaArvore.CORTE_M / escala_modelo(qual)

# toco feito do pé da própria árvore (mesma casca, corte claro por cima), como no Age of Embers. esc_total = a escala
# do nó da árvore. null se o modelo não tem o que cortar.
func toco_arvore(qual: String, pos: Vector3, giro: float, esc_total: float) -> Node3D:
	if qual == "" or qual.begins_with("Bush") or qual.begins_with("n2/Bush"):
		return null
	var caminho := nat(qual)
	if not ResourceLoader.exists(caminho):
		return null
	var t: Node3D = FatiaArvore.montar(caminho, cena(caminho), corte_arvore(qual), false)
	if t == null:
		return null
	add_child(t)
	t.position = pos
	t.rotation.y = giro
	t.scale = Vector3.ONE * esc_total
	for mi in t.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).visibility_range_end = 70.0
	return t

func toco_livre(pos: Vector3, esc: float, qual := "", giro := 0.0) -> Node3D:
	var feito := toco_arvore(qual, pos, giro, esc * escala_modelo(qual))
	if feito != null:
		return feito
	if _mat_toco == null:
		_mat_toco = StandardMaterial3D.new()
		_mat_toco.albedo_texture = load("res://mundo_livre/tex/medieval_wood.jpg")
		_mat_toco.albedo_color = Color(0.55, 0.4, 0.3)
		_mat_toco.uv1_scale = Vector3(1.5, 0.6, 1)
		_mat_toco.roughness = 0.9
		_mat_corte = StandardMaterial3D.new()
		_mat_corte.albedo_color = Color(0.86, 0.7, 0.48)
		_mat_corte.roughness = 0.85
	var raiz := Node3D.new()
	add_child(raiz)
	raiz.position = pos
	var r := 0.3 * esc
	var c := CylinderMesh.new()
	c.top_radius = r
	c.bottom_radius = r * 1.3
	c.height = 0.55 * esc
	c.radial_segments = 10
	var mi := MeshInstance3D.new()
	mi.mesh = c
	mi.material_override = _mat_toco
	mi.position.y = c.height * 0.5
	raiz.add_child(mi)
	var tampa := CylinderMesh.new()
	tampa.top_radius = r * 0.92
	tampa.bottom_radius = r * 0.92
	tampa.height = 0.03
	tampa.radial_segments = 10
	var mt := MeshInstance3D.new()
	mt.mesh = tampa
	mt.material_override = _mat_corte
	mt.position.y = c.height + 0.005
	mt.rotation.z = 0.08
	raiz.add_child(mt)
	return raiz

func local_livre(p: Vector3) -> Vector3:
	return p - LIVRE_O
