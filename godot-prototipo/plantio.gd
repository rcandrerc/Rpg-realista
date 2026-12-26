extends Node3D
# Árvores plantadas pelos jogadores (André 2026-11-16, entrega 3 do plantio; regras em shared/plantio.js). O servidor
# manda cada árvore uma vez, quando chego perto: [id, tipo, x, z, giro, escala, s até ficar adulta]; a que foi cortada
# inteira vem como [id]. Ela cresce aqui sozinha pelo relógio (muda, jovem, adulta). Muda e jovem não mostram o botão
# de cortar; a adulta entra na coleta como as outras árvores e cai do mesmo jeito (queda_arvore.gd).
# Modelos (André 2026-11-16 escolheu na foto lado a lado): Stylized Nature (Quaternius) em cenario3d/arv_<tipo>.glb, com a
# casca e a folha já pintadas (ferramentas/cenario/preparar.mjs). Sem o .glb, cai nas árvores da mata com a cor do tipo.

var m # main.gd
var arvores := {} # id -> {o (coletável do trabalho.gd), no: Node3D, partes: [MeshInstance3D], sc, ate (m.tempo), total, fase}
var _mats := {} # "copa_tipo" / "tronco_tipo" -> material
var _t := 0.0
const ESCALA_FASE := [0.2, 0.55, 1.0] # muda, jovem, adulta
const LONGE := 80.0 # m: como a mata
const TOCO_FICA := 9.0 # s do corte até o toco sumir (a queda leva ~5 s)
const ALTURA := {"betula": 7.5, "carvalho": 7.0, "pinheiro": 9.0, "macieira": 5.5, "cerejeira": 6.0, "antiga": 12.0} # m adulta
var _modelos := {} # tipo -> [{mesh, t}] (arv_<tipo>.glb, já na altura certa e com o pé no chão)
var _maca_mesh: Mesh
var _maca_mat: Material

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	m.terreno.chao_mudou.connect(chao_mudou_areas)
	if m.get("hud") != null: # no fim da lista do HUD (os índices de cima são usados em mostrar_build)
		m.hud._botao("remover_arvore", Vector2(685, 330), 28, "remover_arvore", m.hud.COR_TROCA)
		m.hud.botoes[-1].oculto = true

# a foto do servidor (online.gd)
func atualizar(lista: Array) -> void:
	for v in lista:
		if not (v is Array) or v.is_empty():
			continue
		var id := str(v[0])
		if v.size() == 1:
			tirar(id)
		elif v.size() == 2: # longe (server/visao.js plantaSai): sai do app sem cair; na volta o servidor manda de novo
			soltar(id)
		elif v.size() >= 7 and not arvores.has(id):
			botar(id, str(v[1]), float(v[2]), float(v[3]), float(v[4]), float(v[5]), float(v[6]))

# o chão mudou de altura (aviso terreno.chao_mudou; André 2026-11-23: "as árvores também" voando): as árvores
# plantadas dessas áreas descem ou sobem junto com o chão
func chao_mudou_areas(areas: Array) -> void:
	for id in arvores:
		var no = arvores[id].get("no")
		if no is Node3D and is_instance_valid(no) and _em_alguma(areas, Vector2(no.position.x, no.position.z)):
			no.position.y = m.terreno.altura(no.position.x, no.position.z)
			_acertar_y(arvores[id], no.position.y)

static func _em_alguma(areas: Array, p: Vector2) -> bool:
	for r: Rect2 in areas:
		if r.has_point(p):
			return true
	return false

# o coletável acompanha o chão: o corte só vale se a diferença de altura com o herói for menor que 1,5 m (trabalho.gd) e o
# toco nasce na altura de o.pos (queda_arvore.gd). Sem isso a árvore da base nivelada ficava incortável e o toco flutuava.
func _acertar_y(a: Dictionary, y: float) -> void:
	var o = a.get("o")
	if o is Dictionary:
		if m.trabalho.queda.caida(o.id):
			m.trabalho.queda.toco_acompanha(o.id, y - o.pos.y)
		o.pos.y = y

func tipos() -> Dictionary:
	return m.P.dados.get("arvoresPlantio", {})

