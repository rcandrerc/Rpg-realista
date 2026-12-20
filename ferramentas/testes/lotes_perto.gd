extends SceneTree
# Mundo por pedaços, parte 8 (2026-12-16): as peças dos terrenos e das bases dos clãs só têm nó com a câmera perto
# (construcao.gd olhar_lotes). Monta 90 terrenos espalhados pelo mapa de verdade (casa com fundação, paredes, porta,
# janela, baú com nome, fornalha acesa, cama, cerca e palete; os modelos de verdade de construcao3d/) duas vezes: como
# antes (pedacos_lotes = false, todas as peças com nó) e por pedaços. Confere:
# (1) na entrada só os terrenos perto ganham nó, e quanto custa cada jeito;
# (2) andando a pé, a cavalo e por teleporte: nenhum terreno que pode aparecer (a parede some a 108 m do centro dela)
#     fica sem nó em alguma peça (FALTA), nenhum longe fica com nó (SOBROU);
# (3) a peça acordada é igual à de antes: posição, giro, pilares, nome do baú, chama da fornalha; as portas abrem;
# (4) o servidor mexendo num terreno dormindo (peça nova, peça que sai) e depois ele acordando dá o mesmo de antes.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/lotes_perto.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func montar(pedacos: bool, M) -> Object:
	var C = load("res://construcao.gd").new(M)
	C.pedacos_lotes = pedacos
	C._carregar_modelos()
	return C

func eventos(T) -> Array:
	var g: Dictionary = T.mundo_g
	var x0: float = g.x0 + 60.0
	var z0: float = g.z0 + 60.0
	var x1: float = g.x0 + (int(g.nx) - 1) * 4.0 - 60.0
	var z1: float = g.z0 + (int(g.nz) - 1) * 4.0 - 60.0
	var rng := RandomNumberGenerator.new()
	rng.seed = 1216
	var l: Array = []
	var n := 0
	while l.size() < 90:
		# metade em grupos (bases dos clãs: vários terrenos juntos), metade solta
		var cx := roundf(rng.randf_range(x0, x1) / 2.0) * 2.0
		var cz := roundf(rng.randf_range(z0, z1) / 2.0) * 2.0
		var k := 1 if l.size() % 2 == 0 else 4
		for j in k:
			var ox := cx + (j % 2) * 16.0
			var oz := cz + (j / 2) * 16.0
			var pecas: Array = []
			var id := 0
			for i in 3:
				for kk in 3:
					pecas.append(["p%d" % id, "fundacao", ox + i * 2.0, oz + kk * 2.0, 0]); id += 1
			for i in 3:
				pecas.append(["p%d" % id, "porta" if i == 1 else "parede", ox + i * 2.0, oz - 1.0, 0]); id += 1
				pecas.append(["p%d" % id, "janela" if i == 1 else "parede", ox + i * 2.0, oz + 5.0, 2]); id += 1
				pecas.append(["p%d" % id, "parede", ox - 1.0, oz + i * 2.0, 1]); id += 1
				pecas.append(["p%d" % id, "parede", ox + 5.0, oz + i * 2.0, 3]); id += 1
			pecas.append(["p%d" % id, "bau", ox + 2.0, oz + 2.0, 0]); var bau := "p%d" % id; id += 1
			pecas.append(["p%d" % id, "fornalha", ox + 4.0, oz + 4.0, 1]); var forno := "p%d" % id; id += 1
			pecas.append(["p%d" % id, "cama", ox, oz + 4.0, 2]); id += 1
			pecas.append(["p%d" % id, "telhado", ox + 2.0, oz + 2.0, 0]); id += 1
			for i in 4:
				pecas.append(["p%d" % id, "cerca", ox + 8.0, oz + i * 2.0, 1]); id += 1
			pecas.append(["p%d" % id, "palete", ox + 10.0, oz + 2.0, 0]); id += 1
			l.append({"lote": "t%d" % n, "dono": "d%d" % n, "ret": [ox - 2.0, oz - 2.0, ox + 12.0, oz + 8.0], "pecas": pecas, "horta": [],
				"bn": {bau: "Baú %d" % n}, "fogo": {forno: 9.9e15}, "agora": 0})
			n += 1
	return l

