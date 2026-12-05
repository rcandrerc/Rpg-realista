extends SkeletonModifier3D
# André 2026-12-05 ("as patas estão horríveis, parece que estão quebradas"): passo do lobo de lava feito na hora, pata
# por pata, como um lobo de verdade, em vez de copiar animação pronta de outro esqueleto.
# - Cada pata segue um caminho no chão: no apoio fica PARADA no chão (anda para trás exatamente na velocidade do lobo,
#   então não desliza); no ar dobra e volta para a frente.
# - IK de duas juntas: o joelho de trás sempre aponta para a frente e o jarrete para trás; o cotovelo para trás e o
#   pulso dobra a pata para trás no ar, como no lobo de verdade. Nada dobra ao contrário.
# - Marchas de verdade conforme a velocidade: passo (patas em sequência lateral), trote (diagonais juntas) e galope
#   rotatório (trás E, trás D, frente D, frente E, com voo). Passada e ritmo saem da velocidade.
# - Coluna dobra e estica no galope (encolhe com as patas de trás na frente, estica no voo), corpo sobe e desce,
#   escápula vai e vem com a pata da frente, cabeça compensa para ficar firme.
# Números de lobo real (~0,8 m de perna): passo ~1 passada/s, trote ~1,8/s, galope ~2,6-2,9/s.

var lobo: Node # lobo_lava.gd
var vel := 0.0 # m/s, o lobo_lava.mover() põe
var ligado := true
var fase := 0.0
var erro := 0.0
var no_apoio := {}
var lombo_mundo := Vector3.INF
var nuca_mundo := Vector3.INF
var pontas := {} # onde cada pata ficou (mundo), depois do passo; o resultado do modificador não fica no esqueleto # banco de provas: quanto a pata ficou longe do alvo (m)
var _m := 0.0 # força do movimento (0 parado, 1 andando), suave
var upm := 1.0 # unidades do esqueleto por metro
var fw := Vector3.FORWARD
var up := Vector3.UP
var lado := Vector3.RIGHT

# [nome, escápula (ou ""), coxa/ombro, joelho/cotovelo, jarrete/pulso, ponta, trás?]
const PATAS := [
	["TE", "", "1_Left_Limb_0", "1_Left_Limb_1", "1_Left_Limb_2", "1_Left_Limb_3", true],
	["TD", "", "1_Right_Limb_0", "1_Right_Limb_1", "1_Right_Limb_2", "1_Right_Limb_3", true],
	["FE", "0_Left_Limb_0", "0_Left_Limb_1", "0_Left_Limb_2", "0_Left_Limb_3", "0_Left_Limb_4", false],
	["FD", "Spine_3", "0_Right_Limb_0", "0_Right_Limb_1", "0_Right_Limb_2", "0_Right_Limb_3", false],
]
# fase em que cada pata pousa. Passo: sequência lateral. Trote: diagonais. Galope rotatório.
# (escritas para irem de uma marcha à outra sem dar volta: 1,0 = 0,0)
const MARCHAS := {
	"passo": {"TE": 0.0, "FE": 0.25, "TD": 0.5, "FD": 0.75},
	"trote": {"TE": 0.0, "FE": 0.5, "TD": 0.5, "FD": 1.0},
	"galope": {"TE": 0.0, "FE": 0.58, "TD": 0.11, "FD": 1.46},
}
var pernas := [] # dicionários com os ossos e medidas de cada pata
var i_root := -1
var i_coluna := []
var i_cabeca := -1
var i_pescoco := -1
var quadril := Vector3.ZERO # pivô do corpo (Spine_0 no descanso)

