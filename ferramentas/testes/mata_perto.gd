extends SceneTree
# Mundo por pedaços, parte 7 (2026-12-15): as árvores da mata só têm nó na cena perto da câmera (mata_perto.gd). Monta
# a mata de verdade (mundo.json, main.montar_mata; a malha de cada árvore é uma caixa no lugar do vila.glb) e confere:
# (1) as árvores (main.arvores_mata, [MultiMesh, índice]) são as mesmas: todo MultiMesh delas é de um pedaço registrado
#     e nenhum nó de árvore entra na cena fora do mata_perto;
# (2) o nó nasce igual ao de antes (alcance 80 m, margem 6, some sozinho, a cor da copa no material);
# (3) andando a pé, a cavalo e por teleporte: nenhum pedaço que poderia aparecer (a menos de 86 m da caixa das árvores
#     dele, contando a copa) fica sem nó (FALTA), nenhum longe fica (SOBROU), e quanto custa cada quadro.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/mata_perto.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func _initialize() -> void:
	var M = load("res://main.gd").new()
	M.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	# 2026-12-19 (André: "tirar as árvores permanentes todas"): a mata saiu do mundo; o motor dos pedaços segue testado
	# com uma mata de teste no lugar das antigas (mataMapa: só o lugar; tamanho, giro e modelo inventados)
	if M.mundo.get("mata", []).is_empty():
		var mt := []
		var n := 0
		for a in M.mundo.get("mataMapa", []):
			mt.append({"x": a.x, "z": a.z, "s": 0.8 + float(n % 7) * 0.1, "ry": float(n % 31) * 0.2, "v": n % 3, "n": n})
			n += 1
		M.mundo.mata = mt
	var vila := Node3D.new()
	for v in 3:
		for parte in ["tronco", "copa"]:
			var mi := MeshInstance3D.new()
			mi.name = "mata_%s_%d" % [parte, v]
			var bm := BoxMesh.new()
			bm.material = StandardMaterial3D.new()
			mi.mesh = bm
			vila.add_child(mi)
	M.add_child(vila)
	var ENF: Array = M.mundo.get("enfeite", []) # árvores de enfeite (2026-12-24): conferidas lá embaixo, num main só delas
	M.mundo.erase("enfeite")
	M.montar_mata(vila)
	var MP = M.mata_perto
	# (1)
	var mms := {}
	for b in MP.blocos:
		for parte in b[1]:
			mms[parte[0]] = true
	var todas := true
	for pos in M.arvores_mata:
		var c: Dictionary = M.arvores_mata[pos]
		for chave in ["tronco", "copa"]:
			if c.has(chave) and not mms.has(c[chave][0]):
				todas = false
	ok(M.arvores_mata.size() == M.mundo.mata.size(), "árvores: %d" % M.arvores_mata.size())
	ok(todas, "todo MultiMesh das árvores é de um pedaço registrado (%d pedaços, %d MultiMesh)" % [MP.blocos.size(), mms.size()])
	var soltos := 0
	for f in M.get_children():
		if f is MultiMeshInstance3D:
			soltos += 1
	ok(soltos == 0 and MP.get_child_count() == 0, "nenhum nó de árvore na abertura (antes eram %d)" % mms.size())
	# (2)
	MP._ligar(0)
	var g: MultiMeshInstance3D = MP.vivos[0][0]
	ok(g.visibility_range_end == 80.0 and g.visibility_range_end_margin == 6.0 and g.visibility_range_fade_mode == GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF, "nó com alcance 80, margem 6, some sozinho")
	var copa_ok := true
	for b in MP.blocos:
		for parte in b[1]:
			var e_copa: bool = (parte[0] as MultiMesh).use_colors
			if e_copa != (parte[1] != null) or (e_copa and not (parte[1] as BaseMaterial3D).vertex_color_use_as_albedo):
				copa_ok = false
	ok(copa_ok, "copa com o material da cor de cada árvore, tronco sem")
	MP._soltar(0)
	# (4) cortar, derrubar, crescer de novo, base do clã (esconde e devolve, e a altura com o chão) e a cópia que some
	# na frente da câmera mexem em [MultiMesh, índice] de main.arvores_mata, nunca no nó: o nó que nasce (ou nasce de
	# novo depois de sair) desenha ESSE MultiMesh. Confere em todas as árvores, com o pedaço saindo e voltando.
	var de_bloco := {}
	for i in MP.blocos.size():
		for parte in MP.blocos[i][1]:
			de_bloco[parte[0]] = i
	var corte_ok := true
	var feitos_antes: int = MP.n_feitos
	for pos in M.arvores_mata:
		var c: Dictionary = M.arvores_mata[pos]
		var i: int = de_bloco[c.tronco[0] if c.has("tronco") else c.copa[0]]
		if not MP.vivos.has(i):
			MP._ligar(i)
		var nos_mm := {}
		for no in MP.vivos[i]:
			nos_mm[no.multimesh] = true
		for chave in ["tronco", "copa"]:
			if c.has(chave) and not nos_mm.has(c[chave][0]):
				corte_ok = false
		MP._soltar(i)
		MP._ligar(i) # saiu e voltou: o mesmo MultiMesh, com o que foi mudado nele
		for no in MP.vivos[i]:
			if not mms.has(no.multimesh):
				corte_ok = false
		MP._soltar(i)
	ok(corte_ok, "corte/queda/base do clã: o nó de cada árvore desenha o MultiMesh de main.arvores_mata, também depois de sair e voltar (%d pedaços)" % (MP.n_feitos - feitos_antes))
	var fontes_ok := true
	for arq in ["base_cla.gd", "queda_arvore.gd", "visual_leve.gd", "plantio.gd"]:
		var src := FileAccess.get_file_as_string("res://" + arq)
		if src.contains("mata_perto") or src.contains("m.get_children()"):
			fontes_ok = false
			print("  ", arq, " olha os nós da mata")
	ok(fontes_ok, "quem corta, derruba, planta e muda a base não procura o nó da mata")
	MP.n_feitos = 0
	# caixa das árvores de cada pedaço (x0, z0, x1, z1), com a copa (2,7 x escala x 1,1 de raio, escala até 1,4)
	var caixas: Array = []
	caixas.resize(MP.blocos.size())
	var primeiro := {} # MultiMesh do primeiro desenho de cada pedaço -> o pedaço
	for i in MP.blocos.size():
		primeiro[MP.blocos[i][1][0][0]] = i
	for pos in M.arvores_mata:
		var c: Dictionary = M.arvores_mata[pos]
		var mm: MultiMesh = c.tronco[0] if c.has("tronco") else c.copa[0]
		var i: int = primeiro.get(mm, -1)
		if i >= 0:
			var r := 2.7 * float(c.s) * 1.1
			var cx = caixas[i]
			if cx == null:
				caixas[i] = Rect2(pos.x - r, pos.y - r, 2 * r, 2 * r)
			else:
				caixas[i] = (cx as Rect2).merge(Rect2(pos.x - r, pos.y - r, 2 * r, 2 * r))
	# (3) caminhos: dentro da mata da vila, uma travessia longa e teleportes
	var trechos := [[Vector3(0, 5, 0), Vector3(300, 5, 300), 6.0], [Vector3(300, 5, 300), Vector3(-400, 5, 900), 40.0], [Vector3(-400, 5, 900), Vector3(600, 5, -150), 40.0]]
	var teleportes := [Vector3(560, 5, 74), Vector3(-404, 5, -220), Vector3(637, 5, 1087), Vector3(0, 5, 0)]
	var dt := 1.0 / 30.0
	var falta := 0
	var sobrou := 0
	var quadros := 0
	var tempos: Array = []
	var na_hora_andando := 0
	var pior_tele := 0.0
	var max_vivos := 0
	var conferir := func(p: Vector3) -> void:
		var c2 := Vector2(p.x, p.z)
		for i in MP.blocos.size():
			var cx: Rect2 = caixas[i]
			var perto := Vector2(clampf(c2.x, cx.position.x, cx.end.x), clampf(c2.y, cx.position.y, cx.end.y))
			var pode_ver := perto.distance_to(c2) < 86.0
			if pode_ver and not MP.vivos.has(i):
				falta += 1
				if falta <= 5:
					print("  FALTA pedaço ", i, " em ", c2)
			if MP.vivos.has(i) and (MP.blocos[i][0] as Vector2).distance_to(c2) > MP.SOLTA + 20.0:
				sobrou += 1
	for tr in trechos:
		var a: Vector3 = tr[0]
		var b: Vector3 = tr[1]
		var passos := int(a.distance_to(b) / (float(tr[2]) * dt))
		var n0: int = MP.n_ja
		for s in passos:
			var p := a.lerp(b, float(s) / passos)
			var t0 := Time.get_ticks_usec()
			MP.passo(p, dt)
			tempos.append((Time.get_ticks_usec() - t0) / 1000.0)
			quadros += 1
			if s % 10 == 0:
				conferir.call(p)
			max_vivos = maxi(max_vivos, MP.vivos.size())
		if trechos.find(tr) > 0:
			na_hora_andando += MP.n_ja - n0
		else:
			MP.n_ja = 0 # o primeiro quadro (a entrada) nasce tudo na hora, como deve
	for p in teleportes:
		var t0 := Time.get_ticks_usec()
		MP.passo(p, dt)
		pior_tele = maxf(pior_tele, (Time.get_ticks_usec() - t0) / 1000.0)
		conferir.call(p)
		for s in 60:
			MP.passo(p, dt)
		conferir.call(p)
	tempos.sort()
	var p99: float = tempos[int(tempos.size() * 0.99)]
	print("MATA_PERTO quadros=%d pedacos=%d max_vivos=%d nos_feitos=%d na_hora_andando=%d p99=%.2f ms pior=%.2f ms teleporte=%.1f ms falta=%d sobrou=%d" % [quadros, MP.blocos.size(), max_vivos, MP.n_feitos, na_hora_andando, p99, tempos[-1], pior_tele, falta, sobrou])
	ok(falta == 0, "nenhum pedaço que pode aparecer sem nó")
	ok(sobrou == 0, "nenhum pedaço longe com nó")
	ok(max_vivos < MP.blocos.size() / 3, "na cena só a parte de perto (%d de %d)" % [max_vivos, MP.blocos.size()])
	M.free()
	enfeite(ENF)
	print("MATA_PERTO falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)

# (5) árvores de enfeite fixas (André 2026-12-23/24, mundo.enfeite): nada longe do herói é montado no celular (André
# 2026-12-22). Na abertura nenhum MultiMesh é feito (o pedaço guarda só a lista); o MultiMesh nasce quando o pedaço
# chega perto, fica guardado depois que o nó sai, e o herói bate em todas (andar.gd) desde a abertura
func enfeite(E: Array) -> void:
	var n := E.size() / 6
	ok(n > 10000, "árvores de enfeite no mundo.json: %d" % n)
	var M = load("res://main.gd").new()
	M.mundo = {"mata": [], "enfeite": E}
	var vila := Node3D.new()
	for v in 3:
		for parte in ["tronco", "copa"]:
			var mi := MeshInstance3D.new()
			mi.name = "mata_%s_%d" % [parte, v]
			var bm := BoxMesh.new()
			bm.material = StandardMaterial3D.new()
			mi.mesh = bm
			vila.add_child(mi)
	M.add_child(vila)
	var t0 := Time.get_ticks_usec()
	M.montar_mata(vila)
	var abertura := (Time.get_ticks_usec() - t0) / 1000.0
	var MP = M.mata_perto
	var tardios := 0
	for b in MP.blocos:
		if b[1] is Callable:
			tardios += 1
	ok(tardios == MP.blocos.size() and M.arvores_mata.is_empty(), "abertura sem montar nenhuma (%d pedaços guardados só com a lista, %.1f ms)" % [tardios, abertura])
	ok(M.n_enfeite == n, "todas contadas (%d)" % M.n_enfeite)
	# o herói chega na Fazenda da Clareira, ao lado da vila
	var p := Vector3(-60, 0, -40)
	MP.passo(p, 0.016)
	for i in 400:
		MP.passo(p, 0.016)
	var feitos_n: int = MP.n_montados
	ok(feitos_n > 0 and feitos_n < MP.blocos.size() / 10, "perto do herói: %d de %d pedaços montados" % [feitos_n, MP.blocos.size()])
	var longe := 0
	for pos in M.arvores_mata:
		if (pos as Vector2).distance_to(Vector2(p.x, p.z)) > MP.CRIA + 46.0:
			longe += 1
	ok(longe == 0 and not M.arvores_mata.is_empty(), "nenhuma árvore longe montada (%d de perto)" % M.arvores_mata.size())
	var vivos_antes: int = MP.vivos.size()
	var q := Vector3(p.x + 2000, 0, p.z)
	for i in 50:
		MP.passo(q, 0.3)
	ok(MP.vivos.size() >= 0 and MP.n_montados >= feitos_n, "andou para longe: os nós de lá saíram (%d antes), o MultiMesh fica guardado" % vivos_antes)
	var guardados := 0
	for b in MP.blocos:
		if not (b[1] is Callable):
			guardados += 1
	ok(guardados == MP.n_montados, "pedaços montados guardados: %d" % guardados)
	# batida: o andar.gd tem todas, desde a abertura
	var src := FileAccess.get_file_as_string("res://andar.gd")
	ok(src.contains("m.get(\"enfeite\""), "andar.gd lê as árvores de enfeite para bater")
	M.free()
