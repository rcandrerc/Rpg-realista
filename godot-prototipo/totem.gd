extends Node
# Totens de teleporte (André 2026-11-10, escolheu "Só os 7 principais"; TOTENS em shared/dados.js, que vem em
# habilidades.json). Cada totem é uma plataforma de pedra octogonal com um obelisco de runas azuis e um cristal que
# flutua em cima. Passar perto a pé descobre o totem (fica na conta, prog.totens) e marca ali o lugar de renascer
# (prog.totem). Perto da pedra aparece o botão Falar (conversa.gd trata o totem como um NPC): a janela lista os outros
# totens com a taxa; tocar num descoberto começa a viagem (canalização da casinha, volta_vila.gd). Em volta é área
# segura (monstro não persegue nem bate) e a vida volta mais rápido. Online quem decide é o servidor (Simulacao.irTotem);
# sem internet esta mesma conta vale aqui.
# Desempenho (André prefere FPS a enfeite): 6 peças por totem, sem sombra no que brilha, some a mais de ALCANCE m e a
# luz só acende perto (LUZ_PERTO m).

const TEX_PEDRA := "res://cenario3d/pilar_T_RockTrim_BaseColor.jpg"
const ALCANCE := 220.0
const LUZ_PERTO := 40.0
const COR := Color(0.35, 0.85, 1.0)
const COR_CIDADE := Color(1.0, 0.78, 0.35) # o Totem da cidade (CIDADE.predios.totem): runas douradas

var m # main.gd
var T := {"toque": 8.0, "usar": 4.0, "canal": 5.0, "ouroPorMetro": 0.8, "taxaMin": 50.0, "seguro": 15.0, "regen": 2.0, "raio": 1.75, "lista": []}
var totens: Array = [] # {t, no, cristal, luz, mats, npc, cristal_y}
# os Totens das cidades (André 2026-12-19, CIDADE.predios.totem pronto; vêm no evento "bases" pelo base_cla.gd): id "c:" + chave
# da base, cidade true, amiga = da minha raça (só esses entram em T.lista, os destinos da janela e do mapa), minha = do meu clã
var cidades: Array = []
var _fixos: Array = [] # os totens do mundo (dados.js TOTENS.lista)
var _cor := COR # a cor das runas do totem que _montar está fazendo
var _feito := false
var _t := 0.0

func _init(principal) -> void:
	m = principal
	var d = m.P.dados.get("totens")
	if d is Dictionary:
		for k in d:
			T[k] = d[k]
	_fixos = (T.lista as Array).duplicate()
	T.lista = _fixos.duplicate()

func dados(id: String) -> Dictionary:
	for t in T.lista:
		if str(t.id) == id:
			return t
	return {}

# ouro para ir de `de` (o totem de saída, ou o herói) até o totem t: o mesmo de taxaTotem no servidor (André 2026-12-19:
# o preço vai pela distância em linha reta, 0,8 de ouro por metro, de 5 em 5, mínimo taxaMin). O Totem da cidade: o mesmo
# preço, de graça para o próprio clã
func taxa(t: Dictionary, de = null) -> int:
	if t.get("cidade", false) and t.get("minha", false):
		return 0
	var o := Vector2.ZERO
	if de is Dictionary and not de.is_empty():
		o = Vector2(float(de.x), float(de.z))
	else:
		var q: Vector3 = m.heroi.position if m.heroi != null else Vector3.ZERO
		var perto_d := perto(q, float(T.usar) + 0.5)
		o = Vector2(float(perto_d.x), float(perto_d.z)) if not perto_d.is_empty() else Vector2(q.x, q.z)
	var d := o.distance_to(Vector2(float(t.x), float(t.z)))
	return int(max(float(T.taxaMin), round(d * float(T.ouroPorMetro) / 5.0) * 5.0))

func descobertos() -> Array:
	var l = m.P.prog.get("totens", [])
	return l if l is Array else []

func descoberto(id: String) -> bool:
	if id.begins_with("c:"): # o da cidade da minha raça: aberto sem precisar ir a pé
		return not dados(id).is_empty()
	return descobertos().has(id)

# o totem do mundo a até r m do ponto (só x e z), ou {} (o da cidade não é área segura nem lugar de renascer)
func perto(p: Vector3, r: float) -> Dictionary:
	for t in _fixos:
		if Vector2(float(t.x) - p.x, float(t.z) - p.z).length() < r:
			return t
	return {}

