extends CanvasLayer
const Idioma = preload("res://idioma.gd") # inglês (idioma.gd): texto montado também sai traduzido
# Missão ativa na tela (André 2026-11-11: "a missão ativa tem que ficar aparecendo ali do lado esquerdo embaixo, onde fica
# o negócio de time"; "eu clicando, quero um botão Ir para... ele faz o autopath até a região"). Fica à esquerda, logo
# embaixo do painel do herói e das barras do time (amigos.gd). Do lado da descrição fica o botão "Ir" (André
# 2026-11-11: um toque e vai; a lista toda mora no menu do topo, menu_topo.gd). "Ir" usa o mesmo autopath do mapa (rota.gd, pela estrada, montado
# no lobo): até o NPC da missão (e já abre a conversa ao chegar), até o campo de caça dos monstros pedidos ou até o veio
# do minério que falta entregar. O herói só anda: não ataca nem procura briga (se apanhar no caminho, apanha). O caminho
# desvia das regiões ainda na névoa (rota.gd).

const Menu = preload("res://menu.gd")
const LARGURA := 240.0
const BOTAO := 52.0 # largura do botão "Ir"
const COR := Color(0.72, 0.62, 0.95) # lilás das missões (o mesmo da aba Missões e da névoa)
const PERTO_NPC := 4.0 # m: já está do lado do NPC, abre a conversa sem andar (conversa.gd fecha a 4,5 m)
const PARA_ANTES := 1.8 # m: para um pouco antes do NPC (não esbarra nele)

var m # main.gd
var cartao: PanelContainer
var l1: Label
var l2: Label
var ir_btn: Button
var cons_btn: Button
var barra_car: ProgressBar # Escolta dos aliados: a vida do carrinho (André 2026-12-05: "a barra de vida do carrinho pra gente ir acompanhando")
var _t := 0.0
var _npc_alvo := "" # id do NPC para onde o "Ir para" levou: ao chegar, abre a conversa
# modo de editar a interface (editar_hud.gd id "missao", André 2026-11-14: a barra da missão ficava presa atrás das
# barras do time e não dava para mexer). Sem lugar guardado ela segue a coluna da esquerda: painel do herói, time,
# missão e pack, um embaixo do outro, sem encavalar. Com lugar guardado fica onde o jogador deixou (BASE_LIVRE + d).
const BASE_LIVRE := Vector2(18, 204)
var _d := Vector2.ZERO
var _s := 1.0
var _livre := false

# Missão fixada no atalho (André 2026-11-23: "qualquer missão, da guilda ou do clã, eu posso marcar para ficar
# aparecendo no atalho"): {t: diaria|guilda|cla, id}. Vazia = a missão da história, como sempre. A Escolta do Clã em
# andamento continua passando na frente (tem tempo contado). Guardada no aparelho (user://config.cfg, seção "missoes").
const ARQ_CFG := "user://config.cfg"
var fixa := {}

func _carregar_fixa() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(ARQ_CFG) != OK:
		return
	var f = cfg.get_value("missoes", "fixa", {})
	if f is Dictionary and f.has("t") and f.has("id"):
		fixa = {"t": str(f.t), "id": str(f.id)}

func _guardar_fixa() -> void:
	var cfg := ConfigFile.new()
	cfg.load(ARQ_CFG)
	cfg.set_value("missoes", "fixa", fixa)
	cfg.save(ARQ_CFG)

func esta_fixada(t: String, id: String) -> bool:
	if t == "historia":
		return fixa.is_empty()
	return not fixa.is_empty() and str(fixa.t) == t and str(fixa.id) == id

func fixar(t: String, id: String) -> void:
	if t == "historia":
		soltar()
		return
	fixa = {"t": t, "id": id}
	_guardar_fixa()
	_t = 0.0

func soltar() -> void:
	if fixa.is_empty():
		return
	fixa = {}
	_guardar_fixa()
	_t = 0.0

