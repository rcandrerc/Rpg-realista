extends Control
# HUD desenhado à mão (rápido no celular): quadro da Yukmei (vida, mana, experiência, ouro), minimapa com a zona,
# alvo no alto, joystick que nasce onde o dedo toca (esquerda), arrastar o resto gira a câmera, pinça dá zoom,
# botões de luta no canto direito (atacar, 3 habilidades, rolar, poção) e o botão de ação do que está perto.
const D = preload("res://dados.gd")
const E = preload("res://estado.gd")

const JOY_RAIO := 90.0
const OURO := Color(0.86, 0.72, 0.42)
const FUNDO := Color(0.05, 0.043, 0.036, 0.8)
const BORDA := Color(0.55, 0.42, 0.25, 0.9)
const TEXTO := Color(1, 0.94, 0.8)

var jogo
var fonte: Font
var fonte_negrito: Font
var toques := {}
var _toque_ini := {}
var cam_dedos := {}
var pinca := 0.0
var joy_centro := Vector2.ZERO
var joy_dedo := Vector2.ZERO
var joy_ativo := false
var botoes: Array = [] # {id, centro, raio, rotulo}
var avisos: Array = [] # [texto, cor, vida]
var dano_flash := 0.0
var lugar_nome := ""
var lugar_tempo := 0.0
var fps := 0

# habilidades por arma: 6 cada, 4 equipadas nos botões (Herói > Habilidades). desc aparece na janela.
const HAB := {
	"espada": [
		{"id": "poderoso", "nome": "Golpe Poderoso", "curto": "Poder", "nv": 1, "cd": 6.0, "mp": 15, "desc": "Corte de cima para baixo que racha o chão e atordoa."},
		{"id": "redemoinho", "nome": "Redemoinho", "curto": "Giro", "nv": 8, "cd": 9.0, "mp": 25, "desc": "Três giros com a espada, acerta tudo em volta."},
		{"id": "grito", "nome": "Grito de Guerra", "curto": "Grito", "nv": 15, "cd": 30.0, "mp": 20, "desc": "+35% de ataque por 12 segundos e empurra quem está perto."},
		{"id": "salto", "nome": "Salto Esmagador", "curto": "Salto", "nv": 30, "cd": 12.0, "mp": 35, "desc": "Pula no inimigo e esmaga a área da queda."},
		{"id": "estocada", "nome": "Estocada Relâmpago", "curto": "Estoc.", "nv": 60, "cd": 10.0, "mp": 30, "desc": "Atravessa a linha inimiga num raio e corta na volta."},
		{"id": "cruzado", "nome": "Corte Cruzado", "curto": "Cruz", "nv": 100, "cd": 14.0, "mp": 45, "desc": "Um X de luz que voa para a frente e corta tudo no caminho."},
	],
	"montante": [
		{"id": "sismo", "nome": "Golpe Sísmico", "curto": "Sismo", "nv": 1, "cd": 7.0, "mp": 18, "desc": "Crava o montante no chão: uma onda de choque corre para a frente e atordoa."},
		{"id": "ciclone", "nome": "Ciclone de Aço", "curto": "Ciclone", "nv": 8, "cd": 10.0, "mp": 28, "desc": "Três golpes largos em volta, o último com o dobro de força."},
		{"id": "furia", "nome": "Fúria do Gigante", "curto": "Fúria", "nv": 15, "cd": 35.0, "mp": 25, "desc": "+25% de ataque e metade do dano recebido por 12 segundos."},
		{"id": "investida", "nome": "Investida", "curto": "Invest.", "nv": 30, "cd": 12.0, "mp": 30, "desc": "Avança com o cabo à frente, atropela quem estiver no caminho e atordoa."},
		{"id": "chute", "nome": "Chute Quebra-Guarda", "curto": "Chute", "nv": 60, "cd": 9.0, "mp": 25, "desc": "Chute que arremessa o inimigo longe e deixa ele tonto."},
		{"id": "lamina_ceu", "nome": "Lâmina do Céu", "curto": "Céu", "nv": 100, "cd": 20.0, "mp": 60, "desc": "Uma espada gigante de luz cai do céu sobre o alvo."},
	],
	"adagas": [
		{"id": "passo_sombrio", "nome": "Passo Sombrio", "curto": "Sombra", "nv": 1, "cd": 7.0, "mp": 15, "desc": "Some numa fumaça, aparece nas costas do alvo e corta com crítico garantido."},
		{"id": "laminas", "nome": "Leque de Lâminas", "curto": "Leque", "nv": 8, "cd": 9.0, "mp": 22, "desc": "Arremessa cinco adagas de luz em leque à frente."},
		{"id": "veneno", "nome": "Lâminas Envenenadas", "curto": "Veneno", "nv": 15, "cd": 25.0, "mp": 20, "desc": "Por 12 segundos cada golpe envenena: o alvo perde vida por 3 segundos."},
		{"id": "danca", "nome": "Dança das Lâminas", "curto": "Dança", "nv": 30, "cd": 12.0, "mp": 30, "desc": "Seis cortes girando que acertam tudo em volta."},
		{"id": "evasao", "nome": "Evasão", "curto": "Evasão", "nv": 60, "cd": 14.0, "mp": 20, "desc": "Rola para trás sem levar dano; os próximos 3 golpes são críticos."},
		{"id": "golpe_fatal", "nome": "Golpe Fatal", "curto": "Fatal", "nv": 100, "cd": 18.0, "mp": 50, "desc": "Golpe enorme num alvo; se ele tiver menos de 35% de vida, o dano é 10 vezes o ataque."},
	],
	"cajado": [
		{"id": "bola", "nome": "Bola de Fogo", "curto": "Fogo", "nv": 1, "cd": 5.0, "mp": 18, "desc": "Bola de fogo que explode no alvo e queima em volta."},
		{"id": "chuva", "nome": "Chuva Arcana", "curto": "Chuva", "nv": 8, "cd": 12.0, "mp": 35, "desc": "Oito raios caem sobre o alvo."},
		{"id": "cura", "nome": "Cura", "curto": "Cura", "nv": 15, "cd": 20.0, "mp": 30, "desc": "Recupera 35% da vida."},
		{"id": "nova", "nome": "Nova Gélida", "curto": "Gelo", "nv": 30, "cd": 14.0, "mp": 40, "desc": "Espinhos de gelo brotam em volta e deixam os inimigos lentos."},
		{"id": "lanca", "nome": "Lança Arcana", "curto": "Lança", "nv": 60, "cd": 9.0, "mp": 35, "desc": "Feixe que atravessa todos em linha reta."},
		{"id": "meteoro", "nome": "Meteoro", "curto": "Meteoro", "nv": 100, "cd": 22.0, "mp": 70, "desc": "Chama um meteoro do céu sobre o alvo."},
	],
}
const SLOTS := 4

func todas_habilidades() -> Array:
	return HAB[E.arma_tipo()]

# as 4 dos botões, na ordem escolhida
func habilidades() -> Array:
	var todas: Array = HAB[E.arma_tipo()]
	var eq: Dictionary = E.s.get("hab_eq", {})
	var lista: Array = eq.get(E.arma_tipo(), [0, 1, 2, 3])
	var r := []
	for k in SLOTS:
		r.append(todas[clampi(int(lista[k]) if k < lista.size() else k, 0, todas.size() - 1)])
	return r

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var f := FontFile.new()
	f.load_dynamic_font("res://fonte/AlegreyaSans-Medium.ttf")
	fonte = f
	var fb := FontFile.new()
	fb.load_dynamic_font("res://fonte/AlegreyaSans-Bold.ttf")
	fonte_negrito = fb

func trocou_lugar() -> void:
	lugar_tempo = 4.0
	if jogo.lugar == "vila":
		lugar_nome = "Vila de Aurora"
	elif jogo.lugar == "mundo":
		lugar_nome = D.MUNDOS[jogo.tier].nome
	elif jogo.lugar == "livre":
		lugar_nome = "Terras Livres"
	elif jogo.arena_on:
		lugar_nome = "Desafio dos Chefes" if String(jogo.arena.get("modo", "")) == "chefes" else "Arena dos Campeões"
	else:
		lugar_nome = "%s · Andar %d" % [D.MASMORRAS[jogo.tier], jogo.andar]

var faixa_txt := ""
var faixa_sub := ""
var faixa_tempo := 0.0
var faixa_cor := Color(1, 0.85, 0.3)
func faixa(t: String, sub := "", cor := Color(1, 0.85, 0.3)) -> void:
	faixa_txt = t
	faixa_sub = sub
	faixa_cor = cor
	faixa_tempo = 3.0

func flash_dano() -> void:
	dano_flash = 0.35

func _process(dt: float) -> void:
	if not E.sugestoes.is_empty() and not jogo.ui.aberto() and not jogo.titulo:
		jogo.ui.sugerir_vestir(E.sugestoes.pop_back())
		E.sugestoes.clear()
	while not E.avisos.is_empty():
		var a = E.avisos.pop_front()
		var it_a = a[2] if a.size() > 2 else null
		avisos.append([a[0], a[1], 4.0, it_a, _ic_aviso(String(a[0])) if it_a == null else ""])
		if avisos.size() > 6:
			avisos.pop_front()
	for a in avisos:
		a[2] -= dt
	avisos = avisos.filter(func(a): return a[2] > 0.0)
	dano_flash = max(0.0, dano_flash - dt)
	lugar_tempo = max(0.0, lugar_tempo - dt)
	faixa_tempo = max(0.0, faixa_tempo - dt)
	fps = Engine.get_frames_per_second()
	visible = not jogo.titulo
	_montar_botoes()
	queue_redraw()

