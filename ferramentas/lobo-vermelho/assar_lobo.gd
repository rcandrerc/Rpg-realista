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
	# André 2026-12-09 ("a corrida está muito zoada, patas de trás envergadas, as da frente parecem quebradas"; parado
	# ficou bom): andar (trote) e corrida (galope rotatório) feitos aqui, como lobo de verdade, em vez de copiados do
	# cinza. A cópia (_assar) fica para comparar.
	for nome in ["andar", "corrida"]:
		var a := _marcha(nome, caminho)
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
	_pose_corpo()
	_pernas()

func _pose_corpo() -> void:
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

# Pernas (André 2026-12-09: "as patas de trás estão muito envergadas, as da frente quando sobem parecem quebradas"):
# apontar osso por osso copiava dobras de uma perna de outro tamanho. Agora só o PÉ segue o do lobo cinza (onde ele
# pisa e quando sobe, na proporção da perna), e cada perna dobra sozinha com o tamanho dela (IK de duas juntas):
# joelho de trás para a frente, cotovelo para trás, metatarso de trás quase paralelo à coxa como no lobo de verdade, e
# a mão da frente só enrola para trás quando sai do chão. A perna nunca encolhe abaixo de EXT_MIN do comprimento.
const EXT_MIN := 0.72
const EXT_MAX := 0.97
# [osso do jogo no alto da perna, ponta da pata do jogo, ossos do Tripo: alto, meio, junta de baixo, ponta; trás?]
const PERNAS := [
	["coxaE", "pataTE+", ["1_Right_Limb_0", "1_Right_Limb_1", "1_Right_Limb_2", "1_Right_Limb_3"], true],
	["coxaD", "pataTD+", ["1_Left_Limb_0", "1_Left_Limb_1", "1_Left_Limb_2", "1_Left_Limb_3"], true],
	["ombroE", "pataFE+", ["0_Right_Limb_0", "0_Right_Limb_1", "0_Right_Limb_2", "0_Right_Limb_3"], false],
	["ombroD", "pataFD+", ["0_Left_Limb_1", "0_Left_Limb_2", "0_Left_Limb_3", "0_Left_Limb_4"], false],
]
const FRENTE := Vector3(0, 0, -1) # frente do Tripo no esqueleto
const LADO := Vector3(1, 0, 0)

func _comp_perna_jogo(alto: String, ponta: String) -> float:
	var nomes: Array = {"coxaE": ["coxaE", "canelaE", "jarreteE", "pataTE"], "coxaD": ["coxaD", "canelaD", "jarreteD", "pataTD"],
		"ombroE": ["ombroE", "bracoE", "pataFE"], "ombroD": ["ombroD", "bracoD", "pataFD"]}[alto]
	var c := 0.0
	for i in range(nomes.size() - 1):
		c += J.get_bone_global_rest(J.find_bone(nomes[i])).origin.distance_to(J.get_bone_global_rest(J.find_bone(nomes[i + 1])).origin)
	var ult := J.get_bone_global_rest(J.find_bone(nomes[-1]))
	c += ult.origin.distance_to(ult * pontas_jogo[nomes[-1]])
	return c

func _comp_perna_t(o: Array) -> float:
	var c := 0.0
	for i in range(o.size() - 1):
		c += T.get_bone_global_rest(_t(o[i])).origin.distance_to(T.get_bone_global_rest(_t(o[i + 1])).origin)
	return c

func _ik2(a: int, b: int, c: int, alvo: Vector3, polo: Vector3) -> void:
	var A: Vector3 = (tglob[a] as Transform3D).origin
	var B: Vector3 = (tglob[b] as Transform3D).origin
	var C: Vector3 = (tglob[c] as Transform3D).origin
	var la := A.distance_to(B)
	var lb := B.distance_to(C)
	var v := alvo - A
	var d := clampf(v.length(), absf(la - lb) + 0.001, (la + lb) * 0.999)
	var dir := v.normalized()
	var p := (polo - dir * polo.dot(dir)).normalized()
	var ca := clampf((la * la + d * d - lb * lb) / (2.0 * la * d), -1.0, 1.0)
	var Bn := A + dir * la * ca + p * la * sqrt(1.0 - ca * ca)
	_girar_global(a, Quaternion((B - A).normalized(), (Bn - A).normalized()))
	B = (tglob[b] as Transform3D).origin
	C = (tglob[c] as Transform3D).origin
	_girar_global(b, Quaternion((C - B).normalized(), (A + dir * d - B).normalized()))