# {l1, l2, ir: Callable} da missão fixada, ou {} (nada fixado, ou os dados ainda não chegaram). Quando a missão já foi
# recebida/sumiu do dia, solta sozinha e volta a história.
func fixada() -> Dictionary:
	if fixa.is_empty():
		return {}
	var id := str(fixa.id)
	match str(fixa.t):
		"diaria":
			var D: Dictionary = m.P.diarias
			if not D.has("l"):
				return {}
			for d in D.l:
				if str(d.id) != id:
					continue
				if d.get("r", false) == true:
					soltar()
					return {}
				var ok: bool = int(d.n) >= int(d.t)
				return {"l1": "Diária: %s" % str(d.txt), "l2": "Pronta! Toque para receber" if ok else "%d/%d" % [int(d.n), int(d.t)],
					"ir": func(): m.rede("diaria", {"acao": "receber" if ok else "ir", "id": id})}
			soltar() # a diária de ontem: o dia virou
			return {}
		"guilda":
			var G: Dictionary = m.P.guilda
			if not G.has("l"):
				return {}
			for c in G.l:
				if str(c.id) != id:
					continue
				var e := str(c.get("e", "livre"))
				if e == "recebido":
					soltar()
					return {}
				if e == "feito":
					return {"l1": "Guilda: %s" % str(c.txt), "l2": "Pronto! Toque para receber", "ir": func(): m.rede("guilda", {"acao": "receber", "id": id})}
				if e == "ativo":
					return {"l1": "Guilda: %s" % str(c.txt), "l2": "%d/%d" % [int(c.n), int(c.t)], "ir": func(): m.rede("guilda", {"acao": "ir", "id": id})}
				return {"l1": "Guilda: %s" % str(c.txt), "l2": "Pegue no mural da Casa do Comércio", "ir": func(): m.menu.abrir("guilda")}
			soltar()
			return {}
		"cla":
			var B = m.P.cla.get("base")
			var Mi = B.get("missao") if B is Dictionary else null
			if not (Mi is Dictionary):
				return {"l1": "Missão do clã: Escolta", "l2": "Funde a base do clã", "ir": func(): m.menu.abrir("cla_missoes")}
			var l2: String
			if int(Mi.get("espera", 0)) > 0:
				l2 = "Próxima em %s" % m.menu._tempo_cla(int(Mi.espera))
			else:
				l2 = "Pronta: comece no Baú do Clã"
			return {"l1": "Missão do clã: Escolta", "l2": l2, "ir": func(): m.menu.abrir("cla_missoes")}
	soltar()
	return {}

# Missão do dia de clã aliado aceita (André 2026-12-05: "quando você ativa, já aparece no atalho de missões"): enquanto
# dura, ela é a missão do cartão, como a Escolta do Clã. Os dados vêm do servidor a cada 3 s (evento 'aliados',
# shared/reputacao.js passoMissaoRep; menu.gd aliados_do_servidor). {l1, l2, x, z} ou {}
# o trajeto da caravana da Escolta dos aliados (líder -> onde faz os packs -> entrega), em Vector2 (x, z); [] sem escolta
func rota_escolta() -> Array:
	var A := aliada()
	var r: Array = []
	for q in A.get("rota", []):
		if q is Array and q.size() == 2:
			r.append(Vector2(float(q[0]), float(q[1])))
	return r

