extends RefCounted
# "O mais perto" no mapa (André 2026-12-24), para quando houver centenas de clãs, sem encher o mapa de símbolos:
# (1) Serviços: uma linha por serviço na lista de Lugares (Loja, Ferreiro, Alquimista, Leilão, Guilda dos Aventureiros).
#     "Tocou no alquimista, vai no alquimista mais perto; tocou na loja, vai na loja mais perto": vale o NPC da vila do
#     começo da minha raça e os prédios prontos das cidades de clã da minha raça (a minha e as aliadas).
# (2) Mapa do totem: tocar em qualquer ponto, mesmo longe, põe o alfinete e mostra os 3 totens abertos mais perto DELE,
#     com o preço ("às vezes eu quero ir para um lugar bem distante e me aproveitar de uma base longe"). Tocar num deles
#     só MOSTRA onde ele fica (o mapa vai até lá e destaca o caminho até o alfinete); quem viaja é o botão Viajar ("clicar
#     no errado porque acho que é... saber exatamente onde eu tô indo"). Vale no mapa 2D e no 3D, que só emprestam a conta do mundo para a tela (em).
const Idioma = preload("res://idioma.gd")
const SERVICOS := [["loja", "Loja"], ["ferreiro", "Ferreiro"], ["alquimia", "Alquimista"], ["leilao", "Leilão"], ["mural", "Guilda dos Aventureiros"]]
const OURO := Color("ffdc8c")
const AZUL := Color("9fe6ff")
const VERMELHO := Color(1, 0.62, 0.55)

var mm # minimapa.gd
var m # main.gd
var ponto = null # Vector2 (metros) tocado no mapa do totem, ou null
var _botoes: Array = [] # [Rect2 na tela do mapa, id do totem]
var _viajar := Rect2() # o botão Viajar, só com um totem escolhido
var _lado := 0 # lado dos botões (1 direita, -1 esquerda): decidido ao marcar e fixo enquanto o mapa anda
var _caixa := Rect2()

func _init(mapa) -> void:
	mm = mapa
	m = mapa.m

static func distancia(d: float) -> String:
	return "%d m" % int(round(d)) if d < 1000.0 else ("%.1f km" % (d / 1000.0)).replace(".", ",")

# a terra (continente ou ilha) do ponto; 0 = mar ou sem o mapa das terras
func _terra(p: Vector2) -> int:
	var T = m.terreno
	return T.terra_id(p.x, p.y) if T != null and not T.mundo_g.is_empty() else 0

# do outro lado do mar?
func _separado(ta: int, tb: int) -> bool:
	return ta > 0 and tb > 0 and ta != tb

# ---------- serviços ----------
# todos os lugares do serviço f que me atendem: [{p: onde parar, na frente do NPC, npc: o que abre ao chegar, onde: o nome do lugar}]
func do_servico(f: String) -> Array:
	var l: Array = []
	var raca := str(m.P.prog.get("raca", "chama"))
	for n in m.mundo.get("npcs", []): # as vilas do começo: a Clareira é da Chama e o Juncal, da Geada
		var serve: bool = (n.get("acoes", []) as Array).has("consertar") if f == "ferreiro" else str(n.get("funcao", "")) == f
		if serve and raca == ("geada" if str(n.get("vila", "")) == "juncal" else "chama"):
			l.append({"p": Vector2(float(n.x), float(n.z)), "npc": str(n.id), "onde": str(n.get("nome", "")).get_slice(",", 0), "antes": 1.8})
	var bc = m.get("base_cla")
	if bc == null:
		return l
	for B in bc.bases:
		var k := str(B.get("k", ""))
		if (k != str(bc.meu) and not bc.amigas.has(k)) or not (B.get("cid") is Dictionary) or B.cid.get("gov") is Dictionary:
			continue
		for of in bc.oficios_em(B):
			if str(of.funcao) != f:
				continue
			var d: float = 1.6 if f in ["leilao", "alquimia", "mural"] else 2.6 # lá dentro, do lado; na Ferraria e na Vendinha o balcão fica no meio (o mesmo de oficiosDaRaca, shared/cidade.js)
			l.append({"p": Vector2(of.p.x + sin(of.ry) * d, of.p.z + cos(of.ry) * d), "npc": "cid|%s|%s" % [k, f], "onde": str(B.get("n", ""))})
	return l

