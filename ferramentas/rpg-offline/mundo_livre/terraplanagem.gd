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
# Plano da Escavação, igual ao plantio do Age of Embers (André 2026-12-17): arrastar marca um retângulo verde (toque
# marca ou desmarca um quadrado); os marcados ficam no chão até Salvar. Salvar volta ao Explorar e ela faz tudo, andando
# e com o tempo de cada golpe. Limpar desmarca. Cada quadrado guarda a ação escolhida quando foi marcado.
const PLANO_MAX := 400
var marcados := {} # Vector2i -> altura final (int, absoluta): repetir a mesma marca dá o mesmo chão
# Altura certa (André 2026-12-17: "editar o terreno com precisão... qualquer criança"): em vez de "mais um" ou
# "menos um" a cada vez, o jogador escolhe a ALTURA FINAL com ▲▼ (0 = onde ela pisa) e vê antes o que muda:
# vermelho cava até ali, verde enche até ali, azul já está certo. Corrigir uma ponta = marcar de novo na mesma altura.
var altura := -1 # começa como o atalho Cavar
var nivel_ref := -999
var pegar := false # próximo toque copia a altura do quadrado tocado
var desfazer: Array = [] # mudanças do último trabalho: [b, material antes (-1 = vazio), material depois, item]
var _registro: Array = []
var fim_t := -99.0
var _ladrilhos: MultiMeshInstance3D
var _plano_sujo := false
var bloco := "terra" # o bloco que vai em cima ("aterrar" da Escavação é terra; na Construção é o bloco da barra)
var obra := false # a fila é de Construção (blocos ou peças), não de Escavação
var _pa = null # Vector3: onde o dedo começou (peças)
var _previa: Array = [] # [{t, pos, giro}]: as peças que o arrasto vai pôr
var _vultos: Array = [] # MeshInstance3D das peças da prévia
const LINHA_MAX := 12
const GRADE_MAX := 6

func _init(cons) -> void:
	c = cons

func ativo() -> bool:
	return not fila.is_empty() or not _atual.is_empty()

# o dedo no lado direito marca área? (Escavação sempre; Construção com bloco, piso, parede ou ponte na barra)
func arrasta() -> bool:
	return modo == "escavacao" or (modo == "construcao" and c.tipo_area() != "")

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
	if ativo() and (m == "" or (m == "escavacao") == obra):
		parar("")
	if m != "escavacao" and not marcados.is_empty():
		marcados.clear()
		_plano_sujo = true
	if m != "construcao" and not plano_obra.is_empty():
		plano_obra.clear()
		_obra_suja = true
	_previa = []
	_esconder_vultos()
	pegar = false
	if m == "" and c.jogo.cam_de_cima:
		c.jogo.camera_de_cima(false)
	match m:
		"construcao":
			E.aviso("Construção: o direcional move a câmera; toque ou arraste no chão para marcar blocos, pisos ou paredes e depois toque em Salvar", Color(0.8, 0.95, 1.0))
		"escavacao":
			_nivel_dela()
			E.aviso("Escavação: escolha a altura com − e + (menos cava, mais enche; 0 = onde ela pisa) e arraste o dedo no chão", Color(0.8, 0.95, 1.0))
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
	if modo == "construcao" and c.tipo_area() != "bloco":
		_arrasto_obra(pos, fase)
		return
	if fase == 3:
		_a = null
		_b = null
		_esconder_caixa()
		return
	var m: Dictionary = c.ler_mira(pos, true)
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
		if modo == "construcao":
			marcar_blocos(r, c.item_do_slot(c.slot).substr(6))
		else:
			marcar(r)
		return
	_mostrar_caixa(_ret())
	if modo == "escavacao":
		_plano_sujo = true

# um toque só, na Escavação: não cava (cavava "aleatório" quando o dedo só encostava); a área é sempre arrastada
var _dica_toque := -9.0
func tocou(pos: Vector2) -> void:
	# toque simples marca ou desmarca o quadrado (como no plantio do Age of Embers); nada é cavado antes do Salvar
	var m: Dictionary = c.ler_mira(pos, true)
	if m.is_empty():
		return
	var col := coluna_em(m.pos)
	if pegar:
		pegar = false
		_nivel_dela()
		altura = topo(col.x, col.y) - nivel_ref
		E.aviso("Altura copiada: %s. Agora marque onde quer igualar" % texto_altura(), Color(0.6, 0.9, 1.0))
		c.jogo.som("clique", 1.5)
		return
	_nivel_dela()
	if marcados.has(col) and int(marcados[col]) == alvo():
		marcados.erase(col)
	elif marcados.size() < PLANO_MAX or marcados.has(col):
		marcados[col] = alvo()
	_plano_sujo = true
	c.jogo.som("clique", 1.3)

