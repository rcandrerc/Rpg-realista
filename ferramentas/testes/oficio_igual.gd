extends SceneTree
# Entrada (André 2026-12-17, "carregar o mais rápido possível"): a roupa de ofício dos NPCs (visual_npc.gd
# _roupa_de_oficio: saia, avental, corpete, faixa) guarda o anel medido (_aneis) e a malha pronta (_malhas_oficio) por
# corpo e medida, e NPC do mesmo corpo com outra cor reaproveita. Confere, bit a bit, que o NPC feito com o que ficou
# guardado de outro (outra cor) sai com as MESMAS malhas que sairiam feitas do zero, e no mesmo lugar (pele ou
# quadril), para várias roupas (saia até o joelho e até a canela, avental, corpete, faixa), e que medida diferente
# no mesmo corpo não pega a malha da outra.
# Corpo de teste: cápsulas presas no esqueleto de um VRoid do repositório (cabelos/vc1.glb), com pele (Skin).
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/oficio_igual.gd

const VN = preload("res://visual_npc.gd")
const Malhas = preload("res://malhas.gd")

var falhas := 0
var casos := 0
var cena: PackedScene
var corpo: ArrayMesh
var pele: Skin

func _falha(t: String) -> void:
	falhas += 1
	if falhas <= 20:
		print("FALHOU ", t)

func _limpar() -> void:
	VN._pronto.clear()
	VN._aneis.clear()
	VN._malhas_oficio.clear()

func _boneco() -> Node3D:
	var raiz: Node3D = cena.instantiate()
	var esq: Skeleton3D = VN._esqueleto(raiz)
	var mi := MeshInstance3D.new()
	mi.name = "Corpo"
	mi.mesh = corpo
	mi.skin = pele
	esq.add_child(mi)
	mi.skeleton = mi.get_path_to(esq)
	return raiz

# [caminho do nó, tem pele, listas] de cada malha da roupa de ofício
func _feito(raiz: Node3D) -> Array:
	var r: Array = []
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		var dentro := str(mi.name) == "Oficio_saia" or str(raiz.get_path_to(mi)).contains("Oficio")
		if not dentro:
			continue
		var arr: Array = Malhas.arrays(mi.mesh, 0)
		r.append([str(raiz.get_path_to(mi)).get_slice("@", 0), mi.skin != null, var_to_bytes(arr)])
	r.sort_custom(func(a, b): return a[0] + str(a[2].size()) < b[0] + str(b[2].size()))
	return r

func _corpo_teste(esq: Skeleton3D) -> void:
	var ossos: Array = []
	for b in esq.get_bone_count():
		ossos.append([b, esq.get_bone_global_rest(b).origin])
	var V := PackedVector3Array()
	var N := PackedVector3Array()
	var B := PackedInt32Array()
	var W := PackedFloat32Array()
	var I := PackedInt32Array()
	var f: float = VN._frente(esq) # +z do corpo = frente
	for c in [[Vector3(0, 1.15, 0), 0.75, 0.15], [Vector3(0, 0.9, 0), 0.4, 0.17], [Vector3(0.09, 0.48, 0), 0.9, 0.075], [Vector3(-0.09, 0.48, 0), 0.9, 0.075]]:
		var cap := CapsuleMesh.new()
		cap.height = c[1]
		cap.radius = c[2]
		cap.radial_segments = 40
		cap.rings = 24
		var a := cap.get_mesh_arrays()
		var base := V.size()
		for i in (a[Mesh.ARRAY_VERTEX] as PackedVector3Array).size():
			var p: Vector3 = a[Mesh.ARRAY_VERTEX][i] + c[0]
			p.z *= f
			V.append(p)
			N.append(a[Mesh.ARRAY_NORMAL][i])
			ossos.sort_custom(func(x, y): return x[1].distance_squared_to(p) < y[1].distance_squared_to(p))
			for q in 4:
				B.append(ossos[q][0])
				W.append([0.6, 0.25, 0.15, 0.0][q])
		for i in a[Mesh.ARRAY_INDEX]:
			I.append(base + i)
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = V
	arr[Mesh.ARRAY_NORMAL] = N
	arr[Mesh.ARRAY_BONES] = B
	arr[Mesh.ARRAY_WEIGHTS] = W
	arr[Mesh.ARRAY_INDEX] = I
	corpo = ArrayMesh.new()
	Malhas.montar_superficie(corpo, Mesh.PRIMITIVE_TRIANGLES, arr)
	corpo.surface_set_name(0, "N00_000_00_Body_00_SKIN")
	pele = Skin.new()
	for b in esq.get_bone_count():
		pele.add_named_bind(esq.get_bone_name(b), esq.get_bone_global_rest(b).affine_inverse())

