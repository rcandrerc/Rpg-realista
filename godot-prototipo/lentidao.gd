extends Node
# Registro das lentidões (André 2026-11-13: "uns slow motion... quando estou correndo com lobo... sensação que o personagem
# entrou em câmera lenta"; tirar print do Teste correndo é impossível). O jogo confere sozinho, a cada segundo:
# - o tempo do jogo andou junto com o relógio de verdade? (relogio: 1 = sim; câmera lenta de verdade fica abaixo)
# - montado e com o joystick, o herói andou na tela o que o lobo devia andar? (pedido x andou)
# - o servidor puxou o herói de volta? (corr = quantas vezes, corr_m = o maior puxão em metros)
# - quanto tempo ficou sem foto do servidor (foto_ms), ping, FPS e o pior quadro do segundo.
# Segundo ruim vira uma linha que vai sozinha para o servidor (/lentidao, sem nome nem conta) e fica nas últimas
# GUARDA do aparelho (user://lentidao.json). Na tela, só a contagem no Teste ("lentas N").

const JANELA := 1.0 # s de verdade por conferência
const GUARDA := 40
const MANDA_MAX := 300 # por abertura do jogo (nada de inundar o servidor)
const ARQUIVO := "user://lentidao.json"

var m # main.gd
var lentas := 0
var lista: Array = []
var _t0 := 0
var _ult := 0
var _jogo := 0.0
var _pior := 0.0
var _quadros := 0
var _escala := 1.0
var _pedido := 0.0
var _andou := 0.0
var _andou_lobo := 0.0 # metros na tela nos quadros de galope (o que conta contra o pedido)
var _mov := 0.0
var _bloq := 0
var _corr := 0
var _corr_m := 0.0
var _foto_ms := 0.0
var _proc := 0.0 # ms: o maior tempo de conta do jogo (scripts e física) num quadro do segundo
var _p_vis = null
var _p_mov = null
var _mandadas := 0
# rede medida (André 2026-12-09, picos de ping): bytes da rede (rede.gd) no começo do segundo e o segundo que mais chegou
var _rx0 := 0
var _tx0 := 0

func _init(principal) -> void:
	m = principal
	Engine.set_meta("lentidao", self) # os scripts marcam o quadro lento por aqui (sem preload: os testes soltos não têm este arquivo)

# FPS parte 22 (ronda de 09/12): no Poco, 2 quadros de 7,7 e 16 s sem nada do jogo pesando dentro e sem foto no meio
# viraram os maiores do dia: o app parado pelo Android (tela apagada ou outro app na frente), não travada. O quadro que
# atravessa a pausa sai marcado (pausa: 1) para a ronda separar. O Android avisa a pausa antes de parar o laço
var _pausou_us := 0 # quando o Android pausou o app pela última vez
var _pausa_janela := false # algum quadro desta janela de 1 s atravessou uma pausa
func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED:
		_pausou_us = Time.get_ticks_usec()

func _exit_tree() -> void:
	if _gravando >= 0: # gravação na linha de fundo ainda rodando: espera acabar
		WorkerThreadPool.wait_for_task_completion(_gravando)
		_gravando = -1
	if Engine.has_meta("lentidao") and Engine.get_meta("lentidao") == self:
		Engine.remove_meta("lentidao")

func _ready() -> void:
	if FileAccess.file_exists(ARQUIVO):
		var v = JSON.parse_string(FileAccess.get_file_as_string(ARQUIVO))
		if v is Array:
			lista = v
	_zerar(Time.get_ticks_usec())
	_r_zerar(Time.get_ticks_usec())
	# quanto do quadro foi a placa de vídeo (gpu) e quanto o processador montando o desenho (cpu): lido só nos registros
	RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(), true)
	_seg_ligar()

# Linha do tempo da entrada (André 2026-11-13, "a tela de carregamento já está um pouco lenta no celular"): ms desde que
# o app abriu até cada passo (ini = começo do main, pronto = primeiro quadro, escolha = "Entrar como…", toque = tocou em
# Entrar, conectado, foto = primeira foto do servidor, fila = monstros e NPCs prontos, aquecer = efeitos prontos,
# capa = o jogo aparece). Vai uma vez por abertura, junto com as lentidões (/lentidao, tipo "entrada").
var _entrada := {}
var _entrada_mandada := false
func marcar(nome: String) -> void:
	if not _entrada.has(nome):
		_entrada[nome] = Time.get_ticks_msec()

# Ronda 2026-11-16 (celular da Luísa: 45 s do toque em Entrar até conectar; André 15 s): quantos toques em Entrar, quantas
# vezes voltou para a tela inicial e por quê (motivo da última queda antes de entrar), e quando a sala respondeu
func somar(nome: String) -> void:
	_entrada[nome] = int(_entrada.get(nome, 0)) + 1

func anotar(nome: String, valor) -> void:
	if not _entrada_mandada:
		_entrada[nome] = valor

static func _soma(d: Dictionary) -> int:
	var t := 0
	for v in d.values():
		t += int(v)
	return t

func _seguir_entrada() -> void:
	var on = m.online
	if not _entrada.has("pronto"):
		_entrada.ini = int(m.t_ready0)
		marcar("pronto")
		m.t_partes["quadro1"] = int(_entrada.pronto) - int(m.t_ready0) - _soma(m.t_partes) # do fim do _ready ao 1º quadro
	if on == null:
		return
	if on.rede and on.rede.conectado:
		marcar("conectado")
	if on.foto_ms > 0:
		marcar("foto")
	if m._a_criar.is_empty():
		marcar("fila")
	if m.aquecer and m.aquecer.feito:
		marcar("aquecer")
	# André 2026-11-13: no celular a linha não chegava. Agora não depende do toque em Entrar nem dos efeitos prontos:
	# sai quando o jogo aparece e os efeitos ficam prontos, ou 20 s depois disso com o que tiver.
	if on.ligado and not on._cobrindo and not (on.capa and on.capa.visible):
		marcar("capa")
		if not _entrada_mandada and (_entrada.has("aquecer") or Time.get_ticks_msec() - int(_entrada.capa) > 20000):
			_entrada_mandada = true
			var e := _entrada.duplicate()
			e.tipo = "entrada"
			e.grafico = int(m.grafico.nivel) if m.grafico else -1
			e.versao = str(load("res://versao.gd").NUMERO)
			e.partes = on.abertura.medida.duplicate() if on.abertura else {} # como a animação da abertura rodou (vem antes: o servidor guarda 40)
			e.partes.merge(m.t_partes)
			_entrada_retomada(e)
			_aparelho(e)
			on.rede.enviar("lentidao", e)

