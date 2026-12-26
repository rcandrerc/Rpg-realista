extends SceneTree
# Entrada (André 2026-12-17, "reduzir esse loading"): armadura.gd _casca (a peça de armadura que nasce da pele do
# corpo) ficou mais rápida sem mudar a conta. Confere, bit a bit, que a casca nova dá as MESMAS listas (vértices,
# normais, UV, ossos, pesos, índices) que a conta de antes (copiada aqui embaixo, _casca_velha), para todas as partes
# de REGIOES:
# 1) num corpo de teste (cápsulas de tronco, quadril, pernas e braços em T, pesos em 2 e 4 ossos com empates) preso
#    no esqueleto de um VRoid do repositório (cabelos/vc1.glb), feminino e masculino (sem osso do busto);
# 2) as cascas adiantadas em linhas de fundo (_adiantar_cascas, várias ao mesmo tempo) saem iguais às da conta velha,
#    para os sets de cada raridade, no feminino e no masculino;
# 3) se a pasta modelos/ existe (no PC; o CI não tem os corpos), em todos os corpos de verdade (Body_00, Tops,
#    Bottoms, Shoes de cada .glb).
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/casca_conta.gd

const A = preload("res://armadura.gd")
const Malhas = preload("res://malhas.gd")

var falhas := 0
var casos := 0
var t_velha := 0
var t_nova := 0

func _falha(t: String) -> void:
	falhas += 1
	if falhas <= 20:
		print("FALHOU ", t)

func _comparar(nome: String, src: MeshInstance3D, esq: Skeleton3D, teste := "") -> void:
	for parte in A.REGIOES:
		var t0 := Time.get_ticks_usec()
		var velha = _casca_velha(src, parte, esq) if teste == "" else _velha(src, parte, esq, teste == "masc")
		var t1 := Time.get_ticks_usec()
		var d0 := Malhas.Junta.diretas
		var nova: ArrayMesh = A._casca(src, parte, esq)
		var t2 := Time.get_ticks_usec()
		t_velha += t1 - t0
		t_nova += t2 - t1
		casos += 1
		if velha == null or nova == null:
			if (velha == null) != (nova == null):
				_falha("%s %s: velha %s, nova %s" % [nome, parte, velha == null, nova == null])
			continue
		var arr: Array = Malhas.arrays(nova, 0) # a lista que acabou de subir (mesmo quadro), sem ler da placa
		if Malhas.Junta.diretas != d0:
			_falha("%s %s: leu a malha da placa (o teste não vale)" % [nome, parte])
			continue
		for k in Mesh.ARRAY_MAX:
			if var_to_bytes(velha[k]) != var_to_bytes(arr[k]):
				_falha("%s %s: lista %d diferente" % [nome, parte, k])

# corpo de teste em pose de descanso (espaço do corpo: +x esquerda, +z frente), levado para o espaço do modelo
func _corpo_teste(esq: Skeleton3D, nome_sup := "") -> MeshInstance3D:
	if _corpo.is_empty():
		_corpo = _listas_corpo(esq)
	var am := ArrayMesh.new()
	Malhas.montar_superficie(am, Mesh.PRIMITIVE_TRIANGLES, _corpo.duplicate(true))
	if nome_sup != "":
		am.surface_set_name(0, nome_sup)
	var mi := MeshInstance3D.new()
	mi.mesh = am
	return mi

var _corpo: Array = [] # as listas dependem só da pose de descanso do vc1.glb, a mesma nos 9 usos: feitas uma vez

