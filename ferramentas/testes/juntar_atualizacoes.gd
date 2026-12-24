extends SceneTree
# juntar_atualizacoes.gd (André 2026-12-24): a base de vários deltas vira um pacote só, o jogo montado sai igual, o
# estado fica do jeito que o inicio.gd do APK entende, e um pacote estragado não troca nada.
# Uso: godot --headless --path godot-prototipo -s ../ferramentas/testes/juntar_atualizacoes.gd [-- pacote1.pck pacote2.pck ...]
# Com pacotes de verdade no fim da linha, junta e confere esses também.
const J = preload("res://juntar_atualizacoes.gd")
const P := "user://teste_juntar/"
var falhas := 0

func _ok(cond: bool, nome: String) -> void:
	print("ok " if cond else "FALHOU ", nome)
	if not cond:
		falhas += 1

func _pck(id: String, arquivos: Dictionary) -> void:
	var p := PCKPacker.new()
	p.pck_start(P + "delta-%s.pck" % id)
	for n in arquivos:
		var tmp := P + "x_" + str(arquivos[n]).md5_text()
		var f := FileAccess.open(tmp, FileAccess.WRITE)
		f.store_string(arquivos[n])
		f.close()
		p.add_file("res://zz_juntar/" + n, tmp)
	p.flush()

func _estado(base: Array, deltas: Array, bytes: int) -> void:
	var e := ConfigFile.new()
	e.set_value("c", "completo", "200")
	e.set_value("c", "base", base)
	e.set_value("c", "deltas", deltas)
	e.set_value("c", "base_bytes", bytes)
	e.save(P + "estado.cfg")

func _init() -> void:
	DirAccess.make_dir_recursive_absolute(P)
	for f in DirAccess.get_files_at(P):
		DirAccess.remove_absolute(P + f)
	var grande := "g".repeat(3 * 1024 * 1024 + 7)
	_pck("101", {"a.txt": "a velho", "b.txt": "só no primeiro", "g.txt": grande})
	_pck("102", {"a.txt": "a do meio", "c.txt": "c", "vazio.txt": ""})
	_pck("103", {"a.txt": "a novo", "g.txt": grande + "fim"})
	_estado(["101", "102", "103"], ["201"], 280 * 1024 * 1024)
	print(J.juntar_base(P))
	var e := J._ler_estado(P + "estado.cfg")
	_ok(e.get_value("c", "base") == ["103j"], "a base vira um pacote só")
	_ok(int(e.get_value("c", "base_bytes")) == 0, "a conta da base zera (não força o jogo inteiro)")
	_ok(e.get_value("c", "completo") == "200" and e.get_value("c", "deltas") == ["201"], "completo e deltas novos intactos")
	_ok(FileAccess.file_exists(P + "delta-101.pck") and not FileAccess.file_exists(P + "junto.tmp"), "os velhos ficam até a próxima abertura")
	_ok(ProjectSettings.load_resource_pack(P + "delta-103j.pck", true), "o Godot abre o pacote junto")
	var ler := func(n): return FileAccess.get_file_as_string("res://zz_juntar/" + n)
	_ok(ler.call("a.txt") == "a novo" and ler.call("b.txt") == "só no primeiro" and ler.call("c.txt") == "c", "vale a versão mais nova de cada arquivo")
	_ok(ler.call("g.txt") == grande + "fim" and FileAccess.file_exists("res://zz_juntar/vazio.txt"), "arquivo grande e vazio inteiros")
	_ok(J.juntar_base(P) == "", "junto uma vez, não refaz")
	# segunda ponte: o junto + deltas novos
	_pck("104", {"c.txt": "c novo"})
	_estado(["103j", "104"], [], 90)
	J.juntar_base(P)
	_ok(J._ler_estado(P + "estado.cfg").get_value("c", "base") == ["104j"] and J.ler_lista(P + "delta-104j.pck").size() == 5, "junta de novo na ponte seguinte")
	# pacote estragado: nada muda
	_pck("105", {"d.txt": "d".repeat(500)})
	var pos: int = J.ler_lista(P + "delta-105.pck").values()[0][1]
	var f := FileAccess.open(P + "delta-105.pck", FileAccess.READ_WRITE)
	f.seek(pos + 10)
	f.store_8(1)
	f.close()
	_estado(["104j", "105"], [], 90)
	var r := J.juntar_base(P)
	_ok(r.begins_with("md5 errado") and J._ler_estado(P + "estado.cfg").get_value("c", "base") == ["104j", "105"] and not FileAccess.file_exists(P + "junto.tmp"), "pacote estragado não troca nada (%s)" % r)
	var reais := OS.get_cmdline_user_args()
	if not reais.is_empty():
		var t := Time.get_ticks_msec()
		var erro := J.juntar(Array(reais), P + "reais.pck")
		var soma := 0
		for a in reais:
			soma += FileAccess.open(a, FileAccess.READ).get_length()
		_ok(erro == "", "pacotes de verdade: %s %d MB -> %d MB em %d ms" % [erro, soma / 1048576, FileAccess.open(P + "reais.pck", FileAccess.READ).get_length() / 1048576, Time.get_ticks_msec() - t])
		_ok(ProjectSettings.load_resource_pack(P + "reais.pck", true), "o Godot abre os de verdade juntos")
	for x in DirAccess.get_files_at(P):
		DirAccess.remove_absolute(P + x)
	print("JUNTAR_ATUALIZACOES ", "ok" if falhas == 0 else "%d falhas" % falhas)
	quit(1 if falhas else 0)
