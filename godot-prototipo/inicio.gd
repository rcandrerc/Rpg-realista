extends Control
# Abertura do app: confere se tem atualização do jogo, baixa e carrega antes de abrir a vila (main.tscn).
#
# O APK é a "casca": traz o jogo inteiro de uma versão base. Cada push na main gera um pacote .pck só com o que mudou
# desde essa base (ferramentas/atualizacao/LEIAME.md) e publica no site do GitHub Pages, junto com manifesto.json.
# Aqui: lê o manifesto, baixa o pacote se for mais novo (com barra), confere o sha256 e carrega por cima dos arquivos
# do APK (ProjectSettings.load_resource_pack). Sem internet, abre o último pacote baixado ou a versão do próprio APK.
#
# APK casca (aethra/atualizacao/casca = true, preset "Android casca"): o APK não traz o jogo. Na primeira abertura baixa
# o jogo inteiro (completo, em partes) e depois só as mudanças (deltas), tudo descrito em conteudo.json. Ver _casca_*.
#
# Cuidado: este arquivo NÃO carrega nada do jogo (scripts, cenas) antes do pacote, senão a versão velha fica no cache.
# Mudanças neste arquivo e no project.godot só chegam com APK novo.

const MANIFESTO := "https://rcandrerc.github.io/Rpg-realista/atualizacao/manifesto.json"
const PASTA := "user://atualizacao/"
const PACOTE := PASTA + "pacote.pck"
const BAIXANDO := PASTA + "baixando.pck"
const ESTADO := PASTA + "estado.cfg"
const CENA_JOGO := "res://main.tscn"
const ESPERA_MANIFESTO := 6.0 # segundos: sem resposta, entra com o que já tem

# ---- APK casca ----
# Cada motor tem a sua corrente (2026-11-12, troca do Godot 4.5 para o 4.7): pacote feito por um motor não abre no
# outro. O APK do 4.5 continua lendo conteudo.json (que ficou parado na última versão do 4.5); APK de outro motor lê
# conteudo-MAIOR.MENOR.json (ex.: conteudo-4.7.json). O publicar-conteudo.sh grava no nome do motor que fez o build.
const CONTEUDO_JSON := "https://rcandrerc.github.io/Rpg-realista/atualizacao/conteudo.json"
const PASTA_CONTEUDO := "user://conteudo/"
const COMPLETO := PASTA_CONTEUDO + "completo.pck"
const COMPLETO_TMP := PASTA_CONTEUDO + "completo.tmp"
const PARTE_TMP := PASTA_CONTEUDO + "parte.tmp"
const ESTADO_CONTEUDO := PASTA_CONTEUDO + "estado.cfg"
# Ponte (André 2026-11-16: "só baixar o que está faltando, em vez do download completo de vez em quando"): quando o
# servidor fecha a corrente e faz um completo novo, o conteudo.json traz "ponte": {completo, para, deltas}. Quem tem o
# completo velho e os deltas dele já tem o mesmo jogo do completo novo: baixa só os deltas da corrente velha que faltam
# e segue com os deltas novos. Os deltas velhos ficam guardados como "base" (montados logo depois do completo).
# Quando a base passa de BASE_MAX, o celular baixa o completo inteiro uma vez para limpar as cópias repetidas.
const BASE_MAX := 300 * 1024 * 1024

const OURO := Color(0.95, 0.80, 0.45)
const TEXTO := Color(0.96, 0.93, 0.86)

var url_manifesto := MANIFESTO
var base := "" # versão base do APK (gravada pelo CI no project.godot na hora de exportar)
var http: HTTPRequest
var _tam_atual := 0 # tamanho do arquivo aberto que está baixando agora (a barra; o balde manda compactado)
var manifesto := {}
var barra: ProgressBar
var aviso: Label
var detalhe: Label
var versao_rot: Label # canto de baixo: a versão fica sempre à vista (André 2026-11-09)
var pular: Button
var baixando := false
var saindo := false
var casca := false
var url_conteudo := _conteudo_do_motor()
var conteudo := {} # conteudo.json: {"versao", "completo": {"id", "tamanho", "partes": [{"arq", "tamanho", "sha256"}]}, "deltas": [{"versao", "arq", "tamanho", "sha256"}]}
var feito_bytes := 0 # já baixado nesta abertura (barra soma todos os arquivos)
var total_bytes := 0
var tentar: Button
# por que o download falhou (André 2026-11-16: no Note 10 da filha chegava no finalzinho e dizia só "Não deu para
# baixar agora"): "espaco" = o celular não tem onde guardar; "defeito" = o arquivo chegou diferente; "" = internet
var _motivo := ""
var _falta_mb := 0
# Versão PC (André 2026-11-13: "atualização no próprio cliente, como no celular"). O build do PC (ferramentas/pc/
# preparar.sh) grava aethra/atualizacao/pc_conteudo (o conteudo-pc.json no balde da Oracle; antes, release "pc") e pc_id (o número
# deste build). O .exe já traz o jogo inteiro; aqui ele vira casca: se o release tem um jogo mais novo, baixa (inteiro,
# com a barra) e abre por cima. Se o mais novo é o que já veio no .exe, entra direto sem baixar nada.
var pc_id := 0

