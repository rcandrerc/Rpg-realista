extends Node3D
# Crônicas de Yukmei: o jogo (cena principal). Junta mapa, heroína, monstros, combate, coleta, saques e HUD.
const D = preload("res://dados.gd")
const E = preload("res://estado.gd")
const Mapa = preload("res://mapa.gd")
const Heroi = preload("res://heroi.gd")
const Monstro = preload("res://monstro.gd")
const Hud = preload("res://hud.gd")
const Ui = preload("res://ui.gd")
const Construcao = preload("res://mundo_livre/construcao.gd")

# velocidades iguais às do Age of Embers (André 2026-12-17: "a velocidade da corrida e do roll parecem
# desproporcionais"): o joystick inteiro trota; a corrida de verdade é com o botão Correr ligado
const VEL_ANDAR := 1.8
const VEL_TROTE := 3.78
const VEL_CORRER := 5.4
var correndo := false # botão Correr (como a disparada do Age of Embers)
var _vel_pe_suave := 0.0
const AGGRO := 9.0
const ATIVA_NINHO := 75.0
const DESATIVA_NINHO := 95.0

var mapa: Mapa
var construcao = null # Terras Livres: barra de 10 espaços (ferramentas, blocos, peças) por cima do jogo normal
var heroi: Heroi
var cam: Camera3D
var hud: Hud
var ui: Ui
var musica: AudioStreamPlayer
var sons := {}
var monstros: Array = []
var projeteis: Array = [] # {no, vel, dano, alvo, area, vida}
var efeitos: Array = [] # {no, vida, tipo}
var cam_yaw := 0.0
var cam_pitch := -0.32
var cam_dist := 5.5
var cam_corte := 1.0
var mover := Vector2.ZERO
var mistura := 0.0
var alvo: Monstro = null
var combo := 0
var combo_ate := 0.0
# sequência de abates: derrubar um atrás do outro (até 6 s entre eles) dá +1% de XP por abate, até +50%
var abate_seq := 0
var abate_seq_ate := 0.0
const ABATE_SEQ_JANELA := 6.0
var cooldowns := {} # nome -> hora em que libera
var buffs := {} # nome -> hora em que acaba
var invencivel_ate := 0.0
var coletando: Dictionary = {}
var coleta_prox := 0.0
var golpes_pend: Array = [] # {em, fn}
var ultimo_save := 0.0
var conq_prontas := -1
var _conq_olhar := 0.0
var em_luta_ate := 0.0
var morto_ate := 0.0
var lugar := "vila"
var tier := 0
var andar := 1
var masmorra_inicio := 0.0
var sala_atual := -1
var ondas_restantes := 0
var chefe_masmorra: Monstro = null
var interacao: Dictionary = {} # o que o botão de ação faz agora
var titulo := true
var tempo_lava := 0.0
var passo_som := 0.0

func agora() -> float:
	return E.relogio

# resolução automática (Leve/Médio): se os quadros caem abaixo do alvo, o 3D desenha um pouco menor; volta quando sobra
var _escala_base := 1.0
var _escala_k := 1.0
var _escala_t := 0.0
var _escala_bom := 0.0
func _resolucao_auto(dt: float) -> void:
	if E.graficos() >= 2:
		return
	_escala_t += dt
	if _escala_t < 2.0:
		return
	_escala_t = 0.0
	var fps := Engine.get_frames_per_second()
	var alvo := float(Engine.max_fps)
	if fps < alvo * 0.85 and _escala_k > 0.66:
		_escala_k = maxf(0.65, _escala_k * 0.9)
		_escala_bom = 0.0
	elif fps >= alvo * 0.97:
		_escala_bom += 2.0
		if _escala_bom >= 8.0 and _escala_k < 1.0:
			_escala_k = minf(1.0, _escala_k * 1.05)
			_escala_bom = 0.0
	else:
		_escala_bom = 0.0
	get_viewport().scaling_3d_scale = _escala_base * _escala_k

func aplicar_graficos() -> void:
	var g := E.graficos()
	var vp := get_viewport()
	# a tela do celular tem muito pixel: o 3D desenha menor e estica; a interface continua nítida
	var lado: float = max(DisplayServer.window_get_size().x, 1280)
	var alvo: float = [960.0, 1280.0, 1600.0][g]
	vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
	vp.scaling_3d_scale = clampf(alvo / lado, 0.4, 1.0)
	_escala_base = vp.scaling_3d_scale
	_escala_k = 1.0
	vp.msaa_3d = Viewport.MSAA_2X if g >= 2 else Viewport.MSAA_DISABLED
	vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA if g == 1 else Viewport.SCREEN_SPACE_AA_DISABLED
	RenderingServer.directional_shadow_atlas_set_size([1024, 2048, 2048][g], true)
	RenderingServer.directional_soft_shadow_filter_set_quality([RenderingServer.SHADOW_QUALITY_HARD, RenderingServer.SHADOW_QUALITY_SOFT_VERY_LOW, RenderingServer.SHADOW_QUALITY_SOFT_LOW][g])
	vp.mesh_lod_threshold = [8.0, 4.0, 1.5][g]
	Engine.max_fps = 60 if g >= 2 else 30

func _ready() -> void:
	E.rng.randomize()
	aplicar_graficos()
	cam = Camera3D.new()
	cam.fov = 58
	cam.far = 400.0
	add_child(cam)
	for n in ["golpe1", "golpe2", "minerar1", "minerar2", "clique", "nivel", "pegar", "erro", "moedas", "cortar", "forja", "bau", "espada", "magia", "passo0", "passo1", "passo2", "passo3",
			"esp_corte_1", "esp_corte_2", "esp_corte_3", "esp_corte_forte_1", "esp_corte_forte_2", "esp_giro_1", "esp_giro_2", "esp_esmagar",
			"esp_estocada_1", "esp_pisao", "esp_vento_forte_1", "explosao", "q_bola_lanca_1", "q_bola_explode_1", "q_meteoro_cai_1",
			"q_meteoro_impacto_1", "q_gelo_1", "q_raio_1", "q_raio_2", "q_cura", "q_carga_fogo", "q_carga_gelo", "q_carga_arcano",
			"faisca_lanca", "faisca_acerto", "acerto_1", "acerto_2", "acerto_forte_1", "pouso_forte", "q_salto_1", "q_golpe_1", "pesca_boia", "pesca_lanca", "pesca_molinete", "pesca_splash",
			"arma_sacar", "pano", "cinto", "livro", "livro_fecha",
			"arvore_range", "arvore_queda", "passo_grama0", "passo_grama1", "passo_grama2", "passo_madeira0", "passo_madeira1", "passo_madeira2",
			"passo_neve0", "passo_neve1", "passo_neve2", "passo_pedra0", "passo_pedra1", "passo_pedra2",
			"mon_morre1", "mon_morre2", "mon_morre3", "mon_morre4", "mon_dor1", "mon_dor2", "mon_dor3", "mon_dor4",
			"mon_rugido1", "mon_rugido2", "mon_rugido3", "mon_inseto1", "mon_inseto2", "mon_inseto3"]:
		var p := AudioStreamPlayer.new()
		p.stream = load("res://sons/%s.ogg" % n)
		p.volume_db = -6.0 if not n.begins_with("passo") else -16.0
		p.max_polyphony = 3
		add_child(p)
		sons[n] = p
	musica = AudioStreamPlayer.new()
	musica.volume_db = -14.0
	add_child(musica)
	hud = Hud.new()
	hud.jogo = self
	var camada := CanvasLayer.new()
	add_child(camada)
	camada.add_child(hud)
	ui = Ui.new()
	ui.jogo = self
	var camada2 := CanvasLayer.new()
	camada2.layer = 2
	add_child(camada2)
	camada2.add_child(ui)
	heroi = Heroi.new()
	add_child(heroi)
	# título: a ilha ao fundo (André 2026-12-16: "só quero a ilha"), câmera girando devagar
	E.novo()
	ir_para("livre", 0, 1, false)
	heroi.visible = true
	heroi.vestir(E.s.equip)
	var p_tit: Vector3 = mapa.pontos.entrada
	heroi.position = Vector3(p_tit.x, mapa.chao(p_tit), p_tit.z)
	heroi.rotation.y = 0.0
	heroi.tocar("idle")
	cam_dist = 4.2
	cam_pitch = -0.08
	ui.abrir_titulo()
	# voltou das Terras Livres (mundo_livre/terras_livres.gd): entra direto no Continuar, sem a tela de título
	if Engine.has_meta("voltar_das_terras_livres"):
		Engine.remove_meta("voltar_das_terras_livres")
		ui.fechar()
		comecar(true)

var _chegou_em := 0.0
# ao cair, o mundo perde a cor e escurece um pouco; volta ao renascer
var _cinza := 0.0
func _cinza_morte(dt: float) -> void:
	var alvo_c := 1.0 if heroi.morto else 0.0
	if is_equal_approx(_cinza, alvo_c):
		return
	_cinza = move_toward(_cinza, alvo_c, dt * (1.6 if heroi.morto else 2.5))
	var en = mapa.get("env_atual")
	if en is Environment:
		en.adjustment_saturation = lerp(1.15, 0.12, _cinza)
		en.adjustment_brightness = lerp(1.0, 0.72, _cinza)
	if _cinza == 0.0 and hud:
		hud._ret_t = -99.0  # retrato do canto volta a ter cor na hora

func som(n: String, tom := 1.0) -> void:
	if sons.has(n) and E.s.get("sons_on", true):
		var p: AudioStreamPlayer = sons[n]
		p.pitch_scale = tom
		p.play()

func tocar_musica(arq: String) -> void:
	var s: AudioStream = load(arq)
	if musica.stream == s and musica.playing:
		return
	if s is AudioStreamOggVorbis:
		(s as AudioStreamOggVorbis).loop = true
	musica.stream = s
	if E.s.get("musica_on", true):
		musica.play()

func comecar(carregar: bool) -> void:
	var descanso := {}
	if not (carregar and E.carregar()):
		E.novo()
	else:
		# tempo fora do jogo vira experiência e ouro de descanso (até 8 h, metade do ritmo de caçar)
		var fora: float = Time.get_unix_time_from_system() - float(E.s.get("salvo_em", Time.get_unix_time_from_system()))
		if fora > 300.0:
			var mins: float = min(fora / 60.0, 480.0)
			var nv0 := int(E.s.nivel)
			var xp_d := D.xp_monstro(nv0) * mins * 0.8
			var ouro_d := int(D.ouro_monstro(nv0) * mins * 0.8)
			E.ganhar_xp(xp_d)
			E.s.ouro = int(E.s.ouro) + ouro_d
			descanso = {"min": int(mins), "xp": int(xp_d), "ouro": ouro_d, "niveis": int(E.s.nivel) - nv0, "fora": int(fora / 60.0)}
	titulo = false
	E.cacadas()
	heroi.visible = true
	cam_dist = 5.5
	cam_pitch = -0.32
	var st := E.stats()
	if E.s.hp < 0:
		E.s.hp = st.hp
		E.s.mp = st.mp
	heroi.vestir(E.s.equip)
	heroi.por_titulo(E.titulo_nome())
	heroi.por_aura(E.aura_cor())
	# André 2026-12-16: "quero apagar o jogo todo e deixar a gente começando só nessa ilha, tipo Minecraft, sobrevivência";
	# a vila, os mundos, a loja e as masmorras saíram do jogo (o código fica, mas nada leva até eles)
	ir_para("livre", 0, 1)
	ultimo_save = agora()
	if not descanso.is_empty():
		ui.abrir("descanso", descanso)
	elif String(E.s.get("novidades", "")) != String(D.NOVIDADES[0][0]) and int(E.s.nivel) > 1:
		ui.abrir("novidades")
	elif E.diario_pronto():
		ui.abrir("diario")

# ================= troca de lugar =================
func ir_para(l: String, t: int, n_andar := 1, com_musica := true) -> void:
	_medida = {"t": 0.0, "n": 0, "feito": false}
	_chegou_em = E.relogio
	_chuva_ate = 0.0
	cam_foco = {}
	if _chuva_no and is_instance_valid(_chuva_no):
		_chuva_no.queue_free()
	_chuva_no = null
	corrida_fim(false, true)
	if l == "masmorra":
		heroi.desmontar()
	else:
		_arena_fim()
		arena_on = false
	horda = {}
	procurado = null
	_procurado_visto = false
	rico = {}
	if not cerco.is_empty():
		_cerco_fim(false)
	_pescar_parar()
	_horda_prox = agora() + randf_range(150.0, 240.0)
	_dourado_prox = agora() + randf_range(100.0, 200.0)
	_lendario_prox = agora() + randf_range(420.0, 720.0)
	lendario = null
	for m in monstros:
		m.queue_free()
	monstros.clear()
	for p in projeteis:
		p.no.queue_free()
	projeteis.clear()
	for f in efeitos:
		if is_instance_valid(f.no):
			f.no.queue_free()
	efeitos.clear()
	golpes_pend.clear()
	alvo = null
	coletando = {}
	if construcao:
		construcao.sair()
		construcao.queue_free()
		construcao = null
	if mapa:
		mapa.queue_free()
	lugar = l
	tier = t
	andar = n_andar
	mapa = Mapa.new()
	add_child(mapa)
	if l == "vila":
		mapa.montar_vila()
		musica_lugar = "res://sons/musica_vila.ogg"
		if com_musica: tocar_musica(musica_lugar)
	elif l == "mundo":
		mapa.montar_mundo(t)
		E.missao_evento("entrar", t, 1)
		musica_lugar = "res://sons/musica_mundo.ogg"
		if com_musica: tocar_musica(musica_lugar)
	elif l == "livre":
		mapa.montar_livre(Construcao.ler_save())
		musica_lugar = "res://sons/musica_mundo.ogg"
		if com_musica: tocar_musica(musica_lugar)
		construcao = Construcao.new()
		add_child(construcao)
		construcao.preparar(self, Construcao.ler_save())
	elif arena_on:
		mapa.montar_arena(t)
		arena = {"onda": 0, "prox": agora() + 4.0, "bichos": [], "medalhas": 0, "ouro": 0, "modo": _arena_modo}
		musica_lugar = "res://sons/musica_masmorra.ogg"
		if com_musica: tocar_musica(musica_lugar)
	else:
		mapa.montar_masmorra(t, n_andar)
		musica_lugar = "res://sons/musica_masmorra.ogg"
		if com_musica: tocar_musica(musica_lugar)
		masmorra_inicio = agora()
		sala_atual = 0
		ondas_restantes = 0
		chefe_masmorra = null
	for n in mapa.ninhos:
		n["ativo"] = false
		n["vivos"] = []
		n["volta"] = 0.0
	var e: Vector3 = mapa.pontos.entrada
	e.y = mapa.chao(e)
	heroi.position = e
	heroi.rotation.y = PI
	cam_yaw = 0.0
	if not titulo:
		E.s.lugar = l if l in ["mundo", "livre"] else "vila"
		E.s.mundo = t
		E.salvar()
	hud.trocou_lugar()
	if l == "vila" and not _dica_guia_vila and not titulo:
		_dica_guia_vila = true
		E.aviso("Dica: no botão Mapa tem o guia da vila (loja, estábulo, mercenários... com Ir até lá)", Color(0.75, 0.9, 1.0))
	_clima()
	trocar_pet()
	trocar_merc()
	_memorias_montar()
	_acamp_apagar()
	_mover_camera(1.0)

# ================= laço =================
var _missao_vista := 0.0
var musica_lugar := ""
var _musica_chefe_ate := 0.0
var cam_foco := {}

# música de chefe enquanto ele está brigando perto dela
func _musica_luta(t: float) -> void:
	for m in monstros:
		if m.chefe and m.vivo() and m.estado in ["perseguir", "atacar"] and m.position.distance_to(heroi.position) < 32.0:
			_musica_chefe_ate = t + 6.0
			# apresentação do chefe na primeira vez que ele parte para cima
			if not m.has_meta("apresentado"):
				m.set_meta("apresentado", true)
				var sub := "Chefe da masmorra" if lugar == "masmorra" else ("Eco do chefe" if m.has_meta("eco") else ("Chefe da ilha" if lugar == "livre" else "Chefe deste mundo"))
				hud.faixa(m.nome.to_upper(), "%s · Nível %d" % [sub, m.nv], Color(1.0, 0.45, 0.3))
				_tremer(0.25)
				# a câmera mostra o chefe por um instante (ela fica protegida enquanto isso)
				cam_foco = {"m": m, "ate": t + 1.8}
				invencivel_ate = maxf(invencivel_ate, t + 1.8)
				m.atordoado_ate = maxf(m.atordoado_ate, t + 1.6)
				if m.nomes.has("rugir"):
					m.tocar_golpe("rugir", 0.2)
				_voz(m, "rugido")
				som("pouso_forte", 0.6)
			break
	if t < _musica_chefe_ate:
		tocar_musica("res://sons/musica_chefe.ogg")
	elif musica_lugar != "":
		tocar_musica(musica_lugar)
var clima: GPUParticles3D

# partículas do ar em volta dela: pólen, folhas, areia, neve, brasas, poeira mágica
func _clima() -> void:
	var tipo := "polen"
	if lugar == "masmorra":
		tipo = "poeira"
	elif lugar == "mundo":
		tipo = ["polen", "folhas", "areia", "neve", "brasas", "astral"][tier]
	var cfg: Dictionary = {
		"polen": {"n": 50, "cor": Color(1.0, 0.95, 0.6, 0.9), "tam": 0.06, "vel": Vector3(0.2, 0.1, 0), "grav": Vector3(0, -0.02, 0), "brilho": 1.5, "vida": 8.0},
		"folhas": {"n": 70, "cor": Color(0.55, 0.62, 0.25, 1.0), "tam": 0.14, "vel": Vector3(0.6, -0.6, 0.2), "grav": Vector3(0, -0.3, 0), "brilho": 0.0, "vida": 9.0},
		"areia": {"n": 140, "cor": Color(0.95, 0.82, 0.55, 0.55), "tam": 0.05, "vel": Vector3(4.0, 0.1, 1.0), "grav": Vector3(0, -0.05, 0), "brilho": 0.0, "vida": 3.0},
		"neve": {"n": 320, "cor": Color(1, 1, 1, 0.95), "tam": 0.07, "vel": Vector3(0.4, -1.3, 0.1), "grav": Vector3(0, -0.2, 0), "brilho": 0.3, "vida": 7.0},
		"brasas": {"n": 130, "cor": Color(1.0, 0.45, 0.1, 1.0), "tam": 0.09, "vel": Vector3(0.2, 1.2, 0), "grav": Vector3(0, 0.15, 0), "brilho": 4.0, "vida": 5.0},
		"astral": {"n": 90, "cor": Color(0.75, 0.55, 1.0, 1.0), "tam": 0.06, "vel": Vector3(0, 0.5, 0), "grav": Vector3(0, 0.05, 0), "brilho": 3.0, "vida": 6.0},
		"poeira": {"n": 40, "cor": Color(1.0, 0.85, 0.6, 0.6), "tam": 0.04, "vel": Vector3(0.1, 0.05, 0), "grav": Vector3.ZERO, "brilho": 0.8, "vida": 8.0},
	}[tipo]
	clima = GPUParticles3D.new()
	mapa.add_child(clima)
	clima.amount = int(cfg.n * [0.4, 0.7, 1.0][E.graficos()])
	clima.lifetime = cfg.vida
	clima.preprocess = cfg.vida
	clima.visibility_aabb = AABB(Vector3(-30, -10, -30), Vector3(60, 30, 60))
	clima.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(18, 6, 18)
	var v: Vector3 = cfg.vel
	pm.direction = v.normalized() if v.length() > 0.0 else Vector3.UP
	pm.spread = 25.0
	pm.initial_velocity_min = v.length() * 0.6
	pm.initial_velocity_max = v.length() * 1.2
	pm.gravity = cfg.grav
	pm.turbulence_enabled = tipo in ["folhas", "polen", "astral", "brasas"]
	pm.turbulence_noise_strength = 0.6
	pm.angular_velocity_min = -90.0 if tipo == "folhas" else 0.0
	pm.angular_velocity_max = 90.0 if tipo == "folhas" else 0.0
	pm.scale_min = 0.6
	pm.scale_max = 1.3
	if tipo == "folhas":
		pm.hue_variation_min = -0.06
		pm.hue_variation_max = 0.04
	var fade := Gradient.new()
	fade.set_color(0, Color(1, 1, 1, 0))
	fade.set_color(1, Color(1, 1, 1, 0))
	fade.add_point(0.15, Color(1, 1, 1, 1))
	fade.add_point(0.85, Color(1, 1, 1, 1))
	var gt := GradientTexture1D.new()
	gt.gradient = fade
	pm.color_ramp = gt
	pm.color = cfg.cor
	clima.process_material = pm
	var q := QuadMesh.new()
	q.size = Vector2.ONE * float(cfg.tam)
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.vertex_color_use_as_albedo = true
	# formato de verdade: folha recortada; neve, pólen e brasas redondos e macios
	if tipo == "folhas":
		mat.albedo_texture = _tex_folha()
		q.size = Vector2(1.0, 0.6) * float(cfg.tam) * 1.6
	else:
		mat.albedo_texture = _tex_fx("circle_05")
		q.size = Vector2.ONE * float(cfg.tam) * 2.0
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	if float(cfg.brilho) > 0.0:
		mat.emission_enabled = true
		mat.emission = Color(cfg.cor.r, cfg.cor.g, cfg.cor.b)
		mat.emission_energy_multiplier = cfg.brilho
		mat.emission_texture = mat.albedo_texture
	q.material = mat
	clima.draw_pass_1 = q
	clima.position = heroi.position + Vector3(0, 3, 0)
	_criar_vagalumes()
	_criar_borboletas()
	_criar_fumacas()

# folha caindo: elipse pontuda com nervura, desenhada uma vez (tons variam pela cor da partícula)
var _folha_tex: ImageTexture
func _tex_folha() -> Texture2D:
	if _folha_tex:
		return _folha_tex
	var im := Image.create(64, 40, false, Image.FORMAT_RGBA8)
	for y in 40:
		for x in 64:
			var u := (x - 32.0) / 30.0
			var v := (y - 20.0) / 17.0
			var larg := (1.0 - u * u) * (0.85 + 0.15 * u)
			var dentro := absf(v) < larg
			if not dentro:
				continue
			var borda := clampf((larg - absf(v)) * 6.0, 0.0, 1.0)
			var tom := 0.82 + 0.18 * (1.0 - absf(v) / maxf(larg, 0.01))
			if absf(v) < 0.06 and absf(u) < 0.95:
				tom = 1.15
			im.set_pixel(x, y, Color(tom, tom, tom * 0.9, borda))
	im.generate_mipmaps()
	_folha_tex = ImageTexture.create_from_image(im)
	return _folha_tex

# vaga-lumes: à noite, nos campos, na floresta e na vila
# fumaça saindo das chaminés da vila (sobe devagar e vai com o vento)
func _criar_fumacas() -> void:
	if lugar != "vila" or E.graficos() == 0:
		return
	for c in mapa.chamines:
		var pt := _fx_part("smoke_04", Color(0.55, 0.53, 0.52, 0.9), 16, 6.0, 1.6, 0.6, Vector3(0.22, 0.32, 0.08), 12.0, false)
		pt.one_shot = false
		pt.explosiveness = 0.0
		pt.randomness = 0.5
		pt.damping_min = 0.05
		pt.damping_max = 0.15
		pt.preprocess = 6.0
		pt.scale_amount_min = 0.7
		pt.scale_amount_max = 1.2
		var curva := Curve.new()
		curva.add_point(Vector2(0, 0.35))
		curva.add_point(Vector2(1, 1.0))
		pt.scale_amount_curve = curva
		mapa.add_child(pt)
		pt.global_position = (c as Vector3) + Vector3(0, 0.25, 0)
		pt.emitting = true

# borboletas de dia nos campos e na vila (somem à noite e na chuva)
var borboletas: GPUParticles3D
func _criar_borboletas() -> void:
	borboletas = null
	if not (lugar == "vila" or (lugar == "mundo" and tier in [0, 1, 5])):
		return
	borboletas = GPUParticles3D.new()
	mapa.add_child(borboletas)
	borboletas.amount = int(36 * [0.4, 0.7, 1.0][E.graficos()])
	borboletas.lifetime = 9.0
	borboletas.preprocess = 9.0
	borboletas.visibility_aabb = AABB(Vector3(-25, -5, -25), Vector3(50, 12, 50))
	borboletas.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(10, 0.5, 10)
	pm.direction = Vector3.UP
	pm.spread = 180.0
	pm.initial_velocity_min = 0.4
	pm.initial_velocity_max = 0.9
	pm.gravity = Vector3.ZERO
	pm.turbulence_enabled = true
	pm.turbulence_noise_strength = 2.2
	pm.turbulence_noise_scale = 2.0
	pm.turbulence_noise_speed_random = 0.6
	pm.particle_flag_rotate_y = true
	pm.angle_min = 0.0
	pm.angle_max = 360.0
	pm.angular_velocity_min = -60.0
	pm.angular_velocity_max = 60.0
	var cur := Curve.new()
	cur.add_point(Vector2(0.0, 0.0))
	cur.add_point(Vector2(0.08, 1.0))
	cur.add_point(Vector2(0.92, 1.0))
	cur.add_point(Vector2(1.0, 0.0))
	var ct := CurveTexture.new()
	ct.curve = cur
	pm.scale_curve = ct
	pm.scale_min = 0.12
	pm.scale_max = 0.16
	var gr := Gradient.new()
	gr.set_color(0, Color(1.0, 0.55, 0.1))
	gr.set_color(1, Color(0.35, 0.55, 1.0))
	gr.add_point(0.3, Color(1.0, 0.9, 0.25))
	gr.add_point(0.55, Color(0.98, 0.97, 0.92))
	gr.add_point(0.8, Color(0.95, 0.45, 0.75))
	if lugar == "mundo" and tier == 5:
		# Abismo Etéreo: borboletas astrais que brilham (de dia e de noite)
		gr.set_color(0, Color(0.3, 0.85, 1.0))
		gr.set_color(1, Color(0.75, 0.4, 1.0))
		gr.set_color(2, Color(0.55, 0.6, 1.0))
		gr.set_color(3, Color(0.4, 1.0, 0.85))
		gr.set_color(4, Color(0.95, 0.55, 1.0))
	gr.interpolation_mode = Gradient.GRADIENT_INTERPOLATE_CONSTANT
	var gt := GradientTexture1D.new()
	gt.gradient = gr
	pm.color_initial_ramp = gt
	borboletas.process_material = pm
	# asas: leque de triângulos (asa de cima maior), espelhado
	var v := PackedVector3Array()
	var asa := [Vector3(0.55, 0, -0.5), Vector3(0.85, 0, -0.15), Vector3(0.6, 0, 0.2), Vector3(0.3, 0, 0.5), Vector3(0.05, 0, 0.3)]
	for sx in [-1.0, 1.0]:
		for i in asa.size() - 1:
			var a: Vector3 = asa[i]
			var b: Vector3 = asa[i + 1]
			v.append_array([Vector3(0, 0, -0.05), Vector3(a.x * sx, 0, a.z), Vector3(b.x * sx, 0, b.z)])
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = v
	var nrm := PackedVector3Array()
	nrm.resize(v.size())
	nrm.fill(Vector3.UP)
	arr[Mesh.ARRAY_NORMAL] = nrm
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var sm := ShaderMaterial.new()
	sm.shader = load("res://borboleta.gdshader")
	sm.set_shader_parameter("brilho", 1.6 if (lugar == "mundo" and tier == 5) else 0.25)
	am.surface_set_material(0, sm)
	borboletas.draw_pass_1 = am
	borboletas.scale = Vector3.ONE
	borboletas.position = heroi.position + Vector3(0, 0.9, 0)
	borboletas.amount_ratio = 0.0

var vagalumes: GPUParticles3D
func _criar_vagalumes() -> void:
	vagalumes = null
	if not (lugar == "vila" or (lugar == "mundo" and tier <= 1)):
		return
	vagalumes = GPUParticles3D.new()
	mapa.add_child(vagalumes)
	vagalumes.amount = int(64 * [0.4, 0.7, 1.0][E.graficos()])
	vagalumes.lifetime = 6.0
	vagalumes.preprocess = 6.0
	vagalumes.visibility_aabb = AABB(Vector3(-25, -5, -25), Vector3(50, 15, 50))
	vagalumes.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(16, 1.2, 16)
	pm.direction = Vector3.UP
	pm.spread = 180.0
	pm.initial_velocity_min = 0.1
	pm.initial_velocity_max = 0.4
	pm.gravity = Vector3.ZERO
	pm.turbulence_enabled = true
	pm.turbulence_noise_strength = 1.2
	pm.turbulence_noise_scale = 3.0
	var pisca := Gradient.new()
	pisca.set_color(0, Color(1, 1, 1, 0))
	pisca.set_color(1, Color(1, 1, 1, 0))
	pisca.add_point(0.2, Color(1, 1, 1, 1))
	pisca.add_point(0.35, Color(1, 1, 1, 0.2))
	pisca.add_point(0.5, Color(1, 1, 1, 1))
	pisca.add_point(0.8, Color(1, 1, 1, 0.9))
	var gt := GradientTexture1D.new()
	gt.gradient = pisca
	pm.color_ramp = gt
	pm.color = Color(0.85, 1.0, 0.35)
	vagalumes.process_material = pm
	var q := QuadMesh.new()
	q.size = Vector2.ONE * 0.17
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.vertex_color_use_as_albedo = true
	mat.albedo_texture = Mapa._bolinha()
	q.material = mat
	vagalumes.draw_pass_1 = q
	vagalumes.amount_ratio = 0.0
	vagalumes.position = heroi.position + Vector3(0, 1.4, 0)

# mede os quadros por segundo nos primeiros segundos de cada lugar; se o aparelho não aguenta, baixa os gráficos sozinho
const CICLO_DIA := 1200.0 # 20 minutos de jogo = um dia
var _hora_t := 0.0
func e_noite() -> bool:
	return mapa != null and mapa.noite > 0.5

# ---------- Corrida das Argolas: passe pelas argolas da estrada antes do tempo acabar ----------
var corrida := {}
const CORRIDA_ARGOLAS := 9
const CORRIDA_INICIO := 12.0
const CORRIDA_POR := 5.0
func corrida_comecar() -> void:
	if not corrida.is_empty():
		E.aviso("A corrida já está valendo! Siga as argolas.", Color(1, 0.8, 0.4))
		return
	var pts: Array = mapa.estrada_pts
	if pts.size() < 10:
		return
	var argolas := []
	var nos := []
	# a estrada sai do acampamento: argolas a cada trecho, até perto da metade (zona mais tranquila)
	var fim := int(pts.size() * 0.45)
	for k in CORRIDA_ARGOLAS:
		var idx := int(lerpf(pts.size() * 0.06, fim, float(k) / (CORRIDA_ARGOLAS - 1)))
		var q: Vector2 = pts[idx]
		var q2: Vector2 = pts[mini(idx + 1, pts.size() - 1)]
		var desv := (k % 3 - 1) * 1.2
		var dirv := (q2 - q).normalized()
		var lat := Vector2(-dirv.y, dirv.x) * desv
		var p := Vector3(q.x + lat.x, 0, q.y + lat.y)
		p.y = mapa.chao(p)
		argolas.append(p)
		nos.append(_argola(p, atan2(dirv.x, dirv.y), k == CORRIDA_ARGOLAS - 1))
	var t := agora()
	corrida = {"argolas": argolas, "nos": nos, "i": 0, "ini": t, "ate": t + CORRIDA_INICIO}
	_corrida_destacar()
	hud.faixa("CORRIDA DAS ARGOLAS!", "Passe pelas %d argolas da estrada · cada uma dá +%d s" % [CORRIDA_ARGOLAS, int(CORRIDA_POR)], Color(1, 0.85, 0.4))
	som("q_salto_1", 1.2)

func _argola(p: Vector3, ang: float, ultima: bool) -> Node3D:
	var no := Node3D.new()
	no.position = p + Vector3(0, 2.3, 0)
	no.rotation.y = ang
	mapa.add_child(no)
	var tor := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 1.85
	tm.outer_radius = 2.1
	tm.rings = 28
	tm.ring_segments = 8
	tor.mesh = tm
	tor.rotation.x = PI * 0.5
	tor.material_override = _mat_brilho(Color(0.75, 0.3, 1.0, 0.9) if ultima else Color(1.0, 0.75, 0.15, 0.9), false)
	tor.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	tor.name = "aro"
	no.add_child(tor)
	no.visible = false
	return no

func _corrida_destacar() -> void:
	var i: int = corrida.i
	for k in corrida.nos.size():
		var no = corrida.nos[k]
		if not is_instance_valid(no):
			continue
		no.visible = k >= i and k <= i + 1
		no.scale = Vector3.ONE * (1.0 if k == i else 0.6)

func _corrida_tick(t: float) -> void:
	if corrida.is_empty():
		return
	var i: int = corrida.i
	var p: Vector3 = corrida.argolas[i]
	var no = corrida.nos[i]
	if is_instance_valid(no):
		var aro = no.get_node_or_null("aro")
		if aro:
			aro.scale = Vector3.ONE * (1.0 + 0.06 * sin(t * 8.0))
	var hp := heroi.position
	if Vector2(hp.x - p.x, hp.z - p.z).length() < 3.0 and absf(hp.y - p.y) < 4.5:
		_particulas(p + Vector3(0, 2.3, 0), Color(1, 0.85, 0.35), 24, 4.0, 0.6, 0.12, -2.0, 120.0)
		som("pegar", 1.0 + i * 0.06)
		if is_instance_valid(no):
			no.queue_free()
		corrida.i = i + 1
		if corrida.i >= corrida.argolas.size():
			corrida_fim(true)
			return
		corrida.ate = float(corrida.ate) + CORRIDA_POR
		_numero(hp + Vector3(0, 2.4, 0), "+%d s" % int(CORRIDA_POR), Color(1, 0.9, 0.5), 1.0)
		_corrida_destacar()
	elif t > float(corrida.ate):
		corrida_fim(false)

func corrida_fim(venceu: bool, calado := false) -> void:
	if corrida.is_empty():
		return
	for no in corrida.nos:
		if is_instance_valid(no):
			no.queue_free()
	var tempo_c := agora() - float(corrida.ini)
	corrida = {}
	if calado:
		return
	if not venceu:
		hud.faixa("TEMPO ESGOTADO", "Fale com a bandeira da largada para tentar de novo", Color(1, 0.5, 0.4))
		som("erro")
		return
	E.s.contas["corridas"] = int(E.s.contas.get("corridas", 0)) + 1
	if not E.s.has("corrida_rec"):
		E.s["corrida_rec"] = {}
	var rec: float = float(E.s.corrida_rec.get(str(tier), 0.0))
	var novo := rec <= 0.0 or tempo_c < rec
	if novo:
		E.s.corrida_rec[str(tier)] = tempo_c
	var ouro := int(D.ouro_monstro(int(E.s.nivel)) * 40.0)
	E.s.ouro = int(E.s.ouro) + ouro
	var extra := ""
	var hoje := Time.get_date_string_from_system()
	if not E.s.has("corrida_dia"):
		E.s["corrida_dia"] = {}
	if String(E.s.corrida_dia.get(str(tier), "")) != hoje:
		E.s.corrida_dia[str(tier)] = hoje
		E.dar_item("medalha_arena", 3)
		E.dar_item("essencia", 2)
		extra = " · 3 medalhas e 2 essências (1ª do dia)"
	som("nivel", 1.1)
	hud.faixa("CORRIDA COMPLETA! %.1f s" % tempo_c, ("NOVO RECORDE! " if novo else "Recorde: %.1f s · " % rec) + "%d ouro%s" % [ouro, extra], Color(1, 0.85, 0.4))
	E.salvar()

# ---------- Golpe Supremo: barra que enche lutando; cheia, solta um golpe enorme em área ----------
var supremo := 0.0
var _sup_sem_ganho_ate := 0.0
const NOME_SUPREMO := {"espada": "Lâmina da Aurora", "montante": "Terremoto", "cajado": "Chuva de Estrelas", "adagas": "Dança das Sombras"}
const COR_SUPREMO := {"espada": Color(1.0, 0.85, 0.35), "montante": Color(1.0, 0.5, 0.2), "cajado": Color(0.55, 0.75, 1.0), "adagas": Color(0.55, 1.0, 0.6)}
func golpe_supremo() -> void:
	_sacar_arma()
	if supremo < 100.0 or heroi.morto or heroi.ocupado() or ui.aberto() or lugar == "vila":
		return
	supremo = 0.0
	_sup_sem_ganho_ate = agora() + 3.0
	_apear()
	var tipo := E.arma_tipo()
	var cor: Color = COR_SUPREMO.get(tipo, Color(1, 0.85, 0.35))
	var st := E.stats()
	E.s.contas["supremos"] = int(E.s.contas.get("supremos", 0)) + 1
	hud.faixa(String(NOME_SUPREMO.get(tipo, "Golpe Supremo")).to_upper(), "Golpe Supremo", cor)
	invencivel_ate = maxf(invencivel_ate, agora() + 2.0)
	Engine.time_scale = 0.4
	get_tree().create_timer(0.5, true, false, true).timeout.connect(func(): Engine.time_scale = 1.0)
	_particulas(heroi.position + Vector3(0, 1.0, 0), cor, 40, 4.0, 0.8, 0.14, 2.0, 180.0)
	_clarao(heroi.position + Vector3(0, 1.5, 0), cor, 10.0, 0.6)
	som("q_carga_arcano", 0.7)
	if tipo == "cajado":
		var hab := _hab_anim("magia_cima", 0.2, 1.15)
		var t0 := hab.em(0.5)
		for k in 7:
			_agendar(t0 + k * 0.16, func():
				var a := randf() * TAU
				var c := heroi.position + Vector3(cos(a), 0, sin(a)) * (randf_range(1.5, 7.0) if k > 0 else 0.0)
				if k == 0 and alvo and is_instance_valid(alvo) and alvo.vivo():
					c = alvo.position
				c.y = mapa.chao(c)
				# estrela caindo do céu até o ponto
				var est := MeshInstance3D.new()
				var sm := SphereMesh.new()
				sm.radius = 0.35
				sm.height = 0.7
				est.mesh = sm
				est.material_override = _mat_brilho(Color(0.8, 0.9, 1.0))
				est.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				add_child(est)
				est.position = c + Vector3(3.0, 16.0, 1.0)
				var tw := create_tween()
				tw.tween_property(est, "position", c + Vector3(0, 0.3, 0), 0.24)
				tw.tween_callback(func():
					est.queue_free()
					_impacto(c, cor, 3.5)
					_clarao(c + Vector3(0, 1.0, 0), cor, 6.0, 0.25)
					_golpe_area(c, 3.5, st.atk * 4.0)
					som("q_meteoro_impacto_1", randf_range(0.85, 1.1))
					_tremer(0.15)))
	else:
		var hab := _hab_anim("salto", 0.25, 1.15)
		var t0 := hab.em(0.47)
		var t1 := hab.em(1.17)
		var p0 := heroi.position
		_agendar(t0, func():
			som("q_salto_1", 0.8)
			var tw := create_tween()
			tw.tween_method(func(k: float):
				heroi.position = Vector3(p0.x, mapa.chao(p0) + sin(PI * k) * 3.0, p0.z), 0.0, 1.0, t1 - t0))
		_agendar(t1, func():
			heroi.position = Vector3(p0.x, mapa.chao(p0), p0.z)
			for k in 3:
				_agendar(agora() + k * 0.12, func():
					_impacto(heroi.position, cor, 3.0 + k * 3.0)
					_onda(heroi.position, 3.0 + k * 3.0, cor))
			_golpe_area(heroi.position, 9.0, st.atk * (14.0 if tipo == "montante" else (12.0 if tipo == "espada" else 10.0)))
			_clarao(heroi.position + Vector3(0, 1.0, 0), cor, 14.0, 0.5)
			som("esp_pisao", 0.7)
			som("pouso_forte", 0.8)
			_tremer(0.45)
			_parar(0.12))

# ---------- estrela cadente: à noite, risca o céu; toque em Fazer um pedido a tempo ----------
var estrela := {}
var _estrela_prox := 90.0
const DESEJOS := [["xp", 30.0, "+30% de experiência"], ["ouro", 30.0, "+30% de ouro"], ["sorte", 40.0, "+40 de sorte (saque melhor)"]]
func _estrela_tick(t: float) -> void:
	if not estrela.is_empty():
		var k: float = (t - float(estrela.ini)) / 2.6
		var no = estrela.no
		if is_instance_valid(no):
			if k <= 1.0:
				no.global_position = (estrela.a as Vector3).lerp(estrela.b, k)
				no.visible = true
			else:
				no.visible = false
		if t > float(estrela.ate):
			if is_instance_valid(no):
				no.queue_free()
			estrela = {}
		return
	if titulo or lugar == "masmorra" or mapa == null or mapa.noite < 0.8 or t < _estrela_prox or ui.aberto():
		return
	_estrela_prox = t + randf_range(150.0, 300.0)
	var fr := -cam.global_basis.z
	fr.y = 0.0
	fr = fr.normalized()
	var di := Vector3(fr.z, 0, -fr.x)
	var lado := 1.0 if randf() < 0.5 else -1.0
	var c := cam.global_position + fr * 140.0
	var a := c + di * 90.0 * lado + Vector3(0, 75, 0)
	var b := c - di * 70.0 * lado + Vector3(0, 45, 0)
	var no := Node3D.new()
	add_child(no)
	no.global_position = a
	var cab := MeshInstance3D.new()
	var q := QuadMesh.new()
	q.size = Vector2(2.2, 2.2)
	var m := _mat_brilho(Color(1.0, 0.95, 0.8))
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_texture = Mapa._bolinha()
	m.no_depth_test = true
	q.material = m
	cab.mesh = q
	cab.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	no.add_child(cab)
	var rastro := CPUParticles3D.new()
	rastro.amount = 90
	rastro.lifetime = 0.7
	rastro.local_coords = false
	rastro.direction = Vector3.ZERO
	rastro.spread = 0.0
	rastro.initial_velocity_min = 0.0
	rastro.initial_velocity_max = 0.0
	rastro.gravity = Vector3.ZERO
	rastro.scale_amount_min = 1.0
	rastro.scale_amount_max = 1.0
	var curva := Curve.new()
	curva.add_point(Vector2(0, 1))
	curva.add_point(Vector2(1, 0))
	rastro.scale_amount_curve = curva
	var q2 := QuadMesh.new()
	q2.size = Vector2(1.4, 1.4)
	var m2 := _mat_brilho(Color(0.9, 0.85, 1.0, 0.8))
	m2.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m2.albedo_texture = Mapa._bolinha()
	m2.no_depth_test = true
	q2.material = m2
	rastro.mesh = q2
	no.add_child(rastro)
	estrela = {"no": no, "a": a, "b": b, "ini": t, "ate": t + 6.0}
	som("q_carga_arcano", 1.8)

func fazer_pedido() -> void:
	if estrela.is_empty():
		return
	estrela.ate = 0.0
	var d: Array = DESEJOS.pick_random()
	E.s["desejo"] = {"tipo": d[0], "val": d[1], "nome": d[2], "resta": 600.0}
	E.mexeu()
	E.s.contas["desejos"] = int(E.s.contas.get("desejos", 0)) + 1
	hud.faixa("DESEJO FEITO!", "%s por 10 minutos" % d[2], Color(0.85, 0.85, 1.0))
	som("q_cura", 1.4)
	_particulas(heroi.position + Vector3(0, 1.2, 0), Color(0.85, 0.85, 1.0), 24, 2.5, 0.8, 0.1, -1.0, 120.0)

# ---------- rival: Kael aparece para um duelo de tempos em tempos ----------
var rival: Monstro = null
func _rival_tick(t: float) -> void:
	if rival != null:
		if not is_instance_valid(rival) or not rival.vivo():
			rival = null
		elif heroi.morto or Vector2(rival.position.x - heroi.position.x, rival.position.z - heroi.position.z).length() > 60.0:
			# ela fugiu ou caiu: ele vai embora e volta mais tarde
			_particulas(rival.position + Vector3(0, 1.0, 0), Color(0.7, 0.7, 0.9), 20, 3.0, 0.6, 0.12, -2.0, 90.0)
			if alvo == rival:
				alvo = null
			monstros.erase(rival)
			rival.queue_free()
			rival = null
			E.s.rival["prox"] = int(Time.get_unix_time_from_system()) + 10 * 60
			E.aviso("Kael: “Fugiu, é? Depois a gente termina isso.”", Color(0.75, 0.75, 1.0))
		return
	if titulo or int(E.s.nivel) < 8 or t < em_luta_ate - 3.0:
		return
	if not E.s.has("rival"):
		E.s["rival"] = {"n": 0, "prox": int(Time.get_unix_time_from_system()) + 8 * 60}
	if int(Time.get_unix_time_from_system()) < int(E.s.rival.get("prox", 0)):
		return
	var a := randf() * TAU
	var p: Vector3 = mapa.limitar(heroi.position + Vector3(cos(a), 0, sin(a)) * 16.0, 1.0)
	if mapa.funda(p):
		return
	var n: int = int(E.s.rival.get("n", 0))
	var nv := clampi(int(E.s.nivel) + 1, 1, D.NIVEL_MAX + 20)
	var m := _criar_monstro("rival_kael", nv, p, false, true)
	m.afixo = ""
	m.hp_max *= 6.0 + n * 0.5
	m.hp = m.hp_max
	m.atk *= 1.1
	m.vel *= 1.2
	m.nome = "Kael, o Rival"
	m.set_meta("rival", true)
	m.estado = "perseguir"
	rival = m
	E.s.rival["prox"] = int(Time.get_unix_time_from_system()) + D.RIVAL_MIN * 60
	var fala: String = D.RIVAL_FALAS[mini(n, D.RIVAL_FALAS.size() - 1)][0]
	hud.faixa("DUELO: KAEL, O RIVAL", "“%s”" % fala, Color(0.7, 0.75, 1.0))
	E.aviso("Kael: “%s”" % fala, Color(0.75, 0.75, 1.0))
	_particulas(p + Vector3(0, 1.0, 0), Color(0.7, 0.7, 0.9), 26, 3.5, 0.7, 0.12, -2.0, 120.0)
	som("esp_vento_forte_1", 0.9)

func _rival_vencido(m: Monstro) -> void:
	rival = null
	var n: int = int(E.s.rival.get("n", 0))
	E.s.rival["n"] = n + 1
	E.s.contas["rivais"] = int(E.s.contas.get("rivais", 0)) + 1
	var st := E.stats()
	var ouro := int(D.ouro_monstro(m.nv) * 50.0 * (1.0 + st.ouro / 100.0))
	E.s.ouro = int(E.s.ouro) + ouro
	_saque_mat("runa", 1 + n / 3)
	var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
	var it := E.gerar_equip(bases.pick_random(), mini(m.nv, D.NIVEL_MAX), maxi(3, E.sortear_rar(2.0)))
	if E.dar_equip(it):
		E.aviso("Pegou: " + E.nome_item(it), E.cor_item(it), it)
		_feixe_saque(m.position, E.cor_item(it), int(it.rar))
	var fala: String = D.RIVAL_FALAS[mini(n, D.RIVAL_FALAS.size() - 1)][1]
	hud.faixa("KAEL FOI VENCIDO!", "“%s” · %d ouro" % [fala, ouro], Color(0.7, 0.75, 1.0))
	E.aviso("Kael: “%s”" % fala, Color(0.75, 0.75, 1.0))

# ---------- Memórias de Aldren: cristais escondidos (sempre no mesmo lugar de cada mundo) ----------
var memorias := [] # [indice, pos, nó]
var _mem_ping := -1
func memorias_achadas(t_m: int) -> Array:
	return E.s.get("memorias", {}).get(str(t_m), [])

func _memorias_montar() -> void:
	memorias = []
	_mem_ping = -1
	if lugar != "mundo" or titulo:
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = 7771 + tier * 131
	var pts := []
	var borda: float = mapa.tam * 0.5 - 40.0
	var ent: Vector3 = mapa.pontos.get("entrada", Vector3.ZERO)
	var tent := 0
	while pts.size() < 5 and tent < 400:
		tent += 1
		var a := rng.randf() * TAU
		var r := sqrt(rng.randf()) * borda
		var p := Vector3(cos(a) * r, 0, sin(a) * r)
		if mapa.funda(p) or Vector2(p.x - ent.x, p.z - ent.z).length() < 35.0:
			continue
		var perto := false
		for q in pts:
			if Vector2(p.x - q.x, p.z - q.z).length() < 45.0:
				perto = true
				break
		if perto:
			continue
		p = mapa.limitar(p, 1.0)
		p.y = mapa.chao(p)
		pts.append(p)
	var achadas := memorias_achadas(tier)
	for k in pts.size():
		if achadas.has(k):
			continue
		memorias.append([k, pts[k], _cristal_memoria(pts[k])])

func _cristal_memoria(p: Vector3) -> Node3D:
	var no := Node3D.new()
	no.position = p
	mapa.add_child(no)
	var cr := MeshInstance3D.new()
	var pr := PrismMesh.new()
	pr.size = Vector3(0.35, 0.7, 0.35)
	cr.mesh = pr
	var mt := StandardMaterial3D.new()
	mt.albedo_color = Color(0.7, 0.5, 1.0, 0.85)
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mt.emission_enabled = true
	mt.emission = Color(0.6, 0.35, 1.0)
	mt.emission_energy_multiplier = 2.0
	mt.metallic = 0.3
	mt.roughness = 0.2
	cr.material_override = mt
	cr.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	cr.position.y = 1.1
	cr.name = "cristal"
	no.add_child(cr)
	var cr2 := MeshInstance3D.new()
	cr2.mesh = pr
	cr2.material_override = mt
	cr2.position.y = -0.35
	cr2.rotation.z = PI
	cr2.scale = Vector3(1, 0.5, 1)
	cr.add_child(cr2)
	var brilho := CPUParticles3D.new()
	brilho.amount = 10
	brilho.lifetime = 2.0
	brilho.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	brilho.emission_sphere_radius = 0.6
	brilho.direction = Vector3(0, 1, 0)
	brilho.spread = 20.0
	brilho.initial_velocity_min = 0.2
	brilho.initial_velocity_max = 0.6
	brilho.gravity = Vector3.ZERO
	var q := QuadMesh.new()
	q.size = Vector2(0.12, 0.12)
	var m := _mat_brilho(Color(0.75, 0.55, 1.0))
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_texture = Mapa._bolinha()
	q.material = m
	brilho.mesh = q
	brilho.position.y = 1.0
	no.add_child(brilho)
	return no

func _memorias_tick(t: float) -> void:
	if memorias.is_empty():
		return
	var hp := heroi.position
	for k in range(memorias.size() - 1, -1, -1):
		var mm: Array = memorias[k]
		var no = mm[2]
		var p: Vector3 = mm[1]
		var d := Vector2(p.x - hp.x, p.z - hp.z).length()
		if is_instance_valid(no):
			var cr = no.get_node_or_null("cristal")
			if cr:
				cr.rotation.y = t * 1.2
				cr.position.y = 1.1 + sin(t * 2.0 + k) * 0.12
		if d < 18.0 and _mem_ping != int(mm[0]):
			_mem_ping = int(mm[0])
			som("q_carga_arcano", 1.4)
			E.aviso("Algo brilha por perto...", Color(0.75, 0.6, 1.0))
		if d < 2.0 and not heroi.morto:
			_pegar_memoria(mm)
			memorias.remove_at(k)

func _pegar_memoria(mm: Array) -> void:
	var idx: int = int(mm[0])
	if is_instance_valid(mm[2]):
		_particulas(mm[1] + Vector3(0, 1.1, 0), Color(0.75, 0.55, 1.0), 30, 3.0, 0.9, 0.12, -1.0, 120.0)
		mm[2].queue_free()
	if not E.s.has("memorias"):
		E.s["memorias"] = {}
	var lst: Array = E.s.memorias.get(str(tier), [])
	if not lst.has(idx):
		lst.append(idx)
	E.s.memorias[str(tier)] = lst
	E.s.contas["memorias"] = int(E.s.contas.get("memorias", 0)) + 1
	E.dar_item("essencia", 1)
	var n := lst.size()
	var extra := ""
	if n >= 5:
		var ouro := int(D.ouro_monstro(int(D.MUNDOS[tier].nv[1])) * 60.0)
		E.s.ouro = int(E.s.ouro) + ouro
		E.dar_item("runa", 2)
		extra = "Todas as memórias deste mundo! +%d ouro e 2 pedras rúnicas." % ouro
	som("q_cura", 1.2)
	E.salvar()
	ui.abrir("memoria", {"texto": String(D.MEMORIAS[tier][idx]), "n": n, "extra": extra})

# ---------- exploração: o mapa grande começa escuro e clareia por onde ela passa ----------
const EXP_N := 32
const EXP_RAIO := 22.0
const EXP_MARCOS := [25, 50, 75, 90]
var _exp_t := 0.0
var _exp_validas := {} # tier -> PackedByteArray (1 = dá para andar)
func exp_validas() -> PackedByteArray:
	if _exp_validas.has(tier):
		return _exp_validas[tier]
	var v := PackedByteArray()
	v.resize(EXP_N * EXP_N)
	var cel: float = mapa.tam / EXP_N
	var borda: float = mapa.tam * 0.5 - 28.0
	for j in EXP_N:
		for i in EXP_N:
			var c := Vector3(-mapa.tam * 0.5 + (i + 0.5) * cel, 0, -mapa.tam * 0.5 + (j + 0.5) * cel)
			v[j * EXP_N + i] = 1 if (Vector2(c.x, c.z).length() < borda and not mapa.funda(c)) else 0
	_exp_validas[tier] = v
	return v

func explorado() -> String:
	var ex: Dictionary = E.s.get("explorado", {})
	var st: String = ex.get(str(tier), "")
	if st.length() != EXP_N * EXP_N:
		st = "0".repeat(EXP_N * EXP_N)
	return st

func explorado_pct() -> int:
	var st := explorado()
	var v := exp_validas()
	var tot := 0
	var vis := 0
	for k in v.size():
		if v[k] == 1:
			tot += 1
			if st[k] == "1":
				vis += 1
	return int(100.0 * vis / maxf(1.0, tot))

func _explorar_tick(t: float) -> void:
	if t < _exp_t or titulo:
		return
	_exp_t = t + 0.5
	var st := explorado()
	var cel: float = mapa.tam / EXP_N
	var hp := heroi.position
	var ci := int((hp.x + mapa.tam * 0.5) / cel)
	var cj := int((hp.z + mapa.tam * 0.5) / cel)
	var r := int(ceil(EXP_RAIO / cel))
	var mudou := false
	for j in range(maxi(0, cj - r), mini(EXP_N, cj + r + 1)):
		for i in range(maxi(0, ci - r), mini(EXP_N, ci + r + 1)):
			var k := j * EXP_N + i
			if st[k] == "1":
				continue
			var c := Vector2(-mapa.tam * 0.5 + (i + 0.5) * cel, -mapa.tam * 0.5 + (j + 0.5) * cel)
			if c.distance_to(Vector2(hp.x, hp.z)) <= EXP_RAIO + cel * 0.5:
				st[k] = "1"
				mudou = true
	if not mudou:
		return
	if not E.s.has("explorado"):
		E.s["explorado"] = {}
	E.s.explorado[str(tier)] = st
	var pct := explorado_pct()
	if not E.s.has("exp_marco"):
		E.s["exp_marco"] = {}
	var dado: int = int(E.s.exp_marco.get(str(tier), 0))
	for mk in EXP_MARCOS:
		if pct >= mk and dado < mk:
			dado = mk
			E.s.exp_marco[str(tier)] = mk
			var nv_m: int = int(D.MUNDOS[tier].nv[0]) + 5
			var ouro := int(D.ouro_monstro(nv_m) * (30.0 + mk))
			E.s.ouro = int(E.s.ouro) + ouro
			E.dar_item("essencia", 1 + mk / 25)
			if mk >= 75:
				E.dar_item("runa", 1 if mk == 75 else 2)
			if mk == 90:
				E.s.contas["mundos_explorados"] = int(E.s.contas.get("mundos_explorados", 0)) + 1
			hud.faixa("EXPLORAÇÃO %d%%" % mk, "%s · %d ouro e essência%s" % [D.MUNDOS[tier].nome, ouro, " e pedra rúnica" if mk >= 75 else ""], Color(0.6, 0.9, 1.0))
			som("nivel", 1.3)

# ---------- modo foto: só o mundo na tela ----------
var _foto_dist := 0.0
func modo_foto(on: bool) -> void:
	if hud.modo_foto == on:
		return
	hud.modo_foto = on
	if on:
		_foto_dist = cam_dist
	else:
		cam_dist = clampf(_foto_dist if _foto_dist > 0.0 else cam_dist, 2.5, 14.0)
		cam_pitch = clampf(cam_pitch, -1.2, 0.15)
	if heroi._titulo and is_instance_valid(heroi._titulo):
		heroi._titulo.visible = not on and heroi._titulo.text != ""
	if mapa:
		for l in mapa.find_children("*", "Label3D", true, false):
			l.visible = not on
	hud.queue_redraw()

# ---------- Lua de Sangue: algumas noites os monstros ficam mais fortes e rendem o dobro ----------
var lua_sangue := false
var _noite_antes := false
const LUA_SANGUE_CHANCE := 0.3
func _lua_sangue_tick(dt: float) -> void:
	if mapa == null:
		return
	var noite_ag := lugar in ["mundo", "livre"] and e_noite()
	if noite_ag and not _noite_antes and int(E.s.nivel) >= 10 and not titulo:
		lua_sangue = randf() < LUA_SANGUE_CHANCE
		if lua_sangue:
			E.s.contas["luas_sangue"] = int(E.s.contas.get("luas_sangue", 0)) + 1
			hud.faixa("LUA DE SANGUE", "Monstros mais fortes · experiência em dobro e mais saque", Color(1.0, 0.3, 0.25))
			E.aviso("A lua ficou vermelha... os monstros estão furiosos esta noite.", Color(1, 0.35, 0.3))
			som("q_carga_fogo", 0.6)
	if not noite_ag:
		if lua_sangue and _noite_antes:
			E.aviso("A Lua de Sangue passou. O dia chega.", Color(1, 0.8, 0.6))
		lua_sangue = false
	_noite_antes = noite_ag
	mapa.sangue = move_toward(mapa.sangue, 1.0 if lua_sangue else 0.0, dt * 0.3)

var _medida := {"t": 0.0, "n": 0, "feito": false}
func _auto_graficos(dt: float) -> void:
	if _medida.feito or titulo or ui.aberto() or E.graficos() == 0:
		return
	_medida.t += dt / max(0.01, Engine.time_scale)
	if _medida.t < 3.0:
		return
	_medida.n += 1
	if _medida.t >= 11.0:
		var fps: float = _medida.n / (_medida.t - 3.0)
		_medida.feito = true
		if fps < 22.0:
			E.mudar_graficos(E.graficos() - 1)
			aplicar_graficos()
			E.aviso("Gráficos ajustados para %s para ficar mais leve (Menu > Gráficos)" % ["Leve", "Médio"][E.graficos()], Color(0.7, 0.85, 1.0))

func _process(dt: float) -> void:
	E.relogio += dt
	_auto_graficos(dt)
	var t := agora()
	if titulo:
		cam_yaw = sin(t * 0.12) * 0.55
		_mover_camera(1.0)
		return
	E.s.tempo = float(E.s.tempo) + dt
	heroi.guardar_arma(heroi.montado or (lugar == "vila" and cerco.is_empty() and t - _sacou_em > 6.0 and t >= em_luta_ate and not heroi.morto))
	_lua_sangue_tick(dt)
	_hora_t -= dt
	if _hora_t <= 0.0 and mapa:
		_hora_t = 0.2
		mapa.hora(fmod(float(E.s.tempo) / CICLO_DIA + 0.15, 1.0))
	_musica_luta(t)
	if clima and is_instance_valid(clima):
		clima.position = heroi.position + Vector3(0, 3, 0)
	if vagalumes and is_instance_valid(vagalumes):
		vagalumes.position = heroi.position + Vector3(0, 1.4, 0)
		vagalumes.amount_ratio = clampf((mapa.noite - 0.3) / 0.6, 0.0, 1.0) * (1.0 - mapa.chuva)
		vagalumes.visible = vagalumes.amount_ratio > 0.01
	if borboletas and is_instance_valid(borboletas):
		borboletas.position = heroi.position + Vector3(0, 0.9, 0)
		borboletas.amount_ratio = (1.0 if (lugar == "mundo" and tier == 5) else clampf(1.0 - mapa.noite * 1.6 - mapa.neblina, 0.0, 1.0)) * (1.0 - mapa.chuva)
		borboletas.visible = borboletas.amount_ratio > 0.01
	if E.missao_cumprida_em > _missao_vista:
		_missao_vista = E.missao_cumprida_em
		som("nivel", 0.8)
		_onda(heroi.position, 3.0, Color(1, 0.85, 0.3))
	if E.s.buff_xp > 0.0:
		E.s.buff_xp = max(0.0, float(E.s.buff_xp) - dt)
	if float(E.s.get("folego_extra", 0.0)) > 0.0:
		E.s.folego_extra = maxf(0.0, float(E.s.folego_extra) - dt)
	var ol: Dictionary = E.s.get("oleo", {})
	if float(ol.get("resta", 0.0)) > 0.0:
		ol.resta = float(ol.resta) - dt
		if float(ol.resta) <= 0.0:
			E.aviso("O óleo da arma secou", Color(0.85, 0.8, 0.7))
	var cm: Dictionary = E.s.get("comida", {})
	if float(cm.get("resta", 0.0)) > 0.0:
		cm.resta = float(cm.resta) - dt
		if float(cm.resta) <= 0.0:
			E.mexeu()
			E.aviso("O efeito do prato acabou", Color(0.85, 0.8, 0.7))
	var dz: Dictionary = E.s.get("desejo", {})
	if float(dz.get("resta", 0.0)) > 0.0:
		dz.resta = float(dz.resta) - dt
		if float(dz.resta) <= 0.0:
			E.mexeu()
			E.aviso("O desejo da estrela se cumpriu e acabou", Color(0.85, 0.8, 0.7))
	_estrela_tick(t)
	_arco_tick(t)
	_acamp_tick(dt)
	_aurora_tick(dt)
	if float(E.s.get("descansado", 0.0)) > 0.0:
		E.s.descansado = float(E.s.descansado) - dt
		if float(E.s.descansado) <= 0.0:
			E.aviso("O bônus Descansado acabou", Color(0.85, 0.8, 0.7))
	var st := E.stats()
	_cinza_morte(dt)
	Mapa.heroi_no_capim(heroi.position)
	if _alvo_olhar == null:
		_alvo_olhar = Node3D.new()
		add_child(_alvo_olhar)
		NPC_S.alvo_olhar = _alvo_olhar
	_alvo_olhar.global_position = heroi.global_position + Vector3(0, 1.4 * heroi.scale.y, 0)
	_yukmei_olha(dt)
	_comentarios(t, st)
	_brilho_evasao()
	# foto de cima do lugar para o Mapa e o minimapa: um pouco depois de chegar, fora de luta
	if E.graficos() > 0 and lugar != "masmorra" and mapa.foto_cima == null and t - _chegou_em > 2.5 and t > em_luta_ate and not ui.aberto():
		mapa.tirar_foto_cima([512, 768, 1024][E.graficos()])
	if heroi.morto:
		if t > morto_ate:
			_renascer()
		_mover_camera(min(1.0, dt * 6.0))
		return
	# regeneração (mais rápida fora de luta); na ilha depende da fome
	var fora := t > em_luta_ate
	var k_fome := fome_regen() if lugar == "livre" else 1.0
	if k_fome > 0.0:
		E.s.hp = min(st.hp, E.s.hp + (st.regen * dt * (4.0 if fora else 1.0) + (st.hp * 0.02 * dt if fora and (lugar == "vila" or (construcao and construcao.perto_fogueira())) else 0.0)) * k_fome)
	if lugar == "livre":
		_fome_tick(dt, st)
	E.s.mp = min(st.mp, E.s.mp + (2.0 + st.mp * 0.012) * dt * (2.5 if fora else 1.0))
	_andar(dt, st)
	_coleta(t)
	_golpes(t)
	_ia(dt, t)
	_separar_monstros(dt)
	_pet_tick(dt, t)
	_merc_tick(dt, t)
	_marca_alvo(dt)
	_projeteis(dt, t)
	_efeitos(dt)
	_ninhos(t)
	if lugar == "masmorra" and arena_on:
		_arena_tick(t)
	elif lugar == "masmorra":
		_masmorra(t)
	elif lugar == "mundo":
		_procurado_tick(t)
		_rico_tick(t)
		_tesouro_x_tick(t)
		_corrida_tick(t)
		_explorar_tick(t)
		_memorias_tick(t)
		_horda_tick(t)
		_dourado_tick(t)
		_rival_tick(t)
		_lendario_tick(t)
	elif lugar == "livre": # a ilha: hordas e o monstro dourado como nos mundos de antes
		_horda_tick(t)
		_dourado_tick(t)
	elif lugar == "vila" and not cerco.is_empty():
		_cerco_tick(t)
	_chuva_tick(t, dt)
	if lugar == "vila" and t > _horta_prox:
		_horta_prox = t + 4.0
		mapa.horta_atualizar()
	_pesca_tick(t)
	if not mapa.moradores.is_empty():
		for n in mapa.moradores:
			n.tick(dt, t, heroi.position, func(q: Vector3) -> float: return mapa.altura(q.x, q.z))
	_interacao()
	_fala_historia()
	_viagem_tick(t)
	_resolucao_auto(dt)
	_camera_no_alvo(dt, t)
	_fov_velocidade(dt)
	_ambiente(dt)
	_bandos(t)
	_redemoinhos(t)
	_rajadas_neve(t)
	_goteiras(t)
	_tremor_vulcao(t)
	_rolica(t)
	_estrelas_tick()
	_marola_parada(t)
	_vento_cabelo(t)
	_peixes(t)
	_marcas_prontas(t)
	_mover_camera(min(1.0, dt * 8.0))
	_camera_agua(dt)
	if t - ultimo_save > 30.0:
		ultimo_save = t
		E.salvar()
	if t > _conq_olhar:
		_conq_olhar = t + 3.0
		var np := E.conquistas_prontas()
		if conq_prontas >= 0 and np > conq_prontas:
			E.aviso("Conquista pronta para receber! (Herói > Conquistas)", Color(1, 0.85, 0.35))
			som("nivel", 1.4)
			if not ui.aberto():
				hud.faixa("CONQUISTA!", "Pronta para receber em Herói > Conquistas", Color(1, 0.85, 0.35))
		conq_prontas = np

const DRONE_VEL := 9.0 # m/s da câmera livre no modo de obra
const DRONE_LONGE := 40.0 # m: até onde a câmera vai longe dela
var drone := Vector3.INF # ponto que a câmera olha no modo de obra (INF = olha para ela)
var cam_de_cima := false
var _cam_antes := Vector2(-0.35, 6.0)
var _giro_cam: Tween
func girar_camera(lado: int) -> void:
	if _giro_cam and _giro_cam.is_valid():
		_giro_cam.kill()
	var alvo_y: float = snappedf(cam_yaw, PI / 4.0) - lado * PI / 4.0
	_giro_cam = create_tween()
	_giro_cam.tween_property(self, "cam_yaw", alvo_y, 0.25).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	cam_mexida_em = agora()

# vista de cima (para marcar área com precisão): a câmera sobe e olha para baixo; de novo, volta como estava
func camera_de_cima(sim: bool) -> void:
	if sim == cam_de_cima:
		return
	cam_de_cima = sim
	if sim:
		_cam_antes = Vector2(cam_pitch, cam_dist)
	var t := create_tween().set_parallel(true)
	t.tween_property(self, "cam_pitch", -1.2 if sim else _cam_antes.x, 0.35).set_trans(Tween.TRANS_SINE)
	t.tween_property(self, "cam_dist", maxf(cam_dist, 11.0) if sim else _cam_antes.y, 0.35).set_trans(Tween.TRANS_SINE)

func modo_obra() -> bool:
	return lugar == "livre" and construcao != null and construcao.terra != null and construcao.terra.modo != ""

func _andar(dt: float, st: Dictionary) -> void:
	var teclado := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	var v := mover if mover.length() > teclado.length() else teclado
	if modo_obra():
		# modo Construção ou Escavação (André 2026-12-17): o direcional move a câmera livre, como um drone; ela fica
		if drone == Vector3.INF:
			drone = heroi.position
		if v.length() >= 0.12 and not ui.aberto() and not construcao.janela_aberta():
			drone += Vector3(v.x, 0, v.y).rotated(Vector3.UP, cam_yaw) * DRONE_VEL * minf(v.length(), 1.0) * dt
			var dh := Vector3(drone.x - heroi.position.x, 0, drone.z - heroi.position.z)
			if dh.length() > DRONE_LONGE:
				drone = Vector3(heroi.position.x, drone.y, heroi.position.z) + dh.normalized() * DRONE_LONGE
			drone = mapa.limitar(drone, 0.1, 99.0)
		drone.y = lerpf(drone.y, mapa.chao(drone), minf(1.0, dt * 6.0))
		v = Vector2.ZERO
	else:
		drone = Vector3.INF
	if v.length() >= 0.12:
		_auto_pausa = agora() + 2.0
	elif auto_luta and agora() > _auto_pausa and not ui.aberto():
		v = _auto_mover()
	if v.length() < 0.12 and construcao:
		# cortando ou quebrando pelo botão: ela anda sozinha até a ferramenta encostar no alvo (como no Age of Embers)
		var va: Vector3 = construcao.direcao_auto()
		if va != Vector3.ZERO:
			var dj := va.rotated(Vector3.UP, -cam_yaw)
			v = Vector2(dj.x, dj.z)
	if ui.aberto() or (construcao and construcao.janela_aberta()):
		v = Vector2.ZERO
	var alvo_m: float = 0.0 if (heroi.ocupado() or v.length() < 0.12) else clampf(v.length(), 0.25, 1.0)
	# a cavalo tem embalo: acelera e freia mais devagar
	mistura = move_toward(mistura, alvo_m, dt * (3.0 if not heroi.montado else (1.4 if alvo_m > mistura else 2.0)))
	var vel: float
	if mistura <= 0.45:
		vel = lerp(0.0, VEL_ANDAR, mistura / 0.45)
	else:
		vel = lerp(VEL_ANDAR, VEL_TROTE, smoothstep(0.45, 0.9, mistura))
	if correndo or heroi.montado: # Correr ligado (ou a cavalo): o joystick a partir de um terço já pede a corrida
		vel = lerp(vel, VEL_CORRER, smoothstep(0.3, 0.75, mistura))
	# ligar ou desligar o Correr no meio do caminho: acelera e freia como no Age of Embers (15 e 16 m/s²), sem tranco
	if vel > _vel_pe_suave:
		_vel_pe_suave = move_toward(_vel_pe_suave, vel, dt * 15.0)
	else:
		_vel_pe_suave = move_toward(_vel_pe_suave, vel, dt * 16.0)
	vel = _vel_pe_suave
	vel *= 1.0 + st.vel
	if agora() < buffs.get("lenta", 0.0):
		vel *= 0.55
	var vel_pe := vel
	if heroi.montado:
		var cv: Array = D.cavalo_info(E.s.get("cavalo", "castanho"))
		vel *= float(cv[4]) if cv.size() > 4 else 1.6
	if mapa.na_agua(heroi.position):
		vel *= 0.55
		vel_pe *= 0.55
	var barco := _no_barco()
	if barco: # remando: velocidade do barco, ela fica parada dentro dele
		vel = 6.5
		vel_pe = 6.5
	var embalo: bool = heroi.montado and v.length() < 0.12 and vel > 0.4 and not heroi.ocupado()
	heroi.mover(mistura, agora() < em_luta_ate, (vel if heroi.montado else vel_pe) if ((v.length() >= 0.12 or embalo) and not heroi.ocupado() and not barco) else 0.0)
	if heroi.montado:
		var fw_r := Vector3(sin(heroi.rotation.y), 0, cos(heroi.rotation.y))
		heroi.rampa_cavalo(atan2(mapa.chao(heroi.position + fw_r * 0.9) - mapa.chao(heroi.position - fw_r * 0.9), 1.8))
	if embalo:
		# soltou o controle a galope: o cavalo ainda corre uns metros freando
		var fr := Vector3(sin(heroi.rotation.y), 0, cos(heroi.rotation.y)) * vel * dt
		if not mapa.funda(heroi.position + fr) or mapa.funda(heroi.position):
			heroi.position += fr
		heroi.inclinar_cavalo(0.0, vel)
	if v.length() >= 0.12 and not heroi.ocupado():
		if not coletando.is_empty():
			coletando = {}
		var dir := Vector3(v.x, 0, v.y).rotated(Vector3.UP, cam_yaw).normalized()
		var passo_h := dir * vel * dt
		if heroi.montado:
			# o cavalo não anda de lado: vira aos poucos (curva mais aberta no galope) e segue para onde a cabeça aponta
			var dif := wrapf(atan2(dir.x, dir.z) - heroi.rotation.y, -PI, PI)
			var taxa := lerpf(5.5, 2.4, clampf(vel / 12.0, 0.0, 1.0))
			var giro := clampf(dif, -taxa * dt, taxa * dt)
			heroi.rotation.y += giro
			heroi.inclinar_cavalo(giro / maxf(dt, 0.001), vel)
			var frente := Vector3(sin(heroi.rotation.y), 0, cos(heroi.rotation.y))
			passo_h = frente * vel * clampf(cos(dif), 0.25, 1.0) * dt
		if barco:
			# o barco não sobe na terra: desliza pela beira
			if not construcao.agua_barco(heroi.position + passo_h):
				if construcao.agua_barco(heroi.position + Vector3(passo_h.x, 0, 0)):
					passo_h = Vector3(passo_h.x, 0, 0)
				elif construcao.agua_barco(heroi.position + Vector3(0, 0, passo_h.z)):
					passo_h = Vector3(0, 0, passo_h.z)
				else:
					passo_h = Vector3.ZERO
		elif (lugar != "livre" or heroi.montado) and mapa.funda(heroi.position + passo_h) and not mapa.funda(heroi.position):
			# beira do rio: escorrega ao longo da margem (na ilha ela entra e nada)
			if not mapa.funda(heroi.position + Vector3(passo_h.x, 0, 0)):
				passo_h = Vector3(passo_h.x, 0, 0)
			elif not mapa.funda(heroi.position + Vector3(0, 0, passo_h.z)):
				passo_h = Vector3(0, 0, passo_h.z)
			else:
				passo_h = Vector3.ZERO
		if lugar == "livre" and not barco and not nadando and not no_ar and passo_h.length() > 0.0001:
			# ladeira íngreme pesa (André 2026-12-17: "firmeza"): subindo morro ela vai mais devagar, sem subir paredão correndo
			var sobe: float = (mapa.chao(heroi.position + passo_h) - heroi.position.y) / passo_h.length()
			if sobe > 0.6:
				passo_h *= clampf(1.0 - (sobe - 0.6) * 0.45, 0.35, 1.0)
		heroi.position += passo_h
		if not heroi.montado:
			heroi.rotation.y = lerp_angle(heroi.rotation.y, atan2(dir.x, dir.z), min(1.0, dt * 12.0))
		passo_som -= dt * vel
		if passo_som <= 0.0:
			# cascos: batidas mais graves e mais juntas
			passo_som = 1.6 if not heroi.montado else 1.1
			var pis := _piso()
			if heroi.montado and pis != "madeira":
				pis = ""
			if pis != "":
				# cascos na ponte e no cais: madeira mais grave
				som("passo_%s%d" % [pis, randi() % 3], randf_range(0.92, 1.08) if not heroi.montado else randf_range(0.62, 0.7))
			else:
				som("passo%d" % (randi() % 4), randf_range(0.9, 1.1) if not heroi.montado else randf_range(0.55, 0.65))
			_marca_passo(vel)
	heroi.position = mapa.limitar(heroi.position, 0.35)
	if heroi.montado and lugar != "masmorra":
		# o cavalo é comprido: cabeça e garupa também batem em árvore, pedra e casa
		var fw_c := Vector3(sin(heroi.rotation.y), 0, cos(heroi.rotation.y))
		for off in [0.85, -0.75]:
			var pc: Vector3 = heroi.position + fw_c * off
			var pc2: Vector3 = mapa.limitar(pc, 0.4)
			heroi.position += Vector3(pc2.x - pc.x, 0, pc2.z - pc.z)
	var h: float = construcao.altura_barco() if _no_barco() else mapa.chao(heroi.position)
	if lugar == "livre" and not _no_barco() and not heroi.montado:
		_vertical(dt, h, v)
	else:
		heroi.position.y = lerp(heroi.position.y, h, min(1.0, dt * 14.0))
	# lava machuca
	if mapa.lava and mapa.na_agua(heroi.position):
		tempo_lava += dt
		if tempo_lava > 0.5:
			tempo_lava = 0.0
			_ferir_heroi(st.hp * 0.06, true)
	# poça de cura no vila: nada

# ================= câmera =================
var _cam_mont := 0.0
func _mover_camera(k: float) -> void:
	# a cavalo a câmera sobe e se afasta um pouco: enxerga o caminho por cima dela e do pescoço do cavalo
	_cam_mont = lerpf(_cam_mont, 1.0 if heroi.montado else 0.0, minf(1.0, get_process_delta_time() * 3.0))
	var alvo_c := (heroi.position if drone == Vector3.INF else drone) + Vector3(0, 1.35 + 0.9 * _cam_mont, 0)
	var off := Vector3(0, 0, cam_dist + 1.3 * _cam_mont).rotated(Vector3.RIGHT, cam_pitch).rotated(Vector3.UP, cam_yaw)
	var p := alvo_c + off
	if lugar != "masmorra":
		# árvore ou pedra entre a câmera e ela: chega a câmera mais perto
		var a2 := Vector2(alvo_c.x, alvo_c.z)
		var b2 := Vector2(p.x, p.z)
		var seg := b2 - a2
		var L := seg.length()
		if L > 0.5 and not titulo:
			var dirs := seg / L
			var corte := L
			var vistos := {}
			var lista: Array = []
			var passos := int(ceil(L / 4.0))
			for kp in passos + 1:
				for so in mapa._perto(a2 + dirs * min(L, kp * 4.0)):
					if not vistos.has(so):
						vistos[so] = true
						lista.append(so)
			for so in lista:
				var c: Vector2 = so[0]
				var rel := c - a2
				var t_ := rel.dot(dirs)
				if t_ < 0.8 or t_ > corte + 1.5:
					continue
				var raio_v: float = float(so[1]) * 2.4 if float(so[1]) < 1.2 else float(so[1]) + 0.5
				# perto da câmera o tronco enche a tela mesmo de lado: folga maior
				raio_v += 1.2 * clampf(t_ / L, 0.0, 1.0)
				if abs(rel.cross(dirs)) < raio_v:
					corte = max(2.2, t_ - raio_v * 0.6)
			cam_corte = lerp(cam_corte, corte / L, 0.15)
			if corte >= L - 0.01 and cam_corte > 0.98:
				cam_corte = 1.0
			p = alvo_c + (p - alvo_c) * cam_corte
		if lugar == "livre":
			# ilha de terreno mexível (buraco, caverna, casa): a câmera para antes do chão ou da parede que está no caminho
			p = _cam_livre(alvo_c, p)
		else:
			var hc := mapa.altura(p.x, p.z) + 0.6
			if p.y < hc:
				p.y = hc
	else:
		p.y = min(p.y, 7.5)
		# câmera não atravessa a parede da masmorra: chega perto até ficar dentro das salas
		p = _cam_nas_salas(alvo_c, p)
		_esconder_oclusores(alvo_c, p)
	if not cam_foco.is_empty():
		var fm = cam_foco.m
		if agora() > float(cam_foco.ate) or not is_instance_valid(fm) or not fm.vivo():
			cam_foco = {}
		else:
			var cab: Vector3 = fm.position + Vector3(0, fm.altura_cabeca() * 0.7, 0)
			var dirc := Vector3(heroi.position.x - fm.position.x, 0, heroi.position.z - fm.position.z)
			dirc = dirc.normalized() if dirc.length() > 0.1 else Vector3.BACK
			# por cima do ombro dela, olhando para o chefe
			var lado := dirc.cross(Vector3.UP) * 1.1
			var pc: Vector3 = heroi.position + Vector3(0, 2.3, 0) + dirc * 3.2 + lado
			if lugar == "masmorra":
				pc.y = minf(pc.y, 7.0)
				# por cima do ombro também não pode atravessar a parede
				pc = _cam_nas_salas(heroi.position + Vector3(0, 1.35, 0), pc)
				_esconder_oclusores(heroi.position + Vector3(0, 1.35, 0), pc)
			elif lugar == "livre":
				pc = _cam_livre(heroi.position + Vector3(0, 1.35, 0), pc)
			else:
				pc.y = maxf(pc.y, mapa.altura(pc.x, pc.z) + 0.8)
			cam.position = cam.position.lerp(pc, 0.12)
			cam.look_at(cab, Vector3.UP)
			return
	cam.position = cam.position.lerp(p, k)
	if lugar == "livre" and not modo_obra():
		# no meio do caminho do lerp a câmera não passa por dentro do chão (antes afundava uns quadros na ladeira)
		var ch_c: float = mapa.chao(cam.position) + 0.3
		if cam.position.y < ch_c and alvo_c.y > ch_c:
			cam.position.y = ch_c
		# o lerp ainda pode cortar o morro (ladeira íngreme, curva): da cabeça dela até a câmera não pode ter terra
		cam.position = _cam_livre(alvo_c, cam.position)
	cam.look_at(alvo_c, Vector3.UP)

func _cam_livre(alvo_c: Vector3, p: Vector3) -> Vector3:
	var w := mapa.get_world_3d()
	if w == null:
		return p
	var q := PhysicsRayQueryParameters3D.create(alvo_c, p, 1)
	var r := w.direct_space_state.intersect_ray(q)
	if r.is_empty():
		return p
	var dirc := (p - alvo_c)
	var L := dirc.length()
	if L < 0.01:
		return p
	var hit: Vector3 = r.position
	# fica um pouco antes da parede (e nunca colada na cabeça dela)
	return alvo_c + dirc / L * maxf(0.6, alvo_c.distance_to(hit) - 0.35)

# pilar, barril ou caixote entre a câmera e ela some (volta quando sai da frente)
func _esconder_oclusores(alvo_c: Vector3, p: Vector3) -> void:
	var a2m := Vector2(alvo_c.x, alvo_c.z)
	var segm := Vector2(p.x, p.z) - a2m
	var Lm := segm.length()
	for oc in mapa.oclusores:
		var no: Node3D = oc[0]
		if not is_instance_valid(no):
			continue
		var esconde := false
		if Lm > 0.5:
			var relm: Vector2 = (oc[1] as Vector2) - a2m
			var tm := relm.dot(segm / Lm)
			esconde = tm > 0.6 and tm < Lm + 1.0 and absf(relm.cross(segm / Lm)) < float(oc[2]) + 0.35
		no.visible = not esconde

# masmorra: do alvo até a câmera, para no último ponto ainda dentro das salas
func _cam_nas_salas(alvo_c: Vector3, p: Vector3) -> Vector3:
	var n := 12
	var ult := alvo_c
	for i in range(1, n + 1):
		var q := alvo_c.lerp(p, float(i) / n)
		var dentro := false
		for c in mapa.caixas:
			if (c as Rect2).grow(0.6).has_point(Vector2(q.x, q.z)):
				dentro = true
				break
		if not dentro:
			break
		ult = q
	return ult

# ================= ações do jogador =================
# arma nas costas na vila; qualquer golpe saca e ela fica na mão por 6 s
var _sacou_em := -99.0
func _sacar_arma() -> void:
	_sacou_em = agora()
	if heroi.arma_guardada and not heroi.montado:
		# som de sacar a lâmina das costas
		som("espada", 1.25)
	heroi.guardar_arma(false)

func atacar() -> void:
	# Terras Livres: com ferramenta, bloco ou peça na mão (e sem monstro na frente) o Atacar cava e constrói
	if construcao and not ui.aberto() and not construcao.janela_aberta() and construcao.usar_mao():
		return
	_sacar_arma()
	heroi.expressao("raiva", 1.4)
	if heroi.morto or heroi.ocupado() or ui.aberto():
		return
	_apear()
	coletando = {}
	var st := E.stats()
	var t := agora()
	_escolher_alvo()
	if alvo:
		_virar(alvo.position)
	var vel: float = 1.0 + st.vel_atk / 100.0
	em_luta_ate = t + 6.0
	if E.arma_tipo() == "cajado":
		# sai da preparação direto para o arremesso; a bola sai no pico do movimento da mão
		var vm: float = 1.6 * vel
		heroi.acao("magia", (0.8 - 0.35) / vm + 0.3, vm, 0.1, 0.35)
		_brilho_mao(Color(0.5, 0.8, 1.0), (0.8 - 0.35) / vm)
		_agendar(t + (0.8 - 0.35) / vm, func():
			_lancar_bola(st.atk + st.magia, 1.0, 0.0, Color(0.5, 0.8, 1.0), 0.2)
			som("faisca_lanca", randf_range(1.0, 1.15)))
		return
	if t > combo_ate:
		combo = 0
	if E.arma_tipo() == "montante":
		_atacar_montante(st, vel, t)
		return
	if E.arma_tipo() == "adagas":
		_atacar_adagas(st, vel, t)
		return
	# [animação, começo, pico do golpe (medido na mão), velocidade, multiplicador, inclinação do rastro]
	var g: Array = [["atk1", 0.75, 1.2, 1.5, 1.0, 0.5], ["atk2", 0.5, 0.87, 1.4, 1.15, -0.45], ["atk_alto", 0.2, 0.63, 1.2, 1.7, PI * 0.42]][combo]
	var vg: float = float(g[3]) * vel
	var ate_pico: float = (float(g[2]) - float(g[1])) / vg
	heroi.acao(g[0], ate_pico + 0.22, vg, 0.08, g[1])
	var forte := combo == 2
	combo = (combo + 1) % 3
	combo_ate = t + ate_pico + 0.9
	som("esp_corte_forte_1" if combo == 0 else "esp_corte_%d" % (1 + randi() % 3), randf_range(0.95, 1.08))
	var cor_r: Color = Color(1.0, 0.95, 0.8, 0.9) if not forte else Color(1.0, 0.75, 0.35, 1.0)
	var mult: float = g[4]
	var giro_z: float = g[5]
	_agendar(t + ate_pico - 0.05, func(): _rastro(cor_r, giro_z, 2.3 if not forte else 2.8))
	_agendar(t + ate_pico, func():
		_golpe_cone(st.atk * mult, 2.8, 75.0, forte)
		if forte:
			_parar(0.04))

# montante: três golpes lentos e largos, o terceiro racha o chão
func _atacar_montante(st: Dictionary, vel: float, t: float) -> void:
	# [animação, começo, pico, velocidade, multiplicador, inclinação do rastro, alcance, ângulo]
	var g: Array = [["gs_baixo", 0.4, 0.8, 1.35, 1.35, 0.25, 3.3, 110.0], ["minerar", 0.2, 0.58, 1.15, 1.55, PI * 0.45, 3.4, 80.0],
		["pesado", 0.4, 0.77, 1.05, 2.4, PI * 0.5, 3.6, 90.0]][combo]
	var vg: float = float(g[3]) * vel
	var ate_pico: float = (float(g[2]) - float(g[1])) / vg
	heroi.acao(g[0], ate_pico + 0.3, vg, 0.08, g[1])
	var forte := combo == 2
	combo = (combo + 1) % 3
	combo_ate = t + ate_pico + 1.0
	som("esp_vento_forte_1" if forte else "esp_corte_forte_%d" % (1 + randi() % 2), randf_range(0.8, 0.92))
	var cor_r := Color(1.0, 0.9, 0.75, 0.95) if not forte else Color(1.0, 0.6, 0.25, 1.0)
	var mult: float = g[4]
	var giro_z: float = g[5]
	var alc: float = g[6]
	var ang: float = g[7]
	_agendar(t + ate_pico - 0.06, func(): _rastro(cor_r, giro_z, 3.0 if not forte else 3.4))
	_agendar(t + ate_pico, func():
		_golpe_cone(st.atk * mult, alc, ang, true)
		_tremer(0.06 if not forte else 0.16)
		if forte:
			_impacto(heroi.position + _frente() * 2.0, Color(1.0, 0.7, 0.35), 2.4)
			som("esp_esmagar", 0.9)
			_parar(0.07)
		else:
			_parar(0.03))

# adagas: quatro cortes rápidos alternando as mãos, o quarto é uma estocada que fura
func _atacar_adagas(st: Dictionary, vel: float, t: float) -> void:
	# [animação, começo, pico, velocidade, multiplicador, inclinação do rastro]
	var g: Array = [["atk1", 0.75, 1.2, 2.0, 0.7, 0.5], ["atk2", 0.5, 0.87, 1.95, 0.75, -0.45],
		["cruzado", 0.3, 0.62, 1.7, 0.8, 0.9], ["estocada", 0.45, 0.73, 1.5, 1.5, 0.0]][combo % 4]
	var vg: float = float(g[3]) * vel
	var ate_pico: float = (float(g[2]) - float(g[1])) / vg
	heroi.acao(g[0], ate_pico + 0.16, vg, 0.06, g[1])
	var forte := combo % 4 == 3
	combo = (combo + 1) % 4
	combo_ate = t + ate_pico + 0.8
	som("esp_estocada_1" if forte else "esp_corte_%d" % (1 + randi() % 3), randf_range(1.1, 1.25))
	var cor_r := Color(0.75, 1.0, 0.8, 0.85) if agora() < buffs.get("veneno", 0.0) else Color(0.9, 0.85, 1.0, 0.85)
	var mult: float = g[4]
	var giro_z: float = g[5]
	_agendar(t + ate_pico - 0.04, func(): _rastro(cor_r, giro_z, 2.0 if not forte else 2.6))
	_agendar(t + ate_pico, func():
		_golpe_cone(st.atk * mult, 2.4 if not forte else 3.0, 60.0 if not forte else 30.0, forte)
		if forte:
			_parar(0.03))

# veneno das adagas: três mordidas de 25% do ataque
func _envenenar(m: Monstro) -> void:
	if not m.vivo() or agora() < float(m.get_meta("veneno_ate", 0.0)):
		return
	m.set_meta("veneno_ate", agora() + 3.0)
	var q: float = E.stats().atk * 0.25
	for k in 3:
		_agendar(agora() + 1.0 + k, func():
			if is_instance_valid(m) and m.vivo():
				_particulas(m.position + Vector3(0, m.altura_cabeca() * 0.5, 0), Color(0.4, 1.0, 0.3), 6, 1.2, 0.5, 0.1, 1.5, 60.0)
				_bater(m, q, false, false))

func _sismo_onda(c: Vector3, dano: float) -> void:
	_impacto(c, Color(1.0, 0.65, 0.3), 1.9)
	for m in monstros:
		if m.vivo() and Vector2(m.position.x - c.x, m.position.z - c.z).length() < 1.9 + m.raio:
			_bater(m, dano, true)
			m.atordoado_ate = max(m.atordoado_ate, agora() + 1.2)
			m.tonto_ate = m.atordoado_ate

func habilidade(i: int) -> void:
	_sacar_arma()
	heroi.expressao("concentrada" if E.arma_tipo() == "cajado" else "raiva", 1.6)
	if heroi.morto or heroi.ocupado() or ui.aberto():
		return
	var h: Dictionary = hud.habilidades()[i]
	var t := agora()
	if E.s.nivel < h.nv:
		E.aviso("Libera no nível %d" % h.nv, Color(1, 0.5, 0.4))
		return
	if t < cooldowns.get(h.id, 0.0):
		return
	if E.s.mp < h.mp:
		E.aviso("Mana insuficiente", Color(0.5, 0.6, 1.0))
		som("erro")
		return
	E.s.mp -= h.mp
	cooldowns[h.id] = t + E.hab_cd(h)
	_apear()
	coletando = {}
	# habilidade aprimorada bate mais forte
	var st := E.stats().duplicate()
	st.atk *= E.hab_mult(h.id)
	em_luta_ate = t + 6.0
	_escolher_alvo()
	if alvo and h.id != "cura" and h.id != "grito":
		_virar(alvo.position)
	match h.id:
		"poderoso":
			# corte de cima: racha o chão na frente
			var hab := _hab_anim("poder2", 0.35, 1.3)
			_agendar(hab.em(1.2), func():
				_rastro(Color(1.0, 0.8, 0.4, 1.0), PI * 0.5, 2.6)
				som("esp_corte_forte_2"))
			_agendar(hab.em(1.33), func():
				var c := heroi.position + _frente() * 1.8
				_golpe_cone(st.atk * 2.8, 3.6, 70.0, true, true, 0.0, 1.0, 1.3) # descrição promete atordoar
				_impacto(c, Color(1.0, 0.75, 0.35), 2.6)
				som("esp_esmagar")
				_parar(0.07))
		"redemoinho":
			var hab := _hab_anim("combo_duplo", 0.85, 1.35)
			var cores := [Color(0.8, 0.9, 1.0), Color(1.0, 0.95, 0.8), Color(0.75, 0.85, 1.0)]
			var i_g := 0
			for tg in [1.17, 1.8, 2.7]:
				var cor: Color = cores[i_g]
				var forte := i_g == 2
				_agendar(hab.em(tg - 0.06), func():
					som("esp_giro_%d" % (1 + randi() % 2), randf_range(0.95, 1.1))
					_giro_chao(cor, 3.8, 0.6)
					_rastro(cor, 0.15, 3.4)
					_rastro(cor, PI + 0.15, 3.4))
				_agendar(hab.em(tg), func():
					_golpe_area(heroi.position, 3.8, st.atk * (1.0 if not forte else 1.5))
					_onda(heroi.position, 3.8, cor)
					if forte:
						_parar(0.05))
				i_g += 1
		"grito":
			var hab := _hab_anim("energia", 0.1, 1.15)
			_aura(Color(1.0, 0.35, 0.15), 1.2)
			som("q_carga_fogo", 0.8)
			_agendar(hab.em(0.5), func():
				som("pouso_forte", 0.8)
				buffs["grito"] = agora() + 12.0
				_onda(heroi.position, 6.0, Color(1, 0.4, 0.2))
				_onda(heroi.position, 3.5, Color(1, 0.8, 0.3))
				_tremer(0.15)
				for m in monstros:
					if m.vivo() and m.position.distance_to(heroi.position) < 5.0:
						_empurrar(m, heroi.position, 2.5)
				E.aviso("Grito de Guerra! +35% de ataque", Color(1, 0.6, 0.3))
				E.mexeu())
		"salto":
			# pula até o alvo (ou 6 m à frente) e esmaga
			var hab := _hab_anim("salto", 0.25, 1.15)
			var ini := heroi.position
			var fim := heroi.position + _frente() * 6.0
			if alvo and alvo.vivo():
				var d := alvo.position - heroi.position
				d.y = 0
				fim = heroi.position + d.normalized() * max(0.0, min(9.0, d.length() - alvo.raio - 0.6))
			fim = mapa.limitar(fim, 0.35)
			if mapa.funda(fim):
				# não cai dentro do rio: pousa na última beira seca do caminho
				var dsal := Vector3(fim.x - ini.x, 0, fim.z - ini.z)
				var achou := ini
				var k_s := 1.0
				while k_s > 0.0:
					var q_s: Vector3 = mapa.limitar(ini + dsal * k_s, 0.35)
					if not mapa.funda(q_s):
						achou = q_s
						break
					k_s -= 0.1
				fim = achou
			var t0 := hab.em(0.47)
			var t1 := hab.em(1.17)
			_agendar(t0, func():
				som("q_salto_1")
				invencivel_ate = max(invencivel_ate, agora() + (t1 - t0) + 0.1)
				var tw := create_tween()
				tw.tween_method(func(k: float):
					var p := ini.lerp(fim, k)
					heroi.position = Vector3(p.x, mapa.chao(p) + sin(PI * k) * 2.2, p.z), 0.0, 1.0, t1 - t0))
			_agendar(t1, func():
				_golpe_area(heroi.position, 4.5, st.atk * 3.2)
				_impacto(heroi.position, Color(1.0, 0.6, 0.25), 4.5)
				som("esp_pisao")
				som("pouso_forte")
				_tremer(0.25)
				_parar(0.08))
		"estocada":
			var hab := _hab_anim("estocada", 0.45, 1.45)
			var ini := heroi.position
			var f := _frente()
			var fim: Vector3 = _trajeto_livre(ini, f, 7.0)
			_agendar(hab.em(0.62), func():
				som("esp_estocada_1")
				invencivel_ate = max(invencivel_ate, agora() + 0.3)
				var tw := create_tween()
				tw.tween_method(func(k: float):
					var p := ini.lerp(fim, k)
					heroi.position = Vector3(p.x, mapa.chao(p), p.z), 0.0, 1.0, 0.16).set_ease(Tween.EASE_OUT))
			_agendar(hab.em(0.73), func():
				_linha_luz(ini + Vector3(0, 1.1, 0), fim + Vector3(0, 1.1, 0), Color(0.6, 0.85, 1.0))
				for m in monstros:
					if m.vivo() and _dist_segmento(m.position, ini, fim) < 1.4 + m.raio:
						_bater(m, st.atk * 2.5, true)
				_tremer(0.1))
			_agendar(hab.em(1.43), func():
				_rastro(Color(0.7, 0.9, 1.0), -0.4, 2.8)
				_golpe_cone(st.atk * 1.6, 3.0, 80.0, false, true))
		"cruzado":
			var hab := _hab_anim("cruzado", 0.3, 1.1)
			_agendar(hab.em(0.78), func():
				_rastro(Color(1.0, 0.9, 0.5), 0.8, 3.0)
				_rastro(Color(1.0, 0.9, 0.5), -0.8, 3.0))
			_agendar(hab.em(0.83), func():
				_golpe_cone(st.atk * 2.0, 3.2, 80.0, true, true)
				_onda_corte(st.atk * 4.0, Color(1.0, 0.85, 0.4))
				som("esp_vento_forte_1")
				_parar(0.06))
		"passo_sombrio":
			# some numa fumaça e aparece nas costas do alvo com um corte crítico
			var m_ps: Monstro = alvo if (alvo and alvo.vivo() and alvo.position.distance_to(heroi.position) < 12.0) else null
			var hab := _hab_anim("cruzado", 0.3, 1.5)
			_particulas(heroi.position + Vector3(0, 1.0, 0), Color(0.45, 0.2, 0.7), 22, 2.5, 0.6, 0.18, 0.5, 120.0)
			som("q_salto_1", 1.3)
			if m_ps:
				var atras := m_ps.position - heroi.position
				atras.y = 0
				var p_ps: Vector3 = mapa.limitar(m_ps.position + atras.normalized() * (m_ps.raio + 0.9), 0.35)
				if mapa.funda(p_ps):
					# atrás do alvo é rio: aparece do lado dele
					var lado := Vector3(-atras.z, 0, atras.x).normalized() * (m_ps.raio + 0.9)
					for q_ps in [m_ps.position + lado, m_ps.position - lado, m_ps.position - atras.normalized() * (m_ps.raio + 0.9)]:
						var q_l: Vector3 = mapa.limitar(q_ps, 0.35)
						if not mapa.funda(q_l):
							p_ps = q_l
							break
				heroi.position = Vector3(p_ps.x, mapa.chao(p_ps), p_ps.z)
				_virar(m_ps.position)
				_particulas(heroi.position + Vector3(0, 1.0, 0), Color(0.45, 0.2, 0.7), 22, 2.5, 0.6, 0.18, 0.5, 120.0)
			invencivel_ate = maxf(invencivel_ate, t + 0.5)
			_agendar(hab.em(0.6), func():
				_rastro(Color(0.75, 0.5, 1.0, 1.0), 0.9, 2.6)
				_rastro(Color(0.75, 0.5, 1.0, 1.0), -0.9, 2.6))
			_agendar(hab.em(0.66), func():
				_critico_garantido = true
				_golpe_cone(st.atk * 2.6, 2.8, 70.0, true, false)
				_critico_garantido = false # errou o corte: o crítico não sobra para o próximo golpe
				som("esp_corte_forte_2", 1.15)
				_parar(0.06))
		"laminas":
			# leque de cinco adagas de luz para a frente
			var hab := _hab_anim("arremesso", 0.35, 1.5)
			_agendar(hab.em(0.75), func():
				var f := _frente()
				var ori := heroi.position + Vector3(0, 1.2, 0)
				for k in 5:
					var dir_l := f.rotated(Vector3.UP, deg_to_rad(-30.0 + k * 15.0))
					_linha_luz(ori, ori + dir_l * 9.0, Color(0.8, 0.85, 1.0), 0.3)
				_golpe_cone(st.atk * 1.7, 9.0, 36.0, false, true)
				som("esp_vento_forte_1", 1.3))
		"veneno":
			var hab := _hab_anim("energia", 0.1, 1.3)
			_aura(Color(0.3, 1.0, 0.35), 1.0)
			som("q_carga_fogo", 1.2)
			_agendar(hab.em(0.5), func():
				buffs["veneno"] = agora() + 12.0
				_onda(heroi.position, 3.0, Color(0.4, 1.0, 0.4))
				E.aviso("Lâminas Envenenadas! Cada golpe envenena", Color(0.5, 1.0, 0.5)))
		"danca":
			# seis cortes girando, acerta tudo em volta
			var hab := _hab_anim("combo_duplo", 0.85, 1.7)
			_agendar(hab.em(0.9), func(): _giro_chao(Color(0.6, 0.45, 1.0), 3.0, 2.2))
			for k in 6:
				var tg: float = 1.0 + k * 0.32
				# cores fortes: o lilás e o verde clarinhos sumiam no gramado
				var cor_d := Color(0.62, 0.4, 1.0) if k % 2 == 0 else Color(0.25, 0.9, 0.65)
				_agendar(hab.em(tg - 0.04), func():
					_rastro(cor_d, 0.2 + k * 0.5, 3.2)
					var fd := _fx_part("spark_04", cor_d, 8, 0.3, 0.2, 5.0, Vector3(0, -4.0, 0), 160.0, false)
					fd.position = heroi.position + _frente().rotated(Vector3.UP, k * 1.1) * 1.4 + Vector3(0, 1.0, 0)
					add_child(fd)
					fd.emitting = true
					efeitos.append({"no": fd, "vida": 0.45, "tipo": "fixo"})
					som("esp_giro_%d" % (1 + k % 2), randf_range(1.1, 1.25)))
				_agendar(hab.em(tg), func():
					_golpe_area(heroi.position, 3.0, st.atk * 0.75)
					if k == 5:
						_onda(heroi.position, 3.0, cor_d)
						_parar(0.04))
		"evasao":
			# rola para trás sem levar dano e os próximos 3 golpes são críticos
			var f_e := _frente()
			var ini_e := heroi.position
			var fim_e: Vector3 = _trajeto_livre(ini_e, -f_e, 4.5)
			heroi.rotation.y = atan2(-f_e.x, -f_e.z)
			heroi.acao("roll", heroi.ROLA_DUR, heroi.ROLA_VEL)
			invencivel_ate = maxf(invencivel_ate, t + 1.0)
			buffs["evasao_crit"] = 3
			var tw_e := create_tween()
			tw_e.tween_method(func(k: float):
				var p := ini_e.lerp(fim_e, heroi.rola_frac(k))
				heroi.position = Vector3(p.x, mapa.chao(p), p.z), 0.0, 1.0, heroi.ROLA_DUR)
			_particulas(ini_e + Vector3(0, 0.5, 0), Color(0.6, 0.55, 0.7), 14, 2.0, 0.5, 0.15, 0.0, 100.0)
			# rastro de fumaça violeta pelo caminho da rolada (fica para trás, como um vulto)
			for k_e in 4:
				_agendar(agora() + heroi.ROLA_DUR * k_e / 4.0, func():
					var fm := _fx_part("smoke_04", Color(0.55, 0.4, 0.85, 0.75), 5, 0.7, 1.1, 0.6, Vector3(0, 0.4, 0), 60.0, false)
					fm.position = heroi.position + Vector3(0, 0.6, 0)
					add_child(fm)
					fm.emitting = true
					efeitos.append({"no": fm, "vida": 0.9, "tipo": "fixo"}))
			som("esp_vento_forte_1", 1.4)
			E.aviso("Evasão! Próximos 3 golpes críticos", Color(0.8, 0.7, 1.0))
		"golpe_fatal":
			# golpe único enorme; contra alvo com menos de 35% de vida é quase sempre mortal
			var hab := _hab_anim("atk_alto", 0.2, 1.0)
			_aura(Color(0.8, 0.15, 0.25), 0.8)
			_agendar(hab.em(0.55), func():
				_rastro(Color(1.0, 0.25, 0.3, 1.0), PI * 0.42, 3.0))
			_agendar(hab.em(0.63), func():
				# execução vale para cada um que o corte pega abaixo de 35% (antes valia para todos se o alvo estivesse fraco)
				_critico_garantido = true
				_golpe_cone(st.atk * 4.0, 3.0, 45.0, true, false, 0.35, 2.5)
				_critico_garantido = false
				_impacto(heroi.position + _frente() * 1.6, Color(1.0, 0.25, 0.3), 2.0)
				som("esp_esmagar", 1.1)
				_tremer(0.2)
				_parar(0.09))
		"sismo":
			var hab := _hab_anim("pesado", 0.35, 1.1)
			_agendar(hab.em(0.7), func(): _rastro(Color(1.0, 0.7, 0.3), PI * 0.5, 3.4))
			_agendar(hab.em(0.77), func():
				som("esp_esmagar", 0.8)
				_tremer(0.2)
				_parar(0.06)
				var f := _frente()
				for k in 4:
					_agendar(agora() + k * 0.09, _sismo_onda.bind(heroi.position + f * (1.8 + k * 1.7), st.atk * 1.1)))
		"ciclone":
			var hab := _hab_anim("combo_grande", 0.5, 1.25)
			var i_c := 0
			for tg in [0.73, 1.67, 2.6]:
				var forte := i_c == 2
				var cor: Color = Color(1.0, 0.85, 0.6) if not forte else Color(1.0, 0.55, 0.25)
				_agendar(hab.em(tg - 0.06), func():
					som("esp_giro_%d" % (1 + randi() % 2), randf_range(0.8, 0.9))
					_giro_chao(cor, 4.2, 0.7)
					_rastro(cor, 0.1, 3.8)
					_rastro(cor, PI + 0.1, 3.8))
				_agendar(hab.em(tg), func():
					_golpe_area(heroi.position, 4.2, st.atk * (1.3 if not forte else 2.6))
					_onda(heroi.position, 4.2, cor)
					_tremer(0.08 if not forte else 0.18)
					if forte:
						_parar(0.06))
				i_c += 1
		"furia":
			var hab := _hab_anim("gs_carga", 0.4, 1.4)
			_aura(Color(1.0, 0.3, 0.1), 1.6)
			som("q_carga_fogo", 0.7)
			_agendar(hab.em(1.6), func():
				som("pouso_forte", 0.7)
				buffs["furia"] = agora() + 12.0
				_onda(heroi.position, 5.0, Color(1, 0.35, 0.15))
				_pilar(heroi.position, Color(1.0, 0.45, 0.2), 0.9)
				_tremer(0.18)
				E.aviso("Fúria do Gigante! +25% de ataque e metade do dano", Color(1, 0.55, 0.3)))
		"investida":
			var hab := _hab_anim("gs_cabo", 0.15, 1.2)
			var ini := heroi.position
			var f := _frente()
			var fim: Vector3 = _trajeto_livre(ini, f, 6.0)
			_agendar(hab.em(0.3), func():
				som("q_salto_1", 0.8)
				invencivel_ate = max(invencivel_ate, agora() + 0.35)
				var tw := create_tween()
				tw.tween_method(func(k: float):
					var p := ini.lerp(fim, k)
					heroi.position = Vector3(p.x, mapa.chao(p), p.z), 0.0, 1.0, 0.22).set_ease(Tween.EASE_OUT))
			_agendar(hab.em(0.47), func():
				_poeira(heroi.position, Color(0.7, 0.6, 0.45))
				for m in monstros:
					if m.vivo() and _dist_segmento(m.position, ini, fim) < 1.5 + m.raio:
						_bater(m, st.atk * 2.2, true)
						m.atordoado_ate = max(m.atordoado_ate, agora() + 1.8)
						m.tonto_ate = m.atordoado_ate
						_empurrar(m, ini, 1.5)
				som("esp_esmagar")
				_tremer(0.14)
				_parar(0.05))
		"chute":
			var hab := _hab_anim("gs_chute", 0.3, 1.25)
			_agendar(hab.em(0.6), func():
				som("pouso_forte", 1.1)
				_tremer(0.12)
				_parar(0.06)
				var c := heroi.position + _frente() * 1.4
				_onda(c, 1.6, Color(1.0, 0.9, 0.7))
				# pé acerta: estrela de impacto na altura do chute, lascas e poeira no chão
				_estouro_critico(c + Vector3(0, 0.9, 0))
				_pedras(c, 1.4)
				_poeira(c + Vector3(0, 0.1, 0), Color(0.85, 0.78, 0.65))
				for m in monstros:
					if m.vivo() and Vector2(m.position.x - c.x, m.position.z - c.z).length() < 1.8 + m.raio:
						_bater(m, st.atk * 2.0, true)
						_empurrar(m, heroi.position, 4.5 if not m.chefe else 1.0)
						m.atordoado_ate = max(m.atordoado_ate, agora() + (2.2 if not m.chefe else 0.8))
						m.tonto_ate = m.atordoado_ate)
		"lamina_ceu":
			var hab := _hab_anim("gs_magia", 0.1, 1.0)
			var c: Vector3 = alvo.position if alvo else heroi.position + _frente() * 6.0
			_aviso_chao(c, 4.5, hab.em(0.3) - agora() + 0.9, Color(1.0, 0.9, 0.5, 0.3))
			_aura(Color(1.0, 0.85, 0.45), 1.2)
			som("q_carga_arcano", 0.8)
			_agendar(hab.em(0.3) + 0.7, func():
				_linha_luz(c + Vector3(0, 14.0, 0), c, Color(1.0, 0.92, 0.6), 0.5)
				_pilar(c, Color(1.0, 0.9, 0.55), 1.0))
			_agendar(hab.em(0.3) + 0.9, func():
				_golpe_area(c, 4.5, st.atk * 5.0)
				_impacto(c, Color(1.0, 0.85, 0.45), 4.5)
				_espinhos(c, 3.5, Color(1.0, 0.9, 0.6))
				som("q_meteoro_impacto_1")
				_tremer(0.3)
				_parar(0.08))
		"bola":
			var hab := _hab_anim("magia_frente", 0.55, 1.35)
			_brilho_mao(Color(1, 0.5, 0.15), hab.em(1.13) - agora())
			som("q_carga_fogo")
			_agendar(hab.em(1.13), func():
				_lancar_bola((st.atk + st.magia) * 2.6, 1.0, 2.4, Color(1, 0.45, 0.15), 0.42)
				som("q_bola_lanca_1"))
		"chuva":
			var hab := _hab_anim("magia_cima", 0.2, 1.15)
			var c: Vector3 = alvo.position if alvo else heroi.position + _frente() * 5.0
			_aviso_chao(c, 3.0, hab.em(0.63) - agora() + 1.2, Color(0.6, 0.5, 1.0, 0.3))
			for k in 8:
				var q := c + Vector3(randf_range(-2.8, 2.8), 0, randf_range(-2.8, 2.8))
				_agendar(hab.em(0.63) + k * 0.15, func():
					_golpe_area(q, 2.0, (st.atk + st.magia) * 1.05)
					_raio(q)
					_tremer(0.05))
		"cura":
			var hab := _hab_anim("cura", 0.4, 1.2)
			_aura(Color(0.4, 1.0, 0.5), 1.4)
			_agendar(hab.em(1.0), func():
				som("q_cura")
				var cura: float = st.hp * 0.35
				E.s.hp = min(st.hp, E.s.hp + cura)
				_numero(heroi.position + Vector3(0, 2.0, 0), "+%d" % int(cura), Color(0.4, 1.0, 0.5), 1.2)
				_onda(heroi.position, 2.8, Color(0.4, 1.0, 0.5))
				_pilar(heroi.position, Color(0.5, 1.0, 0.6), 1.2))
		"nova":
			var hab := _hab_anim("magia_chao", 0.65, 1.3)
			_brilho_mao(Color(0.6, 0.85, 1.0), hab.em(1.27) - agora())
			som("q_carga_gelo")
			_agendar(hab.em(1.27), func():
				som("q_gelo_1")
				_espinhos(heroi.position, 5.0, Color(0.65, 0.88, 1.0))
				_onda(heroi.position, 5.5, Color(0.6, 0.85, 1.0))
				_tremer(0.12)
				for m in monstros:
					if m.vivo() and m.position.distance_to(heroi.position) < 5.0 + m.raio:
						_bater(m, (st.atk + st.magia) * 2.2, true)
						m.lento_ate = agora() + 4.0)
		"lanca":
			var hab := _hab_anim("magia", 0.35, 1.25)
			_brilho_mao(Color(0.75, 0.5, 1.0), hab.em(0.8) - agora())
			som("q_carga_arcano")
			_agendar(hab.em(0.8), func():
				som("faisca_lanca", 0.7)
				var o := heroi.position + Vector3(0, 1.3, 0)
				var f := _frente()
				if alvo and alvo.vivo():
					var d := alvo.position - heroi.position
					d.y = 0
					f = d.normalized()
					_virar(alvo.position)
				var fim := o + f * 15.0
				_linha_luz(o, fim, Color(0.75, 0.5, 1.0), 0.35)
				for m in monstros:
					if m.vivo() and _dist_segmento(m.position, heroi.position, heroi.position + f * 15.0) < 1.1 + m.raio:
						_bater(m, (st.atk + st.magia) * 3.0, true)
				_tremer(0.08))
		"meteoro":
			var hab := _hab_anim("invocar", 0.5, 1.2)
			var c: Vector3 = alvo.position if alvo else heroi.position + _frente() * 7.0
			_aviso_chao(c, 5.0, hab.em(1.4) - agora() + 0.9, Color(1.0, 0.6, 0.2, 0.3))
			_aura(Color(1.0, 0.45, 0.15), 1.6)
			som("q_carga_fogo", 0.7)
			_agendar(hab.em(1.4), func():
				som("q_meteoro_cai_1")
				_meteoro(c, (st.atk + st.magia) * 5.0))

# toca a animação da habilidade a partir de "ini" (pula a preparação parada) na velocidade "vel".
# Devolve um objeto com em(t): a hora real em que o tempo t da animação acontece.
class HabAnim:
	var t0 := 0.0
	var ini := 0.0
	var vel := 1.0
	func em(t_anim: float) -> float:
		return t0 + max(0.0, t_anim - ini) / vel

func _hab_anim(nome: String, ini: float, vel: float) -> HabAnim:
	var h := HabAnim.new()
	h.t0 = agora()
	h.ini = ini
	h.vel = vel
	var a: Animation = heroi.anim.get_animation("y/" + nome)
	var fim: float = a.length if a else 1.0
	# solta o controle um pouco antes do fim (o resto mistura com a pose de luta)
	heroi.acao(nome, (fim - ini) / vel * 0.82, vel, 0.12, ini)
	return h

func _dist_segmento(p: Vector3, a: Vector3, b: Vector3) -> float:
	var p2 := Vector2(p.x, p.z)
	var a2 := Vector2(a.x, a.z)
	var b2 := Vector2(b.x, b.z)
	var ab := b2 - a2
	var k := clampf((p2 - a2).dot(ab) / max(0.0001, ab.length_squared()), 0.0, 1.0)
	return p2.distance_to(a2 + ab * k)

# trava o tempo por um instante no golpe forte (sensação de impacto)
func _parar(dur: float) -> void:
	Engine.time_scale = 0.08
	get_tree().create_timer(dur, true, false, true).timeout.connect(func(): Engine.time_scale = 1.0)

func _empurrar(m: Monstro, de: Vector3, dist: float) -> void:
	var d := m.position - de
	d.y = 0
	if d.length() < 0.01:
		return
	var alvo_p: Vector3 = _trajeto_livre(m.position, d.normalized(), dist, m.raio) # não voa através de pedra nem cai no rio
	var tw := create_tween()
	tw.tween_property(m, "position", Vector3(alvo_p.x, mapa.chao(alvo_p), alvo_p.z), 0.25).set_ease(Tween.EASE_OUT)
	m.atordoado_ate = agora() + 0.6

# viagem rápida no mundo: pontos (estações e arena do chefe) ficam liberados quando ela passa perto
const VIAGEM_IDS := {"portal": "Acampamento", "masmorra": "Entrada da masmorra", "tesouro": "Ruínas", "desafio": "Totem do Desafio"}
var _viagem_t := 0.0
func pontos_viagem() -> Array:
	var r := []
	if lugar != "mundo" or mapa == null:
		return r
	var vistos: Dictionary = E.s.get("viagem", {})
	var i := 0
	for e in mapa.estacoes:
		if VIAGEM_IDS.has(e.id):
			var chave := "%d_%s_%d" % [tier, e.id, i]
			r.append({"chave": chave, "nome": VIAGEM_IDS[e.id] if e.id != "tesouro" else "Ruínas (%s)" % mapa.zona_em(Vector2(e.pos.x, e.pos.z)), "pos": e.pos, "visto": vistos.has(chave) or e.id == "portal"})
		i += 1
	if mapa.pontos.has("chefe"):
		var ch := "%d_chefe" % tier
		r.append({"chave": ch, "nome": "Arena do chefe", "pos": mapa.pontos.chefe + Vector3(0, 0, 14), "visto": vistos.has(ch)})
	return r

func _viagem_tick(t: float) -> void:
	if t < _viagem_t or lugar != "mundo":
		return
	_viagem_t = t + 1.0
	for p in pontos_viagem():
		if not p.visto and Vector2(p.pos.x - heroi.position.x, p.pos.z - heroi.position.z).length() < 16.0:
			if not E.s.has("viagem"):
				E.s["viagem"] = {}
			E.s.viagem[p.chave] = true
			E.aviso("Ponto de viagem liberado: %s (Mapa)" % p.nome, Color(0.6, 0.85, 1.0))

func viajar(pos: Vector3) -> void:
	if agora() < em_luta_ate:
		E.aviso("Não dá para viajar no meio da luta", Color(1, 0.6, 0.4))
		return
	var alvo_p: Vector3 = mapa.limitar(pos + Vector3(0, 0, 3.0), 0.35)
	heroi.position = Vector3(alvo_p.x, mapa.chao(alvo_p), alvo_p.z)
	_particulas(heroi.position + Vector3(0, 1.0, 0), Color(0.6, 0.85, 1.0), 20, 3.0, 0.6, 0.12, 0.0, 90.0)
	som("q_carga_arcano", 1.3)
	ui.fechar()

# onde fica o objetivo da missão (para o minimapa): Vector3 ou null
var _alvo_m = null
var _alvo_m_em := 0.0
func alvo_missao():
	if agora() < _alvo_m_em:
		return _alvo_m
	_alvo_m_em = agora() + 0.5
	_alvo_m = _calc_alvo_missao()
	return _alvo_m

func _estacao(id: String):
	var melhor = null
	var md := 1e9
	for e in mapa.estacoes:
		if e.id == id:
			var d: float = e.pos.distance_to(heroi.position)
			if d < md:
				md = d
				melhor = e.pos
	return melhor

func _calc_alvo_missao():
	var m := E.missao_atual()
	if m.is_empty() or mapa == null:
		return null
	var tp: String = m.tipo
	if lugar == "vila":
		match tp:
			"forjar", "aprimorar": return _estacao("forja")
			"masmorra": return _estacao("masmorra") if _estacao("masmorra") != null else _estacao("portal")
			_: return _estacao("portal")
	if lugar != "mundo":
		return null
	var alvo_t: int = int(m.alvo) if m.alvo is int or m.alvo is float else tier
	if tp in ["entrar", "matar", "elite", "chefe", "tesouro", "masmorra"] and alvo_t != tier:
		return _estacao("portal")
	match tp:
		"chefe": return mapa.pontos.get("chefe")
		"tesouro":
			var melhor = null
			var md := 1e9
			for e in mapa.estacoes:
				if e.id == "tesouro" and int(E.s.tesouros.get(e.chave, 0)) <= int(Time.get_unix_time_from_system()):
					var d: float = e.pos.distance_to(heroi.position)
					if d < md:
						md = d
						melhor = e.pos
			return melhor
		"masmorra": return _estacao("masmorra") if _estacao("masmorra") != null else _estacao("portal")
		"forjar", "aprimorar": return _estacao("portal")
		"coletar":
			var melhor = null
			var md := 1e9
			for rr in mapa.recursos:
				if rr.vivo and rr.tipo == m.alvo:
					var d: float = rr.pos.distance_to(heroi.position)
					if d < md:
						md = d
						melhor = rr.pos
			return melhor
		"matar", "elite":
			var melhor = null
			var md := 1e9
			for mo in monstros:
				if mo.vivo() and not mo.chefe and (tp == "matar" or mo.elite):
					var d: float = mo.position.distance_to(heroi.position)
					if d < md:
						md = d
						melhor = mo.position
			if melhor == null and tp == "elite":
				for n in mapa.ninhos:
					if not n.get("chefe", false):
						var d: float = n.pos.distance_to(heroi.position)
						if d < md:
							md = d
							melhor = n.pos
			return melhor
	return null

# história: quando começa uma missão com fala, o morador conta o que está acontecendo
func _fala_historia() -> void:
	if titulo or ui.aberto() or heroi.morto or E.relogio < E.missao_cumprida_em + 1.8:
		return
	if int(E.s.get("fala_vista", -1)) >= int(E.s.get("missao", 0)):
		return
	var m := E.missao_atual()
	E.s["fala_vista"] = int(E.s.get("missao", 0))
	var f: Array = m.get("fala", [])
	if f.size() < 2:
		return
	if agora() < em_luta_ate:
		E.s["fala_vista"] = int(E.s.fala_vista) - 1
		return
	ui.abrir("dialogo", {"quem": f[0], "texto": f[1]})
	som("pegar", 0.8)

# cavalo: sobe e desce pelo botão; desce sozinha ao lutar
func _no_barco() -> bool:
	return construcao != null and construcao.no_barco()

func alternar_cavalo() -> void:
	if heroi.morto or ui.aberto() or _no_barco():
		return
	if heroi.montado:
		_apear()
		return
	var tipo: String = E.s.get("cavalo", "")
	if tipo == "":
		E.aviso("Compre um cavalo no estábulo da loja da vila", Color(1, 0.8, 0.5))
		return
	if lugar == "masmorra":
		E.aviso("Cavalo não entra na masmorra", Color(1, 0.6, 0.4))
		return
	if agora() < em_luta_ate - 3.0:
		E.aviso("Saia da luta antes de montar", Color(1, 0.6, 0.4))
		return
	auto_luta = false
	heroi.montar(tipo)
	som("pouso_forte", 1.4)
	_poeira(heroi.position, Color(0.7, 0.6, 0.45))

func _apear() -> void:
	if heroi.montado:
		heroi.desmontar()
		_poeira(heroi.position, Color(0.7, 0.6, 0.45))

# ================= pulo e natação (Terras Livres, André 2026-12-16: "o pulo é super importante por causa dos degraus";
# "quero ser capaz de nadar também", com o crawl e a submersa do ActorCore) =================
const PULO_VEL := 6.4 # m/s: sobe ~1 m, o bastante para subir 2 blocos (1 bloco ela sobe andando)
const GRAVIDADE := 19.0
const NADO_SUPERFICIE := 0.95 # m da água até os pés dela nadando (o corpo deitado na linha da água)
const NADO_PARADA := 1.3 # boiando em pé: a cabeça fora da água
const FOLEGO := 20.0 # s embaixo da água
var vel_y := 0.0
var no_ar := false
var _caindo := false # no ar: guarda o ponto mais alto para o dano de queda
var _queda_y0 := 0.0
var nadando := false
var mergulhada := false # embaixo da água (botão Mergulhar / Subir)
var folego := FOLEGO
func folego_max() -> float:
	return FOLEGO * (3.0 if float(E.s.get("folego_extra", 0.0)) > 0.0 else 1.0)
var _pulo_pedido := 0.0 # (toque um pouco antes de chegar no chão ainda pula)
var _no_chao_em := 0.0

func pular() -> void:
	if heroi.morto or ui.aberto() or _no_barco() or lugar != "livre":
		return
	if heroi.montado:
		return
	if nadando:
		_mergulhar(not mergulhada)
		return
	_pulo_pedido = agora() + 0.15

var _bolhas_t := 0.0

func _mergulhar(v: bool) -> void:
	if v == mergulhada:
		return
	if v and folego < 2.0:
		E.aviso("Sem fôlego: espere um pouco na superfície", Color(0.7, 0.9, 1.0))
		return
	mergulhada = v
	heroi.acao("mergulho_ini" if v else "nado_ini", 0.55, 1.4, 0.2, 0.3 if v else 0.0)
	som("pesca_splash", 0.8 if v else 1.1)
	_particulas(Vector3(heroi.position.x, mapa.nivel_agua, heroi.position.z), Color(0.8, 0.92, 1.0), 14, 2.5, 0.6, 0.1)

var _na_escada := false
func _vertical(dt: float, h: float, v: Vector2) -> void:
	var agua: float = mapa.nivel_agua
	var fundo: float = agua - h
	# entra nadando onde não dá pé (com folga para não ficar entrando e saindo)
	var nada_agora: bool = fundo > (1.25 if nadando else 1.45) and not no_ar or (no_ar and vel_y < 0.0 and heroi.position.y < agua - NADO_SUPERFICIE and fundo > 1.25)
	if nada_agora != nadando:
		nadando = nada_agora
		if nadando:
			no_ar = false
			_caindo = false # cair na água não machuca
			vel_y = 0.0
			som("pesca_splash", 1.0)
			_particulas(Vector3(heroi.position.x, agua, heroi.position.z), Color(0.8, 0.92, 1.0), 18, 3.0, 0.7, 0.12)
		else:
			mergulhada = false
	heroi.nado = ""
	heroi.aereo = 0
	# escada de mão (como no Minecraft): empurrando o direcional na direção dela, sobe; parada nela, não cai
	if not nadando and construcao:
		var es: Dictionary = construcao.escada_mao_em(heroi.position)
		if not es.is_empty():
			var dir_e := Vector3(v.x, 0, v.y).rotated(Vector3.UP, cam_yaw)
			var ate_e: Vector3 = es.pos - heroi.position
			ate_e.y = 0.0
			var rumo: bool = v.length() >= 0.12 and (ate_e.length() < 0.5 or dir_e.normalized().dot(ate_e.normalized()) > 0.2)
			if ate_e.length() < 0.45 and ate_e.length() > 0.001 and (rumo or _na_escada) and heroi.position.y < float(es.topo) - 0.3:
				# a escada é fininha: ela fica encostada na frente, sem atravessar
				var fora: Vector3 = -ate_e.normalized() * (0.45 - ate_e.length())
				heroi.position += fora
			if rumo and heroi.position.y < float(es.topo):
				heroi.position.y = minf(heroi.position.y + 2.4 * get_process_delta_time(), float(es.topo) + 0.05)
				_na_escada = true
			if _na_escada and (rumo or heroi.position.y > h + 0.3):
				no_ar = false
				vel_y = 0.0
				_caindo = false
				if heroi.position.y < h:
					heroi.position.y = h
				return
		_na_escada = false
	if nadando:
		var mexe: bool = v.length() >= 0.12
		var alvo: float
		if mergulhada:
			# embaixo da água: desce até perto do fundo (no máximo uns 9 m) e nada ali; o fôlego acaba e ela sobe
			alvo = maxf(h + 0.5, agua - 9.5)
			folego -= dt
			if folego <= 0.0:
				folego = 0.0
				_mergulhar(false)
				E.aviso("Acabou o fôlego!", Color(0.7, 0.9, 1.0))
			heroi.nado = "mergulho"
		else:
			alvo = agua - (NADO_SUPERFICIE if mexe else NADO_PARADA)
			folego = minf(folego_max(), folego + dt * 4.0)
			heroi.nado = "nado" if mexe else "boiar"
		heroi.position.y = move_toward(heroi.position.y, alvo, dt * (2.2 if mergulhada else 2.5))
		_bolhas_t -= dt
		if _bolhas_t <= 0.0:
			var frente := -heroi.global_basis.z
			frente.y = 0.0
			if mergulhada:
				# bolhinhas saindo da boca e subindo
				_bolhas_t = randf_range(1.1, 2.0)
				var bp: Vector3 = heroi.position + Vector3(0, 0.55 if mexe else 1.5, 0) + frente.normalized() * (0.75 if mexe else 0.1)
				_particulas(bp, Color(0.88, 0.96, 1.0), randi_range(3, 6), 0.5, 1.4, 0.05, 1.8, 25.0)
			elif mexe:
				# espuma atrás dela nadando na superfície
				_bolhas_t = 0.35
				_particulas(Vector3(heroi.position.x, agua + 0.03, heroi.position.z) - frente.normalized() * 0.5, Color(0.92, 0.97, 1.0), 4, 1.0, 0.45, 0.07, -3.0, 60.0)
			else:
				_bolhas_t = 0.5
		return
	folego = minf(folego_max(), folego + dt * 4.0)
	var no_chao: bool = not no_ar
	if no_chao:
		_no_chao_em = agora()
	# pulo: no chão (ou um instante depois de sair da beira)
	if _pulo_pedido > agora() and (no_chao or agora() - _no_chao_em < 0.12) and vel_y <= 0.0 and not heroi.ocupado():
		_pulo_pedido = 0.0
		vel_y = PULO_VEL
		no_ar = true
		heroi.position.y = maxf(heroi.position.y, h)
		som("pouso_forte", 1.6)
	if no_ar:
		if not _caindo:
			_caindo = true
			_queda_y0 = heroi.position.y
		vel_y -= GRAVIDADE * dt
		heroi.position.y += vel_y * dt
		_queda_y0 = maxf(_queda_y0, heroi.position.y)
		heroi.aereo = 1 if vel_y > 0.0 else 2
		if heroi.position.y <= h and vel_y <= 0.0:
			heroi.position.y = h
			no_ar = false
			if vel_y < -5.0:
				som("pouso_forte", 1.0)
				_poeira(heroi.position, Color(0.6, 0.55, 0.45))
			vel_y = 0.0
			if _caindo:
				_caindo = false
				_dano_queda(_queda_y0 - h)
		return
	if h < heroi.position.y - 0.45:
		# saiu da beira de um degrau alto ou de um buraco: cai de verdade
		no_ar = true
		vel_y = 0.0
		return
	heroi.position.y = lerp(heroi.position.y, h, min(1.0, dt * 14.0))
	# subindo: os pés não ficam enterrados na ladeira (o lerp atrasava e ela "afundava" no morro)
	heroi.position.y = maxf(heroi.position.y, h - 0.12)

# câmera embaixo da água: tudo azulado, a neblina fecha perto (não dá para ver longe) e a luz balança
var _agua_cam := 0.0
var _tinta_agua: ColorRect
func _camera_agua(dt: float) -> void:
	if mapa == null or cam == null or lugar != "livre" or mapa._env == null:
		return
	var sub: bool = cam.global_position.y < mapa.nivel_agua - 0.05
	_agua_cam = move_toward(_agua_cam, 1.0 if sub else 0.0, dt * 6.0)
	if _tinta_agua == null:
		var cl := CanvasLayer.new()
		cl.layer = 0
		add_child(cl)
		_tinta_agua = ColorRect.new()
		_tinta_agua.set_anchors_preset(Control.PRESET_FULL_RECT)
		_tinta_agua.mouse_filter = Control.MOUSE_FILTER_IGNORE
		cl.add_child(_tinta_agua)
	_tinta_agua.visible = _agua_cam > 0.001
	if not _tinta_agua.visible:
		return
	_tinta_agua.position = Vector2.ZERO
	_tinta_agua.size = get_viewport().get_visible_rect().size
	var onda: float = 0.04 * sin(agora() * 1.7)
	_tinta_agua.color = Color(0.04, 0.3, 0.45, (0.32 + onda) * _agua_cam)
	var env: Environment = mapa._env
	env.fog_light_color = env.fog_light_color.lerp(Color(0.05, 0.26, 0.36), _agua_cam)
	env.fog_density = lerpf(env.fog_density, 0.2, _agua_cam)
	env.fog_height_density = env.fog_height_density * (1.0 - _agua_cam)

func alternar_correr() -> void:
	correndo = not correndo
	som("clique", 1.3 if correndo else 1.0)

func rolar() -> void:
	if heroi.morto or ui.aberto() or _no_barco() or nadando:
		return
	_apear()
	var t := agora()
	if t < cooldowns.get("rolar", 0.0):
		return
	cooldowns["rolar"] = t + 1.2
	coletando = {}
	var dir := _frente()
	var v := mover
	if v.length() > 0.2:
		dir = Vector3(v.x, 0, v.y).rotated(Vector3.UP, cam_yaw).normalized()
		heroi.rotation.y = atan2(dir.x, dir.z)
	heroi.acao("roll", heroi.ROLA_DUR, heroi.ROLA_VEL)
	invencivel_ate = t + 0.6
	# esquiva perfeita: rolar no instante em que um golpe ia acertar
	for m in monstros:
		if m.vivo() and m.golpe_em > t and m.golpe_em - t < 0.4 and m.position.distance_to(heroi.position) < m.alcance + 2.2:
			_esquiva_perfeita()
			break
	var tw := create_tween()
	var ini := heroi.position
	# rola até a primeira pedra/árvore/água funda (antes passava por dentro de pedra fina)
	var fim_r := _trajeto_livre(ini, dir, heroi.ROLA_DIST)
	var livre := Vector2(ini.x, ini.z).distance_to(Vector2(fim_r.x, fim_r.z))
	tw.tween_method(func(k: float):
		var p := mapa.limitar(ini + dir * minf(heroi.ROLA_DIST * heroi.rola_frac(k), livre), 0.35)
		heroi.position = Vector3(p.x, heroi.position.y, p.z), 0.0, 1.0, heroi.ROLA_DUR)

func _esquiva_perfeita() -> void:
	buffs["evasao_crit"] = maxi(int(buffs.get("evasao_crit", 0)), 2)
	invencivel_ate = agora() + 0.8
	E.s.contas["esquivas"] = int(E.s.contas.get("esquivas", 0)) + 1
	Engine.time_scale = 0.35
	get_tree().create_timer(0.45, true, false, true).timeout.connect(func(): Engine.time_scale = 1.0)
	_particulas(heroi.position + Vector3(0, 1.0, 0), Color(0.6, 0.85, 1.0), 18, 3.0, 0.5, 0.12, 0.0, 180.0)
	_onda(heroi.position, 2.2, Color(0.6, 0.85, 1.0))
	_numero(heroi.position + Vector3(0, 2.2, 0), "Esquiva perfeita!", Color(0.65, 0.9, 1.0), 1.1)
	som("esp_corte_forte_1", 1.4)

func usar_pocao() -> void:
	var t := agora()
	if t < cooldowns.get("pocao", 0.0) or heroi.morto:
		return
	for id in ["pocao_vida_g", "pocao_vida"]:
		if E.qtd(id) > 0:
			usar_item(id)
			cooldowns["pocao"] = t + 2.5
			return
	E.aviso("Sem poções de vida", Color(1, 0.4, 0.3))

func usar_item(id: String) -> void:
	var it: Dictionary = D.ITENS[id]
	if it.has("mapa_x") and not _ler_diario():
		return
	if it.has("acampar") and not _acampar():
		return
	if not E.gastar({id: 1}):
		return
	var st := E.stats()
	if it.has("cura"):
		var c: float = st.hp * it.cura
		E.s.hp = min(st.hp, E.s.hp + c)
		_numero(heroi.position + Vector3(0, 2.0, 0), "+%d" % int(c), Color(0.4, 1.0, 0.5), 1.1)
		_brilho_pocao(Color(0.35, 1.0, 0.45))
	if it.has("mana"):
		E.s.mp = min(st.mp, E.s.mp + st.mp * it.mana)
		_brilho_pocao(Color(0.35, 0.6, 1.0))
	if lugar == "livre":
		comer_fome(id)
	if it.has("comida"):
		E.s["comida"] = {"id": id, "resta": 900.0}
		E.s.contas["pratos"] = int(E.s.contas.get("pratos", 0)) + 1
		E.mexeu()
		E.aviso("%s: bônus por 15 min" % it.nome, it.cor)
	if it.has("oleo"):
		E.s["oleo"] = {"p": String(it.oleo), "resta": 600.0}
		E.aviso("%s: a arma ganha o poder %s por 10 min" % [it.nome, D.PODERES[it.oleo][0]], it.cor)
		_particulas(heroi.position + Vector3(0, 1.0, 0), it.cor, 16, 2.0, 0.6, 0.1, -1.0, 90.0)
	if it.has("folego"):
		E.s["folego_extra"] = float(E.s.get("folego_extra", 0.0)) + 600.0
		folego = folego_max()
		E.aviso("Poção do Fôlego: o ar embaixo da água dura o triplo por 10 min", it.cor)
		_brilho_pocao(Color(0.45, 0.85, 1.0))
	if it.get("buff", "") == "xp":
		E.s.buff_xp = float(E.s.buff_xp) + 1800.0
		E.aviso("Elixir: +50% de experiência por 30 min", Color(1, 0.9, 0.4))
	som("pegar", 1.4)

# ================= acampamento: fogueira montada no mundo =================
const ACAMP_DUR := 120.0
var acamp := {}
func _acampar() -> bool:
	if not (lugar in ["mundo", "livre"]):
		E.aviso("Só dá para acampar nos mundos, longe da vila e das masmorras", Color(1, 0.6, 0.5))
		return false
	if not acamp.is_empty():
		E.aviso("Já tem uma fogueira acesa por perto", Color(1, 0.6, 0.5))
		return false
	for m in monstros:
		if is_instance_valid(m) and not m.morto and m.position.distance_to(heroi.position) < 10.0:
			E.aviso("Monstros perto demais para acampar", Color(1, 0.6, 0.5))
			return false
	var fr := Vector3(sin(heroi.rotation.y), 0, cos(heroi.rotation.y))
	var p := heroi.position + fr * 1.8
	p.y = mapa.altura(p.x, p.z)
	var no := Node3D.new()
	add_child(no)
	no.position = p
	var casca := StandardMaterial3D.new()
	casca.albedo_color = Color(0.36, 0.23, 0.13)
	casca.roughness = 0.9
	for k in 5:
		var tora := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.07
		cm.bottom_radius = 0.09
		cm.height = 1.0
		tora.mesh = cm
		tora.material_override = casca
		var piv := Node3D.new()
		piv.rotation.y = TAU * k / 5.0
		no.add_child(piv)
		tora.position = Vector3(0.24, 0.36, 0)
		tora.rotation.z = 0.55
		piv.add_child(tora)
	var pedra := StandardMaterial3D.new()
	pedra.albedo_color = Color(0.45, 0.43, 0.4)
	pedra.roughness = 1.0
	for k in 9:
		var pd := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 0.14
		sm.height = 0.18
		sm.radial_segments = 8
		sm.rings = 4
		pd.mesh = sm
		pd.material_override = pedra
		var a := TAU * k / 9.0
		pd.position = Vector3(cos(a) * 0.62, 0.05, sin(a) * 0.62)
		pd.scale = Vector3(1.0 + 0.3 * sin(k * 2.1), 1.0, 1.0)
		no.add_child(pd)
	var fogo: GPUParticles3D = mapa._chama()
	fogo.position = Vector3(0, 0.3, 0)
	fogo.scale = Vector3.ONE * 2.6
	fogo.amount = 28
	no.add_child(fogo)
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.6, 0.3)
	luz.light_energy = 2.4
	luz.omni_range = 10.0
	luz.position = Vector3(0, 1.0, 0)
	no.add_child(luz)
	acamp = {"no": no, "luz": luz, "resta": ACAMP_DUR, "perto": 0.0, "deu": false}
	E.aviso("Fogueira acesa! Fique perto para descansar.", Color(1, 0.75, 0.4))
	som("pegar", 0.8)
	return true

func _acamp_apagar() -> void:
	if not acamp.is_empty() and is_instance_valid(acamp.no):
		acamp.no.queue_free()
	acamp = {}

func _acamp_tick(dt: float) -> void:
	if acamp.is_empty():
		return
	acamp.resta = float(acamp.resta) - dt
	if is_instance_valid(acamp.luz):
		acamp.luz.light_energy = 2.2 + sin(E.relogio * 11.0) * 0.2 + sin(E.relogio * 5.3) * 0.15
	if float(acamp.resta) <= 0.0:
		E.aviso("A fogueira se apagou", Color(0.85, 0.8, 0.7))
		_acamp_apagar()
		return
	if heroi.morto:
		return
	var d: float = heroi.position.distance_to(acamp.no.position)
	if d < 4.0:
		var st := E.stats()
		E.s.hp = minf(st.hp, float(E.s.hp) + st.hp * 0.04 * dt)
		E.s.mp = minf(st.mp, float(E.s.mp) + st.mp * 0.05 * dt)
		acamp.perto = float(acamp.perto) + dt
		if float(acamp.perto) >= 5.0 and not acamp.deu:
			acamp.deu = true
			E.s["descansado"] = 600.0
			E.s.contas["acampamentos"] = int(E.s.contas.get("acampamentos", 0)) + 1
			E.aviso("Descansado: +10% de experiência por 10 min", Color(1, 0.85, 0.5))
			_particulas(heroi.position + Vector3(0, 1.0, 0), Color(1, 0.8, 0.4), 18, 2.0, 0.6, 0.1, -1.0, 90.0)

var morador_perto = null
func falar_morador() -> void:
	if morador_perto == null or heroi.morto or ui.aberto():
		return
	som("clique")
	_apear()
	_virar(morador_perto.position)
	ui.abrir("morador", {"quem": String(morador_perto.nome).get_slice(",", 0)})

func interagir() -> void:
	if interacao.is_empty() or heroi.morto or ui.aberto():
		return
	_apear()
	var i := interacao
	if i.tipo == "pesca":
		_pescar_puxar()
		return
	if i.tipo == "livre":
		construcao.agir(i)
		return
	if i.tipo == "recurso":
		_comecar_coleta(i.r)
	elif i.tipo == "estacao":
		som("clique")
		match i.e.id:
			"portal":
				if lugar == "vila":
					ui.abrir("portal")
				else:
					ir_com_cortina("vila", 0)
			"masmorra":
				ui.abrir("masmorra", {"tier": tier if lugar == "mundo" else -1})
			"bau":
				som("bau")
				ui.abrir("bau")
			"tesouro":
				_abrir_tesouro(i.e)
			"pesca":
				_pescar_comecar(i.e)
			"desafio":
				_desafio(i.e)
			"corrida":
				corrida_comecar()
			"bau_masmorra":
				_abrir_bau_masmorra(i.e)
			"bancada_livre":
				if construcao:
					construcao.abrir_bancada()
			"forno":
				if construcao:
					construcao.abrir_fornalha_em(i.e.pos)
				else:
					ui.abrir("forno")
			_:
				ui.abrir(i.e.id)

func _interacao() -> void:
	interacao = {}
	if not pesca.is_empty():
		interacao = {"tipo": "pesca", "texto": "PUXE!" if pesca.fase == "fisgou" else "Esperando o peixe..."}
		return
	var p := heroi.position
	var melhor := 3.2
	for e in mapa.estacoes:
		var d := Vector2(p.x, p.z).distance_to(Vector2(e.pos.x, e.pos.z))
		var lim := 4.2 if e.id in ["portal", "masmorra"] else 3.2
		if d < lim and d < melhor + 1.0:
			melhor = d
			interacao = {"tipo": "estacao", "e": e, "texto": e.nome}
	# Terras Livres: árvore, arbusto e porta perto ganham o botão de ação (Cortar, Colher, Abrir)
	if construcao and interacao.is_empty():
		interacao = construcao.interacao()
	# morador por perto: botão Falar próprio (alguns ficam atrás da loja/forja)
	morador_perto = null
	if lugar == "vila":
		var md := 3.6
		for n in mapa.moradores:
			var dn := Vector2(p.x, p.z).distance_to(Vector2(n.position.x, n.position.z))
			if dn < md and D.AMIZADE.has(String(n.nome).get_slice(",", 0)):
				md = dn
				morador_perto = n
	if interacao.is_empty():
		for r in mapa.recursos:
			if not r.vivo:
				continue
			var d := Vector2(p.x, p.z).distance_to(Vector2(r.pos.x, r.pos.z))
			if d < 2.8 and d < melhor:
				melhor = d
				var txt: String = {"mineracao": "Minerar", "corte": "Cortar", "colheita": "Colher"}[r.tipo]
				interacao = {"tipo": "recurso", "r": r, "texto": txt}

# ================= coleta =================
func _comecar_coleta(r: Dictionary) -> void:
	var tipo_c: String = r.tipo
	var nv_c: int = E.s.coleta[tipo_c][0]
	var pede: int = D.COLETA_TIER_NV[r.tier]
	if nv_c < pede:
		E.aviso("Precisa de %s nível %d" % [{"mineracao": "Mineração", "corte": "Corte", "colheita": "Colheita"}[tipo_c], pede], Color(1, 0.5, 0.4))
		som("erro")
		return
	coletando = r
	coleta_prox = agora()
	_virar(r.pos)

func _coleta(t: float) -> void:
	if coletando.is_empty():
		return
	var r := coletando
	if not r.vivo or heroi.position.distance_to(r.pos) > 3.2:
		coletando = {}
		return
	if t < coleta_prox or heroi.ocupado():
		return
	var tipo_c: String = r.tipo
	var anim_c := "minerar" if tipo_c != "colheita" else "cura"
	var dur := heroi.acao(anim_c, 1.15 if tipo_c != "colheita" else 1.3, 1.15 if tipo_c != "colheita" else 2.0)
	coleta_prox = t + dur
	_agendar(t + dur * 0.55, func():
		if coletando != r or not r.vivo:
			return
		som("minerar%d" % (1 + randi() % 2) if tipo_c == "mineracao" else ("cortar" if tipo_c == "corte" else "pegar"))
		r.hp -= 1
		_poeira(r.pos + Vector3(0, 0.8, 0), D.ITENS["minerio_" + D.MINERIOS[r.tier]].cor if tipo_c == "mineracao" else Color(0.6, 0.45, 0.3))
		var nv_c: int = E.s.coleta[tipo_c][0]
		var id: String
		match tipo_c:
			"mineracao": id = "minerio_" + D.MINERIOS[r.tier]
			"corte": id = "madeira_" + D.MADEIRAS[r.tier]
			_: id = D.ERVAS[r.tier]
		var q := 1 + (1 if randf() < (nv_c - D.COLETA_TIER_NV[r.tier]) * 0.02 else 0)
		if {"colheita": "chuva", "mineracao": "areia", "corte": "nevasca"}.get(tipo_c, "-") == tempo_atual():
			q *= 2
		if (tipo_c == "mineracao" and E.bencao_hoje("minerador")) or (tipo_c != "mineracao" and E.bencao_hoje("colheita")):
			q *= 2
		if r.get("rico", false):
			q *= 3
			if randf() < 0.25:
				E.dar_item("essencia", 1)
		if E.dar_item(id, q):
			_numero(r.pos + Vector3(0, 2.0, 0), "+%d %s" % [q, D.ITENS[id].nome], D.ITENS[id].cor, 0.8)
			E.missao_evento("coletar", tipo_c, q)
		if randf() < 0.04:
			E.dar_item("essencia", 1)
			E.aviso("Achou uma Essência Arcana!", Color(0.5, 0.85, 1.0))
		if tipo_c == "mineracao" and randf() < (0.025 + r.tier * 0.005) * (3.0 if tempo_atual() == "astral" else 1.0):
			var gm := E.gema_aleatoria(1 + (1 if randf() < 0.15 * r.tier else 0))
			if E.dar_item(gm, 1):
				E.aviso("Achou uma gema: %s!" % D.ITENS[gm].nome, D.ITENS[gm].cor)
				som("bau")
		if E.ganhar_coleta(tipo_c, 12.0 + r.tier * 10.0):
			E.aviso("%s subiu para o nível %d!" % [{"mineracao": "Mineração", "corte": "Corte", "colheita": "Colheita"}[tipo_c], E.s.coleta[tipo_c][0]], Color(0.6, 1.0, 0.6))
			som("nivel", 1.2)
		if r.hp <= 0:
			r.vivo = false
			r.volta = agora() + 75.0
			r.no.visible = false
			if r.get("rico", false):
				_rico_fim(r)
			coletando = {})

# ================= combate =================
func _frente() -> Vector3:
	return Vector3(sin(heroi.rotation.y), 0, cos(heroi.rotation.y))

func _virar(p: Vector3) -> void:
	var d := p - heroi.position
	if d.length() > 0.1:
		heroi.rotation.y = atan2(d.x, d.z)

func _agendar(quando: float, fn: Callable) -> void:
	golpes_pend.append({"em": quando, "fn": fn})

func _golpes(t: float) -> void:
	var i := 0
	while i < golpes_pend.size():
		if t >= golpes_pend[i].em:
			var fn: Callable = golpes_pend[i].fn
			golpes_pend.remove_at(i)
			if not heroi.morto:
				fn.call()
		else:
			i += 1

func _escolher_alvo() -> void:
	if alvo and alvo.vivo() and alvo.position.distance_to(heroi.position) < (20.0 if alvo.has_meta("tocado") else 14.0):
		return
	alvo = null
	var md := 12.0 if E.arma_tipo() == "cajado" else 7.0
	for m in monstros:
		if not m.vivo():
			continue
		var d: float = m.position.distance_to(heroi.position)
		if d < md:
			md = d
			alvo = m

func _ataque_atual(base: float) -> float:
	var a := base
	var pd := E.poderes()
	if pd.has("furia"):
		var falta := 1.0 - clampf(float(E.s.hp) / maxf(1.0, E.stats().hp), 0.0, 1.0)
		a *= 1.0 + falta * 0.1 * int(pd.furia)
	if agora() < buffs.get("grito", 0.0):
		a *= 1.35
	if agora() < buffs.get("furia", 0.0):
		a *= 1.25
	return a

var _evasao_gasto := -10.0
var _brilho_ev: Node3D
# lâmina carregada: faíscas violetas na mão enquanto sobram críticos da Evasão
func _brilho_evasao() -> void:
	var on: bool = int(buffs.get("evasao_crit", 0)) > 0 and heroi and heroi.mao
	if on and (_brilho_ev == null or not is_instance_valid(_brilho_ev)):
		var pt := _fx_part("magic_02", Color(0.7, 0.45, 1.0, 1.0), 18, 0.5, 0.3, 0.6, Vector3(0, 0.6, 0), 180.0, false)
		pt.one_shot = false
		pt.explosiveness = 0.0
		pt.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
		pt.emission_sphere_radius = 0.18
		heroi.mao.add_child(pt)
		pt.emitting = true
		_brilho_ev = pt
	elif not on and _brilho_ev != null:
		if is_instance_valid(_brilho_ev):
			_brilho_ev.queue_free()
		_brilho_ev = null

func _bater(m: Monstro, base: float, forte := false, com_poder := true) -> void:
	if not m.vivo():
		return
	var st := E.stats()
	var crit: bool = randf() * 100.0 < st.crit or _critico_garantido or int(buffs.get("evasao_crit", 0)) > 0
	_critico_garantido = false
	var d := D.dano(_ataque_atual(base), m.def, E.s.nivel) * randf_range(0.9, 1.1) * (1.0 + E.bestiario_nivel(m.modelo) * D.BESTIARIO_BONUS)
	if crit:
		d *= 1.0 + st.critdano / 100.0
	d = max(1.0, d)
	if m.afixo == "blindado" and m.hp > m.hp_max * 0.5:
		d *= 0.6
	if d > float(E.s.contas.get("maior_dano", 0)):
		E.s.contas["maior_dano"] = int(d)
	if st.roubo > 0.0:
		E.s.hp = min(st.hp, E.s.hp + d * st.roubo / 100.0)
	som("acerto_forte_1" if crit or forte else ("acerto_%d" % (1 + randi() % 2)), randf_range(0.9, 1.15))
	_numero(m.position + Vector3(0, m.altura_cabeca(), 0), str(int(d)) + ("!" if crit else ""), Color(1, 0.85, 0.2) if crit else Color(1, 1, 1), 1.4 if crit else 1.0)
	_faisca(m.position + Vector3(0, m.altura_cabeca() * 0.55, 0))
	if crit:
		_estouro_critico(m.position + Vector3(0, m.altura_cabeca() * 0.55, 0))
	if forte and not m.chefe:
		m.atordoado_ate = agora() + 0.8
	if lugar != "vila" and agora() > _sup_sem_ganho_ate:
		supremo = minf(100.0, supremo + (3.0 if crit else 1.5))
	em_luta_ate = agora() + 6.0
	var morreu := m.apanhar(d, agora())
	if morreu:
		if not m.chefe:
			_empurrar(m, heroi.position, 2.0 if forte or crit else 1.2)
		_voz(m, "morre")
		_matou(m)
	else:
		_voz(m, "dor", 0.35 if not (forte or crit) else 0.8)
	if not morreu and not m.chefe and m.alt_m < 2.6 and m.golpe_em < 0.0:
		# cada golpe sacode o monstro um tiquinho para trás (sem atordoar)
		var dd := Vector3(m.position.x - heroi.position.x, 0, m.position.z - heroi.position.z)
		if dd.length() > 0.05:
			var ini_m := m.position
			var fim_m: Vector3 = mapa.limitar(ini_m + dd.normalized() * (0.3 if forte or crit else 0.14), m.raio)
			fim_m.y = ini_m.y
			create_tween().tween_property(m, "position", fim_m, 0.08).set_ease(Tween.EASE_OUT)
	if m.vivo() and m.estado == "vagar":
		m.estado = "perseguir"
	if com_poder:
		_poderes_golpe(m, base, crit)
		if agora() < buffs.get("veneno", 0.0):
			_envenenar(m)
		# cada golpe gasta uma carga (um golpe em área que pega vários conta uma vez só)
		if int(buffs.get("evasao_crit", 0)) > 0 and agora() - _evasao_gasto > 0.2:
			_evasao_gasto = agora()
			buffs["evasao_crit"] = int(buffs.evasao_crit) - 1

# poderes das peças lendárias quando ela acerta
func _poderes_golpe(m: Monstro, base: float, crit: bool) -> void:
	var pd := E.poderes()
	if pd.is_empty():
		return
	var t := agora()
	if pd.has("eco") and randf() < 0.1 * int(pd.eco):
		_agendar(t + 0.15, func():
			if is_instance_valid(m) and m.vivo():
				_numero(m.position + Vector3(0, m.altura_cabeca() + 0.4, 0), "Eco!", Color(0.8, 0.7, 1.0), 0.9)
				_bater(m, base, false, false))
	if pd.has("chama") and m.vivo():
		var q: float = E.stats().atk * 0.25 * int(pd.chama)
		for k in 3:
			_agendar(t + 1.0 + k, func():
				if is_instance_valid(m) and m.vivo():
					_particulas(m.position + Vector3(0, m.altura_cabeca() * 0.5, 0), Color(1.0, 0.5, 0.1), 6, 1.5, 0.4, 0.1, 1.0, 60.0)
					_bater(m, q, false, false))
	if pd.has("geada") and m.vivo() and not m.chefe and randf() < 0.12 * int(pd.geada):
		m.atordoado_ate = maxf(m.atordoado_ate, t + 1.5)
		m.lento_ate = maxf(m.lento_ate, t + 2.5) # congelado: fica azul-gelo (estrelinhas são de pancada)
		_numero(m.position + Vector3(0, m.altura_cabeca() + 0.4, 0), "Congelado!", Color(0.6, 0.85, 1.0), 0.9)
		_particulas(m.position + Vector3(0, m.altura_cabeca() * 0.5, 0), Color(0.7, 0.9, 1.0), 12, 2.0, 0.5, 0.12, 0.0, 80.0)
	if pd.has("trovao") and crit:
		var n := 0
		for o in monstros:
			if o != m and o.vivo() and o.position.distance_to(m.position) < 6.0:
				_linha_luz(m.position + Vector3(0, 1.0, 0), o.position + Vector3(0, 1.0, 0), Color(0.7, 0.85, 1.0), 0.25)
				_bater(o, base * 0.6, false, false)
				n += 1
				if n >= 2 * int(pd.trovao):
					break
		if n > 0:
			som("q_raio_1", randf_range(1.0, 1.2))

func _golpe_cone(base: float, alcance: float, ang: float, forte := false, todos := true, exec_frac := 0.0, exec_mult := 1.0, atordoa := 0.0) -> void:
	var f := _frente()
	var acertou := false
	for m in monstros:
		if not m.vivo():
			continue
		var d: Vector3 = m.position - heroi.position
		d.y = 0
		var dist = d.length() - m.raio
		if dist > alcance:
			continue
		if dist > 0.4 and rad_to_deg(f.angle_to(d.normalized())) > ang:
			continue
		if m.hp < m.hp_max * exec_frac:
			_numero(m.position + Vector3(0, m.altura_cabeca() + 0.6, 0), "Execução!", Color(1.0, 0.3, 0.3), 1.3)
			_bater(m, base * exec_mult, forte)
		else:
			_bater(m, base, forte)
		if atordoa > 0.0 and m.vivo():
			m.atordoado_ate = maxf(m.atordoado_ate, agora() + atordoa * (0.4 if m.chefe else 1.0))
			m.tonto_ate = m.atordoado_ate
		acertou = true
	if acertou:
		_tremer(0.06 if not forte else 0.12)

# avanço em linha (estocada, investida): para antes da primeira pedra, árvore, parede ou água funda
# (antes só a chegada era conferida e ela atravessava o que tivesse no meio)
func _trajeto_livre(ini: Vector3, f: Vector3, dist: float, raio := 0.35) -> Vector3:
	var ok := mapa.limitar(ini, raio)
	var d := 0.3
	while d <= dist + 0.001:
		var p := ini + f * d
		var q := mapa.limitar(p, raio)
		if Vector2(q.x - p.x, q.z - p.z).length() > 0.12 or mapa.funda(q):
			break
		ok = q
		d += 0.3
	return ok

func _golpe_area(c: Vector3, r: float, base: float) -> void:
	for m in monstros:
		if m.vivo() and Vector2(m.position.x, m.position.z).distance_to(Vector2(c.x, c.z)) < r + m.raio:
			_bater(m, base, true)

func _lancar_bola(base: float, _k: float, area: float, cor: Color, tam_b: float) -> void:
	# bola de magia: labaredas de textura nascendo em volta dela (como ela anda, viram o rastro) e um miolo quente
	var no := Node3D.new()
	add_child(no)
	var miolo := _sprite_fx("circle_05", cor.lerp(Color(1, 1, 0.85), 0.6), tam_b * 3.0)
	no.add_child(miolo)
	var rastro := _fx_part("flame_01" if area > 0.0 else "magic_02", cor, 28 if E.graficos() > 0 else 16, 0.38, tam_b * 3.2, 0.5, Vector3(0, 1.5, 0), 180.0, true)
	rastro.one_shot = false
	rastro.explosiveness = 0.0
	# em voo: cor fixa no material (a cor por partícula escurecia as que ainda iam nascer); some pelo tamanho
	var mm: StandardMaterial3D = (rastro.mesh as QuadMesh).material
	mm.vertex_color_use_as_albedo = false
	if area > 0.0:
		mm.blend_mode = BaseMaterial3D.BLEND_MODE_MIX
		mm.albedo_color = Color(1.0, 0.55, 0.12) if cor.r > cor.b else cor
	else:
		mm.albedo_color = cor
	rastro.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	rastro.emission_sphere_radius = tam_b * 0.5
	var cv := Curve.new()
	cv.add_point(Vector2(0, 1.0))
	cv.add_point(Vector2(1, 0.25))
	rastro.scale_amount_curve = cv
	no.add_child(rastro)
	rastro.emitting = true
	var luz := OmniLight3D.new()
	luz.light_color = cor
	luz.omni_range = 3.0
	luz.light_energy = 1.5
	no.add_child(luz)
	no.position = heroi.position + Vector3(0, 1.3, 0) + _frente() * 0.6
	var dir := _frente()
	if alvo and alvo.vivo():
		dir = (alvo.position + Vector3(0, alvo.altura_cabeca() * 0.5, 0) - no.position).normalized()
	projeteis.append({"no": no, "vel": dir * 16.0, "dano": base, "area": area, "vida": 1.2, "alvo": alvo, "cor": cor, "rastro": rastro})

func _projeteis(dt: float, _t: float) -> void:
	var i := 0
	while i < projeteis.size():
		var p: Dictionary = projeteis[i]
		p.vida -= dt
		var a = p.alvo
		if a and is_instance_valid(a) and a.vivo():
			var alvo_p: Vector3 = a.position + Vector3(0, a.altura_cabeca() * 0.5, 0)
			p.vel = p.vel.lerp((alvo_p - p.no.position).normalized() * 16.0, min(1.0, dt * 6.0))
		p.no.position += p.vel * dt
		var bateu: Monstro = null
		for m in monstros:
			if m.vivo() and Vector2(m.position.x, m.position.z).distance_to(Vector2(p.no.position.x, p.no.position.z)) < m.raio + 0.4:
				bateu = m
				break
		if bateu or p.vida <= 0.0:
			if bateu:
				if p.area > 0.0:
					_golpe_area(p.no.position, p.area, p.dano)
					_onda(Vector3(p.no.position.x, bateu.position.y, p.no.position.z), p.area, p.cor)
					_explosao(Vector3(p.no.position.x, bateu.position.y + 0.8, p.no.position.z), p.cor, p.area)
				else:
					_bater(bateu, p.dano)
					som("faisca_acerto", randf_range(0.95, 1.1))
			# o rastro fica no ar e some sozinho
			var rs = p.get("rastro")
			if rs and is_instance_valid(rs):
				var gp: Vector3 = rs.global_position
				rs.get_parent().remove_child(rs)
				add_child(rs)
				rs.global_position = gp
				rs.emitting = false
				efeitos.append({"no": rs, "vida": 0.7, "tipo": "fixo"})
			p.no.queue_free()
			projeteis.remove_at(i)
		else:
			i += 1

var _esquiva_perfeita_ate := 0.0
var _critico_garantido := false
func _ferir_heroi(d: float, direto := false, queda := false) -> void:
	if heroi.morto:
		return
	var t := agora()
	if t < invencivel_ate and not direto:
		# esquiva perfeita: câmera lenta curta e o próximo golpe sai crítico
		if t > _esquiva_perfeita_ate:
			_esquiva_perfeita_ate = t + 1.0
			_numero(heroi.position + Vector3(0, 2.2, 0), "Esquiva perfeita!", Color(0.6, 0.95, 1.0), 1.2)
			heroi.expressao("surpresa", 0.8)
			_critico_garantido = true
			Engine.time_scale = 0.3
			get_tree().create_timer(0.35, true, false, true).timeout.connect(func(): Engine.time_scale = 1.0)
			_particulas(heroi.position + Vector3(0, 1.0, 0), Color(0.6, 0.9, 1.0), 16, 3.0, 0.5, 0.12, 0.0, 90.0)
		else:
			_numero(heroi.position + Vector3(0, 2.0, 0), "Esquivou", Color(0.7, 0.9, 1.0), 0.8)
		return
	if t < buffs.get("furia", 0.0):
		d *= 0.5
	d *= 1.0 - float(E.stats().get("reduz", 0.0)) / 100.0
	E.s.hp -= d
	if modo_obra() and not queda: # atacada no modo de obra: sai dele sozinha para lutar (André 2026-12-17)
		construcao.terra.mudar_modo("")
		E.aviso("Atacada! Saiu do modo de obra para lutar", Color(1, 0.55, 0.45))
	if not queda:
		supremo = minf(100.0, supremo + 3.0)
		em_luta_ate = t + 6.0
	if heroi.montado:
		_apear()
		E.aviso("Derrubada do cavalo!", Color(1, 0.6, 0.4))
	coletando = {}
	_numero(heroi.position + Vector3(0, 2.1, 0), str(int(d)), Color(1, 0.3, 0.25), 1.0)
	heroi.expressao("dor", 0.5)
	hud.flash_dano()
	som("q_golpe_1" if sons.has("q_golpe_1") else "golpe1", randf_range(0.85, 1.0))
	# pancada forte: ela recua (só se não está no meio de um golpe)
	if d > E.stats().hp * 0.12 and not heroi.ocupado() and E.s.hp > d:
		heroi.acao("dano", 0.35, 1.5, 0.05)
		_tremer(0.12)
	if E.s.hp <= 0.0:
		E.s.hp = 0.0
		heroi.morrer()
		E.s.contas["mortes"] = int(E.s.contas.get("mortes", 0)) + 1
		morto_ate = t + 3.5
		E.aviso("Você caiu! Voltando...", Color(1, 0.35, 0.3))

# ================= fome e queda (Terras Livres; André 2026-12-17) =================
# Fome: a barra (0 a 100) cai com o tempo, mais rápido correndo, nadando ou lutando. De 50 a 100% a vida volta sozinha,
# mais rápido quanto mais cheia; abaixo de 50% não volta nem cai; em 0% vai caindo até 1 (fome nunca mata) até ela comer.
const FOME_DUR := 2400.0 # s da barra cheia até vazia, andando à toa
const FOME_COMIDA := {"cenoura": 12, "torta_abobora": 55, "carne_crua": 12, "carne_assada": 50, "pao": 35, "frutas": 15, "prato_peixe": 45, "prato_omelete": 40, "prato_mingau": 40, "prato_torta": 60, "prato_sopa": 55, "prato_ensopado": 70, "prato_moqueca": 80, "prato_banquete": 100}
const QUEDA_SEGURA := 4.5 # m: cair de até aqui não machuca

func fome() -> float:
	return float(E.s.get("fome", 100.0))

# quanto a vida volta (vezes a regeneração normal): 0 abaixo de 50%, de 0,4 em 50% a 2,0 com a barra cheia
func fome_regen() -> float:
	var f := fome()
	if f < 50.0:
		return 0.0
	return lerpf(0.4, 2.0, (f - 50.0) / 50.0)

func _fome_tick(dt: float, st: Dictionary) -> void:
	if heroi.morto:
		return
	var f0 := fome()
	var gasto := 1.0
	if nadando:
		gasto = 1.4
	elif correndo and mover.length() > 0.2:
		gasto = 1.6
	if agora() < em_luta_ate:
		gasto = maxf(gasto, 1.3)
	var f := maxf(0.0, f0 - dt * 100.0 / FOME_DUR * gasto)
	E.s["fome"] = f
	if f0 >= 50.0 and f < 50.0:
		E.aviso("Fome pela metade: a vida não volta mais sozinha. Coma alguma coisa (toque na barra de fome)", Color(1, 0.8, 0.45))
	elif f0 >= 20.0 and f < 20.0:
		E.aviso("Ela está com muita fome", Color(1, 0.6, 0.35))
	elif f0 > 0.0 and f <= 0.0:
		E.aviso("Faminta! A vida vai caindo até ela comer", Color(1, 0.4, 0.3))
	if f <= 0.0 and E.s.hp > 1.0:
		E.s.hp = maxf(1.0, E.s.hp - st.hp * 0.01 * dt) # 1% da vida por segundo, nunca abaixo de 1

func comer_fome(id: String) -> void:
	if not FOME_COMIDA.has(id):
		return
	var f0 := fome()
	E.s["fome"] = minf(100.0, f0 + float(FOME_COMIDA[id]))
	_numero(heroi.position + Vector3(0, 2.3, 0), "+%d fome" % int(fome() - f0), Color(1, 0.75, 0.35), 0.9)

# toque na barra de fome: come o que tem, o menor que enche a barra (ou o maior, se nenhum enche)
func comer_rapido() -> void:
	if heroi.morto:
		return
	if fome() >= 97.0:
		E.aviso("Ela está satisfeita", Color(0.8, 0.95, 0.8))
		return
	var falta := 100.0 - fome()
	var melhor := ""
	var maior := ""
	for id in FOME_COMIDA:
		if E.qtd(id) <= 0:
			continue
		var v := float(FOME_COMIDA[id])
		if v >= falta and (melhor == "" or v < float(FOME_COMIDA[melhor])):
			melhor = id
		if maior == "" or v > float(FOME_COMIDA[maior]):
			maior = id
	var id_c := melhor if melhor != "" else maior
	if id_c == "":
		E.aviso("Sem comida: colha Frutas Silvestres no arbusto ou asse peixe na fogueira", Color(1, 0.8, 0.6))
		som("erro")
		return
	usar_item(id_c)

func _dano_queda(altura: float) -> void:
	if lugar != "livre" or heroi.morto or altura <= QUEDA_SEGURA or heroi.montado:
		return
	var st := E.stats()
	var d: float = st.hp * 0.08 * (altura - QUEDA_SEGURA + 0.5)
	E.aviso("Queda de %d m!" % int(round(altura)), Color(1, 0.6, 0.4))
	_tremer(0.15)
	_ferir_heroi(d, true, true)

func _renascer() -> void:
	var st := E.stats()
	E.s["fome"] = maxf(fome(), 60.0)
	E.s.hp = st.hp
	E.s.mp = st.mp
	# perde um pouco da experiência do nível
	E.s.xp = max(0.0, float(E.s.xp) - D.xp_proximo(E.s.nivel) * 0.05)
	heroi.reviver()
	if lugar == "masmorra" and arena_on:
		_arena_fim()
	ir_para("livre", 0)

# poderes dos elites quando acertam ela
func _afixo_acertou(m: Monstro, dano: float) -> void:
	match m.afixo:
		"vampiro":
			m.hp = minf(m.hp_max, m.hp + dano * 0.4)
			_numero(m.position + Vector3(0, m.altura_cabeca(), 0), "+%d" % int(dano * 0.4), Color(0.9, 0.2, 0.3), 0.9)
		"gelido":
			buffs["lenta"] = agora() + 2.5
			_numero(heroi.position + Vector3(0, 2.3, 0), "Congelada!", Color(0.6, 0.85, 1.0), 0.9)
			_particulas(heroi.position + Vector3(0, 1.0, 0), Color(0.7, 0.9, 1.0), 10, 2.0, 0.5, 0.1, 0.0, 60.0)

# elite explosivo: ao morrer, marca o chão e explode
func _explosao_elite(c: Vector3) -> void:
	if lugar == "vila":
		return
	_impacto(c, Color(1.0, 0.5, 0.15), 3.2)
	_tremer(0.2)
	som("explosao", 0.9)
	if Vector2(heroi.position.x - c.x, heroi.position.z - c.z).length() < 3.2:
		_ferir_heroi(E.stats().hp * 0.15)

# voz dos bichos (rubberduck "80 CC0 creature SFX #2", OpenGameArt): bicho grande mais grave, inseto chia;
# humano (bandido) não usa voz de bicho
const INSETOS := ["aranha", "vespa", "escorpiao", "besouro", "formiga"]
func _voz(m: Monstro, tipo: String, chance := 1.0) -> void:
	if randf() > chance or m.position.distance_to(heroi.position) > 28.0:
		return
	if D.MODELO_MONSTRO.get(m.modelo, {}).has("humano"):
		return
	var agora_v := agora()
	if agora_v < float(m.get_meta("voz_ate", 0.0)) and tipo != "morre":
		return
	m.set_meta("voz_ate", agora_v + 0.9)
	var tom: float = clampf(1.55 - m.alt_m * 0.28, 0.55, 1.35) * randf_range(0.93, 1.07)
	var inseto := false
	for k in INSETOS:
		if String(m.modelo).begins_with(k):
			inseto = true
	if inseto:
		som("mon_inseto%d" % (1 + randi() % 3), tom * (0.8 if tipo == "morre" else 1.0))
	elif tipo == "rugido":
		som("mon_rugido%d" % (1 + randi() % 3), tom)
	elif tipo == "morre":
		som("mon_morre%d" % (1 + randi() % 4), tom)
	else:
		som("mon_dor%d" % (1 + randi() % 4), tom)

func _matou(m: Monstro) -> void:
	if construcao:
		construcao.matou(m)
	var pdv := E.poderes()
	if pdv.has("vida"):
		var cura: float = E.stats().hp * 0.03 * int(pdv.vida)
		E.s.hp = minf(E.stats().hp, E.s.hp + cura)
	# domínio da arma usada
	var arma_m = E.s.equip.get("arma")
	if arma_m is Dictionary:
		var base_m := String(arma_m.base)
		if E.dominio_ganhar(base_m, 10.0 if m.chefe else (3.0 if m.elite else 1.0)):
			var dn := E.dominio_nivel(base_m)
			var extra := ""
			if dn in E.DOMINIO_MARCOS:
				extra = " · " + String(E.DOMINIO_BONUS.get(base_m, ""))
			hud.faixa("DOMÍNIO %d" % dn, "%s: +%d%% de ataque%s" % [D.NOME_BASE[base_m], dn, extra], Color(1.0, 0.7, 0.35))
	# companheiro aprende com cada luta
	if pet and is_instance_valid(pet) and not _pet_dados.is_empty():
		var pid := String(_pet_dados[0])
		var antes := E.pet_nivel(pid)
		E.pet_xp(pid, 10 if m.chefe else (3 if m.elite else 1))
		if E.pet_nivel(pid) > antes:
			E.aviso("%s subiu para o nível %d! Mais forte e maior." % [_pet_dados[2], E.pet_nivel(pid)], Color(0.6, 1.0, 0.6))
			_particulas(pet.position + Vector3(0, 0.6, 0), Color(0.6, 1.0, 0.6), 16, 2.5, 0.6, 0.1, -1.0, 90.0)
			som("nivel", 1.6)
			trocar_pet.call_deferred()
	if m.afixo == "explosivo":
		_aviso_chao(m.position, 3.2, 1.1, Color(1.0, 0.4, 0.1, 0.4))
		_agendar(agora() + 1.1, _explosao_elite.bind(m.position))
	var st := E.stats()
	E.s.abates = int(E.s.abates) + 1
	var nb_antes := E.bestiario_nivel(m.modelo)
	E.s.bestiario[m.modelo] = int(E.s.bestiario.get(m.modelo, 0)) + 1
	var nb := E.bestiario_nivel(m.modelo)
	if nb > nb_antes:
		E.aviso("Bestiário: %s nível %d! +%d%% de dano e XP contra eles" % [D.NOME_MONSTRO.get(m.modelo, m.modelo), nb, int(nb * D.BESTIARIO_BONUS * 100)], Color(0.95, 0.8, 0.45))
		som("nivel", 1.3)
	if alvo == m:
		alvo = null
	# experiência com penalidade para monstro muito mais fraco
	var dif: int = E.s.nivel - m.nv
	var k := 1.0
	if dif > 8:
		k = max(0.1, 1.0 - (dif - 8) * 0.08)
	var xp := D.xp_monstro(m.nv) * k * (3.0 if m.elite else 1.0) * (25.0 if m.chefe else 1.0)
	if lugar == "masmorra":
		xp *= 1.5
	xp *= 1.0 + nb * D.BESTIARIO_BONUS
	if lugar in ["mundo", "livre"] and e_noite():
		xp *= 1.2
	if m.has_meta("sangue"):
		xp *= 2.0
	if float(E.s.get("descansado", 0.0)) > 0.0:
		xp *= 1.1
	if aurora_vis > 0.5:
		xp *= 1.15
	if m.has_meta("espectro"):
		xp *= 1.5
		if randf() < 0.3:
			_saque_mat("essencia", 1)
	if tempo_atual() == "cinzas":
		xp *= 1.25
	if E.bencao_hoje("cacador"):
		xp *= 1.25
	var t_seq := agora()
	abate_seq = abate_seq + 1 if t_seq < abate_seq_ate else 1
	abate_seq_ate = t_seq + ABATE_SEQ_JANELA
	if abate_seq > int(E.s.get("seq_melhor", 0)):
		E.s["seq_melhor"] = abate_seq
	if abate_seq in [10, 25, 50, 100]:
		som("nivel", 1.5)
		E.aviso("Sequência de %d abates!" % abate_seq, Color(1, 0.55, 0.25))
	xp *= 1.0 + mini(abate_seq, 50) / 100.0
	if m.elite and E.bencao_hoje("elites"):
		xp *= 1.5
	var nv_antes := int(E.s.nivel)
	var subiu := E.ganhar_xp(xp)
	_numero(m.position + Vector3(0, m.altura_cabeca() + 0.6, 0), "+%d XP" % int(xp), Color(0.7, 0.55, 1.0), 0.8)
	_orbes(m.position + Vector3(0, m.alt_m * 0.5, 0), 3 + (6 if m.chefe else (3 if m.elite else 0)))
	var ouro := int(D.ouro_monstro(m.nv) * randf_range(0.8, 1.3) * (1.0 + st.ouro / 100.0) * (10.0 if m.chefe else (2.5 if m.elite else 1.0)) * (1.5 if m.has_meta("sangue") else 1.0))
	if E.bencao_hoje("fartura"):
		ouro = int(ouro * 1.5)
	# humano carrega bolsa: o dobro de ouro
	if D.MODELO_MONSTRO.get(m.modelo, {}).has("humano"):
		ouro *= 2
	E.s.ouro = int(E.s.ouro) + ouro
	_moedas_voam(m.position + Vector3(0, m.alt_m * 0.4, 0), clampi(2 + int(log(float(ouro) + 1.0) / log(4.0)), 3, 12 if m.chefe else 7))
	E.s.contas["ouro_monstros"] = int(E.s.contas.get("ouro_monstros", 0)) + ouro
	if subiu:
		som("nivel")
		_onda(heroi.position, 3.5, Color(1, 0.85, 0.3))
		_pilar(heroi.position, Color(1, 0.85, 0.35), 1.4)
		_particulas(heroi.position + Vector3(0, 0.5, 0), Color(1, 0.9, 0.5), 40, 4.0, 1.4, 0.16, 3.0, 25.0)
		E.aviso("Nível %d!  +3 pontos de atributo" % E.s.nivel, Color(1, 0.85, 0.3))
		hud.faixa("NÍVEL %d" % E.s.nivel, "+3 pontos de atributo · vida e mana cheias")
		heroi.expressao("alegria", 2.5)
		dizer(["Estou ficando mais forte!", "Isso! Mais um nível!", "Sinto a força crescer."].pick_random(), true)
		var st2 := E.stats()
		E.s.hp = st2.hp
		E.s.mp = st2.mp
		heroi.vestir(E.s.equip)
		for h in hud.todas_habilidades():
			if int(h.nv) > nv_antes and int(h.nv) <= int(E.s.nivel):
				E.aviso("Nova habilidade: %s! Equipe em Herói > Habilidades" % h.nome, Color(0.6, 0.9, 1.0))
	# saque
	var t_m: int = clampi(D.mundo_do_nivel(m.nv), 0, 5)
	var sorte: float = 1.0 + st.sorte / 100.0
	if randf() < 0.35 * sorte or m.chefe or m.elite:
		_saque_mat("frag_%d" % t_m, 1 + (randi() % 3 if m.chefe else 0) + (2 if m.chefe else 0))
	if randf() < 0.07 * sorte * (2.0 if m.has_meta("sangue") else 1.0) or m.chefe:
		_saque_mat("essencia", 1 + (3 if m.chefe else 0))
	if randf() < 0.04:
		_saque_mat("pocao_vida" if t_m < 2 else "pocao_vida_g", 1)
	if randf() < (0.25 if m.chefe else (0.05 if m.elite else 0.004)) * sorte:
		_saque_mat("mapa_tesouro", 1)
	if m.chefe and randf() < 0.5:
		_saque_mat("runa", 1)
	if m.has_meta("eco"):
		E.s.contas["ecos"] = int(E.s.contas.get("ecos", 0)) + 1
		_saque_mat(E.gema_aleatoria(1 + mini(m.nv / 80, 3)), 1)
		_saque_mat("runa", 1 + m.nv / 100)
		var bases_e := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
		var it_e := E.gerar_equip(bases_e.pick_random(), mini(m.nv, D.NIVEL_MAX), maxi(2, E.sortear_rar(2.5)))
		if E.dar_equip(it_e):
			E.aviso("Pegou: " + E.nome_item(it_e), E.cor_item(it_e), it_e)
			_feixe_saque(m.position, E.cor_item(it_e), int(it_e.rar))
		hud.faixa("ECO VENCIDO", "Gema, Pedra Rúnica e um equipamento", Color(0.7, 0.85, 1.0))
	if m.has_meta("rival"):
		_rival_vencido(m)
	if m.has_meta("lendario"):
		E.s.contas["lendarios"] = int(E.s.contas.get("lendarios", 0)) + 1
		E.s.ouro = int(E.s.ouro) + int(D.ouro_monstro(m.nv) * 80.0 * (1.0 + st.ouro / 100.0))
		_saque_mat("runa", 3)
		_saque_mat(E.gema_aleatoria(3), 1)
		_saque_mat("essencia", 8)
		var bases_l := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
		var it_l := E.gerar_equip(bases_l.pick_random(), mini(m.nv, D.NIVEL_MAX), maxi(4, E.sortear_rar(3.0)))
		if E.dar_equip(it_l):
			E.aviso("Pegou: " + E.nome_item(it_l), E.cor_item(it_l), it_l)
			_feixe_saque(m.position, E.cor_item(it_l), int(it_l.rar))
		hud.faixa("LENDÁRIO DERROTADO!", "Equipamento Lendário, runas e gema", Color(0.85, 0.5, 1.0))
	if m.has_meta("dourado"):
		E.s.contas["dourados"] = int(E.s.contas.get("dourados", 0)) + 1
		var ouro_d := int(D.ouro_monstro(m.nv) * 120.0 * (1.0 + st.ouro / 100.0))
		E.s.ouro = int(E.s.ouro) + ouro_d
		_saque_mat(E.gema_aleatoria(2), 1)
		_saque_mat("essencia", 5)
		var bases_d := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
		var it_d := E.gerar_equip(bases_d.pick_random(), mini(m.nv, D.NIVEL_MAX), maxi(3, E.sortear_rar(2.0)))
		if E.dar_equip(it_d):
			E.aviso("Pegou: " + E.nome_item(it_d), E.cor_item(it_d), it_d)
			_feixe_saque(m.position, E.cor_item(it_d), int(it_d.rar))
		hud.faixa("TESOURO!", "+%d ouro, uma gema e um equipamento raro" % ouro_d, Color(1, 0.85, 0.3))
		_orbes(m.position, 16)
	if m.chefe or (m.elite and randf() < 0.15):
		_saque_mat(E.gema_aleatoria(1 + (randi() % 2 if m.chefe else 0) + (1 if t_m >= 4 and m.chefe else 0)), 1)
	var chance_eq := (0.06 if not m.elite else 0.25) * sorte
	var n_eq := 0
	if m.chefe:
		n_eq = 2 + randi() % 2
	elif randf() < chance_eq:
		n_eq = 1
	for _k in n_eq:
		var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
		var it := E.gerar_equip(bases.pick_random(), m.nv, E.sortear_rar((1.5 if m.chefe else (0.6 if m.elite else 0.0)) + st.sorte / 100.0))
		var filtrou := E.filtrar_saque(it)
		if filtrou != "":
			E.aviso("%s → %s" % [E.nome_item(it), filtrou], Color(0.75, 0.7, 0.6))
			continue
		if E.dar_equip(it):
			E.aviso("Pegou: " + E.nome_item(it), E.cor_item(it), it)
			if int(it.rar) >= 2:
				_feixe_saque(m.position + Vector3(randf_range(-0.8, 0.8), 0, randf_range(-0.8, 0.8)), E.cor_item(it), int(it.rar))
			if int(it.rar) >= 3:
				_onda(m.position, 2.0, E.cor_item(it))
				som("nivel", 1.5)
				heroi.expressao("alegria", 2.0)
				dizer(["Olha só o que caiu!", "Que sorte!", "Isso vai ficar lindo em mim."].pick_random(), true)
	E.missao_evento("matar", tier, 1)
	if m.elite:
		E.missao_evento("elite", tier, 1)
	if m.has_meta("procurado"):
		E.missao_evento("procurado", tier, 1)
		hud.faixa("PROCURADO ABATIDO", "%s · pegue a recompensa no Quadro da vila" % m.nome, Color(1, 0.5, 0.35))
		som("nivel", 1.2)
	if m.chefe and lugar == "mundo":
		E.missao_evento("chefe", tier, 1)
		var primeira_vez := int(E.s.chefes.get(str(tier), 0)) == 0
		E.s.chefes[str(tier)] = int(E.s.chefes.get(str(tier), 0)) + 1
		var rl := E.reliquia_sorte(m.modelo, primeira_vez)
		if not rl.is_empty():
			var rq: Array = rl[0]
			_agendar(agora() + 2.5, hud.faixa.bind("RELÍQUIA: %s" % String(rq[1]).to_upper(), ("Nível %d · " % int(rl[1])) + (String(rq[7]) % str(float(rq[4]) * int(rl[1])).trim_suffix(".0")) + " · Herói > Relíquias", Color(0.85, 0.6, 1.0)))
			_feixe_saque(m.position, Color(0.85, 0.6, 1.0), 4)
		E.aviso("%s derrotado!" % m.nome, Color(1, 0.6, 0.2))
		hud.faixa("%s DERROTADO" % m.nome.to_upper(), "", Color(1, 0.6, 0.25))
		# o último chefe: a história fecha (uma vez só)
		if tier == D.MUNDOS.size() - 1 and not E.s.get("epilogo", false):
			E.s["epilogo"] = true
			E.salvar()
			_agendar(agora() + 4.0, _abrir_epilogo)
	som("moedas", randf_range(0.95, 1.1))

func _abrir_epilogo() -> void:
	if heroi.morto:
		_agendar(agora() + 3.0, _abrir_epilogo)
		return
	som("nivel", 0.8)
	ui.abrir("epilogo")

# baú antigo das ruínas: só abre sem guardião vivo perto; enche de novo em 30 min
# baú que aparece numa sala limpa da masmorra (andar 2+)
func _bau_masmorra(s: Dictionary) -> void:
	var c: Vector2 = (s.rect as Rect2).get_center()
	var p := Vector3(c.x, 0, c.y)
	var no := mapa.por("res://modelos/props/Chest_Wood.gltf", p, randf() * TAU, 1.6)
	_onda(p, 2.0, Color(1, 0.85, 0.3))
	_particulas(p + Vector3(0, 0.6, 0), Color(1, 0.85, 0.3), 20, 2.5, 0.7, 0.12, -2.0, 90.0)
	mapa.estacoes.append({"id": "bau_masmorra", "nome": "Abrir baú", "pos": p, "no": no})
	E.aviso("Um baú de tesouro apareceu na sala!", Color(1, 0.85, 0.35))

func _abrir_bau_masmorra(e: Dictionary) -> void:
	mapa.estacoes.erase(e)
	if e.has("no") and is_instance_valid(e.no):
		var tw := create_tween()
		tw.tween_property(e.no, "scale", Vector3.ONE * 0.01, 0.4)
		tw.tween_callback(e.no.queue_free)
	som("bau")
	_onda(e.pos, 2.5, Color(1, 0.8, 0.3))
	var st := E.stats()
	var nv := _nivel_masmorra()
	var ouro := int(D.ouro_monstro(nv) * randf_range(20.0, 35.0) * (1.0 + st.ouro / 100.0))
	E.s.ouro = int(E.s.ouro) + ouro
	E.aviso("+%d ouro" % ouro, Color(1, 0.85, 0.3))
	_saque_mat("essencia", 2 + andar / 5)
	_saque_mat("frag_%d" % tier, 4 + andar / 3)
	if randf() < 0.35:
		_saque_mat("runa", 1)
	if randf() < 0.3:
		_saque_mat(E.gema_aleatoria(clampi(1 + andar / 8, 1, 4)), 1)
	var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
	var it := E.gerar_equip(bases.pick_random(), mini(nv, D.NIVEL_MAX), maxi(2, E.sortear_rar(1.5 + st.sorte / 100.0)))
	if E.dar_equip(it):
		E.aviso("Pegou: " + E.nome_item(it), E.cor_item(it), it)
		_feixe_saque(e.pos, E.cor_item(it), int(it.rar))

func _abrir_tesouro(e: Dictionary) -> void:
	for n in mapa.ninhos:
		if n.get("guarda", false) and n.pos.distance_to(e.pos) < 10.0:
			for m in n.get("vivos", []):
				if is_instance_valid(m) and m.estado != "morto":
					E.aviso("Derrote os guardiões do baú primeiro!", Color(1, 0.5, 0.4))
					som("erro")
					return
	var agora_s := int(Time.get_unix_time_from_system())
	var pronto: int = int(E.s.tesouros.get(e.chave, 0))
	if agora_s < pronto:
		E.aviso("Baú vazio. Enche de novo em %d min" % ceili((pronto - agora_s) / 60.0), Color(0.8, 0.8, 0.8))
		return
	E.s.tesouros[e.chave] = agora_s + 30 * 60
	E.missao_evento("tesouro", tier, 1)
	som("bau")
	_onda(e.pos, 2.5, Color(1, 0.8, 0.3))
	var st := E.stats()
	var nv := mapa.nivel_em(Vector2(e.pos.x, e.pos.z)) + 2
	var ouro := int(D.ouro_monstro(nv) * randf_range(25.0, 40.0) * (1.0 + st.ouro / 100.0))
	E.s.ouro = int(E.s.ouro) + ouro
	E.aviso("+%d ouro" % ouro, Color(1, 0.85, 0.3))
	_saque_mat("frag_%d" % tier, 3 + randi() % 4)
	_saque_mat("essencia", 1 + randi() % 2)
	if randf() < 0.2:
		_saque_mat("runa", 1)
	if randf() < 0.3:
		_saque_mat("chave_%d" % tier, 1)
	if randf() < 0.25:
		_saque_mat("mapa_tesouro", 1)
	if randf() < 0.6:
		var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
		var it := E.gerar_equip(bases.pick_random(), nv, E.sortear_rar(1.0 + st.sorte / 100.0))
		if E.dar_equip(it):
			E.aviso("Pegou: " + E.nome_item(it), E.cor_item(it), it)
	E.salvar()

func _saque_mat(id: String, q: int) -> void:
	if E.dar_item(id, q):
		E.aviso("+%d %s" % [q, D.ITENS[id].nome], D.ITENS[id].cor, {"id": id, "q": q})

# ================= monstros =================
# ponto seco mais perto (monstro chamado/nascido perto do rio não brota dentro da água funda)
func _seco(p: Vector3, raio := 0.8) -> Vector3:
	for r in [1.5, 3.0, 4.5, 6.0, 8.0, 11.0]:
		for k in 8:
			var a := TAU * k / 8.0
			var q: Vector3 = mapa.limitar(p + Vector3(cos(a), 0, sin(a)) * r, raio)
			if not mapa.funda(q):
				return q
	return p

func _criar_monstro(mod: String, nv: int, pos: Vector3, eh_chefe := false, eh_elite := false) -> Monstro:
	var m := Monstro.new()
	m.montar(mod, nv, eh_chefe, eh_elite)
	if lugar == "masmorra" and mod_masmorra != "":
		match mod_masmorra:
			"furia": m.atk *= 1.3
			"pedra":
				m.hp_max *= 1.5
				m.hp = m.hp_max
			"pressa": m.vel *= 1.3
	add_child(m)
	if mapa.funda(pos) and not m.voa:
		pos = _seco(pos, m.raio)
	m.position = Vector3(pos.x, mapa.chao(pos), pos.z)
	m.casa = m.position
	m.rotation.y = randf() * TAU
	monstros.append(m)
	if eh_elite:
		_aura_afixo(m)
	return m

func _ninhos(t: float) -> void:
	var hp := heroi.position
	for n in mapa.ninhos:
		var d: float = Vector2(hp.x, hp.z).distance_to(Vector2(n.pos.x, n.pos.z))
		if not n.ativo and d < ATIVA_NINHO:
			n.ativo = true
			for k in n.qtd:
				_nascer_no_ninho(n)
		elif n.ativo and d > DESATIVA_NINHO:
			n.ativo = false
			for m in n.vivos:
				if is_instance_valid(m):
					monstros.erase(m)
					m.queue_free()
			n.vivos = []
		elif n.ativo:
			# repõe quem morreu
			var vivos := 0
			for m in n.vivos:
				if is_instance_valid(m) and m.vivo():
					vivos += 1
			if vivos < n.qtd and t > n.volta and d > 18.0:
				n.volta = t + (180.0 if n.get("chefe", false) else 14.0)
				_nascer_no_ninho(n)
				_surgir(n.vivos[-1])
	for r in mapa.recursos:
		if not r.vivo and t > r.volta:
			r.vivo = true
			r.hp = 3
			r.no.visible = true

# espectro: à noite alguns monstros nascem fantasmagóricos (rápidos, rendem mais e soltam essência)
var _mat_espectro: StandardMaterial3D
func _marcar_espectro(m: Monstro) -> void:
	m.set_meta("espectro", true)
	m.vel *= 1.25
	m.nome = "Espectro de " + m.nome
	if _mat_espectro == null:
		_mat_espectro = StandardMaterial3D.new()
		_mat_espectro.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_mat_espectro.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_mat_espectro.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		_mat_espectro.albedo_color = Color(0.35, 0.75, 1.0, 0.45)
	for mi in m.mats_pisca:
		if is_instance_valid(mi) and (mi as GeometryInstance3D).material_overlay == null:
			(mi as GeometryInstance3D).material_overlay = _mat_espectro
			(mi as GeometryInstance3D).transparency = 0.35

var _mat_sangue: StandardMaterial3D
func _marcar_sangue(m: Monstro) -> void:
	m.set_meta("sangue", true)
	m.atk *= 1.25
	m.hp_max *= 1.3
	m.hp = m.hp_max
	# brilho vermelho por cima da pele (sem luz extra: leve no celular)
	if _mat_sangue == null:
		_mat_sangue = StandardMaterial3D.new()
		_mat_sangue.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_mat_sangue.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_mat_sangue.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		_mat_sangue.albedo_color = Color(1.0, 0.12, 0.08, 0.22)
	for mi in m.mats_pisca:
		if is_instance_valid(mi) and (mi as GeometryInstance3D).material_overlay == null:
			(mi as GeometryInstance3D).material_overlay = _mat_sangue

func _nascer_no_ninho(n: Dictionary) -> void:
	var a := randf() * TAU
	var p: Vector3 = n.pos + Vector3(cos(a), 0, sin(a)) * randf_range(0.0, n.raio * 0.7)
	p = mapa.limitar(p, 0.8)
	if n.get("caverna", false): # guardião: no chão do salão (o chão de cima é o topo do morro)
		p = n.pos
		p.y = mapa.chao(n.pos)
	var eh_chefe: bool = n.get("chefe", false)
	var mods: String = n.modelo
	var elite := not eh_chefe and randf() < (0.45 if n.get("guarda", false) else (0.12 if E.bencao_hoje("elites") else 0.06))
	var nv: int = n.nv + randi_range(-1, 1)
	var m := _criar_monstro(mods, clampi(nv, 1, D.NIVEL_MAX), p, eh_chefe, elite)
	m.ninho = n
	if n.get("caverna", false):
		m.nome = "Guardiã da Caverna"
	if lua_sangue and not eh_chefe:
		_marcar_sangue(m)
	elif lugar in ["mundo", "livre"] and e_noite() and not eh_chefe and not elite and randf() < 0.12:
		_marcar_espectro(m)
	n.vivos.append(m)

# monstro que volta ao ninho brota do chão numa nuvem de poeira (não aparece do nada)
func _surgir(m: Monstro) -> void:
	if not is_instance_valid(m):
		return
	m.scale = Vector3.ONE * 0.05
	var tw: Tween = m.create_tween()
	tw.tween_property(m, "scale", Vector3.ONE, 0.5).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	if E.graficos() == 0 or cam.is_position_behind(m.position) or m.position.distance_to(heroi.position) > 40.0:
		return
	var r: float = clampf(m.alt_m * 0.6, 0.6, 2.0)
	var pz := _fx_part("smoke_04", Color(0.5, 0.45, 0.38, 0.6), 8, 0.9, r, r * 1.2, Vector3(0, 0.4, 0), 80.0, false)
	pz.position = m.position + Vector3(0, 0.2, 0)
	add_child(pz)
	pz.emitting = true
	efeitos.append({"no": pz, "vida": 1.2, "tipo": "fixo"})

# elite: o poder aparece no corpo (vento no veloz, gotas no vampiro, brasas no explosivo, gelo no gélido, brilho de metal no blindado)
const AURA_AFIXO := {
	"veloz": ["trace_02", Color(0.3, 1.0, 0.55, 0.7), Vector3(0, 0.2, 0), 1.4],
	"vampiro": ["circle_05", Color(0.75, 0.0, 0.05, 0.9), Vector3(0, -2.5, 0), 0.55],
	"explosivo": ["flame_01", Color(1.0, 0.4, 0.05, 0.9), Vector3(0, 1.2, 0), 0.9],
	"gelido": ["star_06", Color(0.35, 0.7, 1.0, 0.9), Vector3(0, -0.4, 0), 0.8],
	"blindado": ["spark_01", Color(1.0, 0.8, 0.3, 0.9), Vector3.ZERO, 0.8],
}
func _aura_afixo(m: Monstro) -> void:
	if not AURA_AFIXO.has(m.afixo):
		return
	var cfg: Array = AURA_AFIXO[m.afixo]
	var pt := _fx_part(String(cfg[0]), cfg[1], [8, 12, 18][E.graficos()], 1.1, float(cfg[3]) * clampf(m.escala, 0.7, 1.8), 0.5, cfg[2], 180.0, false)
	pt.one_shot = false
	pt.explosiveness = 0.0
	pt.local_coords = false
	pt.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	pt.emission_sphere_radius = maxf(0.4, m.alt_m * 0.35)
	var mt: StandardMaterial3D = (pt.mesh as QuadMesh).material
	mt.vertex_color_use_as_albedo = false
	mt.albedo_color = cfg[1]
	pt.position = Vector3(0, m.alt_m * 0.5, 0)
	m.add_child(pt)
	pt.emitting = true

# monstros não se amontoam um dentro do outro nem dentro dela: cada par perto demais se afasta um pouco
func _separar_monstros(dt: float) -> void:
	var hp := heroi.position
	var perto: Array = []
	for m in monstros:
		if is_instance_valid(m) and m.vivo() and not m.longe and not m.voa and m.visible:
			if Vector2(m.position.x - hp.x, m.position.z - hp.z).length_squared() < 900.0:
				perto.append(m)
	# companheiro e mercenário entram na roda (não andam dentro dela nem dos monstros)
	for c in [pet, merc]:
		if c != null and is_instance_valid(c) and c.vivo() and c.visible and not c.voa and not perto.has(c):
			perto.append(c)
	var k := minf(1.0, dt * 8.0)
	for a_i in perto.size():
		var a: Monstro = perto[a_i]
		var empurra := Vector2.ZERO
		for b_i in perto.size():
			if b_i == a_i:
				continue
			var b: Monstro = perto[b_i]
			var d := Vector2(a.position.x - b.position.x, a.position.z - b.position.z)
			var minimo: float = (a.raio + b.raio) * 0.8
			var dl := d.length()
			if dl < minimo:
				var dir := d / dl if dl > 0.01 else Vector2(cos(a_i * 2.4), sin(a_i * 2.4))
				# o grande empurra o pequeno mais do que é empurrado
				empurra += dir * (minimo - dl) * (b.raio / (a.raio + b.raio))
		# e não entra nela (o chefe grande pode encostar mais)
		if not heroi.morto:
			var dh := Vector2(a.position.x - hp.x, a.position.z - hp.z)
			var min_h: float = a.raio * 0.8 + 0.3
			var dhl := dh.length()
			if dhl < min_h and dhl > 0.01:
				empurra += dh / dhl * (min_h - dhl)
		if empurra != Vector2.ZERO:
			var nova: Vector3 = mapa.limitar(a.position + Vector3(empurra.x, 0, empurra.y) * k, a.raio * 0.8)
			a.position.x = nova.x
			a.position.z = nova.z

func _ia(dt: float, t: float) -> void:
	var hp := heroi.position
	var i := 0
	while i < monstros.size():
		var m: Monstro = monstros[i]
		if not is_instance_valid(m):
			monstros.remove_at(i)
			continue
		if not m.vivo():
			if t - m.morto_em > 2.2:
				if not m.has_meta("sumindo"):
					# o corpo vira fumaça de alma subindo antes de sumir
					m.set_meta("sumindo", true)
					for c in m.get_children():
						if c is CPUParticles3D:
							c.emitting = false
					if m.visible and m.morto_em > t - 3.0:
						var alt_s: float = m.altura_cabeca() * 0.5
						_particulas(m.position + Vector3(0, alt_s * 0.5, 0), Color(0.75, 0.6, 1.0, 0.7), 12 if E.graficos() == 0 else 22, 1.0, 1.2, 0.24 * clampf(alt_s, 0.7, 2.5), 1.2, 45.0)
				# o corpo afunda devagar no chão (antes encolhia, parecia brinquedo)
				var k: float = clampf(1.0 - (t - m.morto_em - 2.2) * 1.1, 0.0, 1.0)
				if not m.has_meta("y_morto"):
					m.set_meta("y_morto", m.position.y)
				m.position.y = float(m.get_meta("y_morto")) - (1.0 - k) * clampf(m.altura_cabeca(), 0.6, 4.0) * 0.9
				m.scale = Vector3.ONE * lerpf(0.55, 1.0, k)
				if k <= 0.0:
					if m.ninho.has("vivos"):
						m.ninho.vivos.erase(m)
					monstros.remove_at(i)
					m.queue_free()
					continue
			i += 1
			continue
		var d := Vector2(m.position.x, m.position.z).distance_to(Vector2(hp.x, hp.z))
		# longe da câmera: some e para a animação (economiza no celular)
		var longe: bool = d > 58.0 and not m.chefe
		if longe != m.longe:
			m.longe = longe
			m.visible = not longe
			if m.anim:
				m.anim.active = not longe
		var parado := t < m.atordoado_ate
		if m.has_meta("dourado"):
			_ia_dourado(m, t, d, dt, hp, parado)
			i += 1
			continue
		# cerco: se a Yukmei não está perto, vai atrás do cristal da fonte
		if m.has_meta("cerco") and not parado and m.golpe_em <= 0.0 and (d > 8.0 or heroi.morto):
			_ia_cerco(m, t, dt)
			i += 1
			continue
		var aggro := AGGRO * (1.8 if m.chefe else 1.0) * (1.5 if lugar == "masmorra" else 1.0)
		if heroi.morto:
			m.estado = "voltar"
		match m.estado:
			"vagar":
				if d < aggro:
					m.estado = "perseguir"
					# chefe e elite grande rugem ao ver a Yukmei
					if (m.chefe or m.elite) and m.nomes.has("rugir") and not m.get_meta("rugiu", false):
						m.set_meta("rugiu", true)
						_virar_monstro(m, hp, 1.0)
						m.tocar_golpe("rugir", 0.9)
						_voz(m, "rugido")
						m.atordoado_ate = t + 1.8
						m.tempo_ataque = t + 2.0
						_agendar(t + 0.9, func():
							if is_instance_valid(m) and m.vivo():
								_onda(m.position, 6.0, Color(1, 0.4, 0.2))
								_tremer(0.22))
				elif t > m.proximo_vagar:
					m.proximo_vagar = t + randf_range(3.0, 7.0)
					var a := randf() * TAU
					m.alvo_pos = m.casa + Vector3(cos(a), 0, sin(a)) * randf_range(1.0, 5.0)
				_andar_monstro(m, m.alvo_pos, m.vel * 0.35, dt, "andar", 0.4)
			"voltar":
				m.hp = min(m.hp_max, m.hp + m.hp_max * 0.2 * dt)
				if _andar_monstro(m, m.casa, m.vel * 1.2, dt, "correr", 1.0):
					m.estado = "vagar"
			"perseguir", "atacar":
				var longe_casa := Vector2(m.position.x, m.position.z).distance_to(Vector2(m.casa.x, m.casa.z))
				if (longe_casa > 30.0 or d > aggro * 2.5) and lugar != "masmorra" and not m.chefe:
					m.estado = "voltar"
				elif m.golpe_em > 0.0:
					# golpe armado: acerta na hora marcada
					if t >= m.golpe_em:
						m.golpe_em = -1.0
						var alc: float = m.alcance + 0.9
						if m.get_meta("area", false):
							alc = 4.2 if m.chefe else 3.0
							_onda(m.position, alc, Color(1, 0.25, 0.15))
							_impacto(m.position + Vector3(sin(m.rotation.y), 0, cos(m.rotation.y)) * 1.2, Color(1, 0.35, 0.2), alc * 0.8)
							_tremer(0.18 if m.chefe else 0.1)
							som("esp_pisao", 0.8)
						if d < alc:
							var dano := D.dano(m.atk, E.stats().def, m.nv) * randf_range(0.9, 1.1) * (1.5 if m.get_meta("area", false) else 1.0)
							_ferir_heroi(dano)
							_afixo_acertou(m, dano)
				elif parado:
					pass
				elif m.chefe and t >= m.tempo_ataque and d < 16.0 and _especial_chefe(m, t, d):
					pass
				elif not m.distancia.is_empty():
					_ia_atirador(m, t, d, dt, hp)
				elif d > m.alcance + 0.3:
					_andar_monstro(m, hp, m.vel, dt, "correr", 1.1)
				else:
					_virar_monstro(m, hp, dt)
					m.tocar("idle")
					if t >= m.tempo_ataque:
						var arm := 0.55 if not m.alt_m > 2.2 else 0.75
						m.set_meta("area", false)
						var chave := "atacar"
						if (m.chefe or m.elite) and randi() % 3 == 0:
							arm = 1.1
							m.set_meta("area", true)
							_aviso_chao(m.position, 4.2 if m.chefe else 3.0, arm)
							if m.nomes.has("atacar2"):
								chave = "atacar2"
						m.golpe_em = t + arm
						m.tempo_ataque = t + (2.2 if m.chefe else (1.7 if m.afixo != "veloz" else 1.15)) * (1.4 if t < m.lento_ate else 1.0)
						if m.golpes_t.is_empty():
							m.tocar_uma(chave, 1.0)
						else:
							m.tocar_golpe(chave, arm)
						m.avisar(arm)
		i += 1
	# empurra uns dos outros
	for a in monstros.size():
		var ma: Monstro = monstros[a]
		if not ma.vivo():
			continue
		for b in range(a + 1, monstros.size()):
			var mb: Monstro = monstros[b]
			if not mb.vivo():
				continue
			var dd := Vector2(ma.position.x - mb.position.x, ma.position.z - mb.position.z)
			var rr: float = ma.raio + mb.raio
			if dd.length_squared() < rr * rr and dd.length_squared() > 0.0001:
				var empurra := dd.normalized() * (rr - dd.length()) * 0.5
				ma.position += Vector3(empurra.x, 0, empurra.y)
				mb.position -= Vector3(empurra.x, 0, empurra.y)

func _virar_monstro(m: Monstro, p: Vector3, dt: float) -> void:
	var d := p - m.position
	if d.length() > 0.05:
		m.rotation.y = lerp_angle(m.rotation.y, atan2(d.x, d.z), min(1.0, dt * 8.0))

# bicho grande faz o chão tremer: baque a cada passo, chefe sacode a tela de perto
func _passo_pesado(m: Monstro, andou: float) -> void:
	if m.voa or m.alt_m < 2.3 or m.longe:
		return
	var acum: float = float(m.get_meta("passo_d", 0.0)) + andou
	var passo: float = clampf(m.alt_m * 0.6, 1.4, 4.0)
	if acum < passo:
		m.set_meta("passo_d", acum)
		return
	m.set_meta("passo_d", 0.0)
	var dist := m.position.distance_to(heroi.position)
	if dist > 26.0:
		return
	if E.s.get("sons_on", true) and sons.has("pouso_forte"):
		var sp := AudioStreamPlayer3D.new()
		sp.stream = (sons["pouso_forte"] as AudioStreamPlayer).stream
		sp.unit_size = 4.0 + m.alt_m
		sp.max_distance = 30.0
		sp.pitch_scale = clampf(0.75 - m.alt_m * 0.05, 0.42, 0.7) * randf_range(0.93, 1.07)
		sp.volume_db = -9.0 + minf(m.alt_m, 6.0)
		add_child(sp)
		sp.global_position = m.position
		sp.play()
		sp.finished.connect(sp.queue_free)
	if (m.chefe or m.alt_m > 4.0) and dist < 12.0:
		_tremer(0.12 * (1.0 - dist / 12.0) * clampf(m.alt_m / 4.0, 0.6, 1.5))

# anda até p; devolve true quando chegou
func _andar_monstro(m: Monstro, p: Vector3, vel: float, dt: float, anim_n: String, anim_v: float) -> bool:
	var d := Vector3(p.x - m.position.x, 0, p.z - m.position.z)
	if d.length() < 0.5:
		m.tocar("idle")
		return true
	var vel_ef := vel * (0.5 if agora() < m.lento_ate else 1.0)
	var passo_m: Vector3 = d.normalized() * vel_ef * dt
	if mapa.funda(m.position + passo_m) and not mapa.funda(m.position):
		passo_m = Vector3.ZERO
	var nova := mapa.limitar(m.position + passo_m, m.raio * 0.8)
	nova.y = lerp(m.position.y, mapa.chao(nova), min(1.0, dt * 10.0))
	m.position = nova
	if m.deitado and not m.longe:
		var fw_m := Vector3(sin(m.rotation.y), 0, cos(m.rotation.y))
		var meio := clampf(m.raio * 1.1, 0.4, 2.5)
		m.rampa(atan2(mapa.chao(nova + fw_m * meio) - mapa.chao(nova - fw_m * meio), meio * 2.0), dt)
	_passo_pesado(m, passo_m.length())
	_virar_monstro(m, p, dt)
	m.tocar(anim_n, 0.2, m.ritmo_passo(anim_n, vel_ef, anim_v) if not m.voa else anim_v)
	return false

# ================= masmorra =================
func _masmorra(t: float) -> void:
	var p := Vector2(heroi.position.x, heroi.position.z)
	for s_i in mapa.salas.size():
		var s: Dictionary = mapa.salas[s_i]
		if s.limpa:
			continue
		var r: Rect2 = s.rect
		if not r.grow(-1.0).has_point(p):
			continue
		if not s.get("ativa", false):
			s.ativa = true
			s.restam = s.ondas
			sala_atual = s_i
			_onda_masmorra(s)
		break
	# sala ativa: quando todos morrem, próxima onda ou limpa
	for s in mapa.salas:
		if s.get("ativa", false) and not s.limpa:
			_armadilhas(s, t)
			var vivos := 0
			for m in s.get("bichos", []):
				if is_instance_valid(m) and m.vivo():
					vivos += 1
			if vivos == 0 and t > s.get("espera", 0.0):
				if s.restam > 0:
					_onda_masmorra(s)
				else:
					s.limpa = true
					mapa.abrir_porta(s)
					if s.chefe:
						_vitoria_masmorra()
					else:
						E.aviso("Sala limpa! A porta abriu.", Color(0.7, 1.0, 0.6))
						som("bau")
						# às vezes a sala deixa um baú de tesouro
						if andar >= 2 and randf() < 0.3:
							_bau_masmorra(s)

# armadilhas de espinhos (do andar 2 em diante): o chão marca de vermelho e um segundo depois os espinhos sobem.
# Pegam ela e também os monstros.
func _armadilhas(s: Dictionary, t: float) -> void:
	if andar < 2 or heroi.morto:
		return
	if t < float(s.get("armadilha_em", 0.0)):
		return
	var primeira := not s.has("armadilha_em")
	s.armadilha_em = t + randf_range(3.0, 4.5) - mini(andar, 20) * 0.06
	if primeira:
		s.armadilha_em = t + 2.5
		if not _armadilha_avisou:
			_armadilha_avisou = true
			E.aviso("Cuidado: o chão vermelho solta espinhos!", Color(1, 0.5, 0.4))
		return
	var r: Rect2 = s.rect
	var n := 2 + mini(andar / 4, 3)
	for k in n:
		var c := Vector3(randf_range(r.position.x + 2, r.end.x - 2), 0, randf_range(r.position.y + 2, r.end.y - 2))
		if k == 0:
			# uma sempre perto dela, para obrigar a se mexer
			c = heroi.position + Vector3(randf_range(-1.5, 1.5), 0, randf_range(-1.5, 1.5))
		c.y = mapa.chao(c)
		_aviso_chao(c, 1.8, 1.0)
		_agendar(t + 1.0, _espinho_sobe.bind(c, k == 0))

var _armadilha_avisou := false
func _espinho_sobe(c: Vector3, nela := false) -> void:
	if lugar != "masmorra":
		return
	_espinhos(c, 1.6, Color(0.8, 0.75, 0.7))
	som("esp_pisao", randf_range(0.9, 1.1))
	if Vector2(heroi.position.x - c.x, heroi.position.z - c.z).length() < 1.8:
		_ferir_heroi(E.stats().hp * 0.09)
	elif nela:
		E.s.contas["armadilhas"] = int(E.s.contas.get("armadilhas", 0)) + 1
	for m in monstros:
		if m.vivo() and not m.chefe and Vector2(m.position.x - c.x, m.position.z - c.z).length() < 1.8 + m.raio:
			_bater(m, E.stats().atk * 1.2)

func _nivel_masmorra() -> int:
	return D.nivel_masmorra(tier, andar)

func _onda_masmorra(s: Dictionary) -> void:
	s.restam -= 1
	s.espera = agora() + 1.5
	var r: Rect2 = s.rect
	var lista: Array = D.MUNDOS[tier].monstros
	var nv := _nivel_masmorra()
	s.bichos = []
	if s.chefe:
		var b := _criar_monstro(D.MUNDOS[tier].chefe, nv + 3, Vector3(r.get_center().x, 0, r.get_center().y - 3.0), true)
		b.nome = "Guardião: " + D.MUNDOS[tier].nome_chefe
		b.estado = "perseguir"
		s.bichos.append(b)
		chefe_masmorra = b
		E.aviso("O guardião da masmorra acordou!", Color(1, 0.4, 0.3))
		for k in 2:
			var q := Vector3(r.get_center().x + (k * 2 - 1) * 5.0, 0, r.get_center().y)
			var mm := _criar_monstro(lista.pick_random(), nv, q, false, true)
			mm.estado = "perseguir"
			s.bichos.append(mm)
		return
	var n := mini(4 + andar / 3, 9) + (3 if mod_masmorra == "horda" else 0)
	for k in n:
		var q := Vector3(randf_range(r.position.x + 3, r.end.x - 3), 0, randf_range(r.position.y + 3, r.end.y - 3))
		var mm := _criar_monstro(lista.pick_random(), nv + randi_range(-1, 1), q, false, randf() < 0.12 + mini(andar, 40) * 0.01)
		mm.estado = "perseguir"
		s.bichos.append(mm)
		_onda(mm.position, 1.2, Color(0.8, 0.3, 1.0))

func _vitoria_masmorra() -> void:
	var nv := _nivel_masmorra()
	var key := str(tier)
	E.missao_evento("masmorra", tier, 1, andar)
	var melhor: int = int(E.s.masmorras.get(key, 0))
	if andar > melhor:
		E.s.masmorras[key] = andar
	var tempo := agora() - masmorra_inicio
	var bonus_m := (1.4 if mod_masmorra != "" else 1.0) * (1.3 if E.bencao_hoje("masmorra") else 1.0)
	var xp := D.xp_monstro(nv) * (30.0 + andar * 4.0) * bonus_m
	E.ganhar_xp(xp)
	var ouro := int(D.ouro_monstro(nv) * (25 + andar * 5) * bonus_m)
	E.s.ouro = int(E.s.ouro) + ouro
	var premios := []
	for k in mini(2 + andar / 4, 8) + (1 if mod_masmorra != "" else 0):
		var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
		var it := E.gerar_equip(bases.pick_random(), mini(nv, D.NIVEL_MAX), E.sortear_rar(1.0 + mini(andar, 30) * 0.25 + E.stats().sorte / 100.0))
		if nv > D.NIVEL_MAX and randf() < 0.5:
			it.up = mini(int(it.get("up", 0)) + (nv - D.NIVEL_MAX) / 30, 20)
		if E.dar_equip(it):
			premios.append(it)
	E.dar_item("essencia", 3 + mini(andar, 40))
	E.dar_item("frag_%d" % tier, 6 + mini(andar, 40) * 2)
	if andar >= 3 or randf() < 0.3:
		E.dar_item("runa", 1 + mini(andar, 60) / 5)
	E.dar_item(E.gema_aleatoria(clampi(1 + andar / 5, 1, 4)), 1)
	som("nivel")
	_onda(heroi.position, 5.0, Color(1, 0.85, 0.3))
	E.salvar()
	ui.abrir("vitoria", {"tempo": tempo, "xp": xp, "ouro": ouro, "premios": premios, "andar": andar})

# ---------- cortina de viagem: tela escura com o destino e uma dica enquanto o lugar é montado ----------
var _cortina: CanvasLayer
var _cortina_fundo: ColorRect
var _cortina_txt: Label
var _cortina_dica: Label
const DICAS_VIAGEM := ["Segure o botão Atacar para continuar o combo sem soltar.", "Monstros elite (nome dourado) dão o triplo de experiência.",
	"A sequência de abates dá até +50% de experiência: não pare de lutar!", "Peças do mesmo mundo formam conjunto: 3, 5 e 7 peças dão bônus.",
	"Relíquias dos chefes ficam em Herói > Relíquias.", "O Cerco da Vila volta a cada 4 horas: toque o sino no Quadro de Caçadas.",
	"A horta e as expedições correm até com o jogo fechado.", "Cada dia da semana tem uma bênção diferente: veja na vila.",
	"Desmontar peças dá essência e fragmentos para aprimorar.", "O Desafio dos Chefes renova todo dia no Portal dos Mundos.",
	"Talentos: 1 ponto a cada 5 níveis, em Herói > Talentos.", "Cozinhe pratos na Alquimia: dão bônus por vários minutos."]

func _montar_cortina() -> void:
	_cortina = CanvasLayer.new()
	_cortina.layer = 50
	add_child(_cortina)
	_cortina_fundo = ColorRect.new()
	_cortina_fundo.color = Color(0.04, 0.03, 0.03, 1.0)
	_cortina_fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	_cortina_fundo.mouse_filter = Control.MOUSE_FILTER_STOP
	_cortina.add_child(_cortina_fundo)
	_cortina_fundo.theme = ui.theme
	_cortina_txt = Label.new()
	_cortina_txt.set_anchors_preset(Control.PRESET_FULL_RECT)
	_cortina_txt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_cortina_txt.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_cortina_txt.add_theme_font_size_override("font_size", 44)
	_cortina_txt.add_theme_color_override("font_color", Color(1, 0.88, 0.6))
	_cortina_fundo.add_child(_cortina_txt)
	_cortina_dica = Label.new()
	_cortina_dica.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	_cortina_dica.offset_top = -90
	_cortina_dica.offset_bottom = -40
	_cortina_dica.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_cortina_dica.add_theme_font_size_override("font_size", 20)
	_cortina_dica.add_theme_color_override("font_color", Color(0.8, 0.75, 0.68))
	_cortina_fundo.add_child(_cortina_dica)

# mostra a cortina, espera ela aparecer na tela, roda fn (que monta o lugar) e some devagar
func com_cortina(texto: String, fn: Callable) -> void:
	if _cortina == null:
		_montar_cortina()
	_cortina.visible = true
	_cortina_fundo.modulate.a = 1.0
	_cortina_txt.text = texto
	_cortina_dica.text = "Dica: " + DICAS_VIAGEM.pick_random()
	await get_tree().process_frame
	await get_tree().process_frame
	fn.call()
	await get_tree().process_frame
	var tw := create_tween()
	tw.tween_property(_cortina_fundo, "modulate:a", 0.0, 0.4)
	tw.tween_callback(func(): _cortina.visible = false)

# Terras Livres (André 2026-12-16): ilha onde a Yukmei cava e constrói. Desde a segunda conversa do dia ("queria que
# tudo continuasse igual como era o jogo e só adicionasse recursos") é um lugar do jogo, como a vila e os mundos:
# mesmos controles, skills, Rolar, luta e monstros, e a barra de 10 espaços por cima (mundo_livre/construcao.gd).
# Lá dentro, o botão Construir abre a escolha das peças.
func ir_terras_livres() -> void:
	if lugar == "livre" and construcao:
		if construcao.terra and construcao.terra.modo != "construcao":
			construcao.terra.mudar_modo("construcao")
		construcao.abrir_construir()
		return
	if heroi.montado:
		heroi.desmontar()
	ir_com_cortina("livre", 0)

func ir_com_cortina(l: String, t: int, n := 1) -> void:
	var nome: String = "Vila de Aurora" if l == "vila" else (D.MUNDOS[t].nome if l == "mundo" else ("Terras Livres" if l == "livre" else D.MASMORRAS[t]))
	com_cortina(nome, ir_para.bind(l, t, n))

# ---------- Arena dos Campeões: ondas sem fim no nível dela; a cada 5 ondas um campeão ----------
var _horta_prox := 0.0
var arena_on := false
var arena := {}
const ARENA_NV := 10

func entrar_arena() -> void:
	if int(E.s.nivel) < ARENA_NV:
		E.aviso("A arena abre no nível %d" % ARENA_NV, Color(1, 0.6, 0.4))
		return
	ui.fechar()
	arena_on = true
	mod_masmorra = ""
	ir_para("masmorra", int(E.s.mundos_abertos) - 1, 1)
	if _arena_modo != "chefes":
		hud.faixa("ARENA DOS CAMPEÕES", "Aguente quantas ondas conseguir · recorde: onda %d" % int(E.s.get("arena_melhor", 0)), Color(1, 0.75, 0.35))

# Desafio dos Chefes: os chefes dos mundos abertos, um atrás do outro, no nível dela; uma vez por dia
var _arena_modo := "ondas"
func entrar_desafio_chefes() -> void:
	if int(E.s.nivel) < 30:
		E.aviso("O Desafio dos Chefes abre no nível 30", Color(1, 0.6, 0.4))
		return
	if String(E.s.get("chefes_dia", "")) == Time.get_date_string_from_system():
		E.aviso("Você já enfrentou o desafio hoje. Volte amanhã!", Color(1, 0.6, 0.4))
		return
	E.s["chefes_dia"] = Time.get_date_string_from_system()
	_arena_modo = "chefes"
	entrar_arena()
	_arena_modo = "ondas"
	hud.faixa("DESAFIO DOS CHEFES", "Os chefes de %d mundo(s), um atrás do outro" % int(E.s.mundos_abertos), Color(1, 0.45, 0.3))

func _arena_chefe(t: float) -> void:
	var k: int = int(arena.onda) - 1
	if k >= int(E.s.mundos_abertos):
		# venceu todos
		var nv := int(E.s.nivel)
		var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
		var it := E.gerar_equip(bases.pick_random(), mini(nv, D.NIVEL_MAX), maxi(4, E.sortear_rar(3.0)))
		if E.dar_equip(it):
			E.aviso("Pegou: " + E.nome_item(it), E.cor_item(it), it)
			_feixe_saque(heroi.position, E.cor_item(it), int(it.rar))
		E.dar_item("medalha_arena", 10 + 5 * int(E.s.mundos_abertos))
		E.dar_item("runa", 2 + int(E.s.mundos_abertos))
		E.s.contas["desafios_chefes"] = int(E.s.contas.get("desafios_chefes", 0)) + 1
		hud.faixa("DESAFIO VENCIDO!", "Equipamento Lendário, medalhas e runas", Color(1, 0.8, 0.3))
		som("nivel")
		arena.prox = 1e12
		return
	var b := _criar_monstro(D.MUNDOS[k].chefe, int(E.s.nivel) + 1, Vector3(0, 0, -8), true)
	b.nome = D.MUNDOS[k].nome_chefe
	b.hp_max *= 0.5
	b.hp = b.hp_max
	b.estado = "perseguir"
	arena.bichos = [b]
	E.aviso("Chefe %d de %d: %s" % [k + 1, int(E.s.mundos_abertos), b.nome], Color(1, 0.5, 0.35))

func _arena_nv() -> int:
	return mini(int(E.s.nivel) + int(arena.onda) / 2, D.NIVEL_MAX + 60)

func _arena_tick(t: float) -> void:
	if arena.is_empty() or heroi.morto:
		return
	var vivos := 0
	for m in arena.bichos:
		if is_instance_valid(m) and m.vivo():
			vivos += 1
	if vivos > 0:
		arena.prox = t + 3.0
		return
	if t < float(arena.prox):
		return
	if String(arena.get("modo", "ondas")) == "chefes":
		if int(arena.onda) > 0:
			E.dar_item("medalha_arena", 3)
			E.s.ouro = int(E.s.ouro) + int(D.ouro_monstro(int(E.s.nivel)) * 30.0)
		arena.onda = int(arena.onda) + 1
		_arena_chefe(t)
		return
	# onda vencida: prêmio
	if int(arena.onda) > 0:
		_arena_premio()
	arena.onda = int(arena.onda) + 1
	var onda: int = arena.onda
	var nv := _arena_nv()
	var lista: Array = D.MUNDOS[tier].monstros
	arena.bichos = []
	var campeao := onda % 5 == 0
	var titulo := "Onda %d" % onda
	if campeao:
		titulo = "Onda %d · Campeão!" % onda
		var b := _criar_monstro(D.MUNDOS[tier].chefe, nv + 1, Vector3(0, 0, -8), true)
		b.nome = "Campeão da Arena"
		b.hp_max *= 0.6
		b.hp = b.hp_max
		b.estado = "perseguir"
		arena.bichos.append(b)
	var n := mini(3 + onda / 2, 10) - (2 if campeao else 0)
	for k in n:
		var a := randf() * TAU
		var q := Vector3(cos(a), 0, sin(a)) * randf_range(9.0, 13.0)
		var mm := _criar_monstro(lista.pick_random(), nv + randi_range(-1, 1), q, false, randf() < 0.08 + mini(onda, 40) * 0.01)
		mm.estado = "perseguir"
		arena.bichos.append(mm)
		_onda(mm.position, 1.2, Color(1.0, 0.7, 0.3))
	E.aviso(titulo, Color(1, 0.75, 0.35))
	som("esp_pisao", 0.8)

func _arena_premio() -> void:
	var onda: int = arena.onda
	var nv := _arena_nv()
	var med := 1 + (4 if onda % 5 == 0 else 0) + onda / 10
	var ouro := int(D.ouro_monstro(nv) * (4 + onda))
	E.s.ouro = int(E.s.ouro) + ouro
	E.dar_item("medalha_arena", med)
	if onda % 5 == 0:
		E.dar_item("essencia", 2 + onda / 5)
	arena.medalhas = int(arena.medalhas) + med
	arena.ouro = int(arena.ouro) + ouro
	if onda > int(E.s.get("arena_melhor", 0)):
		E.s["arena_melhor"] = onda
	_numero(heroi.position + Vector3(0, 2.4, 0), "+%d medalha%s" % [med, "s" if med > 1 else ""], Color(1, 0.8, 0.35), 1.2)
	som("moedas")

func _arena_fim() -> void:
	if not arena_on or arena.is_empty():
		return
	var feitas := maxi(0, int(arena.onda) - 1)
	if String(arena.get("modo", "")) == "chefes":
		E.aviso("Desafio dos Chefes: %d chefe%s derrotado%s" % [mini(feitas, int(E.s.mundos_abertos)), "s" if feitas != 1 else "", "s" if feitas != 1 else ""], Color(1, 0.6, 0.4))
		arena = {}
		E.salvar()
		return
	E.aviso("Arena: %d onda%s vencida%s · %d medalhas · %d ouro" % [feitas, "s" if feitas != 1 else "", "s" if feitas != 1 else "", int(arena.medalhas), int(arena.ouro)], Color(1, 0.8, 0.4))
	arena = {}
	E.salvar()

func entrar_masmorra(t: int, n: int) -> void:
	var chave := "chave_%d" % t
	if E.qtd_total(chave) <= 0:
		E.aviso("Precisa de 1 " + D.ITENS[chave].nome, Color(1, 0.4, 0.3))
		som("erro")
		return
	E.gastar({chave: 1})
	ui.fechar()
	arena_on = false
	# do andar 3 em diante o andar pode vir amaldiçoado: mais difícil, prêmio maior
	mod_masmorra = ""
	if n >= 3 and randf() < 0.45:
		mod_masmorra = MODS_MASMORRA.keys().pick_random()
	ir_para("masmorra", t, n)
	E.aviso("%s · Andar %d" % [D.MASMORRAS[t], n], Color(1, 0.7, 0.5))
	if mod_masmorra != "":
		var md: Array = MODS_MASMORRA[mod_masmorra]
		hud.faixa("ANDAR AMALDIÇOADO", "%s: %s · prêmio +40%%" % [md[0], md[1]], Color(0.85, 0.5, 1.0))

# maldições de andar: id -> [nome, efeito]
const MODS_MASMORRA := {
	"furia": ["Furiosos", "monstros com +30% de ataque"],
	"pedra": ["Robustos", "monstros com +50% de vida"],
	"pressa": ["Apressados", "monstros 30% mais rápidos"],
	"horda": ["Hordas", "ondas com mais monstros"],
}
var mod_masmorra := ""

# ================= efeitos =================
func _numero(p: Vector3, txt: String, cor: Color, esc := 1.0) -> void:
	var l := Label3D.new()
	l.text = txt
	l.font = hud.fonte_negrito
	l.font_size = int(54 * esc)
	l.pixel_size = 0.006
	l.outline_size = 12
	l.modulate = cor
	l.outline_modulate = Color(0, 0, 0, 0.85)
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = true
	l.fixed_size = false
	add_child(l)
	l.position = p + Vector3(randf_range(-0.3, 0.3), 0, randf_range(-0.3, 0.3))
	efeitos.append({"no": l, "vida": 0.9, "tipo": "num", "v": Vector3(0, 1.6, 0)})

func _onda(c: Vector3, r: float, cor: Color) -> void:
	# onda de choque: anel de textura (borda esfumada) deitado no chão
	var mi := MeshInstance3D.new()
	var pl := PlaneMesh.new()
	pl.size = Vector2(2.2, 2.2)
	mi.mesh = pl
	# misturado: a onda somada sumia no chão claro de dia
	var m := _mat_fx("light_02", cor, false)
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	mi.position = c + Vector3(0, 0.15, 0)
	mi.rotation.y = randf() * TAU
	mi.scale = Vector3(0.3, 0.3, 0.3)
	efeitos.append({"no": mi, "vida": 0.45, "tipo": "onda", "r": r, "mat": m})

static var _anel: ArrayMesh
static var _corte: ArrayMesh

# disco com borda clara e miolo transparente (onda de choque)
static func _malha_anel() -> ArrayMesh:
	if _anel:
		return _anel
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := 40
	for i in n:
		var a0 := TAU * i / n
		var a1 := TAU * (i + 1) / n
		var raios := [[0.55, 0.0], [0.88, 0.9], [1.0, 0.0]]
		for k in 2:
			var r0: float = raios[k][0]
			var r1: float = raios[k + 1][0]
			var c0 := Color(1, 1, 1, raios[k][1])
			var c1 := Color(1, 1, 1, raios[k + 1][1])
			var p00 := Vector3(cos(a0) * r0, 0, sin(a0) * r0)
			var p01 := Vector3(cos(a1) * r0, 0, sin(a1) * r0)
			var p10 := Vector3(cos(a0) * r1, 0, sin(a0) * r1)
			var p11 := Vector3(cos(a1) * r1, 0, sin(a1) * r1)
			for par in [[p00, c0], [p10, c1], [p11, c1], [p00, c0], [p11, c1], [p01, c0]]:
				st.set_color(par[1])
				st.add_vertex(par[0])
	_anel = st.commit()
	return _anel

# meia-lua do golpe de espada: forte no fio, some nas pontas
static func _malha_corte() -> ArrayMesh:
	if _corte:
		return _corte
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := 24
	var abre := deg_to_rad(150.0)
	for i in n:
		var t0 := float(i) / n
		var t1 := float(i + 1) / n
		var a0 := -abre * 0.5 + abre * t0
		var a1 := -abre * 0.5 + abre * t1
		var f0 := sin(PI * t0)
		var f1 := sin(PI * t1)
		var ri0 := 1.0 - 0.45 * f0
		var ri1 := 1.0 - 0.45 * f1
		var po0 := Vector3(sin(a0), 0, cos(a0))
		var po1 := Vector3(sin(a1), 0, cos(a1))
		var ca0 := Color(1, 1, 1, f0)
		var ca1 := Color(1, 1, 1, f1)
		var ci := Color(1, 1, 1, 0)
		for par in [[po0, ca0], [po0 * ri0, ci], [po1 * ri1, ci], [po0, ca0], [po1 * ri1, ci], [po1, ca1]]:
			st.set_color(par[1])
			st.add_vertex(par[0])
	_corte = st.commit()
	return _corte

func _rastro(cor: Color, giro_z: float, alcance: float) -> void:
	var mi := MeshInstance3D.new()
	mi.mesh = _malha_corte()
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.vertex_color_use_as_albedo = true
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.albedo_color = cor
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	mi.position = heroi.position + Vector3(0, 1.05, 0)
	mi.basis = Basis(Vector3.UP, heroi.rotation.y) * Basis(Vector3(0, 0, 1), giro_z)
	mi.scale = Vector3.ONE * alcance
	# meia-lua de textura (risco de golpe com fios) por cima da malha lisa
	var pl := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(2.1, 2.1)
	pl.mesh = pm
	# mistura normal: o aditivo sumia no chão claro de dia
	var mt := _mat_fx("slash_02", cor.lerp(Color.WHITE, 0.5), false)
	mt.cull_mode = BaseMaterial3D.CULL_DISABLED
	pl.material_override = mt
	pl.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.add_child(pl)
	m.albedo_color.a *= 0.6
	efeitos.append({"no": mi, "vida": 0.22, "tipo": "corte", "mat": m, "giro": 0.0})
	_efeito_fn(pl, 0.22, func(k: float): mt.albedo_color.a = clampf(1.2 - k * 1.2, 0.0, 1.0))

# redemoinho de vento no chão em volta dela (giros): espiral que roda e some
func _giro_chao(cor: Color, r: float, dur: float) -> void:
	var mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(r * 2.2, r * 2.2)
	mi.mesh = pm
	var mt := _mat_fx("twirl_02", Color(cor.lerp(Color.WHITE, 0.4), 0.0), false)
	mt.cull_mode = BaseMaterial3D.CULL_DISABLED
	mi.material_override = mt
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	mi.position = Vector3(heroi.position.x, mapa.chao(heroi.position) + 0.12, heroi.position.z)
	var gira := randf() * TAU
	_efeito_fn(mi, dur, func(k: float):
		mi.position = Vector3(heroi.position.x, mapa.chao(heroi.position) + 0.12, heroi.position.z)
		mi.rotation.y = gira - k * dur * 9.0
		mi.scale = Vector3.ONE * lerpf(0.7, 1.1, k)
		mt.albedo_color.a = 0.85 * minf(k * 6.0, 1.0) * (1.0 - k * k))

func _aviso_chao(c: Vector3, r: float, dur: float, cor := Color(1, 0.15, 0.1, 0.35)) -> void:
	var mi := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	cil.top_radius = r
	cil.bottom_radius = r
	cil.height = 0.05
	cil.radial_segments = 32
	mi.mesh = cil
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = cor
	mi.material_override = m
	add_child(mi)
	mi.position = c + Vector3(0, 0.12, 0)
	efeitos.append({"no": mi, "vida": dur, "tipo": "aviso", "mat": m})

func _raio(c: Vector3) -> void:
	# relâmpago: faixas com textura de raio (cruzadas, viradas para a câmera pela cruz), clarão e faíscas no chão
	var cor := Color(0.7, 0.65, 1.0)
	var raiz := Node3D.new()
	add_child(raiz)
	raiz.position = c
	for k in 3:
		var mi := MeshInstance3D.new()
		var q := QuadMesh.new()
		q.size = Vector2(2.2 if k == 0 else 1.6, 9.0)
		mi.mesh = q
		# tudo misturado: o raio somado sumia de dia; os de fora num azul-violeta forte
		var m := _mat_fx("spark_06", Color(0.95, 0.95, 1.0) if k == 0 else Color(0.5, 0.45, 1.0), false)
		m.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		mi.material_override = m
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.position = Vector3(randf_range(-0.15, 0.15), 4.5, randf_range(-0.15, 0.15))
		mi.scale = Vector3(1.0 if k == 0 else 0.7, 1.0, 1.0) * (1.0 if randf() < 0.5 else -1.0)
		raiz.add_child(mi)
		var atraso := 0.05 * k
		_efeito_fn(mi, 0.4, func(t: float):
			# pisca duas vezes e some
			var vis := t > atraso and (t < 0.3 or (t > 0.45 and t < 0.6))
			m.albedo_color.a = (1.0 - t) if vis else 0.0)
	efeitos.append({"no": raiz, "vida": 0.45, "tipo": "fixo"})
	var cl := _sprite_fx("circle_05", cor, 3.0)
	add_child(cl)
	cl.position = c + Vector3(0, 0.4, 0)
	var mcl: StandardMaterial3D = cl.material_override
	mcl.blend_mode = BaseMaterial3D.BLEND_MODE_MIX
	_efeito_fn(cl, 0.3, func(k: float): mcl.albedo_color.a = 1.0 - k)
	var fa := _fx_part("spark_01", cor, 8 if E.graficos() == 0 else 14, 0.35, 0.7, 5.0, Vector3(0, -8.0, 0), 75.0)
	fa.position = c + Vector3(0, 0.2, 0)
	add_child(fa)
	fa.emitting = true
	efeitos.append({"no": fa, "vida": 0.6, "tipo": "fixo"})
	_onda(c, 2.2, cor)
	_marca_queimado(c, 1.2)
	som("q_raio_%d" % (1 + randi() % 2), randf_range(0.9, 1.1))

func _faisca(p: Vector3) -> void:
	_poeira(p, Color(1, 0.9, 0.6))
	# estrelinha de impacto (textura) no ponto do golpe
	var st := _sprite_fx("star_06", Color(1.0, 0.95, 0.8), 0.9)
	# mistura em vez de somar: no chão claro e de dia a estrela aditiva sumia
	(st.material_override as StandardMaterial3D).blend_mode = BaseMaterial3D.BLEND_MODE_MIX
	add_child(st)
	st.position = p
	st.rotation.z = randf() * TAU
	var ms: StandardMaterial3D = st.material_override
	_efeito_fn(st, 0.16, func(k: float):
		st.scale = Vector3.ONE * (0.6 + k * 0.8)
		ms.albedo_color.a = 1.0 - k)

# golpe crítico: clarão dourado em cruz, faíscas espalhadas, tranco curtinho
var _crit_ult := -10.0
func _estouro_critico(p: Vector3) -> void:
	var fl := _sprite_fx("star_06", Color(1.0, 0.86, 0.42), 2.4)
	# por cima e sem somar (no chão claro o aditivo some)
	var mfx: StandardMaterial3D = fl.material_override
	mfx.blend_mode = BaseMaterial3D.BLEND_MODE_MIX
	mfx.no_depth_test = true
	mfx.render_priority = 10
	add_child(fl)
	fl.position = p
	fl.rotation.z = randf() * TAU
	var mf: StandardMaterial3D = fl.material_override
	_efeito_fn(fl, 0.22, func(k: float):
		fl.scale = Vector3.ONE * (0.5 + k * 0.9)
		mf.albedo_color.a = 1.0 - k * k)
	var fa := _fx_part("spark_04", Color(1.0, 0.75, 0.25, 1.0), 10 if E.graficos() == 0 else 16, 0.35, 0.22, 7.0, Vector3(0, -6.0, 0), 180.0, false)
	fa.position = p
	add_child(fa)
	fa.emitting = true
	efeitos.append({"no": fa, "vida": 0.5, "tipo": "fixo"})
	if agora() - _crit_ult > 0.35:
		_crit_ult = agora()
		_parar(0.045)
		_tremer(0.05)

func _poeira(p: Vector3, cor: Color) -> void:
	var pt := CPUParticles3D.new()
	pt.one_shot = true
	pt.amount = 12
	pt.lifetime = 0.45
	pt.explosiveness = 1.0
	pt.direction = Vector3(0, 1, 0)
	pt.spread = 70.0
	pt.initial_velocity_min = 2.0
	pt.initial_velocity_max = 4.5
	pt.gravity = Vector3(0, -9, 0)
	pt.scale_amount_min = 0.5
	pt.scale_amount_max = 1.0
	var q := QuadMesh.new()
	q.size = Vector2(0.12, 0.12)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_color = cor
	m.albedo_texture = Mapa._bolinha()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	q.material = m
	pt.mesh = q
	add_child(pt)
	pt.position = p
	pt.emitting = true
	efeitos.append({"no": pt, "vida": 0.8, "tipo": "fixo"})

func _efeitos(dt: float) -> void:
	var i := 0
	while i < efeitos.size():
		var f: Dictionary = efeitos[i]
		f.vida -= dt
		if not is_instance_valid(f.no):
			efeitos.remove_at(i)
			continue
		match f.tipo:
			"num":
				f.no.position += f.v * dt
				f.v.y = max(0.3, f.v.y - dt * 2.5)
				f.no.modulate.a = clampf(f.vida / 0.4, 0.0, 1.0)
				f.no.outline_modulate.a = f.no.modulate.a * 0.85
			"onda":
				var k: float = 1.0 - f.vida / 0.45
				f.no.scale = Vector3.ONE * lerp(0.3, f.r, k)
				f.mat.albedo_color.a = 1.0 - k
			"aviso":
				f.mat.albedo_color.a = 0.25 + 0.25 * sin(f.vida * 20.0)
			"some":
				f.mat.albedo_color.a = f.vida / 0.35
			"corte":
				f.mat.albedo_color.a = clampf(f.vida / 0.22, 0.0, 1.0)
				f.no.rotate_object_local(Vector3.UP, dt * 5.0)
			"fn":
				f.f.call(clampf(1.0 - f.vida / f.total, 0.0, 1.0))
		if f.vida <= 0.0:
			f.no.queue_free()
			efeitos.remove_at(i)
		else:
			i += 1

# ---------- efeitos das habilidades ----------
func _mat_brilho(cor: Color, aditivo := true) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if aditivo:
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.albedo_color = cor
	return m

func _efeito_fn(no: Node3D, dur: float, fn: Callable) -> void:
	efeitos.append({"no": no, "vida": dur, "total": dur, "tipo": "fn", "f": fn})

func _particulas(p: Vector3, cor: Color, n: int, vel: float, vida: float, tam: float, grav := -6.0, espalha := 80.0) -> void:
	var pt := CPUParticles3D.new()
	pt.one_shot = true
	pt.amount = n
	pt.lifetime = vida
	pt.explosiveness = 0.95
	pt.direction = Vector3(0, 1, 0)
	pt.spread = espalha
	pt.initial_velocity_min = vel * 0.5
	pt.initial_velocity_max = vel
	pt.gravity = Vector3(0, grav, 0)
	pt.scale_amount_min = 0.6
	pt.scale_amount_max = 1.2
	var curva := Curve.new()
	curva.add_point(Vector2(0, 1))
	curva.add_point(Vector2(1, 0))
	pt.scale_amount_curve = curva
	var q := QuadMesh.new()
	q.size = Vector2(tam, tam)
	var m := _mat_brilho(cor)
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_texture = Mapa._bolinha()
	q.material = m
	pt.mesh = q
	add_child(pt)
	pt.position = p
	pt.emitting = true
	efeitos.append({"no": pt, "vida": vida + 0.3, "tipo": "fixo"})

# lascas de pedra e terra que voam do chão, quicam e afundam
var _mat_pedra: StandardMaterial3D
var _malha_pedra: Mesh
func _pedras(c: Vector3, r: float) -> void:
	if lugar == "vila" and cerco.is_empty():
		return
	if _mat_pedra == null:
		_mat_pedra = StandardMaterial3D.new()
		_mat_pedra.albedo_color = Color(0.46, 0.4, 0.34)
		_mat_pedra.roughness = 0.95
		var sm := SphereMesh.new()
		sm.radius = 0.1
		sm.height = 0.16
		sm.radial_segments = 5
		sm.rings = 2
		_malha_pedra = sm
	var n: int = [3, 6, 9][E.graficos()] + int(r)
	for k in n:
		var o := MeshInstance3D.new()
		o.mesh = _malha_pedra
		o.material_override = _mat_pedra
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(o)
		var tam := randf_range(0.6, 1.8)
		o.scale = Vector3(tam, tam * randf_range(0.6, 1.0), tam * randf_range(0.7, 1.2))
		var ang := randf() * TAU
		var dir := Vector3(cos(ang), 0, sin(ang))
		var ini := c + dir * randf_range(0.2, r * 0.5)
		var vh := dir * randf_range(1.5, 3.5)
		var vy := randf_range(3.5, 6.5)
		var giro := Vector3(randf_range(-12, 12), randf_range(-12, 12), randf_range(-12, 12))
		var dur := randf_range(1.3, 1.7)
		var esc := o.scale
		_efeito_fn(o, dur, func(kk: float):
			var t := kk * dur
			var voo := vy / 9.0 * 2.0
			if t < voo:
				o.position = ini + vh * t + Vector3(0, vy * t - 4.5 * t * t, 0)
				o.rotation = giro * t
			else:
				# quica uma vez baixinho e afunda no chão
				var t2 := t - voo
				var pz := ini + vh * voo + vh * 0.25 * minf(t2, 0.3)
				var y := mapa.chao(pz) if lugar != "masmorra" else c.y
				var pulo := maxf(0.0, 0.6 * t2 - 4.5 * t2 * t2)
				o.position = Vector3(pz.x, y + pulo + 0.04 - maxf(0.0, t2 - 0.5) * 0.25, pz.z)
				o.scale = esc * clampf(1.0 - maxf(0.0, t2 - 0.6) * 1.5, 0.05, 1.0))

# luz que pisca forte e some
func _clarao(p: Vector3, cor: Color, alcance: float, dur := 0.35) -> void:
	var l := OmniLight3D.new()
	l.light_color = cor
	l.omni_range = alcance
	l.light_energy = 4.0
	add_child(l)
	l.position = p
	_efeito_fn(l, dur, func(k: float): l.light_energy = 4.0 * (1.0 - k))

# chão rachado + poeira + clarão
func _impacto(c: Vector3, cor: Color, r: float) -> void:
	var chao := Vector3(c.x, mapa.chao(c), c.z)
	_onda(chao, r, cor)
	_onda(chao, r * 0.55, Color(1, 1, 1))
	_particulas(chao + Vector3(0, 0.2, 0), cor, 26, 7.0, 0.6, 0.22, -14.0, 60.0)
	_particulas(chao + Vector3(0, 0.1, 0), Color(0.55, 0.45, 0.35, 0.8), 16, 3.0, 0.9, 0.55, -2.0, 85.0)
	_clarao(chao + Vector3(0, 1.0, 0), cor, r * 2.2)
	_pedras(chao, r)
	# rachaduras: riscos em zigue-zague colados no chão, com brilho no meio, que somem
	var raiz := Node3D.new()
	add_child(raiz)
	var mt := StandardMaterial3D.new()
	mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mt.albedo_color = Color(0.06, 0.04, 0.03, 0.9)
	var brilho := _mat_brilho(Color(cor.r, cor.g, cor.b, 0.9))
	var seg_l := BoxMesh.new()
	seg_l.size = Vector3(0.1, 0.015, 1.0)
	var seg_b := BoxMesh.new()
	seg_b.size = Vector3(0.035, 0.015, 1.0)
	for k in 6:
		var a := TAU * k / 6.0 + randf_range(-0.4, 0.4)
		var p := Vector2(chao.x, chao.z)
		var passo := r / 5.0
		for n in 4:
			a += randf_range(-0.5, 0.5)
			var q := p + Vector2(sin(a), cos(a)) * passo
			var meio := (p + q) * 0.5
			var h := mapa.chao(Vector3(meio.x, 0, meio.y)) + 0.04
			for camada in 2:
				var mi := MeshInstance3D.new()
				mi.mesh = seg_l if camada == 0 else seg_b
				mi.material_override = mt if camada == 0 else brilho
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				mi.position = Vector3(meio.x, h + camada * 0.01, meio.y)
				mi.rotation.y = a
				mi.scale = Vector3(1.0 - n * 0.2, 1.0, passo * 1.05)
				raiz.add_child(mi)
			p = q
	_efeito_fn(raiz, 1.8, func(k: float):
		mt.albedo_color.a = 0.9 * (1.0 - k * k)
		brilho.albedo_color.a = 0.9 * max(0.0, 1.0 - k * 2.5))

func _explosao(p: Vector3, cor: Color, r: float) -> void:
	# bola de fogo que estoura: clarão, labaredas, faíscas e fumaça (texturas)
	var cl := _sprite_fx("circle_05", cor.lerp(Color(1, 0.9, 0.6), 0.3), r * 1.3)
	add_child(cl)
	cl.position = p
	var mcl: StandardMaterial3D = cl.material_override
	# clarão misturado (o somado sumia no chão claro de dia)
	mcl.blend_mode = BaseMaterial3D.BLEND_MODE_MIX
	var est := _sprite_fx("star_06", Color(1.0, 0.85, 0.5), r * 1.8)
	(est.material_override as StandardMaterial3D).blend_mode = BaseMaterial3D.BLEND_MODE_MIX
	add_child(est)
	est.position = p
	est.rotation.z = randf() * TAU
	var mes: StandardMaterial3D = est.material_override
	_efeito_fn(est, 0.2, func(k: float):
		est.scale = Vector3.ONE * lerp(0.6, 1.4, k)
		mes.albedo_color.a = 1.0 - k)
	_efeito_fn(cl, 0.3, func(k: float):
		cl.scale = Vector3.ONE * lerp(0.5, 1.3, k)
		mcl.albedo_color.a = 1.0 - k)
	var leve := E.graficos() == 0
	var fogo := _fx_part("flame_01", cor, 14 if leve else 26, 0.6, r * 0.75, r * 2.8, Vector3(0, 2.5, 0), 180.0, false, _rampa_fogo(cor))
	fogo.position = p
	add_child(fogo)
	fogo.emitting = true
	efeitos.append({"no": fogo, "vida": 0.9, "tipo": "fixo"})
	var fa := _fx_part("flare_01", cor.lerp(Color(1, 0.95, 0.7), 0.4), 14 if leve else 26, 0.5, 0.35, r * 4.0, Vector3(0, -6.0, 0), 180.0)
	fa.position = p
	add_child(fa)
	fa.emitting = true
	efeitos.append({"no": fa, "vida": 0.8, "tipo": "fixo"})
	var fu := _fx_part("smoke_04", Color(0.22, 0.19, 0.17, 0.75), 6 if leve else 10, 1.4, r * 1.1, r * 0.9, Vector3(0, 1.2, 0), 180.0, false)
	fu.position = p
	add_child(fu)
	fu.emitting = true
	efeitos.append({"no": fu, "vida": 1.8, "tipo": "fixo"})
	_marca_queimado(p, r)

# brilho em volta da heroína por "dur" segundos (sobe faíscas)
func _aura(cor: Color, dur: float) -> void:
	var pt := CPUParticles3D.new()
	pt.amount = 40
	pt.lifetime = 0.8
	pt.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	pt.emission_ring_axis = Vector3.UP
	pt.emission_ring_radius = 0.8
	pt.emission_ring_inner_radius = 0.5
	pt.emission_ring_height = 0.1
	pt.direction = Vector3(0, 1, 0)
	pt.spread = 10.0
	pt.initial_velocity_min = 1.5
	pt.initial_velocity_max = 3.0
	pt.gravity = Vector3.ZERO
	# labaredas de energia subindo (textura de chama, Kenney CC0), não bolinhas
	pt.angle_min = -25.0
	pt.angle_max = 25.0
	var cv_a := Curve.new()
	cv_a.add_point(Vector2(0, 0.4))
	cv_a.add_point(Vector2(0.3, 1.0))
	cv_a.add_point(Vector2(1, 0.1))
	pt.scale_amount_curve = cv_a
	var q := QuadMesh.new()
	q.size = Vector2(0.95, 0.95)
	pt.amount = 56
	pt.scale_amount_min = 0.6
	pt.scale_amount_max = 1.2
	# labareda macia (fumaça de fogo) com miolo claro que esmaece; mistura normal (aditiva some no chão claro de dia)
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 0.95, 0.0))
	g.set_color(1, Color(cor.r * 0.7, cor.g * 0.7, cor.b * 0.7, 0.0))
	g.add_point(0.12, Color(cor.lerp(Color.WHITE, 0.55), 0.95))
	g.add_point(0.5, Color(cor.r, cor.g, cor.b, 0.75))
	pt.color_ramp = g
	var m := _mat_brilho(Color.WHITE, false)
	m.vertex_color_use_as_albedo = true
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.albedo_texture = _tex_fx("flame_01")
	q.material = m
	pt.mesh = q
	heroi.add_child(pt)
	pt.position = Vector3(0, 0.1, 0)
	# faíscas da mesma cor subindo junto
	var fa := CPUParticles3D.new()
	fa.amount = 24
	fa.lifetime = 1.0
	fa.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	fa.emission_sphere_radius = 0.7
	fa.direction = Vector3.UP
	fa.spread = 20.0
	fa.initial_velocity_min = 1.0
	fa.initial_velocity_max = 2.4
	fa.gravity = Vector3.ZERO
	var qf := QuadMesh.new()
	qf.size = Vector2(0.12, 0.12)
	var mf := _mat_brilho(Color(cor.lerp(Color.WHITE, 0.6), 1.0), false)
	mf.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	mf.albedo_texture = _tex_fx("star_06")
	qf.material = mf
	fa.mesh = qf
	pt.add_child(fa)
	fa.position = Vector3(0, 0.8, 0)
	var luz := OmniLight3D.new()
	luz.light_color = cor
	luz.omni_range = 4.0
	luz.light_energy = 1.5
	luz.position = Vector3(0, 1.2, 0)
	pt.add_child(luz)
	_efeito_fn(pt, dur, func(k: float):
		luz.light_energy = 1.5 * (1.0 - k)
		if k > 0.7:
			pt.emitting = false
			fa.emitting = false)

func _pilar(c: Vector3, cor: Color, dur: float) -> void:
	var mi := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	cil.top_radius = 0.9
	cil.bottom_radius = 1.1
	cil.height = 6.0
	cil.cap_top = false
	cil.cap_bottom = false
	mi.mesh = cil
	var m := _mat_brilho(Color(cor.r, cor.g, cor.b, 0.45))
	# coluna de luz: some em cima e embaixo, com riscos de energia subindo (textura)
	m.albedo_texture = _tex_pilar()
	m.uv1_scale = Vector3(3.0, 1.0, 1.0)
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	mi.position = c + Vector3(0, 3.0, 0)
	_efeito_fn(mi, dur, func(k: float):
		mi.scale = Vector3(1.0 - k * 0.6, 1.0, 1.0 - k * 0.6)
		m.uv1_offset.y = k * 1.5
		mi.rotation.y = k * 2.0
		m.albedo_color.a = 0.45 * (1.0 - k))
	_particulas(c + Vector3(0, 0.3, 0), cor, 24, 5.0, 1.0, 0.18, 2.0, 15.0)
	var sobe := _fx_part("magic_05", cor, 10 if E.graficos() == 0 else 18, 1.0, 0.7, 4.0, Vector3(0, 1.0, 0), 12.0, false)
	sobe.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	sobe.emission_ring_axis = Vector3.UP
	sobe.emission_ring_radius = 1.0
	sobe.emission_ring_inner_radius = 0.6
	sobe.emission_ring_height = 0.1
	sobe.explosiveness = 0.3
	sobe.position = c + Vector3(0, 0.2, 0)
	add_child(sobe)
	sobe.emitting = true
	efeitos.append({"no": sobe, "vida": 1.5, "tipo": "fixo"})

# mão brilhando enquanto prepara a magia
func _brilho_mao(cor: Color, dur: float) -> void:
	if dur <= 0.05:
		return
	# energia juntando na mão: brilho de textura, faíscas girando em volta e luz
	var mi := _sprite_fx("circle_05", cor.lerp(Color.WHITE, 0.3), 0.8)
	heroi.mao.add_child(mi)
	var estr := _sprite_fx("star_06", cor.lerp(Color.WHITE, 0.5), 0.7)
	mi.add_child(estr)
	var gira := _fx_part("magic_02", cor, 14, 0.5, 0.22, 0.0, Vector3.ZERO, 0.0)
	gira.one_shot = false
	gira.explosiveness = 0.0
	gira.local_coords = true
	gira.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	gira.emission_sphere_radius = 0.45
	gira.radial_accel_min = -3.0
	gira.radial_accel_max = -2.0
	gira.tangential_accel_min = 4.0
	gira.tangential_accel_max = 6.0
	mi.add_child(gira)
	gira.emitting = true
	var luz := OmniLight3D.new()
	luz.light_color = cor
	luz.omni_range = 2.5
	luz.light_energy = 1.0
	mi.add_child(luz)
	var me: StandardMaterial3D = estr.material_override
	_efeito_fn(mi, dur, func(k: float):
		mi.scale = Vector3.ONE * (0.4 + k * 1.0)
		estr.rotation.z = k * 4.0
		me.albedo_color.a = 0.3 + 0.7 * k
		luz.light_energy = 0.5 + k * 1.5)

# feixe reto de a até b
func _linha_luz(a: Vector3, b: Vector3, cor: Color, dur := 0.25) -> void:
	var boca := _sprite_fx("star_06", cor.lerp(Color.WHITE, 0.4), 1.6)
	add_child(boca)
	boca.position = a
	var mb: StandardMaterial3D = boca.material_override
	_efeito_fn(boca, dur + 0.1, func(k: float): mb.albedo_color.a = 1.0 - k)
	var comp_l := a.distance_to(b)
	var ao_longo := _fx_part("spark_01", cor, int(clampf(comp_l * 1.2, 4, 20)) if E.graficos() > 0 else 6, 0.4, 0.8, 1.5, Vector3.ZERO, 180.0, false)
	ao_longo.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	ao_longo.emission_box_extents = Vector3(0.2, 0.2, comp_l * 0.5)
	add_child(ao_longo)
	ao_longo.look_at_from_position((a + b) * 0.5, b, Vector3.UP if absf((b - a).normalized().y) < 0.95 else Vector3.RIGHT)
	ao_longo.emitting = true
	efeitos.append({"no": ao_longo, "vida": 0.6, "tipo": "fixo"})
	var mi := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	var comp := a.distance_to(b)
	cil.top_radius = 0.18
	cil.bottom_radius = 0.18
	cil.height = comp
	cil.radial_segments = 10
	mi.mesh = cil
	var m := _mat_brilho(Color(cor.r, cor.g, cor.b, 0.7), false)
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	mi.position = (a + b) * 0.5
	var dir := (b - a).normalized()
	var eixo := Vector3.UP.cross(dir)
	if eixo.length() > 0.001:
		mi.basis = Basis(eixo.normalized(), Vector3.UP.angle_to(dir))
	var miolo := MeshInstance3D.new()
	var c2 := CylinderMesh.new()
	c2.top_radius = 0.07
	c2.bottom_radius = 0.07
	c2.height = comp
	c2.radial_segments = 8
	miolo.mesh = c2
	miolo.material_override = _mat_brilho(Color(1, 1, 1, 1))
	mi.add_child(miolo)
	_efeito_fn(mi, dur, func(k: float):
		var w := 1.0 + k * 1.5
		mi.scale = Vector3(w * (1.0 - k), 1.0, w * (1.0 - k)))
	for k in 6:
		_particulas(a.lerp(b, k / 5.0), cor, 6, 2.5, 0.5, 0.15, 0.0, 180.0)
	_clarao((a + b) * 0.5, cor, comp * 0.6, 0.3)

# X de luz que voa para a frente e corta quem estiver no caminho
func _onda_corte(base: float, cor: Color) -> void:
	var raiz := Node3D.new()
	add_child(raiz)
	raiz.position = heroi.position + Vector3(0, 1.1, 0)
	raiz.rotation.y = heroi.rotation.y
	var mats := []
	for giro in [0.8, -0.8]:
		var mi := MeshInstance3D.new()
		mi.mesh = _malha_corte()
		# mistura normal com cor clareada: aditivo some no chão claro de dia
		var m := _mat_brilho(cor.lerp(Color.WHITE, 0.25), false)
		m.vertex_color_use_as_albedo = true
		mi.material_override = m
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.basis = Basis(Vector3(0, 0, 1), giro) * Basis(Vector3(1, 0, 0), PI * 0.5)
		mi.scale = Vector3.ONE * 2.3
		raiz.add_child(mi)
		mats.append(m)
		var pl := MeshInstance3D.new()
		var pm := PlaneMesh.new()
		pm.size = Vector2(2.1, 2.1)
		pl.mesh = pm
		var mt := _mat_fx("slash_02", cor.lerp(Color.WHITE, 0.45), false)
		mt.cull_mode = BaseMaterial3D.CULL_DISABLED
		pl.material_override = mt
		pl.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.add_child(pl)
		mats.append(mt)
	var luz := OmniLight3D.new()
	luz.light_color = cor
	luz.omni_range = 4.0
	luz.light_energy = 2.0
	raiz.add_child(luz)
	var ini := raiz.position
	var f := _frente()
	var batidos := {}
	_efeito_fn(raiz, 0.6, func(k: float):
		raiz.position = ini + f * 12.0 * k
		for m in mats:
			m.albedo_color.a = 1.0 - k * k
		for mo in monstros:
			if mo.vivo() and not batidos.has(mo) and Vector2(mo.position.x, mo.position.z).distance_to(Vector2(raiz.position.x, raiz.position.z)) < 1.8 + mo.raio:
				batidos[mo] = true
				_bater(mo, base, true))

# espinhos de gelo brotando em anel
func _espinhos(c: Vector3, r: float, cor: Color) -> void:
	var raiz := Node3D.new()
	add_child(raiz)
	raiz.position = Vector3(c.x, 0, c.z)
	var mt := StandardMaterial3D.new()
	mt.albedo_color = Color(cor.r, cor.g, cor.b, 0.85)
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mt.metallic_specular = 1.0
	mt.roughness = 0.1
	mt.emission_enabled = true
	mt.emission = cor * 0.6
	var pontas := []
	for anel in 2:
		var n := 10 + anel * 8
		var rr: float = r * (0.5 if anel == 0 else 0.95)
		for k in n:
			var a := TAU * k / n + randf() * 0.2
			var mi := MeshInstance3D.new()
			var cone := CylinderMesh.new()
			cone.top_radius = 0.0
			cone.bottom_radius = randf_range(0.18, 0.32)
			cone.height = randf_range(0.9, 1.8)
			cone.radial_segments = 5
			cone.rings = 1
			mi.mesh = cone
			mi.material_override = mt
			var q := Vector3(c.x + cos(a) * rr, 0, c.z + sin(a) * rr)
			mi.position = Vector3(cos(a) * rr, mapa.chao(q) - cone.height, sin(a) * rr)
			mi.rotation = Vector3(randf_range(-0.3, 0.3), 0, randf_range(-0.3, 0.3))
			raiz.add_child(mi)
			pontas.append([mi, mi.position.y, cone.height, anel * 0.12])
	_efeito_fn(raiz, 1.5, func(k: float):
		for p in pontas:
			var kk := clampf((k * 1.5 - float(p[3])) * 5.0, 0.0, 1.0)
			var sai := clampf((k - 0.75) * 4.0, 0.0, 1.0)
			(p[0] as Node3D).position.y = float(p[1]) + float(p[2]) * (kk - sai) * 1.0
		mt.albedo_color.a = 0.85 * (1.0 - clampf((k - 0.75) * 4.0, 0.0, 1.0)))
	_particulas(c + Vector3(0, 0.3, 0), Color(0.85, 0.95, 1.0), 36, 6.0, 0.8, 0.16, -4.0, 85.0)
	# névoa gelada rente ao chão e cintilar de gelo
	var leve := E.graficos() == 0
	var nev := _fx_part("smoke_04", Color(0.85, 0.95, 1.0, 0.55), 8 if leve else 16, 1.6, r * 0.7, r * 1.2, Vector3(0, 0.15, 0), 90.0, false)
	nev.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	nev.emission_sphere_radius = r * 0.5
	nev.position = c + Vector3(0, 0.3, 0)
	add_child(nev)
	nev.emitting = true
	efeitos.append({"no": nev, "vida": 2.0, "tipo": "fixo"})
	var cin := _fx_part("star_06", Color(0.8, 0.95, 1.0), 10 if leve else 22, 1.0, 0.35, 1.0, Vector3(0, 0.4, 0), 180.0)
	cin.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	cin.emission_sphere_radius = r * 0.8
	cin.explosiveness = 0.4
	cin.position = c + Vector3(0, 0.8, 0)
	add_child(cin)
	cin.emitting = true
	efeitos.append({"no": cin, "vida": 1.5, "tipo": "fixo"})
	# chão congelado (geada) que derrete
	var gd := MeshInstance3D.new()
	var pg := PlaneMesh.new()
	pg.size = Vector2(r * 2.4, r * 2.4)
	gd.mesh = pg
	var mg := _mat_fx("magic_05", Color(0.75, 0.92, 1.0, 0.8), true)
	gd.material_override = mg
	gd.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(gd)
	gd.position = Vector3(c.x, mapa.chao(c) + 0.06, c.z)
	gd.rotation.y = randf() * TAU
	_efeito_fn(gd, 2.0, func(k: float): mg.albedo_color.a = 0.8 * clampf((1.0 - k) * 2.0, 0.0, 1.0))

func _meteoro(c: Vector3, base: float) -> void:
	var chao := Vector3(c.x, mapa.chao(c), c.z)
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 1.0
	sm.height = 2.0
	mi.mesh = sm
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.25, 0.12, 0.08)
	m.emission_enabled = true
	m.emission = Color(1.0, 0.4, 0.1)
	m.emission_energy_multiplier = 2.5
	mi.material_override = m
	add_child(mi)
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.5, 0.2)
	luz.omni_range = 10.0
	luz.light_energy = 3.0
	mi.add_child(luz)
	var rastro := CPUParticles3D.new()
	rastro.amount = 50
	rastro.lifetime = 0.5
	rastro.direction = Vector3(0, 1, 0)
	rastro.spread = 20.0
	rastro.initial_velocity_min = 1.0
	rastro.initial_velocity_max = 3.0
	rastro.gravity = Vector3.ZERO
	# cauda de fogo de textura (cor no material: a cor por partícula sai preta em emissor contínuo rápido)
	rastro.local_coords = false
	rastro.lifetime = 0.6
	rastro.amount = 40 if E.graficos() > 0 else 24
	rastro.angle_min = -180.0
	rastro.angle_max = 180.0
	rastro.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	rastro.emission_sphere_radius = 0.8
	var cvm := Curve.new()
	cvm.add_point(Vector2(0, 1.0))
	cvm.add_point(Vector2(1, 0.2))
	rastro.scale_amount_curve = cvm
	var q := QuadMesh.new()
	q.size = Vector2(2.2, 2.2)
	var mq := _mat_fx("flame_01", Color(1.0, 0.55, 0.12), false)
	mq.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	q.material = mq
	rastro.mesh = q
	rastro.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.add_child(rastro)
	var aura_m := _sprite_fx("circle_05", Color(1.0, 0.6, 0.2), 3.6)
	mi.add_child(aura_m)
	var de := chao + Vector3(-6, 22, -4)
	var caiu := [false]
	_efeito_fn(mi, 0.9, func(k: float):
		mi.position = de.lerp(chao + Vector3(0, 0.8, 0), k * k)
		mi.rotate_x(0.2)
		if k >= 0.99 and not caiu[0]:
			caiu[0] = true
			_golpe_area(chao, 5.0, base)
			_impacto(chao, Color(1.0, 0.5, 0.2), 5.0)
			_explosao(chao + Vector3(0, 1.0, 0), Color(1.0, 0.5, 0.15), 5.0)
			som("q_meteoro_impacto_1")
			_tremer(0.35)
			_parar(0.09))

var _tremor := 0.0
func _tremer(f: float) -> void:
	_tremor = max(_tremor, f)
	cam.h_offset = randf_range(-f, f)
	cam.v_offset = randf_range(-f, f)
	var tw := create_tween()
	tw.tween_property(cam, "h_offset", 0.0, 0.12)
	tw.parallel().tween_property(cam, "v_offset", 0.0, 0.12)

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_GO_BACK_REQUEST:
		if not titulo:
			E.salvar()

# ---------- golpes especiais dos chefes ----------
const COR_CHEFE := [Color(0.55, 1.0, 0.3), Color(0.35, 0.95, 0.45), Color(1.0, 0.72, 0.3), Color(0.55, 0.85, 1.0), Color(1.0, 0.4, 0.1), Color(0.75, 0.35, 1.0)]

func _cor_chefe() -> Color:
	return COR_CHEFE[clampi(tier, 0, COR_CHEFE.size() - 1)]

func _dano_chefe(m: Monstro, mult: float) -> float:
	return D.dano(m.atk, E.stats().def, m.nv) * randf_range(0.9, 1.1) * mult

# devolve true se começou um especial (aí o golpe comum espera)
func _especial_chefe(m: Monstro, t: float, d: float) -> bool:
	var fr: float = m.hp / m.hp_max
	# metade da vida: chama ajudantes (uma vez)
	if fr < 0.5 and not m.get_meta("invocou", false):
		m.set_meta("invocou", true)
		_chefe_invocar(m, t)
		return true
	# 30%: fúria (uma vez)
	if fr < 0.3 and not m.get_meta("furia", false):
		m.set_meta("furia", true)
		_chefe_furia(m, t)
		return true
	if not m.has_meta("esp_em"):
		m.set_meta("esp_em", t + 4.0)
		return false
	if t < float(m.get_meta("esp_em")):
		return false
	var furia: bool = m.get_meta("furia", false)
	m.set_meta("esp_em", t + randf_range(7.0, 10.0) * (0.7 if furia else 1.0))
	if d > 6.0 or randi() % 2 == 0:
		_chefe_investida(m, t)
	else:
		_chefe_chuva(m, t)
	return true

func _chefe_investida(m: Monstro, t: float) -> void:
	var hp := heroi.position
	var dir := Vector3(hp.x - m.position.x, 0, hp.z - m.position.z)
	if dir.length() < 0.5:
		dir = Vector3(sin(m.rotation.y), 0, cos(m.rotation.y))
	dir = dir.normalized()
	m.rotation.y = atan2(dir.x, dir.z)
	var dist := clampf(m.position.distance_to(hp) + 3.0, 8.0, 14.0)
	# para antes de pedra, árvore ou água funda (antes atravessava tudo e podia parar dentro do rio)
	var fim_c := _trajeto_livre(m.position, dir, dist, m.raio)
	dist = maxf(1.0, Vector2(fim_c.x - m.position.x, fim_c.z - m.position.z).length())
	var arma := 1.0
	var cor := Color(1, 0.15, 0.1, 0.35)
	# faixa de aviso no chão
	var n := int(dist / 1.6)
	for k in n + 1:
		var p := m.position + dir * (1.6 * k)
		_aviso_chao(Vector3(p.x, mapa.chao(p), p.z), 1.5, arma, cor)
	m.atordoado_ate = t + arma + 0.7
	m.tempo_ataque = t + arma + 1.4
	m.avisar(arma)
	m.tocar_golpe("rugir" if m.nomes.has("rugir") else "atacar", arma * 0.8)
	_numero(m.position + Vector3(0, m.altura_cabeca() + 0.6, 0), "Investida!", Color(1, 0.6, 0.3), 1.0)
	var ini := m.position
	var acertou := [false]
	var piv := Node3D.new()
	add_child(piv)
	_agendar(t + arma, func():
		if not is_instance_valid(m) or not m.vivo():
			return
		m.tocar("correr", 0.05, 2.0)
		som("esp_pisao", 0.7)
		_efeito_fn(piv, 0.55, func(k: float):
			if not is_instance_valid(m) or not m.vivo():
				return
			var p := mapa.limitar(ini + dir * dist * k, m.raio)
			m.position = Vector3(p.x, mapa.chao(p), p.z)
			if int(k * 20.0) % 3 == 0:
				_particulas(m.position + Vector3(0, 0.2, 0), Color(0.6, 0.5, 0.4), 4, 3.0, 0.5, 0.25, -3.0, 60.0)
			if not acertou[0] and m.position.distance_to(heroi.position) < m.raio + 1.0:
				acertou[0] = true
				_ferir_heroi(_dano_chefe(m, 1.8))
				_tremer(0.25)
			if k >= 0.99:
				m.casa = m.position
				_impacto(m.position + dir * 1.0, Color(1, 0.45, 0.2), 3.0)
				_tremer(0.15)))

func _chefe_chuva(m: Monstro, t: float) -> void:
	var cor := _cor_chefe()
	var n := 4 + tier
	var arma := 1.3
	m.atordoado_ate = t + arma + 0.4
	m.tempo_ataque = t + arma + 1.0
	m.avisar(arma)
	m.tocar_golpe("atacar2" if m.nomes.has("atacar2") else "atacar", 0.6)
	_onda(m.position, 3.0, cor)
	_clarao(m.position + Vector3(0, 2.0, 0), cor, 8.0, 0.6)
	var nomes_chuva := ["Raízes!", "Espinhos da Mata!", "Tempestade de Areia!", "Chuva de Gelo!", "Chuva de Fogo!", "Fendas do Abismo!"]
	_numero(m.position + Vector3(0, m.altura_cabeca() + 0.6, 0), nomes_chuva[clampi(tier, 0, 5)], cor, 1.2)
	var alvos := []
	var hp := heroi.position
	alvos.append(hp)
	for k in n - 1:
		var a := randf() * TAU
		var p := hp + Vector3(cos(a), 0, sin(a)) * randf_range(2.5, 7.0)
		p = mapa.limitar(p, 0.5)
		alvos.append(p)
	for k in alvos.size():
		var p: Vector3 = alvos[k]
		p.y = mapa.chao(p)
		var atraso := arma + k * 0.12
		_aviso_chao(p, 2.0, atraso, Color(cor.r, cor.g * 0.5, cor.b * 0.5, 0.4))
		_agendar(t + atraso, func():
			if not is_instance_valid(m) or not m.vivo():
				return
			match tier:
				3:
					_espinhos(p, 1.8, cor)
				4:
					_explosao(p + Vector3(0, 0.8, 0), cor, 2.5)
					_impacto(p, cor, 2.2)
				5:
					_pilar(p, cor, 0.8)
					_impacto(p, cor, 2.0)
				_:
					_espinhos(p, 1.6, cor.darkened(0.3))
					_impacto(p, cor, 1.8)
			if k == 0:
				som("esp_pisao", 0.9)
			if Vector2(p.x, p.z).distance_to(Vector2(heroi.position.x, heroi.position.z)) < 2.1:
				_ferir_heroi(_dano_chefe(m, 1.4)))

func _chefe_invocar(m: Monstro, t: float) -> void:
	var cor := _cor_chefe()
	m.atordoado_ate = t + 1.6
	m.tempo_ataque = t + 2.2
	m.tocar_golpe("rugir" if m.nomes.has("rugir") else "atacar", 0.8)
	_numero(m.position + Vector3(0, m.altura_cabeca() + 0.6, 0), "Chamou ajuda!", cor, 1.3)
	var lista: Array = D.MUNDOS[clampi(tier, 0, D.MUNDOS.size() - 1)].monstros
	for k in 3:
		var a := TAU * k / 3.0 + randf() * 0.5
		var p := mapa.limitar(m.position + Vector3(cos(a), 0, sin(a)) * 4.0, 0.8)
		p.y = mapa.chao(p)
		_pilar(p, cor, 1.0)
		_agendar(t + 0.8, func():
			if not is_instance_valid(m) or not m.vivo():
				return
			var aj := _criar_monstro(lista.pick_random(), max(1, m.nv - 2), p, false, false)
			aj.estado = "perseguir"
			aj.casa = m.casa
			_particulas(p + Vector3(0, 0.5, 0), cor, 20, 4.0, 0.7, 0.2, -2.0, 90.0))

func _chefe_furia(m: Monstro, t: float) -> void:
	m.atordoado_ate = t + 1.8
	m.tempo_ataque = t + 2.2
	m.tocar_golpe("rugir" if m.nomes.has("rugir") else "atacar", 0.9)
	m.vel *= 1.3
	m.atk *= 1.2
	_numero(m.position + Vector3(0, m.altura_cabeca() + 0.6, 0), "FÚRIA!", Color(1, 0.2, 0.15), 1.5)
	E.aviso("%s entrou em fúria!" % m.nome, Color(1, 0.35, 0.25))
	_agendar(t + 0.9, func():
		if is_instance_valid(m) and m.vivo():
			_onda(m.position, 7.0, Color(1, 0.2, 0.1))
			_clarao(m.position + Vector3(0, 2.0, 0), Color(1, 0.3, 0.1), 12.0, 0.8)
			_tremer(0.3)
			var luz := OmniLight3D.new()
			luz.light_color = Color(1.0, 0.25, 0.1)
			luz.omni_range = 4.0 + m.alt_m
			luz.light_energy = 2.0
			luz.position = Vector3(0, m.alt_m * 0.6, 0)
			m.add_child(luz))


# feixe de luz da cor da raridade onde caiu o equipamento; a joia voa até a Yukmei
func _feixe_saque(p: Vector3, cor: Color, rar: int) -> void:
	p.y = mapa.chao(p)
	var mi := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	cil.top_radius = 0.05
	cil.bottom_radius = 0.22
	cil.height = 6.0 + rar
	cil.cap_top = false
	cil.cap_bottom = false
	cil.radial_segments = 10
	mi.mesh = cil
	var mt := _mat_brilho(Color(cor.r, cor.g, cor.b, 0.6))
	mi.material_override = mt
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	mi.position = p + Vector3(0, cil.height * 0.5, 0)
	var joia := MeshInstance3D.new()
	var pr := PrismMesh.new()
	pr.size = Vector3(0.3, 0.4, 0.3)
	joia.mesh = pr
	var mj := StandardMaterial3D.new()
	mj.albedo_color = cor
	mj.emission_enabled = true
	mj.emission = cor
	mj.emission_energy_multiplier = 2.5
	joia.material_override = mj
	joia.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(joia)
	joia.position = p + Vector3(0, 0.6, 0)
	var dur := 1.6 + rar * 0.3
	_efeito_fn(mi, dur, func(k: float):
		mt.albedo_color.a = 0.6 * (1.0 - k * k)
		mi.scale = Vector3(1.0 + sin(k * 30.0) * 0.1, 1.0, 1.0 + sin(k * 30.0) * 0.1))
	_efeito_fn(joia, dur, func(k: float):
		joia.rotate_y(0.12)
		if k < 0.6:
			joia.position.y = p.y + 0.6 + sin(k * 12.0) * 0.15
		else:
			var kk := (k - 0.6) / 0.4
			var alvo := heroi.position + Vector3(0, 1.0, 0)
			joia.position = joia.position.lerp(alvo, kk * kk)
			joia.scale = Vector3.ONE * (1.0 - kk * 0.7))
	_particulas(p + Vector3(0, 0.4, 0), cor, 14 + rar * 4, 3.5, 0.9, 0.14, -3.0, 70.0)


# anel vermelho girando embaixo do alvo atual
var _anel_alvo: MeshInstance3D
func _marca_alvo(dt: float) -> void:
	if _anel_alvo == null:
		_anel_alvo = MeshInstance3D.new()
		var tor := TorusMesh.new()
		tor.inner_radius = 0.9
		tor.outer_radius = 1.0
		tor.rings = 32
		tor.ring_segments = 4
		_anel_alvo.mesh = tor
		var m := _mat_brilho(Color(0.95, 0.12, 0.08, 0.85), false)
		_anel_alvo.material_override = m
		_anel_alvo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_anel_alvo)
	var ok: bool = alvo != null and is_instance_valid(alvo) and alvo.vivo() and t_em_luta()
	_anel_alvo.visible = ok
	if ok:
		var r: float = alvo.raio * 1.5 + 0.3
		_anel_alvo.scale = Vector3(r, 0.15, r)
		_anel_alvo.position = alvo.position + Vector3(0, 0.08, 0)
		_anel_alvo.rotate_y(dt * 2.0)

func t_em_luta() -> bool:
	return agora() < em_luta_ate


# monstro que atira: fica entre 5 e 9 m, foge se ela chega perto, cospe um tiro que dá para desviar
func _ia_atirador(m: Monstro, t: float, d: float, dt: float, hp: Vector3) -> void:
	if d > 9.0:
		_andar_monstro(m, hp, m.vel, dt, "correr", 1.1)
		return
	if d < 3.5 and t < m.tempo_ataque - 0.4:
		var fuga: Vector3 = m.position + (m.position - hp).normalized() * 3.0
		_andar_monstro(m, fuga, m.vel * 0.8, dt, "andar", 1.0)
		return
	_virar_monstro(m, hp, dt)
	m.tocar("idle")
	if t < m.tempo_ataque:
		return
	m.tempo_ataque = t + randf_range(2.2, 3.0)
	m.avisar(0.5)
	if m.golpes_t.is_empty():
		m.tocar_uma("atacar", 1.0)
	else:
		m.tocar_golpe("atacar", 0.5)
	var cor: Color = m.distancia[0]
	_agendar(t + 0.5, func():
		if not is_instance_valid(m) or not m.vivo():
			return
		var de := m.position + Vector3(0, m.alt_m * 0.6, 0)
		var para := heroi.position + Vector3(0, 1.0, 0)
		_tiro_monstro(m, de, para, cor))

func _tiro_monstro(m: Monstro, de: Vector3, para: Vector3, cor: Color) -> void:
	var no := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.22
	sm.height = 0.44
	sm.radial_segments = 8
	sm.rings = 4
	no.mesh = sm
	no.material_override = _mat_brilho(Color(cor.r, cor.g, cor.b, 1.0), false)
	var halo := MeshInstance3D.new()
	var sh := SphereMesh.new()
	sh.radius = 0.45
	sh.height = 0.9
	sh.radial_segments = 8
	sh.rings = 4
	halo.mesh = sh
	halo.material_override = _mat_brilho(Color(cor.r, cor.g, cor.b, 0.35))
	halo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	halo.visible = false
	no.add_child(halo)
	# brilho e rastro de textura (cor fixa no material: em emissor contínuo a cor por partícula sai preta)
	no.add_child(_sprite_fx("circle_05", cor.lerp(Color.WHITE, 0.2), 1.1))
	var rt := _fx_part("magic_02", cor, 18 if E.graficos() > 0 else 10, 0.35, 0.6, 0.3, Vector3.ZERO, 180.0)
	rt.one_shot = false
	rt.explosiveness = 0.0
	rt.color_ramp = null
	(rt.mesh as QuadMesh).material.vertex_color_use_as_albedo = false
	(rt.mesh as QuadMesh).material.albedo_color = cor
	var cvr := Curve.new()
	cvr.add_point(Vector2(0, 1.0))
	cvr.add_point(Vector2(1, 0.0))
	rt.scale_amount_curve = cvr
	no.add_child(rt)
	rt.emitting = true
	no.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(no)
	no.position = de
	var dir := (para - de)
	dir.y *= 0.5
	dir = dir.normalized()
	var dano := D.dano(m.atk, E.stats().def, m.nv) * randf_range(0.9, 1.1)
	var feito := [false]
	_efeito_fn(no, 1.6, func(k: float):
		if feito[0]:
			return
		no.position += dir * 11.0 * get_process_delta_time()
		if no.position.y < mapa.altura(no.position.x, no.position.z) + 0.2:
			feito[0] = true
			no.visible = false
			_particulas(no.position, cor, 8, 2.0, 0.4, 0.1, -4.0, 80.0)
			return
		var hpos := heroi.position + Vector3(0, 1.0, 0)
		if no.position.distance_to(hpos) < 0.75:
			feito[0] = true
			no.visible = false
			_particulas(no.position, cor, 12, 3.0, 0.5, 0.12, -4.0, 80.0)
			_ferir_heroi(dano)
			if is_instance_valid(m):
				_afixo_acertou(m, dano))


# bolinhas de experiência que saltam do monstro e voam até a Yukmei
var _mat_orbe: StandardMaterial3D
var _malha_orbe: SphereMesh
func _orbes(de: Vector3, n: int) -> void:
	if _mat_orbe == null:
		_mat_orbe = _mat_brilho(Color(0.62, 0.4, 1.0, 1.0), false)
		_malha_orbe = SphereMesh.new()
		_malha_orbe.radius = 0.06
		_malha_orbe.height = 0.12
		_malha_orbe.radial_segments = 6
		_malha_orbe.rings = 3
	for k in n:
		var o := MeshInstance3D.new()
		o.mesh = _malha_orbe
		o.material_override = _mat_orbe
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(o)
		o.position = de
		var salto := Vector3(randf_range(-1.5, 1.5), randf_range(1.5, 2.5), randf_range(-1.5, 1.5))
		var dur := randf_range(0.8, 1.1)
		_efeito_fn(o, dur, func(kk: float):
			var alvo_o := heroi.position + Vector3(0, 1.1, 0)
			if kk < 0.35:
				o.position = de + salto * (kk / 0.35) - Vector3(0, 4.0 * pow(kk, 2.0), 0)
			else:
				var q := (kk - 0.35) / 0.65
				o.position = o.position.lerp(alvo_o, clampf(q * q * 0.6 + 0.08, 0.0, 1.0)))


# moedas de ouro: saltam do monstro girando, quicam no chão e correm até a bolsa dela
var _mat_moeda: StandardMaterial3D
var _malha_moeda: CylinderMesh
func _moedas_voam(de: Vector3, n: int) -> void:
	if _mat_moeda == null:
		_mat_moeda = StandardMaterial3D.new()
		_mat_moeda.albedo_color = Color(1.0, 0.78, 0.25)
		_mat_moeda.metallic = 1.0
		_mat_moeda.roughness = 0.28
		_mat_moeda.emission_enabled = true
		_mat_moeda.emission = Color(1.0, 0.7, 0.2)
		_mat_moeda.emission_energy_multiplier = 0.7
		_malha_moeda = CylinderMesh.new()
		_malha_moeda.top_radius = 0.075
		_malha_moeda.bottom_radius = 0.075
		_malha_moeda.height = 0.018
		_malha_moeda.radial_segments = 12
		_malha_moeda.rings = 1
	if E.graficos() == 0:
		n = mini(n, 3)
	for k in n:
		var o := MeshInstance3D.new()
		o.mesh = _malha_moeda
		o.material_override = _mat_moeda
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(o)
		o.position = de
		var ang := randf() * TAU
		var lado := Vector3(cos(ang), 0, sin(ang)) * randf_range(0.6, 1.6)
		var sobe := randf_range(2.2, 3.4)
		var giro := Vector3(randf_range(8, 14), randf_range(-4, 4), randf_range(-3, 3))
		var dur := randf_range(1.2, 1.5) + k * 0.04
		var chao_y := mapa.chao(de + lado) if lugar != "masmorra" else de.y - 0.1
		_efeito_fn(o, dur, func(kk: float):
			var t := kk * dur
			o.rotation = giro * t
			if t < 0.55:
				# arco: sobe e cai no chão
				var q := t / 0.55
				o.position = de + lado * q + Vector3(0, sobe * q - (sobe + de.y - chao_y + 0.05) * q * q, 0)
			elif t < 0.75:
				# quiquinho
				var q2 := (t - 0.55) / 0.2
				var pz := de + lado
				o.position = Vector3(pz.x, chao_y + 0.05 + 0.35 * sin(q2 * PI), pz.z)
			else:
				var alvo_o := heroi.position + Vector3(0, 0.95, 0)
				var q3 := (t - 0.75) / maxf(0.01, dur - 0.75)
				o.position = o.position.lerp(alvo_o, clampf(q3 * q3 * 0.7 + 0.1, 0.0, 1.0))
				o.scale = Vector3.ONE * (1.0 - 0.5 * q3))

# ---------- luta automática (para o grind) ----------
var auto_luta := false
var _auto_pausa := 0.0
var _auto_evitar := {}
var _auto_desvio := Vector2.ZERO
var _auto_desvio_ate := 0.0
var _auto_marca_t := 0.0
var _auto_marca_p := Vector3.ZERO
func _auto_mover() -> Vector2:
	if heroi.morto or (lugar == "vila" and cerco.is_empty()):
		return Vector2.ZERO
	var hp := heroi.position
	var m: Monstro = alvo if (alvo and is_instance_valid(alvo) and alvo.vivo() and alvo.position.distance_to(hp) < 20.0) else null
	if m == null:
		var md := 18.0 if lugar != "masmorra" else 40.0
		for x in monstros:
			if x.vivo():
				var dd: float = x.position.distance_to(hp)
				if dd < md:
					md = dd
					m = x
	if m == null:
		# ninguém perto: vai ao ninho mais perto que ela aguenta
		var melhor = null
		var mdn := 150.0
		for n in mapa.ninhos:
			if n.get("chefe", false) or int(n.nv) > int(E.s.nivel) + 4 or agora() < float(_auto_evitar.get(n.pos, 0.0)):
				continue
			var dn: float = Vector2(n.pos.x - hp.x, n.pos.z - hp.z).length()
			if dn > 5.0 and dn < mdn:
				mdn = dn
				melhor = n
		if melhor == null:
			return Vector2.ZERO
		# empacou (pedra, rio): desvia um pouco e esquece esse ninho por um tempo
		var t0 := agora()
		if t0 < _auto_desvio_ate:
			return _auto_desvio
		if t0 > _auto_marca_t + 2.5:
			if hp.distance_to(_auto_marca_p) < 1.0:
				_auto_evitar[melhor.pos] = t0 + 25.0
				var a := randf() * TAU
				_auto_desvio = Vector2(cos(a), sin(a))
				_auto_desvio_ate = t0 + 1.2
			_auto_marca_t = t0
			_auto_marca_p = hp
		var dir_n := Vector3(melhor.pos.x - hp.x, 0, melhor.pos.z - hp.z).normalized().rotated(Vector3.UP, -cam_yaw)
		return Vector2(dir_n.x, dir_n.z)
	alvo = m
	var st := E.stats()
	var d := Vector2(m.position.x - hp.x, m.position.z - hp.z).length()
	var alcance := 8.0 if E.arma_tipo() == "cajado" else 1.6 + m.raio
	if d > alcance:
		var dir := Vector3(m.position.x - hp.x, 0, m.position.z - hp.z).normalized().rotated(Vector3.UP, -cam_yaw)
		return Vector2(dir.x, dir.z)
	if heroi.ocupado():
		return Vector2.ZERO
	var t := agora()
	if E.s.hp < st.hp * 0.35 and t >= cooldowns.get("pocao", 0.0) and (E.qtd("pocao_vida") + E.qtd("pocao_vida_g")) > 0:
		usar_pocao()
		return Vector2.ZERO
	# golpe supremo cheio: solta em chefe/elite ou quando há vários por perto
	if supremo >= 100.0 and E.s.nivel >= 5:
		var perto := 0
		for mm in monstros:
			if mm.vivo() and Vector2(mm.position.x - hp.x, mm.position.z - hp.z).length() < 7.0:
				perto += 1
		if m.chefe or m.elite or perto >= 3:
			golpe_supremo()
			return Vector2.ZERO
	var habs: Array = hud.habilidades()
	for i in habs.size():
		var h: Dictionary = habs[i]
		if E.s.nivel < h.nv or t < cooldowns.get(h.id, 0.0) or E.s.mp < h.mp:
			continue
		if h.id == "cura" and E.s.hp > st.hp * 0.55:
			continue
		habilidade(i)
		return Vector2.ZERO
	_virar(m.position)
	atacar()
	return Vector2.ZERO


# ---------- horda: de tempos em tempos um bando ataca um ponto do mundo ----------
var horda := {}
var _horda_prox := 0.0
func _horda_tick(t: float) -> void:
	if horda.is_empty():
		if t < _horda_prox or titulo:
			return
		var hp := heroi.position
		var cands := []
		for n in mapa.ninhos:
			if n.get("chefe", false) or n.get("guarda", false):
				continue
			var dn: float = Vector2(n.pos.x - hp.x, n.pos.z - hp.z).length()
			if dn > 25.0 and dn < 110.0 and int(n.nv) <= int(E.s.nivel) + 6:
				cands.append(n)
		if cands.is_empty():
			_horda_prox = t + 60.0
			return
		var n0: Dictionary = cands.pick_random()
		var nv: int = clampi(int(n0.nv) + 2, 1, D.NIVEL_MAX)
		var lista: Array = D.MUNDOS[tier].monstros
		var bichos := []
		for k in 10:
			var a := TAU * k / 10.0 + randf() * 0.3
			var p: Vector3 = mapa.limitar(n0.pos + Vector3(cos(a), 0, sin(a)) * randf_range(2.0, 7.0), 0.8)
			var m := _criar_monstro(lista.pick_random(), nv, p, false, k < 2)
			bichos.append(m)
		horda = {"pos": n0.pos, "bichos": bichos, "fim": t + 240.0, "nv": nv}
		hud.faixa("HORDA!", ("Um bando apareceu na ilha: veja o ponto vermelho no mapa" if lugar == "livre" else "Um bando apareceu perto de %s: veja o ponto vermelho no mapa" % mapa.zona_em(Vector2(n0.pos.x, n0.pos.z))), Color(1, 0.4, 0.3))
		E.aviso("Horda de monstros! Derrote todos para ganhar um baú de prêmio.", Color(1, 0.5, 0.35))
		som("esp_pisao", 0.7)
		return
	var vivos := 0
	for m in horda.bichos:
		if is_instance_valid(m) and m.vivo():
			vivos += 1
	horda["vivos"] = vivos
	if vivos == 0:
		var nv: int = horda.nv
		var ouro := int(D.ouro_monstro(nv) * 40.0)
		E.s.ouro = int(E.s.ouro) + ouro
		_saque_mat("essencia", 3)
		_saque_mat("frag_%d" % clampi(tier, 0, 5), 4)
		var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
		var it := E.gerar_equip(bases.pick_random(), nv, E.sortear_rar(1.0 + E.stats().sorte / 100.0))
		if E.dar_equip(it):
			E.aviso("Pegou: " + E.nome_item(it), E.cor_item(it), it)
			_feixe_saque(heroi.position + _frente() * 1.5, E.cor_item(it), int(it.rar))
		hud.faixa("HORDA VENCIDA", "+%d ouro, essências, fragmentos e um equipamento" % ouro, Color(0.6, 1.0, 0.5))
		som("nivel")
		horda = {}
		_horda_prox = t + randf_range(360.0, 540.0)
	elif t > float(horda.fim):
		for m in horda.bichos:
			if is_instance_valid(m) and m.vivo() and m.position.distance_to(heroi.position) > 30.0:
				monstros.erase(m)
				m.queue_free()
		E.aviso("A horda foi embora.", Color(0.8, 0.8, 0.8))
		horda = {}
		_horda_prox = t + 300.0


# ---------- dicas do primeiro jogo ----------
const DICAS := ["Arraste o dedo do lado esquerdo para andar. Do lado direito, gira a câmera.",
	"Explore a ilha: árvore, pedra e bicho estão por toda parte.",
	"Chegue perto de um monstro e toque em Atacar.",
	"Use os botões de habilidade e Rolar para desviar dos golpes.",
	"Dica: o botão AUTO caça sozinho para você treinar."]
var _andou := 0.0
var _pos_dica := Vector3.ZERO
func dica_atual() -> String:
	var i: int = int(E.s.get("dica", 99))
	if titulo or i >= DICAS.size():
		return ""
	var feito := false
	match i:
		0:
			_andou += heroi.position.distance_to(_pos_dica) if _pos_dica != Vector3.ZERO else 0.0
			_pos_dica = heroi.position
			feito = _andou > 8.0
		1: feito = lugar != "vila"
		2: feito = int(E.s.abates) >= 1
		3: feito = int(E.s.abates) >= 6
		4: feito = auto_luta or int(E.s.abates) >= 20
	if feito:
		E.s.dica = i + 1
		_pos_dica = Vector3.ZERO
		return ""
	return DICAS[i]


# ---------- pesca (ponta do cais do lago) ----------
var pesca := {}
var _vara: Node3D
var _boia: Node3D
func _pescar_comecar(e: Dictionary) -> void:
	if not pesca.is_empty():
		return
	var dir2: Vector2 = mapa.pontos.get("pesca_dir", Vector2(0, 1))
	var dir := Vector3(dir2.x, 0, dir2.y)
	if e.get("frente", false): # na beira da ilha: para onde ela está olhando
		dir = Vector3(sin(heroi.rotation.y), 0, cos(heroi.rotation.y))
	heroi.position = Vector3(e.pos.x, heroi.position.y, e.pos.z)
	heroi.rotation.y = atan2(dir.x, dir.z)
	heroi.acao("arremesso", 0.9, 1.3)
	som("pesca_lanca")
	heroi.mostrar_arma(false)
	# vara
	_vara = Node3D.new()
	var cano := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.012
	cm.bottom_radius = 0.03
	cm.height = 2.4
	cano.mesh = cm
	var mv := StandardMaterial3D.new()
	mv.albedo_color = Color(0.35, 0.22, 0.12)
	cano.material_override = mv
	cano.position = Vector3(0, 1.1, 0)
	_vara.add_child(cano)
	heroi.mao.add_child(_vara)
	_vara.rotation_degrees = Vector3(70, 0, 0)
	# boia
	_boia = MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.18
	sm.height = 0.36
	(_boia as MeshInstance3D).mesh = sm
	var mb := StandardMaterial3D.new()
	mb.albedo_color = Color(0.95, 0.2, 0.15)
	mb.emission_enabled = true
	mb.emission = Color(0.6, 0.1, 0.05)
	(_boia as MeshInstance3D).material_override = mb
	add_child(_boia)
	var agua := heroi.position + (dir * float(e.dist) if e.has("dist") else dir * 9.0 + Vector3(dir.z, 0, -dir.x) * 1.8)
	agua.y = mapa.nivel_agua + 0.15
	_boia.position = agua
	_boia.visible = false
	var t := agora()
	pesca = {"fase": "lanca", "ate": t + 0.8, "agua": agua}
	coletando = {}
	auto_luta = false

func _pescar_parar() -> void:
	pesca = {}
	if _vara and is_instance_valid(_vara):
		_vara.queue_free()
	if _boia and is_instance_valid(_boia):
		_boia.queue_free()
	_vara = null
	_boia = null
	if heroi:
		heroi.mostrar_arma(true)

func _pesca_tick(t: float) -> void:
	if pesca.is_empty():
		return
	# mexeu o joystick ou abriu menu: larga a pesca
	if mover.length() > 0.3 or heroi.morto or em_luta_ate > t:
		_pescar_parar()
		return
	var agua: Vector3 = pesca.agua
	match String(pesca.fase):
		"lanca":
			if t >= float(pesca.ate):
				_boia.visible = true
				som("pesca_splash", 1.2)
				_particulas(agua, Color(0.8, 0.9, 1.0), 10, 2.0, 0.5, 0.1, -6.0, 60.0)
				pesca.fase = "espera"
				pesca.ate = t + randf_range(2.5, 7.0)
		"espera":
			_boia.position = agua + Vector3(0, sin(t * 3.0) * 0.03, 0)
			if t >= float(pesca.ate):
				pesca.fase = "fisgou"
				pesca.ate = t + 1.1
				som("pesca_boia")
				_particulas(agua, Color(0.8, 0.9, 1.0), 16, 3.0, 0.5, 0.12, -6.0, 50.0)
				_numero(agua + Vector3(0, 0.8, 0), "!", Color(1, 0.9, 0.3), 2.0)
		"fisgou":
			_boia.position = agua + Vector3(0, -0.12 + sin(t * 25.0) * 0.05, 0)
			if t >= float(pesca.ate):
				E.aviso("O peixe escapou...", Color(0.8, 0.8, 0.8))
				pesca.fase = "espera"
				pesca.ate = t + randf_range(2.5, 6.0)

func _pescar_puxar() -> void:
	if pesca.is_empty():
		return
	var t := agora()
	if pesca.fase == "fisgou":
		var sorte: float = E.stats().sorte
		# do barco, em mar aberto, os peixes grandes e raros aparecem três vezes mais
		var mar: float = 3.0 if _no_barco() else 1.0
		var total := 0.0
		for p in D.PEIXES:
			total += float(p[1]) * (1.0 + (sorte / 100.0 if int(p[1]) < 20 else 0.0)) * (mar if int(p[1]) < 20 else 1.0)
		var r := randf() * total
		var id: String = D.PEIXES[0][0]
		for p in D.PEIXES:
			r -= float(p[1]) * (1.0 + (sorte / 100.0 if int(p[1]) < 20 else 0.0)) * (mar if int(p[1]) < 20 else 1.0)
			if r <= 0.0:
				id = p[0]
				break
		som("pesca_molinete")
		heroi.acao("arremesso", 0.6, 1.6, 0.05, 0.4)
		if E.dar_item(id, 1):
			E.aviso("Pescou: %s!" % D.ITENS[id].nome, D.ITENS[id].cor)
			_numero(heroi.position + Vector3(0, 2.2, 0), D.ITENS[id].nome, D.ITENS[id].cor, 1.2)
			E.missao_evento("pescar", tier, 1)
			E.s.contas["peixes"] = int(E.s.contas.get("peixes", 0)) + 1
			if construcao:
				construcao._contar("peixes")
		if randf() < 0.04:
			_saque_mat("essencia", 1)
		pesca.fase = "lanca"
		pesca.ate = t + 0.9
		_boia.visible = false
	elif pesca.fase == "espera":
		E.aviso("Cedo demais! Espere a boia afundar.", Color(1, 0.6, 0.4))
		pesca.ate = t + randf_range(2.5, 6.0)


# ---------- companheiro (filhote que segue e ataca o alvo dela) ----------
var pet: Monstro = null
var _pet_dados: Array = []
var _pet_bate := 0.0
# ---------- mercenário contratado na vila: luta ao lado dela enquanto durar o contrato ----------
var merc: Monstro = null
var _merc_dados := []
var _merc_bate := 0.0
var _merc_esp := 0.0
func trocar_merc() -> void:
	if merc and is_instance_valid(merc):
		merc.queue_free()
	merc = null
	_merc_dados = E.merc_ativo()
	if _merc_dados.is_empty() or titulo:
		return
	merc = Monstro.new()
	merc.montar(String(_merc_dados[2]), int(E.s.nivel))
	merc.nome = String(_merc_dados[1])
	add_child(merc)
	merc.position = heroi.position - _frente() * 1.5 - Vector3(1.2, 0, 0)
	merc.position.y = mapa.chao(merc.position)
	merc.casa = merc.position

func _merc_tick(dt: float, t: float) -> void:
	if merc == null or not is_instance_valid(merc):
		return
	if E.merc_ativo().is_empty():
		E.aviso("O contrato de %s acabou. Ela volta para a vila." % merc.nome if String(_merc_dados[0]) == "brenna" else "O contrato de %s acabou. Ele volta para a vila." % merc.nome, Color(0.85, 0.8, 0.7))
		_particulas(merc.position + Vector3(0, 1.0, 0), Color(1, 1, 1), 12, 2.0, 0.5, 0.1, -2.0, 90.0)
		merc.queue_free()
		merc = null
		return
	var hp := heroi.position
	if merc.position.distance_to(hp) > 25.0:
		merc.position = hp - _frente() * 1.5 - Vector3(1.2, 0, 0)
		merc.position.y = mapa.chao(merc.position)
		return
	var m: Monstro = alvo if (alvo and is_instance_valid(alvo) and alvo.vivo() and t < em_luta_ate and alvo.position.distance_to(hp) < 14.0) else null
	if m:
		var d := Vector2(m.position.x - merc.position.x, m.position.z - merc.position.z).length()
		if d > m.raio + merc.raio + 0.7:
			_andar_monstro(merc, m.position, 6.0, dt, "correr", 1.1)
		else:
			_virar_monstro(merc, m.position, dt)
			var base: float = E.stats().atk * float(_merc_dados[3])
			if t >= _merc_esp:
				_merc_esp = t + 10.0
				_numero(merc.position + Vector3(0, 2.2, 0), String(_merc_dados[5]).split(":")[0], Color(0.75, 0.85, 1.0), 0.9)
				merc.tocar_golpe("atacar", 0.55)
				if String(_merc_dados[0]) == "brenna":
					for k in 2:
						_agendar(t + 0.4 + k * 0.3, func():
							if is_instance_valid(m) and m.vivo(): _bater(m, base * 1.3, false, false))
				else:
					buffs["grito"] = maxf(float(buffs.get("grito", 0.0)), t + 8.0)
					_onda(merc.position, 4.0, Color(1, 0.6, 0.3))
				_merc_bate = t + 1.4
			elif t >= _merc_bate:
				_merc_bate = t + 1.25
				merc.tocar_golpe("atacar", 0.55)
				_agendar(t + 0.45, func():
					if is_instance_valid(m) and m.vivo() and merc and is_instance_valid(merc):
						_bater(m, base, false, false))
			elif not merc.anim or not merc.anim.is_playing() or merc.anim.current_animation == merc.nomes.get("correr", ""):
				merc.tocar("idle")
	else:
		var lugar_m := hp - _frente() * 1.6 - Vector3(_frente().z, 0, -_frente().x) * 1.3
		if merc.position.distance_to(lugar_m) > 1.2:
			var corre := merc.position.distance_to(lugar_m) > 4.0
			_andar_monstro(merc, lugar_m, 6.5 if corre else 3.0, dt, "correr" if corre else "andar", 1.1 if corre else 1.0)
		else:
			merc.tocar("idle")

func contratar_merc(id: String) -> void:
	for x in D.MERCENARIOS:
		if x[0] != id:
			continue
		var p := E.merc_preco(x)
		if int(E.s.ouro) < p:
			E.aviso("Ouro insuficiente", Color(1, 0.4, 0.3))
			return
		E.s.ouro = int(E.s.ouro) - p
		var agora_s := int(Time.get_unix_time_from_system())
		var m: Dictionary = E.s.get("merc", {})
		# recontratar o mesmo soma o tempo
		var base_t: int = int(m.get("ate", 0)) if m.get("id", "") == id and int(m.get("ate", 0)) > agora_s else agora_s
		E.s["merc"] = {"id": id, "ate": base_t + D.MERC_MIN * 60}
		E.salvar()
		som("moedas")
		trocar_merc()
		E.aviso("%s vai lutar com você por mais %d minutos." % [x[1], D.MERC_MIN], Color(0.7, 0.9, 1.0))

func trocar_pet() -> void:
	if pet and is_instance_valid(pet):
		pet.queue_free()
	pet = null
	_pet_dados = []
	var id: String = E.s.get("pet", "")
	if id == "" or titulo:
		return
	for pt in D.PETS:
		if pt[0] == id:
			_pet_dados = pt
	if _pet_dados.is_empty():
		return
	pet = Monstro.new()
	var pnv := E.pet_nivel(id)
	pet.fator_tam = float(_pet_dados[5]) * (1.0 + 0.025 * pnv)
	pet.montar(_pet_dados[1], int(E.s.nivel))
	pet.nome = "%s · Nv %d" % [_pet_dados[2], pnv]
	add_child(pet)
	pet.position = heroi.position - _frente() * 1.5 + Vector3(1.0, 0, 0)
	pet.position.y = mapa.chao(pet.position)
	pet.casa = pet.position

# golpe especial de cada companheiro (a cada 9 s de luta)
var _pet_especial := 0.0
const PET_ESPECIAL := {"raptor": "Mordidas Velozes", "tricera": "Investida", "trex": "Rugido", "parassauro": "Canto Curativo",
	"estegossauro": "Cauda de Espinhos", "apatossauro": "Pisão Colossal"}
func _pet_golpe_especial(m: Monstro, t: float) -> void:
	var pid := String(_pet_dados[0])
	var base: float = E.stats().atk * (float(_pet_dados[4]) + 0.01 * E.pet_nivel(pid))
	pet.tocar_golpe("atacar", 0.3)
	_numero(pet.position + Vector3(0, pet.alt_m + 0.4, 0), PET_ESPECIAL.get(pid, "Especial"), Color(0.6, 1.0, 0.6), 0.9)
	match pid:
		"raptor":
			for k in 3:
				_agendar(t + 0.2 + k * 0.22, func():
					if is_instance_valid(m) and m.vivo(): _bater(m, base * 0.7, false, false))
		"tricera":
			_agendar(t + 0.3, func():
				if is_instance_valid(m) and m.vivo():
					_bater(m, base * 1.8, true, false)
					if not m.chefe:
						_empurrar(m, pet.position, 3.0)
						m.atordoado_ate = agora() + 1.2)
		"trex":
			_onda(pet.position, 6.0, Color(1, 0.6, 0.3))
			_tremer(0.15)
			for x in monstros:
				if x.vivo() and x.position.distance_to(pet.position) < 6.0 and not x.chefe:
					x.atordoado_ate = t + 1.5
			_bater(m, base * 1.2, false, false)
		"parassauro":
			var cura: float = E.stats().hp * 0.08
			E.s.hp = minf(E.stats().hp, E.s.hp + cura)
			_numero(heroi.position + Vector3(0, 2.0, 0), "+%d" % int(cura), Color(0.4, 1.0, 0.5), 1.0)
			_particulas(heroi.position + Vector3(0, 1.0, 0), Color(0.5, 1.0, 0.6), 14, 2.0, 0.6, 0.1, -1.0, 90.0)
		"estegossauro":
			_onda(pet.position, 4.0, Color(0.7, 1.0, 0.5))
			for x in monstros:
				if x.vivo() and x.position.distance_to(pet.position) < 4.0:
					_bater(x, base * 1.5, false, false)
		"apatossauro":
			_agendar(t + 0.35, func():
				if pet == null or not is_instance_valid(pet):
					return
				_impacto(pet.position, Color(0.9, 0.75, 0.5), 5.0)
				_tremer(0.25)
				for x in monstros:
					if x.vivo() and x.position.distance_to(pet.position) < 5.0:
						_bater(x, base * 2.0, true, false))
		_:
			_bater(m, base * 1.5, false, false)

func _pet_tick(dt: float, t: float) -> void:
	if pet == null or not is_instance_valid(pet):
		return
	var hp := heroi.position
	var dh := pet.position.distance_to(hp)
	if dh > 25.0:
		# ficou muito para trás: aparece do lado dela
		pet.position = hp - _frente() * 1.5
		pet.position.y = mapa.chao(pet.position)
		_particulas(pet.position + Vector3(0, 0.4, 0), Color(1, 1, 1), 10, 2.0, 0.4, 0.1, -2.0, 90.0)
		return
	var m: Monstro = alvo if (alvo and is_instance_valid(alvo) and alvo.vivo() and t < em_luta_ate and alvo.position.distance_to(hp) < 14.0) else null
	if m:
		var d := Vector2(m.position.x - pet.position.x, m.position.z - pet.position.z).length()
		if d > m.raio + pet.raio + 0.6:
			_andar_monstro(pet, m.position, 6.5, dt, "correr", 1.3)
		else:
			_virar_monstro(pet, m.position, dt)
			if t >= _pet_especial:
				_pet_especial = t + 9.0
				_pet_golpe_especial(m, t)
			elif t >= _pet_bate:
				_pet_bate = t + 1.1
				pet.tocar_golpe("atacar", 0.3)
				_agendar(t + 0.3, func():
					if is_instance_valid(m) and m.vivo() and pet and is_instance_valid(pet):
						_bater(m, E.stats().atk * (float(_pet_dados[4]) + 0.01 * E.pet_nivel(String(_pet_dados[0])))))
			elif not pet.anim or not pet.anim.is_playing() or pet.anim.current_animation == pet.nomes.get("correr", ""):
				pet.tocar("idle")
	else:
		# segue um pouco atrás e ao lado
		var lugar_p := hp - _frente() * 1.6 + Vector3(_frente().z, 0, -_frente().x) * 1.2
		if pet.position.distance_to(lugar_p) > 1.2:
			var corre := pet.position.distance_to(lugar_p) > 4.0
			_andar_monstro(pet, lugar_p, 6.5 if corre else 3.0, dt, "correr" if corre else "andar", 1.2 if corre else 1.0)
		else:
			pet.tocar("idle")


# ---------- tempo de cada mundo: de vez em quando o céu muda e algo rende mais ----------
# [nome, aviso, cor do céu/névoa, partícula, quanto escurece]
const TEMPOS := [
	["chuva", "Começou a chover: as ervas rendem o dobro", Color(0.42, 0.45, 0.5), "chuva", 1.0],
	["chuva", "Tempestade na floresta: as ervas rendem o dobro", Color(0.36, 0.4, 0.44), "chuva", 1.0],
	["areia", "Tempestade de areia: a mineração rende o dobro", Color(0.78, 0.6, 0.38), "areia", 0.6],
	["nevasca", "Nevasca: o corte de árvores rende o dobro", Color(0.78, 0.82, 0.9), "neve", 0.5],
	["cinzas", "Chuva de cinzas: +25% de experiência", Color(0.35, 0.25, 0.22), "cinzas", 0.8],
	["astral", "Aurora astral: gemas aparecem 3 vezes mais", Color(0.55, 0.4, 0.85), "astral", 0.3],
]
var _chuva_prox := 0.0
var _chuva_ate := 0.0
var _chuva_no: GPUParticles3D
var _trovao_t := 0.0
const NPC_S = preload("res://npc.gd")

# a Yukmei vira a cabeça para o monstro que ela enfrenta, ou para um bicho/morador perto
var _olhar_y: LookAtModifier3D
var _ponto_olhar_y: Node3D
func _yukmei_olha(dt: float) -> void:
	if _olhar_y == null or not is_instance_valid(_olhar_y):
		var bone: String = heroi.cabeca.bone_name if heroi.cabeca else "J_Bip_C_Head"
		if heroi.esq == null or heroi.esq.find_bone(bone) < 0:
			return
		_ponto_olhar_y = Node3D.new()
		add_child(_ponto_olhar_y)
		_olhar_y = LookAtModifier3D.new()
		_olhar_y.bone_name = bone
		_olhar_y.forward_axis = SkeletonModifier3D.BONE_AXIS_PLUS_Z
		_olhar_y.use_angle_limitation = true
		_olhar_y.symmetry_limitation = true
		_olhar_y.primary_limit_angle = deg_to_rad(110.0)
		_olhar_y.secondary_limit_angle = deg_to_rad(55.0)
		_olhar_y.duration = 0.0
		_olhar_y.influence = 0.0
		heroi.esq.add_child(_olhar_y)
		# antes das molas do cabelo, senão o cabelo fica para trás quando a cabeça vira
		var primeiro := -1
		for c in heroi.esq.get_children():
			if c is SpringBoneSimulator3D:
				primeiro = c.get_index()
				break
		if primeiro >= 0:
			heroi.esq.move_child(_olhar_y, primeiro)
		_olhar_y.target_node = _olhar_y.get_path_to(_ponto_olhar_y)
	var quem: Node3D = null
	if alvo and is_instance_valid(alvo) and alvo.vivo() and alvo.position.distance_to(heroi.position) < 14.0:
		quem = alvo
	else:
		var melhor := 9.0
		for m in monstros:
			if is_instance_valid(m) and m.vivo() and m.visible:
				var dm: float = m.position.distance_to(heroi.position)
				if dm < melhor:
					melhor = dm
					quem = m
		if quem == null:
			for n in mapa.moradores:
				var dn: float = n.position.distance_to(heroi.position)
				if dn < minf(melhor, 6.0):
					melhor = dn
					quem = n
	var quer := 0.0
	if quem and not heroi.morto:
		var alt: float = (quem as Monstro).altura_cabeca() * 0.8 if quem is Monstro else 1.55
		_ponto_olhar_y.global_position = quem.global_position + Vector3(0, alt, 0)
		var fr := Vector3(sin(heroi.rotation.y), 0, cos(heroi.rotation.y))
		var dv := quem.global_position - heroi.global_position
		dv.y = 0.0
		if dv.length() > 0.6 and fr.dot(dv.normalized()) > -0.25:
			quer = 0.8
	_olhar_y.influence = move_toward(_olhar_y.influence, quer, dt * 2.0)
var _alvo_olhar: Node3D

# ================= vento no cabelo e na roupa (molas do VRM) =================
# rajada suave que vem e vai; mais forte na chuva, na neve e no alto; a cavalo/correndo o cabelo voa para trás
var _molas: Array = []
var _molas_ult := Vector3.ZERO
func _vento_cabelo(t: float) -> void:
	if _molas.is_empty() or not is_instance_valid(_molas[0]):
		_molas = heroi.find_children("*", "SpringBoneSimulator3D", true, false)
		if _molas.is_empty():
			return
	var vel := (heroi.position - _molas_ult) / maxf(get_process_delta_time(), 0.001)
	_molas_ult = heroi.position
	vel.y = 0.0
	if vel.length() > 30.0:
		vel = Vector3.ZERO
	var f := Vector3.ZERO
	if lugar != "masmorra":
		var base := 0.12 + mapa.chuva * 0.35 + (0.25 if tier in [3, 4] else 0.0)
		var rajada := 0.5 + 0.5 * sin(t * 0.7) * sin(t * 1.9 + 1.3)
		var dir := Vector3(cos(t * 0.05), 0, sin(t * 0.05) * 0.6 + 0.4).normalized()
		f = dir * base * (0.4 + rajada)
	f += -vel * 0.045
	f = f.limit_length(1.1)
	for sim in _molas:
		if is_instance_valid(sim):
			(sim as SpringBoneSimulator3D).external_force = f

# parada dentro d'água: marolas saindo das pernas de tempos em tempos
var _marola_t := 0.0
func _marola_parada(t: float) -> void:
	if t < _marola_t or lugar == "masmorra" or mapa == null or mapa.lava or heroi.montado:
		return
	_marola_t = t + 1.1
	var p := heroi.position
	if mapa.na_agua(p):
		_onda(Vector3(p.x, mapa.nivel_agua - 0.1, p.z), 0.7, Color(0.8, 0.92, 1.0))

# goteiras na masmorra: gota cai do escuro, respinga no chão com um "plic"
var _goteira_t := 3.0
static var _mat_gota: StandardMaterial3D
func _goteiras(t: float) -> void:
	if t < _goteira_t or lugar != "masmorra" or titulo:
		return
	_goteira_t = t + randf_range(1.2, 3.5)
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw + randf_range(-0.8, 0.8))
	var q: Vector3 = mapa.limitar(heroi.position + fw * randf_range(2.5, 9.0), 0.4)
	q.y = mapa.chao(q)
	if _mat_gota == null:
		_mat_gota = StandardMaterial3D.new()
		_mat_gota.albedo_color = Color(0.75, 0.85, 1.0, 0.8)
		_mat_gota.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_mat_gota.emission_enabled = true
		_mat_gota.emission = Color(0.35, 0.45, 0.6)
		_mat_gota.metallic_specular = 1.0
		_mat_gota.roughness = 0.05
	var gota := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.035
	sm.height = 0.16
	sm.radial_segments = 6
	sm.rings = 3
	gota.mesh = sm
	gota.material_override = _mat_gota
	gota.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mapa.add_child(gota)
	gota.position = q + Vector3(0, 4.2, 0)
	var tw: Tween = gota.create_tween()
	tw.tween_property(gota, "position", q + Vector3(0, 0.04, 0), 0.9).set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD)
	tw.tween_callback(func():
		var r := _fx_part("circle_05", Color(0.8, 0.9, 1.0, 0.75), 5, 0.35, 0.06, 1.4, Vector3(0, -9.0, 0), 35.0, false)
		r.position = q + Vector3(0, 0.05, 0)
		add_child(r)
		r.emitting = true
		efeitos.append({"no": r, "vida": 0.5, "tipo": "fixo"})
		if E.s.get("sons_on", true) and sons.has("pesca_boia"):
			var sp := AudioStreamPlayer3D.new()
			sp.stream = (sons["pesca_boia"] as AudioStreamPlayer).stream
			sp.unit_size = 3.0
			sp.max_distance = 18.0
			sp.volume_db = -8.0
			sp.pitch_scale = randf_range(1.8, 2.4)
			add_child(sp)
			sp.global_position = q
			sp.play()
			sp.finished.connect(sp.queue_free)
		gota.queue_free())

# Picos de Geada: rajada de vento levanta a neve do chão e varre a frente da câmera, com o vento assobiando mais alto
var _rajada_t := 12.0
var _rajada_ate := 0.0
func _rajadas_neve(t: float) -> void:
	if t < _rajada_t or lugar != "mundo" or tier != 3 or titulo:
		return
	_rajada_t = t + randf_range(14.0, 28.0)
	_rajada_ate = t + 4.0
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw)
	var lado := Vector3(fw.z, 0, -fw.x) * (1.0 if randf() < 0.5 else -1.0)
	var pt := _fx_part("smoke_04", Color(0.95, 0.97, 1.0, 0.55), [18, 30, 44][E.graficos()], 2.2, 1.6, 9.0, Vector3(0, 0.25, 0), 8.0, false)
	pt.one_shot = false
	pt.explosiveness = 0.0
	pt.direction = lado + Vector3(0, 0.12, 0)
	pt.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	pt.emission_box_extents = Vector3(absf(fw.x) * 7.0 + 0.5, 0.4, absf(fw.z) * 7.0 + 0.5)
	pt.damping_min = 0.5
	pt.damping_max = 1.5
	var curva := Curve.new()
	curva.add_point(Vector2(0, 0.6))
	curva.add_point(Vector2(1, 1.8))
	pt.scale_amount_curve = curva
	mapa.add_child(pt)
	var c := heroi.position + fw * 5.0 - lado * 9.0
	pt.global_position = Vector3(c.x, mapa.altura(c.x, c.z) + 0.4, c.z)
	pt.emitting = true
	var tw: Tween = pt.create_tween()
	tw.tween_interval(2.6)
	tw.tween_callback(func(): pt.emitting = false)
	tw.tween_interval(2.4)
	tw.tween_callback(pt.queue_free)

# tremor de terra nas Terras Vulcânicas: o chão ronca, a tela sacode, cai pedra e sobe brasa
var _tremor_v_t := 40.0
func _tremor_vulcao(t: float) -> void:
	if t < _tremor_v_t or lugar != "mundo" or tier != 4 or titulo:
		return
	_tremor_v_t = t + randf_range(50.0, 90.0)
	if E.s.get("sons_on", true):
		var p := AudioStreamPlayer.new()
		p.stream = load("res://sons/amb_trovao.ogg")
		p.pitch_scale = 0.42
		p.volume_db = -2.0
		add_child(p)
		p.play(1.5)
		p.finished.connect(p.queue_free)
	var tw := create_tween()
	for k in 14:
		var f := 0.05 * sin(PI * float(k) / 13.0) + 0.012
		tw.tween_callback(func(): _tremer(f))
		tw.tween_interval(0.16)
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw)
	var tp := create_tween()
	tp.tween_interval(0.25)
	for k in 4:
		var c := heroi.position + fw.rotated(Vector3.UP, randf_range(-1.0, 1.0)) * randf_range(2.5, 6.0)
		c.y = mapa.altura(c.x, c.z)
		tp.tween_callback(func():
			_pedras(c, 3.0)
			_poeira(c + Vector3(0, 0.1, 0), Color(0.3, 0.25, 0.22, 1.0))
			var nv := _fx_part("smoke_04", Color(0.32, 0.27, 0.24, 0.7), [5, 8, 10][E.graficos()], 2.2, 1.4, 1.8, Vector3(0, 0.3, 0), 60.0, false)
			mapa.add_child(nv)
			nv.global_position = c + Vector3(0, 0.3, 0)
			nv.emitting = true
			var tn: Tween = nv.create_tween()
			tn.tween_interval(2.6)
			tn.tween_callback(nv.queue_free))
		tp.tween_interval(0.3)
	if heroi.has_method("expressao"):
		heroi.expressao("surpresa", 1.6)
	dizer(["A terra está tremendo!", "Opa! O vulcão acordou?"].pick_random(), true)
	var br := _fx_part("spark_04", Color(1.0, 0.42, 0.05, 1.0), [16, 26, 36][E.graficos()], 2.4, 0.22, 5.0, Vector3(0, -1.5, 0), 35.0, false)
	mapa.add_child(br)
	var cb := heroi.position + fw * 5.0
	br.global_position = Vector3(cb.x, mapa.altura(cb.x, cb.z) + 0.2, cb.z)
	br.emitting = true
	var tw2: Tween = br.create_tween()
	tw2.tween_interval(3.0)
	tw2.tween_callback(br.queue_free)

# bola de mato seco rolando pelo Deserto com o vento, quicando nas dunas
var _rolica_t := 12.0
var _malha_rolica: ArrayMesh
func _rolica(t: float) -> void:
	if t < _rolica_t or lugar != "mundo" or tier != 2 or titulo:
		return
	_rolica_t = t + randf_range(16.0, 32.0)
	if mapa.chuva > 0.3:
		return
	if _malha_rolica == null:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var r := RandomNumberGenerator.new()
		r.seed = 77
		for k in 64:
			# galhinho fino: caixa comprida torta dentro de uma bola
			var c := Vector3(r.randf_range(-1, 1), r.randf_range(-1, 1), r.randf_range(-1, 1)).normalized() * r.randf_range(0.1, 0.38)
			var d := Vector3(r.randf_range(-1, 1), r.randf_range(-1, 1), r.randf_range(-1, 1)).normalized()
			var L := r.randf_range(0.25, 0.5)
			var u := d.cross(Vector3.UP if absf(d.y) < 0.9 else Vector3.RIGHT).normalized() * 0.02
			var w := d.cross(u).normalized() * 0.02
			var a := c - d * L * 0.5
			var b := c + d * L * 0.5
			var cor := Color(0.55, 0.42, 0.26).lerp(Color(0.38, 0.28, 0.16), r.randf())
			var cantos := [[u, w], [w, -u], [-u, -w], [-w, u]]
			for cc in cantos:
				var p1: Vector3 = a + cc[0]
				var p2: Vector3 = a + cc[1]
				var p3: Vector3 = b + cc[1]
				var p4: Vector3 = b + cc[0]
				var n: Vector3 = (cc[0] + cc[1]).normalized()
				for v in [p1, p2, p3, p1, p3, p4]:
					st.set_color(cor)
					st.set_normal(n)
					st.add_vertex(v)
		_malha_rolica = st.commit()
		var m := StandardMaterial3D.new()
		m.vertex_color_use_as_albedo = true
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		m.roughness = 0.95
		_malha_rolica.surface_set_material(0, m)
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw)
	var lado := Vector3(-fw.z, 0, fw.x) * (1.0 if randf() < 0.5 else -1.0)
	var ini := heroi.position + fw * randf_range(3.5, 7.0) - lado * 13.0
	var vel := randf_range(4.0, 6.5)
	var dur := 28.0 / vel
	var o := MeshInstance3D.new()
	o.mesh = _malha_rolica
	var esc := randf_range(1.2, 1.7)
	o.scale = Vector3.ONE * esc
	add_child(o)
	var eixo := lado.cross(Vector3.UP).normalized() * -1.0
	var giro := 0.0
	var curva_l := Vector3(fw.x, 0, fw.z) * randf_range(-0.12, 0.12)
	_efeito_fn(o, dur, func(kk: float):
		var tt := kk * dur
		var p: Vector3 = ini + (lado + curva_l) * vel * tt
		var quique := absf(sin(tt * 3.4)) * 0.55 * (0.6 + 0.4 * sin(tt * 1.3))
		p.y = mapa.altura(p.x, p.z) + 0.4 * esc + quique
		o.position = p
		giro = tt * vel / (0.4 * esc)
		o.basis = Basis(eixo, giro).scaled(Vector3.ONE * esc))

# a Yukmei comenta o que acontece em volta: balãozinho em cima da cabeça
const FALAS_LUGAR := {
	"vila": ["Que bom estar em casa.", "A vila está animada hoje."],
	"livre": ["Minha ilha... tem tanto para construir.", "Que vento bom do mar.", "Será que tem minério nessa pedra?", "Uma fogueira ia bem agora."],
	0: ["Que dia bonito para caçar!", "Os Campos de Aurora... ar fresquinho."],
	1: ["Essa floresta é cheia de sons.", "Cuidado onde piso..."],
	2: ["Que calor! A areia queima.", "Água... preciso de água."],
	3: ["Brr! Que frio!", "Devia ter trazido um casaco."],
	4: ["O chão está fervendo!", "Cheiro de enxofre... argh."],
	5: ["Que lugar estranho... e lindo.", "Sinto o Véu bem perto daqui."],
}
var _balao_y: Label3D
var _balao_y_ate := 0.0
var _fala_y_prox := 0.0
var _fala_lugar := ""
var _choveu_falou := false
var _noite_falou := false
var _vida_falou := false
var _parada_pos := Vector3.ZERO
var _parada_desde := 0.0
func dizer(txt: String, forcar := false) -> void:
	var t := agora()
	if not forcar and t < _fala_y_prox:
		return
	_fala_y_prox = t + 25.0
	if _balao_y == null or not is_instance_valid(_balao_y):
		_balao_y = Label3D.new()
		_balao_y.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		_balao_y.font_size = 44
		_balao_y.pixel_size = 0.0055
		_balao_y.outline_size = 18
		_balao_y.width = 620.0
		_balao_y.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		_balao_y.modulate = Color(1, 0.9, 0.95)
		_balao_y.outline_modulate = Color(0.25, 0.04, 0.1, 0.95)
		_balao_y.no_depth_test = true
		if hud and hud.fonte_negrito:
			_balao_y.font = hud.fonte_negrito
		add_child(_balao_y)
	_balao_y.text = txt
	_balao_y.visible = true
	_balao_y_ate = t + 4.0

func _comentarios(t: float, st: Dictionary) -> void:
	if _balao_y and is_instance_valid(_balao_y) and _balao_y.visible:
		_balao_y.global_position = heroi.global_position + Vector3(0, 2.15 * heroi.scale.y, 0)
		var resta := _balao_y_ate - t
		_balao_y.modulate.a = clampf(resta / 0.5, 0.0, 1.0)
		_balao_y.outline_modulate.a = _balao_y.modulate.a * 0.95
		if resta <= 0.0:
			_balao_y.visible = false
	if titulo or heroi.morto or lugar == "masmorra" or not cerco.is_empty():
		return
	if t - _chegou_em < 6.5:
		return
	var aqui := "vila" if lugar == "vila" else "%s%d" % [lugar, tier]
	if aqui != _fala_lugar:
		_fala_lugar = aqui
		_choveu_falou = false
		_noite_falou = false
		var lista: Array = FALAS_LUGAR.get(lugar if lugar in ["vila", "livre"] else tier, [])
		if not lista.is_empty() and randf() < 0.7:
			dizer(lista.pick_random(), true)
		return
	# parada um tempão: lembra a próxima missão (ajuda quem se perde)
	if heroi.position.distance_to(_parada_pos) > 0.6 or t < em_luta_ate:
		_parada_pos = heroi.position
		_parada_desde = t
	elif t - _parada_desde > 30.0 and not ui.aberto():
		_parada_desde = t + 60.0
		var mi := E.missao_atual()
		if not mi.is_empty():
			dizer("Próximo passo: " + String(mi.t).left(1).to_lower() + String(mi.t).substr(1), true)
	if not (lugar in ["mundo", "livre"]):
		return
	if chovendo() and not _choveu_falou:
		_choveu_falou = true
		var ft: Array = [["Começou a chover!", "Vou ficar encharcada..."], ["Que tempestade!", "Vou ficar encharcada..."],
			["Areia nos olhos!", "Que tempestade de areia..."], ["Que nevasca!", "Não sinto meus dedos..."],
			["Está chovendo cinza...", "Cof, cof... essa fumaça!"], ["O céu está brilhando!", "Que aurora linda..."]][clampi(tier, 0, 5)]
		dizer(ft.pick_random())
	if mapa.noite > 0.7 and not _noite_falou:
		_noite_falou = true
		dizer(["Já escureceu... de noite rende mais experiência.", "Olha as estrelas!"].pick_random())
	var hp_frac: float = float(E.s.hp) / maxf(1.0, float(st.hp))
	if hp_frac < 0.25 and not _vida_falou and t < em_luta_ate:
		_vida_falou = true
		heroi.expressao("dor", 1.5)
		dizer(["Ai! Preciso me curar!", "Essa doeu..."].pick_random(), true)
	elif hp_frac > 0.6:
		_vida_falou = false

# redemoinho de areia andando pelo Deserto de dia (coluna de poeira girando)
var _redem_t := 20.0
func _redemoinhos(t: float) -> void:
	if t < _redem_t or lugar != "mundo" or tier != 2 or titulo:
		return
	_redem_t = t + randf_range(18.0, 35.0)
	if mapa.noite > 0.5 or mapa.chuva > 0.3:
		return
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw + randf_range(-0.7, 0.7))
	var ini := heroi.position + fw * randf_range(12.0, 22.0)
	var dir := Vector3(1, 0, 0).rotated(Vector3.UP, randf() * TAU)
	var pt := _fx_part("smoke_04", Color(0.6, 0.45, 0.3, 0.75), [20, 30, 42][E.graficos()], 2.6, 1.4, 2.6, Vector3(0, 1.2, 0), 12.0, false)
	pt.one_shot = false
	pt.explosiveness = 0.0
	pt.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	pt.emission_ring_axis = Vector3.UP
	pt.emission_ring_radius = 0.7
	pt.emission_ring_inner_radius = 0.3
	pt.emission_ring_height = 0.2
	pt.damping_min = 0.2
	pt.damping_max = 0.5
	pt.angular_velocity_min = 180.0
	pt.angular_velocity_max = 360.0
	pt.tangential_accel_min = 0.0
	pt.tangential_accel_max = 0.0
	var curva := Curve.new()
	curva.add_point(Vector2(0, 0.4))
	curva.add_point(Vector2(1, 1.6))
	pt.scale_amount_curve = curva
	mapa.add_child(pt)
	pt.global_position = Vector3(ini.x, mapa.altura(ini.x, ini.z), ini.z)
	pt.emitting = true
	var dur := randf_range(10.0, 16.0)
	var tw: Tween = pt.create_tween()
	tw.tween_method(func(u: float):
		if not is_instance_valid(pt):
			return
		var q := ini + dir * u * dur * 2.2 + Vector3(sin(u * 9.0), 0, cos(u * 7.0)) * 1.5
		pt.global_position = Vector3(q.x, mapa.altura(q.x, q.z), q.z), 0.0, 1.0, dur)
	tw.tween_callback(func(): pt.emitting = false)
	tw.tween_interval(3.0)
	tw.tween_callback(pt.queue_free)

# ================= bandos de pássaros cruzando o céu =================
var _bando_t := 20.0
static var _malha_passaro: ArrayMesh
static var _mat_passaro: ShaderMaterial
func _bandos(t: float) -> void:
	if t < _bando_t or titulo:
		return
	_bando_t = t + randf_range(40.0, 90.0)
	if lugar == "masmorra":
		_bando_t = t + randf_range(25.0, 55.0)
		_soltar_morcegos()
		return
	if tier == 4 or tier == 4 or mapa.noite > 0.55 or mapa.chuva > 0.4:
		return
	if tier == 2 and lugar == "mundo" and randf() < 0.6:
		_urubus()
		return
	_soltar_bando()

# ================= peixes pulando nos rios e lagos (Quaternius Lowpoly Animated Fish, CC0) =================
var _peixe_t := 8.0
static var _cenas_peixe: Array = []
func _peixes(t: float) -> void:
	if t < _peixe_t or titulo:
		return
	_peixe_t = t + randf_range(5.0, 12.0)
	if lugar != "masmorra" and mapa.tem_agua and mapa.lava:
		# na lava: bolhas que incham e estouram soltando faíscas
		_peixe_t = t + randf_range(0.8, 2.2)
		var fwl := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw)
		for i in 14:
			var ql := heroi.position + fwl.rotated(Vector3.UP, randf_range(-1.0, 1.0)) * randf_range(4.0, 26.0)
			if mapa.altura(ql.x, ql.z) < mapa.nivel_agua - 0.3:
				_bolha_lava(ql)
				return
		return
	if lugar == "masmorra" or not mapa.tem_agua or mapa.lava:
		return
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw)
	for i in 14:
		var q := heroi.position + fw.rotated(Vector3.UP, randf_range(-0.9, 0.9)) * randf_range(6.0, 30.0)
		if mapa.altura(q.x, q.z) < mapa.nivel_agua - 0.6:
			_pular_peixe(q)
			return

static var _mat_bolha: StandardMaterial3D
func _bolha_lava(q: Vector3) -> void:
	if _mat_bolha == null:
		_mat_bolha = StandardMaterial3D.new()
		_mat_bolha.albedo_color = Color(0.12, 0.04, 0.02)
		_mat_bolha.emission_enabled = true
		_mat_bolha.emission = Color(0.9, 0.25, 0.04)
		_mat_bolha.emission_energy_multiplier = 0.7
		_mat_bolha.roughness = 0.35
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.5
	sm.height = 1.0
	sm.radial_segments = 12
	sm.rings = 6
	mi.mesh = sm
	mi.material_override = _mat_bolha
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mapa.add_child(mi)
	var c := Vector3(q.x, mapa.nivel_agua - 0.05, q.z)
	mi.position = c
	mi.scale = Vector3.ONE * 0.1
	var r := randf_range(0.5, 1.1)
	var tw: Tween = mi.create_tween()
	tw.tween_property(mi, "scale", Vector3(r, r * 0.75, r), randf_range(0.5, 0.9)).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_SINE)
	tw.tween_callback(func():
		var fa := _fx_part("spark_04", Color(1.0, 0.55, 0.15, 1.0), 8 if E.graficos() == 0 else 14, 0.7, 0.16, 4.5 * r, Vector3(0, -7.0, 0), 35.0)
		fa.position = c + Vector3(0, 0.2, 0)
		add_child(fa)
		fa.emitting = true
		efeitos.append({"no": fa, "vida": 0.9, "tipo": "fixo"})
		var fm := _fx_part("smoke_04", Color(0.25, 0.2, 0.18, 0.5), 3, 1.6, 1.2 * r, 0.8, Vector3(0, 0.6, 0), 30.0, false)
		fm.position = c + Vector3(0, 0.3, 0)
		add_child(fm)
		fm.emitting = true
		efeitos.append({"no": fm, "vida": 1.8, "tipo": "fixo"})
		if E.s.get("sons_on", true) and sons.has("pesca_boia"):
			var sp := AudioStreamPlayer3D.new()
			sp.stream = (sons["pesca_boia"] as AudioStreamPlayer).stream
			sp.unit_size = 5.0
			sp.max_distance = 30.0
			sp.pitch_scale = randf_range(0.45, 0.65)
			add_child(sp)
			sp.global_position = c
			sp.play()
			sp.finished.connect(sp.queue_free)
		mi.queue_free())

func _pular_peixe(q: Vector3) -> void:
	if _cenas_peixe.is_empty():
		for n in ["Fish1", "Fish2"]:
			_cenas_peixe.append(load("res://modelos/peixes/%s.fbx" % n))
	var no := Node3D.new()
	mapa.add_child(no)
	var corpo: Node3D = (_cenas_peixe.pick_random() as PackedScene).instantiate()
	no.add_child(corpo)
	# acha o comprimento e o eixo do peixe uma vez e deixa com ~45 cm, nariz para -Z
	var caixa := AABB()
	var primeiro := true
	for mi in corpo.find_children("*", "MeshInstance3D", true, false):
		var bb: AABB = (corpo.global_transform.affine_inverse() * (mi as MeshInstance3D).global_transform) * (mi as MeshInstance3D).get_aabb()
		caixa = bb if primeiro else caixa.merge(bb)
		primeiro = false
	var eixo := 0
	if caixa.size.z >= caixa.size.x and caixa.size.z >= caixa.size.y:
		eixo = 2
	elif caixa.size.y >= caixa.size.x:
		eixo = 1
	var comp: float = max(caixa.size[eixo], 0.0001)
	corpo.scale = Vector3.ONE * (randf_range(0.5, 0.7) / comp)
	# os peixes da Quaternius vêm com o nariz para +Z: vira para -Z (look_at)
	if eixo == 2:
		corpo.rotation.y = PI
	elif eixo == 0:
		corpo.rotation.y = PI * 0.5
	else:
		corpo.rotation.x = -PI * 0.5
	var ap: AnimationPlayer = null
	for a in corpo.find_children("*", "AnimationPlayer", true, false):
		ap = a
	if ap and ap.get_animation_list().size() > 0:
		var nome: String = ap.get_animation_list()[0]
		ap.get_animation(nome).loop_mode = Animation.LOOP_LINEAR
		ap.play(nome, -1, 2.5)
	for mi in corpo.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var dir := Vector3(1, 0, 0).rotated(Vector3.UP, randf() * TAU)
	var L := randf_range(1.3, 2.4)
	var H := randf_range(0.55, 1.05)
	var y0 := mapa.nivel_agua - 0.35
	var ini := Vector3(q.x, y0, q.z)
	no.position = ini
	no.look_at(ini + dir, Vector3.UP)
	var base_rot := no.rotation
	_respingo_peixe(ini)
	var tw: Tween = no.create_tween()
	tw.tween_method(func(u: float):
		if not is_instance_valid(no):
			return
		no.position = ini + dir * L * u + Vector3(0, 4.0 * H * u * (1.0 - u) + 0.7 * u * (1.0 - u), 0)
		no.rotation = base_rot
		no.rotate_object_local(Vector3.RIGHT, atan2(4.0 * H * (1.0 - 2.0 * u), L)), 0.0, 1.0, randf_range(0.75, 0.95))
	tw.tween_callback(func(): _respingo_peixe(ini + dir * L))
	tw.tween_callback(no.queue_free)

func _respingo_peixe(c: Vector3) -> void:
	var a := Vector3(c.x, mapa.nivel_agua + 0.05, c.z)
	var r := _fx_part("circle_05", Color(0.85, 0.95, 1.0, 0.85), 6 if E.graficos() == 0 else 12, 0.5, 0.13, 3.0, Vector3(0, -9.0, 0), 30.0)
	r.position = a
	add_child(r)
	r.emitting = true
	efeitos.append({"no": r, "vida": 0.7, "tipo": "fixo"})
	_onda(a - Vector3(0, 0.12, 0), 0.8, Color(0.8, 0.92, 1.0))
	if E.s.get("sons_on", true) and sons.has("pesca_splash"):
		var sp := AudioStreamPlayer3D.new()
		sp.stream = (sons["pesca_splash"] as AudioStreamPlayer).stream
		sp.unit_size = 6.0
		sp.max_distance = 40.0
		sp.pitch_scale = randf_range(1.1, 1.4)
		sp.volume_db = -4.0
		add_child(sp)
		sp.global_position = a
		sp.play()
		sp.finished.connect(sp.queue_free)

# morcegos assustados passam voando por cima da Yukmei na masmorra
static var _mat_morcego: ShaderMaterial
func _soltar_morcegos() -> void:
	if _malha_passaro == null:
		_soltar_bando(false, true)
	if _mat_morcego == null:
		_mat_morcego = ShaderMaterial.new()
		_mat_morcego.shader = load("res://passaro.gdshader")
		_mat_morcego.set_shader_parameter("bate", 24.0)
		_mat_morcego.set_shader_parameter("cor", Color(0.06, 0.04, 0.05))
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw)
	var base := heroi.position + fw * randf_range(2.0, 4.5)
	var ang := atan2(fw.z, fw.x) + PI * 0.5 * (1.0 if randf() < 0.5 else -1.0)
	for i in randi_range(3, 6):
		var mi := MeshInstance3D.new()
		mi.mesh = _malha_passaro
		mi.material_override = _mat_morcego
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.scale = Vector3.ONE * randf_range(0.5, 0.65)
		mi.set_instance_shader_parameter("fase", randf() * TAU)
		mapa.add_child(mi)
		var a := ang + randf_range(-0.5, 0.5)
		var p0 := base + Vector3(cos(a), 0, sin(a)) * 11.0 + Vector3(0, randf_range(2.5, 3.3), 0)
		mi.position = p0
		var tw: Tween = mi.create_tween()
		var ant := p0
		for k in 4:
			var q := base + Vector3(cos(a + PI), 0, sin(a + PI)) * (11.0 * (k + 1) / 4.0 - 5.5) * 2.0
			q += Vector3(randf_range(-1.5, 1.5), randf_range(2.4, 3.4), randf_range(-1.5, 1.5))
			var giro := randf_range(0.95, 1.3) * (1.0 if randf() < 0.5 else -1.0)
			tw.tween_callback(func():
				if is_instance_valid(mi):
					mi.look_at(q, Vector3.UP)
					mi.rotate_object_local(Vector3.FORWARD, giro))
			tw.tween_property(mi, "position", q, ant.distance_to(q) / randf_range(8.0, 11.0)).set_delay(0.0 if k else randf() * 0.6)
			ant = q
		tw.tween_callback(mi.queue_free)
	som("pano", 1.7)
	_agendar(E.relogio + 0.35, func(): som("pano", 1.9))

func _soltar_bando(ja_perto := false, so_malha := false) -> void:
	if _malha_passaro == null:
		# asa com cotovelo: corpo -> cotovelo -> ponta puxada para trás
		var v := PackedVector3Array()
		for sx in [-1.0, 1.0]:
			var b1 := Vector3(0, 0, -0.22)
			var b2 := Vector3(0, 0, 0.22)
			var e1 := Vector3(0.5 * sx, 0, -0.12)
			var e2 := Vector3(0.5 * sx, 0, 0.12)
			var pt := Vector3(1.0 * sx, 0, 0.28)
			v.append_array([b1, e1, b2, b2, e1, e2, e1, pt, e2])
		v.append_array([Vector3(-0.07, 0, 0.2), Vector3(0.07, 0, 0.2), Vector3(0, 0, 0.5)])
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = v
		_malha_passaro = ArrayMesh.new()
		_malha_passaro.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		_mat_passaro = ShaderMaterial.new()
		_mat_passaro.shader = load("res://passaro.gdshader")
	if so_malha:
		return
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw)
	var dir := fw.cross(Vector3.UP).normalized() * (1.0 if randf() < 0.5 else -1.0)
	dir = dir.rotated(Vector3.UP, randf_range(-0.45, 0.45))
	var d := randf_range(30.0, 55.0)
	var centro := heroi.position + fw * d
	centro.y = heroi.position.y + 3.0 + d * tan(deg_to_rad(randf_range(6.0, 10.0)))
	var bando := Node3D.new()
	mapa.add_child(bando)
	bando.position = centro - dir * (10.0 if ja_perto else 75.0)
	bando.look_at(bando.position + dir, Vector3.UP)
	var n := randi_range(4, 9)
	var esc := randf_range(1.6, 2.2)
	for i in n:
		var mi := MeshInstance3D.new()
		mi.mesh = _malha_passaro
		mi.material_override = _mat_passaro
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var k := float((i + 1) / 2)
		var lado := -1.0 if i % 2 == 1 else 1.0
		mi.position = Vector3(lado * k * 2.2 + randf_range(-0.4, 0.4), randf_range(-0.5, 0.5), k * 2.4 + randf_range(-0.4, 0.4))
		mi.scale = Vector3.ONE * esc * randf_range(0.9, 1.1)
		mi.set_instance_shader_parameter("fase", randf() * TAU)
		bando.add_child(mi)
	var tw: Tween = bando.create_tween()
	tw.tween_property(bando, "position", centro + dir * 75.0, 150.0 / randf_range(8.0, 11.0))
	tw.tween_callback(bando.queue_free)
var _trovao_p: AudioStreamPlayer

# urubus rodando alto no céu do Deserto, planando quase sem bater as asas
var _mat_urubu: ShaderMaterial
func _urubus() -> void:
	_soltar_bando(false, true)
	if _mat_urubu == null:
		_mat_urubu = ShaderMaterial.new()
		_mat_urubu.shader = load("res://passaro.gdshader")
		_mat_urubu.set_shader_parameter("bate", 2.2)
		_mat_urubu.set_shader_parameter("cor", Color(0.1, 0.07, 0.06))
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw + randf_range(-0.35, 0.35))
	var d := randf_range(28.0, 42.0)
	var c := heroi.position + fw * d
	c.y = heroi.position.y + 12.0 + d * 0.15
	var piv := Node3D.new()
	mapa.add_child(piv)
	piv.position = c
	var n := randi_range(2, 4)
	for i in n:
		var braco := Node3D.new()
		piv.add_child(braco)
		braco.rotation.y = i * TAU / n + randf_range(-0.4, 0.4)
		braco.position.y = randf_range(-1.5, 1.5)
		var mi := MeshInstance3D.new()
		mi.mesh = _malha_passaro
		mi.material_override = _mat_urubu
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.position = Vector3(randf_range(7.0, 11.0), 0, 0)
		mi.rotation.z = 0.6
		mi.scale = Vector3.ONE * randf_range(1.7, 2.1)
		mi.set_instance_shader_parameter("fase", randf() * TAU)
		braco.add_child(mi)
	var vida := randf_range(40.0, 60.0)
	var tw: Tween = piv.create_tween()
	tw.tween_property(piv, "rotation:y", vida / 14.0 * TAU, vida)
	var tw2: Tween = piv.create_tween()
	tw2.tween_property(piv, "position", c + fw * 25.0 + Vector3(0, 12.0, 0), vida).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw2.tween_callback(piv.queue_free)

# raio riscando o céu longe (fita em zigue-zague virada para a câmera, com galhos), pisca e some
func _raio_no_ceu() -> void:
	var fw := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw + randf_range(-0.6, 0.6))
	var dist := randf_range(70.0, 120.0)
	var base := heroi.position + fw * dist
	base.y = mapa.altura(base.x, base.z) if mapa else heroi.position.y
	var dir_cam := (cam.global_position - base)
	dir_cam.y = 0.0
	var dir_lado := Vector3.UP.cross(dir_cam.normalized()).normalized()
	var alto := randf_range(55.0, 75.0)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var fitas := [[base + Vector3(0, alto, 0), alto, 0.75]]
	var feitos := 0
	while not fitas.is_empty() and feitos < 4:
		var f0: Array = fitas.pop_front()
		feitos += 1
		var p: Vector3 = f0[0]
		var comp: float = f0[1]
		var larg: float = f0[2]
		var n := int(comp / 4.0) + 2
		var desvio := 0.0
		for i in n:
			var q := p + Vector3(0, -comp / n, 0) + dir_lado * (randf_range(-3.2, 3.2) - desvio * 0.3)
			desvio += (q - p).dot(dir_lado)
			var w := larg * lerpf(0.55, 0.25, float(i) / n)
			for k in 2:
				var ww: float = w * (5.0 if k == 0 else 1.0)
				var a := Color(0.6, 0.7, 1.0, 0.22) if k == 0 else Color(0.95, 0.97, 1.0, 1.0)
				var v1 := p - dir_lado * ww
				var v2 := p + dir_lado * ww
				var v3 := q - dir_lado * ww * 0.9
				var v4 := q + dir_lado * ww * 0.9
				for v in [v1, v2, v3, v2, v4, v3]:
					st.set_color(a)
					st.add_vertex(v)
			if feitos == 1 and i > 1 and i < n - 2 and randf() < 0.25:
				fitas.append([q, comp * randf_range(0.2, 0.4), larg * 0.5])
			p = q
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.vertex_color_use_as_albedo = true
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.disable_fog = true
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	var tw: Tween = mi.create_tween()
	tw.tween_interval(0.12)
	tw.tween_callback(func(): mi.visible = false)
	tw.tween_interval(0.07)
	tw.tween_callback(func(): mi.visible = true)
	tw.tween_interval(0.1)
	tw.tween_callback(mi.queue_free)

# trovão de verdade (wuxiascrub, CC0): estouro e ronco que vai sumindo
func _trovejar() -> void:
	if not E.s.get("sons_on", true):
		return
	if _trovao_p == null:
		_trovao_p = AudioStreamPlayer.new()
		_trovao_p.stream = load("res://sons/amb_trovao.ogg")
		add_child(_trovao_p)
	_trovao_p.pitch_scale = randf_range(0.82, 1.08)
	_trovao_p.volume_db = randf_range(-6.0, -1.0)
	_trovao_p.play(randf_range(0.0, 1.2))
func chovendo() -> bool:
	return lugar in ["mundo", "livre"] and agora() < _chuva_ate

# arco-íris: quando a chuva de verdade (água) passa de dia, aparece no céu por um minuto
var arco: MeshInstance3D
var _arco_ate := 0.0
var _chovia := false
func _arco_tick(t: float) -> void:
	var ch := chovendo()
	if _chovia and not ch and lugar in ["mundo", "livre"] and mapa.molha and mapa.noite < 0.2:
		_mostrar_arco(t)
	_chovia = ch
	if arco and is_instance_valid(arco):
		var vis := clampf(minf((_arco_ate - t) / 8.0, (t - (_arco_ate - 70.0)) / 6.0), 0.0, 1.0)
		(arco.material_override as StandardMaterial3D).albedo_color.a = 0.32 * vis * (1.0 - mapa.chuva)
		if t > _arco_ate:
			arco.queue_free()
			arco = null

# ================= estrelas no céu à noite (cúpula em volta da câmera, piscando) =================
var estrelas: MeshInstance3D
const ESTRELAS_SH := """
shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, fog_disabled, shadows_disabled;
uniform float forca = 0.0;
uniform float sangue = 0.0;
varying vec3 dirv;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void vertex() { dirv = VERTEX; }
void fragment() {
	vec3 d = normalize(dirv);
	float acima = smoothstep(0.0, 0.1, d.y);
	vec2 sc = vec2(atan(d.z, d.x) * 46.0, asin(clamp(d.y, -1.0, 1.0)) * 46.0);
	vec2 cel = floor(sc);
	vec2 f = fract(sc);
	float hh = h2(cel);
	float tem = step(0.93, hh);
	vec2 c = vec2(h2(cel + 3.1), h2(cel + 7.7)) * 0.6 + 0.2;
	float tam = mix(0.09, 0.2, h2(cel + 1.3));
	float brilho = smoothstep(tam, 0.0, length(f - c)) * tem;
	float pisca = 0.6 + 0.4 * sin(TIME * (1.5 + hh * 4.0) + hh * 40.0);
	vec3 cor = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.92, 0.75), h2(cel + 9.9));
	// lua cheia com manchas e halo (vermelha na Lua de Sangue)
	vec3 ld = normalize(vec3(0.55, 0.3, -0.72));
	float ang = acos(clamp(dot(d, ld), -1.0, 1.0));
	float disco = smoothstep(0.052, 0.046, ang);
	vec3 lx = normalize(cross(ld, vec3(0.0, 1.0, 0.0)));
	vec3 ly = cross(lx, ld);
	vec2 luv = vec2(dot(d, lx), dot(d, ly)) / 0.05;
	float manchas = 0.82 + 0.18 * sin(luv.x * 5.0 + 1.3) * sin(luv.y * 4.0 - 0.7) - 0.12 * smoothstep(0.35, 0.1, length(luv - vec2(0.25, 0.15)));
	float halo = exp(-ang * 22.0) * 0.35;
	vec3 c_lua = mix(vec3(0.92, 0.95, 1.0), vec3(1.0, 0.28, 0.18), sangue);
	vec3 lua = c_lua * (disco * manchas * 1.3 + halo);
	ALBEDO = (cor * brilho * pisca * acima * (1.0 - disco) + lua) * forca * 1.6;
}
"""
func _estrelas_tick() -> void:
	var quer := 0.0
	if mapa != null and lugar != "masmorra" and not titulo:
		quer = clampf((mapa.noite - 0.45) / 0.45, 0.0, 1.0) * (1.0 - mapa.chuva) * (1.0 - mapa.neblina * 0.7)
	if quer <= 0.001:
		if estrelas and is_instance_valid(estrelas):
			estrelas.visible = false
		return
	if estrelas == null or not is_instance_valid(estrelas):
		var sm := SphereMesh.new()
		sm.radius = 360.0
		sm.height = 720.0
		sm.is_hemisphere = true
		sm.radial_segments = 32
		sm.rings = 12
		estrelas = MeshInstance3D.new()
		estrelas.mesh = sm
		var sh := Shader.new()
		sh.code = ESTRELAS_SH
		var m := ShaderMaterial.new()
		m.shader = sh
		m.render_priority = -10
		estrelas.material_override = m
		estrelas.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		estrelas.extra_cull_margin = 400.0
		add_child(estrelas)
	estrelas.visible = true
	estrelas.global_position = cam.global_position
	(estrelas.material_override as ShaderMaterial).set_shader_parameter("forca", quer)
	(estrelas.material_override as ShaderMaterial).set_shader_parameter("sangue", mapa.sangue)

# ================= aurora boreal nos Picos de Geada (noite) =================
var aurora: MeshInstance3D
var aurora_vis := 0.0
const AURORA_SH := """
shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, fog_disabled, shadows_disabled;
uniform float forca = 0.0;
float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float ruido(float x) { float i = floor(x); float f = fract(x); return mix(h(i), h(i + 1.0), smoothstep(0.0, 1.0, f)); }
void fragment() {
	float x = UV.x * 60.0;
	float onda = sin(x * 0.7 + TIME * 0.35 + sin(x * 0.23 + TIME * 0.2) * 2.5) * 0.5 + 0.5;
	float raios = ruido(x * 3.0 + TIME * 0.6) * 0.6 + ruido(x * 9.0 - TIME * 0.9) * 0.4;
	float base = smoothstep(0.0, 0.12, UV.y) * (1.0 - smoothstep(0.25, 1.0, UV.y));
	float a = base * (0.35 + 0.65 * onda) * (0.4 + 0.8 * raios);
	vec3 cor = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.25, 1.0), smoothstep(0.3, 0.95, UV.y));
	cor = mix(cor, vec3(0.2, 0.8, 1.0), 0.3 * sin(UV.x * 20.0 + TIME * 0.15) * 0.5 + 0.15);
	ALBEDO = cor * a * forca * 0.95;
}
"""
func _aurora_tick(dt: float) -> void:
	var quer := 1.0 if (lugar == "mundo" and tier == 3 and mapa != null and mapa.noite > 0.55 and not chovendo()) else 0.0
	aurora_vis = move_toward(aurora_vis, quer, dt / 6.0)
	if aurora_vis <= 0.0:
		if aurora and is_instance_valid(aurora):
			aurora.queue_free()
			aurora = null
		return
	if aurora == null or not is_instance_valid(aurora):
		_criar_aurora()
		if quer > 0.0:
			E.aviso("Uma aurora boreal dança no céu: +15% de experiência enquanto durar", Color(0.5, 1.0, 0.8))
	aurora.global_position = Vector3(heroi.position.x, 0.0, heroi.position.z)
	(aurora.material_override as ShaderMaterial).set_shader_parameter("forca", aurora_vis)

func _criar_aurora() -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := 96
	var pts := []
	for i in n + 1:
		var u := float(i) / n
		var a := lerpf(-1.2, 1.2, u) - PI * 0.5
		var r := 300.0 + sin(u * 9.0) * 40.0 + sin(u * 23.0) * 12.0
		pts.append(Vector2(cos(a), sin(a)) * r)
	for i in n:
		var u0 := float(i) / n
		var u1 := float(i + 1) / n
		var p0: Vector2 = pts[i]
		var p1: Vector2 = pts[i + 1]
		var b0 := Vector3(p0.x, 85.0, p0.y)
		var b1 := Vector3(p1.x, 85.0, p1.y)
		var t0 := Vector3(p0.x * 0.92, 210.0, p0.y * 0.92)
		var t1 := Vector3(p1.x * 0.92, 210.0, p1.y * 0.92)
		for v in [[b0, Vector2(u0, 0)], [b1, Vector2(u1, 0)], [t1, Vector2(u1, 1)], [b0, Vector2(u0, 0)], [t1, Vector2(u1, 1)], [t0, Vector2(u0, 1)]]:
			st.set_uv(v[1])
			st.add_vertex(v[0])
	aurora = MeshInstance3D.new()
	aurora.mesh = st.commit()
	var sh := Shader.new()
	sh.code = AURORA_SH
	var m := ShaderMaterial.new()
	m.shader = sh
	aurora.material_override = m
	aurora.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	aurora.extra_cull_margin = 400.0
	add_child(aurora)

func _mostrar_arco(t: float) -> void:
	if arco and is_instance_valid(arco):
		arco.queue_free()
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.74, 0.78, 0.81, 0.84, 0.87, 0.9, 0.93, 0.97, 1.0])
	g.colors = PackedColorArray([Color(1, 1, 1, 0), Color(0.6, 0.2, 0.9, 0), Color(0.55, 0.25, 0.95, 0.8), Color(0.3, 0.4, 1.0, 0.9),
		Color(0.3, 0.85, 0.5, 0.9), Color(1.0, 0.95, 0.3, 0.9), Color(1.0, 0.6, 0.2, 0.9), Color(1.0, 0.25, 0.2, 0.8), Color(1, 0.2, 0.2, 0), Color(1, 1, 1, 0)])
	var tx := GradientTexture2D.new()
	tx.gradient = g
	tx.fill = GradientTexture2D.FILL_RADIAL
	tx.fill_from = Vector2(0.5, 1.0)
	tx.fill_to = Vector2(0.5, 0.0)
	tx.width = 256
	tx.height = 128
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.albedo_texture = tx
	m.albedo_color = Color(1, 1, 1, 0.0)
	m.disable_fog = true
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	arco = MeshInstance3D.new()
	var q := QuadMesh.new()
	q.size = Vector2(420, 210)
	arco.mesh = q
	arco.material_override = m
	arco.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(arco)
	# do lado oposto ao sol, longe, com a base no horizonte
	var fr := -cam.global_basis.z
	fr.y = 0.0
	fr = fr.normalized()
	arco.global_position = heroi.position + fr * 330.0 + Vector3(0, 60.0, 0)
	arco.look_at(heroi.position + Vector3(0, 60.0, 0), Vector3.UP)
	_arco_ate = t + 70.0
	E.aviso("A chuva passou. Olhe o arco-íris!", Color(0.8, 0.9, 1.0))

# qual tempo está valendo agora ("" se nenhum)
func tempo_atual() -> String:
	return String(TEMPOS[tier][0]) if chovendo() else ""

# pingos de chuva batendo no chão em volta dela (coroinhas que abrem e somem)
var _pingos_no: GPUParticles3D
func _criar_pingos() -> GPUParticles3D:
	var p := GPUParticles3D.new()
	p.amount = int(160 * [0.35, 0.65, 1.0][E.graficos()])
	p.lifetime = 0.3
	p.visibility_aabb = AABB(Vector3(-14, -3, -14), Vector3(28, 6, 28))
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(11, 0.05, 11)
	pm.gravity = Vector3.ZERO
	pm.initial_velocity_min = 0.0
	pm.initial_velocity_max = 0.0
	var cur := Curve.new()
	cur.add_point(Vector2(0.0, 0.15))
	cur.add_point(Vector2(1.0, 1.0))
	var ct := CurveTexture.new()
	ct.curve = cur
	pm.scale_curve = ct
	p.process_material = pm
	var q := QuadMesh.new()
	q.size = Vector2(0.5, 0.24)
	# cor só no material (cor por vértice em emissor contínuo rápido sai preta)
	var m := _mat_fx("circle_05", Color(0.88, 0.92, 1.0, 0.7), false)
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	q.material = m
	p.draw_pass_1 = q
	p.amount_ratio = 0.0
	return p

func _chuva_tick(t: float, dt: float) -> void:
	if mapa == null:
		return
	var alvo_c := 1.0 if chovendo() else 0.0
	if lugar in ["mundo", "livre"] and t >= _chuva_prox and not chovendo() and not titulo:
		if _chuva_prox > 0.0:
			_chuva_ate = t + randf_range(150.0, 240.0)
			E.aviso(String(TEMPOS[tier][1]), Color(0.6, 0.8, 1.0))
			hud.faixa(String(TEMPOS[tier][1]).get_slice(":", 0).to_upper(), String(TEMPOS[tier][1]).get_slice(": ", 1), Color(0.7, 0.85, 1.0))
		_chuva_prox = t + randf_range(600.0, 900.0)
	var cfg: Array = TEMPOS[tier] if lugar == "mundo" else TEMPOS[0]
	mapa.cor_tempo = cfg[2]
	mapa.molha = cfg[3] == "chuva"
	mapa.chuva = move_toward(mapa.chuva, alvo_c * float(cfg[4]), dt * 0.15)
	if mapa.relampago > 0.0:
		mapa.relampago = maxf(0.0, mapa.relampago - dt * 4.0)
		mapa.hora(fmod(float(E.s.tempo) / CICLO_DIA + 0.15, 1.0))
	# partículas: aparecem com o tempo e acompanham a câmera
	if chovendo() or mapa.chuva > 0.05:
		if _chuva_no == null or not is_instance_valid(_chuva_no):
			_chuva_no = _criar_chuva(String(cfg[3]))
			mapa.add_child(_chuva_no)
		_chuva_no.global_position = cam.global_position + Vector3(0, 6, 0) - cam.global_basis.z * 6.0
		_chuva_no.amount_ratio = clampf(mapa.chuva / maxf(0.01, float(cfg[4])), 0.0, 1.0)
		if mapa.molha and lugar != "masmorra" and E.graficos() > 0:
			if _pingos_no == null or not is_instance_valid(_pingos_no):
				_pingos_no = _criar_pingos()
				mapa.add_child(_pingos_no)
			var fr := Vector3(0, 0, -1).rotated(Vector3.UP, cam_yaw)
			_pingos_no.global_position = heroi.position + fr * 4.0 + Vector3(0, 0.06, 0)
			_pingos_no.amount_ratio = _chuva_no.amount_ratio
		if tier == 1 and mapa.chuva > 0.8 and t > _trovao_t:
			_trovao_t = t + randf_range(12.0, 25.0)
			mapa.relampago = 1.0
			_raio_no_ceu()
			_agendar(t + randf_range(0.4, 1.5), _trovejar)
	elif _chuva_no and is_instance_valid(_chuva_no):
		_chuva_no.queue_free()
		if _pingos_no and is_instance_valid(_pingos_no):
			_pingos_no.queue_free()
		_chuva_no = null

func _criar_chuva(tipo: String) -> GPUParticles3D:
	var p := GPUParticles3D.new()
	var q_g: float = [0.35, 0.65, 1.0][E.graficos()]
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(16, 2, 16)
	var q := QuadMesh.new()
	var mt := StandardMaterial3D.new()
	mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	match tipo:
		"chuva":
			p.amount = int(1200 * q_g)
			p.lifetime = 1.1
			pm.direction = Vector3(0.12, -1, 0.05)
			pm.spread = 3.0
			pm.initial_velocity_min = 16.0
			pm.initial_velocity_max = 20.0
			pm.gravity = Vector3(0, -6, 0)
			q.size = Vector2(0.04, 0.9)
			mt.albedo_color = Color(0.82, 0.86, 0.95, 0.5)
			mt.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
		"areia":
			p.amount = int(900 * q_g)
			p.lifetime = 1.6
			pm.emission_box_extents = Vector3(16, 5, 16)
			pm.direction = Vector3(1, -0.05, 0.3)
			pm.spread = 8.0
			pm.initial_velocity_min = 12.0
			pm.initial_velocity_max = 18.0
			pm.gravity = Vector3.ZERO
			q.size = Vector2(0.35, 0.06)
			mt.albedo_color = Color(0.9, 0.72, 0.45, 0.45)
			mt.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		"neve":
			p.amount = int(1100 * q_g)
			p.lifetime = 2.2
			pm.direction = Vector3(0.6, -1, 0.2)
			pm.spread = 15.0
			pm.initial_velocity_min = 6.0
			pm.initial_velocity_max = 9.0
			pm.gravity = Vector3(0, -1, 0)
			q.size = Vector2(0.08, 0.08)
			mt.albedo_color = Color(1, 1, 1, 0.9)
			mt.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		"cinzas":
			p.amount = int(700 * q_g)
			p.lifetime = 3.0
			pm.direction = Vector3(0.2, -1, 0.1)
			pm.spread = 25.0
			pm.initial_velocity_min = 2.0
			pm.initial_velocity_max = 3.5
			pm.gravity = Vector3(0, -0.6, 0)
			pm.turbulence_enabled = true
			q.size = Vector2(0.09, 0.09)
			mt.albedo_color = Color(0.25, 0.22, 0.2, 0.85)
			mt.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		_:
			p.amount = int(500 * q_g)
			p.lifetime = 3.0
			pm.direction = Vector3(0, 1, 0)
			pm.spread = 30.0
			pm.initial_velocity_min = 0.5
			pm.initial_velocity_max = 1.5
			pm.gravity = Vector3(0, 0.2, 0)
			pm.turbulence_enabled = true
			q.size = Vector2(0.07, 0.07)
			mt.albedo_color = Color(0.75, 0.6, 1.0, 1.0)
			mt.emission_enabled = true
			mt.emission = Color(0.7, 0.5, 1.0)
			mt.emission_energy_multiplier = 3.0
			mt.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	p.visibility_aabb = AABB(Vector3(-25, -20, -25), Vector3(50, 30, 50))
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.process_material = pm
	mt.billboard_keep_scale = true
	q.material = mt
	p.draw_pass_1 = q
	return p

# ---------- monstro dourado: aparece de vez em quando no mundo, foge da Yukmei e some se demorar ----------
var _dourado_prox := 0.0

# ---------- monstro lendário: aparece longe, marcado no mapa, some em 5 minutos; prêmio grande ----------
var _lendario_prox := 0.0
var lendario: Monstro = null
const LENDARIO_DUR := 300.0
# ---------- cerco da vila: ondas de monstros atacam o cristal da fonte ----------
var cerco := {}
const CERCO_ONDAS := 5
const CERCO_HORAS := 4
const CERCO_NV := 15
const CERCO_ENTRADAS := [Vector3(0, 0, 56), Vector3(-52, 0, 0), Vector3(58, 0, 0), Vector3(0, 0, -46)]
const CRISTAL := Vector3(0, 0, 0)

func cerco_falta() -> int:
	return maxi(0, int(E.s.get("cerco_prox", 0)) - int(Time.get_unix_time_from_system()))

func comecar_cerco() -> void:
	if lugar != "vila" or not cerco.is_empty() or int(E.s.nivel) < CERCO_NV or cerco_falta() > 0:
		return
	ui.fechar()
	E.s["cerco_prox"] = int(Time.get_unix_time_from_system()) + CERCO_HORAS * 3600
	cerco = {"onda": 0, "prox": agora() + 5.0, "cristal": 100.0, "bichos": [], "ouro": 0}
	hud.faixa("CERCO DA VILA!", "Monstros vêm pelas estradas. Proteja o cristal da fonte por %d ondas." % CERCO_ONDAS, Color(1, 0.4, 0.3))
	som("esp_pisao", 0.6)
	_tremer(0.25)
	E.salvar()

func _cerco_tick(t: float) -> void:
	if cerco.is_empty():
		return
	if float(cerco.cristal) <= 0.0:
		_cerco_fim(false)
		return
	var vivos := 0
	for m in cerco.bichos:
		if is_instance_valid(m) and m.vivo():
			vivos += 1
	if vivos > 0:
		cerco.prox = t + 4.0
		return
	if t < float(cerco.prox):
		return
	var nv := int(E.s.nivel)
	if int(cerco.onda) > 0:
		var ouro := int(D.ouro_monstro(nv) * 12.0 * int(cerco.onda))
		E.s.ouro = int(E.s.ouro) + ouro
		cerco.ouro = int(cerco.ouro) + ouro
		E.dar_item("essencia", 2 * int(cerco.onda))
		E.aviso("Onda %d repelida! +%d ouro" % [int(cerco.onda), ouro], Color(1, 0.85, 0.4))
	if int(cerco.onda) >= CERCO_ONDAS:
		_cerco_fim(true)
		return
	cerco.onda = int(cerco.onda) + 1
	var onda: int = cerco.onda
	var tier := mini(D.mundo_do_nivel(nv), int(E.s.mundos_abertos) - 1)
	var lista: Array = D.MUNDOS[tier].monstros
	var portas := CERCO_ENTRADAS.duplicate()
	portas.shuffle()
	portas = portas.slice(0, 1 + mini(onda / 2, 2))
	cerco.bichos = []
	var n := 3 + onda * 2
	for k in n:
		var pt: Vector3 = portas[k % portas.size()]
		var q := mapa.limitar(pt + Vector3(randf_range(-3, 3), 0, randf_range(-3, 3)), 1.0)
		var mm := _criar_monstro(lista.pick_random(), nv + randi_range(-1, 1), q, false, randf() < 0.05 + onda * 0.03)
		_marcar_cerco(mm)
	if onda == CERCO_ONDAS:
		var pt2: Vector3 = portas[0]
		var cap := _criar_monstro(lista.pick_random(), nv + 2, mapa.limitar(pt2, 1.0), false, true)
		cap.hp_max *= 4.0
		cap.hp = cap.hp_max
		cap.scale *= 1.3
		cap.raio *= 1.3
		cap.nome = "Capitão do Cerco"
		_marcar_cerco(cap)
	E.aviso("Onda %d de %d: eles vêm pelas estradas!" % [onda, CERCO_ONDAS], Color(1, 0.5, 0.35))
	som("esp_pisao", 0.8)

func _marcar_cerco(mm: Monstro) -> void:
	mm.set_meta("cerco", true)
	mm.casa = CRISTAL
	mm.estado = "perseguir"
	cerco.bichos.append(mm)
	_onda(mm.position, 1.2, Color(1.0, 0.45, 0.3))

func _ia_cerco(m: Monstro, t: float, dt: float) -> void:
	var dc := Vector2(m.position.x - CRISTAL.x, m.position.z - CRISTAL.z).length()
	if dc > 5.2 + m.raio:
		_andar_monstro(m, CRISTAL, m.vel, dt, "correr", 1.1)
		return
	_virar_monstro(m, CRISTAL, dt)
	if t >= m.tempo_ataque:
		m.tempo_ataque = t + 2.2
		if m.golpes_t.is_empty():
			m.tocar_uma("atacar", 1.0)
		else:
			m.tocar_golpe("atacar", 0.55)
		var antes := float(cerco.cristal)
		cerco.cristal = maxf(0.0, antes - (3.5 if m.elite else 1.2))
		_particulas(CRISTAL + Vector3(0, 4.0, 0), Color(0.6, 0.85, 1.0), 8, 3.0, 0.5, 0.1, -3.0, 120.0)
		if int(antes) / 25 != int(float(cerco.cristal)) / 25:
			E.aviso("O cristal está sendo atacado! (%d%%)" % int(float(cerco.cristal)), Color(1, 0.45, 0.35))
			som("esp_pisao", 1.3)

func _cerco_fim(venceu: bool) -> void:
	if cerco.is_empty():
		return
	for m in cerco.bichos:
		if is_instance_valid(m) and m.vivo():
			m.estado = "morto"
			m.visible = false
			m.morto_em = agora() - 10.0
	var feitas := int(cerco.onda) - (0 if venceu else 1)
	if venceu:
		var nv := mini(int(E.s.nivel), D.NIVEL_MAX)
		var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
		var it := E.gerar_equip(bases.pick_random(), nv, maxi(3, E.sortear_rar(2.0)))
		if E.dar_equip(it):
			E.aviso("Pegou: " + E.nome_item(it), E.cor_item(it), it)
		E.dar_item("runa", 2 + D.mundo_do_nivel(nv))
		E.s.contas["cercos"] = int(E.s.contas.get("cercos", 0)) + 1
		hud.faixa("A VILA ESTÁ SALVA!", "Os moradores agradecem · equipamento Épico+, runas e %d ouro" % int(cerco.ouro), Color(1, 0.85, 0.35))
		som("nivel")
	elif lugar == "vila":
		hud.faixa("O CRISTAL CAIU...", "Os monstros recuaram depois de %d onda(s). O próximo cerco vem em %d horas." % [maxi(feitas, 0), CERCO_HORAS], Color(0.8, 0.5, 0.5))
	cerco = {}
	E.salvar()

# ---------- procurado do Quadro: aparece longe, uma vez por visita ao mundo dele ----------
var procurado = null
var _procurado_visto := false
func _procurado_tick(t: float) -> void:
	if procurado != null:
		if not is_instance_valid(procurado) or not procurado.vivo():
			procurado = null
		return
	if _procurado_visto or titulo:
		return
	var alvo_p := {}
	for c in E.cacadas().get("lista", []):
		if String(c.get("tipo", "")) == "procurado" and not c.feito and int(c.alvo) == tier:
			alvo_p = c
	if alvo_p.is_empty():
		_procurado_visto = true
		return
	var cand := []
	for n in mapa.ninhos:
		if n.get("chefe", false):
			continue
		var dn: float = Vector2(n.pos.x - heroi.position.x, n.pos.z - heroi.position.z).length()
		if dn > 40.0 and dn < 120.0:
			cand.append(n)
	if cand.is_empty():
		return
	_procurado_visto = true
	var ni: Dictionary = cand.pick_random()
	var nv := clampi(maxi(int(ni.nv), int(E.s.nivel)) + 2, 1, D.NIVEL_MAX + 40)
	var m := _criar_monstro(String(alvo_p.mod), nv, mapa.limitar(ni.pos, 1.0), false, true)
	m.hp_max *= 5.0
	m.hp = m.hp_max
	m.atk *= 1.25
	m.scale *= 1.35
	m.raio *= 1.35
	m.nome = String(alvo_p.nome)
	m.set_meta("procurado", true)
	procurado = m
	E.aviso("O procurado %s está neste mundo! (marca vermelha no mapa)" % m.nome, Color(1, 0.4, 0.3))

# ---------- Diário do Explorador: marca um X num mundo; chegando lá ela cava um baú ----------
var _tx_guardas := []
var _tx_cavando := false
func tesouro_x_pos():
	var x: Dictionary = E.s.get("tesouro_x", {})
	if x.is_empty() or lugar != "mundo" or int(x.get("mundo", -1)) != tier:
		return null
	return Vector3(float(x.pos[0]), 0.0, float(x.pos[1]))

# devolve false se não deu para ler (aí o diário não é gasto)
func _ler_diario() -> bool:
	if lugar != "mundo":
		E.aviso("Leia o Diário do Explorador em um dos mundos.", Color(1, 0.6, 0.4))
		som("erro")
		return false
	if tesouro_x_pos() != null:
		E.aviso("Você já tem um X marcado neste mundo. Cave esse primeiro!", Color(1, 0.6, 0.4))
		som("erro")
		return false
	var cand := []
	for n in mapa.ninhos:
		if n.get("chefe", false):
			continue
		var dn: float = Vector2(n.pos.x - heroi.position.x, n.pos.z - heroi.position.z).length()
		if dn > 45.0 and dn < 150.0:
			cand.append(n)
	if cand.is_empty():
		for n in mapa.ninhos:
			if not n.get("chefe", false):
				cand.append(n)
	if cand.is_empty():
		return false
	var ni: Dictionary = cand.pick_random()
	var p: Vector3 = mapa.limitar(ni.pos + Vector3(randf_range(-6, 6), 0, randf_range(-6, 6)), 1.0)
	E.s["tesouro_x"] = {"mundo": tier, "pos": [p.x, p.z]}
	_tx_guardas = []
	E.aviso("O diário fala de um tesouro enterrado. Um X vermelho apareceu no mapa!", Color(1, 0.75, 0.4))
	return true

var _tx_no: Node3D = null
func _tesouro_x_tick(t: float) -> void:
	var p = tesouro_x_pos()
	if p == null or (_tx_no and is_instance_valid(_tx_no) and _tx_no.get_parent() != mapa):
		if _tx_no and is_instance_valid(_tx_no):
			_tx_no.queue_free()
		_tx_no = null
	if p == null:
		return
	if _tx_no == null or not is_instance_valid(_tx_no):
		_tx_no = _marca_tesouro(Vector3(p.x, mapa.chao(p), p.z))
	if _tx_cavando or heroi.morto:
		return
	var vivos := 0
	for g in _tx_guardas:
		if is_instance_valid(g) and g.vivo():
			vivos += 1
	if vivos > 0:
		return
	if Vector2(p.x - heroi.position.x, p.z - heroi.position.z).length() > 2.6 or heroi.ocupado() or t < em_luta_ate:
		return
	_tx_cavando = true
	_virar(Vector3(p.x, heroi.position.y, p.z))
	var dur := heroi.acao("minerar", 1.15, 1.15)
	_particulas(Vector3(p.x, mapa.chao(p) + 0.2, p.z), Color(0.45, 0.32, 0.2), 14, 2.5, 0.7, 0.12, -8.0, 60.0)
	_agendar(t + dur, func(): _tesouro_x_cavar(p))

# monte de terra com um X e um brilho dourado subindo
func _marca_tesouro(pc: Vector3) -> Node3D:
	var no := Node3D.new()
	no.position = pc
	mapa.add_child(no)
	var monte := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.7
	sm.height = 0.5
	sm.radial_segments = 12
	sm.rings = 6
	monte.mesh = sm
	var mt := StandardMaterial3D.new()
	mt.albedo_color = Color(0.36, 0.25, 0.15)
	mt.roughness = 1.0
	monte.material_override = mt
	monte.position.y = 0.05
	no.add_child(monte)
	for k in 2:
		var tr := MeshInstance3D.new()
		var bx := BoxMesh.new()
		bx.size = Vector3(0.9, 0.04, 0.14)
		tr.mesh = bx
		tr.material_override = _mat_brilho(Color(0.9, 0.15, 0.08))
		tr.position.y = 0.31
		tr.rotation.y = PI * 0.25 + k * PI * 0.5
		no.add_child(tr)
	var brilho := CPUParticles3D.new()
	brilho.amount = 14
	brilho.lifetime = 1.8
	brilho.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	brilho.emission_sphere_radius = 0.5
	brilho.direction = Vector3(0, 1, 0)
	brilho.spread = 15.0
	brilho.initial_velocity_min = 0.8
	brilho.initial_velocity_max = 1.6
	brilho.gravity = Vector3(0, 0.3, 0)
	var q := QuadMesh.new()
	q.size = Vector2(0.16, 0.16)
	var m := _mat_brilho(Color(1.0, 0.8, 0.3))
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_texture = Mapa._bolinha()
	q.material = m
	brilho.mesh = q
	brilho.position.y = 0.4
	no.add_child(brilho)
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.8, 0.4)
	luz.omni_range = 4.0
	luz.light_energy = 1.2
	luz.position.y = 1.0
	no.add_child(luz)
	return no

func _tesouro_x_cavar(p: Vector3) -> void:
	_tx_cavando = false
	if tesouro_x_pos() == null:
		return
	var pc := Vector3(p.x, mapa.chao(p), p.z)
	var nv := mapa.nivel_em(Vector2(p.x, p.z)) + 3
	# primeira cavada: às vezes guardiões saem da terra
	if _tx_guardas.is_empty() and randf() < 0.4:
		var mods := []
		for n in mapa.ninhos:
			if not n.get("chefe", false) and not mods.has(n.get("modelo", "")) and n.get("modelo", "") != "":
				mods.append(n.modelo)
		if not mods.is_empty():
			var mod: String = mods.pick_random()
			for k in 3:
				var ang := TAU * k / 3.0
				var g := _criar_monstro(mod, nv, mapa.limitar(pc + Vector3(cos(ang), 0, sin(ang)) * 3.5, 1.0), false, k == 0)
				g.set_meta("guarda_x", true)
				_tx_guardas.append(g)
			_particulas(pc + Vector3(0, 0.3, 0), Color(0.45, 0.32, 0.2), 30, 4.0, 0.9, 0.15, -9.0, 90.0)
			_tremer(0.25)
			E.aviso("Guardiões saíram da terra! Derrote-os e cave de novo.", Color(1, 0.45, 0.35))
			som("erro")
			return
	E.s.erase("tesouro_x")
	_tx_guardas = []
	if _tx_no and is_instance_valid(_tx_no):
		_tx_no.queue_free()
	_tx_no = null
	E.s.contas["tesouros_x"] = int(E.s.contas.get("tesouros_x", 0)) + 1
	som("bau")
	_onda(pc, 3.0, Color(1, 0.8, 0.3))
	_clarao(pc + Vector3(0, 1.0, 0), Color(1, 0.85, 0.4), 8.0, 0.6)
	_particulas(pc + Vector3(0, 0.5, 0), Color(1, 0.85, 0.3), 30, 4.0, 1.0, 0.12, -6.0, 60.0)
	var st := E.stats()
	var ouro := int(D.ouro_monstro(nv) * randf_range(60.0, 90.0) * (1.0 + st.ouro / 100.0))
	E.s.ouro = int(E.s.ouro) + ouro
	E.aviso("+%d ouro" % ouro, Color(1, 0.85, 0.3))
	_saque_mat(E.gema_aleatoria(1 + mini(nv / 80, 3)), 1)
	_saque_mat("runa", 1 + (1 if randf() < 0.3 else 0))
	_saque_mat("essencia", 2 + randi() % 3)
	if randf() < 0.25:
		_saque_mat("chave_%d" % tier, 1)
	var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
	var it := E.gerar_equip(bases.pick_random(), mini(nv, D.NIVEL_MAX), maxi(2, E.sortear_rar(1.5 + st.sorte / 100.0)))
	if E.dar_equip(it):
		E.aviso("Pegou: " + E.nome_item(it), E.cor_item(it), it)
		_feixe_saque(pc, E.cor_item(it), int(it.rar))
	hud.faixa("TESOURO DESENTERRADO!", "%d ouro, gema, pedra rúnica e %s" % [ouro, E.nome_item(it)], Color(1, 0.8, 0.4))
	E.salvar()

# ---------- recurso rico: de tempos em tempos um veio/árvore/canteiro brilha e rende o triplo ----------
var rico := {}
var _rico_prox := 120.0
const NOME_RICO := {"mineracao": "Um veio rico apareceu", "corte": "Uma árvore anciã apareceu", "colheita": "Flores raras apareceram"}
func _rico_tick(t: float) -> void:
	if not rico.is_empty():
		if not rico.vivo or t > float(rico.get("rico_ate", 0.0)):
			_rico_fim(rico)
		return
	if titulo or t < _rico_prox:
		return
	_rico_prox = t + randf_range(240.0, 420.0)
	var cand := []
	for r in mapa.recursos:
		if not r.vivo or int(E.s.coleta[r.tipo][0]) < D.COLETA_TIER_NV[r.tier]:
			continue
		var d: float = Vector2(r.pos.x - heroi.position.x, r.pos.z - heroi.position.z).length()
		if d > 20.0 and d < 90.0:
			cand.append(r)
	if cand.is_empty():
		return
	var r: Dictionary = cand.pick_random()
	r["rico"] = true
	r["rico_ate"] = t + 240.0
	r.hp = 8
	var brilho := CPUParticles3D.new()
	brilho.amount = 20
	brilho.lifetime = 1.6
	brilho.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	brilho.emission_sphere_radius = 0.9
	brilho.direction = Vector3(0, 1, 0)
	brilho.spread = 30.0
	brilho.initial_velocity_min = 0.4
	brilho.initial_velocity_max = 1.0
	brilho.gravity = Vector3(0, 0.5, 0)
	var q := QuadMesh.new()
	q.size = Vector2(0.18, 0.18)
	var m := _mat_brilho(Color(1.0, 0.85, 0.35))
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_texture = Mapa._bolinha()
	q.material = m
	brilho.mesh = q
	brilho.position = Vector3(r.pos.x, mapa.chao(r.pos) + 1.0, r.pos.z)
	brilho.name = "brilho_rico"
	mapa.add_child(brilho)
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.85, 0.4)
	luz.omni_range = 6.0
	luz.light_energy = 1.6
	brilho.add_child(luz)
	r["brilho"] = brilho
	rico = r
	E.aviso("%s por perto: rende o triplo! (estrela dourada no mapa)" % NOME_RICO.get(r.tipo, "Um recurso rico apareceu"), Color(1, 0.85, 0.35))

func _rico_fim(r: Dictionary) -> void:
	r.erase("rico")
	if r.has("brilho") and is_instance_valid(r.brilho):
		r.brilho.queue_free()
	r.erase("brilho")
	if r.hp > 3:
		r.hp = 3
	rico = {}

func _lendario_tick(t: float) -> void:
	if lendario != null:
		if not is_instance_valid(lendario) or not lendario.vivo():
			lendario = null
		elif t > float(lendario.get_meta("lendario")) and lendario.estado == "vagar":
			_particulas(lendario.position + Vector3(0, 1.0, 0), Color(0.8, 0.4, 1.0), 40, 4.0, 0.8, 0.2, -2.0, 90.0)
			lendario.estado = "morto"
			lendario.visible = false
			lendario.morto_em = t - 10.0
			lendario = null
			E.aviso("O monstro lendário sumiu na névoa...", Color(0.8, 0.6, 1.0))
		return
	if titulo or t < _lendario_prox:
		return
	_lendario_prox = t + randf_range(720.0, 1080.0)
	# ninho longe dela que ela aguenta
	var cand := []
	for n in mapa.ninhos:
		if n.get("chefe", false) or int(n.nv) > int(E.s.nivel) + 5:
			continue
		var dn: float = Vector2(n.pos.x - heroi.position.x, n.pos.z - heroi.position.z).length()
		if dn > 35.0 and dn < 110.0:
			cand.append(n)
	if cand.is_empty():
		_lendario_prox = t + 60.0
		return
	var ni: Dictionary = cand.pick_random()
	var p: Vector3 = mapa.limitar(ni.pos, 1.0)
	var m := _criar_monstro(String(ni.modelo), clampi(int(ni.nv) + 3, 1, D.NIVEL_MAX + 40), p, false, true)
	m.hp_max *= 6.0
	m.hp = m.hp_max
	m.atk *= 1.3
	m.scale *= 1.45
	m.raio *= 1.45
	m.nome = "Lendário: " + m.nome.replace("Elite ", "")
	m.set_meta("lendario", t + LENDARIO_DUR)
	m.lendar()
	lendario = m
	hud.faixa("UM MONSTRO LENDÁRIO APARECEU!", "Marcado de roxo no mapa · some em 5 minutos · prêmio Lendário garantido", Color(0.85, 0.5, 1.0))
	som("esp_pisao", 0.6)
func _dourado_tick(t: float) -> void:
	if titulo or not (lugar in ["mundo", "livre"]) or t < _dourado_prox:
		return
	_dourado_prox = t + randf_range(300.0, 480.0)
	var hp := heroi.position
	var a := randf() * TAU
	var p: Vector3 = mapa.limitar(hp + Vector3(cos(a), 0, sin(a)) * 22.0, 1.0)
	if mapa.funda(p):
		_dourado_prox = t + 30.0
		return
	var nv: int = clampi(mapa.nivel_em(Vector2(p.x, p.z)), 1, D.NIVEL_MAX)
	var lista: Array = D.MUNDOS[tier].monstros
	var mods := lista.filter(func(x): return not D.MODELO_MONSTRO.get(D.VARIANTE[x][0] if D.VARIANTE.has(x) else x, {}).get("tipo", "") in ["grande", "voa"])
	var m := _criar_monstro((mods if not mods.is_empty() else lista).pick_random(), nv, p, false, false)
	m.hp_max *= 3.0
	m.hp = m.hp_max
	m.dourar()
	m.set_meta("dourado", t + 45.0)
	hud.faixa("MONSTRO DOURADO!", "Ele foge e some em 45 segundos: alcance e derrote para ganhar tesouro", Color(1, 0.85, 0.3))
	som("bau")

func _ia_dourado(m: Monstro, t: float, d: float, dt: float, hp: Vector3, parado: bool) -> void:
	if t > float(m.get_meta("dourado")):
		_particulas(m.position + Vector3(0, 0.6, 0), Color(1, 0.85, 0.3), 30, 4.0, 0.7, 0.15, -3.0, 90.0)
		if alvo == m:
			alvo = null
		m.estado = "morto"
		m.visible = false
		m.morto_em = t - 10.0
		E.aviso("O monstro dourado escapou...", Color(0.9, 0.75, 0.4))
		return
	if fmod(t, 0.5) < dt:
		_particulas(m.position + Vector3(0, 0.8, 0), Color(1, 0.85, 0.3), 4, 1.2, 0.5, 0.06, -1.0, 60.0)
	if parado:
		return
	if d < 15.0:
		var fuga := Vector3(m.position.x - hp.x, 0, m.position.z - hp.z).normalized()
		# vira um pouco para não ficar preso em parede
		fuga = fuga.rotated(Vector3.UP, sin(t * 0.7 + m.get_instance_id()) * 0.8)
		_andar_monstro(m, m.position + fuga * 5.0, VEL_CORRER * 0.8, dt, "correr", 1.4)
	else:
		m.tocar("idle")


# ---------- Totem do Desafio (acampamento): chama um eco do chefe do mundo no nível dela, a cada 8 minutos ----------
func _desafio(e: Dictionary) -> void:
	var t := agora()
	var pronto: float = float(E.s.get("desafio_em", {}).get(str(tier), 0.0))
	var falta: float = pronto - float(E.s.tempo)
	if falta > 0.0:
		E.aviso("O totem ainda descansa: %d:%02d" % [int(falta) / 60, int(falta) % 60], Color(0.8, 0.75, 0.65))
		return
	for m in monstros:
		if m.has_meta("eco") and m.vivo():
			E.aviso("O eco ainda está lutando!", Color(1, 0.5, 0.4))
			return
	if not E.s.has("desafio_em"):
		E.s["desafio_em"] = {}
	E.s.desafio_em[str(tier)] = float(E.s.tempo) + 480.0
	var nv: int = clampi(int(E.s.nivel) + 3, 1, D.NIVEL_MAX + 50)
	var p: Vector3 = e.pos + Vector3(0, 0, -7)
	var m := _criar_monstro(D.MUNDOS[tier].chefe, nv, mapa.limitar(p, 1.5), true, false)
	m.hp_max *= 0.6
	m.hp = m.hp_max
	m.nome = "Eco de " + D.MUNDOS[tier].nome_chefe
	m.set_meta("eco", true)
	_onda(p, 6.0, Color(0.6, 0.8, 1.0))
	_particulas(p + Vector3(0, 1.5, 0), Color(0.6, 0.8, 1.0), 40, 5.0, 0.8, 0.15, -2.0, 120.0)
	hud.faixa("DESAFIO!", "%s apareceu (nível %d)" % [m.nome, nv], Color(0.7, 0.85, 1.0))
	som("esp_pisao", 0.8)


# ---------- texturas de efeito (Kenney Particle Pack, CC0) ----------
static var _fx_tex := {}
func _tex_fx(n: String) -> Texture2D:
	if not _fx_tex.has(n):
		_fx_tex[n] = load("res://texturas/fx/%s.png" % n)
	return _fx_tex[n]

func _mat_fx(n: String, cor: Color, aditivo := true) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if aditivo:
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.albedo_texture = _tex_fx(n)
	m.albedo_color = cor
	m.disable_receive_shadows = true
	return m

# um sprite virado para a câmera
func _sprite_fx(n: String, cor: Color, tam: float) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var q := QuadMesh.new()
	q.size = Vector2(tam, tam)
	mi.mesh = q
	var m := _mat_fx(n, cor)
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi

# partículas com textura: nascem claras, passam pela cor e somem (cada uma girada de um jeito)
func _fx_part(n: String, cor: Color, qtd: int, vida: float, tam: float, vel: float, grav: Vector3, espalha: float, aditivo := true, rampa: Gradient = null) -> CPUParticles3D:
	var pt := CPUParticles3D.new()
	pt.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	pt.one_shot = true
	pt.amount = maxi(1, qtd)
	pt.lifetime = vida
	pt.explosiveness = 0.9
	pt.local_coords = false
	pt.direction = Vector3.UP
	pt.spread = espalha
	pt.initial_velocity_min = vel * 0.35
	pt.initial_velocity_max = vel
	pt.gravity = grav
	pt.damping_min = vel * 0.6
	pt.damping_max = vel * 1.2
	pt.angle_min = -180.0
	pt.angle_max = 180.0
	pt.angular_velocity_min = -90.0
	pt.angular_velocity_max = 90.0
	pt.scale_amount_min = 0.6
	pt.scale_amount_max = 1.1
	var curva := Curve.new()
	curva.add_point(Vector2(0, 0.55))
	curva.add_point(Vector2(0.25, 1.0))
	curva.add_point(Vector2(1, 0.75 if not aditivo else 0.3))
	pt.scale_amount_curve = curva
	var g := Gradient.new()
	var cc := Color(cor.r, cor.g, cor.b, cor.a)
	g.set_color(0, cc.lerp(Color(1, 1, 0.9, cc.a), 0.6) if aditivo else cc)
	g.set_color(1, Color(cc.r, cc.g, cc.b, 0.0))
	g.add_point(0.35, cc)
	pt.color_ramp = rampa if rampa else g
	var q := QuadMesh.new()
	q.size = Vector2(tam, tam)
	var m := _mat_fx(n, Color.WHITE, aditivo)
	m.vertex_color_use_as_albedo = true
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	q.material = m
	pt.mesh = q
	return pt

# mancha de queimado no chão que some devagar
func _marca_queimado(c: Vector3, r: float) -> void:
	if lugar == "vila":
		return
	var mi := MeshInstance3D.new()
	var pl := PlaneMesh.new()
	pl.size = Vector2(r * 1.6, r * 1.6)
	mi.mesh = pl
	var m := _mat_fx("scorch_02", Color(0.05, 0.04, 0.03, 0.7), false)
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	var y := mapa.chao(c) if lugar != "masmorra" else 0.0
	mi.position = Vector3(c.x, y + 0.05, c.z)
	mi.rotation.y = randf() * TAU
	_efeito_fn(mi, 4.0, func(k: float): m.albedo_color.a = 0.7 * clampf((1.0 - k) * 2.0, 0.0, 1.0))


# cores do fogo de verdade: miolo amarelo-claro, laranja, vermelho escuro, some (para magia de outra cor usa a cor dela)
func _rampa_fogo(cor: Color) -> Gradient:
	var g := Gradient.new()
	if cor.r > cor.b:
		g.set_color(0, Color(1.0, 0.97, 0.75, 1.0))
		g.set_color(1, Color(0.45, 0.2, 0.1, 0.0))
		g.add_point(0.25, Color(1.0, 0.75, 0.25, 0.95))
		g.add_point(0.55, Color(1.0, 0.42, 0.1, 0.75))
		g.add_point(0.8, Color(0.75, 0.25, 0.08, 0.35))
	else:
		g.set_color(0, cor.lerp(Color.WHITE, 0.75))
		g.set_color(1, Color(cor.r, cor.g, cor.b, 0.0))
		g.add_point(0.4, Color(cor.r, cor.g, cor.b, 0.85))
	return g

static var _pilar_tex: Texture2D
func _tex_pilar() -> Texture2D:
	if _pilar_tex:
		return _pilar_tex
	# riscos verticais claros que somem nas pontas da coluna
	var W := 64
	var H := 128
	var img := Image.create(W, H, false, Image.FORMAT_RGBA8)
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var riscos := []
	for k in 9:
		riscos.append([rng.randf() * W, rng.randf_range(1.0, 3.5), rng.randf_range(0.4, 1.0), rng.randf(), rng.randf_range(0.3, 0.8)])
	for y in H:
		var v := float(y) / H
		var borda := clampf(minf(v, 1.0 - v) * 4.0, 0.0, 1.0)
		for x in W:
			var a := 0.25
			for r in riscos:
				var dx: float = absf(x - float(r[0]))
				dx = minf(dx, W - dx)
				var vv: float = fposmod(v - float(r[3]), 1.0)
				if vv < float(r[4]):
					a += float(r[2]) * clampf(1.0 - dx / float(r[1]), 0.0, 1.0) * sin(PI * vv / float(r[4]))
			img.set_pixel(x, y, Color(1, 1, 1, clampf(a, 0.0, 1.0) * borda))
	_pilar_tex = ImageTexture.create_from_image(img)
	return _pilar_tex


var _dica_guia_vila := false
# guia da vila: põe a Yukmei de frente para o lugar, um passo antes dele (do lado da praça)
func ir_na_vila(pos: Vector3) -> void:
	var para_centro := Vector3(-pos.x, 0, -pos.z)
	para_centro = para_centro.normalized() if para_centro.length() > 0.1 else Vector3.BACK
	var alvo_p: Vector3 = mapa.limitar(pos + para_centro * 2.6, 0.35)
	heroi.position = Vector3(alvo_p.x, mapa.chao(alvo_p), alvo_p.z)
	heroi.look_at(Vector3(pos.x, heroi.position.y, pos.z), Vector3.UP, true)
	cam_yaw = heroi.rotation.y + PI
	_particulas(heroi.position + Vector3(0, 1.0, 0), Color(0.6, 0.85, 1.0), 16, 3.0, 0.6, 0.12, 0.0, 90.0)
	som("q_carga_arcano", 1.3)
	ui.fechar()


# em luta, a câmera gira sozinha para ficar atrás dela olhando o alvo
# (se o jogador arrastar a câmera, respeita por uns segundos)
var cam_mexida_em := -100.0
func _camera_no_alvo(dt: float, t: float) -> void:
	if not E.s.get("cam_alvo", true) or alvo == null or not is_instance_valid(alvo) or not alvo.vivo() or heroi.morto or heroi.montado:
		return
	if t >= em_luta_ate or t - cam_mexida_em < 2.5 or ui.aberto() or not cam_foco.is_empty():
		return
	var d := Vector3(alvo.position.x - heroi.position.x, 0, alvo.position.z - heroi.position.z)
	if d.length() < 1.0 or d.length() > 25.0:
		return
	d = d.normalized()
	var des := atan2(-d.x, -d.z)
	cam_yaw = lerp_angle(cam_yaw, des, minf(1.0, dt * 2.5))


# a cada passo: respingo na água, poeirinha quando corre ou galopa
# chão debaixo dos pés (som do passo, Kenney Impact Sounds CC0): madeira no cais e na ponte, pedra na praça
# e na masmorra, neve, grama; "" = terra batida (o passo antigo)
func _piso() -> String:
	var p := heroi.position
	if lugar == "masmorra":
		return "pedra"
	if mapa.chao(p) > mapa.altura(p.x, p.z) + 0.15:
		return "madeira"
	if mapa.na_agua(p):
		return ""
	if mapa.m_praca.size() > 0 and mapa.mascara(mapa.m_praca, p.x, p.z) > 0.4:
		return "pedra"
	if mapa.m_estrada.size() > 0 and mapa.mascara(mapa.m_estrada, p.x, p.z) > 0.4:
		return ""
	if float(mapa.dados_mundo.get("neve", 0.0)) > 0.0:
		return "neve"
	if lugar == "vila" or tier <= 1:
		return "grama"
	return ""

func _marca_passo(vel: float) -> void:
	var p := heroi.position
	if mapa.na_agua(p) and not mapa.lava:
		var r := _fx_part("circle_05", Color(0.85, 0.95, 1.0, 0.8), 6 if E.graficos() == 0 else 10, 0.45, 0.16, 2.6, Vector3(0, -9.0, 0), 35.0)
		r.position = Vector3(p.x, mapa.chao(p) + 0.1, p.z)
		add_child(r)
		r.emitting = true
		efeitos.append({"no": r, "vida": 0.6, "tipo": "fixo"})
		_onda(Vector3(p.x, mapa.chao(p) - 0.1, p.z), 0.9, Color(0.8, 0.92, 1.0))
	elif mapa.molha and mapa.chuva > 0.4 and lugar != "masmorra" and E.graficos() > 0:
		# chão encharcado: cada passo espirra água
		var r2 := _fx_part("circle_05", Color(0.8, 0.88, 1.0, 0.7), 5 if not heroi.montado else 8, 0.4, 0.1, 2.0, Vector3(0, -9.0, 0), 40.0)
		r2.position = Vector3(p.x, mapa.chao(p) + 0.08, p.z)
		add_child(r2)
		r2.emitting = true
		efeitos.append({"no": r2, "vida": 0.5, "tipo": "fixo"})
	elif E.graficos() > 0 and (vel > 5.5 or heroi.montado) and lugar != "masmorra":
		var cor_c := Color(0.62, 0.55, 0.45, 0.45) if lugar == "vila" else Color(0.55, 0.5, 0.38, 0.4)
		var pz := _fx_part("smoke_04", cor_c, 3 if not heroi.montado else 5, 0.7, 0.5 if not heroi.montado else 0.8, 0.8, Vector3(0, 0.3, 0), 60.0, false)
		pz.position = Vector3(p.x, mapa.chao(p) + 0.12, p.z)
		add_child(pz)
		pz.emitting = true
		efeitos.append({"no": pz, "vida": 0.9, "tipo": "fixo"})


# sensação de velocidade: no galope (ou correndo rápido com bônus) a lente abre um pouco
var _fov_ult := Vector3.ZERO
var _fov_vel := 0.0
func _fov_velocidade(dt: float) -> void:
	if dt <= 0.0 or cam == null:
		return
	var d := heroi.position - _fov_ult
	d.y = 0
	_fov_ult = heroi.position
	var v := d.length() / dt
	if v > 40.0:
		v = 0.0 # teleporte/viagem
	_fov_vel = lerpf(_fov_vel, v, clampf(dt * 3.0, 0.0, 1.0))
	var extra := clampf((_fov_vel - 5.8) / 5.0, 0.0, 1.0) * 9.0
	if cam_foco or ui.aberto():
		extra = 0.0
	cam.fov = lerpf(cam.fov, 58.0 + extra, clampf(dt * 4.0, 0.0, 1.0))

# toque na tela em cima de um monstro: ele vira o alvo (anel, quadro do alvo e câmera no alvo seguem)
func tocar_tela(p: Vector2) -> void:
	if cam == null or heroi.morto:
		return
	var melhor: Monstro = null
	var md := 90.0
	for m in monstros:
		if not m.vivo() or not m.visible:
			continue
		if m.position.distance_to(heroi.position) > 20.0:
			continue
		var c3: Vector3 = m.position + Vector3(0, m.alt_m * 0.5, 0)
		if cam.is_position_behind(c3):
			continue
		var d := cam.unproject_position(c3).distance_to(p)
		var r_tela := 50.0 + 30.0 * clampf(m.escala, 0.5, 3.0)
		if d < minf(md, r_tela):
			md = d
			melhor = m
	if melhor == null and construcao and lugar == "livre":
		construcao.tocou(p) # na ilha, tocar no chão mira e faz ali (bloco, peça ou ferramenta)
		return
	if melhor == null or melhor == alvo:
		return
	if alvo and is_instance_valid(alvo) and alvo.has_meta("tocado"):
		alvo.remove_meta("tocado")
	alvo = melhor
	melhor.set_meta("tocado", true)
	som("clique", 1.3)

# som ambiente: pássaros de dia nos campos, floresta e vila; vento na areia, na neve, no astral,
# ronco grave na lava e corrente de ar na masmorra (OpenGameArt CC0, sons/amb_*)
var _amb := {}
func _ambiente(dt: float) -> void:
	if _amb.is_empty():
		for n in ["passaros", "vento", "chuva", "grilos"]:
			var st: AudioStreamOggVorbis = load("res://sons/amb_%s.ogg" % n)
			st.loop = true
			var p := AudioStreamPlayer.new()
			p.stream = st
			p.volume_db = -60.0
			add_child(p)
			_amb[n] = {"p": p, "lin": 0.0}
	var ligado: bool = E.s.get("sons_on", true)
	var alvo_p := 0.0
	var alvo_v := 0.0
	var tom_v := 1.0
	var noite := e_noite()
	if lugar == "masmorra":
		alvo_v = 0.3
		tom_v = 0.55
	elif lugar == "vila" or tier <= 1:
		if noite:
			alvo_v = 0.22
			tom_v = 0.8
		else:
			alvo_p = 0.6 if lugar == "vila" else 0.75
	elif tier == 4:
		alvo_v = 0.45
		tom_v = 0.6
	else:
		alvo_v = 0.6
		tom_v = [1.0, 1.0, 0.92, 1.0, 0.6, 0.8][tier]
		if tier == 3 and agora() < _rajada_ate:
			alvo_v = 1.0
			tom_v = 1.15
	if chovendo():
		alvo_v = maxf(alvo_v, 0.5)
		alvo_p *= 0.3
	# chuva de verdade (não a neve nem a areia): barulho de chuva pela força dela
	var alvo_c := 0.0
	if lugar != "masmorra" and mapa and mapa.molha:
		alvo_c = clampf(mapa.chuva, 0.0, 1.0) * 0.85
	# grilos nas noites dos campos, florestas e da vila (Wolfgang_, CC0)
	var alvo_g := 0.0
	if noite and lugar != "masmorra" and (lugar == "vila" or tier in [0, 1, 5]) and not chovendo():
		alvo_g = 0.6
	if ui.aberto():
		alvo_p *= 0.6
		alvo_v *= 0.6
		alvo_c *= 0.6
		alvo_g *= 0.6
	for n in _amb:
		var a: Dictionary = _amb[n]
		var p: AudioStreamPlayer = a.p
		var alvo: float = ({"passaros": alvo_p, "vento": alvo_v, "chuva": alvo_c, "grilos": alvo_g}[n]) if ligado else 0.0
		a.lin = move_toward(float(a.lin), alvo, dt * 0.35)
		if a.lin <= 0.001:
			if p.playing:
				p.stop()
			continue
		if not p.playing:
			p.play(randf() * 20.0)
		p.volume_db = linear_to_db(float(a.lin)) - 14.0
		if n == "vento":
			p.pitch_scale = lerpf(p.pitch_scale, tom_v, clampf(dt, 0.0, 1.0))

# beber poção: brilhinhos subindo em volta dela, da cor da poção, e um anel no chão
func _brilho_pocao(cor: Color) -> void:
	var p := heroi.position
	var pt := _fx_part("star_06", cor, [14, 20, 28][E.graficos()], 1.1, 0.42, 1.6, Vector3(0, 2.2, 0), 25.0, false)
	pt.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	pt.emission_ring_axis = Vector3.UP
	pt.emission_ring_radius = 0.55
	pt.emission_ring_inner_radius = 0.35
	pt.emission_ring_height = 0.1
	pt.explosiveness = 0.5
	pt.position = p + Vector3(0, 0.2, 0)
	add_child(pt)
	pt.emitting = true
	efeitos.append({"no": pt, "vida": 1.4, "tipo": "fixo"})
	_onda(Vector3(p.x, mapa.chao(p) + 0.05, p.z) if lugar != "masmorra" else p, 1.2, cor)

# na vila, um "!" dourado pulando em cima do que tem coisa pronta: prêmio no Quadro de Caçadas
# (caçada feita, encomenda que dá para entregar, expedição que voltou, cerco pronto), horta para colher, giro grátis na Roda
var _marcas := {}
var _marcas_t := 0.0
func _marcas_prontas(t: float) -> void:
	if lugar != "vila" or titulo:
		return
	if t >= _marcas_t:
		_marcas_t = t + 1.0
		var pronto := {}
		var cac := false
		for c in E.cacadas().get("lista", []):
			if c.get("pego", false):
				continue
			if String(c.get("tipo", "")) == "entregar":
				if E.qtd_total(String(c.alvo)) >= int(c.qtd):
					cac = true
			elif c.feito:
				cac = true
		for pid in E.s.get("pets", []):
			if E.expedicao_pronta(String(pid)):
				cac = true
		if int(E.s.nivel) >= CERCO_NV and cerco_falta() <= 0 and cerco.is_empty():
			cac = true
		pronto["cacadas"] = cac
		var hp_ok := false
		for i in 6:
			if E.horta_pronta(i):
				hp_ok = true
		pronto["horta"] = hp_ok
		pronto["roda"] = E.roda_preco() == 0
		for e in mapa.estacoes:
			var id: String = e.id
			if not pronto.has(id):
				continue
			var l = _marcas.get(id)
			if l == null or not is_instance_valid(l):
				if not pronto[id]:
					continue
				l = Label3D.new()
				l.text = "!"
				l.font_size = 128
				l.pixel_size = 0.008
				l.outline_size = 24
				l.modulate = Color(1.0, 0.82, 0.2)
				l.outline_modulate = Color(0.25, 0.12, 0.02, 0.95)
				l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
				l.visibility_range_end = 45.0
				var p0: Vector3 = e.pos
				l.position = Vector3(p0.x, mapa.chao(p0) + {"cacadas": 4.1, "horta": 3.4, "roda": 4.5}.get(id, 3.6), p0.z)
				l.set_meta("y0", l.position.y)
				mapa.add_child(l)
				_marcas[id] = l
			l.visible = pronto[id]
	for id in _marcas:
		var l = _marcas[id]
		if is_instance_valid(l) and l.visible:
			l.position.y = float(l.get_meta("y0")) + 0.18 * sin(t * 3.0)
