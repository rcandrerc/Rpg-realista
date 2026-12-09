extends Node3D
# Teste do personagem do Tripo: praça, espantalho e ela. Controles iguais aos do Age of Embers (hud.gd):
# joystick nasce onde o dedo toca na esquerda (andar, trote, correr no fim, mistura suave), arrastar o
# resto da tela gira a câmera, pinça dá zoom, golpe e magia no canto de baixo à direita. Nada aqui entra no jogo.

# personagem do teste: a Yukmei (VRoid Studio do André, .vrm 1.0). O botão "Aparência" no alto abre o menu
# (aparencia_painel.gd). André 2026-12-06: "pode remover os outros personagens, deixa só a Yukmei" (elfa e moça saíram da pracinha)
# André 2026-12-06: a elfa 2 (Tripo, careca, menor) volta como 2º corpo, para testar os cabelos nela.
# [nome, arquivo, altura (null = a do arquivo)]
const MODELOS := [["Yukmei", "res://yukmei.vrm", null], ["Elfa", "res://elfa2.glb", null]]
const AparenciaPainel = preload("res://aparencia_painel.gd")
var painel: PanelContainer
var modelo_i := 0
const VrmCarregar = preload("res://vrm_carregar.gd")
# osso do Mixamo -> osso humano do VRM (VRMC_vrm humanBones); o vrm_carregar diz qual osso do esqueleto é cada um
const MIXAMO_VRM := {
	"Hips": "hips", "Spine": "spine", "Spine1": "chest", "Spine2": "upperChest", "Neck": "neck", "Head": "head",
	"LeftShoulder": "leftShoulder", "LeftArm": "leftUpperArm", "LeftForeArm": "leftLowerArm", "LeftHand": "leftHand",
	"RightShoulder": "rightShoulder", "RightArm": "rightUpperArm", "RightForeArm": "rightLowerArm", "RightHand": "rightHand",
	"LeftUpLeg": "leftUpperLeg", "LeftLeg": "leftLowerLeg", "LeftFoot": "leftFoot", "LeftToeBase": "leftToes",
	"RightUpLeg": "rightUpperLeg", "RightLeg": "rightLowerLeg", "RightFoot": "rightFoot", "RightToeBase": "rightToes",
	"LeftHandThumb1": "leftThumbMetacarpal", "LeftHandThumb2": "leftThumbProximal", "LeftHandThumb3": "leftThumbDistal",
	"LeftHandIndex1": "leftIndexProximal", "LeftHandIndex2": "leftIndexIntermediate", "LeftHandIndex3": "leftIndexDistal",
	"LeftHandMiddle1": "leftMiddleProximal", "LeftHandMiddle2": "leftMiddleIntermediate", "LeftHandMiddle3": "leftMiddleDistal",
	"LeftHandRing1": "leftRingProximal", "LeftHandRing2": "leftRingIntermediate", "LeftHandRing3": "leftRingDistal",
	"LeftHandPinky1": "leftLittleProximal", "LeftHandPinky2": "leftLittleIntermediate", "LeftHandPinky3": "leftLittleDistal",
	"RightHandThumb1": "rightThumbMetacarpal", "RightHandThumb2": "rightThumbProximal", "RightHandThumb3": "rightThumbDistal",
	"RightHandIndex1": "rightIndexProximal", "RightHandIndex2": "rightIndexIntermediate", "RightHandIndex3": "rightIndexDistal",
	"RightHandMiddle1": "rightMiddleProximal", "RightHandMiddle2": "rightMiddleIntermediate", "RightHandMiddle3": "rightMiddleDistal",
	"RightHandRing1": "rightRingProximal", "RightHandRing2": "rightRingIntermediate", "RightHandRing3": "rightRingDistal",
	"RightHandPinky1": "rightLittleProximal", "RightHandPinky2": "rightLittleIntermediate", "RightHandPinky3": "rightLittleDistal",
}
var mapa_ossos := {} # Mixamo -> osso dela (só VRM; vazio = mesmos nomes do Mixamo)
const VEL_ANDAR := 1.5
const VEL_TROTE := 2.8
const VEL_CORRER := 4.6
const LIMITE := 180.0 # m do centro até onde dá para ir
const JOY_RAIO := 90.0 # igual ao hud.gd
const COR_FUNDO := Color(0.1, 0.088, 0.072, 0.9)
const COR_BORDA := Color(0.72, 0.57, 0.32, 0.9)
const COR_GOLPE := Color(0.33, 0.16, 0.12, 0.95)

var heroi: Node3D
var anim: AnimationPlayer
var arvore: AnimationTree
var nomes := {} # idle/walk/trot/run/slash/cast -> nome real da animação (o conjunto em uso)
var nomes_tripo := {}
var nomes_jogo := {}
var usando_jogo := true
var mistura := 0.0 # 0 parado, 0.5 andando, 1 correndo
var cam: Camera3D
var cam_yaw := 0.0
var cam_pitch := -0.28
var cam_dist := 3.6
var mover := Vector2.ZERO
var joy_centro := Vector2.ZERO
var joy_dedo := Vector2.ZERO
var toques := {} # dedo -> "joy" | "cam" | ação
var cam_dedos := {}
var pinca := 0.0
var acao_ate := 0.0
var espantalho: Node3D
var balanco := 0.0
var fps_label: Label
var solidos := [] # [centro xz, raio]
var hud: Control
var botoes := [] # {acao, canto (do canto de baixo à direita), raio, icone, cor, apertado}
var icones := {}
# lobo de lava (Tripo, 2026-12-04): a Ruiva do jogo montada, com a pose do cavalgar.gd do Age of Embers
const Cavalgar = preload("res://cavalgar.gd")
const LoboLava = preload("res://lobo_lava.gd")
const RUIVA := "res://ruiva.glb" # o workflow copia do jogo (cache dos modelos); sem ela, o lobo anda sem ninguém
var lobo: Node3D
var ruiva: Node3D
var pose # cavalgar.gd no esqueleto da Ruiva
var montado := true
var _mola_y := 0.0 # quadril preso na sela por uma mola (como no montaria.gd)
var _mola_v := 0.0
var _sela_ant := INF

var versao := "?" # do versao.txt (o pacote baixado traz o dele)

# mobs do Tripo (André 2026-12-08: demônio e dragão humanoide na pracinha "pra eu lutar contra lá")
const MonstroTripo = preload("res://monstro_tripo.gd")
const MONSTROS := [
	{"nome": "Demônio", "arquivo": "res://demonio.glb", "pos": Vector3(-7, 0.12, -14), "vida_max": 1200.0, "dano": Vector2(55, 95),
		"raio": 0.4, "alcance": 1.8, "vel_andar": 1.4, "vel_correr": 4.0, "cor_olho": Color("ff3a2a"), "brilho_forca": 1.6},
	{"nome": "Dragão humanoide", "arquivo": "res://dragao.glb", "pos": Vector3(7, 0.12, -14), "vida_max": 1800.0, "dano": Vector2(80, 130),
		"raio": 0.7, "alcance": 2.5, "vel_andar": 1.2, "vel_correr": 3.4, "cor_olho": Color("ffb030"), "brilho_forca": 1.8},
	# André 2026-12-08 22:31: "joga mais esse na praça" (monstro de pedra com cauda, do tamanho do dragão)
	{"nome": "Monstro de Pedra", "arquivo": "res://pedra.glb", "pos": Vector3(0, 0.12, -22), "vida_max": 2200.0, "dano": Vector2(90, 140),
		"raio": 0.8, "alcance": 2.6, "vel_andar": 1.1, "vel_correr": 3.0, "cor_olho": Color("ffc040"), "brilho_forca": 1.5},
]
const HEROI_VIDA := 1500.0
var monstros := []
var heroi_vida := HEROI_VIDA
var heroi_apanhou := -99.0 # quando levou o último golpe (regenera fora de combate)
var caida_ate := 0.0 # caída: volta no centro da praça
var alvo_atual: Node3D