# o retângulo solto entra no plano
func marcar(r: Rect2i) -> void:
	if r.size.x * r.size.y > AREA_MAX:
		E.aviso("Área grande demais: no máximo 12 x 12 quadrados de uma vez", Color(1, 0.75, 0.55))
		c.jogo.som("erro")
		return
	_nivel_dela()
	var novos := 0
	for z in range(r.position.y, r.end.y):
		for x in range(r.position.x, r.end.x):
			var col := Vector2i(x, z)
			if not c.terreno.dentro(Vector3i(x, 2, z)):
				continue
			if marcados.size() >= PLANO_MAX and not marcados.has(col):
				break
			if int(marcados.get(col, -999)) != alvo():
				novos += 1
			marcados[col] = alvo()
	_plano_sujo = true
	c.jogo.som("passo_grama0", 1.2)
	if novos > 0 and E.relogio - _dica_toque > 6.0:
		_dica_toque = E.relogio
		E.aviso("%d marcado%s na altura %s. Marque mais ou toque em Salvar" % [novos, "" if novos == 1 else "s", texto_altura()], Color(0.6, 1.0, 0.6))

func limpar_plano() -> void:
	marcados.clear()
	nivel_ref = -999
	_plano_sujo = true
	plano_obra.clear()
	_obra_suja = true

func quantos_marcados() -> int:
	return plano_obra.size() if modo == "construcao" else marcados.size()

func salvar() -> void:
	if modo == "construcao":
		salvar_obra()
	else:
		salvar_plano()

# ---------------------------------------------------------------- plano da Construção (igual ao da Escavação)
# Arrastar ou tocar marca: blocos (um cubo verde em cima de cada quadrado) e peças (o vulto verde de cada uma).
# Salvar volta ao Explorar e ela anda e constrói tudo; Limpar desmarca.
var plano_obra: Array = [] # [{"peca", "pos", "giro"}] ou [{"x", "z", "mat"}]
var _obra_suja := false
var _vultos_plano: Array = []
var _cubos: MultiMeshInstance3D

func _no_plano_bloco(x: int, z: int) -> int:
	for i in plano_obra.size():
		var q: Dictionary = plano_obra[i]
		if q.has("mat") and int(q.x) == x and int(q.z) == z:
			return i
	return -1

func _no_plano_peca(t: String, pos: Vector3) -> int:
	for i in plano_obra.size():
		var q: Dictionary = plano_obra[i]
		if q.has("peca") and q.peca == t and (q.pos as Vector3).distance_to(pos) < 0.15:
			return i
	return -1

func marcar_blocos(r: Rect2i, item: String) -> void:
	if r.size.x * r.size.y > AREA_MAX:
		E.aviso("Área grande demais: no máximo 12 x 12 quadrados de uma vez", Color(1, 0.75, 0.55))
		c.jogo.som("erro")
		return
	if not DL.BLOCO_MATERIAL.has(item):
		return
	var um := r.size.x * r.size.y == 1
	for z in range(r.position.y, r.end.y):
		for x in range(r.position.x, r.end.x):
			if not c.terreno.dentro(Vector3i(x, 2, z)):
				continue
			var i := _no_plano_bloco(x, z)
			if i >= 0:
				if um: # toque num quadrado marcado: desmarca
					plano_obra.remove_at(i)
				else:
					plano_obra[i].mat = item
			elif plano_obra.size() < PLANO_MAX:
				plano_obra.append({"x": x, "z": z, "mat": item})
	_obra_suja = true
	c.jogo.som("passo_grama0", 1.2)

func marcar_pecas(l: Array) -> void:
	if l.is_empty():
		return
	var t: String = l[0].t
	if int(E.s.nivel) < DL.nivel_de(t):
		E.aviso("%s abre no nível %d" % [c.nome_peca(t), DL.nivel_de(t)], Color(1, 0.8, 0.6))
		c.jogo.som("erro")
		return
	var um := l.size() == 1
	for p in l:
		var i := _no_plano_peca(p.t, p.pos)
		if i >= 0:
			if um:
				plano_obra.remove_at(i)
			continue
		if c.pecas.repetida(p.t, p.pos, p.giro):
			continue
		if plano_obra.size() < PLANO_MAX:
			plano_obra.append({"peca": p.t, "pos": p.pos, "giro": p.giro})
	_obra_suja = true
	c.jogo.som("passo_madeira0", 1.2)

func custo_plano() -> Dictionary:
	var tot := _custo_total(plano_obra.filter(func(q): return q.has("peca")))
	for q in plano_obra:
		if q.has("mat"):
			tot[q.mat] = int(tot.get(q.mat, 0)) + 1
	return tot

