extends Node3D
# Peças de construção das Terras Livres (André 2026-12-16: "construir casa, pontes, tudo que for possível, tipo blocos
# mas que conectados não deem aspecto de jogo cuboide"). Cada peça é montada aqui em código (bisel nas quinas, tábuas
# separadas, postes nas pontas das paredes, palha com beiral) e se encaixa pelos pontos de encaixe:
#   borda (beira de piso), base (pé de parede), topo (alto de parede), canto (quina/pilar), cume (alto do telhado).
# O fantasma procura o ponto de encaixe mais perto da mira nas peças vizinhas e vira junto (em passos de 90 graus a
# partir da peça vizinha). Peças vizinhas se sobrepõem um pouco (poste com poste, beiral com beiral), então a casa
# fica com cara de casa inteira e não de caixas empilhadas. Sem encaixe, a peça vai solta onde a mira aponta (giro de 15).

const G := 2.0 # lado do piso e largura da parede
const H := 2.6 # altura da parede
const ALCANCE_ENCAIXE := 1.6 # m: até onde a mira puxa a peça para um encaixe

# nome, aba, dica
const TIPOS := {
	"piso": ["Piso de madeira", "casa"],
	"fundacao": ["Fundação de pedra", "casa"],
	"parede_madeira": ["Parede de madeira", "casa"],
	"parede_enxaimel": ["Parede enxaimel", "casa"],
	"parede_pedra": ["Parede de pedra", "casa"],
	"porta": ["Parede com porta", "casa"],
	"janela": ["Parede com janela", "casa"],
	"parede_vidro": ["Parede de vidro", "casa"],
	"telhado": ["Telhado de palha", "casa"],
	"empena": ["Empena (triângulo)", "casa"],
	"escada": ["Escada", "casa"],
	"pilar": ["Pilar", "casa"],
	"escada_mao": ["Escada de mão", "casa"],
	"viga": ["Viga", "casa"],
	"ponte": ["Ponte de tábuas", "ponte"],
	"arco_ponte": ["Arco de ponte (pedra)", "ponte"],
	"arco": ["Arco de pedra", "ponte"],
	"mureta": ["Mureta de pedra", "ponte"],
	"cerca": ["Corrimão de madeira", "ponte"],
	"porteira": ["Porteira de madeira", "ponte"],
	"rampa": ["Rampa de tábuas", "ponte"],
	"tocha": ["Tocha", "ponte"],
}
# quem aceita quem: chave = ponto da peça que já está no chão; lista = pontos da peça nova que podem grudar nele
const COMPATIVEL := {
	"borda": ["borda", "base"], # beira de piso: outro piso ao lado, ou o pé de uma parede/escada em cima
	"base": ["borda"], # pé de parede: piso encostado no chão
	"topo": ["base", "borda"], # alto de parede: outra parede, telhado, ou o piso do andar de cima
	"canto": ["canto"],
	"cume": ["cume"],
}

var mats := {}
var malhas := {} # tipo -> ArrayMesh
var formas := {} # tipo -> Shape3D
var pecas: Array = [] # [{tipo, no, corpo, giro, aberta}]

func _init() -> void:
	name = "Pecas"

func preparar() -> void:
	mats.madeira = _mat("medieval_wood", 0.85)
	mats.escura = _mat("medieval_wood", 0.55, Color(0.62, 0.5, 0.42))
	mats.tabua = _mat("weathered_brown_planks", 0.85)
	mats.reboco = _mat("worn_mossy_plasterwall", 0.9, Color(1.05, 1.02, 0.95))
	mats.pedra = _mat("stacked_stone_wall", 0.9)
	mats.palha = _mat("thatch_roof_angled", 0.95)
	mats.portao = _mat("wooden_gate", 0.85)
	mats.veneziana = _mat("wood_shutter", 0.85)
	var fogo := StandardMaterial3D.new()
	fogo.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	fogo.albedo_color = Color(1.0, 0.62, 0.2)
	fogo.emission_enabled = true
	fogo.emission = Color(1.0, 0.5, 0.15)
	mats.fogo = fogo
	# vidro da fornalha (areia derretida, como no Minecraft): transparente, um pouco azulado e com brilho
	var vd := StandardMaterial3D.new()
	vd.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	vd.albedo_color = Color(0.78, 0.9, 1.0, 0.26)
	vd.roughness = 0.05
	vd.metallic = 0.15
	vd.cull_mode = BaseMaterial3D.CULL_DISABLED
	mats.vidro = vd

func _mat(tex: String, rug: float, cor := Color.WHITE) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = load("res://mundo_livre/tex/%s.jpg" % tex)
	m.albedo_color = cor
	m.roughness = rug
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return m

func nome(tipo: String) -> String:
	return TIPOS[tipo][0] if TIPOS.has(tipo) else tipo

func tipos_da_aba(aba: String) -> Array:
	var l := []
	for t in TIPOS:
		if TIPOS[t][1] == aba:
			l.append(t)
	return l

# ---------------------------------------------------------------- geometria

# junta as partes por material: {material: SurfaceTool}
func _st(sts: Dictionary, mat: String) -> SurfaceTool:
	if not sts.has(mat):
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		sts[mat] = st
	return sts[mat]

