extends Node3D
# TERRAS LIVRES (André 2026-12-16): "pegar o Crônicas de Yukmei e transformar em algo tipo Minecraft, onde dá pra
# editar o terreno, construir etc., sem ser em blocos" e "construir casa, pontes, tudo que for possível, tipo blocos
# mas que conectados não deem aspecto de jogo cuboide". Uma ilha só da Yukmei, salva no aparelho
# (user://terras_livres.save, à parte do save.json), com a Yukmei vestida como no jogo.
# Segunda rodada (16/12, 01:45): "um grid pra ficar mais fácil de cavar, construir e destruir, os blocos respeitando
# esse grid, um tamanho só; erguer e cavar ficaram imprevisíveis; o menu tá com cara de protótipo; quero o modo
# survival do Minecraft: pá ou picareta na mão, cavo, pego pedras, construo ou jogo a terra em outro lugar, em combate".
# - Grade de 1 m (terreno_liso.gd tirar_bloco/por_bloco): segurar Usar quebra o bloco da mira (anel na mira mostra
#   quanto falta); com um bloco na mão, cada toque põe um bloco. O contorno mostra o bloco certo antes de agir.
# - Ferramentas na mão: picareta (pedra), pá (terra e areia; tocar de novo troca para Aplainar, Suavizar e Caminho),
#   machado (árvores e desmontar peças) e a espada do jogo (monstros). O que sai vai para a mochila das Terras.
# - Construir: peças com encaixe (pecas.gd) que gastam madeira, pedra, terra e palha (dados_livres.gd CUSTO);
#   desmontar devolve tudo.
# - Monstros do primeiro mundo no nível dela (monstros_livres.gd); dá XP no jogo. Caiu, levanta no começo da ilha.
# Entra pelo botão Construir do jogo, pelo Portal dos Mundos ou pelo Menu; Sair volta ao jogo no Continuar.

const Terreno = preload("res://mundo_livre/terreno_liso.gd")
const Pecas = preload("res://mundo_livre/pecas.gd")
const Jogador = preload("res://mundo_livre/jogador.gd")
const Tela = preload("res://mundo_livre/tela.gd")
const Monstros = preload("res://mundo_livre/monstros_livres.gd")
const DL = preload("res://mundo_livre/dados_livres.gd")
const E = preload("res://estado.gd")
const D = preload("res://dados.gd")

const ARQUIVO := "user://terras_livres.save"
const VERSAO := 2
const CENA_JOGO := "res://jogo.tscn"
const ALCANCE := 9.0 # m do herói até onde a mão alcança (cavar, pôr, construir)
const ALCANCE_RAIO := 26.0 # m da câmera (o raio sai da câmera)
const ARVORES := ["CommonTree_1", "CommonTree_3", "CommonTree_5", "Pine_1", "Bush_Common", "Bush_Common_Flowers"]
const ARVORE_VOLTA := 600.0 # s: árvore cortada nasce de novo (na próxima visita depois disso)

var terreno
var pecas
var jogador
var tela
var monstros
var cam: Camera3D
var braco: SpringArm3D
var pivo: Node3D
var guinada := 0.0
var arfagem := -0.35
var distancia := 5.5
var slot := 0 # índice em DL.BARRA
var modo_pa := 0
var peca_escolhida := "piso"
var giro_peca := 0.0
var encaixe := true
var inv := {}
var vida := 100.0
var vida_max := 100.0
var _ultimo_dano := -99.0
var usando := false
var _usar_t := 0.0
var _plano_y = null # aplainar: altura travada no primeiro toque
var _quebra := {} # {chave, feito, total}
var _golpe_t := 0.0
var _combo := 0
var _anim_t := 0.0
var mira := {} # o que a mira aponta agora (ver _ler_mira)
var contorno: MeshInstance3D # bloco da mira (quebrar)
var contorno_por: MeshInstance3D # onde o bloco novo vai
var disco: MeshInstance3D # aplainar: o plano
var fantasma: MeshInstance3D
var _fantasma_tipo := ""
var mat_ok: StandardMaterial3D
var mat_nao: StandardMaterial3D
var arvores: Array = [] # [{no, i, arbusto}]
var arvores_tiradas := {} # i -> hora (unix) em que foi tirada
var nascer := Vector3.ZERO
var _salvar_t := 0.0
var _pronto := false
var _sujo := false
var _caida_t := 0.0
var _novo_confirma := false
var _bt := {}
var _bt_barra: Array = []
var _vida_barra: ColorRect
var _vida_txt: Label
var _resto_terra := 0.0
var sons := {}
const SONS := ["minerar1", "minerar2", "cortar", "pegar", "clique", "erro", "esp_corte_1", "esp_corte_2", "esp_corte_3",
	"acerto_1", "acerto_2", "acerto_forte_1", "mon_morre1", "mon_morre2", "mon_morre3", "passo_madeira0", "passo_pedra0", "nivel"]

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
	vida_max = round(float(E.stats().hp))
	vida = vida_max
	monstros = Monstros.new()
	monstros.terreno = terreno
	monstros.jogador = jogador
	monstros.ferir = _ferir
	add_child(monstros)
	_camera()
	_marcadores()
	_carregar_sons()
	tela = Tela.new()
	add_child(tela)
	tela.cortinar("Indo para as Terras Livres...")
	tela.apertou.connect(_apertou)
	tela.soltou.connect(_soltou)
	tela.tocou.connect(_tocou)
	for k in DL.ORDEM_ITENS:
		inv[k] = 0
	_montar_botoes()
	tela.ao_arrumar = _arrumar
	tela.arrumar()
	var salvo := _ler_save()
	if not salvo.is_empty():
		terreno.carregar(salvo.get("terreno", {}))
		var iv = salvo.get("inv", {})
		if iv is Dictionary:
			for k in iv:
				if inv.has(k):
					inv[k] = maxi(0, int(iv[k]))
		var pe := str(salvo.get("peca", "piso"))
		peca_escolhida = pe if pecas.TIPOS.has(pe) else "piso"
	nascer = _lugar_de_nascer()
	var pos := nascer
	if salvo.has("jogador"):
		var j: Array = salvo.jogador
		pos = Vector3(j[0], j[1], j[2])
		guinada = float(j[3]) if j.size() > 3 else 0.0
	jogador.global_position = pos + Vector3(0, 0.5, 0)
	jogador.set_physics_process(false)
	pivo.global_position = jogador.global_position + Vector3(0, 1.6, 0)
	terreno.foco = pos
	for k in terreno.todos():
		terreno.pedir_malha(k)
	pecas.carregar(salvo.get("pecas", []))
	var agora_u := Time.get_unix_time_from_system()
	var tiradas = salvo.get("arvores_tiradas", {})
	if tiradas is Array: # save da primeira versão (lista)
		for i in tiradas:
			arvores_tiradas[int(i)] = agora_u
	elif tiradas is Dictionary:
		for i in tiradas:
			if agora_u - float(tiradas[i]) < ARVORE_VOLTA:
				arvores_tiradas[int(i)] = float(tiradas[i])
	_plantar_arvores()
	slot = -1
	_escolher_slot(int(salvo.get("slot", 2)) if salvo.has("slot") else 2)

