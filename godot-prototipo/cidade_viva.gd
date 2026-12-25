extends Node
# Cidade viva (André 2026-12-18; sem moradores desde 2026-12-20, "não quero mais habitante"): a gente dos prédios
# funcionais da cidade mais perto do herói, qualquer cidade (a dele, a de outro jogador, a de um bot): o Intendente na
# Casa do Governador, o taverneiro, o ferreiro e o vendedor, quem trabalha no lenhador, na pedreira, no celeiro e na
# fazenda, e os cavalos do Estábulo. Só enfeite do app (o servidor não sabe deles; não bloqueiam ninguém). Só com o herói
# a menos de PERTO m do centro (somem depois de SAI m) e fora de dungeon.
const PERTO := 75.0
const SAI := 95.0
const OLHA_S := 1.0 # s entre uma olhada nas cidades e outra
const PASSO_ANDAR := 1.9 # m/s que a animação "andar" anda (online.gd PASSO_HUMANO)
const Aparencia = preload("res://aparencia.gd")
const VisualNpc = preload("res://visual_npc.gd")
const Idioma = preload("res://idioma.gd")

var m # main.gd
var _k := "" # a cidade viva agora (chave da base), "" nenhuma
var _B: Dictionary = {}
var _olha := 0.0

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	if m.get("hud") != null and m.hud.has_method("_botao"): # perto de um banco da praça ou de uma mesa da taverna: Sentar
		m.hud._botao("sentar", Vector2(685, 330), 30, "sentar", m.hud.COR_TROCA)
		m.hud.botoes[-1].oculto = true

func _process(dt: float) -> void:
	if m.heroi == null:
		return
	_olha -= dt
	if _olha <= 0.0:
		_olha = OLHA_S
		_escolher_cidade()
	_olha_casa -= dt
	if _olha_casa <= 0.0:
		_olha_casa = 0.3
		_olhar_gente()
		_botao_sentar()
	elif _falta: # tem gente nascendo: o próximo passo já no quadro seguinte
		_olhar_gente()
	for o in _oficiais.values():
		_trabalhar(o, dt)
	_andar_taverneiro(dt)

# ---------- um passo por quadro (Galaxy A15, app 6082, 2026-12-25) ----------
# Ao chegar numa cidade, toda a gente dela, as plantas da fazenda e os cavalos nasciam no mesmo quadro: ~760 nós, 440 ms no
# PC e uma parada de 3,9 s no celular. Agora cada quadro faz um passo só (_vez): um pedaço de um corpo (o modelo, depois as
# cores, depois a roupa, escondido até acabar), um canteiro, um estábulo ou o lugar de uma oficina. O resultado é o mesmo.
var _falta := false # ficou coisa para o próximo quadro
var _vez_q := -1 # o último quadro que já fez o passo dele
var _fazendo := {} # chave -> {no, e: passos prontos, volta}: corpos sendo montados, escondidos
var _volta := 0
func _olhar_gente() -> void:
	_falta = false
	_volta += 1
	_por_intendente(_B if _k != "" else {})
	_por_taverneiro()
	_por_oficios()
	_escolher_oficinas()
	for c in _fazendo.keys(): # ninguém pediu mais (o herói foi embora no meio): larga
		if int(_fazendo[c].volta) != _volta:
			if is_instance_valid(_fazendo[c].no):
				_fazendo[c].no.queue_free()
			_fazendo.erase(c)

func _vez() -> bool:
	if _vez_q == Engine.get_process_frames():
		_falta = true
		return false
	_vez_q = Engine.get_process_frames()
	return true

func _marca(nome: String, t0: int) -> void: # registro das travadas (lentidao.gd)
	if m.get("lentidao") != null and Time.get_ticks_usec() - t0 >= 1000:
		m.lentidao.ev(nome, t0)

# o corpo vestido com a roupa R ([modelo, info]), um passo por quadro; null enquanto não acabou
func _corpo(chave: String, R: Array, altura: float) -> Node3D:
	var c: Dictionary = _fazendo.get(chave, {})
	if not c.is_empty():
		c.volta = _volta
		if not is_instance_valid(c.no):
			_fazendo.erase(chave)
			return null
	if not _vez():
		return null
	var t0 := Time.get_ticks_usec()
	var info: Dictionary = R[1]
	if c.is_empty():
		var no: Node3D = m.modelo(str(R[0]))
		if no == null:
			return null
		no.visible = false
		no.process_mode = Node.PROCESS_MODE_DISABLED
		_fazendo[chave] = {"no": no, "e": 1, "volta": _volta}
		_marca("cv:modelo", t0)
	elif int(c.e) == 1:
		Aparencia.aplicar(c.no, {"cabelo": info.tinta.cabelo, "roupa": info.tinta.roupa, "calca": info.tinta.calca, "altura": altura})
		c.e = 2
		_marca("cv:cores", t0)
	elif int(c.e) == 2:
		VisualNpc.vestir(c.no, "", info)
		c.e = 3
		_marca("cv:roupa", t0)
	else:
		_fazendo.erase(chave)
		c.no.visible = true
		c.no.process_mode = Node.PROCESS_MODE_INHERIT
		return c.no
	_falta = true
	return null

# o modelo ainda está vindo do disco (numa linha de fundo): espera sem travar. Pronto, fica guardado em _cenas
var _cenas := {} # caminho -> PackedScene, ou null se não carregou
func _carregando(arq: String) -> bool:
	if _cenas.has(arq):
		return false
	if ResourceLoader.has_cached(arq):
		_cenas[arq] = load(arq)
		return false
	var st := ResourceLoader.load_threaded_get_status(arq)
	if st == ResourceLoader.THREAD_LOAD_INVALID_RESOURCE:
		if ResourceLoader.load_threaded_request(arq) == OK:
			_falta = true
			return true
		_cenas[arq] = null
		return false
	if st == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
		_falta = true
		return true
	_cenas[arq] = ResourceLoader.load_threaded_get(arq) if st == ResourceLoader.THREAD_LOAD_LOADED else null
	return false

# o cavalo do Estábulo, a ovelha, o balde e as ferramentas, para a placa montar atrás da capa (aquecer.gd cidade_ver)
func pecas_aquecer() -> Array:
	var l: Array = []
	for arq in [CAVALO_BAIA, OVELHA, BALDE]:
		var cena = load(arq)
		if cena is PackedScene:
			var no: Node3D = cena.instantiate()
			if m.has_method("pintar"):
				m.pintar(no, false)
			l.append(no)
	if m.get("trabalho") != null:
		for of in OFICIO.values():
			if str(of[1]) != "":
				var f: Node3D = m.trabalho._ferramenta(str(of[1]), float(of[2]))
				f.visible = true
				l.append(f)
	return l

# a cidade mais perto do herói (centro a menos de PERTO m; a de agora segue até SAI m)
func _escolher_cidade() -> void:
	var h: Vector3 = m.heroi.position
	var dentro_dg: bool = m.mundo_dg != null and m.mundo_dg.ativo
	var melhor: Dictionary = {}
	var md := INF
	if not dentro_dg and m.base_cla != null:
		for B in m.base_cla.bases:
			if not (B is Dictionary) or not (B.get("cid") is Dictionary):
				continue
			var d := Vector2(float(B.x) - h.x, float(B.z) - h.z).length()
			var lim: float = SAI if str(B.get("k", "")) == _k else PERTO
			if d < lim and d < md:
				md = d
				melhor = B
	var k := str(melhor.get("k", "")) if not melhor.is_empty() else ""
	if k != _k:
		_olha_casa = 0.0 # outra cidade (ou nenhuma): olha a gente já
	_k = k
	_B = melhor

# a altura de onde procurar o chão: o chão nivelado da cidade (o Baú do Clã), nunca a de agora: a altura de agora
# subia degrau por degrau pela parede da Casa do Governador (ela "sobe" 11 m) e o corpo ia parar no telhado
func _piso(p: Vector3) -> float:
	if _B.get("bau") is Dictionary:
		return float(_B.bau.get("y", 0.0)) + 0.5
	return (m.terreno.altura_mundo(p.x, p.z) if m.terreno else 0.0) + 0.5

# o caixote nas costas de quem trabalha (transporte.gd modelo_pack, o mesmo do herói) preso no corpo, atrás do peito
# (o corpo olha para +z). carga: a cor da faixa ("lenha", "pedra", "comida"; "" = mãos vazias)
const COSTAS := Vector3(0.0, 0.92, -0.3)
func _carga(g: Dictionary) -> void:
	var no: Node3D = g.no
	if not is_instance_valid(no):
		return
	var k := str(g.get("carga", ""))
	var cx: Node3D = no.get_node_or_null("CargaViva")
	if cx != null and str(cx.get_meta("k", "")) != k:
		cx.queue_free()
		cx.name = "CargaVelha"
		cx = null
	if k == "" or cx != null or m.transporte == null:
		return
	cx = m.transporte.modelo_pack(k)
	cx.name = "CargaViva"
	cx.set_meta("k", k)
	cx.scale = Vector3.ONE * 0.9
	cx.position = COSTAS
	no.add_child(cx)

