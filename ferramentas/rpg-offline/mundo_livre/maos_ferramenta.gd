extends Node
# Picareta, machado e pá na mão da Yukmei do jeito do Age of Embers (André 2026-12-16: "a posição das ferramentas nas
# mãos estavam horríveis ... tenta fazer igual o do age of embers"). Copiado de godot-prototipo/trabalho.gd e main.gd:
# - parada ou andando, a ferramenta vai segura pelo cabo na mão direita, caída ao lado da perna (a "pose B" do
#   main.gd _pose_ferramenta_mao), com os dedos fechados em volta do cabo;
# - batendo, as DUAS mãos vão no cabo (duas_maos.gd, IK dos braços) e o código leva o cabo pelo golpe: o machado de
#   lado, na horizontal, até a casca (LADO_*), a picareta de cima para baixo com o corpo todo (PEDRA2_*), com o quique
#   da ponta e o molejo do corpo (passo_corpo). A pá (o Age of Embers não tem) enfia a lâmina no chão na frente (PA_*).
# Os modelos da picareta e do machado são os mesmos de lá (Quaternius, CC0, modelos/props).

const DuasMaos = preload("res://mundo_livre/duas_maos.gd")
const MaoFechada = preload("res://mundo_livre/mao_fechada.gd")
const Ferramentas = preload("res://mundo_livre/ferramentas3d.gd")

var jogo
var tipo := "" # ferramenta na mão: "picareta", "machado", "pa" ou "" (nenhuma)
var nivel := 0 # dados_livres.gd FERR_NIVEIS: 0 pedra, 1 cobre, 2 ferro, 3 prata, 4 ouro (a cor da cabeça)
var no: Node3D # a raiz da ferramenta de agora (solta no mundo, top_level)
var _nos := {} # tipo -> raiz (feitas uma vez)
var duas # duas_maos.gd no esqueleto da Yukmei
var dedos := [] # mao_fechada.gd (só os dedos), direita e esquerda
var _esq: Skeleton3D
var _molas := {}
# golpe de agora: {"t", "dur", "estilo" ("lado", "pedra", "pa"), "bateu", "ao_bater": Callable}
var golpe := {}
var _guarda := 0.0 # s que ainda fica na guarda depois do golpe (o próximo emenda sem voltar para a perna)
var _saindo := 0.0 # 1 -> 0: voltando da guarda para a perna (as mãos soltam o cabo devagar)
var _ultimo := Transform3D()
var f_fixo := -1.0 # (só os testes de foto) congela o golpe nessa fração # onde a ferramenta estava no fim do golpe (para a volta)

func _init(j) -> void:
	jogo = j

# ---------- os modelos ----------
# cor da cabeça da ferramenta em cada nível (pedra, cobre, ferro, prata, ouro)
const COR_NIVEL := [Color(0.56, 0.54, 0.5), Color(0.78, 0.42, 0.2), Color(0.6, 0.62, 0.67), Color(0.88, 0.9, 0.95), Color(1.0, 0.78, 0.22)]

func _raiz(t: String, nv := -1) -> Node3D:
	if nv < 0:
		nv = nivel
	var chave := "%s%d" % [t, nv]
	if _nos.has(chave):
		return _nos[chave]
	var raiz: Node3D
	match t:
		"machado":
			raiz = _ferramenta("res://modelos/props/Axe_Bronze.gltf", 1.05) # o machado é mais fino: um pouco maior para ler na mão
		"picareta":
			raiz = _ferramenta("res://modelos/props/Pickaxe_Bronze.gltf")
		_:
			raiz = Node3D.new()
			var f: Node3D = Ferramentas.criar(t)
			raiz.add_child(f)
			_medir(raiz, f)
	_pintar(raiz, nv)
	raiz.top_level = true
	raiz.visible = false
	add_child(raiz)
	_nos[chave] = raiz
	return raiz