# Desenho em paralelo (APK 2026-11-12, auditoria de FPS): o project.godot liga a linha de desenho separada
# (rendering/driver/threads/thread_model = 2) e lê por cima user://motor.cfg (application/config/
# project_settings_override). Só vale a partir do Godot 4.6 (no 4.5 o desenho esperava a lógica do mesmo jeito, medido
# em 2026-11-12). Por segurança a trava é pessimista: toda
# abertura em paralelo já deixa gravado o modo antigo (1) para a próxima e conta uma falha; o jogo (grafico.gd)
# grava o 2 de volta e zera a conta depois de rodar uns segundos sem cair. Caiu duas vezes seguidas: fica no modo
# antigo até o jogador ligar de novo em Configurações.
const MOTOR := "user://motor.cfg"

func _trava_paralelo() -> void:
	if int(ProjectSettings.get_setting("rendering/driver/threads/thread_model", 1)) != 2:
		return
	var cfg := ConfigFile.new()
	cfg.load(MOTOR)
	cfg.set_value("aethra", "paralelo_falhas", int(cfg.get_value("aethra", "paralelo_falhas", 0)) + 1)
	cfg.set_value("rendering", "driver/threads/thread_model", 1)
	cfg.save(MOTOR)

static func _conteudo_do_motor() -> String:
	var v := Engine.get_version_info()
	if int(v.major) == 4 and int(v.minor) == 5:
		return CONTEUDO_JSON
	return CONTEUDO_JSON.get_base_dir() + "/conteudo-%d.%d.json" % [int(v.major), int(v.minor)]

func _ready() -> void:
	# Nome do jogo na janela do PC (André 2026-11-14: o jogo agora se chama Age of Embers). config/name fica "Aethra"
	# no PC (preparar.sh) porque a pasta de dados do Windows sai dele: trocar apagaria o login e as opções salvas.
	if OS.has_feature("pc") or OS.has_feature("windows"):
		DisplayServer.window_set_title("Age of Embers")
	_trava_paralelo()
	base = str(ProjectSettings.get_setting("aethra/atualizacao/base", ""))
	casca = bool(ProjectSettings.get_setting("aethra/atualizacao/casca", false))
	var pc_conteudo := str(ProjectSettings.get_setting("aethra/atualizacao/pc_conteudo", ""))
	if pc_conteudo != "":
		casca = true
		url_conteudo = pc_conteudo
		pc_id = int(ProjectSettings.get_setting("aethra/atualizacao/pc_id", 0))
	_montar_tela()
	if casca:
		if OS.get_environment("RPG_CONTEUDO") != "": # testes: outro endereço
			url_conteudo = OS.get_environment("RPG_CONTEUDO")
		DirAccess.make_dir_recursive_absolute(PASTA_CONTEUDO)
		_casca_iniciar()
		return
	DirAccess.make_dir_recursive_absolute(PASTA)
	if OS.get_environment("RPG_ATUALIZACAO") != "": # testes: outro endereço
		url_manifesto = OS.get_environment("RPG_ATUALIZACAO")
	if base == "":
		# build feito à mão / editor: não tem base para comparar, joga a versão do próprio projeto
		_entrar("")
		return
	_texto("Procurando atualização…", "versão %s" % _versao_local())
	_versao(_versao_local())
	http = HTTPRequest.new()
	http.use_threads = true
	http.timeout = ESPERA_MANIFESTO
	add_child(http)
	http.request_completed.connect(_manifesto_chegou)
	var cache := "?t=%d" % Time.get_unix_time_from_system() # o Pages guarda cópia por 10 min
	if http.request(url_manifesto + cache) != OK:
		_sem_internet()

func _process(_d: float) -> void:
	if casca:
		if baixando and http and total_bytes > 0:
			# o balde manda os pedaços compactados (gzip, publicar-conteudo.sh 2026-11-19): o HTTPRequest conta os bytes que
			# chegam pela rede e grava o arquivo já aberto; a barra conta na medida do arquivo aberto
			var dl := http.get_downloaded_bytes()
			var corpo := http.get_body_size()
			if _tam_atual > 0 and corpo > 0:
				dl = int(float(dl) * _tam_atual / corpo)
			var agora := feito_bytes + dl
			barra.value = 100.0 * agora / total_bytes
			detalhe.text = "%s / %s  (%d%%)%s" % [_mb(agora), _mb(total_bytes), int(barra.value), _velocidade(agora)]
		return
	if baixando and http:
		var total := http.get_body_size()
		var feito := http.get_downloaded_bytes()
		if total > 0:
			barra.value = 100.0 * feito / total
			detalhe.text = ("%s " + _en("de") + " %s") % [_mb(feito), _mb(total)]
		else:
			detalhe.text = _mb(feito)