func salvar_obra() -> void:
	if plano_obra.is_empty():
		return
	var nova: Array = []
	for q in plano_obra:
		if q.has("peca"):
			if not c.pecas.repetida(q.peca, q.pos, q.giro):
				nova.append({"peca": q.peca, "pos": q.pos, "giro": q.giro})
		else:
			var t := topo(int(q.x), int(q.z))
			if t + 1 < c.terreno.LY - 2:
				nova.append({"x": int(q.x), "z": int(q.z), "alvo": t + 1, "mat": String(q.mat)})
	var faltou: bool = not c._tem(custo_plano())
	plano_obra.clear()
	_obra_suja = true
	if nova.is_empty():
		E.aviso("Nada para construir nos lugares marcados", Color(1, 0.85, 0.6))
		return
	if ativo():
		parar("")
	modo = "" # volta ao Explorar: a câmera volta para ela e dá para vê-la construir
	menu_aberto = false
	_previa = []
	_esconder_vultos()
	obra = true
	fila = nova
	total = nova.size()
	feitos = 0
	if faltou:
		E.aviso("O material não dá para tudo: ela constrói o que der e para quando acabar", Color(1, 0.85, 0.6))
	else:
		E.aviso("Obra salva: %d. Mexer o direcional ou Atacar interrompe" % total, Color(0.8, 0.95, 1.0))
	c.jogo.som("moedas", 1.1)

func mostrar_obra() -> void:
	if not _obra_suja:
		return
	_obra_suja = false
	var pecas_l: Array = plano_obra.filter(func(q): return q.has("peca"))
	var blocos_l: Array = plano_obra.filter(func(q): return q.has("mat"))
	while _vultos_plano.size() < pecas_l.size():
		var mi := MeshInstance3D.new()
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		c.mapa.add_child(mi)
		_vultos_plano.append(mi)
	for i in _vultos_plano.size():
		var mi: MeshInstance3D = _vultos_plano[i]
		if i >= pecas_l.size():
			mi.visible = false
			continue
		var q: Dictionary = pecas_l[i]
		mi.mesh = c.pecas.malha(q.peca)
		mi.global_position = q.pos
		mi.rotation = Vector3(0, float(q.giro), 0)
		mi.material_override = c.mat_ok
		mi.visible = true
	if _cubos == null:
		_cubos = MultiMeshInstance3D.new()
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		var bm := BoxMesh.new()
		bm.size = Vector3.ONE * 0.94
		bm.material = c.mat_ok
		mm.mesh = bm
		_cubos.multimesh = mm
		_cubos.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		c.mapa.add_child(_cubos)
	_cubos.multimesh.instance_count = blocos_l.size()
	for i in blocos_l.size():
		var q: Dictionary = blocos_l[i]
		_cubos.multimesh.set_instance_transform(i, Transform3D(Basis(), Vector3(int(q.x), topo(int(q.x), int(q.z)) + 1, int(q.z)) + c.mapa.LIVRE_O))
	_cubos.visible = not blocos_l.is_empty()

# Salvar: sai do modo (a câmera volta para ela) e ela faz cada quadrado marcado
func salvar_plano() -> void:
	if marcados.is_empty():
		return
	var nova: Array = []
	var falta_terra := 0
	for col in marcados:
		var t := topo(col.x, col.y)
		var alvo := clampi(int(marcados[col]), 1, c.terreno.LY - 3)
		if alvo > t:
			falta_terra += alvo - t
		if alvo != t:
			nova.append({"x": col.x, "z": col.y, "alvo": alvo})
	marcados.clear()
	nivel_ref = -999
	_plano_sujo = true
	if nova.is_empty():
		E.aviso("Nada para fazer: os quadrados marcados já estão nessa altura", Color(1, 0.85, 0.6))
		return
	if ativo():
		parar("")
	_fechar_registro()
	modo = "" # volta ao Explorar: a câmera volta para ela e dá para vê-la trabalhar (mexer o direcional interrompe)
	if c.jogo.cam_de_cima:
		c.jogo.camera_de_cima(false)
	menu_aberto = false
	obra = false
	bloco = "terra"
	fila = nova
	total = nova.size()
	feitos = 0
	if falta_terra > int(c.inv.get("terra", 0)):
		E.aviso("Vai precisar de %d de terra e você tem %d: ela para quando acabar" % [falta_terra, int(c.inv.get("terra", 0))], Color(1, 0.85, 0.6))
	else:
		E.aviso("Trabalho salvo: %d quadrado%s. Mexer o direcional ou Atacar interrompe" % [total, "" if total == 1 else "s"], Color(0.8, 0.95, 1.0))
	c.jogo.som("moedas", 1.1)

