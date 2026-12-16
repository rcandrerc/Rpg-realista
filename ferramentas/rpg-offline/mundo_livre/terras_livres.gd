extends Node3D
# TERRAS LIVRES (André 2026-12-16): "pegar o Crônicas de Yukmei e transformar em algo tipo Minecraft, onde dá pra
# editar o terreno, construir etc., sem ser em blocos" e "construir casa, pontes, tudo que for possível, tipo blocos
# mas que conectados não deem aspecto de jogo cuboide". Uma ilha só da Yukmei, salva no aparelho
# (user://terras_livres.save, à parte do save.json), com a Yukmei vestida como no jogo.
# - Terreno (terreno_liso.gd): Cavar, Erguer, Aplainar, Suavizar, Pintar e Blocos lisos de terra e de pedra (caixas
#   de quina redonda que se emendam sozinhas: um do lado do outro vira um muro liso, não uma pilha de cubos).
# - Casa e Ponte (pecas.gd): peças com encaixe (piso, fundação, paredes, porta que abre, janela, telhado de palha,
#   empena, escada, pilar, viga, ponte de tábuas, arco de ponte de pedra, arco, mureta, corrimão, rampa, tocha).
# - Mão: abre e fecha portas.
# Entra pelo Portal dos Mundos (e pelo Menu) e volta pelo botão Voltar: o jogo abre direto no Continuar.

const Terreno = preload("res://mundo_livre/terreno_liso.gd")
const Pecas = preload("res://mundo_livre/pecas.gd")
const Jogador = preload("res://mundo_livre/jogador.gd")
const Tela = preload("res://mundo_livre/tela.gd")
const E = preload("res://estado.gd")

const ARQUIVO := "user://terras_livres.save"
const VERSAO := 1
const CENA_JOGO := "res://jogo.tscn"
const ALCANCE := 28.0 # m da câmera até onde a mira alcança
const TAMANHOS := [["P", 1.5], ["M", 2.5], ["G", 4.0]]
const BLOCOS := [0.75, 1.0, 1.5] # meio lado do bloco liso em cada tamanho
const PINTURAS := [["Grama", 0], ["Caminho", 4], ["Areia", 2], ["Rocha", 1], ["Pedra lavrada", 3]]
const FERR_TERRENO := [["cavar", "Cavar"], ["erguer", "Erguer"], ["aplainar", "Aplainar"], ["suavizar", "Suavizar"],
	["bloco_terra", "Bloco de terra"], ["bloco_pedra", "Bloco de pedra"], ["pintar", "Pintar"]]
const ABAS := [["terreno", "Terreno"], ["casa", "Casa"], ["ponte", "Ponte e mais"], ["mao", "Mão"]]
const ARVORES := ["CommonTree_1", "CommonTree_3", "CommonTree_5", "Pine_1", "Bush_Common", "Bush_Common_Flowers"]

var terreno
var pecas
var jogador
var tela
var cam: Camera3D
var braco: SpringArm3D
var pivo: Node3D
var guinada := 0.0
var arfagem := -0.35
var distancia := 6.0
var aba := "terreno"
var ferramenta := "cavar"
var tamanho := 1
var pintura := 0
var giro_peca := 0.0
var encaixe := true
var usando := false
var _usar_t := 0.0
var _plano_y = null # aplainar: altura travada no primeiro toque
var bolha: MeshInstance3D # mostra onde a ferramenta do terreno vai mexer
var disco: MeshInstance3D # aplainar: o plano
var fantasma: Node3D
var _fantasma_tipo := ""
var mat_ok: StandardMaterial3D
var mat_nao: StandardMaterial3D
var arvores: Array = [] # [{no, i}] (i = número da árvore no sorteio)
var arvores_tiradas := {}
var _salvar_t := 0.0
var _pronto := false
var _novo_confirma := 0.0
var _bt := {} # botões da tela
var _bt_ferr: Array = []
var _bt_abas: Array = []
var _sujo := false

