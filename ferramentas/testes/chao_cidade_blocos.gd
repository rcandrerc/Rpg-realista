extends SceneTree
# FPS 2026-12-24 (Poco do André, apps 5796/5803: pintando rua na própria cidade, cada pincelada parava o quadro 200-250 ms
# em b:forja_chaos): o chão pintado da cidade (base_cla.gd _malha_chao) sai em blocos de CHAO_BLOCO m guardados com a
# assinatura do que mexe em cada um. Confere:
# (1) depois de várias pinceladas (rua, pedrinha, grama, apagar) a malha com os blocos guardados sai IGUAL, número a número,
#     à malha feita do zero (sem nada guardado), nos três tipos;
# (2) uma pincelada refaz só os blocos em volta dela (os outros voltam do guardado) e sai bem mais rápida que do zero;
# (3) o chão de dentro do prédio continua sem rua (o prédio entra na assinatura do bloco: pôr o prédio refaz o bloco).
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/chao_cidade_blocos.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

class Prog:
	var dados := {"cidade": {"chao": {"grade": 2.0, "pincel": {"r": 1.4}}, "predios": {"casa": {}}}}

class Relevo:
	var n := 0
	func chao_relevo(x: float, z: float) -> float:
		n += 1
		return 2.0 + 0.6 * sin(x * 0.11) + 0.4 * cos(z * 0.07 + x * 0.03)

class Obras: # o que o _malha_chao pede do construcao.gd: as caixas dos prédios da cidade
	func _rets_sem_cidade(_B: Dictionary) -> Array:
		return []
	func _ret_cidade(_k: String, x: float, z: float, _r: int) -> Rect2:
		return Rect2(x - 3.0, z - 3.0, 6.0, 6.0)

func arrays(no: Node) -> Array:
	var r: Array = []
	for mi in no.get_children():
		var a: Array = (mi as MeshInstance3D).mesh.surface_get_arrays(0)
		r.append([a[Mesh.ARRAY_VERTEX], a[Mesh.ARRAY_TEX_UV2]])
	return r

func _initialize() -> void:
	var M = load("res://main.gd").new()
	M.mundo = {}
	M.P = Prog.new()
	M.terreno = Relevo.new()
	M.construcao = Obras.new()
	var BC = load("res://base_cla.gd").new(M)
	M.add_child(BC)
	var B := {"k": "cid1", "x": 400.0, "z": -300.0, "chao": {"y": 2.0}, "cid": {"pr": []}}
	# uma cidade com bastante rua: um T de quadrados de terra, uma praça de pedrinha e um caminho de pincel
	var lista: Array = []
	for i in range(-12, 13):
		lista.append_array([i, 0, 1])
	for j in range(1, 10):
		lista.append_array([0, j, 1])
	for i in range(3, 7):
		for j in range(3, 7):
			lista.append_array([i, j, 2])
	var pin: Array = []
	for i in range(-20, 21):
		pin.append_array([i, -9 + int(round(3.0 * sin(i * 0.3))), 1])
	# do zero
	var t0 := Time.get_ticks_usec()
	var n0 = BC._malha_chao(B, lista, pin, {})
	var us_zero := Time.get_ticks_usec() - t0
	var a0 := arrays(n0)
	ok(a0.size() == 2 and (a0[0][0] as PackedVector3Array).size() > 3000, "cidade com chão pintado (%d pontos de terra, %d µs do zero)" % [(a0[0][0] as PackedVector3Array).size(), us_zero])
	# pinceladas: rua nova na ponta, grama em cima da rua, pedrinha, apagar um quadrado
	var local := {}
	var pior := 0
	var passos := [["p30,-9", 1], ["p31,-9", 1], ["p32,-8", 1], ["p5,-9", 3], ["p-10,5", 2], ["4,4", 0], ["-12,0", 0], ["13,0", 1]]
	for ps in passos:
		local[ps[0]] = ps[1]
		var t1 := Time.get_ticks_usec()
		var n1 = BC._malha_chao(B, lista, pin, local)
		pior = maxi(pior, Time.get_ticks_usec() - t1)
		BC.remove_child(n1)
		n1.free()
	# a última com o guardado x do zero
	var n2 = BC._malha_chao(B, lista, pin, local)
	var a2 := arrays(n2)
	BC._chao_blocos.clear()
	var n3 = BC._malha_chao(B, lista, pin, local)
	var a3 := arrays(n3)
	ok(a2.size() == 3 and a2 == a3, "com os blocos guardados sai igual ao do zero, número a número (%d tipos)" % a2.size())
	ok(pior < us_zero, "pincelada %d µs x do zero %d µs" % [pior, us_zero])
	# só os blocos em volta da pincelada são refeitos (relevo lido só lá)
	M.terreno.n = 0
	local["p31,-10"] = 1
	BC._malha_chao(B, lista, pin, local)
	var lidas: int = M.terreno.n
	M.terreno.n = 0
	BC._chao_blocos.clear()
	BC._malha_chao(B, lista, pin, local)
	ok(lidas > 0 and lidas * 4 < M.terreno.n, "a pincelada leu o relevo %d vezes (do zero: %d)" % [lidas, M.terreno.n])
	# prédio em cima da rua: o bloco é refeito e o chão de dentro não leva rua
	B.cid.pr = [["casa", 400.0, -300.0, 0]]
	var n4 = BC._malha_chao(B, lista, pin, local)
	var a4 := arrays(n4)
	var dentro := 0
	for par in a4:
		var vs: PackedVector3Array = par[0]
		var u2: PackedVector2Array = par[1]
		for i in vs.size():
			if absf(vs[i].x - 400.0) < 2.5 and absf(vs[i].z + 300.0) < 2.5 and u2[i].x > BC.CHAO_ALEM:
				dentro += 1
	ok(dentro == 0, "dentro do prédio não tem rua (%d pontos pintados lá)" % dentro)
	BC._chao_blocos.clear()
	ok(arrays(BC._malha_chao(B, lista, pin, local)) == a4, "com o prédio: guardado igual ao do zero")
	# (4) a cidade que chega perto (André 2026-12-25, Poco: 441-446 ms num quadro em b:chao): com prazo por quadro
	# (_chao_prazo), os blocos saem em fatias e a malha só sai no fim, igual à feita de uma vez
	BC._chao_blocos.clear()
	var vezes := 0
	var pior_fatia := 0
	var n5 = null
	while n5 == null and vezes < 500:
		vezes += 1
		var tf := Time.get_ticks_usec()
		BC._chao_prazo = tf + 300
		n5 = BC._malha_chao(B, lista, pin, local)
		pior_fatia = maxi(pior_fatia, Time.get_ticks_usec() - tf)
	BC._chao_prazo = 0
	ok(n5 != null and vezes > 3, "em fatias: a malha saiu depois de %d quadros (pior quadro %d µs, de uma vez %d µs)" % [vezes, pior_fatia, us_zero])
	ok(n5 != null and arrays(n5) == a4, "em fatias sai igual à feita de uma vez, número a número")
	print("CHAO_CIDADE_BLOCOS falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)
