extends SceneTree
# Abertura lisa (André 2026-12-24: "tá bem bonita, mas tá dando umas travadinhas ainda"): atrás da animação o jogo montava
# ~2100 peças da entrada e rodava inteiro. No jogo de verdade (main.tscn, sem conta e sem servidor) confere:
# (1) do começo da animação ao fim nada é montado, o jogo fica parado e o mundo não é desenhado;
# (2) a música e a conexão seguem andando;
# (3) com o painel na tela tudo volta: jogo rodando, mundo desenhado, fila andando;
# (4) tocar em Entrar com o painel ainda aparecendo solta na hora, e a tela saindo da árvore nunca deixa o jogo preso.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/abertura_lisa.gd   (CI: scripts-godot.yml)
const LIMITE_MS := 240000
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		printerr("ok ", msg)
	else:
		falhas += 1
		printerr("FALHOU ", msg)

func _initialize() -> void:
	_rodar.call_deferred()

func _fim() -> void:
	# o motor às vezes trava ou cai ao fechar com o jogo ainda carregando no fundo (já era assim): o processo acaba aqui
	# mesmo e o CI olha a linha ABERTURA_LISA (printerr: sai na hora, sem ficar no buffer)
	printerr("ABERTURA_LISA ", "ok" if falhas == 0 else "%d falha(s)" % falhas)
	OS.kill(OS.get_process_id())

func _rodar() -> void:
	change_scene_to_file("res://main.tscn")
	while current_scene == null or current_scene.get("online") == null or current_scene.online.abertura == null:
		await process_frame
	var m = current_scene
	var on = m.online
	var a = on.abertura
	while not a._comecou and Time.get_ticks_msec() < LIMITE_MS:
		await process_frame
	await process_frame
	var fila: int = m._a_criar.size()
	var quadros := 0
	var parado := true
	var sem_mundo := true
	while not a.acabou and Time.get_ticks_msec() < LIMITE_MS:
		parado = parado and paused
		sem_mundo = sem_mundo and root.disable_3d
		quadros += 1
		await process_frame
	ok(a.acabou, "a animação chega ao fim com o jogo parado (%d quadros)" % quadros)
	ok(not m.npc_na_fila(), "moradores montados antes da animação ou no fim da fila")
	ok(fila > 0 and m._a_criar.size() == fila, "nada é montado durante a animação (fila %d -> %d)" % [fila, m._a_criar.size()])
	ok(parado, "jogo parado do começo ao fim da animação")
	ok(sem_mundo, "mundo escondido não é desenhado")
	ok(on.rede.can_process() and m.musica.can_process(), "conexão e música seguem andando")
	ok(on.painel.can_process(), "botões do painel respondem enquanto ele aparece")
	ok(a.medida.ab_quadros >= quadros - 2 and a.medida.ab_quadros > 0, "medida da animação para o registro da entrada: %s" % a.medida)
	var t0 := Time.get_ticks_msec()
	while paused and Time.get_ticks_msec() - t0 < 5000:
		await process_frame
	ok(not paused and not root.disable_3d, "painel na tela: jogo e mundo de volta")
	ok(is_equal_approx(on.painel.modulate.a, 1.0), "painel inteiro na tela")
	for i in 3:
		await process_frame
	ok(m._a_criar.size() < fila, "a fila da entrada volta a andar (%d)" % m._a_criar.size())
	# tocou em Entrar com o painel ainda aparecendo
	a.acabou = false
	on._segurar_jogo(true)
	ok(paused, "segura de novo")
	a.acabou = true
	on.cobrir("Entrando…")
	ok(not paused and not root.disable_3d, "Entrar solta o jogo na hora")
	# a capa saiu, ou a tela saiu da árvore
	a.acabou = false
	on._segurar_jogo(true)
	on._abertura_comecou()
	on.capa.visible = false
	ok(not paused and not root.disable_3d, "capa fora: jogo solto")
	on.capa.visible = true
	on._segurar_jogo(true)
	on._abertura_comecou()
	ok(paused and root.disable_3d, "segura com a capa de volta")
	on.get_parent().remove_child(on)
	ok(not paused and not root.disable_3d, "tela fora da árvore: jogo solto")
	on.free()
	_fim()
