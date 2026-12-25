extends SceneTree
# A gente da cidade nasce um passo por quadro (godot-prototipo/cidade_viva.gd _vez e _corpo). No app 6082 o Galaxy A15 parava
# 3,9 s ao chegar numa cidade: todos os corpos, plantas e cavalos nasciam no mesmo quadro. Confere, com uma cidade de
# mentira que tem os 7 ofícios:
# - cada quadro faz um passo só, e no fim os 7 estão de pé, no lugar e visíveis;
# - ninguém aparece antes de estar pronto;
# - quem vai embora no meio não deixa corpo pela metade.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/cidade_viva_passos.gd   (CI: scripts-godot.yml)
const OFICIOS := ["ferreiro", "loja", "cavalo", "leilao", "resetar", "alquimia", "guilda"]
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

class Base extends RefCounted:
	var bases := []
	func oficios_em(_B: Dictionary) -> Array:
		var l := []
		for i in OFICIOS.size():
			l.append({"funcao": OFICIOS[i], "p": Vector3(100.0 + i, 0.0, 50.0), "ry": 0.5})
		return l
	func roupa_oficio(_f: String) -> Array:
		return ["ruiva", {"veste": {}, "tinta": {"cabelo": 0x3a2a1e, "roupa": 0x2a3e6a, "calca": 0x2a2630}}]

class Falso extends Node3D:
	var P := {"dados": {}}
	var base_cla = Base.new()
	var heroi := Node3D.new()
	var mundo_dg = null
	var terreno = null
	var transporte = null
	var construcao = null
	var corpos := []
	func modelo(_nome: String) -> Node3D:
		var no := Node3D.new()
		no.add_child(Skeleton3D.new())
		add_child(no)
		corpos.append(no)
		return no
	func esqueleto(no: Node3D) -> Skeleton3D:
		return no.get_child(0)

func passos(V) -> int: # quantos passos de corpo já foram feitos
	var n: int = V.oficios_vivos.size() * 4
	for c in V._fazendo.values():
		n += int(c.e)
	return n

func _initialize() -> void:
	var F := Falso.new()
	root.add_child(F)
	F.add_child(F.heroi)
	F.base_cla.bases = [{"k": "jteste", "x": 100.0, "z": 50.0, "cid": {"raio": 38, "pr": []}}]
	F.heroi.position = Vector3(100, 0, 52)
	var V = load("res://cidade_viva.gd").new(F)
	F.add_child(V)
	V.set_process(false)
	await process_frame
	var antes := 0
	var pior := 0
	var cedo := false
	var quadros := 0
	while V.oficios_vivos.size() < OFICIOS.size() and quadros < 200:
		V._process(0.016)
		var n := passos(V)
		pior = maxi(pior, n - antes)
		antes = n
		quadros += 1
		var prontos := V.oficios_vivos.values().map(func(o): return o.no) as Array
		for no in F.corpos:
			if no.visible and not prontos.has(no):
				cedo = true
		await process_frame
	ok(V.oficios_vivos.size() == OFICIOS.size(), "os 7 ofícios nasceram (%d, em %d quadros)" % [V.oficios_vivos.size(), quadros])
	ok(pior == 1, "um passo por quadro (o pior fez %d)" % pior)
	ok(not cedo, "ninguém aparece antes de estar pronto")
	ok(F.corpos.size() == OFICIOS.size() and V._fazendo.is_empty(), "um corpo por ofício, nenhum sobrando")
	var no_lugar := true
	for i in OFICIOS.size():
		var o: Dictionary = V.oficios_vivos.get(OFICIOS[i], {})
		if o.is_empty() or not o.no.visible or o.no.position.distance_to(Vector3(100.0 + i, 0.0, 50.0)) > 0.01:
			no_lugar = false
	ok(no_lugar, "cada um no lugar dele e visível")
	# de novo, mas indo embora no meio
	for o in V.oficios_vivos.values():
		o.no.free()
	V.oficios_vivos.clear()
	F.corpos.clear()
	V._olha_casa = 0.0
	for i in 2:
		V._process(0.016)
		await process_frame
	ok(V._fazendo.size() == 1, "um corpo pela metade")
	F.heroi.position = Vector3(400, 0, 52)
	V._olha = 0.0
	V._process(0.016)
	await process_frame
	await process_frame
	ok(V._fazendo.is_empty() and not is_instance_valid(F.corpos[0]), "foi embora no meio: o corpo pela metade some")
	print("CIDADE_VIVA_PASSOS ", "ok" if falhas == 0 else "FALHOU %d" % falhas)
	quit(1 if falhas > 0 else 0)