func _montar_botoes() -> void:
	var s := size
	botoes = []
	# Terras Livres: a barra de 10 espaços (desenhada por mundo_livre/construcao.gd; o toque passa por aqui)
	if jogo.construcao:
		botoes.append_array(jogo.construcao.botoes_hud(s))
	if jogo.modo_obra():
		return
	var base := Vector2(s.x - 125, s.y - 120)
	botoes.append({"id": "atacar", "c": base, "r": 68.0})
	var habs := habilidades()
	var pos_h := [Vector2(s.x - 285, s.y - 82), Vector2(s.x - 262, s.y - 222), Vector2(s.x - 135, s.y - 282), Vector2(s.x - 392, s.y - 180)]
	for i in SLOTS:
		botoes.append({"id": "hab%d" % i, "c": pos_h[i], "r": 44.0, "hab": habs[i]})
	botoes.append({"id": "rolar", "c": Vector2(s.x - 410, s.y - 70), "r": 38.0})
	if jogo.lugar == "livre":
		botoes.append({"id": "pular", "c": Vector2(s.x - 505, s.y - 150), "r": 42.0})
		botoes.append({"id": "correr", "c": Vector2(s.x - 505, s.y - 250), "r": 36.0})
	botoes.append({"id": "pocao", "c": Vector2(s.x - 50, s.y - 330), "r": 34.0})
	if jogo.lugar != "vila":
		botoes.append({"id": "auto", "c": Vector2(s.x - 50, s.y - 410), "r": 32.0})
		# sem cavalo ainda: o botão aparece apagado e leva ao Estábulo da Loja
		if jogo.lugar != "masmorra" and (E.s.get("cavalo", "") != "" or (int(E.s.nivel) >= 3 and jogo.lugar != "livre")):
			botoes.append({"id": "cavalo", "c": Vector2(s.x - 128, s.y - 410), "r": 32.0})
	elif E.s.get("cavalo", "") != "" or int(E.s.nivel) >= 3:
		# na vila também: com cavalo monta; sem cavalo leva direto ao Estábulo
		botoes.append({"id": "cavalo", "c": Vector2(s.x - 50, s.y - 410), "r": 32.0})
	if jogo.lugar != "vila" and E.s.nivel >= 5:
		botoes.append({"id": "supremo", "c": Vector2(s.x - 400, s.y - 300), "r": 40.0})
	if not jogo.interacao.is_empty():
		botoes.append({"id": "acao", "c": Vector2(s.x * 0.5 + 40, s.y - (110 if jogo.construcao == null else 190)), "r": 54.0, "texto": jogo.interacao.texto})
	if not jogo.estrela.is_empty():
		botoes.append({"id": "pedido", "ret": Rect2(s.x * 0.5 - 130, s.y * 0.3, 260, 60), "texto": "Fazer um pedido!"})
	if jogo.morador_perto != null:
		botoes.append({"id": "falar", "c": Vector2(s.x * 0.5 + (-110 if not jogo.interacao.is_empty() else 40), s.y - (110 if jogo.construcao == null else 190)), "r": 46.0, "texto": String(jogo.morador_perto.nome).get_slice(",", 0)})
	_botoes_topo(s)

func _botoes_topo(s: Vector2) -> void:
	# barra do alto (menus)
	# André 2026-12-16 ("tem algum lugar de acesso ao menu de construção, escavar?"): botão Construir leva às Terras Livres
	var x := maxf(s.x * 0.5 - 302, 348.0) # não encosta no quadro da Yukmei
	for b in [["mochila", "Mochila"], ["heroi", "Herói"], ["mapa", "Mapa"], ["construir", "Construir"], ["menu", "Menu"]]:
		botoes.append({"id": b[0], "ret": Rect2(x, 8, 116, 48), "texto": b[1]})
		x += 122

var _ret_vp: SubViewport
var _ret_cam: Camera3D
var _ret_t := -99.0
func _retrato_tex() -> Texture2D:
	var h = jogo.heroi
	if h == null or h.esq == null:
		return null
	if _ret_vp == null:
		_ret_vp = SubViewport.new()
		_ret_vp.size = Vector2i(128, 128)
		_ret_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
		add_child(_ret_vp)
		_ret_cam = Camera3D.new()
		_ret_cam.fov = 30.0
		# só enxerga 3 m: a foto do rosto (a cada 4 s) não redesenha o mundo nem as sombras dele
		_ret_cam.near = 0.05
		_ret_cam.far = 3.0
		_ret_vp.add_child(_ret_cam)
		_ret_cam.current = true
	if E.relogio - _ret_t > 4.0 or E.relogio < _ret_t:
		_ret_t = E.relogio
		var bi: int = h.esq.find_bone("J_Bip_C_Head")
		if bi < 0:
			return null
		var pose: Transform3D = h.esq.global_transform * h.esq.get_bone_global_pose(bi)
		var cab: Vector3 = pose.origin + Vector3(0, 0.035, 0)
		# frente do rosto = eixo Z do osso da cabeça (vale correndo, virando ou de lado)
		var fr := pose.basis.z
		fr.y = 0.0
		fr = fr.normalized() if fr.length() > 0.2 else Vector3(sin(h.rotation.y), 0, cos(h.rotation.y))
		var pos_c: Vector3 = cab + fr * 0.56 + fr.cross(Vector3.UP) * 0.12 + Vector3(0, 0.03, 0)
		# de frente para um barranco a câmera do retrato cairia dentro da terra (sai preto): guarda a foto de antes
		var w3: World3D = h.get_world_3d()
		if w3 and not w3.direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(cab, pos_c + fr * 0.1, 1)).is_empty():
			return _ret_vp.get_texture()
		_ret_cam.look_at_from_position(pos_c, cab)
		_ret_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	return _ret_vp.get_texture()

var _balao: StyleBoxFlat
func _balao_sb() -> StyleBoxFlat:
	if _balao == null:
		_balao = StyleBoxFlat.new()
		_balao.bg_color = Color(1, 0.95, 0.9)
		_balao.set_corner_radius_all(12)
	return _balao

var _ef_cache := {}
func _tex_ef(id: String) -> Texture2D:
	if not _ef_cache.has(id):
		var a := "res://icones/hab/%s.svg" % id
		var b := "res://icones/%s.png" % id
		_ef_cache[id] = load(a) if ResourceLoader.exists(a) else (load(b) if ResourceLoader.exists(b) else null)
	return _ef_cache[id]

# figurinhas da barra do alto
var _ic_barra_cache := {}
func _ic_barra(id: String) -> Texture2D:
	if _ic_barra_cache.has(id):
		return _ic_barra_cache[id]
	var arq: String = {"mochila": "res://icones/semente.png", "heroi": "res://icones/chapeu_aco.png", "mapa": "res://icones/passe_vesper.png", "menu": "res://icones/tomo.png", "construir": "res://icones/lenha.png", "pocao": "res://icones/pocao.png"}.get(id, "")
	var t: Texture2D = load(arq) if arq != "" and ResourceLoader.exists(arq) else null
	_ic_barra_cache[id] = t
	return t

func _rect_mini() -> Rect2:
	return Rect2(size.x - 196, 10, 186, 186)

# ================= desenho =================
# quebra o texto em até duas linhas que caibam na largura (a segunda corta com reticências)
func _quebrar(t: String, larg: float, tam: int) -> PackedStringArray:
	var f := fonte_negrito if fonte_negrito else fonte
	if f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, tam).x <= larg:
		return PackedStringArray([t])
	var pal := t.split(" ")
	var a := ""
	var k := 0
	while k < pal.size():
		var tenta := (a + " " + pal[k]).strip_edges()
		if a != "" and f.get_string_size(tenta, HORIZONTAL_ALIGNMENT_LEFT, -1, tam).x > larg:
			break
		a = tenta
		k += 1
	var b := " ".join(pal.slice(k))
	while b.length() > 1 and f.get_string_size(b, HORIZONTAL_ALIGNMENT_LEFT, -1, tam).x > larg:
		b = b.substr(0, b.length() - 2).strip_edges() + "…"
	return PackedStringArray([a, b]) if b != "" else PackedStringArray([a])

func _txt(t: String, p: Vector2, tam := 20, cor := TEXTO, negrito := false, alinha := HORIZONTAL_ALIGNMENT_LEFT, largura := -1.0) -> void:
	var f := fonte_negrito if negrito else fonte
	draw_string_outline(f, p, t, alinha, largura, tam, 6, Color(0, 0, 0, 0.75))
	draw_string(f, p, t, alinha, largura, tam, cor)

# fração "atrasada" da vida do monstro (segura um instante e escorre)
func _vida_atraso(m: Node, k: float) -> float:
	var a: float = maxf(k, float(m.get_meta("hp_atr", k)))
	var ate: float = float(m.get_meta("hp_atr_ate", 0.0))
	var agora: float = jogo.agora()
	if a > k:
		if ate <= 0.0:
			m.set_meta("hp_atr_ate", agora + 0.35)
		elif agora >= ate:
			a = maxf(k, a - get_process_delta_time() * 0.8)
	if a <= k:
		m.set_meta("hp_atr_ate", 0.0)
	m.set_meta("hp_atr", a)
	return a

func _barra(r: Rect2, k: float, cor: Color, fundo := Color(0, 0, 0, 0.55), atraso := -1.0) -> void:
	draw_rect(r, fundo)
	# vida que acabou de sair: faixa clara que escorre até a vida de verdade
	if atraso > k:
		draw_rect(Rect2(r.position, Vector2(r.size.x * clampf(atraso, 0.0, 1.0), r.size.y)), Color(1, 0.93, 0.75, 0.85))
	draw_rect(Rect2(r.position, Vector2(r.size.x * clampf(k, 0.0, 1.0), r.size.y)), cor)
	draw_rect(Rect2(r.position, Vector2(r.size.x * clampf(k, 0.0, 1.0), r.size.y * 0.4)), Color(1, 1, 1, 0.15))
	draw_rect(r, Color(0, 0, 0, 0.6), false, 1.5)

var modo_foto := false
func _ret_foto_sair() -> Rect2:
	return Rect2(size.x - 170, 14, 156, 52)

