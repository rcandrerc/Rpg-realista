extends Node
const Idioma = preload("res://idioma.gd") # inglês (idioma.gd): texto montado também sai traduzido
const Patente = preload("res://patente.gd") # Patente de Guerra (André 2026-11-26): escudo ao lado do nome
# Títulos (André 2026-11-12): o título em uso aparece em cima da cabeça, acima do nome e do nível. Quanto mais difícil,
# mais bonito: Comum (texto simples), Raro (azul com ◇), Épico (roxo com ◆), Lendário (dourado, maior, pulsando) e
# Mítico (maior ainda, cor que corre do rosa ao dourado). Os títulos vêm de habilidades.json "titulos" (TITULOS em
# shared/dados.js); quem dá, troca e confere o bônus é o servidor (acao 'titulo' na mensagem 'item').
# Também põe o nome e o nível em cima da cabeça do próprio herói (André 2026-11-12: "em cima da minha cabeça").
# Leve no celular: são só Label3D; o brilho é uma conta de cor por quadro e só nos títulos Lendário e Mítico que estão
# na tela (no máximo uns poucos).

var m # main.gd
var _placa: Label3D # "Nome · Nv X" do herói
var _tit_heroi: Label3D
var _texto := ""
var _id_heroi := "-"
var _pt_heroi := "-" # patente + raça + texto da placa do herói (refaz o escudo quando muda)
var _t := 0.0
var _brilham: Array = [] # Label3D dos títulos Lendário e Mítico (pulsam)

# cor de cada brilho (as cores das raridades) e o contorno
const COR := [Color("d9d2c2"), Color("7cbcff"), Color("c690ff"), Color("ffc24d"), Color("ff6f86")]
const CONTORNO := [Color(0.08, 0.07, 0.06, 0.9), Color(0.03, 0.09, 0.22, 0.95), Color(0.16, 0.05, 0.3, 0.95), Color(0.32, 0.17, 0.0, 1.0), Color(0.35, 0.02, 0.1, 1.0)]
const TAMANHO := [58, 60, 62, 68, 74]

func _init(main) -> void:
	m = main

static func dados_de(P) -> Dictionary:
	return P.dados.get("titulos", {}) if P != null and P.dados is Dictionary else {}

# texto do título como vai na cabeça
static func enfeite(nome: String, r: int) -> String:
	match r:
		1: return "◇ %s ◇" % nome
		2, 3: return "◆ %s ◆" % nome
		4: return "◆◇ %s ◇◆" % nome
	return nome

# Patente de Guerra (André 2026-11-26): escudo da patente do mês à esquerda do nome (Recruta = sem escudo). Sprite3D
# leve, mesmo tamanho fixo na tela que a placa; refazer só quando a patente, a raça ou o texto da placa mudam.
func patente(no: Node3D, placa: Label3D, raca: String, i: int) -> void:
	var sp: Sprite3D = no.get_node_or_null("PatenteJogador")
	if i <= 0 or placa == null:
		if sp:
			sp.queue_free()
		return
	if sp == null:
		sp = Sprite3D.new()
		sp.name = "PatenteJogador"
		sp.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		sp.fixed_size = true
		sp.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		sp.no_depth_test = placa.no_depth_test
		sp.render_priority = placa.render_priority
		no.add_child(sp)
	sp.texture = Patente.textura(raca, i)
	var fs := float(placa.font_size)
	var alto := fs * 1.25 # o escudo um pouco mais alto que as letras
	sp.pixel_size = placa.pixel_size * alto / 128.0
	var w := 0.0
	if placa.font:
		w = placa.font.get_string_size(placa.text, HORIZONTAL_ALIGNMENT_LEFT, -1, int(fs)).x
	# no espaço da placa (px da fonte): à esquerda do texto, centro na altura das letras
	var px := Vector2(-(w * 0.5 + alto * 0.55), placa.offset.y + fs * 0.05)
	sp.position = placa.position
	sp.offset = px * placa.pixel_size / sp.pixel_size
	sp.visibility_range_end = placa.visibility_range_end
	sp.visible = placa.visible

# sobe (ou volta) a placa, o título e a patente de quem está montado: a placa fica 1,95 m + extra em cima do chão (André 2026-12-24)
func subir(no: Node3D, placa: Label3D, extra: float) -> void:
	if placa == null or not is_instance_valid(placa):
		return
	var y: float = 1.95 + extra
	if absf(placa.position.y - y) < 0.002:
		return
	placa.position.y = y
	for nome in ["TituloJogador", "PatenteJogador"]:
		var f: Node3D = no.get_node_or_null(nome)
		if f != null:
			f.position.y = y

# põe (ou tira, id "") o título em cima de quem tem a placa do nome; devolve o Label3D (ou null)
func por(no: Node3D, placa: Label3D, id: String) -> Label3D:
	var t: Label3D = no.get_node_or_null("TituloJogador")
	var T: Dictionary = dados_de(m.P).get(id, {}) if id != "" else {}
	if T.is_empty() or placa == null:
		if t:
			_brilham.erase(t)
			t.queue_free()
		return null
	if t == null:
		t = Label3D.new()
		t.name = "TituloJogador"
		t.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		t.fixed_size = true
		t.font = m.fonte_nome()
		t.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		no.add_child(t)
	var r: int = clampi(int(T.get("r", 0)), 0, 4)
	t.text = Idioma.frase(enfeite(str(T.nome), r))
	t.font_size = TAMANHO[r]
	t.outline_size = 9 if r >= 3 else 7
	t.pixel_size = placa.pixel_size
	t.modulate = COR[r]
	t.outline_modulate = CONTORNO[r]
	t.position = placa.position
	t.offset = Vector2(0, placa.offset.y + 64.0 * placa.font_size / 72.0)
	t.visibility_range_end = placa.visibility_range_end
	t.set_meta("r", r)
	if r >= 3:
		if not _brilham.has(t):
			_brilham.append(t)
	else:
		_brilham.erase(t)
	return t

