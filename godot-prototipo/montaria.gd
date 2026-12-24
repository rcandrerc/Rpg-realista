extends RefCounted
# Montaria (lobo) no app, como no jogo HTML (PR #41): o lobo anda embaixo do herói e o herói vai agachado na sela,
# com as mãos na juba e as pernas no flanco (cavalgar.gd). O lobo segue a posição e o giro do herói; a animação
# dele (parada, andar, corrida) vem da velocidade. No galope o quadril do herói sobe e desce com uma mola (atrasa um
# pouco do lombo do lobo e passa do ponto), o tronco dobra no pouso e a cabeça vem depois; o cabelo segue sozinho.
# Usado pelo herói (main.gd) e pelos outros jogadores (online.gd). Números de MONTARIAS em shared/dados.js.

const Cavalgar = preload("res://cavalgar.gd")

# andar/correr: m/s (o servidor confere com MONTARIAS); escala: tamanho do lobo no jogo; o lobo.glb do app já vem
# 18% menor (o lobo de caça), por isso glb = 1,9 x 0,82. sela: entre o lombo (0) e a cernelha (1); flanco: pé no lado.
# Lobo vermelho (André 2026-12-09: "a ideia é jogar ele pra lá"): o lobo de lava do Tripo virou a montaria. Arquivo
# pronto em montarias3d/ (ferramentas/lobo-vermelho/assar_lobo.gd: parada respirando, andar e corrida com a silhueta
# do lobo do jogo), 1,35 m de altura como o cinza. Os números do cavaleiro (sela, mãos, pés) são os da pracinha do
# teste do Tripo, em metros. André 2026-12-09 03:21: volta o lobo cinza ("lobo") como montaria; o vermelho fica
# guardado (lobo_vermelho), com patas aprovadas, até o corpo dele ficar bom no galope.
const DADOS := {"lobo": {"modelo": "lobo", "andar": 3.0, "trote": 6.0, "correr": 9.0, "escala": 1.9, "glb": 1.9 * 0.82, "sela": 0.3, "flanco": 0.19},
	"lobo_vermelho": {"modelo": "res://montarias3d/lobo_vermelho.glb", "andar": 3.0, "trote": 6.0, "correr": 9.0, "escala": 1.0, "glb": 0.568 / 1.35,
		"sela": 0.7, "flanco": 0.16, "sela_alt": 0.352, "mao": Vector3(0.143, 0.285, -0.048), "pe": Vector3(0.38, -0.143, -0.214),
		"ossos": {"coluna": "tripo__Spine_0", "peito": "tripo__Spine_2", "cabeca": "tripo__Head_1", "quadril": "tripo__Spine_0"},
		"cauda": ["tripo__Tail_0", "tripo__Tail_1", "tripo__Tail_2", "tripo__Tail_3", "tripo__Tail_4"], "passo": "vermelho", "brilho": true},
	# Som do casco = coco do Quimera ("pocotó", André 2026-12-23: coco_*/coco_andar_*); os casco_* realistas ficam guardados.
	# Cavalo (André 2026-12-19: "já quero pôr isso no lugar do lobo pra todos, inclusive os bots"): Horse de Henry S
	# (Sketchfab, CC-BY 4.0), em metros (sela a 1,55 m), só parada/andar/corrida, texturas 1K e estribos escondidos
	# (osso em escala 0: o pé não encaixava). Pose do cavaleiro aprovada nos vídeos da thread de arte: tronco inclinado
	# médio (mais no galope), mãos baixas na crina, joelho dobrado e calcanhar para trás travando no flanco.
	"cavalo": {"modelo": "res://montarias3d/cavalo.glb", "andar": 3.0, "trote": 6.0, "correr": 9.0, "escala": 1.0, "glb": 1.0,
		"sela": 0.27, "flanco": 0.27, "sela_alt": 0.4, "mao": Vector3(0.11, 0.2, 0.06), "pe": Vector3(0.27, -0.2, -0.16),
		"ossos": {"coluna": "BN_Spine_01_03_03", "peito": "BN_Spine_02_04_04", "cabeca": "BN_Neck_00_06_06", "quadril": "BN_Pelvis_060_066"},
		"cauda": ["BN_Tail_00_061_067", "BN_Tail_01_062_068", "BN_Tail_02_063_069", "BN_Tail_03_064_070", "BN_Tail_04_065_071"],
		"passo": "cavalo", "som": "coco", "corre_de": 2.0, "solto": 1.8,
		"deita": [0.45, 0.25, 0.1], "levanta": [0.3, 0.35], "quadril": 0.2, "pe_dir": Vector3(0.0, 0.3, 0.8), "pe_lado": 0.25},
}
# o lobo de antes e os outros jogadores que ainda mandam "lobo" montam o cavalo (o servidor continua chamando de lobo)
const PADRAO := "cavalo"
# Pelagens do cavalo (André 2026-12-20: "malhados, todo preto, todo marrom, todo branco"; "primeiro só cria, depois
# eu vejo" o esquema do Estábulo): a mesma arte com a textura do corpo recolorida (ferramentas/aparencia/
# cavalo-pelagens.py). "malhado" é o cavalo original. Ninguém recebe pelagem ainda: pintar_pelagem() fica pronta
# para o Estábulo vender uma de cada cor. pelo/crina: arquivo em montarias3d/pelagens/ ("" = original);
# tinge = cor que multiplica a crina original (crina escura).
const PELAGENS := {
	"malhado": {"nome": "Malhado", "pelo": "", "crina": "", "tinge": Color(1, 1, 1)},
	"malhado_preto": {"nome": "Malhado preto", "pelo": "cavalo_pelo_malhado_preto", "crina": "", "tinge": Color(0.25, 0.25, 0.25)},
	"preto": {"nome": "Preto", "pelo": "cavalo_pelo_preto", "crina": "", "tinge": Color(0.12, 0.11, 0.1)},
	"marrom": {"nome": "Marrom", "pelo": "cavalo_pelo_marrom", "crina": "", "tinge": Color(0.16, 0.1, 0.07)},
	"branco": {"nome": "Branco", "pelo": "cavalo_pelo_branco", "crina": "cavalo_crina_clara", "tinge": Color(1, 1, 1)},
	"baio": {"nome": "Baio", "pelo": "cavalo_pelo_baio", "crina": "cavalo_crina_creme", "tinge": Color(1, 1, 1)},
}
static var _mat_pelagem := {} # "pelagem/material" -> material pronto (um só para todos os cavalos da mesma cor)