# ladrilhos verdes em cima de cada quadrado marcado
func mostrar_plano() -> void:
	if not _plano_sujo:
		return
	_plano_sujo = false
	if _ladrilhos == null:
		_ladrilhos = MultiMeshInstance3D.new()
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		var pm := BoxMesh.new()
		pm.size = Vector3(0.92, 1.0, 0.92)
		var mt := StandardMaterial3D.new()
		mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mt.vertex_color_use_as_albedo = true
		mt.no_depth_test = true
		mt.render_priority = 1
		pm.material = mt
		mm.mesh = pm
		_ladrilhos.multimesh = mm
		_ladrilhos.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		c.mapa.add_child(_ladrilhos)
	var mm2: MultiMesh = _ladrilhos.multimesh
	# o que já está marcado e, enquanto arrasta, o retângulo do dedo (mais forte)
	var lista := {}
	for col in marcados:
		lista[col] = [int(marcados[col]), 0.42]
	if modo == "escavacao" and _a != null and _b != null:
		var r := _ret()
		if r.size.x * r.size.y <= AREA_MAX:
			for z in range(r.position.y, r.end.y):
				for x in range(r.position.x, r.end.x):
					lista[Vector2i(x, z)] = [alvo(), 0.6]
	mm2.instance_count = lista.size() * 2
	var i := 0
	for col in lista:
		var t := topo(col.x, col.y)
		var al: int = lista[col][0]
		var forca: float = lista[col][1]
		var cor := Color(0.4, 0.75, 1.0, forca) # já está nessa altura
		var y0 := float(t) + 0.5
		var y1 := float(al) + 0.5
		if al < t:
			cor = Color(1.0, 0.32, 0.25, forca) # cava até aqui
		elif al > t:
			cor = Color(0.35, 1.0, 0.4, forca) # enche até aqui
		var alto := maxf(absf(y1 - y0), 0.08)
		var meio := (y0 + y1) * 0.5 + (0.04 if al == t else 0.0)
		# o volume que sai ou entra, fraquinho...
		mm2.set_instance_transform(i, Transform3D(Basis().scaled(Vector3(1, alto, 1)), Vector3(col.x, meio, col.y) + c.mapa.LIVRE_O))
		mm2.set_instance_color(i, Color(cor.r, cor.g, cor.b, cor.a * 0.45))
		i += 1
		# ...e a tampa bem visível onde o chão vai ficar
		mm2.set_instance_transform(i, Transform3D(Basis().scaled(Vector3(0.96, 0.06, 0.96)), Vector3(col.x, y1 + 0.04, col.y) + c.mapa.LIVRE_O))
		mm2.set_instance_color(i, Color(cor.r, cor.g, cor.b, minf(cor.a + 0.25, 0.9)))
		i += 1
	_ladrilhos.visible = not lista.is_empty()

func texto_plano() -> String:
	if modo == "construcao":
		if plano_obra.is_empty():
			return ""
		var t := "%d marcado%s · toque em Salvar para ela construir" % [plano_obra.size(), "" if plano_obra.size() == 1 else "s"]
		if not c._tem(custo_plano()):
			t += " (falta " + c._falta(custo_plano()) + ")"
		return t
	if marcados.is_empty():
		return ""
	return "%d quadrado%s marcado%s · toque em Salvar para ela fazer" % [marcados.size(), "" if marcados.size() == 1 else "s", "" if marcados.size() == 1 else "s"]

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
	var cor := Color(0.3, 1.0, 0.4, 0.45) # verde enquanto arrasta (André 2026-12-17)
	var o_que := "marcar na altura " + texto_altura()
	if modo == "construcao":
		cor = Color(0.45, 1.0, 0.5, 0.4)
		var it: String = c.item_do_slot(c.slot).substr(6)
		o_que = "pôr %d bloco%s de %s" % [n, "" if n == 1 else "s", DL.nome_item(it).to_lower()]
		if n > int(c.inv.get(it, 0)):
			cor = Color(1.0, 0.85, 0.3, 0.4)
	(caixa.material_override as StandardMaterial3D).albedo_color = cor if n <= AREA_MAX else Color(1, 0.3, 0.3, 0.4)
	caixa.visible = modo != "escavacao" or n > AREA_MAX
	texto_area = ("%d x %d · solte para %s" % [r.size.x, r.size.y, o_que]) if n <= AREA_MAX else "Área grande demais (até 12 x 12)"

func _esconder_caixa() -> void:
	texto_area = ""
	if caixa:
		caixa.visible = false

func _nome_acao() -> String:
	if obra:
		return "Construir"
	return "Escavação"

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
	obra = false
	bloco = "terra"
	fila = nova
	total = nova.size()
	feitos = 0
	_parou_avisado = false
	if falta_terra > int(c.inv.get("terra", 0)):
		E.aviso("Vai precisar de %d de terra e você tem %d: ela para quando acabar" % [falta_terra, int(c.inv.get("terra", 0))], Color(1, 0.85, 0.6))
	else:
		E.aviso("%s: %d quadrado%s. Ela faz sozinha; toque em Parar para interromper" % [_nome_acao(), total, "" if total == 1 else "s"], Color(0.8, 0.95, 1.0))
	c.jogo.som("clique", 1.2)

