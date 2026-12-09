extends PanelContainer
# Menu Aparência da pracinha (André 2026-12-06): como o do jogo (godot-prototipo/criador.gd), só para testar a Yukmei.
# Penteado (o dela + os de moça do jogo, com molas: cabelo_troca.gd), cor do cabelo, dos olhos e da pele com as mesmas
# cores e a mesma conta de tinta do jogo (CRIADOR em shared/dados.js, TINTA em aparencia.gd), e altura.
# A escolha fica guardada no aparelho (user://aparencia.json).

const CabeloTroca = preload("res://cabelo_troca.gd")
const RoupaTroca = preload("res://roupa_troca.gd")
# CRIADOR (shared/dados.js); null = a cor original
const CORES := {
	"cabelo": [null, 0x1c1a1f, 0x3b2619, 0x6b4429, 0xa8401c, 0xd9b36c, 0xe9e4d8, 0x9a9894, 0x2f4f9c, 0xd9799a, 0x3f7a4a, 0x5b3a8a, 0x9c1c24],
	"olhos": [null, 0x6b3f22, 0xb07a2a, 0x3d8a4a, 0x3a6fd0, 0x8a96a0, 0x7a4ac0, 0xc02a2a, 0xe0b030],
	"pele": [null, 0xffe6d6, 0xf3cdb0, 0xe2ad88, 0xc68a62, 0x996344, 0x6e4530],
}
const TITULOS := {"cabelo": "Cor do cabelo", "olhos": "Olhos", "pele": "Pele"}
const ALTURA := [0.92, 1.08]
const OURO := Color(0.86, 0.72, 0.42)
const TEXTO := Color(1, 0.92, 0.7)
const ARQUIVO := "user://aparencia.json"
const LARGURA := 470.0

var heroi: Node3D
var estado := {"corpo": 0, "penteado": "", "traje": "", "traje_cor": "green", "cabelo": null, "olhos": null, "pele": null, "altura": 1.0, "cima": "", "baixo": "", "pes": "", "acessorio": ""}
var _mats_cabelo := []
var _medias := {}
var _botoes := {} # chave -> [[valor, botão]]
var corpos := [] # nomes dos corpos (main.gd MODELOS)
var ao_trocar_corpo: Callable
var _fl_corpo: HFlowContainer
var _fl_penteado: HFlowContainer

func _init() -> void:
	if FileAccess.file_exists(ARQUIVO):
		var d = JSON.parse_string(FileAccess.get_file_as_string(ARQUIVO))
		if d is Dictionary:
			for k in estado:
				if d.has(k):
					estado[k] = d[k]
	if not (estado.penteado in CabeloTroca.IDS or estado.penteado == "yukmei"):
		estado.penteado = ""
	estado.corpo = int(estado.corpo)
	if not (estado.traje in RoupaTroca.FORMAS):
		estado.traje = ""
	if not (estado.traje_cor in RoupaTroca.CORES):
		estado.traje_cor = "green"
	var ids := RoupaTroca.pecas().map(func(p): return p.id)
	for e in RoupaTroca.ENCAIXES:
		if not (estado[e] in ids):
			estado[e] = ""
	_montar()

# ----- aplicar no corpo -----
func ligar(h: Node3D) -> void:
	heroi = h
	_mats_cabelo = []
	_medias.clear()
	if estado.penteado not in _penteados():
		estado.penteado = ""
	_botoes_corpo()
	_botoes_penteado()
	aplicar_tudo()

# a elfa é careca: o "dela" vira "Careca" e o da Yukmei entra como opção
func _penteados() -> Array:
	return ([""] + CabeloTroca.IDS) if int(estado.corpo) == 0 else (["", "yukmei"] + CabeloTroca.IDS)

func _botao_texto(t: String, acao: Callable) -> Button:
	var b := Button.new()
	b.text = t
	b.custom_minimum_size = Vector2(130, 52)
	b.add_theme_font_size_override("font_size", 19)
	b.add_theme_color_override("font_color", TEXTO)
	b.pressed.connect(acao)
	return b

