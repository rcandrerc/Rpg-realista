extends SceneTree
# Cidade viva, parte 1 (André 2026-12-18): moradores na rua da cidade (godot-prototipo/cidade_viva.gd). Confere, com uma
# cidade de mentira (os tamanhos de prédio do dados/habilidades.json de verdade):
# - quantos corpos (1 a cada 4 moradores, no máximo 6), oficinas prontas primeiro, Carga certa de cada oficina;
# - prédio em obra ou em ruína não tem trabalhador; Casa do Governador em obra: ninguém na rua;
# - nenhum caminho passa por dentro de prédio (Casa do Governador ou outro), em várias idas e voltas sorteadas;
# - longe da cidade (mais de PERTO m) não escolhe cidade nenhuma.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/cidade_viva.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

class Falso:
	var P = {"dados": {}}
	var base_cla = {"bases": []}
	var heroi: Node3D = null
	var mundo_dg = null
	var terreno = null
	var transporte = null

func _initialize() -> void:
	var dados = JSON.parse_string(FileAccess.get_file_as_string("res://dados/habilidades.json"))
	var F := Falso.new()
	F.P = {"dados": dados}
	F.heroi = Node3D.new()
	var Pd: Dictionary = dados.cidade.predios
	var cx := 100.0
	var cz := -50.0
	# [t, x, z, r, obra, vida]
	var pr := [["lenhador", cx + 20, cz - 15, 1, 0, 100], ["pescador", cx - 22, cz + 10, 3, 0, 90], ["pedreira", cx + 5, cz - 25, 0, 2.5, 100],
		["casa", cx + 14, cz + 16, 2, 0, 100], ["casa", cx - 14, cz + 18, 2, 0, 100], ["casa", cx + 22, cz + 4, 1, 0, 0], ["poco", cx - 4, cz + 20, 2, 0, 100]]
	var B := {"k": "jteste", "x": cx, "z": cz, "cid": {"mor": 30, "raio": 38, "pr": pr}}
	F.base_cla.bases = [B]
	var V = load("res://cidade_viva.gd").new(F)
	F.heroi.position = Vector3(cx + 10, 0, cz + 10)
	V._escolher_cidade()
	ok(V._k == "jteste", "herói perto: a cidade fica viva")
	ok(V._papeis.size() == 6, "30 moradores: 6 corpos (máximo) (%d)" % V._papeis.size())
	var cargas := []
	for P in V._papeis:
		cargas.append(str(P[3]))
	ok(cargas.count("cid_madeira") == 1 and cargas.count("cid_comida") == 1, "Lenhador e Pescador prontos: um com madeira e um com comida %s" % str(cargas))
	ok(cargas.count("cid_pedra") == 0, "Pedreira em obra: ninguém leva pedra")
	ok(str(V._papeis[0][0]) == "oficina" and str(V._papeis[2][0]) == "lazer", "oficinas primeiro, depois quem passeia")
	# nenhum caminho por dentro de prédio
	var dentro := 0
	var pontos := 0
	var rets := [Rect2(cx - 7.25, cz - 6.5, 14.5, 11.5)]
	for p in pr:
		var T: Dictionary = Pd.get(str(p[0]), {})
		var w := float(T.get("w", 4)) / 2.0
		var d := float(T.get("d", 4)) / 2.0
		if int(p[3]) & 1:
			var t := w
			w = d
			d = t
		rets.append(Rect2(float(p[1]) - w + 0.2, float(p[2]) - d + 0.2, w * 2.0 - 0.4, d * 2.0 - 0.4))
	var rng := RandomNumberGenerator.new()
	rng.seed = 1218
	for k in 60:
		var P: Array = V._papeis[k % V._papeis.size()]
		var a: Vector3 = P[1] if k % 2 == 0 else P[2]
		var b: Vector3 = P[2] if k % 2 == 0 else P[1]
		b += Vector3(rng.randf_range(-1.4, 1.4), 0, rng.randf_range(-1.4, 1.4))
		var rota: Array = V._rota(a, b)
		for i in range(1, rota.size()):
			var q: Vector3 = rota[i - 1]
			var e: Vector3 = rota[i]
			for s in 11: # o trecho inteiro, de 10 em 10%
				var x: Vector3 = q.lerp(e, s / 10.0)
				pontos += 1
				for R in rets:
					if R.has_point(Vector2(x.x, x.z)):
						dentro += 1
	ok(pontos > 200 and dentro == 0, "nenhum trecho dentro de prédio (%d pontos, %d dentro)" % [pontos, dentro])
	# ruas pintadas (André 2026-12-19): o caminho prefere a rua; o caminho fica guardado e a rua nova refaz a grade
	var a0 := Vector3(cx - 24, 0, cz + 30)
	var b0 := Vector3(cx + 24, 0, cz + 30)
	var reto: Array = V._rota(a0, b0)
	var ch := []
	for i in range(-12, 13): # rua de terra em U: desce 6 m, corre, sobe (quadrados de 2 m)
		ch.append_array([i, 18, 1])
	for j in range(15, 18):
		ch.append_array([-12, j, 1, 12, j, 1])
	B.cid["chao"] = ch
	V._escolher_cidade()
	ok(V.ruas > 80, "a rua pintada entra na grade (%d células)" % V.ruas)
	var pela_rua: Array = V._rota(a0, b0)
	var no_u := 0
	for q in pela_rua:
		if float(q.z) > cz + 33.0:
			no_u += 1
	ok(no_u >= 2, "com rua: o caminho desce pela rua (%d cantos lá embaixo; sem rua eram %d pontos)" % [no_u, reto.size()])
	ok(V._rotas.size() >= 1 and V._rota(a0, b0) == pela_rua, "o mesmo caminho de novo vem guardado (sem refazer a conta)")
	B.cid.erase("chao")
	V._escolher_cidade()
	ok(V.ruas == 0 and V._rotas.is_empty(), "rua apagada: grade refeita e caminhos guardados limpos")
	# poucos moradores e Casa do Governador em obra
	B.cid.mor = 5
	V._escolher_cidade()
	ok(V._papeis.size() == 2, "5 moradores: 2 corpos (%d)" % V._papeis.size())
	B.cid["gov"] = {"m": {}}
	V._escolher_cidade()
	ok(V._papeis.is_empty(), "Casa do Governador em obra: ninguém na rua")
	B.cid.erase("gov")
	F.heroi.position = Vector3(cx + 200, 0, cz)
	V._escolher_cidade()
	ok(V._k == "", "herói longe: nenhuma cidade viva")
	# os circuitos das oficinas (André 2026-12-19): o lugar de bater fica fora da casa e o de arrumar lá dentro, a casa de
	# cada uma tem porta e o caminho entra por ela; o cuidador do celeiro não aparece também como morador
	var dentro_d: Dictionary = dados.cidade.dentro
	for tp in V.CIRCUITO:
		var D: Dictionary = dentro_d[str(Pd[tp].m)]
		var cxa: Array = D.get("caixa", [0.0, 0.0, float(D.meio[0]), float(D.meio[1])])
		var dentro_da := func(q: Array) -> bool: return absf(float(q[0]) - float(cxa[0])) < float(cxa[2]) and absf(float(q[1]) - float(cxa[1])) < float(cxa[3])
		for E in V.CIRCUITO[tp]:
			ok(not E.ida.is_empty(), "%s: toda etapa tem para onde ir" % tp)
			var fim: Array = E.ida[-1]
			if str(E.faz) == "bate":
				ok(not dentro_da.call(fim), "%s: bate do lado de fora (%s)" % [tp, str(fim)])
			elif tp != "celeiro":
				ok(dentro_da.call(fim), "%s: arruma lá dentro (%s)" % [tp, str(fim)])
			# entre um ponto dentro e um fora o caminho passa pela porta (x dentro do vão)
			for j in range(1, E.ida.size()):
				var q0: Array = E.ida[j - 1]
				var q1: Array = E.ida[j]
				if dentro_da.call(q0) != dentro_da.call(q1):
					var p0: Array = D.porta
					ok(float(q0[0]) > float(p0[0]) and float(q0[0]) < float(p0[1]) and float(q1[0]) > float(p0[0]) and float(q1[0]) < float(p0[1]), "%s: entra e sai pela porta (%s -> %s)" % [tp, str(q0), str(q1)])
	print("CIDADE_VIVA ", "ok" if falhas == 0 else "FALHOU %d" % falhas)
	quit(1 if falhas > 0 else 0)
