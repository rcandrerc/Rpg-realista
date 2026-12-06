extends SceneTree
# Ferramenta (roda no PC, não vai no app). André 2026-12-06: "não é só pintar, é pra gerar roupas diferentes".
# Tira CADA peça de roupa (Tops, Bottoms, Onepiece, Shoes, Accessory) dos 11 modelos VRoid CC0 de
# project-files/vroid-gratis e grava em roupas/pecas/<id>/ (malha, ossos, molas e a textura original), mais
# roupas/pecas/lista.json. Para o André pintar no celular grava, em project-files/vroid-gratis/gabaritos/:
#   <id>.png        a textura original da peça (pinta por cima; o que ficar transparente some no jogo)
#   <id>_linhas.png a mesma com as linhas da malha (onde cada pedaço da roupa cai na textura)
# godot --headless --path ferramentas/teste-tripo -s prep_pecas.gd
const MODELOS := {
	"d": ["avatarsample_d_0/AvatarSample_D.vrm", "Sample D"],
	"d_escuro": ["avatarsample_d_darkness/AvatarSample_D_Darkness.vrm", "Sample D escuro"],
	"e": ["avatarsample_e/AvatarSample_E.vrm", "Sample E"],
	"f": ["avatarsample_f/AvatarSample_F.vrm", "Sample F"],
	"g": ["avatarsample_g/AvatarSample_G.vrm", "Sample G"],
	"base_f": ["base_female/Base_Female.vrm", "Base moça"],
	"base_m": ["base_male/Base_Male.vrm", "Base rapaz"],
	"amostra_f": ["hairsample_female/HairSample_Female.vrm", "Amostra moça"],
	"amostra_m": ["hairsample_male/HairSample_Male.vrm", "Amostra rapaz"],
	"fumiriya": ["sakurada_fumiriya/Sakurada Fumiriya.vrm", "Fumiriya"],
	"shino": ["sendagaya_shino/Sendagaya Shino.vrm", "Shino"],
}
# tipo do VRoid -> [encaixe no menu, nome]
const TIPOS := {"Tops": ["cima", "Blusa"], "Onepice": ["cima", "Vestido"], "Onepiece": ["cima", "Vestido"],
	"Bottoms": ["baixo", "Saia/calça"], "Shoes": ["pes", "Sapato"], "Accessory": ["acessorio", "Acessório"]}
const LADO := 1024

