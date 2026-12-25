extends Node3D
# As mini vilas do mundo grande (história v2, Entrega 3; André 2026-11-11, esboço aprovado com o totem no meio de cada
# vila). Onde fica cada casa, a banca e os enfeites vem de mundo.json "vilasMundo" (shared/vilas.js arrumarVila, a mesma
# conta do servidor, que também faz as paredes e o telhado sólidos). Modelos em res://vilas3d/vilas.glb (CC0, Quaternius
# Medieval Village MegaKit e Fantasy Props MegaKit, montados por ferramentas/vilas/montar.mjs); a fogueira é a do
# cenário (res://cenario3d/fogueira.glb).
# Leve no celular (André: desempenho acima de tudo): nada é carregado enquanto o herói está longe de todas as vilas.
# Chegando a uns 260 m de uma, o modelo carrega em segundo plano e a vila nasce como MultiMesh (um por peça de modelo);
# passando de 330 m ela sai da cena. As casas aparecem até 170 m e os enfeites até 60 m.

var m # main.gd
const PERTO := 260.0 # monta a vila
const LONGE := 330.0 # tira a vila
const VE_CASA := 170.0
const VE_ENFEITE := 60.0
const ARQUIVO := "res://vilas3d/vilas.glb"
const Triplanar = preload("res://triplanar.gd") # material triplanar que compila na PowerVR (como o construcao.gd)
const ARQUIVO_CIDADE := "res://vilas3d/predios_cidade.glb" # os prédios da cidade do clã (fontes cidade_cla; nós cid_*)
# Aurora viva (André 2026-11-12, esboço aprovado): a cidade de pedra branca. As torres e os prédios grandes aparecem de
# mais longe; o vidro das janelas e lanternas, os cristais e a água da fonte ficam apagados (_acender). Praça e ruas de calçada
# branca são uma malha só, feita aqui com o material do calçamento (modelo aurora_chao).
const VE_LONGE := 320.0
# lojas no lugar das barraquinhas (André 2026-11-27, ferramentas/vilas/pecas.mjs LOJAS): mesmo lugar, outro modelo; o
# antigo continua no vilas.glb (sem o novo, fica a banca)
const TROCA_LOJA := {"banca": "loja_venda", "banca_frutas": "mercado_frutas", "banca_tecidos": "mercado_tecidos",
	"banca_peixe": "mercado_peixe", "banca_ceramica": "mercado_ceramica", "banca_temperos": "mercado_temperos"}
const MODELOS_LONGE := ["aurora_torre", "aurora_paco", "aurora_templo", "aurora_pousada", "aurora_portao", "portao_madeira",
	"aurora_torre_rio", "aurora_paco_rio", "aurora_templo_rio", "aurora_pousada_rio"]
var mats_aurora := {} # nome do material (Vidro_Aurora, Cristal_Aurora, Agua_Aurora) -> [StandardMaterial3D]
var aceso := -1 # -1 ainda não olhou, 0 apagada, 1 acesa
var vilas: Array = []
# chão de terra das mini vilas (praça, trilhas): o mato alto (mato.gd) não nasce ali. [Vector2 centro, raio²]
var _sm_grade := {} # Vector2i (quadrado de 8 m) -> [[Vector2 centro, raio²] ou Rect2 (chão de prédio da cidade), ...]
var _sm_feitas := {} # id da vila já registrada (montar de novo não repete)
var _sm_liga := false
var _sem_mato_caixa := Rect2()
var montadas := {} # id da vila -> Node3D
var malhas := {} # nome do modelo -> [[Mesh, Transform3D], ...]
var _pedido := false
var _espera := 0.0
# Rio Claro (André 2026-11-16): a Casa do Comércio grande é de entrar. Por fora é comercio_grande + comercio_grande_cima
# (andar de cima e telhados); lá dentro, comercio_grande_dentro (balcão, estantes, caldeirão: sem sombra, só de perto).
# Com o herói lá dentro e a câmera no alto (visão "Do alto"), o andar de cima some para ver o salão, como a casa do lote.
const SALAO_W := 8.2 # meia largura do salão (shared/vilas.js COMERCIO_GRANDE: paredes em x = ±8, z = ±10)
const SALAO_D := 10.2
const SALAO_ALTO := 5.6 # câmera acima disto (do piso do salão) esconde o telhado
# os prédios de entrar da cidade (cidade viva, André 2026-12-18: Casa do Governador e casas): o térreo, o de cima (andar,
# telhados) e as folhas da porta são nós à parte do predios_cidade.glb (ferramentas/vilas/predios_partes.py). As folhas ficam
# abertas para dentro (no modelo a porta é fechada); com o herói lá dentro o de cima DAQUELE prédio some (a instância dele no
# MultiMesh vira escala 0: os outros prédios iguais da cidade ficam com telhado). Medidas: shared/dados.js CIDADE.dentro
const VE_DENTRO := 14.0 # m: os móveis de dentro das casas da cidade só aparecem de perto (shared/vilas.js interiorCasa)
const ABRE_PORTA := 1.75 # quanto as folhas abrem (rad, para dentro)
var saloes: Array = [] # [{no, t: Transform3D, cima: [GeometryInstance3D]}]
# carroças paradas com o cavalo (Quaternius Lowpoly Animated Animals, CC0): mexe só de perto
const CAVALO := "res://vilas3d/cavalo.glb"
const CAVALO_LOCAL := Vector3(0, 0, 0.1) # shared/vilas.js CAVALO_CARROCA (o servidor põe o obstáculo no mesmo lugar)
const CAVALO_ESCALA := 0.24
const CAVALO_GIRO := 0.0 # o cavalo olha para +z, para longe da caçamba
const CAVALO_PERTO := 70.0
var cavalos: Array = [] # [{no: Node3D, anim: AnimationPlayer, vila: String}]
var _cavalo_cena: PackedScene
# lampiões do Rio Claro (André 2026-11-17: "postes luminários bonitinhos" para a cidade à noite). Sem luz de verdade
# (cada luz pesa no celular): de noite o vidro das lanternas brilha (material Vidro_Rio do vilas.glb), cada lanterna
# ganha um halo e o chão embaixo uma mancha de luz quente; os halos e as manchas são dois MultiMesh por vila.
const LAMPIAO_LANTERNAS := [Vector3(-0.56, 2.71, 0), Vector3(0.56, 2.71, 0)] # pecas.mjs @lampiao
var mats_rio: Array = [] # Vidro_Rio
var mat_halo: StandardMaterial3D
var mat_poca: StandardMaterial3D
var luz_rio := -1.0 # força do brilho já aplicada (0 = dia)

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	vilas = m.mundo.get("vilasMundo", [])

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:vilas_mundo", us_parte)
		if us_parte >= 1000:
			L_parte.ev("vilas_mundo", t0_parte)

func _process_parte(dt: float) -> void:
	_espera -= dt
	if not saloes.is_empty() and m.heroi != null:
		_telhado_salao()
	if _espera > 0.0 or vilas.is_empty() or m.heroi == null or _obra:
		return
	# atrás da capa da entrada (online.gd), confere a cada 0,1 s: a vila perto já nasce antes de o jogo aparecer
	_espera = 0.1 if m.online and m.online._cobrindo else 1.0
	_acender()
	_lampioes()
	var h: Vector3 = m.centro_visao() # herói, ou o recruta que está sendo visto
	var precisa := false
	for V in vilas:
		var d := Vector2(float(V.x) - h.x, float(V.z) - h.z).length()
		d = minf(d, DestinoPrevio.dist(float(V.x), float(V.z))) # teleporte a caminho (destino_previo.gd): a vila de lá monta antes
		var id := str(V.id)
		if d < PERTO and not montadas.has(id):
			precisa = true
			var t0 := Time.get_ticks_usec()
			if _carregado():
				_montar(V)
				if m.lentidao:
					m.lentidao.ev("vila", t0)
				return # uma vila por segundo: nada de travada
		elif d > LONGE and montadas.has(id):
			_soltas.erase(montadas[id])
			montadas[id].queue_free()
			montadas.erase(id)
			saloes = saloes.filter(func(s): return is_instance_valid(s.no) and not s.no.is_queued_for_deletion())
			cavalos = cavalos.filter(func(c): return c.vila != id)
	_cavalos_perto(h)
	if precisa and not _pedido:
		_pedido = true
		ResourceLoader.load_threaded_request(ARQUIVO)
		if ResourceLoader.exists(ARQUIVO_CIDADE):
			ResourceLoader.load_threaded_request(ARQUIVO_CIDADE)
		ResourceLoader.load_threaded_request(FOGUEIRA) # FPS 23/12: antes era lida no quadro da primeira vila (_carga_fogueira)

# bases dos clãs (base_cla.gd, André 2026-11-22): cada uma entra como mais uma vila (o id muda com o nível, então a
# base que cresceu é montada de novo). As que sumiram ou mudaram saem da cena.
func por_bases(lista: Array) -> void:
	var ids := {}
	for B in lista:
		ids[str(B.id)] = true
	var fica: Array = []
	for V in vilas:
		var id := str(V.id)
		if id.begins_with("base_") and not ids.has(id):
			if montadas.has(id):
				_soltas.erase(montadas[id])
				montadas[id].queue_free()
				montadas.erase(id)
			continue
		if not id.begins_with("base_") or ids.has(id):
			fica.append(V)
	var tem := {}
	for V in fica:
		tem[str(V.id)] = true
	for B in lista:
		if not tem.has(str(B.id)):
			fica.append(B)
	vilas = fica
	_espera = 0.0

# tem vila perto do herói que ainda não nasceu (a capa da entrada espera: main.gd montando)
func pendente() -> bool:
	if vilas.is_empty() or m.heroi == null:
		return false
	var h: Vector3 = m.centro_visao()
	for V in vilas:
		if Vector2(float(V.x) - h.x, float(V.z) - h.z).length() < PERTO and not montadas.has(str(V.id)):
			return true
	return false

# o modelo das vilas já está na memória (pede em segundo plano e confere a cada segundo)
# FPS 23/12 (Poco, app 5593: um quadro de 564 ms na primeira cidade da sessão): a fogueira.glb era lida do disco ali
# mesmo (load, ~380 ms no PC frio) e as três cenas (vilas, prédios da cidade, fogueira) eram montadas e pintadas no mesmo
# quadro. Agora a fogueira também vem em segundo plano e cada cena entra num quadro (CARGA_ETAPAS). As malhas só vão para
# "malhas" no fim (quem espera "malhas" cheia, como as fotos do cais, segue igual); o resultado é o mesmo de antes.
const FOGUEIRA := "res://cenario3d/fogueira.glb"
var _carga := 0 # etapas prontas: 0 nada, 1 vilas.glb, 2 prédios da cidade
var _carga_q := -1 # quadro da última etapa (uma por quadro)
var _novas := {} # as malhas sendo juntadas
func _carregado() -> bool:
	if not malhas.is_empty():
		return true
	if not _pedido:
		return false
	if _carga_q == Engine.get_process_frames(): # já andou uma etapa neste quadro
		return false
	if _carga == 0:
		var st := ResourceLoader.load_threaded_get_status(ARQUIVO)
		if st == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			return false
		if ResourceLoader.exists(ARQUIVO_CIDADE) and ResourceLoader.load_threaded_get_status(ARQUIVO_CIDADE) == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			return false
		if ResourceLoader.load_threaded_get_status(FOGUEIRA) == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			return false
		if st != ResourceLoader.THREAD_LOAD_LOADED:
			push_warning("vilas: não carregou " + ARQUIVO)
			vilas = []
			return false
		var t0 := Time.get_ticks_usec()
		_carga_vilas()
		_etapa(t0, "vi:vilas")
		return false
	if _carga == 1:
		var t1 := Time.get_ticks_usec()
		_carga_cidade()
		_etapa(t1, "vi:cidade")
		return false
	var t2 := Time.get_ticks_usec()
	_carga_fogueira()
	malhas = _novas
	_novas = {}
	aceso = -1 # pinta os materiais da cidade no estado certo já na primeira vez
	if m.lentidao:
		m.lentidao.ev("vi:fogueira", t2)
	return true

# fim de uma etapa: a próxima vem no quadro seguinte, sem esperar a volta de 1 s do _process
func _etapa(t0: int, nome: String) -> void:
	_carga += 1
	_carga_q = Engine.get_process_frames()
	_espera = 0.0
	if m.lentidao:
		m.lentidao.ev(nome, t0)

func _carga_vilas() -> void:
	var cena: PackedScene = ResourceLoader.load_threaded_get(ARQUIVO)
	var raiz: Node3D = cena.instantiate()
	add_child(raiz) # pintar precisa dele na cena
	m.pintar(raiz, false)
	var chafariz := raiz.get_node_or_null("cid_chafariz") # a água do chafariz da Praça mexe
	for mi in (chafariz.find_children("*", "MeshInstance3D", true, false) if chafariz else []):
		if mi.mesh != null:
			for i in mi.mesh.get_surface_count():
				var mc: Material = material_chafariz(mi.mesh.surface_get_material(i))
				if mc != null:
					mi.mesh.surface_set_material(i, mc)
	for modelo in raiz.get_children():
		var l: Array = []
		for mi in modelo.find_children("*", "MeshInstance3D", true, false):
			if mi.mesh != null:
				l.append([mi.mesh, modelo.global_transform.affine_inverse() * mi.global_transform])
		_novas[str(modelo.name)] = l
		for par in l: # os materiais que acendem (os mesmos em todas as peças da cidade)
			for i in par[0].get_surface_count():
				var mt = par[0].surface_get_material(i)
				if mt is StandardMaterial3D and mt.resource_name == "Vidro_Rio" and not mats_rio.has(mt):
					mats_rio.append(mt)
				if mt is StandardMaterial3D and mt.resource_name in ["Vidro_Aurora", "Cristal_Aurora", "Agua_Aurora"]:
					if not mats_aurora.has(mt.resource_name):
						mats_aurora[mt.resource_name] = []
					if not mats_aurora[mt.resource_name].has(mt):
						mats_aurora[mt.resource_name].append(mt)
	raiz.queue_free()
	_novas["portao_madeira"] = [[_portao_madeira(), Transform3D.IDENTITY]]

