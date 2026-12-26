extends RefCounted
# Aparência do criador de personagem no corpo da Ruiva, igual ao site (tingirVRM e aplicarRosto em client/src/personagens.js):
# cor do cabelo, dos olhos, da pele, da roupa e da calça, altura e tamanho dos olhos, do nariz e da boca.
# Cada personagem pinta só a cópia dele (material por cima com set_surface_override_material): a malha é dividida entre todos.
# A cor troca no shader (toon como o dos personagens, com a troca de cor no meio), então mudar é na hora.
# O formato do rosto vem pronto no GLB como blend shape (olhosT, narizT, bocaT; client/exportar-godot/exportar.js).

const PARTES := [["FaceBrow", "sobrancelha"], ["HAIR", "cabelo"], ["EyeIris", "olhos"], ["SKIN", "pele"], ["Bottoms", "calca"], ["Tops", "roupa"], ["Accessory", "roupa"]]
const ROSTO := ["olhosT", "narizT", "bocaT"]
const CORES := ["cabelo", "ponta", "olhos", "pele", "roupa", "calca", "borda", "capa", "capa_borda"]

# troca a cor guardando o claro e escuro da textura ("troca"); a pele multiplica cada canal ("razao"), como no site
# As contas são feitas no mesmo espaço de cor em que a textura chega no shader (linear no celular; no renderizador de
# compatibilidade da nuvem ela chega sem converter), então a parte tingida fica igual ao resto em qualquer um.
const TINTA := """
uniform vec3 tinta_cor = vec3(1.0);
uniform vec3 tinta_media = vec3(0.5);
uniform float tinta_razao = 0.0;
uniform float tinta_teto = 1.0;
uniform vec3 tinta_piso = vec3(0.0);
uniform float tinta_olho = 0.0;
vec3 tingir_cor(vec3 s) {
	vec3 r;
	float lm = max(0.003, dot(tinta_media, vec3(0.3, 0.59, 0.11)));
	float l = dot(s, vec3(0.3, 0.59, 0.11)) / lm;
	if (tinta_razao > 0.5) {
		r = min(vec3(1.0), s * tinta_cor / max(tinta_media, vec3(0.003)));
		r = mix(vec3(dot(r, vec3(0.3, 0.59, 0.11))), r, 0.85); // um pouco menos saturada: a luz toon do Godot puxa para o laranja
		r = max(r, tinta_piso); // a pele mais escura nunca abaixo de #4a3024 (senão a sombra vira preto)
		// só a pele: as linhas do desenho (boca, nariz, olhos), bem mais escuras que a pele, ficam como estão
		r = mix(s, r, smoothstep(0.35, 0.7, l));
	} else if (tinta_olho > 0.5) {
		// íris (André 2026-12-16: pintado de azul, alguns olhos ficavam destruídos): a pupila e o anel escuros ficam
		// escuros (sem o piso de 0,32) e os reflexos brancos pintados na íris do VRoid continuam brancos
		r = min(vec3(1.0), tinta_cor * min(l, 1.6) * 0.9);
		float la = dot(s, vec3(0.3, 0.59, 0.11));
		float sat = max(s.r, max(s.g, s.b)) - min(s.r, min(s.g, s.b));
		r = mix(r, s, smoothstep(0.62, 0.9, la) * (1.0 - smoothstep(0.12, 0.3, sat)));
	} else {
		r = tinta_cor * (0.32 + 0.62 * min(l, 1.3));
		r *= min(1.0, tinta_teto / max(0.001, max(r.r, max(r.g, r.b)))); // limita o claro sem mudar o tom
	}
	return r;
}
"""


# André 2026-12-15 (cabelo como no Crônicas de Yukmei): brilho dos fios, sombra colorida e pontas de outra cor.
# false volta ao cabelo de antes (toon fosco, tingido de uma cor só).
const CABELO_NOVO := true
const PECAS := ["iris", "nariz", "boca", "forma"] # peças soltas do rosto (rosto_pecas.gd); listas em CRIADOR (shared/dados.js)

static var _tingidos := {} # "id do material|cor" -> material tingido
static var _medias := {} # "id da textura|claro" -> cor média (sRGB)
static var _shaders := {} # código -> Shader

