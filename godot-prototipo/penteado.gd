# Penteado (André 2026-11-07): o cabelo de outro modelo VRoid do jogo na cabeça do herói, escolhido no criador.
# O cabelo do outro modelo vem preso na cabeça dele (os "baked" não têm ossos de mola). Encaixe (2026-11-08, André: "deformou
# os cabelos todos"): o cabelo inteiro vai da cabeça do doador para a do herói por uma só escala por eixo (largura, altura e
# profundidade do crânio de um e de outro), então o penteado mantém a forma original. Depois, só o que ficou por dentro do
# couro cabeludo do herói é empurrado para fora, e esse empurrão some aos poucos longe da cabeça (nada de volume a mais).
# Quem chama: Aparencia.aplicar ("penteado").
extends RefCounted
const Malhas = preload("res://malhas.gd") # ler malha sem esperar o desenho (malhas.gd arrays)

const GRADE_T := 18 # faixas de altura do mapa de raios (de cima para baixo)
const GRADE_F := 36 # faixas em volta da cabeça
const FOLGA := 0.003 # cabelo pelo menos 3 mm acima do couro cabeludo do herói
const EMPURRAO := 0.006 # no máximo 6 mm para fora: o penteado não ganha volume (antes chegava a 40%)

static var _cenas := {} # id do modelo -> PackedScene
static var _feitos := {} # "doador|malha do rosto do alvo" -> [[ArrayMesh, Material], ...]
static var _materiais := {} # material do doador -> material pintado como o resto do personagem (main.pintar)
# Travada de quase 1 s quando a Cecília (ou um aventureiro de penteado) entrava na visão (André 2026-11-13, "travadas
# são inaceitáveis"): carregar o modelo doador era 540 ms no PC (victoria) e montar o cabelo mais ~90 ms, no quadro.
# Agora o modelo doador pode carregar numa linha de fundo (pedir/pronto, só olhando o andamento: no Godot 4.7 o jogo
# trava se a linha principal espera um carregamento de fundo, #423) e o aquecer.gd monta os penteados atrás da capa.
static var _pedidos := {} # doador -> carregamento de fundo pedido

# cabelos/ = cabelo + rosto tirados de um VRM do VRoid Studio (ferramentas/aparencia/rosto-vroid.py --cabelo,
# André 2026-12-15: mais cabelos de rapaz); senão o modelo inteiro de modelos/
static func _arquivo(doador: String) -> String:
	var so := "res://cabelos/%s.glb" % doador
	return so if ResourceLoader.exists(so) else "res://modelos/%s.glb" % doador

# pede o modelo doador numa linha de fundo (não espera)
static func pedir(doador: String) -> void:
	if doador == "" or _cenas.has(doador) or _pedidos.has(doador) or not ResourceLoader.exists(_arquivo(doador)):
		return
	if ResourceLoader.load_threaded_request(_arquivo(doador)) == OK:
		_pedidos[doador] = true

# o modelo doador já está na memória? (só olha o andamento do carregamento de fundo, nunca espera)
static func pronto(doador: String) -> bool:
	if _cenas.has(doador):
		return true
	if not _pedidos.has(doador):
		return false
	var st := ResourceLoader.load_threaded_get_status(_arquivo(doador))
	if st == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
		return false
	_pedidos.erase(doador)
	if st == ResourceLoader.THREAD_LOAD_LOADED:
		var c = ResourceLoader.load_threaded_get(_arquivo(doador))
		if c is PackedScene:
			_cenas[doador] = c
			return true
	return false # falhou: o caminho de sempre (load) carrega quando precisar

# penteado deste corpo já montado (não precisa carregar nem calcular nada)
static func montado(no: Node3D, doador: String) -> bool:
	var rosto := _rosto(no)
	return rosto != null and _feitos.has("%s|%d" % [doador, rosto.mesh.get_instance_id()])

static func _cena(doador: String, esperar: bool) -> PackedScene:
	if pronto(doador):
		return _cenas[doador]
	if not esperar:
		pedir(doador)
		return null
	if _pedidos.has(doador):
		# carregando no fundo e quem chamou precisa agora (o herói, o criador): uma cópia separada, sem esperar a linha
		# de fundo (no 4.7 esperar o carregamento de fundo pode travar o jogo, #423)
		return ResourceLoader.load(_arquivo(doador), "", ResourceLoader.CACHE_MODE_IGNORE_DEEP) as PackedScene
	_cenas[doador] = load(_arquivo(doador))
	return _cenas[doador]

# id = modelo doador ("" ou null = o cabelo do próprio corpo)
# esperar = false (corpos dos outros, online.gd): se o modelo doador ainda não chegou, pede no fundo e fica o cabelo do
# próprio corpo por enquanto; o corpo ganha a meta "penteado_espera" e quem chamou aplica de novo quando pronto()
static func aplicar(no: Node3D, id) -> void:
	_aplicar(no, id, true)