func aliada() -> Dictionary:
	if m.menu == null or not (m.menu.aliados is Array) or not m.on():
		return {}
	var gasto := float(Time.get_ticks_msec() - int(m.menu.aliados_t)) / 1000.0
	if gasto > 20.0: # a lista parou de chegar (a missão acabou e o fim se perdeu)
		return {}
	for c in m.menu.aliados:
		var M = c.get("missao")
		if not (M is Dictionary) or M.get("ativa", false) != true:
			continue
		var nome: String = {"cacada": "Caçada", "dungeon": "Dungeon", "escolta": "Escolta"}.get(str(M.get("tipo", "")), "Missão")
		var tempo: String = m.menu._fmt_tempo(float(M.get("sobra", 0)) - gasto)
		var l2: String
		if int(M.get("longe", 0)) > 0:
			l2 = "Volte para o lugar da missão: %d s" % maxi(0, int(M.get("longe", 0)) - int(gasto))
		elif str(M.get("tipo", "")) == "cacada":
			l2 = "%d/%d · %s" % [int(M.get("n", 0)), int(M.get("meta", 1)), tempo]
		else:
			l2 = tempo
		var r := {"l1": "%s · %s" % [str(c.get("n", "")), nome], "l2": l2, "x": float(M.get("x", 0)), "z": float(M.get("z", 0))}
		if M.get("car") is Array and (M.car as Array).size() == 2: # escolta: vida do carrinho (André 2026-12-05)
			r["car"] = M.car
		if M.get("rota") is Array: # escolta: o trajeto da caravana no mapa (minimapa.gd)
			r["rota"] = M.rota
		if M.get("cons") is Array and (M.cons as Array).size() == 2: # André 2026-12-07: o carrinho do líder quebrou: o Ir leva até ele e dá para consertar
			r["cons"] = M.cons
			r["x"] = float(M.cons[0])
			r["z"] = float(M.cons[1])
		return r
	return {}

func _init(principal) -> void:
	m = principal
	layer = 3 # junto da HUD e das barras do time, abaixo do menu do topo (4) e dos menus

func _ready() -> void:
	cartao = PanelContainer.new()
	cartao.add_theme_stylebox_override("panel", Menu.caixa(Color(0.06, 0.05, 0.04, 0.8), Color(COR, 0.9), 1, Menu.RAIO_JANELA)) # André 2026-11-11: bordas mais arredondadas
	cartao.custom_minimum_size = Vector2(LARGURA, 0)
	cartao.size = Vector2(LARGURA, 0)
	cartao.mouse_filter = Control.MOUSE_FILTER_STOP
	cartao.gui_input.connect(_toque_cartao) # André 2026-11-12: tocar na barra (fora do "Ir") abre o menu de todas as missões
	add_child(cartao)
	# André 2026-11-11: sem tocar para abrir botões e sem o "Missões" aqui: o "Ir" fica sempre do lado da descrição
	var linha := HBoxContainer.new()
	linha.add_theme_constant_override("separation", 8)
	linha.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cartao.add_child(linha)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 1)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	linha.add_child(v)
	l1 = _linha(13, Color("e6dcff"))
	v.add_child(l1)
	l2 = _linha(12, Color(0.85, 0.82, 0.78))
	v.add_child(l2)
	barra_car = ProgressBar.new()
	barra_car.show_percentage = false
	barra_car.custom_minimum_size = Vector2(0, 9)
	barra_car.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var fundo := StyleBoxFlat.new()
	fundo.bg_color = Color(0.08, 0.05, 0.04, 0.9)
	fundo.set_corner_radius_all(4)
	var cheio := StyleBoxFlat.new()
	cheio.bg_color = Color("d9553f")
	cheio.set_corner_radius_all(4)
	barra_car.add_theme_stylebox_override("background", fundo)
	barra_car.add_theme_stylebox_override("fill", cheio)
	barra_car.visible = false
	v.add_child(barra_car)
	ir_btn = _botao("Ir", ir)
	ir_btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	linha.add_child(ir_btn)
	cons_btn = _botao("Consertar", consertar_carrinho) # escolta de aliado: perto do carrinho quebrado do líder (shared/reputacao.js consertarCarrinhoRep)
	cons_btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	cons_btn.custom_minimum_size = Vector2(BOTAO + 40, 34)
	cons_btn.visible = false
	v.add_child(cons_btn)
	cartao.visible = false
	_carregar_fixa()

func _linha(tam: int, cor: Color) -> Label:
	var l := Menu.rotulo("", tam, cor)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size = Vector2(LARGURA - 20 - BOTAO - 8, 0)
	l.add_theme_constant_override("outline_size", 3)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	return l