func _fechar(sts: Dictionary) -> ArrayMesh:
	var m := ArrayMesh.new()
	for mat in sts:
		var st: SurfaceTool = sts[mat]
		st.generate_tangents()
		st.commit(m)
		m.surface_set_material(m.get_surface_count() - 1, mats[mat])
	return m

# triângulo com a frente para "fora" (normal reta) e a textura pelo lado que mais aparece (1 textura = esc metros)
static func _tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, fora: Vector3, esc := 2.0, ua := Vector3.ZERO, ub := Vector3.ZERO, uc := Vector3.ZERO, gira_uv := false) -> void:
	var n := (c - a).cross(b - a)
	if n.length_squared() < 1e-12:
		return
	if n.dot(fora) < 0.0:
		var t := b
		b = c
		c = t
		var tu := ub
		ub = uc
		uc = tu
	n = n.normalized()
	var an := n.abs()
	for par in [[a, ua], [b, ub], [c, uc]]:
		var q: Vector3 = par[1]
		var uv: Vector2
		if an.y >= an.x and an.y >= an.z:
			uv = Vector2(q.x, q.z)
		elif an.x >= an.z:
			uv = Vector2(q.z, -q.y)
		else:
			uv = Vector2(q.x, -q.y)
		if gira_uv:
			uv = Vector2(uv.y, uv.x)
		st.set_normal(n)
		st.set_uv(uv / esc)
		st.add_vertex(par[0])

# caixa com quinas chanfradas (bisel), girada por "giro" e posta em "centro"
func _caixa(sts: Dictionary, mat: String, centro: Vector3, tam: Vector3, bisel := 0.03, giro := Basis.IDENTITY, esc := 2.0, gira_uv := false) -> void:
	var st := _st(sts, mat)
	var h := tam * 0.5
	var b := minf(bisel, minf(h.x, minf(h.y, h.z)) * 0.45)
	var hi := h - Vector3(b, b, b)
	var pts := func(v: Vector3) -> Vector3: return giro * v + centro
	var uvp := func(v: Vector3) -> Vector3: return v + centro # textura não gira com a peça pequena (tábuas variam)
	for eixo in 3:
		for s in [-1.0, 1.0]:
			var j := (eixo + 1) % 3
			var k := (eixo + 2) % 3
			var q := []
			for sj in [-1.0, 1.0]:
				for sk in [-1.0, 1.0]:
					var v := Vector3.ZERO
					v[eixo] = s * h[eixo]
					v[j] = sj * hi[j]
					v[k] = sk * hi[k]
					q.append(v)
			var fora := Vector3.ZERO
			fora[eixo] = s
			var fw: Vector3 = giro * fora
			_tri(st, pts.call(q[0]), pts.call(q[1]), pts.call(q[3]), fw, esc, uvp.call(q[0]), uvp.call(q[1]), uvp.call(q[3]), gira_uv)
			_tri(st, pts.call(q[0]), pts.call(q[3]), pts.call(q[2]), fw, esc, uvp.call(q[0]), uvp.call(q[3]), uvp.call(q[2]), gira_uv)
	if b <= 0.0005:
		return
	# chanfros das 12 arestas
	for i in 3:
		for j in range(i + 1, 3):
			var k := 3 - i - j
			for si in [-1.0, 1.0]:
				for sj in [-1.0, 1.0]:
					var a1 := Vector3.ZERO
					a1[i] = si * h[i]
					a1[j] = sj * hi[j]
					var a2 := Vector3.ZERO
					a2[i] = si * hi[i]
					a2[j] = sj * h[j]
					var p1 := a1
					p1[k] = -hi[k]
					var p2 := a1
					p2[k] = hi[k]
					var p3 := a2
					p3[k] = hi[k]
					var p4 := a2
					p4[k] = -hi[k]
					var fora := Vector3.ZERO
					fora[i] = si
					fora[j] = sj
					var fw: Vector3 = giro * fora
					_tri(st, pts.call(p1), pts.call(p2), pts.call(p3), fw, esc, uvp.call(p1), uvp.call(p2), uvp.call(p3), gira_uv)
					_tri(st, pts.call(p1), pts.call(p3), pts.call(p4), fw, esc, uvp.call(p1), uvp.call(p3), uvp.call(p4), gira_uv)
	# triângulos dos 8 cantos
	for sx in [-1.0, 1.0]:
		for sy in [-1.0, 1.0]:
			for sz in [-1.0, 1.0]:
				var c1 := Vector3(sx * h.x, sy * hi.y, sz * hi.z)
				var c2 := Vector3(sx * hi.x, sy * h.y, sz * hi.z)
				var c3 := Vector3(sx * hi.x, sy * hi.y, sz * h.z)
				_tri(st, pts.call(c1), pts.call(c2), pts.call(c3), giro * Vector3(sx, sy, sz), esc, uvp.call(c1), uvp.call(c2), uvp.call(c3), gira_uv)

