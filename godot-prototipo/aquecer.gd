extends Node
# Travada na primeira skill (André 2026-11-12: "quando eu chego num spot de mobs e dou a primeira skill, geralmente dá
# uma travada. Depois ele vai se acomodando"). Cada efeito (shader próprio, partículas, número de dano) e cada tipo de
# monstro (shader do monstro, contorno, nome) é montado na placa de vídeo na primeira vez que aparece na tela. Medido
# no Godot 4.5 (Vulkan, renderizador mobile): 0,2 a 1,1 s no primeiro uso de cada skill, uns 20 ms do segundo em diante.
# Aqui tudo isso aparece uma vez, na frente da câmera, enquanto a capa ("Conectando…") ainda cobre a tela; depois some.
# A capa espera acabar (online.gd aplicar_foto) e o tempo de espera do servidor não conta enquanto isso.

const ESPERA_INICIO := 0.3 # s depois de abrir: o jogo termina de montar a vila
const QUADROS_NA_TELA := 5 # (5: o menu aquece Personagem, Clã, Mochila, Títulos e Habilidades, menu.gd aquecer_passo) # quadros desenhados com tudo junto (o primeiro já compila; os outros garantem)
const SUMIDO := 2.0 # s com os efeitos escondidos até acabarem sozinhos (a capa já pode sair)
const LIMITE := 15.0 # s: aconteça o que acontecer (erro, modelo que não carrega, motor novo), a capa não espera mais que isso (os corpos já esperam até CORPOS_MAX)

const Penteado = preload("res://penteado.gd")
const Aparencia = preload("res://aparencia.gd")

var m # main.gd
var rodando := false
var cobre := false # a capa espera (online.gd): só enquanto os efeitos estão na tela
var feito := false
var _fase := 0
var _t := 0.0
var _total := 0.0
var _quadros := 0
var _corpo: Node3D
var _mobs: Array = []
var _veics: Array = [] # carrinho, barquinho e navio de aquecimento (transporte.gd aquecer_em): vão para a guarda
var _volume := 0.0
var _mapa_aquecendo := false # mapa3d.aquecer() chamado: cancela quando a capa sai
var _montou := false # subiu no lobo atrás da capa: desce no fim
# Corpos dos outros (André 2026-11-13, "travadas são inaceitáveis"): a Cecília entrando na visão pela primeira vez
# travava ~1 s no PC (carregar o modelo do penteado 540 ms, montar o cabelo ~90 ms e a armadura ~280 ms, no quadro);
# os aventureiros de penteado davam o mesmo tranco. Atrás da capa, um boneco escondido de cada corpo do criador veste
# as peças de armadura (metal e couro) e cada penteado da lista: o que é montado fica guardado e, no jogo, o corpo de
# quem chega sai pronto. Os modelos dos penteados carregam numa linha de fundo enquanto o resto acontece.
# calça e short, com e sem capa (com capa o saiote muda), de metal (Raro em diante) e de couro (Comum)
# registros do celular 2026-11-16 (o:vestir 178 ms quando um jogador apareceu): o corpo masculino sem roupa nenhuma
# (jogador novo) e só de botas montava pele e pernas na hora (no PC 79 e 55 ms na 1ª vez, depois 2 ms). Vêm primeiro:
# só valem com o boneco ainda sem nada vestido
const ROUPAS_AQUECER := ["", "botas2", "chapeu2,peitoral2,calca2,botas2,capa2", "peitoral2,short2,botas2", "calca2", "short2,capa2",
	"chapeu0,peitoral0,calca0,botas0,capa0", "peitoral0,short0,botas0", "calca0", "short0,capa0"]
