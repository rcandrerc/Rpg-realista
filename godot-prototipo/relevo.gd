extends Node3D
# Relevo do mapa (pedido do André 2026-11-05: "o negócio está muito reto"): a montanha e os lagos.
# As alturas vêm do terreno.gd (a mesma conta do servidor, shared/relevo.js); aqui só se desenha:
# - montanha: malha da grade de alturas, grama nas partes deitadas e pedra (projeção nos 3 eixos) nas encostas;
# - lago: leito de lama que desce até o fundo e a água por cima (montanha.gdshader, leito.gdshader, agua.gdshader).
# O chão plano (main.gd montar_chao) abre um buraco onde tem lago (chao.gdshader, uniforms lago_*).

var T # terreno.gd
var env: Environment # névoa: fica mais fina quando a câmera sobe (vista do alto da montanha)
const NEVOA := 0.0075

var _buraco: Callable # caverna.gd buraco_na_montanha: quadrados da montanha que a boca da caverna substitui
var _chao_mat0: ShaderMaterial
func _init(terreno, chao_mat: ShaderMaterial, grama_tex: Texture2D, buraco := Callable()) -> void:
	T = terreno
	name = "Relevo"
	_buraco = buraco
	_chao_mat0 = chao_mat
	if not T.monte.is_empty():
		_montanha(grama_tex)
	var t_guarda := Time.get_ticks_msec()
	var gl = Guarda.ler(GUARDA, Guarda.chave(GUARDA_VERSAO))
	_guarda_lagos = gl if typeof(gl) == TYPE_DICTIONARY else {}
	var novos := {}
	for L in T.lagos:
		_lago(L, novos)
	Engine.set_meta("guarda_lagos", [0 if not novos.is_empty() else 1, Time.get_ticks_msec() - t_guarda]) # registro da entrada (lentidao.gd)
	if not novos.is_empty(): # faltou algum lago na guarda (mapa mudou, primeira abertura): grava todos
		_guarda_lagos.merge(novos, true)
		Guarda.gravar(GUARDA, Guarda.chave(GUARDA_VERSAO), _guarda_lagos)
	_guarda_lagos = {}
	_juncos(terreno.m.get("juncos", []))
	_buracos_no_chao(chao_mat)
	_copas_ao_longe(chao_mat)

func _ready() -> void:
	for we in get_parent().find_children("*", "WorldEnvironment", false, false):
		env = we.environment

