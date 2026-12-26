extends SceneTree
# Nada longe monta (André 2026-12-22: "só ia carregar o que estivesse próximo de mim... cidades que não tivesse na minha
# vista nem afetaria meu jogo"): o desenho das cidades dos clãs (base_cla.gd: baú, forja, mesa, nomes, estacas, placas,
# terra das fazendas, chão pintado) só existe perto da câmera ou do destino do teleporte já marcado. Monta 12 cidades
# espalhadas e confere:
# (1) na entrada só as de perto ganham desenho (TRAVA: nada no mapa todo), e o desenho é o mesmo do jeito antigo;
# (2) a cidade longe que muda (a virada da hora mexe nas fazendas de todas) não monta nada, só guarda o dado;
# (3) andando, a que chega perto monta (uma por vez, já com o dado novo) e a que fica longe sai;
# (4) teleporte: o destino marcado (destino_previo.gd) monta antes de chegar e sai quando desmarca.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/bases_perto.gd   (CI: scripts-godot.yml)
const DP = preload("res://destino_previo.gd")
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func base(i: int, nv: int) -> Dictionary:
	var x := float(i) * 200.0
	return {"k": "b%d" % i, "n": "C%d" % i, "nv": nv, "x": x, "z": 0.0, "centro": 14, "raca": "geada" if i % 2 else "chama",
		"lotes": [[1, x - 20.0, 10.0, x - 10.0, 20.0, "Dono %d" % i], [2, x + 10.0, 10.0, x + 20.0, 20.0, ""]], "pecas": []}

func lista(nv8 := 3) -> Array:
	var l: Array = []
	for i in 12:
		l.append(base(i, nv8 if i == 8 else 3))
	return l

func montadas(BC) -> Array:
	var ks: Array = BC._montadas.keys()
	ks.sort()
	return ks

func passar(BC, n: int) -> void:
	for i in n:
		BC._montar_perto(1.0)

# o desenho de uma base em texto (nós, lugares e textos), para comparar o jeito novo com o antigo
func desenho(no: Node) -> String:
	var t := no.get_class() + str(no.position if no is Node3D else "")
	if no is Label3D:
		t += no.text
	for f in no.get_children():
		t += "[" + desenho(f) + "]"
	return t

func novo_mundo(so_perto: bool) -> Array:
	var M = load("res://main.gd").new()
	M.mundo = {}
	M.heroi = Node3D.new()
	M.add_child(M.heroi)
	var BC = load("res://base_cla.gd").new(M)
	BC.so_perto = so_perto
	M.add_child(BC)
	return [M, BC]