func _botao(t: String, fn: Callable) -> Button:
	var b := Button.new()
	b.set_meta("pt", t) # o guia das missões acha o botão pelo texto em português
	b.text = Idioma.frase(str(b.get_meta("pt")))
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 15)
	b.custom_minimum_size = Vector2(BOTAO, 34)
	Menu.estilo_botao(b, true)
	for k in ["normal", "hover", "pressed", "disabled"]: # arredondado como o cartão
		var sb = b.get_theme_stylebox(k)
		if sb is StyleBoxFlat:
			sb.set_corner_radius_all(10)
	b.pressed.connect(fn)
	return b

# André 2026-11-12: "se você clicar na barra em si, você já abre o menu de todas as missões" (como no Quimera e na
# maioria dos jogos). O "Ir" é um botão por cima e fica com o toque dele; o resto da barra abre a aba Missões (a mesma do
# menu do topo, menu_topo.gd). Abre ao soltar o dedo, e só se ele não saiu da barra.
func _toque_cartao(ev: InputEvent) -> void:
	if not (ev is InputEventMouseButton) or ev.button_index != MOUSE_BUTTON_LEFT or ev.pressed:
		return
	if not Rect2(Vector2.ZERO, cartao.size).grow(6).has_point(ev.position) or m.menu == null:
		return
	cartao.accept_event()
	m.menu.abrir("missoes")
	if m.sons:
		m.sons.tocar("pano", -10.0)

# a missão acabou de começar no NPC (conversa.gd): a barrinha pisca duas vezes, clareando e voltando. Só um tween curto.
var _pisca: Tween
func destacar() -> void:
	if cartao == null:
		return
	if _pisca != null and _pisca.is_valid():
		_pisca.kill()
	cartao.modulate = Color.WHITE
	_pisca = create_tween()
	for i in 2:
		_pisca.tween_property(cartao, "modulate", Color(1.6, 1.5, 1.9), 0.18)
		_pisca.tween_property(cartao, "modulate", Color.WHITE, 0.3)

func posicionar(d: Vector2, s: float, livre: bool) -> void:
	_d = d
	_s = s
	_livre = livre
	if cartao:
		cartao.scale = Vector2(s, s)
		if livre:
			cartao.position = BASE_LIVRE + d

# lugar da barra agora (editar_hud.gd: para soltar da coluna sem pular quando o jogador começa a arrastar)
func area() -> Rect2:
	return cartao.get_global_rect() if cartao != null and cartao.visible else Rect2()

# coluna da esquerda (André 2026-11-14: "o default já é pra ser uma coisa boa, jogável"): logo embaixo das barras do time
# (ou do painel do herói, sem time) vem a missão e, embaixo dela, o painel do pack (transporte.gd). Quem o jogador já
# mudou de lugar sai da coluna e fica onde ele deixou.
func _coluna(mostrar: bool) -> void:
	var a = m.amigos
	var x := 18.0
	var y := 122.0
	if a != null:
		x = a.BARRAS.x + a.barras_d.x
		y = a.BARRAS.y + a.barras_d.y + a.altura_barras(m.hud.editando)
	if m.alvo_quadro != null: # quadro do alvo (alvo_quadro.gd) fica entre as barras do time e a missão
		y += m.alvo_quadro.altura()
	var fim := y
	if not _livre:
		var p := Vector2(x, y + 2.0)
		if cartao.position != p:
			cartao.position = p
		if mostrar:
			fim = p.y + cartao.size.y * _s + 2.0
	if m.transporte:
		m.transporte.na_coluna(Vector2(x - 2.0, fim + 4.0))

# hud.gd: toque aqui não vira joystick nem câmera
func cobre(p: Vector2) -> bool:
	return cartao != null and cartao.visible and cartao.get_global_rect().grow(6).has_point(p)

# ---------- o que mostrar ----------
func _missao() -> Dictionary:
	return m.nevoa.missao_atual() if m.nevoa != null else {}