func preparar(l: Node) -> void:
	lobo = l
	var sk: Skeleton3D = l.sk
	fw = l._frente
	up = Vector3.UP
	lado = fw.cross(up).normalized()
	var rel: Transform3D = l.global_transform.affine_inverse() * sk.global_transform
	upm = 1.0 / rel.basis.get_scale().x
	i_root = l._osso("Root")
	for n in ["Spine_0", "Spine_1", "Spine_2"]:
		i_coluna.append(l._osso(n))
	i_pescoco = l._osso("Head_0")
	i_cabeca = l._osso("Head_1")
	quadril = sk.get_bone_global_rest(l._osso("Spine_0")).origin
	for p in PATAS:
		var d := {"nome": p[0], "tras": p[6], "esc": l._osso(p[1]) if p[1] != "" else -1,
			"a": l._osso(p[2]), "b": l._osso(p[3]), "c": l._osso(p[4]), "ponta": l._osso(p[5])}
		var A := sk.get_bone_global_rest(d.a).origin
		var B := sk.get_bone_global_rest(d.b).origin
		var C := sk.get_bone_global_rest(d.c).origin
		var T := sk.get_bone_global_rest(d.ponta).origin
		d.la = A.distance_to(B)
		d.lb = B.distance_to(C)
		d.lc = C.distance_to(T)
		d.pe0 = T # pata no descanso (no chão)
		var dir := (T - C).normalized()
		d.th0 = atan2(-dir.dot(fw), -dir.dot(up)) # ângulo da canela/mão: + = pata atrás da junta
		var u := (C - A).normalized()
		var w := (B - A) - u * (B - A).dot(u)
		d.polo = w.normalized() if w.length() > 0.0005 else (fw if p[6] else -fw)
		# o polo fica no espaço do pai da coxa, para seguir o corpo quando ele inclina
		var pai := sk.get_bone_parent(d.a)
		d.pai = pai
		d.polo_l = sk.get_bone_global_rest(pai).basis.get_rotation_quaternion().inverse() * d.polo
		pernas.append(d)
	_medir_b()
	print("lobo_patas: unidades/m ", upm, " pernas ", pernas.map(func(x): return [x.nome, snappedf(x.la + x.lb + x.lc, 0.001), snappedf(rad_to_deg(x.th0), 1)]))

# Fase (0..1 da corrida B) em que cada pata está no meio do apoio: a mais baixa na animação B. Assim as patas
# pisam quando o corpo da B desce, e o salto da B acontece com as patas no ar.
var meio_b := {}
var centro_b := {} # quanto o corpo da B fica deslocado para trás/frente (as patas pisam embaixo dele)
var _desce := 0.0
var _desce_v := 0.0
const CORRIDA_B := "jogo/corrida"
const ATRASO := 0.13 # fração do ciclo entre as duas patas de um par pousarem
func _medir_b() -> void:
	var a: Animation = lobo.anim.get_animation(CORRIDA_B) if lobo.anim.has_animation(CORRIDA_B) else null
	if a == null:
		return
	var sk: Skeleton3D = lobo.sk
	var guarda := []
	for i in sk.get_bone_count():
		guarda.append(sk.get_bone_pose(i))
	var baixo := {}
	const N := 64
	for k in N:
		for tr in a.get_track_count():
			var i := sk.find_bone(String(a.track_get_path(tr)).split(":")[-1])
			if i < 0:
				continue
			if a.track_get_type(tr) == Animation.TYPE_ROTATION_3D:
				sk.set_bone_pose_rotation(i, a.rotation_track_interpolate(tr, a.length * k / N))
			elif a.track_get_type(tr) == Animation.TYPE_POSITION_3D:
				sk.set_bone_pose_position(i, a.position_track_interpolate(tr, a.length * k / N))
		for d in pernas:
			var dd := sk.get_bone_global_pose(d.a).origin - sk.get_bone_global_rest(d.a).origin
			centro_b[d.nome] = (centro_b.get(d.nome, Vector3.ZERO) as Vector3) + (dd - up * dd.dot(up)) / N
			var y := sk.get_bone_global_pose(d.ponta).origin.dot(up)
			if not baixo.has(d.nome) or y < baixo[d.nome][0]:
				baixo[d.nome] = [y, float(k) / N]
	for i in sk.get_bone_count():
		sk.set_bone_pose(i, guarda[i])
	for n in baixo:
		meio_b[n] = baixo[n][1]
	# André 2026-12-05 ("o contato da B parece mais real, as patas chegando ao chão com atraso uma da outra"): na B as
	# duas de cada par pisam quase juntas (3% do ciclo). No galope de verdade uma pousa e a outra vem logo depois:
	# mantém o meio de cada par e a ordem da B, e abre o atraso para ATRASO do ciclo entre as duas.
	for par in [["TE", "TD"], ["FE", "FD"]]:
		if not (meio_b.has(par[0]) and meio_b.has(par[1])):
			continue
		var pa: float = meio_b[par[0]]
		var pb: float = meio_b[par[1]]
		var dif := wrapf(pb - pa, -0.5, 0.5) # + = a segunda (b) pisa depois
		var meio := pa + dif * 0.5
		var lado := 1.0 if dif >= 0.0 else -1.0
		meio_b[par[0]] = fposmod(meio - lado * ATRASO * 0.5, 1.0)
		meio_b[par[1]] = fposmod(meio + lado * ATRASO * 0.5, 1.0)
	print("lobo_patas: meio do apoio na corrida B ", meio_b, " corpo deslocado ", centro_b)

