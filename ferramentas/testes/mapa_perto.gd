extends SceneTree
# "O mais perto" no mapa (André 2026-12-24, godot-prototipo/mapa_perto.gd): (1) uma linha por serviço, levando ao NPC ou
# prédio da minha raça mais perto do herói; a cidade inimiga e a vila da outra raça nunca entram, e o do outro lado do mar
# só quando não há outro; (2) no mapa do totem, os 3 totens abertos mais perto do ponto tocado (não do herói).
# Uso: godot --headless --path godot-prototipo -s ../ferramentas/testes/mapa_perto.gd   (CI: scripts-godot.yml)
class Terreno:
	var mundo_g := {"x": 1}
	func terra_id(x: float, _z: float) -> int: # mar entre 1000 e 1100
		return 1 if x < 1000.0 else (0 if x < 1100.0 else 2)
class BaseCla:
	var meu := "eu"
	var amigas := ["a1", "a2"]
	var bases := []
	func oficios_em(B: Dictionary) -> Array:
		return B.of
class Totem:
	var T := {"lista": []}
	var abertos := []
	func descoberto(id: String) -> bool:
		return abertos.has(id)
	func dados(id: String) -> Dictionary:
		for t in T.lista:
			if t.id == id:
				return t
		return {}
class Prog:
	var prog := {"raca": "chama"}
class Principal:
	var mundo := {}
	var terreno := Terreno.new()
	var base_cla := BaseCla.new()
	var totem := Totem.new()
	var P := Prog.new()
	var heroi := {"position": Vector3.ZERO}
	var sons = null
class Mapa:
	var m
	var totem_de := {"id": "t0"}
	var totem_alvo := ""
	var viagens := []
	var mostrou := []
	func _teleportar() -> void:
		viagens.append(totem_alvo)
	func mostrar_trecho(a: Vector2, b: Vector2, _lado: int) -> void:
		mostrou = [a, b]

var falhas := 0
func ok(c: bool, msg: String) -> void:
	print("ok " if c else "FALHOU ", msg)
	if not c:
		falhas += 1

func cidade(k: String, x: float, fs: Array) -> Dictionary:
	return {"k": k, "n": "C" + k, "cid": {}, "of": fs.map(func(f): return {"p": Vector3(x, 0, 0), "ry": 0.0, "funcao": f})}

func linha(l: Array, f: String) -> Dictionary:
	for s in l:
		if s.servico == f:
			return s
	return {}

func _initialize() -> void:
	load("res://idioma.gd").trocar("pt")
	var m := Principal.new()
	m.mundo = {"npcs": [
		{"id": "rosa", "funcao": "loja", "nome": "Rosa, a comerciante", "x": -10, "z": 0},
		{"id": "tomas", "funcao": "habilidades", "acoes": ["consertar"], "nome": "Tomás, o ferreiro", "x": 5, "z": 0},
		{"id": "zeca", "funcao": "loja", "vila": "juncal", "nome": "Zeca, o comerciante", "x": 490, "z": 0}]}
	m.base_cla.bases = [cidade("a1", 520, ["loja", "ferreiro"]), cidade("a2", 1500, ["loja", "leilao", "mural"]),
		cidade("ini", 480, ["loja", "ferreiro", "leilao", "mural", "alquimia"])]
	var mm := Mapa.new()
	mm.m = m
	var mp = load("res://mapa_perto.gd").new(mm)
	var l: Array = mp.servicos()
	ok(linha(l, "loja").npc == "rosa" and linha(l, "ferreiro").npc == "tomas", "na vila: a loja e o ferreiro dela")
	ok(linha(l, "alquimia").is_empty(), "só a cidade inimiga tem alquimista: sem a linha")
	ok(linha(l, "leilao").npc == "cid|a2|leilao" and "de barco" in linha(l, "leilao").nome, "leilão só do outro lado do mar: avisa que é de barco")
	m.heroi.position = Vector3(500, 0, 0)
	l = mp.servicos()
	ok(linha(l, "loja").npc == "cid|a1|loja" and linha(l, "ferreiro").npc == "cid|a1|ferreiro", "longe da vila: a cidade aliada, nem a inimiga nem o Juncal, que estão mais perto")
	ok(is_equal_approx(linha(l, "loja").z, 2.6) and linha(l, "loja").x == 520.0, "para na frente do vendedor")
	m.heroi.position = Vector3(990, 0, 0)
	ok(linha(mp.servicos(), "loja").npc == "cid|a1|loja", "a da minha terra ganha da que está mais perto do outro lado do mar")
	m.P.prog.raca = "geada"
	m.base_cla.amigas = []
	ok(linha(mp.servicos(), "loja").npc == "zeca", "Geada: a loja do Juncal")
	# os 3 totens
	for i in 7:
		m.totem.T.lista.append({"id": "t%d" % i, "nome": "T%d" % i, "x": i * 150.0, "z": 0.0})
	m.totem.abertos = ["t0", "t1", "t2", "t3", "t5", "t6"]
	ok(mp.totens().is_empty(), "sem ponto tocado, nenhuma opção")
	mp.marcar(Vector2(700, 0))
	ok(mp.totens().map(func(o): return str(o.t.id)) == ["t5", "t6", "t3"], "os 3 abertos mais perto do ponto, na ordem (o fechado fica de fora)")
	mp.marcar(Vector2(10, 0))
	ok(mp.totens().map(func(o): return str(o.t.id)) == ["t1", "t2", "t3"], "o totem onde estou não entra")
	# tocar numa opção só mostra; quem viaja é o botão Viajar
	mp._caixa = Rect2(0, 0, 300, 300)
	mp._botoes = [[Rect2(0, 0, 300, 50), "t1"], [Rect2(0, 60, 300, 50), "t2"]]
	mp._viajar = Rect2(0, 200, 300, 50)
	ok(mp.toque(Vector2(10, 210)) and mm.viagens.is_empty(), "sem escolher, o Viajar não faz nada")
	mp.toque(Vector2(10, 10))
	ok(mm.totem_alvo == "t1" and mm.viagens.is_empty() and mm.mostrou == [Vector2(150, 0), Vector2(10, 0)], "tocar na opção mostra onde fica, sem viajar")
	mp.toque(Vector2(10, 10))
	mp.toque(Vector2(10, 70))
	ok(mm.totem_alvo == "t2" and mm.viagens.is_empty(), "tocar de novo ou em outra só troca o destaque")
	mp.toque(Vector2(10, 210))
	ok(mm.viagens == ["t2"], "o Viajar viaja para o escolhido")
	mp.limpar()
	ok(mp.ponto == null, "limpar tira o alfinete")
	print("MAPA_PERTO ", "tudo certo" if falhas == 0 else "%d falhas" % falhas)
	quit(1 if falhas else 0)
