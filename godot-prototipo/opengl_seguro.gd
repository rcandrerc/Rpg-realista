extends RefCounted
# OpenGL + desenho em outra linha = o jogo fecha (André 2026-12-26, PC sem Vulkan: caiu ao editar o personagem e ao
# trocar de guerreiro para mago, erro 0xc000001d). No OpenGL o motor não envia a textura na hora: guarda a imagem numa
# fila, e com a linha do desenho separada (thread_model 2) a linha principal mexe nela antes do envio; ela chega vazia
# e o motor aborta (texture_storage.cpp, _texture_set_data). No Vulkan o envio é na hora: lá continua em paralelo.
# Repetido com o pacote do PC: `--rendering-driver opengl3` cai sempre; com `--render-thread safe` não cai.

const MOTOR := "user://motor.cfg"

static func opengl() -> bool:
	return RenderingServer.get_current_rendering_method() == "gl_compatibility"

# main.gd, antes de montar qualquer coisa: OpenGL em paralelo grava o modo seguro. No PC abre de novo sozinho já nele
# (true = está reabrindo, não monte o mundo); fora do PC vale na próxima abertura.
static func trocar_se_preciso(arvore: SceneTree) -> bool:
	# "template" = jogo exportado: as ferramentas de foto (editor, -s) escolhem o modo delas e não reabrem
	if not OS.has_feature("template") or not opengl() or RenderingServer.is_on_render_thread():
		return false
	var cfg := ConfigFile.new()
	cfg.load(MOTOR)
	cfg.set_value("rendering", "driver/threads/thread_model", 1)
	cfg.save(MOTOR)
	if not OS.has_feature("pc"):
		return false
	# com o modo na linha de comando a volta é sempre segura, mesmo se o motor.cfg não gravar (nunca fica reabrindo).
	# get_cmdline_args não traz o que o motor já usou: o driver (Aethra-OpenGL.bat) vai de novo na mão
	var args := PackedStringArray(["--render-thread", "safe", "--rendering-driver", RenderingServer.get_current_rendering_driver_name()]) + OS.get_cmdline_args()
	if not OS.get_cmdline_user_args().is_empty():
		args = args + PackedStringArray(["--"]) + OS.get_cmdline_user_args()
	OS.set_restart_on_exit(true, args)
	arvore.quit()
	return true