func _chao(x: float, z: float, y := INF) -> float:
	return m.terreno.altura(x, z, y + 0.6 if y != INF else INF) if m.terreno else 0.0

func _anim(g: Dictionary, nome: String, vel := 1.0) -> void:
	var an: AnimationPlayer = g.an
	if an == null or not is_instance_valid(an) or not an.has_animation(nome):
		return
	if an.current_animation != nome:
		an.play(nome, 0.25)
	an.speed_scale = vel

# o Intendente (cidade viva parte 2): em pé atrás da mesa da Casa do Governador pronta, olhando a porta. Na cidade do
# herói é com ele que se fala (base_cla.como_npcs põe o ponto de conversa no mesmo lugar); nas outras é só gente lá dentro
const ROUPA_INTENDENTE := ["cabelo_m", {"veste": {"tunica": 0x2a3e6a, "faixa": 0xc8a84a}, "tinta": {"cabelo": 0x3a2a1e, "roupa": 0x2a3e6a, "calca": 0x2a2630}}]
var intendente: Dictionary = {} # {no, an, esq}
func _por_intendente(B: Dictionary) -> void:
	var onde = m.base_cla.intendente_em(B) if not B.is_empty() and m.base_cla is Object and m.base_cla.has_method("intendente_em") else null
	if not (onde is Vector3):
		if not intendente.is_empty() and is_instance_valid(intendente.no):
			intendente.no.visible = false
			intendente.no.process_mode = Node.PROCESS_MODE_DISABLED
		return
	if intendente.is_empty() or not is_instance_valid(intendente.no):
		var no := _corpo("intendente", ROUPA_INTENDENTE, 1.02)
		if no == null:
			return
		intendente = {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no)}
	var o: Vector3 = onde
	intendente.no.position = Vector3(o.x, _chao(o.x, o.z, o.y), o.z)
	intendente.no.rotation.y = 0.0 # a casa não gira: a porta fica em +z
	if not intendente.no.visible:
		intendente.no.visible = true
	intendente.no.process_mode = Node.PROCESS_MODE_INHERIT
	_anim(intendente, "parada")

# o cumprimento (cidade viva parte 3, André 2026-12-18): o cuidador do celeiro diz bom dia quando o herói entra
const OI := {
	"dia": ["Bom dia! Entre, a casa é sua.", "Bom dia, chefe! Que bom te ver."],
	"tarde": ["Boa tarde! Entre, a casa é sua.", "Boa tarde, chefe! Que bom te ver."],
	"noite": ["Boa noite! Entre, a casa é sua.", "Boa noite, chefe! Que bom te ver."],
}
var _olha_casa := 0.0
func _oi() -> String:
	var hr: float = m.dia.hora_agora() if m.get("dia") != null and m.dia.has_method("hora_agora") else 10.0
	var l: Array = OI.dia if hr >= 5.0 and hr < 12.0 else (OI.tarde if hr >= 12.0 and hr < 18.0 else OI.noite)
	return str(l[randi() % l.size()])

# o balão de fala em cima da cabeça (baloes.gd, o mesmo do chat Local)
func _dizer(no: Node3D, texto: String) -> void:
	var o = m.get("online")
	if o == null or not ("baloes" in o):
		return
	if o.baloes == null:
		o.baloes = preload("res://baloes.gd").new(m)
		o.add_child(o.baloes)
	o.baloes.falar(no, Idioma.frase(texto))

# ---------- a taverna e os bancos (cidade viva parte 4, André 2026-12-18) ----------
# o taverneiro: um corpo na taverna pronta mais perto do herói (na cidade viva agora), em pé no fundo, olhando a porta;
# quem fala com ele é o ponto de conversa do base_cla.como_npcs (o mesmo lugar)
const ROUPA_TAVERNEIRO := ["cabelo_m", {"veste": {"tunica": 0x7a4a24, "faixa": 0xe8dcc0}, "tinta": {"cabelo": 0x2a1a10, "roupa": 0x7a4a24, "calca": 0x3a2a1e}}]
const TAVERNA_PERTO := 30.0
var taverneiro: Dictionary = {} # {no, an, esq}
func _por_taverneiro() -> void:
	var onde = null
	var ry := 0.0
	var achou: Dictionary = {}
	if _k != "":
		var md := TAVERNA_PERTO
		for tv in _tavernas():
			var d := Vector2(float(tv.p.x) - m.heroi.position.x, float(tv.p.z) - m.heroi.position.z).length()
			if d < md:
				md = d
				onde = tv.p
				ry = float(tv.ry)
				achou = tv
	if not (onde is Vector3):
		if not taverneiro.is_empty() and is_instance_valid(taverneiro.no) and taverneiro.no.visible:
			taverneiro.no.visible = false
			taverneiro.no.process_mode = Node.PROCESS_MODE_DISABLED
		return
	if taverneiro.is_empty() or not is_instance_valid(taverneiro.no):
		var no := _corpo("taverneiro", ROUPA_TAVERNEIRO, 1.04)
		if no == null:
			return
		taverneiro = {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no)}
	var o: Vector3 = onde
	var kt := "%d,%d" % [int(round(float(achou.get("x", o.x)) * 10.0)), int(round(float(achou.get("z", o.z)) * 10.0))]
	if str(taverneiro.get("kt", "")) != kt: # outra taverna: começa no meio do balcão, olhando a porta (+z da casa)
		taverneiro.kt = kt
		taverneiro.no.position = Vector3(o.x, _chao(o.x, o.z, o.y), o.z)
		taverneiro.no.rotation.y = ry
		# os pontos em que ele trabalha atrás do balcão (shared/vilas.js interiorTaverna anda: [x, z, giro] no espaço da casa)
		var pts := []
		var an = m.P.dados.get("cidade", {}).get("predios", {}).get("taverna", {}).get("dentro", {}).get("anda", [])
		if achou.get("t") is Transform3D and an is Array:
			for a in an:
				var q: Vector3 = (achou.t as Transform3D) * Vector3(float(a[0]), 0.0, float(a[1]))
				pts.append([Vector3(q.x, _chao(q.x, q.z, o.y), q.z), ry + float(a[2])])
		taverneiro.pts = pts
		taverneiro.i = 0
		taverneiro.para = 4.0
		_anim(taverneiro, "parada")
	if not taverneiro.no.visible:
		taverneiro.no.visible = true
	taverneiro.no.process_mode = Node.PROCESS_MODE_INHERIT

# o ferreiro da Ferraria e o vendedor da Vendinha (André 2026-12-19): um corpo de cada, no prédio pronto mais perto do herói,
# no lugar do NPC (base_cla.oficios_em; quem fala com ele é o ponto de conversa do base_cla.como_npcs, no mesmo lugar)
var oficios_vivos := {} # funcao -> {no, an, esq, kt}
func _por_oficios() -> void:
	var achou := {}
	if _k != "" and m.base_cla is Object and m.base_cla.has_method("oficios_em"):
		var md := {}
		for of in m.base_cla.oficios_em(_B):
			var d := Vector2(float(of.p.x) - m.heroi.position.x, float(of.p.z) - m.heroi.position.z).length()
			if d < TAVERNA_PERTO and d < float(md.get(of.funcao, INF)):
				md[of.funcao] = d
				achou[of.funcao] = of
	for f in ["ferreiro", "loja", "cavalo", "leilao", "resetar", "alquimia", "guilda"]: # e a gente da Casa do Comércio (o mural não tem corpo)
		var o: Dictionary = oficios_vivos.get(f, {})
		if not achou.has(f):
			if not o.is_empty() and is_instance_valid(o.no) and o.no.visible:
				o.no.visible = false
				o.no.process_mode = Node.PROCESS_MODE_DISABLED
			continue
		if o.is_empty() or not is_instance_valid(o.no):
			var no := _corpo("oficio:" + f, m.base_cla.roupa_oficio(f), 1.0)
			if no == null:
				continue
			o = {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no)}
			oficios_vivos[f] = o
		var of: Dictionary = achou[f]
		var kt := "%d,%d" % [int(round(float(of.p.x) * 10.0)), int(round(float(of.p.z) * 10.0))]
		if str(o.get("kt", "")) != kt:
			o.kt = kt
			o.no.position = of.p # no chão do prédio (a Vendinha é um sólido fechado: o chão pelo terreno cairia no telhado)
			o.no.rotation.y = float(of.ry)
			_anim(o, "parada")
		if not o.no.visible:
			o.no.visible = true
		o.no.process_mode = Node.PROCESS_MODE_INHERIT