# a Escolta do Clã em andamento (online.gd escolta): enquanto dura, ela é a missão do cartão (André 2026-11-23)
func escolta() -> Dictionary:
	if m.online == null:
		return {}
	var E: Dictionary = m.online.escolta
	if E.is_empty() or (E.has("ate") and Time.get_ticks_msec() > int(E.ate) + 15000): # passou do tempo e o fim não chegou
		return {}
	return E

static func textos_escolta(E: Dictionary) -> Array:
	var resto := ""
	if E.has("ate"):
		var s: int = maxi(0, int((int(E.ate) - Time.get_ticks_msec()) / 1000))
		resto = " · %d:%02d" % [s / 60, s % 60]
	var n := int(E.get("n", 0))
	var mortos := mini(int(E.get("mortos", 0)), n)
	var l2: String
	if n <= 0:
		l2 = "Leve os recrutas vivos" + resto
	elif mortos < n:
		l2 = "Onda %d/%d · Monstros %d/%d" % [int(E.get("emb", 0)), int(E.get("embs", 4)), mortos, n] + resto
	else:
		l2 = "Onda %d/%d vencida · Sigam" % [int(E.get("emb", 0)), int(E.get("embs", 4))] + resto
	return ["Escolta do Clã → %s" % str(E.get("nome", "o totem")), l2]

func _nome_npc(id: String) -> String:
	for n in m.mundo.get("npcs", []):
		if str(n.get("id", "")) == id:
			return str(n.get("nome", id)).split(",")[0]
	return id

# a etapa da vez que o servidor mandou (história v2, André 2026-11-11: missão com etapas), se é desta missão
func _info(M: Dictionary) -> Dictionary:
	var hi: Dictionary = m.P.hist_info
	return hi if not hi.is_empty() and str(hi.get("id", "")) == str(M.get("id", "")) else {}

# [linha de cima, linha de baixo] (o que antes ficava embaixo do relógio do minimapa)
func textos(M: Dictionary) -> Array:
	var hi := _info(M)
	if not hi.is_empty(): # o servidor já manda o texto da etapa com o andamento ("Derrube Puglins 3/6")
		var tot: int = int(M.get("total", 1))
		var e: int = int(hi.get("e", -1))
		var cab := "Cap. %d · %s" % [int(M.get("cap", 0)), M.nome] if int(M.get("cap", 0)) > 0 else "Missão: %s" % M.nome
		return [cab, ("Parte %d/%d · " % [e + 1, tot] if e >= 0 and tot > 1 else "") + str(hi.get("txt", ""))] # a parte da missão; a quantidade da etapa vem no texto "(0/1)"
	var h: Dictionary = m.nevoa.hist()
	var quem: String = _nome_npc(str(M.npc))
	var l: String
	if int(m.P.prog.nivel) < int(M.nv):
		l = "Libera no Nv %d (%s)" % [int(M.nv), quem]
	elif not h.get("ac", false):
		l = "Fale com %s" % quem
	elif int(h.get("n", 0)) >= int(M.total):
		l = "Pronto! Volte e fale com %s" % quem
	else:
		l = "%d/%d · %s" % [int(h.get("n", 0)), int(M.total), quem]
	return ["Missão: %s" % M.nome, l]

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:missao_ativa", us_parte)
		if us_parte >= 1000:
			L_parte.ev("missao_ativa", t0_parte)