func _ready() -> void:
	get_tree().set_quit_on_go_back(false) # o Voltar do celular leva de volta ao jogo (não fecha o app)
	_ambiente()
	terreno = Terreno.new()
	add_child(terreno)
	terreno.preparar()
	pecas = Pecas.new()
	add_child(pecas)
	pecas.preparar()
	var agua := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(600, 600)
	agua.mesh = pm
	var am := ShaderMaterial.new()
	am.shader = load("res://mundo_livre/agua_livre.gdshader")
	agua.material_override = am
	agua.position = Vector3(terreno.LX * 0.5, terreno.AGUA, terreno.LZ * 0.5)
	agua.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(agua)
	jogador = Jogador.new()
	jogador.agua = terreno.AGUA
	add_child(jogador)
	if E.s.is_empty() and not E.carregar(): # aberta direto (teste): usa o save do jogo, ou um novo
		E.novo()
	jogador.montar_corpo()
	_camera()
	_marcadores()
	tela = Tela.new()
	add_child(tela)
	tela.cortinar("Indo para as Terras Livres...")
	tela.apertou.connect(_apertou)
	tela.soltou.connect(_soltou)
	tela.tocou.connect(_tocou)
	_montar_botoes()
	tela.ao_arrumar = _arrumar
	tela.arrumar()
	var salvo := _ler_save()
	if not salvo.is_empty():
		terreno.carregar(salvo.get("terreno", {}))
	var nascer := _lugar_de_nascer()
	if salvo.has("jogador"):
		var j: Array = salvo.jogador
		nascer = Vector3(j[0], j[1], j[2])
		guinada = float(j[3]) if j.size() > 3 else 0.0
	jogador.global_position = nascer + Vector3(0, 0.5, 0)
	jogador.set_physics_process(false)
	pivo.global_position = jogador.global_position + Vector3(0, 1.6, 0)
	terreno.foco = nascer
	for k in terreno.todos():
		terreno.pedir_malha(k)
	pecas.carregar(salvo.get("pecas", []))
	for i in salvo.get("arvores_tiradas", []):
		arvores_tiradas[int(i)] = true
	_plantar_arvores()
	_escolher_aba("terreno")

func _exit_tree() -> void:
	get_tree().set_quit_on_go_back(true)

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_APPLICATION_PAUSED:
		if _pronto:
			salvar()
	elif what == NOTIFICATION_WM_GO_BACK_REQUEST:
		voltar()

# ---------------------------------------------------------------- mundo

func _ambiente() -> void:
	var env := Environment.new()
	var ceu := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color(0.32, 0.55, 0.86)
	sm.sky_horizon_color = Color(0.72, 0.8, 0.88)
	sm.ground_horizon_color = Color(0.62, 0.68, 0.72)
	sm.ground_bottom_color = Color(0.2, 0.26, 0.3)
	sm.sun_angle_max = 20.0
	ceu.sky_material = sm
	env.background_mode = Environment.BG_SKY
	env.sky = ceu
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.9
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.05
	env.fog_enabled = true
	env.fog_light_color = Color(0.7, 0.78, 0.86)
	env.fog_density = 0.004
	env.fog_sky_affect = 0.3
	env.glow_enabled = true
	env.glow_intensity = 0.4
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sol := DirectionalLight3D.new()
	sol.rotation_degrees = Vector3(-52, -38, 0)
	sol.light_energy = 1.15
	sol.light_color = Color(1.0, 0.96, 0.88)
	sol.shadow_enabled = true
	sol.directional_shadow_max_distance = 70.0
	sol.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	add_child(sol)

func _camera() -> void:
	pivo = Node3D.new()
	add_child(pivo)
	braco = SpringArm3D.new()
	braco.spring_length = distancia
	braco.margin = 0.25
	var esfera := SphereShape3D.new()
	esfera.radius = 0.25
	braco.shape = esfera
	braco.add_excluded_object(jogador.get_rid())
	pivo.add_child(braco)
	cam = Camera3D.new()
	cam.fov = 70.0
	cam.far = 500.0
	braco.add_child(cam)
	cam.current = true

func _marcadores() -> void:
	mat_ok = StandardMaterial3D.new()
	mat_ok.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_ok.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat_ok.albedo_color = Color(0.45, 1.0, 0.55, 0.38)
	mat_ok.no_depth_test = false
	mat_nao = mat_ok.duplicate()
	mat_nao.albedo_color = Color(1.0, 0.35, 0.3, 0.38)
	bolha = MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 1.0
	sm.height = 2.0
	sm.radial_segments = 24
	sm.rings = 12
	bolha.mesh = sm
	var mb := mat_ok.duplicate()
	mb.albedo_color = Color(1.0, 0.9, 0.5, 0.25)
	mb.cull_mode = BaseMaterial3D.CULL_DISABLED
	bolha.material_override = mb
	bolha.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	bolha.visible = false
	add_child(bolha)
	disco = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 1.0
	cm.bottom_radius = 1.0
	cm.height = 0.06
	disco.mesh = cm
	disco.material_override = mb
	disco.visible = false
	disco.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(disco)