func _manifesto_chegou(resultado: int, codigo: int, _h: PackedStringArray, corpo: PackedByteArray) -> void:
	if resultado != HTTPRequest.RESULT_SUCCESS or codigo != 200:
		_sem_internet()
		return
	var m = JSON.parse_string(corpo.get_string_from_utf8())
	if typeof(m) != TYPE_DICTIONARY:
		_sem_internet()
		return
	manifesto = m
	if str(m.get("base", "")) != base or str(m.get("pacote", "")) == "":
		# o pacote no ar é para outro APK (ou não tem pacote): fica com o que o APK traz
		if str(m.get("base", "")) != base and int(str(m.get("base", "0"))) > int(base):
			_texto("Tem um APK novo do jogo", "Baixe o APK mais recente para receber as próximas atualizações.")
			await get_tree().create_timer(2.5).timeout
		_entrar("")
		return
	var est := _estado()
	if est.get_value("pacote", "base", "") == base and est.get_value("pacote", "sha256", "") == str(m.get("sha256", "")) and FileAccess.file_exists(PACOTE):
		_entrar(PACOTE) # já está em dia
		return
	_baixar()

func _baixar() -> void:
	baixando = true
	barra.visible = true
	barra.value = 0
	pular.visible = true
	_texto("Baixando atualização…", "")
	if FileAccess.file_exists(BAIXANDO):
		DirAccess.remove_absolute(BAIXANDO)
	# outro HTTPRequest: o do manifesto ainda está fechando dentro do próprio sinal
	http.queue_free()
	http = HTTPRequest.new()
	http.use_threads = true
	http.timeout = 0.0 # o download pode levar minutos no 4G
	http.download_file = BAIXANDO
	add_child(http)
	http.request_completed.connect(_pacote_chegou)
	var url := str(manifesto.get("url", ""))
	if url == "":
		url = url_manifesto.get_base_dir() + "/" + str(manifesto.get("pacote", ""))
	if http.request(url) != OK:
		_falhou()

func _pacote_chegou(resultado: int, codigo: int, _h: PackedStringArray, _c: PackedByteArray) -> void:
	baixando = false
	if saindo:
		return
	if resultado != HTTPRequest.RESULT_SUCCESS or codigo != 200:
		_falhou()
		return
	barra.value = 100
	_texto("Conferindo…", "")
	await get_tree().process_frame
	var sha := FileAccess.get_sha256(BAIXANDO)
	if sha != str(manifesto.get("sha256", "")):
		DirAccess.remove_absolute(BAIXANDO)
		_falhou()
		return
	if FileAccess.file_exists(PACOTE):
		DirAccess.remove_absolute(PACOTE)
	DirAccess.rename_absolute(BAIXANDO, PACOTE)
	var est := ConfigFile.new()
	est.set_value("pacote", "base", base)
	est.set_value("pacote", "versao", str(manifesto.get("versao", "")))
	est.set_value("pacote", "sha256", sha)
	est.save(ESTADO)
	_texto("Atualizado!", "versão %s" % str(manifesto.get("versao", "")))
	_entrar(PACOTE)

func _falhou() -> void:
	_texto("Não deu para baixar agora", "Abrindo a versão que já está no celular.")
	await get_tree().create_timer(1.5).timeout
	_entrar(_pacote_valido())

func _sem_internet() -> void:
	_entrar(_pacote_valido())

# último pacote baixado, se é desta base do APK
func _pacote_valido() -> String:
	var est := _estado()
	if est.get_value("pacote", "base", "") == base and FileAccess.file_exists(PACOTE):
		return PACOTE
	return ""

func _estado() -> ConfigFile:
	var est := ConfigFile.new()
	est.load(ESTADO)
	return est

func _versao_local() -> String:
	var est := _estado()
	if est.get_value("pacote", "base", "") == base and FileAccess.file_exists(PACOTE):
		return str(est.get_value("pacote", "versao", base))
	return base

func _entrar(pacote: String) -> void:
	if saindo:
		return
	saindo = true
	print("[atualização] base ", base, ", pacote: ", pacote if pacote != "" else "nenhum (versão do APK)")
	if http:
		http.cancel_request()
	if pacote != "" and not ProjectSettings.load_resource_pack(pacote, true):
		push_warning("Pacote de atualização não carregou: abrindo a versão do APK")
		DirAccess.remove_absolute(pacote)
	await get_tree().process_frame
	get_tree().change_scene_to_file(CENA_JOGO)

func _pular() -> void:
	if casca:
		if pc_id > 0 and not _casca_tem_jogo():
			_pc_entrar_embutido()
			return
		_casca_entrar()
		return
	_entrar(_pacote_valido())


