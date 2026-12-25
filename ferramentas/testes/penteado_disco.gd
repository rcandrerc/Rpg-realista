extends SceneTree
# Cabelo encaixado guardado no celular (André 2026-12-25, Poco: o "Ver menu" do recruta travava 500-800 ms na primeira
# vez, ap:cabelo 280-370 ms). penteado.gd _montar grava o resultado em user://penteado_feito/ e da próxima vez lê.
# Confere com os cabelos do repositório (cabelos/vc*.glb, doador num, cabeça de outro):
# (1) o lido do disco é igual, byte a byte, ao feito na conta (vértices, normais, cores, ossos, pesos, UV, triângulos,
#     nome, material, molas e comprimento); (2) ler custa bem menos que fazer; (3) outra cabeça (rosto maior) não usa o
#     arquivo da primeira; (4) arquivo estragado não quebra: faz a conta de novo.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/penteado_disco.gd   (CI: scripts-godot.yml)
const Penteado = preload("res://penteado.gd")
var falhas := 0
func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func limpar() -> void:
	var d := DirAccess.open(Penteado.PASTA_DISCO)
	if d:
		for f in d.get_files():
			d.remove(f)

func arquivos() -> int:
	var d := DirAccess.open(Penteado.PASTA_DISCO)
	return d.get_files().size() if d else 0

func iguais(a: Array, b: Array) -> bool:
	if a.size() != b.size() or a.is_empty():
		return false
	for i in a.size():
		var m1: ArrayMesh = a[i][0]
		var m2: ArrayMesh = b[i][0]
		if m1.surface_get_name(0) != m2.surface_get_name(0) or m1.surface_get_material(0) != m2.surface_get_material(0):
			return false
		if var_to_bytes(m1.get_meta("juntas", [])) != var_to_bytes(m2.get_meta("juntas", [])) or m1.get_meta("pontas_comp") != m2.get_meta("pontas_comp"):
			return false
		var x1 := m1.surface_get_arrays(0)
		var x2 := m2.surface_get_arrays(0)
		for k in [Mesh.ARRAY_VERTEX, Mesh.ARRAY_NORMAL, Mesh.ARRAY_COLOR, Mesh.ARRAY_TEX_UV, Mesh.ARRAY_INDEX, Mesh.ARRAY_BONES, Mesh.ARRAY_WEIGHTS]:
			if var_to_bytes(x1[k]) != var_to_bytes(x2[k]):
				print("  diferente: array ", k)
				return false
	return true

func _initialize() -> void:
	limpar()
	var alvo: Node3D = load("res://cabelos/vc2.glb").instantiate()
	var esq: Skeleton3D = Penteado._esqueleto(alvo)
	var rosto: MeshInstance3D = Penteado._rosto(alvo)
	Penteado._montar("vc1", esq, rosto) # aquece (modelo do doador na memória, como o aquecer.gd faz na entrada)
	Penteado.esperar_gravacoes()
	limpar()
	var t0 := Time.get_ticks_usec()
	var feito = Penteado._montar("vc1", esq, rosto)
	var t_conta := Time.get_ticks_usec() - t0
	Penteado.esperar_gravacoes()
	ok(arquivos() == 1, "a conta gravou um arquivo (%d)" % arquivos())
	t0 = Time.get_ticks_usec()
	var lido = Penteado._montar("vc1", esq, rosto)
	var t_disco := Time.get_ticks_usec() - t0
	Penteado.esperar_gravacoes()
	ok(arquivos() == 1, "lido do disco não grava de novo")
	ok(iguais(feito, lido), "o lido do disco é igual ao feito na conta (%d malhas)" % (feito as Array).size())
	ok(t_disco * 3 < t_conta, "ler custa bem menos que fazer (%.1f ms contra %.1f)" % [t_disco / 1000.0, t_conta / 1000.0])
	print("PENTEADO_DISCO conta %.1f ms, disco %.1f ms" % [t_conta / 1000.0, t_disco / 1000.0])
	# outra cabeça: rosto 3% maior (outro mapa) faz a conta e grava outro arquivo
	var r2 := rosto.duplicate() as MeshInstance3D
	alvo.add_child(r2)
	var am: ArrayMesh = rosto.mesh
	var arr := am.surface_get_arrays(0)
	var V: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	for i in V.size():
		V[i] *= 1.03
	arr[Mesh.ARRAY_VERTEX] = V
	var nova := ArrayMesh.new()
	nova.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	nova.surface_set_name(0, am.surface_get_name(0))
	rosto.mesh = nova
	r2.free()
	var outro = Penteado._montar("vc1", esq, rosto)
	Penteado.esperar_gravacoes()
	ok(arquivos() == 2 and not iguais(outro, lido), "outra cabeça: conta nova e outro arquivo (%d)" % arquivos())
	# arquivo estragado: faz a conta de novo, igual
	var d := DirAccess.open(Penteado.PASTA_DISCO)
	for f in d.get_files():
		var g := FileAccess.open(Penteado.PASTA_DISCO + f, FileAccess.WRITE)
		g.store_string("estragado")
		g.close()
	var de_novo = Penteado._montar("vc1", esq, rosto)
	Penteado.esperar_gravacoes()
	ok(iguais(de_novo, outro), "arquivo estragado: faz a conta de novo, igual")
	limpar()
	alvo.free()
	print("PENTEADO_DISCO falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)
