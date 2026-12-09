extends Node
# Robô no celular de verdade (André 2026-11-16: "testa no Motorola, no Samsung, todos os aparelhos intermediários").
# O Firebase Test Lab instala o APK num celular de verdade e põe um arquivo robo.cfg na pasta do app
# (--other-files). Com ele, o jogo entra sozinho com a conta do robô, anda pela vila e pela estrada, luta na Clareira
# dos Puglins e mede cada quadro, igual o robô 2 (ferramentas/robo/celular.gd) faz na nuvem, mas aqui com a placa de
# vídeo do celular. O lentidao.gd manda as linhas dele para o /lentidao como em qualquer celular; no fim o relatório
# vai para a página /robo e para o log do Android ("CELULAR fim {...}").
# Sem o arquivo (todo celular de jogador) nada disto liga.
#
# Missões (André 2026-11-17: "queria q fizessem missoes combates e tudo mais pra verificar tudo, como primeiro robo"):
# no modo "missoes" (o normal) ele joga como uma pessoa: segue o brilho do guia das missões (guia.gd) e toca na tela
# naquele ponto (toque de verdade, o mesmo caminho do dedo), aperta o "Ir", fala com os NPCs, cria, coleta; sem nada
# piscando ele luta com o monstro mais perto (golpe, habilidades e poção). Etapa parada TRAVA_S s vira "travou": anota e
# pula (missaoTeste, só a conta de robô). O modo "passeio" é o de antes: volta na vila, estrada e luta na Clareira.
#
# robo.cfg (ConfigFile): [robo] sessao="...", duracao=240, turno="tl-...", modo="missoes"|"passeio", sair=true (fecha o jogo no fim)
# No PC dá para testar com a variável RPG_ROBO_CFG=/caminho/robo.cfg.

const PASTAS := [
	"/sdcard/Android/data/com.rcandrerc.rpgprototipo/files/robo.cfg",
	"/storage/emulated/0/Android/data/com.rcandrerc.rpgprototipo/files/robo.cfg",
]
const AQUECE := 20.0 # s depois de entrar (shaders, NPCs chegando) antes de medir
const ESPERA_MAX := 420.0 # s até entrar no servidor (o celular novo baixa o jogo inteiro antes)
const VEL := 5.0 # m/s, correndo
const RELATORIO := "https://163-176-80-126.sslip.io/robo/relatorio"
const TRAVA_S := 300.0 # s na mesma etapa = travou (anota e pula)
const PASSO_JOGO := 0.4 # s entre uma decisão e outra
const LUTA_LONGE := 40.0 # m: monstro mais longe que isto não é procurado
# Bancada de gráficos (André 2026-12-08, "passar para gráficos"): nos últimos BANCO_S s do passeio o robô volta para a
# vila, para num ponto e liga um candidato a corte de cada vez, medindo a placa de vídeo em cada um (o mesmo jeito das
# etapas do botão Teste de FPS do main.gd). O Auto espera enquanto isso. Assim a rodada mostra, no celular fraco de
# verdade, quanto cada corte economizaria antes de propor ao André. Só no modo passeio; nada disto existe para o jogador.
const BANCO_S := 205.0 # s no fim do passeio (andar até o ponto, até 40 s, + 10 etapas de 12 s + o mato remontando)
const BANCO_PONTO := Vector2(0, 12) # na volta da vila (casas, NPCs, grama e árvores na vista)
const BANCO_ASSENTA := 4.0 # s depois de cada troca (sombra, suavização e shaders se acertando) antes de medir
const BANCO_MEDE := 8.0
const BANCO_MATO_MAX := 20.0 # s a mais esperando o mato ficar pronto (grama metade e a volta dela)
# 08/12 (A15): sombra curta, sem suavização e sem monstros não ganharam nada; saíram. Entraram a grama pela metade (o
# meio-termo do corte de grama para o André) e a tela numa camada só: esconder a tela inteira tirou 12 ms da placa do
# A15, e no Godot cada CanvasLayer com algo desenhado é uma passada inteira na tela cheia (a placa lê e grava a tela
# toda de novo, renderer_canvas_render_rd.cpp _render_batch_items). Desde o tela_unica.gd o jogo já desenha a tela numa
# camada só: a etapa "tela em camadas" volta cada camada para a sua, para medir quanto o corte ganha.
const BANCO := ["base", "sem sombra", "resolução menor", "sem grama", "grama metade", "sem contorno", "sem personagens",
	"sem tela", "tela em camadas", "base de novo"]

static var _cfg = null # null = ainda não leu; {} = não é robô

# Configuração do robô (vazia no celular de jogador).
static func config() -> Dictionary:
	if _cfg != null:
		return _cfg
	_cfg = {}
	var lista: Array = PASTAS.duplicate()
	if OS.get_environment("RPG_ROBO_CFG") != "":
		lista.push_front(OS.get_environment("RPG_ROBO_CFG"))
	for p in lista:
		if not FileAccess.file_exists(p):
			continue
		var c := ConfigFile.new()
		if c.load(p) != OK:
			continue
		var s := str(c.get_value("robo", "sessao", ""))
		if s == "":
			continue
		_cfg = {"sessao": s, "duracao": float(c.get_value("robo", "duracao", 240.0)), "turno": str(c.get_value("robo", "turno", "tl-%d" % int(Time.get_unix_time_from_system()))),
			"modo": str(c.get_value("robo", "modo", "missoes")), "sair": bool(c.get_value("robo", "sair", false))}
		print("CELULAR robô ligado por ", p)
		break
	return _cfg

