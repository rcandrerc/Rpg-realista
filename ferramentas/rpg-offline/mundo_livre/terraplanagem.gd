extends RefCounted
# Modos de terreno e trabalho por área (André 2026-12-17: "seleciono uma área 4 por 4 aí o personagem cava uma área 4x4,
# o mesmo pra aterrar", "uma tecla pra entrar em modo construção e escavação, to cavando sem querer direto", "menu
# recolhível... aba construção e escavação", igual ao Age of Embers).
#   Explorar (sem modo): ferramenta só corta árvore e quebra pedra solta; tocar ou Atacar não mexe no chão.
#   Construção: blocos e peças como antes (tocar no chão põe, Atacar põe ou desmonta).
#   Escavação: arrastar o dedo no chão marca um retângulo (como a área da fazenda do Age of Embers); ao soltar ela faz
#   sozinha, quadrado por quadrado, com a animação e o tempo de cada golpe: Cavar (uma camada), Aplanar (na altura
#   onde ela está) ou Aterrar (uma camada de terra por cima). Mexer o joystick ou Parar interrompe.

const E = preload("res://estado.gd")
const DL = preload("res://mundo_livre/dados_livres.gd")
const AREA_MAX := 144 # quadrados (12 x 12)
const ALCANCE := 2.2 # m do quadrado até onde ela trabalha
const ACOES := [["cavar", "Cavar"], ["aplanar", "Aplanar"], ["aterrar", "Aterrar"]]
const MODOS := [["", "Explorar"], ["construcao", "Construção"], ["escavacao", "Escavação"]]

var c # construcao.gd
var modo := ""
var menu_aberto := false
var acao := "cavar"
var _a = null # Vector2i: canto onde o dedo começou
var _b = null
var caixa: MeshInstance3D
var texto_area := ""
var fila: Array = [] # [{x, z, alvo}]: colunas que faltam
var total := 0
var feitos := 0
var _atual := {} # {x, z, op ("tirar"/"por"), b: Vector3i, feito, total, ferr}
var _parou_avisado := false

func _init(cons) -> void:
	c = cons

func ativo() -> bool:
	return not fila.is_empty() or not _atual.is_empty()

func nome_modo() -> String:
	for m in MODOS:
		if m[0] == modo:
			return String(m[1])
	return "Explorar"

func mudar_modo(m: String) -> void:
	if m == modo:
		menu_aberto = false
		return
	modo = m
	menu_aberto = false
	_a = null
	_b = null
	_esconder_caixa()
	if m != "escavacao" and ativo():
		parar("")
	match m:
		"construcao":
			E.aviso("Construção: o direcional move a câmera; toque no chão para pôr o bloco ou a peça da barra", Color(0.8, 0.95, 1.0))
		"escavacao":
			E.aviso("Escavação: o direcional move a câmera; escolha Cavar, Aplanar ou Aterrar e arraste o dedo no chão para marcar a área", Color(0.8, 0.95, 1.0))
		_:
			E.aviso("Explorar: tocar no chão não cava nem põe nada", Color(0.8, 0.95, 1.0))

# ---------------------------------------------------------------- área

func topo(x: int, z: int) -> int:
	for y in range(c.terreno.LY - 2, 0, -1):
		if c.terreno.solido(Vector3i(x, y, z)):
			return y
	return 0

func coluna_em(p: Vector3) -> Vector2i:
	var lp: Vector3 = c.mapa.local_livre(p)
	return Vector2i(roundi(lp.x), roundi(lp.z))

func _ret() -> Rect2i:
	var x0: int = mini(_a.x, _b.x)
	var z0: int = mini(_a.y, _b.y)
	return Rect2i(x0, z0, absi(_a.x - _b.x) + 1, absi(_a.y - _b.y) + 1)

# fase 0 = encostou o dedo, 1 = arrastando, 2 = soltou, 3 = cancela (foi só um toque)
func arrasto(pos: Vector2, fase: int) -> void:
	if fase == 3:
		_a = null
		_b = null
		_esconder_caixa()
		return
	var m: Dictionary = c.ler_mira(pos)
	if m.is_empty():
		if fase == 2:
			_a = null
			_esconder_caixa()
		return
	var col := coluna_em(m.pos)
	if fase == 0 or _a == null:
		_a = col
	_b = col
	if fase == 2:
		var r := _ret()
		_a = null
		_b = null
		_esconder_caixa()
		comecar(r)
		return
	_mostrar_caixa(_ret())

# um toque só, na Escavação: o quadrado tocado
func tocou(pos: Vector2) -> void:
	var m: Dictionary = c.ler_mira(pos)
	if m.is_empty():
		return
	var col := coluna_em(m.pos)
	comecar(Rect2i(col.x, col.y, 1, 1))

