extends SceneTree
# Entrada (2026-12-17): a cor média das texturas dos corpos (aparencia.gd media) fica guardada no celular por versão
# do jogo (MEDIAS_ARQ). Confere, com texturas que estão no repositório (cabelos/, rostos/):
# 1) a primeira entrada calcula e grava; a segunda (memória limpa, mesma versão) lê do arquivo SEM abrir a imagem e dá
#    a MESMA cor, bit a bit;
# 2) versão nova com o mesmo arquivo de textura (md5) = lê do arquivo SEM abrir a imagem, mesma cor (FPS 2026-12-24:
#    antes cada atualização do jogo abria tudo de novo); arquivo de textura diferente = calcula de novo (mesma cor);
#    sem versão (editor) = não grava nada;
# 3) a pele cheia (imagem_cpu_fundo: textura de arquivo + cor de fundo) entra pela chave com a cor; outra cor = outra
#    chave; textura feita no jogo (imagem_cpu) nunca vai para o arquivo.
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/medias_disco.gd

const Ap = preload("res://aparencia.gd")
const ImagemCpu = preload("res://imagem_cpu.gd")

var falhas := 0

func _falha(t: String) -> void:
	falhas += 1
	print("FALHOU ", t)

func _limpar_memoria() -> void:
	Ap._medias.clear()
	Ap._medias_disco = null
	Ap._marcas = {}
	Ap._md5s.clear()

func _lidas() -> int:
	return int(ImagemCpu.origem.arq) + int(ImagemCpu.origem.gpu)

func _cores(lista: Array) -> Array:
	var r: Array = []
	for par in lista:
		r.append(Ap.media(par[0], par[1]))
	return r

func _initialize() -> void:
	_rodar.call_deferred()

func _rodar() -> void:
	var casos := 0
	DirAccess.remove_absolute(ProjectSettings.globalize_path(Ap.MEDIAS_ARQ))
	var lista: Array = []
	for cam in ["res://cabelos/vc1__01.png", "res://cabelos/vc1__02.png", "res://rostos/boca_1.png", "res://rostos/boca_2.png"]:
		if not ResourceLoader.exists(cam):
			_falha("sem " + cam)
			continue
		var t: Texture2D = load(cam)
		lista.append([t, false])
		lista.append([t, true])
	# pele cheia: textura de arquivo + cor de fundo (armadura.gd _pele_cheia)
	var src: Texture2D = lista[0][0]
	var fundo1 := ImageTexture.create_from_image(Image.create(8, 8, false, Image.FORMAT_RGBA8))
	fundo1.set_meta("imagem_cpu_fundo", [src, Color(0.8, 0.6, 0.5)])
	var fundo2 := ImageTexture.create_from_image(Image.create(8, 8, false, Image.FORMAT_RGBA8))
	fundo2.set_meta("imagem_cpu_fundo", [src, Color(0.3, 0.2, 0.1)])
	lista.append([fundo1, true])
	lista.append([fundo2, true])

	# 1) primeira entrada: calcula e grava
	Ap.medias_versao = "teste1"
	_limpar_memoria()
	var l0 := _lidas()
	var a := _cores(lista)
	if _lidas() - l0 < lista.size():
		_falha("a primeira entrada não abriu as imagens (%d de %d)" % [_lidas() - l0, lista.size()])
	await process_frame
	await process_frame
	if not FileAccess.file_exists(Ap.MEDIAS_ARQ):
		_falha("não gravou %s" % Ap.MEDIAS_ARQ)
	casos += 2
	if Ap._chave_disco(fundo1, true) == Ap._chave_disco(fundo2, true):
		_falha("pele cheia com outra cor de fundo deu a mesma chave")
	casos += 1
	# segunda entrada, mesma versão: do arquivo, sem abrir imagem, mesma cor
	_limpar_memoria()
	l0 = _lidas()
	var b := _cores(lista)
	if _lidas() != l0:
		_falha("a segunda entrada abriu %d imagens (devia ler do arquivo)" % (_lidas() - l0))
	for i in a.size():
		if a[i] != b[i] or var_to_str(a[i]) != var_to_str(b[i]):
			_falha("cor %d diferente: %s x %s" % [i, a[i], b[i]])
	casos += 1 + a.size()

	# 2) versão nova, mesmos arquivos de textura: do arquivo, sem abrir imagem, mesma cor
	Ap.medias_versao = "teste2"
	_limpar_memoria()
	l0 = _lidas()
	var c := _cores(lista)
	if _lidas() != l0:
		_falha("versão nova com as mesmas texturas abriu %d imagens" % (_lidas() - l0))
	if c != a:
		_falha("versão nova deu outra cor")
	await process_frame
	await process_frame
	casos += 2
	# e a conferência ficou gravada: outra entrada da mesma versão nem confere o md5 de novo
	_limpar_memoria()
	_cores(lista)
	if not Ap._md5s.is_empty():
		_falha("mesma versão conferiu o md5 de novo")
	casos += 1
	# arquivo de textura diferente (md5 guardado não bate): calcula de novo, mesma cor
	Ap.medias_versao = "teste2b"
	_limpar_memoria()
	Ap._disco()
	for k in Ap._marcas:
		Ap._marcas[k] = ["outro", "teste2"]
	l0 = _lidas()
	var c2 := _cores(lista)
	if _lidas() - l0 < lista.size():
		_falha("textura mudada não calculou de novo (%d de %d)" % [_lidas() - l0, lista.size()])
	if c2 != a:
		_falha("textura mudada deu outra cor")
	await process_frame
	await process_frame
	casos += 2
	# arquivo antigo (sem impressões) não vale
	var fa := FileAccess.open(Ap.MEDIAS_ARQ, FileAccess.WRITE)
	fa.store_var({"versao": "teste2b", "cores": Ap._disco()})
	fa = null
	_limpar_memoria()
	l0 = _lidas()
	_cores(lista)
	if _lidas() - l0 < lista.size():
		_falha("arquivo antigo sem impressões foi usado")
	await process_frame
	await process_frame
	casos += 1
	# sem versão: não grava nem lê do arquivo
	Ap.medias_versao = ""
	DirAccess.remove_absolute(ProjectSettings.globalize_path(Ap.MEDIAS_ARQ))
	_limpar_memoria()
	_cores(lista)
	await process_frame
	await process_frame
	if FileAccess.file_exists(Ap.MEDIAS_ARQ):
		_falha("sem versão gravou o arquivo")
	if Ap._chave_disco(src, false) != "":
		_falha("sem versão deu chave")
	casos += 2

	# 3) textura feita no jogo nunca vai para o arquivo
	Ap.medias_versao = "teste3"
	var feita := ImageTexture.create_from_image(Image.create(8, 8, false, Image.FORMAT_RGBA8))
	feita.set_meta("imagem_cpu", Image.create(8, 8, false, Image.FORMAT_RGBA8))
	if Ap._chave_disco(feita, true) != "":
		_falha("textura feita no jogo ganhou chave")
	casos += 1

	DirAccess.remove_absolute(ProjectSettings.globalize_path(Ap.MEDIAS_ARQ))
	Ap.medias_versao = null
	print("MEDIAS_DISCO %s: %d casos, %d falhas" % ["ok" if falhas == 0 else "FALHOU", casos, falhas])
	quit(1 if falhas else 0)