func _exit_tree() -> void:
	get_tree().set_quit_on_go_back(true)

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_APPLICATION_PAUSED:
		if _pronto:
			salvar()
	elif what == NOTIFICATION_WM_GO_BACK_REQUEST:
		if tela and tela.janela_aberta():
			tela.fechar_janela()
		else:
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
	env.fog_density = 0.0035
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
	sol.directional_shadow_max_distance = 60.0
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

# contorno de bloco: as 12 arestas de um cubo de 1 m, em varetinhas (aparece bem no celular)
static func _malha_contorno(esp: float) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var h := 0.51
	for eixo in 3:
		for a in [-1.0, 1.0]:
			for b in [-1.0, 1.0]:
				var c := Vector3.ZERO
				var tam := Vector3.ONE * esp
				tam[eixo] = h * 2.0 + esp
				var j := (eixo + 1) % 3
				var k := (eixo + 2) % 3
				c[j] = a * h
				c[k] = b * h
				var bx := BoxMesh.new()
				bx.size = tam
				var arr := bx.get_mesh_arrays()
				var vs: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
				var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
				for i in idx:
					st.add_vertex(vs[i] + c)
	return st.commit()

func _marcadores() -> void:
	mat_ok = StandardMaterial3D.new()
	mat_ok.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_ok.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat_ok.albedo_color = Color(0.45, 1.0, 0.55, 0.38)
	mat_nao = mat_ok.duplicate()
	mat_nao.albedo_color = Color(1.0, 0.35, 0.3, 0.38)
	var linha := StandardMaterial3D.new()
	linha.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	linha.albedo_color = Color(1.0, 0.95, 0.75)
	contorno = MeshInstance3D.new()
	contorno.mesh = _malha_contorno(0.035)
	contorno.material_override = linha
	contorno.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	contorno.visible = false
	add_child(contorno)
	var linha_v := linha.duplicate()
	linha_v.albedo_color = Color(0.5, 1.0, 0.55)
	contorno_por = MeshInstance3D.new()
	contorno_por.mesh = contorno.mesh
	contorno_por.material_override = linha_v
	contorno_por.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	contorno_por.visible = false
	add_child(contorno_por)
	disco = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 1.0
	cm.bottom_radius = 1.0
	cm.height = 0.06
	disco.mesh = cm
	var md := mat_ok.duplicate()
	md.albedo_color = Color(1.0, 0.9, 0.5, 0.3)
	disco.material_override = md
	disco.visible = false
	disco.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(disco)

func _lugar_de_nascer() -> Vector3:
	for r in range(0, 40, 2):
		for a in 12:
			var x: float = 42.0 + cos(a * TAU / 12.0) * r
			var z: float = 64.0 + sin(a * TAU / 12.0) * r
			var h: float = terreno.altura_em(x, z)
			if h < terreno.AGUA + 2.0:
				continue
			# chão plano de grama (na beira do rio ela escorregava na areia)
			var plano := true
			for o in [Vector2(2, 0), Vector2(-2, 0), Vector2(0, 2), Vector2(0, -2)]:
				if absf(terreno.altura_em(x + o.x, z + o.y) - h) > 0.8:
					plano = false
			var col: int = clampi(int(round(x)), 0, terreno.LX) + clampi(int(round(z)), 0, terreno.LZ) * (terreno.LX + 1)
			if plano and terreno.base_mat[col] == terreno.NATURAL:
				return Vector3(x, h, z)
	return Vector3(40, 20, 64)

func _plantar_arvores() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7071
	var cenas := {}
	var n := 0
	for i in 220:
		var x := rng.randf_range(10.0, terreno.LX - 10.0)
		var z := rng.randf_range(10.0, terreno.LZ - 10.0)
		var qual: String = ARVORES[rng.randi() % ARVORES.size()]
		var giro := rng.randf() * TAU
		var esc := rng.randf_range(0.8, 1.25)
		var h: float = terreno.altura_em(x, z)
		if h < terreno.AGUA + 1.5 or terreno.base_mat[clampi(int(round(x)), 0, terreno.LX) + clampi(int(round(z)), 0, terreno.LZ) * (terreno.LX + 1)] != terreno.NATURAL:
			continue
		if Vector2(x, z).distance_to(Vector2(42, 64)) < 8.0: # deixa a clareira de nascer livre
			continue
		n += 1
		if n > 90:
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
		var arbusto := qual.begins_with("Bush")
		var corpo := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		if arbusto: # não bloqueia, mas a mira acha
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
		arvores.append({"no": no, "i": i, "arbusto": arbusto})

func _arvore(i: int):
	for a in arvores:
		if a.i == i:
			return a
	return null

func _tirar_arvore(i: int) -> void:
	var a = _arvore(i)
	if a == null:
		return
	var no: Node3D = a.no
	arvores.erase(a)
	arvores_tiradas[i] = Time.get_unix_time_from_system()
	_sujo = true
	for c in no.find_children("*", "StaticBody3D", true, false):
		c.queue_free()
	# cai de lado e some
	var tw := no.create_tween()
	tw.tween_property(no, "rotation:z", PI * 0.45, 0.6).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_property(no, "scale", Vector3.ONE * 0.01, 0.3)
	tw.tween_callback(no.queue_free)