# dentro da área segura de algum totem?
func seguro(p: Vector3) -> bool:
	return not perto(p, float(T.seguro)).is_empty()

# quanto a vida volta mais rápido ali (1 = normal)
func regen_k(p: Vector3) -> float:
	return float(T.regen) if seguro(p) else 1.0

# um lugar do lado da pedra (onde o herói aparece; o servidor sorteia o dele)
func lado(t: Dictionary) -> Vector3:
	var a := randf() * TAU
	var r := float(T.raio) + 1.6 + randf() * 1.2
	var x := float(t.x) + cos(a) * r
	var z := float(t.z) + sin(a) * r
	return Vector3(x, m.terreno.altura(x, z) if m.terreno else 0.0, z)

# sem internet: onde levanta depois de cair (o totem mais perto de onde caiu, André 2026-11-24; o da vila = a praça, como antes)
func onde_renascer(padrao: Vector3, de: Vector3 = Vector3.INF) -> Vector3:
	var t := {}
	if de != Vector3.INF:
		var melhor := INF
		for o in _fixos:
			var d := Vector2(float(o.x) - de.x, float(o.z) - de.z).length()
			if d < melhor:
				melhor = d
				t = o
	else:
		t = dados(str(m.P.prog.get("totem", "")))
	if t.is_empty() or str(t.id) == "clareira":
		return padrao
	return lado(t)

# os totens vistos como NPCs da janela de conversa (conversa.gd): o botão Falar e o toque na tela
func como_npcs() -> Array:
	var l: Array = []
	for o in totens:
		if o.no.visible and (not o.t.get("cidade", false) or o.t.get("amiga", false)): # o da outra raça não conversa
			l.append(o.npc)
	return l

# ---------- os Totens das cidades ----------
# o evento "bases" chegou (base_cla.gd do_servidor): os totens prontos e inteiros de todas as cidades (pr = [t, x, z, giro,
# obra, vida, ...]); os da minha raça viram destinos
func cidades_mudaram(bases: Array, meu: String, amigas: Array) -> void:
	var nova: Array = []
	for B in bases:
		var ci = B.get("cid")
		if not (ci is Dictionary) or ci.get("gov") is Dictionary:
			continue
		for pr in ci.get("pr", []):
			if pr is Array and pr.size() >= 5 and str(pr[0]) == "totem" and float(pr[4]) <= 0.0:
				var k := str(B.k)
				nova.append({"id": "c:" + k, "nome": "Cidade %s" % str(B.get("n", "")), "x": float(pr[1]), "z": float(pr[2]), "cidade": true,
					"minha": k == meu, "amiga": k == meu or amigas.has(k), "faixa": "Totem da cidade"})
				break
	if nova == cidades:
		return
	cidades = nova
	T.lista = _fixos.duplicate()
	for c in cidades:
		if c.amiga:
			T.lista.append(c)
	if _feito:
		_montar_cidades()

# refaz as pedras dos totens das cidades (as do mundo ficam)
func _montar_cidades() -> void:
	var ficam: Array = []
	for o in totens:
		if o.t.get("cidade", false):
			o.no.queue_free()
		else:
			ficam.append(o)
	totens = ficam
	for c in cidades:
		totens.append(_montar(c))

# ---------- descobrir ----------
# sem internet: passou perto. Online: o servidor descobre e manda o evento "totem" (online.gd) só para o brilho.
func _tocar(t: Dictionary) -> void:
	if m.coberto(): # tela inicial ou carregando: descobre (e avisa) quando a capa sair
		return
	var id := str(t.id)
	var novo := not descoberto(id)
	if not novo and str(m.P.prog.get("totem", "")) == id:
		return
	if novo:
		var l := descobertos().duplicate()
		l.append(id)
		m.P.prog.totens = l
	m.P.prog.totem = id
	m.P.mudou = true
	m.hud.aviso("Totem descoberto: %s. Se cair, você renasce aqui" % t.nome if novo else "Você renasce aqui agora: %s" % t.nome)
	brilhar(id, novo)

# o totem acende forte por um instante (descobriu ou marcou o renascer)
func brilhar(id: String, novo: bool) -> void:
	for o in totens:
		if str(o.t.id) != id:
			continue
		o.surto = 1.0
		var p: Vector3 = o.no.position + Vector3(0, o.cristal_y, 0)
		if m.fx:
			m.fx.anel(p.x, p.z, 2.4, "5ad8ff", 0.8, o.no.position.y + o.topo)
		if novo:
			m.sons.tocar("nivel", -10.0, 0.0, p)

