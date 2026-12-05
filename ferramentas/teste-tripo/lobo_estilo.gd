extends SkeletonModifier3D
# André 2026-12-04 ("melhorou mas ainda tá meio tosca, n sei explicar oq melhorar"): jeitos diferentes da mesma
# animação do jogo, trocados por um botão no teste, para ele escolher olhando. Mexe depois da animação, a cada quadro.
# A: como veio do jogo. B: passada longa (pernas e coluna dobram mais, ritmo mais lento). C: pesado (corpo balança
# para frente e para trás, cabeça compensa, mais baixo). D: leve e rápido (passada curta, patas mais ligeiras).

# André 2026-12-05: "B foi a melhor, mas as flexionadas estão estranhas (n quero perna dura)". O joelho, o jarrete e o
# cotovelo agora dobram com os mesmos ângulos do lobo do jogo (retarget_lobo.gd); no B a passada longa vem mais da
# coxa e do ombro, e as dobras crescem pouco, para não passarem do ponto.
const NOMES := ["A  Atual (do jogo)", "B  Passada longa", "C  Pesado", "D  Leve e rápido"]
# [coxa/ombro, coluna, rabo, balanço do corpo (graus), ritmo, joelho/jarrete/pulso, sobe-desce do corpo]
const AJUSTE := [[1.0, 1.0, 1.0, 0.0, 1.0, 1.0, 1.0], [1.5, 2.2, 1.4, 0.0, 0.8, 1.2, 1.0],
	[1.1, 1.3, 0.8, 12.0, 0.88, 1.1, 1.0], [0.65, 0.7, 1.8, 0.0, 1.35, 0.65, 1.0]]
const PERNAS := ["1_Left_Limb_0", "1_Right_Limb_0", "0_Left_Limb_1", "0_Right_Limb_0"]
const BAIXO := ["1_Left_Limb_1", "1_Left_Limb_2", "1_Left_Limb_3", "1_Right_Limb_1", "1_Right_Limb_2", "1_Right_Limb_3",
	"0_Left_Limb_2", "0_Left_Limb_3", "0_Right_Limb_1", "0_Right_Limb_2"]
const COLUNA := ["Spine_0", "Spine_2", "Head_0"]
const RABO := ["Tail_0", "Tail_1", "Tail_2", "Tail_3"]

var estilo := 0
var lobo: Node # lobo_lava.gd
var media := {} # nome da animação -> {osso: giro médio}
var grupos := {} # osso -> 0 coxa/ombro, 1 coluna, 2 rabo, 5 joelho/jarrete/pulso (índice em AJUSTE)
var altura_media := {} # nome da animação -> altura média do Root

func preparar(l: Node) -> void:
	lobo = l
	for n in PERNAS:
		grupos[l._osso(n)] = 0
	for n in COLUNA:
		grupos[l._osso(n)] = 1
	for n in RABO:
		grupos[l._osso(n)] = 2
	for n in BAIXO:
		grupos[l._osso(n)] = 5
	grupos.erase(-1)

func ritmo() -> float:
	return AJUSTE[estilo][4]

func _media(nome: String) -> Dictionary:
	if media.has(nome):
		return media[nome]
	var a: Animation = lobo.anim.get_animation(nome)
	var m := {}
	for tr in a.get_track_count():
		if a.track_get_type(tr) != Animation.TYPE_ROTATION_3D:
			continue
		var i: int = lobo.sk.find_bone(String(a.track_get_path(tr)).split(":")[-1])
		if not grupos.has(i):
			continue
		var soma := Vector4.ZERO
		var q0 := a.rotation_track_interpolate(tr, 0.0)
		for k in 24:
			var q := a.rotation_track_interpolate(tr, a.length * k / 24.0)
			if q.dot(q0) < 0.0:
				q = -q
			soma += Vector4(q.x, q.y, q.z, q.w)
		soma = soma.normalized()
		m[i] = Quaternion(soma.x, soma.y, soma.z, soma.w)
	media[nome] = m
	var raiz: int = lobo._osso("Root")
	var soma_y := 0.0
	var n_y := 0
	for tr in a.get_track_count():
		if a.track_get_type(tr) == Animation.TYPE_POSITION_3D and lobo.sk.find_bone(String(a.track_get_path(tr)).split(":")[-1]) == raiz:
			for k in 24:
				soma_y += a.position_track_interpolate(tr, a.length * k / 24.0).y
				n_y += 1
	altura_media[nome] = soma_y / n_y if n_y > 0 else lobo.sk.get_bone_rest(raiz).origin.y
	return m

func _process_modification() -> void:
	if estilo == 0 or lobo == null:
		return
	var nome: String = lobo.anim.assigned_animation
	if nome == "" or not nome.begins_with("jogo/") or nome == "jogo/parada":
		return
	var aj: Array = AJUSTE[estilo]
	var sk := get_skeleton()
	var m := _media(nome)
	for i in m:
		var k: float = aj[grupos[i]]
		if is_equal_approx(k, 1.0):
			continue
		var q: Quaternion = sk.get_bone_pose_rotation(i)
		var base: Quaternion = m[i]
		var d := base.inverse() * q
		if d.w < 0.0:
			d = -d
		var ang := d.get_angle()
		if ang > 0.0001:
			d = Quaternion(d.get_axis(), ang * k)
		sk.set_bone_pose_rotation(i, base * d)
	if not is_equal_approx(aj[6], 1.0): # sobe-desce do corpo menor (o corpo pulando fazia a perna parecer mole)
		var raiz0: int = lobo._osso("Root")
		var pp: Vector3 = sk.get_bone_pose_position(raiz0)
		var hm: float = altura_media[nome]
		pp.y = hm + (pp.y - hm) * aj[6]
		sk.set_bone_pose_position(raiz0, pp)
	if aj[3] > 0.0: # balanço: o corpo inclina para frente e para trás uma vez por passada, a cabeça segura
		var fase: float = lobo.anim.current_animation_position / max(0.01, lobo.anim.get_animation(nome).length)
		var ang := deg_to_rad(aj[3]) * sin(TAU * fase)
		var raiz: int = lobo._osso("Root")
		sk.set_bone_pose_rotation(raiz, Quaternion(Vector3.RIGHT, ang) * sk.get_bone_pose_rotation(raiz))
		sk.set_bone_pose_position(raiz, sk.get_bone_pose_position(raiz) + Vector3(0, -0.015 + 0.01 * cos(TAU * fase), 0))
		var cab: int = lobo._osso("Head_0")
		sk.set_bone_pose_rotation(cab, Quaternion(Vector3.RIGHT, -ang * 0.8) * sk.get_bone_pose_rotation(cab))