var m # main.gd
var t := 0.0
var entrou_t := -1.0
var apertou_t := -99.0
var n_toques := 0
var ultimo_estado := ""
var dur := 240.0
var acabou := false
var passeio := [
	["vila", "volta", {"c": Vector2(0, 0), "r": 12.0, "s": 90.0}],
	["estrada", "ir", {"p": Vector2(77, -8)}],
	["caça", "volta", {"c": Vector2(77, -8), "r": 7.0, "s": 90.0, "luta": true}],
	["estrada", "ir", {"p": Vector2(0, 0)}],
]
var etapa := 0
var etapa_t := 0.0
var ang := 0.0
var pos := Vector2.ZERO
var golpe_t := 0.0
var trechos := {}
var travadas: Array = []
var n100 := 0
var n250 := 0
var n1000 := 0
var amostra_t := 0.0
var mem_max := 0.0
var vmem_max := 0.0 # MB de memória de vídeo (o S9 de 4 GB morre por memória)
var mem_t := 0.0
var nos_max := 0
var fps_min := 999.0
# modo missões
var modo := "missoes"
var jogar_t := 0.0
var soltar_t := -1.0
var toque_pos := Vector2.ZERO
var n_toque := 0
var alvo_e = null # monstro que ele está caçando
var hab_t := 0.0
var hab_i := 0
var pocao_t := 0.0
var etapa_k := ""
var etapa_desde := 0.0
var hist_p := -1
var pulou := false
var feitas := 0
var puladas := 0
var nivel_de := -1
var problemas: Array = []
var morto_t := 0.0
# bancada de gráficos
var banco_i := -1 # -1 = indo para o ponto; BANCO.size() = acabou
var banco_mede_de := 0.0 # banco_t em que a medida do trecho começou (depois de assentar e do mato pronto)
var banco_t := 0.0
var banco_nome := "" # trecho medido agora ("" = acabou de trocar: não mede)
var banco_auto := false # o Auto estava ligado antes (volta no fim)
var _banco_tirados: Array = [] # [MeshInstance3D, superfície, material de antes] (contorno trocado pelo que não desenha)
var _banco_nos: Array = [] # corpos sem o contorno da roupa e da arma (main.gd sem_contornos)
var _banco_nada: ShaderMaterial
var _banco_grama_p = null # o P do mato.gd antes da grama pela metade
var _banco_tela := RID() # a camada única da bancada (RenderingServer)
var _banco_movidos: Array = [] # [CanvasItem, camada de antes (RID)]

func _init(main) -> void:
	m = main
	dur = config().get("duracao", 240.0)
	modo = str(config().get("modo", "missoes"))
	name = "RoboCelular"
	process_mode = Node.PROCESS_MODE_ALWAYS

func _process(dt: float) -> void:
	if acabou:
		return
	_quadro_longo()
	_entrada_registro()
	t += dt
	if entrou_t < 0.0 and t > ESPERA_MAX:
		print("CELULAR FALHOU: não entrou no servidor em %d s (%s)" % [ESPERA_MAX, ultimo_estado])
		_terminar("não entrou no servidor: " + ultimo_estado)
		return
	var on = m.online
	if on == null:
		return
	mem_t -= dt
	if mem_t <= 0.0 and (entrou_t < 0.0 or t - entrou_t < AQUECE + 10.0): # memória a cada 2 s até um pouco depois de entrar
		mem_t = 2.0
		print("CELULAR memória t=%.1f s: %s" % [t, m.memoria_txt()])
	if entrou_t < 0.0:
		var est := "%s | %s | botão=%s" % [on.carregando.text if on.carregando and on.carregando.visible else "", on.aviso_login.text if on.aviso_login else "", on.b_continuar.is_visible_in_tree() if on.b_continuar else "-"]
		if est != ultimo_estado:
			ultimo_estado = est
			print("CELULAR tela t=%.1f s: %s" % [t, est])
		if on.b_continuar and on.b_continuar.is_visible_in_tree() and t - apertou_t > 3.0:
			apertou_t = t
			n_toques += 1
			print("CELULAR toque %d em Entrar (t=%.1f s)" % [n_toques, t])
			on.b_continuar.pressed.emit()
		if on.rede and on.rede.conectado:
			entrou_t = t
			pos = Vector2(m.heroi.position.x, m.heroi.position.z)
			print("CELULAR entrou no servidor em %.1f s" % t)
		return
	if _na_capa(on):
		return
	if modo == "passeio":
		if banco_i < BANCO.size() and t - entrou_t >= AQUECE + dur - BANCO_S:
			_bancada(dt)
		elif banco_i < 0:
			_andar(dt)
	else:
		_jogar(dt)
	if t - entrou_t >= AQUECE and t - jogo_desde >= AQUECE: # AQUECE s depois de conectar e depois de a capa sair
		_medir(dt)
	if t - entrou_t >= AQUECE + dur:
		_terminar("")