func botar(id: String, s: String, x: float, z: float, ry: float, sc: float, falta: float) -> void:
	var T: Dictionary = tipos().get(s, {})
	var v := int(T.get("v", 0))
	var y: float = m.terreno.altura(x, z)
	var no := Node3D.new()
	no.position = Vector3(x, y, z)
	no.rotation.y = ry
	add_child(no)
	var partes: Array = []
	var modelo := _modelo(s)
	for p in modelo:
		var mi := MeshInstance3D.new()
		mi.mesh = p.mesh
		mi.transform = Transform3D(Basis().scaled(Vector3.ONE * sc), Vector3.ZERO) * p.t
		mi.visibility_range_end = LONGE
		mi.visibility_range_end_margin = 6.0
		_casca_da_mata(mi, s)
		no.add_child(mi)
		partes.append(mi)
	if modelo.is_empty():
		for parte in ["tronco", "copa"]:
			var mesh: Mesh = m._malhas_mata.get("%s_%d" % [parte, v])
			if mesh == null:
				continue
			var mi := MeshInstance3D.new()
			mi.mesh = mesh
			mi.material_override = _material(parte, s, T, mesh)
			mi.visibility_range_end = LONGE
			mi.visibility_range_end_margin = 6.0
			mi.scale = Vector3.ONE * sc
			no.add_child(mi)
			partes.append(mi)
	var macas: Array = []
	if s == "macieira" and not modelo.is_empty():
		macas = _macas(no, id, sc)
		partes.append_array(macas)
	var o := {"id": id, "tipo": "arvore", "pos": Vector3(x, y, z), "r": 0.32 * sc, "cargas": -1, "volta_ate": -1.0, "plantada": true}
	var a := {"o": o, "no": no, "partes": partes, "sc": sc, "ate": m.tempo + falta, "total": max(1.0, float(T.get("h", 1)) * 3600.0), "fase": -1, "macas": macas, "s": s}
	arvores[id] = a
	m.trabalho.registrar(o)
	m.trabalho.queda.registrar_partes(x, z, partes)
	_fase(a)
	if mostrando:
		_refazer_marcas()

# muda e jovem: o botão de cortar não aparece (o coletável fica "esgotado" até a hora de ficar adulta)
func _fase(a: Dictionary) -> void:
	var falta: float = a.ate - m.tempo
	var f: float = 1.0 - falta / a.total
	var fase := 2 if falta <= 0.0 else (0 if f < 0.4 else 1)
	if fase == a.fase:
		return
	a.fase = fase
	a.no.scale = Vector3.ONE * ESCALA_FASE[fase]
	if not m.trabalho.queda.caida(a.o.id):
		for mc in a.get("macas", []):
			mc.visible = fase == 2 # maçã só na adulta
	if fase < 2:
		a.o.cargas = 0
		a.o.volta_ate = a.ate
	elif not m.trabalho.queda.caida(a.o.id):
		a.o.cargas = -1
		a.o.volta_ate = -1.0

# arv_<tipo>.glb: as malhas com a posição de cada uma, na altura de ALTURA e com o pé no chão (uma vez por tipo)
func _modelo(s: String) -> Array:
	if _modelos.has(s):
		return _modelos[s]
	var l: Array = []
	var arq := "res://cenario3d/arv_%s.glb" % s
	if ResourceLoader.exists(arq):
		var cena: Node3D = (load(arq) as PackedScene).instantiate()
		var caixa := AABB()
		var primeiro := true
		for mi in cena.find_children("*", "MeshInstance3D", true, false):
			var t := Transform3D()
			var q: Node = mi
			while q != cena and q != null:
				t = (q as Node3D).transform * t
				q = q.get_parent()
			var b: AABB = t * (mi as MeshInstance3D).get_aabb()
			caixa = b if primeiro else caixa.merge(b)
			primeiro = false
			l.append({"mesh": (mi as MeshInstance3D).mesh, "t": t})
		cena.free()
		if not l.is_empty() and caixa.size.y > 0.01:
			var k: float = float(ALTURA.get(s, 7.0)) / caixa.size.y
			var ajuste := Transform3D(Basis().scaled(Vector3.ONE * k), Vector3(0, -caixa.position.y * k, 0))
			for p in l:
				p.t = ajuste * p.t
			_modelos[s + "_caixa"] = Vector3(max(caixa.size.x, caixa.size.z) * k, caixa.size.y * k, 0)
	_modelos[s] = l
	if m.get("trabalho") != null and m.trabalho.get("queda") != null and m.trabalho.queda.has_method("prever"): # as contas do toco desta espécie já saem no fundo
		m.trabalho.queda.prever(l.map(func(p): return p.mesh))
	return l

# Casca da mata nas plantadas (André 2026-12-19, teste: "se não gostar a gente volta"): a casca desenhada do .glb
# (Quaternius) troca pela das árvores que nascem sozinhas (bark_brown_02, o mesmo material pintado do tronco da mata,
# com a mesma cor e o mesmo clarear). Bétula (a branca) leva o mesmo material e o mesmo jeito de casca, mas na versão
# branca (cenario3d/casca_branca.jpg, a mesma foto em creme). Para desfazer: CASCA_DA_MATA = false.
const CASCA_DA_MATA := true
const CASCA_BRANCA := {"betula": true}
const CASCA_ESCALA := 0.5 # o UV do .glb anda 1 por ~0,55 m; a casca da mata repete a cada ~1,3 m de altura
var _cascas := {} # "mata" / "branca" -> material
func _casca_da_mata(mi: MeshInstance3D, s: String) -> void:
	if not CASCA_DA_MATA or mi.mesh == null:
		return
	for i in mi.mesh.get_surface_count():
		var orig = mi.mesh.surface_get_material(i)
		if orig == null or not str(orig.resource_name).begins_with("Bark"):
			continue
		var mt = _casca("branca" if CASCA_BRANCA.has(s) else "mata")
		if mt != null:
			mi.set_surface_override_material(i, mt)

