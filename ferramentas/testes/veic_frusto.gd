extends SceneTree
# Veículo longe e fora do que a câmera vê fica escondido (transporte.gd _fora_alcance, FPS 2026-12-23: no Poco do
# André 9 veículos por quadro faziam a conta inteira só por estarem a menos de 400 m da câmera, mesmo atrás dela).
# Confere: na frente aparece; atrás e longe some; atrás mas perto da câmera (sombra, o que o herói pisa) segue
# aparecendo; um pouco fora da beirada (dentro da folga) segue aparecendo; além do longe da câmera some como antes.
# Uso: godot --headless --path godot-prototipo -s ../ferramentas/testes/veic_frusto.gd
const Teste = preload("res://../ferramentas/testes/veic_frusto_no.gd")
var falhou := false

func _ver(t, nome: String, p: Vector3, tipo: String, quer_fora: bool) -> void:
	var f: bool = t._fora_alcance({"tipo": tipo}, p)
	if f != quer_fora:
		print("FALHOU %s: fora=%s, devia ser %s" % [nome, f, quer_fora])
		falhou = true
	else:
		print("VEIC_FRUSTO ok %s (fora=%s)" % [nome, f])

func _initialize() -> void:
	_rodar.call_deferred()

func _rodar() -> void:
	var cam := Camera3D.new()
	cam.far = 400.0
	root.add_child(cam)
	cam.make_current()
	var t = Teste.new(null)
	root.add_child(t)
	t.set_process(false) # sem o jogo em volta: só as contas
	await process_frame
	_ver(t, "carrinho na frente a 200 m", Vector3(0, 0, -200), "c", false)
	_ver(t, "carrinho atrás a 200 m", Vector3(0, 0, 200), "c", true)
	_ver(t, "carrinho do lado a 150 m", Vector3(150, 0, 0), "c", true)
	_ver(t, "carrinho atrás a 40 m (perto da câmera: sombra)", Vector3(0, 0, 40), "c", false)
	_ver(t, "navio atrás a 70 m (o mastro alcança perto)", Vector3(0, 0, 70), "n", false)
	_ver(t, "navio atrás a 200 m", Vector3(0, 0, 200), "n", true)
	var lado: Plane = cam.get_frustum()[4] # direita
	var beira := Vector3(0, 0, -150) + lado.normal * (absf(lado.distance_to(Vector3(0, 0, -150))) + 20.0) # 20 m fora da beirada
	_ver(t, "carrinho 20 m fora da beirada (folga)", beira, "c", false)
	_ver(t, "carrinho além do longe da câmera", Vector3(0, 0, -700), "c", true)
	quit(1 if falhou else 0)