func _andar(dt: float) -> void:
	var E = passeio[etapa]
	var d: Dictionary = E[2]
	etapa_t += dt
	var prox := false
	if E[1] == "volta":
		var c: Vector2 = d.c
		if etapa_t < dt * 1.5:
			ang = atan2(pos.y - c.y, pos.x - c.x)
		ang += dt * VEL / d.r
		var alvo: Vector2 = c + Vector2(cos(ang), sin(ang)) * float(d.r)
		pos = pos.move_toward(alvo, VEL * dt * 1.5)
		prox = etapa_t >= d.s
		if d.get("luta", false):
			golpe_t -= dt
			if golpe_t <= 0.0:
				golpe_t = 0.6
				m.usar("basico")
	else:
		pos = pos.move_toward(d.p, VEL * dt)
		prox = pos.distance_to(d.p) < 0.5 or etapa_t > 120.0
	m.mov.por_em(Vector3(pos.x, 0, pos.y))
	if prox:
		etapa = (etapa + 1) % passeio.size()
		etapa_t = 0.0

# A capa na tela depois de conectar (2026-12-08, Galaxy A15 do Test Lab): o robô contava "entrou" na conexão, mas o
# celular ficou ~100 s num quadro parado montando a entrada, a conexão caiu (wsl_peer "ready_state != STATE_OPEN") e o
# jogo voltou para a tela inicial. O robô seguiu andando e medindo atrás da capa por 10 minutos (e o Auto, que não mexe
# com a capa na tela, ficou no degrau 0). Agora, com a capa na tela, ele não anda nem mede: espera o jogo aparecer e, se
# o botão Entrar voltou, toca de novo, como o jogador faria. Cada volta fica nos problemas e no relatório.
var capa_desde := -1.0 # t em que a capa apareceu (-1 = o jogo está na tela)
var capa_s := 0.0 # s com a capa na tela depois de conectar
var capa_voltas := 0 # vezes que a tela inicial voltou (o botão Entrar apareceu de novo)
var _capa_entrar := false # nesta capa o botão Entrar já apareceu
var jogo_desde := -1000.0 # t em que a capa saiu da tela (os primeiros AQUECE s do jogo também ficam fora da medida)

func _na_capa(on) -> bool:
	if not (on.capa and on.capa.visible):
		if capa_desde >= 0.0:
			capa_s += t - capa_desde
			print("CELULAR jogo na tela t=%.0f s (capa por %.0f s)" % [t - entrou_t, t - capa_desde])
			capa_desde = -1.0
			jogo_desde = t
			if m.heroi:
				pos = Vector2(m.heroi.position.x, m.heroi.position.z) # o servidor pode ter posto o herói em outro lugar
		return false
	if capa_desde < 0.0:
		capa_desde = t
		_capa_entrar = false
		print("CELULAR capa na tela t=%.0f s: %s | %s" % [t - entrou_t, on.carregando.text if on.carregando and on.carregando.visible else "",
			on.aviso_login.text if on.aviso_login else ""])
	var botao: bool = on.b_continuar != null and on.b_continuar.is_visible_in_tree()
	if botao and not _capa_entrar:
		_capa_entrar = true
		capa_voltas += 1
		var txt := "A tela inicial voltou depois de entrar (t=%.0f s): %s" % [t - entrou_t, on.titulo.text if on.titulo else ""]
		print("CELULAR " + txt)
		if problemas.size() < 20:
			problemas.append(txt)
	if botao and t - apertou_t > 3.0:
		apertou_t = t
		n_toques += 1
		print("CELULAR toque %d em Entrar (t=%.0f s depois de conectar)" % [n_toques, t - entrou_t])
		on.b_continuar.pressed.emit()
	if t - entrou_t >= AQUECE + dur: # o tempo acabou com a capa na tela: o relatório sai assim mesmo
		_terminar("a capa ficou na tela" if trechos.is_empty() else "")
	return true

# Quadros longos (2026-12-08, Galaxy A15 do Test Lab, celular sem nada guardado): ~68 s do fim do preparo até o primeiro
# quadro do robô, ~16 s no toque em Entrar, ~45 s até o corpo da conta montar e mais ~100 s parado logo depois. O
# registro do jogo não diz em quê. O tempo de cada quadro vem do relógio de verdade (o dt do _process é cortado nos
# quadros longos e o t do robô quase não anda). Quadro de QUADRO_LONGO_MS ou mais sai no registro na hora, com o que
# estava acontecendo: capa, aquecimento atrás dela (fase, corpos na fila), monstros e NPCs na fila de nascer, quantos
# pipelines a placa montou desde o quadro longo anterior e os nós na cena. Os maiores vão no relatório.
const QUADRO_LONGO_MS := 1000
const LONGOS_MAX := 10
var _q_us := 0
var _pip_ant := 0
var longos: Array = [] # {ms, t, onde}, do maior para o menor
var n_longos := 0
var _entrada_impressa := false

func _quadro_longo() -> void:
	var agora := Time.get_ticks_usec()
	var ms := int((agora - _q_us) / 1000) if _q_us > 0 else 0
	_q_us = agora
	if ms < QUADRO_LONGO_MS:
		return
	n_longos += 1
	var on = m.online
	var aq = m.aquecer
	var L = m.lentidao
	var pip: int = L.pipelines_total() if L else -1 # só aqui: a leitura espera a linha do desenho
	var fase := "parado"
	if aq and aq.rodando:
		fase = "fase %d, cobre %s, corpos %d" % [aq._fase, aq.cobre, aq._fila_corpos.size()]
	elif aq and aq.feito:
		fase = "feito"
	var onde := "capa=%s cobrindo=%s aquecer=%s criar=%d pip=%d (+%d) nos=%d" % [on != null and on.capa != null and on.capa.visible,
		on != null and on._cobrindo, fase, m._a_criar.size(), pip, pip - _pip_ant, int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT))]
	_pip_ant = pip
	print("CELULAR quadro longo %d ms (t=%.1f s): %s" % [ms, t, onde])
	longos.append({"ms": ms, "t": snappedf(t, 0.1), "onde": onde})
	longos.sort_custom(func(a, b): return a.ms > b.ms)
	if longos.size() > LONGOS_MAX:
		longos.resize(LONGOS_MAX)