func _corpo_b() -> bool:
	return ligado and not meio_b.is_empty() and lobo.anim.current_animation == CORRIDA_B

# em que ponto da B entrar, para as patas continuarem de onde estão (a traseira esquerda pousa na fase 0 daqui)
func posicao_b() -> float:
	var duty: float = _ritmo(vel)[1]
	return fposmod(fase + float(meio_b.get("TE", 0.0)) - duty * 0.5, 1.0)

# pesos das marchas pela velocidade (m/s)
func _pesos(v: float) -> Dictionary:
	var g := smoothstep(4.6, 5.6, v)
	var t := smoothstep(1.5, 2.2, v) * (1.0 - g)
	return {"passo": 1.0 - t - g, "trote": t, "galope": g}

func _process(dt: float) -> void:
	if lobo == null:
		return
	_m = move_toward(_m, 1.0 if (ligado and vel > 0.05) else 0.0, dt * 3.0)
	if _corpo_b():
		return # a fase vem da própria animação B
	fase = fposmod(fase + _ritmo(vel if ligado else 0.0)[0] * dt, 1.0)

# [passadas por segundo, fração do ciclo com a pata no chão]. Lobo real: passo ~1/s, trote ~2/s, galope ~3/s. As
# pernas deste lobo são curtas para o corpo (a da frente fica quase esticada em pé): o caminho no chão não pode passar
# do que a perna alcança, senão a pata escorrega. Passou disso, o ritmo sobe em vez da passada crescer.
func _ritmo(v: float) -> Array:
	var pw := _pesos(v)
	var f: float = pw.passo * (0.75 + 0.25 * v) + pw.trote * (1.45 + 0.12 * v) + pw.galope * (1.7 + 0.06 * v)
	# André 2026-12-05 ("passadas mais longas e um pouco mais lentas", como o B): galope com pata pouco tempo no chão
	# e voo longo; a 9 m/s ~2,2 passadas/s e ~4 m por passada
	var duty: float = pw.passo * 0.6 + pw.trote * 0.44 + pw.galope * lerpf(0.24, 0.15, clampf((v - 5.5) / 3.5, 0.0, 1.0))
	var alcance: float = pw.passo * 0.15 + pw.trote * 0.2 + pw.galope * 0.26 # unidades, perna da frente já agachada
	return [max(0.3, f, v * upm * duty / alcance), duty]

# quanto o corpo abaixa (unidades): andando de verdade o lobo dobra as pernas, e só assim a da frente alcança
func _agacha(pw: Dictionary) -> float:
	return pw.passo * 0.012 + pw.trote * 0.024 + pw.galope * 0.042

