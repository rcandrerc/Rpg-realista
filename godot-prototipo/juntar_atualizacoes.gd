extends Node
# Junta as atualizações antigas guardadas no celular (André 2026-12-24: "tá mandando baixar tudo de novo", ~500 MB).
# Quando o servidor fecha um completo novo, o app não baixa o jogo inteiro: segue pela ponte (inicio.gd _casca_ponte) e
# guarda os deltas velhos como "base". Cada delta traz de novo o arquivo inteiro que mudou, então a base enche de versões
# velhas do mesmo arquivo; acima de 300 MB (BASE_MAX, no APK) o app baixava o completo para limpar.
# Aqui a limpeza é no próprio celular: com o jogo aberto, numa linha de fundo e devagar, a base vira UM pacote só com a
# versão mais nova de cada arquivo. Não precisa de APK novo: só mexe no estado que o inicio.gd do APK já lê.
# Segurança: grava ao lado (.tmp), confere o md5 de cada arquivo relendo do disco e só então troca o estado. Os deltas
# velhos continuam no lugar enquanto o jogo está aberto (estão em uso); o inicio.gd apaga na próxima abertura.

const PASTA := "user://conteudo/"
const ESTADO := PASTA + "estado.cfg"
const ESPERA := 45.0 # segundos depois de abrir: não disputa o disco com a entrada
const PEDACO := 1024 * 1024
const PAUSA_MS := 20 # por pedaço de 1 MB: no máximo ~50 MB/s de disco
# O inicio.gd conta base_bytes + corrente contra os 300 MB. O pacote junto não tem repetição, então os primeiros 150 MB
# dele não contam; no pior caso o celular guarda 150 MB a mais que antes.
const FOLGA := 150 * 1024 * 1024
# bits de cada arquivo no pacote do Godot: 1 = cifrado, 2 = arquivo removido, 4 = só a diferença
const REMOVIDO := 2

var _linha: Thread
static var _parar := false

static func vale_aqui() -> bool:
	return bool(ProjectSettings.get_setting("aethra/atualizacao/casca", false)) \
		and int(ProjectSettings.get_setting("aethra/atualizacao/pc_id", 0)) == 0 and OS.get_name() == "Android"

func _ready() -> void:
	if not vale_aqui() or _base(_ler_estado(ESTADO)).size() < 2:
		queue_free()
		return
	_parar = false
	await get_tree().create_timer(ESPERA).timeout
	_linha = Thread.new()
	_linha.start(juntar_base.bind(PASTA), Thread.PRIORITY_LOW)

func _process(_d: float) -> void:
	if _linha and not _linha.is_alive():
		print("[atualização] base junta: ", _linha.wait_to_finish())
		_linha = null
		queue_free()

func _exit_tree() -> void:
	if _linha:
		_parar = true
		_linha.wait_to_finish()
		_linha = null

static func _ler_estado(arq: String) -> ConfigFile:
	var est := ConfigFile.new()
	est.load(arq)
	return est

static func _base(est: ConfigFile) -> Array:
	return est.get_value("c", "base", [])

# junta a base da pasta e troca o estado; devolve "" se não precisava ou o que aconteceu
static func juntar_base(pasta: String) -> String:
	var est := _ler_estado(pasta + "estado.cfg")
	var base := _base(est)
	if base.size() < 2:
		return ""
	var arqs: Array = []
	for v in base:
		arqs.append(pasta + "delta-%s.pck" % str(v))
	var id := str(base[-1]).trim_suffix("j") + "j" # "j" = junto; versão de delta é só número, nunca repete
	var tmp := pasta + "junto.tmp"
	var erro := juntar(arqs, tmp)
	if erro != "":
		if FileAccess.file_exists(tmp):
			DirAccess.remove_absolute(tmp)
		return erro
	# ninguém mexe no estado com o jogo aberto; se mexeu, deixa para a próxima
	est = _ler_estado(pasta + "estado.cfg")
	var final := pasta + "delta-%s.pck" % id
	if _base(est) != base or arqs.has(final) or DirAccess.rename_absolute(tmp, final) != OK:
		DirAccess.remove_absolute(tmp)
		return "estado mudou"
	var f := FileAccess.open(final, FileAccess.READ)
	var tam := f.get_length()
	f.close()
	var antes := int(est.get_value("c", "base_bytes", 0))
	est.set_value("c", "base", [id])
	est.set_value("c", "base_bytes", mini(antes, maxi(0, tam - FOLGA)))
	est.save(pasta + "estado.cfg")
	return "%d pacotes, %d MB -> %d MB" % [base.size(), antes / 1048576, tam / 1048576]

