extends SceneTree
# Ferramenta (roda no PC ou na nuvem, não vai no app). Roupas de Lore (André 2026-12-16): a roupa inteira de cada modelo
# VRoid livre (CC0 / VRoid Hub com uso comercial, alteração e redistribuição liberados; originais no
# New-Game-Anime-fontes, vroid/amostras e vroid/amostras-oga) vira um traje que só aparece por cima da armadura.
# Mesmo método do Crônicas de Yukmei (ferramentas/rpg-offline/roupa_troca.gd do irmão do André): grava a malha da roupa
# (todas as peças: blusa, vestido, saia/calça, sapato, acessório), os ossos do doador, as molas e a textura de cada peça.
# O lore.gd veste no corpo do herói pelo osso e empurra a roupa para fora da pele.
#   godot --headless --path godot-prototipo -s ../ferramentas/aparencia/lore-prep.gd -- <pasta dos .vrm> [id ...]
# Grava godot-prototipo/lore/<id>/ (dados.json, malha.res, t0.png, t1.png...).

const LADO := 1024 # textura de cada peça (o corpo do herói usa meia textura no celular; a roupa é a maior parte do corpo)
const TRAJES := {
	"sombrio": "AvatarSample_D_Darkness.vrm", # casaco longo (o "casaco" do Crônicas)
	"branco": "HairSample_Female.vrm", # vestido branco (o "vestido" do Crônicas)
	"shino": "Sendagaya_Shino.vrm",
	"gotico": "Darkness_Shibu.vrm",
	"victoria": "Victoria_Rubin.vrm",
	"vita": "Vita.vrm",
	"vivi": "Vivi.vrm",
	"moletom": "HairSample_Male.vrm",
	"fumiriya": "Sakurada_Fumiriya.vrm",
	# feitas por nós no VRoid Studio 2.17.1 só com as peças que vêm nele (uso comercial liberado; André 2026-12-17:
	# "faz as roupas usando o template deles"). Originais em New-Game-Anime-fontes vroid/estudio/roupas.
	"fidalgo": "fidalgo.vrm",
	"terno": "terno.vrm",
	"vampiro": "vampiro.vrm",
	"chines": "chines.vrm",
	"sobretudo": "sobretudo.vrm",
	"jaqueta": "jaqueta.vrm",
	"havaiana": "havaiana.vrm",
	"moletom2": "moletom2.vrm",
	"casaco_longo": "casaco_longo.vrm",
	"colete": "colete.vrm",
	# moça (André 2026-12-17: "milhões de roupas, feminino e masculino")
	"lolita_rosa": "lolita_rosa.vrm",
	"gotica": "gotica.vrm",
	"alice": "alice.vrm",
	"vermelho": "vermelho.vrm",
	"chinesa": "chinesa.vrm",
	"kimono": "kimono.vrm",
	"longo_azul": "longo_azul.vrm",
	"preto_longo": "preto_longo.vrm",
	# André 2026-12-17: protótipos aprovados (modernos e de aventureiro); cor e estampa por cima em lore-pinta.py
	"moletom_azul": "moletom_azul.vrm",
	"camiseta_sol": "camiseta_sol.vrm",
	"patrulheiro_verde": "patrulheiro_verde.vrm",
	"cacador": "cacador.vrm",
	"moletom_rosa": "moletom_rosa.vrm",
	"sobretudo_caramelo": "sobretudo_caramelo.vrm",
	"corsaria": "corsaria.vrm",
	"andarilha": "andarilha.vrm",
	"camisa_azul": "camisa_azul.vrm",
	# André 2026-12-18: mais de rapaz, medievais e modernas, só com peças do VRoid Studio
	"monge": "monge.vrm",
	"nobre": "nobre.vrm",
	"la_creme": "la_creme.vrm",
	"tatico": "tatico.vrm",
	"blazer_marinho": "blazer_marinho.vrm",
	"jaqueta_vermelha": "jaqueta_vermelha.vrm",
	"moletom_cinza": "moletom_cinza.vrm",
	# André 2026-12-19: kimono de lutadora (moça), estiloso e não fofinho
	"lutadora": "lutadora.vrm",
	"lutadora_negra": "lutadora_negra.vrm",
	"samurai_branca": "samurai_branca.vrm",
	# armadura padrão (André 2026-12-19, "vou querer Arcana"): casaco de mago do VRoid Studio com meia-calça, bota e
	# manopla, moça e rapaz; a cor de cada raridade sai de ferramentas/aparencia/armadura-pinta.py (lore/armadura_*_r0..4)
	"armadura_f": "armadura_f.vrm",
	"armadura_m": "armadura_m.vrm",
}
# (AvatarSample E, F e G e as Base do opengameart têm a mesma roupa de Vivi, Vita, Victoria, Shibu e Fumiriya)
const ESTUDIO := ["fidalgo", "terno", "vampiro", "chines", "sobretudo", "jaqueta", "havaiana", "moletom2", "casaco_longo", "colete",
	"lolita_rosa", "gotica", "alice", "vermelho", "chinesa", "kimono", "longo_azul", "preto_longo",
	"moletom_azul", "camiseta_sol", "patrulheiro_verde", "cacador", "moletom_rosa", "sobretudo_caramelo", "corsaria", "andarilha", "camisa_azul",
	"monge", "nobre", "la_creme", "tatico", "blazer_marinho", "jaqueta_vermelha", "moletom_cinza",
	"lutadora", "lutadora_negra", "samurai_branca", "armadura_f", "armadura_m"]