func _process_modification() -> void:
	if lobo == null or _m <= 0.001:
		return
	var sk := get_skeleton()
	var v := vel if ligado else 0.0
	var pw := _pesos(v)
	var rt := _ritmo(v)
	var f: float = rt[0]
	var duty_t: float = rt[1]
	var corpo_b := _corpo_b()
	var len_b := 1.0
	if corpo_b:
		# ritmo e fase da B; a pata fica no chão só o que a perna alcança dessa passada longa
		len_b = lobo.anim.get_animation(CORRIDA_B).length
		f = lobo.anim.speed_scale / len_b
		duty_t = clampf(0.27 / max(0.01, v * upm / f), 0.1, 0.3)
	var forca: float = (pw.passo * 0.55 + pw.trote * 0.8 + pw.galope * 1.0) * _m
	var passada := v * upm / f # unidades por ciclo
	var g: float = pw.galope
	var t: float = pw.trote
	var ph := fase
	if corpo_b:
		ph = lobo.anim.current_animation_position / len_b
		pw = {"passo": 0.0, "trote": 0.0, "galope": 1.0}
		forca = _m
		g = 1.0
		t = 0.0

	if not corpo_b:
		# ---- corpo: sobe e desce, inclina, coluna dobra ----
		# galope: corpo mais baixo no meio do apoio de cada par (0,15 trás, 0,65 frente), mais alto nos voos
		var sobe: float = g * 0.022 * -cos(TAU * 2.0 * (ph - 0.15)) + t * 0.006 * -cos(TAU * 2.0 * (ph - 0.11)) \
			+ pw.passo * 0.003 * -cos(TAU * 2.0 * (ph - 0.15))
		sobe = sobe * _m - _agacha(pw) * _m
		# nariz para cima com as de trás empurrando, para baixo com as da frente pousando
		var incl: float = deg_to_rad(6.0) * g * sin(TAU * (ph + 0.05)) + deg_to_rad(1.5) * t * sin(TAU * 2.0 * ph)
		incl *= _m
		# coluna: encolhe (curva para cima) com as de trás chegando na frente (~0,95), estica no voo (~0,45)
		var dobra: float = deg_to_rad(10.0) * g * cos(TAU * (ph - 0.95)) * _m
		_girar(sk, i_root, lado, incl + dobra * 1.2, true)
		for i in i_coluna:
			_girar(sk, i, lado, -dobra)
		# cabeça firme: desfaz a inclinação e metade da dobra; um pouco mais esticada correndo
		_girar(sk, i_pescoco, lado, -(incl + dobra * 1.2 - dobra * 3.0) * 0.7 - deg_to_rad(8.0) * g * _m)
		var pr := sk.get_bone_pose_position(i_root)
		sk.set_bone_pose_position(i_root, pr + up * sobe)

	# ---- patas ----
	var alvos := []
	for d in pernas:
		var off := 0.0
		for m in pw:
			off += float(pw[m]) * float(MARCHAS[m][d.nome])
		if corpo_b:
			off = float(meio_b[d.nome]) - duty_t * 0.5
		var duty: float = duty_t
		var p := fposmod(ph - off, 1.0)
		var meia: float = passada * duty * 0.5 # metade do caminho no chão
		# onde a pata pisa em relação ao descanso: no galope as de trás pousam embaixo da barriga
		var centro: float = (0.05 * g + 0.015 * t) if d.tras else (0.015 * g)

		var pe0: Vector3 = d.pe0
		var no_chao: Vector3 = pe0 + (centro_b[d.nome] as Vector3 if corpo_b else Vector3.ZERO)
		var dobra_max: float = deg_to_rad(80.0 if d.tras else 115.0)
		var apoio_max: float = deg_to_rad(40.0 if d.tras else 32.0)
		var junta: Vector3
		var th: float
		if p < duty:
			var s := p / duty
			var x: float = centro + meia - 2.0 * meia * s
			var ponta: Vector3 = no_chao + fw * x
			th = d.th0 + apoio_max * s * forca
			junta = ponta - _dir(th) * d.lc
		else:
			var s := (p - duty) / (1.0 - duty)
			# junta no fim do apoio (levanta) e no começo (pousa)
			var th_a: float = d.th0 + apoio_max * forca
			var th_b: float = d.th0
			var j_a: Vector3 = no_chao + fw * (centro - meia) - _dir(th_a) * d.lc
			var j_b: Vector3 = no_chao + fw * (centro + meia) - _dir(th_b) * d.lc
			# frente/trás: curva suave que sai ainda indo um pouco para trás e pousa já freando
			var xa: float = (j_a - no_chao).dot(fw)
			var xb: float = (j_b - no_chao).dot(fw)
			var vt: float = -2.0 * meia * (1.0 - duty) / duty # velocidade da pata no apoio, em "s" do ar
			var x: float = _hermite(xa, xb, vt * 0.35, vt * 0.2, s)
			# no galope a perna estica no voo: a de trás chuta para trás logo que sai, a da frente se lança à frente e
			# recolhe um pouco antes de pousar (é o "voo esticado" do lobo de verdade)
			if d.tras:
				x -= 0.09 * g * _m * sin(PI * clampf(s / 0.45, 0.0, 1.0))
			else:
				x += 0.1 * g * _m * sin(PI * clampf((s - 0.45) / 0.55, 0.0, 1.0))
			var ya: float = (j_a - no_chao).dot(up)
			var yb: float = (j_b - no_chao).dot(up)
			var levanta: float = (0.05 if d.tras else 0.065) * forca + 0.012 * _m
			var y: float = lerpf(ya, yb, smoothstep(0.0, 1.0, s)) + levanta * pow(sin(PI * min(1.0, s * 1.15)), 0.9)
			junta = no_chao + fw * x + up * y
			# pulso/jarrete: dobra a pata para trás logo que sai do chão e estica antes de pousar
			var dobra_ar: float
			if s < 0.35:
				dobra_ar = lerpf(apoio_max * forca, dobra_max * forca, smoothstep(0.0, 1.0, s / 0.35))
			elif s < 0.85:
				dobra_ar = lerpf(dobra_max * forca, deg_to_rad(-12.0) * forca, smoothstep(0.0, 1.0, (s - 0.35) / 0.5))
			else:
				dobra_ar = lerpf(deg_to_rad(-12.0) * forca, 0.0, smoothstep(0.0, 1.0, (s - 0.85) / 0.15))
			th = d.th0 + dobra_ar
		var xr: float = clampf((junta - no_chao).dot(fw) / max(0.05, meia + 0.02), -1.0, 1.0)
		# para o corpo descer: a pata no chão pesa 1; a que vai pousar pesa aos poucos (último quarto do ar, mirando onde
		# vai pisar) e a que saiu solta aos poucos. Assim o corpo desce antes e sobe depois, sem tranco no pouso.
		var peso := 1.0
		var ref := junta
		if p >= duty:
			var sa := (p - duty) / (1.0 - duty)
			var th_pousa: float = d.th0
			var th_sai: float = d.th0 + deg_to_rad(40.0 if d.tras else 32.0) * forca
			if sa > 0.7:
				peso = smoothstep(0.7, 1.0, sa)
				ref = no_chao + fw * (centro + meia) - _dir(th_pousa) * d.lc
			elif sa < 0.25:
				peso = 1.0 - smoothstep(0.0, 0.25, sa)
				ref = no_chao + fw * (centro - meia) - _dir(th_sai) * d.lc
			else:
				peso = 0.0
		alvos.append([d, junta, th, p < duty, xr, peso, ref])
	# A B solta o corpo lá no alto (as patas dela nem chegam no chão). Mantém o salto dela, mas quando uma pata
	# precisa pisar e a perna não alcança, o corpo desce só o que falta (como quem dobra a perna para apoiar).
	if corpo_b:
		var desce := 0.0
		for al in alvos:
			if al[5] <= 0.0:
				continue # no ar a perna pode esticar à vontade
			var d: Dictionary = al[0]
			var A := sk.get_bone_global_pose(d.a).origin
			var j: Vector3 = al[6]
			var R: float = (float(d.la) + float(d.lb)) * 0.97
			var h := (A - j).dot(up)
			var r := ((A - j) - up * h).length()
			var hq := sqrt(max(0.0, R * R - r * r))
			desce = max(desce, (h - hq) * float(al[5]))
		# mola macia: o corpo afunda e volta como amortecedor, nunca de um quadro para o outro
		var dt := get_process_delta_time()
		var k := 1.0 - exp(-dt * 14.0)
		_desce_v = lerpf(_desce_v, (max(desce, 0.0) - _desce) * 14.0, k)
		_desce = max(0.0, _desce + _desce_v * dt)
		var pr := sk.get_bone_pose_position(i_root)
		sk.set_bone_pose_position(i_root, pr - up * _desce * _m)
	# a sela e a cabeça de verdade (o resultado do modificador não fica no esqueleto): quem monta segue o lombo
	lombo_mundo = sk.global_transform * sk.get_bone_global_pose(i_coluna[1]).origin
	nuca_mundo = sk.global_transform * sk.get_bone_global_pose(i_cabeca).origin
	for al in alvos:
		var d: Dictionary = al[0]
		# escápula: vai para a frente com a pata (mexe o ombro inteiro)
		if d.esc >= 0:
			_girar(sk, d.esc, lado, deg_to_rad(9.0) * float(al[4]) * _m)
		_ik(sk, d, al[1], al[2])
		pontas[d.nome] = sk.global_transform * sk.get_bone_global_pose(d.ponta).origin
		no_apoio[d.nome] = al[3]