# os prédios da cidade do clã (André 2026-12-18): cada nó do predios_cidade.glb vira a peça "cid_" + nome
func _carga_cidade() -> void:
	if ResourceLoader.exists(ARQUIVO_CIDADE) and ResourceLoader.load_threaded_get_status(ARQUIVO_CIDADE) == ResourceLoader.THREAD_LOAD_LOADED:
		var cc: PackedScene = ResourceLoader.load_threaded_get(ARQUIVO_CIDADE)
		var rc: Node3D = cc.instantiate()
		add_child(rc)
		m.pintar(rc, false)
		for modelo in rc.get_children():
			var lc: Array = []
			for mi in modelo.find_children("*", "MeshInstance3D", true, false):
				if mi.mesh != null:
					lc.append([mi.mesh, modelo.global_transform.affine_inverse() * mi.global_transform])
			if modelo is MeshInstance3D and modelo.mesh != null:
				lc.append([modelo.mesh, Transform3D.IDENTITY])
			_novas["cid_" + str(modelo.name)] = lc
		rc.queue_free()

func _carga_fogueira() -> void:
	var fog = ResourceLoader.load_threaded_get(FOGUEIRA) if ResourceLoader.load_threaded_get_status(FOGUEIRA) == ResourceLoader.THREAD_LOAD_LOADED else load(FOGUEIRA)
	if fog is PackedScene:
		var r2: Node3D = fog.instantiate()
		add_child(r2)
		m.pintar(r2, false)
		var l2: Array = []
		for mi in r2.find_children("*", "MeshInstance3D", true, false):
			if mi.mesh != null:
				# André 2026-11-23 (foto da base, v2975: "essa coisa meio dentro da terra"): a roda de pedra do
				# stone_fire_pit tem a base 0,18 m abaixo da origem e afundava no chão; sobe igual ao fogão do lote
				# (construcao.gd _modelo_fogao)
				l2.append([mi.mesh, Transform3D(Basis(), Vector3(0, 0.18, 0)) * r2.global_transform.affine_inverse() * mi.global_transform])
		_novas["fogueira"] = l2
		r2.queue_free()

# Mundo por pedaços, parte 10 (2026-12-17): chegar numa cidade travava um quadro inteiro montando o calçamento, as
# trilhas e o meio-fio (PC: Aurora 52 ms, Juncal 39, Rio Claro ~30; no Poco ~5x, 0,2-0,3 s). As casas também (2026-12-23,
# Poco app 5625: 147 ms na cidade do clã da Clareira); o chão da praça e das ruas é montado aos poucos, VILA_QUADRO_US por quadro, e entra na cena pronto, como
# antes. A vila começa a 260 m e o calçamento só aparece a 170 m (VE_CASA): dá tempo de sobra. Atrás da capa da entrada
# continua tudo de uma vez. Uma vila por vez; se a vila sair (herói longe) no meio, a obra para.
const VILA_QUADRO_US := 3000
var quadro_us := VILA_QUADRO_US # o teste põe 0 para a obra pausar em todo ponto (o mesmo número de quadros em toda máquina)
const DestinoPrevio = preload("res://destino_previo.gd")
var _fatiar := false # montando em pedaços (fora da capa da entrada)
var _q0 := 0 # começo do quadro da obra
var _obra := false # uma vila está montando
func _pausa() -> bool:
	return _fatiar and Time.get_ticks_usec() - _q0 > quadro_us
func _proximo_quadro() -> void:
	await get_tree().process_frame
	_q0 = Time.get_ticks_usec()
static func _sumiu(no) -> bool:
	return not is_instance_valid(no) or no.is_queued_for_deletion()

func _montar(V: Dictionary) -> void:
	_obra = true
	_fatiar = not (m.online != null and m.online._cobrindo) and not Engine.has_meta("vilas_tudo_junto")
	_q0 = Time.get_ticks_usec()
	await _montar_obra(V)
	_obra = false
	_fatiar = false
	_sm_liga = false
	_sem_mato_caixa = Rect2()

func _montar_obra(V: Dictionary) -> void:
	var no := Node3D.new()
	no.name = "Vila_" + str(V.id)
	add_child(no)
	montadas[str(V.id)] = no
	var grupos := {} # modelo -> [Transform3D]
	var casa := {}
	var salao_ts: Array = []
	var lampioes: Array = []
	for c in V.get("casas", []):
		if _pausa(): # FPS 2026-12-23 (Poco, app 5625: a cidade do clã na Clareira parou 147 ms num quadro): as casas também em pedaços
			await _proximo_quadro()
			if _sumiu(no):
				return
		var cm := str(c.m)
		if cm == "aurora_portao" and V.get("cidade") is Dictionary:
			cm = "portao_madeira" # André 2026-11-28: a entrada da cidade de madeira rústica (a da base do clã continua)
		elif cm == "forja" and V.get("pedra", false):
			cm = _forja_pedra() # a casinha da forja do clã com a parede de pedra (André 2026-12-01: "só mudar a cor da parede")
		elif cm.begins_with("aurora_") and (V.get("cidade") is Dictionary or V.get("pedra", false)): # a base do clã também (André 2026-12-01: pedra como as cidades)
			cm = _cor_rio(cm) # André 2026-11-29: Pousada, Templo, Paço, torres e fonte na cor do Rio Claro (só na cidade)
		elif cm.begins_with("aurora_"):
			_branco(cm) # (nenhuma vila usa hoje) o branco continua branco mesmo com a cor do Rio na própria malha
		_garantir_predio_app(cm)
		_por(grupos, cm, c)
		casa[cm] = true
		if str(c.m) == "comercio_grande":
			_por(grupos, "comercio_grande_cima", c)
			casa["comercio_grande_cima"] = true
			_por(grupos, "comercio_grande_dentro", c) # sem sombra, some de longe (enfeite)
			salao_ts.append(Transform3D(Basis(Vector3.UP, float(c.ry)), Vector3(float(c.x), float(c.y), float(c.z))))
	if V.get("banca") is Dictionary:
		# a vila inicial rústica (André 2026-12-24) diz o modelo da venda (venda_rustica); as outras, a loja de sempre
		var lj: String = str(V.banca.m) if V.banca.has("m") and malhas.has(str(V.banca.m)) else _loja("banca")
		_por(grupos, lj, V.banca)
		casa[lj] = true
	for e in V.get("enfeites", []):
		if _pausa(): # FPS 2026-12-23 (Poco, app 5625: a cidade do clã na Clareira parou 147 ms num quadro): as casas também em pedaços
			await _proximo_quadro()
			if _sumiu(no):
				return
		if _de_entrar(grupos, casa, e, salao_ts):
			continue
		var em := _loja(str(e.m))
		if em.begins_with("aurora_"):
			_branco(em)
		_garantir_predio_app(em)
		_por(grupos, em, e)
		if em != str(e.m):
			casa[em] = true # a loja do mercador é uma casinha: faz sombra
		if str(e.m) == "lampiao":
			lampioes.append(Transform3D(Basis(Vector3.UP, float(e.ry)), Vector3(float(e.x), float(e.y), float(e.z))))
		if str(e.m) == "carroca_carga":
			_cavalo(no, str(V.id), e)
	var cima: Array = []
	var mms := {} # nome do grupo -> [[MultiMesh, transform local da malha]]
	# André 2026-12-20 ("só uma das casas grandes tá com decoração interna"): o alcance de visão (VE_DENTRO) é medido do meio
	# do MultiMesh inteiro, e com várias casas iguais esse meio cai no vazio entre elas: os móveis de todas sumiam juntos.
	# Os móveis de dentro ganham um MultiMesh por casa (por_casa[nome][j]); o resto continua num só por modelo.
	var por_casa := {}
	for nome in grupos:
		if _pausa(): # FPS 2026-12-23 (Poco, app 5625: a cidade do clã na Clareira parou 147 ms num quadro): as casas também em pedaços
			await _proximo_quadro()
			if _sumiu(no):
				return
		var ts_todas: Array = grupos[nome]
		var separa: bool = nome.begins_with("dentro_")
		var levas: Array = [ts_todas]
		if separa:
			levas = []
			por_casa[nome] = []
			for t in ts_todas:
				levas.append([t])
				por_casa[nome].append([])
		for k in levas.size():
			var ts: Array = levas[k]
			for par in malhas.get(nome, []):
				var mm := MultiMesh.new()
				mm.transform_format = MultiMesh.TRANSFORM_3D
				mm.mesh = par[0]
				mm.instance_count = ts.size()
				for j in ts.size():
					mm.set_instance_transform(j, ts[j] * par[1])
				var g := MultiMeshInstance3D.new()
				g.multimesh = mm
				var grande: bool = casa.has(nome)
				# só as casas fazem sombra (cada sombra é mais um desenho no celular)
				g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if grande else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				g.visibility_range_end = VE_LONGE if nome in MODELOS_LONGE else (VE_CASA if grande else VE_ENFEITE)
				if nome.begins_with("dentro_"): # os móveis de dentro das casas da cidade (até 30 mil triângulos): só de perto (celular)
					g.visibility_range_end = VE_DENTRO
				g.visibility_range_end_margin = 8.0
				g.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
				no.add_child(g)
				if nome == "comercio_grande_cima":
					cima.append(g)
				if separa:
					por_casa[nome][k].append([mm, par[1]])
					continue
				if not mms.has(nome):
					mms[nome] = []
				mms[nome].append([mm, par[1]])
	if not lampioes.is_empty():
		_luz_lampioes(no, lampioes)
	# as peças de fora (capela, poço, fonte da praça, Totem...): a planta 2D esconde a do lugar velho (esconder_planta)
	var soltas: Array = []
	for nome in grupos:
		if por_casa.has(nome): # cada casa com o seu (instância 0 do MultiMesh dela)
			for j in grupos[nome].size():
				soltas.append({"mm": por_casa[nome][j], "j": 0, "t": grupos[nome][j]})
		elif mms.has(nome):
			for j in grupos[nome].size():
				soltas.append({"mm": mms[nome], "j": j, "t": grupos[nome][j]})
	_soltas[no] = soltas
	for t in salao_ts:
		if t is Dictionary: # um prédio de entrar da cidade: o de cima dele é a instância j do grupo t.nome
			for pt in t.portas:
				pt["mm"] = mms.get(pt.nome, [])
			saloes.append({"no": no, "t": t.t, "cima": [], "mm": mms.get(t.nome, []), "j": t.j, "w": t.w, "d": t.d, "alto": t.alto, "c": t.c, "casa": true, "esc": false,
				"piso": t.piso, "portas": t.portas, "porta_l": Vector3(float(t.px), 0.0, float(t.pz)), "xp": t.xp, "mm_t": mms.get(t.nome_t, []), "j_t": t.j_t})
		else:
			saloes.append({"no": no, "t": t, "cima": cima})
	_sm_liga = not _sm_feitas.has(str(V.id))
	_sem_mato_caixa = Rect2()
	# (revisão do mapa 2026-12-08) o capim alto engolia os pés do banco, da mesa e da fogueira: de longe o banco
	# parecia uma tábua solta no mato. Um pouco de chão limpo em volta dos móveis da praça.
	for e in V.get("enfeites", []):
		if _pausa(): # FPS 2026-12-23 (Poco, app 5625: a cidade do clã na Clareira parou 147 ms num quadro): as casas também em pedaços
			await _proximo_quadro()
			if _sumiu(no):
				return
		var rm: float = SEM_MATO_MOVEL.get(str(e.m), 0.0)
		if rm > 0.0:
			_sem_mato(Vector2(float(e.x), float(e.z)), rm)
		# André 2026-12-20 ("tá nascendo mato em cima dos tanques"): nenhum mato debaixo de prédio da cidade do clã. O chão
		# inteiro do modelo (a caixa da malha, girada como a peça: varal, tanques do Pescador, monte de lenha...) fica limpo
		if str(e.m).begins_with("cid_"):
			_sem_mato_predio(e)
	if V.get("cidade") is Dictionary: # a vila inicial rústica (André 2026-12-24): a praça e as ruas de terra batida
		if V.cidade.has("pisado"):
			_sem_mato_pisado(V.cidade)
			await _pisado(no, V.cidade)
		await _calcada(no, V.cidade, V, bool(V.cidade.get("terra", false)))
	elif not V.get("casas", []).is_empty() and not V.get("pedra", false): # a cidade do clã não tem a praça de terra (André 2026-12-20: "essa bola preta... tá estragando a beleza da casa do governador")
		await _praca_terra(no, V)
	if _sumiu(no):
		return # a vila saiu no meio da obra: o que já marcou de chão sem mato fica (repetido não muda nada)
	if _sm_liga:
		_sm_feitas[str(V.id)] = true
	_sm_liga = false
	if m.get("mato") != null and _sem_mato_caixa.has_area(): # o capim que já tinha nascido ali sai
		m.mato.refazer_area(_sem_mato_caixa.position.x, _sem_mato_caixa.position.y, _sem_mato_caixa.end.x, _sem_mato_caixa.end.y)
	_sem_mato_caixa = Rect2()