# Voltar do segundo plano (André 2026-11-17, retomada.gd): o preparo da placa ficou guardado entre aberturas (pso0 =
# KB guardados quando o app abriu, pso1 = agora), por que o Android fechou o app da última vez (saida), quantos pipelines a
# placa montou até o jogo aparecer (pip) e as partes do preparo dos efeitos (aquecer.gd tempos)
func _entrada_retomada(e: Dictionary) -> void:
	var R = preload("res://retomada.gd")
	e.pso0 = R.pso0
	e.pso1 = R.pso_kb()
	var s: Dictionary = R.saida_anterior()
	if not s.is_empty():
		e.saida = s
	e.merge(R.memoria_placa())
	e.pip = pipelines_total()
	if m.aquecer:
		e.aq = m.aquecer.tempos.duplicate()
	# APK com o serviço do fundo (plugin FundoJogo): 1 = tem, 0 = APK antigo
	e.fundo = 1 if Engine.has_singleton("FundoJogo") else 0
	# guarda do chão e dos lagos (guarda_malhas.gd), junto das partes: <k>_ok 1 = veio pronta / 0 = montou agora, <k> = ms
	if e.get("partes") is Dictionary:
		for k in ["guarda_chao", "guarda_lagos"]:
			if Engine.has_meta(k):
				var g: Array = Engine.get_meta(k)
				e.partes[k + "_ok"] = int(g[0])
				e.partes[k] = int(g[1])
		# arquivo de pipelines (retomada.gd): como estava ao abrir (psoa: 1 certo, 2 sobra = gravação torta do motor e a placa
		# montou tudo de novo, 3 curto, 4 outro formato, 0 nenhum) e sobras cortadas nesta abertura (psoc) e desde sempre (psoct)
		e.partes.psoa = int(R.PSO_CODIGO.get(R.pso_abertura, 0))
		e.partes.psoc = R.pso_consertos
		e.partes.psoct = R.pso_total()

# Menus e conversas (André 2026-11-13: "quando abro os menus tem um lag grande, tipo um delay"; "quando vou comprar
# semente na Rosa ou falar com o Aldo sempre tem um lag alto"; a conversa vai com aba "npc:<id>"): cada abertura anota quanto
# levou montar (abrir, ms), o quadro seguinte (quadro: arrumar e desenhar a tela nova) e o outro depois (quadro2).
# Vai como tipo "menu" para /lentidao, no máximo MENU_MAX por abertura do jogo.
# Shader montado na placa na primeira vez que algo aparece (a caverna, o retrato de um NPC, uma skill): é o tranco
# mais comum no celular e não aparece na conta do jogo. pip = quantos pipelines a placa montou desde o registro
# anterior (lido só junto de um registro: a leitura espera a linha do desenho).
var _pip_total := -1

# FPS 2026-12-23 (Galaxy A15, app 5644: o próprio registro, "registro", levava 80 a 90 ms no quadro; no Poco, 3 a 4): ler
# da placa as chamadas, triângulos, objetos, pipelines, memória de vídeo e tempo de GPU no quadro principal espera a
# linha do desenho terminar (thread_model 2), e com a GPU lenta isso é quase um quadro inteiro. Agora a leitura é feita
# na própria linha do desenho (call_on_render_thread), uma vez por segundo, e o registro usa a última leitura pronta
# (de até 1 s antes). Nada mais espera.
var _placa_lida := {}
func _pedir_placa() -> void:
	var vp := get_viewport()
	if vp == null:
		return
	RenderingServer.call_on_render_thread(_ler_placa.bind(vp.get_viewport_rid()))

func _ler_placa(rid: RID) -> void:
	var p := {}
	p.cham = RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
	p.tri = RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)
	p.obj = RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME)
	p.vmem = RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)
	var t := 0
	for k in [RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_CANVAS, RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_MESH,
			RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SURFACE, RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_DRAW,
			RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SPECIALIZATION]:
		t += RenderingServer.get_rendering_info(k)
	p.pip = t
	p.gpu = RenderingServer.viewport_get_measured_render_time_gpu(rid)
	p.cpu = RenderingServer.viewport_get_measured_render_time_cpu(rid)
	_placa_lida = p # troca o dicionário inteiro de uma vez: o quadro principal lê o anterior ou este, nunca pela metade

func _da_placa(e: Dictionary) -> void:
	if _placa_lida.has("cham"):
		e.cham = int(_placa_lida.cham)
		e.tri = roundi(float(_placa_lida.tri) / 1000.0)
		e.obj = int(_placa_lida.obj)

func pipelines_total() -> int: # desde que o app abriu
	var t := 0
	for k in [RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_CANVAS, RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_MESH,
			RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SURFACE, RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_DRAW,
			RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SPECIALIZATION]:
		t += RenderingServer.get_rendering_info(k)
	return t

func pipelines_novos() -> int:
	var t := pipelines_total()
	var novos := t - _pip_total if _pip_total >= 0 else 0
	_pip_total = t
	return novos

const MENU_MAX := 40
var _menu := {}
var _menus_mandados := 0
# espera = ms entre o toque e a resposta do servidor (baú e fornalha só abrem quando o servidor manda o conteúdo)
func menu_aberto(aba: String, t0_us: int, itens: int, espera := -1) -> void:
	if _menus_mandados >= MENU_MAX:
		return
	var agora := Time.get_ticks_usec()
	pipelines_novos()
	_menu = {"tipo": "menu", "aba": aba.left(15), "abrir": roundi((agora - t0_us) / 1000.0), "itens": itens, "_t": agora, "_f": Engine.get_process_frames()}
	if espera >= 0:
		_menu.espera = espera

