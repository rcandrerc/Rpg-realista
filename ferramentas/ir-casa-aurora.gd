extends SceneTree
# "Ir" do mapa até os NPCs da Casa do Comércio de Aurora (2026-12-08: o herói parava a 7 m do Aurélio): do Portão do Mar,
# a mesma conta da lista de NPCs do mapa (minimapa.gd _escolher: para 1,8 m antes, do lado de onde chega; viagem no
# lobo). Imprime a distância final de cada um. SO=id roda um só. Rodar: xvfb-run -a godot --render-thread safe --path
# godot-prototipo --rendering-driver opengl3 -s ../ferramentas/ir-casa-aurora.gd
var m
const IDS := ["v_aurelio", "v_caetano", "v_selene", "v_valquiria", "v_mural_guilda_aurora"]
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func _initialize() -> void:
	root.size = Vector2i(640, 360)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	for n in m.mundo.get("npcs", []):
		if not IDS.has(str(n.id)) or (OS.get_environment("SO") != "" and OS.get_environment("SO") != str(n.id)):
			continue
		m.mov.por_em(Vector3(201.0, -999.0, 1012.0), false)
		m.heroi.position = m.mov.posicao()
		await esperar(10)
		var p := Vector2(float(n.x), float(n.z))
		var r: PackedVector2Array = m.rota.planejar(p)
		if r.size() >= 2 and r[r.size() - 2].distance_to(p) > 1.8:
			r[r.size() - 1] = p + (r[r.size() - 2] - p).normalized() * 1.8
		m.rota.ir(r, "teste", m.rota.OLHA, OS.get_environment("A_PE") == "")
		if OS.get_environment("DEPURA") != "":
			print("  rota: ", r)
		var k := 0
		while m.rota.ativo and k < 2400:
			await process_frame
			k += 1
			if OS.get_environment("DEPURA") != "" and k % 200 == 0:
				var hh: Vector3 = m.heroi.position
				var pd: Array = m.rota._pend
				print("  k=%d i=%d/%d pend=%d %s heroi=(%.1f,%.1f) acao=%s pausado=%s lobo=%s olha=%.2f ponto=%s" % [k, m.rota.i, m.rota.caminho.size(), pd.size(), str(pd[0].de) + "->" + str(pd[0].k) + " t=" + str(pd[0].t) + " feito=" + str(pd[0].feito) if pd.size() > 0 else "", hh.x, hh.z, str(m.acao), str(m.rota.pausado()), str(m.montaria != null), m.rota.olha, str(m.rota.caminho[mini(m.rota.i, m.rota.caminho.size() - 1)])])
		await esperar(30)
		var h: Vector3 = m.heroi.position
		print("IR %s: parou a %.1f m (fim da rota a %.1f m; %d quadros, ainda indo=%s)" % [n.id, Vector2(h.x, h.z).distance_to(p), r[r.size() - 1].distance_to(p), k, m.rota.ativo])
	quit()
