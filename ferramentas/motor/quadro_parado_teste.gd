extends SceneTree
# Quadro parado atrás da capa (Firebase 2026-12-07: no Galaxy A15 e no S9 o 1º e o 2º toque em Entrar davam "O servidor
# não respondeu" e só o 3º entrava). Na primeira abertura esses celulares davam UM quadro de 25 a 45 s logo depois do
# toque (o jogo montando tudo atrás da capa), e com o quadro parado ninguém mexia na conexão. Aqui o rede.gd de verdade
# entra no servidor local e o quadro para de propósito (OS.delay_msec), nas três horas que importam:
#  1) a conexão acabou de abrir (a resposta da sala ainda não foi lida): 30 s parado. O servidor manda um ping a cada 5 s
#     e derruba quem fica ~20 s sem responder;
#  2) logo depois do toque, com o pedido da sala no ar: 55 s parado. A vaga que a sala guarda vencia em 45 s;
#  3) já jogando, com o mundo chegando 20 vezes por segundo: 30 s parado.
# Nesses três a entrada tem que acabar conectada, sem nenhuma queda. E o contrário:
#  4) app no fundo (o Android pausa o jogo de propósito): 30 s parado. Aí a conexão tem que cair como sempre caiu (o
#     herói não fica no mundo com o jogador fora; na volta o jogo entra de novo em silêncio).
# Uso (projeto com cópias de rede.gd e msgpack.gd na raiz; ferramentas/motor/quadro_parado.sh monta tudo):
#   RPG_SERVIDOR=http://127.0.0.1:2567 RPG_SESSAO=... godot --headless --path PASTA -s quadro_parado_teste.gd
var falhou := false

func _ok(c: bool, m: String) -> void:
	print(("PARADO ok " if c else "PARADO FALHOU ") + m)
	if not c:
		falhou = true

func _initialize() -> void:
	_rodar()

func _rede() -> Node:
	var r: Node = load("res://rede.gd").new()
	root.add_child(r)
	r.servidor = OS.get_environment("RPG_SERVIDOR")
	r.sessao = OS.get_environment("RPG_SESSAO")
	r.set_meta("motivos", [])
	r.caiu.connect(func(m): r.get_meta("motivos").append(m))
	return r

func _esperar(cond: Callable, seg := 10.0) -> bool:
	var t0 := Time.get_ticks_msec()
	while Time.get_ticks_msec() - t0 < seg * 1000.0:
		if cond.call():
			return true
		await process_frame
	return cond.call()

# o quadro inteiro parado, como no celular fraco: nada do jogo roda (nem o _process do rede.gd)
func _parar(seg: float) -> void:
	print("PARADO quadro parado por %d s" % int(seg))
	OS.delay_msec(int(seg * 1000.0))

func _entrou(r: Node, nome: String) -> void:
	var m: Array = r.get_meta("motivos")
	_ok(await _esperar(func(): return r.conectado or not m.is_empty(), 20.0) and r.conectado and m.is_empty(), "%s: conectou (quedas: %s)" % [nome, m])
	await _esperar(func(): return false, 3.0) # um pouco de jogo depois
	_ok(r.conectado and m.is_empty(), "%s: segue conectado 3 s depois (quedas: %s)" % [nome, m])

func _sair(r: Node) -> void:
	r.fechar()
	r.queue_free()
	await _esperar(func(): return false, 2.0)

func _rodar() -> void:
	await process_frame
	# 1) a conexão acabou de abrir (a resposta da sala ainda não foi lida)
	var a := _rede()
	a.entrar_na_sala()
	_ok(await _esperar(func(): return a.ws != null), "1) a sala respondeu e a conexão começou a abrir")
	_parar(30.0)
	await _entrou(a, "1) parado 30 s com a conexão abrindo")
	await _sair(a)
	# 2) logo depois do toque, com o pedido da sala no ar
	var b := _rede()
	b.entrar_na_sala()
	_parar(55.0)
	await _entrou(b, "2) parado 55 s com o pedido da sala no ar")
	await _sair(b)
	# 3) já jogando, com o mundo chegando 20 vezes por segundo
	var c := _rede()
	c.entrar_na_sala()
	_ok(await _esperar(func(): return c.conectado, 15.0), "3) entrou sem parar")
	_parar(30.0)
	await _entrou(c, "3) parado 30 s jogando")
	await _sair(c)
	# 4) app no fundo: a guarda não segura a conexão
	var d := _rede()
	d.entrar_na_sala()
	_ok(await _esperar(func(): return d.conectado, 15.0), "4) entrou sem parar")
	d.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	_parar(30.0)
	d.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	var md: Array = d.get_meta("motivos")
	_ok(await _esperar(func(): return not md.is_empty(), 10.0), "4) no fundo a conexão caiu como antes (quedas: %s)" % [md])
	await _sair(d)
	quit(1 if falhou else 0)
