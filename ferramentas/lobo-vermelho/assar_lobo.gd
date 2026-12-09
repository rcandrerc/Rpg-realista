extends SceneTree
# Lobo vermelho (lobo de lava do Tripo) como montaria do Age of Embers (André 2026-12-09: "melhorar a corrida, fazer
# direto no Age of Embers, a ideia é jogar ele pra lá"). Roda no PC, uma vez:
#   godot --headless --path <pasta com jogo.glb e tripo.glb> -s assar_lobo.gd -- <saida.glb>
# jogo.glb = lobo do jogo (ramo modelos-prontos: modelos/lobo.glb); tripo.glb = lobo de lava (teste-tripo/lobo.glb).
#
# Por que não copiar giros (como o retarget_lobo.gd da pracinha): os dois esqueletos têm descansos e proporções
# diferentes, e girar o mesmo tanto deixava o vermelho em pé, de costas retas e cabeça alta, enquanto o do jogo corre
# baixo, esticado. Aqui cada pedaço do lobo vermelho APONTA para onde aponta o pedaço igual do lobo do jogo, quadro a
# quadro (coluna, pescoço, cada osso das pernas, rabo): a silhueta fica a mesma. O corpo desce até a pata mais baixa
# tocar o chão como no lobo do jogo, e a cabeça copia o giro da cabeça do jogo.
# Saem parada (respirando, em pé, olhos piscando de brilho pelo jogo), andar e corrida, com a velocidade em que a pata
# no chão não desliza impressa no fim (vai para PASSO do montaria.gd).

const FPS := 30.0
const P := "tripo__"
# [osso do Tripo, osso do jogo de onde sai o pedaço, osso do jogo onde o pedaço termina ("" = ponta da pata, medida)]
const MIRA := [
	["Spine_0", "coluna", "peito"], ["Spine_1", "coluna", "peito"], ["Spine_2", "peito", "pescoco"],
	["Head_0", "pescoco", "cabeca"],
	# patas de trás: coxa, canela, jarrete (o jarrete do Tripo vai até a ponta: jarrete + pata do jogo)
	["1_Right_Limb_0", "coxaE", "canelaE"], ["1_Right_Limb_1", "canelaE", "jarreteE"], ["1_Right_Limb_2", "jarreteE", "pataTE+"],
	["1_Left_Limb_0", "coxaD", "canelaD"], ["1_Left_Limb_1", "canelaD", "jarreteD"], ["1_Left_Limb_2", "jarreteD", "pataTD+"],
	# patas da frente: ombro (braço), antebraço, mão
	["0_Right_Limb_0", "ombroE", "bracoE"], ["0_Right_Limb_1", "bracoE", "pataFE"], ["0_Right_Limb_2", "pataFE", "pataFE+"],
	["0_Left_Limb_1", "ombroD", "bracoD"], ["0_Left_Limb_2", "bracoD", "pataFD"], ["0_Left_Limb_3", "pataFD", "pataFD+"],
	["Tail_0", "cauda1", "cauda2"], ["Tail_1", "cauda2", "cauda3"], ["Tail_2", "cauda3", "cauda4"], ["Tail_3", "cauda4", "cauda5"],
]
# ossos do Tripo que copiam o giro (no mundo) do osso do jogo: a cabeça (não tem pedaço seguinte no jogo) e o quadril
const GIRO := [["Root", "quadril"], ["Head_1", "cabeca"]]
const PATAS_TRIPO := ["1_Right_Limb_3", "1_Left_Limb_3", "0_Right_Limb_3", "0_Left_Limb_4"]
const PATAS_JOGO := ["pataTE+", "pataTD+", "pataFE+", "pataFD+"]

var J: Skeleton3D # jogo
var T: Skeleton3D # tripo
var jap: AnimationPlayer
var tap: AnimationPlayer
var tnode: Node3D
var q_st := Quaternion(Vector3.UP, PI) # o lobo do jogo olha +Z, o do Tripo -Z
var k_alt := 1.0 # tamanho do Tripo / tamanho do jogo (pelas pernas de trás)
var pontas_jogo := {} # osso do jogo -> ponta (no espaço do osso)
var tglob: Array = [] # Transform3D global de cada osso do Tripo (no espaço do esqueleto), na pose que estamos montando
var tloc: Array = []