# prédio da cidade de entrar (Casa do Governador e casas dos moradores, CIDADE.dentro; peça da base, vem nos enfeites):
# térreo + andar de cima + as folhas da porta abertas; false = não é de entrar (ou o glb não tem as partes: desenha
# o prédio inteiro, como antes)
func _de_entrar(grupos: Dictionary, casa: Dictionary, c: Dictionary, salao_ts: Array) -> bool:
	var cm := str(c.m)
	if not cm.begins_with("cid_"):
		return false
	var base := cm
	if base == "cid_armazem":
		_armazem()
	var P = m.get("P")
	var D = P.dados.get("cidade", {}).get("dentro", {}).get(base) if P != null else null
	if not (D is Dictionary) or not malhas.has(base + "_terreo"):
		return false
	_por(grupos, base + "_terreo", c)
	_por(grupos, base + "_cima", c)
	if base == "cid_governador": # a Casa do Governador faz sombra e se vê de longe (os outros prédios da cidade seguem como enfeite)
		casa[base + "_terreo"] = true
		casa[base + "_cima"] = true
	var tg := Transform3D(Basis(Vector3.UP, float(c.ry)), Vector3(float(c.x), float(c.y), float(c.z)))
	# as folhas da porta (André 2026-12-19: "as casas residenciais estão todas sem porta"): fechadas; abrem quando o herói
	# chega perto e fecham quando ele vai embora (_portas)
	var portas: Array = []
	var fs: Array = D.get("folhas", [])
	var pv: Array = D.get("porta", [-0.5, 0.5])
	for i in fs.size():
		var fo := base + "_porta%d" % i
		if not malhas.has(fo):
			continue
		if not grupos.has(fo):
			grupos[fo] = []
		var dob := tg * Transform3D(Basis(), Vector3(float(fs[i][0]), 0.0, float(D.z)))
		grupos[fo].append(dob)
		portas.append({"nome": fo, "j": grupos[fo].size() - 1, "dob": dob, "lado": signf(float(fs[i][1])), "a": 0.0})
	var nome := base + "_cima"
	var me: Array = D.get("meio", [2.0, 2.0])
	var cx: Array = D.get("caixa", [0.0, 0.0]) # as oficinas: a casa não fica no meio do modelo (shared/dados.js CIDADE.dentro caixa)
	salao_ts.append({"t": tg, "nome": nome, "j": grupos[nome].size() - 1, "nome_t": base + "_terreo", "j_t": grupos[base + "_terreo"].size() - 1, "w": float(me[0]), "d": float(me[1]), "alto": float(D.get("corte", 3.0)), "c": Vector3(float(cx[0]), 0.0, float(cx[1])),
		"piso": float(D.get("piso", 0.2)), "portas": portas, "pz": float(D.z), "px": (float(pv[0]) + float(pv[1])) * 0.5, "xp": D.get("parede")})
	return true

# ---------- a Fazenda e o Estábulo da cidade (André 2026-12-19, plano aprovado; shared/vilas.js cid_fazenda/cid_estabulo) ----------
# feitos aqui uma vez, como o Armazém, com as peças que o jogo já tem: a Fazenda é a casinha de madeira da cidade no fundo, a
# cerca de madeira em volta (a porteira aberta na frente), a carroça e os barris; a terra arada dos canteiros segue o chão
# (base_cla.gd _terra_fazenda) e as plantas e o fazendeiro são da cidade viva (cidade_viva.gd). O Estábulo é um telheiro de
# madeira e pedra aberto na frente, com três baias (os cavalos são da cidade viva)
const PREDIOS_APP := ["cid_fazenda", "cid_fazenda_obra", "cid_estabulo", "cid_estabulo_obra"]
func _garantir_predio_app(nome: String) -> void:
	var base := nome
	if malhas.has(nome) or not base in PREDIOS_APP:
		return
	if base.begins_with("cid_fazenda"):
		_fazenda()
	else:
		_estabulo()

# as peças de uma lista [[malha, Transform3D], ...] postas em t, somadas em l
func _somar(l: Array, nome: String, t: Transform3D) -> void:
	for par in malhas.get(nome, []):
		l.append([par[0], t * (par[1] as Transform3D)])

# a cerca de a até b (no espaço do prédio): peças da cerca das vilas (2,06 m de poste a poste), esticadas para caber
const CERCA_COMP := 2.06
func _cerca_lado(l: Array, a: Vector2, b: Vector2) -> void:
	var L := a.distance_to(b)
	if L < 0.3:
		return
	var n := maxi(1, int(round(L / CERCA_COMP)))
	var giro := -atan2(b.y - a.y, b.x - a.x)
	for i in n:
		var c := a.lerp(b, (float(i) + 0.5) / float(n))
		_somar(l, "cerca", Transform3D(Basis(Vector3.UP, giro).scaled(Vector3(L / float(n) / CERCA_COMP, 1.0, 1.0)), Vector3(c.x, 0.0, c.y)))

func _fazenda() -> void:
	if not malhas.has("cid_casa_madeira") or not malhas.has("cerca"):
		return
	var F: Dictionary = m.P.dados.get("cidade", {}).get("fazenda", {}) if m.P != null else {}
	var ca: Array = F.get("casa", [-4.2, -2.3])
	var ce: Array = F.get("cerca", [7, 5])
	var po: Array = F.get("porteira", [2, 4])
	var cw := float(ce[0])
	var cd := float(ce[1])
	var cerca: Array = []
	_cerca_lado(cerca, Vector2(-cw, -cd), Vector2(cw, -cd))
	_cerca_lado(cerca, Vector2(-cw, -cd), Vector2(-cw, cd))
	_cerca_lado(cerca, Vector2(cw, -cd), Vector2(cw, cd))
	_cerca_lado(cerca, Vector2(-cw, cd), Vector2(float(po[0]), cd))
	_cerca_lado(cerca, Vector2(float(po[1]), cd), Vector2(cw, cd))
	var casa_t := Transform3D(Basis(), Vector3(float(ca[0]), 0.0, float(ca[1])))
	var pronta: Array = cerca.duplicate()
	_somar(pronta, "cid_casa_madeira", casa_t)
	_somar(pronta, "carroca_carga", Transform3D(Basis(Vector3.UP, PI / 2.0), Vector3(-1.9, 0.0, 3.8)))
	_somar(pronta, "barril", Transform3D(Basis(), Vector3(-6.45, 0.0, 1.0)))
	_somar(pronta, "barril", Transform3D(Basis(Vector3.UP, 0.7), Vector3(-6.45, 0.0, 1.8)))
	var obra: Array = cerca.duplicate()
	_somar(obra, "cid_casa_madeira_obra", casa_t)
	malhas["cid_fazenda"] = pronta
	malhas["cid_fazenda_obra"] = obra

const ESTABULO := [8.0, 5.0, 2.8, 1.6] # largura, fundo, altura do beiral e quanto a cumeeira sobe (shared/vilas.js cid_estabulo)
func _estabulo() -> void:
	var C = m.get("construcao")
	if C == null or not C.has_method("_caixa"):
		return
	var W: float = ESTABULO[0]
	var D: float = ESTABULO[1]
	var H: float = ESTABULO[2]
	var S: float = ESTABULO[3]
	var pedra: Material = C._mat_pedra()
	var tabua: Material = C._mat_tex("medieval_wood", Color("8a6446"), 1.0)
	var escura: Material = C._mat_tex("medieval_wood", Color("5a3f2b"), 1.0)
	var piso: Material = C._mat_tex("medieval_wood", Color("a07850"), 1.0)
	var palha: Material = C._mat_cor(Color("d8b25c"))
	var palha2: Material = C._mat_cor(Color("b8913f"))
	var telha: Material = _mat_telha()
	var r := Node3D.new()
	add_child(r)
	# o chão: pedra embaixo (desce no terreno) e tábuas; palha nas baias
	_cx(C, r, Vector3(W, 0.5, D), Vector3(0, -0.2, 0), pedra)
	var nt := int(W * 1.4)
	for i in nt:
		_cx(C, r, Vector3(W / nt - 0.012, 0.04, D - 0.2), Vector3(-W / 2.0 + (i + 0.5) * W / nt, 0.07, 0), tabua if i % 2 == 0 else piso)
	var baia := W / 3.0
	for i in 3:
		var cx := -W / 2.0 + (i + 0.5) * baia
		_cx(C, r, Vector3(baia - 0.3, 0.03, 3.0), Vector3(cx, 0.1, -0.85), palha2)
		# o fardo de feno no canto do fundo e o cocho de madeira na parede do fundo
		_cx(C, r, Vector3(0.8, 0.45, 0.5), Vector3(cx - baia / 2.0 + 0.62, 0.32, -D / 2.0 + 0.6), palha, Vector3(0, 0.2, 0))
		_cx(C, r, Vector3(0.82, 0.04, 0.52), Vector3(cx - baia / 2.0 + 0.62, 0.55, -D / 2.0 + 0.6), palha2, Vector3(0, 0.2, 0))
		_cx(C, r, Vector3(1.0, 0.32, 0.4), Vector3(cx + 0.35, 0.5, -D / 2.0 + 0.45), escura)
		_cx(C, r, Vector3(0.9, 0.05, 0.3), Vector3(cx + 0.35, 0.67, -D / 2.0 + 0.45), palha)
	# as paredes: pedra até 0,9 m e tábuas até o beiral, no fundo e nos lados (a frente é aberta)
	_cx(C, r, Vector3(W, 0.9, 0.3), Vector3(0, 0.45, -D / 2.0 + 0.15), pedra)
	_cx(C, r, Vector3(W - 0.2, H - 0.9, 0.16), Vector3(0, 0.9 + (H - 0.9) / 2.0, -D / 2.0 + 0.12), tabua)
	for sx in [-1.0, 1.0]:
		_cx(C, r, Vector3(0.3, 0.9, D), Vector3(sx * (W / 2.0 - 0.15), 0.45, 0), pedra)
		_cx(C, r, Vector3(0.16, H - 0.9, D - 0.2), Vector3(sx * (W / 2.0 - 0.12), 0.9 + (H - 0.9) / 2.0, 0), tabua)
	# as tábuas na vertical (as frestas escuras) por cima das paredes de tábua
	var nf := int(W / 0.5)
	for i in nf + 1:
		_cx(C, r, Vector3(0.05, H - 0.9, 0.04), Vector3(-W / 2.0 + 0.1 + i * (W - 0.2) / nf, 0.9 + (H - 0.9) / 2.0, -D / 2.0 + 0.215), escura)
	# esteios: os cantos e os da frente entre as baias; a viga da frente e a do fundo
	for x in [-W / 2.0 + 0.15, -W / 2.0 + baia, W / 2.0 - baia, W / 2.0 - 0.15]:
		_cx(C, r, Vector3(0.26, H, 0.26), Vector3(x, H / 2.0, D / 2.0 - 0.15), escura)
	for sx in [-1.0, 1.0]:
		_cx(C, r, Vector3(0.26, H, 0.26), Vector3(sx * (W / 2.0 - 0.15), H / 2.0, -D / 2.0 + 0.15), escura)
	_cx(C, r, Vector3(W + 0.2, 0.3, 0.26), Vector3(0, H - 0.15, D / 2.0 - 0.15), escura)
	_cx(C, r, Vector3(W + 0.2, 0.24, 0.26), Vector3(0, H - 0.12, -D / 2.0 + 0.15), escura)
	# as baias: divisórias de tábua (com o esteio e a trave em cima) e a meia-porteira de duas tábuas na frente
	for x in [-W / 2.0 + baia, W / 2.0 - baia]:
		_cx(C, r, Vector3(0.08, 1.45, 3.3), Vector3(x, 0.8, -0.75), tabua)
		_cx(C, r, Vector3(0.14, 0.12, 3.4), Vector3(x, 1.55, -0.75), escura)
	for i in 3:
		var cx := -W / 2.0 + (i + 0.5) * baia
		for y in [0.55, 1.1]:
			_cx(C, r, Vector3(baia - 0.3, 0.14, 0.07), Vector3(cx, y, 0.95), tabua)
		for sx in [-1.0, 1.0]:
			_cx(C, r, Vector3(0.1, 1.25, 0.1), Vector3(cx + sx * (baia / 2.0 - 0.2), 0.68, 0.95), escura)
	# o telhado de duas águas (cumeeira ao longo da frente) com a telha da cidade, beirais para fora, e as empenas de tábua
	var meio := D / 2.0 + 0.5
	var ang := atan2(S, D / 2.0)
	var comp := meio / cos(ang)
	for sz in [-1.0, 1.0]:
		var lt: MeshInstance3D = C._caixa(r, Vector3(W + 0.9, 0.14, comp), Vector3(0, H + S - meio * tan(ang) / 2.0 + 0.08, sz * meio / 2.0), telha, Vector3(sz * ang, 0, 0))
		lt.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_cx(C, r, Vector3(W + 1.0, 0.2, 0.26), Vector3(0, H + S + 0.1, 0), escura)
	for sx in [-1.0, 1.0]:
		var tri := MeshInstance3D.new()
		var pm := PrismMesh.new()
		pm.size = Vector3(D - 0.2, S, 0.16)
		tri.mesh = pm
		tri.material_override = tabua
		tri.position = Vector3(sx * (W / 2.0 - 0.12), H + S / 2.0, 0)
		tri.rotation.y = PI / 2.0
		r.add_child(tri)
	var pronto: Array = _juntar_por_material(r)
	r.queue_free()
	# em obra: o chão, os quatro esteios dos cantos, a pedra do fundo e umas tábuas empilhadas
	var o := Node3D.new()
	add_child(o)
	C._caixa(o, Vector3(W, 0.5, D), Vector3(0, -0.2, 0), pedra)
	for p in [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1)]:
		C._caixa(o, Vector3(0.26, H, 0.26), Vector3(p.x * (W / 2.0 - 0.15), H / 2.0, p.y * (D / 2.0 - 0.15)), escura)
	C._caixa(o, Vector3(W, 0.9, 0.3), Vector3(0, 0.45, -D / 2.0 + 0.15), pedra)
	for k in 4:
		C._caixa(o, Vector3(2.4, 0.1, 0.3), Vector3(1.2, 0.12 + k * 0.1, 0.6 + (k % 2) * 0.05), tabua, Vector3(0, 0.1 * (k % 3), 0))
	var obra: Array = _juntar_por_material(o)
	o.queue_free()
	malhas["cid_estabulo"] = pronto
	malhas["cid_estabulo_obra"] = obra