# prisma: polígono convexo no plano XY (pontos em ordem) estendido em Z de -prof/2 a prof/2
func _prisma(sts: Dictionary, mat: String, pontos: Array, prof: float, centro := Vector3.ZERO, giro := Basis.IDENTITY, esc := 2.0) -> void:
	var st := _st(sts, mat)
	var z0 := -prof * 0.5
	var z1 := prof * 0.5
	var n := pontos.size()
	var meio := Vector3.ZERO
	for p in pontos:
		meio += Vector3(p.x, p.y, 0)
	meio /= n
	for i in range(1, n - 1):
		for zz in [z0, z1]:
			var a := Vector3(pontos[0].x, pontos[0].y, zz)
			var b := Vector3(pontos[i].x, pontos[i].y, zz)
			var c := Vector3(pontos[i + 1].x, pontos[i + 1].y, zz)
			_tri(st, giro * a + centro, giro * b + centro, giro * c + centro, giro * Vector3(0, 0, signf(zz)), esc, a, b, c)
	for i in n:
		var p: Vector2 = pontos[i]
		var q: Vector2 = pontos[(i + 1) % n]
		var a := Vector3(p.x, p.y, z0)
		var b := Vector3(q.x, q.y, z0)
		var c := Vector3(q.x, q.y, z1)
		var d := Vector3(p.x, p.y, z1)
		var meio_l := (a + c) * 0.5
		var fora := Vector3(meio_l.x - meio.x, meio_l.y - meio.y, 0.0)
		_tri(st, giro * a + centro, giro * b + centro, giro * c + centro, giro * fora, esc, a, b, c)
		_tri(st, giro * a + centro, giro * c + centro, giro * d + centro, giro * fora, esc, a, c, d)

# parede de pedra/reboco com vão em arco: painel de largura w, altura h, espessura e, arco de raio r com o centro em y = ya
func _parede_arco(sts: Dictionary, mat: String, w: float, h: float, e: float, r: float, ya: float, centro := Vector3.ZERO, segs := 12) -> void:
	# lados do vão (do chão até o começo do arco)
	_caixa(sts, mat, centro + Vector3(-(w * 0.5 + r) * 0.5, ya * 0.5, 0), Vector3(w * 0.5 - r, ya, e), 0.04)
	_caixa(sts, mat, centro + Vector3((w * 0.5 + r) * 0.5, ya * 0.5, 0), Vector3(w * 0.5 - r, ya, e), 0.04)
	# em volta do arco: cada fatia é um quadrilátero entre o arco e a borda de cima/lado
	var st := _st(sts, mat)
	for i in segs:
		var a0 := PI * float(i) / segs
		var a1 := PI * float(i + 1) / segs
		var p0 := Vector2(cos(a0) * r, ya + sin(a0) * r)
		var p1 := Vector2(cos(a1) * r, ya + sin(a1) * r)
		var o0 := _borda_ret(Vector2(cos(a0), sin(a0)), w * 0.5, h - ya)
		var o1 := _borda_ret(Vector2(cos(a1), sin(a1)), w * 0.5, h - ya)
		o0.y += ya
		o1.y += ya
		var quad := [p0, o0, o1, p1]
		for zz in [-e * 0.5, e * 0.5]:
			var v := []
			for q in quad:
				v.append(Vector3(q.x, q.y, zz) + centro)
			_tri(st, v[0], v[1], v[2], Vector3(0, 0, signf(zz)), 2.0, v[0] - centro, v[1] - centro, v[2] - centro)
			_tri(st, v[0], v[2], v[3], Vector3(0, 0, signf(zz)), 2.0, v[0] - centro, v[2] - centro, v[3] - centro)
		# lado de dentro do arco (intradorso)
		var i0 := Vector3(p0.x, p0.y, -e * 0.5) + centro
		var i1 := Vector3(p1.x, p1.y, -e * 0.5) + centro
		var i2 := Vector3(p1.x, p1.y, e * 0.5) + centro
		var i3 := Vector3(p0.x, p0.y, e * 0.5) + centro
		var dentro := -Vector3(cos((a0 + a1) * 0.5), sin((a0 + a1) * 0.5), 0)
		_tri(st, i0, i1, i2, dentro, 1.0, i0 - centro, i1 - centro, i2 - centro)
		_tri(st, i0, i2, i3, dentro, 1.0, i0 - centro, i2 - centro, i3 - centro)
	# tampa de cima e laterais de fora
	_caixa(sts, mat, centro + Vector3(0, h - 0.06, 0), Vector3(w + 0.06, 0.12, e + 0.06), 0.03)

# onde o raio do centro do arco (direção d) sai do retângulo [-hw, hw] x [0, alto]
static func _borda_ret(d: Vector2, hw: float, alto: float) -> Vector2:
	var t := 1e9
	if absf(d.x) > 1e-5:
		t = minf(t, hw / absf(d.x))
	if d.y > 1e-5:
		t = minf(t, alto / d.y)
	return d * t

# ---------------------------------------------------------------- as peças