# Aparência que veio do servidor, do criador ou do arquivo: só o que a lista do criador aceita (como aparenciaValida)
static func valida(a, criador: Dictionary) -> Dictionary:
	var r := {}
	var d: Dictionary = a if a is Dictionary else {}
	for k in CORES:
		var c = d.get(k)
		r[k] = null
		if c != null:
			for ok in criador.get(k, []):
				if ok != null and int(ok) == int(c):
					r[k] = int(ok)
	var alt: Array = criador.altura
	r.altura = snappedf(clampf(float(d.get("altura", 1.0)) if d.get("altura") != null else 1.0, float(alt[0]), float(alt[1])), 0.01)
	for k in ROSTO:
		var lim: Array = criador.rosto[k]
		var v = d.get(k)
		r[k] = snappedf(clampf(float(v) if v != null else 1.0, float(lim[0]), float(lim[1])), 0.01)
	# penteado: cabelo de outro modelo (penteado.gd); só os da lista do criador
	r.penteado = null
	for l in criador.get("penteados", {}).values():
		if d.get("penteado") != null and str(d.penteado) in l:
			r.penteado = str(d.penteado)
	# rosto de outro modelo (rosto.gd, André 2026-12-06); só os da lista do criador
	r.rosto = null
	for l in criador.get("rostos", {}).values():
		if d.get("rosto") != null and str(d.rosto) in l:
			r.rosto = str(d.rosto)
	# formato do olho separado do rosto (rosto.gd aplicar_olho, André 2026-12-16); só os da lista do criador. Conta de
	# antes, com um rosto do VRoid (vf*) escolhido como "Formato do olho": vira o rosto próprio com aqueles olhos
	r.olho = null
	var olhos_ok: Array = []
	for l in criador.get("olho", {}).values():
		olhos_ok.append_array(l)
	if d.get("olho") != null and str(d.olho) in olhos_ok:
		r.olho = str(d.olho)
	elif r.rosto != null and str(r.rosto) in olhos_ok and str(r.rosto).begins_with("vf"):
		r.olho = r.rosto
		r.rosto = null
	# íris, nariz e boca soltos (rosto_pecas.gd, André 2026-12-15): o número da peça na lista do criador; null = a do rosto
	for k in PECAS:
		r[k] = null
		var pv = d.get(k)
		if pv != null and str(pv).is_valid_int():
			for ok in criador.get(k, []):
				if ok != null and int(ok) == int(pv): # o JSON traz número como float (3.0): 3 in [3.0] é falso
					r[k] = int(pv)
	# roupa de Lore (lore.gd, André 2026-12-16): "a+b+c" das peças vestidas nos lugares de Lore (o servidor manda a de
	# cada jogador; a do herói vem de prog.lore, main.vestir_heroi). lore.gd ignora id que não existe em lore/
	r.lore = null
	var lo := str(d.get("lore", "")) if d.get("lore") != null else ""
	if lo != "" and lo.length() < 200 and not lo.split("+", false).is_empty():
		var ok := true
		for id in lo.split("+", false):
			if not id.is_valid_identifier():
				ok = false
		if ok:
			r.lore = lo
	# traje da armadura v5 (André 2026-11-23): "patrulha" ou "roupao"; null = moça patrulheira, rapaz de roupão
	var tj := str(d.get("traje", ""))
	r.traje = tj if tj in ["roupao", "patrulha", "patrulheiro2", "roupao2"] else null
	# "patrulheiro2" / "roupao2" = peças da thread de arte (equip2.gd), para o André comparar com a v5
	# raridade do visual (André 2026-11-23): 0 Comum a 4 Mítico; null = a raridade do item (Armadura.visual)
	var rv = d.get("raridade")
	r.raridade = int(rv) if rv != null and str(rv).is_valid_int() and int(rv) >= 0 and int(rv) <= 4 else null
	return r