func _casca(k: String) -> Material:
	if _cascas.has(k):
		return _cascas[k]
	var base = null
	for chave in m._malhas_mata:
		if str(chave).begins_with("tronco_"):
			base = (m._malhas_mata[chave] as Mesh).surface_get_material(0)
			break
	var mt = null
	if base is BaseMaterial3D:
		mt = base.duplicate()
		mt.uv1_scale = Vector3(CASCA_ESCALA, CASCA_ESCALA, 1.0)
		mt.vertex_color_use_as_albedo = false
		if k == "branca":
			var tx := load("res://cenario3d/casca_branca.jpg") as Texture2D
			if tx == null:
				mt = null
			else:
				mt.albedo_texture = tx
				mt.albedo_color = Color.WHITE
	_cascas[k] = mt
	return mt

# maçãs vermelhas na copa da macieira (o sorteio sai do id: todo mundo vê igual)
func _macas(no: Node3D, id: String, sc: float) -> Array:
	if _maca_mesh == null:
		var esf := SphereMesh.new()
		esf.radius = 0.14
		esf.height = 0.28
		esf.radial_segments = 8
		esf.rings = 4
		_maca_mesh = esf
		var mt := StandardMaterial3D.new()
		mt.albedo_color = Color("c8261e")
		mt.roughness = 0.45
		mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		_maca_mat = mt
	var cx: Vector3 = _modelos.get("macieira_caixa", Vector3(4, 5.5, 0))
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(id)
	var l: Array = []
	for i in 14:
		var ang := rng.randf() * TAU
		var y := cx.y * rng.randf_range(0.5, 0.85) * sc
		var r := cx.x * 0.36 * rng.randf_range(0.75, 1.0) * sc
		var mi := MeshInstance3D.new()
		mi.mesh = _maca_mesh
		mi.material_override = _maca_mat
		mi.position = Vector3(cos(ang) * r, y, sin(ang) * r)
		mi.visibility_range_end = 60.0
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		no.add_child(mi)
		l.append(mi)
	return l

func _material(parte: String, s: String, T: Dictionary, mesh: Mesh) -> Material:
	var k := parte + "_" + s
	if not _mats.has(k):
		var base = mesh.surface_get_material(0)
		var chave := "copa" if parte == "copa" else "tronco"
		var cor: Color = Color(str(T[chave])) if T.has(chave) else Color.WHITE
		if base is BaseMaterial3D:
			var mt: BaseMaterial3D = base.duplicate()
			mt.vertex_color_use_as_albedo = false
			mt.albedo_color = mt.albedo_color * cor
			_mats[k] = mt
		else:
			_mats[k] = base
	return _mats[k]

# cortada (o servidor manda [id]): cai como as outras, o toco fica uns segundos e some (André 2026-11-16: "não é
# simplesmente sumir"). Se o [id] chegou antes do evento da queda, ela cai aqui mesmo.
func tirar(id: String) -> void:
	var a = arvores.get(id)
	if a == null:
		return
	arvores.erase(id)
	if mostrando:
		_refazer_marcas.call_deferred()
	if a.fase < 2 and a.ate - m.tempo > 1.0: # removida antes de crescer (removerArvore): sai com a terra mexida, sem cair nem deixar toco
		_sumir(a)
		return
	var q = m.trabalho.queda
	if not q.caida(id):
		q.derrubar(a.o, null, true)
	a.o.cargas = 0 # sem botão de cortar enquanto o toco está lá
	a.o.volta_ate = m.tempo + 1e9
	get_tree().create_timer(TOCO_FICA).timeout.connect(_sumir.bind(a))

# a árvore ficou longe (André 2026-12-23: "tirar o limite mas sem afetar performance"; regra: nada longe fica montado no
# celular): some na hora, sem cair nem deixar toco, e sai da lista de cortar. O servidor esqueceu que mandou (visao.js):
# se o herói voltar, ela vem de novo, com o tempo que falta para ficar adulta
func soltar(id: String) -> void:
	var a = arvores.get(id)
	if a == null:
		return
	arvores.erase(id)
	if mostrando:
		_refazer_marcas.call_deferred()
	_sumir(a)

func _sumir(a: Dictionary) -> void:
	if a.get("sumiu", false): # já saiu (soltar antes do fim do toco): não mexe na que voltou com o mesmo id
		return
	a.sumiu = true
	m.trabalho.esquecer(a.o)
	m.trabalho.queda.tirar(a.o.id, a.o.pos.x, a.o.pos.z, a.partes)
	if is_instance_valid(a.no):
		a.no.queue_free()