func _seguir_menu() -> void:
	if Engine.get_process_frames() == int(_menu._f):
		return # o toque abriu o menu neste mesmo quadro: conta a partir do próximo
	var agora := Time.get_ticks_usec()
	var ms := roundi((agora - int(_menu._t)) / 1000.0)
	_menu._t = agora
	if not _menu.has("quadro"):
		_menu.quadro = ms
		return
	_menu.quadro2 = ms
	_menu.pip = pipelines_novos()
	_menu.erase("_t")
	_menu.erase("_f")
	_menu.versao = str(load("res://versao.gd").NUMERO)
	_menu.limite = Engine.max_fps
	_menu.grafico = int(m.grafico.nivel) if m.grafico else -1
	var on = m.online
	if on and on.rede and on.rede.conectado:
		_menus_mandados += 1
		_aparelho(_menu)
		on.rede.enviar("lentidao", _menu)
	_menu = {}

# Quem pesou no segundo (André 2026-11-14, "pode sim fazer tudo"): o que nasce ou monta com o jogo andando (monstro,
# NPC, modelo carregado pela primeira vez, pedaço da caverna, vila pequena, terreno de outro jogador, mato, LOD) anota
# quanto levou. O segundo ruim leva os que mais pesaram em "ev" ({nome: [vezes, ms]}) e os do segundo anterior em "ev0"
# (o tranco de um quadro pode cair já no segundo seguinte). nos/dnos e dres: nós na cena e quantos nós e recursos
# entraram ou saíram no segundo (pega o que não tem marca).
const EV_MAX := 6
var _ev := {}
var _ev0 := {}
var _nos0 := 0
var _res0 := 0
func ev(nome: String, t0_us: int) -> void:
	var ms := (Time.get_ticks_usec() - t0_us) / 1000.0
	_qev[nome] = _qev.get(nome, 0.0) + ms
	var a = _ev.get(nome)
	if a == null:
		_ev[nome] = [1, ms]
	else:
		a[0] += 1
		a[1] += ms

# Quadro lento (André 2026-11-14: "deslocamento de lobo ainda dá lag spike, nada absurdo mas com frequência"; o
# registro mostrou um quadro de ~110 ms quase todo segundo no lobo, sem nenhum culpado marcado): o _process de cada
# script e cada parte do main.gd anotam aqui (ev) o que passou de 1 ms. No quadro de QUADRO_LENTO ms ou mais,
# o registro leva qev = quanto cada parte gastou NAQUELE quadro (o pior do segundo) e qms = o quadro inteiro; o que
# faltar entre a soma e qms foi fora dos scripts (desenho, espera da placa, física).
const QUADRO_LENTO := 60.0 # ms
var _qev := {}
var _qev_pior := {}
var _qev_pior_ms := 0.0

func _ev_top(d: Dictionary) -> Dictionary:
	var ks := d.keys()
	ks.sort_custom(func(a, b): return d[a][1] > d[b][1])
	var r := {}
	for k in ks.slice(0, EV_MAX):
		r[str(k).left(19)] = [int(d[k][0]), snappedf(d[k][1], 0.1)]
	return r

# Calor (André 2026-11-14, "tem como traquear o que tá aquecendo o celular"): o Android diz o estado de calor (term:
# 0 normal, 1 leve, 2 moderado, 3 forte, 4 grave, 5 emergência, 6 desligando; do 2 para cima ele já baixa a velocidade
# do processador) e quanto falta para começar a frear daqui a 10 s (folga: 1.0 = começa a frear). bat = °C da bateria.
# Lido a cada CALOR_S (cada leitura passa pelo sistema), vai em todo registro junto com gpu/cpu (ms do último quadro
# na placa de vídeo e no processador montando o desenho), memória e minutos de jogo.
const CALOR_S := 15.0
var term := -1
var folga := -1.0
var bat := -1.0
var _t_calor := 0.0
var _pm = null # PowerManager do Android
var _pm_falhou := false
var _bat_falhou := false
var _bat_filtro = null
func _ler_calor() -> void:
	if OS.get_name() != "Android" or _pm_falhou:
		return
	var act = null
	if _pm == null:
		_pm_falhou = true
		if not Engine.has_singleton("AndroidRuntime"):
			return
		act = Engine.get_singleton("AndroidRuntime").getActivity()
		_pm = act.getSystemService("power") if act else null
		if _pm == null:
			return
		_pm_falhou = false
	var t = _pm.getCurrentThermalStatus()
	if t is int:
		term = t
	var f = _pm.getThermalHeadroom(10)
	if (f is float or f is int) and is_finite(float(f)):
		folga = snappedf(float(f), 0.01)
	_ler_bateria(act)

# temperatura da bateria: o aviso fixo do Android de bateria (ACTION_BATTERY_CHANGED), em décimos de grau. Marca
# "falhou" antes de tentar e só desmarca se der certo: um erro aqui nunca se repete a cada leitura.
func _ler_bateria(act) -> void:
	if _bat_falhou:
		return
	_bat_falhou = true
	if act == null:
		act = Engine.get_singleton("AndroidRuntime").getActivity()
	if act == null:
		return
	if _bat_filtro == null:
		var IF = JavaClassWrapper.wrap("android.content.IntentFilter")
		if IF == null:
			return
		_bat_filtro = IF.IntentFilter("android.intent.action.BATTERY_CHANGED") # o construtor tem o nome da classe
		if _bat_filtro == null:
			return
	var it = act.registerReceiver(null, _bat_filtro)
	if it == null:
		return
	var dec = it.getIntExtra("temperature", -1)
	if dec is int and dec > 0:
		bat = dec / 10.0
		_bat_falhou = false