func malha(tipo: String) -> ArrayMesh:
	if malhas.has(tipo):
		return malhas[tipo]
	var sts := {}
	match tipo:
		"piso":
			for i in 5: # 5 tábuas de 0,4 m, com fresta e altura um pouco diferente (não fica liso de caixa)
				var x := -0.8 + i * 0.4
				_caixa(sts, "tabua", Vector3(x, 0.13 + (0.006 if i % 2 else 0.0), 0), Vector3(0.38, 0.06, G + 0.04), 0.015, Basis.IDENTITY, 2.0, true)
			for z in [-0.75, 0.0, 0.75]: # barrotes por baixo
				_caixa(sts, "escura", Vector3(0, 0.05, z), Vector3(G + 0.02, 0.1, 0.14), 0.02)
		"fundacao":
			_caixa(sts, "pedra", Vector3(0, -0.6, 0), Vector3(G + 0.04, 1.2, G + 0.04), 0.06, Basis.IDENTITY, 1.6)
			_caixa(sts, "pedra", Vector3(0, -1.05, 0), Vector3(G + 0.3, 0.3, G + 0.3), 0.08, Basis.IDENTITY, 1.6) # pé mais largo
		"parede_madeira":
			_postes(sts)
			for i in 9: # tábuas deitadas, cada uma um pouco por cima da de baixo (lapeada)
				var y := 0.18 + i * 0.27
				_caixa(sts, "tabua", Vector3(0, y + 0.13, (i % 2) * 0.012), Vector3(G - 0.1, 0.29, 0.08), 0.02)
		"parede_enxaimel":
			_enxaimel(sts, false, false)
		"parede_pedra":
			_caixa(sts, "pedra", Vector3(0, H * 0.5, 0), Vector3(G + 0.04, H, 0.36), 0.05, Basis.IDENTITY, 1.6)
			_caixa(sts, "escura", Vector3(0, H - 0.08, 0), Vector3(G + 0.06, 0.16, 0.4), 0.03)
		"porta":
			_enxaimel(sts, true, false)
		"janela":
			_enxaimel(sts, false, true)
		"parede_vidro":
			_postes(sts)
			_caixa(sts, "vidro", Vector3(0, H * 0.5, 0), Vector3(G - 0.2, H - 0.3, 0.04), 0.005)
			_caixa(sts, "escura", Vector3(0, H * 0.5, 0), Vector3(0.08, H - 0.3, 0.1), 0.02)
			_caixa(sts, "escura", Vector3(0, H * 0.5, 0), Vector3(G - 0.2, 0.08, 0.1), 0.02)
		"telhado":
			# cai 45° para +z: alto (cume) em z = -1 com y = 1,6; baixo em z = +1 com y = 0,2 (por cima da parede)
			var ang := atan2(1.4, G)
			var giro := Basis(Vector3.RIGHT, ang)
			var comp := sqrt(G * G + 1.4 * 1.4)
			_caixa(sts, "palha", Vector3(0, 0.95, 0.05), Vector3(G + 0.12, 0.28, comp + 0.5), 0.1, giro, 2.0)
			_caixa(sts, "escura", Vector3(0, 0.84, 0.0), Vector3(G + 0.02, 0.1, comp + 0.3), 0.02, giro) # caibro por baixo
		"empena":
			# triângulo de 4 m de base e 1,5 m de altura (fecha a ponta do telhado de dois pedaços)
			_prisma(sts, "reboco", [Vector2(-2.0, 0), Vector2(2.0, 0), Vector2(0, 1.45)], 0.16)
			_caixa(sts, "escura", Vector3(0, 0.06, 0), Vector3(4.0, 0.12, 0.2), 0.02)
			_caixa(sts, "escura", Vector3(0, 0.75, 0), Vector3(0.14, 1.4, 0.2), 0.02)
		"escada":
			# sobe 2,6 m em 2,6 m (frente em z = +1,3, alto em z = -1,3)
			var degraus := 10
			for i in degraus:
				var y := (i + 1) * H / degraus
				var z := 1.3 - (i + 0.5) * 2.6 / degraus
				_caixa(sts, "tabua", Vector3(0, y - 0.04, z), Vector3(G - 0.3, 0.08, 2.6 / degraus + 0.06), 0.015, Basis.IDENTITY, 2.0, true)
			var ang2 := atan2(H, 2.6)
			var lado := sqrt(H * H + 2.6 * 2.6)
			for x in [-0.88, 0.88]:
				_caixa(sts, "escura", Vector3(x, H * 0.5 - 0.1, 0), Vector3(0.12, 0.3, lado), 0.03, Basis(Vector3.RIGHT, ang2))
		"escada_mao":
			# escada de mão do Minecraft: dois paus e degraus; encoste num paredão ou numa parede e suba
			for x in [-0.32, 0.32]:
				_caixa(sts, "escura", Vector3(x, H * 0.5, 0), Vector3(0.08, H, 0.08), 0.02)
			for i in 8:
				_caixa(sts, "tabua", Vector3(0, 0.2 + i * 0.32, 0), Vector3(0.62, 0.06, 0.07), 0.01)
		"pilar":
			_caixa(sts, "escura", Vector3(0, H * 0.5, 0), Vector3(0.26, H, 0.26), 0.05)
			_caixa(sts, "pedra", Vector3(0, 0.12, 0), Vector3(0.42, 0.24, 0.42), 0.05, Basis.IDENTITY, 1.0)
		"viga":
			_caixa(sts, "escura", Vector3(0, -0.12, 0), Vector3(G + 0.2, 0.24, 0.22), 0.04)
		"ponte":
			# deque de 2 m de largura e 4 m de comprimento (em z), tábuas atravessadas e corda nos lados
			for i in 18:
				var z2 := -1.9 + i * (3.8 / 17.0)
				_caixa(sts, "tabua", Vector3(0, 0.12 + (0.01 if i % 3 == 0 else 0.0), z2), Vector3(G + 0.1 + (0.06 if i % 2 else 0.0), 0.06, 0.2), 0.015)
			for x in [-0.8, 0.8]:
				_caixa(sts, "escura", Vector3(x, 0.04, 0), Vector3(0.16, 0.12, 4.0), 0.03)
			for x in [-1.02, 1.02]:
				for z3 in [-1.9, 0.0, 1.9]:
					_caixa(sts, "madeira", Vector3(x, 0.55, z3), Vector3(0.12, 1.0, 0.12), 0.03)
				_caixa(sts, "madeira", Vector3(x, 0.98, 0), Vector3(0.08, 0.08, 4.0), 0.03)
		"arco_ponte":
			# ponte de pedra de 6 m (em z) com arco por baixo; o alto do deque fica em y = 0
			var giro2 := Basis(Vector3.UP, PI * 0.5)
			_parede_arco_ponte(sts, giro2)
		"arco":
			_parede_arco(sts, "pedra", G * 2.0, H + 0.6, 0.5, 0.95, 1.9, Vector3.ZERO, 12)
		"mureta":
			_caixa(sts, "pedra", Vector3(0, 0.45, 0), Vector3(G + 0.04, 0.9, 0.34), 0.06, Basis.IDENTITY, 1.6)
			_caixa(sts, "pedra", Vector3(0, 0.95, 0), Vector3(G + 0.06, 0.12, 0.42), 0.04, Basis.IDENTITY, 1.0)
		"cerca":
			for x in [-0.95, 0.95]:
				_caixa(sts, "madeira", Vector3(x, 0.55, 0), Vector3(0.12, 1.1, 0.12), 0.03)
			_caixa(sts, "madeira", Vector3(0, 1.02, 0), Vector3(G + 0.04, 0.1, 0.1), 0.03)
			_caixa(sts, "madeira", Vector3(0, 0.55, 0), Vector3(G - 0.1, 0.08, 0.07), 0.02)
		"porteira": # só os dois mourões; a folha que abre é montada em colocar()
			for x in [-0.95, 0.95]:
				_caixa(sts, "madeira", Vector3(x, 0.6, 0), Vector3(0.16, 1.2, 0.16), 0.03)
				_caixa(sts, "escura", Vector3(x, 1.22, 0), Vector3(0.2, 0.06, 0.2), 0.02)
		"rampa":
			var ang3 := atan2(1.3, 2.6)
			var lado3 := sqrt(1.3 * 1.3 + 2.6 * 2.6)
			for i in 12:
				var t := (i + 0.5) / 12.0
				_caixa(sts, "tabua", Vector3(0, t * 1.3 + 0.04, 1.3 - t * 2.6), Vector3(G, 0.06, lado3 / 12.0 + 0.01), 0.01, Basis(Vector3.RIGHT, ang3))
			for x in [-0.9, 0.9]:
				_caixa(sts, "escura", Vector3(x, 0.6, 0), Vector3(0.12, 0.2, lado3), 0.03, Basis(Vector3.RIGHT, ang3))
		"tocha":
			_caixa(sts, "escura", Vector3(0, 0.75, 0), Vector3(0.1, 1.5, 0.1), 0.03)
			_caixa(sts, "escura", Vector3(0, 1.5, 0), Vector3(0.2, 0.12, 0.2), 0.03)
			_prisma(sts, "fogo", [Vector2(-0.09, 0), Vector2(0.09, 0), Vector2(0.05, 0.22), Vector2(0, 0.34), Vector2(-0.05, 0.22)], 0.12, Vector3(0, 1.56, 0))
			_prisma(sts, "fogo", [Vector2(-0.09, 0), Vector2(0.09, 0), Vector2(0.05, 0.22), Vector2(0, 0.34), Vector2(-0.05, 0.22)], 0.12, Vector3(0, 1.56, 0), Basis(Vector3.UP, PI * 0.5))
	var m := _fechar(sts)
	malhas[tipo] = m
	return m