const LIMIAR_MEIA := 0.1 # diferença de cor para a pele: meia branca fica a ~0,15 da pele clara
const SATURA := 1.2 # peças do VRoid Studio: a cor pastel some na luz do jogo (_um)
const TIPOS := ["Tops", "Onepice", "Onepiece", "Bottoms", "Shoes", "Accessory"]
# Peças soltas para combinar (André 2026-12-16: "no Crônicas também tinha as peças de baixo, short, calça, tênis, meia"):
# cada peça de cada doador vira lore/p_<doador>_<tipo>/ (cima, baixo, pe, acessorio). Rode com --pecas.
const DOADORES_PECAS := {
	"d": "AvatarSample_D.vrm", "d_escuro": "AvatarSample_D_Darkness.vrm", "e": "AvatarSample_E.vrm", "f": "AvatarSample_F.vrm",
	"g": "AvatarSample_G.vrm", "base_f": "Base_Female.vrm", "base_m": "Base_Male.vrm", "gotico": "Darkness_Shibu.vrm",
	"branco": "HairSample_Female.vrm", "moletom": "HairSample_Male.vrm", "fumiriya": "Sakurada_Fumiriya.vrm",
	"shibu": "Sendagaya_Shibu.vrm", "shino": "Sendagaya_Shino.vrm", "victoria": "Victoria_Rubin.vrm", "vita": "Vita.vrm", "vivi": "Vivi.vrm",
}
const TIPO_PECA := {"cima": ["Tops"], "baixo": ["Bottoms"], "pe": ["Shoes"], "acessorio": ["Accessory"]}
var so_tipos := TIPOS

func _init() -> void:
	var a := OS.get_cmdline_user_args()
	var base := a[0] if a.size() > 0 else "/tmp/lore-doadores"
	var so := a.slice(1)
	if "--pecas" in so:
		so.erase("--pecas")
		for don in DOADORES_PECAS:
			if so.is_empty() or don in so:
				for tp in TIPO_PECA:
					so_tipos = TIPO_PECA[tp]
					_um("p_%s_%s" % [don, tp], base.path_join(DOADORES_PECAS[don]))
		quit()
		return
	for id in TRAJES:
		if so.is_empty() or id in so:
			_um(id, base.path_join(TRAJES[id]))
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

func _e_roupa(nome: String) -> bool:
	if not ("CLOTH" in nome):
		return false
	for t in so_tipos:
		if "_" + t in nome:
			return true
	return false