func iguais(A, B, id: String) -> String:
	var LA: Dictionary = A.lotes[id]
	var LB: Dictionary = B.lotes[id]
	var por_id := {}
	for p in LA.pecas:
		por_id[p.id] = p
	for q in LB.pecas:
		var p = por_id.get(q.id)
		if p == null:
			return "peça %s sobrando" % q.id
		var a = p.get("no")
		var b = q.get("no")
		if (a == null) != (b == null):
			return "peça %s: nó %s antes, %s agora" % [q.id, a != null, b != null]
		if a == null:
			continue
		# a altura: a de agora (_y_peca), nos dois. O jeito de antes deixava velha a altura de uma peça em cima da
		# fundação de um terreno que chegou DEPOIS dela na lista; acordando, a peça já nasce na altura certa
		a.position.y = A._y_peca(p)
		if not a.position.is_equal_approx(b.position) or a.rotation.y != b.rotation.y:
			return "peça %s em outro lugar" % q.id
		var pa = a.get_node_or_null("pilares")
		var pb = b.get_node_or_null("pilares")
		if (pa == null) != (pb == null) or (pa and pa.scale != pb.scale):
			return "peça %s: pilares" % q.id
		var na = a.get_node_or_null("nome_bau")
		var nb = b.get_node_or_null("nome_bau")
		if (na == null) != (nb == null) or (na and na.text != nb.text):
			return "peça %s: nome do baú" % q.id
		var fa = a.get_node_or_null("chama")
		var fb = b.get_node_or_null("chama")
		if (fa == null) != (fb == null) or (fa and fa.visible != fb.visible):
			return "peça %s: chama" % q.id
	return ""

# a árvore de uma peça como texto: nomes, classes, posições, malhas, materiais, alcances, sombras, camadas, metas
func arvore(n: Node, pre := "") -> Array:
	var s := pre + str(n.name) + ":" + n.get_class() + str(n.get_meta_list()) + str(n.get_script())
	if n is Node3D:
		s += str(n.transform) + str(n.visible)
	if n is GeometryInstance3D:
		s += "|%s|%s|%s|%s|%s|%s" % [n.material_override, n.visibility_range_begin, n.visibility_range_end, n.visibility_range_end_margin, n.cast_shadow, n.layers]
	if n is MeshInstance3D:
		s += "|%s|%s" % [n.mesh, n.skeleton]
		for i in n.get_surface_override_material_count():
			s += "|" + str(n.get_surface_override_material(i))
	if n is MultiMeshInstance3D:
		s += "|" + str(n.multimesh)
	if n is Label3D:
		s += "|" + n.text
	if n is Light3D:
		s += "|%s|%s" % [n.light_color, n.light_energy]
	var r := [s]
	for f in n.get_children():
		r += arvore(f, pre + "  ")
	return r

