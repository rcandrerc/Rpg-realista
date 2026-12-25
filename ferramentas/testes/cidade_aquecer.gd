extends SceneTree
# A primeira cidade da sessão não faz a placa montar nada novo (Galaxy A15, app 6088, 2026-12-25: 2,8 s parado com ~21
# pipelines de uma vez): aquecer.gd monta escondido o que só a cidade usa e mostra tudo junto atrás da capa. Confere:
# (1) a terra arada e a estrada de aquecer têm o material e os dados de ponto das do jogo; o nome do clã e o Totem entram;
# (2) a gente dos prédios toda está na fila (menos em celular de pouca memória) e o "cidade_ver" vem depois de tudo;
# (3) aparece só com a capa na tela, por QUADROS_NA_TELA quadros, e some; sem a capa não aparece nunca.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/cidade_aquecer.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

class Online:
	var capa := Control.new()

class Principal extends Node3D:
	var P := {"dados": {"criador": {"corpos": [], "penteados": {}}}}
	var visual := "ruiva"
	var aparencia := {}
	var online = Online.new()
	var construcao = null
	var terreno = null
	var heroi = null
	var fx = null

class Constr extends RefCounted:
	var _modelos := {}
	var mt := StandardMaterial3D.new()
	func _mat_terra(_m: bool) -> StandardMaterial3D:
		return mt
	func _ruido(_x: float, _z: float) -> float:
		return 0.5

func formato(no: Node) -> Array: # [material, formato] da primeira malha de listas
	for mi in [no] + no.find_children("*", "MeshInstance3D", true, false):
		if mi is MeshInstance3D and mi.mesh is ArrayMesh:
			return [mi.material_override, mi.mesh.surface_get_format(0)]
	return []

func _initialize() -> void:
	var m := Principal.new()
	root.add_child(m)
	await process_frame
	m.construcao = Constr.new()
	var BC = load("res://base_cla.gd").new(m)
	var l: Array = BC.pecas_aquecer()
	var dados = JSON.parse_string(FileAccess.get_file_as_string("res://dados/habilidades.json"))
	m.P.dados.cidade = dados.cidade
	var raiz := Node3D.new()
	BC._terra_agora = true
	BC._terra_fazenda(raiz, m.construcao, {"x": 10.0, "z": 10.0, "ry": 0.0}, [])
	var de_terra := formato(raiz)
	var achou_terra := false
	var achou_estrada := false
	var achou_nome := false
	for no in l:
		var f := formato(no)
		if not f.is_empty() and f == de_terra:
			achou_terra = true
		if not f.is_empty() and f[0] == BC._mat_estrada:
			achou_estrada = true
		if no is Label3D:
			achou_nome = true
	ok(not de_terra.is_empty() and achou_terra, "a terra arada tem o material e o formato da fazenda do jogo")
	ok(achou_estrada, "um pedaço da estrada entra")
	ok(achou_nome, "o nome do clã entra")
	var tt: Script = load("res://totem.gd")
	ok(tt.get_script_method_list().any(func(f): return f.name == "pecas_aquecer"), "o Totem tem as peças de aquecer")
	# a fila
	var A = load("res://aquecer.gd").new(m)
	m.add_child(A)
	A.set_process(false)
	A._preparar_corpos()
	var fila: Array = A._fila_corpos.map(func(p): return str(p[0]))
	var gente: int = fila.count("gente")
	var esperado: int = 0 if A.memoria_pouca() else BC.ROUPA_OFICIO.size() + 3
	ok(gente == esperado, "a gente dos prédios toda na fila (%d)" % gente)
	ok(fila.count("cidade") == 3 and fila.find("cidade_ver") > fila.rfind("cidade") and fila.find("cidade_ver") > fila.rfind("gente"), "mostra depois de montar tudo")
	# mostrar
	var cam := Camera3D.new()
	m.add_child(cam)
	cam.current = true
	for no in l:
		A._guarda_cidade().add_child(no)
	var g: Node3D = A._cid_no
	ok(not g.visible, "montado escondido")
	var vistos := 0
	while not A._ver_cidade():
		if g.visible:
			vistos += 1
		await process_frame
	ok(vistos == A.QUADROS_NA_TELA, "na tela por %d quadros atrás da capa" % vistos)
	await process_frame
	ok(not is_instance_valid(g), "some depois")
	A._cid_q = 0
	A._guarda_cidade().add_child(Node3D.new())
	g = A._cid_no
	m.online.capa.visible = false
	ok(A._ver_cidade() and not g.visible, "sem a capa não aparece nada")
	print("CIDADE_AQUECER ", "ok" if falhas == 0 else "FALHOU %d" % falhas)
	quit(1 if falhas > 0 else 0)
