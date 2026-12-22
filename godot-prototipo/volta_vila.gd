extends Node
# Voltar para a vila e o lugar onde o herói estava (André 2026-11-03).
# - Lugar: saiu do jogo longe da vila, entra de volta no mesmo lugar; só a morte leva para a praça. Online quem guarda é o
#   servidor (na conta, Simulacao.guardarPosicao) e a primeira foto do mundo traz o herói para lá (online.gd). Aqui o
#   aparelho também guarda (user://lugar.cfg), para o Jogar sozinho voltar onde estava e a capa abrir já no lugar certo.
# - Casinha no menu do topo (menu_topo.gd): canalização lenta (voltaVila.canal s) parado, com o círculo dourado no chão,
#   faíscas subindo e a coluna de luz (efeitos.gd volta_vila). Andar, atacar, pular, coletar ou levar dano cancela.
#   Chegou: aparece na praça e a casinha fica em recarga (voltaVila.cd s = 10 min, como no Quimera). A recarga fica no
#   progresso (vilaAte, relógio do servidor), então sair e entrar não zera. Online quem decide é o servidor.

const D = preload("res://dados.gd")
const DestinoPrevio = preload("res://destino_previo.gd") # o destino monta durante a canalização (André 2026-12-21)
const ARQUIVO := "user://lugar.cfg"
const GUARDAR_CADA := 20.0 # s entre uma gravação do lugar e outra (fora do quadro, sem tranco)
const ESPERA_SERVIDOR := 3.0 # s depois do fim da canalização esperando o servidor confirmar

var m # main.gd
var V := {"canal": 8.0, "cd": 600.0, "vila": 30.0} # shared/dados.js VOLTA_VILA (vem em habilidades.json)
var canal := {} # canalização em andamento: {"t": s, "dur": s}
var _congelou := false
var _guardar_t := GUARDAR_CADA
var _tarefa := -1
var _ultimo := Vector3(INF, 0, 0)

func _init(principal) -> void:
	m = principal
	var vv = m.P.dados.get("voltaVila")
	if vv is Dictionary:
		for k in vv:
			V[k] = float(vv[k])

func ativo() -> bool:
	return not canal.is_empty()

# 0..1 da canalização (barra no meio da tela); -1 = nenhuma
func progresso() -> float:
	return clamp(canal.t / canal.dur, 0.0, 1.0) if ativo() else -1.0

# segundos que faltam para a casinha voltar
func falta() -> float:
	return max(0.0, (float(m.P.prog.get("vilaAte", 0.0)) - m.P.agora_ms()) / 1000.0)

static func tempo_txt(s: float) -> String:
	var n := int(ceil(s))
	return "%d:%02d" % [n / 60, n % 60]

# a casinha leva para a base do clã, quando tem (André 2026-11-23; servidor: Simulacao.destinoCasa)
func tem_base() -> bool:
	# Baú do Clã recolhido (ou posto em outro canto da base): a base continua sendo o destino, só não vem "bau" no desenho
	return m.base_cla != null and not m.base_cla.minha().is_empty()

func na_vila() -> bool:
	if tem_base():
		var B: Dictionary = m.base_cla.minha()
		if not (B.get("bau") is Dictionary):
			return false # sem baú na porta: o servidor (Simulacao.destinoCasa) diz se já está lá
		var b: Dictionary = B.bau
		return Vector2(m.heroi.position.x - float(b.x), m.heroi.position.z - float(b.z) - 2.5).length() < 6.0
	return Vector2(m.heroi.position.x - D.NASCIMENTO.x, m.heroi.position.z - D.NASCIMENTO.z).length() < V.vila