static func aplicar_sem_esperar(no: Node3D, id) -> void:
	_aplicar(no, id, false)

static func _aplicar(no: Node3D, id, esperar: bool) -> void:
	var esq := _esqueleto(no)
	if esq == null:
		return
	touca(no, esq)
	var doador := str(id) if id != null else ""
	if doador == "" or not ResourceLoader.exists(_arquivo(doador)):
		doador = ""
	if str(esq.get_meta("penteado", "")) == doador:
		return
	if no.has_meta("penteado_espera"):
		no.remove_meta("penteado_espera")
	if doador != "" and not esperar and not montado(no, doador) and not pronto(doador):
		pedir(doador)
		no.set_meta("penteado_espera", doador)
		return
	for filho in esq.get_children():
		if str(filho.name).begins_with("Penteado"):
			esq.remove_child(filho)
			filho.queue_free()
	for mi in _cabelos_proprios(no):
		mi.visible = doador == ""
	esq.set_meta("penteado", doador)
	if doador == "":
		return
	var rosto := _rosto(no)
	if rosto == null:
		return
	var chave := "%s|%d" % [doador, rosto.mesh.get_instance_id()]
	if not _feitos.has(chave):
		var feito = _montar(doador, esq, rosto, esperar)
		if feito == null: # não deu para carregar o doador agora
			for mi in _cabelos_proprios(no):
				mi.visible = true
			esq.set_meta("penteado", "")
			no.set_meta("penteado_espera", doador)
			return
		_feitos[chave] = feito
	if _feitos[chave].is_empty(): # outro sexo ou modelo sem cabelo: fica o cabelo do próprio corpo
		for mi in _cabelos_proprios(no):
			mi.visible = true
		return
	var cabeca := esq.find_bone("J_Bip_C_Head")
	var skin := Skin.new()
	skin.add_named_bind("J_Bip_C_Head", esq.get_bone_global_rest(cabeca).affine_inverse())
	var juntas: Array = (_feitos[chave][0][0] as ArrayMesh).get_meta("juntas", [])
	# rapaz (sem osso de busto): cabelo FIXO, sem molas (André 2026-12-16: com as molas a nuca abria e aparecia a careca;
	# "cabelo masculino é curto, deixa fixo"). O esqueleto do penteado fica, parado no descanso = o cabelo montado
	var molas := esq.find_bone("J_Sec_L_Bust1") >= 0
	var esq_p := _esqueleto_molas(esq, cabeca, juntas, molas) if not juntas.is_empty() else null
	var skin_p: Skin = esq_p.get_meta("pele") if esq_p else null
	var k := 0
	for par in _feitos[chave]:
		var mi := MeshInstance3D.new()
		mi.name = "Penteado%d" % k
		mi.mesh = par[0]
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		if esq_p and mi.mesh.has_meta("juntas"):
			mi.skin = skin_p
			esq_p.add_child(mi)
			mi.skeleton = mi.get_path_to(esq_p)
		else:
			mi.skin = skin
			esq.add_child(mi)
			mi.skeleton = mi.get_path_to(esq)
		k += 1

# Touca (André 2026-12-16: "aparece a careca atrás" nos cabelos de rapaz). O corpo do rapaz (cabelo_m) não tem a
# base de cabelo que a Ruiva tem (HairBack): entre as mechas aparecia a pele da nuca. A parte de trás e de cima da
# cabeça (a malha de pele toda acima do osso Head) ganha uma cópia 1,5 mm por fora, na cor do cabelo
# (Aparencia.aplicar pinta com a cor escolhida). Só no corpo sem osso de busto; feita uma vez por corpo.
const TOUCA := "ToucaCabelo"
const TOUCA_COR := Color(0.2, 0.13, 0.09)
const TOUCA_FOLGA := 0.0015
static var _toucas := {} # id da malha de pele -> ArrayMesh da touca
static func touca(no: Node3D, esq: Skeleton3D) -> void:
	if esq.find_bone("J_Sec_L_Bust1") >= 0 or no.find_child(TOUCA, true, false) != null:
		return
	var cab := esq.find_bone("J_Bip_C_Head")
	if cab < 0:
		return
	var vira := _vira(esq)
	var y_cab: float = _F(esq.get_bone_global_rest(cab).origin, vira).y
	for mi in no.find_children("*", "MeshInstance3D", true, false):
		if not (mi.mesh is ArrayMesh) or mi.mesh.get_surface_count() == 0 or not "Body" in mi.mesh.surface_get_name(0) or not "SKIN" in mi.mesh.surface_get_name(0):
			continue
		if not _toucas.has(mi.mesh.get_instance_id()):
			var P := _descanso(mi, esq, 0, vira)
			var cabeca := P.size() > 0
			for p in P:
				if p.y < y_cab:
					cabeca = false
					break
			var am: ArrayMesh = null
			if cabeca: # o pedaço de pele só da cabeça (atrás e em cima; o rosto é outra malha)
				var a: Array = Malhas.arrays(mi.mesh, 0)
				var V: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
				var N: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
				for i in V.size():
					V[i] += N[i] * TOUCA_FOLGA
				var arr := []
				arr.resize(Mesh.ARRAY_MAX)
				for k in [Mesh.ARRAY_NORMAL, Mesh.ARRAY_BONES, Mesh.ARRAY_WEIGHTS, Mesh.ARRAY_INDEX]:
					arr[k] = a[k]
				arr[Mesh.ARRAY_VERTEX] = V
				am = ArrayMesh.new()
				am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
				am.surface_set_name(0, "Touca")
			_toucas[mi.mesh.get_instance_id()] = am
		var t: ArrayMesh = _toucas[mi.mesh.get_instance_id()]
		if t == null:
			continue
		var m := MeshInstance3D.new()
		m.name = TOUCA
		m.mesh = t
		m.skin = mi.skin
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var mat := StandardMaterial3D.new()
		mat.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		mat.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		mat.albedo_color = TOUCA_COR
		m.material_override = mat
		mi.get_parent().add_child(m)
		m.transform = mi.transform
		m.skeleton = m.get_path_to(mi.get_node(mi.skeleton)) if not mi.skeleton.is_empty() else NodePath()
		return