func _mostrar_caixa(r: Rect2i) -> void:
	if caixa == null:
		caixa = MeshInstance3D.new()
		caixa.mesh = BoxMesh.new()
		var mt := StandardMaterial3D.new()
		mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mt.no_depth_test = true
		mt.render_priority = 1
		caixa.material_override = mt
		caixa.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		c.mapa.add_child(caixa)
	var n := r.size.x * r.size.y
	var topo_max := -99
	for q in [r.position, r.position + Vector2i(r.size.x - 1, 0), r.position + Vector2i(0, r.size.y - 1), r.end - Vector2i.ONE, r.position + r.size / 2]:
		topo_max = maxi(topo_max, topo(q.x, q.y))
	(caixa.mesh as BoxMesh).size = Vector3(r.size.x, 0.25, r.size.y)
	var meio := Vector3(r.position.x + r.size.x * 0.5 - 0.5, topo_max + 0.6, r.position.y + r.size.y * 0.5 - 0.5)
	caixa.global_position = meio + c.mapa.LIVRE_O
	var cor: Color = {"cavar": Color(1.0, 0.55, 0.15, 0.4), "aplanar": Color(0.45, 0.75, 1.0, 0.4), "aterrar": Color(0.45, 1.0, 0.5, 0.4)}.get(acao, Color(1, 1, 1, 0.4))
	(caixa.material_override as StandardMaterial3D).albedo_color = cor if n <= AREA_MAX else Color(1, 0.3, 0.3, 0.4)
	caixa.visible = true
	texto_area = ("%d x %d · solte para %s" % [r.size.x, r.size.y, _nome_acao().to_lower()]) if n <= AREA_MAX else "Área grande demais (até 12 x 12)"

func _esconder_caixa() -> void:
	texto_area = ""
	if caixa:
		caixa.visible = false

func _nome_acao() -> String:
	for a in ACOES:
		if a[0] == acao:
			return String(a[1])
	return "Cavar"

func comecar(r: Rect2i) -> void:
	if r.size.x * r.size.y > AREA_MAX:
		E.aviso("Área grande demais: no máximo 12 x 12 quadrados", Color(1, 0.75, 0.55))
		c.jogo.som("erro")
		return
	var pe := coluna_em(c.jogo.heroi.position)
	var base := topo(pe.x, pe.y)
	var nova: Array = []
	var falta_terra := 0
	for z in range(r.position.y, r.end.y):
		for x in range(r.position.x, r.end.x):
			if not c.terreno.dentro(Vector3i(x, 2, z)):
				continue
			var t := topo(x, z)
			var alvo := t
			match acao:
				"cavar":
					alvo = maxi(t - 1, 1)
				"aterrar":
					alvo = t + 1
				"aplanar":
					alvo = maxi(base, 1)
			if alvo > t:
				falta_terra += alvo - t
			if alvo != t:
				nova.append({"x": x, "z": z, "alvo": alvo})
	if nova.is_empty():
		E.aviso("Nada para %s nessa área" % _nome_acao().to_lower(), Color(1, 0.85, 0.6))
		return
	if ativo():
		parar("")
	fila = nova
	total = nova.size()
	feitos = 0
	_parou_avisado = false
	if falta_terra > int(c.inv.get("terra", 0)):
		E.aviso("Vai precisar de %d de terra e você tem %d: ela para quando acabar" % [falta_terra, int(c.inv.get("terra", 0))], Color(1, 0.85, 0.6))
	else:
		E.aviso("%s: %d quadrado%s. Ela faz sozinha; toque em Parar para interromper" % [_nome_acao(), total, "" if total == 1 else "s"], Color(0.8, 0.95, 1.0))
	c.jogo.som("clique", 1.2)

func parar(motivo := "Parou o trabalho") -> void:
	fila.clear()
	_atual = {}
	c.progresso = -1.0
	if motivo != "":
		E.aviso(motivo, Color(1, 0.85, 0.6))

# ---------------------------------------------------------------- trabalho

func ferramenta() -> String:
	return String(_atual.get("ferr", "pa"))

# para onde ela anda sozinha até o quadrado (jogo.gd usa como joystick)
func direcao() -> Vector3:
	if _atual.is_empty() or (c.maos and c.maos.em_golpe()) or c.jogo.heroi.ocupado():
		return Vector3.ZERO
	var alvo: Vector3 = Vector3(_atual.b) + c.mapa.LIVRE_O
	var d: Vector3 = alvo - c.jogo.heroi.position
	d.y = 0.0
	var dist := d.length()
	if dist > ALCANCE:
		return d.normalized() * (1.0 if dist > 4.0 else 0.55)
	if dist < (0.9 if String(_atual.op) == "por" else 0.55):
		# em cima do quadrado (ou dentro de onde o bloco vai): dá um passo para o lado
		return (-d.normalized() if dist > 0.05 else Vector3.RIGHT) * 0.5
	return Vector3.ZERO