# Pinta um cavalo (montaria ou cavalo da baia) com a pelagem; "malhado" (ou nome desconhecido) volta ao original.
static func pintar_pelagem(no: Node3D, pelagem: String) -> void:
	var p: Dictionary = PELAGENS.get(pelagem, PELAGENS.malhado)
	for mi: MeshInstance3D in no.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null:
			continue
		# o material de antes (com o contorno de main.contorno, se tiver) fica guardado para voltar ao malhado
		var orig: Dictionary = mi.get_meta("pelagem_orig", {})
		for i in mi.mesh.get_surface_count():
			if not orig.has(i):
				orig[i] = mi.get_surface_override_material(i)
			var base := (orig[i] if orig[i] != null else mi.mesh.surface_get_material(i)) as StandardMaterial3D
			if base == null or not (base.resource_name in ["Horse", "Hair"]):
				continue
			var corpo := base.resource_name == "Horse"
			var arq: String = p.pelo if corpo else p.crina
			var tinge: Color = Color(1, 1, 1) if corpo else p.tinge
			if arq == "" and tinge == Color(1, 1, 1):
				mi.set_surface_override_material(i, orig[i])
				continue
			var chave := "%s/%d" % [pelagem, base.get_instance_id()]
			if not _mat_pelagem.has(chave):
				var m1 := base.duplicate() as StandardMaterial3D # leva junto o contorno (next_pass)
				if arq != "":
					m1.albedo_texture = load("res://montarias3d/pelagens/%s.jpg" % arq)
				m1.albedo_color = base.albedo_color * tinge
				_mat_pelagem[chave] = m1
			mi.set_surface_override_material(i, _mat_pelagem[chave])
		mi.set_meta("pelagem_orig", orig)

