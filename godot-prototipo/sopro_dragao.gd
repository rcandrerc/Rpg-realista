extends Node3D
# Sopro de fogo saindo da boca do dragão (André 2026-12-14: "um jato de fogo que saísse da boca"). O servidor decide o
# golpe ('cone' do BOSSES_MUNDO, shared/simulacao.js lancarSkillBoss); aqui só o que se vê: o jato preso na boca (osso da
# cabeça do rig do Tripo), fogo + fumaça + luz tremendo, apontando para a frente do boss e um pouco para baixo.
# Uso (boss_mundo.gd): SoproDragao.soltar(corpo, dur) -> nada se o modelo não tiver o osso da cabeça do dragão do Tripo.
# Mesmo fogo da pracinha (ferramentas/teste-tripo/dragao_boss.gd), com o tamanho pela escala do corpo.

const OSSO_CABECA := ["tripo__Head_1", "tripo::Head_1", "tripo_Head_1", "mixamorigHead"] # mixamorigHead: dragão humanoide (2026-12-21)
const BOCA_MALHA := Vector3(0.0009, 0.372, 0.463) # ponta do focinho na malha em descanso (dragao_boss.glb)

var corpo: Node3D
var boca: Node3D
var fogo: CPUParticles3D
var fumaca: CPUParticles3D
var luz: OmniLight3D
var t := 0.0
var dur := 1.5
var k := 1.0 # tamanho do fogo (escala do corpo / escala da pracinha)

static func soltar(no: Node3D, duracao: float) -> Node3D:
	if no == null:
		return null
	var b = _boca_de(no)
	if b == null:
		return null
	var s = load("res://sopro_dragao.gd").new()
	s.corpo = no
	s.boca = b
	s.dur = duracao
	var pai: Node = no.get_tree().current_scene if no.get_tree().current_scene else no.get_tree().root
	pai.add_child(s)
	return s

# a boca fica presa no osso da cabeça (feita uma vez por modelo)
static func _boca_de(no: Node3D) -> Node3D:
	var achado = no.find_child("boca_dragao", true, false)
	if achado:
		return achado
	var sks := no.find_children("*", "Skeleton3D", true, false)
	if sks.is_empty():
		return null
	var sk: Skeleton3D = sks[0]
	var i := -1
	for n in OSSO_CABECA:
		i = sk.find_bone(n)
		if i >= 0:
			break
	if i < 0:
		return null
	var malhas := no.find_children("*", "MeshInstance3D", true, false)
	if malhas.is_empty():
		return null
	# a ponta do focinho: dos vértices presos na cabeça, o que vai mais para a frente do corpo (+Z), na pose de descanso
	# (vértice no esqueleto = descanso do osso * pose de ligação da pele * vértice). Uma vez por modelo.
	var mi: MeshInstance3D = malhas[0]
	var pele: Skin = mi.skin
	var arr := mi.mesh.surface_get_arrays(0)
	var vs: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var os_: PackedInt32Array = arr[Mesh.ARRAY_BONES]
	var ws: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
	var por: int = os_.size() / maxi(1, vs.size())
	if pele == null:
		return null
	# índices da pele que são a cabeça e o que vem depois dela (focinho, queixo)
	var cabeca := {}
	for b in pele.get_bind_count():
		var o := sk.find_bone(pele.get_bind_name(b)) if pele.get_bind_bone(b) < 0 else pele.get_bind_bone(b)
		var x := o
		while x >= 0 and x != i:
			x = sk.get_bone_parent(x)
		if x == i:
			cabeca[b] = sk.get_bone_global_rest(o) * pele.get_bind_pose(b)
	if cabeca.is_empty():
		return null
	var para_corpo := no.global_transform.affine_inverse() * sk.global_transform
	var p_sk := Vector3.ZERO
	var melhor := -INF
	for v in vs.size():
		var w := 0.0
		var forte := -1
		for c in por:
			var b: int = os_[v * por + c]
			if cabeca.has(b):
				w += ws[v * por + c]
				if forte < 0 or ws[v * por + c] > ws[v * por + forte]:
					forte = c
		if w < 0.5:
			continue
		var q: Vector3 = cabeca[os_[v * por + forte]] * vs[v]
		var z := (para_corpo * q).z
		if z > melhor:
			melhor = z
			p_sk = q
	if melhor == -INF:
		return null
	var anexo := BoneAttachment3D.new()
	anexo.bone_name = sk.get_bone_name(i)
	sk.add_child(anexo)
	var b := Node3D.new()
	b.name = "boca_dragao"
	b.position = sk.get_bone_global_rest(i).affine_inverse() * p_sk
	anexo.add_child(b)
	return b