# Pinta, estica e forma o rosto de um personagem (no = o que main.modelo devolveu)
# esperar = false (corpos dos outros): o penteado de outro modelo não carrega no quadro (penteado.gd)
static func aplicar(no: Node3D, ap, esperar := true) -> void:
	var a: Dictionary = ap if ap is Dictionary else {}
	# traje (patrulheira ou roupão): a armadura lê do corpo; se trocou e ele já está vestido, veste de novo
	var traje := str(a.get("traje")) if a.get("traje") != null else ""
	var rv := int(a.get("raridade")) if a.get("raridade") != null else -1 # raridade do visual (Armadura.visual)
	# roupa de Lore (lore.gd, André 2026-12-16); meta "sem_lore" = o dono desmarcou "Mostrar Lore" (prog.semLore)
	var lore := str(a.get("lore")) if a.get("lore") != null and not no.get_meta("sem_lore", false) else ""
	if str(no.get_meta("traje", "")) != traje or int(no.get_meta("raridade_visual", -1)) != rv or str(no.get_meta("lore", "")) != lore:
		no.set_meta("traje", traje)
		no.set_meta("raridade_visual", rv)
		no.set_meta("lore", lore)
		if no.has_meta("equip_v5"):
			load("res://armadura.gd").vestir(no, no.get_meta("equip_v5"))
	# cor do set FIXA por raridade (André 2026-12-19: "ninguém vai poder mais alterar"): cor de roupa, calça, borda e capa
	# que ficaram salvas na Aparência são ignoradas; a armadura (Arcana, lore.gd da_armadura) e a capa usam a do set
	var cr = null
	var cc = null
	var cb = null
	var ck = null
	var ckb = null
	var muda := false
	for par in [["cor_roupa", cr], ["cor_calca", cc], ["cor_borda", cb], ["cor_capa", ck], ["cor_capa_borda", ckb]]:
		if (no.get_meta(par[0]) if no.has_meta(par[0]) else null) != par[1]:
			no.set_meta(par[0], par[1])
			muda = true
	if muda:
		load("res://armadura.gd").tingir_v5(no)
	var tp := Time.get_ticks_usec()
	# FPS 2026-12-23 (Poco, PvP perto do Juncal, app 5644): o:aparencia de 100 a 145 ms num quadro e só ~30 disso era o
	# Lore (ar:lore). As partes abaixo vão para o registro das travadas ("ap:...", 1 ms ou mais) para achar o resto.
	var alt = a.get("altura")
	no.scale = Vector3.ONE * (float(alt) if alt != null else 1.0)
	# antes das cores e do penteado: o rosto de outro modelo (rosto.gd) pega as cores e o cabelo se encaixa nele
	preload("res://rosto.gd").aplicar(no, a.get("rosto"))
	tp = _marca_ap("ap:rosto", tp)
	# formato do olho (os olhos de outro rosto no rosto da cabeça; André 2026-12-16)
	preload("res://rosto.gd").aplicar_olho(no, a.get("olho"))
	tp = _marca_ap("ap:olho", tp)
	# formato do rosto (queixo, mandíbula, bochechas; rosto_formas.gd, André 2026-12-15), no rosto que estiver na cabeça
	preload("res://rosto_formas.gd").aplicar(no, a.get("forma"))
	tp = _marca_ap("ap:forma", tp)
	# íris, nariz e boca soltos do VRoid (rosto_pecas.gd, André 2026-12-15), no rosto que estiver na cabeça
	preload("res://rosto_pecas.gd").aplicar(no, a)
	tp = _marca_ap("ap:pecas", tp)
	# antes das cores: o cabelo trocado também pega a cor de cabelo escolhida
	if esperar:
		preload("res://penteado.gd").aplicar(no, a.get("penteado"))
	else:
		preload("res://penteado.gd").aplicar_sem_esperar(no, a.get("penteado"))
	if CABELO_NOVO:
		preload("res://cabelo.gd").preparar(no) # o cabelo do próprio corpo ganha a cor das pontas
		preload("res://cabelo.gd").balancar(no) # e as pontas balançam quando a cabeça mexe
	tp = _marca_ap("ap:cabelo", tp)
	for mi in no.find_children("*", "MeshInstance3D", true, false):
		var malha: Mesh = mi.mesh
		if malha == null or mi.has_meta("lore"):
			continue # roupa de Lore (lore.gd) tem as cores pintadas dela: a peça "Tops" não vira a cor da camisa
		for i in malha.get_surface_count():
			var base = malha.surface_get_material(i)
			var parte := _parte(base, malha, i)
			var cor = null
			if parte == "sobrancelha":
				cor = a.get("cabelo")
				if cor != null:
					cor = _int(_cor(int(cor)).darkened(0.25))
			elif parte != "":
				cor = a.get(parte)
				if cor == null and parte == "calca":
					cor = a.get("roupa")
			var atual: Material = mi.get_surface_override_material(i)
			if atual != null and atual.has_meta("armadura"):
				continue # com peitoral/calça a roupa vira o tecido da armadura (Armadura._uniforme); ele fica
			var dono := _contorno_de(base, malha, i) # contorno escuro do cabelo ou da pele: vai junto com a cor
			if dono != "" and a.get(dono) != null:
				mi.set_surface_override_material(i, _contorno(base, int(a[dono])))
				continue
			if parte == "cabelo" and CABELO_NOVO:
				# cabelo com brilho e pontas (cabelo.gd), com ou sem cor escolhida
				mi.set_surface_override_material(i, _cabelo(base, cor, a.get("ponta")))
			elif cor == null:
				if mi.get_surface_override_material(i) != null:
					mi.set_surface_override_material(i, null)
			else:
				mi.set_surface_override_material(i, _tingido(base, int(cor), parte))
			_ordem_olho(base, mi.get_surface_override_material(i))
		for k in ROSTO:
			var idx: int = mi.find_blend_shape_by_name(k)
			if idx >= 0:
				var v = a.get(k)
				mi.set_blend_shape_value(idx, (float(v) if v != null else 1.0) - 1.0)
	tp = _marca_ap("ap:cores", tp)
	# touca do rapaz (penteado.gd touca: a careca entre as mechas) na cor do cabelo à mostra
	if no.find_child("ToucaCabelo", true, false) != null:
		var cor_t = _cor(int(a.cabelo)) if a.get("cabelo") != null else null
		if cor_t == null:
			for mi in no.find_children("*", "MeshInstance3D", true, false):
				if mi.visible and mi.mesh is ArrayMesh and mi.mesh.get_surface_count() > 0 and "HAIR" in mi.mesh.surface_get_name(0) \
						and mi.mesh.surface_get_material(0) is StandardMaterial3D and mi.mesh.surface_get_material(0).albedo_texture != null:
					cor_t = media(mi.mesh.surface_get_material(0).albedo_texture, false)
					break
		preload("res://penteado.gd").pintar_touca(no, cor_t)
	# André 2026-11-07: sem peitoral a blusa vira pele pintada (Armadura._material_biquini); ela segue a pele escolhida
	if a.get("pele") != null:
		var c := _cor(int(a.pele))
		var l := c.get_luminance()
		no.set_meta("pele_cor", Color(l, l, l).lerp(c, 0.85) * Color(1.0, 0.9, 0.84))
	elif no.has_meta("pele_cor"):
		no.remove_meta("pele_cor")
	tp = _marca_ap("ap:touca", tp)
	load("res://armadura.gd").atualizar_pele(no)
	tp = _marca_ap("ap:pele", tp)
	preload("res://realista.gd").aplicar(no)
	_marca_ap("ap:realista", tp)

