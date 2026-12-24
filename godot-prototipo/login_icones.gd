# Ícones da tela de login (André 2026-12-23): o "G" do Google no botão e o círculo que gira enquanto entra.
# Desenhados em código (sem imagem nova): o G em 4 cores no jeito do botão do Google, e um arco que gira.
class_name LoginIcones

# G colorido do Google
class GoogleG extends Control:
	func _init(lado := 26.0) -> void:
		custom_minimum_size = Vector2(lado, lado)
		size = Vector2(lado, lado)
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _draw() -> void:
		var c := size / 2.0
		var r := minf(size.x, size.y) * 0.36
		var e := minf(size.x, size.y) * 0.2
		draw_arc(c, r, deg_to_rad(225), deg_to_rad(320), 24, Color("#EA4335"), e, true)
		draw_arc(c, r, deg_to_rad(135), deg_to_rad(225), 24, Color("#FBBC05"), e, true)
		draw_arc(c, r, deg_to_rad(45), deg_to_rad(135), 24, Color("#34A853"), e, true)
		draw_arc(c, r, deg_to_rad(0), deg_to_rad(45), 12, Color("#4285F4"), e, true)
		draw_line(c + Vector2(0, 0), c + Vector2(r + e * 0.5, 0), Color("#4285F4"), e)

# círculo que gira (carregando)
class Giro extends Control:
	var cor := Color(1, 0.85, 0.55)
	var _ang := 0.0
	func _init(lado := 28.0, c := Color(1, 0.85, 0.55)) -> void:
		custom_minimum_size = Vector2(lado, lado)
		size = Vector2(lado, lado)
		cor = c
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _process(dt: float) -> void:
		if is_visible_in_tree():
			_ang = fmod(_ang + dt * 5.5, TAU)
			queue_redraw()

	func _draw() -> void:
		var c := size / 2.0
		var r := minf(size.x, size.y) * 0.38
		var w := maxf(3.0, minf(size.x, size.y) * 0.13)
		draw_arc(c, r, 0, TAU, 32, Color(cor.r, cor.g, cor.b, 0.25), w, true)
		draw_arc(c, r, _ang, _ang + TAU * 0.28, 16, cor, w, true)

# barra de carregamento sem fim: um trecho claro que corre de um lado ao outro (André 2026-12-24)
class Barra extends Control:
	var _t := 0.0
	func _init() -> void:
		custom_minimum_size = Vector2(0, 8)
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _process(dt: float) -> void:
		if is_visible_in_tree():
			_t = fmod(_t + dt * 0.9, 1.0)
			queue_redraw()

	func _draw() -> void:
		var h := size.y
		draw_rect(Rect2(0, 0, size.x, h), Color(0, 0, 0, 0.45))
		var w := size.x * 0.35
		var x := -w + (size.x + w) * _t
		var a := maxf(x, 0.0)
		var b := minf(x + w, size.x)
		if b > a:
			draw_rect(Rect2(a, 0, b - a, h), Color(1, 0.8, 0.45))
