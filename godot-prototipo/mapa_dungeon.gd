extends Control
const Idioma = preload("res://idioma.gd")
# Mapa da dungeon (André 2026-12-08: "quando entra na dungeon, o mapa que deve aparecer é o mapa da dungeon... pode
# aparecer de acordo com o que você vai explorando"). Dentro de qualquer dungeon de grade (terreno.gd dungeons), o
# minimapa e o mapa aberto mostram a planta dela no lugar do mundo de cima: só o pedaço que o herói já viu (raio
# VE m em volta dele), guardado no celular (user://mapa_dungeon.cfg) para a próxima corrida. Chão em tons de pedra
# (mais claro = mais alto), a beira da rocha marcada, as fogueiras acesas e o herói. minimapa.gd liga e desliga.

const VE := 13.0 # m em volta do herói que aparecem no mapa
const CEL := 4 # células da grade (0,5 m) por quadradinho da névoa: 2 m
const ARQ := "user://mapa_dungeon.cfg"
const COR_BAIXO := Color(0.34, 0.37, 0.42)
const COR_ALTO := Color(0.78, 0.72, 0.6)
const COR_BEIRA := Color(0.9, 0.82, 0.62)
const COR_FUNDO := Color(0.03, 0.035, 0.045)
const COR_FOGO := Color("ff9a2e")

var mm # minimapa.gd
var D := {} # a dungeon onde o herói está (terreno.gd dungeons), ou vazio
var _est := {} # id -> {img, tex, vis: PackedByteArray, mw, mh, y0, y1}
var _sujo := false
var _sujo_arq := false
var _rev_t := 0.0
var _salvar_t := 0.0
var mini_tex: TextureRect # no círculo do minimapa
var mini_marcas: Control
var grande_tex: TextureRect # mapa aberto
var marcas_grande: Control
var botao_x := Rect2()
var aberto := false

func _init(minimapa) -> void:
	mm = minimapa

func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	visible = false
	# minimapa: a planta no círculo, com o mesmo recorte redondo e a moldura escurecida
	mini_tex = TextureRect.new()
	mini_tex.set_anchors_preset(Control.PRESET_FULL_RECT)
	mini_tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	mini_tex.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mini_tex.visible = false
	var sm := ShaderMaterial.new()
	sm.shader = Shader.new()
	sm.shader.code = """shader_type canvas_item;
uniform vec2 centro = vec2(0.5);
uniform vec2 alcance = vec2(0.3);
uniform vec4 fundo : source_color = vec4(0.03, 0.035, 0.045, 1.0);
void fragment() {
	vec2 d = UV - 0.5;
	float r = length(d);
	vec2 uv = centro + d * alcance;
	vec4 t = (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? vec4(0.0) : texture(TEXTURE, uv);
	vec3 c = mix(fundo.rgb, t.rgb, t.a);
	c *= 1.0 - smoothstep(0.36, 0.5, r) * 0.35;
	COLOR = vec4(c, 1.0 - smoothstep(0.485, 0.5, r));
}"""
	sm.set_shader_parameter("fundo", COR_FUNDO)
	mini_tex.material = sm
	mm.mini.add_child(mini_tex)
	mm.mini.move_child(mini_tex, mm.mapa_mini.get_index() + 1)
	mini_marcas = Control.new()
	mini_marcas.set_anchors_preset(Control.PRESET_FULL_RECT)
	mini_marcas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mini_marcas.visible = false
	mini_marcas.draw.connect(_desenhar_mini)
	mm.mini.add_child(mini_marcas)
	# mapa aberto: tela inteira, fundo escuro, a planta inteira cabendo na tela
	var escuro := ColorRect.new()
	escuro.color = Color(0.015, 0.02, 0.025, 1.0)
	escuro.set_anchors_preset(Control.PRESET_FULL_RECT)
	escuro.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(escuro)
	grande_tex = TextureRect.new()
	grande_tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	grande_tex.stretch_mode = TextureRect.STRETCH_SCALE
	grande_tex.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	grande_tex.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(grande_tex)
	marcas_grande = Control.new() # por cima da planta (o draw do próprio Control fica embaixo dos filhos)
	marcas_grande.set_anchors_preset(Control.PRESET_FULL_RECT)
	marcas_grande.mouse_filter = Control.MOUSE_FILTER_IGNORE
	marcas_grande.draw.connect(_desenhar_grande)
	add_child(marcas_grande)
	_ler()