# o taverneiro trabalha (André 2026-12-19: "a taverna tem um cara em pé"): vai e volta atrás do balcão entre o meio dele, a
# torneira dos barris e as prateleiras de garrafas, parando uns segundos em cada (virado para o que está mexendo). Com o
# herói perto do balcão ele volta para o meio, de frente para a porta, e espera: é ali que se fala com ele
const TAVERNEIRO_VEL := 0.9 # m/s
const TAVERNEIRO_ATENDE := 3.2 # m do meio do balcão em que o herói é atendido
func _andar_taverneiro(dt: float) -> void:
	if taverneiro.is_empty() or not is_instance_valid(taverneiro.no) or not taverneiro.no.visible:
		return
	var pts: Array = taverneiro.get("pts", [])
	if pts.size() < 2:
		return
	var no: Node3D = taverneiro.no
	var h: Vector3 = m.heroi.position
	var atende: bool = Vector2(h.x - (pts[0][0] as Vector3).x, h.z - (pts[0][0] as Vector3).z).length() < TAVERNEIRO_ATENDE
	if atende:
		taverneiro.i = 0
	var i: int = int(taverneiro.i)
	var P: Vector3 = pts[i][0]
	var v := Vector3(P.x - no.position.x, 0.0, P.z - no.position.z)
	var dist := v.length()
	if dist > 0.05:
		no.position += v / dist * minf(dist, TAVERNEIRO_VEL * dt)
		no.position.y = P.y
		no.rotation.y = lerp_angle(no.rotation.y, atan2(v.x, v.z), minf(1.0, dt * 8.0))
		_anim(taverneiro, "andar", TAVERNEIRO_VEL / PASSO_ANDAR)
		return
	no.rotation.y = lerp_angle(no.rotation.y, float(pts[i][1]), minf(1.0, dt * 6.0))
	_anim(taverneiro, "parada")
	if atende:
		return
	taverneiro.para = float(taverneiro.get("para", 0.0)) - dt
	if float(taverneiro.para) <= 0.0:
		taverneiro.i = (i + 1) % pts.size()
		taverneiro.para = randf_range(3.0, 6.0)

func _tavernas() -> Array:
	return m.base_cla.tavernas_em(_B) if m.base_cla is Object and m.base_cla.has_method("tavernas_em") else []

# os lugares de sentar da cidade viva agora (os mesmos do servidor, shared/cidade.js bancosCidade): os bancos e as mesas
# das tavernas (4 lugares cada, CIDADE.sentar.mesa)
func assentos() -> Array:
	var l := []
	if _k == "":
		return l
	var Sd: Dictionary = m.P.dados.get("cidade", {}).get("sentar", {})
	var tav: Array = _tavernas()
	for p in _B.get("pecas", []):
		if str(p.m) == "banco":
			l.append(Vector3(float(p.x), 0.0, float(p.z)))
		elif str(p.m) == "mesa":
			var na_taverna := false
			for tv in tav:
				if Vector2(float(tv.x) - float(p.x), float(tv.z) - float(p.z)).length() < 4.5:
					na_taverna = true
			if not na_taverna:
				continue
			var t := Transform3D(Basis(Vector3.UP, float(p.ry)), Vector3(float(p.x), 0.0, float(p.z)))
			for q in Sd.get("mesa", []):
				l.append(t * Vector3(float(q[0]), 0.0, float(q[1])))
		elif str(p.m) in ["mesa_cla", "mesas_bar"]: # a Mesa do Clã / as mesinhas de bar na Taverna: os 8 lugares do jantar (jantar.gd lugares)
			var t2 := Transform3D(Basis(Vector3.UP, float(p.ry)), Vector3(float(p.x), 0.0, float(p.z)))
			for q: Vector2 in (m.jantar.banquinhos_bar() if str(p.m) == "mesas_bar" else m.jantar.LUGARES):
				l.append(t2 * Vector3(q.x, 0.0, q.y))
	return l

func _botao_sentar() -> void:
	if m.get("hud") == null or not m.hud.has_method("mostrar_botao"):
		return
	var pode := false
	if _k != "" and m.h.morto <= 0.0 and m.on() and (m.jantar == null or not m.jantar.sentado_ok()):
		var perto := float(m.P.dados.get("cidade", {}).get("sentar", {}).get("perto", 1.6))
		var h: Vector3 = m.heroi.position
		for a in assentos():
			if Vector2(a.x - h.x, a.z - h.z).length() <= perto:
				pode = true
				break
	m.hud.mostrar_botao("sentar", pode)

# ---------- as oficinas trabalhando (cidade viva parte 5, André 2026-12-18: "NPC trabalhando") ----------
# Perto do herói (até OFICINA_PERTO m, as OFICINA_MAX mais perto), cada lenhador, pedreira e celeiro pronto tem alguém
# trabalhando. O golpe de duas mãos é o mesmo do herói e dos outros jogadores (trabalho.gd passo_corpo); a ferramenta é a
# do jogo (Axe/Pickaxe Bronze). Só enfeite do app: some quando o herói se afasta.
# O trabalho é um circuito (André 2026-12-19): "a pedreira, o cara tá lá dentro quebrando o chão... colocar ele pra fora...
# umas pedras no chão, como se tivesse rústica, e ele batendo nessas pedras... batia um pouco de pedra, entrava lá dentro,
# como se arrumasse algumas coisas... um forno lá dentro"; "o lenhador... o machado está com a lâmina para cima... na frente
# da casa de lenhador tem um tronco... cortando lenha, entrava um pouco na casa, empilhava as madeiras e voltava"; "no
# celeiro... colocasse os animais... o cara trabalhando com esses bichos, levava comida para eles comerem".
const OFICIO := {"lenhador": ["pedra", "res://ferramentas3d/Axe_Bronze.gltf", 1.05], "pedreira": ["pedra", "res://ferramentas3d/Pickaxe_Bronze.gltf", 0.8], "celeiro": ["", "", 0.0], "fazenda": ["", "", 0.0]}
const OFICINA_PERTO := 28.0
const OFICINA_MAX := 3
const GOLPE_S := 1.5 # s de um golpe (sobe e desce)
const ROUPA_OFICIO := ["cabelo_m", {"veste": {"tunica": 0x5a6a3a, "faixa": 0x3a2a1e}, "tinta": {"cabelo": 0x4a3220, "roupa": 0x5a6a3a, "calca": 0x3a3026}}]
const OFICIO_VEL := 1.1 # m/s andando no circuito
const OVELHA := "res://animais3d/ovelha.glb" # Sheep do Lowpoly Animated Animals (Quaternius, CC0): ferramentas/animais/ovelha.gd
const BALDE := "res://animais3d/Bucket_Wooden_1.gltf" # o balde de madeira do Fantasy Props MegaKit (Quaternius, CC0)
# Os circuitos, no espaço do prédio (frente +z, como CIDADE.dentro): cada etapa anda pelos pontos de "ida" (o último é onde
# ele para) e faz o trabalho dela olhando para "olha": "bate" = golpes com a ferramenta (quantos em "golpes"), "parada" = fica
# s segundos (arrumando, empilhando, dando comida). "carga" = o caixote nas costas enquanto anda; "anim" = a pose parado.
# Lenhador: racha lenha no toco da frente da casa (o toco é do modelo), leva a lenha para dentro e empilha no canto do fundo.
# Pedreira: quebra pedra nas pedras do lado da frente (as pedras grandes do modelo e outras meio enterradas), leva para dentro
# e arruma no forno. Celeiro: enche o balde nos barris da porta e dá comida às ovelhas dos dois cercados, um de cada vez.
const CIRCUITO := {
	"lenhador": [
		{"ida": [[-1.0, 1.7], [-1.0, 3.05], [1.0, 3.05], [1.15, 3.6]], "olha": [0.4, 3.6], "faz": "bate", "golpes": 4},
		{"ida": [[1.0, 3.05], [-1.0, 3.05], [-1.0, 1.7], [-2.05, -0.75]], "olha": [-2.05, -1.9], "faz": "parada", "s": 3.0, "carga": "lenha"},
	],
	"pedreira": [
		{"ida": [[-1.3, 0.8], [-1.3, 2.3], [-0.6, 3.55], [1.4, 3.6], [3.2, 3.1]], "olha": [3.25, 2.0], "faz": "bate", "golpes": 5},
		{"ida": [[1.4, 3.6], [-0.6, 3.55], [-1.3, 2.3], [-1.3, 0.8], [-2.35, -0.45]], "olha": [-2.35, -1.75], "faz": "parada", "s": 3.5, "carga": "pedra"},
	],
	"celeiro": [
		{"ida": [[1.5, 2.25]], "olha": [2.5, 1.5], "faz": "parada", "s": 2.0, "anim": "parada_maleta"},
		{"ida": [[0.3, 1.0], [0.35, -1.6]], "olha": [2.0, -1.6], "faz": "parada", "s": 3.5, "anim": "parada_maleta", "cercado": 1},
		{"ida": [[-0.35, -1.6]], "olha": [-2.0, -1.6], "faz": "parada", "s": 3.5, "anim": "parada_maleta", "cercado": 0},
		{"ida": [[0.3, 1.0]], "olha": [0.3, 3.0], "faz": "parada", "s": 0.4},
	],
}
# o que fica no prédio enquanto ele trabalha (no espaço do prédio; y = em cima do chão, ou do piso de dentro com "dentro")
# pilha: a lenha empilhada lá dentro; pedras: as pedras meio enterradas em volta das grandes do modelo; forno: a fornalha do
# jogo (construcao.gd), acesa
const TORA := [0.4, 3.6, 0.5, 0.15, 0.2] # a tora em cima do toco do modelo [x, z, alto do toco, raio, altura]
const PILHA_LENHA := [[-2.3, -1.95, 0.0, 0.0], [-1.75, -1.95, 0.0, 0.1], [-2.05, -1.95, 0.5, -0.05]] # os caixotes de lenha lá dentro [x, z, alto, giro]
const PEDRAS := [[3.85, 2.45, 0.22, 0.7], [2.7, 2.1, 0.18, 2.1], [3.75, 1.55, 0.15, 4.0], [2.95, 2.62, 0.09, 1.3], [2.5, 2.7, 0.07, 5.1]] # [x, z, escala, giro]
const FORNO := [-2.35, -1.75] # a fornalha (a boca para a frente, +z)
# os cercados do celeiro (as ovelhas): [x0, z0, x1, z1]; ovelhas: [cercado, x, z, giro]
const CERCADOS := [[-3.2, -3.15, -0.95, -0.25], [0.95, -3.15, 3.2, -0.25]]
const OVELHAS := [[0, -2.2, -2.3, 0.4], [0, -1.6, -1.0, 2.3], [0, -2.6, -0.9, 1.4], [1, 2.1, -2.2, -0.5], [1, 1.7, -1.0, -2.0]]
var _oficiais := {} # "x,z" da oficina -> {no, an, esq, f, du, dedos, molas, tipo, t, et, e, i, fase, resta, golpes, extras}