static func _marca_ap(nome: String, t0: int) -> int: # o mesmo de armadura.gd _parte (registro das travadas)
	var agora := Time.get_ticks_usec()
	if agora - t0 >= 1000 and Engine.has_meta("lentidao"):
		Engine.get_meta("lentidao").ev(nome, t0)
	return agora

# Conselho 2026-11-14 (registros do celular: o primeiro corpo de outro jogador custava 150 a 300 ms num quadro): a média
# da textura lê a imagem da placa (get_image espera o desenho) e descomprime. aquecer.gd chama isto atrás da capa
# para cada corpo e penteado do criador; depois o tingido só acha a média pronta.
static func preparar_medias(no: Node) -> void:
	for mi in no.find_children("*", "MeshInstance3D", true, false):
		var malha: Mesh = mi.mesh
		if malha == null or mi.has_meta("lore"):
			continue # roupa de Lore (lore.gd) tem as cores pintadas dela: a peça "Tops" não vira a cor da camisa
		for i in malha.get_surface_count():
			var base = malha.surface_get_material(i)
			var parte := _parte(base, malha, i)
			if parte != "":
				media(base.albedo_texture, parte == "pele")
				# e o shader da cor (25/12, registros do A15 e do Poco: o primeiro bot com a pele, os olhos ou a sobrancelha
				# pintados parava 130 a 900 ms num quadro, sem abrir imagem nenhuma: era a placa montando esses shaders)
				if parte == "cabelo" and CABELO_NOVO:
					_shader_cabelo(base)
				else:
					_shader(base, parte == "pele", parte == "pele" and "Face" in base.resource_name)

# Ordem de desenho das camadas do olho (André 2026-12-16: os olhos do VRoid "chapados, como desenho", e "hora dá um
# brilho e some"): no VRoid cada camada tem a sua fila (branco 2450, íris 3000, traço 3000, brilho 3500, cílios 4500);
# no Godot todas vinham com a mesma prioridade e as transparentes se ordenavam pela distância, que muda com o ângulo.
# Então o traço escuro do olho ia para trás da íris (olho sem contorno, chapado) e o brilho trocava de lugar com a
# íris quando a cabeça mexia (pisca). Com a fila do VRoid o traço e os cílios ficam sempre por cima.
const ORDEM_OLHO := {"EyeIris": 1, "FaceEyeline": 2, "EyeHighlight": 3, "FaceEyelash": 4}
static func _ordem_olho(base, atual) -> void:
	if not (base is BaseMaterial3D):
		return
	for k in ORDEM_OLHO:
		if k in base.resource_name:
			for mt in [base, atual]:
				if mt is BaseMaterial3D and mt.render_priority != ORDEM_OLHO[k]:
					mt.render_priority = ORDEM_OLHO[k]
			return

static func _parte(base, malha: Mesh, i: int) -> String:
	if not (base is StandardMaterial3D) or base.albedo_texture == null:
		return "" # o contorno não tem textura (fica escuro como está)
	var nome: String = base.resource_name + " " + malha.surface_get_name(i)
	if "(Outline)" in nome:
		return ""
	for p in PARTES:
		if p[0] in nome:
			return p[1]
	return ""

# cor sRGB no espaço em que a textura chega no shader
static func _esp(c: Color) -> Vector3:
	if RenderingServer.get_current_rendering_method() != "gl_compatibility":
		c = c.srgb_to_linear()
	return Vector3(c.r, c.g, c.b)

static func _int(c: Color) -> int:
	return (c.r8 << 16) | (c.g8 << 8) | c.b8

# contorno escuro (casca de main.pintar) do cabelo e da pele: vai junto com a cor, senão vira um arco preto
# em volta da orelha e das mechas quando o cabelo ou a pele ficam claros
static func _contorno_de(base, malha: Mesh, i: int) -> String:
	if not (base is StandardMaterial3D):
		return ""
	var nome: String = base.resource_name + " " + malha.surface_get_name(i)
	if not "(Outline)" in nome:
		return ""
	return "cabelo" if "HAIR" in nome else ("pele" if "SKIN" in nome else "")

static func _contorno(base: StandardMaterial3D, cor: int) -> Material:
	var chave := "c%d|%d" % [base.get_instance_id(), cor]
	if not _tingidos.has(chave):
		var n: StandardMaterial3D = base.duplicate()
		n.albedo_color = _cor(cor).darkened(0.55).lerp(Color(0.12, 0.08, 0.08), 0.3)
		n.set_meta("tingido", true) # Realista: fica com esta cor
		_tingidos[chave] = n
	return _tingidos[chave]

static func _cor(c: int) -> Color:
	return Color8((c >> 16) & 255, (c >> 8) & 255, c & 255)