# cavou a terra embaixo de uma árvore: ela cai e dá a madeira
func _arvores_soltas(p: Vector3i) -> void:
	for a in arvores.duplicate():
		var q: Vector3 = (a.no as Node3D).position
		if absf(q.x - p.x) < 0.9 and absf(q.z - p.z) < 0.9 and absf(q.y - p.y) < 1.2:
			_dar(DL.ARBUSTO_DA if a.arbusto else DL.ARVORE_DA)
			_tirar_arvore(a.i)

# ---------------------------------------------------------------- sons (os mesmos do jogo, pasta sons/)

func _carregar_sons() -> void:
	for n in SONS:
		var arq := "res://sons/%s.ogg" % n
		if not ResourceLoader.exists(arq):
			continue
		var p := AudioStreamPlayer.new()
		p.stream = load(arq)
		p.volume_db = -6.0
		p.max_polyphony = 3
		add_child(p)
		sons[n] = p
	if ResourceLoader.exists("res://sons/amb_passaros.ogg") and E.s.get("sons_on", true):
		var amb := AudioStreamPlayer.new()
		var st: AudioStream = load("res://sons/amb_passaros.ogg")
		if st is AudioStreamOggVorbis:
			(st as AudioStreamOggVorbis).loop = true
		amb.stream = st
		amb.volume_db = -20.0
		add_child(amb)
		amb.play()

func _som(n: String, tom := 1.0) -> void:
	if sons.has(n) and E.s.get("sons_on", true):
		var p: AudioStreamPlayer = sons[n]
		p.pitch_scale = tom * randf_range(0.94, 1.06)
		p.play()

# ---------------------------------------------------------------- mochila

func _dar(itens: Dictionary) -> void:
	for k in itens:
		inv[k] = int(inv.get(k, 0)) + int(itens[k])
		tela.ganhou(k, int(itens[k]), DL.nome_item(k))
	_sujo = true
	_atualizar_barra()

func _tem(custo: Dictionary) -> bool:
	for k in custo:
		if int(inv.get(k, 0)) < int(custo[k]):
			return false
	return true

func _gastar(custo: Dictionary) -> void:
	for k in custo:
		inv[k] = int(inv.get(k, 0)) - int(custo[k])
	_sujo = true
	_atualizar_barra()

func _falta(custo: Dictionary) -> String:
	var l := []
	for k in DL.ORDEM_ITENS:
		if custo.has(k) and int(inv.get(k, 0)) < int(custo[k]):
			l.append("%d %s" % [int(custo[k]) - int(inv.get(k, 0)), DL.nome_item(k)])
	return ", ".join(l)

# ---------------------------------------------------------------- tela

func _montar_botoes() -> void:
	_bt.mochila = tela.botao("mochila", "Mochila", "semente", 16)
	_bt.construir = tela.botao("construir", "Construir", "telhado", 16)
	_bt.sair = tela.botao("sair", "Sair", "passe_rio", 16)
	_bt.usar = tela.botao("usar", "", "pa", 18)
	_bt.pular = tela.botao("pular", "Pular", "", 18)
	_bt.girar = tela.botao("girar", "Girar", "", 17)
	_bt.encaixe = tela.botao("encaixe", "Encaixe: sim", "", 15)
	for i in DL.BARRA.size():
		var id: String = DL.BARRA[i]
		var b: Dictionary = tela.botao("slot_%d" % i, "", _icone_slot(id), 16)
		_bt_barra.append(b)
	# vida
	var painel := Panel.new()
	painel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	painel.add_theme_stylebox_override("panel", Tela.caixa(Tela.FUNDO, Tela.OURO))
	painel.position = Vector2(14, 14)
	painel.size = Vector2(300, 62)
	tela.raiz.add_child(painel)
	var ic := TextureRect.new()
	ic.texture = tela.tex("pocao")
	ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	ic.position = Vector2(8, 8)
	ic.size = Vector2(46, 46)
	painel.add_child(ic)
	var fundo := ColorRect.new()
	fundo.color = Color(0.08, 0.04, 0.03, 0.9)
	fundo.position = Vector2(60, 16)
	fundo.size = Vector2(226, 30)
	painel.add_child(fundo)
	_vida_barra = ColorRect.new()
	_vida_barra.color = Color(0.78, 0.18, 0.15)
	_vida_barra.position = Vector2(60, 16)
	_vida_barra.size = Vector2(226, 30)
	painel.add_child(_vida_barra)
	_vida_txt = tela._rotulo("", 18)
	_vida_txt.position = Vector2(60, 16)
	_vida_txt.size = Vector2(226, 30)
	_vida_txt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_vida_txt.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	painel.add_child(_vida_txt)

func _icone_slot(id: String) -> String:
	match id:
		"bloco_terra":
			return "terra"
		"bloco_pedra":
			return "bloco_pedra"
		"bloco_areia":
			return "areia"
		"peca":
			return peca_escolhida
	return id

func _arrumar(v: Vector2) -> void:
	var m := 14.0
	var d := v.x - m
	tela.por(_bt.sair, Rect2(d - 104, m, 104, 78))
	tela.por(_bt.construir, Rect2(d - 220, m, 108, 78))
	tela.por(_bt.mochila, Rect2(d - 336, m, 108, 78))
	tela.por(_bt.usar, Rect2(d - 132, v.y - 262, 132, 132), true)
	tela.por(_bt.pular, Rect2(d - 132, v.y - 118, 132, 64))
	tela.por(_bt.girar, Rect2(d - 262, v.y - 262, 116, 58))
	tela.por(_bt.encaixe, Rect2(d - 262, v.y - 196, 116, 58))
	# barra de itens no meio, embaixo
	var lado := clampf((v.x - 2 * 300.0) / 8.0, 62.0, 80.0)
	var esp := 6.0
	var total := lado * 8 + esp * 7
	var x0 := v.x * 0.5 - total * 0.5
	for i in _bt_barra.size():
		tela.por(_bt_barra[i], Rect2(x0 + i * (lado + esp), v.y - lado - 12, lado, lado), true)
	tela.dica.position = Vector2(0, v.y - lado - 48)
	tela.dica.size = Vector2(v.x, 30)

