extends SceneTree
# Chão nivelado pela cidade do clã (André 2026-12-21: "tem várias pedras flutuando... sempre que houvesse uma
# planificação numa área por causa de uma cidade, automaticamente tudo que tivesse perto não ficasse flutuando").
# No mapa de verdade, baixa 3 m o chão de três áreas (uma com pedras e galhos soltos e muita peça do cenário, uma com
# veio, uma de encosta com pedras soltas), dá o aviso terreno.chao_mudou como a cidade dá (base_cla.gd _chao_das_bases)
# e confere que nada ficou no ar: peças do cenário montadas e em obra, manchas dos marcos, pedras das encostas, pedras e
# galhos soltos e veios (o de caverna não mexe). Confere também que a cidade dá o aviso e que quem tem coisa no chão
# escuta. Falhou: sai com erro.
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/chao_nivelado.gd   (CI: scripts-godot.yml)
class Principal extends Node3D:
	var mundo: Dictionary
	var terreno
	var folhas: Array = []
	var heroi: Node3D
	var vilas_mundo = null
	var base_cla = null
	var P := {"dados": {"estamina": {}}}
	var mov := {"vazios": {}}
	var tempo := 0.0
	func pintar(_raiz: Node, _personagem: bool, _ruivo := false) -> void:
		pass
	func no_totem(_x: float, _z: float) -> bool:
		return false
	func peso_vila(_x: float, _z: float) -> float:
		return 0.0

# no Godot sem tela o MultiMesh não guarda as posições: as cópias das peças do cenário passam por este, que guarda
class Copias extends RefCounted:
	var ts := {}
	func set_instance_transform(i: int, t: Transform3D) -> void:
		ts[i] = t

const BAIXA := 3.0
const FOLGA := 6.0 # o aviso cobre a área que mudou com folga, como a cidade (base_cla.gd _areas_do_chao)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func _initialize() -> void:
	_rodar.call_deferred()

# o chão de dentro do retângulo desce BAIXA m (a grade do mundo, como a cidade mexe nela)
static func baixar(T, r: Rect2) -> void:
	var g: Dictionary = T.mundo_g
	var h: PackedFloat32Array = g.h
	var nx: int = g.nx
	for j in int(g.nz):
		var z: float = float(g.z0) + j * float(g.passo)
		if z < r.position.y or z > r.end.y:
			continue
		for i in nx:
			var x: float = float(g.x0) + i * float(g.passo)
			if x >= r.position.x and x <= r.end.x:
				h[j * nx + i] -= BAIXA
	g.h = h

static func dentro(areas: Array, x: float, z: float) -> bool:
	for a: Rect2 in areas:
		if a.has_point(Vector2(x, z)):
			return true
	return false