# ---------- viagem ----------
# tocou num destino na janela do totem (conversa.gd)
func ir(de: Dictionary, para: Dictionary) -> String:
	if m.h.morto > 0.0:
		return ""
	if not descoberto(str(para.id)):
		return "Esse eu ainda não conheço. Vá até lá a pé uma vez e as runas guardam o caminho."
	var c := taxa(para)
	if int(m.P.prog.get("ouro", 0)) < c:
		return "A viagem até %s custa %d de ouro. Você tem %d." % [para.nome, c, int(m.P.prog.get("ouro", 0))]
	m.conversa.fechar()
	m.volta.pedir_totem(para)
	return ""

# ---------- desenho ----------
func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:totem", us_parte)
		if us_parte >= 1000:
			L_parte.ev("totem", t0_parte)

func _process_parte(dt: float) -> void:
	if m.heroi == null or m.terreno == null:
		return
	if not _feito:
		_feito = true
		for t in _fixos:
			totens.append(_montar(t))
		for c in cidades:
			totens.append(_montar(c))
	var hp: Vector3 = m.heroi.position
	for o in totens:
		if not o.no.visible:
			continue
		# o cristal gira e sobe e desce devagar
		o.cristal.rotation.y += dt * 0.8
		o.cristal.position.y = o.cristal_y + sin(m.tempo * 1.3 + o.fase) * 0.08
		if o.surto > 0.0:
			o.surto = max(0.0, o.surto - dt * 0.6)
			_forca(o, o.forca_base + o.surto * 2.0)
	_t -= dt
	if _t > 0.0:
		return
	_t = 0.25
	for o in totens:
		var d := Vector2(float(o.t.x) - hp.x, float(o.t.z) - hp.z).length()
		var ve := d < ALCANCE
		if ve != o.no.visible:
			o.no.visible = ve
		var acesa := d < LUZ_PERTO
		if acesa != o.luz.visible:
			o.luz.visible = acesa
		var f: float = clamp(1.0 - (d - 6.0) / 30.0, 0.0, 1.0) # chegando perto as runas acendem mais
		if abs(f - o.forca_base) > 0.04:
			o.forca_base = f
			if o.surto <= 0.0:
				_forca(o, f)
		if not m.on() and d < float(T.toque) and m.h.morto <= 0.0 and not o.t.get("cidade", false):
			_tocar(o.t)

func _forca(o: Dictionary, f: float) -> void:
	for mt in o.mats:
		mt.set_shader_parameter("forca", f)
	o.luz.light_energy = 0.8 + 1.4 * f

func _pedra(tex: Texture2D, chao: float, escala: Vector2, faixa: Vector2, runas: bool) -> ShaderMaterial:
	var mt := ShaderMaterial.new()
	mt.shader = load("res://totem.gdshader")
	mt.set_shader_parameter("tex", tex)
	mt.set_shader_parameter("chao", chao)
	mt.set_shader_parameter("escala_uv", escala)
	mt.set_shader_parameter("faixa", faixa)
	mt.set_shader_parameter("runas", 1.0 if runas else 0.0)
	mt.set_shader_parameter("runa_cor", _cor)
	return mt