func _lugar_de_nascer() -> Vector3:
	# perto do meio, do lado oeste do rio, num lugar seco
	var melhor := Vector3(40, 20, 64)
	for r in range(0, 40, 2):
		for a in 12:
			var x: float = 42.0 + cos(a * TAU / 12.0) * r
			var z: float = 64.0 + sin(a * TAU / 12.0) * r
			var h: float = terreno.altura_em(x, z)
			if h > terreno.AGUA + 2.0:
				return Vector3(x, h, z)
	return melhor

func _plantar_arvores() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7071
	var cenas := {}
	var n := 0
	for i in 180:
		var x := rng.randf_range(10.0, terreno.LX - 10.0)
		var z := rng.randf_range(10.0, terreno.LZ - 10.0)
		var qual: String = ARVORES[rng.randi() % ARVORES.size()]
		var giro := rng.randf() * TAU
		var esc := rng.randf_range(0.8, 1.25)
		var h: float = terreno.altura_em(x, z)
		if h < terreno.AGUA + 1.5 or terreno.base_mat[clampi(int(round(x)), 0, terreno.LX) + clampi(int(round(z)), 0, terreno.LZ) * (terreno.LX + 1)] != terreno.NATURAL:
			continue
		if Vector2(x, z).distance_to(Vector2(42, 64)) < 9.0: # deixa a clareira de nascer livre
			continue
		n += 1
		if n > 70:
			break
		if arvores_tiradas.has(i):
			continue
		var caminho := "res://modelos/natureza/%s.gltf" % qual
		if not cenas.has(caminho):
			cenas[caminho] = load(caminho) if ResourceLoader.exists(caminho) else null
		if cenas[caminho] == null:
			continue
		var no: Node3D = cenas[caminho].instantiate()
		no.position = Vector3(x, h - 0.15, z)
		no.rotation.y = giro
		no.scale = Vector3.ONE * esc
		add_child(no)
		for mi in no.find_children("*", "MeshInstance3D", true, false):
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		if not qual.begins_with("Bush"):
			var corpo := StaticBody3D.new()
			var cs := CollisionShape3D.new()
			var cil := CylinderShape3D.new()
			cil.radius = 0.35
			cil.height = 4.0
			cs.shape = cil
			cs.position.y = 2.0
			corpo.add_child(cs)
			no.add_child(corpo)
			corpo.set_meta("arvore", i)
		else:
			var corpo2 := StaticBody3D.new() # arbusto: não bloqueia, mas a mira acha (para tirar)
			corpo2.collision_layer = 2
			corpo2.collision_mask = 0
			var cs2 := CollisionShape3D.new()
			var bx := SphereShape3D.new()
			bx.radius = 0.7
			cs2.shape = bx
			cs2.position.y = 0.5
			corpo2.add_child(cs2)
			no.add_child(corpo2)
			corpo2.set_meta("arvore", i)
		arvores.append({"no": no, "i": i})

func _tirar_arvore(i: int) -> void:
	for a in arvores:
		if a.i == i:
			(a.no as Node3D).queue_free()
			arvores.erase(a)
			arvores_tiradas[i] = true
			_sujo = true
			return

func _arvores_perto(p: Vector3, r: float) -> void:
	for a in arvores.duplicate():
		var q: Vector3 = (a.no as Node3D).position
		if Vector2(q.x - p.x, q.z - p.z).length() < r + 0.4 and absf(q.y - p.y) < r + 1.0:
			_tirar_arvore(a.i)

# ---------------------------------------------------------------- botões