# as cores que um bot sorteia (CLA.cores, shared/dados.js): qualquer uma serve, só o jeito de pintar importa
const CORES_AQUECER := {"cabelo": 0x6b4429, "ponta": 0xd9b36c, "olhos": 0x3a6fd0, "pele": 0xe2ad88, "altura": 1.0}
const CORPOS_MAX := 8.0 # s no máximo esperando os modelos dos penteados (depois a capa sai e eles chegam no fundo)
var _fila_corpos: Array = [] # [tipo, corpo, valor]: um passo por quadro
var _corpos_t := 0.0
var _manequins := {}
var _corpos_us := 0
# registro da entrada (lentidao.gd, retomada.gd): ms desde que o app abriu quando o preparo começou de verdade (ini) e
# acabou (fim), ms montando tudo na frente da câmera (mostrar), ms dos quadros com tudo na tela (tela = a placa montando
# os pipelines) e dos corpos dos outros (corpos)
var tempos := {}
var _tela_t0 := 0
# Vilas (Poco do André 24/12, app 5892: a primeira chegada na vila inicial rústica ficou ~8 s em 5 FPS com a placa
# montando os pipelines das casas novas): o modelo das vilas carrega já na entrada e uma peça de cada malha aparece atrás
# da capa (vilas_mundo.gd pecas_aquecer). A capa espera até VILAS_MAX s pelo modelo; depois disso segue sem.
const VILAS_MAX := 8.0
var _vilas := 0 # 0 nada, 1 esperando o modelo, 2 na tela, 3 feito
var _vilas_t := 0.0
var _vilas_q := 0
var _vilas_no: Node3D
var _vilas_p := Vector3.ZERO
# A primeira cidade da sessão (Galaxy A15, app 6088, 2026-12-25: 2,8 s parado esperando a placa montar ~21 pipelines de uma
# vez): a gente dos prédios, o cavalo, a ovelha, a ferramenta, a terra arada, a estrada, o nome do clã e o Totem da cidade
# são montados escondidos aqui e aparecem juntos por QUADROS_NA_TELA quadros atrás da capa
var _cid_no: Node3D
var _cid_q := 0

func _init(principal) -> void:
	m = principal

func comecar() -> void:
	if feito or rodando:
		return
	rodando = true
	cobre = true
	_preparar_corpos()
	_fase = 0
	_t = 0.0
	_total = 0.0

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	if Time.get_ticks_usec() - t0_parte >= 1000 and Engine.has_meta("lentidao"): # quadro lento (lentidao.gd)
		Engine.get_meta("lentidao").ev("aquecer", t0_parte)

# André 2026-11-16 ("aperto o Entrar e não acontece nada, nem barulho, e a música não toca; do nada conecta"): desde que
# a janela da conta salva abre na hora (#520), o preparo rodava com os botões na tela. Cada passo pesa de 0,1 a 2 s no
# celular (registros: 15 s de preparo com o Entrar e o Trocar de conta à mostra) e o som ficava mudo até acabar. Com a
# janela de entrar ou de escolher a conta aberta, espera; o preparo roda atrás do "Entrando…", junto com a conexão.
# Os penteados continuam carregando na linha de fundo enquanto isso.
func _esperando_botao() -> bool:
	var on = m.online
	return on != null and on.painel != null and on.painel.visible