# Construção com bloco na barra: uma camada do bloco por cima do chão, em cada quadrado da área
func comecar_blocos(r: Rect2i, item: String) -> void:
	if r.size.x * r.size.y > AREA_MAX:
		E.aviso("Área grande demais: no máximo 12 x 12 quadrados", Color(1, 0.75, 0.55))
		c.jogo.som("erro")
		return
	if not DL.BLOCO_MATERIAL.has(item):
		return
	if int(c.inv.get(item, 0)) <= 0:
		E.aviso("Sem %s: cave com a pá ou a picareta para juntar" % DL.nome_item(item).to_lower(), Color(1, 0.8, 0.6))
		c.jogo.som("erro")
		return
	var nova: Array = []
	for z in range(r.position.y, r.end.y):
		for x in range(r.position.x, r.end.x):
			if c.terreno.dentro(Vector3i(x, 2, z)) and topo(x, z) + 1 < c.terreno.LY - 2:
				nova.append({"x": x, "z": z, "alvo": topo(x, z) + 1})
	if nova.is_empty():
		return
	if ativo():
		parar("")
	obra = true
	bloco = item
	fila = nova
	total = nova.size()
	feitos = 0
	var tem := int(c.inv.get(item, 0))
	if total > tem:
		E.aviso("Vai precisar de %d de %s e você tem %d: ela para quando acabar" % [total, DL.nome_item(item).to_lower(), tem], Color(1, 0.85, 0.6))
	elif total > 1:
		E.aviso("Construir: %d blocos. Ela faz sozinha; toque em Parar para interromper" % total, Color(0.8, 0.95, 1.0))
	c.jogo.som("clique", 1.2)

# ---------------------------------------------------------------- peças por área (Construção)

func _arrasto_obra(pos: Vector2, fase: int) -> void:
	if fase == 3:
		_pa = null
		_previa = []
		_esconder_vultos()
		texto_area = ""
		return
	var tipo: String = c.tipo_area()
	if tipo == "":
		return
	var m: Dictionary = c.ler_mira(pos, true)
	if m.is_empty():
		if fase == 2 and not _previa.is_empty():
			marcar_pecas(_previa)
		_pa = null
		_previa = []
		_esconder_vultos()
		texto_area = ""
		return
	if fase == 0 or _pa == null:
		_pa = m.pos
	_previa = previa_pecas(c.peca_do_slot(c.slot), _pa, m.pos)
	if fase == 2:
		var l := _previa
		_pa = null
		_previa = []
		_esconder_vultos()
		texto_area = ""
		marcar_pecas(l)
		return
	_mostrar_vultos(_previa)

# as peças entre onde o dedo começou (a) e onde está (b): grade de pisos ou fileira de paredes/pontes
func previa_pecas(t: String, a: Vector3, b: Vector3) -> Array:
	var d: Vector3 = b - a
	d.y = 0.0
	var l: Array = []
	if t in c.AREA_GRADE:
		var g0: Dictionary = c._lugar_peca(a)
		var p0: Vector3 = g0.pos
		var nx := mini(int(absf(d.x) / c.pecas.G + 0.5) + 1, GRADE_MAX)
		var nz := mini(int(absf(d.z) / c.pecas.G + 0.5) + 1, GRADE_MAX)
		var sx := 1.0 if d.x >= 0.0 else -1.0
		var sz := 1.0 if d.z >= 0.0 else -1.0
		for j in nz:
			for i in nx:
				l.append({"t": t, "pos": p0 + Vector3(sx * i * c.pecas.G, 0, sz * j * c.pecas.G), "giro": float(g0.giro)})
		return l
	# fileira: no eixo em que o dedo andou mais
	var em_x := absf(d.x) >= absf(d.z)
	var passo_m: float = 4.0 if t == "ponte" else float(c.pecas.G)
	var giro := 0.0
	if t == "ponte":
		giro = PI * 0.5 if em_x else 0.0
	else:
		giro = 0.0 if em_x else PI * 0.5
	var dir := Vector3(signf(d.x) if d.x != 0.0 else 1.0, 0, 0) if em_x else Vector3(0, 0, signf(d.z) if d.z != 0.0 else 1.0)
	var comp := absf(d.x) if em_x else absf(d.z)
	var n := mini(int(comp / passo_m + 0.5) + 1, LINHA_MAX)
	var e: Dictionary = c.pecas.encaixar(t, a, giro, true)
	var p0: Vector3 = a
	var nivel := false
	if e.encaixou and absf(wrapf(float(e.giro) - giro, -PI * 0.5, PI * 0.5)) < 0.1:
		p0 = e.pos
		nivel = true # encaixou numa peça (piso, parede): a fileira fica no mesmo nível
	else:
		p0.x = round(p0.x)
		p0.z = round(p0.z)
	for i in n:
		var q: Vector3 = p0 + dir * passo_m * i
		if not nivel and t != "ponte":
			q.y = _chao_em(q, p0.y)
		l.append({"t": t, "pos": q, "giro": giro})
	return l