func _process_parte(dt: float) -> void:
	if cartao == null or m.hud == null:
		return
	var M := _missao()
	var E := escolta()
	var editando: bool = m.hud.editando
	var F := fixada() if E.is_empty() else {}
	var Al := aliada() if E.is_empty() else {}
	if not Al.is_empty(): # missão de clã aliado em andamento: no lugar da fixada e da história
		F = Al
	var mostrar: bool = (not M.is_empty() or not E.is_empty() or not F.is_empty() or editando) and not m.hud.esconder_combate and not m.hud.modo_construcao and m.heroi != null
	if cartao.visible != mostrar:
		cartao.visible = mostrar
	_chegou_npc()
	var car = F.get("car") if mostrar else null
	if barra_car.visible != (car is Array):
		barra_car.visible = car is Array
		cartao.size = Vector2(LARGURA, 0)
	var cons = F.get("cons") if mostrar else null
	var perto_cons: bool = cons is Array and m.heroi != null and Vector2(m.heroi.position.x - float(cons[0]), m.heroi.position.z - float(cons[1])).length() < 8.0
	if cons_btn.visible != perto_cons:
		cons_btn.visible = perto_cons
		cartao.size = Vector2(LARGURA, 0)
	if car is Array:
		barra_car.max_value = maxf(1.0, float(car[1]))
		barra_car.value = float(car[0])
		barra_car.tooltip_text = Idioma.t("Carrinho: %d/%d") % [int(car[0]), int(car[1])]
	_coluna(mostrar)
	if not mostrar:
		return
	if not E.is_empty(): # Escolta do Clã: no lugar da missão da história enquanto dura
		_t -= dt
		if _t > 0.0:
			return
		_t = 0.25
		var te := textos_escolta(E)
		if l1.text != Idioma.frase(te[0]):
			l1.text = Idioma.frase(te[0])
		if l2.text != Idioma.frase(te[1]):
			l2.text = Idioma.frase(te[1])
			l2.add_theme_color_override("font_color", Color("ffb4a6"))
		ir_btn.disabled = false
		cartao.size = Vector2(LARGURA, 0)
		if _marca:
			_marca.visible = false
		return
	if not F.is_empty(): # missão fixada no atalho (menu.gd botao_fixar): no lugar da história
		_t -= dt
		if _t > 0.0:
			return
		_t = 0.25
		if l1.text != Idioma.frase(str(F.l1)):
			l1.text = Idioma.frase(str(F.l1))
		if l2.text != Idioma.frase(str(F.l2)):
			l2.text = Idioma.frase(str(F.l2))
			l2.add_theme_color_override("font_color", Color(1, 0.95, 0.85) if str(F.l2).begins_with("Pront") else Color(0.85, 0.82, 0.78))
		ir_btn.disabled = false
		cartao.size = Vector2(LARGURA, 0)
		if _marca:
			_marca.visible = false
		return
	if M.is_empty(): # modo de editar sem missão: aparece um modelo, para dar para mover
		_t = 0.0
		var ex := ["Missão da vez", "Aparece aqui quando tiver uma"]
		if l1.text != Idioma.frase(ex[0]):
			l1.text = Idioma.frase(ex[0])
			l2.text = Idioma.frase(ex[1])
		ir_btn.disabled = true
		cartao.size = Vector2(LARGURA, 0)
		return
	_t -= dt
	if _t > 0.0:
		return
	_t = 0.25
	var tx := textos(M)
	if l1.text != Idioma.frase(tx[0]):
		l1.text = Idioma.frase(tx[0])
	if l2.text != Idioma.frase(tx[1]):
		l2.text = Idioma.frase(tx[1])
		l2.add_theme_color_override("font_color", Color(1, 0.95, 0.85) if tx[1].begins_with("Pronto") or tx[1].contains("Volte") else Color(0.85, 0.82, 0.78))
	ir_btn.disabled = int(m.P.prog.nivel) < int(M.nv)
	cartao.size = Vector2(LARGURA, 0) # encolhe de novo quando o texto fica menor
	_marca_atualizar(M)

