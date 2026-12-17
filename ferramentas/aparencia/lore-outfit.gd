extends SceneTree
# Ferramenta (roda no PC ou na nuvem, não vai no app). Roupas de Lore de RAPAZ feitas de roupa 3D de verdade de outro
# esqueleto (André 2026-12-17: "quero novas, não repintar roupa"): Modular Character Outfits - Fantasy da Quaternius
# (CC0, New-Game-Anime-fontes pacotes_cc0/quaternius_modular-character-outfits-fantasy). A roupa vem num esqueleto de
# Unreal (pelvis, spine_01, upperarm_l...), num corpo mais alto e mais forte que o do rapaz do VRoid.
# Como encaixa: cada osso do doador vira o osso igual do rapaz (MAPA); a roupa é girada para a direção do osso do rapaz,
# esticada no comprimento dele e apertada na grossura dele (a grossura sai do próprio corpo do rapaz no jogo, já vestido
# como o Armadura.vestir deixa, e das peças de baixo da roupa do doador). Depois cada ponto que ficou por dentro da pele
# é empurrado para fora (camadas: o que vai por cima, cinto, braçadeira e ombreira, fica mais longe).
# Grava godot-prototipo/lore/<id>/ no formato do lore-prep.gd (dados.json, malha.res, t0.png): o lore.gd veste igual.
#   godot --headless --path godot-prototipo -s ../ferramentas/aparencia/lore-outfit.gd -- <pasta dos .gltf> [id ...]
# A pasta precisa dos .gltf/.bin das Outfits e das texturas T_Ranger_BaseColor.png e T_Peasant_BaseColor.png.

const LADO := 1024
const CORPO := "res://modelos/cabelo_m.glb" # o rapaz do jogo
# id -> [arquivo, {malha do doador: [tipo da peça no lore.gd, camada]}]; tipo: Tops (cima), Bottoms (calça),
# Shoes (bota), Accessory (capuz, ombreira). Camada 0 = colada na pele, 1 = por cima da 0, 2 = por cima da 1.
const TRAJES := {
	"patrulheiro": ["Male_Ranger.gltf", {
		"Male_Ranger_Body": ["Tops", 1], "Male_Ranger_Arms": ["Tops", 0], "Male_Ranger_Legs": ["Bottoms", 0],
		"Male_Ranger_Feet_Boots": ["Shoes", 1], "Male_Ranger_Body_Belt_1": ["Tops", 2], "Male_Ranger_Body_Belt_2": ["Tops", 2],
		"Male_Ranger_Arms_Bracer": ["Tops", 2], "Male_Ranger_Head_Hood": ["Accessory", 1]}],
	"campones": ["Male_Peasant.gltf", {
		"Male_Peasant_Body": ["Tops", 1], "Male_Peasant_Arms": ["Tops", 0], "Male_Peasant_Legs": ["Bottoms", 0],
		"Male_Peasant_Feet": ["Shoes", 1]}],
}
# peças soltas para combinar: id -> [traje, tipos que entram]
const PECAS := {
	"p_patrulheiro_baixo": ["patrulheiro", ["Bottoms"]], "p_patrulheiro_pe": ["patrulheiro", ["Shoes"]],
	"p_patrulheiro_acessorio": ["patrulheiro", ["Accessory"]],
	"p_campones_baixo": ["campones", ["Bottoms"]], "p_campones_pe": ["campones", ["Shoes"]],
}
const FOLGA := 0.012 # distância mínima da pele (o lore.gd ainda garante 14 mm no jogo)
const CAMADA := 0.008 # cada camada a mais fica isso mais longe
const SKIN_PELE := "MI_Regular_Male" # pele do boneco da Quaternius (mãos e braços): não entra

