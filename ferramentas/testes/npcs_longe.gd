extends SceneTree
# Mundo por pedaços, parte 6 (2026-12-15): os NPCs fixos longe da vila inicial (os mestres de pack do mundo grande) só
# ganham corpo perto do herói, como a gente das mini vilas (main.npc_so_de_perto -> npcs_vila -> npcs_das_vilas).
# Confere com o mundo.json de verdade:
# (1) quem fica na entrada (vila inicial, guardião, Joca da lenha) e quem passa a nascer de perto (os mestres longe);
# (2) as fichas dos mercadores de pack (main.npcs_pack) têm todos os mercadores, na ordem de antes, e a posição é
#     exatamente a do corpo (Vector3 de 32 bits);
# (3) a lista "quanto cada mercador paga" (transporte.destinos_mercador) e "de onde veio o pack" (transporte._onde),
#     feitas agora pelas fichas, dão os mesmos números e nomes da conta antiga, que usava o corpo de cada mercador;
# (4) nenhum código lê o corpo (m.npcs) para achar mercador de pack longe.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/npcs_longe.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

class FalsoP:
	var prog := {}
	var dados := {}
	func prof_nivel(_k: String) -> int:
		return 7

class FalsoM:
	var P = FalsoP.new()
	var mundo := {}
	var npcs := []
	var npcs_pack := []

func _initialize() -> void:
	var Main = load("res://main.gd")
	var mundo: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	var lista: Array = mundo.get("npcs", [])
	# (1)
	var na_entrada := []
	var de_perto := []
	for n in lista:
		if n.get("vila") != null:
			continue
		if Main.npc_so_de_perto(n):
			de_perto.append(str(n.id))
		else:
			na_entrada.append(str(n.id))
	print("entrada: ", na_entrada)
	print("de perto: ", de_perto)
	for id in ["lider", "ferreiro", "curandeira", "comerciante", "guardiao", "reset", "recrutador", "m_lenha"]:
		ok(id in na_entrada, "%s continua nascendo na entrada" % id)
	for id in ["m_pedra", "m_metal", "m_horta", "m_couro", "m_abobora", "m_obsid", "m_brasa", "m_sal"]:
		ok(id in de_perto, "%s só nasce perto do herói" % id)
	for n in lista:
		if n.get("vila") != null:
			ok(Main.npc_so_de_perto(n), "gente de mini vila segue de perto (%s)" % n.id)
			break
	# (2)
	var fichas: Array = Main.fichas_pack(lista)
	var ids_antes := []
	for n in lista:
		if str(n.get("funcao", "")) == "pack":
			ids_antes.append(str(n.id))
	var ids_fichas := []
	for f in fichas:
		ids_fichas.append(str(f.id))
	ok(ids_fichas == ids_antes and ids_fichas.size() >= 12, "fichas de pack: %d mercadores, mesma ordem" % ids_fichas.size())
	var corpos := {} # o que o corpo teria (criar_npc: position = Vector3(float(x), 0, float(z)))
	var pos_igual := true
	for n in lista:
		if str(n.get("funcao", "")) == "pack":
			var no := Node3D.new()
			no.position = Vector3(float(n.x), 0, float(n.z))
			corpos[str(n.id)] = {"id": str(n.id), "nome": str(n.nome), "funcao": "pack", "info": n, "no": no}
	for f in fichas:
		var no: Node3D = corpos[f.id].no
		if no.position.x != f.x or no.position.z != f.z:
			pos_igual = false
			print("  posição diferente ", f.id)
	ok(pos_igual, "posição da ficha = posição do corpo, bit a bit")
	# (3) as contas de antes (pelos corpos) e as de agora (pelas fichas)
	var Tr = load("res://transporte.gd")
	var dados: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://dados/habilidades.json"))
	var m := FalsoM.new()
	m.mundo = mundo
	m.npcs_pack = fichas
	m.P.dados = dados
	var t = Tr.new(m)
	t.PK = dados.get("packs", {})
	t.PR = dados.get("packRegras", {})
	ok(not t.PK.is_empty(), "tabela de packs carregada (%d)" % t.PK.size())
	var contas := 0
	var iguais := 0
	for f in fichas:
		var n: Dictionary = corpos[f.id]
		var k := str(n.info.get("merch", ""))
		if not t.PK.has(k):
			continue
		var antes := []
		var nx: float = n.no.position.x
		var nz: float = n.no.position.z
		for id in corpos:
			var o: Dictionary = corpos[id]
			if o == n:
				continue
			var qd: float = t.queda(str(o.id), k)
			antes.append({"nome": str(o.nome).get_slice(",", 0), "valor": int(round(t.preco({"k": k, "ox": nx, "oz": nz}, o.no.position.x, o.no.position.z) * qd)), "queda": 1.0 - qd})
		antes.sort_custom(func(a, b): return a.valor > b.valor)
		var agora: Array = t.destinos_mercador(n)
		contas += 1
		if agora == antes:
			iguais += 1
		else:
			print("  diferente em ", f.id, "\n   antes ", antes, "\n   agora ", agora)
		# de onde veio: um pack feito do lado do mercador, e um longe de todos
		for pk in [{"k": k, "ox": nx + 3.0, "oz": nz - 2.0}, {"k": k, "ox": nx + 500.0, "oz": nz}]:
			var melhor := "perto daqui"
			var dm := 30.0
			for id in corpos:
				var o: Dictionary = corpos[id]
				var d := Vector2(o.no.position.x - float(pk.ox), o.no.position.z - float(pk.oz)).length()
				if d < dm:
					dm = d
					melhor = str(o.nome).get_slice(",", 0)
			contas += 1
			if t._onde(pk) == melhor:
				iguais += 1
			else:
				print("  origem diferente ", pk, " antes ", melhor, " agora ", t._onde(pk))
	ok(contas > 30 and iguais == contas, "preços por mercador e origem do pack iguais aos de antes (%d de %d)" % [iguais, contas])
	for c in corpos.values():
		c.no.free()
	t.free()
	# (4)
	var fontes := {"minimapa.gd": "func mercadores_pack", "transporte.gd": "func destinos_mercador"}
	for arq in fontes:
		var s := FileAccess.get_file_as_string("res://" + arq)
		var i := s.find(fontes[arq])
		var corpo := s.substr(i, s.find("\nfunc ", i + 5) - i)
		ok(i >= 0 and corpo.contains("m.npcs_pack") and not corpo.contains("in m.npcs:"), "%s: mercadores pelas fichas" % fontes[arq])
	var tr := FileAccess.get_file_as_string("res://transporte.gd")
	var io := tr.find("func _onde")
	ok(tr.substr(io, tr.find("\nfunc ", io + 5) - io).contains("m.npcs_pack"), "_onde pelas fichas")
	print("NPCS_LONGE falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)
