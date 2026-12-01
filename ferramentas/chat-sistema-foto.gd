extends SceneTree
const Idioma = preload("res://idioma.gd")
const Chat = preload("res://chat.gd")
# Foto da aba Sistema do chat (André 2026-12-01). Sem o jogo inteiro: só o chat, com um principal de mentirinha.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/chat-sistema-foto.gd
class FalsoHud extends Node:
	var bloqueado := false
	var esconder_combate := false
	var modo_construcao := false
class Falso extends Node:
	var hud = FalsoHud.new()
	var menu = null
	var menu_topo = null
	var amigos = null
	var sons = null
	func on() -> bool:
		return true
	func rede(_a, _b) -> void:
		pass
	func vibrar(_x = 0) -> void:
		pass
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	var bg := ColorRect.new()
	bg.color = Color(0.18, 0.24, 0.16)
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(bg)
	var m := Falso.new()
	root.add_child(m)
	var c = Chat.new(m)
	root.add_child(c)
	await process_frame
	await process_frame
	Idioma.trocar("pt")
	var agora := Time.get_unix_time_from_system() * 1000.0
	c.do_servidor({"t": "chat", "canal": "geral", "c": "a:x", "nome": "Cecília", "texto": "Bom dia, André!", "hora": agora})
	c.registrar_sistema("Você derrotou Lobo Cinzento (+42 XP)")
	c.registrar_sistema("Você pegou: 12 ouro, Couro de Lobo x2")
	c.registrar_sistema("Nível 12! +2 pontos de atributo")
	c.registrar_sistema("Você pegou: 30 ouro, Garra Afiada, Pele Rara x3, Poção de Vida")
	c.abrir("sistema", true)
	for k in 20:
		await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png((OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp") + "/1-aba-sistema.png")
	quit()
