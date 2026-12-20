# Íris, nariz e boca soltos (André 2026-12-15: "6 tipos de olho, 5 de boca... e nariz pra poder montar personagem; o
# corpo se mantém o mesmo"). As peças saíram do VRoid Studio (ferramentas/aparencia/pecas-rosto.py, rostos/):
# - íris: a textura EyeIris inteira troca (iris_N.png; o mesmo desenho UV em todo rosto do VRoid);
# - nariz e boca: o VRoid desenha na pele do rosto. Aqui a pele ganha uma cópia em que o nariz (ou a boca) que ela já
#   tinha some (o retângulo é preenchido com a pele das bordas dele) e o escolhido entra por cima (nariz_N.png, boca_N.png).
# Vale para o rosto próprio do corpo e para o rosto trocado (rosto.gd): quem chama é Aparencia.aplicar, logo depois do
# rosto e antes das cores (a pele com as peças é a base da tinta da pele e da pele realista).
# A malha da pele e da íris vira uma cópia com o material novo (uma por rosto e escolha, guardada): os outros
# personagens com o mesmo rosto não mudam.
extends RefCounted

# retângulos na pele de 1024 (x0, y0, x1, y1): os mesmos de pecas-rosto.py
const NARIZ := Rect2i(464, 568, 96, 160)
const BOCA := Rect2i(430, 752, 166, 48)
const PASTA := "res://rostos/%s_%d.png"

static var _malhas := {} # "id da malha base|iris|nariz|boca" -> ArrayMesh com o material novo
static var _peles := {} # "id da textura|nariz|boca" -> ImageTexture da pele com as peças

static func aplicar(no: Node3D, a: Dictionary) -> void:
	var iris = a.get("iris")
	var nariz = a.get("nariz")
	var boca = a.get("boca")
	for mi: MeshInstance3D in no.find_children("*", "MeshInstance3D", true, false):
		var m: Mesh = mi.mesh
		if not (m is ArrayMesh) or m.get_surface_count() == 0: # malha pronta (cilindro, esfera): não é do rosto
			continue
		var base: Mesh = m.get_meta("pecas_base") if m.has_meta("pecas_base") else m
		var nome := str(base.surface_get_name(0))
		var e_iris: bool = nome.contains("_EyeIris_")
		var e_pele: bool = nome.contains("_Face_00_SKIN") and base.get_blend_shape_count() > 0
		if not e_iris and not e_pele:
			continue
		var chave := "%d|%s|%s|%s" % [base.get_instance_id(), iris if e_iris else "", nariz if e_pele else "", boca if e_pele else ""]
		if (e_iris and iris == null) or (e_pele and nariz == null and boca == null):
			if m != base:
				mi.mesh = base
			continue
		if not _malhas.has(chave):
			_malhas[chave] = _copia(base, e_iris, iris, nariz, boca)
		if mi.mesh != _malhas[chave]:
			mi.mesh = _malhas[chave]

static func _copia(base: ArrayMesh, e_iris: bool, iris, nariz, boca) -> ArrayMesh:
	var nova: ArrayMesh = base.duplicate()
	nova.set_meta("pecas_base", base)
	var mat = base.surface_get_material(0)
	if not (mat is StandardMaterial3D):
		return nova
	var tex: Texture2D
	if e_iris:
		tex = _carregar("iris", int(iris))
	else:
		tex = _pele(mat.albedo_texture, nariz, boca)
	if tex == null:
		return nova
	var nm: StandardMaterial3D = mat.duplicate()
	nm.albedo_texture = tex
	if e_iris:
		# a íris da Ruiva vem clara e tingida pela cor do material: a íris escolhida já tem a cor dela (senão ficava tingida
		# duas vezes, escura)
		nm.albedo_color = Color(1, 1, 1, mat.albedo_color.a)
	nova.surface_set_material(0, nm)
	return nova

static func _carregar(tipo: String, n: int) -> Texture2D:
	var c := PASTA % [tipo, n]
	return load(c) if ResourceLoader.exists(c) else null

# pele com o nariz e a boca escolhidos (null = o que a pele já tem)
static func _pele(tex: Texture2D, nariz, boca) -> Texture2D:
	if tex == null:
		return null
	var chave := "%d|%s|%s" % [tex.get_instance_id(), nariz, boca]
	if _peles.has(chave):
		return _peles[chave]
	var img: Image = preload("res://imagem_cpu.gd").ler(tex)
	if img == null:
		return null
	img.clear_mipmaps()
	img.convert(Image.FORMAT_RGBA8)
	var s := img.get_width() / 1024.0
	for par in [[nariz, "nariz", NARIZ], [boca, "boca", BOCA]]:
		if par[0] == null:
			continue
		var r: Rect2i = par[2]
		var ret := Rect2i(Vector2i((Vector2(r.position) * s).round()), Vector2i((Vector2(r.size) * s).round()))
		_apagar(img, ret)
		var adesivo := _carregar(par[1], int(par[0]))
		if adesivo == null:
			continue
		var ai: Image = preload("res://imagem_cpu.gd").ler(adesivo)
		if ai == null:
			continue
		ai.clear_mipmaps()
		ai.convert(Image.FORMAT_RGBA8)
		if ai.get_size() != ret.size:
			ai.resize(ret.size.x, ret.size.y, Image.INTERPOLATE_BILINEAR)
		img.blend_rect(ai, Rect2i(Vector2i.ZERO, ai.get_size()), ret.position)
	var cpu := img.duplicate()
	img.generate_mipmaps()
	var nova := ImageTexture.create_from_image(img)
	nova.set_meta("imagem_cpu", cpu) # imagem_cpu.gd lê daqui (sem pedir para a placa: Mali-G72)
	_peles[chave] = nova
	return nova

# preenche o retângulo com a pele das quatro bordas dele (superfície de Coons): o traço que estava ali some e a cor
# continua a da pele em volta, sem emenda
static func _apagar(img: Image, r: Rect2i) -> void:
	var x0 := r.position.x
	var y0 := r.position.y
	var x1 := r.end.x - 1
	var y1 := r.end.y - 1
	var w := maxi(x1 - x0, 1)
	var h := maxi(y1 - y0, 1)
	var cima := []
	var baixo := []
	for x in range(x0, x1 + 1):
		cima.append(img.get_pixel(x, y0 - 1))
		baixo.append(img.get_pixel(x, y1 + 1))
	var esq := []
	var dir := []
	for y in range(y0, y1 + 1):
		esq.append(img.get_pixel(x0 - 1, y))
		dir.append(img.get_pixel(x1 + 1, y))
	var c00: Color = cima[0]
	var c10: Color = cima[w]
	var c01: Color = baixo[0]
	var c11: Color = baixo[w]
	for j in range(1, h):
		var v := float(j) / h
		for i in range(1, w):
			var u := float(i) / w
			var c: Color = (cima[i] as Color) * (1.0 - v) + (baixo[i] as Color) * v + (esq[j] as Color) * (1.0 - u) + (dir[j] as Color) * u \
				- (c00 * (1.0 - u) * (1.0 - v) + c10 * u * (1.0 - v) + c01 * (1.0 - u) * v + c11 * u * v)
			img.set_pixel(x0 + i, y0 + j, c)
