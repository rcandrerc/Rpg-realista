extends SceneTree
# Foto comprimida (mundoZ, André 2026-12-23: ping alto na rede fraca). O servidor manda o texto do mundoJ em deflate com
# cabeçalho zlib (server/visao.js mundoZ) como bytes do MessagePack. Aqui o rede.gd recebe uma mensagem assim e a foto
# que ele entrega tem que ser o mesmo Dictionary do texto. Com os arquivos do teste do servidor
# (node ferramentas/testes/mundo-z.mjs /tmp/mundoz.bin /tmp/mundoz.json), confere também a mensagem que o Node montou.
# Uso: godot --headless --path godot-prototipo -s ../ferramentas/testes/mundo_z.gd
const MP = preload("res://msgpack.gd")

var falhou := false

func _abrir(msg: PackedByteArray, txt: String, nome: String) -> void:
	var rede = load("res://rede.gd").new()
	rede._receber(msg)
	var fila: Array = rede._fila_mundo
	if fila.size() != 1:
		print("FALHOU %s: a foto não chegou (fila %d)" % [nome, fila.size()])
		falhou = true
	elif fila[0] != JSON.parse_string(txt):
		print("FALHOU %s: a foto aberta é diferente do texto original" % nome)
		falhou = true
	else:
		print("MUNDO_Z ok %s: %d bytes na rede viraram a mesma foto de %d bytes" % [nome, msg.size(), txt.to_utf8_buffer().size()])
	rede.free()

func _initialize() -> void:
	# a mensagem montada aqui: [ROOM_DATA, "mundoZ", bin(deflate do texto)]
	var jogs := []
	for i in 30:
		jogs.append({"id": "bot%d" % i, "x": i * 1.25, "z": -i * 0.5, "anim": "andar", "nome": "Bot Ç%d" % i})
	var txt := JSON.stringify({"foto": {"tempo": 12.5, "aoi": 1, "jogadores": jogs, "inimigos": []}, "eventos": [{"t": "veio", "no": "v1", "cargas": 2}]})
	var msg := PackedByteArray([13])
	msg.append_array(MP.codificar("mundoZ"))
	msg.append_array(MP.codificar(txt.to_utf8_buffer().compress(FileAccess.COMPRESSION_DEFLATE)))
	_abrir(msg, txt, "montada aqui")
	# a do servidor de verdade (Node + Colyseus), quando o passo do CI gravou
	if FileAccess.file_exists("/tmp/mundoz.bin"):
		_abrir(FileAccess.get_file_as_bytes("/tmp/mundoz.bin"), FileAccess.get_file_as_string("/tmp/mundoz.json"), "do servidor")
	quit(1 if falhou else 0)