# cor da touca = a do cabelo (escurecida um pouco, é a raiz) ou a padrão
static func pintar_touca(no: Node3D, cor) -> void:
	var t := no.find_child(TOUCA, true, false) as MeshInstance3D
	if t and t.material_override is StandardMaterial3D:
		(t.material_override as StandardMaterial3D).albedo_color = (cor as Color).darkened(0.35) if cor is Color else TOUCA_COR

static func _e_junta(nome: String) -> bool:
	return nome.begins_with("HairJoint") or nome.begins_with("J_Sec_Hair")

# esqueleto só do penteado, preso na cabeça (BoneAttachment3D): osso 0 = a cabeça, depois as juntas do doador, com
# molas (SpringBoneSimulator3D) como as do cabelo do próprio corpo (main.molas). No espaço do esqueleto do herói em
# descanso, então a malha montada (V2) serve sem mudar nada.
const MOLA_RIGIDEZ := 1.6 # mais firme que main.molas (1,0): mecha comprida não abre em leque
const MOLA_FREIO := 0.6
const MOLA_GRAVIDADE := 0.5 # um pouco de peso: o cabelo comprido cai de volta nas costas
const MOLA_RAIO := 0.02
const MOLA_RIGIDEZ_CURTA := 4.0
const MOLA_FREIO_CURTA := 0.85
const CURTA := 0.08 # m de mecha
const LONGA := 0.3
static func _esqueleto_molas(esq: Skeleton3D, cabeca: int, juntas: Array, molas := true) -> Skeleton3D:
	var preso := BoneAttachment3D.new()
	preso.name = "PenteadoMolas"
	esq.add_child(preso)
	preso.bone_name = "J_Bip_C_Head"
	var rest_cab := esq.get_bone_global_rest(cabeca)
	var ep := Skeleton3D.new()
	ep.name = "PenteadoEsq"
	ep.transform = rest_cab.affine_inverse()
	preso.add_child(ep)
	var globais := [rest_cab]
	ep.add_bone("Cabeca")
	ep.set_bone_rest(0, rest_cab)
	for j in juntas:
		var g := Transform3D(rest_cab.basis, j[2])
		var i := ep.add_bone(str(j[0]))
		ep.set_bone_parent(i, int(j[1]))
		ep.set_bone_rest(i, (globais[int(j[1])] as Transform3D).affine_inverse() * g)
		globais.append(g)
	ep.reset_bone_poses()
	var pele := Skin.new()
	for i in globais.size():
		pele.add_bind(i, (globais[i] as Transform3D).affine_inverse())
	ep.set_meta("pele", pele)
	# uma mola por mecha: da junta presa na cabeça (ou que sai de um galho) até a ponta, pelo primeiro filho
	var inicios := []
	for i in range(1, ep.get_bone_count()):
		var pai := ep.get_bone_parent(i)
		if pai == 0 or (pai > 0 and ep.get_bone_children(pai)[0] != i):
			inicios.append(i)
	var cadeias := []
	for i in inicios:
		var fim: int = i
		while not ep.get_bone_children(fim).is_empty():
			fim = ep.get_bone_children(fim)[0]
		if fim != i:
			var comp := 0.0
			var o := fim
			while o != i:
				comp += ep.get_bone_rest(o).origin.length()
				o = ep.get_bone_parent(o)
			cadeias.append([i, fim, comp])
	if cadeias.is_empty() or not molas:
		return ep
	var sim := SpringBoneSimulator3D.new()
	sim.name = "MolasPenteado"
	ep.add_child(sim)
	var cab_col := SpringBoneCollisionSphere3D.new() # o cabelo não entra na cabeça
	cab_col.bone = 0
	cab_col.radius = 0.085
	cab_col.position_offset = Vector3(0, 0.07, 0.0)
	sim.add_child(cab_col)
	var costas := SpringBoneCollisionCapsule3D.new() # nem nas costas (pescoço até o meio das costas, preso na cabeça)
	costas.bone = 0
	costas.radius = 0.1
	costas.height = 0.5
	costas.position_offset = Vector3(0, -0.28, -0.02)
	sim.add_child(costas)
	sim.setting_count = cadeias.size()
	for k in cadeias.size():
		sim.set_root_bone(k, cadeias[k][0])
		sim.set_end_bone(k, cadeias[k][1])
		# mecha curta (franja, nuca, cabelo de rapaz) quase firme; só a comprida voa
		var longa := clampf((float(cadeias[k][2]) - CURTA) / (LONGA - CURTA), 0.0, 1.0)
		sim.set_stiffness(k, lerpf(MOLA_RIGIDEZ_CURTA, MOLA_RIGIDEZ, longa))
		sim.set_drag(k, lerpf(MOLA_FREIO_CURTA, MOLA_FREIO, longa))
		sim.set_gravity(k, MOLA_GRAVIDADE * longa)
		sim.set_radius(k, MOLA_RAIO)
		sim.set_enable_all_child_collisions(k, true)
	return ep