# ritmo de cada animação do lobo (m/s em que o pé não desliza) e quantas passadas cabem num ciclo
const PASSO := {"parada": {"ref": 1.0, "n": 1, "pulo": 0.0}, "andar": {"ref": 3.0, "n": 2, "pulo": 0.018}, "corrida": {"ref": 8.0, "n": 1, "pulo": 0.055}}
# lobo vermelho: trote e galope feitos para ele (assar_lobo.gd), desenhados para ~2,5 e ~7,9 m/s sem a pata deslizar
const PASSO_VERMELHO := {"parada": {"ref": 1.0, "n": 1, "pulo": 0.0}, "andar": {"ref": 2.5, "n": 2, "pulo": 0.018},
	"corrida": {"ref": 7.9, "n": 1, "pulo": 0.055}}
# cavalo: as animações do modelo são lentas (andar ~0,9 m/s e galope ~3,9 m/s sem a pata deslizar); a 9 m/s o galope
# toca 2,3x, o ritmo de um galope de verdade. A 3 m/s já galopa (corre_de), mais bonito que o andar acelerado.
const PASSO_CAVALO := {"parada": {"ref": 1.0, "n": 1, "pulo": 0.0}, "andar": {"ref": 0.9, "n": 2, "pulo": 0.018, "max": 2.2},
	"corrida": {"ref": 3.9, "n": 1, "pulo": 0.055, "max": 2.4}}
const MOLA_K := 260.0 # quadril preso na sela por uma mola: acompanha o lombo com um pequeno atraso
const MOLA_AMORT := 15.0

var d: Dictionary
var no: Node3D
var anim: AnimationPlayer
var esq: Skeleton3D
var pose # cavalgar.gd no esqueleto do herói
var cav: Node3D
var atual := ""
var _o := {}
var _lombo_descanso := 0.0
var _y := 0.0 # mola do quadril (altura relativa à sela, m)
var _vy := 0.0
var _sela_ant := INF
var alto_placa := 0.0 # m que a placa do nome sobe por causa da montaria (titulos.gd subir)
const QUADRIL_EM_PE := 0.95 # m do chão ao quadril do herói de pé
var _tronco := 0.0
var _tronco_v := 0.0
var _pescoco := 0.0
var _pulo_k := 0.0 # força do balanço da passada agora (muda aos poucos entre andar e galope)
var _rabo # mola do rabo (Rabo, abaixo)
var _colisores: Array = [] # cápsulas do tronco para o cabelo (só montado)
var _passo: Dictionary = PASSO

# Lobo vermelho mais vivo (André 2026-12-09: "a face parece um desenho duro"; ele só corre, não luta): a lava das
# rachaduras e os olhos respiram devagar parado e acendem com a corrida (cada lobo com o seu material, um só).
var _mat_brilho: StandardMaterial3D
var _brilho_base := 1.0
var _brilho_t := 0.0
var _brilho_v := 0.0
func _brilho_preparar() -> void:
	for mi in no.find_children("*", "MeshInstance3D", true, false):
		var m0 = (mi as MeshInstance3D).get_surface_override_material(0)
		if m0 == null:
			m0 = (mi as MeshInstance3D).mesh.surface_get_material(0)
		if m0 is StandardMaterial3D and m0.emission_enabled:
			if not m0.has_meta("brilho_proprio"):
				m0 = m0.duplicate()
				m0.set_meta("brilho_proprio", true)
				(mi as MeshInstance3D).set_surface_override_material(0, m0)
			_mat_brilho = m0
			_brilho_base = m0.emission_energy_multiplier
			return

func _brilho(dt: float, vel: float) -> void:
	_brilho_t += dt
	_brilho_v = lerpf(_brilho_v, clampf(vel / 9.0, 0.0, 1.0), minf(1.0, dt * 2.0))
	var resp := 0.5 + 0.5 * sin(_brilho_t * TAU / 4.0) # o mesmo fôlego da parada (4 s)
	_mat_brilho.emission_energy_multiplier = _brilho_base * (0.8 + 0.25 * resp + 0.7 * _brilho_v)

