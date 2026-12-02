extends SceneTree
# Prévia da borda da zona segura (zona_inicial.gd, o mesmo desenho do mapa do jogo) por cima do relevo do mundo
# (dados/mundo_grade.json), sem abrir o jogo inteiro (no Linux sem placa o jogo passa da memória).
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/zona-inicial/previa.gd
const ZonaInicial = preload("res://zona_inicial.gd")
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var g: Dictionary
var x0: float; var z0: float; var x1: float; var z1: float
var tela := Vector2(1280, 576)
var tex: ImageTexture
var lugares := [["Vila da Clareira", -6.0, 1.0], ["Juncal", 546.0, 43.0], ["Porto de Vael", 104.0, 310.0], ["Rio Claro", -234.0, 85.0], ["Pouso da Serra", 4.0, -271.0]]
func em(x: float, z: float) -> Vector2:
	return Vector2((x - x0) / (x1 - x0) * tela.x, (z - z0) / (z1 - z0) * tela.y)
func _initialize() -> void:
	root.size = Vector2i(tela)
	g = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo_grade.json"))
	var area := OS.get_environment("PREVIA_AREA").split(",") if OS.get_environment("PREVIA_AREA") != "" else PackedStringArray(["-560", "-540", "960", "560"])
	x0 = float(area[0]); z0 = float(area[1]); x1 = float(area[2]); z1 = float(area[3])
	var img := Image.create(int(tela.x), int(tela.y), false, Image.FORMAT_RGB8)
	var nx := int(g.nx); var nz := int(g.nz); var passo := float(g.passo); var gx0 := float(g.x0); var gz0 := float(g.z0)
	var rio := str(g.get("rio", ""))
	for j in int(tela.y):
		for i in int(tela.x):
			var x := x0 + (x1 - x0) * i / tela.x
			var z := z0 + (z1 - z0) * j / tela.y
			var a := clampi(int(round((x - gx0) / passo)), 0, nx - 1)
			var b := clampi(int(round((z - gz0) / passo)), 0, nz - 1)
			var h := float(g.h[b * nx + a]) * 0.1
			var c: Color
			if h < -0.9:
				c = Color8(46, 92, 128).lerp(Color8(20, 50, 80), clampf(-h / 7.0, 0, 1))
			elif rio.length() > b * nx + a and rio[b * nx + a] != "0":
				c = Color8(60, 120, 160)
			else:
				c = Color8(118, 140, 76).lerp(Color8(150, 140, 120), clampf(h / 60.0, 0, 1))
				var hx := float(g.h[b * nx + mini(a + 1, nx - 1)]) * 0.1
				c = c.darkened(clampf((h - hx) * 0.06, -0.2, 0.3))
			img.set_pixel(i, j, c)
	tex = ImageTexture.create_from_image(img)
	var cv := Control.new()
	cv.size = tela
	root.add_child(cv)
	var fonte: Font = load("res://fontes/AlegreyaSans-Bold.ttf")
	cv.draw.connect(func():
		cv.draw_texture(tex, Vector2.ZERO)
		ZonaInicial.desenhar(cv, em, Rect2(Vector2(-20, -20), tela + Vector2(40, 40)), 3.0, 9.0)
		for l in lugares:
			var q := em(l[1], l[2])
			cv.draw_circle(q, 4.0, Color(0.05, 0.04, 0.03, 0.85))
			cv.draw_circle(q, 3.0, Color("e8c870"))
			cv.draw_string(fonte, q + Vector2(-60, -10), l[0], HORIZONTAL_ALIGNMENT_CENTER, 120, 14, Color(1, 0.95, 0.85))
		var qz := em(ZonaInicial.ROTULO.x, ZonaInicial.ROTULO.y)
		if Rect2(Vector2(60, 40), tela - Vector2(120, 80)).has_point(qz):
			ZonaInicial.rotulo(cv, qz, fonte, 14))
	for i in 5:
		await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + (OS.get_environment("PREVIA_NOME") if OS.get_environment("PREVIA_NOME") != "" else "previa") + ".png")
	quit()