# poste grosso nas duas pontas da parede: o poste da parede vizinha cai no mesmo lugar e a quina fica inteira
func _postes(sts: Dictionary) -> void:
	for x in [-G * 0.5, G * 0.5]:
		_caixa(sts, "escura", Vector3(x, H * 0.5, 0), Vector3(0.2, H, 0.2), 0.04)
	_caixa(sts, "escura", Vector3(0, 0.08, 0), Vector3(G, 0.16, 0.18), 0.03) # baldrame
	_caixa(sts, "escura", Vector3(0, H - 0.07, 0), Vector3(G, 0.14, 0.18), 0.03) # frechal

func _enxaimel(sts: Dictionary, porta: bool, janela: bool) -> void:
	_postes(sts)
	var e := 0.1
	if porta:
		# vão de 1 m x 2,1 m no meio; folha da porta vai à parte (abre e fecha)
		for x in [-0.55, 0.55]:
			_caixa(sts, "escura", Vector3(x, 1.08, 0), Vector3(0.12, 2.16, 0.17), 0.03)
		_caixa(sts, "escura", Vector3(0, 2.16, 0), Vector3(1.22, 0.12, 0.17), 0.03)
		for x in [-0.8, 0.8]:
			_caixa(sts, "reboco", Vector3(x, H * 0.5, 0), Vector3(0.4, H - 0.3, e), 0.01)
		_caixa(sts, "reboco", Vector3(0, 2.36, 0), Vector3(1.0, 0.3, e), 0.01)
		return
	if janela:
		# vão de 0,9 x 0,9 m e venezianas abertas para fora
		for x in [-0.5, 0.5]:
			_caixa(sts, "escura", Vector3(x, 1.45, 0), Vector3(0.1, 1.1, 0.17), 0.03)
		for y in [0.95, 1.95]:
			_caixa(sts, "escura", Vector3(0, y, 0), Vector3(1.1, 0.1, 0.2), 0.03)
		for x in [-0.75, 0.75]:
			_caixa(sts, "reboco", Vector3(x, H * 0.5, 0), Vector3(0.5, H - 0.3, e), 0.01)
		_caixa(sts, "reboco", Vector3(0, 0.55, 0), Vector3(1.0, 0.8, e), 0.01)
		_caixa(sts, "reboco", Vector3(0, 2.25, 0), Vector3(1.0, 0.5, e), 0.01)
		for s in [-1.0, 1.0]:
			_caixa(sts, "veneziana", Vector3(s * 0.78, 1.45, 0.2), Vector3(0.48, 0.92, 0.04), 0.01, Basis(Vector3.UP, s * 0.5))
		return
	_caixa(sts, "reboco", Vector3(0, H * 0.5, 0), Vector3(G - 0.1, H - 0.3, e), 0.01)
	# mão-francesa na diagonal (a cara do enxaimel)
	var ang := atan2(H - 0.3, G - 0.2)
	var comp := sqrt(pow(H - 0.3, 2) + pow(G - 0.2, 2))
	_caixa(sts, "escura", Vector3(0, H * 0.5, 0.0), Vector3(comp, 0.13, 0.15), 0.03, Basis(Vector3.BACK, ang))
	_caixa(sts, "escura", Vector3(0, H * 0.5, 0.0), Vector3(0.12, H - 0.25, 0.155), 0.03)