# shader toon igual ao que o Godot faz para os materiais dos personagens (main.pintar: toon, sem brilho, contorno de luz),
# com a troca de cor no meio. Um por jeito de transparência e de lado desenhado.
static func _shader(base: StandardMaterial3D, pele := false, rosto := false) -> Shader:
	var tr := base.transparency
	var modos := ["blend_mix", "depth_draw_opaque", "diffuse_toon", "specular_disabled",
		["cull_back", "cull_front", "cull_disabled"][base.cull_mode]]
	if tr == BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS:
		modos.append("depth_prepass_alpha")
	var alfa := ""
	if tr == BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR or tr == BaseMaterial3D.TRANSPARENCY_ALPHA_HASH:
		alfa = "ALPHA = albedo.a * t.a;\n\tALPHA_SCISSOR_THRESHOLD = alpha_scissor_threshold;"
	elif tr != BaseMaterial3D.TRANSPARENCY_DISABLED:
		alfa = "ALPHA = albedo.a * t.a;"
	var rim := "RIM = rim;\n\tRIM_TINT = rim_tint;" if base.rim_enabled else ""
	# pele: a sombra sai da própria cor (um pouco de luz própria segura o lado escuro, uns 78% do claro) e o rosto não
	# recebe a sombra do cabelo cheia, senão a pele escura virava preto e a boca e o nariz sumiam
	var luz := ""
	if pele:
		# luz toon própria (a mesma ideia de main.pele_viva): degrau macio, sombra quente e rosada que nunca passa de
		# ~70% do claro (a pele escura não vira preto), uma faixa mais quente na divisa luz/sombra (sangue por baixo da
		# pele) e um brilho toon fraquinho. A sombra que cai (cabelo no rosto) pesa no máximo 35% no rosto.
		# O rosto é mais macio que o corpo (o desenho do VRoid já traz blush e traço).
		luz = """
void light() {
	float lado = smoothstep(%s, %s, dot(NORMAL, LIGHT));
	float caida = mix(1.0, ATTENUATION, %s);
	// no lado claro a luz ainda cai devagar até a divisa (volume: bochecha, braço e perna não ficam um branco só)
	float l = lado * caida * mix(%s, 1.0, smoothstep(0.05, 0.85, dot(NORMAL, LIGHT)));
	vec3 tom = mix(vec3(0.76, 0.6, 0.56), vec3(1.0), l);
	tom += vec3(0.16, 0.05, 0.02) * l * (1.0 - l) * 4.0;
	DIFFUSE_LIGHT += LIGHT_COLOR * tom / PI;
	float meio = dot(NORMAL, normalize(VIEW + LIGHT));
	DIFFUSE_LIGHT += LIGHT_COLOR * smoothstep(0.9, 0.97, meio) * l * %s;
}
""" % (["-0.25", "0.35", "0.35", "0.82", "0.04"] if rosto else ["-0.12", "0.2", "1.0", "0.72", "0.07"])
	var codigo := """shader_type spatial;
render_mode %s;
uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D texture_albedo : source_color, filter_linear_mipmap, repeat_enable;
uniform float alpha_scissor_threshold = 0.5;
uniform float rim = 0.25;
uniform float rim_tint = 0.6;
uniform vec3 uv1_scale = vec3(1.0);
uniform vec3 uv1_offset = vec3(0.0);
%s
void vertex() {
	UV = UV * uv1_scale.xy + uv1_offset.xy;
}
void fragment() {
	vec4 t = texture(texture_albedo, UV);
	t.rgb = tingir_cor(t.rgb);
	ALBEDO = albedo.rgb * t.rgb;
	ROUGHNESS = 1.0;
	METALLIC = 0.0;
	SPECULAR = 0.0;
	%s
	%s
}
%s""" % [", ".join(modos), TINTA, alfa, rim, luz]
	if not _shaders.has(codigo):
		var sh := Shader.new()
		sh.code = codigo
		_shaders[codigo] = sh
	return _shaders[codigo]

static func _tingido(base: StandardMaterial3D, cor: int, parte: String) -> Material:
	var chave := "%d|%d" % [base.get_instance_id(), cor]
	if _tingidos.has(chave):
		return _tingidos[chave]
	var alvo := _cor(cor)
	var sm := ShaderMaterial.new()
	sm.shader = _shader(base, parte == "pele", parte == "pele" and "Face" in base.resource_name)
	# o laranja que a Ruiva leva no cabelo e o rosado da pele (main.pintar) não podem somar com a cor nova
	sm.set_shader_parameter("albedo", Color(1, 1, 1, base.albedo_color.a))
	sm.set_shader_parameter("texture_albedo", base.albedo_texture)
	sm.set_shader_parameter("alpha_scissor_threshold", base.alpha_scissor_threshold)
	sm.set_shader_parameter("rim", base.rim)
	sm.set_shader_parameter("rim_tint", base.rim_tint)
	sm.set_shader_parameter("uv1_scale", base.uv1_scale)
	sm.set_shader_parameter("uv1_offset", base.uv1_offset)
	sm.set_shader_parameter("tinta_cor", _esp(alvo))
	sm.set_shader_parameter("tinta_media", _esp(media(base.albedo_texture, parte == "pele")))
	sm.set_shader_parameter("tinta_piso", _esp(Color8(0x4a, 0x30, 0x24)))
	sm.set_shader_parameter("tinta_razao", 1.0 if parte == "pele" else 0.0)
	sm.set_shader_parameter("tinta_olho", 1.0 if parte == "olhos" else 0.0)
	# cabelo claro não estoura em branco chapado (a luz do Godot clareia bastante): no máximo uns #b8b5ae no material, para o degrau de sombra aparecer
	sm.set_shader_parameter("tinta_teto", _esp(Color.WHITE * (0.62 if parte == "cabelo" else 0.95)).x)
	sm.render_priority = base.render_priority
	sm.set_meta("parte", parte) # Realista troca a pele tingida pela pele realista com a mesma tinta
	sm.set_meta("base", base)
	_tingidos[chave] = sm
	return sm

