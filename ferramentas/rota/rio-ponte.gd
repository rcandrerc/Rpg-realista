extends SceneTree
# Rio só pela ponte, com o herói andando de verdade (André 2026-12-03: "no AutoPath ele nunca atravessa o rio pela água").
# De um lado ao outro de cada ponte, a 20-60 m dela, a pé, montado e de carrinho: tem que chegar, passar pela ponte e nunca
# atravessar a água. rota-rio-ponte.mjs confere a conta do servidor; este, a do app (rota.gd e andar.gd).
# Uso (na pasta godot-prototipo): godot --headless --path . -s ../ferramentas/rota/rio-ponte.gd -- [lento=N]
#   MUITAS=1 testa todos os pares em volta das pontes (25/12: 87 de 88; a que falha sai de carrinho de um barranco de 40 graus)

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
var rastro := false
var MAX := 6 if not OS.has_environment("MUITAS") else 99

# anda de `de` até `alvo`; devolve "" se chegou, passou por ponte e ficou fora da água
func _ir(de: Vector2, alvo: Vector2, modo: String) -> String:
	m.mov.por_em(Vector3(de.x, m.terreno.altura(de.x, de.y), de.y))
	m.mov.montado = {"andar": 3.0, "trote": 6.0, "correr": 9.0} if modo == "montado" else {}
	m.mov.veiculo = {"k": "carrinho", "v": 0.0} if modo == "carrinho" else {}
	m.montaria = m.heroi if modo == "montado" else null
	m.heroi.position = m.mov.posicao()
	m.hud.ultimo = ""
	R.ir(R.planejar(alvo), "", R.OLHA, false)
	var t := 0.0
	var dt := 1.0 / 30.0
	var ponte := false
	var molhado := 0.0
	var volta_t := 0.0
	while t < 600.0:
		R._process_parte(dt)
		var d: Vector3 = R.direcao_auto()
		m.mov.passo(dt, d.x, d.z, false, true)
		m.heroi.position = m.mov.posicao()
		var p := Vector2(m.mov.x, m.mov.z)
		if m.terreno.na_ponte(p.x, p.y):
			ponte = true
		elif m.terreno.no_rio(p.x, p.y):
			molhado += dt
		if p.distance_to(alvo) < 4.0:
			if modo != "carrinho" or not R.ativo:
				break
			volta_t += dt # o carrinho tem que parar sozinho no destino
			if volta_t > 20.0:
				return "dando voltas no destino a %.1f m" % p.distance_to(alvo)
		if rastro and fmod(t, 0.5) < dt:
			print("  t%.1f (%.1f, %.1f) y%.2f chão %.2f i=%d/%d mira %s justo %d pend %d rio %s %s" % [t, p.x, p.y, m.mov.y, m.terreno.chao_relevo(p.x, p.y), R.i, R.caminho.size(), R.caminho.slice(R.i, R.i + 4), R._justo[mini(R.i, R._justo.size() - 1)], R._pend.size(), m.terreno.no_rio(p.x, p.y), m.hud.ultimo])
		if not R.ativo:
			return "PAROU (%s) em (%.1f, %.1f) a %.0f m" % [m.hud.ultimo, p.x, p.y, p.distance_to(alvo)]
		t += dt
	if t >= 600.0:
		return "DEMOROU"
	if not ponte:
		return "chegou sem passar pela ponte (%.1f s na água)" % molhado
	return "" if molhado < 0.2 else "%.1f s na água" % molhado

func _init() -> void:
	m = Principal.new()
	m.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	m.terreno = load("res://terreno.gd").new(m.mundo)
	m.mov = load("res://andar.gd").new(m.terreno, m.mundo)
	m.heroi = Node3D.new()
	m.hud = Hud.new()
	var J := Jogo.new()
	J.P.dados.veiculos = JSON.parse_string(FileAccess.get_file_as_string("res://dados/habilidades.json")).veiculos
	J.transporte = Transporte.new()
	J.hud = m.hud
	m.mov.jogo = J
	R = load("res://rota.gd").new(m)
	R._montar()
	R._zonas_tarefa = -2
	for a in OS.get_cmdline_user_args(): # lento=N: finge um celular N vezes mais lento
		if a.begins_with("lento="):
			R.lento = float(a.substr(6))
	if OS.has_environment("DEDE"): # DEDE="x z x z modo": uma viagem só, com o rastro
		var q := OS.get_environment("DEDE").split(" ")
		rastro = true
		print(_ir(Vector2(float(q[0]), float(q[1])), Vector2(float(q[2]), float(q[3])), q[4]))
		quit()
		return
	var falhas := 0
	var n := 0
	for b in m.terreno.mundo_g.pontes:
		var c := Vector2(float(b.x), float(b.z))
		var feitas := 0
		for g in range(0, 360, 15): # pares de pontos em lados opostos do rio, em volta da ponte
			for r: float in [20.0, 40.0, 60.0]:
				var v := Vector2.from_angle(deg_to_rad(g)) * r
				var de := c + v
				var ate := c - v
				if feitas >= MAX or not R._cruza_rio(de, ate) or m.terreno.no_rio(de.x, de.y) or m.terreno.no_rio(ate.x, ate.y) or not R._livre_fixo(de, 1.3) or not R._livre_fixo(ate, 1.3):
					continue
				if m.terreno.terra_id(de.x, de.y) != m.terreno.terra_id(ate.x, ate.y):
					continue
				var modo: String = ["pe", "montado", "carrinho"][feitas % 3]
				feitas += 1
				n += 1
				var res := _ir(de, ate, modo)
				if res != "":
					falhas += 1
				print("%s ponte (%.0f, %.0f) %s: %s -> %s %s" % ["FALHOU" if res != "" else "ok", c.x, c.y, modo, de, ate, res])
	if n == 0:
		falhas = 1
	print("RIO_PONTE viagens=%d falhas=%d" % [n, falhas])
	quit(1 if falhas > 0 else 0)
