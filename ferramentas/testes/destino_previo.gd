extends SceneTree
# Teleporte sem travada (André 2026-12-21, godot-prototipo/destino_previo.gd): com o destino marcado durante a
# canalização, cada parte do mundo por pedaços põe na fila (com o orçamento por quadro de sempre) o que vai estar na
# tela na chegada, e não solta. Confere com a mata (mata_perto.gd) e os veios (trabalho.gd), com peças de teste:
# (1) sem destino marcado, o teleporte monta tudo na hora (o caso de antes: JA);
# (2) com o destino marcado, a câmera parada longe monta o de lá pela fila, nada na hora, e não solta;
# (3) na chegada (desmarcado), nada nasce na hora;
# (4) cancelou (desmarcou sem ir): o que montou lá sai como sempre (SOLTA).
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/destino_previo.gd   (CI: scripts-godot.yml)
const DP = preload("res://destino_previo.gd")
const MataPerto = preload("res://mata_perto.gd")
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

# uma mata de teste: um pedaço de 32 m em cada casa de 0 a 1600 m (x) e -320 a 320 (z)
func mata() -> Node:
	var MP = MataPerto.new()
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = BoxMesh.new()
	mm.instance_count = 1
	for i in range(0, 50):
		for j in range(-10, 10):
			MP.registrar(Vector2i(i, j), [[mm, null]])
	root.add_child(MP)
	return MP

func vivos_perto(MP, p: Vector3, r: float) -> int:
	var n := 0
	for i in MP.vivos:
		if (MP.blocos[i][0] as Vector2).distance_to(Vector2(p.x, p.z)) < r:
			n += 1
	return n

func _initialize() -> void:
	DP.limpar()
	var A := Vector3(100, 5, 0)
	var B := Vector3(1300, 5, 0)
	# (1) sem destino
	var M1 = mata()
	M1.passo(A, 0.1)
	for k in 60:
		M1.passo(A, 1.0 / 30.0)
	var ja0: int = M1.n_ja
	M1.passo(B, 1.0 / 30.0)
	ok(M1.n_ja - ja0 > 20, "sem destino: o teleporte monta %d pedaços na hora (o caso de antes)" % (M1.n_ja - ja0))
	# (2) com o destino marcado: a câmera em A, o lugar de B pela fila
	var M2 = mata()
	M2.passo(A, 0.1)
	for k in 60:
		M2.passo(A, 1.0 / 30.0)
	ja0 = M2.n_ja
	DP.marcar(B)
	var t0 := Time.get_ticks_usec()
	var pior := 0
	for k in 240: # 8 s a 30 quadros
		var q := Time.get_ticks_usec()
		M2.passo(A, 1.0 / 30.0)
		pior = maxi(pior, Time.get_ticks_usec() - q)
	var la: int = vivos_perto(M2, B, M2.JA)
	ok(M2.n_ja == ja0, "marcado: nada do destino nasce na hora (%d)" % (M2.n_ja - ja0))
	ok(la > 20, "marcado: %d pedaços do destino montados pela fila (pior quadro %.1f ms)" % [la, pior / 1000.0])
	ok(vivos_perto(M2, A, M2.JA) > 20, "marcado: o lugar onde a câmera está continua montado")
	# (3) chegou: desmarca e a câmera pula para B
	DP.limpar()
	ja0 = M2.n_ja
	M2.passo(B, 1.0 / 30.0)
	ok(M2.n_ja == ja0, "chegou: nada nasce na hora (%d)" % (M2.n_ja - ja0))
	# (4) cancelou: marcado de novo em B com a câmera em A, desmarca sem ir
	var M3 = mata()
	M3.passo(A, 0.1)
	DP.marcar(B)
	for k in 240:
		M3.passo(A, 1.0 / 30.0)
	ok(vivos_perto(M3, B, M3.JA) > 20, "cancelar: antes, o destino estava montado")
	DP.limpar()
	M3.passo(A, 1.0) # a conferência seguinte
	ok(vivos_perto(M3, B, M3.SOLTA) == 0, "cancelou: o que montou lá saiu")
	# a conta do destino
	DP.marcar(Vector3(10, 0, 0))
	ok(is_equal_approx(DP.dist(13, 4), 5.0) and DP.perto(10 + 100 + DP.MARGEM - 1, 0, 100) and not DP.perto(10 + 100 + DP.MARGEM + 1, 0, 100), "distância e margem do destino")
	DP.limpar()
	ok(DP.ponto() == null and DP.dist(0, 0) == INF, "desmarcado: sem destino")
	print("FIM falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)