func _montar_botoes() -> void:
	_bt.voltar = tela.botao("voltar", "◀ Voltar ao jogo", false, tela.COR_FUNDO, 16)
	_bt.novo = tela.botao("novo", "Novo mundo", false, tela.COR_FUNDO, 15)
	_bt.usar = tela.botao("usar", "Usar", true, tela.COR_USAR, 22)
	_bt.pular = tela.botao("pular", "Pular", true, tela.COR_FUNDO, 17)
	_bt.voar = tela.botao("voar", "Voar", false, tela.COR_FUNDO, 17)
	_bt.descer = tela.botao("descer", "Descer", true, tela.COR_FUNDO, 16)
	_bt.girar = tela.botao("girar", "Girar", false, tela.COR_FUNDO, 17)
	_bt.encaixe = tela.botao("encaixe", "Encaixe: sim", false, tela.COR_FUNDO, 15)
	_bt.tamanho = tela.botao("tamanho", "Tamanho M", false, tela.COR_FUNDO, 16)
	for a in ABAS:
		var b: Dictionary = tela.botao("aba_" + a[0], a[1], false, tela.COR_FUNDO, 16)
		_bt_abas.append(b)

func _arrumar(v: Vector2) -> void:
	var m := 14.0
	tela.por(_bt.voltar, Rect2(m, m, 190, 46))
	tela.por(_bt.novo, Rect2(m + 200, m, 130, 46))
	# coluna da direita
	var d := v.x - m
	tela.por(_bt.usar, Rect2(d - 128, v.y - 236, 128, 128))
	tela.por(_bt.pular, Rect2(d - 128, v.y - 100, 128, 64))
	tela.por(_bt.voar, Rect2(d - 238, v.y - 100, 100, 64))
	tela.por(_bt.descer, Rect2(d - 238, v.y - 172, 100, 64))
	tela.por(_bt.girar, Rect2(d - 128, v.y - 306, 128, 60))
	tela.por(_bt.encaixe, Rect2(d - 128, v.y - 374, 128, 60))
	tela.por(_bt.tamanho, Rect2(d - 128, v.y - 306, 128, 60))
	# abas e ferramentas embaixo, no meio
	var larg_aba := 128.0
	var x0 := v.x * 0.5 - (larg_aba * ABAS.size() + 6 * (ABAS.size() - 1)) * 0.5
	for i in _bt_abas.size():
		tela.por(_bt_abas[i], Rect2(x0 + i * (larg_aba + 6), v.y - 106, larg_aba, 40))
	_arrumar_ferramentas(v)

func _arrumar_ferramentas(v: Vector2) -> void:
	var n := _bt_ferr.size()
	if n == 0:
		return
	var esp := 5.0
	var livre := v.x - 2 * 260.0 # entre o joystick e a coluna da direita
	var larg := clampf((livre - esp * (n - 1)) / n, 74.0, 118.0)
	var por_linha := maxi(1, int((livre + esp) / (larg + esp)))
	var linhas := ceili(float(n) / por_linha)
	for i in n:
		var lin := i / por_linha
		var col := i % por_linha
		var na_linha := mini(por_linha, n - lin * por_linha)
		var x0 := v.x * 0.5 - (na_linha * larg + (na_linha - 1) * esp) * 0.5
		var y := v.y - 60 - (linhas - 1 - lin) * 0.0 - lin * 0.0
		y = v.y - 58.0 + (lin - (linhas - 1)) * 54.0
		tela.por(_bt_ferr[i], Rect2(x0 + col * (larg + esp), y, larg, 50))
	# as abas sobem se as ferramentas tiverem duas linhas
	for i in _bt_abas.size():
		var r: Rect2 = _bt_abas[i].rect
		r.position.y = v.y - 106 - (linhas - 1) * 54.0
		tela.por(_bt_abas[i], r)

func _escolher_aba(a: String) -> void:
	aba = a
	for i in ABAS.size():
		tela.ativar(_bt_abas[i], ABAS[i][0] == a)
	for b in _bt_ferr:
		tela.remover(b)
	_bt_ferr.clear()
	var lista := []
	match a:
		"terreno":
			lista = FERR_TERRENO.duplicate()
		"casa", "ponte":
			for t in pecas.tipos_da_aba(a):
				lista.append([t, pecas.nome(t)])
			lista.append(["desmontar", "Desmontar"])
		"mao":
			lista = [["mao", "Abrir portas"]]
	for f in lista:
		var b: Dictionary = tela.botao("ferr_" + f[0], f[1], false, tela.COR_FUNDO, 14)
		_bt_ferr.append(b)
	_arrumar_ferramentas(tela.raiz.get_viewport_rect().size)
	_escolher_ferramenta(lista[0][0] if not lista.is_empty() else "mao")