func _process_parte(dt: float) -> void:
	if _esperando_botao():
		return
	if _mapa_aquecendo and m.online != null and m.online.capa != null and not m.online.capa.visible:
		_mapa_aquecendo = false # a capa saiu antes da maquete ficar pronta: nada de desenhar escondido no meio do jogo
		m.minimapa.mapa3d.cancelar_aquecer()
	if cobre: # segurança: nunca prende a tela de "Conectando…" (conta mesmo depois dos efeitos, com os corpos montando)
		_total += dt
		if _total >= LIMITE:
			cobre = false
	if not _fila_corpos.is_empty():
		_passo_corpos(dt)
	if _vilas == 1 or _vilas == 2:
		_passo_vilas(dt)
	if not rodando:
		return
	_t += dt
	if not tempos.has("ini"):
		tempos.ini = Time.get_ticks_msec()
	match _fase:
		0:
			if _t >= ESPERA_INICIO:
				var t0 := Time.get_ticks_msec()
				_mostrar_tudo()
				if rodando and m.menu != null and m.menu.has_method("aquecer_passo"):
					m.menu.aquecer_passo(0) # menu aberto por baixo da capa (menu.gd aquecer_passo)
				_tela_t0 = Time.get_ticks_msec()
				tempos.mostrar = _tela_t0 - t0
				_fase = 1
				_quadros = 0
		1:
			if m.menu != null and m.menu.has_method("aquecer_passo"):
				m.menu.aquecer_passo(_quadros + 1) # 1 Clã, 2 Mochila, 3 Títulos, 4 Habilidades, 5 fecha (o 0, Personagem, abriu junto com o resto)
			_quadros += 1
			if _quadros >= QUADROS_NA_TELA:
				tempos.tela = Time.get_ticks_msec() - _tela_t0
				if m.menu != null and m.menu.has_method("aquecer_fim"):
					m.menu.aquecer_fim() # garantia: o menu nunca fica aberto por baixo
				_t = 0.0 # primeiro libera a capa: se algo abaixo der erro, ela não fica presa
				_fase = 2
				cobre = not _fila_corpos.is_empty() or _vilas == 1 or _vilas == 2 # os bonecos dos corpos ou as vilas ainda montando: a capa espera
				m.fx.visible = false # o que ainda está terminando não aparece quando a capa sair
				if _montou:
					_montou = false
					m.montar_lobo(false, false)
				for no in _mobs:
					if is_instance_valid(no):
						no.queue_free()
				_mobs.clear()
				if m.transporte != null and not _veics.is_empty():
					m.transporte.guardar_aquecidos(_veics) # escondidos, esperando o primeiro que aparecer no jogo
				_veics.clear()
				if m.pesca != null and m.pesca.has_method("aquecer_fim"):
					m.pesca.aquecer_fim()
				m.combate.aviso_area_fim()
		2:
			if _t >= SUMIDO:
				m.fx.visible = true
				if is_instance_valid(_corpo):
					_corpo.queue_free()
				if m.sons:
					m.sons.volume_geral = _volume
				rodando = false
				feito = true
				tempos.fim = Time.get_ticks_msec()