func _pernas() -> void:
	var chao_j := 0.0
	for pr in PERNAS:
		var o: Array = pr[2]
		var tras: bool = pr[3]
		var ia := _t(o[0])
		var ib := _t(o[1])
		var ic := _t(o[2])
		var ip := _t(o[3])
		var lt := _comp_perna_t(o)
		var lj := _comp_perna_jogo(pr[0], pr[1])
		# pé: onde o pé do jogo está em relação ao alto da perna, na proporção da perna
		var vj := q_st * (_pos_j(pr[1]) - _pos_j(pr[0]))
		var ext := clampf(vj.length() / lj, EXT_MIN, EXT_MAX)
		var A: Vector3 = (tglob[ia] as Transform3D).origin
		var pe := A + vj.normalized() * ext * lt
		# quanto o pé do jogo está fora do chão (0 no chão, 1 com uns 12 cm do lobo cinza)
		var sobe := clampf((_pos_j(pr[1]).y - 0.01) / 0.09, 0.0, 1.0)
		var seg_rest: Vector3 = T.get_bone_global_rest(ip).origin - T.get_bone_global_rest(ic).origin
		var seg: Vector3
		if tras:
			# metatarso: o do descanso, girado como a coxa do jogo girou (meio tanto) e um pouco mais deitado no ar
			var dq: Quaternion = q_st * (_rot_j(pr[0]) * _rest_rot_j(pr[0]).inverse()) * q_st.inverse()
			var ang := _angulo_lado(dq) * 0.6 - sobe * 0.35
			seg = Quaternion(LADO, ang) * seg_rest
		else:
			# mão: no chão como no descanso; no ar enrola para trás (até ~95°)
			seg = Quaternion(LADO, -sobe * 1.65) * seg_rest
		var junta := pe - seg
		_ik2(ia, ib, ic, junta, FRENTE if tras else -FRENTE)
		var C: Vector3 = (tglob[ic] as Transform3D).origin
		var P0: Vector3 = (tglob[ip] as Transform3D).origin
		_girar_global(ic, Quaternion((P0 - C).normalized(), seg.normalized()))

# ângulo de um giro em volta do eixo de lado (pitch), com sinal
func _angulo_lado(q: Quaternion) -> float:
	var f := q * FRENTE
	return atan2(-f.y, -f.z) if false else -atan2(f.y, -f.z)

# ---------------- marchas próprias ----------------
# [duração do ciclo (s), parte do ciclo com a pata no chão, fase em que cada pata pousa, passada (meia, x perna),
#  quanto o pé sobe (x perna), quanto a coluna dobra (rad), sobe-desce do corpo (x perna), velocidade (m/s) do desenho]
# Galope rotatório de cão/lobo: trás E, trás D, frente D, frente E; voo esticado depois que as de trás empurram e voo
# encolhido depois que as da frente saem. Trote: diagonais juntas.
const MARCHAS := {
	"corrida": {"seg": 0.36, "apoio": 0.3, "pousa": {"TE": 0.0, "TD": 0.08, "FD": 0.42, "FE": 0.5}, "meia": 0.6,
		"sobe_t": 0.32, "sobe_f": 0.42, "coluna": 0.3, "bob": 0.16, "baixa": 0.08, "balanco": 0.16},
	"andar": {"seg": 0.8, "apoio": 0.5, "pousa": {"TE": 0.0, "FD": 0.0, "TD": 0.5, "FE": 0.5}, "meia": 0.7,
		"sobe_t": 0.2, "sobe_f": 0.26, "coluna": 0.05, "bob": 0.05, "baixa": 0.03, "balanco": 0.03},
}
const LADO_PATA := {"TE": "1_Left", "TD": "1_Right"}