var _brilho_passo := -1

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:titulos", us_parte)
		if us_parte >= 1000:
			L_parte.ev("titulos", t0_parte)

func _process_parte(dt: float) -> void:
	_t += dt
	_heroi()
	# brilho dos títulos difíceis: o Lendário pulsa (dourado que clareia), o Mítico corre do rosa ao dourado
	# FPS (conselho de auditoria 2026-11-13): trocar a cor de um Label3D refaz a malha das letras; 15 vezes por segundo
	# já dá o mesmo pulso a olho
	var passo := int(_t * 15.0)
	if passo == _brilho_passo:
		return
	_brilho_passo = passo
	for i in range(_brilham.size() - 1, -1, -1):
		var l = _brilham[i]
		if not is_instance_valid(l):
			_brilham.remove_at(i)
			continue
		if not l.is_visible_in_tree():
			continue
		var r: int = l.get_meta("r", 3)
		var s := 0.5 + 0.5 * sin(_t * (2.4 if r == 3 else 3.2))
		if r == 3:
			l.modulate = COR[3].lerp(Color("fff1c4"), s * 0.6)
			l.outline_modulate = CONTORNO[3].lerp(Color(0.85, 0.5, 0.05, 1.0), s * 0.5)
		else:
			var c := Color.from_hsv(fposmod(0.97 + 0.12 * (0.5 + 0.5 * sin(_t * 1.3)), 1.0), 0.62, 1.0)
			l.modulate = c.lerp(Color.WHITE, s * 0.35)
			l.outline_modulate = Color(0.45, 0.04, 0.16, 1.0).lerp(Color(0.95, 0.35, 0.2, 1.0), s * 0.6)

# nome e nível em cima do próprio herói (o corpo troca no criador: a placa vai junto para o corpo novo)
func _heroi() -> void:
	var h: Node3D = m.heroi
	if h == null or m.P == null:
		return
	if _placa == null or not is_instance_valid(_placa) or _placa.get_parent() != h:
		if _placa != null and is_instance_valid(_placa):
			_placa.queue_free()
		_placa = Label3D.new()
		_placa.name = "PlacaHeroi"
		_placa.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		_placa.fixed_size = true
		_placa.font = m.fonte_nome()
		_placa.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		_placa.font_size = 72
		_placa.outline_size = 7
		_placa.pixel_size = 0.00034 * 1.5 # do tamanho dos nomes dos NPCs (main.gd nome_legivel): legível no celular
		_placa.offset = Vector2(0, 52.0 / 1.5)
		_placa.modulate = preload("res://arena_pvp.gd").AZUL # o seu nome é azul, como o da sua facção e o do seu time na Arena (André 2026-11-26; online.gd cor_nome)
		_placa.outline_modulate = Color(0.06, 0.05, 0.04, 0.9)
		_placa.position = Vector3(0, 1.95, 0)
		h.add_child(_placa)
		_texto = ""
		_id_heroi = "-"
	var prog: Dictionary = m.P.prog
	var texto := "%s · Nv %d" % [str(m.hud.nome), int(prog.get("nivel", 1))]
	var cla = prog.get("cla")
	if cla is Dictionary and str(cla.get("n", "")) != "": # nome do clã antes do nome (André 2026-11-26)
		texto = "[%s] %s" % [str(cla.n), texto]
	var gu: Dictionary = m.P.guilda
	if gu.get("v") is Dictionary and int(gu.v.get("marca", 0)) > 0: # vantagem SS da Guilda: a marca no nome
		texto = "[SS] " + texto
	var na_arena: bool = m.arena_pvp != null and m.arena_pvp.ativo() # Arena PvP (André 2026-11-30): só o nome
	if na_arena:
		texto = str(m.hud.nome)
	if texto != _texto:
		_texto = texto
		_placa.text = Idioma.frase(texto)
	var tit = prog.get("tit")
	var id: String = str(tit.get("uso", "")) if tit is Dictionary and not na_arena else ""
	if id != _id_heroi:
		_id_heroi = id
		_tit_heroi = por(h, _placa, id)
	subir(h, _placa, float(m.montaria.alto_placa) if m.montaria != null else 0.0)
	# no criador e nas cenas a cabeça fica limpa
	var ver: bool = not (m.criador != null and m.criador.has_method("aberto") and m.criador.aberto())
	_placa.visible = ver
	if _tit_heroi != null and is_instance_valid(_tit_heroi):
		_tit_heroi.visible = ver
	# Patente de Guerra do herói (o escudo ao lado do nome): pelo prog, só quando muda
	var pt: int = int(Patente.do_prog(prog, m.P.agora_ms()).i) if ver else 0
	var raca := str(m.online.eu_raca) if m.online else ""
	var chave := "%d|%s|%s" % [pt, raca, _texto]
	if chave != _pt_heroi:
		_pt_heroi = chave
		patente(h, _placa, raca, pt)