# altura do chão (ou de um piso) em x, z: raio de cima para baixo
func _chao_em(q: Vector3, ref_y: float) -> float:
	var w: World3D = c.jogo.heroi.get_world_3d()
	var rq := PhysicsRayQueryParameters3D.create(Vector3(q.x, ref_y + 4.0, q.z), Vector3(q.x, ref_y - 8.0, q.z), 3)
	var r := w.direct_space_state.intersect_ray(rq)
	return float(r.position.y) if not r.is_empty() else ref_y

func _custo_total(l: Array) -> Dictionary:
	var tot := {}
	for p in l:
		var cu: Dictionary = DL.CUSTO.get(p.get("t", p.get("peca", "")), {})
		for k in cu:
			tot[k] = int(tot.get(k, 0)) + int(cu[k])
	return tot

func _mostrar_vultos(l: Array) -> void:
	while _vultos.size() < l.size():
		var mi := MeshInstance3D.new()
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		c.mapa.add_child(mi)
		_vultos.append(mi)
	var faltou: bool = not c._tem(_custo_total(l))
	for i in _vultos.size():
		var mi: MeshInstance3D = _vultos[i]
		if i >= l.size():
			mi.visible = false
			continue
		var p: Dictionary = l[i]
		mi.mesh = c.pecas.malha(p.t)
		mi.global_position = p.pos
		mi.rotation = Vector3(0, float(p.giro), 0)
		var repetida: bool = c.pecas.repetida(p.t, p.pos, p.giro)
		mi.material_override = c.mat_nao if repetida else c.mat_ok
		mi.transparency = 0.45 if faltou else 0.0
		mi.visible = true
	var nome: String = c.nome_peca(l[0].t).to_lower() if not l.is_empty() else ""
	texto_area = "%d x %s · solte para marcar" % [l.size(), nome]
	if faltou:
		texto_area += " (o material não dá para todas)"

func _esconder_vultos() -> void:
	for mi in _vultos:
		(mi as MeshInstance3D).visible = false

func comecar_pecas(l: Array) -> void:
	var nova: Array = []
	for p in l:
		if not c.pecas.repetida(p.t, p.pos, p.giro):
			nova.append({"peca": p.t, "pos": p.pos, "giro": p.giro})
	if nova.is_empty():
		E.aviso("Já tem essa peça aí", Color(1, 0.85, 0.6))
		return
	var t: String = nova[0].peca
	if int(E.s.nivel) < DL.nivel_de(t):
		E.aviso("%s abre no nível %d" % [c.nome_peca(t), DL.nivel_de(t)], Color(1, 0.8, 0.6))
		c.jogo.som("erro")
		return
	var cu: Dictionary = DL.CUSTO.get(t, {})
	if not c._tem(cu):
		E.aviso("Falta " + c._falta(cu), Color(1, 0.8, 0.6))
		c.jogo.som("erro")
		return
	if ativo():
		parar("")
	obra = true
	fila = nova
	total = nova.size()
	feitos = 0
	if not c._tem(_custo_total(nova)):
		E.aviso("O material não dá para as %d peças: ela para quando acabar" % total, Color(1, 0.85, 0.6))
	elif total > 1:
		E.aviso("Construir: %d peças. Ela faz sozinha; toque em Parar para interromper" % total, Color(0.8, 0.95, 1.0))
	c.jogo.som("clique", 1.2)

func parar(motivo := "Parou o trabalho") -> void:
	fila.clear()
	_atual = {}
	c.progresso = -1.0
	if motivo != "":
		E.aviso(motivo, Color(1, 0.85, 0.6))

# ---------------------------------------------------------------- trabalho

func ferramenta() -> String:
	if obra:
		return "peca" if _atual.has("peca") or (_atual.is_empty() and not fila.is_empty() and fila[0].has("peca")) else "bloco_" + String(_atual.get("mat", bloco))
	return String(_atual.get("ferr", "pa"))

# até onde ela trabalha sem andar: cavar é com a ferramenta encostada; pôr bloco ou peça vai de mais longe
# (como no toque da Construção), e assim ela não entra no mar atrás de uma ponte
func _alcance(at: Dictionary) -> float:
	if at.has("peca"):
		return 5.0
	if String(at.get("op", "")) == "por":
		return 3.5
	return ALCANCE

func _alvo(at: Dictionary) -> Vector3:
	if at.has("peca"):
		return at.pos
	return Vector3(at.b) + c.mapa.LIVRE_O

