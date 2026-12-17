extends SceneTree
# Entrada (André 2026-12-17, "abre o mapa, volta, abre a aba do clã, aí volta pra tela de carregamento"): o menu
# desce de 20 para 4 (atrás da capa, 5) para aquecer, e a camada única (tela_unica.gd) só via a troca na conferência
# de meio em meio segundo: o quadro seguinte saía com o menu por cima da capa. Confere que mudou_camada() refaz as
# faixas NA HORA (o menu fica atrás da capa) e que a volta (4 -> 20) também passa por cima na hora.
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/tela_unica_troca.gd

const TelaUnica = preload("res://tela_unica.gd")

var falhas := 0

func _falha(t: String) -> void:
	falhas += 1
	print("FALHOU ", t)

func _camada(nome: String, l: int) -> CanvasLayer:
	var c := CanvasLayer.new()
	c.name = nome
	c.layer = l
	var r := ColorRect.new()
	r.size = Vector2(10, 10)
	c.add_child(r)
	root.add_child(c)
	return c

func _initialize() -> void:
	_rodar.call_deferred()

func _rodar() -> void:
	var hud := _camada("Hud", 3)
	var capa := _camada("Capa", 5)
	var menu := _camada("Menu", 20)
	var t = TelaUnica.new()
	root.add_child(t)
	await process_frame
	await process_frame
	if t.juntas != 3:
		_falha("juntas %d (esperava 3)" % t.juntas)
	if not (t._z[menu] > t._z[capa] and t._z[capa] > t._z[hud]):
		_falha("ordem inicial %s" % [t._z])
	# sem avisar: a faixa do menu continua a velha (por cima da capa) até a conferência; é o defeito da entrada
	menu.layer = 4
	if t._z[menu] < t._z[capa]:
		_falha("o teste não reproduz o defeito (a ordem mudou sem aviso)")
	t.mudou_camada()
	if not (t._z[menu] < t._z[capa] and t._z[menu] > t._z[hud]):
		_falha("menu 4 não ficou entre a HUD e a capa: %s" % [t._z])
	var ci := (menu.get_child(0) as CanvasItem).get_canvas_item()
	if ci.is_valid() == false:
		_falha("item do menu sem RID")
	menu.layer = 20
	t.mudou_camada()
	if not (t._z[menu] > t._z[capa]):
		_falha("menu 20 não voltou por cima da capa: %s" % [t._z])
	# mapa: 3 -> 14 (abre) -> 3 (fecha)
	hud.layer = 14
	t.mudou_camada()
	if not (t._z[hud] > t._z[capa] and t._z[hud] < t._z[menu]):
		_falha("mapa 14 fora do lugar: %s" % [t._z])
	hud.layer = 3
	t.mudou_camada()
	if not (t._z[hud] < t._z[capa]):
		_falha("mapa 3 fora do lugar: %s" % [t._z])
	print("TELA_UNICA_TROCA ", "ok" if falhas == 0 else "%d falhas" % falhas)
	quit(0 if falhas == 0 else 1)