func _botoes_corpo() -> void:
	for c in _fl_corpo.get_children():
		c.queue_free()
	_botoes["corpo"] = []
	for i in corpos.size():
		var b := _botao_texto(corpos[i], _escolher.bind("corpo", i))
		_fl_corpo.add_child(b)
		_botoes["corpo"].append([i, b])
	_marcar()

func _botoes_penteado() -> void:
	for c in _fl_penteado.get_children():
		c.queue_free()
	_botoes["penteado"] = []
	for id in _penteados():
		var nome: String = CabeloTroca.NOMES[id]
		if id == "" and int(estado.corpo) != 0:
			nome = "Careca"
		var b := _botao_texto(nome, _escolher.bind("penteado", id))
		_fl_penteado.add_child(b)
		_botoes["penteado"].append([id, b])
	_marcar()

func aplicar_tudo() -> void:
	if heroi == null:
		return
	_mats_cabelo = CabeloTroca.aplicar(heroi, estado.penteado).filter(func(x): return x != null)
	_traje()
	heroi.scale = Vector3.ONE * clampf(float(estado.altura), ALTURA[0], ALTURA[1])
	for k in ["cabelo", "olhos", "pele"]:
		_tingir(k)

# traje só na Yukmei (os moldes são de corpo VRoid)
func _traje() -> void:
	if heroi:
		RoupaTroca.aplicar(heroi, estado.traje if int(estado.corpo) == 0 else "", estado.traje_cor)
		for e in RoupaTroca.ENCAIXES:
			RoupaTroca.vestir_peca(heroi, e, estado[e] if int(estado.corpo) == 0 else "")

func _mats_do(parte: String) -> Array:
	var r := []
	if parte == "cabelo":
		r = _mats_cabelo.duplicate()
	var trecho: Array = {"cabelo": ["FaceBrow"], "olhos": ["EyeIris"], "pele": ["SKIN"]}[parte]
	for mi in heroi.find_children("*", "MeshInstance3D", true, false):
		if mi.has_meta("penteado") or mi.mesh == null:
			continue
		for s in mi.mesh.get_surface_count():
			var m: Variant = mi.mesh.surface_get_material(s)
			if m is ShaderMaterial and not r.has(m):
				for t in trecho:
					if t in m.resource_name:
						r.append(m)
	return r

func _media(m: ShaderMaterial, claro: bool) -> Color:
	if m.has_meta("media"):
		return m.get_meta("media")
	if _medias.has(m):
		return _medias[m]
	var r := Color(0.5, 0.5, 0.5)
	var tex = m.get_shader_parameter("_MainTex")
	if tex is Texture2D:
		var img: Image = tex.get_image()
		if img:
			img = img.duplicate()
			if img.is_compressed():
				img.decompress()
			img.convert(Image.FORMAT_RGBA8)
			img.resize(48, 48, Image.INTERPOLATE_BILINEAR)
			var px := []
			var soma := Vector3.ZERO
			for y in 48:
				for x in 48:
					var c := img.get_pixel(x, y)
					if c.a > 0.3:
						px.append(Vector3(c.r, c.g, c.b))
						soma += Vector3(c.r, c.g, c.b)
			if px.size() > 0:
				soma /= px.size()
				if claro: # pele: só a parte clara (sem os traços desenhados), como no jogo
					var lum := soma.dot(Vector3(0.3, 0.59, 0.11))
					var s2 := Vector3.ZERO
					var n := 0
					for p in px:
						if p.dot(Vector3(0.3, 0.59, 0.11)) >= lum:
							s2 += p
							n += 1
					if n > 0:
						soma = s2 / n
				r = Color(soma.x, soma.y, soma.z)
	_medias[m] = r
	return r

func _lin(c: Color) -> Vector3:
	var l := c.srgb_to_linear()
	return Vector3(l.r, l.g, l.b)

