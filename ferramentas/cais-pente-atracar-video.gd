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
	var ab := 0.45 + 1.9
	var vc := 5.0 + 0.6 + 6.3
	var vagas := [[9.0 - (1.0 + ab), vc, PI / 2.0, 1.0], [9.0 + (1.0 + ab), vc, PI / 2.0, 1.0], [9.0 - (1.0 + ab), -vc, -PI / 2.0, -1.0], [9.0 + (1.0 + ab), -vc, -PI / 2.0, -1.0], [17.0 + ab, 2.0, PI / 2.0, 0.0]]
	var parados := {} # os navios parados, como o jogo os vê (transporte.gd veic): o caminho desvia deles
	for i in [1, 2, 3]:
		var g: Array = vagas[i]
		var nv: Node3D = m.transporte.modelo_navio()
		root.add_child(nv)
		var q: Vector2 = base + fu * float(g[0]) + fv * float(g[1])
		nv.position = Vector3(q.x, -0.3, q.y)
		nv.rotation.y = cr + float(g[2])
		parados["n%d" % i] = {"tipo": "n", "x": q.x, "z": q.y, "ry": cr + float(g[2]), "eu": false}
	var meu: Node3D = m.transporte.modelo_navio()
	root.add_child(meu)
	var c3 := Camera3D.new()
	c3.fov = 55.0
	c3.far = 800.0
	root.add_child(c3)
	c3.current = true
	# [vaga, início (u, v, rumo da proa em relação ao cais), câmera (u, v, altura, olha u, olha v)]
	var cenas := [[0, [38.0, 22.0, PI], [34.0, 2.0, 30.0, 12.0, 24.0]], [4, [40.0, -14.0, -PI / 2.0 - 0.6], [36.0, 22.0, 26.0, 22.0, -2.0]]]
	var mv = m.mov
	print("INICIO ", Engine.get_frames_drawn())
	for cena in cenas:
		var g: Array = vagas[int(cena[0])]
		var ryB: float = cr + float(g[2])
		var fB := Vector2(sin(ryB), cos(ryB))
		var B: Vector2 = base + fu * float(g[0]) + fv * float(g[1]) + fB * leme
		var fora: Vector2 = fv * float(g[3]) if float(g[3]) != 0.0 else fu
		var sai := 9.5 if float(g[3]) != 0.0 else 4.0
		var A0: Vector2 = B + fora * sai
		# a primeira chegada da lista que dá manobra de navio (com navios parados nem toda chegada tem espaço)
		var ini: Array = cena[1]
		var r0: float = cr + float(ini[2])
		var p0: Vector2 = base + fu * float(ini[0]) + fv * float(ini[1])
		for alt in [cena[1], [34.0, 34.0, PI + 0.5], [30.0, 40.0, PI + 0.8], [40.0, 30.0, PI + 0.3], [26.0, 40.0, PI / 2.0 + 0.4], [36.0, 14.0, PI - 0.4]]:
			var ra: float = cr + float(alt[2])
			var pa: Vector2 = base + fu * float(alt[0]) + fv * float(alt[1])
			var vg1 = m.transporte.veic
			m.transporte.veic = parados
			var ok1: bool = not mv._plano_atracar(pa, ra, A0, B, ryB).is_empty()
			m.transporte.veic = vg1
			if ok1:
				print("chegada ", alt)
				r0 = ra
				p0 = pa
				break
		var cam: Array = cena[2]
		var cp: Vector2 = base + fu * float(cam[0]) + fv * float(cam[1])
		var olha: Vector2 = base + fu * float(cam[3]) + fv * float(cam[4])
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
		if OS.get_environment("COBERTURA") != "":
			m.transporte.veic = parados
			for vi in [0, 4]:
				var gg: Array = vagas[vi]
				var ryb: float = cr + float(gg[2])
				var fb := Vector2(sin(ryb), cos(ryb))
				var bb: Vector2 = base + fu * float(gg[0]) + fv * float(gg[1]) + fb * leme
				var fo: Vector2 = fv * float(gg[3]) if float(gg[3]) != 0.0 else fu
				var aa: Vector2 = bb + fo * (9.5 if float(gg[3]) != 0.0 else 4.0)
				var tot := 0
				var bons := 0
				var falhas := ""
				for k in 16:
					for dist in [14.0, 20.0, 26.0]:
						var ps: Vector2 = aa + Vector2(cos(k * TAU / 16.0), sin(k * TAU / 16.0)) * dist
						for h in 8:
							var rr: float = h * TAU / 8.0
							if mv._navio_em_terra(ps.x, ps.y, rr) > 0:
								continue
							tot += 1
							if not mv._plano_atracar(ps, rr, aa, bb, ryb).is_empty():
								bons += 1
							elif h == 0:
								falhas += " (%.0f,%.0f)" % [(ps - base).dot(fu), (ps - base).dot(fv)]
				print("COBERTURA vaga ", vi + 1, ": ", bons, "/", tot, falhas)
			break
		if OS.get_environment("SO_PLANO") != "":
			for uu in range(0, 46, 3):
				var lin := ""
				for vv in range(-30, 46, 3):
					var q: Vector2 = base + fu * float(uu) + fv * float(vv)
					var L: Dictionary = m.terreno.no_lago(q.x, q.y)
					lin += ("#" if m.terreno.na_cais(q.x, q.y) else ("." if L.is_empty() else ("~" if float(L.fundo) >= 0.35 else ","))) 
				print("MAPA u=%02d " % uu, lin)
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
		if int(cena[0]) == 0: # a saída: pega o leme e sai de frente, acelera e vira para o mar aberto
			var vv := 0.0
			var tt := 0.0
			while tt < 16.0:
				vv = minf(4.0, vv + 0.9 / 30.0)
				var andou := 0.0
				var ff := Vector2(sin(pr), cos(pr))
				px += ff.x * vv / 30.0
				pz += ff.y * vv / 30.0
				if tt > 7.0 and tt < 12.0:
					pr += vv / 8.0 / 30.0 * -1.0
				var f2 := Vector2(sin(pr), cos(pr))
				meu.position = Vector3(px - f2.x * leme, -0.3, pz - f2.y * leme)
				meu.rotation.y = pr
				tt += 1.0 / 30.0
				await process_frame
			await esperar(20)
	quit()