func _initialize() -> void:
	var saida := OS.get_cmdline_user_args()[0]
	var j: Node = (load("res://jogo.glb") as PackedScene).instantiate()
	var t: Node = (load("res://tripo.glb") as PackedScene).instantiate()
	root.add_child(j)
	root.add_child(t)
	tnode = t
	J = j.find_children("*", "Skeleton3D", true, false)[0]
	T = t.find_children("*", "Skeleton3D", true, false)[0]
	jap = j.find_children("*", "AnimationPlayer", true, false)[0]
	tap = t.find_children("*", "AnimationPlayer", true, false)[0]
	await process_frame
	# ponta de cada pata do jogo: o mesmo tanto da última junta, no rumo do pedaço de cima (o glb não tem osso na ponta)
	for par in [["pataTE", "jarreteE"], ["pataTD", "jarreteD"], ["pataFE", "bracoE"], ["pataFD", "bracoD"]]:
		var a := J.get_bone_global_rest(J.find_bone(par[1])).origin
		var b := J.get_bone_global_rest(J.find_bone(par[0])).origin
		# pata: até o chão, pela frente (os dedos); o descanso do jogo tem a pata a ~0,045 do chão
		var ponta := b + Vector3(0, -b.y + 0.005, 0.06)
		pontas_jogo[par[0]] = J.get_bone_global_rest(J.find_bone(par[0])).affine_inverse() * ponta
	var perna_j := J.get_bone_global_rest(J.find_bone("coxaE")).origin.y
	var perna_t := T.get_bone_global_rest(_t("1_Left_Limb_0")).origin.y - T.get_bone_global_rest(_t("1_Left_Limb_3")).origin.y
	k_alt = perna_t / perna_j
	print("k_alt ", k_alt)
	var lib := AnimationLibrary.new()
	var caminho := String(tap.get_animation(tap.get_animation_list()[0]).track_get_path(0)).split(":")[0]
	for nome in ["andar", "corrida"]:
		var a := _assar(nome, caminho)
		lib.add_animation(nome, a)
	lib.add_animation("parada", _parada(caminho))
	# tira o andar do Tripo e põe as nossas
	for l in tap.get_animation_library_list():
		tap.remove_animation_library(l)
	tap.add_animation_library("", lib)
	j.queue_free()
	# texturas em 1K (o lobo é pequeno na tela; celular de 4 GB, como as texturas do corpo pela metade)
	for mi in t.find_children("*", "MeshInstance3D", true, false):
		var mat := (mi as MeshInstance3D).mesh.surface_get_material(0) as StandardMaterial3D
		for prop in ["albedo_texture", "emission_texture", "normal_texture", "roughness_texture", "metallic_texture"]:
			var tx: Texture2D = mat.get(prop)
			if tx == null:
				continue
			var img := tx.get_image()
			if img.is_compressed():
				img.decompress()
			if img.get_width() > 1024:
				img.resize(1024, 1024, Image.INTERPOLATE_LANCZOS)
			mat.set(prop, ImageTexture.create_from_image(img))
			print("textura ", prop, " ", img.get_size())
	await process_frame
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	doc.image_format = "JPEG"
	doc.lossy_quality = 0.9
	# olha +Z, como o lobo do jogo: o giro fica num nó de dentro (o montaria.gd reescreve o transform da raiz)
	var raiz := Node3D.new()
	raiz.name = "LoboVermelho"
	root.add_child(raiz)
	t.reparent(raiz, false)
	(t as Node3D).rotation.y = PI
	var err := doc.append_from_scene(raiz, st)
	if err == OK:
		err = doc.write_to_filesystem(st, saida)
	print("gravou ", saida, " err=", err)
	quit(0 if err == OK else 1)

func _t(n: String) -> int:
	return T.find_bone(P + n) if T.find_bone(P + n) >= 0 else T.find_bone(n)

# ponto do jogo no espaço do esqueleto do Tripo (giro de 180°, escala pelas pernas), sem a posição (só direções)
func _dir_jogo(nome_a: String, nome_b: String) -> Vector3:
	var a := _pos_j(nome_a)
	var b := _pos_j(nome_b)
	return (q_st * (b - a)).normalized()

func _pos_j(n: String) -> Vector3:
	if n.ends_with("+"):
		var o := J.find_bone(n.trim_suffix("+"))
		return J.get_bone_global_pose(o) * pontas_jogo[n.trim_suffix("+")]
	return J.get_bone_global_pose(J.find_bone(n)).origin

func _rot_j(n: String) -> Quaternion:
	var o := J.find_bone(n)
	return J.get_bone_global_pose(o).basis.orthonormalized().get_rotation_quaternion()