# muda vira jovem e jovem vira adulta: confere de 2 em 2 s (a ida até a área ou o quadrado, a cada quadro)
func _process(dt: float) -> void:
	_t_perto -= dt
	if _t_perto <= 0.0:
		_t_perto = 0.25
		_ver_remover()
	if mostrando or indo_area != null or _alvo_terreno != null:
		_modo_passo()
	_t -= dt
	if _t > 0.0:
		return
	_t = 2.0
	var hp: Vector3 = m.heroi.position if m.heroi != null else Vector3.ZERO
	for a in arvores.values():
		if a.fase < 2:
			_fase(a)
		# o chão mudou embaixo dela (base nivelada, estrada...): acompanha (André 2026-11-23: "as árvores também" voando)
		var no = a.get("no")
		if no is Node3D and is_instance_valid(no) and a.get("o") and m.trabalho.queda.caida(a.o.id):
			# cortada, o toco fica: se o chão mudou (base nivelada), o toco acompanha
			var yc: float = m.terreno.chao_relevo(no.position.x, no.position.z)
			if absf(a.o.pos.y - yc) > 0.3 and absf(m.terreno.altura(no.position.x, no.position.z) - yc) < 0.05:
				_acertar_y(a, yc)
			continue
		if no is Node3D and is_instance_valid(no) and Vector2(no.position.x - hp.x, no.position.z - hp.z).length_squared() < LONGE * LONGE:
			var y: float = m.terreno.chao_relevo(no.position.x, no.position.z)
			if absf(no.position.y - y) > 0.3 and absf(m.terreno.altura(no.position.x, no.position.z) - y) < 0.05:
				no.position.y = y
				_acertar_y(a, y)

# ---------- remover a árvore que ainda cresce (André 2026-12-26: "remover árvore antes do tempo caso ela esteja em algum
# lugar inapropriado... quero um aviso alertando qd fizer isso") ----------
# Só o botão, ao lado dela, e o aviso; a regra é do servidor (shared/plantio.js removerArvore): qualquer lugar, menos a
# cidade de outro clã; gasta PLANTIO.remover de vigor e não devolve a semente.
const PERTO_REMOVER := 2.0 # m da muda ao herói
var _t_perto := 0.0
var _perto_id := "" # a muda ao alcance ("" = nenhuma)

func _ver_remover() -> void:
	if m.get("hud") == null or m.heroi == null:
		return
	_perto_id = _muda_perto()
	m.hud.mostrar_botao("remover_arvore", _perto_id != "")

func _muda_perto() -> String:
	if arvores.is_empty() or mostrando or m.h.morto > 0.0 or m.mov.esc != null or not m.mov.veiculo.is_empty():
		return ""
	var hp: Vector3 = m.heroi.position
	var melhor := ""
	var md := PERTO_REMOVER * PERTO_REMOVER
	for id in arvores:
		var a: Dictionary = arvores[id]
		if a.fase >= 2:
			continue
		var p: Vector3 = a.o.pos
		var d := (p.x - hp.x) * (p.x - hp.x) + (p.z - hp.z) * (p.z - hp.z)
		if d < md and absf(p.y - hp.y) < 1.5:
			md = d
			melhor = id
	if melhor != "" and m.base_cla != null:
		var p: Vector3 = arvores[melhor].o.pos
		var B: Dictionary = m.base_cla.cidade_em(p.x, p.z)
		if not B.is_empty() and str(B.k) != str(m.base_cla.meu): # a árvore da cidade é só do clã dela
			return ""
	return melhor

func pedir_remover() -> void:
	var a = arvores.get(_perto_id)
	if a == null or a.fase >= 2:
		return
	var custo := int(m.P.dados.get("plantio", {}).get("remover", 5))
	if m.P.vigor() < custo:
		m.hud.aviso(Idioma.t("Sem vigor: remover a árvore gasta %d") % custo)
		return
	var id := _perto_id
	var nome_a := Idioma.frase(str(tipos().get(a.s, {}).get("nome", "Árvore")))
	m.menu.confirmar(Idioma.t("Remover árvore?"),
		Idioma.t("%s ainda está crescendo. Se remover agora, você perde a semente e não ganha lenha. Gasta %d de vigor.") % [nome_a, custo],
		Idioma.t("Remover"), func(): m.rede("removerArvore", {"no": id}), true)

# plantou (evento do servidor): terra mexida e o som da mão na terra
func plantou(ev: Dictionary) -> void:
	var x := float(ev.get("x", 0.0))
	var z := float(ev.get("z", 0.0))
	m.fx.poeira(x, z, 0.6, 6, "7a5c3e", "a88a62")
	m.sons.tocar("pano", -6.0, 0.05, Vector3(x, m.terreno.altura(x, z), z))