# campos que vão em todo registro (segundo ruim e resumo): minutos desde que o app abriu, memória (MB: mem = do jogo,
# vmem = da placa, livre = do aparelho), calor e ms da placa/processador no último quadro
# De qual celular veio (André 2026-11-14: "vai conseguir ler de todo mundo?"): o modelo do aparelho e um código
# sorteado na primeira abertura, guardado só no aparelho. Sem nome e sem conta: só separa um celular do outro.
const ID_ARQ := "user://lentidao_id.txt"
var _ap := ""
var _inst := ""
var _placa := ""
var _drv := ""
func _aparelho(e: Dictionary) -> void:
	if _inst == "":
		_ap = OS.get_model_name().substr(0, 40)
		if FileAccess.file_exists(ID_ARQ):
			var f := FileAccess.open(ID_ARQ, FileAccess.READ)
			if f:
				_inst = f.get_as_text().strip_edges().substr(0, 12)
		if _inst.length() != 8:
			_inst = "%08x" % (randi() & 0x7fffffff)
			var f := FileAccess.open(ID_ARQ, FileAccess.WRITE)
			if f:
				f.store_string(_inst)
	e.ap = _ap
	e.inst = _inst
	# placa de vídeo e o motor de desenho de verdade (André 2026-11-16, Note 10 da filha com rosto rosa): sem placa
	# boa de Vulkan o Godot cai para o OpenGL e o jogo fica diferente; assim se vê qual celular caiu em qual
	if _placa == "":
		_placa = RenderingServer.get_video_adapter_name().substr(0, 40)
		_drv = RenderingServer.get_current_rendering_driver_name().substr(0, 16)
	e.placa = _placa
	e.drv = _drv
	# pele rosa no Mali-G72 (André 2026-11-18): de onde o jogo leu as texturas e a cor média da pele que saiu
	e.img = preload("res://imagem_cpu.gd").origem
	var peles := {}
	for k in preload("res://aparencia.gd")._medias:
		if str(k).ends_with("|true") and peles.size() < 6:
			peles[str(k).get_file().replace("|true", "")] = (preload("res://aparencia.gd")._medias[k] as Color).to_html(false)
	e.pele = peles

func _comum(e: Dictionary) -> void:
	e.min = snappedf(Time.get_ticks_msec() / 60000.0, 0.1)
	if m.cam and "_iso_k" in m.cam: # visão do alto do Travar câmera (camera_heroi.gd): 1 = do alto
		e.alto = roundi(float(m.cam._iso_k))
	if m.grafico and m.grafico.auto: # gráficos no Auto: o degrau de agora (0 = o nível cheio); manual não manda
		e.auto = int(m.grafico.degrau)
	if m.grafico: # frequência da tela (Hz): com a sincronia ligada, o FPS de verdade é ela dividida por 1, 2, 3...
		e.hz = int(m.grafico.hz)
	var mem := Performance.get_monitor(Performance.MEMORY_STATIC)
	if mem > 0.0:
		e.mem = roundi(mem / 1048576.0)
	if _placa_lida.has("vmem"):
		e.vmem = roundi(float(_placa_lida.vmem) / 1048576.0)
	var livre := int(OS.get_memory_info().get("available", -1))
	if livre > 0:
		e.livre = roundi(livre / 1048576.0)
	if _placa_lida.has("gpu"):
		e.gpu = snappedf(float(_placa_lida.gpu), 0.1)
		e.cpu = snappedf(float(_placa_lida.cpu), 0.1)
	if term >= 0:
		e.term = term
	if folga >= 0.0:
		e.folga = folga
	if bat > 0.0:
		e.bat = bat
	e.nos = int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT))

# Resumo de cada minuto (mesmo sem tranco): FPS médio, pior quadro, quantos segundos ruins, o que a placa desenhava,
# onde o herói estava e o calor. Mostra o celular esquentando ao longo da partida. No máximo RESUMO_MAX por abertura.
const RESUMO_S := 60.0
const RESUMO_MAX := 180
var _r_t0 := 0
var _r_quadros := 0
var _r_pior := 0.0
var _r_proc := 0.0
# André 2026-11-30 ("não estou percebendo melhora, na verdade uma leve piora"): o FPS na Alta caiu de ~53 (23/11) para
# ~44 com a placa de vídeo igual (13 ms); o que cresceu foi o script por quadro. O resumo agora leva a MÉDIA do
# processador por quadro (proc_med, ms) e quanto cada parte do main.gd gasta em média por quadro (partes, µs, as 10
# maiores), não só o que passou de 1 ms: mostra no celular de verdade o que come o quadro.
var _r_proc_soma := 0.0
# Quadro inteiro por pedaço (FPS, Poco do André 09/12: no minuto de 37,6 FPS a placa levou 10 ms e as partes dos scripts
# somaram ~6 ms; o resto dos ~26 ms do quadro não tinha nome). Cinco marcas por quadro, médias em µs por quadro no resumo:
# sg_fis = a física (do primeiro passo dela até o começo do _process dos nós), sg_nos = o _process e o processo interno de
# todos os nós (scripts, animações; o último nó da fila é o Ultimo daqui), sg_fila = as chamadas adiadas que o quadro
# deixou (esqueletos dos corpos, call_deferred), sg_pos = o resto do quadro até o pedido de desenho (posições para a
# placa, timers, tweens e a espera da linha do desenho terminar o quadro anterior), sg_fim = do pedido de desenho até o
# quadro seguinte (o desenho, quando é na mesma linha, o limite de FPS e os toques). pt_tot = os scripts medidos por
# parte (main.gd m:*, transporte, rede, online): sg_nos - pt_tot = animações e os outros scripts. Só leitura do relógio.
const SEG_N := 5 # fis, nos, fila, pos, fim
var _seg_soma := PackedInt64Array([0, 0, 0, 0, 0])
var _seg_quadros := 0
var _t_fis := 0 # começo da física deste quadro (0 = ainda não teve)
var _t_nos := 0
var _t_fila := 0
var _t_pos := 0
var _t_des := 0
# o pior quadro por pedaço (André 2026-12-25: "vocês não vão achar explicação?"; das 276 travadas do Poco num dia, ~130
# não tinham nenhuma parte de script marcada): os mesmos cinco pedaços, mas só do quadro que acabou de passar, e quantos
# nós entraram nele. O registro do segundo leva os do pior quadro (qfis, qnos, qfila, qpos, qfim em ms, qdnos): mostra se
# o tempo sem nome foi no desenho (qfim), nas chamadas adiadas (qfila), na física ou nos nós sem marca
var _seg_q := PackedInt64Array([0, 0, 0, 0, 0]) # µs de cada pedaço no quadro que está passando
var _seg_ult := PackedInt64Array([0, 0, 0, 0, 0]) # os do quadro que acabou (o intervalo que o _process mede como q)
var _seg_nos_q := 0 # nós na cena no começo do quadro
var _seg_dnos := 0 # nós que entraram no quadro que acabou
var _qseg_pior := PackedInt64Array()
var _qdnos_pior := 0