func _escolher_ferramenta(f: String) -> void:
	if f == "pintar" and ferramenta == "pintar":
		pintura = (pintura + 1) % PINTURAS.size() # tocar de novo troca a cor
	ferramenta = f
	for b in _bt_ferr:
		tela.ativar(b, b.acao == "ferr_" + f)
		if b.acao == "ferr_pintar":
			tela.texto(b, "Pintar: " + PINTURAS[pintura][0])
	var e_peca: bool = pecas.TIPOS.has(f)
	tela.mostrar(_bt.girar, e_peca)
	tela.mostrar(_bt.encaixe, e_peca)
	tela.mostrar(_bt.tamanho, aba == "terreno")
	tela.texto(_bt.usar, "Colocar" if e_peca else ("Tirar" if f == "desmontar" else ("Abrir" if f == "mao" else "Usar")))
	var dicas := {
		"cavar": "Segure Usar (ou toque no chão) para cavar",
		"erguer": "Segure Usar para erguer terra",
		"aplainar": "Segure Usar: deixa o chão plano na altura do primeiro toque",
		"suavizar": "Segure Usar para alisar morros e buracos",
		"bloco_terra": "Cada toque põe um bloco liso de terra",
		"bloco_pedra": "Cada toque põe um bloco liso de pedra",
		"pintar": "Toque em Pintar de novo para trocar o material",
		"desmontar": "Mire numa peça ou árvore e toque Tirar",
		"mao": "Mire numa porta e toque Abrir",
	}
	tela.dica.text = dicas.get(f, "Girar vira a peça; com encaixe ela gruda nas vizinhas")
	_fantasma_tipo = ""
	if fantasma:
		fantasma.queue_free()
		fantasma = null

# ---------------------------------------------------------------- entrada

func _apertou(acao: String) -> void:
	if acao.begins_with("aba_"):
		_escolher_aba(acao.substr(4))
	elif acao.begins_with("ferr_"):
		_escolher_ferramenta(acao.substr(5))
	elif acao.begins_with("tecla_"):
		_tecla(int(acao.substr(6)))
	else:
		match acao:
			"usar":
				usando = true
				_usar_t = 0.0
				_plano_y = null
				_usar_na_mira(true)
			"pular":
				jogador.pular()
				if jogador.voando:
					jogador.subir = 1.0
			"descer":
				jogador.subir = -1.0
			"voar":
				jogador.voando = not jogador.voando
				jogador.subir = 0.0
				tela.ativar(_bt.voar, jogador.voando)
				tela.avisar("Voando" if jogador.voando else "Andando")
			"girar":
				giro_peca = wrapf(giro_peca + PI * 0.25 if encaixe else giro_peca + deg_to_rad(15.0), 0.0, TAU)
			"encaixe":
				encaixe = not encaixe
				tela.texto(_bt.encaixe, "Encaixe: sim" if encaixe else "Encaixe: não")
			"tamanho":
				tamanho = (tamanho + 1) % TAMANHOS.size()
				tela.texto(_bt.tamanho, "Tamanho " + TAMANHOS[tamanho][0])
			"voltar":
				voltar()
			"novo":
				if _novo_confirma > 0.0:
					_novo_mundo()
				else:
					_novo_confirma = 3.0
					tela.texto(_bt.novo, "Apagar tudo?")
					tela.avisar("Toque de novo para começar uma ilha nova (o que você fez some)", 3.0)

func _soltou(acao: String) -> void:
	match acao:
		"usar":
			usando = false
			_plano_y = null
		"pular", "descer":
			jogador.subir = 0.0

func _tecla(k: int) -> void:
	if k >= KEY_1 and k <= KEY_9:
		var i := k - KEY_1
		if i < _bt_ferr.size():
			_escolher_ferramenta(str(_bt_ferr[i].acao).substr(5))
	elif k == KEY_TAB:
		var i := 0
		for j in ABAS.size():
			if ABAS[j][0] == aba:
				i = j
		_escolher_aba(ABAS[(i + 1) % ABAS.size()][0])
	elif k == KEY_R:
		_apertou("girar")
	elif k == KEY_F:
		_apertou("voar")
	elif k == KEY_SPACE:
		_apertou("pular")
	elif k == KEY_T:
		_apertou("tamanho")

func _tocou(pos: Vector2) -> void:
	# toque rápido na tela: usa a ferramenta onde tocou
	var hit := _mirar(pos)
	if hit.is_empty():
		return
	_usar(hit, true)