# ---------- onde plantar (André 2026-11-16) ----------
# Um jeito só de plantar (André 23:54: "o menu de árvore e o menu de plantação fossem iguais"): na área de plantio abre
# o mesmo menu da Fazenda do terreno (construcao.gd, só com as mudas); escolhe a muda, mira o quadrado de 4 m e o
# Plantar leva o herói até ele e planta. O botão Plantar da semente, longe, leva o herói pela estrada até a área mais
# perto (andar cancela, como no "Ir para") e lá abre a Fazenda. No terreno, o botão da semente planta perto do herói.
# Com a Fazenda aberta na área, os quadrados de 4 m aparecem no chão: amarelo livre, vermelho com árvore.
const Idioma := preload("res://idioma.gd")
const SHADER_MARCA := preload("res://marca_fazenda.gdshader")
const Q := 4.0 # m do quadrado (PLANTIO.quadrado)
const RAIO_MODO := 16.0 # m em volta do herói com os quadrados desenhados (e até onde a mira vai na área)
const PERTO_AREA := 10.0 # m: com um quadrado livre tão perto, abre a Fazenda sem andar
const COR_Q := {"livre": Color(1.0, 0.86, 0.45), "ocupado": Color(1.0, 0.42, 0.36)}
var mostrando := false # quadrados no chão (Fazenda aberta no chão de plantar)
var semente := ""
var indo_area = null # Vector2 (m) do quadrado de destino, andando pela estrada
var _marcas := {} # Vector2i -> MeshInstance3D
var _centro_marcas := Vector2(INF, INF)
var _mats_q := {}

# Onde dá para plantar (André 2026-12-19: o mapa inteiro é área de plantio, menos a 2 m de construção e 1 m de estrada,
# fora de vila e cidade): um bit por quadrado de 4 m (habilidades.json plantio.mapa, o mesmo de shared/plantio-mapa.js).
# Antes eram as áreas do mapa v6 num dicionário; agora o bit é lido direto (73 mil quadrados não cabem num dicionário
# sem pesar no celular)
var _bits := PackedByteArray()
var _mi0 := 0
var _mk0 := 0
var _mni := -1 # -1: ainda não leu
var _mnk := 0
func _chao(q: Vector2i) -> bool:
	if _mni < 0:
		var M: Dictionary = m.P.dados.get("plantio", {}).get("mapa", {})
		_bits = Marshalls.base64_to_raw(str(M.get("b64", "")))
		_mi0 = int(M.get("i0", 0))
		_mk0 = int(M.get("k0", 0))
		_mni = int(M.get("ni", 0))
		_mnk = int(M.get("nk", 0))
	var a := q.x - _mi0
	var b := q.y - _mk0
	if a < 0 or b < 0 or a >= _mni or b >= _mnk:
		return false
	var p := b * _mni + a
	return (p >> 3) < _bits.size() and (_bits[p >> 3] & (1 << (p & 7))) != 0

# o quadrado q é chão de plantar? (André 2026-11-23: dentro da base de qualquer clã não é: o servidor recusa,
# shared/plantio.js naBaseCla)
func tem(q: Vector2i) -> bool:
	if _na_minha_cidade(q):
		return true
	if not _chao(q):
		return false
	return m.base_cla == null or m.base_cla.base_em((q.x + 0.5) * Q, (q.y + 0.5) * Q).is_empty()

# por que o quadrado q não é de plantar (o mesmo motivo do servidor, shared/plantio.js quadradoParaPlantar). André
# 2026-12-24: na fazenda, o aviso antigo ("plante longe de construção, estrada, vila e água") confundia
func motivo_fora(q: Vector2i) -> String:
	if _chao(q):
		return "Aqui é a cidade de outro clã: plante na terra da sua cidade ou nas fazendas"
	return "Aqui não é a fazenda: marque só os quadrados verdes"

# quadrados com árvore plantada (as que eu conheço: as de perto)
func _ocupados() -> Dictionary:
	var o := {}
	for a in arvores.values():
		var p: Vector3 = a.o.pos
		if bool(tipos().get(a.get("s", ""), {}).get("grande", false)):
			var i := roundi(p.x / Q) - 1
			var k := roundi(p.z / Q) - 1
			for d in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1)]:
				o[Vector2i(i, k) + d] = true
		else:
			o[Vector2i(floori(p.x / Q), floori(p.z / Q))] = true
	return o

static func _meio(q: Vector2i) -> Vector2:
	return Vector2(q.x * Q + Q * 0.5, q.y * Q + Q * 0.5)