func _listas_corpo(esq: Skeleton3D) -> Array:
	var ossos: Array = []
	for b in esq.get_bone_count():
		ossos.append([b, A._F(esq.get_bone_global_rest(b).origin)])
	var V := PackedVector3Array()
	var N := PackedVector3Array()
	var B := PackedInt32Array()
	var W := PackedFloat32Array()
	var I := PackedInt32Array()
	# [centro, altura, raio, deitado]
	for c in [[Vector3(0, 1.15, 0), 0.75, 0.15, false], [Vector3(0, 0.9, 0), 0.4, 0.17, false],
			[Vector3(0.09, 0.48, 0), 0.9, 0.075, false], [Vector3(-0.09, 0.48, 0), 0.9, 0.075, false],
			[Vector3(0.33, 1.31, 0), 0.5, 0.05, true], [Vector3(-0.33, 1.31, 0), 0.5, 0.05, true],
			[Vector3(0, 1.5, 0.0), 0.3, 0.06, false], [Vector3(0.09, 0.05, 0.04), 0.25, 0.05, true]]:
		var cap := CapsuleMesh.new()
		cap.height = c[1]
		cap.radius = c[2]
		cap.radial_segments = 40
		cap.rings = 20
		var a := cap.get_mesh_arrays()
		var pv: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var pn: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
		var pi: PackedInt32Array = a[Mesh.ARRAY_INDEX]
		var base := V.size()
		var gira := Basis(Vector3(0, 0, 1), PI * 0.5) if c[3] else Basis()
		for i in pv.size():
			var p: Vector3 = gira * pv[i] + c[0]
			V.append(A._F(p))
			N.append(A._F(gira * pn[i]))
			ossos.sort_custom(func(x, y): return x[1].distance_squared_to(p) < y[1].distance_squared_to(p))
			var g := V.size() % 5
			var w: Array = [0.25, 0.25, 0.25, 0.25] if g == 0 else ([0.5, 0.5, 0.0, 0.0] if g == 1 else [0.7, 0.2, 0.1, 0.0])
			for q in 4:
				B.append(ossos[q][0])
				W.append(w[q])
		for i in pi:
			I.append(base + i)
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = V
	arr[Mesh.ARRAY_NORMAL] = N
	arr[Mesh.ARRAY_BONES] = B
	arr[Mesh.ARRAY_WEIGHTS] = W
	arr[Mesh.ARRAY_INDEX] = I
	return arr

func _initialize() -> void:
	var cena: PackedScene = load("res://cabelos/vc1.glb")
	var raiz: Node3D = cena.instantiate()
	var esq: Skeleton3D = A._esqueleto(raiz)
	A._orientar(esq)
	var src := _corpo_teste(esq)
	A._soldar(src) # lida no mesmo quadro em que subiu
	_comparar("teste_fem", src, esq, "fem")
	for b in esq.get_bone_count(): # masculino: sem osso do busto
		if "Bust" in esq.get_bone_name(b):
			esq.set_bone_name(b, "Sem_" + str(b))
	_comparar("teste_masc", src, esq, "masc")
	src.free()
	raiz.free()
	for masc in [false, true]:
		_adiantadas(masc)
	var dir := DirAccess.open("res://modelos")
	if dir != null:
		for f in dir.get_files():
			if not f.ends_with(".glb"):
				continue
			var c = load("res://modelos/" + f)
			if not (c is PackedScene):
				continue
			var r: Node = c.instantiate()
			var e: Skeleton3D = A._esqueleto(r)
			if e != null:
				A._orientar(e)
				for trecho in ["Body_00", "Tops", "Bottoms", "Shoes"]:
					var s := A._fonte(r, trecho)
					if s != null and s.mesh is ArrayMesh:
						_comparar(f + ":" + trecho, s, e)
			r.free()
	print("CASCA_CONTA %d casos, %s | velha %d ms, nova %d ms" % [casos, "ok" if falhas == 0 else "%d falhas" % falhas, t_velha / 1000, t_nova / 1000])
	quit(0 if falhas == 0 and casos > 0 else 1)

# corpo com Body_00, Tops, Bottoms e Shoes (o mesmo corpo de teste em cada um) e os sets de cada raridade
func _adiantadas(masc: bool) -> void:
	var cena: PackedScene = load("res://cabelos/vc1.glb")
	var raiz: Node3D = cena.instantiate()
	var esq: Skeleton3D = A._esqueleto(raiz)
	A._orientar(esq)
	if masc:
		for b in esq.get_bone_count():
			if "Bust" in esq.get_bone_name(b):
				esq.set_bone_name(b, "Sem_" + str(b))
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		mi.get_parent().remove_child(mi)
		mi.free()
	for trecho in ["Body_00_SKIN", "Tops_01_CLOTH", "Bottoms_01_CLOTH", "Shoes_01_CLOTH"]:
		var mi := _corpo_teste(esq, "N00_" + trecho)
		raiz.add_child(mi)
		A._soldar(mi)
	for r in [0, 4]:
		var equip := {"cabeca": {"k": "chapeu", "r": r}, "corpo": {"k": "peitoral", "r": r}, "pernas": {"k": "calca", "r": r}, "pes": {"k": "botas", "r": r}, "capa": {"k": "capa", "r": r}}
		for traje in [""]: # masculino = roupão, feminino = patrulheira (_de_roupao)
			raiz.set_meta("traje", traje)
			A._adiantadas.clear()
			A._malhas.clear()
			A._adiantar_cascas(raiz, esq, equip)
			if A._adiantadas.size() < 2:
				_falha("adiantadas r%d %s: só %d" % [r, traje, A._adiantadas.size()])
			for chave in A._adiantadas:
				var parte: String = chave.get_slice(":", 1)
				var src: MeshInstance3D = A._fonte(raiz, A.REGIOES[parte].fonte)
				var velha = _velha(src, parte, esq, masc)
				var nova = A._adiantadas[chave]
				casos += 1
				if (velha == null) != (nova == null):
					_falha("adiantada %s r%d %s: velha %s, nova %s" % [parte, r, traje, velha == null, nova == null])
				elif velha != null:
					for k in Mesh.ARRAY_MAX:
						if var_to_bytes(velha[k]) != var_to_bytes(nova[k]):
							_falha("adiantada %s r%d %s masc %s: lista %d diferente" % [parte, r, traje, masc, k])
	A._adiantadas.clear()
	A._malhas.clear()
	raiz.free()