# para onde ela anda sozinha até o quadrado (jogo.gd usa como joystick)
func direcao() -> Vector3:
	if _atual.is_empty() or (c.maos and c.maos.em_golpe()) or c.jogo.heroi.ocupado():
		return Vector3.ZERO
	var alvo: Vector3 = _alvo(_atual)
	var d: Vector3 = alvo - c.jogo.heroi.position
	d.y = 0.0
	var dist := d.length()
	if dist > _alcance(_atual):
		return d.normalized() * (1.0 if dist > 4.0 else 0.55)
	if _atual.has("peca"):
		if _no_caminho(_atual):
			return (-d.normalized() if dist > 0.05 else Vector3.RIGHT) * 0.5
		return Vector3.ZERO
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
		if col.has("peca"):
			if c.pecas.repetida(col.peca, col.pos, col.giro):
				fila.remove_at(i)
				feitos += 1
				continue
			var dp := c.mapa.local_livre(col.pos) as Vector3
			var dd := Vector2(dp.x - h.x, dp.z - h.z).length()
			if dd < md:
				md = dd
				melhor = i
			i += 1
			continue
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
	if cl.has("peca"):
		return {"peca": cl.peca, "pos": cl.pos, "giro": cl.giro, "op": "peca"}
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
	return {"x": x, "z": z, "op": "por", "b": Vector3i(x, t2 + 1, z), "feito": 0.0, "total": 0.3, "ferr": "pa", "mat": String(cl.get("mat", bloco))}

func passo(_dt: float) -> void:
	if not ativo():
		return
	if (modo == "" and c.jogo.mover.length() > 0.35) or c.jogo.heroi.morto:
		parar("Parou o trabalho")
		return
	# cavar abaixo do nível do mar enche o buraco de água: na Escavação ela continua de dentro d'água
	# (André 2026-12-18: "quando eu boto mais de um bloco para baixo, ele só tá fazendo...")
	if c.jogo.nadando and obra:
		parar("Parou: dentro d'água ela não alcança. Construa a partir da beira")
		return
	if _atual.is_empty():
		_atual = _proximo()
		if _atual.is_empty():
			if total > 1:
				if obra:
					E.aviso("Pronto: terminou de construir (%d)" % total, Color(0.6, 1.0, 0.6))
				else:
					E.aviso("Pronto: terminou a escavação (%d quadrado%s)" % [total, "" if total == 1 else "s"], Color(0.6, 1.0, 0.6))
				c.jogo.som("moedas", 1.3)
			fila.clear()
			total = 0
			_fechar_registro()
			return
	var mat_v := String(_atual.get("mat", bloco))
	if String(_atual.op) == "por" and int(c.inv.get(mat_v, 0)) <= 0:
		parar("Acabou %s: cave em outro lugar para juntar" % ("a terra" if mat_v == "terra" else DL.nome_item(mat_v).to_lower()))
		return
	if _atual.has("peca") and not c._tem(DL.CUSTO.get(_atual.peca, {})):
		parar("Acabou o material: falta " + c._falta(DL.CUSTO.get(_atual.peca, {})))
		return
	var alvo: Vector3 = _alvo(_atual)
	var h: Vector3 = c.jogo.heroi.position
	var dist := Vector2(alvo.x - h.x, alvo.z - h.z).length()
	if direcao() != Vector3.ZERO or dist > _alcance(_atual) + 0.2:
		return
	if E.relogio < c._anim_t or (c.maos and c.maos.em_golpe()):
		return
	var at: Dictionary = _atual
	c._golpe_anim(func(): _bateu(at), alvo)

# a peça vai ficar onde ela está em pé?
func _no_caminho(at: Dictionary) -> bool:
	var caixa: AABB = Transform3D(Basis(Vector3.UP, float(at.giro)), at.pos) * c.pecas.malha(at.peca).get_aabb()
	var h: Vector3 = c.jogo.heroi.position
	return caixa.intersects(AABB(h + Vector3(-0.3, 0.05, -0.3), Vector3(0.6, 1.55, 0.6))) and caixa.end.y > h.y + 0.6