# a dungeon de grade em p (abaixo do teto dela), ou vazio
func dungeon_em(p: Vector3) -> Dictionary:
	var T = mm.m.terreno
	if T == null or T.dungeons.is_empty():
		return {}
	var c: Dictionary = T.no_dungeon(p.x, p.z)
	if c.is_empty() or p.y + 0.3 >= float(c.topo) - 0.2:
		return {}
	for g in T.dungeons:
		if g.id == c.dg:
			return g
	return {}

# chamado pelo minimapa.gd a cada quadro com o herói (ou o recruta do "Ver"): liga, revela e desenha
func passo(dt: float, p: Vector3) -> bool:
	var g := dungeon_em(p)
	if g.is_empty() and not D.is_empty() and Engine.get_process_frames() % 30 != 0:
		g = D # no meio de um pulo perto do teto: segura o mapa até a próxima conferida
		if p.y > float(_est[D.id].y1) + 8.0 or not (D.caixa as Rect2).grow(4.0).has_point(Vector2(p.x, p.z)):
			g = {}
	if g.get("id", "") != D.get("id", ""):
		D = g
		if not D.is_empty():
			_estado(D)
			mini_tex.texture = _est[D.id].tex
			grande_tex.texture = _est[D.id].tex
		_rev_t = 0.0
	var dentro := not D.is_empty()
	mini_tex.visible = dentro
	mini_marcas.visible = dentro
	if not dentro:
		if aberto:
			fechar()
		_salvar_se_preciso(dt)
		return false
	_rev_t -= dt
	if _rev_t <= 0.0:
		_rev_t = 0.2
		_revelar(p)
	if _sujo:
		_sujo = false
		_est[D.id].tex.update(_est[D.id].img)
	var tam := Vector2(float(D.nx) * float(D.passo), float(D.nz) * float(D.passo))
	var sm: ShaderMaterial = mini_tex.material
	sm.set_shader_parameter("centro", _uv(p.x, p.z))
	sm.set_shader_parameter("alcance", Vector2.ONE * mm.ALCANCE * 2.0 / tam)
	if Engine.get_process_frames() % 3 == 0:
		mini_marcas.queue_redraw()
	if aberto:
		size = get_viewport().get_visible_rect().size
		_arrumar()
		marcas_grande.queue_redraw()
	_salvar_se_preciso(dt)
	return true

func _uv(x: float, z: float) -> Vector2:
	return Vector2(((x - float(D.x0)) / float(D.passo) + 0.5) / float(D.nx), ((z - float(D.z0)) / float(D.passo) + 0.5) / float(D.nz))