# Montado o tronco deita e o rabo de cavalo e as mechas caíam por dentro da blusa (direção de arte 2026-11-03):
# cápsulas no peito, nas costas e no pescoço, um pouco maiores que o corpo, empurram o cabelo para fora.
# [osso, raio (m), deslocamento para o lado (m)]
const TRONCO := [["J_Bip_C_Spine", 0.115, 0.0], ["J_Bip_C_Chest", 0.11, 0.055], ["J_Bip_C_Chest", 0.11, -0.055],
	["J_Bip_C_UpperChest", 0.115, 0.06], ["J_Bip_C_UpperChest", 0.115, -0.06], ["J_Bip_C_Neck", 0.06, 0.0]]
func _colisores_tronco(esq: Skeleton3D) -> void:
	var sim: SpringBoneSimulator3D = null
	for c in esq.get_children():
		if c is SpringBoneSimulator3D:
			sim = c
			break
	if sim == null:
		return
	var p := func(n: String) -> Vector3: return esq.get_bone_global_rest(esq.find_bone(n)).origin
	var lado: Vector3 = (p.call("J_Bip_R_UpperArm") - p.call("J_Bip_L_UpperArm")).normalized()
	for t in TRONCO:
		var o := esq.find_bone(t[0])
		if o < 0 or esq.get_bone_children(o).is_empty():
			continue
		var rb := esq.get_bone_global_rest(o).basis.orthonormalized()
		var filho: Vector3 = esq.get_bone_rest(esq.get_bone_children(o)[0]).origin # ponta do osso, no espaço dele
		var col := SpringBoneCollisionCapsule3D.new()
		col.bone_name = t[0]
		col.radius = t[1]
		col.height = filho.length() + 2.0 * float(t[1])
		col.position_offset = filho * 0.5 + rb.inverse() * lado * float(t[2])
		col.rotation_offset = Quaternion(Vector3.UP, filho.normalized())
		sim.add_child(col)
		_colisores.append(col)
	for i in sim.setting_count:
		sim.set_enable_all_child_collisions(i, true)

# Lobo guardado (lentidão de 2026-11-16, André: "aperto o Ir, vou rápido de lobo e dá umas picotadas"): cada subida
# montava o lobo do zero (modelo, pintura, molas, contorno: 81 ms no Poco X7 dentro do "Ir") e cada descida jogava
# fora. Agora o lobo que desce fica guardado fora da cena e a próxima subida (do herói ou de outro jogador) usa o mesmo.
const GUARDA_MAX := 3
static var _guardados := {} # modelo -> Array de Node3D fora da cena