func _dir(th: float) -> Vector3: # direção da canela/mão (de cima para a pata); + = pata atrás
	return -up * cos(th) - fw * sin(th)

func _hermite(a: float, b: float, ma: float, mb: float, s: float) -> float:
	var s2 := s * s
	var s3 := s2 * s
	return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * ma + (-2 * s3 + 3 * s2) * b + (s3 - s2) * mb

func _rot_global(sk: Skeleton3D, i: int) -> Quaternion:
	return sk.get_bone_global_pose(i).basis.get_rotation_quaternion()

# gira o osso em volta de um eixo do esqueleto; com pivo_quadril o Root gira em volta do quadril, não do chão
func _girar(sk: Skeleton3D, i: int, eixo: Vector3, ang: float, pivo_quadril := false) -> void:
	if i < 0 or absf(ang) < 0.00001:
		return
	var r := Quaternion(eixo, ang)
	var pai := sk.get_bone_parent(i)
	var gp := _rot_global(sk, pai) if pai >= 0 else Quaternion()
	var l := sk.get_bone_pose_rotation(i)
	sk.set_bone_pose_rotation(i, (gp.inverse() * r * gp * l).normalized())
	if pivo_quadril and pai < 0:
		var pos := sk.get_bone_pose_position(i)
		sk.set_bone_pose_position(i, quadril + r * (pos - quadril))

