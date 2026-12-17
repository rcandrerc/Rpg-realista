extends RefCounted
# Fluidez (2026-12-17): junta as pecinhas de um modelo feito em código (conchas, estrelas, bolas da árvore de Natal)
# numa malha só, uma parte por material. Cada MeshInstance3D é uma chamada de desenho a mais no celular; uma concha
# de 8 gomos passa a custar 2 ou 3 em vez de 8. A aparência fica igual (mesma malha, mesmo material, mesmo lugar).

# junta os MeshInstance3D filhos diretos de n (sem filhos próprios). sombra: -1 = mantém se algum fazia sombra
static func fundir(n: Node3D, sombra := -1) -> MeshInstance3D:
	var por_mat := {} # Material -> SurfaceTool
	var ordem: Array = []
	var tirar: Array = []
	var faz_sombra := false
	var vis_fim := 0.0
	for ch in n.get_children():
		var mi := ch as MeshInstance3D
		if mi == null or mi.mesh == null or mi.get_child_count() > 0 or mi.skin != null:
			continue
		if not mi.visible:
			continue
		for s in mi.mesh.get_surface_count():
			var mat: Material = mi.material_override if mi.material_override else mi.get_surface_override_material(s)
			if mat == null:
				mat = mi.mesh.surface_get_material(s)
			if mat == null:
				continue
			if not por_mat.has(mat):
				var st := SurfaceTool.new()
				st.begin(Mesh.PRIMITIVE_TRIANGLES)
				por_mat[mat] = st
				ordem.append(mat)
			(por_mat[mat] as SurfaceTool).append_from(mi.mesh, s, mi.transform)
		if mi.cast_shadow != GeometryInstance3D.SHADOW_CASTING_SETTING_OFF:
			faz_sombra = true
		vis_fim = maxf(vis_fim, mi.visibility_range_end)
		tirar.append(mi)
	if tirar.size() < 2:
		return null
	var am := ArrayMesh.new()
	for mat in ordem:
		var st: SurfaceTool = por_mat[mat]
		st.commit(am)
		am.surface_set_material(am.get_surface_count() - 1, mat)
	for mi in tirar:
		n.remove_child(mi)
		mi.queue_free()
	var junto := MeshInstance3D.new()
	junto.name = "Junto"
	junto.mesh = am
	junto.visibility_range_end = vis_fim
	var com_sombra: bool = faz_sombra if sombra < 0 else sombra > 0
	junto.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if com_sombra else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	n.add_child(junto)
	return junto