# A linha da entrada que o jogo manda para o servidor (lentidao.gd, tipo "entrada"), também no registro do celular: ms
# desde que o app abriu em cada passo (toque, conectado, foto, fila, aquecer, capa), as partes do aquecimento
# (aquecer.gd tempos: mostrar = montar tudo na frente da câmera, tela = os quadros com tudo na tela) e os pipelines.
func _entrada_registro() -> void:
	var L = m.lentidao
	if _entrada_impressa or L == null or not L._entrada_mandada:
		return
	_entrada_impressa = true
	print("CELULAR entrada %s aq=%s pip=%d" % [JSON.stringify(L._entrada), JSON.stringify(m.aquecer.tempos if m.aquecer else {}), L.pipelines_total()])

# ---------- bancada de gráficos (fim do passeio) ----------
func _bancada(dt: float) -> void:
	banco_t += dt
	if banco_i < 0:
		# anda até o ponto da vila (no máximo 40 s) e para
		pos = pos.move_toward(BANCO_PONTO, VEL * dt)
		m.mov.por_em(Vector3(pos.x, 0, pos.y))
		if pos.distance_to(BANCO_PONTO) > 0.5 and banco_t < 40.0:
			return
		var gr = m.grafico
		banco_auto = gr != null and gr.auto
		if banco_auto:
			gr.auto = false # o Auto não troca de degrau no meio da medida (volta no fim)
		_banco_trocar(0)
		return
	# o mato sorteado de novo (grama metade e a volta dela): só mede com ele pronto. Com a conta normal (1,3 ms por
	# quadro) a nuvem levou 383 quadros, mais de 25 s a 15 FPS; enquanto espera (nada é medido), o robô dá ao mato até
	# 15 ms a mais de conta por quadro, para ele acabar em poucos segundos.
	if banco_nome == "" and _mato_montando():
		var t0 := Time.get_ticks_usec()
		while Time.get_ticks_usec() - t0 < 15000 and _mato_montando():
			m.mato._trabalhar()
	if banco_nome == "" and banco_t >= BANCO_ASSENTA and (not _mato_montando() or banco_t >= BANCO_ASSENTA + BANCO_MATO_MAX):
		banco_nome = "banco:" + str(BANCO[banco_i])
		banco_mede_de = banco_t
		print("CELULAR t=%.0f s trecho=%s fps=%.0f travadas>100ms=%d" % [t - entrou_t, banco_nome, Engine.get_frames_per_second(), n100])
	elif banco_nome != "" and banco_t >= banco_mede_de + BANCO_MEDE:
		_banco_variante(str(BANCO[banco_i]), false)
		_banco_trocar(banco_i + 1)

func _banco_trocar(i: int) -> void:
	banco_i = i
	banco_t = 0.0
	banco_nome = ""
	if i >= BANCO.size():
		if banco_auto and m.grafico:
			m.grafico.auto = true
		print("CELULAR t=%.0f s trecho=banco-fim fps=%.0f travadas>100ms=%d" % [t - entrou_t, Engine.get_frames_per_second(), n100])
		return
	print("CELULAR t=%.0f s trecho=banco-troca fps=%.0f travadas>100ms=%d" % [t - entrou_t, Engine.get_frames_per_second(), n100])
	_banco_variante(str(BANCO[i]), true)

# liga (ou desfaz) um candidato. Desfazer volta a tela do degrau de agora (grafico.gd _aplicar_tela: resolução,
# suavização, LOD, limite de FPS e sombra) e o que a etapa escondeu.
func _banco_variante(v: String, ligar: bool) -> void:
	var vp := get_viewport()
	var gr = m.grafico
	match v:
		"sem sombra":
			if ligar and m.sol:
				m.sol.shadow_enabled = false
		"sombra curta": # dois terços do alcance da sombra (Média 15 -> 10 m, Alta 20 -> 13 m)
			if ligar and m.sol and m.sol.shadow_enabled:
				m.sol.directional_shadow_max_distance = m.sol.directional_shadow_max_distance * 0.66
		"resolução menor":
			if ligar:
				vp.scaling_3d_scale = vp.scaling_3d_scale * 0.85
		"sem suavização":
			if ligar:
				vp.msaa_3d = Viewport.MSAA_DISABLED
		"sem grama":
			if m.grama:
				m.grama.visible = not ligar
			if m.mato:
				m.mato.visible = not ligar
		"sem contorno":
			_banco_contornos(ligar)
		"sem personagens":
			m._esconder_gente(ligar)
		"sem monstros":
			if ligar:
				m._teste_desligar("monstros")
			else:
				m._teste_religar()
		"sem tela":
			if ligar:
				m._teste_desligar("interface")
			else:
				m._teste_religar()
		"grama metade": # metade das touceiras do mato.gd (perto, samambaia e a camada de longe), sorteadas de novo
			if m.mato:
				if ligar:
					_banco_grama_p = m.mato.P
					var p: Dictionary = m.mato.P.duplicate()
					for k in ["dens", "sam", "dens_l"]:
						p[k] = float(p[k]) * 0.5
					m.mato.P = p
				elif _banco_grama_p != null:
					m.mato.P = _banco_grama_p
					_banco_grama_p = null
				m.mato._limpar()
		"tela em camadas": # cada CanvasLayer na sua camada, como antes do tela_unica.gd
			if m.tela_unica:
				m.tela_unica.ligar(not ligar)
		"tela numa camada": # a junção feita só pela bancada (para medir num jogo com o tela_unica.gd desligado)
			_banco_uma_camada(ligar)
	if not ligar and gr:
		gr._aplicar_tela()