func _cx(C, r: Node3D, tam: Vector3, pos: Vector3, mat: Material, rot := Vector3.ZERO) -> void:
	C._caixa(r, tam, pos, mat, rot)

# a telha da cidade (a mesma textura dos telhados do predios_cidade.glb) em triplanar: cabe em qualquer caixa
var _telha: Material
func _mat_telha() -> Material:
	if _telha == null:
		var mt := StandardMaterial3D.new()
		mt.albedo_texture = load("res://vilas3d/predios_cidade_T_RoundTiles.jpg")
		mt.albedo_color = Color(0.78, 0.6, 0.52) # a telha mais escura e menos viva: sem o laranja forte de perto
		mt.uv1_triplanar = true
		mt.uv1_world_triplanar = true
		mt.uv1_scale = Vector3.ONE * 0.5
		mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		mt.roughness = 1.0
		_telha = Triplanar.de(mt)
	return _telha

# o Armazém da cidade (André 2026-12-19: "tem até um galpão maneiro que tá na área de móveis... pode usar ele... entrável"): o
# Galpão do Clã do modo construção (construcao.gd _modelo_hall) em 8 x 10 m (shared/vilas.js cid_armazem), feito uma vez e
# juntado por material (poucas peças): o térreo (piso, paredes, empenas) e o de cima (o telhado), como os prédios do glb
const ARMAZEM := [8.0, 10.0, 3.6, 3.2] # largura, fundo, altura das paredes e o vão da frente (CIDADE.dentro.cid_armazem)
func _armazem() -> void:
	if malhas.has("cid_armazem_terreo"):
		return
	var C = m.get("construcao")
	if C == null or not C.has_method("_modelo_hall"):
		return
	var r: Node3D = C._modelo_hall(ARMAZEM[0], ARMAZEM[1], ARMAZEM[2], ARMAZEM[3])
	add_child(r)
	var tel := r.get_node_or_null("telhado_galpao")
	var cima: Array = _juntar_por_material(tel) if tel != null else []
	if tel != null:
		r.remove_child(tel)
		tel.free()
	var terreo: Array = _juntar_por_material(r)
	r.queue_free()
	malhas["cid_armazem_terreo"] = terreo
	malhas["cid_armazem_cima"] = cima
	malhas["cid_armazem"] = terreo + cima

# as malhas de um nó (já na árvore) numa por material: [[malha, Transform3D.IDENTITY], ...] no espaço do nó
func _juntar_por_material(raiz: Node3D) -> Array:
	var st := {}
	var inv := raiz.global_transform.affine_inverse()
	var lista: Array = raiz.find_children("*", "MeshInstance3D", true, false)
	if raiz is MeshInstance3D:
		lista.append(raiz)
	for mi in lista:
		if mi.mesh == null:
			continue
		for i in mi.mesh.get_surface_count():
			var mat: Material = mi.material_override if mi.material_override != null else mi.mesh.surface_get_material(i)
			if not st.has(mat):
				var s := SurfaceTool.new()
				s.begin(Mesh.PRIMITIVE_TRIANGLES)
				st[mat] = s
			st[mat].append_from(mi.mesh, i, inv * mi.global_transform)
	var r: Array = []
	for mat in st:
		var am: ArrayMesh = st[mat].commit()
		if am.get_surface_count() > 0:
			am.surface_set_material(0, mat)
			r.append([am, Transform3D.IDENTITY])
	return r

# herói dentro do salão e câmera no alto: esconde o andar de cima e o telhado (volta ao sair ou com a câmera baixa)
var caixa_dentro: Dictionary = {} # a casa da cidade em que o herói está: {t, c, w, d, y0, y1} (a câmera não sai dela)
const PORTA_PERTO := 2.6 # m da porta em que ela abre
const PORTA_VEL := 3.5 # rad/s
func _telhado_salao() -> void:
	var cam: Camera3D = m.get_viewport().get_camera_3d()
	var h: Vector3 = m.heroi.position
	var achou_casa := false
	for S in saloes:
		if not is_instance_valid(S.no):
			continue
		var t: Transform3D = S.t
		var l: Vector3 = t.affine_inverse() * h - S.get("c", Vector3.ZERO)
		var alto: float = S.get("alto", SALAO_ALTO)
		var dentro: bool = absf(l.x) < float(S.get("w", SALAO_W)) and absf(l.z) < float(S.get("d", SALAO_D)) and l.y > -1.0 and l.y < alto
		var esconde: bool = dentro and cam != null and cam.global_position.y > t.origin.y + alto
		if S.get("casa", false):
			# os prédios da cidade, a Casa do Governador também (André 2026-12-19: "fica mais bonito se manter a estrutura toda"):
			# nada some lá dentro; a câmera não sai da casa nem passa do forro (camera_heroi.gd caixa_dentro: atrás do herói
			# nos prédios grandes, no canto do cômodo com o giro parado nas casas pequenas)
			esconde = false
			if dentro:
				achou_casa = true
				caixa_dentro = {"t": t, "c": S.c, "w": float(S.w), "d": float(S.d), "y0": float(S.piso), "y1": alto - 0.25, "xp": S.get("xp")}
		if S.has("portas"):
			_portas(S, h, dentro)
		if S.has("mm"): # prédio da cidade: só a instância dele some
			if S.esc != esconde:
				S.esc = esconde
				for par in S.mm:
					par[0].set_instance_transform(int(S.j), Transform3D(Basis().scaled(Vector3.ONE * 0.001), t.origin) if esconde else t * par[1])
			continue
		for g in S.cima:
			if g.visible == esconde:
				g.visible = not esconde
	if not achou_casa and not caixa_dentro.is_empty():
		caixa_dentro = {}

# a planta da cidade no modo 2D (André 2026-12-19: "no mapa 2D... era para estar acontecendo em tempo real"): o prédio que vai
# sair ou mudar de lugar some do lugar antigo enquanto a planta não é salva (só a instância dele, como o telhado). pontos:
# Vector2 (x, z) do meio de cada prédio; [] mostra todos de volta. Devolve os pontos que não são prédio de entrar (o
# construcao.gd tapa esses com a caixa de antes)
var _esc_planta: Array = []
var _soltas := {} # nó da vila -> [{mm: [[MultiMesh, local]], j, t}] (as peças que não são de entrar)
var _esc_soltas: Array = []
func esconder_planta(pontos: Array) -> Array:
	for S in _esc_planta:
		_planta_mostra(S, true)
	_esc_planta = []
	for E in _esc_soltas: # a capela, o poço, a praça e o Totem que a planta escondeu voltam
		for par in E.mm:
			par[0].set_instance_transform(int(E.j), (E.t as Transform3D) * par[1])
	_esc_soltas = []
	var sobra: Array = []
	for p in pontos:
		var achou := false
		for S in saloes:
			if not S.has("mm") or not is_instance_valid(S.no):
				continue
			var o: Vector3 = (S.t as Transform3D).origin
			if Vector2(o.x, o.z).distance_to(p) < 1.0:
				_planta_mostra(S, false)
				_esc_planta.append(S)
				achou = true
				break
		# André 2026-12-19 ("exceto a capela, que ela fica duplicada"): as peças que não são de entrar, os móveis e o de dentro
		if true:
			for no in _soltas:
				if not is_instance_valid(no):
					continue
				for E in _soltas[no]:
					var o2: Vector3 = (E.t as Transform3D).origin
					if Vector2(o2.x, o2.z).distance_to(p) < 0.6:
						for par in E.mm:
							par[0].set_instance_transform(int(E.j), Transform3D(Basis().scaled(Vector3.ONE * 0.001), o2))
						_esc_soltas.append(E)
						achou = true
		if not achou:
			sobra.append(p)
	return sobra

func _planta_mostra(S: Dictionary, mostra: bool) -> void:
	if not is_instance_valid(S.no):
		return
	var t: Transform3D = S.t
	var some := Transform3D(Basis().scaled(Vector3.ONE * 0.001), t.origin)
	for par in S.mm:
		par[0].set_instance_transform(int(S.j), t * par[1] if mostra and not S.esc else some)
	for par in S.get("mm_t", []): # o térreo (paredes e chão) também
		par[0].set_instance_transform(int(S.j_t), t * par[1] if mostra else some)
	for pt in S.get("portas", []):
		var tp: Transform3D = pt.dob * Transform3D(Basis(Vector3.UP, -float(pt.lado) * float(pt.a)), Vector3.ZERO)
		for par in pt.mm:
			par[0].set_instance_transform(int(pt.j), tp * par[1] if mostra else some)

# as folhas da porta de um prédio da cidade: abrem para fora com o herói perto da porta (ou lá dentro), fecham quando ele sai
func _portas(S: Dictionary, h: Vector3, dentro: bool) -> void:
	var pts: Array = S.portas
	if pts.is_empty():
		return
	var t: Transform3D = S.t
	var perto: bool = dentro or (t * S.porta_l).distance_to(h) < PORTA_PERTO
	var quer: float = ABRE_PORTA if perto else 0.0
	var dt: float = get_process_delta_time()
	for pt in pts:
		var a: float = pt.a
		if is_equal_approx(a, quer):
			continue
		a = move_toward(a, quer, PORTA_VEL * dt)
		pt.a = a
		var tp: Transform3D = pt.dob * Transform3D(Basis(Vector3.UP, -float(pt.lado) * a), Vector3.ZERO) # para fora: lá dentro a folha tapava a câmera do canto
		for par in pt.mm:
			par[0].set_instance_transform(int(pt.j), tp * par[1])

# o cavalo parado na frente da carroça de carga, com a animação de ficar parado (pausa de longe)
func _cavalo(no: Node3D, vila: String, e: Dictionary) -> void:
	if _cavalo_cena == null:
		_cavalo_cena = load(CAVALO)
		if _cavalo_cena == null:
			return
	var c: Node3D = _cavalo_cena.instantiate()
	var t := Transform3D(Basis(Vector3.UP, float(e.ry)), Vector3(float(e.x), float(e.y), float(e.z)))
	c.transform = t * Transform3D(Basis(Vector3.UP, CAVALO_GIRO).scaled(Vector3.ONE * CAVALO_ESCALA), CAVALO_LOCAL)
	no.add_child(c)
	m.pintar(c, false)
	var anim: AnimationPlayer = c.find_child("AnimationPlayer", true, false)
	if anim != null and anim.has_animation("Armature|Idle"):
		var idle := anim.get_animation("Armature|Idle")
		if idle.loop_mode != Animation.LOOP_LINEAR: # FPS parte 31 (main.modelo): o mesmo recurso em todos os cavalos
			idle.loop_mode = Animation.LOOP_LINEAR
		anim.play("Armature|Idle")
		anim.seek(randf() * anim.current_animation_length, true) # cada cavalo num passo do balanço
		anim.pause() # anda só quando o herói chega perto (_cavalos_perto)
	c.visible = false
	cavalos.append({"no": c, "anim": anim, "vila": vila})

func _cavalos_perto(h: Vector3) -> void:
	for C in cavalos:
		if not is_instance_valid(C.no):
			continue
		var perto: bool = C.no.global_position.distance_to(h) < CAVALO_PERTO
		if C.no.visible != perto:
			C.no.visible = perto
			if C.anim != null:
				if perto:
					C.anim.play()
				else:
					C.anim.pause()

# Aurora com a cara do Rio Claro (André 2026-11-29: "as casas de Aurora no estilo das do Rio Claro"): os prédios grandes
# da cidade (Pousada, Templo, Paço, torres, fonte) continuam com a mesma forma (e o mesmo sólido), mas a pedra branca, o
# reboco branco e a ardósia azul voltam para as texturas do kit, as mesmas das casas do Rio Claro (pedra, reboco e telha
# de barro). Os vidros e cristais que acendem depois da Vesper não mudam. A base do clã segue com os modelos brancos.
const COR_RIO := {"PedraBranca_Aurora": "res://vilas3d/vilas_T_UnevenBrick_BaseColor.jpg",
	"Calcada_Aurora": "res://vilas3d/vilas_T_Brick_BaseColor.jpg",
	"Cantaria_Aurora": "res://vilas3d/vilas_T_RockTrim_BaseColor.jpg",
	"Reboco_Aurora": "res://vilas3d/vilas_T_Plaster_BaseColor.jpg",
	"Ardosia_Aurora": "res://vilas3d/vilas_T_RoundTiles_BaseColor.jpg"}
var _mats_rio := {}
# a forja (telheiro) com o reboco trocado pela pedra das cidades; o telhado e a madeira ficam
func _forja_pedra() -> String:
	if malhas.has("forja_pedra") or not malhas.has("forja"):
		return "forja_pedra" if malhas.has("forja_pedra") else "forja"
	var tex: Texture2D = load("res://vilas3d/vilas_T_UnevenBrick_BaseColor.jpg")
	var l: Array = []
	for par in malhas["forja"]:
		var mesh: Mesh = par[0].duplicate()
		for i in mesh.get_surface_count():
			var mt = mesh.surface_get_material(i)
			if mt is StandardMaterial3D and mt.resource_name == "MI_Plaster":
				var n: StandardMaterial3D = mt.duplicate()
				n.albedo_texture = tex
				n.set_meta("pintado", true)
				mesh.surface_set_material(i, n)
		l.append([mesh, par[1]])
	malhas["forja_pedra"] = l
	return "forja_pedra"