func _init(m, id: String, cavaleiro: Node3D, cav_esq: Skeleton3D) -> void:
	_m = m
	d = DADOS.get(id, DADOS[PADRAO])
	cav = cavaleiro
	var lista: Array = _guardados.get(d.modelo, [])
	while not lista.is_empty() and no == null:
		var g0 = lista.pop_back()
		if is_instance_valid(g0) and g0.get_parent() == null:
			no = g0
	if no != null:
		no.visible = true
		cav.add_child(no)
	elif str(d.modelo).begins_with("res://"):
		# arquivo pronto (lobo vermelho): sem a pintura de personagem do modelo(), que apaga o brilho da lava
		no = (load(d.modelo) as PackedScene).instantiate()
		cav.add_child(no)
		var ap: AnimationPlayer = no.find_child("AnimationPlayer", true, false)
		for nome in ap.get_animation_list():
			var anim_l := ap.get_animation(nome)
			if anim_l.loop_mode != Animation.LOOP_LINEAR: # FPS parte 31 (main.modelo): mudar refaz todos os lobos iguais
				anim_l.loop_mode = Animation.LOOP_LINEAR
		m.contorno(no, 0.012)
		for g in no.find_children("*", "GeometryInstance3D", true, false):
			g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	else:
		no = m.modelo(d.modelo)
		no.get_parent().remove_child(no)
		cav.add_child(no) # vai junto com o corpo (some, aparece e é apagado com ele)
		m.contorno(no, 0.012)
		for g in no.find_children("*", "GeometryInstance3D", true, false):
			g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_assentar()
	anim = no.find_child("AnimationPlayer", true, false)
	esq = m.esqueleto(no)
	var ossos: Dictionary = d.get("ossos", {})
	for n in ["coluna", "peito", "cabeca"]:
		_o[n] = esq.find_bone(ossos.get(n, n))
	_passo = {"vermelho": PASSO_VERMELHO, "cavalo": PASSO_CAVALO}.get(d.get("passo", ""), PASSO)
	if d.get("brilho", false):
		_brilho_preparar()
	var r := func(i: int) -> Vector3: return esq.get_bone_global_rest(i).origin
	if _o.coluna >= 0 and _o.peito >= 0:
		var c: Vector3 = r.call(_o.peito) - r.call(_o.coluna)
		_lombo_descanso = atan2(c.y, Vector2(c.x, c.z).length())
	_rabo = Rabo.new()
	esq.add_child(_rabo)
	_rabo.preparar(esq, d.get("cauda", []))
	pose = Cavalgar.new()
	pose.mont_deita = d.get("deita", pose.mont_deita)
	pose.mont_levanta = d.get("levanta", pose.mont_levanta)
	pose.mont_quadril = d.get("quadril", 0.0)
	pose.mont_pe_dir = d.get("pe_dir", Vector3.ZERO)
	pose.mont_pe_lado = d.get("pe_lado", 0.1)
	cav_esq.add_child(pose)
	# depois do inclinar.gd e do braço da espada, antes das molas do cabelo e da saia
	var antes := cav_esq.get_child_count() - 1
	for i in cav_esq.get_child_count():
		if cav_esq.get_child(i) is SpringBoneSimulator3D:
			antes = i
			break
	cav_esq.move_child(pose, antes)
	pose.preparar(cav_esq)
	_colisores_tronco(cav_esq)
	_lombo_na_capa(cav_esq)
	tocar("parada")

# A capa (pano_capa.gd) cai por cima do lombo do lobo em vez de atravessar: uma cápsula do quadril à cernelha,
# com o topo um pouco acima da linha dos ossos das costas. [esqueleto, osso a, osso b, raio (m), descida do centro (m)]
var _cav_esq: Skeleton3D
const LOMBO_RAIO := 0.2
const LOMBO_DESCE := 0.15
func _lombo_na_capa(cav_esq: Skeleton3D) -> void:
	_cav_esq = cav_esq
	var ossos: Dictionary = d.get("ossos", {})
	var q := esq.find_bone(ossos.get("quadril", "quadril"))
	var p := esq.find_bone(ossos.get("peito", "peito"))
	if q >= 0 and p >= 0:
		cav_esq.set_meta("pano_extra", [[esq, q, p, LOMBO_RAIO, -LOMBO_DESCE]])

# no chão embaixo do corpo, no giro dele; o lobo não cresce junto com a altura que o jogador escolheu.
# Na ladeira (André 2026-11-17: "não acompanham a inclinação") o lobo deita para a frente ou para trás pelo chão embaixo
# das patas da frente e das de trás (o herói vai junto: a sela e a frente vêm dos ossos do lobo).
func _assentar() -> void:
	no.transform = Transform3D(Basis(Vector3.RIGHT, _incl) * Basis().scaled(Vector3.ONE * float(d.escala) / float(d.glb) / max(0.01, cav.scale.x)), Vector3.ZERO)