# mato.gd ainda sorteando quadrados (fila ou um em andamento, perto ou longe)
func _mato_montando() -> bool:
	var mt = m.mato
	if mt == null:
		return false
	for L in 2:
		if not mt._fila[L].is_empty() or not mt._fazendo[L].is_empty():
			return true
	return false

# Só na bancada: o desenho de todas as CanvasLayer visíveis da tela do jogo passa para uma camada só do RenderingServer
# (os nós ficam onde estão: toque, esconder e mostrar seguem iguais). A ordem é a mesma do Godot entre camadas (layer,
# depois a posição entre os irmãos e por fim o RID, renderer_viewport.h CanvasKey). Desfazer devolve cada desenho para a
# camada dele.
func _banco_uma_camada(ligar: bool) -> void:
	var vp := get_viewport()
	if not ligar:
		for x in _banco_movidos:
			if is_instance_valid(x[0]):
				RenderingServer.canvas_item_set_parent(x[0].get_canvas_item(), x[1])
				RenderingServer.canvas_item_set_draw_index(x[0].get_canvas_item(), x[0].get_index())
		_banco_movidos.clear()
		if _banco_tela.is_valid():
			RenderingServer.viewport_remove_canvas(vp.get_viewport_rid(), _banco_tela)
			RenderingServer.free_rid(_banco_tela)
			_banco_tela = RID()
		return
	var camadas: Array = []
	for c in get_tree().root.find_children("*", "CanvasLayer", true, false):
		if c.get_viewport() == vp and c.visible and c.transform == Transform2D.IDENTITY and not c.follow_viewport_enabled:
			camadas.append([c.layer, c.get_index(), c.get_canvas().get_id(), c])
	camadas.sort_custom(func(a, b): return a[0] < b[0] or (a[0] == b[0] and (a[1] < b[1] or (a[1] == b[1] and a[2] < b[2]))))
	_banco_tela = RenderingServer.canvas_create()
	RenderingServer.viewport_attach_canvas(vp.get_viewport_rid(), _banco_tela)
	RenderingServer.viewport_set_canvas_stacking(vp.get_viewport_rid(), _banco_tela, camadas[0][0] if not camadas.is_empty() else 1, 0)
	var n := 0
	for k in camadas:
		var c: CanvasLayer = k[3]
		for f in c.get_children():
			if f is CanvasItem:
				RenderingServer.canvas_item_set_parent(f.get_canvas_item(), _banco_tela)
				RenderingServer.canvas_item_set_draw_index(f.get_canvas_item(), n)
				_banco_movidos.append([f, c.get_canvas()])
				n += 1
	print("CELULAR tela numa camada: %d camadas, %d desenhos movidos" % [camadas.size(), n])

# contorno de desenho de todo mundo à vista: o segundo passe da roupa, da arma e dos monstros (main.gd sem_contornos) e
# a casca do corpo (superfície "(Outline)" do VRoid), trocada por um material que não desenha nada (como o NPC de longe)
func _banco_contornos(tirar: bool) -> void:
	if not tirar:
		for no in _banco_nos:
			if is_instance_valid(no):
				m.sem_contornos(no, false)
		for x in _banco_tirados:
			if is_instance_valid(x[0]) and x[0].get_surface_override_material(x[1]) == _banco_nada:
				x[0].set_surface_override_material(x[1], x[2])
		_banco_nos.clear()
		_banco_tirados.clear()
		return
	if _banco_nada == null:
		var sh := Shader.new()
		sh.code = "shader_type spatial;\nrender_mode unshaded, cull_disabled, shadows_disabled;\nvoid vertex() { POSITION = vec4(2.0, 2.0, 2.0, 1.0); }\nvoid fragment() { ALBEDO = vec3(0.0); }\n"
		_banco_nada = ShaderMaterial.new()
		_banco_nada.shader = sh
	var nos: Array = [m.heroi]
	for n in m.npcs:
		nos.append(n.no)
	if m.online:
		for o in m.online.outros.values():
			nos.append(o.no)
	for e in m.inimigos:
		nos.append(e.no)
	for no in nos:
		if not (no is Node and is_instance_valid(no)):
			continue
		m.sem_contornos(no, true)
		_banco_nos.append(no)
		for mi: MeshInstance3D in no.find_children("*", "MeshInstance3D", true, false):
			if mi.mesh == null or mi.material_override != null:
				continue
			for i in mi.mesh.get_surface_count():
				var mt := mi.get_active_material(i)
				if mt is BaseMaterial3D and (mt as BaseMaterial3D).grow and (mt as BaseMaterial3D).cull_mode == BaseMaterial3D.CULL_FRONT:
					_banco_tirados.append([mi, i, mi.get_surface_override_material(i)])
					mi.set_surface_override_material(i, _banco_nada)