func _rest_rot_j(n: String) -> Quaternion:
	return J.get_bone_global_rest(J.find_bone(n)).basis.orthonormalized().get_rotation_quaternion()

func _comecar_pose() -> void:
	tglob.resize(T.get_bone_count())
	tloc.resize(T.get_bone_count())
	for i in T.get_bone_count():
		tloc[i] = T.get_bone_rest(i)
	_refazer()

func _refazer() -> void:
	for i in T.get_bone_count():
		var p := T.get_bone_parent(i)
		tglob[i] = (tglob[p] * tloc[i]) if p >= 0 else tloc[i]

# gira o osso i (no mundo do esqueleto) por q, mantendo a posição dele
func _girar_global(i: int, q: Quaternion) -> void:
	var g: Transform3D = tglob[i]
	var nova := Basis(q) * g.basis
	var p := T.get_bone_parent(i)
	var gp: Transform3D = tglob[p] if p >= 0 else Transform3D()
	tloc[i] = Transform3D(gp.basis.inverse() * nova, tloc[i].origin)
	_refazer()

func _filho_ponta(i: int) -> Vector3:
	# a junta seguinte do pedaço (primeiro filho) no mundo do esqueleto
	if T.get_bone_name(i) == P + "Spine_2":
		return (tglob[_t("Head_0")] as Transform3D).origin
	var f := T.get_bone_children(i)
	return (tglob[f[0]] as Transform3D).origin

func _pose_do_quadro() -> void:
	_comecar_pose()
	# quadril e cabeça: o mesmo giro no mundo que o osso do jogo fez desde o descanso
	for g in GIRO:
		var i := _t(g[0])
		var d: Quaternion = _rot_j(g[1]) * _rest_rot_j(g[1]).inverse()
		var dq := q_st * d * q_st.inverse()
		if g[0] == "Root":
			_girar_global(i, dq)
	for m in MIRA:
		var i := _t(m[0])
		var g: Transform3D = tglob[i]
		var agora := (_filho_ponta(i) - g.origin).normalized()
		var quer := _dir_jogo(m[1], m[2])
		if agora.length() < 0.5 or quer.length() < 0.5:
			continue
		_girar_global(i, Quaternion(agora, quer))
		if m[0] == "Head_0":
			# cabeça: copia o giro da cabeça do jogo, depois do pescoço apontado
			var c := _t("Head_1")
			var d: Quaternion = _rot_j("cabeca") * _rest_rot_j("cabeca").inverse()
			var alvo := q_st * d * q_st.inverse() * (T.get_bone_global_rest(c).basis.orthonormalized().get_rotation_quaternion())
			var atual: Quaternion = (tglob[c] as Transform3D).basis.orthonormalized().get_rotation_quaternion()
			_girar_global(c, alvo * atual.inverse())

# altura: a pata mais baixa do Tripo na mesma altura (proporcional) da pata mais baixa do jogo; para a frente/trás,
# o meio das costas do Tripo segue o do jogo (proporcional)
func _assentar() -> void:
	var r := _t("Root")
	var min_t := INF
	for n in PATAS_TRIPO:
		min_t = min(min_t, (tglob[_t(n)] as Transform3D).origin.y)
	var min_j := INF
	for n in PATAS_JOGO:
		min_j = min(min_j, _pos_j(n).y)
	var chao_t := T.get_bone_global_rest(_t("1_Left_Limb_3")).origin.y - 0.0
	var dy: float = (chao_t + min_j * k_alt) - min_t
	var meio_j := (q_st * _pos_j("coluna")) * k_alt
	var meio_j0 := (q_st * J.get_bone_global_rest(J.find_bone("coluna")).origin) * k_alt
	var dz: float = (meio_j.z - meio_j0.z)
	tloc[r] = Transform3D(tloc[r].basis, tloc[r].origin + Vector3(0, dy, dz))
	_refazer()