# malhas de cabelo do próprio corpo (escondidas enquanto houver penteado de outro modelo)
static func _cabelos_proprios(no: Node3D) -> Array:
	var r := []
	for mi in no.find_children("*", "MeshInstance3D", true, false):
		# só malha importada tem nome de superfície (a placa/sombra dos outros jogadores é QuadMesh: o Dario, 2026-11-11)
		if str(mi.name).begins_with("Penteado") or str(mi.name).begins_with("Armadura") or not (mi.mesh is ArrayMesh):
			continue
		var todos: bool = mi.mesh.get_surface_count() > 0
		for s in mi.mesh.get_surface_count():
			if not "HAIR" in mi.mesh.surface_get_name(s):
				todos = false
		if todos:
			r.append(mi)
	return r

static func _esqueleto(no: Node) -> Skeleton3D:
	var l := no.find_children("*", "Skeleton3D", true, false)
	return l[0] if l.size() > 0 else null

static func _rosto(no: Node) -> MeshInstance3D:
	for mi in no.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh != null and mi.mesh.get_surface_count() > 0 and "Face_00_SKIN" in mi.mesh.surface_get_name(0):
			return mi
	return null

static func _vira(esq: Skeleton3D) -> bool: # como armadura.gd (_orientar): o dedo do pé atrás do pé = virado
	var pe := esq.find_bone("J_Bip_L_Foot")
	var dedo := esq.find_bone("J_Bip_L_ToeBase")
	return pe >= 0 and dedo >= 0 and esq.get_bone_global_rest(dedo).origin.z < esq.get_bone_global_rest(pe).origin.z

static func _F(p: Vector3, vira: bool) -> Vector3:
	return Vector3(-p.x, p.y, -p.z) if vira else p

# posição de cada vértice na pose de descanso, no espaço do esqueleto, já virada para a frente (+z)
static func _descanso(mi: MeshInstance3D, esq: Skeleton3D, sfc: int, vira: bool, pose := false) -> PackedVector3Array:
	var a: Array = Malhas.arrays(mi.mesh, sfc)
	var V: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	var out := PackedVector3Array()
	out.resize(V.size())
	if mi.skin == null or a[Mesh.ARRAY_BONES] == null:
		var t := esq.global_transform.affine_inverse() * mi.global_transform if mi.is_inside_tree() else Transform3D.IDENTITY
		for i in V.size():
			out[i] = _F(t * V[i], vira)
		return out
	var B: PackedInt32Array = a[Mesh.ARRAY_BONES]
	var W: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
	var k := B.size() / maxi(V.size(), 1)
	var mats := []
	for j in mi.skin.get_bind_count():
		var n := mi.skin.get_bind_name(j)
		var b := esq.find_bone(n) if n != "" else mi.skin.get_bind_bone(j)
		var g := (esq.get_bone_global_pose(b) if pose else esq.get_bone_global_rest(b)) if b >= 0 else Transform3D.IDENTITY
		mats.append(g * mi.skin.get_bind_pose(j) if b >= 0 else Transform3D.IDENTITY)
	for i in V.size():
		var p := Vector3.ZERO
		var s := 0.0
		for j in k:
			var w := W[i * k + j]
			if w > 0.0:
				p += (mats[B[i * k + j]] as Transform3D) * V[i] * w
				s += w
		out[i] = _F(p / maxf(s, 1e-6), vira)
	return out

