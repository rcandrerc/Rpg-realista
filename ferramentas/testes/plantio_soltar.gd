extends SceneTree
# Árvore plantada longe sai do celular (André 2026-12-23: "tirar o limite mas sem afetar performance"): o servidor manda
# [id, 0] quando ela fica a mais de VISAO.plantaSai m (server/visao.js) e plantio.gd soltar() tira o nó e o coletável na
# hora; na volta ela vem de novo. Confere com os modelos de verdade (arv_*.glb):
# (1) [id, 0] tira a árvore, o nó e o coletável, e os nós da cena voltam ao que eram;
# (2) mandada de novo, volta igual;
# (3) cortada ([id]) e o [id, 0] chegando antes do toco sumir: nada quebra;
# (4) 500 árvores: quanto custa pôr e tirar no PC (só para registro).
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/plantio_soltar.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

class Queda extends RefCounted:
	var caidas := {}
	var partes := {}
	func registrar_partes(x: float, z: float, p: Array) -> void:
		partes[Vector2i(roundi(x * 100), roundi(z * 100))] = p
	func caida(id: String) -> bool:
		return caidas.has(id)
	func derrubar(o, _q, _x) -> void:
		caidas[o.id] = true
	func tirar(id: String, x: float, z: float, p = null) -> void:
		var k := Vector2i(roundi(x * 100), roundi(z * 100))
		if p == null or partes.get(k) == p:
			partes.erase(k)
		caidas.erase(id)

class Trabalho extends RefCounted:
	var queda := Queda.new()
	var por_id := {}
	func registrar(o: Dictionary) -> void:
		por_id[o.id] = o
	func esquecer(o: Dictionary) -> void:
		if por_id.get(o.id) == o:
			por_id.erase(o.id)
		else:
			por_id.erase(o.id) # igual ao trabalho.gd (apaga pelo id): o teste pega se o toco velho apagar a nova

class Terreno extends RefCounted:
	signal chao_mudou(areas)
	func altura(_x: float, _z: float) -> float:
		return 0.0

class P_ extends RefCounted:
	var dados := {}

class Principal extends Node3D:
	var terreno := Terreno.new()
	var trabalho := Trabalho.new()
	var P := P_.new()
	var tempo := 0.0
	var heroi = null
	var _malhas_mata := {}

func _initialize() -> void:
	_rodar.call_deferred()

func nos() -> int:
	return int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT))

func _rodar() -> void:
	await process_frame
	var m := Principal.new()
	m.P.dados = JSON.parse_string(FileAccess.get_file_as_string("res://dados/dados.json")) if FileAccess.file_exists("res://dados/dados.json") else {}
	root.add_child(m)
	var pl = load("res://plantio.gd").new(m)
	m.add_child(pl)
	pl.set_process(false)
	await process_frame
	var n0 := nos()
	pl.atualizar([["p1", "carvalho", 10.0, 10.0, 0.0, 1.0, 0.0], ["p2", "macieira", 20.0, 10.0, 0.0, 1.0, 0.0]])
	ok(pl.arvores.size() == 2 and m.trabalho.por_id.has("p1") and nos() > n0, "duas árvores postas (nós %d -> %d)" % [n0, nos()])
	var no1 = pl.arvores.p1.no
	pl.atualizar([["p1", 0], ["p2", 0]])
	await process_frame
	ok(pl.arvores.is_empty() and m.trabalho.por_id.is_empty() and not is_instance_valid(no1), "[id, 0]: saem a árvore, o nó e o coletável")
	ok(nos() == n0, "os nós voltam ao que eram (%d)" % nos())
	ok(m.trabalho.queda.partes.is_empty(), "o lugar na queda fica livre")
	pl.atualizar([["p1", "carvalho", 10.0, 10.0, 0.0, 1.0, 0.0]])
	ok(pl.arvores.has("p1") and m.trabalho.por_id.has("p1"), "mandada de novo, volta")
	# cortada ([id]) e, antes de o toco sumir, o [id, 0] de longe: nada quebra, e o toco some no tempo dele
	var no_c = pl.arvores.p1.no
	pl.atualizar([["p1"]])
	ok(m.trabalho.queda.caida("p1") and not pl.arvores.has("p1"), "[id]: cai")
	pl.atualizar([["p1", 0]])
	await create_timer(pl.TOCO_FICA + 0.5).timeout
	ok(not is_instance_valid(no_c) and not m.trabalho.por_id.has("p1") and nos() == n0, "o toco some no tempo dele, sem erro (nós %d)" % nos())
	# 500 árvores: pôr e tirar
	var l: Array = []
	var tipos := ["carvalho", "pinheiro", "betula", "macieira", "cerejeira"]
	for i in 500:
		l.append(["q%d" % i, tipos[i % 5], float(i % 25) * 4.0, float(i / 25) * 4.0, 0.0, 1.0, 0.0])
	var t0 := Time.get_ticks_usec()
	pl.atualizar(l)
	var t_por := Time.get_ticks_usec() - t0
	var n_cheio := nos()
	var s: Array = []
	for x in l:
		s.append([x[0], 0])
	t0 = Time.get_ticks_usec()
	pl.atualizar(s)
	var t_tirar := Time.get_ticks_usec() - t0
	await process_frame
	ok(pl.arvores.is_empty() and nos() == n0, "500 postas e soltas: nós %d -> %d -> %d" % [n0, n_cheio, nos()])
	print("PLANTIO_SOLTAR 500 árvores: pôr %.1f ms, tirar %.1f ms, %d nós por árvore; falhas=%d" % [t_por / 1000.0, t_tirar / 1000.0, (n_cheio - n0) / 500, falhas])
	quit(1 if falhas else 0)
