extends RefCounted
# Personagem VRoid (.vrm 1.0) do André na pracinha (2026-12-06, Yukmei). Só integração técnica: o visual é o que ele
# exportou do VRoid Studio, nada repintado. O .vrm vai cru no pacote e é lido na hora:
# - malhas, esqueleto e expressões pelo GLTFDocument do Godot;
# - materiais MToon (o sombreado do VRoid) pelo VRMC_materials_mtoon.gd e pelos shaders Godot-MToon-Shader do
#   godot-vrm (MIT, V-Sekai), copiados para vrm/ e addons/Godot-MToon-Shader/ sem class_name (o boot só conhece os do
#   APK). Cada material do VRoid continua separado (pele, rosto, olhos, roupa, sapato, cabelo), pronto para trocar
#   peça de roupa por material e tingir o cabelo depois;
# - molas (cabelo, busto) pelo SpringBoneSimulator3D do Godot com os números do próprio VRM (VRMC_springBone).
# Devolve o nó pronto, com meta "humano" = osso do VRM (hips, leftUpperArm...) -> nome do osso no esqueleto.

const MToon = preload("res://vrm/mtoon_import.gd")

# Calma das molas no jogo (André 2026-12-06: "as molas do cabelo dela estão meio descontroladas"). Os números do
# VRM continuam os dele; só no app: cabelo com um pouco de peso, mais firme e com mais freio (escolhido entre 6
# testes correndo e parando, fotos em project-files/yukmei-pracinha). (Contar o movimento a partir do quadril foi testado e piorou: o
# cabelo chicoteia quando ela vira.)
const FREIO_X := 1.6 # dragForce do VRM x isto
const FREIO_MAX := 0.75
const GRAVIDADE_MIN := 1.0 # o VRoid exportou gravidade 0 no cabelo; sem peso ele voa reto quando ela corre
const RIGIDEZ_X := 2.5 # stiffness do VRM x isto (no Godot o cabelo com o número do VRoid voa reto correndo)

static func carregar(caminho: String) -> Node3D:
	var bytes := FileAccess.get_file_as_bytes(caminho)
	if bytes.is_empty():
		push_error("VRM não encontrado: " + caminho)
		return null
	var ext = MToon.new()
	GLTFDocument.register_gltf_document_extension(ext, true)
	var doc := GLTFDocument.new()
	var estado := GLTFState.new()
	var err := doc.append_from_buffer(bytes, "", estado)
	var raiz: Node3D = null
	if err == OK:
		raiz = doc.generate_scene(estado) as Node3D
	GLTFDocument.unregister_gltf_document_extension(ext)
	if raiz == null:
		push_error("VRM não abriu (%d): %s" % [err, caminho])
		return null
	var json: Dictionary = estado.json
	var nos: Array = json.get("nodes", [])
	var vrm: Dictionary = json.get("extensions", {}).get("VRMC_vrm", {})
	var humano := {}
	var ossos: Dictionary = vrm.get("humanoid", {}).get("humanBones", {})
	for k in ossos:
		var i := int(ossos[k].get("node", -1))
		if i >= 0 and i < nos.size():
			humano[k] = String(nos[i].get("name", ""))
	raiz.set_meta("humano", humano)
	raiz.set_meta("vrm_meta", vrm.get("meta", {}))
	_materiais_nas_malhas(raiz, estado)
	_molas(raiz, json)
	return raiz

# garante que cada malha usa o material MToon (o _import_post troca no GLTFMesh; aqui confere na malha da cena)
static func _materiais_nas_malhas(raiz: Node, estado: GLTFState) -> void:
	var mats: Array = estado.get_materials()
	var por_nome := {}
	for m in mats:
		if m is ShaderMaterial:
			por_nome[m.resource_name] = m
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		var malha: Mesh = (mi as MeshInstance3D).mesh
		if malha == null:
			continue
		for s in malha.get_surface_count():
			var atual := malha.surface_get_material(s)
			if atual != null and not (atual is ShaderMaterial) and por_nome.has(atual.resource_name):
				malha.surface_set_material(s, por_nome[atual.resource_name])

static func _esqueleto(n: Node) -> Skeleton3D:
	if n is Skeleton3D:
		return n
	for c in n.get_children():
		var r := _esqueleto(c)
		if r:
			return r
	return null

