extends Control
# Atualização dentro do app (André 2026-12-04: "atualizar em cima como no Age of Embers"). Ao abrir, olha o
# conteudo.json do release "teste-tripo"; se a versão lá for mais nova que a do APK e a já baixada, baixa o
# conteudo.pck (o app inteiro, sem o motor) para user:// e abre por ele. Sem internet abre o que já tem.
# Regra para o conteúdo novo: não usar class_name novo (o motor só registra os do APK); use preload.

const BASE := "https://github.com/rcandrerc/Rpg-realista/releases/download/teste-tripo/"
const PCK := "user://conteudo.pck"
const CFG := "user://conteudo.cfg"

var versao_apk := 0
var versao_pck := 0
var http: HTTPRequest
var texto: Label
var barra: ProgressBar
var baixando := false

func _ready() -> void:
	versao_apk = int(FileAccess.get_file_as_string("res://versao.txt").strip_edges()) if FileAccess.file_exists("res://versao.txt") else 0
	var cfg := ConfigFile.new()
	if cfg.load(CFG) == OK and FileAccess.file_exists(PCK):
		versao_pck = int(cfg.get_value("conteudo", "versao", 0))
	_tela()
	http = HTTPRequest.new()
	http.timeout = 8.0
	add_child(http)
	http.request_completed.connect(_manifesto)
	if http.request(BASE + "conteudo.json?t=%d" % Time.get_unix_time_from_system()) != OK:
		_abrir()

func _tela() -> void:
	var fundo := ColorRect.new()
	fundo.color = Color(0.1, 0.088, 0.072)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(fundo)
	var caixa := VBoxContainer.new()
	caixa.set_anchors_preset(Control.PRESET_CENTER)
	caixa.custom_minimum_size = Vector2(560, 0)
	caixa.position = Vector2(-280, -40)
	add_child(caixa)
	texto = Label.new()
	texto.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	texto.add_theme_font_size_override("font_size", 26)
	texto.add_theme_color_override("font_color", Color(1, 0.92, 0.7))
	texto.text = "Procurando atualização..."
	caixa.add_child(texto)
	barra = ProgressBar.new()
	barra.custom_minimum_size = Vector2(560, 26)
	barra.visible = false
	caixa.add_child(barra)

func _manifesto(res: int, cod: int, _h: PackedStringArray, corpo: PackedByteArray) -> void:
	var m = JSON.parse_string(corpo.get_string_from_utf8()) if res == HTTPRequest.RESULT_SUCCESS and cod == 200 else null
	if not (m is Dictionary) or int(m.get("versao", 0)) <= max(versao_apk, versao_pck):
		_abrir()
		return
	var nova := int(m.versao)
	texto.text = "Baixando atualização %d..." % nova
	barra.visible = true
	baixando = true
	http.request_completed.disconnect(_manifesto)
	http.request_completed.connect(_pacote.bind(nova))
	http.timeout = 0.0
	http.download_file = PCK + ".novo"
	if http.request(BASE + str(m.get("pck", "conteudo.pck"))) != OK:
		_abrir()

func _process(_dt: float) -> void:
	if baixando and http.get_body_size() > 0:
		barra.value = 100.0 * http.get_downloaded_bytes() / http.get_body_size()

func _pacote(res: int, cod: int, _h: PackedStringArray, _corpo: PackedByteArray, nova: int) -> void:
	baixando = false
	if res == HTTPRequest.RESULT_SUCCESS and cod == 200:
		DirAccess.rename_absolute(PCK + ".novo", PCK)
		var cfg := ConfigFile.new()
		cfg.set_value("conteudo", "versao", nova)
		cfg.save(CFG)
		versao_pck = nova
	else:
		DirAccess.remove_absolute(PCK + ".novo")
	_abrir()

func _abrir() -> void:
	# pacote baixado só vale se for mais novo que o APK (APK novo instalado por cima ganha)
	if versao_pck > versao_apk and FileAccess.file_exists(PCK):
		if not ProjectSettings.load_resource_pack(PCK, true):
			DirAccess.remove_absolute(PCK)
	texto.text = "Abrindo..."
	await get_tree().process_frame
	get_tree().change_scene_to_file("res://main.tscn")