func _initialize() -> void:
	DP.limpar()
	# (1) entrada, herói na cidade 0
	var A: Array = novo_mundo(true)
	var M = A[0]
	var BC = A[1]
	var t0 := Time.get_ticks_usec()
	BC.do_servidor({"lista": lista(), "meu": "", "amigas": []})
	var us_perto := Time.get_ticks_usec() - t0
	ok(montadas(BC) == ["b0", "b1"], "entrada: só as cidades a menos de %d m montam: %s (de 12)" % [BC.PERTO, montadas(BC)])
	var V: Array = novo_mundo(false)
	t0 = Time.get_ticks_usec()
	V[1].do_servidor({"lista": lista(), "meu": "", "amigas": []})
	var us_todas := Time.get_ticks_usec() - t0
	ok(V[1]._montadas.size() == 12, "jeito antigo (so_perto = false): as 12 montam")
	ok(desenho(BC._montadas.b0.raiz) == desenho(V[1]._montadas.b0.raiz) and desenho(BC._montadas.b1.raiz) == desenho(V[1]._montadas.b1.raiz),
		"o desenho da cidade de perto é o mesmo do jeito antigo")
	print("BASES_PERTO entrada: %d µs só perto, %d µs todas" % [us_perto, us_todas])
	# (2) a cidade 8 (1,6 km) muda: nada monta, o dado fica
	var r0: Node = BC._montadas.b0.raiz
	var filhos: int = BC.get_child_count()
	BC.do_servidor({"delta": 1, "so": lista().map(func(B): return B.k), "lista": [base(8, 5)], "meu": "", "amigas": []})
	ok(BC.get_child_count() == filhos and BC._montadas.b0.raiz == r0 and montadas(BC) == ["b0", "b1"], "cidade longe mudou: nenhum nó novo")
	ok(int(BC.bases[8].nv) == 5, "o dado da cidade longe ficou guardado (Nv 5)")
	# a virada da hora: todas mudam juntas; só as de perto remontam
	var l2: Array = lista(5)
	for B in l2:
		B.pecas = [{"m": "cid_x", "x": float(B.x), "z": 0.0}]
	BC.do_servidor({"lista": l2, "meu": "", "amigas": []})
	ok(montadas(BC) == ["b0", "b1"], "virada da hora (as 12 mudaram): só as 2 de perto remontam")
	# (3) andando até a cidade 8
	M.heroi.position = Vector3(1600.0, 0.0, 0.0)
	BC._montar_perto(1.0)
	ok(montadas(BC) == ["b8"], "chegou perto da cidade 8: ela monta primeiro, a 0 e a 1 saem: %s" % [montadas(BC)])
	var nome := ""
	for f in BC._montadas.b8.raiz.get_children():
		if f is Label3D and f.text.begins_with("Clã"):
			nome = f.text
	ok(nome.ends_with("Nv 5"), "montou com o dado novo (%s)" % nome)
	passar(BC, 1)
	ok(montadas(BC).size() == 2, "uma por vez: %s" % [montadas(BC)])
	passar(BC, 3)
	ok(montadas(BC) == ["b7", "b8", "b9"], "depois as vizinhas: %s" % [montadas(BC)])
	# (4) teleporte para a cidade 2
	DP.marcar(Vector3(400.0, 0.0, 0.0))
	passar(BC, 1)
	ok(BC._montadas.has("b2"), "destino do teleporte marcado: a cidade de lá monta antes (%s)" % [montadas(BC)])
	DP.limpar()
	passar(BC, 1)
	ok(not BC._montadas.has("b2"), "desmarcou: a cidade de lá sai")
	DP.limpar()
	# (5) no jogo (passo curto, sem capa) o chão pintado sai no quadro seguinte ao desenho (FPS 2026-12-23: 470-490 ms
	# num quadro só no Poco), e sai igual
	# (a malha do chão pede o relevo e os números do jogo: aqui um nó vazio no lugar, só a ordem dos quadros importa)
	var Sub := GDScript.new()
	Sub.source_code = "extends \"res://base_cla.gd\"\nfunc _malha_chao(_B: Dictionary, _l: Array, _p: Array, _c: Dictionary) -> Node3D:\n\tvar n := Node3D.new()\n\tadd_child(n)\n\treturn n\nfunc _por_chaos_lista(l: Array) -> void:\n\tbases = l\n\t_por_chaos()\n"
	Sub.reload()
	BC.queue_free()
	BC = Sub.new(M)
	M.add_child(BC)
	BC._montou = true
	var l5: Array = lista()
	l5[3]["cid"] = {"chao": [0, 0, 1, 1, 0, 2, 0, 1, 1]}
	BC.do_servidor({"lista": l5, "meu": "", "amigas": []})
	M.heroi.position = Vector3(600.0, 0.0, 0.0)
	for i in 6:
		BC._montar_perto(0.1)
		if BC._montadas.has("b3"):
			break
	ok(BC._montadas.has("b3") and not BC._chaos.has("b3") and BC._chao_falta, "passo curto: a cidade 3 monta o desenho primeiro e o chão fica para o quadro seguinte")
	BC._montar_perto(0.01)
	ok(BC._chaos.has("b3") and not BC._chao_falta, "no quadro seguinte o chão pintado dela sai")
	# (5b) o aviso que mexe em outra coisa da cidade (um móvel, um prédio) traz o chão pintado igual, em listas novas: o
	# chão não é refeito (André 2026-12-25: 50 a 140 ms por aviso em b:forja_chaos); com o pincel mudado, é
	var no5: Node = BC._chaos["b3"].no
	var l5b: Array = lista()
	l5b[3]["cid"] = {"chao": [0, 0, 1, 1, 0, 2, 0, 1, 1], "pin": []}
	l5b[3]["pecas"] = [{"m": "banco", "x": 600.0, "z": 3.0, "r": 0}]
	BC._por_chaos_lista(l5b)
	ok(BC._chaos["b3"].no == no5, "outra coisa mudou na cidade: o chão pintado fica o mesmo")
	var l5c: Array = lista()
	l5c[3]["cid"] = {"chao": [0, 0, 1, 1, 0, 2, 0, 1, 1], "pin": [1.0, 2.0, 1]}
	BC._por_chaos_lista(l5c)
	ok(BC._chaos["b3"].no != no5, "o pincel mudou: o chão pintado é refeito")
	# (6) as estacas dos lotes dividem a mesma malha e o mesmo material (FPS 2026-12-23: b:enfeites 137 ms no Poco), com o
	# mesmo tamanho, cor e lugar de antes
	var e1: MeshInstance3D = BC._estaca(Vector3(1, 2, 3))
	var e2: MeshInstance3D = BC._estaca(Vector3(4, 5, 6))
	var p1: MeshInstance3D = e1.get_child(0)
	var c: CylinderMesh = e1.mesh
	var bx: BoxMesh = p1.mesh
	ok(e1.mesh == e2.mesh and p1.mesh == e2.get_child(0).mesh and p1.material_override == e2.get_child(0).material_override,
		"estacas dividem malha e material")
	ok(is_equal_approx(c.top_radius, 0.06) and is_equal_approx(c.bottom_radius, 0.08) and is_equal_approx(c.height, 1.1)
		and bx.size.is_equal_approx(Vector3(0.02, 0.22, 0.32)) and p1.material_override.albedo_color.is_equal_approx(Color(0.62, 0.12, 0.1))
		and e1.material_override.albedo_color.is_equal_approx(Color(0.45, 0.3, 0.18)) and e1.position.is_equal_approx(Vector3(1, 2.5, 3))
		and p1.position.is_equal_approx(Vector3(0, 0.4, 0.16)) and e1.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		and p1.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_ON, "estaca com o mesmo tamanho, cor e lugar de antes")
	e1.free()
	e2.free()
	if falhas == 0:
		print("FIM ok")
	else:
		print("FIM com %d falhas" % falhas)
	M.free()
	V[0].free()
	quit(1 if falhas else 0)