# as linhas da lista de Lugares (só o nome e a distância, sem escrever "mais perto", pedido do André): uma por serviço, levando ao mais perto do herói (o do outro lado do mar só se não houver outro)
func servicos() -> Array:
	var l: Array = []
	if m.heroi == null:
		return l
	var h := Vector2(m.heroi.position.x, m.heroi.position.z)
	var th := _terra(h)
	for s in SERVICOS:
		var melhor := {}
		var md := INF
		var mar := false
		for o in do_servico(s[0]):
			var fora := _separado(th, _terra(o.p))
			var d: float = h.distance_to(o.p) + (1e6 if fora else 0.0)
			if d < md:
				md = d
				melhor = o
				mar = fora
		if melhor.is_empty():
			continue
		var nome := Idioma.frase(s[1])
		var it := {"id": "serv_" + str(s[0]), "tipo": "servico", "servico": s[0], "npc": melhor.npc,
			"nome": "%s  (%s%s)" % [nome, distancia(h.distance_to(melhor.p)), " · " + Idioma.frase("de barco") if mar else ""],
			"curto": "%s · %s" % [nome, melhor.onde], "x": melhor.p.x, "z": melhor.p.y, "r": 2.0}
		if melhor.has("antes"):
			it.antes = melhor.antes
		l.append(it)
	return l

# o símbolo da linha: a moeda do NPC (icones_npc.gd); a Guilda é um contrato (papel com linhas)
func simbolo(c: CanvasItem, q: Vector2, f: String) -> void:
	if f != "mural":
		mm.icones.desenhar(c, q, f, 7.5)
		return
	mm.icones.desenhar(c, q, "chefe", 7.5)
	c.draw_circle(q, 6.2, Color("7a2a24"))
	c.draw_rect(Rect2(q + Vector2(-3.4, -4.4), Vector2(6.8, 8.8)), Color(1, 0.95, 0.82))
	for y in [-2.2, 0.0, 2.2]:
		c.draw_line(q + Vector2(-2.0, y), q + Vector2(2.0, y), Color("7a5230"), 1.0)

# chegou ao "Ir" do serviço de uma cidade: o NPC de lá (base_cla.gd como_npcs) para abrir a conversa, ou {}
func npc_da_cidade(id: String, h: Vector2, perto: float) -> Dictionary:
	var pt := id.split("|")
	if pt.size() != 3 or m.get("base_cla") == null:
		return {}
	for n in m.base_cla.como_npcs():
		if str(n.get("k", "")) == pt[1] and str(n.get("funcao", "")) == pt[2] and Vector2(n.no.position.x, n.no.position.z).distance_to(h) <= perto + float(n.get("folga", 0.0)):
			return n
	return {}

# ---------- mapa do totem ----------
func limpar() -> void:
	ponto = null
	_lado = 0
	_viajar = Rect2()
	_botoes = []
	_caixa = Rect2()

# tocou no chão do mapa do totem: o alfinete vai para lá
func marcar(w) -> void:
	ponto = w
	_lado = 0
	mm.totem_alvo = ""
	if m.sons:
		m.sons.tocar("pano", -14.0)

# os totens abertos mais perto do ponto (menos o daqui), até n; os da mesma terra do ponto primeiro
func totens(n := 3) -> Array:
	if ponto == null:
		return []
	var tp := _terra(ponto)
	var l: Array = []
	for t in m.totem.T.lista:
		if str(t.id) == str(mm.totem_de.get("id", "")) or not m.totem.descoberto(str(t.id)):
			continue
		var p := Vector2(float(t.x), float(t.z))
		l.append({"t": t, "d": p.distance_to(ponto), "fora": _separado(tp, _terra(p))})
	l.sort_custom(func(a, b): return a.d < b.d if a.fora == b.fora else b.fora)
	return l.slice(0, n)

# toque nos botões: true se foi neles. Uma opção só leva o mapa até o totem; o Viajar viaja (sem ouro, avisa e o mapa fica)
func toque(lp: Vector2) -> bool:
	if ponto == null or not _caixa.has_point(lp):
		return false
	if mm.totem_alvo != "" and _viajar.has_point(lp):
		mm._teleportar()
		return true
	for b in _botoes:
		if (b[0] as Rect2).has_point(lp):
			mm.totem_alvo = b[1]
			var t: Dictionary = m.totem.dados(b[1])
			mm.mostrar_trecho(Vector2(float(t.x), float(t.z)), ponto, _lado)
			if m.sons:
				m.sons.tocar("pano", -14.0)
			break
	return true