func _assar(nome: String, caminho: String) -> Animation:
	var src := jap.get_animation(nome)
	var a := Animation.new()
	a.length = src.length
	a.loop_mode = Animation.LOOP_LINEAR
	var trilhas := {}
	for i in T.get_bone_count():
		var tr := a.add_track(Animation.TYPE_ROTATION_3D)
		a.track_set_path(tr, caminho + ":" + T.get_bone_name(i))
		trilhas[i] = tr
	var tr_pos := a.add_track(Animation.TYPE_POSITION_3D)
	a.track_set_path(tr_pos, caminho + ":" + T.get_bone_name(_t("Root")))
	var n := int(round(src.length * FPS))
	jap.play(nome)
	var pata_ant := {}
	var vel_apoio: Array = []
	for f in n + 1:
		var tt: float = minf(f / FPS, src.length)
		jap.seek(tt, true)
		J.force_update_all_bone_transforms()
		_pose_do_quadro()
		_assentar()
		for i in T.get_bone_count():
			a.rotation_track_insert_key(trilhas[i], tt, (tloc[i] as Transform3D).basis.orthonormalized().get_rotation_quaternion())
		a.position_track_insert_key(tr_pos, tt, (tloc[_t("Root")] as Transform3D).origin)
		# patas no chão (até 1,5 cm acima da mais baixa): quanto andam para trás por segundo = velocidade sem deslizar
		var ys := {}
		var ymin := INF
		for pn in PATAS_TRIPO:
			ys[pn] = (tglob[_t(pn)] as Transform3D).origin
			ymin = min(ymin, (ys[pn] as Vector3).y)
		for pn in PATAS_TRIPO:
			if pata_ant.has(pn) and (ys[pn] as Vector3).y < ymin + 0.012 and (pata_ant[pn] as Vector3).y < ymin + 0.012:
				vel_apoio.append(absf((ys[pn] as Vector3).z - (pata_ant[pn] as Vector3).z) * FPS)
		pata_ant = ys
	vel_apoio.sort()
	var med: float = vel_apoio[vel_apoio.size() / 2] if vel_apoio.size() > 0 else 0.0
	var h := _altura_malha()
	print("VEL ", nome, " m/s sem deslizar (lobo de 1,35 m): ", snappedf(med * 1.35 / h, 0.01), " altura da malha ", h)
	return a

func _altura_malha() -> float:
	var y0 := INF
	var y1 := -INF
	for m in tnode.find_children("*", "MeshInstance3D", true, false):
		var b: AABB = (m as MeshInstance3D).get_aabb()
		y0 = min(y0, b.position.y)
		y1 = max(y1, b.end.y)
	return y1 - y0

func _altura() -> float:
	var y := 0.0
	for i in T.get_bone_count():
		y = max(y, T.get_bone_global_rest(i).origin.y)
	return y

# parada: em pé na pose do Tripo, respirando (peito sobe e desce), cabeça olhando um pouco para os lados, rabo
# balançando devagar. 4 s em laço.
func _parada(caminho: String) -> Animation:
	var a := Animation.new()
	a.length = 4.0
	a.loop_mode = Animation.LOOP_LINEAR
	var ossos := {"Spine_1": [Vector3.RIGHT, 0.025, 2], "Spine_2": [Vector3.RIGHT, -0.03, 2], "Head_0": [Vector3.RIGHT, 0.03, 2],
		"Head_1": [Vector3.UP, 0.12, 1], "Tail_0": [Vector3.UP, 0.18, 1], "Tail_1": [Vector3.UP, 0.12, 1], "Tail_2": [Vector3.UP, 0.1, 1]}
	for i in T.get_bone_count():
		var tr := a.add_track(Animation.TYPE_ROTATION_3D)
		a.track_set_path(tr, caminho + ":" + T.get_bone_name(i))
		var nome := T.get_bone_name(i).trim_prefix(P)
		var r0 := T.get_bone_rest(i).basis.orthonormalized().get_rotation_quaternion()
		for f in int(a.length * FPS) + 1:
			var tt := f / FPS
			var q := r0
			if ossos.has(nome):
				var o: Array = ossos[nome]
				var eixo: Vector3 = (T.get_bone_global_rest(i).basis.orthonormalized().inverse() * o[0]).normalized()
				var ang: float = o[1] * sin(TAU * tt / a.length * o[2])
				q = r0 * Quaternion(eixo, ang)
			a.rotation_track_insert_key(tr, tt, q)
	var trp := a.add_track(Animation.TYPE_POSITION_3D)
	a.track_set_path(trp, caminho + ":" + T.get_bone_name(_t("Root")))
	var p0 := T.get_bone_rest(_t("Root")).origin
	for f in int(a.length * FPS) + 1:
		var tt := f / FPS
		a.position_track_insert_key(trp, tt, p0 + Vector3(0, 0.002 * sin(TAU * tt / a.length * 2.0), 0))
	return a