# a conta de antes de cada parte é feita uma vez por corpo: o corpo de teste é o mesmo em todos os usos (só muda ter ou
# não osso do busto), e refazê-la para cada set levava metade do teste
var _velhas := {}

func _velha(src: MeshInstance3D, parte: String, esq: Skeleton3D, masc: bool) -> Variant:
	var k := "%s:%s" % [parte, masc]
	if not _velhas.has(k):
		_velhas[k] = _casca_velha(src, parte, esq)
	return _velhas[k]

# ---------- a conta de antes (armadura.gd até 2026-12-17), para comparar ----------
static func _casca_velha(src: MeshInstance3D, parte: String, esq: Skeleton3D) -> Variant:
	var S := A._soldar(src)
	var R := A._ref(esq)
	# 1) triângulos da região
	var dentro := {}
	var reg := {}
	for i in S.pos.size():
		var g := A._regiao(parte, S.pos[i], R)
		if g.x > 0.0:
			reg[i] = g
	var pos := PackedVector3Array()
	var nor := PackedVector3Array()
	var pesos := []
	var off := PackedFloat32Array()
	var seg := PackedFloat32Array()
	var tris := PackedInt32Array()
	var novo := {}
	var pega := func(i: int) -> int:
		if not novo.has(i):
			novo[i] = pos.size()
			pos.append(S.pos[i])
			nor.append(S.nor[i])
			pesos.append(S.pesos[i])
			off.append(reg[i].x)
			seg.append(reg[i].y)
		return novo[i]
	for t in range(0, S.tris.size(), 3):
		var a := S.tris[t]
		var b := S.tris[t + 1]
		var c := S.tris[t + 2]
		if reg.has(a) and reg.has(b) and reg.has(c):
			tris.append(pega.call(a))
			tris.append(pega.call(b))
			tris.append(pega.call(c))
	if tris.size() < 9:
		return null
	# 2) subdivide uma vez (borda mais lisa, friso mais fino)
	var meio := {}
	var t2 := PackedInt32Array()
	var mid := func(a: int, b: int) -> int:
		var k := A._aresta(a, b)
		if not meio.has(k):
			meio[k] = pos.size()
			var p := (pos[a] + pos[b]) * 0.5
			pos.append(p)
			nor.append((nor[a] + nor[b]).normalized())
			pesos.append(A._misturar(pesos[a], pesos[b]))
			var g := A._regiao(parte, p, R)
			off.append(g.x if g.x > 0.0 else (off[a] + off[b]) * 0.5)
			seg.append(g.y if g.x > 0.0 else (seg[a] + seg[b]) * 0.5)
		return meio[k]
	for t in range(0, tris.size(), 3):
		var a := tris[t]
		var b := tris[t + 1]
		var c := tris[t + 2]
		var ab: int = mid.call(a, b)
		var bc: int = mid.call(b, c)
		var ca: int = mid.call(c, a)
		t2.append_array([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca])
	tris = t2
	var n := pos.size()
	# 3) vizinhos e bordas
	var viz := []
	viz.resize(n)
	for i in n:
		viz[i] = {}
	var uso := {}
	for t in range(0, tris.size(), 3):
		for e in 3:
			var a := tris[t + e]
			var b := tris[t + (e + 1) % 3]
			viz[a][b] = true
			viz[b][a] = true
			var k := A._aresta(a, b)
			uso[k] = uso.get(k, 0) + 1
	var borda := PackedByteArray()
	borda.resize(n)
	var viz_borda := []
	viz_borda.resize(n)
	var arestas_borda := []
	for t in range(0, tris.size(), 3):
		for e in 3:
			var a := tris[t + e]
			var b := tris[t + (e + 1) % 3]
			if uso[A._aresta(a, b)] == 1:
				borda[a] = 1
				borda[b] = 1
				arestas_borda.append(Vector2i(a, b))
				if viz_borda[a] == null:
					viz_borda[a] = []
				if viz_borda[b] == null:
					viz_borda[b] = []
				viz_borda[a].append(b)
				viz_borda[b].append(a)
	# 4) contorno liso: a borda segue a malha em zigue-zague; alisa só ao longo dela
	for it in 6:
		var np := pos.duplicate()
		for i in n:
			if borda[i] and viz_borda[i] != null and viz_borda[i].size() == 2:
				np[i] = pos[i].lerp((pos[viz_borda[i][0]] + pos[viz_borda[i][1]]) * 0.5, 0.5)
		pos = np
	# 5) empurra para fora e alisa (placa lisa, sem o desenho do corpo); nunca menos que 60% do afastamento
	var base := pos.duplicate()
	for i in n:
		pos[i] = base[i] + nor[i] * off[i]
	# o peitoral alisava 20 vezes e virava um barril (André: "tá gordão"); agora segue o busto e a cintura
	# a roupa de baixo (3 mm da pele) não alisa: alisar escorrega os vértices pela curva do busto e a casca entra na pele
	# v11c (ficha técnica): no masculino a placa do peito é reta e plana, sem volume marcado: alisa bem mais
	for it in ((24 if R.masc else 7) if parte == "peito" else (0 if parte.begins_with("base") else 8)):
		var np := pos.duplicate()
		for i in n:
			if borda[i]:
				continue
			var m := Vector3.ZERO
			for j in viz[i]:
				m += pos[j]
			m /= viz[i].size()
			np[i] = pos[i].lerp(m, 0.6)
		for i in n:
			var d := (np[i] - base[i]).dot(nor[i])
			if d < off[i] * 0.6:
				np[i] += nor[i] * (off[i] * 0.6 - d)
		pos = np
	# saiote: as lâminas abriam quase na horizontal (tutu) e alargavam o quadril; agora abrem no máximo ~17 graus
	if parte.begins_with("saia"):
		pos = A._fechar_saia(pos, R)
		base = A._fechar_saia(base, R, -0.012)
	# 6) distância até a borda (friso) por relaxamento nas arestas
	var dist := PackedFloat32Array()
	dist.resize(n)
	for i in n:
		dist[i] = 0.0 if borda[i] else 1.0
	for it in 14:
		var mudou := false
		for i in n:
			if borda[i]:
				continue
			for j in viz[i]:
				var d: float = dist[j] + pos[i].distance_to(pos[j])
				if d < dist[i] - 0.0001:
					dist[i] = d
					mudou = true
		if not mudou:
			break
	# manga larga: a boca da manga cai (pano pesado pendurado do antebraço) e passa um pouco do punho
	if parte.begins_with("manga_larga"):
		for i in n:
			var ax := absf(base[i].x)
			var t := smoothstep(R.x_cotovelo - 0.04, R.x_mao + 0.02, ax)
			var eixo_y := lerpf(R.p_braco.y, R.p_mao.y, clampf((ax - R.p_braco.x) / maxf(R.p_mao.x - R.p_braco.x, 0.01), 0.0, 1.0))
			var embaixo := smoothstep(eixo_y + 0.02, eixo_y - 0.03, base[i].y)
			pos[i].y -= 0.085 * t * t * embaixo
			pos[i].x += signf(base[i].x) * 0.03 * t * t
	# borda dobrada para fora (aba enrolada)
	for i in n:
		pos[i] += nor[i] * (0.0 if parte.begins_with("base") else 0.004) * A._sino(dist[i], 0.012)
	if parte == "peito" and not R.masc:
		# quina do esterno (capa do Aethra, direção de arte): a placa sobe ~7 mm numa linha vertical no meio da
		# frente, do colarinho até a ponta do V, com um filete de friso dourado em cima dela
		for i in n:
			if pos[i].z <= 0.0 or pos[i].y > R.y_pescoco - 0.03:
				continue
			var ax := absf(pos[i].x)
			pos[i] += nor[i] * 0.007 * A._sino(ax, 0.03)
			dist[i] = minf(dist[i], ax + 0.0065)
	# 7) normais do resultado
	var vn := PackedVector3Array()
	vn.resize(n)
	for t in range(0, tris.size(), 3):
		var a := tris[t]
		var b := tris[t + 1]
		var c := tris[t + 2]
		var f := (pos[b] - pos[a]).cross(pos[c] - pos[a])
		vn[a] += f
		vn[b] += f
		vn[c] += f
	var lado := 0.0
	for i in n:
		lado += vn[i].dot(nor[i])
	var sinal := 1.0 if lado >= 0.0 else -1.0
	for i in n:
		vn[i] = (vn[i] * sinal).normalized()
		if vn[i] == Vector3.ZERO:
			vn[i] = nor[i]
	if parte == "peito":
		# placa do peito: normal de um elipsoide achatado (frente/trás) misturada à da malha, para o toon dar
		# uma faixa de sombra limpa no lado oposto à luz em vez de manchas no busto
		var lo := pos[0]
		var hi := pos[0]
		for i in n:
			lo = lo.min(pos[i])
			hi = hi.max(pos[i])
		var c := (lo + hi) * 0.5
		var rad := ((hi - lo) * 0.5).max(Vector3(0.05, 0.05, 0.05))
		rad.y *= 1.6 # mais alto que largo: as faixas ficam verticais
		for i in n:
			var d := pos[i] - c
			var en := Vector3(d.x / (rad.x * rad.x), d.y / (rad.y * rad.y), d.z / (rad.z * rad.z)).normalized()
			if en.dot(vn[i]) < 0.0:
				continue
			vn[i] = vn[i].lerp(en, 0.3).normalized() # pouco: o reflexo desenha o busto e a cintura, não uma bola
	# 8) arrays: casca + parede da borda (espessura)
	var V := PackedVector3Array(pos)
	var Nn := PackedVector3Array(vn)
	var U2 := PackedVector2Array()
	var U1 := PackedVector2Array() # v5: x e y da pose de descanso (cadarço e bordado presos no corpo)
	for i in n:
		U2.append(Vector2(dist[i], seg[i]))
		U1.append(Vector2(base[i].x, base[i].y))
	var P := pesos.duplicate()
	var I := PackedInt32Array(tris)
	for e in arestas_borda:
		var a: int = e.x
		var b: int = e.y
		var k := V.size()
		var fora := ((pos[a] + pos[b]) * 0.5 - (base[a] + base[b]) * 0.5).normalized()
		var lateral := (pos[b] - pos[a]).cross(nor[a]).normalized()
		if lateral.dot(pos[a] - A._centro(pos, tris, a)) < 0.0:
			lateral = -lateral
		var nl := (lateral * 0.8 + fora * 0.2).normalized()
		V.append_array([pos[a], pos[b], base[a] + nor[a] * 0.002, base[b] + nor[b] * 0.002])
		Nn.append_array([nl, nl, nl, nl])
		U2.append_array([Vector2(0, seg[a]), Vector2(0, seg[b]), Vector2(0, seg[a]), Vector2(0, seg[b])])
		U1.append_array([U1[a], U1[b], U1[a], U1[b]])
		P.append_array([pesos[a], pesos[b], pesos[a], pesos[b]])
		I.append_array([k, k + 2, k + 1, k + 1, k + 2, k + 3])
	# pesos em 4 ossos
	var Bo := PackedInt32Array()
	var We := PackedFloat32Array()
	for d in P:
		var ks: Array = d.keys()
		ks.sort_custom(func(x, y): return d[x] > d[y])
		var soma := 0.0
		for q in mini(4, ks.size()):
			soma += d[ks[q]]
		for q in 4:
			if q < ks.size():
				Bo.append(ks[q])
				We.append(d[ks[q]] / maxf(soma, 0.0001))
			else:
				Bo.append(0)
				We.append(0.0)
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = A._FA(V) # de volta ao espaço do modelo
	arr[Mesh.ARRAY_NORMAL] = A._FA(Nn)
	arr[Mesh.ARRAY_TEX_UV2] = U2
	arr[Mesh.ARRAY_TEX_UV] = U1
	arr[Mesh.ARRAY_BONES] = Bo
	arr[Mesh.ARRAY_WEIGHTS] = We
	arr[Mesh.ARRAY_INDEX] = I
	return arr