# o alfinete, a linha até cada uma das opções e os três botões; em(x, z) = ponto na tela, area = onde os botões podem ficar
func desenhar(c: Control, em: Callable, area: Rect2) -> void:
	_botoes = []
	_viajar = Rect2()
	_caixa = Rect2()
	if ponto == null:
		return
	var fonte: Font = mm.fonte
	var ouro := int(m.P.prog.get("ouro", 0))
	var q: Vector2 = em.call(ponto.x, ponto.y)
	var ops := totens()
	for i in ops.size():
		var t: Dictionary = ops[i].t
		var qt: Vector2 = em.call(float(t.x), float(t.z))
		if absf(qt.x) < 9000.0 and absf(q.x) < 9000.0:
			var esc: bool = str(t.id) == mm.totem_alvo # o escolhido: caminho grosso e aceso; os outros apagam
			var forca := 1.0 if esc else (0.7 if mm.totem_alvo == "" else 0.25)
			c.draw_dashed_line(q, qt, Color(0.05, 0.04, 0.03, 0.6 * forca), 7.0 if esc else 4.0, 9.0, true)
			c.draw_dashed_line(q, qt, Color(OURO, forca), 4.0 if esc else 2.0, 9.0, true)
		if absf(qt.x) < 9000.0:
			_numero(c, qt + Vector2(17, -13), i + 1)
	mm._pino(c, q, 1.3)
	mm._texto(c, q + Vector2(0, 14), "Quero chegar aqui", 14, OURO)
	var larg := 290.0
	var alt := 46.0 + maxf(1.0, ops.size()) * 58.0 + (0.0 if ops.is_empty() else 50.0)
	if _lado == 0:
		_lado = 1 if q.x < area.get_center().x else -1 # do lado contrário ao alfinete
	var x: float = area.end.x - larg if _lado == 1 else area.position.x
	_caixa = Rect2(Vector2(x, clampf(area.get_center().y - alt * 0.5, area.position.y, maxf(area.position.y, area.end.y - alt))), Vector2(larg, alt))
	_fundo(c, _caixa, Color(0.08, 0.06, 0.04, 0.94), Color("c9a35a"), 16)
	mm._texto(c, _caixa.position + Vector2(larg * 0.5, 22.0), "Totens perto do alfinete", 17, OURO, true, 3)
	if ops.is_empty():
		mm._texto(c, _caixa.position + Vector2(larg * 0.5, 70.0), "Nenhum outro totem aberto", 14, Color(1, 0.96, 0.88, 0.85), true, 3)
		return
	for i in ops.size():
		var t: Dictionary = ops[i].t
		var custo: int = m.totem.taxa(t, mm.totem_de)
		var pode := custo <= ouro
		var r := Rect2(_caixa.position + Vector2(8.0, 40.0 + i * 58.0), Vector2(larg - 16.0, 52.0))
		var escolhido: bool = str(t.id) == mm.totem_alvo
		_fundo(c, r, Color(0.36, 0.26, 0.1, 0.97) if escolhido else (Color(0.06, 0.1, 0.14, 0.95) if pode else Color(0.14, 0.07, 0.06, 0.95)), OURO if escolhido else (Color("5ad8ff") if pode else VERMELHO), 12)
		_numero(c, r.position + Vector2(20, 26), i + 1)
		var nome := Idioma.frase(str(t.nome))
		while nome.length() > 4 and fonte.get_string_size(nome, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x > r.size.x - 48.0:
			nome = nome.substr(0, nome.length() - 2) + "…"
		mm._texto(c, r.position + Vector2(38, 17), nome, 16, Color(1, 0.96, 0.88), false, 3)
		var preco := Idioma.frase("Grátis") if custo == 0 else Idioma.frase("%d de ouro" % custo)
		var chega := Idioma.t("e depois %s de barco" if ops[i].fora else "e depois %s a pé") % distancia(ops[i].d) # quanto falta do totem até o alfinete
		mm._texto(c, r.position + Vector2(38, 37), preco, 14, AZUL if pode else VERMELHO, false, 3)
		var w: float = fonte.get_string_size(preco, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x
		mm._texto(c, r.position + Vector2(38 + w + 10.0, 37), chega, 13, Color(1, 0.96, 0.88, 0.75), false, 3)
		_botoes.append([r, str(t.id)])
	var pe := Rect2(_caixa.position + Vector2(8.0, alt - 52.0), Vector2(larg - 16.0, 44.0))
	if mm.totem_alvo == "":
		mm._texto(c, pe.get_center(), "Toque num deles para ver onde fica", 14, Color(1, 0.96, 0.88, 0.85), true, 3)
		return
	_viajar = pe
	var da: bool = m.totem.taxa(m.totem.dados(mm.totem_alvo), mm.totem_de) <= ouro
	_fundo(c, pe, Color(0.1, 0.36, 0.2, 0.98) if da else Color(0.14, 0.07, 0.06, 0.95), Color("8fe39a") if da else VERMELHO, 14)
	mm._texto(c, pe.get_center(), "Viajar" if da else "Falta ouro", 19, Color(1, 0.98, 0.92), true, 4)

func _numero(c: Control, q: Vector2, n: int) -> void:
	c.draw_circle(q, 11.0, Color(0.05, 0.04, 0.03, 0.9))
	c.draw_circle(q, 9.5, Color("c9a35a"))
	mm._texto(c, q, str(n), 15, Color(1, 0.98, 0.92), true, 3)

func _fundo(c: Control, r: Rect2, cor: Color, borda: Color, raio: int) -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = cor
	sb.border_color = borda
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(raio)
	sb.draw(c.get_canvas_item(), r)