# ---------- missões: joga como uma pessoa ----------
func _jogar(dt: float) -> void:
	if soltar_t >= 0.0: # o dedo sai da tela um instante depois de encostar (o botão age ao soltar)
		soltar_t -= dt
		if soltar_t < 0.0:
			_dedo(false)
	if m.heroi == null or m.P == null:
		return
	_lutar(dt)
	jogar_t -= dt
	if jogar_t > 0.0:
		return
	jogar_t = PASSO_JOGO
	_etapa_da_vez()
	if m.h.morto > 0.0:
		morto_t += PASSO_JOGO
		alvo_e = null
		return
	var vmax: float = float(m.P.st.get("vidaMax", 100.0))
	pocao_t -= PASSO_JOGO
	if m.h.vida < vmax * 0.4 and pocao_t <= 0.0:
		pocao_t = 4.0
		m.usar("pocao")
	# o que o guia pisca: toca ali
	var G = m.guia
	if G != null and soltar_t < 0.0 and G._tem():
		var c := Vector2(-1, -1)
		var r: Rect2 = G._ret_alvo()
		if r.has_area():
			c = r.get_center()
		elif G._circ.z > 0.0:
			c = Vector2(G._circ.x, G._circ.y)
		if c.x >= 0.0:
			alvo_e = null
			_tocar(c)
			return
	if m.rota != null and m.rota.ativo:
		alvo_e = null # indo sozinho pelo "Ir": só espera
		return
	if alvo_e == null or alvo_e.estado == "morto" or not is_instance_valid(alvo_e.no):
		alvo_e = m.mais_perto(m.heroi.position, LUTA_LONGE)

# anda até o monstro e bate (golpe a cada 0,6 s, uma habilidade a cada 3 s)
func _lutar(dt: float) -> void:
	if alvo_e == null or m.h.morto > 0.0 or (m.rota != null and m.rota.ativo):
		return
	if alvo_e.estado == "morto" or not is_instance_valid(alvo_e.no):
		alvo_e = null
		return
	var hp: Vector3 = m.heroi.position
	var ep: Vector3 = alvo_e.no.position
	var d := Vector2(hp.x, hp.z).distance_to(Vector2(ep.x, ep.z))
	if d > LUTA_LONGE * 1.5:
		alvo_e = null
		return
	if d > 1.8:
		var p := Vector2(hp.x, hp.z).move_toward(Vector2(ep.x, ep.z), VEL * dt)
		m.mov.por_em(Vector3(p.x, hp.y, p.y))
		return
	golpe_t -= dt
	if golpe_t <= 0.0:
		golpe_t = 0.6
		m.usar("basico")
	hab_t -= dt
	if hab_t <= 0.0:
		hab_t = 3.0
		hab_i = (hab_i + 1) % 6
		m.usar("hab%d" % hab_i)

# toque de verdade na tela (o mesmo caminho do dedo: o Godot também gera o clique para os botões)
func _tocar(c: Vector2) -> void:
	toque_pos = c
	n_toque += 1
	_dedo(true)
	soltar_t = 0.08

func _dedo(apertou: bool) -> void:
	var ev := InputEventScreenTouch.new()
	ev.index = 0
	ev.position = toque_pos
	ev.pressed = apertou
	Input.parse_input_event(ev)

# a etapa da vez: conta as missões feitas e pula a que travou
func _etapa_da_vez() -> void:
	var prog: Dictionary = m.P.prog
	if nivel_de < 0 and prog.has("nivel"):
		nivel_de = int(prog.nivel)
	var h = prog.get("hist", {})
	var p: int = int(h.get("p", -1)) if h is Dictionary else -1
	if hist_p >= 0 and p > hist_p:
		if not pulou:
			feitas += 1
			print("CELULAR missão feita (%d) t=%.0f s" % [feitas, t - entrou_t])
		pulou = false
	hist_p = p
	var hi: Dictionary = m.P.hist_info
	var k := "%d|%s|%s|%s" % [p, str(hi.get("id", "")), str(hi.get("ev", "")), str(hi.get("texto", ""))]
	if k != etapa_k:
		etapa_k = k
		etapa_desde = t
		print("CELULAR etapa: %s (%s)" % [str(hi.get("texto", "")), str(hi.get("ev", ""))])
		return
	if t - etapa_desde > TRAVA_S and not hi.is_empty():
		var txt := "Travou %d s na etapa \"%s\" (%s, missão %s)" % [roundi(TRAVA_S), str(hi.get("texto", "")), str(hi.get("ev", "")), str(hi.get("id", ""))]
		print("CELULAR ", txt)
		if problemas.size() < 30:
			problemas.append(txt)
		puladas += 1
		pulou = true
		etapa_desde = t
		alvo_e = null
		m.rede("missaoTeste", {"acao": "pular"})