func _peca(pai: Node3D, malha: Mesh, mt: Material, y: float, sombra := true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = malha
	mi.material_override = mt
	mi.position.y = y
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if sombra else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	pai.add_child(mi)
	return mi

func _cilindro(r0: float, r1: float, h: float, lados: int) -> CylinderMesh:
	var c := CylinderMesh.new()
	c.bottom_radius = r0
	c.top_radius = r1
	c.height = h
	c.radial_segments = lados
	c.rings = 1
	return c

# a pedra e a luz do Totem, para a placa montar atrás da capa (aquecer.gd cidade_ver)
func pecas_aquecer() -> Array:
	var no := Node3D.new()
	_cor = COR_CIDADE
	_peca(no, _cilindro(0.42, 0.27, 1.0, 4), _pedra(load(TEX_PEDRA), 0.0, Vector2.ONE, Vector2(0.31, 0.26), true), 0.5)
	var ml := ShaderMaterial.new()
	ml.shader = load("res://totem_luz.gdshader")
	var pl := PlaneMesh.new()
	pl.size = Vector2.ONE
	_peca(no, pl, ml, 1.0, false)
	return [no]

# o chão sob o totem: o da cidade fica em cima do próprio sólido (o servidor põe a caixa da pedra), então o chão sem as peças
var _so_chao := false
func _chao(x: float, z: float) -> float:
	return m.terreno.altura_montanha(x, z) if _so_chao and m.terreno.has_method("altura_montanha") else m.terreno.altura(x, z)

func _montar(t: Dictionary) -> Dictionary:
	_so_chao = t.get("cidade", false)
	_cor = COR_CIDADE if t.get("cidade", false) else COR
	var x := float(t.x)
	var z := float(t.z)
	var R := float(T.raio)
	var y0: float = _chao(x, z)
	# o chão em volta: a plataforma vai do mais baixo (enterrada 0,4 m) até um palmo acima do mais alto
	var lo := y0
	var hi := y0
	for i in 16:
		var a := TAU * i / 16.0
		for r in [R * 0.6, R]:
			var h: float = _chao(x + cos(a) * r, z + sin(a) * r)
			lo = min(lo, h)
			hi = max(hi, h)
	var no := Node3D.new()
	no.name = ("totem_%s" % t.id).replace(":", "_")
	no.position = Vector3(x, y0, z)
	m.add_child(no)
	var tex: Texture2D = load(TEX_PEDRA)
	var mats: Array = []
	# plataforma: octógono de tijolos (a faixa de baixo da textura), com o tampo de calçamento
	var topo := hi - y0 + 0.28
	var fundo := lo - y0 - 0.4
	var p1 := _peca(no, _cilindro(R + 0.1, R, topo - fundo, 8), _pedra(tex, y0, Vector2(3.0, 1.0 / max(0.5, topo - fundo) * 0.45), Vector2(0.64, 0.35), false), (topo + fundo) * 0.5)
	p1.rotation.y = PI / 8.0
	# degrau de cima
	var degrau := 0.22
	var p2 := _peca(no, _cilindro(R * 0.72, R * 0.68, degrau, 8), _pedra(tex, y0, Vector2(2.0, 1.0), Vector2(0.64, 0.35), false), topo + degrau * 0.5)
	p2.rotation.y = PI / 8.0
	var base := topo + degrau
	# obelisco: 4 faces lisas (a faixa do meio da textura) com as runas
	var alto := 2.3
	var mo := _pedra(tex, y0, Vector2(1.0, 1.0), Vector2(0.31, 0.26), true)
	mats.append(mo)
	var ob := _peca(no, _cilindro(0.42, 0.27, alto, 4), mo, base + alto * 0.5)
	ob.rotation.y = PI / 4.0
	var ponta := _peca(no, _cilindro(0.3, 0.0, 0.34, 4), _pedra(tex, y0, Vector2(1.0, 1.0), Vector2(0.31, 0.26), false), base + alto + 0.17)
	ponta.rotation.y = PI / 4.0
	# círculo de runas no tampo do degrau
	var ml := ShaderMaterial.new()
	ml.shader = load("res://totem_luz.gdshader")
	ml.set_shader_parameter("tipo", 0.0)
	ml.set_shader_parameter("cor", _cor)
	mats.append(ml)
	var pl := PlaneMesh.new()
	pl.size = Vector2(R * 1.36, R * 1.36)
	_peca(no, pl, ml, base + 0.012, false)
	# cristal (octaedro) flutuando em cima
	var mc := ShaderMaterial.new()
	mc.shader = ml.shader
	mc.set_shader_parameter("tipo", 1.0)
	mc.set_shader_parameter("cor", _cor)
	mats.append(mc)
	var oct := SphereMesh.new()
	oct.radius = 0.22
	oct.height = 0.78
	oct.radial_segments = 4
	oct.rings = 1
	var cy := base + alto + 0.34 + 0.62
	var cr := _peca(no, oct, mc, cy, false)
	var luz := OmniLight3D.new()
	luz.light_color = _cor
	luz.omni_range = 7.5
	luz.light_energy = 1.2
	luz.shadow_enabled = false
	luz.position.y = cy
	luz.visible = false
	no.add_child(luz)
	var npc := {"id": "totem_%s" % t.id, "nome": "%s, totem de teleporte" % t.nome, "funcao": "totem", "no": no, "acoes": [], "falas": [],
		"totem": t, "folga": R}
	return {"t": t, "no": no, "cristal": cr, "cristal_y": cy, "luz": luz, "mats": mats, "npc": npc, "forca_base": -1.0, "surto": 0.0,
		"fase": randf() * TAU, "topo": base}