# a malha do Age of Embers usa uma textura de atlas (a cor de vértice só marca as partes): os triângulos da cabeça
# (vértices b63f03 e 542204) vão para uma superfície própria, com o material do nível
static func _separar_cabeca(mesh: Mesh, nv: int) -> ArrayMesh:
	var am := ArrayMesh.new()
	var mat_cab := StandardMaterial3D.new()
	mat_cab.albedo_color = COR_NIVEL[clampi(nv, 0, COR_NIVEL.size() - 1)]
	mat_cab.vertex_color_use_as_albedo = true # a parte escura da picareta fica mais escura
	mat_cab.metallic = 0.0 if nv == 0 else 0.55
	mat_cab.roughness = 0.9 if nv == 0 else 0.35
	for sf in mesh.get_surface_count():
		var a: Array = mesh.surface_get_arrays(sf)
		var cs = a[Mesh.ARRAY_COLOR]
		if cs == null:
			am.add_surface_from_arrays(mesh.surface_get_primitive_type(sf), a)
			am.surface_set_material(am.get_surface_count() - 1, mesh.surface_get_material(sf))
			continue
		var idx = a[Mesh.ARRAY_INDEX]
		var n: int = idx.size() if idx != null else (a[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
		var cab := PackedInt32Array()
		var resto := PackedInt32Array()
		for t in range(0, n, 3):
			var todos := true
			for q in 3:
				var vi: int = idx[t + q] if idx != null else t + q
				var h: String = (cs[vi] as Color).to_html(false)
				if h != "b63f03" and h != "542204":
					todos = false
			for q in 3:
				(cab if todos else resto).append(idx[t + q] if idx != null else t + q)
		var cores := PackedColorArray()
		for c in cs:
			cores.append(Color(0.45, 0.45, 0.45) if (c as Color).to_html(false) == "542204" else Color.WHITE)
		for parte in [[resto, mesh.surface_get_material(sf), cs], [cab, mat_cab, cores]]:
			if (parte[0] as PackedInt32Array).is_empty():
				continue
			var b2 := a.duplicate()
			b2[Mesh.ARRAY_INDEX] = parte[0]
			b2[Mesh.ARRAY_COLOR] = parte[2]
			am.add_surface_from_arrays(mesh.surface_get_primitive_type(sf), b2)
			am.surface_set_material(am.get_surface_count() - 1, parte[1])
	return am

# a cabeça na cor do nível: nos modelos do Age of Embers a cabeça é a cor de vértice bronze (b63f03, e a parte
# escura 542204); na pá de código é o material de ferro
static var _malhas_nivel := {}
func _pintar(raiz: Node3D, nv: int) -> void:
	var cor: Color = COR_NIVEL[clampi(nv, 0, COR_NIVEL.size() - 1)]
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		var m3 := mi as MeshInstance3D
		var mo = m3.material_override
		if mo is StandardMaterial3D and ((mo as StandardMaterial3D).metallic > 0.5 or (mo as StandardMaterial3D).albedo_color.v < 0.4 and (mo as StandardMaterial3D).metallic > 0.3):
			var nm := (mo as StandardMaterial3D).duplicate() as StandardMaterial3D
			nm.albedo_color = cor if (mo as StandardMaterial3D).metallic > 0.7 else cor.darkened(0.5)
			m3.material_override = nm
			continue
		if m3.mesh == null or not (m3.mesh is ArrayMesh):
			continue
		var k := "%d|%d" % [m3.mesh.get_instance_id(), nv]
		if not _malhas_nivel.has(k):
			_malhas_nivel[k] = _separar_cabeca(m3.mesh, nv)
		m3.mesh = _malhas_nivel[k]

# trabalho.gd _ferramenta: o pé do cabo na origem da raiz e a ferramenta sai para cima, como a espada
func _ferramenta(caminho: String, escala := 0.8) -> Node3D:
	var raiz := Node3D.new()
	var cena = load(caminho)
	if cena:
		var f: Node3D = cena.instantiate()
		raiz.add_child(f)
		f.position = Vector3(0, 0.36, 0) # o cabo na mão: a ferramenta sai para cima da mão como a espada
		f.scale = Vector3.ONE * escala
		_medir(raiz, f)
	return raiz

# tamanho no espaço da raiz (o cabo na origem): "base" = pé do cabo, "topo" = ponta da cabeça
func _medir(raiz: Node3D, f: Node3D) -> void:
	var cx := AABB()
	var prim := true
	for mi in f.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		var nd: Node = mi
		var acc := Transform3D.IDENTITY
		while nd != f:
			acc = (nd as Node3D).transform * acc
			nd = nd.get_parent()
		var bx: AABB = (f.transform * acc) * mi.get_aabb()
		cx = bx if prim else cx.merge(bx)
		prim = false
	raiz.set_meta("base", cx.position.y)
	raiz.set_meta("topo", cx.end.y)

# ---------- o que fica na mão ----------
func mostrar(t: String, nv := 0) -> void:
	if t == tipo and nv == nivel:
		return
	nivel = nv
	if no and is_instance_valid(no):
		no.visible = false
	tipo = t
	golpe = {}
	_guarda = 0.0
	_saindo = 0.0
	no = _raiz(t) if t != "" else null
	if no:
		no.visible = true
	_soltar_maos()
	_punho(t != "")

func _punho(v: bool) -> void:
	var h = jogo.heroi
	if h and "punho_forcado" in h:
		h.punho_forcado = v

func em_golpe() -> bool:
	return not golpe.is_empty()

# começa um golpe (se já não tiver um no meio). ao_bater: chamado na hora em que a ferramenta encosta
func golpear(estilo: String, dur: float, ao_bater := Callable()) -> bool:
	if no == null or not golpe.is_empty() or not _preparar_duas():
		return false
	golpe = {"t": 0.0, "dur": dur, "estilo": estilo, "bateu": false, "ao_bater": ao_bater}
	_guarda = 0.0
	_saindo = 0.0
	_punho(false)
	return true

func parar_golpe() -> void:
	golpe = {}
	_guarda = 0.0
	_saindo = 0.0
	_soltar_maos()
	_punho(tipo != "")

func _soltar_maos() -> void:
	if duas != null and is_instance_valid(duas):
		duas.peso = 0.0
	for d in dedos:
		if is_instance_valid(d):
			d.peso = 0.0

# trabalho.gd _preparar_duas: o duas_maos e os dedos fechados nas duas mãos, por último no esqueleto
func _preparar_duas() -> bool:
	var h = jogo.heroi
	if h == null or h.esq == null:
		return false
	if duas == null or not is_instance_valid(duas) or _esq != h.esq or duas.get_parent() != h.esq:
		if duas != null and is_instance_valid(duas):
			duas.queue_free()
		for d in dedos:
			if is_instance_valid(d):
				d.queue_free()
		dedos.clear()
		_esq = h.esq
		duas = DuasMaos.new()
		_esq.add_child(duas) # por último: depois da animação, do punho da espada e das molas do cabelo
		duas.preparar(_esq)
		for lado in ["R", "L"]:
			var osso: int = _esq.find_bone("J_Bip_%s_Hand" % lado)
			if osso >= 0:
				var d = MaoFechada.new()
				d.so_dedos = true
				_esq.add_child(d)
				d.preparar(_esq, osso)
				dedos.append(d)
				duas.furo_local[osso] = d.furo_local(_esq)
	return duas.pronto()

func _process(dt: float) -> void:
	if no == null or not is_instance_valid(no):
		return
	var h = jogo.heroi
	if h == null or h.mao == null:
		return
	if not golpe.is_empty():
		golpe.t += dt
		if f_fixo >= 0.0: # (fotos dos testes) o golpe parado nessa fração
			golpe.t = f_fixo * float(golpe.dur)
		var f: float = clampf(golpe.t / float(golpe.dur), 0.0, 1.0)
		passo_corpo(String(golpe.estilo), f, h, dt)
		var T: Dictionary = T_GOLPE.get(golpe.estilo, PEDRA_T)
		if not golpe.bateu and f >= float(T.bate):
			golpe.bateu = true
			var cb: Callable = golpe.ao_bater
			if cb.is_valid():
				cb.call()
		if f >= 1.0:
			_ultimo = no.global_transform
			_guarda = GUARDA
			golpe["fim"] = true
			var est: String = golpe.estilo
			golpe = {}
			_ultimo_estilo = est
		return
	if _guarda > 0.0: # na guarda, esperando o próximo golpe
		_guarda -= dt
		passo_corpo(_ultimo_estilo, 1.0, h, dt)
		_ultimo = no.global_transform
		if _guarda <= 0.0:
			_saindo = 1.0
		return
	if _saindo > 0.0: # solta o cabo devagar e a ferramenta volta para a perna
		_saindo = maxf(0.0, _saindo - dt / SOLTA)
		var b: Transform3D = _pose_perna(h)
		no.global_transform = b.interpolate_with(_ultimo, _saindo)
		if duas != null and is_instance_valid(duas):
			duas.peso = _saindo
			for d in dedos:
				d.peso = _saindo
		if _saindo <= 0.0:
			_soltar_maos()
			_punho(true)
		return
	no.global_transform = _pose_perna(h)

var _ultimo_estilo := "pedra"
const GUARDA := 0.35 # s parada na guarda antes de voltar
const SOLTA := 0.25 # s da guarda até a perna

# main.gd _pose_ferramenta_mao (pose B, André 2026-11-18): segura pelo cabo e a ferramenta fica caída ao lado da
# perna, de pé para baixo. Picareta com a ponta para a frente, machado com o fio para fora. A pá é comprida: a mão vai
# no meio do cabo, a lâmina perto do chão e o cabo passa do pulso para cima.
func _pose_perna(h) -> Transform3D:
	var mao: Vector3 = h.mao.global_transform.origin
	var fr := Vector3(sin(h.rotation.y), 0, cos(h.rotation.y))
	var di := fr.cross(Vector3.UP) # direita da heroína
	var y := Vector3.DOWN
	var z: Vector3 = fr if tipo == "picareta" else di
	var pos: Vector3 = mao + y * 0.08 # do pulso até o meio da palma
	if tipo == "pa":
		pos -= y * PA_MAO
	else: # a mão um palmo acima do pé do cabo: a cabeça não arrasta no chão (a Yukmei é mais baixa)
		pos -= y * 0.1
	var b := Basis(y.cross(z).normalized(), y, z).orthonormalized()
	return Transform3D(b, pos)
const PA_MAO := 0.42 # m do pé do cabo da pá até a mão, parada

# ---------- golpe com as duas mãos (trabalho.gd) ----------
# poses do cabo no espaço da heroína (x direita, y cima, z frente): "ang" = quanto o cabo sobe (graus), "giro" = para
# que lado ele aponta em volta dela (0 = frente, 90 = direita), "pe" = onde fica o pé do cabo (a mão de baixo); o
# corpo: "ag" = m que o quadril desce, "av" = m que o peso vai para a frente, "tor" = graus que o peito gira para a
# direita, "cur" = curva do tronco; "mao" = onde a mão direita segura (fração do cabo)
const PEDRA2_PRONTO := {"ang": 50.0, "pe": Vector3(0.0, 1.0, 0.3), "ag": 0.1, "av": 0.0, "tor": 4.0, "cur": 0.3, "mao": 0.55}
const PEDRA2_ALTO := {"ang": 112.0, "pe": Vector3(0.0, 1.56, 0.2), "ag": 0.02, "av": -0.07, "tor": 10.0, "cur": -0.3, "mao": 0.12}
const PEDRA2_GOLPE := {"ang": -52.0, "pe": Vector3(0.0, 0.98, 0.32), "ag": 0.2, "av": 0.1, "tor": -5.0, "cur": 1.25, "mao": 0.3}
const PEDRA_QUICA := {"ang": -36.0, "pe": Vector3(0.0, 1.03, 0.3), "ag": 0.17, "av": 0.07, "tor": -3.0, "cur": 1.0, "mao": 0.33}
const PEDRA_T := {"ergue": 0.4, "bate": 0.5, "quica": 0.6, "solta": 0.7}
const LADO_PRONTO := {"ang": 14.0, "giro": 60.0, "pe": Vector3(0.0, 0.9, 0.46), "ag": 0.12, "av": 0.0, "tor": 18.0, "cur": 0.15, "mao": 0.5}
const LADO_ALTO := {"ang": 22.0, "giro": 172.0, "pe": Vector3(0.3, 1.22, -0.06), "ag": 0.14, "av": -0.06, "tor": 75.0, "cur": -0.08, "mao": 0.15}
const LADO_TRONCO := {"ang": -3.0, "giro": -12.0, "pe": Vector3(-0.08, 0.95, 0.44), "ag": 0.2, "av": 0.08, "tor": -32.0, "cur": 0.42, "mao": 0.28}
const LADO_QUICA := {"ang": 2.0, "giro": 8.0, "pe": Vector3(-0.04, 0.97, 0.42), "ag": 0.19, "av": 0.05, "tor": -20.0, "cur": 0.36, "mao": 0.32}
const LADO_T := {"ergue": 0.42, "bate": 0.52, "quica": 0.62, "solta": 0.72}
# pá: o cabo aponta para baixo e para a frente (a lâmina no chão na frente dela); recolhe, enfia com o peso do corpo
# e levanta a terra
const PA_PRONTO := {"ang": -50.0, "pe": Vector3(0.05, 1.08, 0.12), "ag": 0.06, "av": 0.0, "tor": 6.0, "cur": 0.3, "mao": 0.55}
const PA_ALTO := {"ang": -32.0, "pe": Vector3(0.05, 1.22, 0.0), "ag": 0.02, "av": -0.05, "tor": 10.0, "cur": 0.0, "mao": 0.45}
const PA_GOLPE := {"ang": -68.0, "pe": Vector3(0.02, 0.9, 0.3), "ag": 0.2, "av": 0.1, "tor": -4.0, "cur": 0.9, "mao": 0.5}
const PA_QUICA := {"ang": -40.0, "pe": Vector3(0.04, 1.02, 0.22), "ag": 0.14, "av": 0.04, "tor": 4.0, "cur": 0.6, "mao": 0.5}
const T_GOLPE := {"lado": LADO_T, "pedra": PEDRA_T, "pa": PEDRA_T}
const DUAS_MAO_BAIXO := 0.04 # m do pé do cabo até a mão esquerda
const PEGADA_MEIO := 0.5
const PEGADA_JUNTA := 0.13
const PEGADA_PUNHO := 0.05
const PEGADA_CABECA := 0.13
const DUAS_GIRO := PI / 2.0 # a ponta da picareta e o fio do machado para a frente
const MOLEJO_K := 170.0
const MOLEJO_AMORT := 13.0
const MOLEJO_BALANCO := 0.018

func _mola(nome: String, alvo: float, dt: float) -> void:
	if not _molas.has(nome) or duas.peso < 0.05: # começando: parte do lugar certo
		_molas[nome] = {"x": alvo, "v": 0.0}
	var m2: Dictionary = _molas[nome]
	dt = min(dt, 0.05)
	m2.v += ((alvo - float(m2.x)) * MOLEJO_K - float(m2.v) * MOLEJO_AMORT) * dt
	m2.x += float(m2.v) * dt

func _mao_cima(frac: float) -> float:
	var cabo_m: float = float(no.get_meta("topo", 0.8)) - float(no.get_meta("base", 0.0)) - PEGADA_CABECA
	return max(PEGADA_JUNTA, DUAS_MAO_BAIXO + (cabo_m - DUAS_MAO_BAIXO) * frac)

# trabalho.gd _cabeca_golpe: na pose da batida, quanto a cabeça da ferramenta vai à frente dela (x) e em que altura (y)
func cabeca(estilo: String, t: String) -> Vector2:
	var r: Node3D = _raiz(t)
	var comp: float = float(r.get_meta("topo", 0.8)) - float(r.get_meta("base", 0.0)) - 0.07
	var P: Dictionary = _poses(estilo)[2]
	var a: float = deg_to_rad(float(P.ang))
	var g: float = deg_to_rad(float(P.get("giro", 0.0)))
	return Vector2(P.pe.z * ESCALA_CORPO + cos(a) * cos(g) * comp, P.pe.y * ESCALA_CORPO + sin(a) * comp)

func _poses(estilo: String) -> Array:
	match estilo:
		"lado":
			return [LADO_PRONTO, LADO_ALTO, LADO_TRONCO, LADO_QUICA, LADO_T]
		"pa":
			return [PA_PRONTO, PA_ALTO, PA_GOLPE, PA_QUICA, PEDRA_T]
	return [PEDRA2_PRONTO, PEDRA2_ALTO, PEDRA2_GOLPE, PEDRA_QUICA, PEDRA_T]

# trabalho.gd passo_corpo, com o golpe novo (o quique e o molejo)
func passo_corpo(estilo: String, f: float, h: Node3D, dt: float) -> void:
	if duas == null or not is_instance_valid(duas):
		return
	var ps := _poses(estilo)
	var PRONTO: Dictionary = ps[0]
	var ALTO: Dictionary = ps[1]
	var G: Dictionary = ps[2]
	var QUICA: Dictionary = ps[3]
	var T: Dictionary = ps[4]
	var A: Dictionary = PRONTO
	var B: Dictionary = ALTO
	var k := 0.0
	if f < T.ergue: # ergue, ganhando força
		k = smoothstep(0.0, 1.0, f / T.ergue)
	elif f < T.bate: # desce rápido
		A = ALTO
		B = G
		k = (f - T.ergue) / (T.bate - T.ergue)
		k = k * k
	elif f < T.quica: # a ponta (ou o fio) quica para trás
		A = G
		B = QUICA
		k = sin((f - T.bate) / (T.quica - T.bate) * PI * 0.5)
	elif f < T.solta: # firma de novo
		A = QUICA
		B = QUICA
	else: # volta para a guarda
		A = QUICA
		B = PRONTO
		k = smoothstep(0.0, 1.0, (f - T.solta) / (1.0 - T.solta))
	var ang: float = deg_to_rad(lerp(float(A.ang), float(B.ang), k))
	var pe: Vector3 = (A.pe as Vector3).lerp(B.pe, k) * ESCALA_CORPO
	var frente: Vector3 = Vector3(sin(h.rotation.y), 0, cos(h.rotation.y))
	var cima := Vector3.UP
	var dir: Vector3 = frente.cross(cima)
	var giro: float = deg_to_rad(lerp(float(A.get("giro", 0.0)), float(B.get("giro", 0.0)), k))
	var plano: Vector3 = frente * cos(giro) + dir * sin(giro)
	var cabo: Vector3 = (plano * cos(ang) + cima * sin(ang)).normalized()
	var P0: Vector3 = h.global_position + dir * pe.x + cima * pe.y + frente * pe.z
	# a ferramenta gira em volta do cabo para a ponta (ou o fio) ir na frente do golpe: no golpe de cima o plano do
	# giro é o vertical (normal = direita); no de lado é o horizontal (normal = cima)
	var normal: Vector3 = cima if estilo == "lado" else dir
	var bz: Vector3 = normal.cross(cabo).normalized()
	var b := Basis(cabo.cross(bz), cabo, bz).orthonormalized() * Basis(Vector3.UP, DUAS_GIRO if tipo != "pa" else 0.0)
	no.global_transform = Transform3D(b, P0 - cabo * float(no.get_meta("base", 0.0)))
	duas.mao_e = P0 + cabo * DUAS_MAO_BAIXO
	var frac: float = lerp(float(A.get("mao", PEGADA_MEIO)), float(B.get("mao", PEGADA_MEIO)), k)
	duas.mao_d = P0 + cabo * _mao_cima(frac)
	duas.cabo = cabo
	duas.punho = PEGADA_PUNHO
	_mola("cur", lerp(float(A.get("cur", 0.0)), float(B.get("cur", 0.0)), k), dt)
	_mola("ag", lerp(float(A.get("ag", 0.0)), float(B.get("ag", 0.0)), k) * ESCALA_CORPO, dt)
	_mola("av", lerp(float(A.get("av", 0.0)), float(B.get("av", 0.0)), k) * ESCALA_CORPO, dt)
	_mola("tor", deg_to_rad(lerp(float(A.get("tor", 0.0)), float(B.get("tor", 0.0)), k)), dt)
	var balanco: float = sin(f * TAU) * MOLEJO_BALANCO # o peso sobe e desce de leve no ritmo do golpe
	duas.curva = float(_molas.cur.x)
	duas.agacha = float(_molas.ag.x) + balanco
	duas.avanco = float(_molas.av.x)
	duas.torcao = float(_molas.tor.x)
	duas.peso = move_toward(duas.peso, 1.0, dt * 8.0)
	for d in dedos:
		d.peso = duas.peso

# a Yukmei e a heroína do Age of Embers têm quase a mesma altura; se um dia mudar, as poses vão junto
var ESCALA_CORPO := 1.0
