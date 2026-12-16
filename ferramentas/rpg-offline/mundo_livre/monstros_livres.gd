extends Node3D
# Monstros das Terras Livres (André 2026-12-16: "estar em combate ainda, com uma pá ou picareta"): os bichos do primeiro
# mundo (monstro.gd, o mesmo corpo e as mesmas animações do jogo), no nível da Yukmei, andando pela ilha. Veem ela,
# correm atrás, avisam piscando e mordem. Ela bate com a espada (ou com a ferramenta, mais fraco). Morto, outro nasce
# depois de um tempo longe dela. A conta do dano é a do jogo (D.dano).

const Monstro = preload("res://monstro.gd")
const D = preload("res://dados.gd")
const E = preload("res://estado.gd")
const DL = preload("res://mundo_livre/dados_livres.gd")

const VE := 10.0 # m: vê a Yukmei
const DESISTE := 22.0
const AVISO := 0.55 # s entre o pisca e a mordida

var terreno
var jogador
var lista: Array = [] # Monstro
var _nascer_t := 2.0
var rng := RandomNumberGenerator.new()
var ferir: Callable # (dano, de_onde: Vector3)
var _ray_t := 0.0

func _init() -> void:
	name = "Monstros"
	rng.randomize()

func _process(dt: float) -> void:
	if jogador == null or not jogador.is_physics_processing():
		return
	_nascer_t -= dt
	var vivos := 0
	for m in lista:
		if m.vivo():
			vivos += 1
	if _nascer_t <= 0.0 and vivos < DL.MONSTROS_MAX:
		_nascer_t = DL.MONSTRO_VOLTA / DL.MONSTROS_MAX
		_nascer()
	var t: float = E.relogio
	var j: Vector3 = jogador.global_position
	for m in lista.duplicate():
		if not m.vivo():
			if t - m.morto_em > 2.5:
				lista.erase(m)
				m.queue_free()
			continue
		_pensar(m, j, t, dt)

func _nascer() -> void:
	var j: Vector3 = jogador.global_position
	for tentativa in 20:
		var x := rng.randf_range(12.0, terreno.LX - 12.0)
		var z := rng.randf_range(12.0, terreno.LZ - 12.0)
		var h: float = terreno.altura_em(x, z)
		if h < terreno.AGUA + 0.8 or Vector2(x - j.x, z - j.z).length() < 26.0:
			continue
		var m := Monstro.new()
		m.montar(DL.MONSTROS[rng.randi() % DL.MONSTROS.size()], maxi(1, int(E.s.get("nivel", 1))))
		add_child(m)
		m.position = Vector3(x, _chao(Vector3(x, h + 6.0, z), h), z)
		m.casa = m.position
		m.estado = "vagar"
		lista.append(m)
		return

# chão de verdade embaixo (o terreno muda, e tem peças): raio de cima para baixo
func _chao(p: Vector3, padrao: float) -> float:
	var q := PhysicsRayQueryParameters3D.create(p + Vector3(0, 2.5, 0), p + Vector3(0, -8.0, 0))
	q.exclude = [jogador.get_rid()]
	var r := get_world_3d().direct_space_state.intersect_ray(q)
	return (r.position as Vector3).y if not r.is_empty() else padrao

func _pensar(m, j: Vector3, t: float, dt: float) -> void:
	var d := Vector2(j.x - m.position.x, j.z - m.position.z)
	var dist := d.length()
	var morta: bool = jogador.morta
	match m.estado:
		"vagar":
			if dist < VE and not morta and not jogador.na_agua():
				m.estado = "perseguir"
			elif m.position.distance_to(m.alvo_pos) < 0.8 or m.alvo_pos == Vector3.ZERO or t > m.proximo_vagar:
				m.alvo_pos = m.casa + Vector3(rng.randf_range(-7, 7), 0, rng.randf_range(-7, 7))
				m.proximo_vagar = t + rng.randf_range(4.0, 8.0)
			else:
				_andar(m, m.alvo_pos, m.vel * 0.45, dt, "andar")
		"perseguir":
			if dist > DESISTE or morta or jogador.na_agua():
				m.estado = "voltar"
			elif dist < m.alcance + 0.35:
				m.estado = "atacar"
			else:
				_andar(m, j, m.vel, dt, "correr")
		"voltar":
			if _andar(m, m.casa, m.vel * 0.7, dt, "andar"):
				m.estado = "vagar"
			elif dist < VE * 0.6 and not morta:
				m.estado = "perseguir"
		"atacar":
			_virar(m, j, dt)
			if m.golpe_em > 0.0:
				if t >= m.golpe_em:
					m.golpe_em = -1.0
					if dist < m.alcance + 0.9 and not morta and ferir.is_valid():
						var dano := D.dano(m.atk, E.stats().def, m.nv) * rng.randf_range(0.9, 1.1)
						ferir.call(dano, m.position)
			elif dist > m.alcance + 1.2:
				m.estado = "perseguir"
			elif t >= m.tempo_ataque:
				m.golpe_em = t + AVISO
				m.tempo_ataque = t + 1.6
				if m.golpes_t.is_empty():
					m.tocar_uma("atacar", 1.0)
				else:
					m.tocar_golpe("atacar", AVISO)
				m.avisar(AVISO)
			elif m.golpe_em < 0.0 and (m.anim == null or not m.anim.is_playing()):
				m.tocar("idle")
	# o chão de baixo (de vez em quando: é um raio)
	if m.has_meta("y_alvo"):
		m.position.y = lerpf(m.position.y, float(m.get_meta("y_alvo")), minf(1.0, dt * 10.0))

func _andar(m, p: Vector3, vel: float, dt: float, anim_n: String) -> bool:
	var d := Vector3(p.x - m.position.x, 0, p.z - m.position.z)
	if d.length() < 0.5:
		m.tocar("idle")
		return true
	var passo: Vector3 = d.normalized() * vel * dt
	var nova: Vector3 = m.position + passo
	nova.x = clampf(nova.x, 2.0, terreno.LX - 2.0)
	nova.z = clampf(nova.z, 2.0, terreno.LZ - 2.0)
	# não entra na água funda
	if terreno.altura_em(nova.x, nova.z) < terreno.AGUA - 0.6 and not m.voa:
		m.alvo_pos = m.casa
		return false
	nova.y = m.position.y
	m.position = nova
	var k := int(m.get_instance_id() % 6)
	if (Engine.get_process_frames() + k) % 6 == 0:
		m.set_meta("y_alvo", _chao(m.position, m.position.y))
	_virar(m, p, dt)
	m.tocar(anim_n, 0.2, m.ritmo_passo(anim_n, vel, 1.0) if not m.voa else 1.0)
	return false

func _virar(m, p: Vector3, dt: float) -> void:
	var a := atan2(p.x - m.position.x, p.z - m.position.z)
	m.rotation.y = lerp_angle(m.rotation.y, a, minf(1.0, dt * 8.0))

# o monstro mais perto na frente da Yukmei (cone de 70 graus), ou null
func alvo_na_frente(pos: Vector3, frente: Vector3, alcance: float):
	var melhor = null
	var md := 1e9
	for m in lista:
		if not m.vivo():
			continue
		var d: Vector3 = m.position - pos
		d.y = 0.0
		var dist := d.length() - float(m.raio) * 0.5
		if dist > alcance or dist >= md:
			continue
		if dist > 0.6 and d.normalized().dot(frente) < cos(deg_to_rad(70.0)):
			continue
		md = dist
		melhor = m
	return melhor

func limpar() -> void:
	for m in lista:
		m.queue_free()
	lista.clear()