func _medir(dt: float) -> void:
	var nome: String = passeio[etapa][0] if modo == "passeio" else ("vila" if Vector2(m.heroi.position.x, m.heroi.position.z).length() < 30.0 else "fora da vila")
	if banco_i >= 0:
		if banco_nome == "":
			return # acabou de trocar (ou a bancada acabou): o tranco da troca não é do jogo
		nome = banco_nome
	if not trechos.has(nome):
		trechos[nome] = {"q": 0, "s": 0.0, "dts": PackedFloat32Array(), "pior": 0.0, "cham": 0, "tri": 0, "obj": 0, "proc": 0.0, "fis": 0.0,
			"gpu": 0.0, "gpu_max": 0.0, "cpu": 0.0, "n_placa": 0, "degraus": {}}
	var T: Dictionary = trechos[nome]
	var ms := dt * 1000.0
	T.q += 1
	T.s += dt
	if T.dts.size() < 100000:
		T.dts.append(ms)
	T.pior = max(T.pior, ms)
	T.proc += Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0
	T.fis += Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000.0
	if ms > 100.0:
		n100 += 1
		if ms > 250.0:
			n250 += 1
		if ms > 1000.0:
			n1000 += 1
		travadas.append({"t": snappedf(t - entrou_t, 0.1), "ms": roundi(ms), "trecho": nome, "x": roundi(pos.x), "z": roundi(pos.y)})
		travadas.sort_custom(func(a, b): return a.ms > b.ms)
		if travadas.size() > 25:
			travadas.resize(25)
	amostra_t -= dt
	if amostra_t <= 0.0:
		amostra_t = 1.0
		T.cham = max(T.cham, int(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)))
		T.tri = max(T.tri, int(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)))
		T.obj = max(T.obj, int(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME)))
		mem_max = max(mem_max, Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0)
		nos_max = max(nos_max, int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT)))
		# Gráficos (2026-12-08): ms da placa de vídeo e do processador de desenho no último quadro (o lentidao.gd liga a
		# medida), memória de vídeo e o degrau do Auto, uma vez por segundo, para saber se o celular está preso na placa
		# e com que qualidade ele jogou. Ler o tempo da placa espera a linha do desenho: só uma vez por segundo.
		var rid := get_viewport().get_viewport_rid()
		var g_ms := RenderingServer.viewport_get_measured_render_time_gpu(rid)
		if g_ms > 0.0:
			T.gpu += g_ms
			T.gpu_max = max(T.gpu_max, g_ms)
			T.cpu += RenderingServer.viewport_get_measured_render_time_cpu(rid)
			T.n_placa += 1
		vmem_max = max(vmem_max, Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576.0)
		var gr = m.grafico if m else null
		if gr:
			var k := "%d" % int(gr.degrau) if gr.auto or (banco_i >= 0 and banco_auto) else "manual"
			T.degraus[k] = int(T.degraus.get(k, 0)) + 1
		if t - entrou_t > AQUECE + 5.0 and banco_i < 0:
			fps_min = min(fps_min, Engine.get_frames_per_second())
	if int(t) % 30 == 0 and int(t - dt) % 30 != 0:
		print("CELULAR t=%.0f s trecho=%s fps=%.0f travadas>100ms=%d" % [t - entrou_t, nome, Engine.get_frames_per_second(), n100])
		print("CELULAR auto t=%.0f s %s" % [t - entrou_t, JSON.stringify(_auto_por_dentro())])

# O Auto por dentro (2026-12-08: no Galaxy A15 do Test Lab ele ficou no degrau 0 os 10 minutos a 15-20 FPS, e a conta
# dele, testada com esses números, desce até o degrau 4): o que segura cada janela de AUTO_S (grafico.gd _process) e o
# que decidir() quer com os números de agora. Só lê; o _motivo que decidir() escreve volta como estava.
func _auto_por_dentro() -> Dictionary:
	var gr = m.grafico if m else null
	if gr == null:
		return {}
	var on = m.online
	var L = m.lentidao
	var term := int(L.term) if L else -1
	var folga := float(L.folga) if L else -1.0
	var bat := float(L.bat) if L else -1.0
	var t_bom: float = gr._tempo - gr._tranco_t
	var fps: float = (gr._quadros - gr._tranco_n) / t_bom if t_bom > 1.0 else -1.0
	var motivo: String = gr._motivo
	var quer: int = gr.decidir(gr.degrau, -1.0, term, folga, bat, fps)
	var quer_motivo: String = gr._motivo
	gr._motivo = motivo
	return {"auto": gr.auto, "degrau": gr.degrau, "degraus": gr.degraus(), "hz": gr.hz, "hz_agora": gr.ler_hz(), "limite": int(gr.P.get("fps", 0)),
		"max_fps": Engine.max_fps, "janelas": gr._janelas, "t_auto": snappedf(gr._t_auto, 0.1), "fps_janela": snappedf(fps, 0.1),
		"trancos": gr._tranco_n, "quer": quer, "quer_motivo": quer_motivo, "motivo": motivo, "sem_40": gr._sem_40,
		"desceu_s": snappedf(Time.get_ticks_msec() / 1000.0 - gr._desceu_em, 1.0), "etapa": m.etapa, "heroi": m.heroi != null,
		"cobrindo": bool(on._cobrindo) if on else null, "capa": bool(on.capa.visible) if on and on.capa else null,
		"aquecer": bool(m.aquecer.cobre) if m.aquecer else null, "term": term, "folga": folga, "bat": bat,
		"processa": gr.is_processing(), "na_arvore": gr.is_inside_tree(), "pausado": get_tree().paused, "escala_tempo": Engine.time_scale}

static func _pct(a: PackedFloat32Array, q: float) -> float:
	if a.is_empty():
		return 0.0
	var b := a.duplicate()
	b.sort()
	return b[mini(b.size() - 1, int(q * b.size()))]

func _aparelho() -> String:
	return "%s %s" % [OS.get_model_name(), "(Android %s)" % OS.get_version() if OS.get_name() == "Android" else OS.get_name()]