func _ready() -> void:
	if FileAccess.file_exists("res://versao.txt"):
		versao = FileAccess.get_file_as_string("res://versao.txt").strip_edges()
	_ambiente()
	_praca()
	_espantalho()
	_heroi()
	_lobo()
	_monstros()
	_camera()
	_interface()

# ---------------- mundo ----------------
func _ambiente() -> void:
	var ceu := ProceduralSkyMaterial.new()
	ceu.sky_top_color = Color(0.32, 0.52, 0.82)
	ceu.sky_horizon_color = Color(0.78, 0.82, 0.86)
	ceu.ground_horizon_color = Color(0.62, 0.6, 0.55)
	ceu.ground_bottom_color = Color(0.25, 0.24, 0.22)
	ceu.sun_angle_max = 20.0
	var sky := Sky.new()
	sky.sky_material = ceu
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.6
	env.ambient_light_color = Color(0.85, 0.8, 0.74)
	env.ambient_light_sky_contribution = 0.45
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.9
	env.glow_enabled = true
	env.glow_intensity = 0.2
	env.glow_bloom = 0.05
	env.fog_enabled = true
	env.fog_light_color = Color(0.75, 0.8, 0.86)
	env.fog_density = 0.004
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.08
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sol := DirectionalLight3D.new()
	sol.rotation_degrees = Vector3(-48, -35, 0)
	sol.light_energy = 1.15
	sol.light_color = Color(1.0, 0.95, 0.86)
	sol.shadow_enabled = true
	sol.shadow_blur = 1.5
	sol.directional_shadow_max_distance = 30.0
	sol.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	add_child(sol)
	var contra := DirectionalLight3D.new() # luz de recorte atrás (cabelo e ombros)
	contra.rotation_degrees = Vector3(-20, 150, 0)
	contra.light_energy = 0.45
	contra.light_color = Color(0.7, 0.8, 1.0)
	add_child(contra)

func _ruido(freq: float, cor_a: Color, cor_b: Color, normal := false) -> NoiseTexture2D:
	var n := FastNoiseLite.new()
	n.noise_type = FastNoiseLite.TYPE_CELLULAR
	n.frequency = freq
	n.cellular_return_type = FastNoiseLite.RETURN_DISTANCE2_DIV
	var t := NoiseTexture2D.new()
	t.width = 512
	t.height = 512
	t.seamless = true
	t.noise = n
	if normal:
		t.as_normal_map = true
		t.bump_strength = 6.0
	else:
		var g := Gradient.new()
		g.set_color(0, cor_a)
		g.set_color(1, cor_b)
		t.color_ramp = g
	return t

func _praca() -> void:
	# grama em volta
	var grama := MeshInstance3D.new()
	var pg := PlaneMesh.new()
	pg.size = Vector2(400, 400) # André 2026-12-05: área maior para testar a corrida do lobo
	grama.mesh = pg
	var mg := StandardMaterial3D.new()
	var ng := FastNoiseLite.new()
	ng.frequency = 0.05
	var tg := NoiseTexture2D.new()
	tg.seamless = true
	tg.noise = ng
	var gg := Gradient.new()
	gg.set_color(0, Color(0.18, 0.3, 0.1))
	gg.set_color(1, Color(0.35, 0.48, 0.18))
	tg.color_ramp = gg
	mg.albedo_texture = tg
	mg.uv1_scale = Vector3(100, 100, 1)
	mg.roughness = 0.95
	grama.material_override = mg
	add_child(grama)
	# piso de pedra da praça
	var piso := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	cil.top_radius = 14.0
	cil.bottom_radius = 14.2
	cil.height = 0.12
	cil.radial_segments = 64
	piso.mesh = cil
	piso.position.y = 0.06
	var mp := StandardMaterial3D.new()
	mp.albedo_texture = _ruido(0.02, Color(0.24, 0.22, 0.2), Color(0.46, 0.43, 0.39))
	mp.normal_enabled = true
	mp.normal_texture = _ruido(0.02, Color.BLACK, Color.WHITE, true)
	mp.uv1_scale = Vector3(6, 6, 1)
	mp.roughness = 0.85
	piso.material_override = mp
	add_child(piso)
	# fonte no meio-fundo e colunas em volta
	var pedra := StandardMaterial3D.new()
	pedra.albedo_color = Color(0.5, 0.47, 0.43)
	pedra.roughness = 0.8
	pedra.normal_enabled = true
	pedra.normal_texture = mp.normal_texture
	var fonte := MeshInstance3D.new()
	var fc := CylinderMesh.new()
	fc.top_radius = 2.2
	fc.bottom_radius = 2.4
	fc.height = 0.7
	fonte.mesh = fc
	fonte.material_override = pedra
	fonte.position = Vector3(0, 0.45, -8)
	solidos.append([Vector2(0, -8), 2.6])
	add_child(fonte)
	var agua := MeshInstance3D.new()
	var ac := CylinderMesh.new()
	ac.top_radius = 2.0
	ac.bottom_radius = 2.0
	ac.height = 0.05
	agua.mesh = ac
	var ma := StandardMaterial3D.new()
	ma.albedo_color = Color(0.2, 0.4, 0.55, 0.85)
	ma.metallic = 0.3
	ma.roughness = 0.05
	ma.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	agua.material_override = ma
	agua.position = Vector3(0, 0.78, -8)
	add_child(agua)
	for i in 10:
		var a := TAU * i / 10.0
		var col := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.3
		cm.bottom_radius = 0.38
		cm.height = 4.0
		col.mesh = cm
		col.material_override = pedra
		col.position = Vector3(cos(a) * 13.0, 2.0, sin(a) * 13.0)
		solidos.append([Vector2(col.position.x, col.position.z), 0.7])
		add_child(col)
	# pedras espalhadas pela grama, para ver a velocidade ao correr longe da praça
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	for i in 70:
		var a := rng.randf() * TAU
		var d := rng.randf_range(22.0, 170.0)
		var r := rng.randf_range(0.5, 1.4)
		var rocha := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = r
		sm.height = r * 1.3
		rocha.mesh = sm
		rocha.material_override = pedra
		rocha.position = Vector3(cos(a) * d, r * 0.3, sin(a) * d)
		solidos.append([Vector2(rocha.position.x, rocha.position.z), r])
		add_child(rocha)