func _parede_arco_ponte(sts: Dictionary, giro: Basis) -> void:
	# a ponte é um arco de pedra de 6 m de vão em x (girado para z), 2,4 m de largura, deque em y = 0
	var w := 6.0
	var alto := 3.2
	var st_giro := giro
	var tmp := {}
	_parede_arco(tmp, "pedra", w, alto, 2.4, 2.0, 0.6, Vector3(0, -alto, 0), 14)
	# gira as partes montadas (o arco foi feito de frente) e junta
	for mat in tmp:
		var arr: Array = (tmp[mat] as SurfaceTool).commit_to_arrays()
		var st := _st(sts, mat)
		var vs: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var ns: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
		var uvs: PackedVector2Array = arr[Mesh.ARRAY_TEX_UV]
		for i in vs.size():
			st.set_normal(st_giro * ns[i])
			st.set_uv(uvs[i])
			st.add_vertex(st_giro * vs[i])
	# muretas dos lados
	for x in [-1.12, 1.12]:
		_caixa(sts, "pedra", Vector3(x, 0.35, 0), Vector3(0.24, 0.7, w + 0.06), 0.05, Basis.IDENTITY, 1.2)

# folha da porta (gira na dobradiça em x = -0,5)
func malha_folha() -> ArrayMesh:
	if malhas.has("_folha"):
		return malhas["_folha"]
	var sts := {}
	_caixa(sts, "portao", Vector3(0.5, 1.03, 0), Vector3(0.98, 2.06, 0.07), 0.015, Basis.IDENTITY, 2.0)
	_caixa(sts, "escura", Vector3(0.5, 0.5, 0.045), Vector3(0.9, 0.08, 0.03), 0.01)
	_caixa(sts, "escura", Vector3(0.5, 1.6, 0.045), Vector3(0.9, 0.08, 0.03), 0.01)
	var m := _fechar(sts)
	malhas["_folha"] = m
	return m

# folha da porteira (dobradiça em x = 0): duas tábuas, montantes e a diagonal
func malha_folha_porteira() -> ArrayMesh:
	if malhas.has("_folha_porteira"):
		return malhas["_folha_porteira"]
	var sts := {}
	var w := 1.74
	for y in [0.32, 0.92]:
		_caixa(sts, "madeira", Vector3(w * 0.5, y, 0), Vector3(w, 0.12, 0.07), 0.02)
	for x in [0.05, w - 0.05]:
		_caixa(sts, "madeira", Vector3(x, 0.62, 0), Vector3(0.1, 0.84, 0.07), 0.02)
	var ang := atan2(0.6, w - 0.1)
	_caixa(sts, "madeira", Vector3(w * 0.5, 0.62, 0.0), Vector3(sqrt(0.36 + (w - 0.1) * (w - 0.1)), 0.09, 0.06), 0.02, Basis(Vector3.BACK, ang))
	var m := _fechar(sts)
	malhas["_folha_porteira"] = m
	return m

func forma(tipo: String) -> Shape3D:
	if not formas.has(tipo):
		formas[tipo] = malha(tipo).create_trimesh_shape()
	return formas[tipo]

# ---------------------------------------------------------------- encaixes (pontos locais)