# onde fica o tronco no quadrado q (o mesmo sorteio de shared/plantio.js lugarNoQuadrado)
func lugar(q: Vector2i, grande := false) -> Vector2:
	var h: int = ((q.x * 73856093) ^ (q.y * 19349663)) & 0xFFFFFFFF
	var solto := float(m.P.dados.get("plantio", {}).get("solto", 0.8))
	var base := Q if grande else Q * 0.5
	return Vector2(q.x * Q + base + (float(h & 255) / 255.0 * 2.0 - 1.0) * solto, q.y * Q + base + (float((h >> 8) & 255) / 255.0 * 2.0 - 1.0) * solto)

# árvore nativa ou pedra perto demais do tronco deste quadrado? O servidor recusa ("Perto demais de outra árvore ou pedra"),
# então o quadrado não pode aparecer livre nem ser escolhido (André 2026-11-22)
func perto_de_nativa(q: Vector2i, grande := false) -> bool:
	if m.mov == null:
		return false
	var folga := float(m.P.dados.get("plantio", {}).get("folga", 1.6))
	var l := lugar(q, grande)
	for o in m.mov.perto_na_mata(l.x, l.y):
		if Vector2(float(o.x) - l.x, float(o.z) - l.y).length() < float(o.r) + folga:
			return true
	return false

func _semente_grande() -> bool:
	return bool(tipos().get(semente, {}).get("grande", false))

# o quadrado livre de plantar mais perto do herói, em anéis até RAIO_BUSCA m (antes olhava a lista inteira das áreas)
const RAIO_BUSCA := 200.0
func _area_mais_perto(hp: Vector2):
	var oc := _ocupados()
	var grande := _semente_grande()
	var c0 := Vector2i(floori(hp.x / Q), floori(hp.y / Q))
	var melhor = null
	var md := INF
	var beira = null # na terra da cidade: o mais perto, mesmo na beira (cidade pequena não tem 5 x 5 livre)
	var mdb := INF
	for r in range(0, int(ceil(RAIO_BUSCA / Q)) + 1):
		if melhor != null and (r - 1) * Q > md:
			break
		for di in range(-r, r + 1):
			for dk in range(-r, r + 1):
				if maxi(absi(di), absi(dk)) != r:
					continue
				var q := c0 + Vector2i(di, dk)
				if not tem(q) or oc.has(q):
					continue
				var d := _meio(q).distance_to(hp)
				if d >= md or perto_de_nativa(q, grande):
					continue
				# André 2026-12-24 (app 5803): fazenda cheia mandava para um quadrado solto da beira (perto da vila), onde a
				# grade abria e não plantava. Na fazenda, só quadrado bem dentro; sem ele, a fazenda está cheia
				if d < mdb and _na_minha_cidade(q):
					mdb = d
					beira = q
				# André 2026-12-24 (app 5754): o herói parava na beira da fazenda colada na vila, onde quase todo
				# quadrado em volta é de fora (vila, estrada), e o toque dava "aqui não dá para plantar". Agora vai
				# para um quadrado BEM DENTRO: pelo menos DENTRO_MIN dos 25 quadrados em volta (5 x 5) são de plantar
				if _dentro(q) < DENTRO_MIN:
					continue
				md = d
				melhor = q
	return melhor if melhor != null else beira

const DENTRO_MIN := 20
const ABRE_PERTO := 16.0 # m: quadrado livre a isso do herói, ao chegar, abre a grade
const PERTO_FAZENDA := 95.0 # m do meio da fazenda (raio 90 em FAZENDAS_PLANTIO): dentro dela ou do lado
func _dentro(q: Vector2i) -> int:
	var n := 0
	for a in range(-2, 3):
		for b in range(-2, 3):
			if tem(q + Vector2i(a, b)):
				n += 1
	return n

func _no_meu_terreno(hp: Vector2) -> bool:
	var c: Dictionary = m.minimapa._minha_casa() if m.minimapa else {}
	return not c.is_empty() and hp.x >= c.x0 and hp.x <= c.x1 and hp.y >= c.z0 and hp.y <= c.z1

# o quadrado q (4 m) cabe na terra da cidade do meu clã? (André 2026-12-24: "só existe terreno do clã"; e "era clicando
# e puxando": a terra da cidade entra no MESMO grid verde da fazenda, toca/arrasta, Salvar e o herói planta tudo.
# O servidor confere cada quadrado: shared/plantio.js cidadeParaPlantar, longe da Casa do Governador, prédio e estrada)
var _cid_quadro := -1
var _cid_c := Vector2.ZERO
var _cid_r := 0.0 # 0 = sem cidade
var _cid_seco := {} # quadrado -> fora da água (shared/base.js aguaNoRet)
func _na_minha_cidade(q: Vector2i) -> bool:
	var f := Engine.get_process_frames()
	if f != _cid_quadro: # a cidade lida uma vez por quadro (tem() roda em milhares de quadrados)
		_cid_quadro = f
		_cid_r = 0.0
		var bc = m.get("base_cla")
		if bc != null and str(bc.meu) != "":
			var B: Dictionary = bc.minha()
			var ci = B.get("cid")
			if ci is Dictionary and float(ci.get("raio", 0)) > 0.0:
				_cid_r = float(ci.raio) - 0.5
				_cid_c = Vector2(float(B.x), float(B.z))
	if _cid_r <= 0.0:
		return false
	for p in [Vector2(q.x, q.y), Vector2(q.x + 1, q.y), Vector2(q.x, q.y + 1), Vector2(q.x + 1, q.y + 1)]:
		if (p * Q).distance_to(_cid_c) > _cid_r:
			return false
	if not _cid_seco.has(q): # a água não muda: a conta de cada quadrado vale para sempre
		_cid_seco[q] = not m.construcao._agua_no_ret(Rect2(q.x * Q, q.y * Q, Q, Q))
	return _cid_seco[q]