func _atualizar_barra() -> void:
	for i in _bt_barra.size():
		var id: String = DL.BARRA[i]
		var b: Dictionary = _bt_barra[i]
		tela.ativar(b, i == slot, true)
		var n := ""
		var vazio := false
		match id:
			"bloco_terra":
				n = str(inv.terra)
				vazio = inv.terra <= 0
			"bloco_pedra":
				n = str(inv.pedra)
				vazio = inv.pedra <= 0
			"bloco_areia":
				n = str(inv.areia)
				vazio = inv.areia <= 0
			"peca":
				tela.icone(b, peca_escolhida)
				vazio = not _tem(DL.CUSTO.get(peca_escolhida, {}))
		tela.numero(b, n)
		b.no.modulate = Color(1, 1, 1, 0.55) if vazio and i != slot else Color.WHITE
	if slot < 0:
		return
	var id_s: String = DL.BARRA[slot]
	tela.icone(_bt.usar, _icone_slot(id_s))
	tela.por(_bt.usar, _bt.usar.rect, true)
	var e_peca := id_s == "peca"
	tela.mostrar(_bt.girar, e_peca)
	tela.mostrar(_bt.encaixe, e_peca)
	var txt := String(DL.NOME_BARRA[id_s])
	match id_s:
		"pa":
			txt = "Pá: " + DL.MODOS_PA[modo_pa][1] + "   (toque na pá de novo para trocar)"
		"peca":
			txt = pecas.nome(peca_escolhida) + ": " + DL.texto_custo(DL.CUSTO.get(peca_escolhida, {})) + "   (toque de novo para escolher outra)"
		"picareta":
			txt = "Picareta: quebra pedra e rocha"
		"machado":
			txt = "Machado: corta árvores e desmonta peças"
		"espada":
			txt = "Espada: para os monstros"
		"bloco_terra", "bloco_pedra", "bloco_areia":
			txt = "Bloco de %s: cada toque em Usar põe um" % txt.to_lower()
	tela.dica.text = txt
	if vida_max > 0.0 and _vida_barra:
		_vida_barra.size.x = 226.0 * clampf(vida / vida_max, 0.0, 1.0)
		_vida_txt.text = "%d / %d" % [int(ceil(minf(vida, vida_max))), int(vida_max)]

func _escolher_slot(i: int) -> void:
	i = clampi(i, 0, DL.BARRA.size() - 1)
	if i == slot and DL.BARRA[i] == "pa":
		modo_pa = (modo_pa + 1) % DL.MODOS_PA.size()
		tela.avisar("Pá: " + DL.MODOS_PA[modo_pa][1], 1.4)
	if i == slot and DL.BARRA[i] == "peca":
		_abrir_construir()
	slot = i
	var id: String = DL.BARRA[i]
	jogador.segurar(id if id in ["espada", "pa", "picareta", "machado"] else "")
	_quebra = {}
	tela.progresso = -1.0
	_atualizar_barra()

func _abrir_mochila() -> void:
	var p: Control = tela.abrir_janela("Mochila das Terras Livres", 900, 600)
	var o: Vector2 = p.position
	var y := 76.0
	for k in DL.ORDEM_ITENS:
		var ic := TextureRect.new()
		ic.texture = tela.tex(k)
		ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ic.position = Vector2(26, y)
		ic.size = Vector2(56, 56)
		p.add_child(ic)
		var nm: Label = tela._rotulo("%s   x%d" % [DL.nome_item(k), int(inv.get(k, 0))], 24, Tela.OURO)
		nm.position = Vector2(96, y + 2)
		p.add_child(nm)
		var dc: Label = tela._rotulo(DL.ITENS[k][1], 17)
		dc.position = Vector2(96, y + 32)
		p.add_child(dc)
		y += 72.0
	var dica: Label = tela._rotulo("Segure Usar para quebrar o bloco da mira (o anel mostra quanto falta).\nCom um bloco na barra, cada toque em Usar põe um, no contorno verde.\nOs monstros dão experiência para a Yukmei no jogo.", 16, Color(0.85, 0.8, 0.7))
	dica.position = Vector2(26, y + 4)
	p.add_child(dica)
	var novo: Dictionary = tela.botao("novo_mundo", "Apagar tudo? Toque de novo" if _novo_confirma else "Começar ilha nova", "", 16, p)
	tela.por(novo, Rect2(o + Vector2(p.size.x - 262, p.size.y - 64), Vector2(244, 50)))

func _abrir_construir() -> void:
	var p: Control = tela.abrir_janela("Construir", 1220, 650)
	var o: Vector2 = p.position
	var col := 7
	var esp := 8.0
	var larg := (p.size.x - 40.0 - esp * (col - 1)) / col
	var alt := (p.size.y - 92.0 - esp * 2) / 3.0
	var i := 0
	for t in pecas.TIPOS:
		var custo: Dictionary = DL.CUSTO.get(t, {})
		var b: Dictionary = tela.botao("peca_" + t, pecas.nome(t), t, 15, p)
		var r := Rect2(o + Vector2(20 + (i % col) * (larg + esp), 72 + (i / col) * (alt + esp)), Vector2(larg, alt))
		tela.por(b, r)
		# custo embaixo do nome
		var c: Label = tela._rotulo(DL.texto_custo(custo), 13, Color(0.75, 1.0, 0.6) if _tem(custo) else Color(1, 0.55, 0.45))
		c.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		c.clip_text = true
		c.position = Vector2(2, r.size.y - 22)
		c.size = Vector2(r.size.x - 4, 20)
		(b.no as Control).add_child(c)
		(b.rotulo as Label).position.y -= 18
		var ic: TextureRect = b.icone
		ic.size -= Vector2(18, 18)
		ic.position.x += 9
		if t == peca_escolhida:
			tela.ativar(b, true)
		i += 1

# ---------------------------------------------------------------- entrada