func _tingir(parte: String) -> void:
	var v = estado[parte]
	for m in _mats_do(parte):
		var lista := [m]
		if m.next_pass is ShaderMaterial:
			lista.append(m.next_pass)
		for mm in lista:
			if v == null:
				mm.set_shader_parameter("tinta_on", 0.0)
				continue
			mm.set_shader_parameter("tinta_on", 1.0)
			mm.set_shader_parameter("tinta_cor", _lin(Color.hex(int(v) << 8 | 0xff)))
			mm.set_shader_parameter("tinta_media", _lin(_media(m, parte == "pele")))
			mm.set_shader_parameter("tinta_piso", _lin(Color8(0x4a, 0x30, 0x24)))
			mm.set_shader_parameter("tinta_razao", 1.0 if parte == "pele" else 0.0)
			mm.set_shader_parameter("tinta_teto", _lin(Color.WHITE * (0.62 if parte == "cabelo" else 0.95)).x)

func _salvar() -> void:
	var f := FileAccess.open(ARQUIVO, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(estado))

func _escolher(chave: String, valor) -> void:
	estado[chave] = valor
	if chave == "corpo":
		_salvar()
		if ao_trocar_corpo.is_valid():
			ao_trocar_corpo.call(int(valor)) # o main troca o corpo e chama ligar()
		return
	if chave == "penteado":
		aplicar_tudo()
	elif chave == "traje" or chave == "traje_cor":
		_traje()
	elif chave in RoupaTroca.ENCAIXES:
		if heroi:
			RoupaTroca.vestir_peca(heroi, chave, valor if int(estado.corpo) == 0 else "")
	elif chave == "altura":
		if heroi:
			heroi.scale = Vector3.ONE * float(valor)
	else:
		_tingir(chave)
	_marcar()
	_salvar()

# ----- tela -----
func _caixa(fundo: Color, borda: Color, largura := 2) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = fundo
	sb.border_color = borda
	sb.set_border_width_all(largura)
	sb.set_corner_radius_all(8)
	sb.set_content_margin_all(10)
	return sb

func _rotulo(t: String, tam: int, cor: Color) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", tam)
	l.add_theme_color_override("font_color", cor)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l