# ---------- "Ir para" ----------
# {pos: Vector2, nome, npc: id ou ""} do próximo passo da missão: falar com o NPC, ir caçar ou ir minerar
func alvo() -> Dictionary:
	var E := escolta()
	if not E.is_empty(): # Escolta do Clã: o totem de destino
		return {"pos": Vector2(float(E.get("x", 0)), float(E.get("z", 0))), "nome": str(E.get("nome", "o totem")), "npc": ""}
	var M := _missao()
	if M.is_empty():
		return {}
	var hi := _info(M)
	if hi.get("alvo") is Dictionary: # história v2: o servidor diz para onde vai a etapa da vez (NPC, campo, veio, pista...)
		var a: Dictionary = hi.alvo
		return {"pos": Vector2(float(a.x), float(a.z)), "nome": str(a.get("nome", "a missão")), "npc": str(a.get("npc", ""))}
	if hi.has("ev") and int(hi.get("e", -1)) >= 0: # etapa que se faz em qualquer lugar: nada de levar ao NPC da missão (barquinho ia ao Nico)
		return {}
	var h: Dictionary = m.nevoa.hist()
	var npc := _npc(str(M.npc))
	var hp := Vector2(m.heroi.position.x, m.heroi.position.z)
	if h.get("ac", false) and int(h.get("n", 0)) < int(M.total):
		if M.get("matar") is Dictionary: # o campo de caça pedido mais perto (fora da névoa)
			var melhor := {}
			var md := INF
			for cid in M.matar.get("campos", []):
				for cc in m.mundo.get("caca", []):
					if str(cc.get("id", "")) != str(cid):
						continue
					var p := Vector2(float(cc.x), float(cc.z))
					var d := hp.distance_to(p) + (100000.0 if m.nevoa.fechado(p.x, p.y) else 0.0)
					if d < md:
						md = d
						melhor = {"pos": p, "nome": str(cc.get("nome", "o campo de caça")), "npc": ""}
			if not melhor.is_empty():
				return melhor
		elif M.get("entregar") is Dictionary: # o veio do minério que ainda falta na mochila (o mais perto)
			for k in M.entregar:
				if m.P.contar(str(k)) >= int(M.entregar[k]):
					continue
				var tipo := str(k).trim_prefix("minerio_")
				var melhor := {}
				var md := INF
				for mn in m.mundo.get("mina", []):
					if str(mn.get("tipo", "")) != tipo:
						continue
					var p := Vector2(float(mn.x), float(mn.z))
					var d := hp.distance_to(p) + (100000.0 if m.nevoa.fechado(p.x, p.y) else 0.0)
					if m.trabalho and m.trabalho.zona_esgotada(str(mn.get("id", ""))):
						d += 50000.0 # esgotado: aponta para outro com minério (se todos estiverem, ainda mostra o mais perto)
					if d < md:
						md = d
						melhor = {"pos": p, "nome": str(mn.get("nome", "o veio")), "npc": ""}
				if not melhor.is_empty():
					return melhor
	if npc.is_empty():
		return {}
	return {"pos": Vector2(float(npc.x), float(npc.z)), "nome": str(npc.get("nome", M.npc)).split(",")[0], "npc": str(M.npc)}

func _npc(id: String) -> Dictionary:
	for n in m.mundo.get("npcs", []):
		if str(n.get("id", "")) == id:
			return n
	return {}

func consertar_carrinho() -> void:
	m.menu.rede("aliados", {"acao": "consertar"})

func ir() -> void:
	if m.rota == null or m.heroi == null:
		return
	if escolta().is_empty() and str(_info(_missao()).get("ev", "")) in ["diaria_vista", "diaria"]: # missão da Rosa: o Ir abre a aba Diárias
		m.menu.abrir("diarias")
		return
	var Al := aliada() if escolta().is_empty() else {}
	if not Al.is_empty(): # missão de clã aliado: vai até o lugar dela (o líder, a clareira ou a dungeon)
		m.menu.ir_diaria({"alvo": {"x": Al.x, "z": Al.z, "nome": "a missão"}})
		return
	var F := fixada() if escolta().is_empty() else {}
	if not F.is_empty(): # missão fixada: o "Ir" dela (diária, guilda ou clã)
		F.ir.call()
		return
	var A := alvo()
	if A.is_empty():
		m.hud.aviso("Dá para fazer aqui mesmo" if not _info(_missao()).is_empty() else "Nenhum lugar para ir nesta missão")
		return
	var hp := Vector2(m.heroi.position.x, m.heroi.position.z)
	var p: Vector2 = A.pos
	if A.npc != "" and hp.distance_to(p) <= PERTO_NPC: # já está do lado: só conversa
		_abrir_npc(str(A.npc))
		return
	var r: PackedVector2Array = m.rota.planejar(p)
	if r.is_empty():
		return
	if A.npc != "": # para um pouco antes do NPC, vindo do lado de onde chega
		var antes: Vector2 = r[r.size() - 2] if r.size() >= 2 else hp
		if antes.distance_to(p) > PARA_ANTES:
			r[r.size() - 1] = p + (antes - p).normalized() * PARA_ANTES
	m.rota.ir(r, "Indo até %s" % A.nome, m.rota.OLHA, true) # viagem: vai no lobo, como o "Ir para" do mapa
	_npc_alvo = str(A.npc) if m.rota.ativo else ""
	if m.sons:
		m.sons.tocar("pano", -10.0)