func _apertou(acao: String) -> void:
	if acao != "usar" and acao != "pular":
		_som("clique")
	if acao.begins_with("slot_"):
		_escolher_slot(int(acao.substr(5)))
	elif acao.begins_with("peca_"):
		peca_escolhida = acao.substr(5)
		tela.fechar_janela()
		_fantasma_tipo = ""
		slot = -1
		_escolher_slot(DL.BARRA.find("peca"))
	elif acao.begins_with("tecla_"):
		_tecla(int(acao.substr(6)))
	else:
		match acao:
			"usar":
				usando = true
				_usar_t = 0.0
				_plano_y = null
				_usar(true)
			"pular":
				jogador.pular()
			"girar":
				giro_peca = wrapf(giro_peca + (PI * 0.5 if encaixe else deg_to_rad(15.0)), 0.0, TAU)
			"encaixe":
				encaixe = not encaixe
				tela.texto(_bt.encaixe, "Encaixe: sim" if encaixe else "Encaixe: não")
				tela.por(_bt.encaixe, _bt.encaixe.rect)
			"mochila":
				_abrir_mochila()
			"construir":
				_abrir_construir()
			"fechar_janela":
				tela.fechar_janela()
				_novo_confirma = false
			"novo_mundo":
				if _novo_confirma:
					_novo_mundo()
				else:
					_novo_confirma = true
					_abrir_mochila()
			"sair":
				voltar()

func _soltou(acao: String) -> void:
	if acao == "usar":
		usando = false
		_plano_y = null
		_quebra = {}
		tela.progresso = -1.0

func _tecla(k: int) -> void:
	if k >= KEY_1 and k <= KEY_8:
		_escolher_slot(k - KEY_1)
	elif k == KEY_R:
		_apertou("girar")
	elif k == KEY_SPACE:
		_apertou("pular")
	elif k == KEY_B:
		_abrir_construir()
	elif k == KEY_I:
		_abrir_mochila()
	elif k == KEY_ESCAPE:
		tela.fechar_janela()

# toque rápido na tela: porta abre e fecha; senão é como apertar Usar mirando onde tocou
func _tocou(pos: Vector2) -> void:
	var m := _ler_mira(pos)
	if m.is_empty():
		return
	if m.get("peca") != null and m.peca.tipo == "porta":
		pecas.alternar_porta(m.peca)
		return
	var antes := mira
	mira = m
	_usar(true, true)
	mira = antes

# ---------------------------------------------------------------- mira

func _raio(tela_p: Vector2) -> Dictionary:
	var o := cam.project_ray_origin(tela_p)
	var d := cam.project_ray_normal(tela_p)
	var q := PhysicsRayQueryParameters3D.create(o, o + d * ALCANCE_RAIO, 0xFFFFFFFF, [jogador.get_rid()])
	var r := get_world_3d().direct_space_state.intersect_ray(q)
	if r.is_empty():
		return {}
	if (r.position as Vector3).distance_to(jogador.global_position + Vector3(0, 0.9, 0)) > ALCANCE:
		return {}
	return r

# o que tem na mira: {pos, normal, peca, arvore, bloco (Vector3i a quebrar), lugar (Vector3i para pôr)}
func _ler_mira(tela_p: Vector2) -> Dictionary:
	var r := _raio(tela_p)
	if r.is_empty():
		return {}
	var p: Vector3 = r.position
	var n: Vector3 = r.normal
	var m := {"pos": p, "normal": n, "peca": pecas.peca_de(r.collider), "arvore": -1}
	if r.collider and r.collider.has_meta("arvore"):
		m.arvore = int(r.collider.get_meta("arvore"))
	if r.collider and r.collider.has_meta("terreno"):
		var b := Vector3i((p - n * 0.35).round())
		if not terreno.solido(b):
			# a borda lisa pode cair do lado de fora do ponto: pega o vizinho sólido mais perto do toque
			var melhor := b
			var md := 9.0
			for o in terreno.VIZ6:
				var q: Vector3i = b + o
				if terreno.solido(q) and Vector3(q).distance_to(p) < md:
					md = Vector3(q).distance_to(p)
					melhor = q
			b = melhor
		m["bloco"] = b
	var l := Vector3i((p + n * 0.55).round())
	if terreno.solido(l):
		for o in terreno.VIZ6:
			var q2: Vector3i = l + o
			if not terreno.solido(q2) and Vector3(q2).distance_to(p) < 1.2:
				l = q2
				break
	m["lugar"] = l
	return m

# ---------------------------------------------------------------- usar

func _usar(primeiro: bool, toque := false) -> void:
	if jogador.morta or not _pronto:
		return
	var id: String = DL.BARRA[slot]
	# monstro na frente: qualquer coisa na mão vira golpe (a espada bate mais forte)
	var frente := -cam.global_basis.z
	frente.y = 0.0
	frente = frente.normalized()
	var alvo = monstros.alvo_na_frente(jogador.global_position, frente, 2.4 if id == "espada" else 1.9)
	if alvo != null or id == "espada":
		if primeiro or E.relogio >= _golpe_t:
			_atacar(alvo, id)
		return
	if mira.is_empty():
		return
	match id:
		"bloco_terra", "bloco_pedra", "bloco_areia":
			if primeiro or E.relogio >= _golpe_t:
				_golpe_t = E.relogio + 0.25
				_por_bloco(id.substr(6))
		"peca":
			if primeiro:
				_por_peca()
		"pa":
			var modo: String = DL.MODOS_PA[modo_pa][0]
			if modo == "cavar":
				_quebrar(id, toque)
			elif primeiro or E.relogio >= _golpe_t:
				_golpe_t = E.relogio + 0.15
				_moldar(modo, primeiro)
		_:
			_quebrar(id, toque)