# ================= APK casca: o jogo inteiro vem pela internet =================
func _casca_iniciar() -> void:
	saindo = false
	if tentar:
		tentar.visible = false
	barra.visible = false
	var inst := _casca_versao_instalada()
	_versao(inst)
	_texto("Procurando atualização…", "")
	var r = await _casca_pedir(url_conteudo + "?t=%d" % Time.get_unix_time_from_system(), "", 8.0)
	if r == null:
		_casca_sem_internet()
		return
	var m = JSON.parse_string((r as PackedByteArray).get_string_from_utf8())
	if typeof(m) != TYPE_DICTIONARY or not m.has("completo"):
		_casca_sem_internet()
		return
	conteudo = m
	var nova := str(m.get("versao", ""))
	_versao(nova if inst == "" or inst == nova else "%s → %s" % [inst, nova])
	var est := _casca_estado()
	var comp: Dictionary = m.completo
	var deltas: Array = m.get("deltas", [])
	if pc_id > 0 and int(str(comp.id)) <= pc_id:
		_pc_entrar_embutido() # PC: o jogo mais novo é o que veio no .exe
		return
	var tem_completo := str(est.get_value("c", "completo", "")) == str(comp.id) and FileAccess.file_exists(COMPLETO)
	var aplicados: Array = est.get_value("c", "deltas", []) if tem_completo else []
	var ponte := [] if tem_completo or pc_id > 0 else _casca_ponte(m, est)
	var ponte_falta: Array = []
	if not ponte.is_empty():
		tem_completo = true # o completo velho + a corrente velha = o completo novo
		ponte_falta = ponte[1]
	# os deltas são uma corrente: o que está no celular tem que ser o começo da lista do servidor
	var faltam: Array = []
	for i in deltas.size():
		if i < aplicados.size() and str(aplicados[i]) == str(deltas[i].versao) and FileAccess.file_exists(_casca_delta(deltas[i])):
			continue
		faltam = deltas.slice(i)
		aplicados = aplicados.slice(0, i)
		break
	total_bytes = 0
	feito_bytes = 0
	if not tem_completo:
		var feitas := int(est.get_value("c", "partes_ok", 0)) if str(est.get_value("c", "baixando", "")) == str(comp.id) else 0
		for i in range(feitas, comp.partes.size()):
			total_bytes += int(comp.partes[i].tamanho)
	for d in faltam:
		total_bytes += int(d.tamanho)
	for d in ponte_falta:
		total_bytes += int(d.tamanho)
	# espaço: o completo novo é montado do lado do velho (o velho só sai no fim, para dar para jogar se cair no meio),
	# então precisa caber o que falta baixar + uma parte solta + folga
	var precisa := total_bytes + 50 * 1024 * 1024
	if not tem_completo:
		var maior := 0
		for p in comp.partes:
			maior = maxi(maior, int(p.tamanho))
		precisa += maior
	var livre := _espaco_livre()
	if total_bytes > 0 and livre >= 0 and livre < precisa:
		_motivo = "espaco"
		_falta_mb = ceili((precisa - livre) / 1048576.0)
		_casca_falhou()
		return
	if total_bytes > 0:
		baixando = true
		barra.visible = true
		pular.visible = tem_completo or pc_id > 0 # PC: pula e abre o que já tem
		_texto("Baixando atualização…" if tem_completo else ("Baixando o jogo completo…" if FileAccess.file_exists(COMPLETO) else "Baixando o jogo (primeira vez)…"), "")
	if not tem_completo and not await _casca_baixar_completo(comp, est):
		_casca_falhou()
		return
	if not ponte.is_empty():
		# a corrente velha até o fim (cada delta que chega já vale: se cair no meio, abre a versão velha e continua depois)
		var feitos: Array = est.get_value("c", "deltas", [])
		for d in ponte_falta:
			if saindo:
				return
			if not await _casca_baixar(_casca_url_base() + str(d.arq), _casca_delta(d), str(d.sha256), int(d.tamanho)):
				_casca_falhou()
				return
			feito_bytes += int(d.tamanho)
			feitos.append(str(d.versao))
			est.set_value("c", "deltas", feitos)
			est.save(ESTADO_CONTEUDO)
		var b: Array = est.get_value("c", "base", [])
		b.append_array(feitos)
		est.set_value("c", "base", b)
		est.set_value("c", "base_bytes", ponte[2])
		est.set_value("c", "completo", str(comp.id))
		est.set_value("c", "deltas", [])
		est.save(ESTADO_CONTEUDO)
	for d in faltam:
		if saindo:
			return
		if not await _casca_baixar(_casca_url_base() + str(d.arq), _casca_delta(d), str(d.sha256), int(d.tamanho)):
			_casca_falhou()
			return
		feito_bytes += int(d.tamanho)
		aplicados.append(str(d.versao))
		est.set_value("c", "deltas", aplicados)
		est.save(ESTADO_CONTEUDO)
	baixando = false
	if saindo:
		return
	_limpar_deltas_velhos(aplicados + est.get_value("c", "base", []))
	_texto("Abrindo…", "versão %s" % str(m.get("versao", "")))
	_versao(str(m.get("versao", "")))
	_casca_entrar()

