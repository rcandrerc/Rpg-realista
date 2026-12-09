extends SceneTree
# Ferramenta (roda no PC, não vai no app): moldes de roupa dos modelos VRoid CC0 (opengameart "VRoid Studio CC0
# models", lançados pela pixiv como CC0) para a Yukmei vestir na pracinha com texturas de roupa VRoid (André 2026-12-06,
# "Elegant Dress", que é só textura para o molde do VRoid). Grava em roupas/<forma>/ a malha da roupa, os ossos (os que a
# Yukmei não tem entram nela, como manga e saia) e as molas da roupa. Uso: roupa_troca.gd.
# godot --headless --path ferramentas/teste-tripo -s prep_roupas.gd
# (os .vrm CC0 ficam em project-files/vroid-gratis; o caminho vem do 1º argumento depois de --)

const FORMAS := {
	"casaco": "avatarsample_d_darkness/AvatarSample_D_Darkness.vrm", # casaco longo
	"vestido": "hairsample_female/HairSample_Female.vrm",
	"curto": "avatarsample_e/AvatarSample_E.vrm", # vestido curto (Onepiece)
}

func _init() -> void:
	var base := "/mnt/project-files/vroid-gratis"
	var a := OS.get_cmdline_user_args()
	if a.size() > 0:
		base = a[0]
	for f in FORMAS:
		_um(f, base.path_join(FORMAS[f]))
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

func _um(forma: String, caminho: String) -> void:
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	if doc.append_from_buffer(FileAccess.get_file_as_bytes(caminho), "", st) != OK:
		push_error("não abriu " + caminho)
		return
	var raiz: Node3D = doc.generate_scene(st)
	var esq := _esq(raiz)
	var dir := "res://roupas/" + forma
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dir))
	var malha := ArrayMesh.new()
	var pele: Skin = null
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			var nome: String = m.resource_name if m else ""
			if "Tops" in nome or "Onepice" in nome or "Onepiece" in nome:
				malha.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, mi.mesh.surface_get_arrays(s))
				pele = mi.skin
	var ossos := []
	for i in esq.get_bone_count():
		var p := esq.get_bone_parent(i)
		ossos.append({"nome": esq.get_bone_name(i), "pai": esq.get_bone_name(p) if p >= 0 else "", "g": _t(esq.get_bone_global_rest(i))})
	var binds := []
	for b in pele.get_bind_count():
		var nome := String(pele.get_bind_name(b))
		if nome == "":
			nome = esq.get_bone_name(pele.get_bind_bone(b))
		binds.append({"nome": nome, "p": _t(pele.get_bind_pose(b))})
	var nos: Array = st.json.nodes
	var sec: Dictionary = st.json.extensions.VRM.secondaryAnimation
	var cadeias := []
	for g in sec.get("boneGroups", []):
		for bi in g.get("bones", []):
			var nome := String(nos[int(bi)].name)
			if nome.begins_with("HairJoint") or "Bust" in nome:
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
	for cg in sec.get("colliderGroups", []):
		var l := []
		for c in cg.get("colliders", []):
			l.append({"o": [float(c.offset.x), float(c.offset.y), -float(c.offset.z)], "r": float(c.radius)})
		colisores.append({"osso": String(nos[int(cg.node)].name), "esferas": l})
	ResourceSaver.save(malha, dir + "/malha.res", ResourceSaver.FLAG_COMPRESS)
	var dados := {"forma": forma, "ossos": ossos, "binds": binds, "cadeias": cadeias, "colisores": colisores, "vrm0": true}
	var f := FileAccess.open(dir + "/dados.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(dados, " "))
	f.close()
	print(forma, ": ", malha.get_surface_count(), " partes, ", cadeias.size(), " molas")
	raiz.free()