# Entrada (2026-12-17): a cor média de cada textura de corpo custava, a cada entrada, ~1,8 s no PC (lê a imagem inteira
# do arquivo e descomprime: 0,33 s no passo "aparencia", antes do jogo aparecer, e o resto atrás da capa no aquecer.gd,
# um outro modelo por vez). O resultado só depende do arquivo da textura (e, na pele cheia da armadura, da cor de
# fundo), então fica guardado no celular (MEDIAS_ARQ) junto com o número da versão do jogo: na próxima entrada da mesma
# versão a cor sai do arquivo, a mesma conta, a mesma cor. Versão nova (o jogo atualizou, as texturas podem ter mudado)
# = começa do zero e calcula como antes. Sem número de versão (editor, build à mão) não guarda nada.
# FPS 2026-12-24 (Poco, app 5696: ap:cores 27 a 35 ms quando aparece um jogador; 80 imagens abertas do arquivo na
# sessão): o jogo atualiza várias vezes por dia e cada versão nova jogava fora TODAS as cores e abria de novo cada
# imagem (descomprimir a textura inteira no processador), atrás da capa e no meio do jogo, quando aparece um rosto ou
# cabelo que o aquecer não preparou. Agora cada cor guarda também a impressão (md5) do arquivo da textura: numa versão
# nova, se o arquivo é o mesmo, a cor guardada vale (a mesma conta, a mesma cor); só textura que mudou calcula de novo.
const MEDIAS_ARQ := "user://medias_cor.bin"
static var medias_versao = null # null = a do jogo (versao.gd); o teste troca
static var _medias_disco = null # {chave: Color}, lido do arquivo na primeira vez
static var _marcas := {} # chave -> [md5 do arquivo da textura, versão em que foi conferido]
static var _md5s := {} # caminho do arquivo -> md5 (uma leitura por sessão)
static var _disco_pendente := false

static func _versao_medias() -> String:
	return str(medias_versao) if medias_versao != null else str(preload("res://versao.gd").NUMERO)

# chave que vale entre entradas: o arquivo da textura; "" = não guarda (textura feita no jogo sem arquivo)
static func _chave_disco(tex: Texture2D, claro: bool) -> String:
	if tex == null or _versao_medias() == "" or tex.has_meta("imagem_cpu"):
		return ""
	if tex.has_meta("imagem_cpu_fundo"): # pele cheia (armadura.gd _pele_cheia): a textura de arquivo + a cor de fundo
		var de: Array = tex.get_meta("imagem_cpu_fundo")
		var k0 := _chave_disco(de[0], claro)
		var c: Color = de[1]
		return "" if k0 == "" else "fundo|%s|%s|%s|%s|%s" % [k0, var_to_str(c.r), var_to_str(c.g), var_to_str(c.b), var_to_str(c.a)]
	var cam := tex.resource_path
	if cam == "" or cam.contains("::"):
		return ""
	return "%s|%s" % [cam, claro]

static func _disco() -> Dictionary:
	if _medias_disco == null:
		_medias_disco = {}
		var f := FileAccess.open(MEDIAS_ARQ, FileAccess.READ)
		if f != null:
			var v = f.get_var()
			# arquivo antigo (sem as impressões) não serve: calcula de novo uma vez
			if v is Dictionary and v.get("cores") is Dictionary and v.get("marcas") is Dictionary:
				_medias_disco = v.cores
				_marcas = v.marcas
	return _medias_disco

# a cor guardada vale nesta versão? Conferida nesta versão = sim; de outra versão = só se o arquivo é o mesmo
static func _confere(dk: String, tex: Texture2D) -> bool:
	var m = _marcas.get(dk)
	if not (m is Array and m.size() == 2):
		return false
	if str(m[1]) == _versao_medias():
		return true
	var mk := _marca(tex)
	if mk == "" or mk != str(m[0]):
		return false
	_marcas[dk] = [mk, _versao_medias()]
	_guardar_disco()
	return true

# impressão do arquivo da textura (o .ctex que este aparelho carrega); pele cheia = a da textura de arquivo dela
static func _marca(tex: Texture2D) -> String:
	if tex != null and tex.has_meta("imagem_cpu_fundo"):
		return _marca((tex.get_meta("imagem_cpu_fundo") as Array)[0])
	if tex == null or tex.resource_path == "":
		return ""
	var ctex: String = preload("res://imagem_cpu.gd")._ctex(tex.resource_path)
	if ctex == "":
		return ""
	if not _md5s.has(ctex):
		_md5s[ctex] = FileAccess.get_md5(ctex)
	return _md5s[ctex]

# grava no fim do quadro (várias cores novas de um corpo = uma gravação só)
static func _guardar_disco() -> void:
	if _disco_pendente:
		return
	_disco_pendente = true
	_gravar_disco.call_deferred()