func _initialize() -> void:
	VN.listas_no_teste = true
	cena = load("res://cabelos/vc1.glb")
	var r0: Node3D = cena.instantiate()
	_corpo_teste(VN._esqueleto(r0))
	r0.free()
	var roupas := [
		[{"saia": 0x5a4a3a, "ate": "canela", "faixa": 0x8a7350}, {"saia": 0x3a5a8a, "ate": "canela", "faixa": 0xe4dccb}],
		[{"saia": 0x3a5a8a, "ate": "joelho", "faixa": 0xe4dccb}, {"saia": 0x6b4a2e, "ate": "joelho", "faixa": 0x112233}],
		[{"corpete": 0xa9622c, "saia": 0x6b4a2e, "ate": "joelho", "avental": 0xe8dfc8}, {"corpete": 0x223344, "saia": 0x998877, "ate": "joelho", "avental": 0x445566}],
		[{"faixa": 0x8a7350}, {"faixa": 0x101010}],
		[{"corpete": 0xa9622c}, {"corpete": 0x00ff00}],
		# medidas diferentes no mesmo corpo: a saia até a canela não pode servir para a até o joelho
		[{"saia": 0x5a4a3a, "ate": "canela"}, {"saia": 0x5a4a3a, "ate": "joelho"}, false],
		[{"saia": 0x5a4a3a, "ate": "joelho", "avental": 0xe8dfc8}, {"saia": 0x5a4a3a, "ate": "joelho"}, false],
	]
	var nos: Array = []
	for par in roupas:
		# do zero, sem guardar nada (a conta de antes)
		_limpar()
		VN.sem_guardar = true
		var r1 := _boneco()
		nos.append(r1)
		VN._roupa_de_oficio(r1, VN._esqueleto(r1), par[1])
		var zero := _feito(r1)
		VN.sem_guardar = false
		# com o que ficou guardado do outro NPC (outra cor)
		_limpar()
		var r2 := _boneco()
		nos.append(r2)
		VN._roupa_de_oficio(r2, VN._esqueleto(r2), par[0])
		var guardadas: int = VN._malhas_oficio.size()
		var r3 := _boneco()
		nos.append(r3)
		VN._roupa_de_oficio(r3, VN._esqueleto(r3), par[1])
		var reuso := _feito(r3)
		casos += 1
		if par.size() < 3 and (guardadas == 0 or VN._malhas_oficio.size() != guardadas):
			_falha("%s: não reaproveitou (%d guardadas, %d depois)" % [par[1], guardadas, VN._malhas_oficio.size()])
		if zero.is_empty() or zero.size() != reuso.size():
			_falha("%s: %d malhas do zero, %d reaproveitadas" % [par[1], zero.size(), reuso.size()])
			continue
		for i in zero.size():
			if zero[i][0] != reuso[i][0] or zero[i][1] != reuso[i][1] or zero[i][2] != reuso[i][2]:
				_falha("%s: malha %s diferente" % [par[1], zero[i][0]])
	for n in nos:
		n.free()
	print("OFICIO_IGUAL %d roupas, %s" % [casos, "ok" if falhas == 0 else "%d falhas" % falhas])
	quit(0 if falhas == 0 and casos > 0 else 1)