# completo em partes: baixa uma, confere, junta no completo.tmp e apaga (cabe em celular com pouco espaço)
func _casca_baixar_completo(comp: Dictionary, est: ConfigFile) -> bool:
	if str(est.get_value("c", "baixando", "")) != str(comp.id):
		est.set_value("c", "baixando", str(comp.id))
		est.set_value("c", "partes_ok", 0)
		est.set_value("c", "deltas", [])
		est.save(ESTADO_CONTEUDO)
		if FileAccess.file_exists(COMPLETO_TMP):
			DirAccess.remove_absolute(COMPLETO_TMP)
	var feitas := int(est.get_value("c", "partes_ok", 0))
	# o completo.tmp tem que ter exatamente as partes já juntadas; senão recomeça
	var esperado := 0
	for i in feitas:
		esperado += int(comp.partes[i].tamanho)
	var atual := FileAccess.open(COMPLETO_TMP, FileAccess.READ)
	var tam_atual := atual.get_length() if atual else 0
	atual = null
	if tam_atual != esperado:
		feitas = 0
		if FileAccess.file_exists(COMPLETO_TMP):
			DirAccess.remove_absolute(COMPLETO_TMP)
	for i in range(feitas, comp.partes.size()):
		if saindo:
			return false
		var p: Dictionary = comp.partes[i]
		if not await _casca_baixar(_casca_url_base() + str(p.arq), PARTE_TMP, str(p.sha256), int(p.tamanho)):
			return false
		var saida := FileAccess.open(COMPLETO_TMP, FileAccess.READ_WRITE if FileAccess.file_exists(COMPLETO_TMP) else FileAccess.WRITE)
		var entrada := FileAccess.open(PARTE_TMP, FileAccess.READ)
		if saida == null or entrada == null:
			return false
		saida.seek_end()
		while entrada.get_position() < entrada.get_length():
			saida.store_buffer(entrada.get_buffer(4 * 1024 * 1024))
		saida = null
		entrada = null
		DirAccess.remove_absolute(PARTE_TMP)
		feito_bytes += int(p.tamanho)
		est.set_value("c", "partes_ok", i + 1)
		est.save(ESTADO_CONTEUDO)
	if FileAccess.file_exists(COMPLETO):
		DirAccess.remove_absolute(COMPLETO)
	DirAccess.rename_absolute(COMPLETO_TMP, COMPLETO)
	est.set_value("c", "completo", str(comp.id))
	est.set_value("c", "baixando", "")
	est.set_value("c", "deltas", [])
	est.set_value("c", "base", [])
	est.set_value("c", "base_bytes", 0)
	est.save(ESTADO_CONTEUDO)
	return true

# ponte do completo velho para o novo: [deltas da corrente velha em ordem, os que faltam baixar, tamanho da base
# depois]; [] = sem ponte (baixa o completo novo inteiro)
func _casca_ponte(m: Dictionary, est: ConfigFile) -> Array:
	var pt = m.get("ponte")
	if not (pt is Dictionary) or not FileAccess.file_exists(COMPLETO):
		return []
	if str(pt.get("para", "")) != str(m.completo.id) or str(est.get_value("c", "completo", "")) != str(pt.get("completo", "")):
		return []
	var pds = pt.get("deltas", [])
	var feitos: Array = est.get_value("c", "deltas", [])
	if not (pds is Array) or pds.is_empty() or feitos.size() > pds.size():
		return []
	var falta: Array = []
	var soma := int(est.get_value("c", "base_bytes", 0))
	for i in pds.size():
		soma += int(pds[i].tamanho)
		if i < feitos.size():
			if str(feitos[i]) != str(pds[i].versao):
				return [] # corrente diferente da do servidor
			if FileAccess.file_exists(_casca_delta(pds[i])):
				continue
			return [] # delta sumiu do celular no meio da corrente
		falta.append(pds[i])
	if soma > BASE_MAX:
		return [] # cópias repetidas demais guardadas: hora de baixar o completo limpo
	return [pds, falta, soma]

# baixa um arquivo para destino e confere o sha256
func _casca_baixar(url: String, destino: String, sha: String, tamanho := 0) -> bool:
	if FileAccess.file_exists(destino):
		DirAccess.remove_absolute(destino)
	_tam_atual = tamanho
	var r = await _casca_pedir(url, destino, 0.0)
	_tam_atual = 0
	if r == null:
		return false
	if sha != "" and FileAccess.get_sha256(destino) != sha:
		DirAccess.remove_absolute(destino)
		_motivo = "defeito"
		return false
	return true

# um pedido HTTP; devolve o corpo (ou PackedByteArray vazio se foi para arquivo) ou null se falhou
func _casca_pedir(url: String, arquivo: String, espera: float):
	if http:
		http.queue_free()
	http = HTTPRequest.new()
	http.use_threads = true
	http.timeout = espera
	http.download_file = arquivo
	add_child(http)
	if http.request(url) != OK:
		return null
	var res: Array = await http.request_completed
	if res[0] != HTTPRequest.RESULT_SUCCESS or res[1] != 200:
		# não deu para gravar o arquivo: quase sempre é o armazenamento do celular cheio
		if res[0] == HTTPRequest.RESULT_DOWNLOAD_FILE_WRITE_ERROR or res[0] == HTTPRequest.RESULT_DOWNLOAD_FILE_CANT_OPEN:
			_motivo = "espaco"
		return null
	return res[3]

# onde ficam os arquivos: "url_base" do conteudo.json (ex.: balde da Oracle) ou a mesma pasta do conteudo.json
func _casca_url_base() -> String:
	var u := str(conteudo.get("url_base", ""))
	if u == "":
		u = url_conteudo.get_base_dir()
	return u if u.ends_with("/") else u + "/"

func _casca_delta(d: Dictionary) -> String:
	return PASTA_CONTEUDO + "delta-%s.pck" % str(d.versao)

