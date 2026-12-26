extends SceneTree
# Subida presa (André 2026-12-26: "o ping do jogo tá horrível, desconecta direto"): o que o celular manda não chega, mas o
# mundo segue chegando (subida_presa_proxy.mjs). O rede.gd de verdade tem que perceber, largar a conexão e voltar como o
# MESMO herói. Uso: ferramentas/motor/subida_presa.sh
var falhou := false
var motivos := []

func _ok(c: bool, m: String) -> void:
	print(("PRESA ok " if c else "PRESA FALHOU ") + m)
	if not c:
		falhou = true

func _initialize() -> void:
	_rodar()

func _esperar(cond: Callable, seg: float) -> bool:
	var t0 := Time.get_ticks_msec()
	while Time.get_ticks_msec() - t0 < seg * 1000.0:
		if cond.call():
			return true
		await process_frame
	return cond.call()

func _rodar() -> void:
	await process_frame
	var r: Node = load("res://rede.gd").new()
	root.add_child(r)
	r.servidor = OS.get_environment("RPG_SERVIDOR")
	r.sessao = OS.get_environment("RPG_SESSAO")
	r.caiu.connect(func(m): motivos.append(m))
	r.entrar_na_sala()
	_ok(await _esperar(func(): return r.conectado, 15.0), "entrou")
	var id: String = r.meu_id
	await _esperar(func(): return r.preso_ms > r.PRESO_LENTO_MS, 15.0)
	_ok(r.conectado and r.ping_ms >= r.PRESO_LENTO_MS, "subida presa: o ping na tela já sobe (%d ms)" % int(r.ping_ms))
	_ok(Time.get_ticks_msec() - r.ult_pacote_ms < 1000, "e o mundo segue chegando")
	_ok(await _esperar(func(): return not motivos.is_empty(), 15.0) and motivos == ["preso"], "largou a conexão presa (%s)" % [motivos])
	var t0 := Time.get_ticks_msec()
	while not r.conectado and Time.get_ticks_msec() - t0 < 15000: # como o online.gd: tenta de novo 1 s depois
		await _esperar(func(): return r.conectado, 1.0)
		if not r.conectado and r.ws == null:
			await r.religar()
	_ok(r.conectado and r.meu_id == id, "voltou como o mesmo herói em %d ms" % (Time.get_ticks_msec() - t0))
	await _esperar(func(): return r.voltas_ping.size() > 0 and r.preso_ms == 0 and r.ping_ms < 500, 5.0)
	_ok(r.conectado and r.ping_ms < 500 and r.soltas == 1 and r._ver_tipo_net() in [0, 1, 2], "ping normal de novo (%d ms), largou uma vez só" % int(r.ping_ms))
	r.fechar()
	quit(1 if falhou else 0)