func _escolher_oficinas() -> void:
	_escolher_lavouras()
	_escolher_estabulos()
	var quer := {}
	var tr = m.get("trabalho")
	if _k != "" and tr is Object and tr.has_method("passo_corpo") and tr.has_method("montar_duas_outro"):
		var h: Vector3 = m.heroi.position
		var Pd: Dictionary = m.P.dados.get("cidade", {}).get("predios", {})
		var l := []
		for p in _B.get("cid", {}).get("pr", []):
			if not (p is Array) or p.size() < 4 or not OFICIO.has(str(p[0])) or (p.size() > 4 and float(p[4]) > 0.0):
				continue
			var d := Vector2(float(p[1]) - h.x, float(p[2]) - h.z).length()
			if d <= OFICINA_PERTO:
				l.append([d, p])
		l.sort_custom(func(a, b): return a[0] < b[0])
		for i in mini(l.size(), OFICINA_MAX):
			var p: Array = l[i][1]
			var T: Dictionary = Pd.get(str(p[0]), {})
			quer["%d,%d" % [int(round(float(p[1]) * 10.0)), int(round(float(p[2]) * 10.0))]] = [p, float(T.get("w", 6.0)), float(T.get("d", 6.0))]
	for k in _oficiais.keys():
		if not quer.has(k):
			_tirar_oficial(_oficiais[k])
			_oficiais.erase(k)
	for k in quer:
		if not _oficiais.has(k):
			var p: Array = quer[k][0]
			var tipo := str(p[0])
			if tipo == "fazenda":
				if not _lavouras.has(k) or m.construcao == null or m.construcao.get("plano") == null:
					continue
			elif CIRCUITO.get(tipo, []).is_empty():
				continue
			if tipo == "celeiro":
				var vem := _carregando(OVELHA)
				if _carregando(BALDE) or vem:
					continue
			var no := _corpo("oficina:" + k, ROUPA_OFICIO, 0.98 + float(absi(int(p[1] * 7.0)) % 7) * 0.01)
			if no == null:
				continue
			var t0 := Time.get_ticks_usec()
			_oficiais[k] = _novo_oficial(p, no)
			_marca("cv:oficina", t0)

# quem trabalha no prédio p, com o corpo no já vestido
func _novo_oficial(p: Array, no: Node3D) -> Dictionary:
	var tipo := str(p[0])
	var O: Array = OFICIO[tipo]
	var C: Array = CIRCUITO.get(tipo, [])
	if tipo == "fazenda":
		return _novo_fazendeiro(p, no)
	var t := Transform3D(Basis(Vector3.UP, float(int(p[3]) & 3) * PI / 2.0), Vector3(float(p[1]), 0.0, float(p[2])))
	# o chão do prédio (a peça do desenho da cidade): o piso de dentro fica piso m acima dele
	var Pd: Dictionary = m.P.dados.get("cidade", {}).get("predios", {}).get(tipo, {}) if m.P != null else {}
	var Dd: Dictionary = m.P.dados.get("cidade", {}).get("dentro", {}).get(str(Pd.get("m", "")), {}) if m.P != null else {}
	var y0: float = _piso(t.origin) - 0.5
	for pc in _B.get("pecas", []):
		if pc is Dictionary and str(pc.get("m", "")) == str(Pd.get("m", "")) and absf(float(pc.x) - t.origin.x) < 0.05 and absf(float(pc.z) - t.origin.z) < 0.05:
			y0 = float(pc.get("y", y0))
	var sonda: float = y0 + float(Dd.get("piso", 0.25))
	# as etapas no mundo (os pontos de ida já girados com o prédio)
	var et := []
	for E in C:
		var ida := []
		for q in E.ida:
			ida.append(t * Vector3(float(q[0]), 0.0, float(q[1])))
		var ol: Vector3 = t * Vector3(float(E.olha[0]), 0.0, float(E.olha[1]))
		et.append({"ida": ida, "olha": ol, "faz": str(E.faz), "golpes": int(E.get("golpes", 0)), "s": float(E.get("s", 0.0)), "carga": str(E.get("carga", "")), "anim": str(E.get("anim", "parada")), "cercado": int(E.get("cercado", -1))})
	if no.get_parent() == null:
		add_child(no)
	# começa trabalhando no lugar da primeira etapa (o último ponto da ida dela)
	var aqui: Vector3 = et[0].ida[-1]
	no.position = Vector3(aqui.x, _chao(aqui.x, aqui.z, sonda), aqui.z)
	no.rotation.y = atan2(et[0].olha.x - aqui.x, et[0].olha.z - aqui.z)
	var o := {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no), "tipo": str(O[0]), "oficio": tipo, "t": float(absi(int(p[2] * 13.0)) % 10) * 0.15,
		"molas": {}, "et": et, "e": 0, "i": 0, "fase": "faz", "resta": float(et[0].s), "golpes": 0, "sonda": sonda, "extras": [], "carga": "", "pt": t, "y0": y0}
	_anim(o, str(et[0].anim))
	_montar_lugar(o, tipo, t, y0, sonda)
	# a ferramenta nas duas mãos (o mesmo jeito dos outros jogadores coletando, online.gd _coleta_outro)
	if str(O[1]) != "" and o.esq is Skeleton3D:
		var f: Node3D = m.trabalho._ferramenta(str(O[1]), float(O[2]))
		var dm: Dictionary = m.trabalho.montar_duas_outro(o.esq)
		if not dm.is_empty():
			m.soltar_arma(f)
			no.add_child(f)
			f.visible = true
			o.f = f
			o.du = dm.du
			o.dedos = dm.dedos
			# o machado de rachar lenha (André 2026-12-19: "o machado tá com a lâmina para cima em vez de para baixo"): o
			# golpe de cima para baixo é o da picareta, que gira a ferramenta para a ponta ir na frente; o fio do machado
			# ficava para trás. Meia volta em torno do cabo põe o fio para baixo, na tora
			if tipo == "lenhador" and f.get_child_count() > 0:
				(f.get_child(0) as Node3D).rotate_object_local(Vector3.UP, PI)
		elif is_instance_valid(f):
			f.queue_free()
	# o balde de comida na mão direita (o cuidador do celeiro)
	if tipo == "celeiro" and o.esq is Skeleton3D:
		var osso: int = o.esq.find_bone("J_Bip_R_Hand")
		var cena = load(BALDE)
		if osso >= 0 and cena is PackedScene:
			var ba := BoneAttachment3D.new()
			ba.bone_idx = osso
			o.esq.add_child(ba)
			var b: Node3D = cena.instantiate()
			ba.add_child(b)
			b.scale = Vector3.ONE * 0.8
			b.position = Vector3(0.0, -0.3, 0.03) # a alça na mão, o balde pendurado
			if m.has_method("pintar"):
				m.pintar(b, false)
			o.balde = ba
	return o