func _espantalho() -> void:
	espantalho = Node3D.new()
	espantalho.position = Vector3(0, 0.12, -3.5)
	solidos.append([Vector2(0, -3.5), 0.55])
	add_child(espantalho)
	var madeira := StandardMaterial3D.new()
	madeira.albedo_color = Color(0.4, 0.27, 0.15)
	madeira.roughness = 0.9
	var palha := StandardMaterial3D.new()
	palha.albedo_color = Color(0.85, 0.72, 0.38)
	palha.roughness = 1.0
	var pano := StandardMaterial3D.new()
	pano.albedo_color = Color(0.55, 0.2, 0.15)
	pano.roughness = 0.95
	var corpo := Node3D.new()
	corpo.name = "Corpo"
	espantalho.add_child(corpo)
	var poste := MeshInstance3D.new()
	var pm := CylinderMesh.new()
	pm.top_radius = 0.06
	pm.bottom_radius = 0.07
	pm.height = 2.0
	poste.mesh = pm
	poste.material_override = madeira
	poste.position.y = 1.0
	corpo.add_child(poste)
	var braco := MeshInstance3D.new()
	var bm := CylinderMesh.new()
	bm.top_radius = 0.045
	bm.bottom_radius = 0.045
	bm.height = 1.5
	braco.mesh = bm
	braco.material_override = madeira
	braco.rotation_degrees.z = 90
	braco.position.y = 1.45
	corpo.add_child(braco)
	var tronco := MeshInstance3D.new()
	var tm := CapsuleMesh.new()
	tm.radius = 0.25
	tm.height = 0.8
	tronco.mesh = tm
	tronco.material_override = pano
	tronco.position.y = 1.25
	corpo.add_child(tronco)
	var cabeca := MeshInstance3D.new()
	var cbm := SphereMesh.new()
	cbm.radius = 0.2
	cbm.height = 0.42
	cabeca.mesh = cbm
	cabeca.material_override = palha
	cabeca.position.y = 1.85
	corpo.add_child(cabeca)
	var chapeu := MeshInstance3D.new()
	var chm := CylinderMesh.new()
	chm.top_radius = 0.02
	chm.bottom_radius = 0.32
	chm.height = 0.3
	chapeu.mesh = chm
	chapeu.material_override = palha
	chapeu.position.y = 2.1
	corpo.add_child(chapeu)

# ---------------- ela ----------------
func _heroi() -> void:
	var caminho: String = MODELOS[modelo_i][1]
	mapa_ossos = {}
	if caminho.ends_with(".vrm"):
		# VRoid: fica com a altura que o André fez (sem esticar para 1,72 m); pés na origem
		heroi = VrmCarregar.carregar(caminho)
		var humano: Dictionary = heroi.get_meta("humano", {})
		for k in MIXAMO_VRM:
			if humano.has(MIXAMO_VRM[k]):
				mapa_ossos[k] = humano[MIXAMO_VRM[k]]
		add_child(heroi)
		heroi.position = Vector3(0, 0.12, 0)
	else:
		var cena: PackedScene = load(caminho)
		heroi = cena.instantiate()
		add_child(heroi)
		heroi.position = Vector3(0, 0.12, 0)
		if MODELOS[modelo_i][2] != null:
			_ajustar_altura(heroi, MODELOS[modelo_i][2])
	anim = _achar_anim(heroi)
	if anim == null and _esqueleto(heroi): # modelo sem animação própria (a elfa): só as do jogo
		anim = AnimationPlayer.new()
		heroi.add_child(anim)
	if anim:
		for n in anim.get_animation_list():
			var b := n.to_lower()
			for chave in ["idle", "walk", "run", "slash", "cast"]:
				if b.contains(chave) and not nomes.has(chave):
					nomes[chave] = n
			if b.contains("idle") or b.contains("walk") or b.contains("run"):
				anim.get_animation(n).loop_mode = Animation.LOOP_LINEAR
		nomes_tripo = nomes.duplicate()
		_animacoes_do_jogo()
		nomes = nomes_jogo.duplicate() if not nomes_jogo.is_empty() else nomes_tripo.duplicate()
		usando_jogo = not nomes_jogo.is_empty()
		print("animações: ", anim.get_animation_list(), " -> ", nomes)
		_montar_arvore()
	for m in _malhas(heroi):
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON

# animações Mixamo do Age of Embers (pasta mixamo das fontes), passadas para o esqueleto dela.
# A do Tripo só fica se faltar alguma.
const DO_JOGO := {
	"idle": "res://anims/parada.fbx", "walk": "res://anims/andar.fbx", "trot": "res://anims/trote.fbx",
	"run": "res://anims/corrida.fbx", "slash": "res://anims/mx_inward_slashing_with_a_sword_standing_st.fbx",
	"cast": "res://anims/mx_one_handed_casting_spell_fowards.fbx",
}

func _animacoes_do_jogo() -> void:
	var dst := _esqueleto(heroi)
	if dst == null:
		return
	var raiz := anim.get_node(anim.root_node)
	var caminho := String(raiz.get_path_to(dst))
	var lib := AnimationLibrary.new()
	var rt: Retarget = null
	for chave in DO_JOGO:
		if not ResourceLoader.exists(DO_JOGO[chave]):
			continue
		var cena: Node = (load(DO_JOGO[chave]) as PackedScene).instantiate()
		var sk := _esqueleto(cena)
		var ap := _achar_anim(cena)
		if sk and ap and ap.get_animation_list().size() > 0:
			if rt == null:
				rt = Retarget.new(sk, dst, mapa_ossos)
			else:
				rt.src = sk
			var a := rt.converter(ap.get_animation(ap.get_animation_list()[0]), caminho)
			a.loop_mode = Animation.LOOP_LINEAR if chave in ["idle", "walk", "trot", "run"] else Animation.LOOP_NONE
			lib.add_animation(chave, a)
			nomes_jogo[chave] = "jogo/" + chave
		cena.free()
	anim.add_animation_library("jogo", lib)
	for chave in nomes_tripo: # o que faltar no jogo usa o do Tripo
		if not nomes_jogo.has(chave):
			nomes_jogo[chave] = nomes_tripo[chave]

# botão no alto: troca entre as animações do jogo e as do Tripo
func _trocar_animacoes() -> void:
	if nomes_jogo.is_empty() or nomes_tripo.is_empty(): # a elfa só tem as do jogo
		return
	usando_jogo = not usando_jogo
	nomes = (nomes_jogo if usando_jogo else nomes_tripo).duplicate()
	_montar_arvore()

# corpo escolhido no menu Aparência: troca no mesmo lugar
func trocar_corpo(i: int) -> void:
	if i == modelo_i or i < 0 or i >= MODELOS.size():
		return
	var pos := heroi.global_position
	var rot := heroi.rotation.y
	heroi.queue_free()
	heroi = null
	arvore = null
	anim = null
	nomes = {}
	nomes_tripo = {}
	nomes_jogo = {}
	modelo_i = i
	_heroi()
	heroi.global_position = pos
	heroi.rotation.y = rot
	heroi.visible = not montado or ruiva == null
	painel.ligar(heroi)