# A cor do Rio vai na própria malha do vilas.glb, sem cópia (Poco do André, 2026-12-08: a primeira chegada em Aurora
# travou 757 ms em vilas_mundo). A cópia (Mesh.duplicate) lia cada superfície de cada peça de volta da placa de vídeo,
# e cada leitura espera o desenho. O branco não aparece em lugar nenhum (cidade e base do clã usam a cor do Rio), mas
# continua possível: _branco faz a cópia com os materiais de antes, e depois de algum branco aparecer numa vila a troca
# volta a ser numa cópia, como antes. O desenho é o mesmo: a mesma malha com os mesmos materiais.
var _brancos := {} # malha que pegou a cor do Rio na própria -> {superfície: material branco de antes}
var _branco_em_uso := {} # modelos aurora_ que já apareceram brancos numa vila
var _sao_rio := {} # os materiais da cor do Rio (não trocam de novo quando a malha é de dois modelos)
func _cor_rio(nome: String) -> String:
	var novo := nome + "_rio"
	if malhas.has(novo) or not malhas.has(nome):
		return novo if malhas.has(novo) else nome
	var copia := not _branco_em_uso.is_empty() # algum branco já está numa vila: troca numa cópia, como antes
	var l: Array = []
	for par in malhas[nome]:
		var mesh: Mesh = par[0].duplicate() if copia else par[0]
		for i in mesh.get_surface_count():
			var mt = mesh.surface_get_material(i)
			if mt is StandardMaterial3D and COR_RIO.has(mt.resource_name) and not _sao_rio.has(mt):
				if not _mats_rio.has(mt):
					var n: StandardMaterial3D = mt.duplicate()
					n.albedo_texture = load(COR_RIO[mt.resource_name])
					n.set_meta("pintado", true)
					_mats_rio[mt] = n
					_sao_rio[n] = true
				if not copia:
					if not _brancos.has(mesh):
						_brancos[mesh] = {}
					_brancos[mesh][i] = mt
				mesh.surface_set_material(i, _mats_rio[mt])
		l.append([mesh, par[1]])
	malhas[novo] = l
	return novo

# modelo aurora_ branco numa vila: o que já pegou a cor do Rio na própria malha sai numa cópia com os materiais de antes
func _branco(nome: String) -> void:
	_branco_em_uso[nome] = true
	if not malhas.has(nome):
		return
	var l: Array = []
	var mudou := false
	for par in malhas[nome]:
		var t = _brancos.get(par[0])
		if t == null:
			l.append(par)
			continue
		var mesh: Mesh = par[0].duplicate()
		for i in t:
			mesh.surface_set_material(i, t[i])
		l.append([mesh, par[1]])
		mudou = true
	if mudou:
		malhas[nome] = l

# Portão de madeira rústica da cidade (André 2026-11-28: "a entrada é um painel branco, nada a ver com o ambiente... tipo
# a entrada de madeira rústica, envelhecida"). No lugar do Portão do Mar de pedra branca, com a mesma planta (shared/
# vilas.js aurora_portao: pilares de 2 x 2 m em x = ±4, vão de 6 m): duas torrinhas de estacas pontudas com toras nos
# cantos, a passarela de tábuas por cima com guarda-corpo e as mãos-francesas. Madeira das casas (medieval_wood) mais
# cinza, escurecida e com musgo no pé. Feito aqui (sem modelo novo para baixar).
func _portao_madeira() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng := RandomNumberGenerator.new()
	rng.seed = 2811
	var cor_em := func(y: float, tom: float) -> Color: # pé escuro e esverdeado (umidade), cada tora num tom
		var base := Color(tom, tom * 0.96, tom * 0.9)
		var pe := clampf(1.0 - y / 1.3, 0.0, 1.0)
		return base.lerp(Color(0.42, 0.48, 0.3), pe * 0.75)
	# tora de a até b (raio r, 7 lados); ponta = cone pontudo em b
	var tora := func(a: Vector3, b: Vector3, r: float, ponta: float) -> void:
		var eixo := (b - a)
		var comp := eixo.length()
		var u := eixo / comp
		var ref := Vector3.UP if absf(u.y) < 0.9 else Vector3.RIGHT
		var x := u.cross(ref).normalized()
		var z := u.cross(x)
		var tom := rng.randf_range(0.78, 1.0)
		var lados := 7
		var torce := rng.randf() * TAU
		for i in lados:
			var a0 := torce + TAU * i / lados
			var a1 := torce + TAU * (i + 1) / lados
			var n0 := x * cos(a0) + z * sin(a0)
			var n1 := x * cos(a1) + z * sin(a1)
			var p0 := a + n0 * r
			var p1 := a + n1 * r
			var q0 := b + n0 * r
			var q1 := b + n1 * r
			var u0 := float(i) / lados * r * TAU / 0.9
			var u1 := float(i + 1) / lados * r * TAU / 0.9
			for v in [[p0, n0, Vector2(u0, 0)], [p1, n1, Vector2(u1, 0)], [q1, n1, Vector2(u1, comp / 1.6)],
					[p0, n0, Vector2(u0, 0)], [q1, n1, Vector2(u1, comp / 1.6)], [q0, n0, Vector2(u0, comp / 1.6)]]:
				st.set_color(cor_em.call(v[0].y, tom))
				st.set_normal(v[1])
				st.set_uv(v[2])
				st.add_vertex(v[0])
			var topo := b + u * ponta
			var nt := (n0 + n1).normalized()
			for v in [[q0, Vector2(u0, 0)], [q1, Vector2(u1, 0)], [topo, Vector2((u0 + u1) / 2.0, ponta / 1.6)]]:
				st.set_color(cor_em.call(v[0].y, tom * 0.92))
				st.set_normal((nt + u * 0.6).normalized() if ponta > 0.01 else u)
				st.set_uv(v[1])
				st.add_vertex(v[0])
	# tábua (caixa) de c com meia medida h
	var tabua := func(c: Vector3, h: Vector3) -> void:
		var tom := rng.randf_range(0.75, 0.95)
		for f in [[Vector3.UP, Vector3.RIGHT, Vector3.BACK], [Vector3.DOWN, Vector3.RIGHT, Vector3.FORWARD], [Vector3.BACK, Vector3.RIGHT, Vector3.UP],
				[Vector3.FORWARD, Vector3.LEFT, Vector3.UP], [Vector3.RIGHT, Vector3.FORWARD, Vector3.UP], [Vector3.LEFT, Vector3.BACK, Vector3.UP]]:
			var nn: Vector3 = f[0]
			var e1: Vector3 = f[1]
			var e2: Vector3 = f[2]
			var o := c + nn * h
			var a1 := e1 * h
			var a2 := e2 * h
			var P := [o - a1 - a2, o + a1 - a2, o + a1 + a2, o - a1 + a2]
			var ua := absf(a1.length()) * 2.0 / 1.6
			var va := absf(a2.length()) * 2.0 / 1.6
			var U := [Vector2(0, 0), Vector2(ua, 0), Vector2(ua, va), Vector2(0, va)]
			for k in [0, 2, 1, 0, 3, 2]:
				st.set_color(cor_em.call(P[k].y, tom))
				st.set_normal(nn)
				st.set_uv(U[k])
				st.add_vertex(P[k])
	for sx in [-4.0, 4.0]:
		# torrinha: toras grossas nos cantos e estacas pontudas fechando os lados
		for cz in [-0.8, 0.8]:
			for cx in [-0.8, 0.8]:
				tora.call(Vector3(sx + cx, -0.6, cz), Vector3(sx + cx, 6.3 + rng.randf_range(-0.15, 0.15), cz), 0.25, 0.45)
		for k in 4:
			var t := -0.48 + 0.32 * k
			var hgt := 5.2 + rng.randf_range(-0.35, 0.2)
			tora.call(Vector3(sx + t, -0.6, 0.86), Vector3(sx + t, hgt, 0.86), 0.16, 0.32)
			tora.call(Vector3(sx + t, -0.6, -0.86), Vector3(sx + t, hgt + rng.randf_range(-0.2, 0.2), -0.86), 0.16, 0.32)
			tora.call(Vector3(sx + 0.86, -0.6, t), Vector3(sx + 0.86, 5.2 + rng.randf_range(-0.35, 0.2), t), 0.16, 0.32)
			tora.call(Vector3(sx - 0.86, -0.6, t), Vector3(sx - 0.86, 5.2 + rng.randf_range(-0.35, 0.2), t), 0.16, 0.32)
		# cintas de tora em volta
		for y in [1.1, 3.7]:
			tora.call(Vector3(sx - 1.15, y, 1.06), Vector3(sx + 1.15, y + 0.04, 1.06), 0.1, 0.0)
			tora.call(Vector3(sx - 1.15, y, -1.06), Vector3(sx + 1.15, y - 0.03, -1.06), 0.1, 0.0)
			tora.call(Vector3(sx + 1.06, y, -1.15), Vector3(sx + 1.06, y + 0.03, 1.15), 0.1, 0.0)
			tora.call(Vector3(sx - 1.06, y, -1.15), Vector3(sx - 1.06, y - 0.04, 1.15), 0.1, 0.0)
		# mãos-francesas (da torrinha até a viga), na frente e atrás
		var s := signf(sx)
		for z in [0.72, -0.72]:
			tora.call(Vector3(sx - s * 0.95, 3.0, z), Vector3(sx - s * 2.6, 4.85, z), 0.12, 0.0)
	# vigas da passarela (de torre a torre) e o assoalho de tábuas
	for z in [0.72, -0.72]:
		tora.call(Vector3(-4.95, 4.95, z), Vector3(4.95, 5.0, z), 0.24, 0.0)
	var x := -3.05
	while x < 3.05:
		var w := rng.randf_range(0.26, 0.34)
		tabua.call(Vector3(x + w / 2.0, 5.27 + rng.randf_range(-0.02, 0.02), 0.0), Vector3(w / 2.0 - 0.01, 0.04, 0.98 + rng.randf_range(-0.06, 0.06)))
		x += w
	# guarda-corpo: estacas curtas pontudas e o corrimão
	for z in [0.9, -0.9]:
		var xx := -2.9
		while xx <= 2.95:
			tora.call(Vector3(xx, 5.25, z), Vector3(xx, 6.05 + rng.randf_range(-0.08, 0.08), z), 0.08, 0.16)
			xx += 0.48
		tora.call(Vector3(-3.1, 5.8, z), Vector3(3.1, 5.82, z), 0.07, 0.0)
	var mesh := st.commit()
	var mt := StandardMaterial3D.new()
	mt.albedo_texture = load("res://construcao3d/medieval_wood_diff_1k.jpg")
	mt.albedo_color = Color(1.45, 1.32, 1.18) # madeira velha, clara e acinzentada (a foto da madeira é escura)
	mt.vertex_color_use_as_albedo = true
	mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	mt.roughness = 1.0
	mt.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh.surface_set_material(0, mt)
	return mesh

# Praça e ruas das cidades (Aurora e Rio Claro): disco e faixas que seguem as estradas, um pouco acima do chão (o mesmo
# CALCADA de shared/vilas.js: o servidor tem o piso de andar na mesma altura). André 2026-11-28 ("chão liso de branco
# não combinou com a grama... muito artificial"): pedra velha com musgo, a beirada vira terra com a borda torta
# (calcada_musgo.gdshader) e trilhas de terra ligam a porta de cada casa à rua ou à praça (_trilhas).
# Praça de terra batida das mini vilas (revisão do mapa, André 2026-12-08: "vilas, caminhos... parece gambiarra"): antes
# o totem, as casas e a banca ficavam soltos no meio da grama, sem chão de vila nenhum. Agora a praça em volta do totem é
# de terra pisada (a mesma da trilha das cidades, sumindo macia na grama), cada porta ganha a trilha até ela e uma trilha
# liga a praça à estrada mais perto. Só o desenho do chão (nada sólido, nada no servidor), uma malha por vila.
func _praca_terra(no: Node3D, V: Dictionary) -> void:
	var pc := Vector2(float(V.x), float(V.z))
	# a praça vai até perto da casa mais perto (sem entrar nela), entre 4,5 e 9 m
	var r := 9.0
	for c in V.get("casas", []):
		var mm: Dictionary = {"w": 4.0, "d": 4.0}
		var pp = PORTAS.get(str(c.m))
		if pp != null:
			mm = {"w": 4.0, "d": float(pp[1]) * 2.0}
		var raio_casa := maxf(float(mm.w), float(mm.d)) * 0.5
		r = minf(r, pc.distance_to(Vector2(float(c.x), float(c.z))) - raio_casa - 1.2)
	r = clampf(r, 4.5, 9.0)
	var C := {"praca": {"x": pc.x, "z": pc.y, "y": -1000.0, "r": r}, "ruas": [], "largura": 2.4, "sobe": 0.03, "sobePraca": 0.03}
	# a trilha até a estrada mais perto (até 45 m da beira da praça)
	var T = m.terreno
	if T != null and T.mundo_g.has("estradas"):
		var melhor := 45.0 + r
		var alvo := Vector2.ZERO
		for E in T.mundo_g.estradas:
			for q in E.get("curva", []):
				var d := pc.distance_to(Vector2(float(q[0]), float(q[1])))
				if d < melhor:
					melhor = d
					alvo = Vector2(float(q[0]), float(q[1]))
		if melhor > r + 1.5 and melhor < 45.0 + r:
			var ida := (alvo - pc).normalized()
			var ini := pc + ida * (r - 0.5)
			var lado := Vector2(-ida.y, ida.x) * sin(pc.x * 0.3 + pc.y * 0.17) * minf(3.0, melhor * 0.12)
			var meio := ini.lerp(alvo, 0.5) + lado
			var L: Array = []
			for i in 9:
				var t := float(i) / 8.0
				var p := ini.lerp(meio, t).lerp(meio.lerp(alvo, t), t)
				L.append([p.x, p.y, -1000.0])
			C.ruas = [L]
	_sem_mato(pc, r - 0.2)
	for L in C.ruas:
		for q in L:
			_sem_mato(Vector2(float(q[0]), float(q[1])), 1.6)
	await _calcada(no, C, V, true)