func _usar_na_mira(primeiro: bool) -> void:
	var hit := _mirar(tela.ponto_mira())
	if hit.is_empty():
		return
	_usar(hit, primeiro)

func _mirar(tela_p: Vector2) -> Dictionary:
	var o := cam.project_ray_origin(tela_p)
	var d := cam.project_ray_normal(tela_p)
	var q := PhysicsRayQueryParameters3D.create(o, o + d * ALCANCE, 0xFFFFFFFF, [jogador.get_rid()])
	q.collide_with_areas = false
	var r := get_world_3d().direct_space_state.intersect_ray(q)
	if r.is_empty():
		return {}
	# não mexe muito perto (dentro do próprio herói) nem longe demais do herói
	if (r.position as Vector3).distance_to(jogador.global_position) > ALCANCE:
		return {}
	return r

func _usar(hit: Dictionary, primeiro: bool) -> void:
	var p: Vector3 = hit.position
	var n: Vector3 = hit.normal
	var col: Object = hit.collider
	var peca = pecas.peca_de(col)
	# Mão (ou qualquer coisa mirando numa porta, menos Desmontar): abre e fecha
	if peca != null and peca.tipo == "porta" and ferramenta != "desmontar" and primeiro and (ferramenta == "mao" or not pecas.TIPOS.has(ferramenta)):
		pecas.alternar_porta(peca)
		return
	if ferramenta == "mao":
		return
	if ferramenta == "desmontar":
		if not primeiro:
			return
		if peca != null:
			pecas.tirar(peca)
			_sujo = true
		elif col and col.has_meta("arvore"):
			_tirar_arvore(int(col.get_meta("arvore")))
		return
	if pecas.TIPOS.has(ferramenta):
		if not primeiro:
			return
		var lugar := _lugar_peca(p, n)
		if pecas.repetida(ferramenta, lugar.pos, lugar.giro):
			tela.avisar("Já tem essa peça aí")
			return
		# peça em cima da Yukmei: se for baixa (piso, fundação), ela sobe para cima dela; se não, não põe
		var caixa: AABB = Transform3D(Basis(Vector3.UP, lugar.giro), lugar.pos) * pecas.malha(ferramenta).get_aabb()
		var j: Vector3 = jogador.global_position
		var corpo_j := AABB(j + Vector3(-0.3, 0.05, -0.3), Vector3(0.6, 1.55, 0.6))
		if caixa.intersects(corpo_j):
			var topo := caixa.end.y
			if topo > j.y + 0.5:
				tela.avisar("Saia de onde a peça vai ficar")
				return
			jogador.global_position.y = topo + 0.05
		pecas.colocar(ferramenta, lugar.pos, lugar.giro)
		_sujo = true
		return
	# terreno
	var raio: float = TAMANHOS[tamanho][1]
	var forca := 1.0 if primeiro else 0.45
	var mexeu := false
	match ferramenta:
		"cavar":
			var c := p - n * raio * 0.35
			mexeu = terreno.mexer("cavar", c, raio, forca)
			if mexeu:
				_arvores_perto(c, raio)
		"erguer":
			mexeu = terreno.mexer("erguer", p + n * raio * 0.2, raio, forca, Terreno.NATURAL)
		"aplainar":
			if _plano_y == null:
				_plano_y = p.y
			mexeu = terreno.mexer("aplainar", Vector3(p.x, _plano_y, p.z), raio + 0.5, forca, -1, _plano_y)
		"suavizar":
			mexeu = terreno.mexer("suavizar", p, raio, forca)
		"pintar":
			mexeu = terreno.mexer("pintar", p, raio, 1.0, PINTURAS[pintura][1])
		"bloco_terra", "bloco_pedra":
			if not primeiro:
				return
			var c2 := _centro_bloco(p, n)
			if _bloqueia_heroi(c2, BLOCOS[tamanho] + 0.2):
				tela.avisar("Saia de baixo do bloco")
				return
			mexeu = terreno.mexer("bloco", c2, BLOCOS[tamanho], 1.0, Terreno.LAVRADA if ferramenta == "bloco_pedra" else Terreno.NATURAL, 0.0, 0.0)
	if mexeu:
		_sujo = true