func _bateu(at: Dictionary) -> void:
	if at != _atual or at.is_empty():
		return
	var alvo: Vector3 = _alvo(at)
	if at.has("peca"):
		var t: String = at.peca
		var cu: Dictionary = DL.CUSTO.get(t, {})
		if not c.pecas.repetida(t, at.pos, at.giro) and c._tem(cu) and not _no_caminho(at):
			var caixa: AABB = Transform3D(Basis(Vector3.UP, float(at.giro)), at.pos) * c.pecas.malha(t).get_aabb()
			var h: Vector3 = c.jogo.heroi.position
			if caixa.intersects(AABB(h + Vector3(-0.3, 0.05, -0.3), Vector3(0.6, 1.55, 0.6))):
				c.jogo.heroi.position.y = caixa.end.y + 0.05 # piso embaixo dela: sobe nele
			c.pecas.colocar(t, at.pos, at.giro)
			c._gastar(cu)
			c.contar_peca(t)
			c.jogo._particulas(at.pos + Vector3(0, 0.5, 0), Color(0.85, 0.7, 0.45), 10, 2.0, 0.5, 0.14)
			c.jogo.som("passo_madeira0", 0.85)
			c._sujo = true
		feitos += 1
		fila.erase(_achar(at))
		_atual = {}
		c.progresso = -1.0
		return
	if String(at.op) == "por":
		var l: Vector3i = at.b
		var mt_p := String(at.get("mat", bloco))
		if c.terreno.por_bloco(l, int(DL.BLOCO_MATERIAL[mt_p])):
			c.inv[mt_p] = int(c.inv.get(mt_p, 0)) - 1
			if not obra:
				_registro.append([l, -1, int(DL.BLOCO_MATERIAL[mt_p]), mt_p])
			c._pop_bloco(alvo, mt_p)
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
			_registro.append([b, mt, -1, item])
			c._contar("cavados")
			if mt == c.terreno.ROCHA:
				c._contar("pedras")
				c._minerio(b)
			c._arvores_soltas(b + Vector3i(0, 1, 0))
			c._ver_tesouro(b)
			c._sujo = true
		_atual = {}
		c.progresso = -1.0

func _achar(at: Dictionary):
	for q in fila:
		if q.has("peca") and q.peca == at.peca and (q.pos as Vector3).distance_to(at.pos) < 0.05:
			return q
	return null

# o quadrado da vez (cubo laranja) e o que falta, para a tela
func quadrado_da_vez():
	if _atual.is_empty() or _atual.has("peca"):
		return null
	return Vector3(_atual.b) + c.mapa.LIVRE_O

func texto_trabalho() -> String:
	if not ativo():
		return ""
	return "%s: %d de %d" % [_nome_acao(), feitos, total]


# ---------------------------------------------------------------- altura certa, copiar altura e desfazer

func _nivel_dela() -> void:
	if nivel_ref == -999 or marcados.is_empty():
		var pe := coluna_em(c.jogo.heroi.position)
		nivel_ref = maxi(topo(pe.x, pe.y), 1)

func alvo() -> int:
	_nivel_dela()
	return clampi(nivel_ref + altura, 1, c.terreno.LY - 3)

func texto_altura() -> String:
	if altura == 0:
		return "0 (onde ela pisa)"
	return ("+%d" % altura) if altura > 0 else str(altura)

func mudar_altura(d: int) -> void:
	altura = clampi(altura + d, -12, 12)
	pegar = false
	_plano_sujo = true
	E.aviso("Altura %s: %s" % [texto_altura(), "cava até aqui" if altura < 0 else ("enche até aqui" if altura > 0 else "iguala com o chão dela")], Color(0.8, 0.95, 1.0))

# Cavar, Aplanar e Aterrar continuam (atalhos): -1, 0 e +1
func escolher_acao(a: String) -> void:
	acao = a
	pegar = false
	altura = {"cavar": -1, "aplanar": 0, "aterrar": 1}.get(a, altura)
	_plano_sujo = true

func _fechar_registro() -> void:
	if not _registro.is_empty():
		desfazer = _registro.duplicate()
		_registro.clear()
		fim_t = E.relogio

func pode_desfazer() -> bool:
	return not ativo() and (not desfazer.is_empty() or not _registro.is_empty())

# volta o chão como estava antes do último trabalho (na hora, devolvendo e tirando o material)
func desfazer_ultimo() -> void:
	if ativo():
		parar("")
	_fechar_registro()
	if desfazer.is_empty():
		return
	var n := 0
	for k in range(desfazer.size() - 1, -1, -1):
		var d: Array = desfazer[k]
		var b: Vector3i = d[0]
		if int(d[1]) >= 0:
			# tinha bloco e ela tirou: põe de volta (e tira da mochila o que ganhou, se ainda tiver)
			if c.terreno.por_bloco(b, int(d[1])):
				var it: String = d[3]
				c.inv[it] = maxi(int(c.inv.get(it, 0)) - 1, 0)
				n += 1
		else:
			# estava vazio e ela pôs: tira de novo e devolve o material
			if c.terreno.tirar_bloco(b) >= 0:
				var it2: String = d[3]
				c.inv[it2] = int(c.inv.get(it2, 0)) + 1
				n += 1
	desfazer.clear()
	c._sujo = true
	_plano_sujo = true
	c.jogo.som("bau", 1.2)
	E.aviso("Desfeito: o chão voltou como estava (%d bloco%s)" % [n, "" if n == 1 else "s"], Color(0.6, 1.0, 0.6))