func _atacar(alvo, id: String) -> void:
	var intervalo := 0.5 if id == "espada" else 0.75
	_golpe_t = E.relogio + intervalo
	if alvo:
		jogador.olhar(alvo.position - jogador.global_position)
	else:
		jogador.olhar(-cam.global_basis.z)
	var anims := ["atk1", "atk2", "atk3"] if id == "espada" else ["minerar"]
	_combo = (_combo + 1) % anims.size()
	jogador.golpe(anims[_combo], 1.3)
	_som("esp_corte_%d" % (1 + _combo % 3) if id == "espada" else "minerar1")
	if alvo == null:
		return
	_som("acerto_%d" % (1 + randi() % 2))
	var st := E.stats()
	var d := D.dano(float(st.atk), float(alvo.def), int(E.s.nivel)) * randf_range(0.9, 1.1) * (1.0 if id == "espada" else 0.55)
	var crit := randf() * 100.0 < float(st.crit)
	if crit:
		d *= 1.0 + float(st.critdano) / 100.0
	d = maxf(1.0, d)
	_numero(alvo.position + Vector3(0, alvo.altura_cabeca(), 0), str(int(d)) + ("!" if crit else ""), Color(1, 0.85, 0.2) if crit else Color.WHITE)
	if alvo.apanhar(d, E.relogio):
		_som("mon_morre%d" % (1 + randi() % 3))
		var nivel_antes := int(E.s.nivel)
		var xp := D.xp_monstro(int(alvo.nv)) * 0.5
		E.ganhar_xp(xp)
		_numero(alvo.position + Vector3(0, alvo.altura_cabeca() + 0.5, 0), "+%d XP" % int(xp), Color(0.6, 0.9, 1.0))
		if int(E.s.nivel) > nivel_antes:
			_som("nivel")
			tela.avisar("A Yukmei subiu para o nível %d!" % int(E.s.nivel), 3.0)
			vida_max = round(float(E.stats().hp))
			vida = vida_max
		_sujo = true
	else:
		alvo.estado = "perseguir"

func _ferir(dano: float, de: Vector3) -> void:
	if jogador.morta:
		return
	vida -= dano
	_ultimo_dano = E.relogio
	_som("acerto_forte_1", 0.9)
	_numero(jogador.global_position + Vector3(0, 2.0, 0), str(int(dano)), Color(1, 0.3, 0.25))
	jogador.velocity += (jogador.global_position - de).normalized() * 3.0 + Vector3(0, 2.0, 0)
	if vida <= 0.0:
		vida = 0.0
		jogador.cair()
		_caida_t = 3.0
		usando = false
		tela.avisar("A Yukmei caiu! Levanta no começo da ilha.", 3.0)
	_atualizar_barra()

func _numero(p: Vector3, t: String, cor: Color) -> void:
	var l := Label3D.new()
	l.text = t
	l.font = tela.fonte
	l.font_size = 64
	l.pixel_size = 0.006
	l.outline_size = 12
	l.modulate = cor
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = true
	l.position = p
	add_child(l)
	var tw := l.create_tween()
	tw.set_parallel(true)
	tw.tween_property(l, "position:y", p.y + 1.0, 0.9)
	tw.tween_property(l, "modulate:a", 0.0, 0.6).set_delay(0.3)
	tw.chain().tween_callback(l.queue_free)

# segurar Usar quebra o que está na mira: bloco, árvore, arbusto ou peça. O anel da mira mostra quanto falta.
func _quebrar(ferr: String, toque: bool) -> void:
	var chave := ""
	var total := 0.0
	var vezes: Dictionary = DL.FERRAMENTA_VEZES.get(ferr, DL.FERRAMENTA_VEZES.mao)
	if mira.get("peca") != null:
		chave = "peca:%d" % mira.peca.no.get_instance_id()
		total = DL.PECA_TEMPO * float(vezes.get("peca", 1.0))
	elif int(mira.arvore) >= 0:
		var a = _arvore(int(mira.arvore))
		if a == null:
			return
		chave = "arvore:%d" % int(mira.arvore)
		total = DL.ARBUSTO_TEMPO if a.arbusto else DL.ARVORE_TEMPO * float(vezes.get("arvore", 1.0))
	elif mira.has("bloco"):
		var b: Vector3i = mira.bloco
		if not terreno.solido(b) or b.y <= 1:
			return
		var info: Array = DL.CHAO.get(terreno.material_em(b.x, b.y, b.z), DL.CHAO[0])
		var vz := float(vezes.get(info[0], 1.0))
		if vz < 0.0:
			if _quebra.get("aviso", "") != "pedra":
				tela.avisar("Pedra só sai com a picareta", 1.8)
			_quebra = {"aviso": "pedra"}
			tela.progresso = -1.0
			return
		chave = "bloco:%d,%d,%d" % [b.x, b.y, b.z]
		total = float(info[1]) * vz
	else:
		return
	if _quebra.get("chave", "") != chave:
		_quebra = {"chave": chave, "feito": 0.0, "total": maxf(total, 0.05), "peca": mira.get("peca")}
	if toque:
		_quebra.feito += 0.35 # toque rápido: uma pancada
		tela.progresso = _quebra.feito / _quebra.total
	if E.relogio >= _anim_t:
		_anim_t = E.relogio + 0.55
		jogador.olhar(Vector3(mira.pos) - jogador.global_position)
		jogador.golpe("minerar", 1.7)
		if chave.begins_with("arvore") or chave.begins_with("peca"):
			_som("cortar")
		else:
			_som("minerar%d" % (1 + randi() % 2), 1.25 if chave.begins_with("bloco") and total < 0.6 else 1.0)
	if _quebra.feito >= _quebra.total:
		_quebrou()

func _quebrar_passo(dt: float) -> void:
	if not usando or _quebra.is_empty() or not _quebra.has("chave"):
		return
	_quebra.feito += dt
	tela.progresso = _quebra.feito / _quebra.total
	if _quebra.feito >= _quebra.total:
		_quebrou()

func _quebrou() -> void:
	var chave: String = _quebra.chave
	var peca = _quebra.get("peca")
	_quebra = {}
	tela.progresso = -1.0
	_som("pegar")
	if chave.begins_with("peca:"):
		if peca != null and peca in pecas.pecas:
			_dar(DL.CUSTO.get(peca.tipo, {}))
			pecas.tirar(peca)
	elif chave.begins_with("arvore:"):
		var a = _arvore(int(chave.substr(7)))
		if a != null:
			_dar(DL.ARBUSTO_DA if a.arbusto else DL.ARVORE_DA)
			_tirar_arvore(a.i)
	else:
		var c := chave.substr(6).split(",")
		var b := Vector3i(int(c[0]), int(c[1]), int(c[2]))
		var mt: int = terreno.tirar_bloco(b)
		if mt >= 0:
			var item: String = DL.CHAO.get(mt, DL.CHAO[0])[0]
			_dar({item: 1})
			_arvores_soltas(b + Vector3i(0, 1, 0))
	_sujo = true