# o que o trabalho precisa no prédio (só enfeite do app, sem sólido): a lenha empilhada lá dentro (lenhador), as pedras
# meio enterradas e a fornalha acesa (pedreira), os cercados e as ovelhas (celeiro)
func _montar_lugar(o: Dictionary, tipo: String, t: Transform3D, y0: float, sonda: float) -> void:
	var raiz := Node3D.new()
	add_child(raiz)
	raiz.transform = t
	o.extras.append(raiz)
	o.lugar = raiz
	var no_chao := func(n: Node3D, x: float, z: float, dentro := false) -> void:
		var w: Vector3 = t * Vector3(x, 0.0, z)
		n.position = Vector3(x, _chao(w.x, w.z, sonda if dentro else y0 + 0.2) - t.origin.y, z)
	var C = m.get("construcao")
	if tipo == "lenhador":
		# a lenha empilhada lá dentro: caixotes (transporte.gd modelo_pack), um em cima do outro
		if m.transporte != null and m.transporte.has_method("modelo_pack"):
			for i in PILHA_LENHA.size():
				var q: Node3D = m.transporte.modelo_pack("lenha")
				raiz.add_child(q)
				no_chao.call(q, float(PILHA_LENHA[i][0]), float(PILHA_LENHA[i][1]), true)
				q.position.y += float(PILHA_LENHA[i][2])
				q.rotation.y = float(PILHA_LENHA[i][3])
		# a tora de pé em cima do toco, a que ele racha (André 2026-12-19: "tivesse tipo uma madeirinha lá pra ele bater"; o
		# machado que vinha cravado no toco saiu do modelo: ferramentas/vilas/toco_sem_machado.py): casca da tora caída do
		# cenário em volta e o corte claro em cima, como as pontas da lenha do telheiro
		var tora := Node3D.new()
		raiz.add_child(tora)
		no_chao.call(tora, TORA[0], TORA[1])
		tora.position.y += TORA[2]
		var casca := MeshInstance3D.new()
		var cil := CylinderMesh.new()
		cil.top_radius = TORA[3]
		cil.bottom_radius = TORA[3] * 1.06
		cil.height = TORA[4]
		cil.radial_segments = 12
		cil.rings = 1
		casca.mesh = cil
		var mc := StandardMaterial3D.new()
		mc.albedo_texture = load("res://cenario3d/tronco_caido_dead_tree_trunk_02_diff.jpg")
		mc.uv1_scale = Vector3(1.0, 0.3, 1.0)
		mc.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		mc.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		mc.roughness = 1.0
		casca.material_override = mc
		casca.position.y = TORA[4] / 2.0
		tora.add_child(casca)
		var corte := MeshInstance3D.new()
		var tampa := CylinderMesh.new()
		tampa.top_radius = TORA[3] * 0.96
		tampa.bottom_radius = TORA[3] * 0.96
		tampa.height = 0.01
		tampa.radial_segments = 12
		tampa.rings = 1
		corte.mesh = tampa
		var mt := StandardMaterial3D.new()
		mt.albedo_color = Color(0.86, 0.62, 0.36)
		mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		mt.roughness = 1.0
		corte.material_override = mt
		corte.position.y = TORA[4] + 0.002
		tora.add_child(corte)
		for mi in [casca, corte]:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	elif tipo == "pedreira":
		var cenas := [load("res://cenario3d/rocha1.glb"), load("res://cenario3d/rocha2.glb"), load("res://cenario3d/rocha3.glb")]
		for i in PEDRAS.size():
			var P: Array = PEDRAS[i]
			var cn = cenas[i % 3]
			if not (cn is PackedScene):
				continue
			var q: Node3D = cn.instantiate()
			raiz.add_child(q)
			q.scale = Vector3.ONE * float(P[2])
			q.rotation.y = float(P[3])
			no_chao.call(q, float(P[0]), float(P[1]))
			q.position.y -= float(P[2]) * 0.6 # meio enterrada: rústica, saindo do chão
			if m.has_method("pintar"):
				m.pintar(q, false)
		if C != null and C.get("_modelos") is Dictionary and C._modelos.has("fornalha"):
			var fo: Node3D = C._copia("fornalha")
			raiz.add_child(fo)
			no_chao.call(fo, FORNO[0], FORNO[1], true)
			var ch = fo.get_node_or_null("chama")
			if ch != null:
				ch.visible = true # trabalhando: acesa
	elif tipo == "celeiro":
		if C != null and C.get("_modelos") is Dictionary and C._modelos.has("cerca"):
			for R in CERCADOS:
				# a cerca do lado do corredor, a da frente e a do fundo (o lado de fora é a parede do celeiro)
				var corredor: float = float(R[2]) if float(R[0]) < 0.0 else float(R[0])
				var fora: float = float(R[0]) if float(R[0]) < 0.0 else float(R[2])
				_cerca(raiz, C, Vector2(corredor, float(R[1])), Vector2(corredor, float(R[3])), t, sonda)
				_cerca(raiz, C, Vector2(corredor, float(R[3])), Vector2(fora, float(R[3])), t, sonda)
				_cerca(raiz, C, Vector2(corredor, float(R[1])), Vector2(fora, float(R[1])), t, sonda)
		var ov = load(OVELHA)
		o.ovelhas = []
		if ov is PackedScene:
			for S in OVELHAS:
				var q: Node3D = ov.instantiate()
				raiz.add_child(q)
				no_chao.call(q, float(S[1]), float(S[2]), true)
				q.rotation.y = float(S[3])
				q.scale = Vector3.ONE * (0.9 + float(absi(int(S[1] * 37.0 + S[2] * 11.0)) % 5) * 0.04)
				if m.has_method("pintar"):
					m.pintar(q, false)
				var an: AnimationPlayer = q.find_child("AnimationPlayer", true, false)
				if an != null and an.has_animation("parada"):
					an.get_animation("parada").loop_mode = Animation.LOOP_LINEAR
					an.play("parada")
					an.seek(float(absi(int(S[2] * 53.0)) % 7) * 0.3, true)
					an.speed_scale = 0.8 + float(absi(int(S[1] * 19.0)) % 4) * 0.1
				o.ovelhas.append({"no": q, "cercado": int(S[0]), "ry": float(S[3]), "base": float(S[3]), "muda": 2.0 + float(o.ovelhas.size()) * 1.7})

# um lado do cercado: cercas de madeira (a da construção do terreno) de a até b, no piso de dentro do prédio
func _cerca(raiz: Node3D, C, a: Vector2, b: Vector2, t: Transform3D, sonda: float) -> void:
	const COMPRIDA := 2.0 # o comprimento de uma cerca (Prop_WoodenFence_Single em 0,97: 2 m de poste a poste)
	var L := a.distance_to(b)
	var n := maxi(1, int(round(L / 1.6))) # esticada ou encolhida para caber, sem passar do canto
	var giro := atan2(b.x - a.x, b.y - a.y) - PI / 2.0
	for i in n:
		var c := a.lerp(b, (float(i) + 0.5) / float(n))
		var q: Node3D = C._copia("cerca")
		raiz.add_child(q)
		var w: Vector3 = t * Vector3(c.x, 0.0, c.y)
		q.position = Vector3(c.x, _chao(w.x, w.z, sonda) - t.origin.y, c.y)
		q.rotation.y = giro
		q.scale = Vector3(L / float(n) / COMPRIDA, 1.0, 1.0)