class Ultimo extends Node: # o último da fila do _process (process_priority enorme)
	var l
	func _process(_dt: float) -> void:
		l._seg_nos_fim()

func _seg_ligar() -> void:
	var t := get_tree()
	t.physics_frame.connect(_seg_fis)
	t.process_frame.connect(_seg_nos_ini)
	RenderingServer.frame_pre_draw.connect(_seg_desenho)
	var u := Ultimo.new()
	u.name = "ultimo_do_quadro"
	u.l = self
	u.process_priority = 1 << 30
	u.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(u)

func _seg_fis() -> void: # cada passo da física (fica a marca do primeiro do quadro)
	if _t_fis == 0:
		var agora := Time.get_ticks_usec()
		_t_fis = agora
		if _t_des > 0:
			_seg_soma[4] += agora - _t_des
			_seg_q[4] += agora - _t_des
			_t_des = 0

func _seg_nos_ini() -> void:
	var agora := Time.get_ticks_usec()
	onde_partes = 0
	if _t_des > 0: # quadro sem passo da física
		_seg_soma[4] += agora - _t_des
		_seg_q[4] += agora - _t_des
		_t_des = 0
	if _t_fis > 0:
		_seg_soma[0] += agora - _t_fis
		_seg_q[0] += agora - _t_fis
		_t_fis = 0
	_seg_ult = _seg_q
	_seg_q = PackedInt64Array([0, 0, 0, 0, 0])
	var nn := int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT))
	_seg_dnos = nn - _seg_nos_q if _seg_nos_q > 0 else 0
	_seg_nos_q = nn
	_t_nos = agora
	_seg_quadros += 1

func _seg_nos_fim() -> void:
	if _t_nos > 0:
		var agora := Time.get_ticks_usec()
		_seg_soma[1] += agora - _t_nos
		_seg_q[1] += agora - _t_nos
		_t_nos = 0
		_t_fila = agora
		_seg_fila_fim.call_deferred()

func _seg_fila_fim() -> void:
	if _t_fila > 0:
		var agora := Time.get_ticks_usec()
		_seg_soma[2] += agora - _t_fila
		_seg_q[2] += agora - _t_fila
		_t_fila = 0
		_t_pos = agora

func _seg_desenho() -> void:
	if _t_pos > 0:
		var agora := Time.get_ticks_usec()
		_seg_soma[3] += agora - _t_pos
		_seg_q[3] += agora - _t_pos
		_t_pos = 0
		_t_des = agora

var _r_partes := {}
func soma(nome: String, us: int) -> void:
	_r_partes[nome] = _r_partes.get(nome, 0) + us
	onde_partes += 1
	onde_ultima = nome.hash()

# Onde o quadro parou (ronda de 14/12, Galaxy A15 do Test Lab, app novo: na entrada um quadro ficou mais de 13 min parado,
# sem ler disco e sem a memória subir, e o registro não dizia se era um script, a fila adiada ou o desenho). A linha de
# guarda da rede (rede.gd) chama onde_texto() quando o quadro não mexe na conexão há segundos: a etapa do quadro pelas
# marcas acima (física, nós = o _process dos nós, fila = as chamadas adiadas, pós = posições e a espera da linha do
# desenho, desenho = do pedido de desenho ao quadro seguinte), há quanto tempo ela começou, quantas partes já somaram
# no _process deste quadro e o String.hash() do nome da última (a parada está no que vem depois dela). Só números
# escritos aqui na linha do jogo; a linha de guarda só lê.
var onde_partes := 0
var onde_ultima := 0
func onde_texto() -> String:
	var etapas := ["física", "nós", "fila", "pós", "desenho"]
	var marcas := [_t_fis, _t_nos, _t_fila, _t_pos, _t_des]
	var k := -1
	for i in marcas.size():
		if int(marcas[i]) > 0 and (k < 0 or int(marcas[i]) > int(marcas[k])):
			k = i
	var etapa := "?" if k < 0 else "%s há %.1f s" % [etapas[k], (Time.get_ticks_usec() - int(marcas[k])) / 1000000.0]
	return "quadro %d em %s, %d partes, a última #%d" % [Engine.get_process_frames(), etapa, onde_partes, onde_ultima]
var _r_lentas := 0
var _resumos := 0
# André 2026-11-15 ("delayzinhos, tipo slow motion", não chega a travar): quantos quadros passaram de 50 e de 70 ms
# (a 30 FPS o normal é 33) e quanto tempo de verdade o jogo ficou em câmera lenta de propósito (golpe que acerta,
# Esquiva, último monstro: Engine.time_scale < 1), para separar uma coisa da outra
const QUADRO_DELAY := 70.0 # ms: quadro que passou do dobro do normal a 30 FPS
const DELAYS_SEGUNDO := 3 # quadros assim num segundo: o segundo vai para o registro
var _q70 := 0
var _lenta_s := 0.0
var _r_q50 := 0
var _r_q70 := 0
var _r_lenta := 0.0
var _r_alt0 := 0
var _r_rx0 := 0
var _r_tx0 := 0
var _r_rx_max := 0
func _r_zerar(agora: int) -> void:
	_r_t0 = agora
	var rd = _rede()
	_r_rx0 = int(rd.rx_bytes) if rd else 0
	_r_tx0 = int(rd.tx_bytes) if rd else 0
	_r_rx_max = 0
	if rd:
		rd.voltas_ping.clear() # só as voltas deste minuto
	_r_quadros = 0
	_r_alt0 = int(m.terreno.n_altura) if m.terreno else 0
	_r_q50 = 0
	_r_q70 = 0
	_r_lenta = 0.0
	_r_pior = 0.0
	_r_proc = 0.0
	_r_proc_soma = 0.0
	_r_partes.clear()
	_r_lentas = lentas
	_seg_soma = PackedInt64Array([0, 0, 0, 0, 0])
	_seg_quadros = 0