func _por_bloco(item: String) -> void:
	if int(inv.get(item, 0)) <= 0:
		tela.avisar("Sem %s na mochila: cave para juntar" % DL.nome_item(item).to_lower(), 2.0)
		_som("erro")
		return
	if not mira.has("lugar"):
		return
	var l: Vector3i = mira.lugar
	if _bloqueia_heroi(Vector3(l)):
		# bloco embaixo dos pés: ela sobe nele (como pular e pôr embaixo no Minecraft)
		var j: Vector3 = jogador.global_position
		if float(l.y) + 0.5 <= j.y + 0.6:
			jogador.global_position.y = float(l.y) + 0.55
		else:
			tela.avisar("Saia de onde o bloco vai ficar", 1.5)
			return
	if terreno.por_bloco(l, DL.BLOCO_MATERIAL[item]):
		inv[item] = int(inv[item]) - 1
		jogador.golpe("minerar", 2.4)
		_som("passo_pedra0", 0.8)
		_sujo = true
		_atualizar_barra()

func _bloqueia_heroi(c: Vector3) -> bool:
	var j: Vector3 = jogador.global_position
	return absf(c.x - j.x) < 0.5 + 0.3 and absf(c.z - j.z) < 0.5 + 0.3 and c.y + 0.5 > j.y + 0.05 and c.y - 0.5 < j.y + 1.6

# Aplainar, Suavizar e Caminho (a pá): mexem no chão em volta; a terra que sobra vai para a mochila, a que falta sai dela
func _moldar(modo: String, primeiro: bool) -> void:
	var p: Vector3 = mira.pos
	var raio := 2.0
	if modo == "caminho":
		terreno.mexer("pintar", p, 1.4, 1.0, terreno.CAMINHO)
		_sujo = true
		if E.relogio >= _anim_t:
			_anim_t = E.relogio + 0.6
			jogador.golpe("minerar", 1.7)
		return
	if modo == "aplainar" and _plano_y == null:
		_plano_y = round(p.y - 0.5) + 0.5 # na altura de uma borda da grade
	var c := Vector3(p.x, _plano_y if modo == "aplainar" else p.y, p.z)
	var r := ceili(raio) + 2
	var a := Vector3i(int(floor(c.x)) - r, int(floor(c.y)) - r - 1, int(floor(c.z)) - r)
	var b := Vector3i(int(ceil(c.x)) + r, int(ceil(c.y)) + r + 2, int(ceil(c.z)) + r)
	var antes: float = terreno.volume(a, b)
	var forca := 1.0 if primeiro else 0.5
	if modo == "aplainar":
		terreno.mexer("aplainar", c, raio + 0.5, forca, -1, _plano_y)
	else:
		terreno.mexer("suavizar", c, raio, forca)
	var depois: float = terreno.volume(a, b)
	var dif := antes - depois # positivo: saiu terra
	_resto_terra += dif
	var inteiro := int(_resto_terra) if _resto_terra > 0.0 else -int(ceil(-_resto_terra))
	if inteiro != 0:
		_resto_terra -= inteiro
		if inteiro > 0:
			_dar({"terra": inteiro})
		else:
			inv.terra = maxi(0, int(inv.terra) + inteiro)
			_atualizar_barra()
	if E.relogio >= _anim_t:
		_anim_t = E.relogio + 0.6
		jogador.golpe("minerar", 1.7)
	_sujo = true

func _lugar_peca(p: Vector3) -> Dictionary:
	# o giro solto acompanha a câmera (a peça fica de frente para quem constrói) mais o Girar
	var g := wrapf(round(guinada / (PI * 0.5)) * PI * 0.5 + giro_peca, 0.0, TAU)
	var l: Dictionary = pecas.encaixar(peca_escolhida, p, g, encaixe)
	if not l.encaixou and encaixe:
		# solta: anda na grade de 1 m (as bordas dos blocos ficam em n + 0,5); piso e fundação cobrem 2 x 2 blocos
		var q: Vector3 = l.pos
		if peca_escolhida in ["piso", "fundacao"]:
			q.x = round(q.x - 0.5) + 0.5
			q.z = round(q.z - 0.5) + 0.5
		else:
			q.x = round(q.x)
			q.z = round(q.z)
		l.pos = q
	return l

func _por_peca() -> void:
	var custo: Dictionary = DL.CUSTO.get(peca_escolhida, {})
	if not _tem(custo):
		tela.avisar("Falta " + _falta(custo), 2.2)
		_som("erro")
		return
	var lugar := _lugar_peca(mira.pos)
	if pecas.repetida(peca_escolhida, lugar.pos, lugar.giro):
		tela.avisar("Já tem essa peça aí")
		return
	var caixa: AABB = Transform3D(Basis(Vector3.UP, lugar.giro), lugar.pos) * pecas.malha(peca_escolhida).get_aabb()
	var j: Vector3 = jogador.global_position
	var corpo_j := AABB(j + Vector3(-0.3, 0.05, -0.3), Vector3(0.6, 1.55, 0.6))
	if caixa.intersects(corpo_j):
		if caixa.end.y > j.y + 0.5:
			tela.avisar("Saia de onde a peça vai ficar")
			return
		jogador.global_position.y = caixa.end.y + 0.05
	pecas.colocar(peca_escolhida, lugar.pos, lugar.giro)
	_gastar(custo)
	_som("passo_madeira0", 0.85)
	jogador.golpe("minerar", 2.2)

# ---------------------------------------------------------------- quadro a quadro