# um passo do circuito: anda até o lugar da etapa e faz o trabalho dela (golpes, ou fica um tempo), depois a próxima
func _trabalhar(o: Dictionary, dt: float) -> void:
	if not is_instance_valid(o.no):
		return
	var no: Node3D = o.no
	var E: Dictionary = o.et[int(o.e)]
	# o cuidador do celeiro cumprimenta quem entra (uma vez por visita)
	if str(o.oficio) == "celeiro":
		var l: Vector3 = (o.pt as Transform3D).affine_inverse() * m.heroi.position
		var dentro: bool = absf(l.x) < 3.3 and absf(l.z) < 4.8
		if dentro and not o.get("saudou", false):
			o.saudou = true
			_dizer(no, _oi())
		elif not dentro:
			o.saudou = false
	# a ferramenta só aparece batendo (andando e lá dentro ele não carrega)
	if o.get("f") != null and is_instance_valid(o.f):
		o.f.visible = str(o.fase) == "faz" and str(E.faz) == "bate"
	for qual in ["enxada", "regador"]: # o fazendeiro: a enxada arando, o regador regando
		if o.get(qual) != null and is_instance_valid(o[qual]):
			o[qual].visible = str(o.fase) == "faz" and str(E.faz) == {"enxada": "arar", "regador": "regar"}[qual]
	if str(o.fase) == "anda":
		_mao_livre(o, dt)
		var alvo: Vector3 = E.ida[int(o.i)]
		var d := Vector2(alvo.x - no.position.x, alvo.z - no.position.z)
		if d.length() < 0.08:
			o.i = int(o.i) + 1
			if int(o.i) >= E.ida.size(): # chegou: começa o trabalho desta etapa
				o.fase = "faz"
				o.resta = float(E.s)
				o.golpes = 0
				o.t = 0.0
				o.carga = ""
				_carga(o)
				_anim(o, str(E.anim))
			return
		var v := d.normalized() * minf(OFICIO_VEL * dt, d.length())
		var x: float = no.position.x + v.x
		var z: float = no.position.z + v.y
		no.position = Vector3(x, _chao(x, z, float(o.sonda)), z)
		no.rotation.y = lerp_angle(no.rotation.y, atan2(d.x, d.y), minf(1.0, dt * 8.0))
		_anim(o, "andar", OFICIO_VEL / PASSO_ANDAR)
		return
	# fazendo: vira para onde trabalha
	var ol: Vector3 = E.olha
	no.rotation.y = lerp_angle(no.rotation.y, atan2(ol.x - no.position.x, ol.z - no.position.z), minf(1.0, dt * 6.0))
	_ovelhas(o, dt, int(E.cercado))
	if str(E.faz) == "bate":
		if o.get("f") != null and is_instance_valid(o.f) and o.get("du") != null and is_instance_valid(o.du):
			var antes := float(o.t)
			_golpe(o, dt)
			if float(o.t) < antes: # deu a volta: um golpe a mais
				o.golpes = int(o.golpes) + 1
		else:
			o.golpes = int(o.golpes) + 1
		if int(o.golpes) < int(E.golpes):
			return
	else:
		o.resta = float(o.resta) - dt
		if str(E.faz) in FAZ_FAZENDA:
			_animar_fazenda(o, str(E.faz), 1.0 - clampf(float(o.resta) / maxf(0.01, float(E.s)), 0.0, 1.0), dt)
		if float(o.resta) > 0.0:
			return
	if str(o.oficio) == "fazenda":
		_fim_etapa_fazenda(o, E)
	# a próxima etapa
	o.e = (int(o.e) + 1) % o.et.size()
	o.i = 0
	o.fase = "anda"
	var N: Dictionary = o.et[int(o.e)]
	o.carga = str(N.carga)
	_carga(o)

# andando: as mãos soltam o cabo (a animação de andar volta inteira)
func _mao_livre(o: Dictionary, dt: float) -> void:
	if o.get("du") != null and is_instance_valid(o.du):
		o.du.peso = move_toward(float(o.du.peso), 0.0, dt * 6.0)
		for d in o.get("dedos", []):
			if is_instance_valid(d):
				d.peso = o.du.peso

# as ovelhas pastando: viram devagar de vez em quando; as do cercado em que ele dá comida viram para ele
func _ovelhas(o: Dictionary, dt: float, cercado: int) -> void:
	for S in o.get("ovelhas", []):
		if not is_instance_valid(S.no):
			continue
		var q: Node3D = S.no
		S.muda = float(S.muda) - dt
		if int(S.cercado) == cercado:
			var w: Vector3 = q.global_position
			var h: Vector3 = o.no.global_position
			var lg: Vector3 = q.get_parent().global_transform.affine_inverse() * h
			S.ry = atan2(lg.x - q.position.x, lg.z - q.position.z)
		elif float(S.muda) <= 0.0:
			S.muda = 4.0 + randf() * 5.0
			S.ry = float(S.base) + randf_range(-0.7, 0.7)
		q.rotation.y = lerp_angle(q.rotation.y, float(S.ry), minf(1.0, dt * 1.2))

# o ponto não cai em prédio nenhum (a grade de andar da cidade; sem grade, livre)
func _golpe(o: Dictionary, dt: float) -> void:
	if not is_instance_valid(o.no) or o.get("du") == null or not is_instance_valid(o.du) or o.get("f") == null or not is_instance_valid(o.f):
		return
	o.t = fmod(float(o.t) + dt, GOLPE_S + 0.5)
	var f: float = clampf(float(o.t) / GOLPE_S, 0.0, 1.0) if float(o.t) < GOLPE_S else 0.0 # um golpe e um respiro
	m.trabalho.passo_corpo(str(o.tipo), f, o.no, o.f, o.du, o.molas, o.dedos, dt)

func _tirar_oficial(o: Dictionary) -> void:
	if o.get("du") != null and is_instance_valid(o.du):
		o.du.peso = 0.0
		o.du.queue_free()
	for d in o.get("dedos", []):
		if is_instance_valid(d):
			d.queue_free()
	if o.get("f") != null and is_instance_valid(o.f):
		o.f.queue_free()
	for x in o.get("extras", []):
		if is_instance_valid(x):
			x.queue_free()
	if is_instance_valid(o.no):
		o.no.queue_free()

# ---------- a Fazenda (André 2026-12-19, plano aprovado; shared/dados.js CIDADE.fazenda) ----------
# Os 6 canteiros com o cultivo da fazenda (o item que ela farma, cid.esc) em fases diferentes, e o fazendeiro num circuito:
# vai ao canteiro maduro e colhe (agachado), leva a colheita nas costas para a casinha e volta com a semente, ara com a enxada,
# planta (agachado) e rega com o regador; a cada canteiro feito os outros crescem um pouco. As mesmas plantas, a mesma enxada,
# o mesmo regador e os mesmos movimentos da horta do herói (construcao.gd _desenhar_planta, fazenda_plano.gd). A terra arada
# é do desenho da cidade (base_cla.gd _terra_fazenda).
const LAVOURA_PERTO := 60.0 # m: as plantas da fazenda (como as da horta, construcao.gd PLANTA_LONGE)
const FAZ_FAZENDA := ["arar", "plantar", "regar", "colher"]
const FAZ_S := {"arar": 1.6, "plantar": 1.2, "regar": 1.4, "colher": 1.2} # s de cada tarefa (fazenda_plano.gd DUR)
const FASES_INICIO := [4, 3, 2, 1, 0, 0] # as fases dos 6 canteiros ao chegar (0 semente ... 4 madura; -1 = colhido)
const PORTA_FAZENDA := [[-5.15, 1.1], [-5.15, -0.5]] # onde o fazendeiro fica na porta da casinha e para onde olha
const CORREDOR_FAZENDA := 3.0 # x do corredor do meio, entre as duas colunas de canteiros
const TRAVESSA_FAZENDA := 1.5 # z da travessa que leva do corredor à casinha
var _lavouras := {} # "x,z" da fazenda -> {raiz, t, cul, fases, nos}

# o cultivo da fazenda p (o prédio como vem em cid.pr): o item que o dono escolheu para ela farmar (shared/cidade.js
# cidadeDesenho esc: [i, item]), ou o padrão
func _cultivo_fazenda(p: Array) -> String:
	var prs: Array = _B.get("cid", {}).get("pr", [])
	for e in _B.get("cid", {}).get("esc", []):
		if e is Array and e.size() >= 2 and int(e[0]) < prs.size() and prs[int(e[0])] == p:
			return str(e[1])
	return str(_dados_fazenda().get("padrao", "milho"))

func _dados_fazenda() -> Dictionary:
	return m.P.dados.get("cidade", {}).get("fazenda", {}) if m.P != null else {}

