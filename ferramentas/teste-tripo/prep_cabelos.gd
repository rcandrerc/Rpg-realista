extends SceneTree
# Ferramenta (roda no PC, não vai no app): tira o cabelo dos VRoid do jogo (client/public/assets/personagens/vrm, os
# penteados de moça do criador) e grava em cabelos/<id>/ só o que a pracinha precisa: a malha do cabelo, as texturas, os
# ossos do cabelo, as molas (secondaryAnimation do VRM 0.x, que o .glb do jogo não leva) e o tamanho do rosto para encaixar
# na cabeça da Yukmei (cabelo_troca.gd).
# godot --headless --path ferramentas/teste-tripo -s prep_cabelos.gd

const IDS := ["vivi", "vita", "victoria", "shino", "shibu", "shibu_sombrio"]

func _init() -> void:
	var fonte := ProjectSettings.globalize_path("res://").path_join("../../client/public/assets/personagens/vrm")
	for id in IDS:
		_um(id, fonte.path_join(id + ".vrm"))
	# o da Yukmei (VRM 1.0) para pôr na elfa (André 2026-12-06)
	_um("yukmei", ProjectSettings.globalize_path("res://yukmei.vrm"))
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

func _rel(n: Node3D, ate: Node) -> Transform3D:
	var t := Transform3D.IDENTITY
	var p: Node = n
	while p != null and p != ate:
		if p is Node3D:
			t = (p as Node3D).transform * t
		p = p.get_parent()
	return t