# o bloco anda numa grade do tamanho dele, com as faces caindo entre os pontos da grade do chão (meio metro fora):
# assim a caixa sai inteira e lisa (face em cima do ponto vira um bico, porque o ponto fica "nem dentro nem fora")
func _centro_bloco(p: Vector3, n: Vector3) -> Vector3:
	var meio: float = BLOCOS[tamanho]
	var passo := meio * 2.0
	var off := fposmod(0.5 - meio, 1.0)
	var c := p + n * meio * 0.9 - Vector3.ONE * off
	return Vector3(round(c.x / passo) * passo, round(c.y / passo) * passo, round(c.z / passo) * passo) + Vector3.ONE * off

func _bloqueia_heroi(c: Vector3, r: float) -> bool:
	var j: Vector3 = jogador.global_position
	return absf(c.x - j.x) < r + 0.3 and absf(c.z - j.z) < r + 0.3 and c.y + r > j.y and c.y - r < j.y + 1.7

func _lugar_peca(p: Vector3, _n: Vector3) -> Dictionary:
	# o giro solto acompanha a câmera (a peça fica de frente para quem constrói) mais o Girar
	var g := wrapf(round((guinada) / (PI * 0.5)) * PI * 0.5 + giro_peca, 0.0, TAU)
	if not encaixe:
		g = wrapf(guinada + giro_peca, 0.0, TAU)
	return pecas.encaixar(ferramenta, p, g, encaixe)

# ---------------------------------------------------------------- quadro a quadro

func _process(dt: float) -> void:
	E.relogio += dt # o relógio do jogo anda (as animações da Yukmei usam)
	if _novo_confirma > 0.0:
		_novo_confirma -= dt
		if _novo_confirma <= 0.0:
			tela.texto(_bt.novo, "Novo mundo")
	# câmera
	var g: Vector2 = tela.tirar_giro()
	guinada -= g.x * 0.006
	arfagem = clampf(arfagem - g.y * 0.005, -1.35, 0.6)
	distancia = clampf(distancia * tela.tirar_zoom(), 2.5, 16.0)
	braco.spring_length = lerpf(braco.spring_length, distancia, minf(1.0, 10.0 * dt))
	pivo.rotation = Vector3(arfagem, guinada, 0)
	var alvo: Vector3 = jogador.global_position + Vector3(0, 1.55, 0) + pivo.global_basis.x * 0.55
	pivo.global_position = pivo.global_position.lerp(alvo, minf(1.0, 14.0 * dt))
	# joystick girado pela câmera
	var mv: Vector2 = tela.mover
	var frente := Vector2(-sin(guinada), -cos(guinada))
	var direita := Vector2(cos(guinada), -sin(guinada))
	var w := direita * mv.x - frente * mv.y
	jogador.intencao = w
	if not _pronto:
		_carregando()
		return
	if usando:
		_usar_t -= dt
		if _usar_t <= 0.0:
			_usar_t = 0.12
			var continuo: bool = ferramenta in ["cavar", "erguer", "aplainar", "suavizar", "pintar"]
			if continuo:
				_usar_na_mira(false)
	_mostrar_mira()
	terreno.foco = jogador.global_position
	_desenterrar(dt)
	_salvar_t += dt
	if _salvar_t > 30.0:
		_salvar_t = 0.0
		if _sujo or terreno.mudou:
			salvar()

# erguer, aplainar ou um bloco em cima da Yukmei: ela sobe para a superfície (não fica presa dentro da terra)
var _desenterrar_t := 0.0
func _desenterrar(dt: float) -> void:
	_desenterrar_t -= dt
	if _desenterrar_t > 0.0:
		return
	_desenterrar_t = 0.2
	var j: Vector3 = jogador.global_position
	var x := int(round(j.x))
	var z := int(round(j.z))
	var y := int(round(j.y + 0.8))
	if terreno.densidade(x, y, z) <= 0.0:
		return
	for k in range(1, 12):
		if terreno.densidade(x, y + k, z) <= 0.0 and terreno.densidade(x, y + k + 1, z) <= 0.0:
			jogador.global_position.y = y + k - 0.2
			jogador.velocity.y = 0.0
			return

