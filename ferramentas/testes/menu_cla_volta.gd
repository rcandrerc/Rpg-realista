extends SceneTree
# Aba Clã volta sem refazer (André 2026-12-25, Poco: abrir a aba Clã levava 300-450 ms toda vez). Indo para outra aba, o
# atualizar esconde os blocos do clã (menu._cla_esconder) em vez de jogar fora; voltando, montar_cla usa os mesmos blocos.
# Confere: (1) os blocos que voltam são os mesmos e aparecem todos; (2) escondidos não contam no tamanho da coluna;
# (3) um membro que mudou é refeito e os outros ficam; (4) o clã trocado (outro clã) refaz e tira os escondidos velhos;
# (5) voltar custa bem menos que fazer do zero.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/menu_cla_volta.gd   (CI: scripts-godot.yml)
var m
var falhas := 0
func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)
func esperar(k: int) -> void:
	for i in k:
		await process_frame
const FALSO := """extends Node
var P
var menu
var hud
var tempo := 0.0
var teste := false
var online = null
var heroi = null
var chat = null
var visual := "ruiva"
func modelo(_a = null, _b = null): return Node3D.new()
func on(): return true
func rede(_a, _b = null): pass
func aviso(_t = ""): pass
"""
func _initialize() -> void:
	root.size = Vector2i(720, 1280)
	var fundo := ColorRect.new()
	fundo.color = Color(0.12, 0.13, 0.11)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(fundo)
	var sc := GDScript.new()
	sc.source_code = FALSO
	sc.reload()
	m = Node.new()
	m.set_script(sc)
	root.add_child(m)
	m.hud = m
	m.P = load("res://progresso.gd").new()
	m.menu = load("res://menu.gd").new(m)
	m.add_child(m.menu)
	await esperar(10)
	m.P.prog["nivel"] = 72
	m.P.ver_clas = true
	m.menu._vc = [
		{"id": "geada", "n": "Frost Wolves", "raca": "Geada", "nv": 6, "membros": []},
		{"id": "chama", "n": "Flame Guard", "raca": "Chama", "nv": 5, "membros": [
			{"id": "dario", "nome": "Dario", "nv": 64, "lider": 1, "mundo": 1},
			{"id": "cecilia", "nome": "Cecília", "nv": 58, "mundo": 1},
			{"id": "lia", "nome": "Lia", "nv": 55, "mundo": 1},
			{"id": "rn1", "nome": "Tomás Brasa", "nv": 49, "mundo": 1, "fn": "Farmar recurso"},
			{"id": "rn2", "nome": "Íris Fogo", "nv": 47, "fn": "Caçar"}]},
		{"id": "geada2", "n": "Gray Blades", "raca": "Geada", "nv": 4, "membros": []},
		{"id": "geada3", "n": "Ice Ravens", "raca": "Geada", "nv": 3, "membros": []},
		{"id": "geada4", "n": "Winter Fangs", "raca": "Geada", "nv": 4, "membros": []}]
	m.menu._vc_sel = "chama"
	m.P.cla = {"n": "Brasil", "nv": 4, "max": 4, "cofre": 6200, "semana": 900, "prox": 3600000, "base": {"nv": 2, "x": 40, "z": 30, "tem": "Paliçada", "centro": 12, "raio": 30},
		"m": [], "eu": {"nome": "Yukmei", "nv": 72}, "clas": [{"n": "Flame Guard", "nv": 5, "raca": "Chama", "lider": "Dario", "nvLider": 64, "recrutas": 4, "membros": ["Cecília (Nv 58)", "Lia (Nv 55)"]}],
		"sobe": {"nv": 5, "lider": 50, "ouro": 10000, "itens": [
			{"k": "barra_aco", "nome": "Barra de Aço", "n": 40, "tem": 40},
			{"k": "cristal", "nome": "Cristal", "n": 20, "tem": 7},
			{"k": "alma_geada", "nome": "Fragmento de Alma Geada", "n": 80, "tem": 35}]}}
	var vb := VBoxContainer.new()
	var jan := PanelContainer.new()
	jan.custom_minimum_size = Vector2(680, 0)
	root.add_child(jan)
	jan.add_child(vb)
	m.menu.conteudo = vb
	var R = load("res://progresso.gd").new()

	R.prog["nivel"] = 64
	R.prog["ouro"] = 18250
	R.cla = {"n": "Flame Guard", "nv": 5, "max": 5, "cofre": 0, "semana": 2400, "prox": 190000000, "perto": false, "bot": 1,
		"eu": {"nome": "Dario", "nv": 64, "x": 410, "z": -220, "fz": "A caminho do spot", "hp": 2100, "hpM": 2400, "mp": 300, "mpM": 420, "vg": 80, "vgM": 164, "morto": 0},
		"sobe": {"nv": 6, "lider": 55, "ouro": 20000, "itens": [{"k": "barra_ferro", "nome": "Barra de ferro", "n": 80, "tem": 40}, {"k": "lenha", "nome": "Lenha", "n": 300, "tem": 120}]},
		"m": [
			{"id": "cecilia", "nome": "Cecília", "tier": "Membro", "nv": 58, "sem": 0, "on": 1, "fn": {"k": "grind"}, "hp": 1700, "hpM": 1900, "mp": 200, "mpM": 260, "vg": 60, "vgM": 158, "morto": 0, "fz": "Caçando"},
			{"id": "lia", "nome": "Lia Brasa", "tier": "Membro", "nv": 55, "sem": 0, "on": 1, "fn": {"k": "recurso", "r": "ferro"}, "hp": 1500, "hpM": 1500, "mp": 180, "mpM": 240, "vg": 30, "vgM": 155, "morto": 0, "fz": "Minerando ferro"},
			{"id": "rn1", "nome": "Tomás Brasa", "tier": "Veterano", "nv": 49, "sem": 700, "on": 1, "fn": {"k": "livre"}, "hp": 900, "hpM": 1300, "mp": 100, "mpM": 200, "vg": 10, "vgM": 149, "morto": 0, "fz": "Descansando"},
			{"id": "rn2", "nome": "Íris Fogo", "tier": "Recruta", "nv": 47, "sem": 500, "on": 0, "fn": {"k": "grind"}}],
		"bauCla": {"barra_ferro": 40, "lenha": 120, "pedra": 80}, "plantas": [], "arvores": [], "veic": {"carrinho": 0, "mercante": 0},
		"funcoes": [{"id": "livre", "nome": "Livre"}, {"id": "grind", "nome": "Grind"}, {"id": "recurso", "nome": "Farmar recurso"}], "recursos": [{"k": "ferro", "nome": "Ferro"}],
		"tiers": [], "rec": {}, "log": [], "dep": [100, 1000], "clas": [], "base": {"nv": 3, "x": 410, "z": -220, "tem": "Muro", "taxa": 500, "centro": 14, "raio": 34, "prox": 300000000, "atraso": 0, "lotes": []}, "jantar": null, "baseNiveis": []}
	m.menu.P_rec = R
	m.menu.ver_rec = {"id": "dario", "nome": "Dario", "de": "cla", "mundo": true, "cla": true}
	# como o atualizar faz indo para outra aba: blocos do clã escondidos, o resto sai, a outra aba entra
	var outra_aba := func():
		for c in vb.get_children():
			if c.has_meta("cla_chave"):
				m.menu._cla_esconder(c)
			else:
				vb.remove_child(c)
				c.free()
		var x := Label.new()
		x.text = "outra aba"
		vb.add_child(x)
	var limpar := func():
		for c in vb.get_children():
			vb.remove_child(c)
			c.free()
	var blocos := func() -> Array:
		var r := []
		for c in vb.get_children():
			if c.has_meta("cla_chave"):
				r.append(c)
		return r
	# aquece (primeira vez carrega cenas e fontes)
	m.menu.montar_cla()
	await esperar(2)
	limpar.call()
	var t0 := Time.get_ticks_usec()
	m.menu.montar_cla()
	var zero := Time.get_ticks_usec() - t0
	await esperar(2)
	var antes: Array = blocos.call()
	ok(antes.size() >= 8, "a aba Clã tem blocos (%d)" % antes.size())
	var alto_cla := vb.get_combined_minimum_size().y
	outra_aba.call()
	await esperar(2)
	var alto_outra := vb.get_combined_minimum_size().y
	ok(alto_outra < 60.0 and alto_outra < alto_cla, "escondidos não contam no tamanho (%.0f na outra aba, %.0f no clã)" % [alto_outra, alto_cla])
	# volta: a outra aba sai (atualizar) e o clã monta
	for c in vb.get_children():
		if not c.has_meta("cla_chave"):
			vb.remove_child(c)
			c.free()
	t0 = Time.get_ticks_usec()
	m.menu.montar_cla()
	var volta := Time.get_ticks_usec() - t0
	var depois: Array = blocos.call()
	var iguais := 0
	for c in depois:
		if c in antes:
			iguais += 1
	ok(iguais == antes.size() and depois.size() == antes.size(), "voltando, os mesmos blocos (%d de %d)" % [iguais, antes.size()])
	var todos_vis := true
	for c in depois:
		if not c.visible or c.has_meta("cla_escondido"):
			todos_vis = false
	ok(todos_vis, "voltando, todos aparecem")
	await esperar(2)
	ok(absf(vb.get_combined_minimum_size().y - alto_cla) < 1.0, "mesmo tamanho de antes (%.0f)" % vb.get_combined_minimum_size().y)
	ok(volta * 3 < zero, "voltar custa bem menos que fazer do zero (%.1f ms contra %.1f)" % [volta / 1000.0, zero / 1000.0])
	print("MENU_CLA_VOLTA zero %.1f ms, volta %.1f ms" % [zero / 1000.0, volta / 1000.0])
	# um membro muda enquanto outra aba está aberta: só ele é refeito
	antes = blocos.call()
	outra_aba.call()
	R.cla.m[3]["nv"] = 48
	for c in vb.get_children():
		if not c.has_meta("cla_chave"):
			vb.remove_child(c)
			c.free()
	m.menu.montar_cla()
	depois = blocos.call()
	var novos := 0
	for c in depois:
		if not (c in antes):
			novos += 1
	ok(novos >= 1 and novos <= 2 and depois.size() == antes.size(), "membro mudado: %d bloco(s) refeito(s), o resto ficou" % novos)
	# outro clã: os escondidos que não servem saem
	antes = blocos.call()
	outra_aba.call()
	R.cla["n"] = "Outro Nome"
	R.cla["cofre"] = 99
	for c in vb.get_children():
		if not c.has_meta("cla_chave"):
			vb.remove_child(c)
			c.free()
	m.menu.montar_cla()
	await esperar(2)
	var sobra := 0
	for c in vb.get_children():
		if c.has_meta("cla_escondido") or not c.visible:
			sobra += 1
	ok(sobra == 0, "clã mudado: nenhum escondido velho sobrou (%d)" % sobra)
	print("MENU_CLA_VOLTA falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)