# botão Plantar da mochila (semente de árvore)
func plantar(s: String) -> void:
	if not m.on():
		m.hud.aviso("Plantar árvore só funciona online")
		return
	if m.heroi == null:
		return
	semente = s
	var hp := Vector2(m.heroi.position.x, m.heroi.position.z)
	if _no_meu_terreno(hp): # no terreno: planta perto do herói (o servidor escolhe o quadrado)
		m.rede("plantarArvore", {"s": s, "x": hp.x, "z": hp.y})
		return
	# André 2026-12-24: em cima da terra de outra cidade dentro da fazenda o martelo só apagava; agora o Plantar diz por quê
	# (as cidades em cima das fazendas mudam sozinhas: shared/cidade.js tirarDaFazenda)
	var fz0 := _fazenda_mais_perto(hp)
	if m.base_cla != null and not fz0.is_empty() and hp.distance_to(fz0.p) < PERTO_FAZENDA and not _na_minha_cidade(Vector2i(floori(hp.x / Q), floori(hp.y / Q))) \
			and not m.base_cla.base_em(hp.x, hp.y).is_empty():
		m.hud.aviso("Aqui é a cidade de outro clã: plante na terra da sua cidade ou nas fazendas")
		return
	var q = _area_mais_perto(hp)
	_segunda_ida = false
	_alvo_terreno = null
	if q != null and _meio(q).distance_to(hp) <= PERTO_AREA: # quadrado livre do lado: abre a grade aqui
		indo_area = null
		m.construcao.abrir_area(s)
		return
	if q != null and _na_minha_cidade(q): # terra da cidade do clã: vai até o quadrado livre
		if m.rota:
			m.rota.ir(m.rota.planejar_perto(_meio(q)), "Indo para um lugar de plantar")
			indo_area = _meio(q)
		return
	var f := _fazenda_mais_perto(hp)
	if f.is_empty() or m.rota == null:
		m.hud.aviso("Planta-se só nas fazendas da Clareira e do Juncal ou na terra da sua cidade")
		return
	# André 2026-12-24 (app 5803): fazenda cheia não manda para outro lugar ("tem que deixar só na fazenda mesmo")
	if q == null and hp.distance_to(f.p) < PERTO_FAZENDA:
		m.hud.aviso(str(f.nome) + " está cheia: corte uma árvore adulta lá para abrir espaço")
		return
	# André 2026-12-24 (app 5778): "colocar bem no meio": o herói vai para o MEIO da fazenda mais perto; lá, com as árvores
	# de lá conhecidas, abre a grade ou vai ao quadrado livre de dentro (_chegou_area)
	if hp.distance_to(f.p) >= ABRE_PERTO:
		m.hud.aviso("Indo para a " + str(f.nome))
		m.rota.ir(m.rota.planejar_perto(f.p), "Indo para a " + str(f.nome))
		indo_area = f.p
	else:
		_chegou_area(hp)

# as fazendas de plantio (shared/dados.js FAZENDAS_PLANTIO: mudou lá, mude aqui): só nelas e na terra da cidade se planta
const FAZENDAS := [["Fazenda da Clareira", Vector2(-106, -83)], ["Fazenda do Juncal", Vector2(-34, 649)]]
func _fazenda_mais_perto(hp: Vector2) -> Dictionary:
	var r := {}
	for f in FAZENDAS:
		if r.is_empty() or hp.distance_to(f[1]) < hp.distance_to(r.p):
			r = {"nome": f[0], "p": f[1]}
	return r

# tem quadrado de plantar perto do ponto? (o martelo do topo abre a Fazenda aqui)
func area_perto(p: Vector2, raio := PERTO_AREA) -> bool:
	var n := int(ceil(raio / Q))
	var c0 := Vector2i(floori(p.x / Q), floori(p.y / Q))
	for di in range(-n, n + 1):
		for dk in range(-n, n + 1):
			var q := c0 + Vector2i(di, dk)
			if _meio(q).distance_to(p) <= raio and tem(q):
				return true
	return false

