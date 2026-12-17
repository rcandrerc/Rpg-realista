extends SceneTree
# Vídeo do Atracar no píer em pente (André 2026-12-16: "espero que fique natural"): o navio vem do mar de proa, para do
# lado da vaga, dá ré fazendo a curva e entra de ré (vaga de braço); depois a vaga da ponta (para ao lado e encosta).
# Usa o caminho do jogo (andar.gd _plano_atracar / _atracar_manobra) num navio de mentira; os outros navios ficam nas vagas.
# Uso: xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 --write-movie /tmp/v.avi
#      --fixed-fps 30 -s ../ferramentas/cais-pente-atracar-video.gd   (imprime INICIO <quadro> para cortar o carregamento)
var m
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func ir(x: float, z: float) -> void:
	m.mov.por_em(Vector3(x, -999.0, z), false)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	var cais: Dictionary = {}
	for c in m.terreno.m.get("cais", []):
		if str(c.id) == "cais_porto_vael":
			cais = c
	var cx: float = cais.x
	var cz: float = cais.z
	var cr: float = cais.ry
	var fu := Vector2(sin(cr), cos(cr))
	var fv := Vector2(cos(cr), -sin(cr))
	var base := Vector2(cx, cz)
	ir(cx, cz)
	for i in 600:
		await process_frame
		if not m.vilas_mundo.malhas.is_empty():
			break
	await esperar(60)
	for c in root.find_children("*", "CanvasLayer", true, false):
		c.visible = false
	m.heroi.visible = false
	var leme: float = float(m.P.dados.veiculos.navio.get("leme", 0.0))
	# cais em T (shared/dados.js CAIS_PENTE / vagasDoPente): a vaga na ponta de cada dente, de lado; [v do dente, proa (+1/-1)]
	var ab := 0.45 + 1.9
	var ponta := 9.0 + 5.0 + 7.0
	var dentes: Array = m.terreno.m.pente.dentes
	var vaga := func(k: int, s: float) -> Array: # [meio do navio (u, v), rumo]
		return [ponta + ab, float(dentes[k]) + 2.0 * s, s * PI / 2.0]
	var parados := {} # os navios parados, como o jogo os vê (transporte.gd veic): o caminho desvia deles
	for par in [[0, 1.0], [2, -1.0], [4, 1.0]]:
		var g: Array = vaga.call(int(par[0]), float(par[1]))
		var nv: Node3D = m.transporte.modelo_navio()
		root.add_child(nv)
		var q: Vector2 = base + fu * float(g[0]) + fv * float(g[1])
		nv.position = Vector3(q.x, -0.3, q.y)
		nv.rotation.y = cr + float(g[2])
		parados["n%d" % int(par[0])] = {"tipo": "n", "x": q.x, "z": q.y, "ry": cr + float(g[2]), "eu": false}
	var meu: Node3D = m.transporte.modelo_navio()
	root.add_child(meu)
	var c3 := Camera3D.new()
	c3.fov = 55.0
	c3.far = 800.0
	root.add_child(c3)
	c3.current = true
	# [dente, proa, início (u, v a partir do dente, rumo da proa: 0 = para o mar, PI/2 = +v), câmera (u, v, altura, olha u, olha v; v a partir do dente), sai depois?]
	var cenas := [[3, 1.0, [52.0, -30.0, PI / 2.0 + 0.9], [50.0, -20.0, 28.0, 24.0, -6.0], true], [1, -1.0, [50.0, 38.0, -PI / 2.0 - 0.9], [48.0, -14.0, 26.0, 24.0, 8.0], false]]
	var mv = m.mov
	print("INICIO ", Engine.get_frames_drawn())
	for cena in cenas:
		var g: Array = vaga.call(int(cena[0]), float(cena[1]))
		var ryB: float = cr + float(g[2])
		var fB := Vector2(sin(ryB), cos(ryB))
		var B: Vector2 = base + fu * float(g[0]) + fv * float(g[1]) + fB * leme
		var A0: Vector2 = B + fu * 2.0
		var vt: float = dentes[int(cena[0])]
		var ini: Array = cena[2]
		var r0: float = cr + float(ini[2])
		var p0: Vector2 = base + fu * float(ini[0]) + fv * (vt + float(ini[1])) + Vector2(sin(r0), cos(r0)) * leme
		var cam: Array = cena[3]
		var cp: Vector2 = base + fu * float(cam[0]) + fv * (vt + float(cam[1]))
		var olha: Vector2 = base + fu * float(cam[3]) + fv * (vt + float(cam[4]))
		ir(olha.x, olha.y)
		m.heroi.visible = false
		c3.position = Vector3(cp.x, float(cam[2]), cp.y)
		c3.look_at(Vector3(olha.x, 0.0, olha.y))
		var a := {"pts": [A0, B], "ry": ryB, "vel": 2.6, "i": 0, "v": 2.0}
		var guarda := [mv.x, mv.z, mv.ry, mv.veiculo, mv.y, mv.chao]
		mv.x = p0.x
		mv.z = p0.y
		mv.ry = r0
		print("p0 ", p0, " n0 ", mv._navio_em_terra(p0.x, p0.y, r0), " A0 ", A0, " nA0 ", mv._navio_em_terra(A0.x, A0.y, ryB), " B ", B, " nB ", mv._navio_em_terra(B.x, B.y, ryB))
		if OS.get_environment("COBERTURA") != "": # de quantas chegadas em volta de cada vaga sai a manobra de proa
			m.transporte.veic = parados
			for k in dentes.size():
				for sp in [1.0, -1.0]:
					var gg: Array = vaga.call(k, sp)
					var ryb: float = cr + float(gg[2])
					var fb := Vector2(sin(ryb), cos(ryb))
					var bb: Vector2 = base + fu * float(gg[0]) + fv * float(gg[1]) + fb * leme
					var tot := 0
					var bons := 0
					for ang in range(-80, 81, 20): # só do lado do mar
						for dist in [16.0, 22.0, 28.0]:
							var dir := (fu * cos(deg_to_rad(ang)) + fv * sin(deg_to_rad(ang)))
							var ps: Vector2 = bb + dir * dist
							for h in 8:
								var rr: float = h * TAU / 8.0
								if mv._navio_em_terra(ps.x, ps.y, rr) > 0:
									continue
								tot += 1
								if not mv._plano_atracar(ps, rr, bb + fu * 2.0, bb, ryb).is_empty():
									bons += 1
					print("COBERTURA dente ", k + 1, " proa ", sp, ": ", bons, "/", tot)
			m.transporte.veic = {}
			break
		var vg0 = m.transporte.veic
		m.transporte.veic = parados
		var rota: Array = mv._plano_atracar(p0, r0, A0, B, ryB)
		m.transporte.veic = vg0
		print("cena vaga ", int(cena[0]) + 1, " pontos ", rota.size(), (" comprimento %.1f" % float(rota[-1][3])) if not rota.is_empty() else " (deslize)")
		if OS.get_environment("SO_PLANO") != "":
			continue
		var px: float = p0.x
		var pz: float = p0.y
		var pr: float = r0
		var fim := false
		var t := 0.0
		while not fim and t < 80.0:
			mv.x = px
			mv.z = pz
			mv.ry = pr
			mv.veiculo = {"k": "navio", "v": 0.0, "auto": a}
			var vg = m.transporte.veic
			m.transporte.veic = parados
			mv._atracar_auto(1.0 / 30.0)
			m.transporte.veic = vg
			px = mv.x
			pz = mv.z
			pr = mv.ry
			fim = not mv.veiculo.has("auto")
			mv.x = guarda[0]
			mv.z = guarda[1]
			mv.ry = guarda[2]
			mv.veiculo = guarda[3]
			mv.y = guarda[4]
			mv.chao = guarda[5]
			var f := Vector2(sin(pr), cos(pr))
			meu.position = Vector3(px - f.x * leme, -0.3, pz - f.y * leme)
			meu.rotation.y = pr
			t += 1.0 / 30.0
			await process_frame
		await esperar(45)
		if bool(cena[4]): # a saída: pega o leme e sai de frente, acelera e vira para o mar aberto
			var vv := 0.0
			var tt := 0.0
			while tt < 16.0:
				vv = minf(4.0, vv + 0.9 / 30.0)
				var ff := Vector2(sin(pr), cos(pr))
				px += ff.x * vv / 30.0
				pz += ff.y * vv / 30.0
				if tt > 1.5 and tt < 7.0: # vira para o mar aberto (raio de giro de 8 m)
					pr -= float(cena[1]) * vv / 8.0 / 30.0
				var f2 := Vector2(sin(pr), cos(pr))
				meu.position = Vector3(px - f2.x * leme, -0.3, pz - f2.y * leme)
				meu.rotation.y = pr
				tt += 1.0 / 30.0
				await process_frame
			await esperar(20)
	quit()