# Rede do minuto (André 2026-12-09: "vários picos de 700 a 800 de ping, coisa que não acontece normal"): o ping de
# todo minuto, não só dos segundos ruins (mediana, pior e quantas voltas chegaram; uma a cada 2 s), o pior atraso a
# mais na subida (celular -> servidor, medido pelo servidor) e na descida (o resto da volta, tirando a subida e a volta
# mais rápida da conexão), e quanto o jogo baixou e mandou (KB/s na média, KB no segundo que mais baixou).
func _rede_resumo(e: Dictionary, real: float) -> void:
	var rd = _rede()
	if rd == null:
		return
	var seg: float = maxf(real, 0.001)
	e.rx = snappedf((int(rd.rx_bytes) - _r_rx0) / 1024.0 / seg, 0.1)
	e.tx = snappedf((int(rd.tx_bytes) - _r_tx0) / 1024.0 / seg, 0.1)
	e.rx_max = snappedf(_r_rx_max / 1024.0, 0.1)
	e.net = int(rd.tipo_net)
	e.soltas = int(rd.soltas)
	var vs: Array = rd.voltas_ping
	if vs.is_empty():
		return
	var ps: Array = []
	var sub_max := -1
	var des_max := -1
	var base: int = int(rd.ping_min)
	for v in vs:
		var volta: int = int(v[0])
		ps.append(volta)
		var sub: int = int(v[1])
		if sub >= 0:
			sub_max = maxi(sub_max, sub)
			if base >= 0:
				des_max = maxi(des_max, maxi(0, volta - sub - base))
	ps.sort()
	e.ping_med = ps[ps.size() / 2]
	e.ping_max = ps[ps.size() - 1]
	e.ping_n = ps.size()
	if sub_max >= 0:
		e.sub_max = sub_max
	if des_max >= 0:
		e.des_max = des_max

func _resumo(real: float) -> void:
	var g = m.grafico
	var e := {
		"tipo": "resumo", "fps": snappedf(_r_quadros / real, 0.1), "pior": roundi(_r_pior), "proc": roundi(_r_proc),
		"lentas": lentas - _r_lentas, "q50": _r_q50, "q70": _r_q70, "lenta": snappedf(_r_lenta, 0.01), "x": roundi(m.heroi.position.x), "z": roundi(m.heroi.position.z),
		"montado": m.montaria != null, "grafico": int(g.nivel) if g else -1, "limite": Engine.max_fps,
		"versao": str(load("res://versao.gd").NUMERO),
	}
	if _r_quadros > 0:
		e.proc_med = snappedf(_r_proc_soma / _r_quadros, 0.1)
		if m.terreno: # FPS 08/12: consultas da altura do chão por quadro (herói, câmera, carrinhos, efeitos)
			e.alt = roundi(float(int(m.terreno.n_altura) - _r_alt0) / _r_quadros)
		var ks: Array = _r_partes.keys()
		ks.sort_custom(func(a, b): return _r_partes[a] > _r_partes[b])
		var pt := {}
		# FPS (09/12, parte 21): os outros nós com script (mato, construção, HUD, efeitos, minimapa, cavernas...) somam com
		# "n:" na frente e vão à parte, em nos_pt (os 10 maiores, µs por quadro) e pt_nos (todos): sg_nos - pt_tot - pt_nos
		# = as animações e o que ainda não tem nome. As partes de antes seguem iguais em "partes".
		var np := {}
		var tp := {}
		var ma := {}
		var tot_n := 0
		for k in ks:
			var nome := str(k)
			if nome.begins_with("n:"):
				tot_n += int(_r_partes[k])
				if np.size() < 10:
					np[nome.substr(2).left(19)] = roundi(float(_r_partes[k]) / _r_quadros)
			elif nome.begins_with("tr:"): # FPS parte 33: os pedaços de dentro do "transporte" (transporte.gd _pedaco), à parte
				if tp.size() < 4:
					tp[nome.substr(3).left(19)] = roundi(float(_r_partes[k]) / _r_quadros)
			elif nome.begins_with("ma:"): # 24/12: os pedaços de dentro do m:marcar (main.gd, marca do alvo no chão), à parte
				ma[nome.substr(3).left(19)] = roundi(float(_r_partes[k]) / _r_quadros)
			elif pt.size() < 10:
				pt[nome.left(19)] = roundi(float(_r_partes[k]) / _r_quadros)
		e.partes = pt
		if not np.is_empty():
			e.nos_pt = np
			e.pt_nos = roundi(float(tot_n) / _r_quadros)
		if not tp.is_empty():
			e.tr_pt = tp
		if not ma.is_empty():
			e.ma_pt = ma
		var tot := 0 # os scripts medidos por parte, sem contar duas vezes os pedaços de dentro (h:, li:, f:)
		for k in _r_partes:
			if str(k).begins_with("m:") or k in ["transporte", "rede", "online"]:
				tot += int(_r_partes[k])
		e.pt_tot = roundi(float(tot) / _r_quadros)
	if _seg_quadros > 0:
		for i in SEG_N:
			e["sg_" + ["fis", "nos", "fila", "pos", "fim"][i]] = roundi(float(_seg_soma[i]) / _seg_quadros)
	_rede_resumo(e, real)
	if m.transporte: # FPS 08/12: veículos no mundo que o app mexe (os dos bots também) e quantos andando com alguém
		var vc: Vector2i = m.transporte.contagem()
		e.veic = vc.x
		e.veic_dir = vc.y
	_da_placa(e)
	# quantos personagens estão sendo desenhados (Luísa, 2026-11-27: cada um custa ~40 chamadas de desenho):
	# [NPCs da vila à vista, corpos de outros (jogadores, bots, recrutas) à vista, monstros perto, degrau "corpos"]
	var nv := 0
	for n in m.npcs:
		if not n.get("longe", false):
			nv += 1
	var ov := 0
	var on0 = m.online
	if on0 and "outros" in on0:
		for id in on0.outros:
			if not on0.outros[id].get("sumiu", false):
				ov += 1
	e.pers = [nv, ov, m.inimigos_perto.size(), g.corpos() if g else 0]
	_comum(e)
	_guardar_recente(e)
	var on = m.online
	if _resumos < RESUMO_MAX and on and on.rede and on.rede.conectado:
		_resumos += 1
		_aparelho(e)
		on.rede.enviar("lentidao", e)