func _draw() -> void:
	if jogo == null or jogo.titulo:
		return
	if modo_foto:
		var rf := _ret_foto_sair()
		draw_rect(rf, Color(0, 0, 0, 0.35))
		draw_rect(rf, Color(1, 1, 1, 0.5), false, 2.0)
		_txt("Sair da foto", Vector2(rf.position.x, rf.position.y + 34), 19, Color(1, 1, 1, 0.85), false, HORIZONTAL_ALIGNMENT_CENTER, rf.size.x)
		return
	var st := E.stats()
	var s := size
	if dano_flash > 0.0:
		draw_rect(Rect2(Vector2.ZERO, s), Color(0.8, 0.05, 0.02, dano_flash * 0.5))
	# vida baixa: bordas da tela pulsando em vermelho (mais forte quanto menos vida)
	var frac_hp := float(E.s.hp) / maxf(1.0, float(st.hp))
	if frac_hp < 0.3 and not jogo.heroi.morto:
		var forca := (0.3 - frac_hp) / 0.3
		var pul := 0.5 + 0.5 * sin(jogo.agora() * (5.0 + 4.0 * forca))
		var a := (0.18 + 0.32 * forca) * (0.6 + 0.4 * pul)
		var cv := Color(0.75, 0.0, 0.02, a)
		var cl := Color(0.75, 0.0, 0.02, 0.0)
		var b := minf(s.x, s.y) * (0.14 + 0.06 * forca)
		var cantos := [Vector2.ZERO, Vector2(s.x, 0), s, Vector2(0, s.y)]
		var dentro := [Vector2(b, b), Vector2(s.x - b, b), Vector2(s.x - b, s.y - b), Vector2(b, s.y - b)]
		for k in 4:
			var k2 := (k + 1) % 4
			draw_polygon(PackedVector2Array([cantos[k], cantos[k2], dentro[k2], dentro[k]]), PackedColorArray([cv, cv, cl, cl]))
	# --- quadro da heroína ---
	var q := Rect2(10, 10, 330, 104)
	draw_style_box(_caixa(), q)
	draw_circle(Vector2(56, 58), 36, Color(0.18, 0.12, 0.1))
	# rosto da Yukmei de verdade (câmera própria, foto nova a cada poucos segundos)
	var tx_r: Texture2D = _retrato_tex()
	if tx_r != null:
		var pts := PackedVector2Array()
		var uvs := PackedVector2Array()
		for k in 32:
			var a := TAU * k / 32.0
			pts.append(Vector2(56, 58) + Vector2(cos(a), sin(a)) * 34.0)
			uvs.append(Vector2(0.5, 0.5) + Vector2(cos(a), sin(a)) * 0.5)
		draw_colored_polygon(pts, Color.WHITE, uvs, tx_r)
	draw_arc(Vector2(56, 58), 36, 0, TAU, 40, OURO, 3.0)
	# selo do nível
	draw_circle(Vector2(80, 88), 17, Color(0.12, 0.08, 0.06))
	draw_arc(Vector2(80, 88), 17, 0, TAU, 28, OURO, 2.0)
	_txt(str(E.s.nivel), Vector2(56, 95), 18 if int(E.s.nivel) < 100 else 15, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, 48)
	_txt("Yukmei", Vector2(102, 34), 20, TEXTO, true)
	_txt("Poder %d" % E.poder(), Vector2(190, 34), 16, OURO)
	_barra(Rect2(102, 42, 226, 18), E.s.hp / st.hp, Color(0.85, 0.2, 0.2), Color(0, 0, 0, 0.55), _vida_atraso(jogo.heroi, E.s.hp / st.hp))
	_txt("%d / %d" % [int(E.s.hp), int(st.hp)], Vector2(102, 57), 15, TEXTO, false, HORIZONTAL_ALIGNMENT_CENTER, 226)
	_barra(Rect2(102, 64, 226, 13), E.s.mp / st.mp, Color(0.25, 0.45, 0.95))
	var mestre: bool = E.s.nivel >= D.NIVEL_MAX
	var kxp: float = float(E.s.xp) / D.xp_proximo(E.s.nivel) if not mestre else float(E.s.get("mestre_xp", 0.0)) / E.xp_mestre()
	_barra(Rect2(102, 82, 226, 8), kxp, Color(0.75, 0.55, 1.0) if not mestre else Color(1.0, 0.8, 0.3))
	_txt("%d ouro" % int(E.s.ouro), Vector2(102, 108), 17, Color(1, 0.85, 0.35))
	if mestre:
		_txt("Maestria %d" % int(E.s.get("mestre", 0)), Vector2(214, 108), 15, Color(1.0, 0.85, 0.4))
	else:
		_txt("XP %.1f%%" % (kxp * 100.0), Vector2(228, 108), 15, Color(0.8, 0.7, 1.0))
	# efeitos ativos embaixo do quadro, em figurinhas: [ícone, cor, tempo curto]
	var ef := []
	if E.s.pontos > 0:
		ef.append(["poderoso", Color(0.5, 1.0, 0.5), "+%d" % int(E.s.pontos)])
	if E.s.buff_xp > 0.0:
		ef.append(["pocao_xp", Color(1, 0.9, 0.4), "%dm" % int(ceil(E.s.buff_xp / 60.0))])
	var cm: Dictionary = E.s.get("comida", {})
	if float(cm.get("resta", 0.0)) > 0.0 and D.ITENS.has(cm.get("id", "")):
		ef.append([E.icone_item(String(cm.id))[0], D.ITENS[cm.id].cor, "%dm" % int(ceil(float(cm.resta) / 60.0))])
	if jogo.aurora_vis > 0.5:
		ef.append(["chuva", Color(0.5, 1.0, 0.8), "XP"])
	if float(E.s.get("descansado", 0.0)) > 0.0:
		ef.append(["lenha", Color(1, 0.8, 0.5), "%dm" % int(ceil(float(E.s.descansado) / 60.0))])
	var dz: Dictionary = E.s.get("desejo", {})
	if float(dz.get("resta", 0.0)) > 0.0:
		ef.append(["nova", Color(0.85, 0.85, 1.0), "%dm" % int(ceil(float(dz.resta) / 60.0))])
	var ol: Dictionary = E.s.get("oleo", {})
	if float(ol.get("resta", 0.0)) > 0.0 and D.PODERES.has(ol.get("p", "")):
		ef.append(["veneno", Color(1, 0.75, 0.45), "%dm" % int(ceil(float(ol.resta) / 60.0))])
	if E.relogio < jogo.buffs.get("grito", 0.0):
		ef.append(["grito", Color(1, 0.6, 0.3), "%ds" % int(ceil(jogo.buffs.grito - E.relogio))])
	elif E.relogio < jogo.buffs.get("furia", 0.0):
		ef.append(["furia", Color(1, 0.5, 0.3), "%ds" % int(ceil(jogo.buffs.furia - E.relogio))])
	elif E.relogio < jogo.buffs.get("veneno", 0.0):
		ef.append(["veneno", Color(0.5, 1.0, 0.5), "%ds" % int(ceil(jogo.buffs.veneno - E.relogio))])
	elif int(jogo.buffs.get("evasao_crit", 0)) > 0:
		ef.append(["golpe_fatal", Color(0.8, 0.7, 1.0), "x%d" % int(jogo.buffs.evasao_crit)])
	var xe := 14.0
	var ye := 130.0
	# fome (só na ilha): pílula com a barra; tocar nela come
	_fome_ret = Rect2()
	if jogo.lugar == "livre":
		var f: float = jogo.fome() / 100.0
		var cor_f: Color = Color(0.55, 0.9, 0.4) if f >= 0.5 else (Color(1.0, 0.75, 0.3) if f >= 0.2 else Color(1.0, 0.35, 0.3))
		if f < 0.2 and fmod(E.relogio, 1.0) < 0.5:
			cor_f = cor_f.lightened(0.35)
		_fome_ret = Rect2(xe - 4, ye - 17, 124, 34)
		var sb_f := StyleBoxFlat.new()
		sb_f.bg_color = Color(0.08, 0.07, 0.06, 0.85)
		sb_f.border_color = cor_f
		sb_f.set_border_width_all(2)
		sb_f.set_corner_radius_all(14)
		draw_style_box(sb_f, Rect2(xe, ye - 14, 116, 28))
		var tx_f: Texture2D = _tex_ef("peixe_assado")
		if tx_f != null:
			draw_texture_rect(tx_f, Rect2(Vector2(xe + 4, ye - 11), Vector2(22, 22)), false)
		_barra(Rect2(xe + 30, ye - 5, 50, 10), f, cor_f)
		_txt("%d%%" % int(round(f * 100.0)), Vector2(xe + 84, ye + 6), 14, cor_f, true)
		xe += 124.0
	for e in ef:
		var curto: String = e[2]
		var larg: float = 30.0 + fonte_negrito.get_string_size(curto, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x + 10.0
		if xe + larg > 425.0 and xe > 14.0:
			break
		var cc := Vector2(xe + 13, ye)
		draw_circle(cc, 14, Color(0.08, 0.07, 0.06, 0.85))
		draw_arc(cc, 14, 0, TAU, 24, e[1], 2.0)
		var tx_e: Texture2D = e[0] if e[0] is Texture2D else _tex_ef(String(e[0]))
		if tx_e != null:
			draw_texture_rect(tx_e, Rect2(cc - Vector2(10, 10), Vector2(20, 20)), false, e[1] if (not (e[0] is Texture2D) and ResourceLoader.exists("res://icones/hab/%s.svg" % e[0])) else Color(1, 1, 1))
		_txt(curto, Vector2(xe + 30, ye + 6), 14, e[1], true)
		xe += larg
	# --- seta no chão apontando o objetivo da missão ---
	if jogo.construcao == null: # Terras Livres: as metas do construtor ficam no lugar da missão dos mundos
		_seta_missao()
	# --- missão atual ---
	if jogo.construcao == null:
		_missao()
	# --- minimapa ---
	_minimapa()
	# --- alvo ---
	var a = jogo.alvo
	if a and is_instance_valid(a) and a.vivo():
		var r := Rect2(s.x * 0.5 - 170, 86, 340, 22)
		var tag := "  · CHEFE" if a.chefe else ""
		_txt("Nv %d  %s%s" % [a.nv, a.nome, tag], Vector2(r.position.x, r.position.y - 4), 19, Color(1, 0.6, 0.5) if a.chefe else (Color(0.85, 0.7, 1.0) if a.elite else TEXTO), true, HORIZONTAL_ALIGNMENT_CENTER, r.size.x)
		_barra(Rect2(r.position + Vector2(0, 2), r.size), a.hp / a.hp_max, Color(0.75, 0.15, 0.12) if not a.chefe else Color(0.95, 0.4, 0.1), Color(0, 0, 0, 0.55), _vida_atraso(a, a.hp / a.hp_max))
		_txt("%d / %d" % [ceili(a.hp), ceili(a.hp_max)], r.position + Vector2(0, 19), 15, Color(1, 1, 1, 0.9), true, HORIZONTAL_ALIGNMENT_CENTER, r.size.x)
		# retrato do bicho ao lado da barra
		var txm: Texture2D = jogo.ui._tex_monstro(String(a.modelo)) if "modelo" in a else null
		if txm:
			var cmr := Vector2(r.position.x - 34, r.position.y + 8)
			draw_circle(cmr, 30, Color(0.1, 0.08, 0.06, 0.9))
			draw_texture_rect(txm, Rect2(cmr - Vector2(27, 27), Vector2(54, 54)), false)
			draw_arc(cmr, 30, 0, TAU, 40, Color(1, 0.6, 0.5) if a.chefe else (Color(0.85, 0.7, 1.0) if a.elite else Color(0.75, 0.6, 0.4)), 3.0)
	# barras de vida em cima dos monstros perto
	var cam: Camera3D = jogo.cam
	for m in jogo.monstros:
		if not m.vivo() or m.hp >= m.hp_max and not m.chefe:
			continue
		var p3: Vector3 = m.position + Vector3(0, m.altura_cabeca() + 0.2, 0)
		if cam.is_position_behind(p3) or p3.distance_to(cam.position) > 25.0:
			continue
		var p2 := cam.unproject_position(p3)
		var w := 70.0 if not m.chefe else 120.0
		_barra(Rect2(p2.x - w * 0.5, p2.y, w, 7), m.hp / m.hp_max, Color(0.9, 0.2, 0.15), Color(0, 0, 0, 0.55), _vida_atraso(m, m.hp / m.hp_max) if m != a else float(m.get_meta("hp_atr", 0.0)))
		_txt("%d" % m.nv, Vector2(p2.x - w * 0.5 - 22, p2.y + 8), 14, TEXTO)
	# --- sequência de abates ---
	var falta_seq: float = jogo.abate_seq_ate - jogo.agora()
	if jogo.abate_seq >= 3 and falta_seq > 0.0:
		var k_seq := clampf(falta_seq / jogo.ABATE_SEQ_JANELA, 0.0, 1.0)
		var c_seq := Color(1, 0.55 + 0.3 * k_seq, 0.25, clampf(falta_seq * 2.0, 0.0, 1.0))
		var pulso := 1.0 + 0.15 * maxf(0.0, 1.0 - (jogo.ABATE_SEQ_JANELA - falta_seq) * 3.0)
		_txt("Sequência ×%d  ·  +%d%% XP" % [jogo.abate_seq, mini(jogo.abate_seq, 50)], Vector2(0, 86), int(24 * pulso), c_seq, true, HORIZONTAL_ALIGNMENT_CENTER, s.x)
		_barra(Rect2(s.x * 0.5 - 110, 94, 220, 5), k_seq, c_seq)
	# --- corrida das argolas ---
	if not jogo.corrida.is_empty():
		var resta_c: float = float(jogo.corrida.ate) - jogo.agora()
		var cor_c := Color(1, 0.85, 0.4) if resta_c > 5.0 else Color(1, 0.35, 0.3)
		_txt("Argola %d/%d  ·  %.1f s" % [int(jogo.corrida.i) + 1, jogo.corrida.argolas.size(), maxf(0.0, resta_c)], Vector2(0, 124), 26, cor_c, true, HORIZONTAL_ALIGNMENT_CENTER, s.x)
	# --- avisos ---
	var y := 272.0
	for av in avisos:
		var al := clampf(av[2], 0.0, 1.0)
		var c: Color = av[1]
		c.a = al
		var x_t := 14.0
		if av[3] == null and String(av[4]) != "":
			var tx_a := _tex_ef(String(av[4]))
			if tx_a:
				draw_rect(Rect2(14, y - 25, 32, 32), Color(0, 0, 0, 0.45 * al))
				draw_rect(Rect2(14, y - 25, 32, 32), Color(c.r, c.g, c.b, 0.8 * al), false, 1.5)
				draw_texture_rect(tx_a, Rect2(16, y - 23, 28, 28), false, Color(1, 1, 1, al) if ResourceLoader.exists("res://icones/%s.png" % av[4]) else Color(c.r, c.g, c.b, al))
				x_t = 52.0
		elif av.size() > 3 and av[3] != null:
			var ic: Array = E.icone_item(av[3])
			if ic[0] != null:
				var ci: Color = ic[1]
				ci.a = al
				draw_rect(Rect2(14, y - 25, 32, 32), Color(0, 0, 0, 0.45 * al))
				draw_rect(Rect2(14, y - 25, 32, 32), Color(c.r, c.g, c.b, 0.8 * al), false, 1.5)
				draw_texture_rect(ic[0], Rect2(16, y - 23, 28, 28), false, ci)
				x_t = 52.0
		# aviso comprido quebra em duas linhas (não invade o nome do lugar no meio da tela)
		var linhas_av := _quebrar(String(av[0]), s.x * 0.33 - x_t, 19)
		for li in linhas_av.size():
			_txt(linhas_av[li], Vector2(x_t, y + li * 22.0), 19, c, true)
		y += (34.0 if x_t > 14.0 else 26.0) + (linhas_av.size() - 1) * 22.0
	# nome do lugar ao entrar
	if lugar_tempo > 0.0:
		var c := Color(1, 0.9, 0.65, clampf(lugar_tempo, 0.0, 1.0))
		if faixa_tempo > 0.0:
			# com a faixa grande na tela o nome do lugar fica menor, logo abaixo dela
			var yf_l: float = s.y * 0.2 + (34.0 if is_instance_valid(jogo.alvo) else 0.0)
			_txt(lugar_nome, Vector2(0, yf_l + 84.0), 30, c, true, HORIZONTAL_ALIGNMENT_CENTER, s.x)
		else:
			_txt(lugar_nome, Vector2(0, s.y * 0.3), 44, c, true, HORIZONTAL_ALIGNMENT_CENTER, s.x)
	# dicas do começo
	var dica: String = jogo.dica_atual()
	if dica != "" and not jogo.modo_obra() and not jogo.ui.aberto() and jogo.interacao.is_empty() and faixa_tempo <= 0.0 and lugar_tempo <= 0.0:
		var larg: float = fonte.get_string_size(dica, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x + 40
		var rd := Rect2(s.x * 0.5 - larg * 0.5, 118, larg, 44)
		var sb := _caixa(true)
		draw_style_box(sb, rd)
		_txt(dica, rd.position + Vector2(0, 29), 20, Color(1, 0.95, 0.75), true, HORIZONTAL_ALIGNMENT_CENTER, rd.size.x)
	# faixa grande (nível novo, chefe derrotado)
	if faixa_tempo > 0.0:
		var af := clampf(faixa_tempo, 0.0, 1.0) * clampf((3.0 - faixa_tempo) * 4.0, 0.0, 1.0)
		# desce um pouco quando a barra do alvo está no topo (não cobre a vida do monstro)
		var yf: float = s.y * 0.2 + (34.0 if is_instance_valid(jogo.alvo) else 0.0)
		# faixa que some nas pontas (não risca os painéis dos cantos)
		_faixa_suave(yf - 46, 92, Color(0, 0, 0, 0.5 * af), s.x)
		_faixa_suave(yf - 46, 2, Color(faixa_cor.r, faixa_cor.g, faixa_cor.b, af), s.x)
		_faixa_suave(yf + 44, 2, Color(faixa_cor.r, faixa_cor.g, faixa_cor.b, af), s.x)
		var esc: float = 1.0 + max(0.0, faixa_tempo - 2.7) * 1.5
		_txt(faixa_txt, Vector2(0, yf + 10), int(48 * esc), Color(faixa_cor.r, faixa_cor.g, faixa_cor.b, af), true, HORIZONTAL_ALIGNMENT_CENTER, s.x)
		if faixa_sub != "":
			_txt(faixa_sub, Vector2(0, yf + 36), 20, Color(1, 1, 1, af), true, HORIZONTAL_ALIGNMENT_CENTER, s.x)
	# cerco da vila: vida do cristal
	if jogo.lugar == "vila" and not jogo.cerco.is_empty():
		var kc: float = float(jogo.cerco.cristal) / 100.0
		_txt("Cerco da Vila · Onda %d de %d" % [maxi(1, int(jogo.cerco.onda)), jogo.CERCO_ONDAS], Vector2(s.x - 560, 290), 17, Color(1, 0.55, 0.4), true, HORIZONTAL_ALIGNMENT_RIGHT, 550)
		_txt("Cristal", Vector2(s.x - 250, 316), 15, Color(0.7, 0.9, 1.0), true)
		_barra(Rect2(s.x - 190, 304, 180, 14), kc, Color(0.45, 0.8, 1.0) if kc > 0.35 else Color(1, 0.35, 0.3))
	# masmorra: tempo e sala
	if jogo.lugar == "masmorra":
		var tempo: float = E.relogio - jogo.masmorra_inicio
		_txt("Tempo %d:%02d" % [int(tempo) / 60, int(tempo) % 60], Vector2(s.x - 560, 244), 17, Color(1, 0.75, 0.55), true, HORIZONTAL_ALIGNMENT_RIGHT, 550)
		if jogo.arena_on and not jogo.arena.is_empty() and String(jogo.arena.get("modo", "")) == "chefes":
			_txt("Desafio dos Chefes · %d de %d" % [mini(int(jogo.arena.onda), int(E.s.mundos_abertos)), int(E.s.mundos_abertos)], Vector2(s.x - 560, 266), 16, Color(1, 0.5, 0.35), true, HORIZONTAL_ALIGNMENT_RIGHT, 550)
		elif jogo.arena_on and not jogo.arena.is_empty():
			_txt("Arena · Onda %d · recorde %d" % [int(jogo.arena.onda), int(E.s.get("arena_melhor", 0))], Vector2(s.x - 560, 266), 16, Color(1, 0.8, 0.4), true, HORIZONTAL_ALIGNMENT_RIGHT, 550)
		elif jogo.mod_masmorra != "":
			var md: Array = jogo.MODS_MASMORRA[jogo.mod_masmorra]
			_txt("Amaldiçoado: " + md[0], Vector2(s.x - 560, 266), 16, Color(0.85, 0.55, 1.0), true, HORIZONTAL_ALIGNMENT_RIGHT, 550)
	# --- botões ---
	var agora: float = E.relogio
	for b in botoes:
		if b.get("cons", false):
			continue
		if b.has("ret"):
			var r: Rect2 = b.ret
			draw_style_box(_caixa(b.id == "pedido" or (b.id == "heroi" and (E.s.pontos > 0 or jogo.conq_prontas > 0)) or (b.id == "mochila" and _tem_novo()) or (b.id == "menu" and jogo.construcao != null and jogo.construcao.tarefas_prontas() > 0)), r)
			var tx_bar: Texture2D = _ic_barra(String(b.id))
			if tx_bar != null:
				draw_texture_rect(tx_bar, Rect2(r.position + Vector2(5, 5), Vector2(r.size.y - 10, r.size.y - 10)), false)
				_txt(b.texto, r.position + Vector2(r.size.y - 6, r.size.y * 0.5 + 7), 19, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, r.size.x - r.size.y + 4)
				continue
			_txt(b.texto, r.position + Vector2(0, r.size.y * 0.5 + 7), 20 if b.id != "pedido" else 24, TEXTO if b.id != "pedido" else Color(0.95, 0.92, 1.0), true, HORIZONTAL_ALIGNMENT_CENTER, r.size.x)
			continue
		var c: Vector2 = b.c
		var rr: float = b.r
		var ap: bool = b.id in toques.values()
		draw_circle(c, rr, Color(0.06, 0.05, 0.04, 0.78) if not ap else Color(0.3, 0.25, 0.17, 0.92))
		draw_arc(c, rr, 0, TAU, 48, BORDA if not ap else Color(1.0, 0.94, 0.78), 2.0, true)
		match b.id:
			"atacar":
				_icone("atacar" if E.arma_tipo() != "cajado" else "magia", c + Vector2(0, -8), rr * 0.95, Color(1, 0.9, 0.65) if E.arma_tipo() != "cajado" else Color(0.65, 0.9, 1.0))
				_txt("Atacar" if E.arma_tipo() != "cajado" else "Magia", c + Vector2(-rr, rr * 0.62), 17, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
			"pular":
				var ic_p: String = ("subir" if jogo.mergulhada else "mergulhar") if jogo.nadando else "pular"
				_icone(ic_p, c + Vector2(0, -6), rr * 0.95)
				_txt({"pular": "Pular", "mergulhar": "Mergulhar", "subir": "Subir"}[ic_p], c + Vector2(-rr, rr * 0.7), 13, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
				if jogo.nadando and jogo.folego < jogo.folego_max() - 0.05: # o fôlego: o anel azul acaba
					draw_arc(c, rr + 5, -PI * 0.5, -PI * 0.5 + TAU * jogo.folego / jogo.folego_max(), 40, Color(0.55, 0.85, 1.0), 4.0)
			"correr":
				if jogo.correndo:
					draw_circle(c, rr - 2, Color(0.45, 0.32, 0.1, 0.9))
					draw_arc(c, rr + 4, 0, TAU, 48, Color(1.0, 0.85, 0.4), 3.0)
				_icone("evasao", c + Vector2(0, -6), rr * 0.9, Color(1.0, 0.9, 0.55) if jogo.correndo else Color(1, 1, 1))
				_txt("Correndo" if jogo.correndo else "Correr", c + Vector2(-rr, rr * 0.7), 13, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
			"rolar":
				_icone("rolar", c + Vector2(0, -6), rr * 0.95)
				_txt("Rolar", c + Vector2(-rr, rr * 0.7), 13, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
				_cooldown(c, rr, "rolar", 1.2, agora)
			"pocao":
				var n := E.qtd("pocao_vida") + E.qtd("pocao_vida_g")
				var tp: Texture2D = _ic_barra("pocao")
				if tp != null:
					draw_texture_rect(tp, Rect2(c - Vector2(rr, rr) * 0.72, Vector2(rr, rr) * 1.44), false, Color(1, 1, 1) if n > 0 else Color(0.4, 0.4, 0.4))
				else:
					draw_circle(c, rr * 0.55, Color(0.85, 0.15, 0.2, 0.85))
				_cooldown(c, rr, "pocao", 2.5, agora)
				draw_circle(c + Vector2(rr * 0.62, rr * 0.55), 13, Color(0.1, 0.08, 0.06, 0.9))
				_txt(str(n), c + Vector2(rr * 0.62 - 20, rr * 0.55 + 6), 16, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, 40)
			"auto":
				if jogo.auto_luta:
					draw_circle(c, rr, Color(0.2, 0.45, 0.6, 0.9))
					draw_arc(c, rr + 3, E.relogio * 3.0, E.relogio * 3.0 + PI * 1.4, 24, Color(0.6, 0.9, 1.0), 3.0)
				_txt("AUTO", c + Vector2(-rr, 6), 15, Color(0.75, 0.95, 1.0) if jogo.auto_luta else TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
			"cavalo":
				if E.s.get("cavalo", "") == "":
					_icone("cavalo", c + Vector2(0, -6), rr * 0.9, Color(1, 0.9, 0.7, 0.45))
					_txt("Cavalo", c + Vector2(-rr, rr * 0.7), 13, Color(TEXTO.r, TEXTO.g, TEXTO.b, 0.7), true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
					continue
				if jogo.heroi.montado:
					draw_circle(c, rr, Color(0.45, 0.32, 0.15, 0.9))
				_icone("cavalo", c + Vector2(0, -6), rr * 0.9, Color(1, 0.9, 0.7))
				_txt("Descer" if jogo.heroi.montado else "Cavalo", c + Vector2(-rr, rr * 0.7), 13, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
			"supremo":
				var cor_s: Color = jogo.COR_SUPREMO.get(E.arma_tipo(), Color(1, 0.85, 0.35))
				var cheio: bool = jogo.supremo >= 100.0
				draw_arc(c, rr - 4, -PI * 0.5, -PI * 0.5 + TAU * jogo.supremo / 100.0, 40, cor_s, 6.0)
				if cheio:
					var pul := 0.5 + 0.5 * sin(agora * 6.0)
					draw_circle(c, rr - 8, Color(cor_s.r, cor_s.g, cor_s.b, 0.25 + 0.25 * pul))
					draw_arc(c, rr + 4 + pul * 4.0, 0, TAU, 40, Color(cor_s.r, cor_s.g, cor_s.b, 0.8), 3.0)
				# figurinha do Golpe Supremo: apagada enchendo, acesa quando cheio
				_icone("meteoro", c + Vector2(0, -7), rr * 0.95, cor_s if cheio else Color(0.75, 0.72, 0.65, 0.55))
				_txt("SUPREMO" if cheio else "%d%%" % int(jogo.supremo), c + Vector2(-rr * 1.5, rr * 0.72), 13 if cheio else 15, cor_s if cheio else TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 3)
			"falar":
				draw_circle(c, rr, Color(0.45, 0.22, 0.3, 0.85))
				draw_arc(c, rr, 0, TAU, 40, Color(1.0, 0.6, 0.7), 3.0)
				_txt(b.texto, c + Vector2(-rr * 2, rr + 22), 18, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 4)
				# balão de fala
				var bc := c + Vector2(0, -rr * 0.22)
				draw_style_box(_balao_sb(), Rect2(bc - Vector2(rr * 0.5, rr * 0.32), Vector2(rr, rr * 0.6)))
				draw_colored_polygon(PackedVector2Array([bc + Vector2(-rr * 0.2, rr * 0.26), bc + Vector2(-rr * 0.34, rr * 0.5), bc + Vector2(-rr * 0.02, rr * 0.26)]), Color(1, 0.95, 0.9))
				for k in 3:
					draw_circle(bc + Vector2((k - 1) * rr * 0.26, 0), rr * 0.07, Color(0.45, 0.22, 0.3))
				_txt("Falar", c + Vector2(-rr, rr * 0.7), 16, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
			"acao":
				draw_circle(c, rr, Color(0.25, 0.4, 0.2, 0.85))
				draw_arc(c, rr, 0, TAU, 48, Color(0.7, 1.0, 0.6), 3.0)
				_txt(b.texto, c + Vector2(-rr * 2, rr + 22), 19, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 4)
				# figurinha do que vai fazer
				var it_a: Dictionary = jogo.interacao
				var tx_a: Texture2D = null
				match String(it_a.get("tipo", "")):
					"pesca": tx_a = _tex_ef("lambari")
					"recurso": tx_a = _tex_ef({"mineracao": "minerio_ferro", "corte": "lenha", "colheita": "semente"}.get(String(it_a.r.tipo), "semente"))
					"estacao": tx_a = jogo.ui._tex_mapa(String(it_a.e.id)) if jogo.ui else null
					"livre": tx_a = _tex_ef(String(it_a.get("icone", ""))) if String(it_a.get("icone", "")) != "" else null
				if tx_a != null:
					var svg_a: bool = tx_a.resource_path.ends_with(".svg")
					draw_texture_rect(tx_a, Rect2(c + Vector2(-rr * 0.42, -rr * 0.62), Vector2(rr * 0.84, rr * 0.84)), false, OURO if svg_a else Color.WHITE)
					_txt(({"estacao": "Usar", "pesca": "Puxar"}.get(jogo.interacao.tipo, "Pegar") if jogo.interacao.tipo != "livre" else String(jogo.interacao.get("verbo", "Usar"))), c + Vector2(-rr, rr * 0.62), 16, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
				else:
					_txt(({"estacao": "Usar", "pesca": "Puxar"}.get(jogo.interacao.tipo, "Pegar") if jogo.interacao.tipo != "livre" else String(jogo.interacao.get("verbo", "Usar"))), c + Vector2(-rr, 8), 20, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
			_:
				if b.has("hab"):
					var h: Dictionary = b.hab
					var travado: bool = E.s.nivel < h.nv
					if travado:
						draw_circle(c, rr, Color(0, 0, 0, 0.6))
						_icone(h.id, c + Vector2(0, -6), rr * 0.95, Color(0.42, 0.4, 0.38, 0.75))
						# cadeado
						var cd := c + Vector2(rr * 0.5, -rr * 0.55)
						draw_arc(cd + Vector2(0, -5), 6.5, PI, TAU, 12, Color(0.85, 0.75, 0.5), 2.5)
						draw_rect(Rect2(cd + Vector2(-8, -5), Vector2(16, 12)), Color(0.85, 0.75, 0.5))
						_txt("Nv %d" % h.nv, c + Vector2(-rr, rr * 0.72), 14, Color(0.85, 0.8, 0.7), true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
					else:
						var sem_mana: bool = E.s.mp < h.mp
						_icone(h.id, c + Vector2(0, -5), rr * 1.05, (Color(1, 0.88, 0.6) if E.arma_tipo() != "cajado" else Color(0.6, 0.88, 1.0)) * (Color(0.6, 0.6, 0.7) if sem_mana else Color(1, 1, 1)))
						_cooldown(c, rr, h.id, E.hab_cd(h), agora)
						_txt(h.curto, c + Vector2(-rr, rr * 0.72), 13, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)
	# joystick
	if joy_ativo:
		draw_circle(joy_centro, JOY_RAIO, Color(0, 0, 0, 0.22))
		draw_arc(joy_centro, JOY_RAIO, 0, TAU, 48, Color(1, 1, 1, 0.35), 2.0)
		draw_circle(joy_centro + (joy_dedo - joy_centro).limit_length(JOY_RAIO), 34, Color(1, 0.92, 0.75, 0.55))
	# morto
	if jogo.heroi.morto:
		draw_rect(Rect2(Vector2.ZERO, s), Color(0.1, 0, 0, 0.45))
		_txt("Você caiu", Vector2(0, s.y * 0.45), 56, Color(1, 0.5, 0.45), true, HORIZONTAL_ALIGNMENT_CENTER, s.x)
		# contagem até voltar, num anel que vai enchendo
		var falta_m: float = maxf(0.0, jogo.morto_ate - jogo.agora())
		var cr := Vector2(s.x * 0.5, s.y * 0.45 + 70)
		draw_circle(cr, 30, Color(0, 0, 0, 0.5))
		draw_arc(cr, 30, -PI * 0.5, -PI * 0.5 + TAU * (1.0 - falta_m / 3.5), 40, Color(1, 0.6, 0.5), 5.0)
		_txt("%d" % ceili(falta_m), cr + Vector2(-30, 9), 26, TEXTO, true, HORIZONTAL_ALIGNMENT_CENTER, 60)
		_txt("Voltando" + (" para a vila" if jogo.lugar == "masmorra" else " à entrada") + " · perde 5% da experiência do nível", Vector2(0, s.y * 0.45 + 130), 18, Color(1, 0.85, 0.8), true, HORIZONTAL_ALIGNMENT_CENTER, s.x)
	_txt("%d FPS" % fps, Vector2(s.x - 70, s.y - 8), 13, Color(1, 1, 1, 0.5))

func _seta_missao() -> void:
	var am = jogo.alvo_missao()
	if am == null or jogo.heroi == null or jogo.heroi.morto or jogo.agora() < jogo.em_luta_ate:
		return
	var cam: Camera3D = get_viewport().get_camera_3d()
	if cam == null:
		return
	var hp: Vector3 = jogo.heroi.global_position
	var rel: Vector3 = am - hp
	rel.y = 0.0
	var dist := rel.length()
	if dist < 9.0:
		return
	var bx := cam.global_basis.x
	bx.y = 0.0
	var bf := -cam.global_basis.z
	bf.y = 0.0
	var d2 := Vector2(rel.dot(bx.normalized()), -rel.dot(bf.normalized())).normalized()
	if cam.is_position_behind(hp):
		return
	var c := cam.unproject_position(hp + Vector3(0, 0.05, 0))
	var pul := 0.5 + 0.5 * sin(E.relogio * 4.0)
	# anel achatado no chão (perspectiva): para a frente fica nas pernas, não cobre o corpo dela
	var ponta := c + Vector2(d2.x * (110.0 + pul * 6.0), d2.y * (50.0 + pul * 4.0))
	var lado := d2.orthogonal()
	var tri := PackedVector2Array([ponta + d2 * 22.0, ponta + lado * 14.0, ponta - lado * 14.0])
	draw_colored_polygon(tri, Color(1.0, 0.85, 0.25, 0.75 + 0.25 * pul))
	draw_polyline(tri + PackedVector2Array([tri[0]]), Color(0.25, 0.12, 0.0, 0.9), 2.0)
	_txt("%d m" % int(dist), ponta - d2 * 22.0 + Vector2(-30, 6), 14, Color(1.0, 0.9, 0.5), true, HORIZONTAL_ALIGNMENT_CENTER, 60)

func _missao() -> void:
	var m := E.missao_atual()
	var r := Rect2(10, 146, 330, 74)
	var brilho := clampf(1.0 - (E.relogio - E.missao_cumprida_em) / 2.5, 0.0, 1.0)
	draw_style_box(_caixa(brilho > 0.0), r)
	if brilho > 0.0:
		draw_rect(r.grow(-3), Color(1, 0.85, 0.3, brilho * 0.25))
	_txt("Missão %d" % (int(E.s.missao) + 1) if not m.is_empty() else "Missões", r.position + Vector2(10, 22), 17, OURO, true)
	if m.is_empty():
		_txt("Todas cumpridas! Rumo ao nível 300.", r.position + Vector2(10, 48), 16, TEXTO)
		return
	# figurinha do tipo de missão
	var ic_m: String = {"matar": "atacar", "chefe": "golpe_fatal", "elite": "furia", "coletar": "semente", "entrar": "passe_cristal", "forjar": "barra_ferro",
		"aprimorar": "poderoso", "nivel": "pocao_xp", "masmorra": "passe_caverna", "tesouro": "reliquia_epica", "pescar": "lambari", "procurado": "chapeu_aco"}.get(String(m.get("tipo", "")), "")
	var tx_m: Texture2D = _tex_ef(ic_m) if ic_m != "" else null
	var retrato_m := false
	if String(m.get("tipo", "")) in ["matar", "chefe", "elite"] and int(m.get("alvo", -1)) >= 0 and int(m.alvo) < D.MUNDOS.size():
		var mu: Dictionary = D.MUNDOS[int(m.alvo)]
		var idm: String = String(mu.chefe) if m.tipo == "chefe" else String(mu.monstros[0])
		var tr_m: Texture2D = _tex_ef("monstros/" + idm)
		if tr_m != null:
			tx_m = tr_m
			retrato_m = true
	var x0 := 10.0
	if tx_m != null:
		var cm := r.position + Vector2(26, 50)
		draw_circle(cm, 17, Color(0.08, 0.07, 0.06, 0.9))
		draw_arc(cm, 17, 0, TAU, 24, OURO, 1.5)
		if retrato_m:
			draw_texture_rect(tx_m, Rect2(cm - Vector2(16, 16), Vector2(32, 32)), false)
		else:
			draw_texture_rect(tx_m, Rect2(cm - Vector2(12, 12), Vector2(24, 24)), false, OURO if ResourceLoader.exists("res://icones/hab/%s.svg" % ic_m) else Color.WHITE)
		x0 = 50.0
	# quebra o texto em até 2 linhas
	var palavras: PackedStringArray = String(m.t).split(" ")
	var linhas := [""]
	for w in palavras:
		var tenta: String = (linhas[-1] + " " + w).strip_edges()
		if fonte.get_string_size(tenta, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x > r.size.x - x0 - 10 and linhas.size() < 2:
			linhas.append(w)
		else:
			linhas[-1] = tenta
	for i in linhas.size():
		_txt(linhas[i], r.position + Vector2(x0, 43 + i * 18), 15, TEXTO)
	if int(m.qtd) > 1:
		_txt("%d / %d" % [int(E.s.missao_prog), int(m.qtd)], r.position + Vector2(0, 22), 16, Color(0.6, 1.0, 0.6), true, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 10)
	var prontas := 0
	for c in E.s.get("cacadas", {}).get("lista", []):
		if c.feito and not c.pego:
			prontas += 1
	if prontas > 0:
		_txt("%d caçada(s) pronta(s): pegue no Quadro da vila" % prontas, r.position + Vector2(10, r.size.y + 20), 15, Color(0.6, 1.0, 0.6), true)

var _ic := {}
func _icone(id: String, c: Vector2, tam: float, cor := Color(1, 0.95, 0.85)) -> void:
	if not _ic.has(id):
		var cam := "res://icones/hab/%s.svg" % id
		_ic[id] = load(cam) if ResourceLoader.exists(cam) else null
	if _ic[id] == null:
		return
	draw_texture_rect(_ic[id], Rect2(c - Vector2(tam, tam) * 0.5, Vector2(tam, tam)), false, cor)

func _cooldown(c: Vector2, rr: float, id: String, total: float, agora: float) -> void:
	var fim: float = jogo.cooldowns.get(id, 0.0)
	if agora < fim:
		var k := (fim - agora) / total
		draw_circle(c, rr, Color(0, 0, 0, 0.5))
		draw_arc(c, rr - 4, -PI * 0.5, -PI * 0.5 + TAU * k, 32, Color(1, 1, 1, 0.55), 6.0)
		if fim - agora > 0.9 and rr > 40.0:
			_txt("%d" % ceili(fim - agora), c + Vector2(-rr, 9), 24, Color(1, 1, 1), true, HORIZONTAL_ALIGNMENT_CENTER, rr * 2)

func _caixa(destaque := false) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = FUNDO
	sb.border_color = Color(0.5, 1.0, 0.5) if destaque else BORDA
	sb.anti_aliasing = true
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(12)
	return sb

func _minimapa() -> void:
	var r := _rect_mini()
	var mapa = jogo.mapa
	if mapa == null or mapa.minimapa == null:
		return
	draw_style_box(_caixa(), r.grow(4))
	# mostra uma janela de 120 m em volta dela (a masmorra e a vila inteiras)
	var p: Vector3 = jogo.heroi.position
	var janela: float = 120.0 if mapa.tipo == "mundo" else mapa.tam * (0.35 if mapa.tipo == "masmorra" else 1.0)
	var uv = mapa.mapa_para_uv(p)
	var k: float = janela / mapa.tam
	var src := Rect2((uv.x - k * 0.5) * 256.0, (uv.y - k * 0.5) * 256.0, k * 256.0, k * 256.0)
	if mapa.tipo == "vila":
		src = Rect2(0, 0, 256, 256)
	# foto de cima do lugar (quando pronta) no lugar do desenho; as contas seguem em 256
	var tx_mm: Texture2D = mapa.foto_cima if mapa.foto_cima != null else mapa.minimapa
	var fx_mm: float = tx_mm.get_width() / 256.0
	draw_texture_rect_region(tx_mm, r, Rect2(src.position * fx_mm, src.size * fx_mm))
	var para_tela := func(w: Vector3) -> Vector2:
		var u = mapa.mapa_para_uv(w) * 256.0
		return r.position + (u - src.position) / src.size * r.size
	for e in mapa.estacoes:
		var q: Vector2 = para_tela.call(e.pos)
		if r.has_point(q):
			var cor := Color(0.4, 0.75, 1.0) if e.id == "portal" else (Color(1, 0.45, 0.25) if e.id == "masmorra" else OURO)
			var tx_m: Texture2D = jogo.ui._tex_mapa(String(e.id)) if jogo.ui else null
			if tx_m != null:
				draw_circle(q, 9, Color(0.08, 0.07, 0.06, 0.9))
				draw_arc(q, 9, 0, TAU, 16, cor, 1.5)
				draw_texture_rect(tx_m, Rect2(q - Vector2(7, 7), Vector2(14, 14)), false, cor if tx_m.resource_path.ends_with(".svg") else Color.WHITE)
				# coisa pronta ali (o "!" da vila): anel dourado pulsando
				var mk = jogo._marcas.get(String(e.id))
				if mk != null and is_instance_valid(mk) and mk.visible:
					var pz := 0.5 + 0.5 * sin(jogo.agora() * 5.0)
					draw_arc(q, 12 + 3 * pz, 0, TAU, 20, Color(1, 0.82, 0.2, 0.5 + 0.5 * pz), 2.5)
			else:
				draw_circle(q, 5, cor)
				draw_arc(q, 5, 0, TAU, 12, Color(0, 0, 0), 1.5)
	if mapa.pontos.has("chefe") and mapa.tipo == "mundo":
		var q: Vector2 = para_tela.call(mapa.pontos.chefe)
		if r.has_point(q):
			draw_circle(q, 6, Color(0.9, 0.1, 0.1))
	for m in jogo.monstros:
		if m.vivo():
			var q: Vector2 = para_tela.call(m.position)
			if r.has_point(q):
				# contorno escuro: o ponto não some na foto do mapa (folhas vermelhas, flores)
				draw_circle(q, (3.0 if not m.chefe else 5.0) + 1.3, Color(0.05, 0.02, 0.02, 0.85))
				draw_circle(q, 3.0 if not m.chefe else 5.0, Color(1, 0.25, 0.2))
	for rr in mapa.recursos:
		if rr.vivo:
			var q: Vector2 = para_tela.call(rr.pos)
			if r.has_point(q):
				draw_circle(q, 3.6, Color(0.05, 0.04, 0.02, 0.7))
				draw_circle(q, 2.5, Color(0.95, 0.85, 0.3) if rr.tipo == "mineracao" else (Color(0.6, 1.0, 0.5) if rr.tipo == "colheita" else Color(0.6, 0.4, 0.25)))
	# caixote da praia (Terras Livres): quadradinho dourado, na borda se estiver longe
	if jogo.construcao != null and not jogo.construcao.caixote_praia.is_empty():
		var qx: Vector2 = para_tela.call(jogo.construcao.caixote_praia.pos)
		var cx := r.get_center()
		if not r.grow(-8).has_point(qx):
			var dx := (qx - cx)
			var kx: float = min((r.size.x * 0.5 - 8) / max(abs(dx.x), 0.01), (r.size.y * 0.5 - 8) / max(abs(dx.y), 0.01))
			qx = cx + dx * kx
		var px := 5.0 + 1.5 * sin(E.relogio * 5.0)
		draw_rect(Rect2(qx - Vector2(px, px), Vector2(px, px) * 2.0), Color(0.12, 0.08, 0.03, 0.95))
		draw_rect(Rect2(qx - Vector2(px - 1.5, px - 1.5), Vector2(px - 1.5, px - 1.5) * 2.0), Color(1.0, 0.8, 0.3))
	# horda: ponto vermelho pulsando (na borda se estiver longe)
	if not jogo.horda.is_empty():
		var qh: Vector2 = para_tela.call(jogo.horda.pos)
		var cen := r.get_center()
		if not r.grow(-8).has_point(qh):
			var dirh := (qh - cen)
			var kk: float = min((r.size.x * 0.5 - 8) / max(abs(dirh.x), 0.01), (r.size.y * 0.5 - 8) / max(abs(dirh.y), 0.01))
			qh = cen + dirh * kk
		var pul := 6.0 + 3.0 * sin(E.relogio * 6.0)
		draw_circle(qh, pul, Color(1, 0.15, 0.1, 0.9))
		draw_arc(qh, pul + 3, 0, TAU, 16, Color(1, 0.9, 0.3), 2.0)
		_txt("Horda %d" % int(jogo.horda.get("vivos", 10)), Vector2(r.position.x - 60, r.end.y + 68), 16, Color(1, 0.45, 0.35), true, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x + 60)
	# recurso rico: estrela dourada
	if not jogo.rico.is_empty() and jogo.rico.vivo:
		var qr: Vector2 = para_tela.call(jogo.rico.pos)
		var cr := r.get_center()
		if not r.grow(-8).has_point(qr):
			var dirr := (qr - cr)
			var kr: float = min((r.size.x * 0.5 - 8) / max(abs(dirr.x), 0.01), (r.size.y * 0.5 - 8) / max(abs(dirr.y), 0.01))
			qr = cr + dirr * kr
		var est := PackedVector2Array()
		for ke in 10:
			var ang := -PI * 0.5 + ke * PI / 5.0
			est.append(qr + Vector2(cos(ang), sin(ang)) * (8.0 if ke % 2 == 0 else 3.5))
		draw_colored_polygon(est, Color(1, 0.85, 0.3))
		draw_polyline(est + PackedVector2Array([est[0]]), Color(0.3, 0.15, 0.0), 1.5)
	# próxima argola da corrida
	if not jogo.corrida.is_empty():
		var qa2: Vector2 = para_tela.call(jogo.corrida.argolas[int(jogo.corrida.i)])
		var ca2 := r.get_center()
		if not r.grow(-8).has_point(qa2):
			var dira := (qa2 - ca2)
			var ka: float = min((r.size.x * 0.5 - 8) / max(abs(dira.x), 0.01), (r.size.y * 0.5 - 8) / max(abs(dira.y), 0.01))
			qa2 = ca2 + dira * ka
		draw_arc(qa2, 7.0, 0, TAU, 16, Color(1, 0.85, 0.3), 3.0)
	# tesouro do Diário do Explorador: X vermelho
	var tesx = jogo.tesouro_x_pos()
	if tesx != null:
		var qx: Vector2 = para_tela.call(tesx)
		var cx := r.get_center()
		if not r.grow(-8).has_point(qx):
			var dirx := (qx - cx)
			var kx: float = min((r.size.x * 0.5 - 8) / max(abs(dirx.x), 0.01), (r.size.y * 0.5 - 8) / max(abs(dirx.y), 0.01))
			qx = cx + dirx * kx
		draw_line(qx + Vector2(-7, -7), qx + Vector2(7, 7), Color(0.15, 0.05, 0.0), 5.0)
		draw_line(qx + Vector2(-7, 7), qx + Vector2(7, -7), Color(0.15, 0.05, 0.0), 5.0)
		draw_line(qx + Vector2(-6, -6), qx + Vector2(6, 6), Color(1, 0.25, 0.12), 3.0)
		draw_line(qx + Vector2(-6, 6), qx + Vector2(6, -6), Color(1, 0.25, 0.12), 3.0)
	# procurado do Quadro: alvo vermelho com mira (na borda se estiver longe)
	var proc = jogo.procurado
	if proc != null and is_instance_valid(proc) and proc.vivo():
		var qp: Vector2 = para_tela.call(proc.position)
		var cp := r.get_center()
		if not r.grow(-8).has_point(qp):
			var dirp := (qp - cp)
			var kp: float = min((r.size.x * 0.5 - 8) / max(abs(dirp.x), 0.01), (r.size.y * 0.5 - 8) / max(abs(dirp.y), 0.01))
			qp = cp + dirp * kp
		draw_circle(qp, 6.0, Color(0.95, 0.15, 0.1, 0.95))
		draw_arc(qp, 10.0, 0, TAU, 16, Color(1, 0.85, 0.3), 2.0)
		draw_line(qp + Vector2(-13, 0), qp + Vector2(-8, 0), Color(1, 0.85, 0.3), 2.0)
		draw_line(qp + Vector2(8, 0), qp + Vector2(13, 0), Color(1, 0.85, 0.3), 2.0)
		draw_line(qp + Vector2(0, -13), qp + Vector2(0, -8), Color(1, 0.85, 0.3), 2.0)
		draw_line(qp + Vector2(0, 8), qp + Vector2(0, 13), Color(1, 0.85, 0.3), 2.0)
	# monstro lendário: caveira roxa pulsando (na borda se estiver longe)
	var lend = jogo.lendario
	if lend != null and is_instance_valid(lend) and lend.vivo():
		var ql: Vector2 = para_tela.call(lend.position)
		var cl := r.get_center()
		if not r.grow(-8).has_point(ql):
			var dirl := (ql - cl)
			var kl: float = min((r.size.x * 0.5 - 8) / max(abs(dirl.x), 0.01), (r.size.y * 0.5 - 8) / max(abs(dirl.y), 0.01))
			ql = cl + dirl * kl
		var pl := 6.0 + 2.5 * sin(E.relogio * 5.0)
		draw_circle(ql, pl, Color(0.75, 0.35, 1.0, 0.95))
		draw_arc(ql, pl + 3, 0, TAU, 16, Color(1, 1, 1, 0.9), 2.0)
		var rl := int(float(lend.get_meta("lendario")) - E.relogio)
		if rl > 0:
			_txt("Lendário %d:%02d" % [rl / 60, rl % 60], Vector2(r.position.x - 60, r.end.y + 88), 16, Color(0.85, 0.6, 1.0), true, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x + 60)
	# objetivo da missão: losango dourado (na borda se estiver longe)
	var am = jogo.alvo_missao()
	if am != null:
		var qa: Vector2 = para_tela.call(am)
		var cen_a := r.get_center()
		if not r.grow(-8).has_point(qa):
			var da := (qa - cen_a)
			var ka: float = min((r.size.x * 0.5 - 8) / max(abs(da.x), 0.01), (r.size.y * 0.5 - 8) / max(abs(da.y), 0.01))
			qa = cen_a + da * ka
		var ta := 7.0 + 1.5 * sin(E.relogio * 4.0)
		var los := PackedVector2Array([qa + Vector2(0, -ta), qa + Vector2(ta, 0), qa + Vector2(0, ta), qa + Vector2(-ta, 0)])
		draw_colored_polygon(los, Color(1.0, 0.85, 0.25))
		draw_polyline(los + PackedVector2Array([los[0]]), Color(0.2, 0.1, 0.0), 2.0)
	# ela: seta
	var c: Vector2 = para_tela.call(p)
	var ang: float = -jogo.heroi.rotation.y + PI
	var pts := PackedVector2Array([c + Vector2(0, -9).rotated(ang), c + Vector2(6, 6).rotated(ang), c + Vector2(-6, 6).rotated(ang)])
	draw_colored_polygon(pts, Color(1, 1, 1))
	draw_polyline(pts + PackedVector2Array([pts[0]]), Color(0, 0, 0), 1.5)
	# zona e nível
	var zona: String = mapa.zona_em(Vector2(p.x, p.z))
	_txt(zona, Vector2(r.position.x - 60, r.end.y + 24), 18, TEXTO, true, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x + 60)
	if mapa.tipo == "vila":
		var bc: Array = E.bencao()
		_aviso_ic({"fartura": "passe_forja", "cacador": "pocao_xp", "minerador": "minerio_ferro", "sorte": "runa_lendaria", "masmorra": "passe_velados", "colheita": "semente", "elites": "golpe_fatal"}.get(String(bc[0]), "tomo"),
			"%s: %s" % [bc[1], bc[2]], r.end.x, r.end.y + 46, Color(1.0, 0.85, 0.45))
		var avisos_v := []
		for pid in E.s.get("expedicoes", {}):
			if E.expedicao_pronta(String(pid)):
				avisos_v.append(["cavalo", "Expedição voltou (Quadro)"])
				break
		if jogo.cerco.is_empty() and int(E.s.nivel) >= jogo.CERCO_NV and jogo.cerco_falta() == 0:
			avisos_v.append(["grito", "Cerco da Vila pronto (Quadro de Caçadas)"])
		for i_h in 6:
			if E.horta_pronta(i_h):
				avisos_v.append(["semente", "Horta pronta para colher"])
				break
		var y_v := 66
		for av in avisos_v:
			_aviso_ic(String(av[0]), String(av[1]), r.end.x, r.end.y + y_v, Color(0.6, 1.0, 0.5))
			y_v += 20
	if mapa.tipo == "mundo":
		_txt("Monstros nível %d" % mapa.nivel_em(Vector2(p.x, p.z)), Vector2(r.position.x - 60, r.end.y + 46), 16, Color(1, 0.7, 0.55), false, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x + 60)
		var y_ex := 66
		if jogo.lua_sangue:
			_aviso_ic("furia", "Lua de Sangue: XP x2, mais saque", r.end.x, r.end.y + y_ex, Color(1.0, 0.4, 0.35))
			y_ex += 20
		if jogo.e_noite():
			_aviso_ic("passo_sombrio", "Noite: +20% de XP", r.end.x, r.end.y + y_ex, Color(0.65, 0.75, 1.0))
			y_ex += 20
		if jogo.chovendo():
			var resta := int(jogo._chuva_ate - E.relogio)
			var tx: String = String(jogo.TEMPOS[jogo.tier][1])
			_aviso_ic("chuva", "%s (%d:%02d)" % [tx.get_slice(":", 0) + ":" + tx.get_slice(":", 1), resta / 60, resta % 60], r.end.x, r.end.y + y_ex, Color(0.7, 0.85, 1.0))

# figurinha dos avisos sem item, pelo assunto
const _IC_AVISO := [["Conquista", "reliquia_epica"], ["Missão", "tomo"], ["Maestria", "golpe_fatal"], ["Nível", "pocao_xp"], ["nível", "pocao_xp"],
	["Lua de Sangue", "furia"], ["Chefe", "golpe_fatal"], ["chefe", "golpe_fatal"], ["Elite", "golpe_fatal"], ["Relíquia", "reliquia_epica"],
	["Título", "reliquia_epica"], ["Expedição", "cavalo"], ["Horta", "semente"], ["colheu", "semente"], ["Pesca", "lambari"], ["peixe", "lambari"],
	["Cerco", "grito"], ["onda", "grito"], ["Onda", "grito"], ["Baú", "couro"], ["baú", "couro"], ["Amizade", "ensopado"], ["presente", "ensopado"],
	["Encomenda", "tomo"], ["Caçada", "tomo"], ["Procurado", "golpe_fatal"], ["procurado", "golpe_fatal"], ["viagem", "passe_cristal"], ["caiu", "golpe_fatal"], ["Arena", "golpe_fatal"], ["Masmorra", "passe_velados"], ["andar", "passe_velados"],
	["Estrela", "nova"], ["poção", "pocao"], ["Poção", "pocao"], ["Vida", "cura"], ["vida", "cura"], ["ouro", "passe_forja"], ["Ouro", "passe_forja"],
	["XP", "pocao_xp"], ["experiência", "pocao_xp"], ["Talento", "furia"], ["habilidade", "laminas"], ["Habilidade", "laminas"], ["Esquiva", "evasao"], ["esquiva", "evasao"]]
func _ic_aviso(t: String) -> String:
	for par in _IC_AVISO:
		if t.contains(par[0]):
			return par[1]
	return ""

# aviso do canto com figurinha à esquerda do texto (alinhado à direita)
func _aviso_ic(ic: String, t: String, x_fim: float, y: float, cor: Color) -> void:
	var w: float = fonte.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x
	_txt(t, Vector2(x_fim - w, y), 15, cor, false)
	var tx := _tex_ef(ic)
	if tx:
		var rr := Rect2(x_fim - w - 24, y - 15, 19, 19)
		draw_circle(rr.get_center(), 12, Color(0, 0, 0, 0.45))
		draw_texture_rect(tx, rr, false, cor.lerp(Color.WHITE, 0.4) if ic in ["furia", "passo_sombrio", "chuva", "grito", "cavalo", "golpe_fatal"] else Color.WHITE)

# ================= toques =================
func _dist_pinca() -> float:
	if cam_dedos.size() < 2:
		return 0.0
	var v := cam_dedos.values()
	return (v[0] as Vector2).distance_to(v[1])

var _fome_ret := Rect2()

func _botao_em(p: Vector2) -> String:
	if modo_foto:
		return "foto_sair" if _ret_foto_sair().has_point(p) else ""
	if _fome_ret.has_area() and _fome_ret.has_point(p):
		return "comer"
	for b in botoes:
		if b.has("ret"):
			if (b.ret as Rect2).has_point(p):
				return b.id
		elif p.distance_to(b.c) <= b.r * 1.15:
			return b.id
	return ""

func _apertar(id: String) -> void:
	if id == "comer":
		jogo.comer_rapido()
		return
	if id.begins_with("cons_") and jogo.construcao:
		jogo.construcao.apertou(id)
		return
	match id:
		"foto_sair": jogo.modo_foto(false)
		"atacar": jogo.atacar()
		"hab0": jogo.habilidade(0)
		"hab1": jogo.habilidade(1)
		"hab2": jogo.habilidade(2)
		"hab3": jogo.habilidade(3)
		"rolar": jogo.rolar()
		"pular": jogo.pular()
		"correr": jogo.alternar_correr()
		"pocao": jogo.usar_pocao()
		"auto":
			jogo.auto_luta = not jogo.auto_luta
			if jogo.auto_luta: jogo._apear()
			E.aviso("Luta automática " + ("ligada: ela caça sozinha (mexa o joystick para assumir)" if jogo.auto_luta else "desligada"), Color(0.7, 0.9, 1.0))
		"acao": jogo.interagir()
		"falar": jogo.falar_morador()
		"supremo": jogo.golpe_supremo()
		"pedido": jogo.fazer_pedido()
		"cavalo":
			if E.s.get("cavalo", "") == "":
				if jogo.lugar == "vila":
					jogo.ui.abrir("loja", {"rolar_estabulo": true})
				E.aviso("Cavalo: compre no Estábulo da Loja da vila (Cavalo Castanho, 600 de ouro, nível 5)", Color(1, 0.85, 0.5))
			else:
				jogo.alternar_cavalo()
		"mochila": jogo.ui.abrir("mochila")
		"heroi": jogo.ui.abrir("heroi")
		"mapa": jogo.ui.abrir("mapa")
		"menu": jogo.ui.abrir("menu")
		"construir": jogo.ir_terras_livres()
	if id in ["mochila", "heroi", "mapa", "menu", "construir"]:
		jogo.som("clique")

var _segura := {} # dedo -> hora (atacar segurado repete)

func _input(ev: InputEvent) -> void:
	if jogo == null or jogo.titulo or jogo.ui.aberto() or (jogo.construcao and jogo.construcao.janela_aberta()):
		toques.clear()
		cam_dedos.clear()
		joy_ativo = false
		jogo.mover = Vector2.ZERO
		return
	if ev is InputEventScreenTouch:
		if ev.pressed:
			var b := _botao_em(ev.position)
			if b != "":
				toques[ev.index] = b
				_apertar(b)
				get_viewport().set_input_as_handled()
				return
			# Escavação (André 2026-12-17): o dedo no chão marca a área (como a fazenda do Age of Embers); câmera com dois dedos
			if jogo.construcao and jogo.construcao.terra and jogo.construcao.terra.arrasta() and ev.position.x >= size.x * 0.42 and cam_dedos.is_empty() and not toques.values().has("area"):
				toques[ev.index] = "area"
				_toque_ini[ev.index] = [ev.position, jogo.agora()]
				jogo.construcao.terra.arrasto(ev.position, 0)
				return
			if ev.position.x < size.x * 0.42 and not joy_ativo:
				toques[ev.index] = "joy"
				joy_centro = ev.position
				joy_dedo = ev.position
				joy_ativo = true
			else:
				toques[ev.index] = "cam"
				cam_dedos[ev.index] = ev.position
				_toque_ini[ev.index] = [ev.position, jogo.agora()]
				pinca = _dist_pinca()
		else:
			var o = toques.get(ev.index)
			toques.erase(ev.index)
			if o == "area":
				var ta: Array = _toque_ini.get(ev.index, [ev.position, 0.0])
				_toque_ini.erase(ev.index)
				if (ev.position - ta[0]).length() < 16.0:
					jogo.construcao.terra.arrasto(ev.position, 3)
					jogo.tocar_tela(ev.position)
				else:
					jogo.construcao.terra.arrasto(ev.position, 2)
				return
			# toque rápido (sem arrastar) em cima de um monstro: vira o alvo
			if o == "cam" and _toque_ini.has(ev.index) and cam_dedos.size() == 1:
				var ti: Array = _toque_ini[ev.index]
				if (ev.position - ti[0]).length() < 16.0 and jogo.agora() - float(ti[1]) < 0.35:
					jogo.tocar_tela(ev.position)
			_toque_ini.erase(ev.index)
			cam_dedos.erase(ev.index)
			pinca = _dist_pinca()
			if o == "joy":
				joy_ativo = false
				jogo.mover = Vector2.ZERO
	elif ev is InputEventScreenDrag:
		var o = toques.get(ev.index)
		if o == "area":
			jogo.construcao.terra.arrasto(ev.position, 1)
			return
		if o == "joy":
			joy_dedo = ev.position
			var d: Vector2 = (joy_dedo - joy_centro) / JOY_RAIO
			jogo.mover = d.limit_length(1.0)
			if d.length() > 1.4:
				joy_centro = joy_dedo - d.normalized() * JOY_RAIO * 1.4
		elif o == "cam":
			cam_dedos[ev.index] = ev.position
			if cam_dedos.size() >= 2:
				var dd := _dist_pinca()
				if pinca > 0.0 and dd > 0.0:
					jogo.cam_dist = clampf(jogo.cam_dist * pinca / dd, 1.5 if modo_foto else 2.5, 22.0 if modo_foto else 14.0)
				pinca = dd
			else:
				jogo.cam_yaw -= ev.relative.x * 0.006
				jogo.cam_mexida_em = jogo.agora()
				jogo.cam_pitch = clampf(jogo.cam_pitch - ev.relative.y * 0.004, -1.2, 0.5 if modo_foto else 0.3)
	elif ev is InputEventMouseButton and ev.pressed:
		if ev.button_index == MOUSE_BUTTON_WHEEL_UP:
			jogo.cam_dist = max(2.5, jogo.cam_dist * 0.9)
		elif ev.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			jogo.cam_dist = min(14.0, jogo.cam_dist / 0.9)
	elif ev is InputEventKey and ev.pressed and not ev.echo:
		match ev.keycode:
			KEY_J: jogo.atacar()
			KEY_1: jogo.habilidade(0)
			KEY_2: jogo.habilidade(1)
			KEY_3: jogo.habilidade(2)
			KEY_4: jogo.habilidade(3)
			KEY_SPACE: jogo.pular() if jogo.lugar == "livre" else jogo.rolar()
			KEY_C: jogo.alternar_correr()
			KEY_B:
				if jogo.construcao and jogo.construcao.terra:
					jogo.construcao.terra.mudar_modo("" if jogo.construcao.terra.modo == "construcao" else "construcao")
			KEY_X:
				if jogo.construcao and jogo.construcao.terra:
					jogo.construcao.terra.mudar_modo("" if jogo.construcao.terra.modo == "escavacao" else "escavacao")
			KEY_SHIFT: jogo.rolar()
			KEY_Q: jogo.usar_pocao()
			KEY_R: jogo.golpe_supremo()
			KEY_E: jogo.interagir()
			KEY_I: jogo.ui.abrir("mochila")

func _physics_process(_dt: float) -> void:
	# atacar segurado: continua o combo
	if jogo and not jogo.titulo and "atacar" in toques.values():
		jogo.atacar()


func _faixa_suave(y: float, h: float, cor: Color, w: float) -> void:
	var xs := [w * 0.22, w * 0.34, w * 0.66, w * 0.78]
	var cl := Color(cor.r, cor.g, cor.b, 0.0)
	draw_polygon(PackedVector2Array([Vector2(xs[0], y), Vector2(xs[1], y), Vector2(xs[1], y + h), Vector2(xs[0], y + h)]), PackedColorArray([cl, cor, cor, cl]))
	draw_rect(Rect2(xs[1], y, xs[2] - xs[1], h), cor)
	draw_polygon(PackedVector2Array([Vector2(xs[2], y), Vector2(xs[3], y), Vector2(xs[3], y + h), Vector2(xs[2], y + h)]), PackedColorArray([cor, cl, cl, cor]))

# alguma peça nova na mochila? (o botão Mochila acende, como o Herói com pontos para distribuir)
func _tem_novo() -> bool:
	for it in E.s.mochila:
		if it is Dictionary and it.get("novo", false):
			return true
	return false
