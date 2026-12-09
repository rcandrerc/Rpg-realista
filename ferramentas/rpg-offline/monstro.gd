extends Node3D
# Um monstro (modelos Ultimate Monsters da Quaternius, CC0, com animação própria). A IA é simples e barata:
# vaga perto do ninho, vê a Yukmei, persegue, ataca com aviso (pisca antes do golpe), volta ao ninho se ela fugir.
const D = preload("res://dados.gd")
const E = preload("res://estado.gd")
const Npc = preload("res://npc.gd")

var modelo := ""
var nome := ""
var nv := 1
var hp := 10.0
var hp_max := 10.0
var atk := 1.0
var def := 0.0
var chefe := false
var elite := false
var afixo := "" # elite: veloz, vampiro, explosivo, gelido, blindado
var voa := false
var ninho: Dictionary = {}
var casa := Vector3.ZERO
var estado := "vagar" # vagar, perseguir, atacar, morto, voltar
var alvo_pos := Vector3.ZERO
var vel := 2.2
var alcance := 1.6
var longe := false
var distancia: Array = [] # [cor do tiro, nome] se atira de longe
var raio := 0.6
var tempo_ataque := 0.0
var golpe_em := -1.0 # hora em que o golpe acerta (depois do aviso)
var proximo_vagar := 0.0
var morto_em := 0.0
var anim: AnimationPlayer
var nomes := {}
var corpo: Node3D
var piscar := 0.0
var mats_pisca: Array = []
static var _MAT_BRANCO: StandardMaterial3D = _mat_branco(Color(1, 1, 1))
static var _MAT_AVISO: StandardMaterial3D = _mat_branco(Color(1, 0.15, 0.05))
# congelado (Nova Gélida) e envenenado (adagas): tinta por cima, em mistura para aparecer de dia
static var _MAT_GELO: StandardMaterial3D = _mat_tinta(Color(0.55, 0.85, 1.0, 0.42))
static var _MAT_VENENO: StandardMaterial3D = _mat_tinta(Color(0.35, 0.95, 0.25, 0.32))
static func _mat_tinta(c: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = c
	return m
var _overlay: StandardMaterial3D = null
var _overlay_base: Array = []
static func _mat_branco(c: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.albedo_color = Color(c.r, c.g, c.b, 0.55)
	return m

# monstro dourado (raro, foge e larga tesouro)
func dourar() -> void:
	var o := StandardMaterial3D.new()
	o.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	o.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	o.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	o.albedo_color = Color(1.0, 0.75, 0.2, 0.45)
	for mi in mats_pisca:
		if is_instance_valid(mi):
			(mi as GeometryInstance3D).material_overlay = o
	nome = nome + " Dourado"

# brilho roxo do monstro lendário
func lendar() -> void:
	var o := StandardMaterial3D.new()
	o.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	o.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	o.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	o.albedo_color = Color(0.6, 0.25, 1.0, 0.3)
	for mi in mats_pisca:
		if is_instance_valid(mi):
			(mi as GeometryInstance3D).material_overlay = o

# brilho vermelho: vai bater
func avisar(dur: float) -> void:
	_trocar_overlay(_MAT_AVISO)
	_aviso_ate = E.relogio + dur
var _aviso_ate := 0.0

func _trocar_overlay(m: StandardMaterial3D) -> void:
	if _overlay == m:
		return
	if _overlay == null:
		# guarda o brilho próprio (chefe/elite) para devolver depois
		_overlay_base.clear()
		for mi in mats_pisca:
			if is_instance_valid(mi):
				_overlay_base.append((mi as GeometryInstance3D).material_overlay)
	_overlay = m
	for k in mats_pisca.size():
		var mi = mats_pisca[k]
		if is_instance_valid(mi):
			(mi as GeometryInstance3D).material_overlay = m if m != null else (_overlay_base[k] if k < _overlay_base.size() else null)
var escala := 1.0
var fator_tam := 1.0  # companheiro: filhote menor
var atordoado_ate := 0.0
var tonto_ate := 0.0 # atordoado por golpe dela (mostra estrelinhas); rugido e preparo de golpe não contam
var lento_ate := 0.0

var alt_m := 1.5

static var _cenas := {}
static var _mancha: StandardMaterial3D

static func _mat_mancha() -> StandardMaterial3D:
	if _mancha:
		return _mancha
	var img := Image.create(64, 64, false, Image.FORMAT_RGBA8)
	for y in 64:
		for x in 64:
			var d := Vector2(x - 31.5, y - 31.5).length() / 32.0
			img.set_pixel(x, y, Color(0, 0, 0, clampf(1.0 - d, 0.0, 1.0) * 0.55))
	_mancha = StandardMaterial3D.new()
	_mancha.albedo_texture = ImageTexture.create_from_image(img)
	_mancha.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_mancha.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_mancha.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	return _mancha
static var _alturas := {}
static var _libs := {}

# altura do modelo como vem do arquivo (medida uma vez, pelos ossos e malhas)
func _altura_de(caminho: String, n: Node3D) -> float:
	if _alturas.has(caminho):
		return _alturas[caminho]
	var ab := AABB()
	var primeiro := true
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var m3 := mi as MeshInstance3D
		var base: Node3D = m3
		if m3.skin != null:
			var sk := m3.get_node_or_null(m3.skeleton) as Skeleton3D
			if sk:
				base = sk
		var b: AABB = _rel(base, n) * m3.get_aabb()
		if primeiro:
			ab = b
			primeiro = false
		else:
			ab = ab.merge(b)
	var h: float = ab.size.y
	if h <= 0.0001:
		h = 1.0
	_alturas[caminho] = h
	return h

func _rel(x: Node3D, ate: Node) -> Transform3D:
	var t := Transform3D.IDENTITY
	var y: Node = x
	while y != null and y != ate and y is Node3D:
		t = (y as Node3D).transform * t
		y = y.get_parent()
	return t

# esqueletos KayKit: animações do Rig_Medium (CC0) e arma na mão
func _kaykit(info: Dictionary) -> void:
	anim = AnimationPlayer.new()
	corpo.add_child(anim)
	if not _libs.has("kk"):
		var lib := AnimationLibrary.new()
		for arq in ["Rig_Medium_General.glb", "Rig_Medium_MovementBasic.glb", "anims_kaykit.glb"]:
			var c: Node = (load("res://modelos/monstros2/" + arq) as PackedScene).instantiate()
			var ap: AnimationPlayer = c.find_children("*", "AnimationPlayer", true, false)[0]
			for nm in ap.get_animation_list():
				if lib.has_animation(nm):
					continue
				var a: Animation = ap.get_animation(nm).duplicate()
				# o pacote de golpes vem com os ossos como nós: Rig_Medium/root/hips/... -> Rig_Medium/Skeleton3D:hips
				for t in a.get_track_count():
					var cam := String(a.track_get_path(t))
					if not cam.contains(":"):
						a.track_set_path(t, NodePath("Rig_Medium/Skeleton3D:" + cam.get_file()))
				if nm.begins_with("Idle") or nm.begins_with("Walking") or nm.begins_with("Running"):
					a.loop_mode = Animation.LOOP_LINEAR
				lib.add_animation(nm, a)
			c.free()
		_libs["kk"] = lib
	anim.add_animation_library("", _libs["kk"])
	if info.has("arma"):
		var sk: Skeleton3D = corpo.find_children("*", "Skeleton3D", true, false)[0]
		var ba := BoneAttachment3D.new()
		ba.bone_name = "handslot.r" if sk.find_bone("handslot.r") >= 0 else "hand_r"
		sk.add_child(ba)
		var arma: Node3D = (load("res://modelos/monstros2/%s.gltf" % info.arma) as PackedScene).instantiate()
		ba.add_child(arma)

# feras Mixamo: biblioteca já convertida (prep_monstros.gd)
static var _espadas := {}
func _espada_na_mao(rar: int) -> void:
	var sk: Skeleton3D = corpo.find_children("*", "Skeleton3D", true, false)[0]
	var mao := BoneAttachment3D.new()
	mao.bone_name = "hand_r"
	sk.add_child(mao)
	var arq := "res://modelos/armas/armas3_r%d.glb" % clampi(rar, 0, 4)
	if not _espadas.has(arq):
		_espadas[arq] = load(arq)
	var c: Node = (_espadas[arq] as PackedScene).instantiate()
	var m: Node3D = c.find_child("espada", true, false)
	if m:
		m.get_parent().remove_child(m)
		m.owner = null
		var suporte := Node3D.new()
		suporte.add_child(m)
		m.transform = Transform3D.IDENTITY
		mao.add_child(suporte)
		suporte.position = ESPADA_POS
		suporte.rotation_degrees = ESPADA_ROT
	c.queue_free()
const ESPADA_POS := Vector3(0.0, 0.08, 0.03)
const ESPADA_ROT := Vector3(0, 0, -90)

func _lib_extra(caminho: String) -> void:
	if not _libs.has(caminho):
		_libs[caminho] = load(caminho)
	anim = AnimationPlayer.new()
	corpo.add_child(anim)
	anim.add_animation_library("", _libs[caminho])

func _tingir(cor: Color) -> void:
	for mi in corpo.find_children("*", "MeshInstance3D", true, false):
		var me: Mesh = (mi as MeshInstance3D).mesh
		if me == null:
			continue
		for sf in me.get_surface_count():
			var mt = (mi as MeshInstance3D).get_active_material(sf)
			if mt is BaseMaterial3D:
				var c: BaseMaterial3D = mt.duplicate()
				c.albedo_color = c.albedo_color * cor
				if c.emission_enabled:
					var forca: float = max(c.emission.r, max(c.emission.g, c.emission.b))
					c.emission = Color(cor.r, cor.g, cor.b) * forca
				(mi as MeshInstance3D).set_surface_override_material(sf, c)

func montar(mod: String, nivel: int, eh_chefe := false, eh_elite := false) -> void:
	modelo = mod
	nv = nivel
	chefe = eh_chefe
	elite = eh_elite
	nome = D.NOME_MONSTRO.get(mod, mod)
	var info: Dictionary = {}
	var tinta = null
	if D.VARIANTE.has(mod):
		info = D.MODELO_MONSTRO[D.VARIANTE[mod][0]]
		tinta = D.VARIANTE[mod][1]
	elif D.MODELO_MONSTRO.has(mod):
		info = D.MODELO_MONSTRO[mod]
	var tipo_m: String = info.get("tipo", "")
	if info.is_empty():
		tipo_m = "voa" if mod.begins_with("flying") else ("grande" if mod.begins_with("big") else "pequeno")
	voa = tipo_m == "voa"
	var mult_hp := 1.0
	var mult_atk := 1.0
	escala = 1.0
	if tipo_m == "grande":
		mult_hp = 1.25
		raio = 0.9
		alcance = 2.0
		vel = 2.4
	elif tipo_m == "medio":
		mult_hp = 1.0
		raio = 0.7
		alcance = 1.7
		vel = 2.5
	elif tipo_m == "pequeno":
		mult_hp = 0.85
		raio = 0.6
		alcance = 1.5
		vel = 2.2
	else:
		mult_hp = 0.9
		mult_atk = 1.1
		raio = 0.7
		alcance = 1.8
		vel = 2.8
	if info.is_empty():
		escala = 0.62 if tipo_m == "grande" else (0.55 if tipo_m == "pequeno" else 0.5)
	if elite:
		escala *= 1.25
		mult_hp *= 2.5
		mult_atk *= 1.3
		nome = String(info.get("nome_elite", "Elite " + nome))
		# cada elite ganha um poder
		afixo = ["veloz", "vampiro", "explosivo", "gelido", "blindado"].pick_random()
		nome += " · " + {"veloz": "Veloz", "vampiro": "Vampírico", "explosivo": "Explosivo", "gelido": "Gélido", "blindado": "Blindado"}[afixo]
		if afixo == "veloz":
			vel *= 1.4
	if chefe:
		escala *= 2.0
		mult_hp *= 14.0
		mult_atk *= 1.9
		raio *= 2.0
		alcance *= 1.8
		vel *= 0.9
	hp_max = D.hp_monstro(nv) * mult_hp
	hp = hp_max
	atk = D.atk_monstro(nv) * mult_atk
	def = D.def_monstro(nv)
	var caminho := "res://modelos/monstros/%s.gltf" % mod
	if not info.is_empty():
		caminho = "res://modelos/monstros2/" + String(info.get("arq", ""))
	if info.has("humano"):
		# bandido: corpo humano dos moradores (Quaternius) com espada na mão
		var hu: Array = info.humano
		corpo = Npc.corpo_humano(hu[0], hu[1], hu[2], hu[3], hu[4] if hu.size() > 4 else Color(1, 1, 1))
		add_child(corpo)
		_espada_na_mao(int(info.get("arma_rar", 0)))
	else:
		if not _cenas.has(caminho):
			_cenas[caminho] = load(caminho)
		corpo = _cenas[caminho].instantiate()
		add_child(corpo)
	if not info.is_empty():
		# normaliza pela altura medida do modelo (cada pacote vem numa escala)
		if info.has("esc"):
			# escala medida pelos ossos na pose de animação (o tamanho do arquivo engana)
			alt_m = float(info.alt) * escala
			escala *= float(info.esc)
		else:
			var h0 := _altura_de(caminho, corpo)
			escala *= float(info.alt) / h0
			alt_m = h0 * escala
		# corpo grande: alcança e ocupa mais
		raio = clampf(alt_m * 0.33, 0.5, 2.2)
		alcance = raio + 1.0
		golpes_t = info.get("golpe", {})
		# atira de longe (ferrão, veneno): fica a uns metros e cospe
		if info.has("dist") and not chefe:
			distancia = info.dist
		if info.has("giro"):
			corpo.rotation.y = float(info.giro)
		if info.get("kk", false):
			_kaykit(info)
		if info.has("anims"):
			_lib_extra(String(info.anims))
		if tinta != null:
			_tingir(tinta)
	else:
		alt_m = (3.2 if tipo_m == "grande" else 1.9) * escala
	if fator_tam != 1.0:
		escala *= fator_tam
		alt_m *= fator_tam
		raio *= fator_tam
	corpo.scale = Vector3.ONE * escala
	if voa:
		corpo.position.y = 0.6 if not chefe else 1.2
	deitado = not voa and String(info.get("arq", "")).get_basename() in DEITADOS
	_base_corpo = corpo.transform.basis
	if anim == null:
		anim = corpo.find_children("*", "AnimationPlayer", true, false)[0] if corpo.find_children("*", "AnimationPlayer", true, false).size() > 0 else null
	if anim:
		var lista := anim.get_animation_list()
		for par in [["idle", ["idle", "parada", "Idle", "Flying_Idle", "Idle_A", "_Idle", "_Flying"]], ["andar", ["andar", "Walk", "Fast_Flying", "Walking_A", "_Walk", "_Flying", "_Jump"]],
				["correr", ["correr", "corrida", "Run", "Fast_Flying", "Running_A", "_Run", "_Walk", "_Flying", "_Jump"]],
				["atacar", ["atk1", "golpe1", "Punch", "Bite_Front", "Headbutt", "Weapon", "Melee_1H_Attack_Slice_Diagonal", "_Attack"]],
				["atacar2", ["atk3", "golpe2", "Melee_2H_Attack_Spin"]], ["rugir", ["rugir"]],
				["dano", ["dano", "apanhar", "HitReact", "HitRecieve", "Hit_A"]], ["morrer", ["morrer", "Death", "Death_A", "_Death"]]]:
			for n in par[1]:
				var achou := ""
				for l in lista:
					var ls := String(l)
					if ls == n or (n.begins_with("_") and ls.ends_with(n)) or ls.ends_with("/" + n):
						achou = ls
						break
				if achou != "":
					nomes[par[0]] = achou
					break
		for k in ["idle", "andar", "correr"]:
			if nomes.has(k):
				anim.get_animation(nomes[k]).loop_mode = Animation.LOOP_LINEAR
		tocar("idle")
	# sombra de verdade só no gráfico alto (ou chefe/elite); no resto, uma mancha escura no chão
	var sombra_real: bool = E.graficos() >= 2 or chefe or elite
	if not sombra_real:
		var mancha := MeshInstance3D.new()
		var q := QuadMesh.new()
		q.size = Vector2(1, 1)
		q.orientation = PlaneMesh.FACE_Y
		mancha.mesh = q
		mancha.material_override = _mat_mancha()
		mancha.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mancha.scale = Vector3.ONE * raio * 2.4
		mancha.position.y = 0.05
		add_child(mancha)
	for mi in corpo.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if sombra_real else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mats_pisca.append(mi)
		if chefe or elite:
			var o := StandardMaterial3D.new()
			o.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			o.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			o.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
			o.albedo_color = Color(1, 0.3, 0.15, 0.12) if chefe else Color(0.9, 0.6, 1.0, 0.1)
			mi.material_overlay = o
		# bicho grande: perto da câmera fica pontilhado (a câmera não "entra" nele)
		if alt_m > 2.0 or chefe:
			for sf in mi.mesh.get_surface_count():
				var mt = mi.get_active_material(sf)
				if mt is BaseMaterial3D:
					var c: BaseMaterial3D = mt.duplicate()
					c.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_DITHER
					c.distance_fade_min_distance = 1.0
					c.distance_fade_max_distance = 3.2
					mi.set_surface_override_material(sf, c)
	if chefe:
		var luz := OmniLight3D.new()
		luz.light_color = Color(1, 0.4, 0.2)
		luz.light_energy = 1.0
		luz.omni_range = 6.0
		luz.position.y = 2.5
		add_child(luz)

# velocidade natural da pata em cada animação (m/s com escala 1), medida no modelo por _run_monvel.gd.
# Ritmo da animação = velocidade real / (passo * escala): pata não escorrega nem patina.
const PASSO_PATA := {"abobora": {"andar": 137.7, "correr": 272.458}, "abobora_brasa": {"andar": 137.7, "correr": 272.458}, "apatossauro": {"andar": 1.426, "correr": 11.474}, "aranha": {"andar": 3.131, "correr": 3.131}, "aranha_abismo": {"andar": 3.131, "correr": 3.131}, "aranha_brasa": {"andar": 3.131, "correr": 3.131}, "aranha_gelo": {"andar": 3.131, "correr": 3.131}, "aranha_mata": {"andar": 3.131, "correr": 3.131}, "bandido": {"andar": 1.397, "correr": 4.909}, "cobra": {"andar": 3.29, "correr": 3.29}, "cobra_areia": {"andar": 3.29, "correr": 3.29}, "cultista_abismo": {"andar": 1.397, "correr": 4.909}, "cultista_brasa": {"andar": 1.356, "correr": 4.794}, "estegossauro": {"andar": 1.448, "correr": 15.674}, "estegossauro_brasa": {"andar": 1.448, "correr": 15.674}, "golem": {"andar": 138.53, "correr": 276.638}, "golem_abismo": {"andar": 138.53, "correr": 276.638}, "golem_gelo": {"andar": 138.53, "correr": 276.638}, "maw": {"andar": 140.345, "correr": 269.559}, "maw_abismo": {"andar": 140.345, "correr": 269.559}, "maw_brasa": {"andar": 140.345, "correr": 269.559}, "maw_gelo": {"andar": 140.345, "correr": 269.559}, "parassauro": {"andar": 5.253, "correr": 14.198}, "raptor": {"correr": 13.938}, "raptor_abismo": {"correr": 13.938}, "raptor_cinza": {"correr": 13.938}, "raptor_gelo": {"correr": 13.938}, "rato": {"andar": 1.805}, "rato_duna": {"andar": 1.805}, "rato_gelo": {"andar": 1.805}, "sapo": {"andar": 0.859, "correr": 0.859}, "saqueadora": {"andar": 1.356, "correr": 4.794}, "trex": {"andar": 12.781, "correr": 26.993}, "trex_abismo": {"andar": 12.781, "correr": 26.993}, "trex_brasa": {"andar": 12.781, "correr": 26.993}, "triceratops": {"andar": 2.927, "correr": 15.53}, "vibora": {"andar": 3.29, "correr": 3.29}, "warrok": {"andar": 130.109, "correr": 260.033}, "warrok_abismo": {"andar": 130.109, "correr": 260.033}, "warrok_gelo": {"andar": 130.109, "correr": 260.033}}

func ritmo_passo(k: String, vel_real: float, padrao: float) -> float:
	var pp: Dictionary = PASSO_PATA.get(modelo, {})
	if not pp.has(k) or escala <= 0.0:
		return padrao
	return clampf(vel_real / (float(pp[k]) * escala), 0.45, 2.6)

func tocar(k: String, mistura := 0.15, v := 1.0) -> void:
	if anim and nomes.has(k):
		if anim.current_animation == nomes[k] and anim.is_playing():
			anim.speed_scale = v
			return
		anim.play(nomes[k], mistura)
		anim.speed_scale = v

# golpe com a pancada da animação caindo na hora certa: começa a animação de modo que o instante do
# impacto (medido nos ossos, "golpe" em dados.gd) aconteça daqui a "em" segundos
var golpes_t := {}
func tocar_golpe(k: String, em: float) -> void:
	if not (anim and nomes.has(k)):
		return
	var ti: float = float(golpes_t.get(k, em))
	var v := 1.0
	if ti > em * 1.6:
		v = 1.3
	var ini: float = max(0.0, ti - em * v)
	anim.play(nomes[k], 0.1)
	anim.seek(ini, true)
	anim.speed_scale = v

func tocar_uma(k: String, v := 1.0) -> void:
	if anim and nomes.has(k):
		anim.play(nomes[k], 0.08)
		anim.seek(0.0, true)
		anim.speed_scale = v

var _tw_tranco: Tween
func vivo() -> bool:
	return estado != "morto"

# dano recebido. Devolve true se morreu.
func apanhar(d: float, agora: float) -> bool:
	if not vivo():
		return false
	hp -= d
	piscar = 0.15
	if hp <= 0.0:
		hp = 0.0
		estado = "morto"
		morto_em = agora
		if nomes.has("morrer"):
			tocar_uma("morrer")
		elif corpo:
			# bicho sem animação de morte (cobras): para e tomba de lado
			if anim:
				anim.speed_scale = 0.0
			var tw := create_tween()
			tw.tween_property(corpo, "rotation:z", corpo.rotation.z + PI * 0.5 * (1.0 if randf() < 0.5 else -1.0), 0.35).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		return true
	if estado == "vagar" or estado == "voltar":
		estado = "perseguir"
	if not chefe and golpe_em < 0.0:
		if nomes.has("dano"):
			tocar_uma("dano", 1.4)
		elif corpo and not voa and (_tw_tranco == null or not _tw_tranco.is_running()):
			# bicho sem animação de dor: a cabeça dá um tranco para trás e volta
			var rx := corpo.rotation.x
			_tw_tranco = create_tween()
			_tw_tranco.tween_property(corpo, "rotation:x", rx - 0.22, 0.06).set_ease(Tween.EASE_OUT)
			_tw_tranco.tween_property(corpo, "rotation:x", rx, 0.16).set_ease(Tween.EASE_IN_OUT)
		tempo_ataque = max(tempo_ataque, agora + 0.35)
	return false

func altura_cabeca() -> float:
	return alt_m + (corpo.position.y if corpo else 0.0) + 0.3

func _process(dt: float) -> void:
	if piscar > 0.0:
		piscar -= dt
		_MAT_BRANCO.albedo_color.a = 0.55 * clampf(piscar / 0.12, 0.0, 1.0)
		_trocar_overlay(_MAT_BRANCO)
		corpo.scale = Vector3.ONE * escala * (1.0 + piscar * 0.6)
	elif corpo:
		corpo.scale = Vector3.ONE * escala
		if E.relogio < _aviso_ate and vivo():
			_trocar_overlay(_MAT_AVISO)
		elif E.relogio < lento_ate and vivo():
			_trocar_overlay(_MAT_GELO)
		elif E.relogio < float(get_meta("veneno_ate", 0.0)) and vivo():
			_trocar_overlay(_MAT_VENENO)
		else:
			_trocar_overlay(null)
	if _overlay == _MAT_VENENO:
		_MAT_VENENO.albedo_color.a = 0.22 + 0.12 * sin(E.relogio * 8.0)
	if _overlay == _MAT_AVISO:
		_MAT_AVISO.albedo_color.a = 0.16 + 0.12 * sin(E.relogio * 30.0)
	if voa and corpo and vivo():
		corpo.position.y = (0.6 if not chefe else 1.2) + sin(E.relogio * 2.5 + nv) * 0.12
	_tonto_tick()

# tonto: estrelinhas rodando em cima da cabeça enquanto está atordoado por golpe dela (tonto_ate)
var _tonto: Node3D
static var _mat_tonto: StandardMaterial3D
func _tonto_tick() -> void:
	var resta := minf(tonto_ate, atordoado_ate) - E.relogio
	if not vivo() or resta <= 0.0:
		if _tonto and _tonto.visible:
			_tonto.visible = false
		return
	if _tonto == null:
		if _mat_tonto == null:
			_mat_tonto = StandardMaterial3D.new()
			_mat_tonto.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			_mat_tonto.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			_mat_tonto.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
			_mat_tonto.albedo_texture = _tex_estrela()
			_mat_tonto.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
			_mat_tonto.disable_receive_shadows = true
		_tonto = Node3D.new()
		add_child(_tonto)
		var q := QuadMesh.new()
		q.size = Vector2.ONE * 0.4
		for k in 3:
			var mi := MeshInstance3D.new()
			mi.mesh = q
			mi.material_override = _mat_tonto
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			var a := TAU * k / 3.0
			mi.position = Vector3(cos(a), 0, sin(a)) * clampf(raio * 0.7, 0.35, 0.9)
			_tonto.add_child(mi)
	_tonto.visible = true
	_tonto.position = Vector3(0, altura_cabeca() - 0.1 + sin(E.relogio * 6.0) * 0.05, 0)
	_tonto.rotation.y = E.relogio * 5.0

# estrela de desenho animado (cinco pontas, amarela com contorno escuro), desenhada uma vez
static var _estrela_tex: ImageTexture
static func _tex_estrela() -> Texture2D:
	if _estrela_tex:
		return _estrela_tex
	var n := 64
	var pts := PackedVector2Array()
	for k in 10:
		var a := -PI * 0.5 + PI * k / 5.0
		var r := 0.47 if k % 2 == 0 else 0.2
		pts.append(Vector2(cos(a), sin(a)) * r)
	var dentro := PackedVector2Array()
	for k in 10:
		var a := -PI * 0.5 + PI * k / 5.0
		var r := 0.36 if k % 2 == 0 else 0.14
		dentro.append(Vector2(cos(a), sin(a)) * r)
	var im := Image.create(n, n, false, Image.FORMAT_RGBA8)
	for y in n:
		for x in n:
			var p := Vector2((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5)
			if Geometry2D.is_point_in_polygon(p, dentro):
				var lu := 1.0 - p.length() * 0.6
				im.set_pixel(x, y, Color(1.0, 0.88 * lu + 0.1, 0.2, 1.0))
			elif Geometry2D.is_point_in_polygon(p, pts):
				im.set_pixel(x, y, Color(0.45, 0.25, 0.05, 1.0))
	im.generate_mipmaps()
	_estrela_tex = ImageTexture.create_from_image(im)
	return _estrela_tex

# bicho de corpo deitado (quatro patas, dinossauro, cobra) acompanha o morro: empina na subida
const DEITADOS := ["Rat", "Spider", "Snake", "Snake_angry", "Frog", "Velociraptor", "Triceratops", "Stegosaurus", "Parasaurolophus", "Apatosaurus", "Trex"]
var deitado := false
var _rampa := 0.0
var _base_corpo := Basis.IDENTITY
func rampa(ang: float, dt: float) -> void:
	if not deitado or corpo == null:
		return
	_rampa = lerpf(_rampa, clampf(ang, -0.35, 0.35), minf(1.0, dt * 6.0))
	var esc := corpo.scale
	corpo.transform.basis = Basis(Vector3.RIGHT, -_rampa) * _base_corpo.orthonormalized()
	corpo.scale = esc