const MAPA := {
	"pelvis": "J_Bip_C_Hips", "spine_01": "J_Bip_C_Spine", "spine_02": "J_Bip_C_Chest", "spine_03": "J_Bip_C_UpperChest",
	"neck_01": "J_Bip_C_Neck", "Head": "J_Bip_C_Head",
	"clavicle_l": "J_Bip_L_Shoulder", "upperarm_l": "J_Bip_L_UpperArm", "lowerarm_l": "J_Bip_L_LowerArm", "hand_l": "J_Bip_L_Hand",
	"thigh_l": "J_Bip_L_UpperLeg", "calf_l": "J_Bip_L_LowerLeg", "foot_l": "J_Bip_L_Foot", "ball_l": "J_Bip_L_ToeBase",
	"thumb_01_l": "J_Bip_L_Thumb1", "thumb_02_l": "J_Bip_L_Thumb2", "thumb_03_l": "J_Bip_L_Thumb3",
	"index_01_l": "J_Bip_L_Index1", "index_02_l": "J_Bip_L_Index2", "index_03_l": "J_Bip_L_Index3",
	"middle_01_l": "J_Bip_L_Middle1", "middle_02_l": "J_Bip_L_Middle2", "middle_03_l": "J_Bip_L_Middle3",
	"ring_01_l": "J_Bip_L_Ring1", "ring_02_l": "J_Bip_L_Ring2", "ring_03_l": "J_Bip_L_Ring3",
	"pinky_01_l": "J_Bip_L_Little1", "pinky_02_l": "J_Bip_L_Little2", "pinky_03_l": "J_Bip_L_Little3",
}
# osso -> o filho que dá a direção dele (sem filho: usa a do pai)
const FILHO := {"pelvis": "spine_01", "spine_01": "spine_02", "spine_02": "spine_03", "spine_03": "neck_01", "neck_01": "Head",
	"clavicle_l": "upperarm_l", "upperarm_l": "lowerarm_l", "lowerarm_l": "hand_l", "hand_l": "middle_01_l",
	"thigh_l": "calf_l", "calf_l": "foot_l", "foot_l": "ball_l"}
const TRONCO := ["pelvis", "spine_01", "spine_02", "spine_03"] # grossura de lado e de frente separadas

var dados_heroi := {}

func _initialize() -> void:
	var a := OS.get_cmdline_user_args()
	var base := a[0] if a.size() > 0 else "/tmp/q"
	var so := a.slice(1)
	var heroi: Node3D = load(CORPO).instantiate()
	root.add_child(heroi)
	preload("res://armadura.gd").vestir(heroi, {}) # o rapaz como o Lore encontra no jogo (sem armadura)
	await process_frame
	dados_heroi = _corpo_heroi(heroi)
	var feitos := {}
	for id in TRAJES:
		if so.is_empty() or id in so or _alguma_peca(so, id):
			feitos[id] = _traje(id, base.path_join(TRAJES[id][0]), TRAJES[id][1], base.path_join(TRAJES[id][2]) if TRAJES[id].size() > 2 else "")
	for pid in PECAS:
		var t: String = PECAS[pid][0]
		if feitos.has(t) and (so.is_empty() or pid in so or t in so):
			_peca(pid, t, PECAS[pid][1])
	quit()

func _alguma_peca(so: Array, id: String) -> bool:
	for p in so:
		if PECAS.has(p) and PECAS[p][0] == id:
			return true
	return false

func _esq(n: Node) -> Skeleton3D:
	if n is Skeleton3D:
		return n
	for c in n.get_children():
		var r := _esq(c)
		if r:
			return r
	return null

func _t(t: Transform3D) -> Array:
	var b := t.basis
	return [b.x.x, b.x.y, b.x.z, b.y.x, b.y.y, b.y.z, b.z.x, b.z.y, b.z.z, t.origin.x, t.origin.y, t.origin.z]

# nome do osso do doador -> osso do rapaz (lado direito: _r -> _R_; ponta "leaf" e o que não existe: o pai)
func _mapear(esq: Skeleton3D, nome: String) -> String:
	var i := esq.find_bone(nome)
	while i >= 0:
		var n := esq.get_bone_name(i)
		var k: String = n.replace("_r", "_l") if n.ends_with("_r") else n
		if MAPA.has(k):
			var h: String = MAPA[k]
			return h.replace("_L_", "_R_") if n.ends_with("_r") else h
		i = esq.get_bone_parent(i)
	return "J_Bip_C_Hips"

