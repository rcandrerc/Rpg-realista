extends Node3D
# Lobo de lava do Tripo (André 2026-12-04), montaria de teste. Só neste app: nada aqui entra no Age of Embers sem OK.
# O Tripo só tem "andar" pronto para quadrúpede (sem corrida nem parada), então aqui:
# - andar: o do Tripo;
# - trote (metade do joystick): patas em diagonal, feito a partir do andar;
# - corrida: galope feito a partir do andar (as patas de cada par quase juntas, as da frente meio ciclo depois das de
#   trás, passada maior, lombo dobrando e o corpo balançando como cavalinho de pau);
# - parada: pose de descanso respirando, rabo e cabeça mexendo de leve.
# Tamanho e velocidades iguais ao lobo do jogo (altura do lobo.glb no jogo; MONTARIAS: andar 3 m/s, correr 9 m/s).

const MODELO := "res://lobo.glb"
const ANIMS_JOGO := "res://lobo_anims_jogo.res"
var do_jogo := false
# André 2026-12-05 ("até a posição parada tá estranha, as patas traseiras deitadas demais"): a parada do lobo do jogo é
# agachada, de bicho bravo. Montaria parada fica em pé, na pose do modelo do Tripo, respirando (lobo/parada).
const PARADA := "lobo/parada"
const CORRIDA_B := "jogo/corrida"
var estilo: Node # lobo_estilo.gd: jeitos da corrida para o André escolher (botão no teste)
# André 2026-12-05 ("as patas estão horríveis, parece que estão quebradas"): passo real feito pata por pata
# (lobo_patas.gd). É o primeiro do botão; os jeitos A-D do jogo continuam no botão para comparar.
var patas: Node
var modo := 0 # 0 = patas reais (lobo_patas.gd); 1..4 = A..D do lobo_estilo.gd
const ALTURA := 1.35 # m do chão à ponta das orelhas, como o lobo do jogo (lobo.glb x 1/0,82: 1,34 m)
const VEL_ANDAR := 3.0
const VEL_CORRER := 9.0
const GALOPE_SEG := 0.62 # um ciclo do galope
const TROTE_SEG := 0.7 # um ciclo do trote
# [nome, duração do ciclo, fase em que cada pata vai à frente, quanto a passada abre, força do balanço, pulos por ciclo]
const PASSOS := [
	["trote", TROTE_SEG, {"TE": 0.0, "FD": 0.02, "TD": 0.5, "FE": 0.52}, 1.2, 0.35, 2],
	["corrida", GALOPE_SEG, {"TE": 0.0, "TD": 0.1, "FE": 0.5, "FD": 0.6}, 1.22, 1.0, 1],
]

var modelo: Node3D
var sk: Skeleton3D
var anim: AnimationPlayer
var arvore: AnimationTree
var sela_osso := -1
var escala := 1.0
var natural := {} # animação -> m/s em que a pata não desliza (medido nas próprias animações)
var _frente := Vector3.FORWARD # frente do lobo no espaço do esqueleto
var _lado := Vector3.RIGHT
var _cima := Vector3.UP