# centro da cabeça e raio do couro cabeludo por direção (pele do rosto e da cabeça, acima do osso Head)
static func _mapa(rosto: MeshInstance3D, esq: Skeleton3D, vira: bool, pose := false) -> Array:
	var P := _descanso(rosto, esq, 0, vira, pose)
	var cab := esq.find_bone("J_Bip_C_Head")
	var y_cab := _F((esq.get_bone_global_pose(cab) if pose else esq.get_bone_global_rest(cab)).origin, vira).y
	var cx := AABB()
	var primeiro := true
	for p in P:
		if p.y < y_cab:
			continue
		if primeiro:
			cx = AABB(p, Vector3.ZERO)
			primeiro = false
		else:
			cx = cx.expand(p)
	var c := cx.get_center()
	var R := PackedFloat32Array()
	R.resize(GRADE_T * GRADE_F)
	for p in P:
		var d := p - c
		var ij := _celula(d)
		R[ij] = maxf(R[ij], d.length())
	var real := PackedFloat32Array()
	real.resize(R.size())
	for i in R.size():
		real[i] = 1.0 if R[i] > 0.0 else 0.0
	# células vazias (embaixo do queixo, nuca): média das vizinhas, várias passadas; o que sobrar vira a média geral
	for passada in 8:
		var R2 := PackedFloat32Array(R)
		for t in GRADE_T:
			for f in GRADE_F:
				if R[t * GRADE_F + f] > 0.0:
					continue
				var s := 0.0
				var n := 0
				for v in [[t - 1, f], [t + 1, f], [t, f - 1], [t, f + 1]]:
					if v[0] < 0 or v[0] >= GRADE_T:
						continue
					var r := R[v[0] * GRADE_F + posmod(v[1], GRADE_F)]
					if r > 0.0:
						s += r
						n += 1
				if n > 0:
					R2[t * GRADE_F + f] = s / n
		R = R2
	var media := 0.0
	var nm := 0
	for r in R:
		if r > 0.0:
			media += r
			nm += 1
	media /= maxf(nm, 1)
	for i in R.size():
		if R[i] <= 0.0:
			R[i] = media
	return [c, R, cx, real]

static func _celula(d: Vector3) -> int:
	var l := maxf(d.length(), 1e-6)
	var t := clampi(int(acos(clampf(d.y / l, -1.0, 1.0)) / PI * GRADE_T), 0, GRADE_T - 1)
	var f := posmod(int((atan2(d.x, d.z) + PI) / TAU * GRADE_F), GRADE_F)
	return t * GRADE_F + f

# raio do couro cabeludo na direção d, interpolado entre as células vizinhas
static func _raio(R: PackedFloat32Array, d: Vector3) -> float:
	var l := maxf(d.length(), 1e-6)
	var tt := acos(clampf(d.y / l, -1.0, 1.0)) / PI * GRADE_T - 0.5
	var ff := (atan2(d.x, d.z) + PI) / TAU * GRADE_F - 0.5
	var t0 := floori(tt)
	var f0 := floori(ff)
	var at := tt - t0
	var af := ff - f0
	# (entrada 2026-12-17: as 4 células sem função anônima, que custava uma chamada por célula; a mesma conta)
	var a0 := clampi(t0, 0, GRADE_T - 1) * GRADE_F
	var a1 := clampi(t0 + 1, 0, GRADE_T - 1) * GRADE_F
	var g0 := posmod(f0, GRADE_F)
	var g1 := posmod(f0 + 1, GRADE_F)
	return lerpf(lerpf(R[a0 + g0], R[a0 + g1], af), lerpf(R[a1 + g0], R[a1 + g1], af), at)

# pesos de cada vértice nos ossos do penteado (0 = cabeça): soma os pesos que caem no mesmo osso, fica com os 4
# maiores (o mais pesado primeiro; empate fica na ordem em que o osso apareceu, como a ordenação de lista pequena do
# Godot faz) e normaliza. Entrada (2026-12-17): era um dicionário e uma ordenação com função anônima por vértice
# (~1/4 do tempo de montar o cabelo trocado); agora listas pequenas reaproveitadas, a mesma conta na mesma ordem.
# B e W já vêm com o tamanho n * 4 (zerados).
static func _pesos(Bd, Wd, kd: int, bind_junta: Array, n: int, B: PackedInt32Array, W: PackedFloat32Array) -> void:
	var ks := PackedInt32Array() # ossos na ordem em que apareceram
	ks.resize(maxi(kd, 1))
	var vd: Array[float] = []
	vd.resize(maxi(kd, 1))
	for i in n:
		var m := 0
		for j in kd:
			var w: float = Wd[i * kd + j]
			if w > 0.0:
				var o: int = bind_junta[Bd[i * kd + j]]
				var achou := false
				for q in m:
					if ks[q] == o:
						vd[q] = vd[q] + w
						achou = true
						break
				if not achou:
					ks[m] = o
					vd[m] = 0.0 + w
					m += 1
		if m == 0:
			ks[0] = 0
			vd[0] = 1.0
			m = 1
		# ordenação por inserção (estável), maior primeiro: igual ao sort_custom em lista pequena
		for a in range(1, m):
			var kk := ks[a]
			var vv: float = vd[a]
			var b := a
			while b > 0 and vv > vd[b - 1]:
				ks[b] = ks[b - 1]
				vd[b] = vd[b - 1]
				b -= 1
			ks[b] = kk
			vd[b] = vv
		var tot := 0.0
		for j in mini(m, 4):
			tot += vd[j]
		for j in mini(m, 4):
			B[i * 4 + j] = ks[j]
			W[i * 4 + j] = vd[j] / tot