# pontos da pele do rapaz (o que fica debaixo da roupa de Lore no jogo), com normal e osso mais forte
func _corpo_heroi(heroi: Node3D) -> Dictionary:
	var esq := _esq(heroi)
	var pos := PackedVector3Array()
	var nor := PackedVector3Array()
	var osso := PackedInt32Array()
	var cab := PackedVector3Array() # cabeça com o cabelo (o capuz passa por fora dele)
	for mi in esq.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null or not mi.is_visible_in_tree() or not (mi.mesh is ArrayMesh):
			continue
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			var n: String = (m.resource_name if m else "") + "|" + str(mi.mesh.surface_get_name(s))
			var cabelo := "HAIR" in n or "Hair" in n
			if ("FACE" in n or "EYE" in n or "Face" in n or "Outline" in n) and not ("Face_00_SKIN" in n):
				continue
			var arr: Array = mi.mesh.surface_get_arrays(s)
			var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
			var nn: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
			var bo: PackedInt32Array = arr[Mesh.ARRAY_BONES]
			var w: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
			var por := w.size() / maxi(1, v.size())
			for i in v.size():
				var p := _pose_rest(esq, mi.skin, v[i], bo, w, i, por)
				if cabelo or "Face_00_SKIN" in n:
					cab.append(p)
				if cabelo:
					continue
				pos.append(p)
				nor.append(_rot_rest(esq, mi.skin, nn[i], bo, w, i, por).normalized())
				var mb := 0
				for j in por:
					if w[i * por + j] > w[i * por + mb]:
						mb = j
				var bn := esq.find_bone(String(mi.skin.get_bind_name(bo[i * por + mb]))) if mi.skin else -1
				osso.append(bn)
	var ossos := {}
	for i in esq.get_bone_count():
		ossos[esq.get_bone_name(i)] = esq.get_bone_global_rest(i)
	var lista := []
	for i in esq.get_bone_count():
		var p := esq.get_bone_parent(i)
		lista.append({"nome": esq.get_bone_name(i), "pai": esq.get_bone_name(p) if p >= 0 else "", "g": _t(esq.get_bone_global_rest(i))})
	return {"esq": esq, "pos": pos, "nor": nor, "osso": osso, "cab": cab, "ossos": ossos, "lista": lista}

func _bind(esq: Skeleton3D, skin: Skin, b: int) -> Transform3D:
	var nome := String(skin.get_bind_name(b))
	var i := esq.find_bone(nome) if nome != "" else skin.get_bind_bone(b)
	return esq.get_bone_global_rest(i) * skin.get_bind_pose(b)

func _pose_rest(esq: Skeleton3D, skin: Skin, v: Vector3, bo: PackedInt32Array, w: PackedFloat32Array, i: int, por: int) -> Vector3:
	if skin == null or por == 0:
		return v
	var q := Vector3.ZERO
	var tw := 0.0
	for j in por:
		var ww := w[i * por + j]
		if ww > 0.0:
			q += (_bind(esq, skin, bo[i * por + j]) * v) * ww
			tw += ww
	return q / maxf(tw, 0.0001)

func _rot_rest(esq: Skeleton3D, skin: Skin, n: Vector3, bo: PackedInt32Array, w: PackedFloat32Array, i: int, por: int) -> Vector3:
	if skin == null or por == 0:
		return n
	var q := Vector3.ZERO
	for j in por:
		var ww := w[i * por + j]
		if ww > 0.0:
			q += (_bind(esq, skin, bo[i * por + j]).basis * n) * ww
	return q

# posição de um osso do doador no espaço do rapaz antes de encaixar (só virado de frente: o doador olha para +Z)
const VIRA := Basis(Vector3.UP, PI)