# ---------- a planta e a névoa ----------
func _estado(g: Dictionary) -> void:
	if _est.has(g.id) and _est[g.id].has("img"):
		return
	var nx: int = g.nx
	var nz: int = g.nz
	var ch: PackedInt32Array = g.chao
	var y0 := 1e9
	var y1 := -1e9
	for v in ch:
		if v != -32768:
			y0 = minf(y0, v / 100.0)
			y1 = maxf(y1, v / 100.0)
	var mw := ceili(nx / float(CEL))
	var mh := ceili(nz / float(CEL))
	var vis := PackedByteArray()
	vis.resize(mw * mh)
	var salvo = _est.get(g.id, {}).get("salvo")
	if salvo is PackedByteArray and salvo.size() == mw * mh:
		vis = salvo
	var img := Image.create(nx, nz, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	_est[g.id] = {"img": img, "tex": null, "vis": vis, "mw": mw, "mh": mh, "y0": y0, "y1": maxf(y1, y0 + 1.0)}
	for k in vis.size():
		if vis[k] != 0:
			_pintar(g, k % mw, k / mw)
	_est[g.id].tex = ImageTexture.create_from_image(img)

func _revelar(p: Vector3) -> void:
	var e: Dictionary = _est[D.id]
	var ps: float = float(D.passo) * CEL
	var ci := int(floor((p.x - float(D.x0)) / ps))
	var cj := int(floor((p.z - float(D.z0)) / ps))
	var r := int(ceil(VE / ps))
	var vis: PackedByteArray = e.vis
	for j in range(maxi(0, cj - r), mini(e.mh - 1, cj + r) + 1):
		for i in range(maxi(0, ci - r), mini(e.mw - 1, ci + r) + 1):
			var k: int = j * e.mw + i
			if vis[k] != 0:
				continue
			if Vector2(i - ci, j - cj).length() > VE / ps:
				continue
			vis[k] = 1
			_pintar(D, i, j)
			_sujo = true
			_sujo_arq = true
	e.vis = vis

# pinta um quadradinho da névoa (CEL x CEL células): rocha fica vazia, chão no tom da altura, beira da rocha clara
func _pintar(g: Dictionary, mi: int, mj: int) -> void:
	var e: Dictionary = _est[g.id]
	var img: Image = e.img
	var nx: int = g.nx
	var nz: int = g.nz
	var ch: PackedInt32Array = g.chao
	for j in range(mj * CEL, mini(nz, mj * CEL + CEL)):
		for i in range(mi * CEL, mini(nx, mi * CEL + CEL)):
			var v: int = ch[j * nx + i]
			if v == -32768:
				continue
			var beira := false
			for o in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
				var a: int = i + o.x
				var b: int = j + o.y
				if a < 0 or b < 0 or a >= nx or b >= nz or ch[b * nx + a] == -32768:
					beira = true
					break
				if absi(ch[b * nx + a] - v) > 90: # degrau de quase 1 m: linha mais escura
					beira = true
			var t := clampf((v / 100.0 - float(e.y0)) / (float(e.y1) - float(e.y0)), 0.0, 1.0)
			var c := COR_BAIXO.lerp(COR_ALTO, t)
			if beira:
				c = COR_BEIRA if _rocha_perto(ch, nx, nz, i, j) else c.darkened(0.35)
			img.set_pixel(i, j, c)

func _rocha_perto(ch: PackedInt32Array, nx: int, nz: int, i: int, j: int) -> bool:
	for o in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		var a: int = i + o.x
		var b: int = j + o.y
		if a < 0 or b < 0 or a >= nx or b >= nz or ch[b * nx + a] == -32768:
			return true
	return false

func _visto(g: Dictionary, x: float, z: float) -> bool:
	var e: Dictionary = _est.get(g.id, {})
	if not e.has("vis"):
		return false
	var ps: float = float(g.passo) * CEL
	var i := int(floor((x - float(g.x0)) / ps))
	var j := int(floor((z - float(g.z0)) / ps))
	return i >= 0 and j >= 0 and i < e.mw and j < e.mh and e.vis[j * e.mw + i] != 0

# ---------- gravado no celular ----------
func _ler() -> void:
	var cf := ConfigFile.new()
	if cf.load(ARQ) != OK:
		return
	for id in cf.get_section_keys("vis") if cf.has_section("vis") else []:
		var v = cf.get_value("vis", id)
		if v is PackedByteArray:
			_est[id] = {"salvo": v}

func _salvar_se_preciso(dt: float) -> void:
	_salvar_t -= dt
	if not _sujo_arq or _salvar_t > 0.0:
		return
	_salvar_t = 15.0
	salvar()

func salvar() -> void:
	if not _sujo_arq:
		return
	_sujo_arq = false
	var cf := ConfigFile.new()
	cf.load(ARQ)
	for id in _est:
		if _est[id].has("vis"):
			cf.set_value("vis", id, _est[id].vis)
	cf.save(ARQ)

# ---------- desenho ----------
func _herois() -> Array: # [Vector2 onde, Color] dos outros do time dentro da mesma dungeon
	var l := []
	if mm.m.online and mm.m.online.get("ligado") and mm.m.online.get("outros") is Dictionary:
		for o in mm.m.online.outros.values():
			var no = o.get("no") if o is Dictionary else null
			if no is Node3D and is_instance_valid(no) and no.visible and dungeon_em(no.position).get("id", "") == D.id:
				l.append([Vector2(no.position.x, no.position.z), Color("8fe388")])
	return l

# as fogueiras da dungeon (o índice do nó onde ficam, shared/corrida.js), em metros (x, z)
func _fogueiras() -> Array:
	var l := []
	for f in D.get("fogueiras", []):
		var n = D.nos[int(f)] if (f is float or f is int) and int(f) < D.nos.size() else f
		if n is Dictionary:
			l.append(Vector2(float(n.x), float(n.z)))
	return l

func _desenhar_mini() -> void:
	if D.is_empty():
		return
	var c := mini_marcas
	var meio := c.size * 0.5
	var p: Vector3 = mm.m.centro_visao()
	var k: float = mm.RAIO / mm.ALCANCE
	for f in _fogueiras():
		var q: Vector2 = meio + (f - Vector2(p.x, p.z)) * k
		if q.distance_to(meio) < mm.RAIO - 6.0 and _visto(D, f.x, f.y):
			c.draw_circle(q, 4.0, Color(0, 0, 0, 0.6))
			c.draw_circle(q, 3.0, COR_FOGO)
	for h in _herois():
		var q: Vector2 = meio + (h[0] - Vector2(p.x, p.z)) * k
		if q.distance_to(meio) < mm.RAIO - 5.0:
			c.draw_circle(q, 3.5, Color(0, 0, 0, 0.6))
			c.draw_circle(q, 2.6, h[1])
	mm._seta(c, meio, mm._frente_heroi(), 9.0, mm.COR_OURO)

func abrir() -> void:
	aberto = true
	visible = true
	position = Vector2.ZERO
	size = get_viewport().get_visible_rect().size
	_arrumar()
	marcas_grande.queue_redraw()

func fechar() -> void:
	aberto = false
	visible = false

# a planta inteira cabendo na tela, com margem
func _arrumar() -> void:
	if D.is_empty():
		return
	var tam := Vector2(float(D.nx), float(D.nz))
	var area := size - Vector2(80, 120)
	var s: float = minf(area.x / tam.x, area.y / tam.y)
	grande_tex.size = tam * s
	grande_tex.position = (size - grande_tex.size) * 0.5 + Vector2(0, 16)

func _no_grande(x: float, z: float) -> Vector2:
	return grande_tex.position + _uv(x, z) * grande_tex.size

func _desenhar_grande() -> void:
	if D.is_empty():
		return
	mm._texto(marcas_grande, Vector2(size.x * 0.5, 40.0), str(D.nome), 28, Color(1, 0.92, 0.75))
	mm._texto(marcas_grande, Vector2(size.x * 0.5, 70.0), "Só aparece o que você já explorou", 15, Color(0.75, 0.75, 0.72))
	for fg in _fogueiras():
		if _visto(D, fg.x, fg.y):
			var q := _no_grande(fg.x, fg.y)
			marcas_grande.draw_circle(q, 6.0, Color(0, 0, 0, 0.6))
			marcas_grande.draw_circle(q, 4.5, COR_FOGO)
	for h in _herois():
		var q := _no_grande(h[0].x, h[0].y)
		marcas_grande.draw_circle(q, 5.5, Color(0, 0, 0, 0.6))
		marcas_grande.draw_circle(q, 4.0, h[1])
	var p: Vector3 = mm.m.centro_visao()
	mm._seta(marcas_grande, _no_grande(p.x, p.z), mm._frente_heroi(), 12.0, mm.COR_OURO)
	# X de fechar
	var cx := Vector2(size.x - 40.0, 40.0)
	botao_x = Rect2(cx - Vector2(26, 26), Vector2(52, 52))
	marcas_grande.draw_circle(cx, 17.0, Color(0.05, 0.04, 0.03, 0.85))
	marcas_grande.draw_arc(cx, 17.0, 0, TAU, 32, Color("c9a35a"), 1.5, true)
	marcas_grande.draw_line(cx + Vector2(-6, -6), cx + Vector2(6, 6), Color(1, 0.95, 0.85), 2.5, true)
	marcas_grande.draw_line(cx + Vector2(6, -6), cx + Vector2(-6, 6), Color(1, 0.95, 0.85), 2.5, true)