static func _montar(doador: String, esq_a: Skeleton3D, rosto_a: MeshInstance3D, esperar := true):
	var cena := _cena(doador, esperar)
	if cena == null:
		return null
	var no_d: Node3D = cena.instantiate()
	var esq_d := _esqueleto(no_d)
	var rosto_d := _rosto(no_d)
	var saida := []
	# cabelo de moça só na moça e de rapaz só no rapaz (osso de busto = corpo feminino); os de cabelos/ vêm do VRoid
	# Studio novo, que põe osso de busto também no rapaz: lá quem decide é a lista do criador (CRIADOR.penteados)
	var so_cabelo := _arquivo(doador).begins_with("res://cabelos/")
	if esq_d == null or rosto_d == null or (not so_cabelo and (esq_d.find_bone("J_Sec_L_Bust1") >= 0) != (esq_a.find_bone("J_Sec_L_Bust1") >= 0)):
		no_d.free()
		return saida
	var vd := _vira(esq_d)
	var va := _vira(esq_a)
	var ma := _mapa(rosto_a, esq_a, va)
	# já feito antes (outra sessão também): sai do disco (_do_disco)
	var nome := _nome_disco(doador, no_d, esq_d, ma, va, vd)
	var do_disco = _do_disco(nome, no_d)
	if do_disco != null:
		no_d.free()
		return do_disco
	var md := _mapa(rosto_d, esq_d, vd, true)
	# uma escala só para o penteado inteiro (altura do crânio), quase sempre perto de 1: a forma do doador fica igual
	var ed: Vector3 = (md[2] as AABB).size
	var ea: Vector3 = (ma[2] as AABB).size
	var esc := clampf(ea.y / maxf(ed.y, 0.01), 0.9, 1.1)
	var malhas := []
	var rmin := PackedFloat32Array() # camada de dentro do cabelo em cada direção
	rmin.resize(GRADE_T * GRADE_F)
	rmin.fill(1e9)
	for mi in _cabelos_proprios(no_d):
		for sfc in mi.mesh.get_surface_count():
			var P := _descanso(mi, esq_d, sfc, vd, true)
			for i in P.size():
				P[i] = (P[i] - md[0]) * esc
				var ij := _celula(P[i])
				rmin[ij] = minf(rmin[ij], P[i].length())
			malhas.append([mi, sfc, P])
	# quanto falta para a camada de dentro ficar fora do couro cabeludo do herói, só onde há crânio de verdade (não no
	# pescoço); depois alisado, para o empurrão não fazer degrau entre uma direção e outra
	var emp := PackedFloat32Array()
	emp.resize(GRADE_T * GRADE_F)
	for i in emp.size():
		if (ma[3] as PackedFloat32Array)[i] > 0.0 and rmin[i] < 1e8:
			emp[i] = clampf((ma[1] as PackedFloat32Array)[i] + FOLGA - rmin[i], 0.0, EMPURRAO)
	for passada in 3:
		var e2 := PackedFloat32Array(emp)
		for t in GRADE_T:
			for f in GRADE_F:
				var v := emp[t * GRADE_F + f]
				for n in [[t - 1, f], [t + 1, f], [t, f - 1], [t, f + 1]]:
					if n[0] >= 0 and n[0] < GRADE_T:
						v = maxf(v, emp[n[0] * GRADE_F + posmod(n[1], GRADE_F)] * 0.6)
				e2[t * GRADE_F + f] = v
		emp = e2
	# molas (André 2026-12-16, "os cabelos continuam duros"): os ossos de cabelo do doador (HairJoint/J_Sec_Hair) vão
	# junto, levados para a cabeça do herói pela mesma conta do cabelo; cada vértice fica com os pesos que tinha neles
	var juntas := [] # [nome, índice do pai (0 = cabeça), posição no esqueleto do herói]
	var junta_de := {} # nome do osso do doador -> índice em juntas + 1
	for b in esq_d.get_bone_count():
		var nb := esq_d.get_bone_name(b)
		if not _e_junta(nb):
			continue
		var q := (_F(esq_d.get_bone_global_pose(b).origin, vd) - (md[0] as Vector3)) * esc
		junta_de[nb] = juntas.size() + 1
		juntas.append([nb, 0, _F((ma[0] as Vector3) + q, va)])
	for j in juntas:
		var pb := esq_d.get_bone_parent(esq_d.find_bone(j[0]))
		while pb >= 0 and not junta_de.has(esq_d.get_bone_name(pb)):
			pb = esq_d.get_bone_parent(pb)
		j[1] = junta_de[esq_d.get_bone_name(pb)] if pb >= 0 else 0
	var prontas := []
	var guardar := [] # o que vai para o disco (_guardar)
	var topo: float = (ma[2] as AABB).end.y - (ma[0] as Vector3).y # alto do couro cabeludo, a partir do centro
	var maximo := 0.0 # mecha mais comprida (cabelo.gd: cor das pontas)
	for item in malhas:
		var mi: MeshInstance3D = item[0]
		var sfc: int = item[1]
		var P: PackedVector3Array = item[2]
		var a: Array = Malhas.arrays(mi.mesh, sfc)
		var N: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
		var V2 := PackedVector3Array()
		var N2 := PackedVector3Array()
		var L := PackedFloat32Array()
		V2.resize(P.size())
		N2.resize(P.size())
		L.resize(P.size())
		for i in P.size():
			var d: Vector3 = P[i]
			var r := d.length()
			if r > 1e-4:
				# a camada inteira sai junto (mechas de fora não achatam); some devagar longe do crânio
				var e := _raio(emp, d)
				var perto := 1.0 - smoothstep(0.03, 0.09, r - _raio(ma[1], d))
				d *= (r + e * perto) / r
			L[i] = maxf(topo - d.y, 0.0) # cabelo.gd: ponta = o que desce mais longe do alto da cabeça
			maximo = maxf(maximo, L[i])
			V2[i] = _F(ma[0] + d, va)
			N2[i] = _F(_F(N[i], vd), va) if N != null and N.size() == P.size() else Vector3.UP
		prontas.append([mi, sfc, a, V2, N2, L])
	for item in prontas:
		var mi: MeshInstance3D = item[0]
		var sfc: int = item[1]
		var a: Array = item[2]
		var V2: PackedVector3Array = item[3]
		var N2: PackedVector3Array = item[4]
		var P: PackedVector3Array = V2
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = V2
		arr[Mesh.ARRAY_NORMAL] = N2
		arr[Mesh.ARRAY_COLOR] = load("res://cabelo.gd").cores(item[5], maximo) # o quanto é ponta (cabelo.gd)
		arr[Mesh.ARRAY_TEX_UV] = a[Mesh.ARRAY_TEX_UV]
		arr[Mesh.ARRAY_INDEX] = a[Mesh.ARRAY_INDEX]
		var B := PackedInt32Array()
		var W := PackedFloat32Array()
		B.resize(P.size() * 4)
		W.resize(P.size() * 4)
		var Bd = a[Mesh.ARRAY_BONES]
		var Wd = a[Mesh.ARRAY_WEIGHTS]
		var kd: int = Bd.size() / maxi(P.size(), 1) if Bd != null and mi.skin != null else 0
		var bind_junta := [] # bind da pele do doador -> índice no esqueleto do penteado (0 = cabeça)
		if kd > 0:
			for j in mi.skin.get_bind_count():
				var n := String(mi.skin.get_bind_name(j))
				if n == "":
					n = esq_d.get_bone_name(mi.skin.get_bind_bone(j))
				bind_junta.append(junta_de.get(n, 0))
		_pesos(Bd, Wd, kd, bind_junta, P.size(), B, W)
		arr[Mesh.ARRAY_BONES] = B
		arr[Mesh.ARRAY_WEIGHTS] = W
		guardar.append([_cabelos_proprios(no_d).find(mi), sfc, V2, N2, arr[Mesh.ARRAY_COLOR], B, W])
		saida.append([_malha_pronta(mi, sfc, arr, maximo, juntas)])
	_guardar(nome, {"j": juntas, "x": maximo, "s": guardar})
	no_d.free()
	return saida