func _initialize() -> void:
	var M = load("res://main.gd").new()
	M.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	M.P = load("res://progresso.gd").new()
	M.terreno = load("res://terreno.gd").new(M.mundo)
	M.heroi = Node3D.new()
	var evs := eventos(M.terreno)
	var inicio := Vector3(float(evs[0].ret[0]) + 30.0, 0, float(evs[0].ret[1]) - 20.0)
	M.heroi.position = inicio
	# (0) a cópia achatada (construcao._achatar) é a mesma peça que a cópia instanciada de antes
	var C0 = load("res://construcao.gd").new(M)
	C0.achatar = false
	C0._carregar_modelos()
	var B = montar(true, M)
	# A cópia de antes (duplicate com DUPLICATE_USE_INSTANTIATION) montava de novo, a partir da cena glTF, a malha
	# solta que juntar_malhas já tinha tirado do modelo em 4 peças (fundação, janela, fogão, forja do clã): a peça saía
	# com a malha juntada E a solta de novo, desenhada duas vezes, a solta sem alcance (aparecia a qualquer distância).
	# A cópia achatada é exatamente o modelo: confere nó por nó contra ele, e conta as peças em que a de antes sobrava.
	var copias_ok := true
	var sobrava: Array = []
	for k in C0._modelos:
		var a: Node3D = C0._copia(k) # como antes: cópia instanciada
		C0._achatar(C0._modelos[k]) # o mesmo modelo (mesmas malhas) achatado, como construcao faz agora
		C0.achatar = true
		var b: Node3D = C0._copia(k)
		C0.achatar = false
		var modelo: Array = arvore(C0._modelos[k])
		var copia: Array = arvore(b)
		modelo[0] = modelo[0].replace("false", "true").get_slice(":", 1) # o modelo fica escondido; o nome da raiz muda
		copia[0] = copia[0].get_slice(":", 1)
		for i in modelo.size():
			modelo[i] = modelo[i].replace("@", "_")
		if copia != modelo:
			copias_ok = false
			print("  CÓPIA DIFERENTE DO MODELO ", k)
		if arvore(a).size() != copia.size():
			sobrava.append(k)
		a.free()
		b.free()
	ok(copias_ok, "cópia achatada = o modelo, nó por nó, nas %d peças" % C0._modelos.size())
	print("LOTES_PERTO a cópia de antes tinha malha dobrada em: ", sobrava)
	C0.free()
	# (1) entrada
	var A = montar(false, M)
	var t0 := Time.get_ticks_usec()
	A.do_servidor_lotes({"meu": null, "lista": evs.duplicate(true)})
	var t_antes := (Time.get_ticks_usec() - t0) / 1000.0
	t0 = Time.get_ticks_usec()
	B.do_servidor_lotes({"meu": null, "lista": evs.duplicate(true)})
	var t_agora := (Time.get_ticks_usec() - t0) / 1000.0
	A._fogo_fornalhas()
	B._fogo_fornalhas()
	var nos_a: int = A.find_children("*", "", true, false).size()
	var nos_b: int = B.find_children("*", "", true, false).size()
	var vivos := 0
	for id in B.lotes:
		if B.lotes[id].vivo:
			vivos += 1
	print("LOTES_PERTO entrada: antes %.1f ms %d nós, agora %.1f ms %d nós; terrenos com nó %d de %d" % [t_antes, nos_a, t_agora, nos_b, vivos, B.lotes.size()])
	ok(vivos > 0 and vivos < B.lotes.size() / 2, "na entrada só os terrenos perto ganham nó")
	ok(nos_b < nos_a, "menos nós na cena")
	# (2) e (3) andando
	var dt := 1.0 / 30.0
	var g: Dictionary = M.terreno.mundo_g
	var xa: float = g.x0 + 80.0
	var za: float = g.z0 + 80.0
	var xb: float = g.x0 + (int(g.nx) - 1) * 4.0 - 80.0
	var zb: float = g.z0 + (int(g.nz) - 1) * 4.0 - 80.0
	var trechos := [[inicio, Vector3(xb, 0, za), 6.0], [Vector3(xb, 0, za), Vector3(xa, 0, zb), 40.0], [Vector3(xa, 0, zb), Vector3(xb, 0, zb), 40.0]]
	var cont := {"falta": 0, "sobrou": 0, "diferente": 0} # (lambda não muda int de fora: dicionário)
	var tempos: Array = []
	var na_hora_andando := 0
	var conferir := func(p: Vector3) -> void:
		for id in B.lotes:
			var L: Dictionary = B.lotes[id]
			var d: float = B._dist_lote(L, p)
			if d < 108.0:
				for q in L.pecas:
					if B._modelos.has(q.k) and q.k != "telhado" and q.get("no") == null:
						cont.falta += 1
						if cont.falta <= 5:
							print("  FALTA ", id, " ", q.id, " a ", d, " m")
						break
			if L.vivo and d > B.LOTE_SOLTA + 20.0:
				cont.sobrou += 1
			if L.vivo and d < 108.0:
				var e: String = iguais(A, B, id)
				if e != "":
					cont.diferente += 1
					if cont.diferente <= 5:
						print("  DIFERENTE ", id, ": ", e)
	var pt := inicio
	for tr in trechos:
		var a: Vector3 = tr[0]
		var b: Vector3 = tr[1]
		var passos := int(a.distance_to(b) / (float(tr[2]) * dt))
		var n0: int = B.n_lotes_ja
		for s in passos:
			pt = a.lerp(b, float(s) / passos)
			var t1 := Time.get_ticks_usec()
			B.passo_lotes(pt, dt)
			tempos.append((Time.get_ticks_usec() - t1) / 1000.0)
			if s % 15 == 0:
				B._fogo_fornalhas()
				conferir.call(pt)
		if trechos.find(tr) > 0:
			na_hora_andando += B.n_lotes_ja - n0
	# teleporte para o meio de uma base e para um terreno solto
	var pior_tele := 0.0
	for e in [evs[1], evs[40], evs[89]]:
		var p := Vector3(float(e.ret[0]), 0, float(e.ret[1]))
		var t1 := Time.get_ticks_usec()
		B.passo_lotes(p, dt)
		pior_tele = maxf(pior_tele, (Time.get_ticks_usec() - t1) / 1000.0)
		B._fogo_fornalhas()
		conferir.call(p)
	# (4) o servidor mexe num terreno dormindo: sai a cama, entra uma tocha; depois a câmera chega
	var longe_id := ""
	for id in B.lotes:
		if not B.lotes[id].vivo:
			longe_id = id
			break
	var ev: Dictionary = {}
	for e in evs:
		if e.lote == longe_id:
			ev = e.duplicate(true)
	var nova: Array = []
	for q in ev.pecas:
		if q[1] != "cama":
			nova.append(q)
	nova.append(["p900", "tocha", float(ev.ret[0]) + 3.0, float(ev.ret[1]) + 3.0, 0])
	ev.pecas = nova
	A.do_servidor_lote(ev.duplicate(true))
	B.do_servidor_lote(ev.duplicate(true))
	var sem_no := true
	for q in B.lotes[longe_id].pecas:
		if q.get("no") != null:
			sem_no = false
	ok(sem_no, "terreno dormindo que o servidor mexeu continua sem nó")
	var pl := Vector3(float(ev.ret[0]), 0, float(ev.ret[1]))
	B.passo_lotes(pl, dt)
	A._fogo_fornalhas()
	B._fogo_fornalhas()
	ok(iguais(A, B, longe_id) == "", "e ao acordar fica igual ao de antes (cama saiu, tocha entrou)")
	# portas: as folhas das portas com nó estão na lista que abre
	B._achar_portas()
	var portas_no := 0
	for id in B.lotes:
		for q in B.lotes[id].pecas:
			if B.como_peca(q.k) == "porta" and q.get("no") != null:
				portas_no += 1
	ok(B._portas.size() == portas_no and portas_no > 0, "portas que abrem = portas com nó (%d)" % portas_no)
	tempos.sort()
	print("LOTES_PERTO quadros=%d na_hora_andando=%d p99=%.2f ms pior=%.2f ms teleporte=%.1f ms falta=%d sobrou=%d diferente=%d" % [tempos.size(), na_hora_andando, tempos[int(tempos.size() * 0.99)], tempos[-1], pior_tele, cont.falta, cont.sobrou, cont.diferente])
	ok(cont.falta == 0, "nenhum terreno que pode aparecer sem nó")
	ok(cont.sobrou == 0, "nenhum terreno longe com nó")
	ok(cont.diferente == 0, "peças acordadas iguais às de antes")
	A.free()
	B.free()
	M.heroi.free()
	M.free()
	print("LOTES_PERTO falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)