# ---------- casinha ----------
func pedir() -> void:
	if m.h.morto > 0.0 or m.criador.aberto():
		return
	if ativo(): # tocou de novo: desiste
		cancelar("Volta para a vila cancelada")
		m.rede("vila") # o servidor também desiste (o mesmo pedido de novo cancela)
		return
	var f := falta()
	if f > 0.0:
		m.hud.aviso("Voltar para a vila: pronto em %s" % tempo_txt(f))
		return
	if na_vila():
		m.hud.aviso("Você já está na base" if tem_base() else "Você já está na vila")
		return
	if m.mov.esc != null or not m.mov.chao:
		m.hud.aviso("Fique no chão para voltar para a vila")
		return
	if m.acao.get("canal", false):
		m.cancelar_canal("")
	m.acao = {}
	m.h.segurando = false
	m.fila = null
	if m.trabalho.coletando != null:
		m.trabalho.parar(true)
	m.rede("vila")
	canal = {"t": 0.0, "dur": V.canal}
	_congelou = false
	DestinoPrevio.marcar(_destino_casa()) # online o servidor manda o lugar exato no "comeca" (online.gd)
	# a mão sobe devagar (a mesma magia da Cura, em câmera lenta) e fica erguida enquanto o círculo carrega
	m.heroi_anim.play("cura", 0.35, 0.5)
	m.fx.volta_vila(m.heroi, V.canal)

# Totem de teleporte (André 2026-11-10, totem.gd): a mesma canalização, para o totem escolhido, sem recarga e pagando a
# taxa ao chegar. Online o servidor confere tudo de novo (Simulacao.irTotem) e manda o evento "vila" com o totem.
func pedir_totem(t: Dictionary) -> void:
	if m.h.morto > 0.0 or m.criador.aberto():
		return
	if ativo():
		cancelar("Viagem cancelada")
		m.rede("vila")
		return
	if m.mov.esc != null or not m.mov.chao:
		m.hud.aviso("Fique no chão para viajar")
		return
	if m.acao.get("canal", false):
		m.cancelar_canal("")
	m.acao = {}
	m.h.segurando = false
	m.fila = null
	if m.trabalho.coletando != null:
		m.trabalho.parar(true)
	m.rede("totem", {"para": str(t.id)})
	canal = {"t": 0.0, "dur": float(m.totem.T.canal), "totem": t}
	_congelou = false
	DestinoPrevio.marcar(Vector3(float(t.x), 0.0, float(t.z)))
	m.heroi_anim.play("cura", 0.35, 0.5)
	m.fx.volta_vila(m.heroi, float(m.totem.T.canal))

# Voltar à Guilda (vantagem B da Guilda, Presidente 2026-11-19): a mesma canalização, grátis, com recarga de 1 h.
# Só online: o servidor confere (Guilda.voltarGuilda) e manda o evento "vila" com guilda.
func pedir_guilda() -> void:
	if m.h.morto > 0.0 or m.criador.aberto() or not m.on():
		return
	if ativo():
		cancelar("Voltar à Guilda cancelado")
		m.rede("guilda", {"acao": "voltar"})
		return
	if m.mov.esc != null or not m.mov.chao:
		m.hud.aviso("Fique no chão para viajar")
		return
	if m.acao.get("canal", false):
		m.cancelar_canal("")
	m.acao = {}
	m.h.segurando = false
	m.fila = null
	if m.trabalho.coletando != null:
		m.trabalho.parar(true)
	var dur := 5.0
	var gd = m.P.dados.get("guilda")
	if gd is Dictionary and gd.get("voltar") is Dictionary:
		dur = float(gd.voltar.get("canal", 5.0))
	m.rede("guilda", {"acao": "voltar"})
	canal = {"t": 0.0, "dur": dur, "guilda": true}
	_congelou = false
	m.heroi_anim.play("cura", 0.35, 0.5)
	m.fx.volta_vila(m.heroi, dur)

# Missão de clã aliado (André 2026-12-21: "coloque um castime igual recall e teleporte pra dar esse tempo"): o servidor
# (shared/reputacao.js canalMissaoRep) avisa que leva o time em dur s para p; aqui a mesma canalização da casinha, só
# que sem cancelar (mexer, atacar ou apanhar não param: quem leva é o servidor), e o lugar de lá já vai montando
func pedir_missao(dur: float, p: Vector3, nome := "") -> void:
	if m.h.morto > 0.0:
		return
	if ativo():
		cancelar("", true)
	# André 2026-12-21 ("aceita a missão, fica lá esperando, nada, pluf, teleportado"): o menu dos Aliados (onde se aceita)
	# cobria a tela e escondia a barra "Indo para a missão" e o círculo; fecha para a contagem aparecer
	if m.menu and m.menu.aberto():
		m.menu.fechar()
	canal = {"t": 0.0, "dur": dur, "missao": true, "nome": nome} # nome: o lugar da missão (a barra diz "Viajando para ...")
	_congelou = false
	m.heroi_anim.play("cura", 0.35, 0.5)
	m.fx.volta_vila(m.heroi, dur)
	DestinoPrevio.marcar(p)