func _mostrar_tudo() -> void:
	var cam := m.get_viewport().get_camera_3d() as Camera3D
	if cam == null or m.fx == null:
		rodando = false
		cobre = false
		feito = true
		return
	if m.sons: # sem som: ninguém ouve as skills atrás da capa
		_volume = m.sons.volume_geral
		m.sons.volume_geral = -80.0
	var fx = m.fx
	var frente := -cam.global_basis.z
	frente.y = 0.0
	frente = frente.normalized() if frente.length() > 0.01 else Vector3(0, 0, -1)
	var p: Vector3 = cam.global_position + frente * 7.0
	p.y = cam.global_position.y - 1.6
	var x := p.x
	var z := p.z
	var y := p.y
	_corpo = Node3D.new()
	m.add_child(_corpo)
	_corpo.global_position = p
	if m.vilas_mundo != null and m.vilas_mundo.has_method("pedir_carga"): # o modelo das vilas já começa a carregar
		m.vilas_mundo.pedir_carga()
		_vilas = 1
		_vilas_t = 0.0
		_vilas_p = p
	var maos := func(): return [p + Vector3(0, 1.2, 0)]
	# a primeira subida no lobo de cada abertura travava ~0,4 s no Poco X7 (registros de 2026-11-16, 15:38 a 18:32, sempre
	# no primeiro "Ir"): o herói sobe e desce atrás da capa (sem avisar o servidor) e o lobo fica guardado (montaria.gd)
	if m.montaria == null and m.heroi != null and m.has_method("montar_lobo"):
		m.montar_lobo(true, false)
		_montou = true
	# o mapa 3D (lentidão de 2026-11-16: a 1ª abertura levou 3,5 s no 1º quadro, 27 pipelines): monta a maquete no fundo
	# (se ainda não montou) e a desenha uma vez escondida, atrás da capa (mapa3d.gd aquecer)
	var m3 = m.minimapa.mapa3d if m.minimapa else null
	if m3 != null and m3.has_method("aquecer"):
		m3.aquecer()
		_mapa_aquecendo = true
	preload("res://junta_pecas.gd").aquecer_em(_corpo, m.esqueleto(m.heroi) if m.heroi else null) # shader da armadura juntada dos NPCs (junta_pecas.gd)
	m._mancha(_corpo, true) # sombra de mancha do NPC longe (main.gd npc_simples)
	if m.has_method("aquecer_mata"):
		m.aquecer_mata(_corpo) # árvore da mata que apaga na frente da câmera (cópia com alfa)
	if m.pesca != null and m.pesca.has_method("aquecer_em"):
		m.pesca.aquecer_em(p, frente) # vara, linha, boia e as bolhas do spot (1º lançamento travava 1 a 1,8 s no Poco; pesca.gd)
	# skills de espada e de cajado (o círculo/carga e a explosão de cada uma), golpe comum e números de dano
	for k in ["relampago", "giro", "salto", "esmagar", "pisao", "investida", "bola", "explosao", "meteoros", "cura", "raio", "magia", "gelo", "escudo", "vortice"]:
		fx.conjura(_corpo, k, 0.4, maos)
		fx.explosao_hab(k, x, z, 3.0, y, 0.3)
	fx.impacto(x, z, 0.3, "investida", y)
	fx.impacto(x, z, 0.3, "golpe", y)
	fx.marca_corte(p + Vector3(0, 1.0, 0), 0.3, false)
	fx.marca_corte(p + Vector3(0, 1.0, 0), 0.3, true)
	if fx.gp:
		fx.gp.acerto(p + Vector3(0, 1.0, 0), 0.3, false)
		fx.gp.acerto(p + Vector3(0, 1.0, 0), 0.3, true)
	fx.raio(x, z, y)
	fx.vortice(x, z, 3.0, y)
	fx.meteoro(x, z, 3.0, 0.3, y, func(_p): pass, false) # aquecimento: não vibra
	fx.cadeia(p + Vector3(-1, 1, 0), p + Vector3(1, 1, 0))
	fx.cura(_corpo)
	fx.escudo(_corpo, 0.4)
	fx.status(_corpo, "congela", 0.4)
	fx.status(_corpo, "atordoa", 0.4)
	fx.dash(_corpo, 0.3, true)
	fx.fumaca_chao(x, z, 2.0, 6)
	fx.poeira(x, z, 1.0, 6, "b8ab95", "7a6f60")
	fx.numero(p, 123, Color(1, 0.95, 0.6), false)
	fx.numero(p, 456, Color(1, 0.72, 0.25), true)
	fx.texto(p, "Esquiva!", Color(0.7, 0.95, 1.0))
	# um monstro de cada tipo, com o preparo do golpe (brilho e arco no chão), o "Firme!" e o aviso de área do chefe
	var tipos := {}
	for t in m.MODELO_TIPO.values():
		tipos[t] = true
	var i := 0
	for t in tipos:
		var e: Dictionary = m.criar_inimigo(t, p + frente.cross(Vector3.UP) * (float(i) - tipos.size() * 0.5) * 1.5, "Nv 1")
		m.inimigos.erase(e) # não entra na lista (o v de cada monstro é o do servidor)
		_mobs.append(e.no)
		if i == 0:
			m.combate.preparo(e.no, 0.4)
			m.combate.firme(e.no, 0.4)
			m.combate.reacao(e.no, p)
			m.combate.aviso_area(e.no, 3.0, 0.4, Color(1, 0.3, 0.2))
		i += 1
	# gente das mini vilas (corrida de lobo, André 2026-11-13: "a primeira vez travou, depois não travou mais"). O NPC
	# de vila só nasce de perto (npcs_das_vilas), e o primeiro de cada corpo e roupa montava tudo na hora: carregar o
	# modelo (~0,6 s no PC), a pele, as peças da armadura e a roupa de ofício (até ~0,7 s). Aqui, atrás da capa, nasce e
	# some um de cada tipo: o que é montado fica guardado e, na corrida, o NPC sai pronto. Medido na corrida simulada:
	# pior tranco 690 -> 72 ms no PC; a capa fica ~1,7 s mais (35 tipos).
	if m.transporte != null and m.transporte.has_method("aquecer_em"):
		_veics = m.transporte.aquecer_em(p + frente * 6.0, frente.cross(Vector3.UP))
	var vistos := {}
	var t0 := Time.get_ticks_usec()
	for info in m.npcs_vila:
		var id := str(m.MODELO_NPC.get(str(info.get("id", "")), str(info.get("visual", "vivi"))))
		var k := id
		for c in ["roupa", "veste", "friso", "anciao", "oficio", "limpar_rosto", "arma"]: # o que muda o que é montado
			k += "|" + JSON.stringify(info.get(c, ""))
		if vistos.has(k):
			continue
		vistos[k] = true
		var antes: int = m.npcs.size()
		m.criar_npc(id, Vector3(float(info.x), 0, float(info.z)), "", info)
		if m.npcs.size() > antes:
			var n: Dictionary = m.npcs.pop_back()
			n.no.visible = false
			n.no.queue_free()
	print_verbose("aquecer: %d tipos de NPC em %d ms" % [vistos.size(), (Time.get_ticks_usec() - t0) / 1000])