var _m # main.gd (terreno)
var _incl := 0.0 # rad, - = focinho para cima (subida)
var _incl_pos := Vector3.INF
var _incl_alvo := 0.0
const PATAS := 0.75 # m do meio até as patas da frente e até as de trás (lobo de 1,9 m)
func _inclinar(dt: float) -> void:
	if _m == null or _m.terreno == null or not cav.is_inside_tree():
		return
	var p: Vector3 = cav.global_position
	var ry: float = cav.global_rotation.y
	var chave := Vector3(p.x, ry, p.z)
	if chave.distance_squared_to(_incl_pos) > 0.0004:
		_incl_pos = chave
		var f := Vector3(sin(ry), 0, cos(ry)) * PATAS
		var T = _m.terreno
		var hc: float = T.altura(p.x, p.z, p.y + 0.3)
		if p.y - hc > 0.35: # no ar (pulo, queda): reto
			_incl_alvo = 0.0
		else:
			var hf: float = T.altura(p.x + f.x, p.z + f.z, p.y + 0.6)
			var ht: float = T.altura(p.x - f.x, p.z - f.z, p.y + 0.6)
			_incl_alvo = clampf(-atan2(hf - ht, PATAS * 2.0), -0.45, 0.45)
	_incl = lerpf(_incl, _incl_alvo, minf(1.0, dt * 8.0))

func tocar(nome: String) -> void:
	if atual == nome or not anim.has_animation(nome):
		return
	anim.play(nome, 0.25)
	atual = nome

# ponto de um osso do lobo no mundo
func _osso(i: int) -> Vector3:
	return esq.global_transform * esq.get_bone_global_pose(i).origin

# vel: m/s no chão agora (o herói ou o outro jogador)
func passo(dt: float, vel: float) -> void:
	if dt <= 0.0:
		return
	_inclinar(dt)
	_assentar()
	var a := "parada"
	if vel > float(d.get("corre_de", 4.4)):
		a = "corrida"
	elif vel > 0.35:
		a = "andar"
	tocar(a)
	var ps: Dictionary = _passo[a]
	anim.speed_scale = clamp(vel / float(ps.ref), 0.6, float(ps.get("max", 1.25))) if a != "parada" else 1.0
	if _mat_brilho:
		_brilho(dt, vel)
	_pulo_k = move_toward(_pulo_k, float(ps.pulo) * (clamp(vel / float(ps.ref), 0.5, 1.2) if a != "parada" else 0.0), dt * 0.15)
	var b := no.global_basis.orthonormalized()
	var k: float = float(d.escala)
	var sela: Vector3 = _osso(_o.coluna).lerp(_osso(_o.peito), float(d.sela))
	# passada: o lombo empurra o cavaleiro para cima no impulso; o quadril segue numa mola (atrasa e passa do ponto)
	var fase := 0.0
	var dur := anim.current_animation_length
	if dur > 0.0:
		fase = fmod(anim.current_animation_position / dur * float(ps.n), 1.0)
	var empurra: float = _pulo_k * pow(sin(PI * fase), 2.0)
	var sy: float = sela.y + empurra
	if _sela_ant == INF:
		_sela_ant = sy
		_y = 0.0
	var dts: float = min(dt, 0.05)
	# a mola guarda a altura do quadril relativa a onde a sela estava; a sela anda e a mola corre atrás
	_y -= sy - _sela_ant
	_sela_ant = sy
	_vy += (-_y * MOLA_K - _vy * MOLA_AMORT) * dts
	_y = clamp(_y + _vy * dts, -0.08, 0.08)
	# tronco: quando o quadril é jogado para cima, o peito fica e o corpo dobra; a cabeça vem depois (olha o caminho)
	var solto: float = float(d.get("solto", 1.0)) # cavalo: tronco mais solto no balanço (André 2026-12-19: "tronco muito duro")
	var alvo_t: float = clamp(_vy * 0.2 * solto, -0.12 * solto, 0.12 * solto)
	_tronco_v += ((alvo_t - _tronco) * 180.0 - _tronco_v * 13.0) * dts
	_tronco += _tronco_v * dts
	_pescoco = lerp(_pescoco, _tronco, min(1.0, dts * 9.0))
	pose.sela = Vector3(sela.x, sy + _y, sela.z) + b.y * float(d.get("sela_alt", 0.2 * k / 1.9)) # da coluna até o lombo
	pose.pulo = 0.0
	pose.tronco = _tronco
	pose.pescoco = _pescoco
	var c := _osso(_o.peito) - _osso(_o.coluna)
	var lc := b.inverse() * c
	pose.lombo = clamp((atan2(lc.y, Vector2(lc.x, lc.z).length()) - _lombo_descanso) * 0.3, -0.15, 0.15)
	pose.frente_lobo = b.z
	pose.com_sela = true
	# placa de nome/título sobe com o cavaleiro (André 2026-12-24: montado no cavalo a placa atravessava a cabeça):
	# quadril na sela menos o quadril de quem está de pé; suave para o trote não balançar o nome
	var extra: float = max(0.0, pose.sela.y - cav.global_position.y - QUADRIL_EM_PE)
	alto_placa = lerp(alto_placa, extra, min(1.0, dt * 8.0))
	pose.lado_lobo = b.x
	pose.cima_lobo = b.y
	# mãos: juba logo atrás das orelhas, do lado de cada mão; pés: no flanco, atrás e abaixo da sela
	var nuca := _osso(_o.cabeca)
	for i in 2:
		var l: float = 1.0 if i == 0 else -1.0
		var mao: Vector3 = d.get("mao", Vector3(0.06, 0.12, -0.02) * k)
		var pe: Vector3 = d.get("pe", Vector3(float(d.flanco), -0.15, -0.11) * k)
		pose.pegada[i] = nuca + b * Vector3(l * mao.x, mao.y, mao.z)
		pose.pe[i] = sela + b * Vector3(l * pe.x, pe.y, pe.z)
	_rabo.passo(dt, cav.global_rotation.y)