# o capim em pé não nasce no chão pisado nem nas trilhas da vila inicial (senão tapava a terra de verde); a beirada entra e
# sai, sem linha reta, e de lá para fora o capim volta ao normal
func _sem_mato_pisado(C: Dictionary) -> void:
	var c := Vector2(float(C.praca.x), float(C.praca.z))
	var R := float(C.pisado)
	_sem_mato(c, R * 0.66)
	for i in 18:
		var a := TAU * i / 18.0
		_sem_mato(c + Vector2(sin(a), cos(a)) * (R * 0.62), R * (0.13 + 0.09 * sin(a * 5.0 + 1.3)))
	for L in C.ruas:
		for k in range(1, L.size()):
			var p := Vector2(float(L[k - 1][0]), float(L[k - 1][1]))
			var q := Vector2(float(L[k][0]), float(L[k][1]))
			var n := maxi(1, int(ceil(p.distance_to(q) / 2.0)))
			for t in n + 1:
				_sem_mato(p.lerp(q, float(t) / n), float(C.largura) * 0.5 - 0.1)

const SM_CEL := 8.0
const SEM_MATO_MOVEL := {"banco": 1.3, "mesa": 1.9, "fogueira": 1.4, "bigorna_enfeite": 1.0}
func _sem_mato(c: Vector2, r: float) -> void:
	if not _sm_liga:
		return
	for j in range(floori((c.y - r) / SM_CEL), floori((c.y + r) / SM_CEL) + 1):
		for i in range(floori((c.x - r) / SM_CEL), floori((c.x + r) / SM_CEL) + 1):
			var k := Vector2i(i, j)
			if not _sm_grade.has(k):
				_sm_grade[k] = []
			_sm_grade[k].append([c, r * r])
	var cx := Rect2(c - Vector2(r, r), Vector2(r, r) * 2.0)
	_sem_mato_caixa = cx if not _sem_mato_caixa.has_area() else _sem_mato_caixa.merge(cx)

# a caixa do modelo do prédio (todas as malhas dele), girada e posta como a peça, vira um retângulo sem mato (com folga)
const SEM_MATO_PREDIO_FOLGA := 0.25
func _sem_mato_predio(e: Dictionary) -> void:
	if not _sm_liga:
		return
	var l: Array = malhas.get(str(e.m), [])
	if l.is_empty():
		return
	var cx := INF
	var cz := INF
	var dx := -INF
	var dz := -INF
	var esc := float(e.get("esc", 1.0))
	var t := Transform3D(Basis(Vector3.UP, float(e.get("ry", 0.0))).scaled(Vector3(esc, esc, esc)), Vector3(float(e.x), 0.0, float(e.z)))
	for par in l:
		var b: AABB = par[1] * (par[0] as Mesh).get_aabb()
		for i in 8:
			var q: Vector3 = t * b.get_endpoint(i)
			cx = minf(cx, q.x)
			cz = minf(cz, q.z)
			dx = maxf(dx, q.x)
			dz = maxf(dz, q.z)
	var r := Rect2(cx, cz, dx - cx, dz - cz).grow(SEM_MATO_PREDIO_FOLGA)
	for j in range(floori(r.position.y / SM_CEL), floori(r.end.y / SM_CEL) + 1):
		for i in range(floori(r.position.x / SM_CEL), floori(r.end.x / SM_CEL) + 1):
			var k := Vector2i(i, j)
			if not _sm_grade.has(k):
				_sm_grade[k] = []
			_sm_grade[k].append(r)
	_sem_mato_caixa = r if not _sem_mato_caixa.has_area() else _sem_mato_caixa.merge(r)

# (x, z) no chão de terra de uma vila (praça de terra, trilha até a porta) ou debaixo de um prédio da cidade: mato.gd
# não põe capim ali
func sem_mato(x: float, z: float) -> bool:
	var l = _sm_grade.get(Vector2i(floori(x / SM_CEL), floori(z / SM_CEL)))
	if l == null:
		return false
	for a in l:
		if a is Rect2:
			if (a as Rect2).has_point(Vector2(x, z)):
				return true
			continue
		var c: Vector2 = a[0]
		var dx := x - c.x
		var dz := z - c.y
		if dx * dx + dz * dz < float(a[1]):
			return true
	return false

func _calcada(no: Node3D, C: Dictionary, V: Dictionary, terra := false) -> void:
	_montar_grade_pav(C)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var pt := func(p: Vector3) -> void:
		st.set_normal(Vector3.UP)
		st.set_uv(Vector2(p.x * 0.5, p.z * 0.5))
		st.add_vertex(p)
	var ptb := func(p: Vector3, b: float) -> void:
		st.set_uv2(Vector2(b, 0.0))
		pt.call(p)
	# cada ponto fica um pouco acima do chão desenhado ali (André 2026-11-17: nas beiradas a grama passava por cima da
	# calçada, porque a altura era só a do meio da rua e o terreno sobe para os lados). Calçada em grade de ~2 m.
	var assenta := func(p: Vector3, sobe: float) -> Vector3:
		return _assenta(p, sobe)
	var P: Dictionary = C.praca
	var sp := float(C.sobePraca)
	var c := Vector3(float(P.x), float(P.y) + sp, float(P.z))
	var r := float(P.r)
	var n := 40
	var aneis := maxi(1, int(ceil(r / 2.0)))
	var anel := func(j: int, i: int) -> Vector3:
		var a := TAU * i / n
		return assenta.call(c + Vector3(sin(a), 0, cos(a)) * (r * j / aneis), sp)
	# distância até a beirada contando também as ruas que saem da praça (André 2026-11-30: sem faixa de terra
	# atravessando a boca da rua; _beira_pav)
	var bj := func(j: int, i: int) -> float:
		var a := TAU * i / n
		var q := Vector2(float(P.x), float(P.z)) + Vector2(sin(a), cos(a)) * (r * j / aneis)
		return maxf(r - r * float(j) / aneis, _beira_pav(C, q, -1))
	var meio: Vector3 = assenta.call(c, sp)
	# cada ponto da grade da praça uma vez só (eram 4 a 6 contas iguais por ponto): g[j][i] = [ponto, beirada]
	var g: Array = [null]
	for j in range(1, aneis + 1):
		if _pausa():
			await _proximo_quadro()
			if _sumiu(no):
				return
		var fila: Array = []
		for i in n + 1:
			fila.append([anel.call(j, i), bj.call(j, i)])
		g.append(fila)
	for i in n:
		ptb.call(meio, r); ptb.call(g[1][i + 1][0], g[1][i + 1][1]); ptb.call(g[1][i][0], g[1][i][1])
		for j in range(1, aneis):
			var a0: Array = g[j][i]
			var a1: Array = g[j][i + 1]
			var b1: Array = g[j + 1][i + 1]
			var b0: Array = g[j + 1][i]
			ptb.call(a0[0], a0[1]); ptb.call(a1[0], a1[1]); ptb.call(b1[0], b1[1])
			ptb.call(a0[0], a0[1]); ptb.call(b1[0], b1[1]); ptb.call(b0[0], b0[1])
	var meia := float(C.largura) / 2.0
	var sr := float(C.sobe)
	var faixas := maxi(2, int(ceil(meia * 2.0 / 1.5)))
	if faixas % 2 == 1:
		faixas += 1 # um ponto no meio da rua (a beirada vai de 0 a meia e volta)
	var pc := Vector2(float(P.x), float(P.z))
	for ri in C.ruas.size():
		if _pausa():
			await _proximo_quadro()
			if _sumiu(no):
				return
		var L: Array = C.ruas[ri]
		var k: int = L.size()
		var lin: Array = [] # lin[i][f]: [ponto, distância até a beirada], da esquerda para a direita
		# as pontas soltas (fora da praça) também acabam em terra, não num corte reto
		var ini_solta: bool = Vector2(float(L[0][0]), float(L[0][1])).distance_to(pc) > r + 1.0
		var fim_solta: bool = Vector2(float(L[k - 1][0]), float(L[k - 1][1])).distance_to(pc) > r + 1.0
		# a ponta que chega na praça entra 1 m nela (André 2026-11-30: sobrava um fiapo de grama entre a rua e a praça)
		var entra := func(ponta: Array, vizinho: Array) -> Array:
			var dd := Vector2(float(ponta[0]) - float(vizinho[0]), float(ponta[1]) - float(vizinho[1])).normalized()
			return [float(ponta[0]) + dd.x, float(ponta[1]) + dd.y, float(ponta[2])]
		if k > 1 and not ini_solta:
			L = [entra.call(L[0], L[1])] + L
		if k > 1 and not fim_solta:
			L = L + [entra.call(L[L.size() - 1], L[L.size() - 2])]
		k = L.size()
		var acum: Array = [0.0]
		for i in range(1, k):
			acum.append(float(acum[i - 1]) + Vector2(float(L[i][0]) - float(L[i - 1][0]), float(L[i][1]) - float(L[i - 1][1])).length())
		var total: float = acum[k - 1]
		for i in k:
			var a: Array = L[maxi(i - 1, 0)]
			var b: Array = L[mini(i + 1, k - 1)]
			var t := Vector2(float(b[0]) - float(a[0]), float(b[1]) - float(a[1])).normalized() # direção da rua (dx, dz); cada ponto é [x, z, y]
			var q := Vector3(float(L[i][0]), float(L[i][2]) + sr, float(L[i][1]))
			var lado := Vector3(t.y, 0, -t.x)
			var ponta := 99.0
			if ini_solta:
				ponta = minf(ponta, float(acum[i]) + 0.4)
			if fim_solta:
				ponta = minf(ponta, total - float(acum[i]) + 0.4)
			var fila: Array = []
			for f in faixas + 1:
				var off := -meia + 2.0 * meia * f / faixas
				var v: Vector3 = assenta.call(q + lado * off, sr)
				fila.append([v, maxf(minf(meia - absf(off), ponta), _beira_pav(C, Vector2(v.x, v.z), ri))])
			lin.append(fila)
		for i in k - 1:
			for f in faixas:
				var A: Array = lin[i][f]
				var B: Array = lin[i][f + 1]
				var Cc: Array = lin[i + 1][f + 1]
				var D: Array = lin[i + 1][f]
				ptb.call(A[0], A[1]); ptb.call(B[0], B[1]); ptb.call(Cc[0], Cc[1])
				ptb.call(A[0], A[1]); ptb.call(Cc[0], Cc[1]); ptb.call(D[0], D[1])
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = _mat_calcada(terra) if not C.has("pisado") else _mat_terra_clara()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.visibility_range_end = VE_CASA
	no.add_child(mi)
	var bocas: Array = await _trilhas(no, C, V)
	if _sumiu(no):
		return
	if not terra: # praça de terra (mini vila) não tem meio-fio de pedra
		await _meio_fio(no, C, bocas)

# distância (m) de p até a beirada do calçamento (positiva dentro), olhando a praça e as ruas menos a de índice `sem`
# (-1 = a praça). Junta as peças: onde uma rua entra na praça ou noutra rua, a beirada de uma não vira terra no meio da outra.
func _beira_pav(C: Dictionary, p: Vector2, sem: int) -> float:
	var melhor := -99.0
	if sem != -1:
		melhor = float(C.praca.r) - p.distance_to(Vector2(float(C.praca.x), float(C.praca.z)))
	var meia := float(C.largura) / 2.0
	if is_same(C, _grade_pav_C):
		# só os trechos que passam a menos de meia largura (+ folga) da célula do ponto: os outros dão beirada
		# negativa, e quem chama só usa a beirada positiva (maxf com um número >= 0 no calçamento, > 0,15 no meio-fio)
		for e in _grade_pav.get(Vector2i(floori(p.x / GRADE_PAV), floori(p.y / GRADE_PAV)), []):
			if e[0] == sem:
				continue
			var a: Vector2 = e[1]
			var b: Vector2 = e[2]
			var ab := b - a
			var t := (p - a).dot(ab) / maxf(ab.length_squared(), 0.0001)
			var alem := maxf(-t, t - 1.0) * ab.length()
			if alem > 1.2:
				continue
			melhor = maxf(melhor, meia - p.distance_to(a + ab * clampf(t, 0.0, 1.0)))
		return melhor
	for ri in C.ruas.size():
		if ri == sem:
			continue
		var L: Array = C.ruas[ri]
		for i in L.size() - 1:
			var a := Vector2(float(L[i][0]), float(L[i][1]))
			var b := Vector2(float(L[i + 1][0]), float(L[i + 1][1]))
			var ab := b - a
			var t := (p - a).dot(ab) / maxf(ab.length_squared(), 0.0001)
			# a rua acaba ali: só 1,2 m além da ponta ainda conta (o vão entre a rua e a praça), sem arredondar a ponta
			var alem := maxf(-t, t - 1.0) * ab.length()
			if alem > 1.2:
				continue
			melhor = maxf(melhor, meia - p.distance_to(a + ab * clampf(t, 0.0, 1.0)))
	return melhor