# online.gd: o servidor mandou "corrigir" (d = metros entre onde o herói estava e onde o servidor pôs)
func corrigiu(d: float) -> void:
	_corr += 1
	_corr_m = maxf(_corr_m, d)

func _zerar(agora: int) -> void:
	_t0 = agora
	_jogo = 0.0
	_pior = 0.0
	_quadros = 0
	_escala = 1.0
	_pedido = 0.0
	_andou = 0.0
	_andou_lobo = 0.0
	_mov = 0.0
	_bloq = 0
	_corr = 0
	_corr_m = 0.0
	_foto_ms = 0.0
	_proc = 0.0
	_q70 = 0
	_lenta_s = 0.0
	_ev0 = _ev
	_ev = {}
	_qev_pior = {}
	_qev_pior_ms = 0.0
	_qseg_pior = PackedInt64Array()
	_qdnos_pior = 0
	_pausa_janela = false
	_nos0 = int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT))
	_res0 = int(Performance.get_monitor(Performance.OBJECT_RESOURCE_COUNT))
	var rd = _rede()
	_rx0 = int(rd.rx_bytes) if rd else 0
	_tx0 = int(rd.tx_bytes) if rd else 0

# a conexão com o servidor (rede.gd), se já existe
func _rede():
	var on = m.online if m else null
	return on.rede if on != null and on.rede != null else null

# Queda da linha (André 23/12, app 5606: ping de 500 a 5000 logo depois de entrar e a conexão caiu): os segundos ruins
# e os resumos daquela hora iam pela linha que estava morrendo e se perdiam, e não dava para ver se o app travou ou se
# foi a internet. Agora os últimos REENVIO_MAX (até REENVIO_S de idade) ficam guardados e, quando a sala volta, vão de
# novo com reenvio = 1 e idade = segundos desde que foram feitos (o mesmo registro pode chegar duas vezes: o "quando"
# separa). Só o registro; o jogo não muda.
const REENVIO_S := 300
const REENVIO_MAX := 40
var _recentes: Array = [] # [ms em que foi feito, registro]
var _ligada := false # a sala estava ligada no quadro anterior
var _caiu := false # a sala caiu depois de ligada: reenviar quando voltar

func _guardar_recente(e: Dictionary) -> void:
	_recentes.append([Time.get_ticks_msec(), e.duplicate(true)])
	while _recentes.size() > REENVIO_MAX:
		_recentes.pop_front()

func _seguir_linha() -> void:
	var on = m.online
	var c: bool = on != null and on.rede != null and on.rede.conectado
	if _ligada and not c:
		_caiu = true
	elif c and not _ligada and _caiu:
		_caiu = false
		var agora := Time.get_ticks_msec()
		for par in _recentes:
			var idade := (agora - int(par[0])) / 1000
			if idade <= REENVIO_S:
				var e: Dictionary = par[1]
				e.reenvio = 1
				e.idade = idade
				_aparelho(e)
				on.rede.enviar("lentidao", e)
		_recentes.clear()
	_ligada = c

func _process(dt: float) -> void:
	_seguir_linha()
	if not _entrada_mandada:
		_seguir_entrada()
	if not _menu.is_empty():
		_seguir_menu()
	var agora := Time.get_ticks_usec()
	var q: float = (agora - _ult) / 1000000.0 if _ult > 0 else 0.0
	if _pausou_us > _ult and _ult > 0:
		_pausa_janela = true
	_ult = agora
	if q * 1000.0 >= QUADRO_LENTO and q * 1000.0 > _qev_pior_ms:
		_qev_pior_ms = q * 1000.0
		_qev_pior = _qev.duplicate()
		_qseg_pior = _seg_ult.duplicate()
		_qdnos_pior = _seg_dnos
	_qev.clear()
	_t_calor -= q
	if _t_calor <= 0.0:
		_t_calor = CALOR_S
		var t0 := Time.get_ticks_usec()
		_ler_calor()
		if OS.get_name() == "Android":
			ev("calor", t0) # a própria leitura também conta, se um dia pesar
	var on = m.online
	if m.heroi == null or on == null or not on.ligado or on._cobrindo or m.h.morto > 0.0:
		_p_vis = null
		_zerar(agora)
		_r_zerar(agora)
		return
	_quadros += 1
	_jogo += dt
	_pior = maxf(_pior, q * 1000.0)
	if q * 1000.0 >= 50.0:
		_r_q50 += 1
	if q * 1000.0 >= QUADRO_DELAY:
		_q70 += 1
		_r_q70 += 1
	if Engine.time_scale < 1.0:
		_lenta_s += q
		_r_lenta += q
	var proc_q: float = (Performance.get_monitor(Performance.TIME_PROCESS) + Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS)) * 1000.0
	_proc = maxf(_proc, proc_q)
	_r_proc_soma += proc_q
	_r_quadros += 1
	_r_pior = maxf(_r_pior, q * 1000.0)
	_r_proc = maxf(_r_proc, _proc)
	var r_real: float = (agora - _r_t0) / 1000000.0
	if r_real >= RESUMO_S:
		_resumo(r_real)
		_r_zerar(agora)
	_escala = minf(_escala, Engine.time_scale)
	_foto_ms = maxf(_foto_ms, float(Time.get_ticks_msec() - on.foto_ms) if on.foto_ms > 0 else 0.0)
	var pv: Vector3 = m.heroi.position
	var pm: Vector3 = m.mov.posicao()
	if _p_vis != null:
		_andou += Vector2(pv.x - _p_vis.x, pv.z - _p_vis.z).length()
		_mov += Vector2(pm.x - _p_mov.x, pm.z - _p_mov.z).length()
		# montado e já no galope (fora a arrancada, que é devagar mesmo): o lobo vai sempre a MONTARIAS.correr
		if m.montaria != null and not m.mov.montado.is_empty() and m._forca_joy > 0.15 and m.mov.veiculo.is_empty() and m.mov.esc == null:
			var corre := float(m.mov.montado.correr)
			if m.mov.bloqueado:
				_bloq += 1
			elif m.mov.velocidade() >= corre * 0.9:
				_pedido += corre * q
				_andou_lobo += Vector2(pv.x - _p_vis.x, pv.z - _p_vis.z).length()
	_p_vis = pv
	_p_mov = pm
	var real: float = (agora - _t0) / 1000000.0
	if real < JANELA:
		return
	_pedir_placa() # a leitura da placa para o próximo registro, feita na linha do desenho
	var rd_s = _rede()
	if rd_s:
		_r_rx_max = maxi(_r_rx_max, int(rd_s.rx_bytes) - _rx0)
	var relogio: float = _jogo / real
	var lento_lobo: bool = _pedido > 3.0 and _andou_lobo < _pedido * 0.75
	# o congelamento do golpe e a câmera lenta de propósito (Engine.time_scale < 1) atrasam o relógio do jogo sem ser
	# lentidão: nesse segundo só conta quadro travado, puxão e o lobo (eram 4 de cada 10 linhas, e empurravam as de verdade)
	if (relogio < 0.85 and _escala >= 1.0) or lento_lobo or _corr > 0 or _pior >= 100.0 or _q70 >= DELAYS_SEGUNDO:
		var ta := Time.get_ticks_usec()
		_anotar(real, relogio)
		ev("registro", ta) # o próprio registro (guardar no aparelho e mandar): aparece no quadro seguinte
	_zerar(agora)

