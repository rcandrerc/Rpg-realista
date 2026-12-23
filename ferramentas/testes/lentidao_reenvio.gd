extends SceneTree
# Queda da linha (André 23/12, app 5606): os registros de lentidão feitos antes e durante a queda voltam a ser mandados
# quando a sala volta (lentidao.gd _seguir_linha), marcados reenvio = 1 e com a idade; sem queda, nada é mandado de novo.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/lentidao_reenvio.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

class Rede extends RefCounted:
	var conectado := true
	var mandados: Array = []
	func enviar(tipo: String, dados = null) -> void:
		if conectado:
			mandados.append([tipo, dados])

class Online extends RefCounted:
	var rede := Rede.new()

class Principal extends Node:
	var online := Online.new()

func _initialize() -> void:
	var m := Principal.new()
	var L = load("res://lentidao.gd").new(m) # fora da árvore: só as funções da linha
	var r: Rede = m.online.rede
	L._seguir_linha()
	for i in 3:
		L._guardar_recente({"tipo": "resumo", "min": i})
	L._seguir_linha()
	ok(r.mandados.is_empty(), "linha ligada sem queda: nada mandado de novo")
	r.conectado = false
	L._seguir_linha()
	L._guardar_recente({"quando": 99, "ping": 5000}) # feito com a linha caída
	L._seguir_linha()
	ok(r.mandados.is_empty(), "linha caída: nada sai")
	r.conectado = true
	L._seguir_linha()
	ok(r.mandados.size() == 4, "sala voltou: os 4 registros guardados vão de novo (%d)" % r.mandados.size())
	var todos := true
	for x in r.mandados:
		todos = todos and x[0] == "lentidao" and x[1].get("reenvio") == 1 and x[1].has("idade") and x[1].has("ap")
	ok(todos, "marcados reenvio = 1, com idade e aparelho")
	ok(r.mandados[3][1].get("ping") == 5000, "o da queda também (ping 5000)")
	L._seguir_linha()
	ok(r.mandados.size() == 4, "uma vez só por volta")
	for i in 60:
		L._guardar_recente({"min": i})
	ok(L._recentes.size() == L.REENVIO_MAX, "guarda no máximo %d" % L.REENVIO_MAX)
	L.free()
	m.free()
	print("LENTIDAO_REENVIO falhas=", falhas)
	quit(1 if falhas else 0)
