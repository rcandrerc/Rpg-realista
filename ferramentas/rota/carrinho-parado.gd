extends SceneTree
# Carrinho parado no meio do Autopath (André 2026-12-23: "se estiver em autopath e tem carrinho quebrado na estrada o
# jogador trava em vez de desviar"). Carrinho de outro (quebrado, parado) é sólido no andar.gd (terreno.gd moveis), mas a
# rota não o via. O herói vai de A até B e o carrinho aparece no meio: antes de planejar e depois (parou na estrada com o
# herói já andando). Em campo aberto e na estrada. Tem que dar a volta e chegar.
# Uso (na pasta godot-prototipo): godot --headless --path . -s ../ferramentas/rota/carrinho-parado.gd

class Principal extends Node:
	var mundo
	var terreno
	var mov
	var heroi
	var nevoa = null
	var hud
	var conversa = null
	var trabalho = null
	var construcao = null
	var h = {"morto": 0.0}
	var acao = {}
	var montaria = null

class Hud extends Node:
	var mover := Vector2.ZERO
	var ultimo := ""
	func aviso(t) -> void:
		ultimo = str(t)

class Transporte extends Node:
	func tem_combustivel() -> bool:
		return true
	func gastou(_d) -> void:
		pass
	func perto_de_navio(_a = null, _b = null, _c = null):
		return null

class Jogo extends Node:
	var P = {"dados": {"veiculos": {}}, "prog": {}}
	var transporte
	var hud

var m
var R

# carrinho parado em c, de frente para ry (trator na frente, carreta atrás), como transporte.gd v.movel
func _carrinho(c: Vector2, ry: float) -> Dictionary:
	var y := float(m.terreno.chao_relevo(c.x, c.y))
	var pt := {"c": cos(ry), "s": sin(ry), "x": c.x, "z": c.y, "y": y,
		"caixas": [[-0.8, 0.8, -0.2, 1.3, 1.4], [-0.95, 0.95, -2.6, -0.2, 1.2]]}
	return {"x": c.x, "z": c.y, "r2": 16.0, "partes": [pt]}

# depois: segundos andando até o carrinho aparecer (-1 = já estava lá antes de planejar)
func _ir(de: Vector2, alvo: Vector2, cart: Dictionary, depois: float) -> String:
	m.terreno.moveis = [cart] if depois < 0.0 else []
	m.mov.por_em(Vector3(de.x, m.terreno.altura(de.x, de.y), de.y))
	m.heroi.position = m.mov.posicao()
	m.hud.ultimo = ""
	R.ir(R.planejar(alvo), "", R.OLHA, false)
	var t := 0.0
	var dt := 1.0 / 30.0
	var parado := 0.0
	var parado_max := 0.0
	var p_ant := Vector2(m.mov.x, m.mov.z)
	while t < 120.0:
		if depois >= 0.0 and t >= depois and m.terreno.moveis.is_empty():
			m.terreno.moveis = [cart] # (transporte.gd troca a lista a cada quadro; aqui fica a mesma)
		R._process_parte(dt)
		var p := Vector2(m.mov.x, m.mov.z)
		if OS.has_environment("RASTRO") and fmod(t, 1.0) < dt:
			print("  t%.0f (%.1f, %.1f) i=%d/%d pend=%d %s" % [t, p.x, p.y, R.i, R.caminho.size(), R._pend.size(), m.hud.ultimo])
		if p.distance_to(alvo) < 2.6:
			return "chegou %.0fs (maior parada %.1f s)" % [t, parado_max]
		if not R.ativo:
			return "PAROU (%s) em (%.1f, %.1f) a %.0f m" % [m.hud.ultimo, p.x, p.y, p.distance_to(alvo)]
		var d: Vector3 = R.direcao_auto()
		m.mov.passo(dt, d.x, d.z, false, true)
		m.heroi.position = m.mov.posicao()
		var nd := Vector2(m.mov.x, m.mov.z)
		parado = parado + dt if nd.distance_to(p_ant) < 0.02 else 0.0
		parado_max = maxf(parado_max, parado)
		p_ant = nd
		t += dt
	return "DEMOROU"

func _init() -> void:
	m = Principal.new()
	m.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	m.terreno = load("res://terreno.gd").new(m.mundo)
	m.mov = load("res://andar.gd").new(m.terreno, m.mundo)
	m.heroi = Node3D.new()
	m.hud = Hud.new()
	var J := Jogo.new()
	J.transporte = Transporte.new()
	J.hud = m.hud
	m.mov.jogo = J
	R = load("res://rota.gd").new(m)
	R._montar()
	R._zonas_tarefa = -2
	var falhas := 0
	# 1) campo aberto perto do nascimento: A e B a 30 m, com a linha toda livre
	var n := Vector2(float(m.mundo.nascimento.x), float(m.mundo.nascimento.z))
	var de := Vector2.ZERO
	var alvo := Vector2.ZERO
	var achou := false
	for raio in [20.0, 40.0, 60.0, 90.0, 130.0]:
		for g in range(0, 360, 30):
			var a: Vector2 = n + Vector2.from_angle(deg_to_rad(g)) * float(raio)
			var b: Vector2 = a + Vector2(30, 0)
			R._degrau = 0.45
			if R._reto_livre(a, b, 4.5) and absf(m.terreno.altura(a.x, a.y) - m.terreno.altura(b.x, b.y)) < 2.0:
				de = a
				alvo = b
				achou = true
				break
		if achou:
			break
	if not achou:
		print("FALHOU: não achei campo aberto")
		quit(1)
		return
	var c := (de + alvo) / 2.0
	for caso in [[-1.0, PI / 2.0], [3.0, PI / 2.0], [3.0, 0.0]]:
		var r := _ir(de, alvo, _carrinho(c, caso[1]), caso[0])
		print("campo, carrinho %s, giro %.0f°: %s" % ["antes" if caso[0] < 0.0 else "depois de %.0f s" % caso[0], rad_to_deg(caso[1]), r])
		if not r.begins_with("chegou") or r.contains("maior parada 1.") or r.contains("maior parada 2."):
			falhas += 1
	# 2) na estrada: rota de ~60 m pela rede, o carrinho quebrado parado em cima da estrada, de frente para ela
	var feitos := 0
	for k in range(0, R.astar.get_point_count(), 97):
		if feitos >= 3:
			break
		var a: Vector2 = R.astar.get_point_position(R.astar.get_point_ids()[k])
		if a.distance_to(n) > 400.0:
			continue
		var cam: PackedVector2Array = R.astar.get_point_path(R.astar.get_point_ids()[k], R.astar.get_closest_point(a + Vector2(60, 0)))
		if cam.size() < 20:
			continue
		var b := cam[cam.size() - 1]
		var meio := cam[cam.size() / 2]
		var dir := cam[cam.size() / 2 + 1] - cam[cam.size() / 2 - 1]
		var r := _ir(a, b, _carrinho(meio, atan2(dir.x, dir.y)), 4.0)
		print("estrada (%.0f, %.0f) -> (%.0f, %.0f), carrinho no meio: %s" % [a.x, a.y, b.x, b.y, r])
		if not r.begins_with("chegou"):
			falhas += 1
		feitos += 1
	if feitos == 0:
		print("FALHOU: não achei estrada")
		falhas += 1
	print("FALHAS: %d" % falhas)
	quit(1 if falhas > 0 else 0)