# Vista do alto (direção de arte): quem sobe a montanha ganha a vista. Acima de ~15 m a névoa cai ~63%, a câmera
# enxerga até 1200 m (o chão vai até 1500 m do centro, com a mata continuando) e a névoa apaga o longe aos poucos:
# a 1200 m sobra uns 3% do chão, então não tem corte para o vazio. As copas simples (copas_simples) só ligam no alto.
const LONGE_CAMERA := 1200.0
# qualidade gráfica (grafico.gd): na Baixa e na Média a névoa fecha um pouco e a câmera enxerga menos longe
var nevoa_mult := 1.0
var ceu_limpo := 1.0 # 0,6 depois da última missão da história (nevoa.gd): a Névoa acabou
var longe_mult := 1.0
func _process(_dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(_dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:relevo", us_parte)
		if us_parte >= 1000:
			L_parte.ev("relevo", t0_parte)

func _process_parte(_dt: float) -> void:
	var cam := get_viewport().get_camera_3d()
	if env == null or cam == null:
		return
	# visão do alto do Travar câmera (camera_heroi.gd, André 2026-11-15): a câmera sobe ~10 m só para olhar o herói de
	# cima; não é "subir a montanha". Sem descontar, ligava a vista de 1200 m e as copas da mata inteira (~1,3 milhão de
	# triângulos a mais na tela, medido na vila)
	var sobe: float = float(cam.get_meta("sobe_iso", 0.0))
	var k := clampf((cam.global_position.y - sobe - 8.0) / 22.0, 0.0, 1.0)
	k = k * k * (3.0 - 2.0 * k)
	# FPS (09/12, perfil do combate online): a névoa e o alcance da câmera iam para a placa de vídeo todo quadro, mesmo
	# iguais (no chão k é 0 e os números não mudam). Só manda quando o número guardado (32 bits, comparado já
	# arredondado do jeito que fica guardado) seria outro
	var dens_nevoa: float = NEVOA * nevoa_mult * ceu_limpo * (1.0 - 0.63 * k)
	if cam.get_meta("cima2d", false): # vista de cima do construir (camera_heroi.gd cima): sem névoa, a cidade nítida
		dens_nevoa = 0.0
	if env.fog_density != Vector3(dens_nevoa, 0.0, 0.0).x:
		env.fog_density = dens_nevoa
	var longe_cam: float = lerpf(400.0, LONGE_CAMERA, k) * longe_mult
	if cam.far != Vector3(longe_cam, 0.0, 0.0).x:
		cam.far = longe_cam
	# 2026-11-09: no mundo grande o chão sobe; o que conta é a câmera alta em relação ao chão embaixo dela (antes, num
	# morro, a câmera passava de 7 m e as copas de longe apareciam em cima do herói)
	var alto: bool = cam.global_position.y - sobe - float(T.altura_montanha(cam.global_position.x, cam.global_position.z)) > 9.0
	for c in _copas:
		c.visible = alto

# Chão visto de longe (direção de arte 2026-11-05: nada de desenho do minimapa colado no chão). Passando de ~75 m da
# câmera, o chão continua sendo a mesma grama de perto; a máscara relevo/longe.png (client/exportar-godot/longe.mjs)
# diz onde tem mata (a copa vista de cima, pintada com a textura da folha das árvores) e onde tem trilha (terra a
# 50%). Fora do quadrado da máscara é tudo mata, até o horizonte.
var _chao_mat: ShaderMaterial
func _copas_ao_longe(mat: ShaderMaterial) -> void:
	_chao_mat = mat
	var lg: Dictionary = T.m.get("longe", {})
	if mat == null or lg.is_empty() or not ResourceLoader.exists("res://relevo/longe.png"):
		return
	mat.set_shader_parameter("longe_tex", load("res://relevo/longe.png"))
	mat.set_shader_parameter("longe_area", Vector3(float(lg.x0), float(lg.z0), float(lg.tam)))
	mat.set_shader_parameter("longe_ligado", 1.0)

# Copas simples ao longe: as árvores de verdade somem a 80 m (desempenho). Do alto, cada árvore da mata ganha uma copa
# de ~70 triângulos no mesmo lugar, tamanho e tom (copa_longe.gdshader encolhe as que estão a menos de 76 m, onde a
# árvore de verdade ainda aparece). Só ligam com a câmera no alto (_process).
var _copas: Array = []
func copas_simples(arvores: Dictionary, malhas: Dictionary) -> void:
	var por_tipo := {}
	for pos in arvores:
		var a: Dictionary = arvores[pos]
		if not a.has("copa"):
			continue
		var v: int = a.v
		if not por_tipo.has(v):
			por_tipo[v] = []
		por_tipo[v].append(a)
	var sh := load("res://copa_longe.gdshader")
	# a mata de fora do mapa andável (mundo.copas_fora): copas sem árvore de verdade, então não encolhem perto
	var cores := []
	for pos in arvores:
		if arvores[pos].has("copa") and cores.size() < 64:
			cores.append(arvores[pos].copa[2])
	var fora := {}
	var rng := RandomNumberGenerator.new()
	for c in T.m.get("copas_fora", []):
		var v := int(c[3])
		rng.seed = hash(Vector2(c[0], c[1]))
		var sc := float(c[2])
		var b := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(sc * rng.randf_range(0.9, 1.1), sc * rng.randf_range(0.88, 1.15), sc * rng.randf_range(0.9, 1.1)))
		var x := float(c[0])
		var z := float(c[1])
		if not fora.has(v):
			fora[v] = []
		fora[v].append({"t": Transform3D(b, Vector3(x, T.altura_montanha(x, z), z)), "copa": [null, 0, cores[rng.randi() % cores.size()] if cores.size() > 0 else Color(0.6, 0.7, 0.45)]})
	for grupo in [por_tipo, fora]:
		for v in grupo:
			_grupo_de_copas(grupo[v], malhas.get("copa_%d" % v), sh, grupo == fora, v)
	if _folha and _chao_mat:
		_chao_mat.set_shader_parameter("folha_tex", _folha)

var _folha: Texture2D
func _grupo_de_copas(lista: Array, malha: Mesh, sh: Shader, _sem_arvore: bool, v: int) -> void:
	if malha == null or lista.is_empty():
		return
	var m0 = malha.surface_get_material(0)
	if _folha == null and m0 is BaseMaterial3D:
		_folha = m0.albedo_texture
	var mat := ShaderMaterial.new()
	mat.shader = sh
	if _folha:
		mat.set_shader_parameter("folha_tex", _folha)
	# a mata da borda (sem árvore de verdade) também encolhe perto: o herói agora anda até ela pelo mundo grande
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = _malha_copa(malha.get_aabb(), v)
	mm.instance_count = lista.size()
	for i in lista.size():
		mm.set_instance_transform(i, lista[i].t)
		mm.set_instance_color(i, lista[i].copa[2])
		if not _sem_arvore: # a árvore de verdade sabe onde está a copa de longe dela: cortada, a copa de longe some junto
			lista[i]["longe"] = [mm, i]
	var g := MultiMeshInstance3D.new()
	g.multimesh = mm
	g.material_override = mat
	g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.visible = false
	add_child(g)
	_copas.append(g)

# copa de longe: uma bola amassada de 9 fatias x 5 andares dentro da caixa da copa de verdade, com o raio variando
# (nada de bola perfeita) e o fundo achatado; UV.y = 0 embaixo e 1 em cima (a sombra de dentro da copa)
func _malha_copa(bb: AABB, v: int) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = 77 + v
	var c := bb.get_center()
	var r := bb.size * 0.5 * 0.92
	var fatias := 9
	var andares := 5
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var pts := []
	for j in andares + 1:
		var fi := PI * float(j) / andares
		var linha := []
		for i in fatias:
			var th := TAU * float(i) / fatias
			var q := 1.0 if j == 0 or j == andares else rng.randf_range(0.82, 1.12)
			var y := cos(fi)
			if y < -0.35:
				y = -0.35 - (y + 0.35) * 0.25 # fundo achatado
			linha.append([Vector3(sin(fi) * cos(th) * q, y, sin(fi) * sin(th) * q), 1.0 - float(j) / andares])
		pts.append(linha)
	for j in andares:
		for i in fatias:
			var quad := [pts[j][i], pts[j + 1][i], pts[j + 1][(i + 1) % fatias], pts[j][(i + 1) % fatias]]
			for t in [[0, 1, 2], [0, 2, 3]]:
				for k in t:
					var p: Vector3 = quad[k][0]
					st.set_normal(p.normalized())
					st.set_uv(Vector2(0.0, quad[k][1]))
					st.add_vertex(c + p * r)
	return st.commit()

# ---------- montanha ----------
func _montanha(grama_tex: Texture2D) -> void:
	var g: Dictionary = T.monte
	var n: int = g.n
	var passo: float = g.passo
	var h: PackedFloat32Array = g.h
	# só o quadrado que tem montanha (com uma volta de folga): o resto da grade é chão plano
	var i0 := n
	var i1 := 0
	var j0 := n
	var j1 := 0
	for j in n:
		for i in n:
			if h[j * n + i] > 0.0:
				i0 = mini(i0, i)
				i1 = maxi(i1, i)
				j0 = mini(j0, j)
				j1 = maxi(j1, j)
	if i1 < i0:
		return
	i0 = maxi(0, i0 - 2)
	j0 = maxi(0, j0 - 2)
	i1 = mini(n - 1, i1 + 2)
	j1 = mini(n - 1, j1 + 2)
	var w := i1 - i0 + 1
	var vs := PackedVector3Array()
	var ns := PackedVector3Array()
	var idx := PackedInt32Array()
	var alto := 0.0
	for j in range(j0, j1 + 1):
		for i in range(i0, i1 + 1):
			var y: float = h[j * n + i]
			alto = maxf(alto, y)
			# o pé (altura zero) fica um tiquinho embaixo do chão plano: sem briga de desenho na emenda
			vs.append(Vector3(g.x0 + i * passo, y if y > 0.0 else -0.06, g.z0 + j * passo))
			var hx: float = h[j * n + mini(n - 1, i + 1)] - h[j * n + maxi(0, i - 1)]
			var hz: float = h[mini(n - 1, j + 1) * n + i] - h[maxi(0, j - 1) * n + i]
			ns.append(Vector3(-hx, 2.0 * passo, -hz).normalized())
	for j in range(j1 - j0):
		for i in range(w - 1):
			var a := j * w + i
			var b := a + 1
			var c := a + w
			var d := c + 1
			if h[(j + j0) * n + i + i0] <= 0.0 and h[(j + j0) * n + i + i0 + 1] <= 0.0 and h[(j + j0 + 1) * n + i + i0] <= 0.0 and h[(j + j0 + 1) * n + i + i0 + 1] <= 0.0:
				continue # quadrado todo no chão: o chão plano já desenha
			if _buraco.is_valid(): # boca da Caverna da Montanha (caverna.gd): ali quem aparece é o arco de pedra da caverna
				var cq: Vector3 = (vs[a] + vs[d]) * 0.5
				if _buraco.call(cq.x, cq.z, minf(minf(vs[a].y, vs[b].y), minf(vs[c].y, vs[d].y))):
					continue
			# diagonal pelo lado mais curto (crista e vale ficam retos, sem dente)
			if absf(vs[a].y - vs[d].y) < absf(vs[b].y - vs[c].y):
				idx.append_array([a, b, d, a, d, c])
			else:
				idx.append_array([a, b, c, b, d, c])
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = vs
	arr[Mesh.ARRAY_NORMAL] = ns
	arr[Mesh.ARRAY_INDEX] = idx
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://montanha.gdshader")
	mat.set_shader_parameter("grama_tex", grama_tex)
	mat.set_shader_parameter("pedra_tex", load("res://relevo/rocky_terrain_02_foto.jpg")) # pedra de foto nas encostas (André 2026-12-08, tingir-pedra.py)
	mat.set_shader_parameter("alto", alto)
	# trilhas de terra (a máscara do chão plano) também sobem a encosta: a trilha da caverna chega até a boca
	if _chao_mat0 != null and _chao_mat0.get_shader_parameter("mascara") != null:
		mat.set_shader_parameter("mascara", _chao_mat0.get_shader_parameter("mascara"))
		mat.set_shader_parameter("terra_tex", _chao_mat0.get_shader_parameter("terra_tex"))
		mat.set_shader_parameter("area", _chao_mat0.get_shader_parameter("area"))
		mat.set_shader_parameter("com_trilha", 1.0)
	var mi := MeshInstance3D.new()
	mi.name = "Montanha"
	mi.mesh = mesh
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(mi)

# ---------- lagos ----------
const ANEIS := 16
const FATIAS := 72
# ponto do lago na direção ang (espaço do lago) a "d" vezes a margem (1 = margem): a conta inversa de margem_lago
func _ponto(L: Dictionary, ang: float, d: float) -> Vector2:
	var k := 1.0
	for l in L.lobos:
		k *= 1.0 + float(l[1]) * sin(float(l[0]) * ang + float(l[2]))
	var u: float = float(L.rx) * cos(ang) * d * k
	var v: float = float(L.rz) * sin(ang) * d * k
	return Vector2(L.x + u * L.c - v * L.s, L.z + u * L.s + v * L.c)

func _malha_polar(L: Dictionary, dmax: float, altura: Callable, fundura := false) -> ArrayMesh:
	var vs := PackedVector3Array()
	var idx := PackedInt32Array()
	vs.append(Vector3(L.x, altura.call(L.x, L.z, 0.0), L.z))
	for r in range(1, ANEIS + 1):
		var t := float(r) / ANEIS
		var d := dmax * (1.0 - (1.0 - t) * (1.0 - t)) # anéis mais juntos na margem (onde o leito desce)
		for f in FATIAS:
			var p := _ponto(L, TAU * f / FATIAS, d)
			vs.append(Vector3(p.x, altura.call(p.x, p.y, d), p.y))
	for f in FATIAS:
		idx.append_array([0, 1 + (f + 1) % FATIAS, 1 + f])
	for r in range(ANEIS - 1):
		var a0 := 1 + r * FATIAS
		var b0 := a0 + FATIAS
		for f in FATIAS:
			var f2 := (f + 1) % FATIAS
			idx.append_array([a0 + f, a0 + f2, b0 + f, a0 + f2, b0 + f2, b0 + f])
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in idx:
		if fundura: # água: a fundura embaixo de cada ponto vai na cor (o shader pinta raso -> fundo sem ler a tela)
			var fu: float = float(T.agua.nivel) - T.relevo(vs[i].x, vs[i].z)
			st.set_color(Color(clampf(fu / 5.0, 0.0, 1.0), 0, 0))
			st.set_uv(Vector2(fu, 0.0)) # 2026-11-09: a fundura com sinal (a borda da água cai no zero certinho)
		st.add_vertex(vs[i])
	st.index()
	st.generate_normals()
	return st.commit()

# Guarda dos lagos (guarda_malhas.gd): o leito e a água de cada lago (_malha_polar, ~0,4 s no PC com os 5 lagos, conta
# T.relevo ponto a ponto) prontos de uma abertura para a outra
const Guarda = preload("res://guarda_malhas.gd")
const GUARDA := "user://lagos.bin"
const GUARDA_VERSAO := 1 # suba quando mudar _malha_polar ou _ponto (guarda-chao.mjs confere)
var _guarda_lagos := {}
func _polar(nome: String, novos: Dictionary, L: Dictionary, dmax: float, altura: Callable, fundura := false) -> ArrayMesh:
	var a = _guarda_lagos.get(nome)
	if typeof(a) == TYPE_ARRAY and a.size() == Mesh.ARRAY_MAX:
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
		return mesh
	var m := _malha_polar(L, dmax, altura, fundura)
	novos[nome] = m.surface_get_arrays(0)
	return m

func _lago(L: Dictionary, novos := {}) -> void:
	# leito: a altura de verdade (relevo); depois da margem desce um tiquinho para ficar embaixo do chão plano
	var leito := MeshInstance3D.new()
	leito.name = "Leito_" + str(L.nome)
	leito.mesh = _polar(leito.name, novos, L, 1.08, func(x, z, d): return T.relevo(x, z) - (0.03 if d >= 1.0 else 0.0))
	var ml := ShaderMaterial.new()
	ml.shader = load("res://leito.gdshader")
	ml.set_shader_parameter("lama_tex", load("res://relevo/brown_mud_leaves_01.jpg"))
	ml.set_shader_parameter("grama_tex", load("res://modelos/forrest_ground_01.jpg"))
	if _chao_mat0 != null: # a terra da beira do chão plano continua no leito até a água (sem emenda na margem)
		ml.set_shader_parameter("terra_tex", _chao_mat0.get_shader_parameter("terra_tex"))
	ml.set_shader_parameter("nivel", float(T.agua.nivel))
	leito.material_override = ml
	leito.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(leito)
	# água: plana no nível, até a margem (onde o leito sobe acima dela, some sozinha embaixo da terra)
	var agua := MeshInstance3D.new()
	agua.name = "Agua_" + str(L.nome)
	agua.mesh = _polar(agua.name, novos, L, 1.0, func(_x, _z, _d): return float(T.agua.nivel), true)
	var ma := ShaderMaterial.new()
	ma.shader = load("res://agua.gdshader")
	ma.set_shader_parameter("fundo_lago", float(L.fundo))
	ma.set_shader_parameter("prof_uv", true)
	ma.set_shader_parameter("ondas_tex", load("res://agua_ondas.png"))
	agua.material_override = ma
	agua.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(agua)

# o chão plano some dentro de cada lago (o leito aparece no lugar) e pinta a beira em volta (chao.gdshader)
func _buracos_no_chao(mat: ShaderMaterial) -> void:
	if mat == null:
		return
	var a := []
	var g := []
	var l := []
	for i in 8:
		var L: Dictionary = T.lagos[i] if i < T.lagos.size() else {}
		if L.is_empty():
			a.append(Vector4(0, 0, 1, 1))
			g.append(Vector4.ZERO) # y = 0: lago vazio
		else:
			a.append(Vector4(L.x, L.z, L.rx, L.rz))
			var fx: Array = L.get("beira", [0.3, 1.2])
			g.append(Vector4(L.giro, 1.0, float(fx[0]), float(fx[1])))
		for j in 4:
			var lb: Array = L.lobos[j] if not L.is_empty() and j < L.lobos.size() else [0, 0, 0]
			l.append(Vector4(float(lb[0]), float(lb[1]), float(lb[2]), 0.0))
	mat.set_shader_parameter("lago_a", a)
	mat.set_shader_parameter("lago_g", g)
	mat.set_shader_parameter("lago_l", l)
	var b: Dictionary = T.m.get("beira", {})
	if not b.is_empty():
		mat.set_shader_parameter("beira", Vector4(0.0, float(b.terra_max), float(b.clara[0]), float(b.clara[1])))
	var pr := [Vector4.ZERO, Vector4.ZERO]
	var n := 0
	for L in T.lagos:
		for p in L.get("prainhas", []):
			if n < 2:
				pr[n] = Vector4(float(p[0]), float(p[1]), float(p[2]), float(p[3]))
				n += 1
	mat.set_shader_parameter("prainha", pr)

# ---------- juncos e taboas da beira (shared/relevo.js beiraDosLagos) ----------
# Um tufo: 7 folhas finas e compridas que abrem para fora (e, na taboa, 2 hastes com a espiga marrom). Cor no vértice
# (verde da folha, marrom da espiga); junco.gdshader balança com o vento como a grama.
func _malha_tufo(taboa: bool) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng := RandomNumberGenerator.new()
	rng.seed = 77 if taboa else 41
	for f in 7:
		var ang := TAU * f / 7.0 + rng.randf_range(-0.3, 0.3)
		var alto := rng.randf_range(0.75, 1.25)
		var abre := rng.randf_range(0.15, 0.4)
		var dir := Vector3(cos(ang), 0, sin(ang))
		var lado := Vector3(-dir.z, 0, dir.x) * 0.022
		var cor := Color.from_hsv(rng.randf_range(0.2, 0.26), 0.55, rng.randf_range(0.42, 0.6))
		var pts: Array = []
		for k in 5: # folha curvando para fora
			var t := k / 4.0
			pts.append(dir * (abre * t * t) + Vector3(0, alto * t, 0))
		for k in 4:
			var w0 := 1.0 - k / 4.0
			var w1 := 1.0 - (k + 1) / 4.0
			var a: Vector3 = pts[k] - lado * w0
			var b: Vector3 = pts[k] + lado * w0
			var c: Vector3 = pts[k + 1] - lado * w1
			var d: Vector3 = pts[k + 1] + lado * w1
			var c0 := cor.darkened(0.25 * (1.0 - k / 4.0))
			var c1 := cor.darkened(0.25 * (1.0 - (k + 1) / 4.0))
			for v in [[a, c0], [b, c0], [d, c1], [a, c0], [d, c1], [c, c1]]:
				st.set_color(v[1])
				st.set_normal(Vector3.UP)
				st.add_vertex(v[0])
	if taboa:
		for hh in 2:
			var px := Vector3(rng.randf_range(-0.06, 0.06), 0, rng.randf_range(-0.06, 0.06))
			var alto2 := rng.randf_range(1.15, 1.45)
			var haste := Color(0.42, 0.5, 0.25)
			var espiga := Color(0.36, 0.22, 0.12)
			for i in 6: # haste fina e espiga (prisma de 6 lados)
				var a1 := TAU * i / 6.0
				var a2 := TAU * (i + 1) / 6.0
				for seg in [[0.0, alto2 - 0.22, 0.008, haste], [alto2 - 0.22, alto2, 0.028, espiga], [alto2, alto2 + 0.08, 0.006, haste]]:
					var r: float = seg[2]
					var p1 := px + Vector3(cos(a1) * r, seg[0], sin(a1) * r)
					var p2 := px + Vector3(cos(a2) * r, seg[0], sin(a2) * r)
					var p3 := px + Vector3(cos(a1) * r, seg[1], sin(a1) * r)
					var p4 := px + Vector3(cos(a2) * r, seg[1], sin(a2) * r)
					for v in [p1, p2, p4, p1, p4, p3]:
						st.set_color(seg[3])
						st.set_normal(Vector3(cos(a1), 0.3, sin(a1)).normalized())
						st.add_vertex(v)
	return st.commit()

func _juncos(lista: Array) -> void:
	if lista.is_empty():
		return
	var mat := ShaderMaterial.new()
	mat.shader = load("res://junco.gdshader")
	for taboa in [false, true]:
		var itens := lista.filter(func(b): return (str(b.tipo) == "taboa") == taboa)
		if itens.is_empty():
			continue
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = _malha_tufo(taboa)
		mm.instance_count = itens.size()
		for i in itens.size():
			var b: Dictionary = itens[i]
			var x := float(b.x)
			var z := float(b.z)
			var sc := float(b.s)
			mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, float(b.ry)).scaled(Vector3(sc, sc, sc)), Vector3(x, minf(0.0, T.relevo(x, z)) - 0.02, z)))
		var g := MultiMeshInstance3D.new()
		g.name = "Taboas" if taboa else "Juncos"
		g.multimesh = mm
		g.material_override = mat
		g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		g.visibility_range_end = 70.0
		add_child(g)