func encaixes(tipo: String) -> Array:
	var l := []
	var g := G * 0.5
	match tipo:
		"piso":
			for s in [-1.0, 1.0]:
				l.append([Vector3(s * g, 0.16, 0), "borda", Vector3(0, 0, 1)])
				l.append([Vector3(0, 0.16, s * g), "borda", Vector3(1, 0, 0)])
			for sx in [-1.0, 1.0]:
				for sz in [-1.0, 1.0]:
					l.append([Vector3(sx * g, 0.16, sz * g), "canto", Vector3.ZERO])
		"fundacao":
			for s in [-1.0, 1.0]:
				l.append([Vector3(s * g, 0.0, 0), "borda", Vector3(0, 0, 1)])
				l.append([Vector3(0, 0.0, s * g), "borda", Vector3(1, 0, 0)])
			for sx in [-1.0, 1.0]:
				for sz in [-1.0, 1.0]:
					l.append([Vector3(sx * g, 0.0, sz * g), "canto", Vector3.ZERO])
		"parede_madeira", "parede_enxaimel", "parede_pedra", "parede_vidro", "porta", "janela", "mureta", "cerca", "porteira", "arco":
			var w := g * (2.0 if tipo == "arco" else 1.0)
			var alto := H
			if tipo == "mureta" or tipo == "cerca" or tipo == "porteira":
				alto = 1.0
			elif tipo == "arco":
				alto = H + 0.6
			l.append([Vector3(0, 0, 0), "base", Vector3(1, 0, 0)])
			l.append([Vector3(0, alto, 0), "topo", Vector3(1, 0, 0)])
			for s in [-1.0, 1.0]:
				l.append([Vector3(s * w, 0, 0), "canto", Vector3.ZERO])
				l.append([Vector3(s * w, alto, 0), "canto", Vector3.ZERO])
		"telhado":
			l.append([Vector3(0, 0.2, G * 0.5), "base", Vector3(1, 0, 0)])
			l.append([Vector3(0, 1.6, -G * 0.5), "cume", Vector3(1, 0, 0)])
			for s in [-1.0, 1.0]:
				l.append([Vector3(s * g, 0.2, g), "canto", Vector3.ZERO])
				l.append([Vector3(s * g, 1.6, -g), "canto", Vector3.ZERO])
		"empena":
			l.append([Vector3(0, 0, 0), "canto", Vector3.ZERO])
			for s in [-1.0, 1.0]:
				l.append([Vector3(s * 2.0, 0, 0), "canto", Vector3.ZERO])
		"escada":
			l.append([Vector3(0, 0, 1.3), "base", Vector3(1, 0, 0)])
			l.append([Vector3(0, H, -1.3), "borda", Vector3(1, 0, 0)])
		"rampa":
			l.append([Vector3(0, 0, 1.3), "base", Vector3(1, 0, 0)])
			l.append([Vector3(0, 1.3, -1.3), "borda", Vector3(1, 0, 0)])
		"pilar", "escada_mao":
			l.append([Vector3(0, 0, 0), "canto", Vector3.ZERO])
			l.append([Vector3(0, H, 0), "canto", Vector3.ZERO])
		"viga":
			for s in [-1.0, 1.0]:
				l.append([Vector3(s * g, 0, 0), "canto", Vector3.ZERO])
			l.append([Vector3(0, 0, 0), "topo", Vector3(1, 0, 0)])
		"ponte":
			for s in [-1.0, 1.0]:
				l.append([Vector3(0, 0.15, s * 2.0), "borda", Vector3(1, 0, 0)])
				l.append([Vector3(s * g, 0.15, 0), "borda", Vector3(0, 0, 1)])
		"arco_ponte":
			for s in [-1.0, 1.0]:
				l.append([Vector3(0, 0.0, s * 3.0), "borda", Vector3(1, 0, 0)])
		"tocha":
			l.append([Vector3(0, 0, 0), "canto", Vector3.ZERO])
	return l

# ---------------------------------------------------------------- pôr, tirar, achar

func colocar(tipo: String, pos: Vector3, giro: float, aberta := false) -> Dictionary:
	var no := Node3D.new()
	no.position = pos
	no.rotation.y = giro
	var mi := MeshInstance3D.new()
	mi.mesh = malha(tipo)
	no.add_child(mi)
	var corpo := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	cs.shape = forma(tipo)
	corpo.add_child(cs)
	no.add_child(corpo)
	add_child(no)
	var p := {"tipo": tipo, "no": no, "corpo": corpo, "giro": giro, "aberta": aberta}
	corpo.set_meta("peca", p)
	if tipo == "porta" or tipo == "porteira":
		var pt := tipo == "porteira"
		var dob := Node3D.new()
		dob.name = "Dobradica"
		dob.position = Vector3(-0.87, 0.0, 0) if pt else Vector3(-0.5, 0.02, 0)
		no.add_child(dob)
		var fm := MeshInstance3D.new()
		fm.mesh = malha_folha_porteira() if pt else malha_folha()
		dob.add_child(fm)
		var fc := StaticBody3D.new()
		var fs := CollisionShape3D.new()
		var bx := BoxShape3D.new()
		bx.size = Vector3(1.74, 0.9, 0.1) if pt else Vector3(0.98, 2.06, 0.08)
		fs.shape = bx
		fs.position = Vector3(0.87, 0.6, 0) if pt else Vector3(0.5, 1.03, 0)
		fc.add_child(fs)
		fc.set_meta("peca", p)
		dob.add_child(fc)
		p["dob"] = dob
		_porta(p, aberta, false)
	elif tipo == "cerca":
		# parede invisível só para os bichos (camada 4): o corrimão tem vão, e o cercado tem que segurar a criação
		var cb := StaticBody3D.new()
		cb.collision_layer = 4
		cb.collision_mask = 0
		var cs4 := CollisionShape3D.new()
		var b4 := BoxShape3D.new()
		b4.size = Vector3(G + 0.1, 1.1, 0.3)
		cs4.shape = b4
		cs4.position = Vector3(0, 0.55, 0)
		cb.add_child(cs4)
		no.add_child(cb)
	elif tipo == "tocha":
		var luz := OmniLight3D.new()
		luz.position = Vector3(0, 1.75, 0)
		luz.light_color = Color(1.0, 0.68, 0.35)
		luz.omni_range = 8.0
		luz.light_energy = 1.6
		luz.shadow_enabled = false
		no.add_child(luz)
	pecas.append(p)
	return p