static func _gravar_disco() -> void:
	_disco_pendente = false
	var f := FileAccess.open(MEDIAS_ARQ, FileAccess.WRITE)
	if f != null:
		f.store_var({"versao": _versao_medias(), "cores": _disco(), "marcas": _marcas})

# cor média da textura (sRGB), só onde não é transparente: base do "troca". Na pele (claro = true) vale a média só da
# parte clara (a pele de verdade, sem os traços e as sombras desenhadas), senão o corpo, que tem mais traço que o rosto,
# ficava mais claro que o rosto depois de tingido.
static func media(tex: Texture2D, claro := false) -> Color:
	# pelo caminho do arquivo quando tem (o corpo do aquecer.gd sai da cena e o modelo pode ser carregado de novo
	# depois: a média calculada atrás da capa continua valendo)
	var id := "%s|%s" % [tex.resource_path if tex.resource_path != "" else str(tex.get_instance_id()), claro]
	if _medias.has(id):
		return _medias[id]
	var dk := _chave_disco(tex, claro)
	if dk != "":
		var d := _disco()
		if d.has(dk) and d[dk] is Color and _confere(dk, tex):
			_medias[id] = d[dk]
			return d[dk]
	var r := Color(0.5, 0.5, 0.5)
	# pelo arquivo, sem ler da placa (imagem_cpu.gd: no Mali-G72 a leitura da placa voltava com a cor errada e a pele
	# tingida ficava rosa-choque). A imagem inteira: num mipmap pequeno a borda transparente mistura e a média muda.
	var img: Image = preload("res://imagem_cpu.gd").ler(tex)
	if img != null:
		if not img.is_compressed():
			img.convert(Image.FORMAT_RGBA8)
			img.resize(48, 48, Image.INTERPOLATE_BILINEAR)
			var px: Array[Vector3] = []
			var soma := Vector3.ZERO
			for y in 48:
				for x in 48:
					var c := img.get_pixel(x, y)
					if c.a > 0.03:
						px.append(Vector3(c.r, c.g, c.b))
						soma += Vector3(c.r, c.g, c.b)
			if px.size() > 0:
				soma /= px.size()
				if claro:
					var lum := soma.dot(Vector3(0.3, 0.59, 0.11))
					var s2 := Vector3.ZERO
					var n := 0
					for v in px:
						if v.dot(Vector3(0.3, 0.59, 0.11)) >= lum:
							s2 += v
							n += 1
					if n > 0:
						soma = s2 / n
				r = Color(maxf(soma.x, 0.03), maxf(soma.y, 0.03), maxf(soma.z, 0.03))
	_medias[id] = r
	if dk != "":
		_disco()[dk] = r
		_marcas[dk] = [_marca(tex), _versao_medias()] # sem arquivo (md5 "") vale só nesta versão, como antes
		_guardar_disco()
	return r