func _init() -> void:
	var base := "/mnt/project-files/vroid-gratis"
	var a := OS.get_cmdline_user_args()
	if a.size() > 0:
		base = a[0]
	DirAccess.make_dir_recursive_absolute(base.path_join("gabaritos"))
	var lista := []
	for k in MODELOS:
		lista.append_array(_modelo(k, base.path_join(MODELOS[k][0]), MODELOS[k][1], base.path_join("gabaritos")))
	var f := FileAccess.open("res://roupas/pecas/lista.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(lista, " "))
	f.close()
	print("peças: ", lista.size())
	quit()

func _t(t: Transform3D) -> Array:
	var b := t.basis
	return [b.x.x, b.x.y, b.x.z, b.y.x, b.y.y, b.y.z, b.z.x, b.z.y, b.z.z, t.origin.x, t.origin.y, t.origin.z]

func _esq(n: Node) -> Skeleton3D:
	if n is Skeleton3D:
		return n
	for c in n.get_children():
		var r := _esq(c)
		if r:
			return r
	return null

func _tipo(nome: String) -> String:
	for t in TIPOS:
		if "_" + t + "_" in nome:
			return t
	return ""

func _modelo(chave: String, caminho: String, rotulo: String, gab: String) -> Array:
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	if doc.append_from_buffer(FileAccess.get_file_as_bytes(caminho), "", st) != OK:
		push_error("não abriu " + caminho)
		return []
	var raiz: Node3D = doc.generate_scene(st)
	var esq := _esq(raiz)
	var ossos := []
	for i in esq.get_bone_count():
		var p := esq.get_bone_parent(i)
		ossos.append({"nome": esq.get_bone_name(i), "pai": esq.get_bone_name(p) if p >= 0 else "", "g": _t(esq.get_bone_global_rest(i))})
	var nos: Array = st.json.nodes
	var sec: Dictionary = st.json.extensions.VRM.secondaryAnimation
	var colisores := []
	for cg in sec.get("colliderGroups", []):
		var l := []
		for c in cg.get("colliders", []):
			l.append({"o": [float(c.offset.x), float(c.offset.y), -float(c.offset.z)], "r": float(c.radius)})
		colisores.append({"osso": String(nos[int(cg.node)].name), "esferas": l})
	var saida := []
	var contagem := {}
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			var nome: String = m.resource_name if m else ""
			var tipo := _tipo(nome)
			if tipo == "" or not ("CLOTH" in nome):
				continue
			var id := "%s_%s" % [chave, tipo.to_lower().replace("onepice", "onepiece")]
			contagem[id] = contagem.get(id, 0) + 1
			if contagem[id] > 1:
				id += str(contagem[id])
			var arr: Array = mi.mesh.surface_get_arrays(s)
			var malha := ArrayMesh.new()
			malha.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
			var pele: Skin = mi.skin
			var binds := []
			for b in pele.get_bind_count():
				var bn := String(pele.get_bind_name(b))
				if bn == "":
					bn = esq.get_bone_name(pele.get_bind_bone(b))
				binds.append({"nome": bn, "p": _t(pele.get_bind_pose(b))})
			# molas: só as cadeias com osso que a peça usa (pesos > 0)
			var usados := {}
			var bo: PackedInt32Array = arr[Mesh.ARRAY_BONES]
			var w: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
			for i in bo.size():
				if w[i] > 0.0:
					usados[binds[bo[i]].nome] = true
			var cadeias := []
			for g in sec.get("boneGroups", []):
				for bi in g.get("bones", []):
					var on := String(nos[int(bi)].name)
					if on.begins_with("HairJoint") or "Bust" in on:
						continue
					var lista := [on]
					var o := esq.find_bone(on)
					var usa := usados.has(on)
					while true:
						var fl := esq.get_bone_children(o)
						if fl.is_empty():
							break
						o = fl[0]
						lista.append(esq.get_bone_name(o))
						usa = usa or usados.has(esq.get_bone_name(o))
					if not usa:
						continue
					var gd = g.get("gravityDir", {"x": 0, "y": -1, "z": 0})
					cadeias.append({"ossos": lista, "rigidez": float(g.get("stiffiness", 1.0)), "gravidade": float(g.get("gravityPower", 0.0)),
						"dir": [float(gd.x), float(gd.y), -float(gd.z)], "freio": float(g.get("dragForce", 0.4)), "raio": float(g.get("hitRadius", 0.02)),
						"colisores": g.get("colliderGroups", [])})
			var dir := "res://roupas/pecas/" + id
			DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dir))
			ResourceSaver.save(malha, dir + "/malha.res", ResourceSaver.FLAG_COMPRESS)
			var img: Image = null
			if m is BaseMaterial3D and m.albedo_texture:
				img = m.albedo_texture.get_image()
			if img == null:
				img = Image.create(LADO, LADO, false, Image.FORMAT_RGBA8)
				img.fill(Color.WHITE)
			img = img.duplicate()
			if img.is_compressed():
				img.decompress()
			img.convert(Image.FORMAT_RGBA8)
			if img.get_width() > LADO:
				img.resize(LADO, LADO, Image.INTERPOLATE_LANCZOS)
			img.save_png(ProjectSettings.globalize_path(dir + "/t.png"))
			img.save_png(gab.path_join(id + ".png"))
			_linhas(img, arr).save_png(gab.path_join(id + "_linhas.png"))
			var dados := {"forma": id, "ossos": ossos, "binds": binds, "cadeias": cadeias, "colisores": colisores, "vrm0": true}
			var f := FileAccess.open(dir + "/dados.json", FileAccess.WRITE)
			f.store_string(JSON.stringify(dados))
			f.close()
			saida.append({"id": id, "encaixe": TIPOS[tipo][0], "nome": "%s (%s)" % [TIPOS[tipo][1], rotulo]})
			print(id, " ", malha.get_surface_count(), " ", cadeias.size(), " molas")
	raiz.free()
	return saida

# textura com as linhas dos triângulos por cima (gabarito para pintar)
func _linhas(fonte: Image, arr: Array) -> Image:
	var img := fonte.duplicate()
	var uv: PackedVector2Array = arr[Mesh.ARRAY_TEX_UV]
	var ind: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
	var tam := Vector2(img.get_width() - 1, img.get_height() - 1)
	var cor := Color(1, 0.1, 0.6, 1)
	for t in range(0, ind.size(), 3):
		for e in 3:
			var a := uv[ind[t + e]] * tam
			var b := uv[ind[t + (e + 1) % 3]] * tam
			var n := int(maxf(absf(b.x - a.x), absf(b.y - a.y))) + 1
			for k in n + 1:
				var p := a.lerp(b, float(k) / n)
				img.set_pixel(clampi(int(p.x), 0, int(tam.x)), clampi(int(p.y), 0, int(tam.y)), cor)
	return img