# apaga deltas que não estão mais na corrente (o servidor juntou tudo num completo novo)
func _limpar_deltas_velhos(aplicados: Array) -> void:
	var dir := DirAccess.open(PASTA_CONTEUDO)
	if dir == null:
		return
	for f in dir.get_files():
		if f.begins_with("delta-") and f.ends_with(".pck") and not aplicados.has(f.trim_prefix("delta-").trim_suffix(".pck")):
			DirAccess.remove_absolute(PASTA_CONTEUDO + f)

# versão que já está no celular: o último delta aplicado, ou o completo
func _casca_versao_instalada() -> String:
	var est := _casca_estado()
	if not FileAccess.file_exists(COMPLETO):
		return ""
	var ds: Array = est.get_value("c", "deltas", [])
	return str(ds[-1]) if not ds.is_empty() else str(est.get_value("c", "completo", ""))

func _versao(v: String) -> void:
	if versao_rot:
		versao_rot.text = _en("versão " + v) if v != "" else ""

func _casca_estado() -> ConfigFile:
	var est := ConfigFile.new()
	est.load(ESTADO_CONTEUDO)
	return est

func _casca_falhou() -> void:
	baixando = false
	if saindo:
		return
	if pc_id > 0 and not _casca_tem_jogo():
		_texto("Não deu para baixar agora", "Abrindo a versão que já está no computador.")
		await get_tree().create_timer(1.5).timeout
		_pc_entrar_embutido()
		return
	if _motivo == "espaco":
		# fica parado com o aviso: abrir a versão velha sem dizer nada fazia parecer que o jogo não atualiza nunca
		var mb := _falta_mb if _falta_mb > 0 else 300
		_texto("Falta espaço no celular", "Libere uns %d MB (fotos, vídeos, apps) e toque em Tentar de novo." % mb)
		barra.visible = false
		tentar.visible = true
		pular.visible = _casca_tem_jogo()
		_motivo = ""
		_falta_mb = 0
		return
	if _casca_tem_jogo():
		var por_que := "O arquivo chegou com defeito. " if _motivo == "defeito" else ""
		_motivo = ""
		_texto("Não deu para baixar agora", por_que + "Abrindo a versão que já está no celular.")
		await get_tree().create_timer(1.5).timeout
		_casca_entrar()
	else:
		_texto("Não deu para baixar o jogo", "Confira a internet e toque em Tentar de novo.")
		barra.visible = false
		tentar.visible = true

# bytes livres onde o jogo guarda os arquivos (-1 = o aparelho não diz)
func _espaco_livre() -> int:
	DirAccess.make_dir_recursive_absolute(PASTA_CONTEUDO)
	var d := DirAccess.open(PASTA_CONTEUDO)
	return int(d.get_space_left()) if d else -1

func _casca_sem_internet() -> void:
	if pc_id > 0 and not _casca_tem_jogo():
		_pc_entrar_embutido()
		return
	if _casca_tem_jogo():
		_casca_entrar()
	else:
		_texto("Sem internet", "Na primeira vez o jogo precisa ser baixado. Conecte e toque em Tentar de novo.")
		tentar.visible = true

func _casca_tem_jogo() -> bool:
	var est := _casca_estado()
	var c := str(est.get_value("c", "completo", ""))
	if pc_id > 0 and int(c) <= pc_id:
		return false # PC: o baixado é mais velho que o .exe (baixou o zip novo): vale o do .exe
	return c != "" and FileAccess.file_exists(COMPLETO)

# PC: abre o jogo que veio dentro do .exe (e apaga um baixado mais velho, se tiver)
func _pc_entrar_embutido() -> void:
	var est := _casca_estado()
	if est.get_value("c", "completo", "") != "":
		est.set_value("c", "completo", "")
		est.set_value("c", "deltas", [])
		est.save(ESTADO_CONTEUDO)
		DirAccess.remove_absolute(COMPLETO)
	_versao(str(pc_id))
	_entrar("")

# carrega o completo e os deltas na ordem (cada um por cima do anterior) e abre o jogo
func _casca_entrar() -> void:
	if saindo:
		return
	saindo = true
	baixando = false
	if http:
		http.cancel_request()
	var est := _casca_estado()
	var ok := ProjectSettings.load_resource_pack(COMPLETO, true)
	for v in est.get_value("c", "base", []) + est.get_value("c", "deltas", []):
		var f := PASTA_CONTEUDO + "delta-%s.pck" % str(v)
		if ok and FileAccess.file_exists(f):
			ok = ProjectSettings.load_resource_pack(f, true)
	print("[atualização] casca: completo ", est.get_value("c", "completo", ""), ", base ", est.get_value("c", "base", []).size(), ", deltas ", est.get_value("c", "deltas", []), ", ok ", ok)
	if not ok or not ResourceLoader.exists(CENA_JOGO):
		# pacote estragado: apaga e baixa de novo
		est.set_value("c", "completo", "")
		est.save(ESTADO_CONTEUDO)
		DirAccess.remove_absolute(COMPLETO)
		_texto("O jogo baixado veio com defeito", "Toque em Tentar de novo para baixar outra vez.")
		saindo = false
		tentar.visible = true
		return
	await get_tree().process_frame
	get_tree().change_scene_to_file(CENA_JOGO)