func _traje(id: String, caminho: String, partes: Dictionary, outra_tex := "") -> Dictionary:
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	if doc.append_from_file(caminho, st) != OK:
		push_error("não abriu " + caminho)
		return {}
	var raiz: Node3D = doc.generate_scene(st)
	root.add_child(raiz)
	var de := _esq(raiz)
	var H: Dictionary = dados_heroi.ossos
	var he: Skeleton3D = dados_heroi.esq
	# ---- encaixe de cada osso mapeado: A(x) = H + R * S * (x - D) ----
	var jd := {} # osso do doador -> posição (virada)
	for i in de.get_bone_count():
		jd[de.get_bone_name(i)] = VIRA * de.get_bone_global_rest(i).origin
	var pecas_d := [] # [nome, arrays com posições viradas, tipo, camada]
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		var nome_m: String = str(mi.name)
		for chave in partes:
			if nome_m == chave or nome_m.begins_with(chave):
				pass
		var info = null
		for chave in partes:
			if nome_m == chave or (nome_m.begins_with(str(chave)) and info == null):
				info = partes[chave]
		if info == null:
			continue
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			if m and SKIN_PELE in m.resource_name:
				continue
			var arr: Array = mi.mesh.surface_get_arrays(s)
			var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
			var nn: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
			var bo: PackedInt32Array = arr[Mesh.ARRAY_BONES]
			var w: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
			var por := w.size() / maxi(1, v.size())
			var pv := PackedVector3Array()
			var pn := PackedVector3Array()
			var nomes := PackedStringArray() # por peso: nome do osso do doador
			for i in v.size():
				pv.append(VIRA * _pose_rest(de, mi.skin, v[i], bo, w, i, por))
				pn.append((VIRA * _rot_rest(de, mi.skin, nn[i], bo, w, i, por)).normalized())
				for j in por:
					nomes.append(de.get_bone_name(de.find_bone(String(mi.skin.get_bind_name(bo[i * por + j])))) if mi.skin.get_bind_name(bo[i * por + j]) != &"" else de.get_bone_name(mi.skin.get_bind_bone(bo[i * por + j])))
			var tex: Texture2D = m.albedo_texture if m is BaseMaterial3D else null
			pecas_d.append({"nome": nome_m, "arr": arr, "pv": pv, "pn": pn, "nomes": nomes, "w": w, "por": por, "tipo": info[0], "camada": int(info[1]), "tex": tex, "mat": m.resource_name if m else ""})
	# grossura: do rapaz (pele) e do doador (peças de baixo, camada 0 e 1 sem cinto)
	var enc := {} # osso do doador -> {D, H, R, sa, sx, sz, u}
	for k in MAPA:
		for lado in (["_l", "_r"] if k.ends_with("_l") else [""]):
			var dn: String = k.replace("_l", lado) if lado != "" else k
			if not jd.has(dn):
				continue
			var hn: String = MAPA[k].replace("_L_", "_R_") if lado == "_r" else MAPA[k]
			if not H.has(hn):
				continue
			var fd: String = FILHO.get(k, "")
			if fd != "" and lado != "":
				fd = fd.replace("_l", lado)
			var D: Vector3 = jd[dn]
			var Hp: Vector3 = H[hn].origin
			var u := Vector3.ZERO
			var vv := Vector3.ZERO
			var sa := 1.0
			if fd != "" and jd.has(fd):
				var hf: String = MAPA[FILHO[k]].replace("_L_", "_R_") if lado == "_r" else MAPA[FILHO[k]]
				u = jd[fd] - D
				vv = H[hf].origin - Hp
				sa = vv.length() / maxf(u.length(), 0.001)
			enc[dn] = {"D": D, "H": Hp, "u": u.normalized(), "v": vv.normalized(), "sa": sa, "hn": hn}
	# osso sem filho: direção e comprimento do pai
	for dn in enc:
		if enc[dn].u == Vector3.ZERO:
			var p := de.get_bone_parent(de.find_bone(dn))
			while p >= 0 and not enc.has(de.get_bone_name(p)):
				p = de.get_bone_parent(p)
			if p >= 0:
				var e: Dictionary = enc[de.get_bone_name(p)]
				enc[dn].u = e.u
				enc[dn].v = e.v
				enc[dn].sa = e.sa
			else:
				enc[dn].u = Vector3.UP
				enc[dn].v = Vector3.UP
	for dn in enc:
		var e: Dictionary = enc[dn]
		e.R = _arco(e.u, e.v)
		e.sx = 1.0
		e.sz = 1.0
	_grossura(enc, pecas_d, de)
	# ---- leva cada ponto ----
	var malha := ArrayMesh.new()
	var pecas := []
	var binds := [] # nomes dos ossos do rapaz na ordem dos índices
	var idx := {}
	var tex_salva := ""
	var dir := "res://lore/" + id
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dir))
	var todas := [] # para o empurrão: [peça, posições novas]
	for pc in pecas_d:
		var pv: PackedVector3Array = pc.pv
		var nv := PackedVector3Array()
		var nn := PackedVector3Array()
		var bo := PackedInt32Array()
		var ww := PackedFloat32Array()
		var por: int = pc.por
		for i in pv.size():
			var q := Vector3.ZERO
			var qn := Vector3.ZERO
			var tw := 0.0
			var pesos := {}
			for j in por:
				var w: float = pc.w[i * por + j]
				if w <= 0.0:
					continue
				var dn: String = _ancestral(de, pc.nomes[i * por + j], enc)
				var e: Dictionary = enc[dn]
				q += _levar(e, pv[i]) * w
				qn += (e.R * pc.pn[i]) * w
				tw += w
				var hn: String = _mapear(de, pc.nomes[i * por + j])
				if pc.tipo == "Tops" and "UpperLeg" in hn:
					# barra da túnica/camisa presa na coxa rasgava entre as pernas no golpe: metade fica no quadril
					pesos["J_Bip_C_Hips"] = pesos.get("J_Bip_C_Hips", 0.0) + w * 0.6
					w *= 0.4
				pesos[hn] = pesos.get(hn, 0.0) + w
			nv.append(q / maxf(tw, 0.0001))
			nn.append(qn.normalized())
			# 4 pesos maiores
			var ks := pesos.keys()
			ks.sort_custom(func(x, y): return pesos[x] > pesos[y])
			var soma := 0.0
			for j in 4:
				if j < ks.size():
					soma += pesos[ks[j]]
			for j in 4:
				if j < ks.size():
					if not idx.has(ks[j]):
						idx[ks[j]] = binds.size()
						binds.append(ks[j])
					bo.append(idx[ks[j]])
					ww.append(pesos[ks[j]] / maxf(soma, 0.0001))
				else:
					bo.append(0)
					ww.append(0.0)
		todas.append([pc, nv, nn, bo, ww])
	# ---- empurra para fora da pele, por camada ----
	var grade := _grade(dados_heroi.pos)
	for t in todas:
		_por_fora(t[1], dados_heroi.pos, dados_heroi.nor, grade, FOLGA + CAMADA * int(t[0].camada), t[0].nome.ends_with("Hood"))
	for t in todas:
		var pc: Dictionary = t[0]
		var arr: Array = pc.arr.duplicate()
		arr[Mesh.ARRAY_VERTEX] = t[1]
		arr[Mesh.ARRAY_NORMAL] = t[2]
		arr[Mesh.ARRAY_BONES] = t[3]
		arr[Mesh.ARRAY_WEIGHTS] = t[4]
		arr[Mesh.ARRAY_TANGENT] = null
		arr[Mesh.ARRAY_TEX_UV2] = null
		# o doador olha para o outro lado: virar troca a ordem dos triângulos? (giro de 180° não espelha: não troca)
		malha.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		var nome_s := "%s_%s_01_CLOTH" % [pc.nome, pc.tipo]
		malha.surface_set_name(malha.get_surface_count() - 1, nome_s)
		if tex_salva == "" and pc.tex:
			var img: Image = Image.load_from_file(outra_tex) if outra_tex != "" else pc.tex.get_image().duplicate()
			if img.is_compressed():
				img.decompress()
			img.convert(Image.FORMAT_RGBA8)
			if img.get_width() > LADO:
				img.resize(LADO, LADO * img.get_height() / img.get_width(), Image.INTERPOLATE_LANCZOS)
			img.save_png(ProjectSettings.globalize_path(dir.path_join("t0.png")))
			tex_salva = "t0.png"
		pecas.append({"nome": nome_s, "textura": "t0.png", "cor": [1, 1, 1], "recorte": false})
	ResourceSaver.save(malha, dir + "/malha.res", ResourceSaver.FLAG_COMPRESS)
	var bl := []
	for hn in binds:
		bl.append({"nome": hn, "p": _t(H[hn].affine_inverse())})
	var d := {"id": id, "ossos": dados_heroi.lista, "binds": bl, "cadeias": [], "colisores": [], "pecas": pecas}
	var f := FileAccess.open(dir + "/dados.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(d))
	f.close()
	print(id, ": ", malha.get_surface_count(), " peças, ", binds.size(), " ossos")
	raiz.queue_free()
	return d

# peça solta: as superfícies de um tipo do traje já feito
func _peca(pid: String, traje: String, tipos: Array) -> void:
	var dt: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://lore/%s/dados.json" % traje))
	var m: ArrayMesh = load("res://lore/%s/malha.res" % traje)
	var nova := ArrayMesh.new()
	var pecas := []
	for s in m.get_surface_count():
		var n := m.surface_get_name(s)
		var ok := false
		for t in tipos:
			if "_" + t + "_" in n:
				ok = true
		if not ok:
			continue
		nova.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, m.surface_get_arrays(s))
		nova.surface_set_name(nova.get_surface_count() - 1, n)
		var p: Dictionary = dt.pecas[s].duplicate()
		p.textura = traje + "/t0.png" # mesma textura do traje (lore.gd: "pasta/arquivo")
		pecas.append(p)
	var dir := "res://lore/" + pid
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dir))
	ResourceSaver.save(nova, dir + "/malha.res", ResourceSaver.FLAG_COMPRESS)
	dt.id = pid
	dt.pecas = pecas
	var f := FileAccess.open(dir + "/dados.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(dt))
	f.close()
	print(pid, ": ", nova.get_surface_count(), " peças")

func _ancestral(de: Skeleton3D, nome: String, enc: Dictionary) -> String:
	var i := de.find_bone(nome)
	while i >= 0:
		if enc.has(de.get_bone_name(i)):
			return de.get_bone_name(i)
		i = de.get_bone_parent(i)
	return "pelvis"

func _arco(u: Vector3, v: Vector3) -> Basis:
	if u.length() < 0.5 or v.length() < 0.5:
		return Basis.IDENTITY
	var c := u.cross(v)
	if c.length() < 0.00001:
		return Basis.IDENTITY if u.dot(v) > 0 else Basis(Vector3.UP, PI)
	return Basis(c.normalized(), u.angle_to(v))

# eixo lateral do osso (x) e de frente (z), perpendiculares a u
func _eixos(u: Vector3) -> Array:
	var x := Vector3.RIGHT - u * u.dot(Vector3.RIGHT)
	if x.length() < 0.3:
		x = Vector3.UP - u * u.dot(Vector3.UP)
	x = x.normalized()
	return [x, u.cross(x).normalized()]

func _levar(e: Dictionary, p: Vector3) -> Vector3:
	var r: Vector3 = p - e.D
	var u: Vector3 = e.u
	var ax := _eixos(u)
	var a := r.dot(u)
	var x := r.dot(ax[0])
	var z := r.dot(ax[1])
	var loc: Vector3 = u * a * e.sa + ax[0] * x * e.sx + ax[1] * z * e.sz
	return e.H + e.R * loc

# grossura: para cada osso, quanto a roupa do doador sai do osso (percentil das peças de camada 0/1) e quanto a pele
# do rapaz sai do osso dele. Tronco: lado (x) e frente (z) separados; braço e perna: igual nos dois.
func _grossura(enc: Dictionary, pecas_d: Array, de: Skeleton3D) -> void:
	var dist_d := {} # osso -> [xs, zs]
	for pc in pecas_d:
		if int(pc.camada) > 1 or pc.tipo == "Accessory" or pc.tipo == "Shoes":
			continue
		var pv: PackedVector3Array = pc.pv
		for i in pv.size():
			var mb := 0
			for j in pc.por:
				if pc.w[i * pc.por + j] > pc.w[i * pc.por + mb]:
					mb = j
			var dn: String = _ancestral(de, pc.nomes[i * pc.por + mb], enc)
			_junta(dist_d, dn, enc[dn], pv[i])
	var dist_h := {}
	var he: Skeleton3D = dados_heroi.esq
	var por_h := {}
	for dn in enc:
		por_h[enc[dn].hn] = dn
	for i in dados_heroi.pos.size():
		var bi: int = dados_heroi.osso[i]
		if bi < 0:
			continue
		var hn: String = he.get_bone_name(bi)
		while not por_h.has(hn) and he.get_bone_parent(he.find_bone(hn)) >= 0:
			hn = he.get_bone_name(he.get_bone_parent(he.find_bone(hn)))
		if not por_h.has(hn):
			continue
		var dn: String = por_h[hn]
		var e: Dictionary = enc[dn]
		_junta(dist_h, dn, {"D": e.H, "u": e.v}, dados_heroi.pos[i])
	for dn in enc:
		if not dist_d.has(dn) or not dist_h.has(dn) or dist_d[dn][0].size() < 20 or dist_h[dn][0].size() < 20:
			continue
		var tronco: bool = dn in TRONCO
		var px_d := _perc(dist_d[dn][0], 0.9) - FOLGA
		var pz_d := _perc(dist_d[dn][1], 0.9) - FOLGA
		var px_h := _perc(dist_h[dn][0], 0.9)
		var pz_h := _perc(dist_h[dn][1], 0.9)
		if tronco:
			enc[dn].sx = clampf(px_h / maxf(px_d, 0.01), 0.6, 1.3)
			enc[dn].sz = clampf(pz_h / maxf(pz_d, 0.01), 0.6, 1.3)
		else:
			var k := clampf((px_h + pz_h) / maxf(px_d + pz_d, 0.01), 0.6, 1.3)
			enc[dn].sx = k
			enc[dn].sz = k
		print("  grossura ", dn, " x ", snappedf(enc[dn].sx, 0.01), " z ", snappedf(enc[dn].sz, 0.01), " comp ", snappedf(enc[dn].sa, 0.01))
	# cabeça: o capuz passa por fora do cabelo do VRoid (bem maior que a cabeça da Quaternius)
	if enc.has("Head"):
		var e: Dictionary = enc["Head"]
		var xs := PackedFloat32Array()
		var zs := PackedFloat32Array()
		for p in dados_heroi.cab:
			var r: Vector3 = p - e.H
			var ax := _eixos(e.v)
			xs.append(absf(r.dot(ax[0])))
			zs.append(absf(r.dot(ax[1])))
		var hx := _perc(xs, 0.97)
		var hz := _perc(zs, 0.97)
		var capuz := {}
		for pc in pecas_d:
			if str(pc.nome).ends_with("Hood"):
				for p in pc.pv:
					if p.y > e.D.y - 0.02:
						_junta(capuz, "Head", e, p)
		if capuz.has("Head") and capuz["Head"][0].size() > 20:
			# o capuz por dentro (percentil 40) tem que passar por fora do cabelo (percentil 97) com folga
			e.sx = clampf((hx + 0.02) / maxf(_perc(capuz["Head"][0], 0.4), 0.01), 0.8, 1.25)
			e.sz = clampf((hz + 0.02) / maxf(_perc(capuz["Head"][1], 0.4), 0.01), 0.8, 1.25)
			e.sa = maxf(e.sa, (e.sx + e.sz) * 0.5)
		print("  cabeça x ", snappedf(e.sx, 0.01), " z ", snappedf(e.sz, 0.01))

func _junta(d: Dictionary, dn: String, e: Dictionary, p: Vector3) -> void:
	if not d.has(dn):
		d[dn] = [PackedFloat32Array(), PackedFloat32Array()]
	var r: Vector3 = p - e.D
	var ax := _eixos(e.u)
	d[dn][0].append(absf(r.dot(ax[0])))
	d[dn][1].append(absf(r.dot(ax[1])))

func _perc(a: PackedFloat32Array, f: float) -> float:
	if a.is_empty():
		return 0.0
	var b := a.duplicate()
	b.sort()
	return b[clampi(int(b.size() * f), 0, b.size() - 1)]

const CELULA := 0.03
func _grade(pos: PackedVector3Array) -> Dictionary:
	var g := {}
	for i in pos.size():
		var k := Vector3i((pos[i] / CELULA).floor())
		if not g.has(k):
			g[k] = PackedInt32Array()
		g[k].append(i)
	return g

# cada ponto que ficou por dentro (ou mais perto que `folga`) da pele é empurrado para fora pela normal da pele
func _por_fora(v: PackedVector3Array, pos: PackedVector3Array, nor: PackedVector3Array, grade: Dictionary, folga: float, capuz: bool) -> void:
	var perto := 0.09
	for i in v.size():
		var q := v[i]
		var c := Vector3i((q / CELULA).floor())
		var melhor := -1
		var dm := perto * perto
		for dx in [-3, -2, -1, 0, 1, 2, 3]:
			for dy in [-3, -2, -1, 0, 1, 2, 3]:
				for dz in [-3, -2, -1, 0, 1, 2, 3]:
					var l = grade.get(c + Vector3i(dx, dy, dz))
					if l == null:
						continue
					for bi in l:
						var dd := pos[bi].distance_squared_to(q)
						if dd < dm:
							dm = dd
							melhor = bi
		if melhor < 0:
			continue
		var fora := (q - pos[melhor]).dot(nor[melhor])
		if fora < folga:
			v[i] = q + nor[melhor] * (folga - fora)
