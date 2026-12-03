extends RefCounted
# Vitrine do herói (André 2026-12-03: "na bag ou na aparência põe as poses de parado do jogo ou ele dando umas skills;
# os movimentos aleatórios que ele faz não são legais"). O boneco do menu (bolsa) e o do criador (Aparência) usam:
# - as paradas de fora de combate do próprio jogo (parada solta e as de mãos vazias de anim_heroi.gd VAZIAS), uma de
#   cada vez, na mesma ordem, com as armas guardadas;
# - de tempos em tempos uma skill da arma equipada (a arma vai para a mão só nela) e volta a ficar parado.
# Só animações que já existem no corpo; o que faltar é pulado. LIGADA = false volta ao jeito de antes.
const LIGADA := true
const PARADAS := ["parada_solta", "parada_maleta", "parada_calma", "parada_bracos", "parada_esticar_bracos", "parada_esticar_pescoco"]
# [animação, velocidade] (as mesmas velocidades do jogo, dados.gd HABILIDADES e CURA)
const SKILLS := {
	"Espada": [["giro", 1.2], ["relampago", 1.6], ["espada_combo", 1.5], ["investida", 1.5]],
	"Magia": [["bola", 1.7], ["raio", 1.3], ["explosao", 1.6], ["cura", 1.2], ["meteoros", 1.2], ["onda", 1.8]],
}
const PARADA_MIN := 7.0 # s parado (a parada curta repete até passar disso) antes da próxima skill
const MISTURA := 0.35

var anim: AnimationPlayer
var masculino := false
var em_skill := false # quem chama põe a arma na mão enquanto for true
var _resta := 0.0
var _parada := ""
var _ip := -1
var _is := {"Espada": -1, "Magia": -1}
var _paradas: Array = []

func iniciar(a: AnimationPlayer, masc: bool) -> void:
	anim = a
	masculino = masc
	_paradas = []
	for p in PARADAS:
		var n: String = "parada_solta_m" if p == "parada_solta" and masc and a.has_animation("parada_solta_m") else p
		if a.has_animation(n):
			_paradas.append(n)
	if _paradas.is_empty():
		_paradas.append("parada")
	em_skill = false
	_proxima_parada(0.0)
	_resta = PARADA_MIN * 0.5 # a primeira skill vem logo

func _proxima_parada(mistura: float) -> void:
	_ip = (_ip + 1) % _paradas.size()
	_parada = _paradas[_ip]
	_tocar_parada(mistura)

func _tocar_parada(mistura: float) -> void:
	anim.play(_parada, mistura)

# modo = "Espada" ou "Magia" (arma equipada). Devolve true quando em_skill mudou (a arma troca de lugar)
func passo(dt: float, modo: String) -> bool:
	if anim == null:
		return false
	_resta -= dt
	if _resta > 0.0:
		if not em_skill and not anim.is_playing(): # a parada acabou: repete (a animação é do corpo, não mexo nela)
			anim.stop()
			_tocar_parada(0.0)
		return false
	if em_skill: # a skill acabou: volta a ficar parado (outra parada)
		em_skill = false
		_proxima_parada(MISTURA)
		_resta = PARADA_MIN
		return true
	var lista: Array = SKILLS.get(modo, SKILLS.Espada)
	for i in lista.size():
		_is[modo] = (int(_is.get(modo, -1)) + 1) % lista.size()
		var s: Array = lista[_is[modo]]
		if anim.has_animation(s[0]):
			anim.play(s[0], MISTURA, s[1])
			_resta = anim.get_animation(s[0]).length / s[1] - MISTURA * 0.5
			em_skill = true
			return true
	_resta = PARADA_MIN # nenhuma skill no corpo: só paradas
	return false
