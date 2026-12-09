extends RefCounted
# Zona segura da área inicial (André 2026-12-02: "toda essa área dentro do retângulo vai ser safe... no rio já é zona de
# combate"). A regra é do servidor (shared/guerra.js zonaSeguraGuerra + shared/dados.js naZonaInicial); aqui só a borda
# para o mapa 2D, o minimapa e o mapa 3D, lida de dados/zona_inicial.json (ferramentas/zona-inicial/exportar.mjs).
# Linha verde tracejada com contorno escuro (o verde do selo "seguro" do HUD) e um selo de bandeirinhas com o nome.
const Idioma = preload("res://idioma.gd")
const COR := Color("6fbf5a")
const COR_ESCURA := Color(0.04, 0.08, 0.03, 0.75)
const ROTULO := Vector2(120.0, -400.0) # onde vai o selo com o nome no mapa (no alto, longe das vilas)

static var _borda := PackedVector2Array()
static var _lido := false

static func borda() -> PackedVector2Array:
	if not _lido:
		_lido = true
		if FileAccess.file_exists("res://dados/zona_inicial.json"):
			var d = JSON.parse_string(FileAccess.get_file_as_string("res://dados/zona_inicial.json"))
			if typeof(d) == TYPE_DICTIONARY and d.get("ligada", false):
				for p in d.get("borda", []):
					_borda.append(Vector2(float(p[0]), float(p[1])))
	return _borda

# (x, z) dentro da área inicial, pela borda (a regra de verdade é a do servidor, naZonaInicial; aqui só para mostrar o preço do
# pack, André 2026-12-03). folga: m fora da linha que ainda contam (o cais da Dona Marta fica em cima da costa)
static func dentro(x: float, z: float, folga := 8.0) -> bool:
	var B := borda()
	if B.size() < 3:
		return false
	var q := Vector2(x, z)
	if Geometry2D.is_point_in_polygon(q, B):
		return true
	for i in B.size() - 1:
		if q.distance_to(Geometry2D.get_closest_point_to_segment(q, B[i], B[i + 1])) <= folga:
			return true
	return false

# desenha a borda: em(x, z) -> ponto na tela (ou null/fora); tela = área visível (pula o que está fora);
# traco = px de cada risco do tracejado; larg = grossura da linha; pontos = só um pedaço da borda (minimapa, parte 17:
# os pontos perto do herói, com um ponto longe no lugar de cada trecho cortado), null = a borda inteira
static func desenhar(c: CanvasItem, em: Callable, tela: Rect2, larg := 3.0, traco := 10.0, pontos = null) -> void:
	var B: PackedVector2Array = borda() if pontos == null else pontos
	if B.size() < 2:
		return
	var ant = null
	var anda := 0.0
	for w in B:
		var s = em.call(w.x, w.y)
		if s == null or not (s is Vector2) or s.x < -9000.0:
			ant = null
			continue
		if ant != null and (tela.has_point(ant) or tela.has_point(s)):
			c.draw_line(ant, s, COR_ESCURA, larg + 2.5, true)
			# tracejado: risco e vão do mesmo tamanho, contando ao longo da linha
			var seg: Vector2 = s - ant
			var L := seg.length()
			var t := 0.0
			while t < L:
				var fase := fmod(anda + t, traco * 2.0)
				var ate := minf(L, t + (traco - fase if fase < traco else traco * 2.0 - fase))
				if fase < traco:
					c.draw_line(ant + seg * (t / L), ant + seg * (ate / L), COR, larg, true)
				t = ate if ate > t else L
			anda += L
		ant = s

# selo do nome: bandeirinha verde e "Zona segura (área inicial)" numa fita escura
static func rotulo(c: CanvasItem, q: Vector2, fonte: Font, tam := 14) -> void:
	var txt := Idioma.frase("Zona segura (área inicial)")
	var w := fonte.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, tam).x
	var r := Rect2(q - Vector2(w * 0.5 + 22.0, tam * 0.9), Vector2(w + 32.0, tam * 1.7))
	c.draw_rect(r, Color(0.05, 0.06, 0.04, 0.82))
	c.draw_rect(r, COR, false, 1.5)
	var m := r.position + Vector2(12.0, r.size.y * 0.5)
	c.draw_line(m + Vector2(-4, 7), m + Vector2(-4, -8), Color("8a6a44"), 1.8, true) # mastro
	c.draw_colored_polygon(PackedVector2Array([m + Vector2(-4, -8), m + Vector2(6, -4.5), m + Vector2(-4, -1)]), COR) # bandeira
	c.draw_string(fonte, Vector2(r.position.x + 24.0, q.y + tam * 0.35), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, tam, Color(0.9, 1.0, 0.86))