# para onde a casinha leva, pelo que o aparelho sabe (online o servidor confirma no "comeca", Simulacao.destinoCasa)
func _destino_casa() -> Vector3:
	if tem_base():
		var B: Dictionary = m.base_cla.minha()
		if B.get("bau") is Dictionary:
			return Vector3(float(B.bau.x), 0.0, float(B.bau.z) + 2.5)
		if B.has("x") and B.has("z"):
			return Vector3(float(B.x), 0.0, float(B.z))
	return D.NASCIMENTO

# o servidor disse para onde vai (evento "vila" com fase "comeca", online.gd)
func destino_do_servidor(p: Vector3) -> void:
	if ativo():
		DestinoPrevio.marcar(p)

# texto da barra do meio da tela
func texto() -> String:
	if ativo() and canal.has("missao"): # André 2026-12-22: igual à barra do totem ("Viajando para Aurora")
		return "Viajando para %s" % canal.nome if str(canal.get("nome", "")) != "" else "Indo para a missão"
	if ativo() and canal.has("guilda"):
		return "Indo para a Guilda"
	if ativo() and canal.has("totem"):
		return "Viajando para %s" % canal.totem.nome
	return "Voltando para a base" if tem_base() else "Voltando para a vila"

# forcar: a viagem da missão de clã aliado (pedir_missao) só para quando o servidor manda ("cancela") ou a conexão cai
func cancelar(motivo := "Volta para a vila cancelada", forcar := false) -> void:
	if not ativo():
		return
	if canal.has("missao") and not forcar:
		return # o servidor leva todo mundo no fim da contagem, mexendo ou não
	DestinoPrevio.limpar()
	if canal.has("guilda"):
		motivo = motivo.replace("Volta para a vila cancelada", "Voltar à Guilda cancelado").replace("volta para a vila", "volta à Guilda")
	if canal.has("totem"): # totem: "viagem", não "volta para a vila"
		motivo = motivo.replace("Volta para a vila", "Viagem").replace("volta para a vila", "viagem")
	canal = {}
	m.fx.volta_vila_fim(m.heroi, false)
	if motivo != "":
		m.hud.aviso(motivo)
	if m.h.morto <= 0.0 and m.acao.is_empty():
		m.heroi_anim.play("parada" if m.h.modo == "Magia" else "espada_parada", 0.3)

# chegou na praça (sozinho: aqui mesmo; online: o servidor manda onde, no evento "vila"). totem: chegou num totem
func chegar(para: Vector3, totem_id := "", guilda := false, poco := false) -> void:
	var de: Vector3 = m.heroi.position
	if totem_id == "" and canal.has("totem") and not m.on():
		totem_id = str(canal.totem.id)
	canal = {}
	m.acao = {}
	m.mov.por_em(para, poco) # poço da dungeon (D4): a altura que o servidor mandou (o salão fica debaixo da ilha)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
	DestinoPrevio.limpar() # a câmera já está lá: cada parte segue pela distância dela
	m.fx.volta_vila_fim(m.heroi, true, de)
	m.heroi_anim.play("parada" if m.h.modo == "Magia" else "espada_parada", 0.3)
	if poco: # o aviso do poço vem do servidor; não é Voltar para a vila (nem recarga)
		if m.mundo_dg != null:
			m.mundo_dg.entrar_ja(m.heroi.position) # mundo separado: tela de entrada curta (só se o destino é uma dungeon)
		return
	var t: Dictionary = m.totem.dados(totem_id) if totem_id != "" else {}
	if not t.is_empty():
		if not m.on(): # sozinho: paga aqui e o totem vira o lugar de renascer (online vem no progresso do servidor)
			var c: int = m.totem.taxa(t)
			m.P.prog.ouro = int(m.P.prog.get("ouro", 0)) - c
			m.P.prog.totem = str(t.id)
			m.P.mudou = true
			m.hud.aviso("Você chegou em %s (-%d de ouro)" % [t.nome, c])
		m.sons.tocar("moedas", -8.0)
		guardar(true)
		return
	if guilda: # Voltar à Guilda: na frente do mural (a recarga vem no progresso do servidor)
		m.hud.aviso("Você chegou na Guilda")
		guardar(true)
		return
	if not m.on(): # sozinho a recarga também conta (online vem no progresso do servidor)
		m.P.prog.vilaAte = m.P.agora_ms() + V.cd * 1000.0
		m.P.mudou = true
	m.hud.aviso("Você voltou para a vila")
	guardar(true)