# ---------- tela ----------
func _montar_tela() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	var fundo := ColorRect.new()
	fundo.color = Color(0.05, 0.06, 0.09)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(fundo)
	# capa sem cache: se o pacote trouxer outra capa, o jogo usa a nova. André 2026-11-14: o APK casca leva também a capa
	# Age of Embers (export_presets.cfg), senão a tela de atualização mostrava a do Aethra
	# André 2026-12-24: sem a ruiva; a tela de atualização mostra o símbolo pronto, igual ao fim da abertura (abertura_simbolo.gd)
	var arq := "res://ui/capa_age_of_embers.jpg" if ResourceLoader.exists("res://ui/capa_age_of_embers.jpg") else "res://ui/capa_aethra.jpg"
	if ResourceLoader.exists("res://ui/capa_simbolo.jpg"):
		arq = "res://ui/capa_simbolo.jpg"
	var tex = ResourceLoader.load(arq, "", ResourceLoader.CACHE_MODE_IGNORE)
	if tex is Texture2D:
		var capa := TextureRect.new()
		capa.texture = tex
		capa.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		capa.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		capa.set_anchors_preset(Control.PRESET_FULL_RECT)
		add_child(capa)
	# André 2026-12-24 ("bota só as estrelinhas flutuando"): brasas subindo devagar por cima do símbolo, como na abertura
	add_child(BrasasSubindo.new())
	var sombra := ColorRect.new()
	sombra.color = Color(0, 0, 0, 0.45)
	sombra.anchor_left = 0
	sombra.anchor_right = 1
	sombra.anchor_top = 0.80 # abaixo do nome do jogo (a 0.72 a faixa cortava o "Age of Embers")
	sombra.anchor_bottom = 1
	add_child(sombra)
	var caixa := VBoxContainer.new()
	caixa.anchor_left = 0.25
	caixa.anchor_right = 0.75
	caixa.anchor_top = 0.76
	caixa.anchor_bottom = 0.97
	caixa.alignment = BoxContainer.ALIGNMENT_CENTER
	caixa.add_theme_constant_override("separation", 6)
	add_child(caixa)
	aviso = _rotulo(22, TEXTO)
	caixa.add_child(aviso)
	barra = ProgressBar.new()
	barra.custom_minimum_size = Vector2(0, 14)
	barra.show_percentage = false
	barra.visible = false
	var trilho := StyleBoxFlat.new()
	trilho.bg_color = Color(0, 0, 0, 0.6)
	trilho.border_color = Color(OURO, 0.6)
	trilho.set_border_width_all(1)
	trilho.set_corner_radius_all(7)
	var cheio := StyleBoxFlat.new()
	cheio.bg_color = OURO
	cheio.set_corner_radius_all(7)
	barra.add_theme_stylebox_override("background", trilho)
	barra.add_theme_stylebox_override("fill", cheio)
	caixa.add_child(barra)
	detalhe = _rotulo(15, Color(TEXTO, 0.75))
	caixa.add_child(detalhe)
	pular = Button.new()
	pular.text = _en("Jogar sem atualizar")
	pular.flat = true
	pular.visible = false
	pular.add_theme_color_override("font_color", Color(TEXTO, 0.7))
	pular.add_theme_font_size_override("font_size", 14)
	pular.pressed.connect(_pular)
	pular.anchor_left = 1
	pular.anchor_right = 1
	pular.anchor_top = 1
	pular.anchor_bottom = 1
	pular.offset_left = -200
	pular.offset_top = -44
	pular.offset_right = -16
	pular.offset_bottom = -12
	add_child(pular)
	tentar = Button.new()
	tentar.text = _en("Tentar de novo")
	tentar.visible = false
	tentar.add_theme_font_size_override("font_size", 18)
	tentar.custom_minimum_size = Vector2(220, 44)
	tentar.pressed.connect(_casca_iniciar)
	caixa.add_child(tentar)
	versao_rot = _rotulo(14, Color(TEXTO, 0.7))
	versao_rot.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	versao_rot.anchor_top = 1
	versao_rot.anchor_bottom = 1
	versao_rot.offset_left = 16
	versao_rot.offset_top = -34
	versao_rot.offset_right = 400
	versao_rot.offset_bottom = -10
	add_child(versao_rot)

func _rotulo(tam: int, cor: Color) -> Label:
	var l := Label.new()
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.add_theme_font_size_override("font_size", tam)
	l.add_theme_color_override("font_color", cor)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	l.add_theme_constant_override("shadow_offset_x", 1)
	l.add_theme_constant_override("shadow_offset_y", 2)
	return l

func _texto(a: String, b: String) -> void:
	print("[atualização] ", a, " ", b) # aparece no logcat
	aviso.text = _en(a)
	detalhe.text = _en(b)