# Fazenda do terreno ou da área (construcao.gd): o herói anda até o quadrado escolhido e planta ali
var _alvo_terreno = null # Vector2i do quadrado (o de cima à esquerda na árvore antiga)
func plantar_no_quadrado(s: String, q: Vector2i) -> void:
	indo_area = null
	semente = s
	_alvo_terreno = q

func _destino() -> Vector2:
	var grande: bool = bool(tipos().get(semente, {}).get("grande", false))
	return Vector2(_alvo_terreno.x + 1, _alvo_terreno.y + 1) * Q if grande else _meio(_alvo_terreno)

func mostrar_quadrados(v: bool) -> void:
	mostrando = v
	_centro_marcas = Vector2(INF, INF)
	_refazer_marcas()

func _modo_passo() -> void:
	if m.heroi == null:
		return
	var hp := Vector2(m.heroi.position.x, m.heroi.position.z)
	if _alvo_terreno != null:
		if m.hud.mover.length() > 0.15: # mexeu no joystick: para de ir
			_alvo_terreno = null
		elif hp.distance_to(_destino()) < 1.4:
			var c := _meio(_alvo_terreno)
			_alvo_terreno = null
			m.rede("plantarArvore", {"s": semente, "x": c.x, "z": c.y, "q": 1})
	if indo_area != null and m.rota and not m.rota.ativo: # a ida pela estrada acabou: chegou (ou o jogador andou)
		# a ida pode parar no "mais perto que deu" (cerca, árvore, gente no meio): com quadrado livre perto, abre igual
		var chegou: bool = hp.distance_to(indo_area) < 14.0 or area_perto(hp, 16.0)
		indo_area = null
		if chegou:
			_chegou_area(hp)
	if mostrando and hp.distance_to(_centro_marcas) > 3.0:
		_refazer_marcas()

# chegou na fazenda (o meio dela): com quadrado livre perto, abre a grade; senão vai ao quadrado livre mais perto DENTRO da
# fazenda (agora o celular já conhece as árvores de lá); sem nenhum, avisa que está cheia (André 2026-12-24: "tem que
# deixar só na fazenda mesmo")
var _segunda_ida := false
func _chegou_area(hp: Vector2) -> void:
	var q = _area_mais_perto(hp)
	if q != null and _meio(q).distance_to(hp) <= ABRE_PERTO:
		_segunda_ida = false
		m.construcao.abrir_area(semente)
		return
	var f := _fazenda_mais_perto(hp)
	if q == null or _segunda_ida or m.rota == null or (not f.is_empty() and _meio(q).distance_to(f.p) > PERTO_FAZENDA and not _na_minha_cidade(q)):
		_segunda_ida = false
		m.hud.aviso((str(f.nome) if not f.is_empty() else "A fazenda") + " está cheia: corte uma árvore adulta lá para abrir espaço")
		return
	_segunda_ida = true
	m.rota.ir(m.rota.planejar_perto(_meio(q)), "Indo para um lugar livre da fazenda")
	indo_area = _meio(q)

# o herói vai até o quadrado escolhido (main.direcao_joystick)
func andando() -> bool:
	return _alvo_terreno != null

func direcao_auto() -> Vector3:
	var a: Vector2 = _destino() - Vector2(m.heroi.position.x, m.heroi.position.z)
	if a.length() < 0.05:
		return Vector3.ZERO
	return Vector3(a.x, 0, a.y).normalized() * (0.5 if a.length() > 0.8 else 0.3)

func _mat_q(estado: String) -> ShaderMaterial:
	if not _mats_q.has(estado):
		var sm := ShaderMaterial.new()
		sm.shader = SHADER_MARCA
		sm.set_shader_parameter("cor", COR_Q[estado])
		_mats_q[estado] = sm
	return _mats_q[estado]

func _refazer_marcas() -> void:
	for q in _marcas:
		_marcas[q].queue_free()
	_marcas.clear()
	if not mostrando or m.heroi == null:
		return
	var hp := Vector2(m.heroi.position.x, m.heroi.position.z)
	_centro_marcas = hp
	var oc := _ocupados()
	var grande := _semente_grande()
	var n := int(ceil(RAIO_MODO / Q))
	var c0 := Vector2i(floori(hp.x / Q), floori(hp.y / Q))
	for di in range(-n, n + 1):
		for dk in range(-n, n + 1):
			var q := c0 + Vector2i(di, dk)
			if _meio(q).distance_to(hp) > RAIO_MODO or not tem(q):
				continue
			var c := _meio(q)
			var mi := MeshInstance3D.new()
			var pm := PlaneMesh.new()
			pm.size = Vector2(Q * 0.94, Q * 0.94)
			mi.mesh = pm
			mi.material_override = _mat_q("ocupado" if oc.has(q) or perto_de_nativa(q, grande) else "livre")
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.position = Vector3(c.x, m.terreno.altura(c.x, c.y) + 0.06, c.y)
			add_child(mi)
			_marcas[q] = mi
