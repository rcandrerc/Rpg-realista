extends SceneTree
# Assa as animações do dragão boss (feitas no código, dragao_boss.gd) em clipes de verdade e grava um .glb com os nomes
# que o Age of Embers usa nos monstros (parada, espada_parada, andar, corrida, golpe1, golpe2, apanhar, morrer, rugir).
# André 2026-12-14: "eu já quero que você coloque ele no Age of Embers... só vai mudar o monstro".
# Uso: godot --headless -s res://assar_dragao.gd  (grava em SAIDA, padrão /tmp/dragao_jogo.glb)
const DragaoBoss = preload("res://dragao_boss.gd")
const FPS := 30.0
var feito := false

func _process(_d):
	if feito:
		return false
	feito = true
	var d = DragaoBoss.new()
	root.add_child(d)
	d.preparar({}, Vector3.ZERO, null)
	var sk: Skeleton3D = d.sk
	var raiz: int = d.B["raiz"]
	var caminho := Transform3D() # corpo_no -> esqueleto
	var n: Node = sk
	while n != d.corpo_no:
		caminho = (n as Node3D).transform * caminho
		n = n.get_parent()
	var c0: Transform3D = d.corpo_no.transform * caminho
	var r_rest := sk.get_bone_rest(raiz)
	var ossos: Array = []
	for k in d.B:
		ossos.append(d.B[k])
	# [nome, estado, velocidade, duração, laço]
	var clipes := [["parada", "vagar", 0.0, TAU / 1.1, true], ["espada_parada", "sopro", 0.0, TAU / 1.1, true],
		["andar", "vagar", d.vel_andar, 2.0 * d.PASSADA / d.vel_andar, true], ["corrida", "vagar", d.vel_correr, 2.0 * d.PASSADA / d.vel_correr, true],
		["golpe1", "mordida", 0.0, 1.1, false], ["golpe2", "mordida", 0.0, 1.3, false], ["apanhar", "apanhar", 0.0, 0.6, false],
		["morrer", "morto", 0.0, 2.0, false], ["rugir", "rugir", 0.0, 2.2, false]]
	var lib := AnimationLibrary.new()
	var modelo: Node3D = (load(d.arquivo) as PackedScene).instantiate()
	root.add_child(modelo)
	var sk2: Skeleton3D = modelo.find_children("*", "Skeleton3D", true, false)[0]
	var ap := AnimationPlayer.new()
	modelo.add_child(ap)
	var cam_sk := str(modelo.get_path_to(sk2))
	for c in clipes:
		var L: float = c[3]
		var nq := int(round(L * FPS))
		var mistura := int(nq * 0.2) if c[4] else 0
		var poses := {} # quadro (pode ser negativo) -> {osso: Quaternion, "raiz": Transform3D}
		for q in range(-mistura, nq + 1):
			var tq := q / FPS
			_pose(d, c, tq)
			var p := {}
			for o in ossos:
				p[o] = sk.get_bone_pose_rotation(o)
			var cx: Transform3D = d.corpo_no.transform * caminho
			p["raiz"] = c0.affine_inverse() * cx * r_rest
			poses[q] = p
		var a := Animation.new()
		a.length = L
		a.loop_mode = Animation.LOOP_LINEAR if c[4] else Animation.LOOP_NONE
		for o in ossos:
			var tr := a.add_track(Animation.TYPE_ROTATION_3D)
			a.track_set_path(tr, NodePath(cam_sk + ":" + sk.get_bone_name(o)))
			for q in nq + 1:
				var r: Quaternion = poses[q][o]
				if mistura > 0 and q > nq - mistura: # fim do laço emenda no começo
					var w := float(q - (nq - mistura)) / mistura
					r = r.slerp(poses[q - nq][o], w)
				if o == raiz:
					var t3: Transform3D = poses[q]["raiz"]
					r = t3.basis.get_rotation_quaternion()
				a.rotation_track_insert_key(tr, q / FPS, r)
		var tp := a.add_track(Animation.TYPE_POSITION_3D)
		a.track_set_path(tp, NodePath(cam_sk + ":" + sk.get_bone_name(raiz)))
		for q in nq + 1:
			var t3: Transform3D = poses[q]["raiz"]
			var o3 := t3.origin
			if mistura > 0 and q > nq - mistura:
				o3 = o3.lerp((poses[q - nq]["raiz"] as Transform3D).origin, float(q - (nq - mistura)) / mistura)
			a.position_track_insert_key(tp, q / FPS, o3)
		lib.add_animation(c[0], a)
	ap.add_animation_library("", lib)
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	var err := doc.append_from_scene(modelo, st)
	var saida := OS.get_environment("SAIDA") if OS.get_environment("SAIDA") != "" else "/tmp/dragao_jogo.glb"
	err = err if err != OK else doc.write_to_filesystem(st, saida)
	print("gravou ", saida, " erro ", err)
	quit()
	return false

func _pose(d, c: Array, tq: float) -> void:
	d.estado = c[1]
	d._vel_atual = c[2]
	d._tempo = tq
	d._mexendo = 1.0 if c[2] > 0.05 else 0.0
	var dt := 1.0 / FPS
	var anda := clampf(d._vel_atual / d.vel_correr, 0.0, 1.0)
	d._fase_passo = tq * d._vel_atual / d.PASSADA - dt * d._vel_atual / d.PASSADA
	var L: float = c[3]
	var voltas: float = maxf(1.0, round(L * (0.38 + 0.12 * anda))) / L # asas: número inteiro de batidas no clipe
	d._fase_asa = TAU * voltas * tq - dt * TAU * (0.38 + 0.12 * anda)
	match c[1]:
		"sopro":
			d.t_estado = 0.9 # cheio, cabeça para cima, esperando a hora do fogo
			d.dur_estado = 4.2
		"vagar":
			d.t_estado = 0.0
		_:
			d.t_estado = clampf(tq, 0.0, c[3])
			d.dur_estado = c[3] if c[1] != "morto" else 9.0
	d._animar(dt)