func _esqueleto(n: Node) -> Skeleton3D:
	if n is Skeleton3D:
		return n
	for c in n.get_children():
		var r := _esqueleto(c)
		if r:
			return r
	return null

# parado -> andar -> trote -> correr numa mistura só (BlendSpace1D), e golpe/magia por cima (OneShot)
func _montar_arvore() -> void:
	var bt := AnimationNodeBlendTree.new()
	var bs := AnimationNodeBlendSpace1D.new()
	bs.sync = true
	for par in [["idle", 0.0], ["walk", 0.35], ["trot", 0.7], ["run", 1.0]]:
		if nomes.has(par[0]):
			var a := AnimationNodeAnimation.new()
			a.animation = nomes[par[0]]
			bs.add_blend_point(a, par[1])
	bt.add_node("mov", bs, Vector2(0, 0))
	var ult := "mov"
	for chave in ["slash", "cast"]:
		if not nomes.has(chave):
			continue
		var a := AnimationNodeAnimation.new()
		a.animation = nomes[chave]
		bt.add_node("a_" + chave, a, Vector2(200, 200))
		var os := AnimationNodeOneShot.new()
		os.fadein_time = 0.12
		os.fadeout_time = 0.25
		bt.add_node("os_" + chave, os, Vector2(400, 0))
		bt.connect_node("os_" + chave, 0, ult)
		bt.connect_node("os_" + chave, 1, "a_" + chave)
		ult = "os_" + chave
	bt.connect_node("output", 0, ult)
	if arvore:
		arvore.queue_free()
	arvore = AnimationTree.new()
	arvore.tree_root = bt
	anim.get_parent().add_child(arvore)
	arvore.anim_player = arvore.get_path_to(anim)
	arvore.root_node = arvore.get_path_to(anim.get_parent())
	arvore.active = true

func _ajustar_altura(n: Node3D, alvo: float) -> void:
	var aabb := AABB()
	var primeiro := true
	for m in _malhas(n):
		var b: AABB = m.global_transform * m.get_aabb()
		aabb = b if primeiro else aabb.merge(b)
		primeiro = false
	if aabb.size.y > 0.01:
		var s := alvo / aabb.size.y
		n.scale *= s
		n.position.y += 0.12 - aabb.position.y * s

func _malhas(n: Node) -> Array:
	var r := []
	if n is MeshInstance3D:
		r.append(n)
	for c in n.get_children():
		r.append_array(_malhas(c))
	return r

func _achar_anim(n: Node) -> AnimationPlayer:
	if n is AnimationPlayer:
		return n
	for c in n.get_children():
		var a := _achar_anim(c)
		if a:
			return a
	return null

func _acao(chave: String, tempo: float) -> void:
	if arvore == null or not nomes.has(chave):
		return
	arvore.set("parameters/os_%s/request" % chave, AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)
	get_tree().create_timer(tempo).timeout.connect(func():
		arvore.set("parameters/os_%s/request" % chave, AnimationNodeOneShot.ONE_SHOT_REQUEST_FADE_OUT))

func _duracao(chave: String, maximo: float) -> float:
	if anim and nomes.has(chave):
		return min(anim.get_animation(nomes[chave]).length, maximo)
	return maximo
# ---------------- lobo e Ruiva ----------------
func _lobo() -> void:
	lobo = LoboLava.new()
	add_child(lobo)
	lobo.position = Vector3(2.5, 0.12, 1.5)
	var cena: PackedScene = null
	if ResourceLoader.exists(RUIVA):
		cena = load(RUIVA)
	elif OS.get_environment("RUIVA_PCK") != "" and ProjectSettings.load_resource_pack(OS.get_environment("RUIVA_PCK"), false):
		cena = load("res://modelos/ruiva.glb") # só no PC de quem testa (pacote do jogo)
	if cena:
		ruiva = cena.instantiate()
		add_child(ruiva)
		var ap := _achar_anim(ruiva)
		if ap and ap.has_animation("parada"):
			ap.get_animation("parada").loop_mode = Animation.LOOP_LINEAR
			ap.play("parada")
		var sk := _esqueleto(ruiva)
		pose = Cavalgar.new()
		sk.add_child(pose)
		pose.preparar(sk)
		_pintar_ruiva(ruiva)
	_montar(false) # 2026-12-06: abre a pé, com a Yukmei; "Montar no lobo" continua no botão

# mesmo estilo do pintar() do jogo (main.gd do Age of Embers) para a Ruiva: toon, contorno escuro, cabelo ruivo
func _pintar_ruiva(raiz: Node) -> void:
	for mi in _malhas(raiz):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		for i in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(i)
			if not (m is StandardMaterial3D):
				continue
			var nome_mat: String = m.resource_name + " " + mi.mesh.surface_get_name(i)
			var n: StandardMaterial3D = m.duplicate()
			n.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
			n.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
			n.metallic = 0.0
			n.roughness = 1.0
			n.normal_enabled = false
			n.emission_enabled = false
			if "(Outline)" in nome_mat:
				n.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
				n.cull_mode = BaseMaterial3D.CULL_FRONT
				n.grow = true
				n.grow_amount = 0.006
				n.albedo_color = Color(0.12, 0.08, 0.08)
				n.albedo_texture = null
			else:
				if "SKIN" in nome_mat:
					n.albedo_color = Color(1.0, 0.9, 0.84)
					n.backlight_enabled = true
					n.backlight = Color(0.24, 0.1, 0.06) if "Face" in nome_mat else Color(0.32, 0.12, 0.07)
				n.rim_enabled = true
				n.rim = 0.32 if "SKIN" in nome_mat else 0.25
				n.rim_tint = 0.6
			if "HAIR" in nome_mat:
				n.albedo_color = Color(0.9, 0.5, 0.36)
			mi.mesh.surface_set_material(i, n)

func _montar(sim: bool) -> void:
	montado = sim
	if montado:
		lobo.rotation.y = heroi.rotation.y
		lobo.global_position = Vector3(heroi.global_position.x, lobo.global_position.y, heroi.global_position.z)
		cam_dist = max(cam_dist, 5.0)
	else:
		var lado := lobo.global_basis.x.normalized()
		heroi.global_position = lobo.global_position + lado * 1.1
		heroi.rotation.y = lobo.rotation.y
		cam_dist = 3.6
	heroi.visible = not montado or ruiva == null
	if ruiva:
		ruiva.visible = montado
	_sela_ant = INF

func corpo() -> Node3D:
	return lobo if montado else heroi