# Cabelo do VRoid como no Crônicas de Yukmei (André 2026-12-15): a textura original (com as pontas e degradês que o
# modelo trouxer) ou tingida na cor escolhida, uma segunda cor nas pontas (COLOR.r de cabelo.gd), sombra em degrau
# puxada para o roxo frio (como o "shade" do MToon) e o anel de luz dos fios (Kajiya-Kay: faixa que corre em volta da
# cabeça, perpendicular aos fios, que descem). Sem varying (PowerVR): tudo sai de NORMAL, VIEW e LIGHT.
static func _shader_cabelo(base: StandardMaterial3D) -> Shader:
	var tr := base.transparency
	var modos := ["blend_mix", "depth_draw_opaque", ["cull_back", "cull_front", "cull_disabled"][base.cull_mode]]
	if tr == BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS:
		modos.append("depth_prepass_alpha")
	var alfa := ""
	if tr == BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR or tr == BaseMaterial3D.TRANSPARENCY_ALPHA_HASH:
		alfa = "ALPHA = albedo.a * t.a;\n\tALPHA_SCISSOR_THRESHOLD = alpha_scissor_threshold;"
	elif tr != BaseMaterial3D.TRANSPARENCY_DISABLED:
		alfa = "ALPHA = albedo.a * t.a;"
	var codigo := """shader_type spatial;
render_mode %s;
uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D texture_albedo : source_color, filter_linear_mipmap, repeat_enable;
uniform float alpha_scissor_threshold = 0.5;
uniform vec3 uv1_scale = vec3(1.0);
uniform vec3 uv1_offset = vec3(0.0);
uniform float tinta_liga = 0.0;
uniform vec3 ponta_cor = vec3(1.0);
uniform float ponta_liga = 0.0;
uniform float anel = 0.55;
instance uniform vec3 balanco = vec3(0.0); // cabelo.gd Balanco: quanto as pontas ficam para trás (espaço da malha)
instance uniform float agito = 0.0; // cabelo.gd Balanco: ondulação de cada mecha (m), maior correndo
instance uniform vec4 pivo = vec4(0.0); // cabelo.gd Balanco: centro da cabeça (espaço da malha); w = 1 liga o giro
%s
void vertex() {
	UV = UV * uv1_scale.xy + uv1_offset.xy;
	// a raiz fica, a ponta balança; a fase vem da posição, então mechas vizinhas ondulam juntas e as outras não
	vec3 onda = vec3(sin(TIME * 4.1 + VERTEX.x * 23.0 + VERTEX.y * 7.0), 0.0, sin(TIME * 3.3 + VERTEX.z * 19.0 + VERTEX.y * 9.0 + 1.7));
	vec3 desl = (balanco + onda * agito) * (COLOR.r * COLOR.r);
	if (pivo.w > 0.5) {
		// a mecha gira em volta da cabeça em vez de esticar: a ponta anda num arco e o cabelo não fica comprido
		vec3 d = VERTEX - pivo.xyz;
		VERTEX = pivo.xyz + normalize(d + desl) * length(d);
	} else {
		VERTEX += desl;
	}
}
void fragment() {
	vec4 t = texture(texture_albedo, UV);
	// sem cor escolhida, a textura um pouco mais escura: a luz toon clareia mais que a de antes (Vivi virava pêssego,
	// cabelo branco estourava); a tingida já tem o teto (tinta_teto)
	vec3 c = tinta_liga > 0.5 ? tingir_cor(t.rgb) : t.rgb * 0.7;
	if (ponta_liga > 0.5) {
		// a ponta guarda o claro e escuro da textura, como a cor principal
		float lm = max(0.003, dot(tinta_media, vec3(0.3, 0.59, 0.11)));
		float l = dot(t.rgb, vec3(0.3, 0.59, 0.11)) / lm;
		vec3 p = ponta_cor * (0.32 + 0.62 * min(l, 1.3));
		p *= min(1.0, tinta_teto / max(0.001, max(p.r, max(p.g, p.b))));
		c = mix(c, p, smoothstep(0.42, 0.9, COLOR.r));
	}
	ALBEDO = albedo.rgb * c;
	ROUGHNESS = 1.0;
	METALLIC = 0.0;
	SPECULAR = 0.0;
	RIM = 0.12;
	RIM_TINT = 0.8;
	%s
}
void light() {
	float nl = dot(NORMAL, LIGHT);
	// degrau toon, e no lado claro a luz ainda cai devagar (cabelo claro não estoura num branco só)
	float l = smoothstep(-0.08, 0.14, nl) * mix(1.0, ATTENUATION, 0.75) * mix(0.72, 1.0, smoothstep(0.1, 0.9, nl));
	vec3 tom = mix(vec3(0.6, 0.56, 0.72), vec3(1.0), l);
	DIFFUSE_LIGHT += LIGHT_COLOR * tom / PI;
	// anel de luz: os fios descem (o eixo de cima do mundo visto da câmera, deitado na superfície)
	vec3 cima = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
	vec3 fio = normalize(cima - NORMAL * dot(NORMAL, cima) + vec3(1e-4));
	vec3 meio = normalize(LIGHT + VIEW);
	float th = dot(fio, meio);
	float k = sqrt(max(0.0, 1.0 - th * th));
	float faixa = smoothstep(0.965, 0.995, k) * l;
	// o brilho é da cor do cabelo, mais claro (cabelo preto ganha um reflexo azulado fraco, não cinza)
	SPECULAR_LIGHT += LIGHT_COLOR * faixa * anel * (ALBEDO * 0.9 + vec3(0.06, 0.07, 0.09));
}
""" % [", ".join(modos), TINTA, alfa]
	if not _shaders.has(codigo):
		var sh := Shader.new()
		sh.code = codigo
		_shaders[codigo] = sh
	return _shaders[codigo]

static func _cabelo(base: StandardMaterial3D, cor, ponta) -> Material:
	var chave := "cab%d|%s|%s" % [base.get_instance_id(), cor, ponta]
	if _tingidos.has(chave):
		return _tingidos[chave]
	var sm := ShaderMaterial.new()
	sm.shader = _shader_cabelo(base)
	# sem cor escolhida, a cor do material (o laranja da Ruiva, main.pintar) continua valendo
	sm.set_shader_parameter("albedo", Color(1, 1, 1, base.albedo_color.a) if cor != null else base.albedo_color)
	sm.set_shader_parameter("texture_albedo", base.albedo_texture)
	sm.set_shader_parameter("alpha_scissor_threshold", base.alpha_scissor_threshold)
	sm.set_shader_parameter("uv1_scale", base.uv1_scale)
	sm.set_shader_parameter("uv1_offset", base.uv1_offset)
	sm.set_shader_parameter("tinta_liga", 1.0 if cor != null else 0.0)
	sm.set_shader_parameter("tinta_cor", _esp(_cor(int(cor)) if cor != null else Color.WHITE))
	sm.set_shader_parameter("tinta_media", _esp(media(base.albedo_texture)))
	sm.set_shader_parameter("tinta_teto", _esp(Color.WHITE * 0.62).x)
	sm.set_shader_parameter("tinta_razao", 0.0)
	sm.set_shader_parameter("ponta_liga", 1.0 if ponta != null else 0.0)
	sm.set_shader_parameter("ponta_cor", _esp(_cor(int(ponta)) if ponta != null else Color.WHITE))
	sm.render_priority = base.render_priority
	sm.set_meta("parte", "cabelo")
	sm.set_meta("base", base)
	_tingidos[chave] = sm
	return sm