static func _malha_pronta(mi: MeshInstance3D, sfc: int, arr: Array, maximo: float, juntas: Array) -> ArrayMesh:
	var am := ArrayMesh.new()
	am.set_meta("pontas", true)
	am.set_meta("pontas_comp", maximo) # m do alto da cabeça até a ponta mais baixa: cabelo longo balança mais
	if not juntas.is_empty():
		am.set_meta("juntas", juntas) # com molas: cabelo.gd Balanco não mexe nesta (as molas mexem)
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	am.surface_set_name(0, mi.mesh.surface_get_name(sfc))
	am.surface_set_material(0, _material(mi.mesh.surface_get_material(sfc)))
	return am

# Travada do "Ver menu" do recruta (André 2026-12-25, Poco: ap:cabelo 280-370 ms na primeira vez de cada um). O cabelo
# encaixado depende só do doador e da cabeça de quem recebe (o mapa _mapa do rosto, mais o lado do esqueleto); cada rosto
# diferente (rosto, forma, nariz, boca) fazia a conta inteira de novo (PC: 64 ms). Agora o resultado fica em
# user://penteado_feito/ e da próxima vez (outra sessão também) só é lido. Mudou o _montar, o _pesos, o cabelo.gd cores
# ou a conta do _mapa? Suba DISCO_VERSAO (o disco velho deixa de valer). O que é do doador e não muda (UV, triângulos,
# material) vem do modelo dele; a impressão do doador (tamanho de cada malha) na chave pega o modelo trocado. Arquivo
# comprimido (zstd): ~0,4 MB por cabeça em vez de 1,1 MB.
const DISCO_VERSAO := 1
const PASTA_DISCO := "user://penteado_feito/"
static var _gravando: Array = []
static func _nome_disco(doador: String, no_d: Node3D, esq_d: Skeleton3D, ma: Array, va: bool, vd: bool) -> String:
	var marca := [DISCO_VERSAO, doador, esq_d.get_bone_count(), va, vd, ma]
	for mi in _cabelos_proprios(no_d):
		var m: Mesh = mi.mesh
		marca.append([str(mi.name), m.get_surface_count(), m.get_aabb()])
		for sfc in m.get_surface_count():
			marca.append([m.surface_get_array_len(sfc), m.surface_get_array_index_len(sfc)])
	return var_to_str(marca).md5_text()