# o que o montaria.gd do jogo faz a cada quadro: sela, mãos na juba, pés no flanco
func _cavaleiro(dt: float) -> void:
	if ruiva == null or not montado:
		return
	ruiva.global_position = Vector3(lobo.global_position.x, lobo.global_position.y, lobo.global_position.z)
	ruiva.rotation.y = lobo.rotation.y
	var b: Basis = lobo.global_basis.orthonormalized()
	var k: float = lobo.escala
	var lombo: Vector3 = lobo.lombo()
	var sy := lombo.y
	if _sela_ant == INF:
		_sela_ant = sy
		_mola_y = 0.0
	var dts: float = min(dt, 0.05)
	_mola_y -= sy - _sela_ant
	_sela_ant = sy
	_mola_v += (-_mola_y * 260.0 - _mola_v * 15.0) * dts
	_mola_y = clamp(_mola_y + _mola_v * dts, -0.08, 0.08)
	pose.sela = Vector3(lombo.x, sy + _mola_y, lombo.z) + b.y * lobo.SELA_ALTURA
	pose.pulo = 0.0
	pose.tronco = clamp(_mola_v * 0.2, -0.12, 0.12)
	pose.pescoco = pose.tronco
	pose.lombo = 0.0
	pose.frente_lobo = b.z
	pose.lado_lobo = b.x
	pose.cima_lobo = b.y
	pose.com_sela = true
	var nuca: Vector3 = lobo.nuca()
	for i in 2:
		var l: float = 1.0 if i == 0 else -1.0
		pose.pegada[i] = nuca + b * (Vector3(l * 0.06, 0.12, -0.02) * k)
		pose.pe[i] = lombo + b * (Vector3(l * lobo.FLANCO, -0.06, -0.09) * k) # mais alto que no lobo do jogo: este é mais alto no lombo

# ---------------- câmera ----------------
func _camera() -> void:
	cam = Camera3D.new()
	cam.fov = 55
	add_child(cam)
	_mover_camera(1.0)

func _mover_camera(t: float) -> void:
	if vitrine:
		var a := heroi.global_position + vit_alvo
		var o := Vector3(0, 0, vit_dist).rotated(Vector3.RIGHT, vit_pitch).rotated(Vector3.UP, vit_yaw)
		cam.global_position = cam.global_position.lerp(a + o, t)
		cam.look_at(a, Vector3.UP)
		# ela aparece no meio do que sobra da tela (o menu fica à direita)
		var tela := get_viewport().get_visible_rect().size
		var meia := tan(deg_to_rad(cam.fov) * 0.5) * cam.global_position.distance_to(a) * tela.x / tela.y
		cam.h_offset = meia * (AparenciaPainel.LARGURA + 14.0) / tela.x
		return
	cam.h_offset = 0.0
	var alvo := corpo().global_position + Vector3(0, 1.9 if montado else 1.2, 0)
	var off := Vector3(0, 0, cam_dist).rotated(Vector3.RIGHT, cam_pitch).rotated(Vector3.UP, cam_yaw)
	# coluna entre ela e a câmera: a câmera chega mais perto (como no jogo, a vista não fica tapada)
	var a := Vector2(alvo.x, alvo.z)
	var b := a + Vector2(off.x, off.z)
	var k := 1.0
	for so in solidos:
		if so[1] > 1.0: # a fonte é baixa, a câmera passa por cima
			continue
		var ab := b - a
		var tt := clampf((so[0] - a).dot(ab) / max(ab.length_squared(), 0.0001), 0.0, 1.0)
		if (a + ab * tt).distance_to(so[0]) < so[1] * 0.8:
			k = min(k, max(0.25, tt - 0.12))
	cam.global_position = cam.global_position.lerp(alvo + off * k, t)
	cam.look_at(alvo, Vector3.UP)

# ---------------- interface ----------------
# ---------------- interface (mesmo desenho e posições do hud.gd do Age of Embers) ----------------
func _interface() -> void:
	var ui := CanvasLayer.new()
	add_child(ui)
	hud = Control.new()
	hud.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.draw.connect(_desenhar)
	ui.add_child(hud)
	fps_label = Label.new()
	fps_label.position = Vector2(20, 14)
	fps_label.add_theme_font_size_override("font_size", 22)
	fps_label.add_theme_color_override("font_outline_color", Color.BLACK)
	fps_label.add_theme_constant_override("outline_size", 6)
	ui.add_child(fps_label)
	# menu Aparência (André 2026-12-06), por cima do resto
	var ui2 := CanvasLayer.new()
	ui2.layer = 2
	add_child(ui2)
	painel = AparenciaPainel.new()
	painel.visible = false
	painel.corpos = MODELOS.map(func(m): return m[0])
	painel.ao_trocar_corpo = trocar_corpo
	ui2.add_child(painel)
	if painel.estado.corpo != modelo_i and painel.estado.corpo < MODELOS.size():
		trocar_corpo(int(painel.estado.corpo))
	else:
		painel.ligar(heroi)
	painel.visibility_changed.connect(func(): _vitrine(painel.visible))
	# golpe no canto, magia no arco das skills (primeira posição do arco do jogo)
	var ang := deg_to_rad(80.0)
	botoes.append({"acao": "magia", "canto": Vector2(80, 158) + Vector2(cos(ang), sin(ang)) * 172.0, "raio": 33.0, "icone": "magia", "cor": COR_FUNDO, "apertado": false})
	botoes.append({"acao": "golpe", "canto": Vector2(80, 158), "raio": 56.0, "icone": "basico", "cor": COR_GOLPE, "apertado": false})

func _centro(b: Dictionary) -> Vector2:
	return hud.size - b.canto

func _icone(n: String) -> Texture2D:
	if not icones.has(n):
		icones[n] = load("res://icones/%s.svg" % n)
	return icones[n]

