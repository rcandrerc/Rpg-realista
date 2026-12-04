extends SceneTree
# Passa as animações do lobo do Age of Embers (lobo.glb do jogo: parada, andar, corrida...) para o esqueleto do
# lobo de lava do Tripo (André 2026-12-04: "a animação tá tosca, usar a nossa mesmo do lobo antigo").
# Roda no PC, uma vez: godot --headless --path . --script res://retarget_lobo.gd -- <lobo_jogo.glb>
# Sai res://lobo_anims_jogo.res (AnimationLibrary), que o lobo_lava.gd usa.
# Como: o quadril copia o giro e a subida do quadril antigo; cada osso das pernas, coluna, pescoço e rabo gira no
# mundo o mesmo tanto que o osso antigo correspondente girou desde o descanso, quadro a quadro.

const ANIMS := ["parada", "andar", "corrida"]
const FPS := 30.0
# osso antigo -> osso do Tripo (sem o "tripo__")
const MAPA := {
	"coluna": "Spine_0", "peito": "Spine_2", "pescoco": "Head_0", "cabeca": "Head_1",
	"ombroE": "0_Left_Limb_1", "bracoE": "0_Left_Limb_2", "pataFE": "0_Left_Limb_3",
	"ombroD": "0_Right_Limb_0", "bracoD": "0_Right_Limb_1", "pataFD": "0_Right_Limb_2",
	"coxaE": "1_Left_Limb_0", "canelaE": "1_Left_Limb_1", "jarreteE": "1_Left_Limb_2",
	"coxaD": "1_Right_Limb_0", "canelaD": "1_Right_Limb_1", "jarreteD": "1_Right_Limb_2",
	"cauda1": "Tail_0", "cauda2": "Tail_1", "cauda3": "Tail_2", "cauda4": "Tail_3",
}

var src: Skeleton3D
var dst: Skeleton3D
var q_st := Quaternion() # do espaço do lobo antigo para o do novo (só o giro em volta do Y)
var escala_pos := 1.0

func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var antigo: Node = (GLTFDocument.new() as GLTFDocument).generate_scene(_ler(args[0])) if args.size() > 0 else null
	if antigo == null:
		push_error("passe o lobo.glb do jogo")
		quit(1)
		return
	var novo: Node = (load("res://lobo.glb") as PackedScene).instantiate()
	root.add_child(antigo)
	root.add_child(novo)
	await process_frame # os esqueletos só fazem as contas dentro da árvore
	src = antigo.find_children("*", "Skeleton3D", true, false)[0]
	dst = novo.find_children("*", "Skeleton3D", true, false)[0]
	var ap_src: AnimationPlayer = antigo.find_children("*", "AnimationPlayer", true, false)[0]
	var ap_dst: AnimationPlayer = novo.find_children("*", "AnimationPlayer", true, false)[0]
	var caminho := String(ap_dst.get_animation(ap_dst.get_animation_list()[0]).track_get_path(0)).split(":")[0]
	# frente de cada um (do quadril para a cabeça) e altura do quadril
	var fs := _plano(_gr(src, "cabeca") - _gr(src, "quadril"))
	var ft := _plano(_gr(dst, "Head_1") - _gr(dst, "Tail_0"))
	q_st = Quaternion(Vector3.UP, atan2(fs.cross(ft).y, fs.dot(ft))) # 180° certinho em volta do Y (o arco não sabe o eixo)
	escala_pos = _gr(dst, "1_Left_Limb_0").y / max(0.01, _gr(src, "quadril").y)
	print("frente antiga ", fs, " nova ", ft, " escala ", escala_pos)
	var lib := AnimationLibrary.new()
	for nome in ANIMS:
		if not ap_src.has_animation(nome):
			continue
		lib.add_animation(nome, _passar(ap_src.get_animation(nome), caminho))
		print("passou ", nome)
	ResourceSaver.save(lib, "res://lobo_anims_jogo.res")
	quit()

func _ler(p: String) -> GLTFState:
	var st := GLTFState.new()
	(GLTFDocument.new() as GLTFDocument).append_from_file(p, st)
	return st

func _plano(v: Vector3) -> Vector3:
	v.y = 0.0
	return v.normalized()

func _i(sk: Skeleton3D, curto: String) -> int:
	for i in sk.get_bone_count():
		var n := sk.get_bone_name(i)
		if n == curto or n.ends_with("__" + curto) or n.ends_with(":" + curto):
			return i
	return -1

func _gr(sk: Skeleton3D, curto: String) -> Vector3:
	return sk.get_bone_global_rest(_i(sk, curto)).origin