func _ready() -> void:
	modelo = (load(MODELO) as PackedScene).instantiate()
	add_child(modelo)
	modelo.rotation.y = PI # o glb olha para -Z; o teste usa +Z como frente
	sk = _achar(modelo, "Skeleton3D")
	anim = _achar(modelo, "AnimationPlayer")
	# tamanho: comprimento da caixa das malhas
	var aabb := AABB()
	var primeiro := true
	for m in modelo.find_children("*", "MeshInstance3D", true, false):
		var b: AABB = modelo.global_transform.affine_inverse() * m.global_transform * m.get_aabb()
		aabb = b if primeiro else aabb.merge(b)
		primeiro = false
		(m as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	escala = ALTURA / aabb.size.y
	modelo.scale = Vector3.ONE * escala
	modelo.position.y = -aabb.position.y * escala
	var r := func(n: String) -> Vector3: return sk.get_bone_global_rest(_osso(n)).origin
	_frente = (r.call("Head_4") - r.call("Tail_0")).normalized()
	_frente = (_frente - Vector3.UP * _frente.dot(Vector3.UP)).normalized()
	_cima = Vector3.UP
	_lado = _frente.cross(_cima).normalized()
	sela_osso = _osso("Spine_1")
	SELA_ALTURA = 0.123 * escala + 0.06
	var andar: Animation = anim.get_animation(anim.get_animation_list()[0])
	andar.loop_mode = Animation.LOOP_LINEAR
	var lib := AnimationLibrary.new()
	lib.add_animation("andar", andar)
	for ps in PASSOS:
		lib.add_animation(ps[0], _galope(andar, ps))
	lib.add_animation("parada", _parada(andar))
	anim.add_animation_library("lobo", lib)
	natural["andar"] = _vel_natural(lib.get_animation("andar"), 0.62)
	natural["trote"] = _vel_natural(lib.get_animation("trote"), 0.5)
	natural["corrida"] = _vel_natural(lib.get_animation("corrida"), 0.4)
	# André 2026-12-04 ("a animação tá tosca, usar a nossa mesmo do lobo antigo"): parada, andar e corrida do lobo do
	# jogo passadas para este esqueleto (retarget_lobo.gd). Com elas, as feitas aqui ficam só de reserva.
	if ResourceLoader.exists(ANIMS_JOGO):
		anim.add_animation_library("jogo", load(ANIMS_JOGO))
		do_jogo = true
		# PASSO do montaria.gd do jogo (3 e 8 m/s sem a pata deslizar), x quadril do lobo de lava / do lobo do jogo
		# (0,79 / 0,83 m): passada um pouco mais curta, patas um pouco mais ligeiras
		natural = {"andar": 2.85, "corrida": 7.6}
		estilo = load("res://lobo_estilo.gd").new()
		sk.add_child(estilo)
		estilo.preparar(self)
	patas = load("res://lobo_patas.gd").new()
	sk.add_child(patas)
	patas.preparar(self)
	print("lobo: escala ", escala, " m/s natural ", natural)
	_arvore()

func nomes_modo() -> Array:
	var n := ["Nova: patas reais"]
	if estilo:
		n.append_array(estilo.NOMES)
	return n

func trocar_modo() -> void:
	modo = (modo + 1) % nomes_modo().size()
	if estilo:
		estilo.estilo = max(0, modo - 1)

func _achar(n: Node, tipo: String) -> Node:
	if n.is_class(tipo):
		return n
	for c in n.get_children():
		var a := _achar(c, tipo)
		if a:
			return a
	return null

func _osso(curto: String) -> int:
	for i in sk.get_bone_count():
		var n := sk.get_bone_name(i)
		if n == curto or n.ends_with("__" + curto) or n.ends_with(":" + curto):
			return i
	return -1

func _caminho(a: Animation) -> String: # "Skeleton3D" do glb, para criar trilhas novas
	for t in a.get_track_count():
		return String(a.track_get_path(t)).split(":")[0]
	return "Skeleton3D"

func _rest_rot(i: int) -> Quaternion:
	return sk.get_bone_rest(i).basis.orthonormalized().get_rotation_quaternion()

func _grest_rot(i: int) -> Quaternion:
	return sk.get_bone_global_rest(i).basis.orthonormalized().get_rotation_quaternion()

# eixo do esqueleto (mundo do lobo) no espaço local do osso, para dobrar o osso em volta dele
func _eixo_local(i: int, eixo: Vector3) -> Vector3:
	return (_grest_rot(i).inverse() * eixo).normalized()

func _perna(nome: String) -> String:
	if nome.contains("0_Left_Limb"):
		return "FE"
	if nome.contains("0_Right_Limb") or nome.ends_with("Spine_3"):
		return "FD"
	if nome.contains("1_Left_Limb"):
		return "TE"
	if nome.contains("1_Right_Limb"):
		return "TD"
	return ""

const COXA := {"FE": "0_Left_Limb_1", "FD": "0_Right_Limb_0", "TE": "1_Left_Limb_0", "TD": "1_Right_Limb_0"}

# fase (0..1) em que a pata está mais à frente no andar
func _fase(a: Animation, perna: String) -> float:
	var i := _osso(COXA[perna])
	var t := a.find_track(NodePath(_caminho(a) + ":" + sk.get_bone_name(i)), Animation.TYPE_ROTATION_3D)
	if t < 0:
		return 0.0
	var pai := sk.get_bone_parent(i)
	var gp := _grest_rot(pai) if pai >= 0 else Quaternion()
	var filho: Vector3 = sk.get_bone_rest(sk.get_bone_children(i)[0]).origin.normalized() if sk.get_bone_children(i).size() else Vector3.UP
	var melhor := -INF
	var fase := 0.0
	for k in 64:
		var q: Quaternion = gp * a.rotation_track_interpolate(t, a.length * k / 64.0)
		var f := (q * filho).dot(_frente)
		if f > melhor:
			melhor = f
			fase = k / 64.0
	return fase

func _galope(andar: Animation, ps: Array) -> Animation:
	var SEG: float = ps[1]
	var forca: float = ps[4]
	var pulos: int = ps[5]
	var L := andar.length
	var g := Animation.new()
	g.length = SEG
	g.loop_mode = Animation.LOOP_LINEAR
	var quer: Dictionary = ps[2]
	var tem := {}
	for p in quer:
		tem[p] = _fase(andar, p)
	print("lobo: fases do andar ", tem)
	const N := 30
	var cam := _caminho(andar)
	var feitos := {}
	for t in andar.get_track_count():
		var nome := String(andar.track_get_path(t)).split(":")[-1]
		var i := sk.find_bone(nome)
		if i < 0:
			continue
		var tipo := andar.track_get_type(t)
		if tipo == Animation.TYPE_ROTATION_3D:
			var perna := _perna(nome)
			var desloc: float = (float(tem[perna]) - float(quer[perna])) * L if perna != "" else 0.0
			var amp: float = ps[3] if perna != "" else 1.0
			var vel := 1.0 if perna != "" else L / SEG * 0.5 # rabo e coluna: no ritmo da passada
			var nt := g.add_track(Animation.TYPE_ROTATION_3D)
			g.track_set_path(nt, andar.track_get_path(t))
			var rest := _rest_rot(i)
			for k in N + 1:
				var u := float(k) / N
				var q := andar.rotation_track_interpolate(t, fposmod(u * L * vel + desloc, L))
				var d := rest.inverse() * q # quanto o osso sai do descanso; o galope abre mais
				var ang := d.get_angle()
				if ang > 0.0001:
					d = Quaternion(d.get_axis().normalized(), ang * amp)
				q = rest * d
				q = q * _dobra(nome, i, u, forca, pulos)
				g.rotation_track_insert_key(nt, u * SEG, q)
			feitos[nome] = true
	# coluna e cabeça que o andar não mexe
	for curto in ["Spine_0", "Spine_1", "Spine_2", "Head_0", "Head_1", "Root"]:
		var i := _osso(curto)
		if i < 0 or feitos.has(sk.get_bone_name(i)):
			continue
		var nt := g.add_track(Animation.TYPE_ROTATION_3D)
		g.track_set_path(nt, NodePath(cam + ":" + sk.get_bone_name(i)))
		for k in N + 1:
			var u := float(k) / N
			g.rotation_track_insert_key(nt, u * SEG, _rest_rot(i) * _dobra(sk.get_bone_name(i), i, u, forca, pulos))
	# corpo sobe no voo (patas no ar, entre o empurrão de trás e o pouso da frente)
	var raiz := _osso("Root")
	var pt := g.add_track(Animation.TYPE_POSITION_3D)
	g.track_set_path(pt, NodePath(cam + ":" + sk.get_bone_name(raiz)))
	var base := sk.get_bone_rest(raiz).origin
	var pai := sk.get_bone_parent(raiz)
	var cima_local := Vector3.UP if pai < 0 else (_grest_rot(pai).inverse() * Vector3.UP)
	for k in N + 1:
		var u := float(k) / N
		var s := sin(TAU * pulos * (u - 0.2))
		g.position_track_insert_key(pt, u * SEG, base + cima_local * (0.022 * forca * max(s, 0.0) - 0.008 * forca))
	return g

# balanço do galope: lombo dobra e estica, corpo gira como cavalinho de pau, cabeça compensa
func _dobra(nome: String, i: int, u0: float, forca := 1.0, pulos := 1) -> Quaternion:
	var u := u0 * pulos
	var curto := nome.split("::")[-1] if nome.contains("::") else nome
	var a := 0.0
	var s := sin(TAU * u)
	if curto.ends_with("Root"):
		a = 0.09 * sin(TAU * (u - 0.1))
	elif curto.ends_with("Spine_0") or curto.ends_with("Spine_1"):
		a = 0.10 * s
	elif curto.ends_with("Spine_2"):
		a = 0.07 * s
	elif curto.ends_with("Head_0"):
		a = -0.12 * sin(TAU * (u - 0.1))
	elif curto.ends_with("Head_1"):
		a = -0.06 * s
	elif curto.ends_with("Tail_0"):
		a = 0.15 * sin(TAU * (u - 0.25))
	if a == 0.0:
		return Quaternion()
	return Quaternion(_eixo_local(i, _lado), a * forca)

func _parada(andar: Animation) -> Animation:
	var p := Animation.new()
	p.length = 3.0
	p.loop_mode = Animation.LOOP_LINEAR
	var cam := _caminho(andar)
	var feitos := {}
	const N := 24
	var mov := {"Spine_1": [_lado, 0.025, 0.0], "Spine_2": [_lado, 0.02, 0.1], "Head_1": [_cima, 0.06, 0.3],
		"Head_2": [_lado, -0.03, 0.2], "Tail_0": [_cima, 0.12, 0.0], "Tail_1": [_cima, 0.14, 0.12], "Tail_2": [_cima, 0.16, 0.24],
		"Tail_3": [_cima, 0.18, 0.36]}
	for curto in mov:
		var i := _osso(curto)
		if i < 0:
			continue
		var nt := p.add_track(Animation.TYPE_ROTATION_3D)
		p.track_set_path(nt, NodePath(cam + ":" + sk.get_bone_name(i)))
		var m: Array = mov[curto]
		for k in N + 1:
			var u := float(k) / N
			p.rotation_track_insert_key(nt, u * p.length, _rest_rot(i) * Quaternion(_eixo_local(i, m[0]), float(m[1]) * sin(TAU * (u - float(m[2])))))
		feitos[sk.get_bone_name(i)] = true
	# o resto parado no descanso (para a mistura com o andar não deixar pata no meio do passo)
	for t in andar.get_track_count():
		var nome := String(andar.track_get_path(t)).split(":")[-1]
		var i := sk.find_bone(nome)
		if i < 0 or feitos.has(nome):
			continue
		var tipo := andar.track_get_type(t)
		var nt := p.add_track(tipo)
		p.track_set_path(nt, andar.track_get_path(t))
		if tipo == Animation.TYPE_ROTATION_3D:
			p.rotation_track_insert_key(nt, 0.0, _rest_rot(i))
		elif tipo == Animation.TYPE_POSITION_3D:
			p.position_track_insert_key(nt, 0.0, sk.get_bone_rest(i).origin)
	return p

# velocidade em que a pata não desliza: quanto a pata da frente anda para trás no chão (passada) / tempo de apoio
func _vel_natural(a: Animation, apoio: float) -> float:
	var pata := _osso("0_Left_Limb_4")
	if pata < 0:
		return 1.0
	var guarda := []
	for i in sk.get_bone_count():
		guarda.append(sk.get_bone_pose(i))
	var mn := INF
	var mx := -INF
	for k in 32:
		var t := a.length * k / 32.0
		for tr in a.get_track_count():
			var i := sk.find_bone(String(a.track_get_path(tr)).split(":")[-1])
			if i < 0:
				continue
			if a.track_get_type(tr) == Animation.TYPE_ROTATION_3D:
				sk.set_bone_pose_rotation(i, a.rotation_track_interpolate(tr, t))
			elif a.track_get_type(tr) == Animation.TYPE_POSITION_3D:
				sk.set_bone_pose_position(i, a.position_track_interpolate(tr, t))
		sk.force_update_all_bone_transforms()
		var z := sk.get_bone_global_pose(pata).origin.dot(_frente)
		mn = min(mn, z)
		mx = max(mx, z)
	for i in sk.get_bone_count():
		sk.set_bone_pose(i, guarda[i])
	return (mx - mn) * escala / (a.length * apoio)

func _arvore() -> void:
	var bt := AnimationNodeBlendTree.new()
	var bs := AnimationNodeBlendSpace1D.new()
	bs.sync = true
	var pontos := [["jogo/parada", 0.0], ["jogo/andar", 0.4], ["jogo/corrida", 1.0]] if do_jogo else \
		[["lobo/parada", 0.0], ["lobo/andar", 0.12], ["lobo/trote", 0.4], ["lobo/corrida", 1.0]]
	for par in pontos:
		var a := AnimationNodeAnimation.new()
		a.animation = par[0]
		bs.add_blend_point(a, par[1])
	bt.add_node("mov", bs, Vector2(0, 0))
	bt.add_node("ritmo", AnimationNodeTimeScale.new(), Vector2(200, 0))
	bt.connect_node("ritmo", 0, "mov")
	bt.connect_node("output", 0, "ritmo")
	arvore = AnimationTree.new()
	arvore.tree_root = bt
	anim.get_parent().add_child(arvore)
	arvore.anim_player = arvore.get_path_to(anim)
	arvore.root_node = arvore.get_path_to(anim.get_parent())
	arvore.active = not do_jogo # com as do jogo quem toca é o AnimationPlayer direto (mover)
	if do_jogo:
		anim.play(PARADA)

# mistura 0 parado, 0.12 passo, 0.4 trote (3 m/s, metade do joystick), 1 galope (9 m/s); devolve a velocidade
# (m/s) e acerta o ritmo das patas. O ritmo fica entre 0,6x e 1,6x (como o jogo, que aceita um pouco de deslize).
func mover(mistura: float) -> float:
	var vel: float
	var nat: float
	if patas and modo == 0:
		if mistura <= 0.4:
			vel = lerp(0.0, VEL_ANDAR, mistura / 0.4)
		else:
			vel = lerp(VEL_ANDAR, VEL_CORRER, (mistura - 0.4) / 0.6)
		# André 2026-12-05 ("gostava do balanço da parte de cima da B, o que não gosto é das patas"): correndo, o corpo
		# (quadril, coluna, cabeça, rabo, o salto entre as passadas) é o da corrida B, no mesmo ritmo; só as patas são
		# as do lobo_patas.gd, pisando no tempo da B. Andando e trotando fica tudo do lobo_patas.gd.
		var quer := CORRIDA_B if (do_jogo and vel > 4.4) else PARADA
		if anim.current_animation != quer:
			anim.play(quer, 0.25)
			if quer == CORRIDA_B: # entra na fase em que as patas já estão, sem pulo
				anim.seek(patas.posicao_b() * anim.get_animation(CORRIDA_B).length, true)
		if estilo:
			estilo.estilo = 1 # B (só mexe nas animações "jogo/")
		anim.speed_scale = clampf(vel / natural.corrida, 0.6, 1.25) * (estilo.ritmo() if estilo else 1.0) if quer == CORRIDA_B else 1.0
		patas.ligado = true
		patas.vel = vel
		return vel
	if patas:
		patas.ligado = false
	if do_jogo: # igual ao montaria.gd do jogo: andar até 3 m/s (metade do joystick), corrida até 9 m/s
		if mistura <= 0.4:
			vel = lerp(0.0, VEL_ANDAR, mistura / 0.4)
		else:
			vel = lerp(VEL_ANDAR, VEL_CORRER, (mistura - 0.4) / 0.6)
		# uma animação por vez com 0,25 s de troca, como o jogo (misturar andar com corrida virava um meio-termo feio)
		var quer := PARADA
		if vel > 4.4:
			quer = "jogo/corrida"
		elif vel > 0.15:
			quer = "jogo/andar"
		if anim.current_animation != quer:
			anim.play(quer, 0.25)
		var ref: float = natural.corrida if quer == "jogo/corrida" else natural.andar
		anim.speed_scale = clampf(vel / ref, 0.6, 1.25) * (estilo.ritmo() if estilo else 1.0) if quer != PARADA else 1.0
		return vel
	if mistura <= 0.12:
		vel = lerp(0.0, 0.8, mistura / 0.12)
		nat = natural.get("andar", 0.8)
	elif mistura <= 0.4:
		var k := (mistura - 0.12) / 0.28
		vel = lerp(0.8, VEL_ANDAR, k)
		nat = lerp(float(natural.get("andar", 0.8)), float(natural.get("trote", VEL_ANDAR)), k)
	else:
		var k := (mistura - 0.4) / 0.6
		vel = lerp(VEL_ANDAR, VEL_CORRER, k)
		nat = lerp(float(natural.get("trote", VEL_ANDAR)), float(natural.get("corrida", VEL_CORRER)), k)
	arvore.set("parameters/mov/blend_position", mistura)
	arvore.set("parameters/ritmo/scale", clampf(vel / max(nat, 0.1), 0.6, 1.6) if mistura > 0.02 else 1.0)
	return vel

# Para quem monta (como o montaria.gd do jogo): o assento da sela fica em cima do osso Spine_1 (medido na malha:
# 0,123 do modelo acima do osso = 23 cm no lobo de 1,9 m), mais uns 6 cm até o osso do quadril de quem senta.
var SELA_ALTURA := 0.29
const FLANCO := 0.16 # pé no flanco (x escala): o lobo de lava tem 0,3 de largura no modelo

func _osso_mundo(i: int) -> Vector3:
	return sk.global_transform * sk.get_bone_global_pose(i).origin

func lombo() -> Vector3:
	if patas and patas._m > 0.001 and patas.lombo_mundo != Vector3.INF:
		return patas.lombo_mundo
	return _osso_mundo(sela_osso)

func nuca() -> Vector3:
	if patas and patas._m > 0.001 and patas.nuca_mundo != Vector3.INF:
		return patas.nuca_mundo
	return _osso_mundo(_osso("Head_1"))