# Poco do André, 2026-12-08: chegar em Aurora travava 523-757 ms (vilas_mundo). No PC o calçamento de Aurora levava
# 370-540 ms, 70% em _beira_pav, que olhava os 164 trechos das 9 ruas para cada ponto (3.631 pontos). A grade guarda,
# para cada célula de 8 m, os trechos que passam a menos de meia largura dela: a conta de cada trecho é a mesma, e o
# calçamento sai igual (com os pontos feitos uma vez só, 64-112 ms).
const GRADE_PAV := 8.0
var _grade_pav := {} # Vector2i -> [[rua, a, b]]
var _grade_pav_C = null # o calçamento (C) da grade
func _montar_grade_pav(C: Dictionary) -> void:
	_grade_pav = {}
	_grade_pav_C = C
	var alcance := float(C.largura) / 2.0 + 0.05 # meia largura e uma folga contra o arredondamento
	for ri in C.ruas.size():
		var L: Array = C.ruas[ri]
		for i in L.size() - 1:
			var a := Vector2(float(L[i][0]), float(L[i][1]))
			var b := Vector2(float(L[i + 1][0]), float(L[i + 1][1]))
			for gz in range(floori((minf(a.y, b.y) - alcance) / GRADE_PAV), floori((maxf(a.y, b.y) + alcance) / GRADE_PAV) + 1):
				for gx in range(floori((minf(a.x, b.x) - alcance) / GRADE_PAV), floori((maxf(a.x, b.x) + alcance) / GRADE_PAV) + 1):
					var k := Vector2i(gx, gz)
					if not _grade_pav.has(k):
						_grade_pav[k] = []
					_grade_pav[k].append([ri, a, b])

# Meio-fio (André 2026-11-30: "não sei se é o que tá faltando um meio fio... tá muito feio"): uma fileira de pedras
# irregulares, meio enterradas, na costura entre o calçamento e a terra da beirada (calcada_musgo.gdshader meio_fio),
# na praça e nos dois lados de cada rua. Some onde a beirada passa por dentro de outra peça (boca da rua na praça).
# Leveza: uma pedra de 20 triângulos em MultiMesh, um pedaço por quadrado de 32 m (some longe, sem sombra).
const MEIO_FIO := 0.55
const MEIO_FIO_LONGE := 60.0
var _malha_pedra: ArrayMesh = null
func _meio_fio(no: Node3D, C: Dictionary, bocas: Array) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = int(absf(float(C.praca.x)) * 31.0 + absf(float(C.praca.z)))
	var pedacos := {} # Vector2i -> [[Transform3D, Color]]
	var por := func(p: Vector3, dir: Vector2) -> void:
		var ang := atan2(dir.x, dir.y) + rng.randf_range(-0.25, 0.25)
		var b := Basis(Vector3.UP, ang)
		b = b.rotated(b.x, rng.randf_range(-0.12, 0.12))
		var esc := Vector3(rng.randf_range(0.16, 0.22), rng.randf_range(0.09, 0.15), rng.randf_range(0.2, 0.3))
		b = b * Basis.from_scale(esc)
		var o := p + Vector3(0, -0.025, 0)
		var tom := rng.randf_range(0.82, 1.08)
		var musgo := rng.randf() * rng.randf() * 0.45
		var cor := Color(tom, tom * 0.97, tom * 0.9).lerp(Color(0.45, 0.52, 0.3) * tom, musgo)
		var kq := Vector2i(floori(p.x / 32.0), floori(p.z / 32.0))
		if not pedacos.has(kq):
			pedacos[kq] = []
		pedacos[kq].append([Transform3D(b, o), cor])
	var fora := MEIO_FIO - 0.08 # o meio da pedra: um pouco para dentro da costura
	var sr := float(C.sobe)
	var sp := float(C.sobePraca)
	# praça
	var P: Dictionary = C.praca
	var r := float(P.r) - fora
	var nn := int(TAU * r / 0.42)
	for i in nn:
		var a := TAU * (i + rng.randf_range(-0.2, 0.2)) / nn
		var q := Vector2(float(P.x), float(P.z)) + Vector2(sin(a), cos(a)) * (r + rng.randf_range(-0.05, 0.05))
		if _beira_pav(C, q, -1) > 0.15 or _na_boca(q, bocas):
			continue
		por.call(_assenta(Vector3(q.x, float(P.y) + sp, q.y), sp), Vector2(cos(a), -sin(a)))
	# ruas
	var meia := float(C.largura) / 2.0
	for ri in C.ruas.size():
		if _pausa():
			await _proximo_quadro()
			if _sumiu(no):
				return
		var L: Array = C.ruas[ri]
		for i in L.size() - 1:
			var a := Vector2(float(L[i][0]), float(L[i][1]))
			var b := Vector2(float(L[i + 1][0]), float(L[i + 1][1]))
			var comp := a.distance_to(b)
			if comp < 0.01:
				continue
			var t := (b - a) / comp
			var lado := Vector2(t.y, -t.x)
			var s := rng.randf_range(0.0, 0.3)
			while s < comp:
				var y := lerpf(float(L[i][2]), float(L[i + 1][2]), s / comp) + sr
				for sg: float in [-1.0, 1.0]:
					var q := a + t * s + lado * sg * (meia - fora + rng.randf_range(-0.05, 0.05))
					if _beira_pav(C, q, ri) > 0.15 or _na_boca(q, bocas):
						continue
					por.call(_assenta(Vector3(q.x, y, q.y), sr), t)
				s += rng.randf_range(0.36, 0.46)
	if _malha_pedra == null:
		_malha_pedra = _pedra_meio_fio()
	for kq in pedacos:
		var lista: Array = pedacos[kq]
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.mesh = _malha_pedra
		mm.instance_count = lista.size()
		for j in lista.size():
			mm.set_instance_transform(j, lista[j][0])
			mm.set_instance_color(j, lista[j][1])
		var mmi := MultiMeshInstance3D.new()
		mmi.multimesh = mm
		mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mmi.visibility_range_end = MEIO_FIO_LONGE
		no.add_child(mmi)

func _na_boca(q: Vector2, bocas: Array) -> bool:
	for b in bocas:
		if q.distance_squared_to(b) < 1.3 * 1.3:
			return true
	return false

# a pedra do meio-fio: um seixo achatado de 1 x 1 x 1 (a escala vem de cada pedra), base enterrada, topo arredondado
func _pedra_meio_fio() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var lados := 7
	var aneis := [[-0.6, 0.95], [0.25, 1.0], [0.75, 0.7]] # [altura, raio]
	var anel := func(j: int, i: int) -> Vector3:
		var a := TAU * i / lados
		var h: float = aneis[j][0]
		var rr: float = aneis[j][1] * (1.0 + 0.12 * sin(i * 2.3 + j))
		return Vector3(sin(a) * rr, h, cos(a) * rr)
	var topo := Vector3(0, 1.0, 0)
	var add := func(v: Vector3, uv: Vector2) -> void:
		st.set_uv(uv)
		st.add_vertex(v)
	for i in lados:
		for j in aneis.size() - 1:
			var a0: Vector3 = anel.call(j, i)
			var a1: Vector3 = anel.call(j, i + 1)
			var b0: Vector3 = anel.call(j + 1, i)
			var b1: Vector3 = anel.call(j + 1, i + 1)
			var u0 := float(i) / lados
			var u1 := float(i + 1) / lados
			add.call(a0, Vector2(u0, a0.y)); add.call(b1, Vector2(u1, b1.y)); add.call(a1, Vector2(u1, a1.y))
			add.call(a0, Vector2(u0, a0.y)); add.call(b0, Vector2(u0, b0.y)); add.call(b1, Vector2(u1, b1.y))
		var c0: Vector3 = anel.call(aneis.size() - 1, i)
		var c1: Vector3 = anel.call(aneis.size() - 1, i + 1)
		add.call(c0, Vector2(c0.x * 0.5 + 0.5, c0.z * 0.5 + 0.5)); add.call(topo, Vector2(0.5, 0.5)); add.call(c1, Vector2(c1.x * 0.5 + 0.5, c1.z * 0.5 + 0.5))
	st.generate_normals()
	var mesh := st.commit()
	var mt := StandardMaterial3D.new()
	mt.albedo_texture = load("res://cenario3d/rocha1_Rocks_Diffuse.jpg")
	mt.albedo_color = Color(1.45, 1.42, 1.34) # a foto da rocha é escura: pedra cinza clara, gasta
	mt.vertex_color_use_as_albedo = true
	mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	mt.roughness = 1.0
	mt.uv1_scale = Vector3(0.6, 0.6, 1.0)
	mesh.surface_set_material(0, mt)
	return mesh

# um ponto um pouco acima do chão desenhado ali e da volta (1 m): o chão é desenhado em triângulos maiores que a grade
func _assenta(p: Vector3, sobe: float) -> Vector3:
	var T = m.terreno
	if T != null:
		var h: float = T.altura_montanha(p.x, p.z)
		for d in [Vector2(1, 0), Vector2(-1, 0), Vector2(0, 1), Vector2(0, -1)]:
			h = maxf(h, T.altura_montanha(p.x + d.x, p.z + d.y))
		p.y = maxf(p.y, h + sobe + 0.05)
	return p

# a terra das trilhas da vila inicial um pouquinho mais clara (André 2026-12-24: "clarear um pouquinho de nada essa
# trilha"; a pintada de sempre, só 10% mais clara)
var _mat_clara: ShaderMaterial
func _mat_terra_clara() -> ShaderMaterial:
	if _mat_clara == null:
		_mat_clara = _mat_calcada(true).duplicate()
		_mat_clara.set_shader_parameter("clareia", 1.1)
	return _mat_clara

# O chão pisado da vila inicial (André 2026-12-24: "em volta da cinta onde tem as casas, a textura da grama não ser tão
# verde... quase terra mesmo... terra misturada com grama"): um disco de raio C.pisado em volta da praça, por baixo das
# trilhas, com terra batida e grama gasta em manchas, que some aos poucos na grama de fora (shader chao_pisado). Só o
# desenho do chão.
var _mat_pisado: ShaderMaterial
func _pisado(no: Node3D, C: Dictionary) -> void:
	var P: Dictionary = C.praca
	var c := Vector2(float(P.x), float(P.z))
	var R := float(C.pisado)
	var n := 48
	var aneis := int(ceil(R / 2.0))
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var g: Array = []
	for j in aneis + 1:
		if _pausa():
			await _proximo_quadro()
			if _sumiu(no):
				return
		var fila: Array = []
		for i in n + 1:
			var a := TAU * i / n
			var q := c + Vector2(sin(a), cos(a)) * (R * j / aneis)
			fila.append(_assenta(Vector3(q.x, -1000.0, q.y), 0.02))
		g.append(fila)
	var pt := func(p: Vector3, j: int) -> void:
		st.set_normal(Vector3.UP)
		st.set_uv(Vector2(p.x, p.z))
		st.set_uv2(Vector2(float(j) / aneis, 0.0))
		st.add_vertex(p)
	for j in aneis:
		for i in n:
			pt.call(g[j][i], j); pt.call(g[j][i + 1], j); pt.call(g[j + 1][i + 1], j + 1)
			pt.call(g[j][i], j); pt.call(g[j + 1][i + 1], j + 1); pt.call(g[j + 1][i], j + 1)
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = _mat_chao_pisado()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.visibility_range_end = VE_CASA
	no.add_child(mi)

func _mat_chao_pisado() -> ShaderMaterial:
	if _mat_pisado == null:
		_mat_pisado = ShaderMaterial.new()
		_mat_pisado.shader = load("res://chao_pisado.gdshader")
		_mat_pisado.set_shader_parameter("terra_tex", load("res://modelos/stony_dirt_path.jpg"))
		_mat_pisado.render_priority = -1 # as trilhas e a praça por cima
	return _mat_pisado

# FPS (Poco do André 24/12, app 5892: a primeira chegada na vila inicial rústica ficou ~8 s em 5 FPS, com a placa
# montando 9 a 22 pipelines por segundo e quadros de 200-590 ms): cada material novo das vilas (as casas de palha, a
# venda de toldo, o chão pisado) era montado na placa na primeira vez que aparecia na tela. aquecer.gd pede o modelo das
# vilas já na entrada (pedir_carga) e mostra, atrás da capa, uma peça de cada malha das vilas do jeito que a vila desenha
# (MultiMesh com sombra e o sumir de longe) e os chãos de shader próprio com os mesmos dados de ponto; a placa monta os
# pipelines ali e a primeira vila de verdade sai sem travar. Nada disso entra no jogo: aquecer.gd solta tudo no fim.
func pedir_carga() -> void:
	if _pedido:
		return
	_pedido = true
	ResourceLoader.load_threaded_request(ARQUIVO)
	if ResourceLoader.exists(ARQUIVO_CIDADE):
		ResourceLoader.load_threaded_request(ARQUIVO_CIDADE)
	ResourceLoader.load_threaded_request(FOGUEIRA)

# true quando o modelo das vilas está pronto (anda uma etapa por quadro, como na primeira vila)
func pronto() -> bool:
	return _carregado()

func pecas_aquecer() -> Array:
	var l: Array = []
	var vistos := {} # material e formato de cada pedaço já mostrado
	var nomes: Array = malhas.keys()
	nomes.sort()
	for nome in nomes:
		for par in malhas[nome]:
			var mesh: Mesh = par[0]
			if mesh == null:
				continue
			var novo := false
			for i in mesh.get_surface_count():
				var mt: Material = mesh.surface_get_material(i)
				var k := "%d|%d" % [mt.get_instance_id() if mt else 0, mesh.surface_get_format(i)]
				if not vistos.has(k):
					vistos[k] = true
					novo = true
			if not novo:
				continue
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = mesh
			mm.instance_count = 1
			mm.set_instance_transform(0, Transform3D.IDENTITY)
			var g := MultiMeshInstance3D.new()
			g.multimesh = mm
			g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			g.visibility_range_end = VE_CASA
			g.visibility_range_end_margin = 8.0
			g.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
			l.append(g)
	# os chãos das vilas, com os dados de ponto de cada um: pisado e calçada (normal, UV e UV2), trilhas (normal e UV2)
	for par in [[_mat_chao_pisado(), true], [_mat_calcada(false), true], [_mat_calcada(true), false]]:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for v in [Vector3(-1, 0, -1), Vector3(1, 0, 1), Vector3(1, 0, -1)]:
			st.set_normal(Vector3.UP)
			if par[1]:
				st.set_uv(Vector2(v.x, v.z))
			st.set_uv2(Vector2(0.5, 0.0))
			st.add_vertex(v)
		var mi := MeshInstance3D.new()
		mi.mesh = st.commit()
		mi.material_override = par[0]
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.visibility_range_end = VE_CASA
		l.append(mi)
	# o halo e a mancha de luz dos lampiões da cidade
	var luz := Node3D.new()
	_luz_lampioes(luz, [Transform3D.IDENTITY])
	for g in luz.get_children():
		g.remove_from_group("luz_lampiao")
		g.visible = true
		for j in g.multimesh.instance_count: # na frente da câmera, não na altura do chão daqui
			g.multimesh.set_instance_transform(j, Transform3D.IDENTITY)
		luz.remove_child(g)
		l.append(g)
	luz.free()
	return l