func _escolher_lavouras() -> void:
	var quer := {}
	if _k != "" and m.get("construcao") != null and m.construcao.has_method("_desenhar_planta"):
		var h: Vector3 = m.heroi.position
		for p in _B.get("cid", {}).get("pr", []):
			if not (p is Array) or p.size() < 4 or str(p[0]) != "fazenda" or (p.size() > 4 and float(p[4]) > 0.0):
				continue
			if Vector2(float(p[1]) - h.x, float(p[2]) - h.z).length() <= LAVOURA_PERTO:
				quer["%d,%d" % [int(round(float(p[1]) * 10.0)), int(round(float(p[2]) * 10.0))]] = [p, _cultivo_fazenda(p)]
	for k in _lavouras.keys():
		if not quer.has(k):
			if is_instance_valid(_lavouras[k].raiz):
				_lavouras[k].raiz.queue_free()
			_lavouras.erase(k)
	for k in quer:
		var p: Array = quer[k][0]
		var cul: String = quer[k][1]
		if _lavouras.has(k):
			if str(_lavouras[k].cul) != cul: # mudou o cultivo: o que está na terra continua, o novo entra a cada canteiro plantado
				_lavouras[k].cul = cul
			continue
		var t := Transform3D(Basis(Vector3.UP, float(int(p[3]) & 3) * PI / 2.0), Vector3(float(p[1]), 0.0, float(p[2])))
		var raiz := Node3D.new()
		raiz.name = "Lavoura"
		add_child(raiz)
		var L := {"raiz": raiz, "t": t, "cul": cul, "fases": FASES_INICIO.duplicate(), "culs": [], "nos": []}
		for i in _dados_fazenda().get("canteiros", []).size():
			var no := Node3D.new()
			raiz.add_child(no)
			L.nos.append(no)
			L.culs.append(cul)
		L.vem = range(L.nos.size())
		_lavouras[k] = L
	for k in _lavouras: # um canteiro por quadro
		var L: Dictionary = _lavouras[k]
		while not L.vem.is_empty() and _vez():
			var t0 := Time.get_ticks_usec()
			_desenhar_canteiro_fazenda(L, L.vem.pop_front())
			_marca("cv:canteiro", t0)
			_falta = _falta or not L.vem.is_empty()

# as 6 plantas de um canteiro (3 x 2 m: uma por metro) na fase dele
func _desenhar_canteiro_fazenda(L: Dictionary, i: int) -> void:
	var no: Node3D = L.nos[i]
	for c in no.get_children():
		c.queue_free()
	var f := int(L.fases[i])
	var R: Array = _dados_fazenda().get("canteiros", [])[i]
	if f < 0 or not m.P.dados.get("plantas", {}).has(str(L.culs[i])):
		return
	var t: Transform3D = L.t
	var x := float(R[0]) + 0.5
	while x < float(R[2]):
		var z := float(R[1]) + 0.5
		while z < float(R[3]):
			var w: Vector3 = t * Vector3(x, 0.0, z)
			var pai := Node3D.new()
			no.add_child(pai)
			pai.position = Vector3(w.x, _chao(w.x, w.z), w.z)
			m.construcao._desenhar_planta(pai, str(L.culs[i]), f)
			if pai.get_child_count() > 0:
				m.construcao._aliviar_planta(pai.get_child(pai.get_child_count() - 1), str(L.culs[i]))
			z += 1.0
		x += 1.0

# o fazendeiro: o mesmo corpo dos outros trabalhadores, a enxada e o regador da horta do herói e as duas mãos no cabo
func _novo_fazendeiro(p: Array, no: Node3D) -> Dictionary:
	var k := "%d,%d" % [int(round(float(p[1]) * 10.0)), int(round(float(p[2]) * 10.0))]
	var L: Dictionary = _lavouras[k]
	var t: Transform3D = L.t
	var y0: float = _piso(t.origin) - 0.5
	for pc in _B.get("pecas", []):
		if pc is Dictionary and str(pc.get("m", "")) == "cid_fazenda" and absf(float(pc.x) - t.origin.x) < 0.05 and absf(float(pc.z) - t.origin.z) < 0.05:
			y0 = float(pc.get("y", y0))
	if no.get_parent() == null:
		add_child(no)
	var o := {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no), "tipo": "", "oficio": "fazenda", "t": 0.0, "molas": {},
		"e": 0, "i": 0, "fase": "anda", "resta": 0.0, "golpes": 0, "sonda": y0 + 0.2, "extras": [], "carga": "", "pt": t, "y0": y0, "lav": k, "alvo": 0, "golpe_f": -1}
	o.et = _etapas_fazenda(o)
	# começa na porta da casinha
	var aqui: Vector3 = t * Vector3(float(PORTA_FAZENDA[0][0]), 0.0, float(PORTA_FAZENDA[0][1]))
	no.position = Vector3(aqui.x, _chao(aqui.x, aqui.z, float(o.sonda)), aqui.z)
	_anim(o, "parada")
	if o.esq is Skeleton3D:
		var dm: Dictionary = m.trabalho.montar_duas_outro(o.esq)
		if not dm.is_empty():
			o.du = dm.du
			o.dedos = dm.dedos
			o.du.peso = 0.0
	for qual in ["enxada", "regador"]:
		var fe: Node3D = m.construcao.plano._ferramenta(qual).duplicate()
		add_child(fe)
		fe.visible = false
		o[qual] = fe
		o.extras.append(fe)
	return o

# as etapas da volta no canteiro o.alvo (no mundo): colher (se está maduro) e levar à casinha, voltar, arar, plantar e regar
func _etapas_fazenda(o: Dictionary) -> Array:
	var L: Dictionary = _lavouras.get(str(o.lav), {})
	var R: Array = _dados_fazenda().get("canteiros", [])[int(o.alvo)]
	var t: Transform3D = o.pt
	var zc := (float(R[1]) + float(R[3])) / 2.0
	var esq := float(R[2]) <= CORREDOR_FAZENDA # a coluna da esquerda do corredor
	var lugar := Vector2((float(R[2]) + 0.45) if esq else (float(R[0]) - 0.45), zc)
	var olha := Vector2(float(R[2]) - 0.6 if esq else float(R[0]) + 0.6, zc)
	var W := func(v: Vector2) -> Vector3: return t * Vector3(v.x, 0.0, v.y)
	var porta := Vector2(float(PORTA_FAZENDA[0][0]), float(PORTA_FAZENDA[0][1]))
	var ida := [W.call(Vector2(-1.0, TRAVESSA_FAZENDA)), W.call(Vector2(CORREDOR_FAZENDA, TRAVESSA_FAZENDA)), W.call(Vector2(CORREDOR_FAZENDA, zc)), W.call(lugar)]
	if o.has("de_z"): # vem do canteiro de antes: pelo corredor, sem pisar nas plantas
		ida = [W.call(Vector2(CORREDOR_FAZENDA, float(o.de_z))), W.call(Vector2(CORREDOR_FAZENDA, zc)), W.call(lugar)]
	var volta := [W.call(Vector2(CORREDOR_FAZENDA, zc)), W.call(Vector2(CORREDOR_FAZENDA, TRAVESSA_FAZENDA)), W.call(Vector2(-1.0, TRAVESSA_FAZENDA)), W.call(porta)]
	var ol: Vector3 = W.call(olha)
	var et := []
	var nova := {"ida": [], "olha": ol, "faz": "", "golpes": 0, "s": 0.0, "carga": "", "anim": "parada", "cercado": -1}
	var ida_porta := [W.call(Vector2(-1.0, TRAVESSA_FAZENDA)), W.call(Vector2(CORREDOR_FAZENDA, TRAVESSA_FAZENDA)), W.call(Vector2(CORREDOR_FAZENDA, zc)), W.call(lugar)]
	if not L.is_empty() and int(L.fases[int(o.alvo)]) >= 4:
		et.append(nova.merged({"ida": ida, "faz": "colher", "s": FAZ_S.colher}, true))
		et.append(nova.merged({"ida": volta, "olha": W.call(Vector2(float(PORTA_FAZENDA[1][0]), float(PORTA_FAZENDA[1][1]))), "faz": "parada", "s": 2.5, "carga": "comida"}, true))
		ida = ida_porta # da casinha de volta ao canteiro
	et.append(nova.merged({"ida": ida, "faz": "arar", "s": FAZ_S.arar}, true))
	et.append(nova.merged({"ida": [W.call(lugar)], "faz": "plantar", "s": FAZ_S.plantar}, true))
	et.append(nova.merged({"ida": [W.call(lugar)], "faz": "regar", "s": FAZ_S.regar}, true))
	return et

# fim de uma etapa: colheu (o canteiro fica só a terra), plantou (sementes), regou (o canteiro seguinte; os outros crescem)
func _fim_etapa_fazenda(o: Dictionary, E: Dictionary) -> void:
	var L: Dictionary = _lavouras.get(str(o.lav), {})
	if L.is_empty():
		return
	var a := int(o.alvo)
	match str(E.faz):
		"colher":
			L.fases[a] = -1
			_desenhar_canteiro_fazenda(L, a)
		"plantar":
			L.fases[a] = 0
			L.culs[a] = str(L.cul)
			_desenhar_canteiro_fazenda(L, a)
		"regar":
			for i in L.fases.size():
				if i != a and int(L.fases[i]) < 4:
					L.fases[i] = int(L.fases[i]) + 1
					_desenhar_canteiro_fazenda(L, i)
			var Ra: Array = _dados_fazenda().get("canteiros", [])[a]
			o.de_z = (float(Ra[1]) + float(Ra[3])) / 2.0
			o.alvo = (a + 1) % L.fases.size()
			o.et = _etapas_fazenda(o)
			o.e = -1 # _trabalhar soma 1: a primeira etapa do canteiro novo
	if o.get("du") != null and is_instance_valid(o.du) and str(E.faz) in FAZ_FAZENDA:
		o.golpe_f = -1