# VRMC_springBone 1.0: cada "spring" é uma cadeia de juntas (raiz -> ponta) com rigidez, arrasto, gravidade e raio
# por junta, e grupos de colisores (esferas e cápsulas presas a ossos: cabeça, peito, braços) para o cabelo não
# entrar no corpo. O SpringBoneSimulator3D do Godot foi feito em cima dessas mesmas regras.
static func _molas(raiz: Node3D, json: Dictionary) -> void:
	var sb: Dictionary = json.get("extensions", {}).get("VRMC_springBone", {})
	var springs: Array = sb.get("springs", [])
	var esq := _esqueleto(raiz)
	if springs.is_empty() or esq == null:
		return
	var nos: Array = json.get("nodes", [])
	var nome_no := func(i: int) -> String: return String(nos[i].get("name", "")) if i >= 0 and i < nos.size() else ""
	var sim := SpringBoneSimulator3D.new()
	sim.name = "Molas"
	esq.add_child(sim)
	# colisores do VRM viram SpringBoneCollision3D filhos do simulador, presos ao osso
	var colisores: Array = sb.get("colliders", [])
	var nos_col := []
	for c in colisores:
		var osso := esq.find_bone(nome_no.call(int(c.get("node", -1))))
		var forma: Dictionary = c.get("shape", {})
		var col: SpringBoneCollision3D = null
		if forma.has("sphere"):
			var e: Dictionary = forma.sphere
			var s := SpringBoneCollisionSphere3D.new()
			s.radius = float(e.get("radius", 0.0))
			s.position_offset = _vec(e.get("offset", [0, 0, 0]))
			col = s
		elif forma.has("capsule"):
			var e: Dictionary = forma.capsule
			var cap := SpringBoneCollisionCapsule3D.new()
			var a := _vec(e.get("offset", [0, 0, 0]))
			var b := _vec(e.get("tail", [0, 0, 0]))
			cap.radius = float(e.get("radius", 0.0))
			cap.height = a.distance_to(b) + cap.radius * 2.0
			cap.position_offset = (a + b) * 0.5
			if a.distance_to(b) > 0.0001:
				cap.rotation_offset = Quaternion(Vector3.UP, (b - a).normalized())
			col = cap
		if col == null or osso < 0:
			nos_col.append(null)
			continue
		col.bone = osso
		col.set_meta("osso", esq.get_bone_name(osso))
		sim.add_child(col)
		nos_col.append(col)
	var grupos: Array = sb.get("colliderGroups", [])
	var validas := []
	for sp in springs:
		var juntas: Array = sp.get("joints", [])
		var ossos := []
		for jt in juntas:
			var o := esq.find_bone(nome_no.call(int(jt.get("node", -1))))
			if o >= 0:
				ossos.append(o)
		if ossos.size() >= 2:
			validas.append([sp, ossos])
	sim.setting_count = validas.size()
	for k in validas.size():
		var sp: Dictionary = validas[k][0]
		var ossos: Array = validas[k][1]
		var juntas: Array = sp.joints
		sim.set_root_bone(k, ossos[0])
		sim.set_end_bone(k, ossos[ossos.size() - 1])
		sim.set_extend_end_bone(k, false)
		# um valor por cadeia (as juntas do VRoid têm o mesmo número na cadeia toda). Por junta (individual_config) o
		# Godot recria as juntas depois e volta tudo ao padrão: os números do VRM não valiam.
		var dado: Dictionary = juntas[0]
		sim.set_individual_config(k, false)
		sim.set_stiffness(k, float(dado.get("stiffness", 1.0)) * RIGIDEZ_X)
		sim.set_drag(k, minf(FREIO_MAX, float(dado.get("dragForce", 0.5)) * FREIO_X))
		sim.set_gravity(k, maxf(float(dado.get("gravityPower", 0.0)), GRAVIDADE_MIN if String(sp.get("name", "")).to_lower().contains("hair") else 0.0))
		sim.set_gravity_direction(k, _vec(dado.get("gravityDir", [0, -1, 0])))
		sim.set_radius(k, float(dado.get("hitRadius", 0.0)))
		# colisores do grupo desta cadeia
		var lista := []
		for g in sp.get("colliderGroups", []):
			var gi := int(g)
			if gi >= 0 and gi < grupos.size():
				for ci in grupos[gi].get("colliders", []):
					var no = nos_col[int(ci)] if int(ci) < nos_col.size() else null
					if no != null and not lista.has(no):
						lista.append(no)
		# Ajuste para o jogo (o VRoid mostra em pose T): a Mixamo deixa os braços abaixados, e as maria-chiquinhas
		# nascem dentro dos colisores do braço e da cabeça; o simulador então joga o cabelo para o lado e ele fica
		# lá. Fora: colisor de braço/mão no cabelo e colisor que já encosta numa junta da cadeia na pose de descanso.
		var fica := []
		for c in lista:
			var osso_c := String(c.get_meta("osso"))
			if String(sp.get("name", "")).to_lower().contains("hair") and (osso_c.contains("Arm") or osso_c.contains("Hand")):
				continue
			var centro: Vector3 = esq.get_bone_global_rest(c.bone) * c.position_offset
			var dentro := false
			for jj in range(0, ossos.size()): # a raiz dentro = o colisor é a própria parte onde o cabelo nasce
				var rj := float(juntas[mini(jj, juntas.size() - 1)].get("hitRadius", 0.0))
				if esq.get_bone_global_rest(ossos[jj]).origin.distance_to(centro) < c.radius + rj + 0.04: # encostado (até 4 cm) já conta
					dentro = true
			if not dentro:
				fica.append(c)
		lista = fica
		sim.set_enable_all_child_collisions(k, false)
		sim.set_exclude_collision_count(k, 0)
		sim.set_collision_count(k, lista.size())
		for ci in lista.size():
			sim.set_collision_path(k, ci, sim.get_path_to(lista[ci]))

static func _vec(a) -> Vector3:
	return Vector3(float(a[0]), float(a[1]), float(a[2])) if a is Array and a.size() >= 3 else Vector3.ZERO
