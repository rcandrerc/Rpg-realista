extends RefCounted
# Guarda de malhas prontas (André 2026-12-05/07, "o carregamento inicial aumentou"): o chão do mundo grande
# (mundo_terreno.gd) e os lagos (relevo.gd) saem de laços de GDScript em TODA abertura, alguns segundos no celular.
# A conta só muda quando mudam os dados do mapa (dados/mundo_grade.json, dados/mundo.json) ou o desenho (VERSAO de quem
# usa, que ferramentas/testes/guarda-chao.mjs cobra). Na primeira abertura depois disso monta como sempre e grava os
# vértices prontos em user:// numa linha de fundo; nas outras só lê o arquivo (o mesmo desenho, sem a conta).

static var _linhas: Array = []

static func chave(versao: int) -> String:
	return "%d|%s|%s" % [versao, FileAccess.get_md5("res://dados/mundo_grade.json"), FileAccess.get_md5("res://dados/mundo.json")]

# o que foi gravado com essa chave, ou null (sem arquivo, chave velha, arquivo estragado)
static func ler(arq: String, ch: String):
	if not FileAccess.file_exists(arq):
		return null
	var f := FileAccess.open(arq, FileAccess.READ)
	if f == null:
		return null
	var d = f.get_var()
	f.close()
	if typeof(d) != TYPE_DICTIONARY or str(d.get("chave", "")) != ch or not d.has("dados"):
		return null
	return d.dados

# grava numa linha de fundo (não segura o quadro); inteiro ou nada: o app fechado no meio não deixa arquivo pela metade
static func gravar(arq: String, ch: String, dados) -> void:
	var t := Thread.new()
	_linhas.append(t)
	t.start(_gravar.bind(arq, {"chave": ch, "dados": dados}), Thread.PRIORITY_LOW)

static func _gravar(arq: String, d: Dictionary) -> void:
	var tmp := arq + ".tmp"
	var f := FileAccess.open(tmp, FileAccess.WRITE)
	if f == null:
		return
	f.store_var(d)
	f.close()
	DirAccess.rename_absolute(tmp, arq)

# espera as gravações acabarem (saindo do jogo)
static func esperar() -> void:
	for t in _linhas:
		if t.is_started():
			t.wait_to_finish()
	_linhas.clear()