var _mats_calcada := {}
func _mat_calcada(terra: bool) -> ShaderMaterial:
	if _mats_calcada.has(terra):
		return _mats_calcada[terra]
	var mt := ShaderMaterial.new()
	mt.shader = load("res://calcada_musgo.gdshader")
	mt.set_shader_parameter("pedra_tex", load("res://modelos/cobblestone_floor_01.jpg"))
	mt.set_shader_parameter("terra_tex", load("res://modelos/stony_dirt_path.jpg"))
	mt.set_shader_parameter("so_terra", 1.0 if terra else 0.0)
	mt.set_shader_parameter("torto", 0.45 if terra else 0.35)
	mt.set_shader_parameter("meio_fio", MEIO_FIO)
	_mats_calcada[terra] = mt
	return mt

# porta de cada prédio da cidade (x na frente, como MODELOS_VILA.porta; meio fundo d/2): de lá sai a trilha de terra
const PORTAS := {"aurora_casa": [1.0, 3.0], "aurora_pousada_rio": [-1.0, 6.0], "aurora_templo_rio": [0.0, 6.0], "aurora_paco_rio": [0.0, 7.0], "aurora_sobrado": [1.0, 2.0], "aurora_sobrado2": [-1.0, 2.0],
	"aurora_pousada": [-1.0, 6.0], "aurora_templo": [0.0, 6.0], "aurora_paco": [0.0, 7.0],
	"casa_4x4": [-1.0, 2.0], "casa_4x6": [1.0, 3.0], "casa_6x6": [0.0, 3.0], "pedra_4x6": [1.0, 3.0], "pedra_6x6": [0.0, 3.0], "forja": [0.0, 2.0],
	"sobrado_4x6": [1.0, 3.0], "sobrado_6x6": [0.0, 3.0], "sobrado_4x4": [-1.0, 2.0]}
const TRILHA_LARG := 1.7

# trilhas de terra (André 2026-11-28: "umas estradinhas de terra conectando as casinhas"): da porta, um passo para fora e
# depois uma curva suave até o ponto mais perto da rua ou da praça. Só o desenho do chão (nada sólido, nada no servidor).
func _trilhas(no: Node3D, C: Dictionary, V: Dictionary) -> Array:
	var bocas: Array = [] # onde cada trilha chega no calçamento (o meio-fio abre ali)
	var linhas: Array = [] # [[Vector2...]] ruas
	for L in C.ruas:
		var l: Array = []
		for q in L:
			l.append(Vector2(float(q[0]), float(q[1])))
		linhas.append(l)
	var pc := Vector2(float(C.praca.x), float(C.praca.z))
	var rp := float(C.praca.r)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var tem := false
	for c in V.get("casas", []):
		if _pausa():
			await _proximo_quadro()
			if _sumiu(no):
				return []
		var pp = PORTAS.get(str(c.m))
		if pp == null:
			continue
		var ry := float(c.ry)
		var fr := Vector2(sin(ry), cos(ry)) # para onde a porta olha (+z da peça girado em y)
		var dir := Vector2(fr.y, -fr.x) # +x da peça
		var porta := Vector2(float(c.x), float(c.z)) + dir * float(pp[0]) + fr * (float(pp[1]) + 0.2)
		var saida := porta + fr * 2.0
		# o ponto mais perto do calçamento (rua ou praça), um pouco para dentro dele
		var alvo := pc + (saida - pc).normalized() * (rp - 0.8)
		var melhor := saida.distance_to(pc) - rp
		for l in linhas:
			for i in l.size() - 1:
				var a: Vector2 = l[i]
				var b: Vector2 = l[i + 1]
				var ab := b - a
				var t := clampf((saida - a).dot(ab) / maxf(ab.length_squared(), 0.0001), 0.0, 1.0)
				var q := a + ab * t
				var dd := saida.distance_to(q) - float(C.largura) / 2.0
				if dd < melhor:
					melhor = dd
					alvo = q + (saida - q).normalized() * (float(C.largura) / 2.0 - 0.8)
		if melhor > 40.0:
			continue
		bocas.append(alvo)
		# curva (porta -> saída -> alvo), pontos a cada ~1 m, com um leve serpentear
		var pts: Array = []
		var comp := porta.distance_to(saida) + saida.distance_to(alvo)
		var nseg := maxi(3, int(comp))
		var lado0 := Vector2(-(alvo - porta).normalized().y, (alvo - porta).normalized().x)
		for i in nseg + 1:
			var t := float(i) / nseg
			var p := porta.lerp(saida, t).lerp(saida.lerp(alvo, t), t)
			p += lado0 * sin(t * PI) * sin(float(c.x) * 0.7 + float(c.z) * 0.3 + t * 5.0) * 0.5
			pts.append(p)
		var y0 := -1000.0 if m.terreno != null else float(c.get("y", 0.0)) # o terreno manda
		var cru: Array = pts.duplicate()
		for i in pts.size():
			var a: Vector2 = cru[maxi(i - 1, 0)]
			var b: Vector2 = cru[mini(i + 1, pts.size() - 1)]
			var tg := (b - a).normalized()
			var ld := Vector2(-tg.y, tg.x)
			var p: Vector2 = cru[i]
			var ponta := minf(float(i) / nseg * comp + 0.5, 99.0) # na porta começa estreita
			pts[i] = [p, ld, ponta]
			if i > 1:
				_sem_mato(p, TRILHA_LARG * 0.5 + 0.15)
		var lin := func(j: int, s: float) -> Array:
			var P2: Vector2 = pts[j][0] + pts[j][1] * s * TRILHA_LARG / 2.0
			var v := _assenta(Vector3(P2.x, y0, P2.y), 0.03)
			return [v, minf(TRILHA_LARG / 2.0 - absf(s) * TRILHA_LARG / 2.0, float(pts[j][2]))]
		# cada ponto da trilha uma vez só (eram 2 a 3 contas iguais por ponto): bordas[j] = [esquerda, meio, direita]
		var bordas: Array = []
		for j in pts.size():
			bordas.append([lin.call(j, -1.0), lin.call(j, 0.0), lin.call(j, 1.0)])
		for i in pts.size() - 1:
			for s in [[0, 1], [1, 2]]:
				var A: Array = bordas[i][s[0]]
				var B: Array = bordas[i][s[1]]
				var Cc: Array = bordas[i + 1][s[1]]
				var D: Array = bordas[i + 1][s[0]]
				for q in [A, Cc, B, A, D, Cc]: # ordem que deixa a face de cima virada para o céu (a de baixo fica escura)
					st.set_normal(Vector3.UP)
					st.set_uv2(Vector2(q[1], 0.0))
					st.add_vertex(q[0])
			tem = true
	if not tem:
		return bocas
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = _mat_calcada(true)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.visibility_range_end = VE_CASA
	no.add_child(mi)
	return bocas

# janelas, lanternas, cristais e a água da fonte: acendiam depois da Vesper (missão da história, apagada em 2026-12-22);
# hoje ficam apagados (o mesmo de quando nenhuma cidade tinha "acende")
func _acender() -> void:
	if mats_aurora.is_empty() or m.nevoa == null:
		return
	var agora := 0
	if agora == aceso:
		return
	aceso = agora
	var luz := agora == 1
	for mt in mats_aurora.get("Vidro_Aurora", []):
		mt.albedo_color = Color(1.0, 0.86, 0.58) if luz else Color(0.13, 0.15, 0.22)
		mt.emission_enabled = luz
		mt.emission = Color(1.0, 0.76, 0.4)
		mt.emission_energy_multiplier = 1.5
	for mt in mats_aurora.get("Cristal_Aurora", []):
		mt.albedo_color = Color(0.75, 0.95, 1.0) if luz else Color(0.5, 0.55, 0.68)
		mt.emission_enabled = luz
		mt.emission = Color(0.45, 0.85, 1.0)
		mt.emission_energy_multiplier = 2.0
	for mt in mats_aurora.get("Agua_Aurora", []):
		mt.albedo_color = Color(0.35, 0.66, 0.86) if luz else Color(0.2, 0.32, 0.42)
		mt.emission_enabled = luz
		mt.emission = Color(0.2, 0.5, 0.72)
		mt.emission_energy_multiplier = 0.6

# chafariz da Praça da cidade do clã (André 2026-12-21: "o chafariz da praça está feio"; ferramentas/vilas/montar.mjs
# chafariz): os três materiais de água do vilas.glb viram os shaders dela (parada, caindo, espuma). null = não é dele
static func material_chafariz(mt: Material) -> Material:
	if mt == null:
		return null
	var nome := mt.resource_name
	if nome == "Agua_Chafariz":
		var a := ShaderMaterial.new()
		a.shader = load("res://chafariz_agua.gdshader")
		a.resource_name = nome
		return a
	if nome == "Queda_Chafariz" or nome == "Espuma_Chafariz":
		var q := ShaderMaterial.new()
		q.shader = load("res://chafariz_queda.gdshader")
		q.set_shader_parameter("modo", 0 if nome == "Queda_Chafariz" else 1)
		q.resource_name = nome
		return q
	return null

func _loja(nome: String) -> String:
	var novo: String = TROCA_LOJA.get(nome, "")
	return novo if novo != "" and malhas.has(novo) else nome

func _por(grupos: Dictionary, nome: String, p: Dictionary) -> void:
	if not grupos.has(nome):
		grupos[nome] = []
	var b := Basis(Vector3.UP, float(p.ry))
	if p.has("inc"): # carroça no morro (shared/vilas.js assentaCarroca): inclina no eixo x dela, + = frente para cima
		b = b * Basis(Vector3.RIGHT, -float(p.inc))
	grupos[nome].append(Transform3D(b.scaled(Vector3.ONE * float(p.get("esc", 1.0))), Vector3(float(p.x), float(p.y), float(p.z))))

# halos (um por lanterna, virado para a câmera) e manchas de luz no chão (uma por lampião): somem de dia
func _luz_lampioes(no: Node3D, ts: Array) -> void:
	if mat_halo == null:
		var g := Gradient.new()
		g.set_color(0, Color(1.0, 0.8, 0.45, 1.0))
		g.set_color(1, Color(1.0, 0.6, 0.25, 0.0))
		var tx := GradientTexture2D.new()
		tx.gradient = g
		tx.fill = GradientTexture2D.FILL_RADIAL
		tx.fill_from = Vector2(0.5, 0.5)
		tx.fill_to = Vector2(0.5, 0.0)
		tx.width = 64
		tx.height = 64
		mat_halo = StandardMaterial3D.new()
		mat_halo.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat_halo.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat_halo.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		mat_halo.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		mat_halo.no_depth_test = false
		mat_halo.albedo_texture = tx
		mat_poca = mat_halo.duplicate()
		mat_poca.billboard_mode = BaseMaterial3D.BILLBOARD_DISABLED
		mat_poca.cull_mode = BaseMaterial3D.CULL_DISABLED
	var halo := QuadMesh.new()
	halo.size = Vector2(1.1, 1.1)
	halo.material = mat_halo
	var poca := PlaneMesh.new()
	poca.size = Vector2(6.0, 6.0)
	poca.material = mat_poca
	for par in [[halo, LAMPIAO_LANTERNAS.size()], [poca, 1]]:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = par[0]
		mm.instance_count = ts.size() * int(par[1])
		var j := 0
		for t in ts:
			if par[0] == halo:
				for l in LAMPIAO_LANTERNAS:
					mm.set_instance_transform(j, Transform3D(Basis(), t * l))
					j += 1
			else:
				var c: Vector3 = t.origin
				var y: float = m.terreno.altura_montanha(c.x, c.z) if m.terreno != null else c.y
				mm.set_instance_transform(j, Transform3D(Basis(), Vector3(c.x, maxf(c.y, y) + 0.12, c.z)))
				j += 1
		var g2 := MultiMeshInstance3D.new()
		g2.multimesh = mm
		g2.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		g2.visibility_range_end = VE_CASA
		g2.add_to_group("luz_lampiao")
		g2.visible = luz_rio > 0.0
		no.add_child(g2)

func _lampioes() -> void:
	if m.get("dia") == null or m.dia == null:
		return
	var k := clampf((float(m.dia.noite) - 0.15) / 0.5, 0.0, 1.0)
	if absf(k - luz_rio) < 0.02:
		return
	luz_rio = k
	for mt in mats_rio:
		mt.emission_enabled = k > 0.0
		mt.emission = Color(1.0, 0.72, 0.36)
		mt.emission_energy_multiplier = 1.4 * k
	if mat_halo != null:
		mat_halo.albedo_color = Color(1, 1, 1, 0.9 * k)
		mat_poca.albedo_color = Color(1, 1, 1, 0.45 * k)
	for g in get_tree().get_nodes_in_group("luz_lampiao"):
		g.visible = k > 0.0