# direção do osso no espaço dele: até o primeiro filho (ou +Y se for ponta)
func _dir_local(sk: Skeleton3D, i: int) -> Vector3:
	var f := sk.get_bone_children(i)
	return sk.get_bone_rest(f[0]).origin.normalized() if f.size() > 0 else Vector3.UP

func _pose_antiga(a: Animation, t: float) -> void:
	for i in src.get_bone_count():
		src.set_bone_pose(i, src.get_bone_rest(i))
	for tr in a.get_track_count():
		var i := src.find_bone(String(a.track_get_path(tr)).split(":")[-1])
		if i < 0:
			continue
		match a.track_get_type(tr):
			Animation.TYPE_ROTATION_3D:
				src.set_bone_pose_rotation(i, a.rotation_track_interpolate(tr, t))
			Animation.TYPE_POSITION_3D:
				src.set_bone_pose_position(i, a.position_track_interpolate(tr, t))
	src.force_update_all_bone_transforms()

func _passar(a: Animation, caminho: String) -> Animation:
	var n := Animation.new()
	n.length = a.length
	n.loop_mode = Animation.LOOP_LINEAR
	# ossos do Tripo na ordem da hierarquia (pai antes do filho)
	var alvos := []
	for k in MAPA:
		var i := _i(dst, MAPA[k])
		var j := _i(src, k)
		if i >= 0 and j >= 0:
			alvos.append([_prof(dst, i), i, j])
	alvos.sort_custom(func(x, y): return x[0] < y[0])
	var raiz := _i(dst, "Root")
	var quadril := _i(src, "quadril")
	var trilhas := {}
	for b in [raiz] + alvos.map(func(x): return x[1]):
		var t := n.add_track(Animation.TYPE_ROTATION_3D)
		n.track_set_path(t, NodePath(caminho + ":" + dst.get_bone_name(b)))
		trilhas[b] = t
	var tp := n.add_track(Animation.TYPE_POSITION_3D)
	n.track_set_path(tp, NodePath(caminho + ":" + dst.get_bone_name(raiz)))
	var rs_q: Basis = src.get_bone_global_rest(quadril).basis.orthonormalized()
	var rs_p: Vector3 = src.get_bone_global_rest(quadril).origin
	var quadros := int(ceil(a.length * FPS))
	for f in quadros + 1:
		var t := minf(f / FPS, a.length)
		_pose_antiga(a, t)
		for i in dst.get_bone_count():
			dst.set_bone_pose(i, dst.get_bone_rest(i))
		# quadril: giro e deslocamento em relação ao descanso, passados para o lobo novo
		var gq := src.get_bone_global_pose(quadril)
		var delta := Basis(q_st) * (gq.basis.orthonormalized() * rs_q.inverse()) * Basis(q_st).inverse()
		var rr := dst.get_bone_rest(raiz)
		var rot_raiz := (delta * rr.basis.orthonormalized()).get_rotation_quaternion()
		dst.set_bone_pose_rotation(raiz, rot_raiz)
		var pos_raiz := rr.origin + q_st * ((gq.origin - rs_p) * escala_pos)
		dst.set_bone_pose_position(raiz, pos_raiz)
		dst.force_update_all_bone_transforms()
		n.rotation_track_insert_key(trilhas[raiz], t, rot_raiz)
		n.position_track_insert_key(tp, t, pos_raiz)
		for x in alvos:
			var i: int = x[1]
			var j: int = x[2]
			# o osso novo gira no mundo o mesmo tanto que o antigo girou desde o descanso (os dois descansos são o lobo em
			# pé). Apontar o osso para o mesmo lado do antigo deixava o lobo agachado: as pernas do antigo são em zigue-zague.
			var ds: Basis = src.get_bone_global_pose(j).basis.orthonormalized() * src.get_bone_global_rest(j).basis.orthonormalized().inverse()
			var nova: Basis = Basis(q_st) * ds * Basis(q_st).inverse() * dst.get_bone_global_rest(i).basis.orthonormalized()
			var pai := dst.get_bone_parent(i)
			var gp := dst.get_bone_global_pose(pai).basis.orthonormalized() if pai >= 0 else Basis()
			var loc := (gp.inverse() * nova).get_rotation_quaternion()
			dst.set_bone_pose_rotation(i, loc)
			dst.force_update_all_bone_transforms()
			n.rotation_track_insert_key(trilhas[i], t, loc)
	return n

func _prof(sk: Skeleton3D, i: int) -> int:
	var d := 0
	while sk.get_bone_parent(i) >= 0:
		i = sk.get_bone_parent(i)
		d += 1
	return d