func passo(dt: float) -> void:
	_guardar_t -= dt
	if _guardar_t <= 0.0:
		_guardar_t = GUARDAR_CADA
		guardar()
	if not ativo():
		return
	canal.t += dt
	if canal.has("missao"): # quem leva é o servidor ("chegou"); caiu ou ele não levou: para
		if m.h.morto > 0.0 or canal.t > canal.dur + ESPERA_SERVIDOR:
			cancelar("", true)
		return
	# braço no alto: a animação quase para ali (canalizando) até o fim
	if not _congelou and canal.t > 1.1:
		_congelou = true
		m.heroi_anim.ritmo_acao(0.04)
	if canal.t < canal.dur:
		return
	if not m.on() and canal.has("totem"):
		var tt: Dictionary = canal.totem
		if int(m.P.prog.get("ouro", 0)) < m.totem.taxa(tt):
			cancelar("Ouro insuficiente: viagem cancelada")
			return
		chegar(m.totem.lado(tt), str(tt.id))
	elif not m.on():
		var x := D.NASCIMENTO.x + randf_range(-1.5, 1.5)
		var z := D.NASCIMENTO.z + randf_range(-1.5, 1.5)
		chegar(Vector3(x, 0, z))
	elif canal.t > canal.dur + ESPERA_SERVIDOR:
		cancelar("Sem resposta do servidor: tente de novo")

# ---------- lugar onde o herói estava ----------
func carregar() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(ARQUIVO) != OK:
		return
	var p := Vector3(float(cfg.get_value("lugar", "x", D.NASCIMENTO.x)), float(cfg.get_value("lugar", "y", 0.0)), float(cfg.get_value("lugar", "z", D.NASCIMENTO.z)))
	if not m.mov.dentro_do_mapa(p.x, p.z): # o mapa mudou: começa na vila
		return
	colocar(p, float(cfg.get_value("lugar", "ry", 0.0)))

# põe o herói num lugar guardado (o y diz se estava em cima de um telhado ou no chão)
func colocar(p: Vector3, ry: float) -> void:
	m.mov.por_em(p, true)
	m.mov.ry = ry
	m.heroi.position = m.mov.posicao()
	m.heroi.rotation.y = ry
	m.cam.colocar(m.heroi.position)
	_ultimo = m.heroi.position

# grava no aparelho (fora do quadro). agora: na hora (o app vai para o fundo ou fecha)
func guardar(agora := false) -> void:
	if m.heroi == null:
		return
	var p: Vector3 = D.NASCIMENTO if m.h.morto > 0.0 else m.heroi.position # caído: entra de novo na vila
	if m.mov.esc != null and m.h.morto <= 0.0:
		return # pendurado na parede: guarda quando sair dela
	if not agora and p.distance_to(_ultimo) < 1.0:
		return
	_ultimo = p
	var ry: float = m.mov.ry
	if _tarefa >= 0:
		WorkerThreadPool.wait_for_task_completion(_tarefa)
		_tarefa = -1
	var gravar := func():
		var cfg := ConfigFile.new()
		cfg.set_value("lugar", "x", snappedf(p.x, 0.01))
		cfg.set_value("lugar", "y", snappedf(p.y, 0.01))
		cfg.set_value("lugar", "z", snappedf(p.z, 0.01))
		cfg.set_value("lugar", "ry", snappedf(ry, 0.01))
		cfg.save(ARQUIVO)
	if agora:
		gravar.call()
	else:
		_tarefa = WorkerThreadPool.add_task(gravar)