# Inglês da abertura (André 2026-11-15: jogando em inglês, a tela de atualização vinha em português). Este arquivo não
# pode carregar o idioma.gd do jogo (a versão velha ficaria no cache), então o inglês daqui mora aqui mesmo. Lê a
# escolha das Configurações (user://config.cfg, a mesma do idioma.gd); sem escolha, o idioma do celular.
const EN := {"Procurando atualização…": "Checking for updates…", "Tem um APK novo do jogo": "There's a new game APK",
	"Baixe o APK mais recente para receber as próximas atualizações.": "Get the latest APK to keep receiving updates.",
	"Baixando atualização…": "Downloading update…", "Conferindo…": "Checking…", "Atualizado!": "Updated!",
	"Não deu para baixar agora": "Couldn't download right now", "Abrindo a versão que já está no celular.": "Opening the version already on your phone.",
	"Abrindo a versão que já está no computador.": "Opening the version already on your computer.",
	"Baixando o jogo (primeira vez)…": "Downloading the game (first time)…", "Baixando o jogo completo…": "Downloading the full game…", "Abrindo…": "Opening…",
	"Não deu para baixar o jogo": "Couldn't download the game", "Confira a internet e toque em Tentar de novo.": "Check your internet and tap Try again.",
	"Sem internet": "No internet", "Na primeira vez o jogo precisa ser baixado. Conecte e toque em Tentar de novo.": "The first time, the game needs to download. Connect and tap Try again.",
	"O jogo baixado veio com defeito": "The download was corrupted", "Toque em Tentar de novo para baixar outra vez.": "Tap Try again to download it again.",
	"Falta espaço no celular": "Your phone is out of space",
	"O arquivo chegou com defeito. Abrindo a versão que já está no celular.": "The file arrived corrupted. Opening the version already on your phone.",
	"Jogar sem atualizar": "Play without updating", "Tentar de novo": "Try again", "versão": "version", "de": "of", "parado": "stalled"}
var _ingles = null
func _en(t: String) -> String:
	if _ingles == null:
		var cfg := ConfigFile.new()
		cfg.load("user://config.cfg")
		var c := str(cfg.get_value("idioma", "codigo", ""))
		_ingles = c == "en" or (c == "" and OS.get_locale_language() == "en")
	if not _ingles or t == "":
		return t
	if EN.has(t):
		return EN[t]
	if t.begins_with("Libere uns "): # "Libere uns N MB (...) e toque em Tentar de novo."
		return "Free up about %s MB (photos, videos, apps) and tap Try again." % t.get_slice(" ", 2)
	if t.begins_with("versão "):
		return "version " + t.substr(7)
	return t

# velocidade do download e quanto falta (André 2026-11-12: "mostrar quanto já foi, quanto falta e a velocidade, só
# para ter noção se está baixando"): mede a cada meio segundo e suaviza; parado 5 s mostra "parado" (internet caiu)
var _vel := -1.0 # bytes/s
var _vel_t := 0
var _vel_b := 0
var _vel_parado := 0
func _velocidade(agora: int) -> String:
	var t := Time.get_ticks_msec()
	if _vel < 0.0 or agora < _vel_b:
		_vel = 0.0
		_vel_t = t
		_vel_b = agora
		_vel_parado = t
		return ""
	if t - _vel_t >= 500:
		var v := float(agora - _vel_b) * 1000.0 / float(t - _vel_t)
		_vel = v if _vel <= 0.0 else lerpf(_vel, v, 0.3)
		if agora > _vel_b:
			_vel_parado = t
		_vel_t = t
		_vel_b = agora
	if t - _vel_parado > 5000:
		return "\nparado, esperando a internet…"
	if _vel <= 0.0:
		return ""
	var falta := int(float(total_bytes - agora) / _vel)
	return "\n%s/s · falta %s" % [_mb(int(_vel)), ("%d min %02d s" % [falta / 60, falta % 60]) if falta >= 60 else "%d s" % falta]

static func _mb(bytes: int) -> String:
	return "%.1f MB" % (bytes / 1048576.0)


# brasas que sobem e piscam (tela "Procurando atualização…"), desenhadas sem textura, somando luz
class BrasasSubindo extends Control:
	var _b: Array = [] # [x 0..1, y 0..1, velocidade, tamanho, fase, alfa]
	var _t := 0.0
	func _ready() -> void:
		# já dentro da tela, só as âncoras deixavam o tamanho em 0 e nenhuma brasa aparecia
		set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		var m := CanvasItemMaterial.new()
		m.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
		material = m
		var r := RandomNumberGenerator.new()
		r.seed = 11
		for i in 70:
			_b.append([r.randf(), r.randf(), 0.025 + r.randf() * 0.055, 1.0 + r.randf() * 1.4, r.randf() * 6.0, 0.35 + r.randf() * 0.6])
	func _process(dt: float) -> void:
		_t += minf(dt, 0.1)
		queue_redraw()
	func _draw() -> void:
		var tam := size
		var u := tam.y / 720.0
		for e in _b:
			var y := fposmod(e[1] - _t * e[2], 1.0) * tam.y
			var x: float = e[0] * tam.x + sin(_t * 0.8 + e[4]) * 20.0 * u
			var a: float = e[5] * (0.6 + 0.4 * sin(_t * 5.0 + e[4]))
			var r: float = e[3] * u
			draw_circle(Vector2(x, y), r * 5.0, Color(1.0, 0.35, 0.05, a * 0.12))
			draw_circle(Vector2(x, y), r * 2.2, Color(1.0, 0.6, 0.2, a * 0.45))
			draw_circle(Vector2(x, y), r, Color(1.0, 0.97, 0.85, a))