# lista de arquivos de um pacote: {caminho: [arquivo, posição, tamanho, md5, bits]}; {} se não é o formato esperado
static func ler_lista(arq: String) -> Dictionary:
	var f := FileAccess.open(arq, FileAccess.READ)
	if f == null or f.get_length() < 112 or f.get_32() != 0x43504447: # "GDPC"
		return {}
	var formato := f.get_32()
	f.seek(20)
	var bits := f.get_32()
	var inicio := f.get_64()
	var lista := f.get_64()
	if formato != 4 or bits != 2 or lista >= f.get_length(): # 2 = posições contadas do início dos dados
		return {}
	f.seek(lista)
	var r := {}
	for i in f.get_32():
		var nome := f.get_buffer(f.get_32()).get_string_from_utf8()
		var pos := f.get_64() + inicio
		var tam := f.get_64()
		var md5 := f.get_buffer(16)
		var b := f.get_32()
		if nome == "" or pos + tam > f.get_length():
			return {}
		r[nome] = [arq, pos, tam, md5, b]
	return r

# um pacote só com a versão mais nova de cada arquivo (o último da lista ganha, como ao carregar um por cima do outro)
static func juntar(arqs: Array, destino: String) -> String:
	var tudo := {}
	for a in arqs:
		var l := ler_lista(a)
		if l.is_empty():
			return "não leu " + str(a).get_file()
		tudo.merge(l, true)
	var soma := 0
	for nome in tudo:
		if int(tudo[nome][4]) & ~REMOVIDO:
			return "pacote com arquivo cifrado ou em pedaços"
		soma += int(tudo[nome][2]) + 128
	var livre := DirAccess.open(destino.get_base_dir()).get_space_left()
	if livre < soma + 200 * 1024 * 1024:
		return "sem espaço para juntar"
	var s := FileAccess.open(destino, FileAccess.WRITE)
	if s == null:
		return "não abriu o destino"
	# cabeçalho igual ao do pacote mais novo (112 bytes); a posição da lista entra no fim
	s.store_buffer(FileAccess.open(arqs[-1], FileAccess.READ).get_buffer(112))
	s.seek(24)
	s.store_64(112)
	s.seek(112)
	var fontes := {}
	for a in arqs:
		fontes[a] = FileAccess.open(a, FileAccess.READ)
	var lugar := {}
	for nome in tudo:
		var e: Array = tudo[nome]
		s.store_buffer(_zeros((16 - s.get_position() % 16) % 16))
		lugar[nome] = s.get_position()
		if int(e[4]) & REMOVIDO:
			continue
		var erro := _copiar(fontes[e[0]], e, s)
		if erro != "":
			return erro + nome
	s.store_buffer(_zeros((16 - s.get_position() % 16) % 16))
	var lista := s.get_position()
	s.store_32(tudo.size())
	for nome in tudo:
		var e: Array = tudo[nome]
		var n: PackedByteArray = nome.to_utf8_buffer()
		n.resize(n.size() + (4 - n.size() % 4) % 4) # o Godot completa o nome com zeros até múltiplo de 4
		s.store_32(n.size())
		s.store_buffer(n)
		s.store_64(int(lugar[nome]) - 112)
		s.store_64(int(e[2]))
		s.store_buffer(e[3])
		s.store_32(int(e[4]))
	s.seek(32)
	s.store_64(lista)
	s.flush()
	if s.get_error() != OK:
		return "erro ao gravar"
	s.close()
	# relê do disco: a lista tem que ser a mesma e cada arquivo bater com o md5
	var feito := ler_lista(destino)
	if feito.size() != tudo.size():
		return "lista não conferiu"
	var c := FileAccess.open(destino, FileAccess.READ)
	for nome in tudo:
		var e = feito.get(nome)
		if e == null or e[3] != tudo[nome][3] or e[2] != tudo[nome][2]:
			return "não conferiu " + nome
		if int(e[4]) & REMOVIDO:
			continue
		var erro := _copiar(c, e, null)
		if erro != "":
			return erro + nome
	return ""

static func _zeros(n: int) -> PackedByteArray:
	var b := PackedByteArray()
	b.resize(n)
	return b

# copia um arquivo do pacote f para s (ou só confere, com s nulo), sempre conferindo o md5
static func _copiar(f: FileAccess, e: Array, s: FileAccess) -> String:
	var h := HashingContext.new()
	h.start(HashingContext.HASH_MD5)
	f.seek(int(e[1]))
	var falta := int(e[2])
	while falta > 0:
		if _parar:
			return "parou em "
		var b := f.get_buffer(mini(PEDACO, falta))
		if b.is_empty():
			return "acabou antes "
		h.update(b)
		if s:
			s.store_buffer(b)
		falta -= b.size()
		if b.size() == PEDACO:
			OS.delay_msec(PAUSA_MS)
	return "" if h.finish() == e[3] else "md5 errado "