func _terminar(erro: String) -> void:
	acabou = true
	var tr := {}
	var q := 0
	var s := 0.0
	for n in trechos:
		var T: Dictionary = trechos[n]
		if not str(n).begins_with("banco:"): # a bancada liga e desliga coisas: fica fora do FPS do passeio
			q += T.q
			s += T.s
		tr[n] = {"fps": snappedf(T.q / max(T.s, 0.001), 0.1), "p50": snappedf(_pct(T.dts, 0.5), 0.1), "p95": snappedf(_pct(T.dts, 0.95), 0.1),
			"p99": snappedf(_pct(T.dts, 0.99), 0.1), "pior": roundi(T.pior), "proc": snappedf(T.proc / max(T.q, 1), 0.01),
			"fis": snappedf(T.fis / max(T.q, 1), 0.01), "cham": T.cham, "tri": roundi(T.tri / 1000.0), "obj": T.obj, "seg": roundi(T.s),
			"gpu": snappedf(T.gpu / max(T.n_placa, 1), 0.1), "gpu_max": snappedf(T.gpu_max, 0.1), "cpu": snappedf(T.cpu / max(T.n_placa, 1), 0.1),
			"degraus": T.degraus}
	var cfg := ConfigFile.new()
	cfg.load("user://config.cfg")
	var r := {"modo": "celular de verdade", "aparelho": _aparelho(), "motor": Engine.get_version_info().string,
		"placa": RenderingServer.get_video_adapter_name(), "drv": RenderingServer.get_current_rendering_driver_name(),
		"grafico": cfg.get_value("config", "grafico", -1), "entrou_s": snappedf(entrou_t, 0.1),
		"fps": snappedf(q / max(s, 0.001), 0.1), "fps_min": snappedf(fps_min, 1.0) if fps_min < 999.0 else null, "segundos": roundi(s), "quadros": q,
		"travadas": {"acima100": n100, "acima250": n250, "acima1000": n1000, "piores": travadas}, "trechos": tr,
		"mem_max": roundi(mem_max), "nos_max": nos_max, "vmem_max": roundi(vmem_max), "erro": erro,
		"capa": {"voltas": capa_voltas, "s": roundi(capa_s + (t - capa_desde if capa_desde >= 0.0 else 0.0))},
		"longos": {"n": n_longos, "piores": longos}}
	# com que qualidade terminou: nível, Auto e o degrau dele (0 = cheio), escala 3D, sombra e limite de FPS
	var gr = m.grafico if m else null
	if gr:
		r["qualidade"] = {"nivel": int(gr.nivel), "auto": bool(gr.auto), "degrau": int(gr.degrau), "degraus": int(gr.degraus()),
			"escala": snappedf(float(gr.P.get("escala", 1.0)), 0.01), "sombra": snappedf(float(gr.P.get("sombra_dist", 0.0)), 0.1) if gr.P.get("sombra", true) else 0.0,
			"fps": int(Engine.max_fps), "por_dentro": _auto_por_dentro()}
	if modo != "passeio":
		var hi: Dictionary = m.P.hist_info if m.P else {}
		r["missoes"] = {"feitas": feitas, "puladas": puladas, "toques": n_toque, "agora": str(hi.get("texto", "")),
			"nivel_de": nivel_de, "nivel_ate": int(m.P.prog.get("nivel", 0)) if m.P else null, "morto_s": roundi(morto_t)}
	# o Android corta a linha do log em ~1.000 letras e a do fim passa disso (a lista das travadas vem antes): os números
	# de cada trecho e a qualidade saem também numa linha curta cada, que a rodada do Test Lab lê inteira
	for n in tr:
		var x: Dictionary = tr[n]
		print("CELULAR trecho ", JSON.stringify({"nome": n, "fps": x.fps, "p50": x.p50, "p95": x.p95, "gpu": x.gpu, "gpu_max": x.gpu_max,
			"cpu": x.cpu, "proc": x.proc, "cham": x.cham, "tri": x.tri, "obj": x.obj, "seg": x.seg, "degraus": x.degraus}))
	print("CELULAR qualidade ", JSON.stringify({"fps": r.fps, "placa": r.placa, "vmem_max": r.vmem_max, "mem_max": r.mem_max, "capa": r.capa, "qualidade": r.get("qualidade", {})}))
	for x in longos:
		print("CELULAR longo ", JSON.stringify(x))
	print("CELULAR fim ", JSON.stringify(r))
	var agora := int(Time.get_unix_time_from_system() * 1000.0)
	var rel := {"turno": str(config().get("turno", "tl")).substr(0, 40), "tipo": "celular", "fisico": true,
		"inicio": agora - int(t * 1000.0), "ultimo": agora, "ativo": false,
		"modos": {_aparelho(): r}, "problemas": ([erro] if erro != "" else []) + problemas.map(func(x): return _aparelho() + ": " + x)}
	var h := HTTPRequest.new()
	h.timeout = 20.0
	add_child(h)
	h.request_completed.connect(func(res, cod, _hh, _c):
		print("CELULAR relatório enviado: ", res, " ", cod)
		# Test Lab no modo game loop (robo.cfg sair=true): fechar o jogo encerra o teste na hora, com o relatório já enviado
		if config().get("sair", false):
			get_tree().create_timer(3.0).timeout.connect(get_tree().quit))
	h.request(RELATORIO, ["Content-Type: application/json", "Authorization: Bearer " + str(config().get("sessao", ""))], HTTPClient.METHOD_POST, JSON.stringify(rel))