func _marcha(nome: String, caminho: String) -> Animation:
	var mc: Dictionary = MARCHAS[nome]
	var a := Animation.new()
	a.length = mc.seg
	a.loop_mode = Animation.LOOP_LINEAR
	var trilhas := {}
	for i in T.get_bone_count():
		var tr := a.add_track(Animation.TYPE_ROTATION_3D)
		a.track_set_path(tr, caminho + ":" + T.get_bone_name(i))
		trilhas[i] = tr
	var tr_pos := a.add_track(Animation.TYPE_POSITION_3D)
	a.track_set_path(tr_pos, caminho + ":" + T.get_bone_name(_t("Root")))
	var n := int(round(a.length * 60.0))
	var r := _t("Root")
	var chao := T.get_bone_global_rest(_t("1_Left_Limb_3")).origin.y
	for f in n + 1:
		var tt: float = a.length * f / n
		var u: float = fposmod(tt / a.length, 1.0)
		_comecar_pose()
		# corpo aos saltos (André 2026-12-09: "o corpo tem que mexer como se ele estivesse pulando, está retão"):
		# no galope o corpo sobe no voo encolhido (~0,9, todas as patas no ar) e um pouco no voo curto (~0,4), desce no
		# meio de cada apoio; balança como cavalinho: frente sobe quando as de trás empurram, traseiro sobe quando as da
		# frente pousam. No trote só um sobe-desce leve, duas vezes por ciclo.
		var lt := _comp_perna_t(["1_Left_Limb_0", "1_Left_Limb_1", "1_Left_Limb_2", "1_Left_Limb_3"])
		var alto: float
		var incl: float = mc.balanco * sin(TAU * (u - 0.08))
		if nome == "corrida":
			alto = 0.75 * _pico(u, 0.9, 0.16) + 0.35 * _pico(u, 0.4, 0.1)
		else:
			alto = 0.5 + 0.5 * cos(TAU * 2.0 * (u - 0.25))
		var meio0: Vector3 = (tglob[_t("Spine_1")] as Transform3D).origin
		_girar_global(r, Quaternion(LADO, incl))
		var meio1: Vector3 = (tglob[_t("Spine_1")] as Transform3D).origin
		var sobe_corpo: float = (-mc.baixa + mc.bob * alto) * lt
		tloc[r] = Transform3D(tloc[r].basis, tloc[r].origin + (meio0 - meio1) + Vector3(0, sobe_corpo, 0))
		_refazer()
		# coluna: esticada ~0,36 (voo depois das de trás), encolhida ~0,86 (voo depois das da frente)
		var flex: float = mc.coluna * cos(TAU * (u - 0.86))
		_girar_global(_t("Spine_0"), Quaternion(LADO, flex * 0.6))
		_girar_global(_t("Spine_1"), Quaternion(LADO, -flex * 0.3))
		_girar_global(_t("Spine_2"), Quaternion(LADO, -flex * 0.6))
		# cabeça firme olhando o caminho, pescoço um pouco à frente; balança de leve com a passada
		_girar_global(_t("Head_0"), Quaternion(LADO, -0.12 + flex * 0.5 - incl * 0.6 + 0.04 * sin(TAU * 2.0 * u)))
		var c1 := _t("Head_1")
		_girar_global(c1, Quaternion(LADO, 0.1 - flex * 0.3))
		# rabo esticado para trás, ondulando
		var rabo := 0.35 if nome == "corrida" else 0.2
		for k in 4:
			_girar_global(_t("Tail_%d" % k), Quaternion(LADO, (-rabo if k == 0 else -0.06) + 0.08 * sin(TAU * (u - 0.15 * k))))
		# patas
		for pr in PERNAS:
			var o: Array = pr[2]
			var tras: bool = pr[3]
			var pn: String = ("T" if tras else "F") + ("E" if pr[0].ends_with("E") else "D")
			var ia := _t(o[0])
			var ip := _t(o[3])
			var lp := _comp_perna_t(o)
			var pousa: float = mc.pousa[pn]
			var s: float = fposmod(u - pousa, 1.0)
			var apoio: float = mc.apoio
			var meia: float = mc.meia * lp
			var x := 0.0
			var y := 0.0
			var sobe := 0.0
			if s < apoio:
				x = meia * (1.0 - 2.0 * s / apoio) # pousa na frente, vai para trás no chão
			else:
				var w := (s - apoio) / (1.0 - apoio)
				var ws := w * w * (3.0 - 2.0 * w)
				x = meia * (-1.0 + 2.0 * ws)
				# as de trás sobem logo (dobram o jarrete atrás), as da frente sobem no meio e enrolam a mão
				var pico := 0.35 if tras else 0.45
				var forma := pow(sin(PI * clampf(w / (pico * 2.0) if w < pico else 0.5 + (w - pico) / (2.0 * (1.0 - pico)), 0.0, 1.0)), 0.9)
				sobe = forma
				y = (mc.sobe_t if tras else mc.sobe_f) * lp * forma
			var base: Vector3 = T.get_bone_global_rest(ip).origin
			var pe := Vector3(base.x, chao + y, base.z) + FRENTE * x
			_perna_ik(o, tras, pe, sobe, x / max(meia, 0.001))
		for i in T.get_bone_count():
			a.rotation_track_insert_key(trilhas[i], tt, (tloc[i] as Transform3D).basis.orthonormalized().get_rotation_quaternion())
		a.position_track_insert_key(tr_pos, tt, (tloc[r] as Transform3D).origin)
	var h := _altura_malha()
	var vel: float = 2.0 * mc.meia * 0.3 / (mc.apoio * mc.seg)
	print("MARCHA ", nome, " desenhada para ~", snappedf(vel * 1.35 / h, 0.1), " m/s (lobo de 1,35 m)")
	return a

# morro suave em volta de c (no ciclo, dá a volta), largura w
func _pico(u: float, c: float, w: float) -> float:
	var d := wrapf(u - c, -0.5, 0.5)
	return exp(-(d * d) / (2.0 * w * w))

# perna até o pé: metatarso (trás) inclina com a passada e deita no ar; mão (frente) enrola para trás no ar
func _perna_ik(o: Array, tras: bool, pe: Vector3, sobe: float, xn: float) -> void:
	var ia := _t(o[0])
	var ib := _t(o[1])
	var ic := _t(o[2])
	var ip := _t(o[3])
	var seg_rest: Vector3 = T.get_bone_global_rest(ip).origin - T.get_bone_global_rest(ic).origin
	var seg: Vector3
	if tras:
		seg = Quaternion(LADO, 0.25 * xn - sobe * 0.5) * seg_rest
	else:
		seg = Quaternion(LADO, 0.15 * xn - sobe * 1.5) * seg_rest
	_ik2(ia, ib, ic, pe - seg, FRENTE if tras else -FRENTE)
	var C: Vector3 = (tglob[ic] as Transform3D).origin
	var P0: Vector3 = (tglob[ip] as Transform3D).origin
	_girar_global(ic, Quaternion((P0 - C).normalized(), seg.normalized()))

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