static func _do_disco(nome: String, no_d: Node3D):
	var no_disco := PASTA_DISCO + nome + ".bin"
	if not FileAccess.file_exists(no_disco):
		return null
	var f := FileAccess.open_compressed(no_disco, FileAccess.READ, FileAccess.COMPRESSION_ZSTD)
	var v = f.get_var() if f else null
	if not (v is Dictionary) or not (v.get("s") is Array):
		return null
	var proprios := _cabelos_proprios(no_d)
	var saida := []
	for item in v.s:
		if not (item is Array) or item.size() != 7 or int(item[0]) < 0 or int(item[0]) >= proprios.size():
			return null
		var mi: MeshInstance3D = proprios[int(item[0])]
		var sfc := int(item[1])
		if sfc >= mi.mesh.get_surface_count():
			return null
		var a: Array = Malhas.arrays(mi.mesh, sfc)
		var V2: PackedVector3Array = item[2]
		if V2.size() != (a[Mesh.ARRAY_VERTEX] as PackedVector3Array).size():
			return null
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = V2
		arr[Mesh.ARRAY_NORMAL] = item[3]
		arr[Mesh.ARRAY_COLOR] = item[4]
		arr[Mesh.ARRAY_TEX_UV] = a[Mesh.ARRAY_TEX_UV]
		arr[Mesh.ARRAY_INDEX] = a[Mesh.ARRAY_INDEX]
		arr[Mesh.ARRAY_BONES] = item[5]
		arr[Mesh.ARRAY_WEIGHTS] = item[6]
		saida.append([_malha_pronta(mi, sfc, arr, float(v.get("x", 0.0)), v.get("j", []))])
	return saida

static func _guardar(nome: String, v: Dictionary) -> void:
	for t in _gravando.duplicate():
		if WorkerThreadPool.is_task_completed(t):
			WorkerThreadPool.wait_for_task_completion(t)
			_gravando.erase(t)
	_gravando.append(WorkerThreadPool.add_task(_gravar.bind(PASTA_DISCO + nome + ".bin", v))) # grava fora do quadro

static func _gravar(no_disco: String, v: Dictionary) -> void:
	DirAccess.make_dir_recursive_absolute(PASTA_DISCO)
	var tmp := no_disco + ".tmp"
	var g := FileAccess.open_compressed(tmp, FileAccess.WRITE, FileAccess.COMPRESSION_ZSTD)
	if g == null:
		return
	g.store_var(v)
	g.close()
	DirAccess.rename_absolute(tmp, no_disco) # meio arquivo (app fechado no meio) nunca é lido

# espera as gravações em andamento (testes)
static func esperar_gravacoes() -> void:
	for t in _gravando:
		WorkerThreadPool.wait_for_task_completion(t)
	_gravando = []

# o mesmo acabamento que main.pintar dá ao cabelo dos personagens (toon, sem brilho próprio, contorno de luz)
static func _material(m: Material) -> Material:
	if not (m is StandardMaterial3D):
		return m
	if not _materiais.has(m):
		var n: StandardMaterial3D = m.duplicate()
		n.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		n.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		n.metallic = 0.0
		n.roughness = 1.0
		n.normal_enabled = false
		n.emission_enabled = false
		n.rim_enabled = true
		n.rim = 0.25
		n.rim_tint = 0.6
		var c := StandardMaterial3D.new() # contorno escuro de desenho, como o resto do personagem
		c.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		c.cull_mode = BaseMaterial3D.CULL_FRONT
		c.grow = true
		c.grow_amount = 0.004
		c.albedo_color = Color(0.12, 0.08, 0.08)
		n.next_pass = c
		_materiais[m] = n
	return _materiais[m]