# aponta o osso i para que o filho (origem local "filho") fique na direção "para" (espaço do esqueleto)
func _apontar(sk: Skeleton3D, i: int, filho: int, para: Vector3) -> void:
	var pai := sk.get_bone_parent(i)
	var gp := _rot_global(sk, pai) if pai >= 0 else Quaternion()
	var l := sk.get_bone_pose_rotation(i)
	var g := gp * l
	var agora := (g * sk.get_bone_pose_position(filho)).normalized()
	var alvo := para.normalized()
	if agora.dot(alvo) > 0.99999:
		return
	var delta := Quaternion(agora, alvo)
	sk.set_bone_pose_rotation(i, (gp.inverse() * delta * g).normalized())

func _ik(sk: Skeleton3D, d: Dictionary, junta: Vector3, th: float) -> void:
	var A := sk.get_bone_global_pose(d.a).origin
	var la: float = d.la
	var lb: float = d.lb
	var para := junta - A
	# IK macio: perto de esticar a perna toda o joelho travava de repente (ficava duro); aqui ele chega no esticado
	# devagar, como músculo, e a pata fica a um ou dois centímetros do alvo nesse instante
	var R := la + lb
	var macio := R * 0.92
	var dist := para.length()
	if dist > macio:
		dist = macio + (R * 0.998 - macio) * (1.0 - exp(-(dist - macio) / (R * 0.998 - macio)))
	dist = maxf(dist, absf(la - lb) + 0.002)
	var u := para.normalized()
	var polo: Vector3 = _rot_global(sk, d.pai) * d.polo_l
	var w := (polo - u * polo.dot(u)).normalized()
	var ca := clampf((la * la + dist * dist - lb * lb) / (2.0 * la * dist), -1.0, 1.0)
	var K := A + la * (u * ca + w * sqrt(1.0 - ca * ca))
	_apontar(sk, d.a, d.b, K - A)
	var B := sk.get_bone_global_pose(d.b).origin
	_apontar(sk, d.b, d.c, (A + u * dist) - B)
	_apontar(sk, d.c, d.ponta, _dir(th))
	var e := sk.get_bone_global_pose(d.ponta).origin.distance_to(junta + _dir(th) * float(d.lc)) / upm
	erro = max(erro, e)