# os movimentos da horta do herói (fazenda_plano.gd _animar) no fazendeiro: f de 0 a 1 na tarefa
const ENX_PRONTO := {"ang": 40.0, "pe": Vector3(0.0, 1.0, 0.26), "ag": 0.05, "av": 0.0, "tor": 5.0, "cur": 0.25}
const ENX_ALTO := {"ang": 110.0, "pe": Vector3(0.0, 1.45, 0.22), "ag": 0.03, "av": -0.04, "tor": 8.0, "cur": -0.2}
const ENX_CHAO := {"ang": -48.0, "pe": Vector3(0.0, 0.95, 0.3), "ag": 0.16, "av": 0.06, "tor": -4.0, "cur": 1.0}
func _animar_fazenda(o: Dictionary, acao: String, f: float, dt: float) -> void:
	var du = o.get("du")
	if du == null or not is_instance_valid(du) or not du.pronto():
		return
	var h: Node3D = o.no
	var frente := Vector3(sin(h.rotation.y), 0, cos(h.rotation.y))
	var cima := Vector3.UP
	var dir: Vector3 = frente.cross(cima)
	var base: Vector3 = h.global_position
	du.peso = move_toward(float(du.peso), 1.0, dt * 6.0)
	for d in o.get("dedos", []):
		if is_instance_valid(d):
			d.peso = du.peso if acao in ["arar", "regar"] else 0.0
	var meio: Vector3 = base + frente * 0.75
	var fx = m.get("fx")
	if acao == "arar":
		var n := mini(int(f * 2.0), 1)
		var g := fmod(f * 2.0, 1.0) if f < 1.0 else 1.0
		var A: Dictionary = ENX_PRONTO
		var B: Dictionary = ENX_ALTO
		var k := 0.0
		if g < 0.45:
			k = smoothstep(0.0, 1.0, g / 0.45)
		elif g < 0.6:
			A = ENX_ALTO
			B = ENX_CHAO
			k = pow((g - 0.45) / 0.15, 2.0)
		elif g < 0.75:
			A = ENX_CHAO
			B = ENX_CHAO
		else:
			A = ENX_CHAO
			B = ENX_PRONTO
			k = smoothstep(0.0, 1.0, (g - 0.75) / 0.25)
		if g >= 0.6 and int(o.golpe_f) != n:
			o.golpe_f = n
			if fx != null:
				fx.surto(meio.x, meio.y + 0.1, meio.z, 8, "8a6a4a", "c9a27a", 2.0, 0.07)
		var ang: float = deg_to_rad(lerpf(A.ang, B.ang, k))
		var pe: Vector3 = (A.pe as Vector3).lerp(B.pe, k)
		var cabo: Vector3 = (frente * cos(ang) + cima * sin(ang)).normalized()
		var P0: Vector3 = base + dir * pe.x + cima * pe.y + frente * pe.z
		var z: Vector3 = dir.cross(cabo).normalized()
		if o.get("enxada") != null and is_instance_valid(o.enxada):
			o.enxada.global_transform = Transform3D(Basis(cabo.cross(z).normalized(), cabo, z), P0 - cabo * 0.12)
		du.mao_e = P0 + cabo * 0.02
		du.mao_d = P0 + cabo * 0.32
		du.cabo = cabo
		du.curva = lerpf(A.cur, B.cur, k)
		du.agacha = lerpf(A.ag, B.ag, k)
		du.avanco = lerpf(A.av, B.av, k)
		du.torcao = deg_to_rad(lerpf(A.tor, B.tor, k))
		return
	if acao == "regar":
		var inc := smoothstep(0.0, 0.25, f) * (1.0 - smoothstep(0.85, 1.0, f))
		var mao: Vector3 = base + cima * (0.95 - 0.1 * inc) + frente * 0.42
		du.mao_d = mao + dir * 0.09
		du.mao_e = mao - dir * 0.09
		du.cabo = (frente + cima * 0.3).normalized()
		du.curva = 0.35 + 0.25 * inc
		du.agacha = 0.06
		du.avanco = 0.03
		du.torcao = 0.0
		if o.get("regador") != null and is_instance_valid(o.regador):
			var inclina := Basis(dir.normalized(), -0.75 * inc) # bico para baixo
			o.regador.global_transform = Transform3D(inclina * Basis.looking_at(-frente, cima), mao + cima * -0.12)
		if inc > 0.6 and fx != null and int(f * 10.0) != int(o.golpe_f):
			o.golpe_f = int(f * 10.0)
			fx.surto(meio.x, meio.y + 0.45, meio.z, 4, "bfe6ff", "5aa8ff", 1.2, 0.05)
		return
	# plantar e colher: agachado, as mãos na terra, uma mão de cada vez
	var desce := smoothstep(0.0, 0.25, f) * (1.0 - smoothstep(0.85, 1.0, f))
	var bate := sin(f * TAU * 2.0)
	var chao: Vector3 = base + frente * 0.5 + cima * 0.32
	du.mao_d = chao + dir * 0.13 + cima * (0.06 * maxf(0.0, bate))
	du.mao_e = chao - dir * 0.13 + cima * (0.06 * maxf(0.0, -bate))
	du.cabo = frente
	du.curva = 1.3 * desce
	du.agacha = 0.36 * desce
	du.avanco = -0.04 * desce
	du.torcao = 0.0
	if f >= 0.5 and int(o.golpe_f) != 1:
		o.golpe_f = 1
		if fx != null:
			if acao == "plantar":
				fx.surto(meio.x, meio.y + 0.1, meio.z, 8, "8a6a4a", "c9a27a", 1.6, 0.06)
			else:
				fx.surto(meio.x, meio.y + 0.3, meio.z, 10, "8fd46a", "5fae4a", 2.0, 0.07)

# ---------- o Estábulo (André 2026-12-19; shared/dados.js CIDADE.estabulo): os cavalos parados nas baias ----------
const CAVALO_BAIA := "res://montarias3d/cavalo.glb" # o mesmo cavalo da montaria (montaria.gd DADOS.cavalo)
var _estabulos := {} # "x,z" -> [Node3D dos cavalos]
func _escolher_estabulos() -> void:
	var quer := {}
	if _k != "":
		var h: Vector3 = m.heroi.position
		for p in _B.get("cid", {}).get("pr", []):
			if not (p is Array) or p.size() < 4 or str(p[0]) != "estabulo" or (p.size() > 4 and float(p[4]) > 0.0):
				continue
			if Vector2(float(p[1]) - h.x, float(p[2]) - h.z).length() <= LAVOURA_PERTO:
				quer["%d,%d" % [int(round(float(p[1]) * 10.0)), int(round(float(p[2]) * 10.0))]] = p
	for k in _estabulos.keys():
		if not quer.has(k):
			for c in _estabulos[k]:
				if is_instance_valid(c):
					c.queue_free()
			_estabulos.erase(k)
	for k in quer:
		if _estabulos.has(k):
			continue
		if _carregando(CAVALO_BAIA):
			return
		var cena = _cenas[CAVALO_BAIA]
		if not (cena is PackedScene) or not _vez():
			return
		var t0 := Time.get_ticks_usec()
		var p: Array = quer[k]
		var t := Transform3D(Basis(Vector3.UP, float(int(p[3]) & 3) * PI / 2.0), Vector3(float(p[1]), 0.0, float(p[2])))
		var y0: float = _piso(t.origin) - 0.5
		for pc in _B.get("pecas", []):
			if pc is Dictionary and str(pc.get("m", "")) == "cid_estabulo" and absf(float(pc.x) - t.origin.x) < 0.05 and absf(float(pc.z) - t.origin.z) < 0.05:
				y0 = float(pc.get("y", y0))
		var l := []
		var baias: Array = m.P.dados.get("cidade", {}).get("estabulo", {}).get("baias", [])
		for i in baias.size():
			var c: Node3D = cena.instantiate()
			add_child(c)
			c.transform = t * Transform3D(Basis(Vector3.UP, 0.12 * float(i - 1)), Vector3(float(baias[i][0]), 0.0, float(baias[i][1])))
			c.position.y = y0 + 0.1
			if m.has_method("pintar"):
				m.pintar(c, false)
			var an: AnimationPlayer = c.find_child("AnimationPlayer", true, false)
			if an != null and an.has_animation("parada"):
				an.get_animation("parada").loop_mode = Animation.LOOP_LINEAR
				an.play("parada")
				an.seek(float(i) * 0.7, true)
				an.speed_scale = 0.85 + float(i) * 0.08
			l.append(c)
		_estabulos[k] = l
		_marca("cv:estabulo", t0)