func _ready() -> void:
	# na pracinha o dragão tinha ~3,7 m; aqui o modelo tem 2 m (bosses-modelos.js) vezes a escala do boss
	k = corpo.global_transform.basis.get_scale().x * 2.0 / 3.7
	k = clampf(k, 0.4, 3.0)
	var bolinha := GradientTexture2D.new()
	var gr := Gradient.new()
	gr.set_color(0, Color(1, 1, 1, 1))
	gr.set_color(1, Color(1, 1, 1, 0))
	bolinha.gradient = gr
	bolinha.fill = GradientTexture2D.FILL_RADIAL
	bolinha.fill_from = Vector2(0.5, 0.5)
	bolinha.fill_to = Vector2(0.5, 0.0)
	bolinha.width = 64
	bolinha.height = 64
	fogo = _particulas(bolinha)
	fogo.amount = 120
	fogo.lifetime = 0.62
	fogo.spread = 9.0
	fogo.initial_velocity_min = 15.0 * k
	fogo.initial_velocity_max = 19.0 * k
	fogo.damping_min = 6.0 * k
	fogo.damping_max = 9.0 * k
	fogo.gravity = Vector3(0, 2.5, 0)
	var cs := Curve.new()
	cs.add_point(Vector2(0, 0.25))
	cs.add_point(Vector2(0.5, 1.4))
	cs.add_point(Vector2(1, 2.2))
	fogo.scale_amount_curve = cs
	fogo.scale_amount_min = 0.9 * k
	fogo.scale_amount_max = 1.3 * k
	var cr := Gradient.new()
	cr.offsets = PackedFloat32Array([0.0, 0.18, 0.5, 0.8, 1.0])
	cr.colors = PackedColorArray([Color(1, 0.95, 0.6, 0.9), Color(1, 0.7, 0.15, 0.85), Color(1, 0.38, 0.06, 0.7), Color(0.75, 0.15, 0.03, 0.4), Color(0.15, 0.06, 0.03, 0)])
	fogo.color_ramp = cr
	add_child(fogo)
	fumaca = _particulas(bolinha)
	fumaca.amount = 20
	fumaca.lifetime = 1.4
	fumaca.spread = 14.0
	fumaca.initial_velocity_min = 7.0 * k
	fumaca.initial_velocity_max = 10.0 * k
	fumaca.damping_min = 4.0 * k
	fumaca.damping_max = 5.0 * k
	fumaca.gravity = Vector3(0, 2.0, 0)
	var cs2 := Curve.new()
	cs2.add_point(Vector2(0, 0.6))
	cs2.add_point(Vector2(1, 3.2))
	fumaca.scale_amount_curve = cs2
	fumaca.scale_amount_min = k
	fumaca.scale_amount_max = k
	var cr2 := Gradient.new()
	cr2.offsets = PackedFloat32Array([0.0, 0.3, 1.0])
	cr2.colors = PackedColorArray([Color(0.4, 0.33, 0.28, 0), Color(0.36, 0.3, 0.27, 0.28), Color(0.3, 0.27, 0.25, 0)])
	fumaca.color_ramp = cr2
	add_child(fumaca)
	luz = OmniLight3D.new()
	luz.light_color = Color(1, 0.55, 0.2)
	luz.omni_range = 12.0 * k
	luz.shadow_enabled = false
	add_child(luz)
	_seguir()
	fogo.emitting = true
	fumaca.emitting = true

func _particulas(tex: Texture2D) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	p.emitting = false
	p.local_coords = false
	p.direction = Vector3(0, 0, -1)
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	p.emission_sphere_radius = 0.25
	var q := QuadMesh.new()
	q.size = Vector2(1, 1)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.vertex_color_use_as_albedo = true
	m.albedo_texture = tex
	m.disable_receive_shadows = true
	q.material = m
	p.mesh = q
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return p

# o jato sai da boca para a frente do boss (frente = +Z do corpo, como o servidor: sin ry, cos ry), um pouco para baixo
func _seguir() -> void:
	var frente := (corpo.global_transform.basis.z.normalized() + Vector3(0, -0.12, 0)).normalized()
	global_transform = Transform3D(Basis.looking_at(frente, Vector3.UP), boca.global_position)

func _process(dt: float) -> void:
	t += dt
	if not is_instance_valid(corpo) or not is_instance_valid(boca) or not corpo.is_visible_in_tree():
		queue_free()
		return
	_seguir()
	if t < dur:
		luz.light_energy = (3.0 + sin(t * 37.0) * 0.8 + sin(t * 13.0) * 0.6)
	else:
		fogo.emitting = false
		fumaca.emitting = false
		luz.light_energy = move_toward(luz.light_energy, 0.0, dt * 10.0)
		if t > dur + 1.5:
			queue_free()