func _process(dt: float) -> void:
	E.relogio += dt # o relógio do jogo anda (as animações da Yukmei usam)
	var g: Vector2 = tela.tirar_giro()
	guinada -= g.x * 0.006
	arfagem = clampf(arfagem - g.y * 0.005, -1.35, 0.6)
	distancia = clampf(distancia * tela.tirar_zoom(), 2.5, 14.0)
	braco.spring_length = lerpf(braco.spring_length, distancia, minf(1.0, 10.0 * dt))
	pivo.rotation = Vector3(arfagem, guinada, 0)
	var alvo: Vector3 = jogador.global_position + Vector3(0, 1.55, 0) + pivo.global_basis.x * 0.55
	pivo.global_position = pivo.global_position.lerp(alvo, minf(1.0, 14.0 * dt))
	var mv: Vector2 = tela.mover if not tela.janela_aberta() else Vector2.ZERO
	var frente := Vector2(-sin(guinada), -cos(guinada))
	var direita := Vector2(cos(guinada), -sin(guinada))
	jogador.intencao = direita * mv.x - frente * mv.y
	if not _pronto:
		_carregando()
		return
	# caiu: levanta no começo da ilha
	if jogador.morta:
		_caida_t -= dt
		if _caida_t <= 0.0:
			vida = vida_max
			jogador.global_position = nascer + Vector3(0, 1.0, 0)
			jogador.velocity = Vector3.ZERO
			jogador.levantar()
			_atualizar_barra()
	elif vida < vida_max and E.relogio - _ultimo_dano > 5.0:
		vida = minf(vida_max, vida + vida_max * 0.03 * dt)
		_atualizar_barra()
	mira = _ler_mira(tela.ponto_mira()) if not tela.janela_aberta() else {}
	if usando:
		_quebrar_passo(dt)
		_usar_t -= dt
		if _usar_t <= 0.0:
			_usar_t = 0.1
			_usar(false)
	_mostrar_mira()
	terreno.foco = jogador.global_position
	_desenterrar(dt)
	_salvar_t += dt
	if _salvar_t > 30.0:
		_salvar_t = 0.0
		if _sujo or terreno.mudou:
			salvar()

func _mostrar_mira() -> void:
	contorno.visible = false
	contorno_por.visible = false
	disco.visible = false
	if fantasma:
		fantasma.visible = false
	var mat: ShaderMaterial = terreno.material
	if mira.is_empty():
		mat.set_shader_parameter("mira", Vector3(0, -1000, 0))
		return
	mat.set_shader_parameter("mira", mira.pos)
	var id: String = DL.BARRA[slot]
	match id:
		"peca":
			if _fantasma_tipo != peca_escolhida:
				if fantasma:
					fantasma.queue_free()
				fantasma = MeshInstance3D.new()
				fantasma.mesh = pecas.malha(peca_escolhida)
				fantasma.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				add_child(fantasma)
				_fantasma_tipo = peca_escolhida
			var lugar := _lugar_peca(mira.pos)
			fantasma.visible = true
			fantasma.global_position = lugar.pos
			fantasma.rotation = Vector3(0, lugar.giro, 0)
			var ok: bool = _tem(DL.CUSTO.get(peca_escolhida, {})) and not pecas.repetida(peca_escolhida, lugar.pos, lugar.giro)
			fantasma.material_override = mat_ok if ok else mat_nao
		"bloco_terra", "bloco_pedra", "bloco_areia":
			if mira.has("lugar"):
				contorno_por.visible = true
				contorno_por.global_position = Vector3(mira.lugar)
		"espada":
			pass
		"pa":
			if DL.MODOS_PA[modo_pa][0] == "aplainar":
				disco.visible = true
				var py: float = _plano_y if _plano_y != null else round(float(mira.pos.y) - 0.5) + 0.5
				disco.global_position = Vector3(mira.pos.x, py, mira.pos.z)
				disco.scale = Vector3(2.5, 1.0, 2.5)
			elif DL.MODOS_PA[modo_pa][0] == "cavar" and mira.has("bloco") and mira.get("peca") == null and int(mira.arvore) < 0:
				contorno.visible = true
				contorno.global_position = Vector3(mira.bloco)
		_:
			if mira.has("bloco") and mira.get("peca") == null and int(mira.arvore) < 0:
				contorno.visible = true
				contorno.global_position = Vector3(mira.bloco)

# um bloco em cima da Yukmei ou o Aplainar: ela sobe para a superfície (não fica presa dentro da terra)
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
			jogador.global_position.y = y + k - 0.4
			jogador.velocity.y = 0.0
			return

func _carregando() -> void:
	var falta: int = terreno.pendentes()
	tela.cortina_txt.text = "Indo para as Terras Livres...\n%d%%" % int(100.0 * (1.0 - float(falta) / 192.0))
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
		var o := j + Vector3(0, 30, 0)
		var q := PhysicsRayQueryParameters3D.create(o, j + Vector3(0, -30, 0), 0xFFFFFFFF, [jogador.get_rid()])
		var r := get_world_3d().direct_space_state.intersect_ray(q)
		if not r.is_empty() and (r.position as Vector3).y > j.y - 0.6:
			jogador.global_position = r.position + Vector3(0, 0.1, 0)
		jogador.set_physics_process(true)
		tela.cortinar("", false)
		tela.avisar("Segure Usar para cavar. O que sai vai para a Mochila.", 5.0)

# ---------------------------------------------------------------- salvar, voltar

func salvar() -> void:
	var j: Vector3 = jogador.global_position
	if jogador.morta:
		j = nascer
	var dados := {
		"versao": VERSAO,
		"terreno": terreno.salvar(),
		"pecas": pecas.salvar(),
		"arvores_tiradas": arvores_tiradas,
		"jogador": [j.x, j.y, j.z, guinada],
		"inv": inv,
		"slot": slot,
		"peca": peca_escolhida,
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
	if d is Dictionary and int(d.get("versao", 0)) in [1, VERSAO]: # a ilha da primeira versão continua
		return d
	return {}

func _novo_mundo() -> void:
	DirAccess.remove_absolute(ARQUIVO)
	_pronto = false
	get_tree().reload_current_scene()

func voltar() -> void:
	if _pronto:
		salvar()
	E.salvar() # a XP dos monstros vai junto
	terreno.esperar_tudo()
	Engine.set_meta("voltar_das_terras_livres", true) # jogo.gd abre direto no Continuar, sem o título
	get_tree().change_scene_to_file(CENA_JOGO)
