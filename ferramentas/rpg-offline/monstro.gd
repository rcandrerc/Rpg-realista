extends Node3D
# Um monstro (modelos Ultimate Monsters da Quaternius, CC0, com animação própria). A IA é simples e barata:
# vaga perto do ninho, vê a Yukmei, persegue, ataca com aviso (pisca antes do golpe), volta ao ninho se ela fugir.
const D = preload("res://dados.gd")

var modelo := ""
var nome := ""
var nv := 1
var hp := 10.0
var hp_max := 10.0
var atk := 1.0
var def := 0.0
var chefe := false
var elite := false
var voa := false
var ninho: Dictionary = {}
var casa := Vector3.ZERO
var estado := "vagar" # vagar, perseguir, atacar, morto, voltar
var alvo_pos := Vector3.ZERO
var vel := 2.2
var alcance := 1.6
var raio := 0.6
var tempo_ataque := 0.0
var golpe_em := -1.0 # hora em que o golpe acerta (depois do aviso)
var proximo_vagar := 0.0
var morto_em := 0.0
var anim: AnimationPlayer
var nomes := {}
var corpo: Node3D
var piscar := 0.0
var mats_pisca: Array = []
var escala := 1.0
var atordoado_ate := 0.0
var lento_ate := 0.0

static var _cenas := {}

func montar(mod: String, nivel: int, eh_chefe := false, eh_elite := false) -> void:
	modelo = mod
	nv = nivel
	chefe = eh_chefe
	elite = eh_elite
	nome = D.NOME_MONSTRO.get(mod, mod)
	voa = mod.begins_with("flying")
	var mult_hp := 1.0
	var mult_atk := 1.0
	if mod.begins_with("big"):
		escala = 0.62
		mult_hp = 1.25
		raio = 0.9
		alcance = 2.0
		vel = 2.4
	elif mod.begins_with("blob"):
		escala = 0.55
		mult_hp = 0.85
		raio = 0.6
		alcance = 1.5
		vel = 2.0
	else:
		escala = 0.5
		mult_hp = 0.9
		mult_atk = 1.1
		raio = 0.7
		alcance = 1.8
		vel = 2.8
	if elite:
		escala *= 1.25
		mult_hp *= 2.5
		mult_atk *= 1.3
		nome = "Elite " + nome
	if chefe:
		escala *= 2.0
		mult_hp *= 14.0
		mult_atk *= 1.9
		raio *= 2.0
		alcance *= 1.8
		vel *= 0.9
	hp_max = D.hp_monstro(nv) * mult_hp
	hp = hp_max
	atk = D.atk_monstro(nv) * mult_atk
	def = D.def_monstro(nv)
	var caminho := "res://modelos/monstros/%s.gltf" % mod
	if not _cenas.has(caminho):
		_cenas[caminho] = load(caminho)
	corpo = _cenas[caminho].instantiate()
	add_child(corpo)
	corpo.scale = Vector3.ONE * escala
	if voa:
		corpo.position.y = 0.6 if not chefe else 1.2
	anim = corpo.find_children("*", "AnimationPlayer", true, false)[0] if corpo.find_children("*", "AnimationPlayer", true, false).size() > 0 else null
	if anim:
		var lista := anim.get_animation_list()
		for par in [["idle", ["Idle", "Flying_Idle"]], ["andar", ["Walk", "Fast_Flying"]], ["correr", ["Run", "Fast_Flying", "Walk"]],
				["atacar", ["Punch", "Bite_Front", "Headbutt", "Weapon"]], ["dano", ["HitReact", "HitRecieve"]], ["morrer", ["Death"]]]:
			for n in par[1]:
				if n in lista:
					nomes[par[0]] = n
					break
		for k in ["idle", "andar", "correr"]:
			if nomes.has(k):
				anim.get_animation(nomes[k]).loop_mode = Animation.LOOP_LINEAR
		tocar("idle")
	for mi in corpo.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		mats_pisca.append(mi)
		if chefe or elite:
			var o := StandardMaterial3D.new()
			o.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			o.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			o.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
			o.albedo_color = Color(1, 0.3, 0.15, 0.12) if chefe else Color(0.9, 0.6, 1.0, 0.1)
			mi.material_overlay = o
	if chefe:
		var luz := OmniLight3D.new()
		luz.light_color = Color(1, 0.4, 0.2)
		luz.light_energy = 1.0
		luz.omni_range = 6.0
		luz.position.y = 2.5
		add_child(luz)

func tocar(k: String, mistura := 0.15, v := 1.0) -> void:
	if anim and nomes.has(k):
		if anim.current_animation == nomes[k] and anim.is_playing():
			anim.speed_scale = v
			return
		anim.play(nomes[k], mistura)
		anim.speed_scale = v

func tocar_uma(k: String, v := 1.0) -> void:
	if anim and nomes.has(k):
		anim.play(nomes[k], 0.08)
		anim.seek(0.0, true)
		anim.speed_scale = v

func vivo() -> bool:
	return estado != "morto"

# dano recebido. Devolve true se morreu.
func apanhar(d: float, agora: float) -> bool:
	if not vivo():
		return false
	hp -= d
	piscar = 0.15
	if hp <= 0.0:
		hp = 0.0
		estado = "morto"
		morto_em = agora
		tocar_uma("morrer")
		return true
	if estado == "vagar" or estado == "voltar":
		estado = "perseguir"
	if not chefe and golpe_em < 0.0:
		tocar_uma("dano", 1.4)
		tempo_ataque = max(tempo_ataque, agora + 0.35)
	return false

func altura_cabeca() -> float:
	return (3.2 if modelo.begins_with("big") else 1.9) * escala + (corpo.position.y if corpo else 0.0) + 0.3

func _process(dt: float) -> void:
	if piscar > 0.0:
		piscar -= dt
		for mi in mats_pisca:
			(mi as GeometryInstance3D).transparency = 0.0
		corpo.scale = Vector3.ONE * escala * (1.0 + piscar * 0.6)
	elif corpo:
		corpo.scale = Vector3.ONE * escala
	if voa and corpo and vivo():
		corpo.position.y = (0.6 if not chefe else 1.2) + sin(Time.get_ticks_msec() / 400.0 + nv) * 0.12