# o "Ir para" do NPC terminou: perto dele, abre a conversa (pegar ou entregar a missão)
func _chegou_npc() -> void:
	if _npc_alvo == "" or m.rota == null or m.rota.ativo:
		return
	var id := _npc_alvo
	_npc_alvo = ""
	var n := _npc(id)
	if n.is_empty() or m.heroi == null or m.h.morto > 0.0:
		return
	if Vector2(m.heroi.position.x, m.heroi.position.z).distance_to(Vector2(float(n.x), float(n.z))) <= PERTO_NPC:
		_abrir_npc(id)

func _abrir_npc(id: String) -> void:
	if m.conversa == null:
		return
	for n in m.npcs:
		if str(n.get("id", "")) == id:
			m.conversa.abrir(n, false) # abriu sozinha (Ir): o primeiro toque em Missão já vale
			return

# ---------- marca no chão (história v2): coluna de luz lilás na pista, no fragmento ou no meio do lago ----------
# Uma só, sem luz e sem sombra (André: FPS antes de enfeite); aparece a menos de MARCA_LONGE m.
const MARCA_LONGE := 140.0
const SH_MARCA := """
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
uniform vec4 cor = vec4(0.72, 0.62, 0.95, 1.0);
void fragment() {
	float h = 1.0 - UV.y;
	float borda = pow(abs(dot(NORMAL, VIEW)), 1.4);
	float pulso = 0.75 + 0.25 * sin(TIME * 2.4);
	float risco = smoothstep(0.0, 0.25, fract(h * 3.0 - TIME * 0.6));
	ALBEDO = mix(cor.rgb, vec3(1.0), (1.0 - h) * 0.5);
	ALPHA = clamp(borda * (1.0 - h) * pulso * (0.35 + 0.35 * risco), 0.0, 1.0);
}
"""
var _marca: MeshInstance3D

func _marca_atualizar(M: Dictionary) -> void:
	var hi := _info(M)
	var mostrar: bool = hi.get("marca", false) == true and hi.get("alvo") is Dictionary and m.heroi != null
	if mostrar:
		var a: Dictionary = hi.alvo
		var p := Vector3(float(a.x), 0.0, float(a.z))
		mostrar = Vector2(p.x, p.z).distance_to(Vector2(m.heroi.position.x, m.heroi.position.z)) < MARCA_LONGE
		if mostrar:
			if _marca == null:
				_marca = MeshInstance3D.new()
				var c := CylinderMesh.new()
				c.top_radius = 0.9
				c.bottom_radius = 1.2
				c.height = 9.0
				c.radial_segments = 16
				c.rings = 1
				c.cap_top = false
				c.cap_bottom = false
				_marca.mesh = c
				_marca.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				var mat := ShaderMaterial.new()
				var sh := Shader.new()
				sh.code = SH_MARCA
				mat.shader = sh
				_marca.material_override = mat
				m.add_child(_marca)
			p.y = m.chao_em(p.x, p.z) + 4.5
			_marca.position = p
	if _marca != null and _marca.visible != mostrar:
		_marca.visible = mostrar
