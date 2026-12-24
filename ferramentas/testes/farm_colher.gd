extends SceneTree
# Colher o farm da cidade sem travar (André 2026-12-23: "coletar os itens da Farm pedreira e madeireira da vila tá dando uma
# lagg absurdo"; "eu coleto a pedra diz q ainda tem 50, tenho q me afastar e voltar aí mostra q tá com 0"). O Poco montava a
# cidade inteira de novo a cada colheita (ev:bases 240-405 ms, b:enfeites 170-314 ms) por causa de um número (cid.fm). Confere
# no base_cla.gd: (1) só o número do farm mudou: nenhum nó novo, o dado novo já vale (o botão lê minha().cid.fm); (2) o
# fogo da forja segue igual; (3) outra mudança monta de novo, como antes.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/farm_colher.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func base(ac: int) -> Dictionary:
	return {"k": "b0", "n": "C0", "nv": 3, "x": 0.0, "z": 0.0, "centro": 14, "raca": "chama", "pecas": [],
		"lotes": [[1, -20.0, 10.0, -10.0, 20.0, "Dono"]], "forja": {"x": 6.0, "z": 6.0, "fogo": 0.0},
		"cid": {"raio": 40, "pr": [["pedreira", 10.0, 0.0, 0, 0], ["lenhador", -10.0, 0.0, 0, 0]], "fm": [[0, "pedra", 5, ac]]}}

func farm(BC) -> int:
	return int(BC.minha().cid.fm[0][3])

func _initialize() -> void:
	var M = load("res://main.gd").new()
	M.mundo = {}
	M.heroi = Node3D.new()
	M.add_child(M.heroi)
	var BC = load("res://base_cla.gd").new(M)
	M.add_child(BC)
	BC.do_servidor({"lista": [base(50)], "meu": "b0", "amigas": []})
	ok(BC._montadas.has("b0") and farm(BC) == 50, "a cidade monta com 50 guardados")
	var r0: Node = BC._montadas.b0.raiz
	var filhos: int = BC.get_child_count()
	var t0 := Time.get_ticks_usec()
	BC.do_servidor({"delta": 1, "so": ["b0"], "lista": [base(0)], "meu": "b0", "amigas": []})
	var us := Time.get_ticks_usec() - t0
	ok(farm(BC) == 0, "colheu: o botão já lê 0 (era 50 até sair e voltar)")
	ok(BC._montadas.b0.raiz == r0 and BC.get_child_count() == filhos and is_instance_valid(r0) and not r0.is_queued_for_deletion(), "colheu: a cidade não monta de novo (%d µs)" % us)
	BC.do_servidor({"lista": [base(5)], "meu": "b0", "amigas": []})
	ok(farm(BC) == 5 and BC._montadas.b0.raiz == r0, "virada da hora (lista inteira, só o farm): nada monta, o número sobe")
	var B2 := base(5)
	B2.forja.fogo = 9.9e15
	BC.do_servidor({"delta": 1, "so": ["b0"], "lista": [B2], "meu": "b0", "amigas": []})
	ok(BC._montadas.b0.raiz == r0 and float(BC.minha().forja.fogo) > 0.0, "fogo da forja: acende sem montar, como antes")
	var B3 := base(5)
	B3.nv = 4
	BC.do_servidor({"delta": 1, "so": ["b0"], "lista": [B3], "meu": "b0", "amigas": []})
	ok(BC._montadas.b0.raiz != r0, "outra mudança (clã subiu de nível): monta de novo, como antes")
	if falhas == 0:
		print("FIM ok")
	else:
		print("FIM com %d falhas" % falhas)
	M.free()
	quit(1 if falhas else 0)