# 4 GB de memória ou menos (o Android mostra ~3,6 GB num celular de 4 GB; um de 6 GB mostra ~5,5 GB)
static func memoria_pouca() -> bool:
	var total := int(OS.get_memory_info().get("physical", -1))
	return total > 0 and total < 4800 * 1048576

func _preparar_corpos() -> void:
	var cri = m.P.dados.get("criador") if m.P and m.P.dados is Dictionary else null
	if not (cri is Dictionary):
		return
	var pent: Dictionary = cri.get("penteados", {}) if cri.get("penteados") is Dictionary else {}
	var corpos: Array = []
	for c in cri.get("corpos", ["ruiva"]):
		if not str(c) in corpos:
			corpos.append(str(c))
	for c in pent:
		if not str(c) in corpos:
			corpos.append(str(c))
	# Celular de 4 GB (2026-11-19, Galaxy S9 no Test Lab: o Android matou o jogo 4 s depois do Entrar, já sem memória
	# desde o menu): um boneco de cada corpo, com 10 roupas e todos os penteados, ao mesmo tempo, não cabe. Lá só o corpo
	# do próprio herói é preparado; os outros montam quando aparecem (um tranco de ~1 s na primeira vez de cada corpo,
	# melhor que o jogo fechar). Os bosses humanos também ficam para quando aparecerem.
	var pouca := memoria_pouca()
	if pouca:
		corpos = [m.visual] if str(m.visual) in corpos else []
		print("[entrada] celular com pouca memória (%d MB): prepara só o corpo do herói" % (int(OS.get_memory_info().get("physical", 0)) / 1048576))
	# Os cabelos feitos no VRoid Studio (pasta cabelos/, André 2026-12-15) só os jogadores escolhem (os bots sorteiam de
	# CLA.penteados): preparar todos gastava ~150 MB de memória de vídeo e tempo de entrada à toa. Só o do próprio herói
	# é preparado; o de outro jogador monta quando ele aparece.
	pent = pent.duplicate(true) # a lista do criador continua inteira
	var meu := str(m.aparencia.get("penteado", "")) if m.aparencia is Dictionary else ""
	for c in corpos:
		var l: Array = []
		for d in pent.get(c, []):
			if str(d) == meu or not Penteado._arquivo(str(d)).begins_with("res://cabelos/"):
				l.append(str(d))
		pent[c] = l
	for c in corpos:
		for d in pent.get(c, []):
			Penteado.pedir(str(d)) # carrega no fundo enquanto as armaduras montam
	for c in corpos:
		_fila_corpos.append(["boneco", c, ""])
		for r in ROUPAS_AQUECER:
			_fila_corpos.append(["roupa", c, r])
		for d in pent.get(c, []):
			_fila_corpos.append(["penteado", c, str(d)])
		_fila_corpos.append(["cores", c, ""])
	# a gente das cidades (cidade_viva.gd): a 1ª túnica, saia ou couraça de cada corpo custava 25 a 110 ms no PC ao chegar
	if not pouca: # (o main.gd ainda não criou o base_cla e a cidade_viva: as roupas saem direto do script)
		var gente: Dictionary = load("res://base_cla.gd").ROUPA_OFICIO
		for f in gente:
			_fila_corpos.append(["gente", f, gente[f]])
		var cv: Dictionary = load("res://cidade_viva.gd").get_script_constant_map()
		for f in ["ROUPA_INTENDENTE", "ROUPA_TAVERNEIRO", "ROUPA_OFICIO"]:
			_fila_corpos.append(["gente", f, cv[f]])
	for dono in ["base_cla", "totem", "cidade_viva"]:
		_fila_corpos.append(["cidade", dono, ""])
	_fila_corpos.append(["cidade_ver", "", ""])
	_fila_corpos.append(["fim", "", ""])
	_corpos_t = 0.0
	_corpos_us = 0