func _montar() -> void:
	add_theme_stylebox_override("panel", _caixa(Color(0.1, 0.088, 0.072, 0.95), Color(0.72, 0.57, 0.32, 0.9)))
	anchor_left = 1.0
	anchor_right = 1.0
	anchor_top = 0.0
	anchor_bottom = 1.0
	offset_left = -LARGURA - 14
	offset_right = -14
	offset_top = 14
	offset_bottom = -14
	var vb_fora := VBoxContainer.new()
	vb_fora.add_theme_constant_override("separation", 10)
	add_child(vb_fora)
	vb_fora.add_child(_rotulo("APARÊNCIA", 22, OURO))
	vb_fora.add_child(_rotulo("Arraste para girar, pinça para zoom, dois dedos para mover.", 17, TEXTO))
	var rol := ScrollContainer.new()
	rol.size_flags_vertical = Control.SIZE_EXPAND_FILL
	rol.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	vb_fora.add_child(rol)
	var vb := VBoxContainer.new()
	vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	vb.add_theme_constant_override("separation", 10)
	rol.add_child(vb)
	# corpo
	vb.add_child(_rotulo("Corpo", 19, OURO))
	_fl_corpo = HFlowContainer.new()
	_fl_corpo.add_theme_constant_override("h_separation", 8)
	_fl_corpo.add_theme_constant_override("v_separation", 8)
	vb.add_child(_fl_corpo)
	# penteado (os botões mudam com o corpo: _botoes_penteado)
	vb.add_child(_rotulo("Penteado", 19, OURO))
	_fl_penteado = HFlowContainer.new()
	_fl_penteado.add_theme_constant_override("h_separation", 8)
	_fl_penteado.add_theme_constant_override("v_separation", 8)
	vb.add_child(_fl_penteado)
	# traje (André 2026-12-06): molde de roupa dos VRoid CC0 + textura "Elegant Dress" do Booth
	for par in [["traje", "Traje", [""] + RoupaTroca.FORMAS, RoupaTroca.NOMES_FORMA], ["traje_cor", "Cor do traje", RoupaTroca.CORES, RoupaTroca.NOMES_COR]]:
		vb.add_child(_rotulo(par[1], 19, OURO))
		var ft := HFlowContainer.new()
		ft.add_theme_constant_override("h_separation", 8)
		ft.add_theme_constant_override("v_separation", 8)
		vb.add_child(ft)
		_botoes[par[0]] = []
		for v in par[2]:
			var b := Button.new()
			b.text = par[3][v]
			b.custom_minimum_size = Vector2(130, 52)
			b.add_theme_font_size_override("font_size", 18)
			b.add_theme_color_override("font_color", TEXTO)
			b.pressed.connect(_escolher.bind(par[0], v))
			ft.add_child(b)
			_botoes[par[0]].append([v, b])
	# peças soltas dos 11 VRoid CC0 (André 2026-12-06: "gerar roupas diferentes"), só na Yukmei
	vb.add_child(_rotulo("Peças de roupa (só na Yukmei; o gabarito de cada uma está nos arquivos do projeto)", 16, TEXTO))
	for e in RoupaTroca.ENCAIXES:
		vb.add_child(_rotulo(RoupaTroca.NOMES_ENCAIXE[e], 19, OURO))
		var fp := HFlowContainer.new()
		fp.add_theme_constant_override("h_separation", 8)
		fp.add_theme_constant_override("v_separation", 8)
		vb.add_child(fp)
		_botoes[e] = []
		var opcoes := [{"id": "", "nome": "Nenhum"}] + RoupaTroca.pecas().filter(func(p): return p.encaixe == e)
		for p in opcoes:
			var b := Button.new()
			b.text = p.nome
			b.custom_minimum_size = Vector2(130, 48)
			b.add_theme_font_size_override("font_size", 16)
			b.add_theme_color_override("font_color", TEXTO)
			b.pressed.connect(_escolher.bind(e, p.id))
			fp.add_child(b)
			_botoes[e].append([p.id, b])
	# cores
	for k in ["cabelo", "olhos", "pele"]:
		vb.add_child(_rotulo(TITULOS[k], 19, OURO))
		var fc := HFlowContainer.new()
		fc.add_theme_constant_override("h_separation", 8)
		fc.add_theme_constant_override("v_separation", 8)
		vb.add_child(fc)
		_botoes[k] = []
		for c in CORES[k]:
			var b := Button.new()
			b.custom_minimum_size = Vector2(54, 54)
			if c == null:
				b.text = "orig."
				b.add_theme_font_size_override("font_size", 14)
				b.add_theme_color_override("font_color", TEXTO)
			b.pressed.connect(_escolher.bind(k, c))
			fc.add_child(b)
			_botoes[k].append([c, b])
	# altura
	vb.add_child(_rotulo("Altura", 19, OURO))
	var hs := HSlider.new()
	hs.min_value = ALTURA[0]
	hs.max_value = ALTURA[1]
	hs.step = 0.01
	hs.value = float(estado.altura)
	hs.custom_minimum_size = Vector2(0, 44)
	hs.value_changed.connect(func(v): _escolher("altura", v))
	vb.add_child(hs)
	var fechar := Button.new()
	fechar.text = "Fechar"
	fechar.custom_minimum_size = Vector2(0, 56)
	fechar.add_theme_font_size_override("font_size", 21)
	fechar.add_theme_color_override("font_color", TEXTO)
	fechar.add_theme_stylebox_override("normal", _caixa(Color(0.33, 0.16, 0.12, 0.95), Color(0.72, 0.57, 0.32, 0.9)))
	fechar.pressed.connect(func(): visible = false)
	vb_fora.add_child(fechar)
	_marcar()

func _marcar() -> void:
	for k in _botoes:
		for par in _botoes[k]:
			var b: Button = par[1]
			var texto: bool = k in ["corpo", "penteado", "traje", "traje_cor"] or k in RoupaTroca.ENCAIXES
			var on: bool = estado[k] == par[0] or (not texto and par[0] != null and estado[k] != null and int(estado[k]) == int(par[0]))
			var fundo := Color(0.16, 0.14, 0.11)
			if not texto and par[0] != null:
				fundo = Color.hex(int(par[0]) << 8 | 0xff)
			elif on and texto:
				fundo = Color(0.33, 0.24, 0.12)
			var sb := _caixa(fundo, OURO if on else Color(0.45, 0.38, 0.26), 4 if on else 1)
			for st in ["normal", "hover", "pressed", "focus"]:
				b.add_theme_stylebox_override(st, sb)