func _porta(p: Dictionary, aberta: bool, animar := true) -> void:
	p.aberta = aberta
	var alvo := -1.6 if aberta else 0.0
	if animar:
		var tw: Tween = (p.dob as Node3D).create_tween()
		tw.tween_property(p.dob, "rotation:y", alvo, 0.35).set_trans(Tween.TRANS_SINE)
	else:
		p.dob.rotation.y = alvo

func alternar_porta(p: Dictionary) -> void:
	if p.tipo == "porta" or p.tipo == "porteira":
		_porta(p, not p.aberta)

func tirar(p: Dictionary) -> void:
	pecas.erase(p)
	(p.no as Node3D).queue_free()

func peca_de(colisor: Object):
	if colisor and colisor.has_meta("peca"):
		var p = colisor.get_meta("peca")
		if p in pecas:
			return p
	return null

# Onde o fantasma fica: devolve {pos, giro, encaixou}. mira = ponto que a mira tocou; giro = o que o jogador escolheu.
func encaixar(tipo: String, mira: Vector3, giro: float, usar_encaixe := true) -> Dictionary:
	var livre := {"pos": mira, "giro": giro, "encaixou": false}
	if not usar_encaixe:
		return livre
	var meus := encaixes(tipo)
	if meus.is_empty():
		return livre
	var melhor := {}
	var nota_melhor := 1e9
	for p in pecas:
		var no: Node3D = p.no
		if no.position.distance_to(mira) > 6.0:
			continue
		var t_giro: float = p.giro
		var t_base := Basis(Vector3.UP, t_giro)
		for te in encaixes(p.tipo):
			var tw: Vector3 = no.position + t_base * te[0]
			if tw.distance_to(mira) > ALCANCE_ENCAIXE:
				continue
			var tt: Vector3 = t_base * te[2]
			for k in 4:
				var g := t_giro + k * PI * 0.5
				var b := Basis(Vector3.UP, g)
				for me in meus:
					if not (me[1] in COMPATIVEL.get(te[1], [])):
						continue
					if me[2] != Vector3.ZERO and tt != Vector3.ZERO and absf((b * me[2]).dot(tt)) < 0.9:
						continue
					var pos: Vector3 = tw - b * me[0]
					if _repetida(tipo, pos, g):
						continue
					# o centro da peça nova deve ficar para o lado onde a mira está
					var centro := pos + b * _meio(tipo)
					var nota := centro.distance_to(mira) + tw.distance_to(mira) * 0.6 + _dif_giro(g, giro) * 0.25
					if nota < nota_melhor:
						nota_melhor = nota
						melhor = {"pos": pos, "giro": g, "encaixou": true}
	return melhor if not melhor.is_empty() else livre

func _meio(tipo: String) -> Vector3:
	match tipo:
		"piso":
			return Vector3(0, 0.1, 0)
		"fundacao":
			return Vector3(0, -0.5, 0)
		"telhado":
			return Vector3(0, 0.9, 0)
		"empena":
			return Vector3(0, 0.6, 0)
		"ponte", "arco_ponte", "viga":
			return Vector3.ZERO
		"pilar", "tocha":
			return Vector3(0, 1.2, 0)
	return Vector3(0, H * 0.5, 0)

static func _dif_giro(a: float, b: float) -> float:
	return absf(wrapf(a - b, -PI, PI))

func _repetida(tipo: String, pos: Vector3, giro: float) -> bool:
	for p in pecas:
		if p.tipo == tipo and (p.no as Node3D).position.distance_to(pos) < 0.15:
			var d := _dif_giro(p.giro, giro)
			if d < 0.1 or (absf(d - PI) < 0.1 and tipo in ["piso", "fundacao", "pilar", "tocha", "parede_madeira", "parede_enxaimel", "parede_pedra", "parede_vidro", "mureta", "cerca", "viga"]):
				return true
	return false

func repetida(tipo: String, pos: Vector3, giro: float) -> bool:
	return _repetida(tipo, pos, giro)

# ---------------------------------------------------------------- salvar

func salvar() -> Array:
	var l := []
	for p in pecas:
		var q: Vector3 = (p.no as Node3D).position
		l.append([p.tipo, q.x, q.y, q.z, p.giro, p.aberta])
	return l

func carregar(l: Array) -> void:
	for e in l:
		if e is Array and e.size() >= 5 and TIPOS.has(str(e[0])):
			colocar(str(e[0]), Vector3(float(e[1]), float(e[2]), float(e[3])), float(e[4]), bool(e[5]) if e.size() > 5 else false)

func limpar() -> void:
	for p in pecas:
		(p.no as Node3D).queue_free()
	pecas.clear()