func _passo_corpos(dt: float) -> void:
	_corpos_t += dt
	var p: Array = _fila_corpos[0]
	var t0 := Time.get_ticks_usec()
	match str(p[0]):
		"boneco":
			var no: Node3D = m.modelo(str(p[1]))
			no.visible = false
			no.process_mode = Node.PROCESS_MODE_DISABLED
			if no.get_parent() == null: # m.modelo já põe no Main (pôr de novo dava erro no log, robô 2)
				m.add_child(no)
			_manequins[p[1]] = no
			Aparencia.preparar_medias(no) # as cores do corpo (o primeiro outro jogador não trava, aparencia.gd)
		"roupa":
			var no = _manequins.get(p[1])
			if is_instance_valid(no):
				m.Armadura.vestir(no, m.Armadura.de_texto(str(p[2])))
				preload("res://junta_pecas.gd").juntar(no) # a malha juntada das roupas comuns já fica pronta
		"penteado":
			var no = _manequins.get(p[1])
			var d := str(p[2])
			if is_instance_valid(no) and (Penteado.montado(no, d) or Penteado.pronto(d)):
				Penteado.aplicar(no, d) # já montado (o herói usa este): só põe no boneco
				Aparencia.preparar_medias(no) # e as cores do cabelo desse penteado
				m.Armadura.vestir(no, m.Armadura.de_texto("chapeu2")) # o cabelo apertado debaixo do capacete (~30 ms)
			elif is_instance_valid(no) and _corpos_t < CORPOS_MAX and Penteado._pedidos.has(d):
				return # ainda carregando no fundo: espera (sem travar) e tenta no próximo quadro
		"cores": # o boneco com tudo pintado, como um bot: aparece com as peças da cidade (cidade_ver), atrás da capa
			var no = _manequins.get(p[1])
			if is_instance_valid(no):
				Aparencia.aplicar(no, CORES_AQUECER)
				no.reparent(_guarda_cidade(), false)
				no.visible = true
				no.position = Vector3(1.0 - 2.0 * float(_manequins.keys().find(p[1])), 0.0, -0.8)
		"gente":
			var R: Array = p[2]
			var no: Node3D = m.modelo(str(R[0]))
			no.process_mode = Node.PROCESS_MODE_DISABLED
			no.get_parent().remove_child(no)
			_guarda_cidade().add_child(no) # escondido até o cidade_ver
			no.position = Vector3(float(_cid_no.get_child_count() % 5) * 0.8 - 1.6, 0.0, 0.0)
			var ti: Dictionary = R[1].tinta
			Aparencia.aplicar(no, {"cabelo": ti.cabelo, "roupa": ti.roupa, "calca": ti.calca, "altura": 1.0})
			preload("res://visual_npc.gd").vestir(no, "", R[1])
		"cidade":
			var d = m.get(str(p[1]))
			if d != null and d.has_method("pecas_aquecer"):
				for g in d.pecas_aquecer():
					_guarda_cidade().add_child(g)
		"cidade_ver":
			if not _ver_cidade():
				return
		"fim":
			for c in _manequins:
				if is_instance_valid(_manequins[c]):
					_manequins[c].queue_free()
			_manequins.clear()
	_corpos_us += Time.get_ticks_usec() - t0
	_fila_corpos.pop_front()
	if _fila_corpos.is_empty():
		tempos.corpos = _corpos_us / 1000
		tempos.corpos_s = snappedf(_corpos_t, 0.1)
		print_verbose("aquecer: corpos dos outros em %d ms (%.1f s com a espera dos penteados)" % [_corpos_us / 1000, _corpos_t])
		if _fase >= 2 and not (_vilas == 1 or _vilas == 2):
			cobre = false