var _gravando := -1
static func _gravar(l: Array) -> void:
	var f := FileAccess.open(ARQUIVO, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(l))

func _anotar(real: float, relogio: float) -> void:
	lentas += 1
	var g = m.grafico
	var e := {
		"quando": int(Time.get_unix_time_from_system()), "fps": snappedf(_quadros / real, 0.1), "pior": roundi(_pior),
		"relogio": snappedf(relogio, 0.01), "escala": snappedf(_escala, 0.01), "pedido": snappedf(_pedido, 0.1),
		"q70": _q70, "lenta": snappedf(_lenta_s, 0.01),
		"andou": snappedf(_andou, 0.1), "andou_lobo": snappedf(_andou_lobo, 0.1), "mov": snappedf(_mov, 0.1), "bloq": _bloq, "corr": _corr, "corr_m": snappedf(_corr_m, 0.1),
		"foto_ms": roundi(_foto_ms), "ping": roundi(float(m.online.rede.ping_ms)), "montado": m.montaria != null,
		"x": roundi(m.heroi.position.x), "z": roundi(m.heroi.position.z), "grafico": int(g.nivel) if g else -1,
		"limite": Engine.max_fps, "paralelo": int(m._q_paralelo), "versao": str(load("res://versao.gd").NUMERO),
	}
	# André 2026-11-13 ("as travadas ficam sendo mapeadas"): quanto do segundo ruim foi conta do jogo (proc) e quanto a
	# placa desenhava (chamadas, mil triângulos, objetos) e para onde a câmera olhava (rumo, graus). Lido só no segundo
	# ruim: com o desenho em paralelo, a leitura da placa espera a outra linha, então nunca por quadro.
	e.proc = roundi(_proc)
	_da_placa(e)
	if _placa_lida.has("pip"): # os pipelines também da leitura feita na linha do desenho (sem esperar por ela)
		var pt := int(_placa_lida.pip)
		e.pip = pt - _pip_total if _pip_total >= 0 else 0
		_pip_total = pt
	var cam: Camera3D = m.get_viewport().get_camera_3d()
	if cam:
		e.rumo = roundi(fposmod(rad_to_deg(cam.global_rotation.y), 360.0))
	if not _ev.is_empty():
		e.ev = _ev_top(_ev)
	if not _ev0.is_empty():
		e.ev0 = _ev_top(_ev0)
	if _pausa_janela:
		e.pausa = 1
	if _qev_pior_ms > 0.0:
		e.qms = roundi(_qev_pior_ms)
		var ks := _qev_pior.keys()
		ks.sort_custom(func(a, b): return _qev_pior[a] > _qev_pior[b])
		var qe := {}
		for k in ks.slice(0, 8):
			qe[str(k).left(19)] = snappedf(_qev_pior[k], 0.1)
		e.qev = qe
		if _qseg_pior.size() == SEG_N: # o pior quadro por pedaço (ms) e os nós que entraram nele
			for i in SEG_N:
				e["q" + ["fis", "nos", "fila", "pos", "fim"][i]] = snappedf(_qseg_pior[i] / 1000.0, 0.1)
			e.qdnos = _qdnos_pior
	_comum(e)
	e.dnos = e.nos - _nos0
	e.dres = int(Performance.get_monitor(Performance.OBJECT_RESOURCE_COUNT)) - _res0
	var rd = _rede()
	if rd: # KB que chegaram e saíram neste segundo (rede medida, 2026-12-09)
		e.rx = snappedf((int(rd.rx_bytes) - _rx0) / 1024.0, 0.1)
		e.tx = snappedf((int(rd.tx_bytes) - _tx0) / 1024.0, 0.1)
	lista.append(e)
	while lista.size() > GUARDA:
		lista.pop_front()
	# gravar no aparelho na linha de fundo (conselho 2026-11-14: o próprio registro levava ~100 ms no quadro); uma
	# gravação por vez, com a lista copiada
	if _gravando < 0 or WorkerThreadPool.is_task_completed(_gravando):
		if _gravando >= 0:
			WorkerThreadPool.wait_for_task_completion(_gravando)
		_gravando = WorkerThreadPool.add_task(_gravar.bind(lista.duplicate(true)), false, "lentidao")
	if _mandadas < MANDA_MAX:
		_mandadas += 1
		_aparelho(e)
		_guardar_recente(e)
		m.online.rede.enviar("lentidao", e)
