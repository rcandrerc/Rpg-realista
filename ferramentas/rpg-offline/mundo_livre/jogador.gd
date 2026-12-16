extends CharacterBody3D
# A Yukmei nas Terras Livres: o mesmo corpo do jogo (heroi.gd: VRoid, roupa, arma, aura e título), andando pela física
# do Godot. O chão daqui muda o tempo todo (cavar, erguer, peças), então não dá para usar a grade de alturas do mapa.gd.
# Anda, corre (joystick até o fim), pula e nada. No modo sobrevivência segura a ferramenta na mão (pá, picareta,
# machado: ferramentas3d.gd) ou a espada do jogo, apanha dos monstros e cai quando a vida acaba.

const Heroi = preload("res://heroi.gd")
const E = preload("res://estado.gd")
const Ferramentas = preload("res://mundo_livre/ferramentas3d.gd")

const ANDA := 3.0
const CORRE := 5.6
const VOA := 9.0
const PULO := 6.0
const GRAVIDADE := 16.0
const ACEL := 10.0

var heroi
var intencao := Vector2.ZERO # joystick já girado pela câmera (x, z), comprimento de 0 a 1
var voando := false
var subir := 0.0 # voando: +1 sobe, -1 desce
var agua := 12.0
var _pulo := false
var _ry := 0.0
var _ar := 0.0
var morta := false
var na_mao := ""
var _ferramenta: Node3D

func _init() -> void:
	name = "Jogador"
	floor_snap_length = 0.35
	floor_max_angle = deg_to_rad(52.0)
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.3
	cap.height = 1.6
	cs.shape = cap
	cs.position = Vector3(0, 0.8, 0)
	add_child(cs)

func montar_corpo() -> void:
	heroi = Heroi.new()
	add_child(heroi)
	if E.s.has("equip"):
		heroi.vestir(E.s.equip)
		heroi.por_titulo(E.titulo_nome())
		heroi.por_aura(E.aura_cor())

func pular() -> void:
	_pulo = true

func na_agua() -> bool:
	return global_position.y + 0.9 < agua

func _physics_process(dt: float) -> void:
	if morta:
		intencao = Vector2.ZERO
	var alvo := Vector3(intencao.x, 0, intencao.y)
	var forte := clampf(intencao.length(), 0.0, 1.0)
	var veloc := ANDA if forte < 0.85 else CORRE
	if voando:
		veloc = VOA
	var nadando := na_agua() and not voando
	if nadando:
		veloc = 2.4
	var vh := Vector3(velocity.x, 0, velocity.z)
	var quer := alvo.normalized() * veloc * minf(1.0, forte * 1.4) if forte > 0.05 else Vector3.ZERO
	vh = vh.move_toward(quer, ACEL * veloc * dt * (0.4 if not is_on_floor() and not voando and not nadando else 1.0))
	velocity.x = vh.x
	velocity.z = vh.z
	if voando:
		velocity.y = move_toward(velocity.y, subir * 6.0, 30.0 * dt)
		if _pulo:
			velocity.y = 6.0
	elif nadando:
		# boia: puxa para a superfície devagar; pular = nadar para cima
		velocity.y = move_toward(velocity.y, (agua - 1.05 - global_position.y) * 2.0, 8.0 * dt)
		if _pulo:
			velocity.y = 5.0
	else:
		velocity.y -= GRAVIDADE * dt
		if _pulo and (is_on_floor() or _ar < 0.15):
			velocity.y = PULO
			_ar = 1.0
	_pulo = false
	move_and_slide()
	if is_on_floor():
		_ar = 0.0
	else:
		_ar += dt
	if global_position.y < -10.0:
		global_position.y = 40.0
		velocity = Vector3.ZERO
	if vh.length() > 0.4:
		_ry = lerp_angle(_ry, atan2(vh.x, vh.z), minf(1.0, 12.0 * dt))
	if heroi and not morta:
		heroi.rotation.y = _ry
		var v := vh.length()
		heroi.mover(clampf(v / CORRE, 0.0, 1.0), false, v if (is_on_floor() or nadando or voando) else 0.0)

# o que vai na mão: "espada" (a arma do jogo), "pa", "picareta", "machado" ou "" (mão vazia: bloco ou peça)
func segurar(o_que: String) -> void:
	if o_que == na_mao or heroi == null:
		return
	na_mao = o_que
	if _ferramenta:
		_ferramenta.queue_free()
		_ferramenta = null
	heroi.mostrar_arma(o_que == "espada")
	if o_que in ["pa", "picareta", "machado"] and heroi.mao:
		_ferramenta = Ferramentas.criar(o_que)
		heroi.mao.add_child(_ferramenta)
		# como a espada do jogo (heroi.gd vestir): cabo na palma, cabeça para a frente do punho
		_ferramenta.position = Vector3(-0.02, 0.07, 0.02)
		_ferramenta.rotation_degrees = Vector3(0, 180, -90)

func golpe(nome: String, vel := 1.0) -> float:
	if heroi == null or morta:
		return 0.0
	return heroi.acao(nome, -1.0, vel)

func cair() -> void:
	morta = true
	intencao = Vector2.ZERO
	if heroi:
		heroi.morrer()

func levantar() -> void:
	morta = false
	if heroi:
		heroi.reviver()

# vira para onde vai bater ou cavar (a mira da câmera)
func olhar(dir: Vector3) -> void:
	dir.y = 0.0
	if dir.length() > 0.01:
		_ry = atan2(dir.x, dir.z)
		if heroi:
			heroi.rotation.y = _ry