func _guarda_cidade() -> Node3D:
	if not is_instance_valid(_cid_no):
		_cid_no = Node3D.new()
		_cid_no.name = "AquecerCidade"
		_cid_no.visible = false
		m.add_child(_cid_no)
	return _cid_no

# mostra tudo da cidade na frente da câmera por QUADROS_NA_TELA quadros e solta; true = acabou. Se a capa já saiu, não
# mostra nada (nunca aparece no meio do jogo)
func _ver_cidade() -> bool:
	var cam := m.get_viewport().get_camera_3d() as Camera3D
	var capa_na_tela: bool = m.online != null and m.online.capa != null and m.online.capa.visible
	if is_instance_valid(_cid_no) and cam != null and capa_na_tela and _cid_q < QUADROS_NA_TELA:
		if _cid_q == 0:
			tempos.cidade_pecas = _cid_no.get_child_count()
		var frente := -cam.global_basis.z
		_cid_no.global_position = cam.global_position + frente * 7.0 - Vector3(0, 0.8, 0)
		_cid_no.visible = true
		_cid_q += 1
		return false
	if is_instance_valid(_cid_no):
		_cid_no.queue_free()
	_cid_no = null
	return true

# as vilas atrás da capa: espera o modelo (uma etapa por quadro, vilas_mundo.gd pronto), mostra uma peça de cada malha
# por QUADROS_NA_TELA quadros e solta. Se a capa já saiu, não mostra nada (nunca aparece no meio do jogo).
func _passo_vilas(dt: float) -> void:
	var V = m.vilas_mundo
	var capa_na_tela: bool = m.online != null and m.online.capa != null and m.online.capa.visible
	if _vilas == 1:
		_vilas_t += dt
		if not capa_na_tela or _vilas_t > VILAS_MAX:
			_fim_vilas()
			return
		if not V.pronto():
			return
		var t0 := Time.get_ticks_usec()
		_vilas_no = Node3D.new()
		m.add_child(_vilas_no)
		_vilas_no.global_position = _vilas_p
		for g in V.pecas_aquecer():
			_vilas_no.add_child(g)
		tempos.vilas_pecas = _vilas_no.get_child_count()
		tempos.vilas_ms = (Time.get_ticks_usec() - t0) / 1000
		tempos.vilas_s = snappedf(_vilas_t, 0.1)
		_vilas = 2
		_vilas_q = 0
		return
	_vilas_q += 1
	if _vilas_q >= QUADROS_NA_TELA or not capa_na_tela:
		_fim_vilas()

func _fim_vilas() -> void:
	_vilas = 3
	if is_instance_valid(_vilas_no):
		_vilas_no.queue_free()
	_vilas_no = null
	if _fase >= 2 and _fila_corpos.is_empty():
		cobre = false
