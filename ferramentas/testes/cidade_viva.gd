extends SceneTree
# Cidade viva (godot-prototipo/cidade_viva.gd; sem moradores desde André 2026-12-20). Confere, com uma cidade de mentira
# (os prédios do dados/habilidades.json de verdade):
# - nenhum morador; perto da cidade ela fica viva, longe (mais de PERTO m) não escolhe cidade nenhuma;
# - a fazenda planta o item que o dono escolheu para farmar;
# - os circuitos de quem trabalha nas oficinas: bate do lado de fora, arruma lá dentro, entra e sai pela porta.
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
	# [t, x, z, r, obra]
	var pr := [["lenhador", cx + 20, cz - 15, 1, 0], ["pedreira", cx + 5, cz - 25, 0, 2.5], ["fazenda", cx - 22, cz + 10, 3, 0], ["fazenda", cx + 22, cz + 10, 3, 0]]
	var B := {"k": "jteste", "x": cx, "z": cz, "cid": {"raio": 38, "pr": pr, "esc": [[3, "abobora"]]}}
	F.base_cla.bases = [B]
	var V = load("res://cidade_viva.gd").new(F)
	ok(not ("_gente" in V) and not ("_papeis" in V) and not V.has_method("_morador_da_casa"), "sem moradores na rua nem nas casas (André 2026-12-20)")
	F.heroi.position = Vector3(cx + 10, 0, cz + 10)
	V._escolher_cidade()
	ok(V._k == "jteste", "herói perto: a cidade fica viva")
	ok(V._cultivo_fazenda(pr[3]) == "abobora", "a fazenda planta o item escolhido para farmar (cid.esc)")
	ok(V._cultivo_fazenda(pr[2]) == str(dados.cidade.fazenda.get("padrao", "milho")), "sem escolha: o cultivo padrão")
	F.heroi.position = Vector3(cx + 200, 0, cz)
	V._escolher_cidade()
	ok(V._k == "", "herói longe: nenhuma cidade viva")
	# os circuitos das oficinas (André 2026-12-19): o lugar de bater fica fora da casa e o de arrumar lá dentro, a casa de
	# cada uma tem porta e o caminho entra por ela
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