func _um(id: String, caminho: String) -> void:
	var bytes := FileAccess.get_file_as_bytes(caminho)
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	if doc.append_from_buffer(bytes, "", st) != OK:
		push_error("não abriu " + caminho)
		return
	var raiz: Node3D = doc.generate_scene(st)
	var esq := _esq(raiz)
	var cabelo: MeshInstance3D = null
	var rosto: MeshInstance3D = null
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		if String(mi.name).begins_with("Hair"):
			cabelo = mi
		elif String(mi.name).begins_with("Face"):
			rosto = mi
	var esq_t := _rel(esq, raiz)
	var rt := esq_t.affine_inverse() * _rel(rosto, raiz)
	var caixa: AABB = rt * rosto.mesh.get_aabb()
	var ct := esq_t.affine_inverse() * _rel(cabelo, raiz)
	var json: Dictionary = st.json
	var nos: Array = json.nodes
	var vrm0: bool = json.extensions.has("VRM")
	var sec: Dictionary = json.extensions.VRM.secondaryAnimation if vrm0 else {}
	var dir := "res://cabelos/" + id
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dir))
	# ossos do cabelo: as juntas e tudo debaixo delas
	var ossos := []
	var no_cabelo := {}
	for i in esq.get_bone_count():
		var nome := esq.get_bone_name(i)
		var p := esq.get_bone_parent(i)
		if nome.begins_with("HairJoint") or nome.begins_with("J_Sec_Hair") or (p >= 0 and no_cabelo.has(esq.get_bone_name(p))):
			no_cabelo[nome] = true
			ossos.append({"nome": nome, "pai": esq.get_bone_name(p) if p >= 0 else "", "g": _t(esq.get_bone_global_rest(i))})
	# ossos do corpo que o cabelo ou os colisores usam: só a posição de descanso deles no doador
	var corpo := {}
	var binds := []
	var sk: Skin = cabelo.skin
	for b in sk.get_bind_count():
		var nome := String(sk.get_bind_name(b))
		if nome == "":
			nome = esq.get_bone_name(sk.get_bind_bone(b))
		binds.append({"nome": nome, "p": _t(sk.get_bind_pose(b) * ct)})
		if not no_cabelo.has(nome):
			corpo[nome] = _t(esq.get_bone_global_rest(esq.find_bone(nome)))
	# molas: cada grupo do VRM 0.x lista as raízes; a cadeia desce pelo primeiro filho
	var cadeias := []
	for g in sec.get("boneGroups", []):
		for bi in g.get("bones", []):
			var nome := String(nos[int(bi)].name)
			if not no_cabelo.has(nome):
				continue
			var lista := [nome]
			var o := esq.find_bone(nome)
			while true:
				var f := esq.get_bone_children(o)
				if f.is_empty():
					break
				o = f[0]
				lista.append(esq.get_bone_name(o))
			var gd = g.get("gravityDir", {"x": 0, "y": -1, "z": 0})
			cadeias.append({"ossos": lista, "rigidez": float(g.get("stiffiness", 1.0)), "gravidade": float(g.get("gravityPower", 0.0)),
				"dir": [float(gd.x), float(gd.y), -float(gd.z)], "freio": float(g.get("dragForce", 0.4)), "raio": float(g.get("hitRadius", 0.02)),
				"colisores": g.get("colliderGroups", [])})
	var colisores := []
	if not vrm0: # VRM 1.0: springs com juntas e grupos de colisores (como o vrm_carregar.gd)
		var sb: Dictionary = json.extensions.get("VRMC_springBone", {})
		for sp in sb.get("springs", []):
			var lista := []
			for jt in sp.joints:
				lista.append(String(nos[int(jt.node)].name))
			if lista.is_empty() or not no_cabelo.has(lista[0]):
				continue
			var j0: Dictionary = sp.joints[0]
			var gdir: Array = j0.get("gravityDir", [0, -1, 0])
			cadeias.append({"ossos": lista, "rigidez": float(j0.get("stiffness", 1.0)), "gravidade": float(j0.get("gravityPower", 0.0)),
				"dir": gdir, "freio": float(j0.get("dragForce", 0.5)), "raio": float(j0.get("hitRadius", 0.02)), "colisores": sp.get("colliderGroups", [])})
		var cols: Array = sb.get("colliders", [])
		for g in sb.get("colliderGroups", []): # um grupo = lista de esferas no osso do 1º colisor
			var l := []
			var osso := ""
			for ci in g.colliders:
				var c: Dictionary = cols[int(ci)]
				osso = String(nos[int(c.node)].name)
				if c.shape.has("sphere"):
					l.append({"o": c.shape.sphere.offset, "r": float(c.shape.sphere.radius)})
				elif c.shape.has("capsule"):
					l.append({"o": c.shape.capsule.offset, "r": float(c.shape.capsule.radius)})
			if osso != "" and not corpo.has(osso) and esq.find_bone(osso) >= 0:
				corpo[osso] = _t(esq.get_bone_global_rest(esq.find_bone(osso)))
			colisores.append({"osso": osso, "esferas": l})
	for cg in sec.get("colliderGroups", []):
		var nome := String(nos[int(cg.node)].name)
		if not corpo.has(nome) and esq.find_bone(nome) >= 0:
			corpo[nome] = _t(esq.get_bone_global_rest(esq.find_bone(nome)))
		var l := []
		for c in cg.get("colliders", []):
			l.append({"o": [float(c.offset.x), float(c.offset.y), -float(c.offset.z)], "r": float(c.radius)})
		colisores.append({"osso": nome, "esferas": l})
	# malha sem material; textura de cada parte num .png (no máximo 1024)
	var malha: ArrayMesh = cabelo.mesh.duplicate()
	var partes := []
	var feitas := {} # textura -> [arquivo, média]
	for s in malha.get_surface_count():
		var m := malha.surface_get_material(s)
		var nome_m := m.resource_name if m else ""
		var arq := ""
		var media := [0.5, 0.5, 0.5]
		var tex: Texture2D = (m as BaseMaterial3D).albedo_texture if m is BaseMaterial3D else null
		if tex and feitas.has(tex):
			arq = feitas[tex][0]
			media = feitas[tex][1]
		elif tex:
			var img: Image = (m as BaseMaterial3D).albedo_texture.get_image().duplicate()
			if img.is_compressed():
				img.decompress()
			img.convert(Image.FORMAT_RGBA8)
			if img.get_width() > 1024:
				img.resize(1024, 1024 * img.get_height() / img.get_width(), Image.INTERPOLATE_LANCZOS)
			arq = "%s/t%d.png" % [dir, feitas.size()]
			img.save_png(ProjectSettings.globalize_path(arq))
			var p := img.duplicate()
			p.resize(48, 48, Image.INTERPOLATE_BILINEAR)
			var soma := Vector3.ZERO
			var n := 0
			for y in 48:
				for x in 48:
					var c: Color = p.get_pixel(x, y)
					if c.a > 0.3:
						soma += Vector3(c.r, c.g, c.b)
						n += 1
			if n > 0:
				soma /= n
				media = [soma.x, soma.y, soma.z]
			feitas[tex] = [arq, media]
		partes.append({"material": nome_m, "textura": arq, "media": media})
		malha.surface_set_material(s, null)
	ResourceSaver.save(malha, dir + "/malha.res", ResourceSaver.FLAG_COMPRESS)
	var dados := {"id": id, "rosto": [caixa.position.x, caixa.position.y, caixa.position.z, caixa.size.x, caixa.size.y, caixa.size.z],
		"ossos": ossos, "corpo": corpo, "binds": binds, "cadeias": cadeias, "colisores": colisores, "partes": partes, "vrm0": vrm0}
	var f := FileAccess.open(dir + "/dados.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(dados, " "))
	f.close()
	print(id, ": ", ossos.size(), " ossos, ", cadeias.size(), " molas, ", malha.get_surface_count(), " partes, rosto ", caixa.size)
	raiz.free()