func _um(id: String, caminho: String) -> void:
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	if doc.append_from_buffer(FileAccess.get_file_as_bytes(caminho), "", st) != OK:
		push_error("não abriu " + caminho)
		return
	var raiz: Node3D = doc.generate_scene(st)
	var esq := _esq(raiz)
	var dir := "res://lore/" + id
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dir))
	var malha := ArrayMesh.new()
	var pele: Skin = null
	var pecas := []
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			var nome: String = m.resource_name if m else ""
			if not _e_roupa(nome):
				continue
			if pele != null and mi.skin != pele:
				push_error("%s: roupa em duas malhas com peles diferentes (%s)" % [id, nome])
				continue
			pele = mi.skin
			var arr: Array = mi.mesh.surface_get_arrays(s)
			arr[Mesh.ARRAY_TANGENT] = null # a roupa não usa mapa de relevo no jogo
			malha.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
			malha.surface_set_name(malha.get_surface_count() - 1, nome)
			var img: Image = null
			if m is BaseMaterial3D and m.albedo_texture:
				img = m.albedo_texture.get_image()
			if img == null:
				img = Image.create(8, 8, false, Image.FORMAT_RGBA8)
				img.fill(Color.WHITE)
			img = img.duplicate()
			if img.is_compressed():
				img.decompress()
			img.convert(Image.FORMAT_RGBA8)
			if img.get_width() > LADO:
				img.resize(LADO, LADO * img.get_height() / img.get_width(), Image.INTERPOLATE_LANCZOS)
			if id in ESTUDIO: # cor pastel (rosa, creme) virava branco com a luz do jogo: um pouco mais de saturação
				for y in img.get_height():
					for x in img.get_width():
						var px := img.get_pixel(x, y)
						if px.a > 0.0:
							px.s = minf(1.0, px.s * SATURA)
							img.set_pixel(x, y, px)
			var arq := "t%d.png" % pecas.size()
			img.save_png(ProjectSettings.globalize_path(dir.path_join(arq)))
			# recorte: a peça tem buracos de verdade na textura (renda, franja)?
			var buraco := false
			for y in range(0, img.get_height(), 4):
				for x in range(0, img.get_width(), 4):
					if img.get_pixel(x, y).a < 0.5:
						buraco = true
						break
				if buraco:
					break
			var cor := Color.WHITE
			if m is BaseMaterial3D:
				cor = m.albedo_color
			if id in ESTUDIO and "_Shoes" in nome:
				buraco = false # o furo do sapato do VRoid mostra a meia pintada na pele dele; no herói virava buraco
			if id in ESTUDIO:
				cor *= 0.82 # no VRoid Studio a sombra do MToon escurece a peça; com a luz do jogo ela ficava desbotada
			pecas.append({"nome": nome, "textura": arq, "cor": [cor.r, cor.g, cor.b], "recorte": buraco})
	if pele != null and id in ESTUDIO:
		_meias(id, raiz, pele, malha, pecas, dir)
	if pele == null:
		if so_tipos != TIPOS:
			DirAccess.remove_absolute(ProjectSettings.globalize_path(dir))
			raiz.free()
			return # o doador não tem essa peça
		push_error(id + ": sem roupa")
		raiz.free()
		return
	var ossos := []
	for i in esq.get_bone_count():
		var p := esq.get_bone_parent(i)
		ossos.append({"nome": esq.get_bone_name(i), "pai": esq.get_bone_name(p) if p >= 0 else "", "g": _t(esq.get_bone_global_rest(i))})
	var binds := []
	for b in pele.get_bind_count():
		var bn := String(pele.get_bind_name(b))
		if bn == "":
			bn = esq.get_bone_name(pele.get_bind_bone(b))
		binds.append({"nome": bn, "p": _t(pele.get_bind_pose(b))})
	# molas (saia, casaco, laço): só as cadeias com osso que a roupa usa
	var usados := {}
	for s in malha.get_surface_count():
		var arr := malha.surface_get_arrays(s)
		var bo: PackedInt32Array = arr[Mesh.ARRAY_BONES]
		var w: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
		for i in bo.size():
			if w[i] > 0.0:
				usados[binds[bo[i]].nome] = true
	var nos: Array = st.json.nodes
	var sec: Dictionary = st.json.extensions.VRM.secondaryAnimation
	var cadeias := []
	for g in sec.get("boneGroups", []):
		for bi in g.get("bones", []):
			var on := String(nos[int(bi)].name)
			if on.begins_with("HairJoint") or "Bust" in on:
				continue
			var lista := [on]
			var o := esq.find_bone(on)
			var usa := usados.has(on)
			while o >= 0:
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
	var colisores := []
	for cg in sec.get("colliderGroups", []):
		var l := []
		for c in cg.get("colliders", []):
			l.append({"o": [float(c.offset.x), float(c.offset.y), -float(c.offset.z)], "r": float(c.radius)})
		colisores.append({"osso": String(nos[int(cg.node)].name), "esferas": l})
	ResourceSaver.save(malha, dir + "/malha.res", ResourceSaver.FLAG_COMPRESS)
	var dados := {"id": id, "ossos": ossos, "binds": binds, "cadeias": cadeias, "colisores": colisores, "pecas": pecas}
	var f := FileAccess.open(dir + "/dados.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(dados))
	f.close()
	print(id, ": ", malha.get_surface_count(), " peças, ", cadeias.size(), " molas")
	raiz.free()

# meias (André 2026-12-17: "com a saia, meias longas"): no VRoid Studio a meia é pintada na pele, não é malha. Os
# triângulos das pernas cuja pintura não é cor de pele viram uma peça "_Socks" (vai junto com o calçado, lore.gd _tipo)
func _meias(id: String, raiz: Node3D, pele: Skin, malha: ArrayMesh, pecas: Array, dir: String) -> void:
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		if mi.skin != pele:
			continue
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			if not (m is BaseMaterial3D) or not ("Body" in m.resource_name and "SKIN" in m.resource_name) or m.albedo_texture == null:
				continue
			var img: Image = m.albedo_texture.get_image().duplicate()
			if img.is_compressed():
				img.decompress()
			img.convert(Image.FORMAT_RGBA8)
			# cor da pele: a mais comum na pintura do corpo
			var conta := {}
			for y in range(0, img.get_height(), 16):
				for x in range(0, img.get_width(), 16):
					var c := img.get_pixel(x, y)
					var k := Vector3i(int(c.r * 16), int(c.g * 16), int(c.b * 16))
					conta[k] = int(conta.get(k, 0)) + 1
			var melhor := Vector3i.ZERO
			for k in conta:
				if int(conta[k]) > int(conta.get(melhor, 0)):
					melhor = k
			var cor_pele := Color((melhor.x + 0.5) / 16.0, (melhor.y + 0.5) / 16.0, (melhor.z + 0.5) / 16.0)
			var perna := PackedFloat32Array() # por bind: 1 = osso da perna
			for b in pele.get_bind_count():
				var bn := String(pele.get_bind_name(b))
				if bn == "":
					bn = _esq(raiz).get_bone_name(pele.get_bind_bone(b))
				perna.append(1.0 if ("UpperLeg" in bn or "LowerLeg" in bn or "Foot" in bn or "Toe" in bn) else 0.0)
			var arr: Array = mi.mesh.surface_get_arrays(s)
			var uv: PackedVector2Array = arr[Mesh.ARRAY_TEX_UV]
			var bo: PackedInt32Array = arr[Mesh.ARRAY_BONES]
			var w: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
			var nv: int = uv.size()
			var por := w.size() / maxi(1, nv)
			var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
			var nova := PackedInt32Array()
			var tam := Vector2(img.get_width() - 1, img.get_height() - 1)
			for t in range(0, idx.size() - 2, 3):
				var ok := true
				var cores := 0
				for j in 3:
					var v := idx[t + j]
					var lp := 0.0
					for q in por:
						if bo[v * por + q] < perna.size():
							lp += w[v * por + q] * perna[bo[v * por + q]]
					if lp < 0.9:
						ok = false
					var px := img.get_pixelv(Vector2i((uv[v].posmod(1.0) * tam).round()))
					if px.a > 0.5 and Vector3(px.r - cor_pele.r, px.g - cor_pele.g, px.b - cor_pele.b).length() > LIMIAR_MEIA:
						cores += 1
				var c3 := (uv[idx[t]] + uv[idx[t + 1]] + uv[idx[t + 2]]) / 3.0
				var pc := img.get_pixelv(Vector2i((c3.posmod(1.0) * tam).round()))
				var meio := Vector3(pc.r - cor_pele.r, pc.g - cor_pele.g, pc.b - cor_pele.b).length() > LIMIAR_MEIA
				if ok and (cores >= 1 or meio):
					nova.append(idx[t])
					nova.append(idx[t + 1])
					nova.append(idx[t + 2])
			if nova.size() < 150:
				return
			arr[Mesh.ARRAY_INDEX] = nova
			arr[Mesh.ARRAY_TANGENT] = null
			malha.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
			var nome := "N00_000_00_Socks_00_CLOTH"
			malha.surface_set_name(malha.get_surface_count() - 1, nome)
			if img.get_width() > LADO:
				img.resize(LADO, LADO * img.get_height() / img.get_width(), Image.INTERPOLATE_LANCZOS)
			var arq := "t%d.png" % pecas.size()
			img.save_png(ProjectSettings.globalize_path(dir.path_join(arq)))
			var cor: Color = m.albedo_color * 0.82
			pecas.append({"nome": nome, "textura": arq, "cor": [cor.r, cor.g, cor.b], "recorte": false})
			print(id, ": meia com ", nova.size() / 3, " triângulos")
			return
