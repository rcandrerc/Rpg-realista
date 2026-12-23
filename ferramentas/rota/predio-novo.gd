extends SceneTree
# Prédio novo no caminho do Autopath (André 2026-12-23: "o Autopath ele não reconhece os prédios... a cidade pode
# aparecer em qualquer lugar... se existir algum obstáculo, ele tem que detectar e contornar"). O herói vai de A até B em
# campo aberto (a rota guarda o que viu do chão), um prédio aparece no meio (cidade nova, base mudada) e ele vai de novo:
# tem que dar a volta no prédio e chegar, sem nenhum mapa da cidade.
# Uso (na pasta godot-prototipo): godot --headless --path . -s ../ferramentas/rota/predio-novo.gd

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

func _ir(de: Vector2, alvo: Vector2) -> String:
	m.mov.por_em(Vector3(de.x, m.terreno.altura(de.x, de.y), de.y))
	m.heroi.position = m.mov.posicao()
	R.ir(R.planejar(alvo), "", R.OLHA, false)
	var t := 0.0
	var dt := 1.0 / 30.0
	var ymax := -INF
	var zfora := 0.0
	while t < 120.0:
		R._process_parte(dt)
		var p := Vector2(m.mov.x, m.mov.z)
		if OS.has_environment("RASTRO") and fmod(t, 1.0) < dt:
			print("  t%.0f (%.1f, %.1f) i=%d/%d pend=%d %s" % [t, p.x - de.x, p.y - de.y, R.i, R.caminho.size(), R._pend.size(), m.hud.ultimo])
		ymax = maxf(ymax, m.mov.y)
		zfora = maxf(zfora, absf(p.y - de.y))
		if p.distance_to(alvo) < 2.6:
			return "chegou %.0fs (subiu até %.1f m, saiu %.1f m da linha)" % [t, ymax - m.terreno.altura(de.x, de.y), zfora]
		if not R.ativo:
			return "PAROU (%s) em (%.1f, %.1f) a %.0f m" % [m.hud.ultimo, p.x, p.y, p.distance_to(alvo)]
		var d: Vector3 = R.direcao_auto()
		m.mov.passo(dt, d.x, d.z, false, true)
		m.heroi.position = m.mov.posicao()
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
	# campo aberto perto do nascimento: A e B a 30 m, com a linha toda livre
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
	var falhas := 0
	if not achou:
		print("FALHOU: não achei campo aberto")
		quit(1)
		return
	var r1 := _ir(de, alvo)
	print("antes do prédio: ", r1)
	if not r1.begins_with("chegou"):
		falhas += 1
	# o prédio aparece no meio do caminho (8 x 8 m, 4 m de altura), como a peça de uma cidade nova
	var c := (de + alvo) / 2.0
	R._alvo_livre = alvo
	var borda := c - Vector2(4.0, 0.0) # onde vai ficar a parede do prédio
	var livre_antes: bool = R._livre_cache(borda, 0.4) # a rota já conferiu esse chão (livre) e guardou
	var y := float(m.terreno.altura(c.x, c.y))
	m.terreno.solidos.append({"casa": true, "x": c.x, "z": c.y, "R": 5.7, "cos": 1.0, "sen": 0.0, "hw": 4.0, "hd": 4.0, "y1": y + 4.0, "sobe": 0.0, "base": y - 0.5})
	m.terreno.solidos_mudaram()
	print("chão no meio: %.1f -> %.1f" % [y, m.terreno.altura(c.x, c.y)])
	var livre_depois: bool = R._livre_cache(borda, 0.4)
	print("a rota vê o prédio novo: ", "sim" if livre_antes and not livre_depois else "NÃO (guardou o chão livre de antes)")
	if not (livre_antes and not livre_depois):
		falhas += 1
	var r2 := _ir(de, alvo)
	print("com o prédio novo no meio: ", r2)
	if not r2.begins_with("chegou"):
		falhas += 1
	# a cidade muda: o prédio sai dali e outro aparece onde ele tinha dado a volta (a rota já viu aquele chão livre)
	for lado in [1.0, -1.0]:
		var P: Dictionary = m.terreno.solidos.back()
		P.z = c.y + lado * 6.5
		m.terreno.solidos_mudaram()
		var r3 := _ir(de, alvo)
		print("prédio mudou para z %+.1f: " % (lado * 6.5), r3)
		if not r3.begins_with("chegou"):
			falhas += 1
	print("FALHAS: %d" % falhas)
	quit(1 if falhas > 0 else 0)