func _rodar() -> void:
	await process_frame
	var m := Principal.new()
	m.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	m.terreno = load("res://terreno.gd").new(m.mundo)
	var T = m.terreno
	root.add_child(m)
	m.heroi = Node3D.new()
	m.add_child(m.heroi)
	var cam := Camera3D.new()
	m.add_child(cam)
	cam.current = true

	# área 1: a pedra ou galho solto com mais peças do cenário em volta (40 m)
	var col: Array = m.mundo.coletaveis
	var CEN: Dictionary = m.mundo.cenario
	var pecas: Array = CEN.pecas + CEN.enfeites
	var melhor := -1
	var c1 := Vector2.ZERO
	for c in col:
		if not c.get("solto", false):
			continue
		var p := Vector2(float(c.x), float(c.z))
		var n := 0
		for q in pecas:
			if p.distance_to(Vector2(float(q.x), float(q.z))) < 40.0:
				n += 1
		if n > melhor:
			melhor = n
			c1 = p
	# área 2: um veio da superfície (fora da área 1)
	var c2 := Vector2.ZERO
	for c in col:
		if str(c.tipo) != "arvore" and not c.get("solto", false) and not c.has("y") and Vector2(float(c.x), float(c.z)).distance_to(c1) > 200.0:
			c2 = Vector2(float(c.x), float(c.z))
			break
	# área 3: a encosta com mais pedras soltas (pedras_encosta.gd), longe das outras duas
	var PE = load("res://pedras_encosta.gd").new(m)
	var c3 := Vector2.ZERO
	var mais := 0
	var g: Dictionary = T.mundo_g
	var rng := RandomNumberGenerator.new()
	rng.seed = 1221
	for n in 400:
		var k := Vector2i(floori(rng.randf_range(float(g.x0) + 200.0, float(g.x0) + (int(g.nx) - 1) * float(g.passo) - 200.0) / PE.CEL),
			floori(rng.randf_range(float(g.z0) + 200.0, float(g.z0) + (int(g.nz) - 1) * float(g.passo) - 200.0) / PE.CEL))
		var meio := Vector2((k.x + 0.5) * PE.CEL, (k.y + 0.5) * PE.CEL)
		if meio.distance_to(c1) < 300.0 or meio.distance_to(c2) < 300.0:
			continue
		var q: int = PE._sortear(k).size() / 16
		if q > mais:
			mais = q
			c3 = meio
	var nucleos: Array = [Rect2(c1 - Vector2(30, 30), Vector2(60, 60)), Rect2(c2 - Vector2(10, 10), Vector2(20, 20)), Rect2(c3 - Vector2(20, 20), Vector2(40, 40))]
	var areas: Array = nucleos.map(func(r: Rect2): return r.grow(FOLGA))
	print("CHAO_NIVELADO areas=", areas, " pecas_perto=", melhor, " pedras_encosta=", mais)

	# --- o cenário montado em volta da área 1, com um quadrado dela ainda em obra ---
	cam.position = Vector3(c1.x, T.altura(c1.x, c1.y) + 6.0, c1.y)
	var C = load("res://cenario.gd").new(m)
	m.add_child(C)
	C.set_process(false)
	C._olhar()
	var em_obra := Vector2i(floori(c1.x / C.PEDACO), floori(c1.y / C.PEDACO))
	C._soltar(em_obra)
	C._obra = C._nova_obra(em_obra)
	for i in 3:
		C._passo_obra() # meio grupo calculado no chão velho
	# --- as pedras da encosta da área 3 (com o herói lá) ---
	m.heroi.position = Vector3(c3.x, 0, c3.y)
	m.add_child(PE)
	for i in 400:
		PE._process(0.0)
	var antes_pe := _pedras(PE, [nucleos[2]]).size()
	# as cópias das peças montadas passam a ser guardadas (Copias), com a posição de agora (chão velho)
	var copias := {} # Vector3i -> [Copias por malha]
	for c in C._grupos_de:
		for gr in C._grupos_de[c]:
			var k: Vector3i = gr[0]
			var nome: String = C._nomes[k.z]
			var l: Array = []
			for par in C._malhas_de[nome]:
				var cp := Copias.new()
				for j in (C._grupos[k] as Array).size():
					cp.ts[j] = C._lugar(C._grupos[k][j], C.bases[nome]) * par[1]
				l.append(cp)
			gr[1] = l
			copias[k] = l
	# --- pedras e galhos soltos e veios (só a parte deles do trabalho.gd) ---
	var W = load("res://trabalho.gd").new(m)
	for c in col:
		if str(c.tipo) == "arvore":
			continue
		var o := {"id": str(c.id), "tipo": str(c.tipo), "pos": Vector3(float(c.x), 0, float(c.z)), "r": float(c.r)}
		if c.has("y"):
			o.pos.y = float(c.y)
			o.caverna = true
		else:
			o.pos.y = T.altura(o.pos.x, o.pos.z)
		if c.get("solto", false):
			o.solto = true
			if dentro(areas, o.pos.x, o.pos.z):
				W._montar_solto(o, 0.0)
			W.soltos.append(o)
		else:
			W.veios.append(o)
	T.chao_mudou.connect(W.chao_mudou_areas) # (o _ready de verdade liga isto; aqui o trabalho fica fora da cena)
	var cavernas_antes: Array = W.veios.filter(func(o): return o.has("caverna")).map(func(o): return o.pos.y)

	# ===== a cidade nivela: o chão desce e o aviso sai =====
	for r in nucleos:
		baixar(T, r)
	T.chao_mudou.emit(areas)
	ok(C._obra.j == 0 and C._obra.ts.is_empty(), "o grupo em obra recomeça a conta com o chão novo")
	while not C._obra.is_empty():
		C._passo_obra()
	for i in 400:
		PE._process(0.0)

	# cenário: toda peça montada dessas áreas no chão de agora (a mesma conta de quando nasce)
	var n_pecas := 0
	var erradas := 0
	for k: Vector3i in copias:
		var nome: String = C._nomes[k.z]
		var itens: Array = C._grupos[k]
		var pares: Array = C._malhas_de[nome]
		for j in itens.size():
			var p: Dictionary = itens[j]
			if not dentro(areas, float(p.x), float(p.z)):
				continue
			n_pecas += 1
			for i in pares.size():
				var tem: Transform3D = copias[k][i].ts[j]
				var quer: Transform3D = C._lugar(p, C.bases[nome]) * pares[i][1]
				if absf(tem.origin.y - quer.origin.y) > 0.001:
					erradas += 1
					if erradas < 6:
						printerr("  peça %s em (%.1f, %.1f): y %.2f, o chão pede %.2f" % [nome, float(p.x), float(p.z), tem.origin.y, quer.origin.y])
	ok(n_pecas > 20 and erradas == 0, "peças do cenário no chão novo: %d na área, %d no ar ou enterradas" % [n_pecas, erradas])
	ok(C._grupos_de.has(em_obra), "o quadrado que estava em obra terminou (e entrou na conta de cima)")
	var manchas_ok := true
	var n_manchas := 0
	for mi in C._manchas_nos:
		if dentro(areas, mi.position.x, mi.position.z):
			n_manchas += 1
			manchas_ok = manchas_ok and absf(mi.position.y - (T.relevo(mi.position.x, mi.position.z) + 0.03)) < 0.001
	ok(manchas_ok, "manchas dos marcos no chão novo (%d na área)" % n_manchas)

	# pedras das encostas: nenhuma acima do chão (o pé fica enterrado) nem caída lá embaixo
	var n_pe := 0
	var pe_ar := 0
	for v in _pedras(PE, areas):
		n_pe += 1
		var y: float = T.chao_relevo(v.x, v.z)
		if v.y > y + 0.01 or v.y < y - 1.5:
			pe_ar += 1
	ok(antes_pe > 0 and pe_ar == 0, "pedras da encosta no chão novo: %d antes no meio da área, %d depois, %d no ar" % [antes_pe, n_pe, pe_ar])

	# pedras e galhos soltos e veios
	var n_s := 0
	var s_ar := 0
	for o in W.soltos:
		if dentro(areas, o.pos.x, o.pos.z):
			n_s += 1
			var y: float = T.relevo(o.pos.x, o.pos.z)
			if absf(o.pos.y - y) > 0.001 or (o.has("no") and absf(o.no.position.y - y) > 0.001):
				s_ar += 1
	ok(n_s > 0 and s_ar == 0, "pedras e galhos soltos no chão novo: %d na área, %d no ar" % [n_s, s_ar])
	var n_v := 0
	var v_ar := 0
	for o in W.veios:
		if not o.has("caverna") and dentro(areas, o.pos.x, o.pos.z):
			n_v += 1
			if absf(o.pos.y - T.altura(o.pos.x, o.pos.z)) > 0.001:
				v_ar += 1
	ok(n_v > 0 and v_ar == 0, "veios no chão novo: %d na área, %d no ar" % [n_v, v_ar])
	ok(W.veios.filter(func(o): return o.has("caverna")).map(func(o): return o.pos.y) == cavernas_antes, "veio de caverna fica no chão da caverna")

	# a cidade dá o aviso, e quem tem coisa em cima do chão escuta
	var src_base := FileAccess.get_file_as_string("res://base_cla.gd")
	var i0 := src_base.find("func _chao_das_bases")
	var i1 := src_base.find("\nfunc ", i0 + 10)
	ok(src_base.substr(i0, i1 - i0).contains("chao_mudou.emit("), "a cidade nivelando o chão dá o aviso terreno.chao_mudou")
	for arq in ["mato.gd", "plantio.gd", "construcao.gd", "cenario.gd", "pedras_encosta.gd", "trabalho.gd"]:
		ok(FileAccess.get_file_as_string("res://" + arq).contains("chao_mudou.connect(chao_mudou_areas)"), arq + " escuta o aviso")
	print("CHAO_NIVELADO falhas=%d" % falhas)
	m.queue_free()
	await process_frame
	quit(1 if falhas > 0 else 0)

# onde está cada pedra da encosta sorteada (12 números da posição e 4 da cor por pedra) dentro das áreas
static func _pedras(PE, areas: Array) -> Array:
	var l: Array = []
	for k in PE._cache:
		var buf: PackedFloat32Array = PE._cache[k]
		for n in buf.size() / 16:
			var v := Vector3(buf[n * 16 + 3], buf[n * 16 + 7], buf[n * 16 + 11])
			if dentro(areas, v.x, v.z):
				l.append(v)
	return l