func _carregando() -> void:
	var falta: int = terreno.pendentes()
	tela.cortina_txt.text = "Indo para as Terras Livres...\n%d%%" % int(100.0 * (1.0 - float(falta) / 192.0))
	# entra quando o chão em volta do herói estiver pronto
	var j: Vector3 = jogador.global_position
	var perto := true
	for k in terreno.fila:
		if (Vector3(k) * terreno.N + Vector3.ONE * terreno.N * 0.5).distance_to(j) < 30.0:
			perto = false
			break
	if perto:
		for id in terreno.tarefas:
			var k2: Vector3i = terreno.tarefas[id].k
			if (Vector3(k2) * terreno.N + Vector3.ONE * terreno.N * 0.5).distance_to(j) < 30.0:
				perto = false
				break
	if perto:
		_pronto = true
		# põe o herói em cima do chão (o save pode ter um buraco embaixo)
		var o := j + Vector3(0, 30, 0)
		var q := PhysicsRayQueryParameters3D.create(o, j + Vector3(0, -30, 0), 0xFFFFFFFF, [jogador.get_rid()])
		var r := get_world_3d().direct_space_state.intersect_ray(q)
		if not r.is_empty() and (r.position as Vector3).y > j.y - 0.6:
			jogador.global_position = r.position + Vector3(0, 0.1, 0)
		jogador.set_physics_process(true)
		tela.cortinar("", false)
		tela.avisar("Terras Livres: cave, molde e construa à vontade", 4.0)

func _mostrar_mira() -> void:
	var hit := _mirar(tela.ponto_mira())
	var e_peca: bool = pecas.TIPOS.has(ferramenta)
	bolha.visible = false
	disco.visible = false
	if fantasma:
		fantasma.visible = false
	if hit.is_empty() or ferramenta in ["mao", "desmontar"]:
		return
	var p: Vector3 = hit.position
	var n: Vector3 = hit.normal
	if e_peca:
		if _fantasma_tipo != ferramenta:
			if fantasma:
				fantasma.queue_free()
			fantasma = MeshInstance3D.new()
			(fantasma as MeshInstance3D).mesh = pecas.malha(ferramenta)
			(fantasma as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(fantasma)
			_fantasma_tipo = ferramenta
		var lugar := _lugar_peca(p, n)
		fantasma.visible = true
		fantasma.global_position = lugar.pos
		fantasma.rotation = Vector3(0, lugar.giro, 0)
		(fantasma as MeshInstance3D).material_override = mat_nao if pecas.repetida(ferramenta, lugar.pos, lugar.giro) else mat_ok
		return
	var raio: float = TAMANHOS[tamanho][1]
	match ferramenta:
		"aplainar":
			disco.visible = true
			disco.global_position = Vector3(p.x, _plano_y if _plano_y != null else p.y, p.z)
			disco.scale = Vector3(raio + 0.5, 1.0, raio + 0.5)
		"bloco_terra", "bloco_pedra":
			bolha.visible = true
			bolha.global_position = _centro_bloco(p, n)
			bolha.scale = Vector3.ONE * BLOCOS[tamanho]
		_:
			bolha.visible = true
			bolha.global_position = p
			bolha.scale = Vector3.ONE * raio

# ---------------------------------------------------------------- salvar, voltar

func salvar() -> void:
	var j: Vector3 = jogador.global_position
	var dados := {
		"versao": VERSAO,
		"terreno": terreno.salvar(),
		"pecas": pecas.salvar(),
		"arvores_tiradas": arvores_tiradas.keys(),
		"jogador": [j.x, j.y, j.z, guinada],
	}
	var f := FileAccess.open(ARQUIVO + ".novo", FileAccess.WRITE)
	if f == null:
		return
	f.store_var(dados)
	f.close()
	DirAccess.rename_absolute(ARQUIVO + ".novo", ARQUIVO) # troca de uma vez (não corrompe se o app fechar no meio)
	_sujo = false
	terreno.mudou = false

func _ler_save() -> Dictionary:
	if not FileAccess.file_exists(ARQUIVO):
		return {}
	var f := FileAccess.open(ARQUIVO, FileAccess.READ)
	if f == null:
		return {}
	var d = f.get_var()
	f.close()
	if d is Dictionary and int(d.get("versao", 0)) == VERSAO:
		return d
	return {}

func _novo_mundo() -> void:
	DirAccess.remove_absolute(ARQUIVO)
	_pronto = false
	get_tree().reload_current_scene()

func voltar() -> void:
	if _pronto:
		salvar()
	terreno.esperar_tudo()
	Engine.set_meta("voltar_das_terras_livres", true) # jogo.gd abre direto no Continuar, sem o título
	get_tree().change_scene_to_file(CENA_JOGO)