func remover() -> void:
	if is_instance_valid(_cav_esq) and _cav_esq.has_meta("pano_extra"):
		_cav_esq.remove_meta("pano_extra")
	if is_instance_valid(_rabo):
		if _rabo.get_parent():
			_rabo.get_parent().remove_child(_rabo)
		_rabo.queue_free() # o próximo que subir põe a mola do rabo de novo
	if is_instance_valid(no):
		var lista: Array = _guardados.get(d.modelo, [])
		if lista.size() < GUARDA_MAX and not no.is_queued_for_deletion():
			if no.get_parent():
				no.get_parent().remove_child(no)
			if anim:
				anim.stop()
			lista.append(no)
			_guardados[d.modelo] = lista
		else:
			no.queue_free()
	if is_instance_valid(pose):
		pose.queue_free()
	for c in _colisores:
		if is_instance_valid(c):
			c.queue_free()
	_colisores.clear()

# Rabo com mola: quando o lobo vira, o rabo fica para trás e depois balança até assentar (mais solto na ponta)
class Rabo extends SkeletonModifier3D:
	var ossos: Array = []
	var ang := 0.0
	var vel := 0.0
	var _ry = null

	func preparar(s: Skeleton3D, nomes: Array = []) -> void:
		if nomes.is_empty():
			for i in range(1, 6):
				nomes.append("cauda%d" % i)
		for n in nomes:
			var o := s.find_bone(n)
			if o >= 0:
				ossos.append(o)

	func passo(dt: float, ry: float) -> void:
		if _ry == null:
			_ry = ry
		var giro: float = wrapf(ry - _ry, -PI, PI) / max(dt, 0.0001)
		_ry = ry
		var alvo: float = clamp(-giro * 0.12, -0.5, 0.5)
		var h: float = min(dt, 0.05)
		vel += ((alvo - ang) * 60.0 - vel * 7.0) * h
		ang += vel * h

	func _process_modification() -> void:
		var s := get_skeleton()
		if s == null or abs(ang) < 0.001:
			return
		var cima: Vector3 = (s.global_basis.orthonormalized().inverse() * Vector3.UP).normalized()
		for i in ossos.size():
			var o: int = ossos[i]
			var pai := s.get_bone_global_pose(s.get_bone_parent(o)).basis.orthonormalized()
			var eixo := (pai.inverse() * cima).normalized()
			s.set_bone_pose_rotation(o, Quaternion(eixo, ang * (0.35 + 0.15 * i)) * s.get_bone_pose_rotation(o))