func _proximo() -> Dictionary:
	var h: Vector3 = c.mapa.local_livre(c.jogo.heroi.position)
	var melhor := -1
	var md := 1e9
	var i := 0
	while i < fila.size():
		var col: Dictionary = fila[i]
		var t := topo(int(col.x), int(col.z))
		if t == int(col.alvo) or (t > int(col.alvo) and t <= 1):
			fila.remove_at(i)
			feitos += 1
			continue
		var d := Vector2(float(col.x) - h.x, float(col.z) - h.z).length()
		if d < md:
			md = d
			melhor = i
		i += 1
	if melhor < 0:
		return {}
	var cl: Dictionary = fila[melhor]
	var x := int(cl.x)
	var z := int(cl.z)
	var t2 := topo(x, z)
	if t2 > int(cl.alvo):
		var b := Vector3i(x, t2, z)
		var info: Array = DL.CHAO.get(c.terreno.material_em(b.x, b.y, b.z), DL.CHAO[0])
		var ferr := "picareta" if String(info[0]) == "pedra" else "pa"
		var vz := float(DL.FERRAMENTA_VEZES[ferr].get(info[0], 1.0))
		var melhor_n: float = float(DL.FERR_NIVEIS[int(c.ferr_nivel.get(ferr, 0))][3])
		return {"x": x, "z": z, "op": "tirar", "b": b, "feito": 0.0, "total": maxf(0.3, float(info[1]) * vz * melhor_n), "ferr": ferr}
	return {"x": x, "z": z, "op": "por", "b": Vector3i(x, t2 + 1, z), "feito": 0.0, "total": 0.3, "ferr": "pa"}

func passo(_dt: float) -> void:
	if not ativo():
		return
	if (modo == "" and c.jogo.mover.length() > 0.35) or c.jogo.heroi.morto or c.jogo.nadando:
		parar("Parou o trabalho")
		return
	if _atual.is_empty():
		_atual = _proximo()
		if _atual.is_empty():
			if total > 0:
				E.aviso("Pronto: %s %d quadrado%s" % [_nome_acao().to_lower(), total, "" if total == 1 else "s"], Color(0.6, 1.0, 0.6))
				c.jogo.som("moedas", 1.3)
			fila.clear()
			total = 0
			return
	if String(_atual.op) == "por" and int(c.inv.get("terra", 0)) <= 0:
		parar("Acabou a terra: cave em outro lugar para juntar")
		return
	var alvo: Vector3 = Vector3(_atual.b) + c.mapa.LIVRE_O
	var h: Vector3 = c.jogo.heroi.position
	var dist := Vector2(alvo.x - h.x, alvo.z - h.z).length()
	if direcao() != Vector3.ZERO or dist > ALCANCE + 0.2:
		return
	if E.relogio < c._anim_t or (c.maos and c.maos.em_golpe()):
		return
	var at: Dictionary = _atual
	c._golpe_anim(func(): _bateu(at), alvo)

func _bateu(at: Dictionary) -> void:
	if at != _atual or at.is_empty():
		return
	var alvo: Vector3 = Vector3(at.b) + c.mapa.LIVRE_O
	if String(at.op) == "por":
		var l: Vector3i = at.b
		if c.terreno.por_bloco(l, int(DL.BLOCO_MATERIAL["terra"])):
			c.inv["terra"] = int(c.inv.get("terra", 0)) - 1
			c._pop_bloco(alvo, "terra")
			c._contar("postos")
			c.jogo.som("passo_pedra0", 0.8)
			c._sujo = true
		_atual = {}
		c.progresso = -1.0
		return
	var estilo := "pa" if String(at.ferr) == "pa" else "pedra"
	at.feito = float(at.feito) + float(c.GOLPE_DUR[estilo])
	c.progresso = float(at.feito) / float(at.total)
	c.jogo.som("minerar%d" % (1 + randi() % 2), 1.1)
	c.jogo._particulas(alvo + Vector3(0, 0.4, 0), Color(0.62, 0.55, 0.45), 6, 2.2, 0.4, 0.08)
	if float(at.feito) >= float(at.total):
		var b: Vector3i = at.b
		var mt: int = c.terreno.tirar_bloco(b)
		if mt >= 0:
			var item: String = DL.CHAO.get(mt, DL.CHAO[0])[0]
			c._dar({item: 1}, alvo)
			c._contar("cavados")
			if mt == c.terreno.ROCHA:
				c._contar("pedras")
				c._minerio(b)
			c._arvores_soltas(b + Vector3i(0, 1, 0))
			c._ver_tesouro(b)
			c._sujo = true
		_atual = {}
		c.progresso = -1.0

# o quadrado da vez (cubo laranja) e o que falta, para a tela
func quadrado_da_vez():
	if _atual.is_empty():
		return null
	return Vector3(_atual.b) + c.mapa.LIVRE_O

func texto_trabalho() -> String:
	if not ativo():
		return ""
	return "%s: %d de %d" % [_nome_acao(), feitos, total]