func _desenhar() -> void:
	if vitrine:
		var rv := _rect_personagem()
		hud.draw_rect(rv, Color(0.33, 0.16, 0.12, 0.92))
		hud.draw_rect(rv, COR_BORDA, false, 2.0)
		var tv := "Voltar à praça"
		var wv := ThemeDB.fallback_font.get_string_size(tv, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
		hud.draw_string(ThemeDB.fallback_font, rv.position + Vector2((rv.size.x - wv) * 0.5, 32), tv, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(1, 0.92, 0.7))
		return
	if "joy" in toques.values():
		hud.draw_circle(joy_centro, 96, Color(1, 1, 1, 0.12))
		hud.draw_circle(joy_centro, 96, Color(1, 1, 1, 0.25), false, 2.0)
		hud.draw_circle(joy_centro + mover * JOY_RAIO, 40, Color(1, 1, 1, 0.55))
	if not monstros.is_empty(): # vida do herói (os mobs do Tripo batem de verdade)
		var rv := Rect2(Vector2(20, 50), Vector2(320, 22))
		hud.draw_rect(rv, Color(0.08, 0.05, 0.04, 0.85))
		hud.draw_rect(Rect2(rv.position, Vector2(rv.size.x * heroi_vida / HEROI_VIDA, rv.size.y)), Color(0.78, 0.18, 0.14))
		hud.draw_rect(rv, COR_BORDA, false, 2.0)
		var tv := "%d / %d" % [roundi(heroi_vida), roundi(HEROI_VIDA)]
		hud.draw_string_outline(ThemeDB.fallback_font, rv.position + Vector2(8, 17), tv, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, 4, Color.BLACK)
		hud.draw_string(ThemeDB.fallback_font, rv.position + Vector2(8, 17), tv, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color.WHITE)
		if heroi_vida <= 0.0:
			var fc := ThemeDB.fallback_font
			var tc := "Você caiu"
			var wc := fc.get_string_size(tc, HORIZONTAL_ALIGNMENT_LEFT, -1, 54).x
			hud.draw_string_outline(fc, Vector2((hud.size.x - wc) * 0.5, hud.size.y * 0.4), tc, HORIZONTAL_ALIGNMENT_LEFT, -1, 54, 10, Color.BLACK)
			hud.draw_string(fc, Vector2((hud.size.x - wc) * 0.5, hud.size.y * 0.4), tc, HORIZONTAL_ALIGNMENT_LEFT, -1, 54, Color(1, 0.35, 0.3))
	for b in botoes:
		var c := _centro(b)
		var r: float = b.raio * (0.94 if b.apertado else 1.0)
		hud.draw_circle(c + Vector2(0, 3), r, Color(0, 0, 0, 0.35))
		hud.draw_circle(c, r, b.cor)
		var borda: Color = COR_BORDA if b.cor == COR_FUNDO else b.cor.lightened(0.35)
		hud.draw_circle(c, r, borda, false, 2.5)
		var t := _icone(b.icone)
		if t:
			var s := r * 1.15
			hud.draw_texture_rect(t, Rect2(c - Vector2(s, s) * 0.5, Vector2(s, s)), false)
	var rb := _rect_troca()
	hud.draw_rect(rb, Color(0.1, 0.088, 0.072, 0.88))
	hud.draw_rect(rb, COR_BORDA, false, 2.0)
	var fb := ThemeDB.fallback_font
	var rm := _rect_montar()
	hud.draw_rect(rm, Color(0.33, 0.16, 0.12, 0.92))
	hud.draw_rect(rm, COR_BORDA, false, 2.0)
	var tm := "Descer do lobo" if montado else "Montar no lobo"
	var wm := ThemeDB.fallback_font.get_string_size(tm, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
	hud.draw_string(ThemeDB.fallback_font, rm.position + Vector2((rm.size.x - wm) * 0.5, 32), tm, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(1, 0.92, 0.7))
	var tb := "Animações: " + ("JOGO" if usando_jogo else "TRIPO")
	var wb := fb.get_string_size(tb, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
	hud.draw_string(fb, rb.position + Vector2((rb.size.x - wb) * 0.5, 32), tb, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(1, 0.92, 0.7))
	# André 2026-12-04: jeitos da corrida do lobo (A B C D) e câmera lenta para ver as patas
	if lobo and lobo.patas:
		for par in [[_rect_estilo(), "Corrida " + lobo.nomes_modo()[lobo.modo]], [_rect_lento(), "Câmera lenta: " + ("SIM" if Engine.time_scale < 1.0 else "não")]]:
			var r: Rect2 = par[0]
			hud.draw_rect(r, Color(0.1, 0.088, 0.072, 0.88))
			hud.draw_rect(r, COR_BORDA, false, 2.0)
			var w := fb.get_string_size(par[1], HORIZONTAL_ALIGNMENT_LEFT, -1, 18).x
			hud.draw_string(fb, r.position + Vector2((r.size.x - w) * 0.5, 31), par[1], HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color(1, 0.92, 0.7))
	var rp := _rect_personagem()
	hud.draw_rect(rp, Color(0.1, 0.088, 0.072, 0.88))
	hud.draw_rect(rp, COR_BORDA, false, 2.0)
	var tp := "Aparência"
	var wp := fb.get_string_size(tp, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
	hud.draw_string(fb, rp.position + Vector2((rp.size.x - wp) * 0.5, 32), tp, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(1, 0.92, 0.7))
	if Time.get_ticks_msec() < 9000: # dica só no começo
		var f := ThemeDB.fallback_font
		var txt := "Esquerda: joystick (metade anda, fim corre)   ·   Resto da tela: girar câmera   ·   Dois dedos: zoom"
		hud.draw_string_outline(f, Vector2(20, hud.size.y - 18), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 17, 5, Color(0, 0, 0, 0.8))
		hud.draw_string(f, Vector2(20, hud.size.y - 18), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 17, Color.WHITE)

func _rect_montar() -> Rect2:
	return Rect2(Vector2(hud.size.x - 500, 14), Vector2(230, 48))

func _rect_estilo() -> Rect2:
	return Rect2(Vector2(hud.size.x - 500, 70), Vector2(230, 48))

func _rect_lento() -> Rect2:
	return Rect2(Vector2(hud.size.x - 250, 70), Vector2(230, 48))

func _rect_troca() -> Rect2:
	return Rect2(Vector2(hud.size.x - 250, 14), Vector2(230, 48))

func _rect_personagem() -> Rect2:
	return Rect2(Vector2(hud.size.x - 750, 14), Vector2(230, 48))

func _dist_pinca() -> float:
	if cam_dedos.size() < 2:
		return 0.0
	var v := cam_dedos.values()
	return (v[0] as Vector2).distance_to(v[1])

func _apertar(acao: String) -> void:
	if acao == "golpe":
		_golpe()
	elif acao == "magia":
		_magia()

func _input(ev: InputEvent) -> void:
	if painel and painel.visible and ev is InputEventScreenTouch and ev.pressed and ev.position.x > hud.size.x - AparenciaPainel.LARGURA - 14:
		return # toque no menu: só o menu
	if vitrine:
		_input_vitrine(ev)
		return
	if ev is InputEventScreenTouch:
		if ev.pressed and _rect_montar().has_point(ev.position):
			_montar(not montado)
			return
		if ev.pressed and lobo and lobo.patas and _rect_estilo().has_point(ev.position):
			lobo.trocar_modo()
			return
		if ev.pressed and lobo and lobo.patas and _rect_lento().has_point(ev.position):
			Engine.time_scale = 1.0 if Engine.time_scale < 1.0 else 0.3
			return
		if ev.pressed and _rect_troca().has_point(ev.position):
			_trocar_animacoes()
			return
		if ev.pressed and _rect_personagem().has_point(ev.position):
			painel.visible = not painel.visible
			return
		if ev.pressed:
			for b in botoes:
				if ev.position.distance_to(_centro(b)) <= b.raio * 1.15:
					toques[ev.index] = b.acao
					b.apertado = true
					_apertar(b.acao)
					return
			if ev.position.x < hud.size.x * 0.42 and not ("joy" in toques.values()):
				toques[ev.index] = "joy"
				joy_centro = ev.position
				joy_dedo = ev.position
			else:
				toques[ev.index] = "cam"
				cam_dedos[ev.index] = ev.position
				pinca = _dist_pinca()
		else:
			var o = toques.get(ev.index)
			toques.erase(ev.index)
			cam_dedos.erase(ev.index)
			pinca = _dist_pinca()
			if o == "joy":
				mover = Vector2.ZERO
			for b in botoes:
				if b.acao == o:
					b.apertado = false
	elif ev is InputEventScreenDrag:
		var o = toques.get(ev.index)
		if o == "joy":
			joy_dedo = ev.position
			var d: Vector2 = (joy_dedo - joy_centro) / JOY_RAIO
			mover = d.limit_length(1.0)
			if d.length() > 1.4: # o joystick vem atrás do dedo
				joy_centro = joy_dedo - d.normalized() * JOY_RAIO * 1.4
		elif o == "cam":
			cam_dedos[ev.index] = ev.position
			if cam_dedos.size() >= 2 and not ("joy" in toques.values()):
				var dd := _dist_pinca()
				if pinca > 0.0 and dd > 0.0:
					cam_dist = clamp(cam_dist * pinca / dd, 1.4, 9.0)
				pinca = dd
			else:
				cam_yaw -= ev.relative.x * 0.006
				cam_pitch = clamp(cam_pitch - ev.relative.y * 0.004, -1.1, 0.25)
	elif ev is InputEventMouseButton and ev.pressed:
		if ev.button_index == MOUSE_BUTTON_WHEEL_UP:
			cam_dist = max(1.4, cam_dist * 0.9)
		elif ev.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			cam_dist = min(9.0, cam_dist / 0.9)
func _golpe() -> void:
	if montado:
		return
	if Time.get_ticks_msec() / 1000.0 < acao_ate:
		return
	_virar_para_espantalho()
	var dur := _duracao("slash", 1.5)
	_acao("slash", dur)
	acao_ate = Time.get_ticks_msec() / 1000.0 + dur
	var alvo := alvo_atual
	var perto: float = 2.2 + (float(alvo.raio) if alvo != espantalho else 0.0)
	if heroi.global_position.distance_to(alvo.global_position) < perto:
		get_tree().create_timer(dur * 0.45).timeout.connect(_acertar.bind(alvo))

func _magia() -> void:
	if montado:
		return
	if Time.get_ticks_msec() / 1000.0 < acao_ate:
		return
	_virar_para_espantalho()
	var dur := _duracao("cast", 2.0)
	_acao("cast", dur)
	acao_ate = Time.get_ticks_msec() / 1000.0 + dur
	get_tree().create_timer(dur * 0.5).timeout.connect(_bola_de_fogo)
func _virar_para_espantalho() -> void:
	alvo_atual = _alvo()
	var d := alvo_atual.global_position - heroi.global_position
	d.y = 0
	if d.length() > 0.1:
		heroi.rotation.y = atan2(d.x, d.z)

func _bola_de_fogo() -> void:
	var bola := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.15
	sm.height = 0.3
	bola.mesh = sm
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(1.0, 0.5, 0.15)
	m.emission_enabled = true
	m.emission = Color(1.0, 0.45, 0.1)
	m.emission_energy_multiplier = 6.0
	bola.material_override = m
	var luz := OmniLight3D.new()
	luz.light_color = Color(1, 0.55, 0.2)
	luz.light_energy = 2.0
	luz.omni_range = 3.0
	bola.add_child(luz)
	add_child(bola)
	var ini := heroi.global_position + Vector3(0, 1.3, 0) + heroi.global_transform.basis.z * 0.5
	var alvo := alvo_atual
	var fim: Vector3 = alvo.centro() if alvo != espantalho else espantalho.global_position + Vector3(0, 1.3, 0)
	bola.global_position = ini
	var tw := create_tween()
	tw.tween_property(bola, "global_position", fim, ini.distance_to(fim) / 12.0)
	tw.tween_callback(func(): bola.queue_free(); _acertar(alvo))

func _acertar(alvo: Node3D = null) -> void:
	if alvo == null:
		alvo = espantalho
	var qto := randi_range(80, 160)
	if alvo != espantalho:
		if not alvo.vivo():
			return
		alvo.levar(qto)
		_numero(str(qto), alvo.global_position + Vector3(randf_range(-0.3, 0.3), alvo.alto + 0.1, 0), Color(1, 0.9, 0.3))
		return
	balanco = 1.0
	_numero(str(qto), espantalho.global_position + Vector3(randf_range(-0.3, 0.3), 2.2, 0), Color(1, 0.9, 0.3))

func _numero(txt: String, onde: Vector3, cor: Color) -> void:
	var t := Label3D.new()
	t.text = txt
	t.font_size = 96
	t.modulate = cor
	t.outline_size = 18
	t.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	t.no_depth_test = true
	add_child(t)
	t.global_position = onde
	var tw := create_tween()
	tw.set_parallel()
	tw.tween_property(t, "global_position:y", t.global_position.y + 1.0, 0.8)
	tw.tween_property(t, "modulate:a", 0.0, 0.8)
	tw.chain().tween_callback(t.queue_free)

# ---------------- mobs do Tripo ----------------
func _monstros() -> void:
	for cfg in MONSTROS:
		if not ResourceLoader.exists(cfg.arquivo):
			continue
		var m := MonstroTripo.new()
		add_child(m)
		var c: Dictionary = cfg.duplicate()
		var pos: Vector3 = c.pos
		c.erase("pos")
		m.preparar(c, pos, self)
		m.rotation.y = PI * 0.0 + atan2(-pos.x, -pos.z)
		monstros.append(m)

# golpe e magia vão no monstro vivo mais perto (até 20 m); sem nenhum, no espantalho
func _alvo() -> Node3D:
	var melhor: Node3D = espantalho
	var md := 20.0
	for m in monstros:
		if m.vivo():
			var d: float = heroi.global_position.distance_to(m.global_position)
			if d < md:
				md = d
				melhor = m
	return melhor

func heroi_apanha(qto: float, _quem) -> void:
	if heroi_vida <= 0.0:
		return
	heroi_vida = max(0.0, heroi_vida - qto)
	heroi_apanhou = Time.get_ticks_msec() / 1000.0
	_numero(str(roundi(qto)), corpo().global_position + Vector3(randf_range(-0.3, 0.3), 2.0, 0), Color(1, 0.3, 0.25))
	if heroi_vida <= 0.0:
		caida_ate = heroi_apanhou + 3.0
		if montado:
			_montar(false)
		heroi.rotation.x = -PI * 0.5 # caída de costas
		heroi.position.y = 0.35

func _mobs(dt: float, agora: float) -> void:
	if heroi_vida <= 0.0 and agora >= caida_ate: # volta no centro da praça, vida cheia
		heroi_vida = HEROI_VIDA
		heroi.rotation.x = 0.0
		heroi.global_position = Vector3(0, 0.12, 0)
	elif heroi_vida > 0.0 and agora - heroi_apanhou > 5.0:
		heroi_vida = min(HEROI_VIDA, heroi_vida + HEROI_VIDA * 0.04 * dt)
	var c := corpo()
	var hp := c.global_position
	for m in monstros:
		m.passo(dt, hp, heroi_vida > 0.0)
		if not m.vivo():
			continue
		# um não entra no outro nem no herói
		for o in monstros:
			if o != m and o.vivo():
				var d: Vector3 = m.global_position - o.global_position
				d.y = 0
				var r: float = m.raio + o.raio
				if d.length() < r and d.length() > 0.001:
					m.global_position += d.normalized() * (r - d.length()) * 0.5
		var pm := Vector2(m.global_position.x, m.global_position.z) # fonte, colunas e espantalho valem para eles também
		for so in solidos:
			var ds: Vector2 = pm - so[0]
			if ds.length() < so[1] + m.raio:
				pm = so[0] + (ds.normalized() if ds.length() > 0.001 else Vector2(1, 0)) * (so[1] + m.raio)
		m.global_position.x = pm.x
		m.global_position.z = pm.y
		var dh: Vector3 = hp - m.global_position
		dh.y = 0
		var rr: float = m.raio + (0.6 if montado else 0.3)
		if dh.length() < rr and dh.length() > 0.001:
			c.global_position += dh.normalized() * (rr - dh.length())

# ---------------- tela da Aparência (André 2026-12-06) ----------------
# Como o criador do jogo: só ela, fundo liso, um dedo gira 360, pinça dá zoom, dois dedos arrastam (rosto, cabelo, roupa).
var vitrine := false
var vit_yaw := 0.0
var vit_pitch := -0.05
var vit_dist := 2.4
var vit_alvo := Vector3(0, 0.95, 0)
var vit_dedos := {}
var vit_pinca := 0.0
var vit_meio := Vector2.ZERO
var _escondidos := []
var _fundo_antes := {}

func _vitrine(sim: bool) -> void:
	if sim == vitrine:
		return
	vitrine = sim
	var env: Environment = get_node_or_null("WorldEnvironment").environment if get_node_or_null("WorldEnvironment") else null
	if env == null:
		for c in get_children():
			if c is WorldEnvironment:
				env = c.environment
	if sim:
		if montado:
			_montar(false)
		mover = Vector2.ZERO
		toques.clear()
		cam_dedos.clear()
		_escondidos = []
		for c in get_children():
			if c is Node3D and c != heroi and c != cam and not (c is Light3D) and c.visible:
				c.visible = false
				_escondidos.append(c)
		if env:
			_fundo_antes = {"modo": env.background_mode, "neblina": env.fog_enabled}
			env.background_mode = Environment.BG_COLOR
			env.background_color = Color(0.16, 0.15, 0.17)
			env.fog_enabled = false
		var alt := heroi.scale.y
		vit_alvo = Vector3(0, 0.95 * alt, 0)
		vit_dist = 2.4 * alt
		vit_pitch = -0.05
		vit_yaw = heroi.rotation.y
		vit_dedos.clear()
	else:
		for c in _escondidos:
			if is_instance_valid(c):
				c.visible = true
		_escondidos = []
		if env and not _fundo_antes.is_empty():
			env.background_mode = _fundo_antes.modo
			env.fog_enabled = _fundo_antes.neblina
		cam.h_offset = 0.0

func _input_vitrine(ev: InputEvent) -> void:
	if ev is InputEventScreenTouch:
		if ev.pressed:
			if _rect_personagem().has_point(ev.position):
				painel.visible = false
				return
			vit_dedos[ev.index] = ev.position
		else:
			vit_dedos.erase(ev.index)
		vit_pinca = 0.0
		if vit_dedos.size() >= 2:
			var v := vit_dedos.values()
			vit_pinca = (v[0] as Vector2).distance_to(v[1])
			vit_meio = ((v[0] as Vector2) + (v[1] as Vector2)) * 0.5
	elif ev is InputEventScreenDrag and vit_dedos.has(ev.index):
		vit_dedos[ev.index] = ev.position
		if vit_dedos.size() >= 2:
			var v := vit_dedos.values()
			var dd := (v[0] as Vector2).distance_to(v[1])
			var meio := ((v[0] as Vector2) + (v[1] as Vector2)) * 0.5
			if vit_pinca > 0.0 and dd > 0.0:
				vit_dist = clampf(vit_dist * vit_pinca / dd, 0.3, 5.0)
			# arrastar com dois dedos: leva o ponto olhado (sobe/desce e para os lados)
			var passo := (meio - vit_meio) * vit_dist * 0.0016
			vit_alvo += -cam.global_basis.x * passo.x + Vector3.UP * passo.y
			vit_alvo.y = clampf(vit_alvo.y, 0.0, 2.0 * heroi.scale.y)
			vit_alvo.x = clampf(vit_alvo.x, -0.6, 0.6)
			vit_alvo.z = clampf(vit_alvo.z, -0.6, 0.6)
			vit_pinca = dd
			vit_meio = meio
		else:
			vit_yaw -= ev.relative.x * 0.008
			vit_pitch = clampf(vit_pitch - ev.relative.y * 0.005, -1.3, 1.3)
	elif ev is InputEventMouseButton and ev.pressed:
		if ev.button_index == MOUSE_BUTTON_WHEEL_UP:
			vit_dist = maxf(0.3, vit_dist * 0.9)
		elif ev.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			vit_dist = minf(5.0, vit_dist / 0.9)

func _process(dt: float) -> void:
	fps_label.text = "%d FPS · versão %s" % [Engine.get_frames_per_second(), versao]
	hud.queue_redraw()
	var agora := Time.get_ticks_msec() / 1000.0
	var teclado := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	var v := mover if mover.length() > teclado.length() else teclado
	_mobs(dt, agora)
	var parada := agora < acao_ate or heroi_vida <= 0.0
	if vitrine:
		v = Vector2.ZERO
	# mistura suave: metade do joystick = andar, fim = correr (como no jogo)
	var alvo_m: float = 0.0 if (parada or v.length() < 0.12) else clampf(v.length(), 0.25, 1.0)
	mistura = move_toward(mistura, alvo_m, dt * 2.5)
	if arvore:
		arvore.set("parameters/mov/blend_position", 0.0 if montado else mistura)
	var vel_lobo: float = lobo.mover(mistura if montado else 0.0)
	var c := corpo()
	if not parada and v.length() >= 0.12:
		var vel: float
		if montado:
			vel = vel_lobo
		elif mistura <= 0.35:
			vel = lerp(0.0, VEL_ANDAR, mistura / 0.35)
		elif mistura <= 0.7:
			vel = lerp(VEL_ANDAR, VEL_TROTE, (mistura - 0.35) / 0.35)
		else:
			vel = lerp(VEL_TROTE, VEL_CORRER, (mistura - 0.7) / 0.3)
		var dir := Vector3(v.x, 0, v.y).rotated(Vector3.UP, cam_yaw).normalized()
		c.global_position += dir * vel * dt
		var alvo := atan2(dir.x, dir.z)
		c.rotation.y = lerp_angle(c.rotation.y, alvo, min(1.0, dt * (5.0 if montado else 10.0)))
	# colisão sempre (fonte, colunas, espantalho, borda da praça)
	var raio := 0.6 if montado else 0.0
	var p := Vector2(c.global_position.x, c.global_position.z)
	# André 2026-12-05 ("aumenta a área, tá muito curta"): sai da praça pela grama, até 180 m do centro
	if p.length() > LIMITE - raio:
		p = p.normalized() * (LIMITE - raio)
	for so in solidos:
		var d: Vector2 = p - so[0]
		if d.length() < so[1] + raio:
			p = so[0] + (d.normalized() if d.length() > 0.001 else Vector2(1, 0)) * (so[1] + raio)
	c.global_position.x = p.x
	c.global_position.z = p.y
	_cavaleiro(dt)
	# espantalho balança ao apanhar
	if balanco > 0.0:
		balanco = max(0.0, balanco - dt * 1.5)
		espantalho.get_node("Corpo").rotation.x = sin(agora * 25.0) * 0.12 * balanco
	_mover_camera(min(1.0, dt * 8.0))
