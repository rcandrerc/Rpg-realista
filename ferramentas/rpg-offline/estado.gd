extends RefCounted
# Estado da partida (salvo em user://save.json): personagem, mochila, baú, equipamento, progresso.
# Tudo estático: const E = preload("res://estado.gd")  ->  E.s.nivel, E.dar_item(...), E.stats()
const D = preload("res://dados.gd")
const ARQ := "user://save.json"
const MOCHILA_MAX := 60
const BAU_MAX := 240

static var s := {}
static var _stats_cache := {}
static var _sujo := true
static var avisos: Array = [] # mensagens para o HUD mostrar
static var sugestoes: Array = []  # peças melhores que a vestida, para o cartão "Vestir agora?"
static var rng := RandomNumberGenerator.new()

static func novo() -> void:
	s = {
		"v": 1, "nivel": 1, "xp": 0.0, "ouro": 50, "hp": -1.0, "mp": -1.0,
		"pontos": 0, "attr": {"for": 0, "vit": 0, "des": 0, "int": 0},
		"mochila": [], "bau": [], "equip": {},
		"coleta": {"mineracao": [1, 0.0], "corte": [1, 0.0], "colheita": [1, 0.0]},
		"mundo": 0, "lugar": "vila", "mundos_abertos": 1, "masmorras": {}, # tier -> melhor andar vencido
		"chefes": {}, "abates": 0, "tempo": 0.0, "tesouros": {}, "missao": 0, "missao_prog": 0, "cacadas": {}, "aparencia": {"cabelo": "", "roupa": "curto", "cor_roupa": "red"},
		"barras": ["", "", ""], "buff_xp": 0.0, "bestiario": {}, "conquistas": {}, "dica": 0, "pet": "", "pets": [], "mestre": 0, "mestre_xp": 0.0, "diario": {"dia": "", "seq": 0}, "contas": {},
	}
	dar_equip(gerar_equip("espada", 1, 0, 0))
	dar_equip(gerar_equip("cajado", 1, 0, 0))
	dar_equip(gerar_equip("montante", 1, 0, 0))
	dar_equip(gerar_equip("adagas", 1, 0, 0))
	equipar_da_mochila(0)
	dar_item("pocao_vida", 10)
	dar_item("pocao_mana", 5)
	_sujo = true

static func carregar() -> bool:
	if not FileAccess.file_exists(ARQ):
		return false
	var t = JSON.parse_string(FileAccess.get_file_as_string(ARQ))
	if not (t is Dictionary) or not t.has("nivel"):
		return false
	s = t
	novo_campos()
	_sujo = true
	return true

# campos que vieram em versões novas
static func novo_campos() -> void:
	var base := {"buff_xp": 0.0, "chefes": {}, "masmorras": {}, "abates": 0, "tempo": 0.0, "mundos_abertos": 1, "tesouros": {}, "missao": 0, "missao_prog": 0, "cacadas": {}, "bestiario": {}, "conquistas": {}, "dica": 99, "pet": "", "pets": [], "mestre": 0, "mestre_xp": 0.0, "diario": {"dia": "", "seq": 0}, "contas": {}}
	for k in base:
		if not s.has(k):
			s[k] = base[k]
	# montante (2026-12-07): quem já jogava ganha um para experimentar
	if not s.has("montante_dado"):
		s["montante_dado"] = true
		var tem := false
		for it in s.get("mochila", []):
			if it is Dictionary and it.get("base", "") == "montante":
				tem = true
		if not tem and s.has("mochila"):
			s.mochila.append(gerar_equip("montante", maxi(1, int(s.get("nivel", 1)) - 2), 1))
	# adagas (2026-12-08): quem já jogava ganha um par
	if not s.get("adagas_dado", false) and s.has("mochila"):
		s["adagas_dado"] = true
		s.mochila.append(gerar_equip("adagas", maxi(1, int(s.get("nivel", 1)) - 2), 1))
	# relíquias (2026-12-08): quem já venceu chefes ganha a relíquia de cada um
	if not s.get("reliq_dado", false) and s.has("chefes"):
		s["reliq_dado"] = true
		var rq_t: Dictionary = s.get("reliquias", {})
		for i in D.MUNDOS.size():
			if int(s.chefes.get(str(i), 0)) > 0:
				for r in D.RELIQUIAS:
					if r[2] == D.MUNDOS[i].chefe and int(rq_t.get(r[0], 0)) <= 0:
						rq_t[r[0]] = 1
		s["reliquias"] = rq_t
		if not rq_t.is_empty() and s.get("reliq_eq", []).is_empty():
			s["reliq_eq"] = [rq_t.keys()[0]]
	s.nivel = int(s.nivel)
	s.ouro = int(s.ouro)
	s.pontos = int(s.pontos)

static func salvar() -> void:
	var f := FileAccess.open(ARQ + ".tmp", FileAccess.WRITE)
	if f == null:
		return
	s["salvo_em"] = Time.get_unix_time_from_system()
	f.store_string(JSON.stringify(s))
	f.close()
	DirAccess.rename_absolute(ARQ + ".tmp", ARQ)

static func tem_save() -> bool:
	return FileAccess.file_exists(ARQ)

static func aviso(t: String, cor := Color(1, 0.92, 0.7), it = null) -> void:
	avisos.append([t, cor, it])

# ---------------- itens ----------------
# concordância: "Botas Etéreas", "Espada Vulcânica", "Luvas Lendárias"
const _GENERO := {"espada": "f", "luvas": "fp", "calca": "fp", "botas": "fp"}  # montante: masculino
const _FLEXAO := {"Etéreo": ["Etérea", "Etéreas"], "Vulcânico": ["Vulcânica", "Vulcânicas"], "Silvestre": ["Silvestre", "Silvestres"],
	"Lendário": ["Lendária", "Lendárias"], "Ancestral": ["Ancestral", "Ancestrais"], "Sagrado": ["Sagrada", "Sagradas"]}
static func _concordar(base: String, n: String) -> String:
	var g: String = _GENERO.get(base, "m")
	if g == "m":
		return n
	var p := n.split(" ")
	for i in p.size():
		if _FLEXAO.has(p[i]):
			p[i] = _FLEXAO[p[i]][0 if g == "f" else 1]
	return " ".join(p)

static func nome_item(it: Dictionary) -> String:
	if it.get("eq", false):
		var n: String = _concordar(String(it.get("base", "")), String(it.nome))
		if int(it.get("up", 0)) > 0:
			n += " +%d" % int(it.up)
		return n
	return D.ITENS[it.id].nome if D.ITENS.has(it.id) else it.id

# ícone pintado do item (mesmos do jogo 3D) e a tinta para diferenciar o tier
const ICONE_EQUIP := {"espada": "espada", "montante": "espada", "adagas": "espada", "cajado": "cajado", "elmo": "chapeu_aco", "peito": "peitoral_aco", "luvas": "couro",
	"calca": "calca_aco", "botas": "botas_aco", "anel": "reliquia_epica", "amuleto": "colar"}
const ICONE_ITEM := {"minerio_cobre": ["minerio_cobre", Color(1, 1, 1)], "minerio_ferro": ["minerio_ferro", Color(1, 1, 1)],
	"minerio_prata": ["pedra", Color(0.95, 0.97, 1.1)], "minerio_ouro": ["pedra", Color(1.3, 1.1, 0.45)],
	"minerio_obsidiana": ["carvao", Color(0.85, 0.7, 1.1)], "minerio_cristal": ["cristal", Color(1, 1, 1)],
	"barra_cobre": ["barra_cobre", Color(1, 1, 1)], "barra_ferro": ["barra_ferro", Color(1, 1, 1)], "barra_prata": ["barra_aco", Color(1, 1, 1)],
	"barra_ouro": ["barra_cobre", Color(1.25, 1.1, 0.45)], "barra_obsidiana": ["barra_ferro", Color(0.85, 0.6, 1.1)], "barra_cristal": ["barra_aco", Color(0.9, 0.75, 1.3)],
	"essencia": ["alma_geada", Color(1, 1, 1)], "medalha_arena": ["fragmento", Color(1.4, 1.1, 0.4)], "runa": ["runa_lendaria", Color(1, 1, 1)],
	"pocao_vida": ["pocao", Color(1, 1, 1)], "pocao_vida_g": ["pocao", Color(1.15, 0.9, 0.9)], "pocao_mana": ["pocao_mana", Color(1, 1, 1)], "elixir_xp": ["pocao_xp", Color(1, 1, 1)],
	"mapa_tesouro": ["tomo", Color(1, 1, 1)], "kit_acampar": ["lenha", Color(1.1, 0.8, 0.6)],
	"oleo_chama": ["pocao", Color(1.4, 0.75, 0.35)], "oleo_eco": ["pocao_mana", Color(0.85, 1.0, 1.3)], "oleo_trovao": ["pocao_xp", Color(1.2, 1.15, 0.6)], "oleo_geada": ["pocao_mana", Color(0.7, 1.1, 1.4)],
	"peixe_lambari": ["lambari", Color(1, 1, 1)], "peixe_tilapia": ["tilapia", Color(1, 1, 1)], "peixe_robalo": ["robalo", Color(1, 1, 1)],
	"prato_peixe": ["peixe_assado", Color(1, 1, 1)], "prato_sopa": ["sopa_legumes", Color(1, 1, 1)], "prato_ensopado": ["ensopado", Color(1, 1, 1)],
	"prato_moqueca": ["ensopado", Color(1.2, 0.85, 0.7)], "prato_banquete": ["torta_abobora", Color(1.25, 1.1, 0.6)],
	"frutas": ["frutas", Color(1, 1, 1)], "concha": ["concha", Color(1, 1, 1)], "estrela_mar": ["estrela_mar", Color(1, 1, 1)], "perola": ["perola", Color(1, 1, 1)], "pocao_folego": ["pocao_mana", Color(0.75, 1.25, 1.3)], "prato_torta": ["torta_abobora", Color(1.25, 0.75, 0.8)], "ovo": ["ovo", Color(1, 1, 1)], "leite": ["leite", Color(1, 1, 1)], "prato_omelete": ["omelete", Color(1, 1, 1)], "prato_mingau": ["mingau", Color(1, 1, 1)],
	"peixe_garoupa": ["garoupa", Color(1, 1, 1)], "peixe_dourado": ["dourado", Color(1, 1, 1)],
	"chave_0": ["passe_rio", Color(1, 1, 1)], "chave_1": ["passe_cristal", Color(1, 1, 1)], "chave_2": ["passe_forja", Color(1, 1, 1)],
	"chave_3": ["passe_caverna", Color(1, 1, 1)], "chave_4": ["passe_velados", Color(1, 1, 1)], "chave_5": ["passe_vesper", Color(1, 1, 1)]}
static var _icones := {}
# mesmas listas de heroi.gd (PECA_BOTAS/CALCA/AMULETO): peça vestida pela raridade
const VISUAL_BOTAS := ["base_m_shoes", "d_shoes", "e_shoes", "d_escuro_shoes", "f_shoes", "g_shoes"]
const VISUAL_CALCA := ["base_m_bottoms", "base_m_bottoms", "amostra_m_bottoms", "amostra_m_bottoms", "fumiriya_bottoms", "fumiriya_bottoms"]
const VISUAL_AMULETO := ["fumiriya_accessory", "base_m_accessory", "d_accessory", "base_f_accessory", "shino_accessory", "shino_accessory"]
static func icone_item(it) -> Array:
	var nome := ""
	var tinta := Color(1, 1, 1)
	if it is Dictionary and it.get("eq", false):
		nome = ICONE_EQUIP.get(it.get("base", ""), "")
		# armas: a figurinha é a própria arma 3D daquela raridade (gerada por _run_icarma.gd)
		var arq := ""
		if String(it.get("base", "")) in ["espada", "montante", "adagas", "cajado"]:
			arq = "res://icones/armas/%s_%d.png" % [it.base, clampi(int(it.get("rar", 0)), 0, 5)]
		elif String(it.get("base", "")) == "peito":
			# peitoral: a figurinha é a própria roupa que a Yukmei veste nessa raridade (roteiro icpeito)
			arq = "res://icones/trajes/peito_%d.png" % clampi(int(it.get("rar", 0)), 0, 5)
		else:
			# demais peças: a figurinha é como ela aparece na Yukmei (sapato, calça, laço, luva, tiara)
			var r6 := clampi(int(it.get("rar", 0)), 0, 5)
			match String(it.get("base", "")):
				"botas": arq = "res://icones/aparencia/pes_%s.png" % VISUAL_BOTAS[r6]
				"calca": arq = "res://icones/aparencia/baixo_%s.png" % VISUAL_CALCA[r6]
				"amuleto": arq = "res://icones/aparencia/acessorio_%s.png" % VISUAL_AMULETO[r6]
				"luvas": arq = "res://icones/equip_visual/luvas_%d.png" % r6
				"elmo": arq = "res://icones/equip_visual/elmo_%d.png" % r6
				"anel": arq = "res://icones/equip_visual/anel_%d.png" % r6
		if arq != "":
			if not _icones.has(arq):
				_icones[arq] = load(arq) if ResourceLoader.exists(arq) else null
			if _icones[arq] != null:
				return [_icones[arq], tinta]
	else:
		var id: String = it.get("id", "") if it is Dictionary else str(it)
		if ICONE_ITEM.has(id):
			nome = ICONE_ITEM[id][0]
			tinta = ICONE_ITEM[id][1]
		elif id.begins_with("madeira_"):
			nome = "lenha"
			tinta = D.ITENS[id].cor.lightened(0.35) if D.ITENS.has(id) else tinta
		elif id.begins_with("gema_"):
			nome = "cristal"
			tinta = D.ITENS[id].cor.lightened(0.15) if D.ITENS.has(id) else tinta
		elif id.begins_with("frag_"):
			nome = "fragmento"
			tinta = D.ITENS[id].cor.lightened(0.3) if D.ITENS.has(id) else tinta
		elif D.ITENS.has(id) and id in D.ERVAS:
			nome = "semente"
			tinta = D.ITENS[id].cor.lightened(0.4)
	if nome == "":
		return [null, tinta]
	if not _icones.has(nome):
		_icones[nome] = load("res://icones/%s.png" % nome)
	return [_icones[nome], tinta]

# bestiário: quantos de cada monstro ela já derrotou; cada marco dá +3% de dano e de XP contra ele
static func bestiario_nivel(id: String) -> int:
	var n: int = int(s.get("bestiario", {}).get(id, 0))
	var nv := 0
	for mc in D.BESTIARIO_MARCOS:
		if n >= mc:
			nv += 1
	return nv

static func progresso_conquista(c: Array) -> int:
	match String(c[2]):
		"abates": return int(s.abates)
		"nivel": return int(s.nivel)
		"chefes":
			var n := 0
			for k in s.chefes:
				n += int(s.chefes[k])
			return n
		"masmorra":
			var m := 0
			for k in s.masmorras:
				m = max(m, int(s.masmorras[k]))
			return m
		"coleta":
			var m := 0
			for k in s.coleta:
				m = max(m, int(s.coleta[k][0]))
			return m
		"aprimorar":
			var m := 0
			for it in s.mochila + s.bau + s.equip.values():
				if it is Dictionary and it.get("eq", false):
					m = max(m, int(it.get("up", 0)))
			return m
		"maestria": return int(s.get("mestre", 0))
		"pets": return s.get("pets", []).size()
		"cavalos": return s.get("cavalos", []).size()
		"arena": return int(s.get("arena_melhor", 0))
		"peixes", "dourados", "ecos", "pratos", "armadilhas", "colheitas", "lendarios", "expedicoes", "desafios_chefes", "cercos", "esquivas", "tesouros_x", "luas_sangue", "presentes", "corridas", "mundos_explorados", "memorias", "rivais", "giros_roda": return int(s.get("contas", {}).get(String(c[2]), 0))
		"bestiario":
			var n := 0
			for k in s.get("bestiario", {}):
				if bestiario_nivel(k) >= 1:
					n += 1
			return n
	return 0

static func conquistas_prontas() -> int:
	var n := 0
	for c in D.CONQUISTAS:
		if not s.conquistas.has(c[0]) and progresso_conquista(c) >= int(c[3]):
			n += 1
	return n

# ---------------- relíquias dos chefes ----------------
static func reliquia(id: String) -> Array:
	for r in D.RELIQUIAS:
		if r[0] == id:
			return r
	return []

static func reliquia_slots() -> int:
	return 1 + (1 if int(s.nivel) >= 150 else 0)

# chefe de mundo derrotado: talvez largue a relíquia dele. Devolve [relíquia, nível novo] ou []
static func reliquia_sorte(modelo: String, primeira: bool) -> Array:
	for r in D.RELIQUIAS:
		if r[2] != modelo:
			continue
		var tem: Dictionary = s.get("reliquias", {})
		var nv := int(tem.get(r[0], 0))
		if nv >= D.RELIQUIA_MAX or not (primeira or randf() < D.RELIQUIA_CHANCE):
			return []
		tem[r[0]] = nv + 1
		s["reliquias"] = tem
		# a primeira relíquia já entra equipada
		var eq: Array = s.get("reliq_eq", [])
		if nv == 0 and eq.size() < reliquia_slots():
			eq.append(r[0])
			s["reliq_eq"] = eq
		mexeu()
		return [r, nv + 1]
	return []

static func reliquia_trocar(id: String) -> void:
	var eq: Array = s.get("reliq_eq", [])
	if id in eq:
		eq.erase(id)
	elif eq.size() < reliquia_slots():
		eq.append(id)
	else:
		eq[eq.size() - 1] = id
	s["reliq_eq"] = eq
	mexeu()

static func aura_liberada(a: Array) -> bool:
	match String(a[3]):
		"nivel": return int(s.nivel) >= int(a[4])
		"conquistas": return s.conquistas.size() >= int(a[4])
		"arena": return int(s.get("arena_melhor", 0)) >= int(a[4])
		"epilogo": return bool(s.get("epilogo", false))
	return false

static func aura_cor():
	var id := String(s.get("aparencia", {}).get("aura", ""))
	for a in D.AURAS:
		if a[0] == id and aura_liberada(a):
			return a[2]
	return null

# mercenário contratado: [dados do mercenário] ou [] se o contrato acabou
static func merc_ativo() -> Array:
	var m: Dictionary = s.get("merc", {})
	if m.is_empty() or int(m.get("ate", 0)) <= int(Time.get_unix_time_from_system()):
		return []
	for x in D.MERCENARIOS:
		if x[0] == m.get("id", ""):
			return x
	return []

static func merc_preco(x: Array) -> int:
	return int(D.ouro_monstro(int(s.nivel)) * float(x[4]))

# ---------------- amizade ----------------
static func coracoes(quem: String) -> int:
	return mini(10, int(s.get("amizade", {}).get(quem, 0)) / 10)

static func amizade_bonus(quem: String) -> float:
	var c := coracoes(quem)
	var b: float = float(D.AMIZADE[quem].bonus[1])
	return b if c >= 10 else (b * 0.5 if c >= 5 else 0.0)

static func presente_hoje(quem: String) -> bool:
	return String(s.get("amizade_dia", {}).get(quem, "")) == Time.get_date_string_from_system()

# 0 = outro, 1 = gosta, 2 = adora
static func gosto(quem: String, id: String) -> int:
	var a: Dictionary = D.AMIZADE[quem]
	for p in a.ama:
		if id.begins_with(p):
			return 2
	for p in a.gosta:
		if id.begins_with(p):
			return 1
	return 0

# dá o presente; devolve [gosto, subiu de coração?]
static func dar_presente(quem: String, id: String) -> Array:
	if presente_hoje(quem) or not gastar({id: 1}):
		return []
	var g := gosto(quem, id)
	var antes := coracoes(quem)
	if not s.has("amizade"):
		s["amizade"] = {}
	if not s.has("amizade_dia"):
		s["amizade_dia"] = {}
	s.amizade[quem] = mini(100, int(s.amizade.get(quem, 0)) + int(D.AMIZADE_PONTOS[g]))
	s.amizade_dia[quem] = Time.get_date_string_from_system()
	s.contas["presentes"] = int(s.contas.get("presentes", 0)) + 1
	mexeu()
	return [g, coracoes(quem) > antes]

static func titulo_nome() -> String:
	var id := String(s.get("titulo", ""))
	for c in D.CONQUISTAS:
		if c[0] == id and s.conquistas.has(id):
			return String(c[1])
	return ""

static func receber_conquista(c: Array) -> void:
	s.conquistas[c[0]] = true
	s.ouro = int(s.ouro) + int(c[4])
	for id in c[5]:
		if not dar_item(id, int(c[5][id])):
			s.bau.append({"id": id, "q": int(c[5][id])})
	aviso("Conquista: %s! +%d ouro" % [c[1], int(c[4])], Color(1, 0.85, 0.35))
	mexeu()

static func cor_item(it: Dictionary) -> Color:
	if it.get("eq", false):
		return D.RAR[int(it.rar)].cor
	return D.ITENS[it.id].cor if D.ITENS.has(it.id) else Color.WHITE

static func qtd(id: String) -> int:
	var n := 0
	for it in s.mochila:
		if it.get("id", "") == id:
			n += int(it.q)
	return n

static func qtd_bau(id: String) -> int:
	var n := 0
	for it in s.bau:
		if it.get("id", "") == id:
			n += int(it.q)
	return n

# material na mochila + no baú (a bancada e a forja usam os dois)
static func qtd_total(id: String) -> int:
	return qtd(id) + qtd_bau(id)

static func cabe(id: String) -> bool:
	for it in s.mochila:
		if it.get("id", "") == id:
			return true
	return s.mochila.size() < MOCHILA_MAX

static func dar_item(id: String, q: int) -> bool:
	for it in s.mochila:
		if it.get("id", "") == id:
			it.q = int(it.q) + q
			_visto(id)
			return true
	if s.mochila.size() >= MOCHILA_MAX:
		aviso("Mochila cheia!", Color(1, 0.4, 0.3))
		return false
	s.mochila.append({"id": id, "q": q})
	_visto(id)
	return true

# coleção da ilha: guarda o que já passou pela mochila; o que é novo fica em vistos_novos para a ilha anunciar
static func visto(id: String) -> void:
	_visto(id)

static func _visto(id: String) -> void:
	if not s.has("vistos") or not (s.vistos is Dictionary):
		s["vistos"] = {}
	if s.vistos.has(id):
		return
	s.vistos[id] = true
	if not s.has("vistos_novos") or not (s.vistos_novos is Array):
		s["vistos_novos"] = []
	s.vistos_novos.append(id)

# ---------------- saque automático: o que fazer com peça fraca que cai dos monstros ----------------
const FILTRO_SAQUE := [["Guardar tudo", "", -1], ["Vender Comuns", "vender", 0], ["Vender Comuns e Incomuns", "vender", 1],
	["Desmontar Comuns", "desmontar", 0], ["Desmontar Comuns e Incomuns", "desmontar", 1]]

static func preco_equip(it: Dictionary) -> int:
	return int((5 + int(it.nv) * 2.5) * (1.0 + int(it.rar) * 0.8) * (1.0 + int(it.get("up", 0)) * 0.2))

# devolve o texto do que fez, ou "" se a peça deve ir para a mochila
static func filtrar_saque(it: Dictionary) -> String:
	var f: Array = FILTRO_SAQUE[clampi(int(s.get("filtro_saque", 0)), 0, FILTRO_SAQUE.size() - 1)]
	if String(f[1]) == "" or int(it.rar) > int(f[2]):
		return ""
	# nunca joga fora peça melhor que a vestida
	var atual = s.equip.get(it.slot)
	if not (atual is Dictionary) or poder_item(it) > poder_item(atual):
		return ""
	if String(f[1]) == "vender":
		var p := preco_equip(it)
		s.ouro = int(s.ouro) + p
		return "+%d ouro" % p
	var r := desmonte(it)
	var partes := []
	for k in r:
		dar_item(k, int(r[k]))
		partes.append("%d %s" % [int(r[k]), D.ITENS[k].nome if D.ITENS.has(k) else k])
	return ", ".join(partes)

static func dar_equip(it: Dictionary) -> bool:
	if s.mochila.size() >= MOCHILA_MAX:
		aviso("Mochila cheia! O item ficou no chão.", Color(1, 0.4, 0.3))
		return false
	it["novo"] = true
	s.mochila.append(it)
	if melhor_que_vestida(it):
		sugestoes.append(it)
	return true

# tira dos materiais: primeiro mochila, depois baú
static func gastar(pede: Dictionary, ouro := 0) -> bool:
	if s.ouro < ouro:
		return false
	for id in pede:
		if qtd_total(id) < int(pede[id]):
			return false
	s.ouro -= ouro
	for id in pede:
		var falta: int = int(pede[id])
		for lista in [s.mochila, s.bau]:
			for i in range(lista.size() - 1, -1, -1):
				if falta <= 0:
					break
				var it: Dictionary = lista[i]
				if it.get("id", "") == id:
					var t: int = min(falta, int(it.q))
					it.q = int(it.q) - t
					falta -= t
					if int(it.q) <= 0:
						lista.remove_at(i)
	return true

static func pode_pagar(pede: Dictionary, ouro := 0) -> bool:
	if s.ouro < ouro:
		return false
	for id in pede:
		if qtd_total(id) < int(pede[id]):
			return false
	return true

# ---------------- equipamento ----------------
static func slot_do_base(base: String) -> String:
	return "arma" if base in ["espada", "cajado", "montante", "adagas"] else base

static func gerar_equip(base: String, nv: int, rar: int, tier := -1) -> Dictionary:
	if tier < 0:
		tier = D.mundo_do_nivel(nv)
	var it := {"eq": true, "base": base, "slot": slot_do_base(base), "nv": nv, "rar": rar, "up": 0, "tier": tier,
		"nome": D.nome_equip(base, tier), "afx": []}
	var pool := D.AFIXOS.duplicate()
	pool.shuffle()
	for i in min(int(D.RAR[rar].afixos), pool.size()):
		var a: Dictionary = pool[i]
		var v: float = rng.randf_range(a.min, a.max) * (1.0 + rar * 0.08)
		if a.get("pn", false):
			v *= 1.0 + nv * 0.05
		it.afx.append([a.stat, snappedf(v, 0.1)])
	if rar >= 4:
		it["poder"] = D.PODERES.keys().pick_random()
	if rar >= 4:
		it.nome = ["Lâmina", "Glória", "Fúria", "Aurora", "Eclipse", "Tormenta"].pick_random() + " " + it.nome if base == "espada" else it.nome + " " + ["Lendário", "Ancestral", "dos Heróis", "Sagrado"].pick_random()
	return it

static func sortear_rar(bonus := 0.0) -> int:
	var total := 0.0
	var pesos := []
	for i in D.RAR.size():
		var p: float = D.RAR[i].peso * (1.0 + bonus * i)
		pesos.append(p)
		total += p
	var r := rng.randf() * total
	for i in pesos.size():
		r -= pesos[i]
		if r <= 0.0:
			return i
	return 0

# números principais de um item (com raridade e aprimoramento)
static func stats_item(it: Dictionary) -> Dictionary:
	var r := {}
	var nv: float = it.nv
	var m: float = D.RAR[int(it.rar)].mult * (1.0 + 0.08 * int(it.get("up", 0)))
	for e in D.BASE_SLOT[it.base]:
		var v: float = e[1] + e[2] * nv + e[3] * nv * nv
		if e[0] in ["crit", "vel"]:
			r[e[0]] = v * (1.0 + 0.1 * int(it.rar))
		else:
			r[e[0]] = v * m
	for a in it.get("afx", []):
		r[a[0]] = r.get(a[0], 0.0) + float(a[1])
	for g in it.get("gemas", []):
		if String(g) != "":
			var gi := D.gema_info(String(g))
			if not gi.is_empty():
				r[gi[1]] = r.get(gi[1], 0.0) + float(gi[2])
	return r

static func poder_item(it: Dictionary) -> int:
	var st := stats_item(it)
	return int(st.get("atk", 0) * 3 + st.get("def", 0) * 2.5 + st.get("hp", 0) * 0.35 + st.get("mp", 0) * 0.2 + it.afx.size() * it.nv * 0.8)

static func equipar_da_mochila(i: int) -> void:
	var it: Dictionary = s.mochila[i]
	if not it.get("eq", false):
		return
	s.mochila.remove_at(i)
	var slot: String = it.slot
	if s.equip.has(slot) and s.equip[slot] is Dictionary:
		s.mochila.append(s.equip[slot])
	s.equip[slot] = it
	_sujo = true

# peça da mochila é melhor que a vestida? (arma: só do mesmo tipo, para não trocar o estilo sem querer)
static func melhor_que_vestida(it: Dictionary) -> bool:
	if not it.get("eq", false):
		return false
	var atual = s.equip.get(it.slot)
	if not (atual is Dictionary):
		return true
	if it.slot == "arma" and String(it.base) != String(atual.base):
		return false
	return poder_item(it) > poder_item(atual)

# veste o que houver de melhor na mochila; devolve quantas peças trocou
static func vestir_melhores() -> int:
	var trocas := 0
	var mudou := true
	while mudou:
		mudou = false
		var melhor_i := -1
		var melhor_p := -1
		for i in s.mochila.size():
			var it = s.mochila[i]
			if it is Dictionary and melhor_que_vestida(it):
				var p := poder_item(it) - (poder_item(s.equip[it.slot]) if s.equip.get(it.slot) is Dictionary else 0)
				if p > melhor_p:
					melhor_p = p
					melhor_i = i
		if melhor_i >= 0:
			equipar_da_mochila(melhor_i)
			trocas += 1
			mudou = true
	return trocas

static func desequipar(slot: String) -> void:
	if not s.equip.has(slot):
		return
	if s.mochila.size() >= MOCHILA_MAX:
		aviso("Mochila cheia!", Color(1, 0.4, 0.3))
		return
	s.mochila.append(s.equip[slot])
	s.equip.erase(slot)
	_sujo = true

static func arma_tipo() -> String:
	var a = s.equip.get("arma")
	return a.base if a is Dictionary else "espada"

# ---------------- atributos ----------------
static func mexeu() -> void:
	_sujo = true

# [tier, peças] do conjunto com mais peças vestidas
static func conjunto() -> Array:
	var conta := {}
	for slot in s.equip:
		var it = s.equip[slot]
		if it is Dictionary:
			var tr: int = int(it.get("tier", 0))
			conta[tr] = int(conta.get(tr, 0)) + 1
	var melhor := [0, 0]
	for tr in conta:
		if conta[tr] > melhor[1]:
			melhor = [tr, conta[tr]]
	return melhor

static func stats() -> Dictionary:
	if not _sujo and not _stats_cache.is_empty():
		return _stats_cache
	var n: float = s.nivel
	var a: Dictionary = s.attr
	var t := {"atk": 8.0 + 2.5 * n + 0.01 * n * n + a["for"] * 2.0, "def": 2.0 + 1.2 * n + a["des"] * 0.6,
		"hp": 150.0 + 32.0 * n + 0.08 * n * n + a["vit"] * 15.0, "mp": 60.0 + 3.0 * n + a["int"] * 6.0,
		"crit": 5.0 + a["des"] * 0.08, "critdano": 50.0, "vel": 0.0, "regen": 1.0 + n * 0.1, "vel_atk": 0.0,
		"roubo": 0.0, "xp": 0.0, "ouro": 0.0, "sorte": 0.0, "magia": a["int"] * 2.0}
	var pct := {"atk_p": 0.0, "hp_p": 0.0, "def_p": 0.0}
	for slot in s.equip:
		var it = s.equip[slot]
		if not (it is Dictionary):
			continue
		var st := stats_item(it)
		for k in st:
			if pct.has(k):
				pct[k] += st[k]
			else:
				t[k] = t.get(k, 0.0) + st[k]
	# conjunto: peças do mesmo mundo (Silvestre, Gélido...) somam bônus
	var cj := conjunto()
	if cj[1] >= 3:
		pct.hp_p += 8.0
	if cj[1] >= 5:
		pct.atk_p += 10.0
	if cj[1] >= 7:
		pct.def_p += 12.0
		t.crit += 5.0
	# prato da cozinha (vale enquanto durar)
	var cm: Dictionary = s.get("comida", {})
	if float(cm.get("resta", 0.0)) > 0.0 and D.ITENS.has(cm.get("id", "")):
		var cb: Dictionary = D.ITENS[cm.id].get("comida", {})
		for k in cb:
			if pct.has(k):
				pct[k] += float(cb[k])
			else:
				t[k] = t.get(k, 0.0) + float(cb[k])
	# desejo da estrela cadente
	var dz: Dictionary = s.get("desejo", {})
	if float(dz.get("resta", 0.0)) > 0.0:
		t[String(dz.tipo)] = t.get(String(dz.tipo), 0.0) + float(dz.val)
	# domínio da arma em uso: +1% de ataque por nível e um bônus próprio nos níveis 10, 25 e 50
	var arma_eq = s.equip.get("arma")
	if arma_eq is Dictionary:
		var dn := dominio_nivel(String(arma_eq.base))
		pct.atk_p += dn
		for marco in DOMINIO_MARCOS:
			if dn >= int(marco):
				match String(arma_eq.base):
					"espada": t.crit += 3.0
					"montante": pct.hp_p += 4.0
					"cajado": t.magia += 8.0 + n * 0.3
					"adagas": t.critdano += 12.0
	# talentos
	var tal: Dictionary = s.get("talentos", {})
	var mp_p := 0.0
	var regen_p := 0.0
	for arv in D.TALENTOS:
		for tl in D.TALENTOS[arv]:
			var rk: int = int(tal.get(tl[0], 0))
			if rk <= 0:
				continue
			var val: float = float(tl[3]) * rk
			match String(tl[2]):
				"atk_p", "hp_p", "def_p": pct[tl[2]] += val
				"mp_p": mp_p += val
				"regen_p": regen_p += val
				"reduz", "recarga": t[tl[2]] = t.get(tl[2], 0.0) + val
				_: t[tl[2]] = t.get(tl[2], 0.0) + val
	t.mp *= 1.0 + mp_p / 100.0
	t.regen *= 1.0 + regen_p / 100.0
	# relíquias equipadas
	for rid in s.get("reliq_eq", []):
		var rq := reliquia(String(rid))
		var rn := int(s.get("reliquias", {}).get(String(rid), 0))
		if rq.is_empty() or rn <= 0:
			continue
		var rv: float = float(rq[4]) * rn
		match String(rq[3]):
			"hp_p", "atk_p", "def_p": pct[rq[3]] += rv
			"xp_ouro":
				t.xp += rv
				t.ouro += rv
			_: t[rq[3]] = t.get(rq[3], 0.0) + rv
	# amizade com os moradores
	for quem in D.AMIZADE:
		var ab: float = amizade_bonus(quem)
		if ab <= 0.0:
			continue
		var kb: String = D.AMIZADE[quem].bonus[0]
		if kb in ["hp_p", "atk_p", "def_p"]:
			pct[kb] += ab
		else:
			t[kb] = t.get(kb, 0.0) + ab
	# glória: cada conquista recebida dá +0,4% de ataque, vida e defesa
	var gloria: float = s.get("conquistas", {}).size() * 0.4
	pct.atk_p += gloria
	pct.hp_p += gloria
	pct.def_p += gloria
	var mest: float = int(s.get("mestre", 0)) * 0.5
	pct.atk_p += mest
	pct.hp_p += mest
	pct.def_p += mest
	t.atk *= 1.0 + pct.atk_p / 100.0
	t.hp *= 1.0 + pct.hp_p / 100.0
	t.def *= 1.0 + pct.def_p / 100.0
	if bencao_hoje("sorte"):
		t.sorte += 30.0
	t.crit = min(t.crit, 75.0)
	t.vel = min(t.vel, 0.6)
	_stats_cache = t
	_sujo = false
	return t

# ---------------- domínio de arma: cada tipo de arma sobe com os monstros que derrota ----------------
const DOMINIO_MAX := 50
const DOMINIO_MARCOS := [10, 25, 50]
const DOMINIO_BONUS := {"espada": "+3% de chance crítica", "montante": "+4% de vida", "cajado": "+poder mágico", "adagas": "+12% de dano crítico"}
static func dominio_nivel(base: String) -> int:
	return int(s.get("dominio", {}).get(base, [0, 0.0])[0])

static func dominio_xp_prox(nv: int) -> float:
	return 15.0 + nv * nv * 1.2

# devolve true se subiu de nível
static func dominio_ganhar(base: String, q: float) -> bool:
	if not s.has("dominio"):
		s["dominio"] = {}
	var d: Array = s.dominio.get(base, [0, 0.0])
	if int(d[0]) >= DOMINIO_MAX:
		return false
	d[1] = float(d[1]) + q
	var subiu := false
	while int(d[0]) < DOMINIO_MAX and float(d[1]) >= dominio_xp_prox(int(d[0])):
		d[1] = float(d[1]) - dominio_xp_prox(int(d[0]))
		d[0] = int(d[0]) + 1
		subiu = true
	s.dominio[base] = d
	if subiu:
		_sujo = true
	return subiu

# bênção do dia: muda a cada dia da semana
static func bencao() -> Array:
	var wd: int = int(Time.get_datetime_dict_from_system().get("weekday", 0))
	return D.BENCAOS[clampi(wd, 0, 6)]

static func bencao_hoje(id: String) -> bool:
	return String(bencao()[0]) == id

static func poder() -> int:
	var t := stats()
	return int(t.atk * 3 + t.def * 2.5 + t.hp * 0.35 + t.crit * 10)

# poderes lendários vestidos: id -> quantas peças têm
static func poderes() -> Dictionary:
	var r := {}
	for k in s.equip:
		var it = s.equip[k]
		if it is Dictionary and it.has("poder"):
			r[it.poder] = int(r.get(it.poder, 0)) + 1
	# óleo de arma passado na lâmina (vale por alguns minutos)
	var ol: Dictionary = s.get("oleo", {})
	if float(ol.get("resta", 0.0)) > 0.0:
		r[ol.p] = int(r.get(ol.p, 0)) + 1
	return r

# ---------------- desmontar equipamento: vira essência, fragmentos e (se for raro) pedra rúnica ----------------
static func desmonte(it: Dictionary) -> Dictionary:
	var rar := int(it.get("rar", 0))
	var t := clampi(int(it.get("tier", 0)), 0, 5)
	var r := {"essencia": 1 + rar + int(it.get("up", 0)) / 3, ("frag_%d" % t): 2 + rar * 2}
	if rar >= 4:
		r["runa"] = rar - 3
	for g in it.get("gemas", []):
		if String(g) != "":
			r[String(g)] = int(r.get(String(g), 0)) + 1
	return r

static func desmontar(i: int) -> Dictionary:
	if i < 0 or i >= s.mochila.size():
		return {}
	var it: Dictionary = s.mochila[i]
	if not it.get("eq", false):
		return {}
	var r := desmonte(it)
	s.mochila.remove_at(i)
	for k in r:
		dar_item(k, int(r[k]))
	mexeu()
	return r

# ---------------- fusão: 3 peças da mesma raridade viram 1 da raridade acima (as gemas voltam) ----------------
static func fusao_custo(rar: int) -> int:
	return [300, 1500, 6000, 25000, 100000][clampi(rar, 0, 4)]

# índices (na mochila) das 3 peças mais fracas daquela raridade
static func fusao_pecas(rar: int) -> Array:
	var lista := []
	for i in s.mochila.size():
		var it = s.mochila[i]
		if it is Dictionary and it.get("eq", false) and int(it.rar) == rar:
			lista.append(i)
	lista.sort_custom(func(a, b): return int(s.mochila[a].nv) < int(s.mochila[b].nv))
	return lista.slice(0, 3) if lista.size() >= 3 else []

static func fundir_pecas(rar: int) -> Dictionary:
	var idx := fusao_pecas(rar)
	if idx.is_empty() or rar >= D.RAR.size() - 1 or int(s.ouro) < fusao_custo(rar):
		return {}
	var nv := 1
	var tier := 0
	var bases := []
	for i in idx:
		var it: Dictionary = s.mochila[i]
		nv = maxi(nv, int(it.nv))
		tier = maxi(tier, int(it.get("tier", 0)))
		bases.append(String(it.base))
		for g in it.get("gemas", []):
			if String(g) != "":
				dar_item(String(g), 1)
	idx.sort()
	idx.reverse()
	for i in idx:
		s.mochila.remove_at(i)
	s.ouro = int(s.ouro) - fusao_custo(rar)
	var novo := gerar_equip(bases.pick_random(), nv, rar + 1, tier)
	dar_equip(novo)
	mexeu()
	return novo

# ---------------- companheiros: sobem de nível lutando (até 20) ----------------
const PET_NV_MAX := 20
static func pet_nivel(id: String) -> int:
	return int(s.get("pet_nv", {}).get(id, [1, 0])[0])

static func pet_xp(id: String, x: int) -> void:
	if not s.has("pet_nv"):
		s["pet_nv"] = {}
	var p: Array = s.pet_nv.get(id, [1, 0])
	if int(p[0]) >= PET_NV_MAX:
		return
	p[1] = int(p[1]) + x
	while int(p[0]) < PET_NV_MAX and int(p[1]) >= 25 * int(p[0]):
		p[1] = int(p[1]) - 25 * int(p[0])
		p[0] = int(p[0]) + 1
	s.pet_nv[id] = p

# ---------------- habilidades: aprimorar (até 10) ----------------
const HAB_NV_MAX := 10
static func hab_rank(id: String) -> int:
	return int(s.get("hab_nv", {}).get(id, 0))

static func hab_cd(h: Dictionary) -> float:
	return float(h.cd) * (1.0 - 0.03 * hab_rank(h.id)) * (1.0 - float(stats().get("recarga", 0.0)) / 100.0)

# ---------------- talentos: 1 ponto a cada 5 níveis e 1 a cada 2 de maestria ----------------
static func talento_pontos() -> int:
	return int(s.nivel) / 5 + int(s.get("mestre", 0)) / 2

static func talento_gastos() -> int:
	var n := 0
	for k in s.get("talentos", {}):
		n += int(s.talentos[k])
	return n

static func talento_subir(id: String) -> bool:
	if talento_gastos() >= talento_pontos():
		return false
	if not s.has("talentos"):
		s["talentos"] = {}
	if int(s.talentos.get(id, 0)) >= D.TALENTO_MAX:
		return false
	s.talentos[id] = int(s.talentos.get(id, 0)) + 1
	mexeu()
	return true

static func talento_reset_custo() -> int:
	return 500 + int(s.nivel) * 100

static func hab_mult(id: String) -> float:
	return 1.0 + 0.12 * hab_rank(id)

# custo do próximo nível: [ouro, essência, pedra rúnica, nível pedido]
static func hab_custo(h: Dictionary) -> Array:
	var n := hab_rank(h.id)
	var ouro := int(150.0 * pow(n + 1, 2.0) * (1.0 + float(h.nv) / 25.0))
	return [ouro, 2 + n * 2, 1 if n >= 5 else 0, mini(int(h.nv) + n * 12, D.NIVEL_MAX)]

static func hab_aprimorar(h: Dictionary) -> bool:
	var n := hab_rank(h.id)
	if n >= HAB_NV_MAX:
		return false
	var c := hab_custo(h)
	if int(s.nivel) < int(c[3]):
		return false
	var pede := {"essencia": int(c[1])}
	if int(c[2]) > 0:
		pede["runa"] = int(c[2])
	if not gastar(pede, int(c[0])):
		return false
	if not s.has("hab_nv"):
		s["hab_nv"] = {}
	s.hab_nv[h.id] = n + 1
	salvar()
	return true

# ---------------- progressão ----------------
static func ganhar_xp(x: float) -> bool:
	var b: float = 1.0 + stats().xp / 100.0
	if s.buff_xp > 0.0:
		b += 0.5
	if s.nivel >= D.NIVEL_MAX:
		# maestria: depois do 300, a XP vira pontos sem fim (+0,5% de ataque, vida e defesa cada)
		s.mestre_xp = float(s.get("mestre_xp", 0.0)) + x * b
		var subiu_m := false
		while float(s.mestre_xp) >= xp_mestre():
			s.mestre_xp = float(s.mestre_xp) - xp_mestre()
			s.mestre = int(s.get("mestre", 0)) + 1
			subiu_m = true
			_sujo = true
		if subiu_m:
			aviso("Maestria %d! +0,5%% de ataque, vida e defesa" % int(s.mestre), Color(1, 0.85, 0.3))
		return subiu_m
	s.xp += x * b
	var subiu := false
	while s.nivel < D.NIVEL_MAX and s.xp >= D.xp_proximo(s.nivel):
		s.xp -= D.xp_proximo(s.nivel)
		s.nivel += 1
		s.pontos += 3
		subiu = true
		_sujo = true
	if s.nivel >= D.NIVEL_MAX:
		s.xp = 0.0
	if subiu:
		var st := stats()
		s.hp = st.hp
		s.mp = st.mp
		# mundos novos abrem pelo nível
		var m := D.mundo_do_nivel(s.nivel) + 1
		if m > int(s.mundos_abertos):
			s.mundos_abertos = m
			aviso("Novo mundo aberto: " + D.MUNDOS[m - 1].nome + "!", Color(1, 0.85, 0.3))
		missao_checar()
	return subiu

static func gema_aleatoria(nv := 1) -> String:
	return "gema_%s_%d" % [D.GEMAS.pick_random()[0], clampi(nv, 1, D.GEMA_NV_MAX)]

static func xp_mestre() -> float:
	return D.xp_proximo(D.NIVEL_MAX - 1) * (0.6 + 0.02 * int(s.get("mestre", 0)))

# ---------------- Roda da Fortuna (vila): 1 giro grátis por dia, os outros custam ouro ----------------
# [nome curto, cor, peso, tipo, valor]
const RODA := [["Ouro", Color(0.95, 0.75, 0.25), 22, "ouro", 150], ["3 Poções de Vida", Color(0.85, 0.25, 0.25), 18, "pocao_vida", 3],
	["3 Essências", Color(0.55, 0.45, 0.95), 14, "essencia", 3], ["Bolsa de Ouro", Color(1.0, 0.88, 0.35), 10, "ouro", 600],
	["Gema", Color(0.3, 0.8, 0.6), 10, "gema", 1], ["3 Poções de Mana", Color(0.25, 0.45, 0.95), 14, "pocao_mana", 3],
	["Elixir de Experiência", Color(0.75, 0.95, 0.4), 6, "elixir_xp", 1], ["Pedra Rúnica", Color(0.95, 0.45, 0.85), 6, "runa", 1]]
const RODA_EXTRAS := 5
static func roda_hoje() -> Dictionary:
	var r: Dictionary = s.get("roda", {})
	if String(r.get("dia", "")) != Time.get_date_string_from_system():
		r = {"dia": Time.get_date_string_from_system(), "giros": 0}
		s["roda"] = r
	return r

static func roda_preco() -> int:
	var g := int(roda_hoje().get("giros", 0))
	if g == 0:
		return 0
	if g > RODA_EXTRAS:
		return -1
	return int(100.0 * (1.0 + float(s.nivel) / 10.0) * g)

# sorteia, cobra e entrega; devolve [índice, texto do prêmio] ou [] se não pode
static func girar_roda() -> Array:
	var preco := roda_preco()
	if preco < 0 or int(s.ouro) < preco:
		return []
	s.ouro = int(s.ouro) - preco
	var r := roda_hoje()
	r.giros = int(r.giros) + 1
	var total := 0
	for f in RODA:
		total += int(f[2])
	var x := randi() % total
	var i := 0
	while x >= int(RODA[i][2]):
		x -= int(RODA[i][2])
		i += 1
	var f: Array = RODA[i]
	var txt := String(f[0])
	match String(f[3]):
		"ouro":
			var o := int(float(f[4]) * (1.0 + float(s.nivel) / 10.0))
			s.ouro = int(s.ouro) + o
			txt = "%s: +%d ouro" % [f[0], o]
		"gema":
			var g := gema_aleatoria(clampi(1 + int(s.nivel) / 60, 1, 4))
			dar_item(g, 1)
			txt = "Gema: " + nome_item({"id": g})
		_:
			dar_item(String(f[3]), int(f[4]))
	s.contas["giros_roda"] = int(s.contas.get("giros_roda", 0)) + 1
	mexeu()
	return [i, txt]

# ---------------- prêmio diário (sequência de 7 dias) ----------------
const PREMIO_DIA := [[200, {"pocao_vida": 5}], [400, {"pocao_mana": 5}], [700, {"essencia": 5}], [1000, {"pocao_vida_g": 5}],
	[1500, {"essencia": 10}], [2500, {"runa": 1}], [5000, {"runa": 3, "elixir_xp": 1}]]
static func diario_pronto() -> bool:
	var d: Dictionary = s.get("diario", {"dia": "", "seq": 0})
	return String(d.get("dia", "")) != Time.get_date_string_from_system()

static func pegar_diario() -> Array:
	var d: Dictionary = s.get("diario", {"dia": "", "seq": 0})
	var hoje := Time.get_date_string_from_system()
	var ontem := Time.get_date_string_from_unix_time(int(Time.get_unix_time_from_system()) - 86400)
	var seq := int(d.get("seq", 0))
	seq = (seq % 7) + 1 if String(d.get("dia", "")) == ontem else 1
	s.diario = {"dia": hoje, "seq": seq}
	var p: Array = PREMIO_DIA[seq - 1]
	var mult: float = 1.0 + float(s.nivel) / 20.0
	var ouro := int(float(p[0]) * mult)
	s.ouro = int(s.ouro) + ouro
	for k in p[1]:
		dar_item(k, int(p[1][k]))
	return [seq, ouro, p[1]]

static func ganhar_coleta(tipo: String, x: float) -> bool:
	var c: Array = s.coleta[tipo]
	if int(c[0]) >= D.COLETA_MAX:
		return false
	c[1] = float(c[1]) + x
	var subiu := false
	while int(c[0]) < D.COLETA_MAX and float(c[1]) >= xp_coleta(int(c[0])):
		c[1] = float(c[1]) - xp_coleta(int(c[0]))
		c[0] = int(c[0]) + 1
		subiu = true
	return subiu

# ================= expedições dos companheiros (tempo real) =================
# [nome, segundos, multiplicador do prêmio]
const EXPEDICAO_DUR := [["30 minutos", 1800, 1.0], ["2 horas", 7200, 3.5], ["8 horas", 28800, 12.0]]
static func expedicao(pid: String) -> Dictionary:
	return s.get("expedicoes", {}).get(pid, {})

static func expedicao_enviar(pid: String, tier: int, k: int) -> bool:
	if not expedicao(pid).is_empty() or not pid in s.get("pets", []):
		return false
	if not s.has("expedicoes"):
		s["expedicoes"] = {}
	s.expedicoes[pid] = {"ini": Time.get_unix_time_from_system(), "dur": float(EXPEDICAO_DUR[k][1]), "k": k, "tier": tier}
	return true

static func expedicao_pronta(pid: String) -> bool:
	var e := expedicao(pid)
	return not e.is_empty() and Time.get_unix_time_from_system() >= float(e.ini) + float(e.dur)

# devolve {id: qtd, "ouro": n} do prêmio, ou {} se não estava pronta
static func expedicao_trazer(pid: String) -> Dictionary:
	if not expedicao_pronta(pid):
		return {}
	var e := expedicao(pid)
	var t: int = int(e.tier)
	var m: float = float(EXPEDICAO_DUR[int(e.k)][2]) * (1.0 + 0.02 * pet_nivel(pid))
	var nv: int = int(D.MUNDOS[t].nv[0]) + 10
	var r := {("frag_%d" % t): int(8 * m), "essencia": int(2 * m), ("minerio_" + D.MINERIOS[t]): int(4 * m), ("madeira_" + D.MADEIRAS[t]): int(3 * m)}
	if int(e.k) >= 1:
		r["runa"] = maxi(1, int(m / 3.0))
		r[gema_aleatoria(clampi(1 + t / 2 + int(e.k), 1, 4))] = 1
	var ouro := int(D.ouro_monstro(nv) * 40.0 * m)
	for id in r:
		if D.ITENS.has(id):
			dar_item(id, int(r[id]))
	s.ouro = int(s.ouro) + ouro
	r["ouro"] = ouro
	pet_xp(pid, int(5 * m))
	s.expedicoes.erase(pid)
	s["contas"]["expedicoes"] = int(s.get("contas", {}).get("expedicoes", 0)) + 1
	return r

# ================= horta da vila =================
# canteiro: {erva, ini (hora real), dur (s)}; cresce mesmo com o jogo fechado
const HORTA_SEMENTE := [20, 60, 150, 400, 900, 2000]
static func horta_canteiro(i: int) -> Dictionary:
	var h: Array = s.get("horta", [])
	if i < h.size() and h[i] is Dictionary:
		return h[i]
	return {}

static func horta_dur(tier: int) -> float:
	return 60.0 * (12.0 + tier * 6.0)

static func horta_plantar(i: int, tier: int) -> bool:
	var preco: int = HORTA_SEMENTE[tier]
	if int(s.ouro) < preco or not horta_canteiro(i).is_empty():
		return false
	if not s.has("horta"):
		s["horta"] = []
	while s.horta.size() < 6:
		s.horta.append({})
	s.ouro = int(s.ouro) - preco
	s.horta[i] = {"erva": D.ERVAS[tier], "ini": Time.get_unix_time_from_system(), "dur": horta_dur(tier)}
	return true

static func horta_pronta(i: int) -> bool:
	var d := horta_canteiro(i)
	return not d.is_empty() and Time.get_unix_time_from_system() >= float(d.ini) + float(d.dur)

# devolve [erva, quantidade] ou [] se não estava pronta
static func horta_colher(i: int) -> Array:
	if not horta_pronta(i):
		return []
	var d := horta_canteiro(i)
	var q := 5 + int(s.coleta["colheita"][0]) / 8
	if not dar_item(String(d.erva), q):
		return []
	s.horta[i] = {}
	ganhar_coleta("colheita", 15.0 * (1 + D.ERVAS.find(d.erva)))
	s["contas"]["colheitas"] = int(s.get("contas", {}).get("colheitas", 0)) + 1
	return [d.erva, q]

static func xp_coleta(n: int) -> float:
	return 20.0 + 8.0 * n + 0.6 * n * n

# ================= missões =================
static var _missoes: Array = []
# qualidade gráfica (do aparelho, fora do save): 0 baixo, 1 médio, 2 alto
static var _graf := -1
static func graficos() -> int:
	if _graf < 0:
		_graf = 1
		if FileAccess.file_exists("user://graficos.txt"):
			_graf = clampi(int(FileAccess.get_file_as_string("user://graficos.txt").strip_edges()), 0, 2)
	return _graf

static func mudar_graficos(n: int) -> void:
	_graf = clampi(n, 0, 2)
	var f := FileAccess.open("user://graficos.txt", FileAccess.WRITE)
	if f:
		f.store_string(str(_graf))

# relógio do jogo (segundos, anda com Engine.time_scale): golpes, esperas e animações usam o mesmo
static var relogio := 0.0
static var missao_cumprida_em := 0.0 # para o jogo tocar som/efeito

static func lista_missoes() -> Array:
	if _missoes.is_empty():
		_missoes = D.missoes()
	return _missoes

static func missao_atual() -> Dictionary:
	var l := lista_missoes()
	var i := int(s.get("missao", 0))
	return l[i] if i < l.size() else {}

# tipo/alvo do que aconteceu; valor = nível do item, +N, andar, nível do herói
static func missao_evento(tipo: String, alvo = 0, q := 1, valor := 0) -> void:
	_cacada_evento(tipo, alvo, q, valor)
	var m := missao_atual()
	if m.is_empty() or m.tipo != tipo:
		return
	match tipo:
		"matar", "elite", "chefe", "tesouro", "entrar", "coletar":
			if alvo != m.alvo:
				return
		"forjar":
			if valor < int(m.alvo):
				return
		"aprimorar", "nivel":
			if valor < int(m.alvo):
				return
		"masmorra":
			if alvo != m.alvo or valor < int(m.andar):
				return
	s.missao_prog = int(s.missao_prog) + q
	if int(s.missao_prog) >= int(m.qtd):
		_cumprir(m)

static func _cumprir(m: Dictionary) -> void:
	var p := D.premio_missao(m)
	s.ouro = int(s.ouro) + int(p.ouro)
	for id in p.itens:
		dar_item(id, int(p.itens[id]))
	aviso("Missão cumprida! +%d ouro, +%d XP" % [p.ouro, p.xp], Color(1, 0.85, 0.3))
	s.missao = int(s.missao) + 1
	s.missao_prog = 0
	missao_cumprida_em = relogio
	ganhar_xp(float(p.xp))
	missao_checar()
	salvar()

# missões de estado (nível, aprimoramento) já podem estar cumpridas
static func missao_checar() -> void:
	var m := missao_atual()
	if m.is_empty():
		return
	if m.tipo == "nivel" and int(s.nivel) >= int(m.alvo):
		missao_evento("nivel", 0, 1, int(s.nivel))
	elif m.tipo == "aprimorar":
		var melhor := 0
		for k in s.equip:
			if s.equip[k] is Dictionary:
				melhor = max(melhor, int(s.equip[k].get("up", 0)))
		if melhor >= int(m.alvo):
			missao_evento("aprimorar", 0, 1, melhor)

# ================= caçadas (quadro da vila, renovam a cada 4 horas) =================
const CACADA_HORAS := 4

static func _bate(m: Dictionary, tipo: String, alvo, valor: int) -> bool:
	if m.tipo != tipo:
		return false
	match tipo:
		"matar", "elite", "chefe", "tesouro", "coletar":
			return alvo == m.alvo
		"masmorra":
			return alvo == m.alvo and valor >= int(m.get("andar", 1))
		"procurado":
			return alvo == m.alvo
	return false

static func _cacada_evento(tipo: String, alvo, q: int, valor: int) -> void:
	var c: Dictionary = s.get("cacadas", {})
	for m in c.get("lista", []):
		if m.feito or not _bate(m, tipo, alvo, valor):
			continue
		m.prog = int(m.prog) + q
		if int(m.prog) >= int(m.qtd):
			m.prog = m.qtd
			m.feito = true
			aviso("Caçada concluída! Pegue o prêmio no Quadro da vila.", Color(0.6, 1.0, 0.6))

static func cacadas() -> Dictionary:
	var agora_s := int(Time.get_unix_time_from_system())
	var c: Dictionary = s.get("cacadas", {})
	if c.is_empty() or agora_s - int(c.get("gerado", 0)) >= CACADA_HORAS * 3600:
		c = _gerar_cacadas(agora_s)
		s.cacadas = c
	return c

static func _gerar_cacadas(agora_s: int) -> Dictionary:
	var nv: int = s.nivel
	var t := mini(D.mundo_do_nivel(nv), int(s.mundos_abertos) - 1)
	var m: Dictionary = D.MUNDOS[t]
	var col: String = ["mineracao", "corte", "colheita"][randi() % 3]
	var nome_col: String = {"mineracao": "Minere", "corte": "Corte", "colheita": "Colha"}[col]
	var lista := [
		{"t": "Derrote %d monstros em %s" % [40 + t * 10, m.nome], "tipo": "matar", "alvo": t, "qtd": 40 + t * 10},
		{"t": "%s %d recursos" % [nome_col, 15 + t * 3], "tipo": "coletar", "alvo": col, "qtd": 15 + t * 3},
		{"t": "Derrote %d monstros elite em %s" % [2 + t / 2, m.nome], "tipo": "elite", "alvo": t, "qtd": 2 + t / 2} if randf() < 0.5
			else {"t": "Vença um andar de %s" % D.MASMORRAS[t], "tipo": "masmorra", "alvo": t, "andar": 1, "qtd": 1},
	]
	# encomenda de um morador: coisa que ela mesma produz (horta, fundição, cozinha, pesca)
	var opcoes := [
		["Selene, a alquimista", D.ERVAS[t], 8 + t * 2],
		["Brunilda, a ferreira", "barra_" + D.MINERIOS[t], 5 + t],
		["Otávio, o mercador", ["peixe_lambari", "peixe_tilapia", "peixe_robalo", "peixe_garoupa", "peixe_garoupa", "peixe_garoupa"][t], 3 + t / 2],
		["Selene, a alquimista", ["prato_peixe", "prato_sopa", "prato_ensopado", "prato_moqueca", "prato_banquete", "prato_banquete"][t], 2],
	]
	# procurado: um monstro com nome e recompensa, marcado no minimapa daquele mundo
	var cands: Array = m.monstros.filter(func(x): return not D.MODELO_MONSTRO.get(x, {}).has("humano"))
	if not cands.is_empty():
		var mod: String = cands.pick_random()
		var apelido: String = ["Presa-de-Ferro", "Olho Rubro", "Velho Cicatriz", "Sombra Faminta", "Rei do Ninho", "Garra Torta", "Pele de Pedra", "Uivo da Noite", "Dente Quebrado", "Rabo de Fogo"].pick_random()
		var nome_p := "%s, %s" % [apelido, D.NOME_MONSTRO.get(mod, mod)]
		lista.append({"t": "Procurado: %s (%s)" % [nome_p, m.nome], "tipo": "procurado", "alvo": t, "qtd": 1, "mod": mod, "nome": nome_p})
	var op: Array = opcoes.pick_random()
	if D.ITENS.has(op[1]):
		lista.append({"t": "%s pede %d %s" % [op[0], int(op[2]), D.ITENS[op[1]].nome], "tipo": "entregar", "alvo": op[1], "qtd": int(op[2])})
	for x in lista:
		x["prog"] = 0
		x["feito"] = false
		x["pego"] = false
		x["nv"] = nv
	return {"gerado": agora_s, "lista": lista}

# encomenda: entrega os itens e pega o prêmio (vale 1,5 caçada)
static func entregar_encomenda(m: Dictionary) -> bool:
	if m.pego or qtd_total(String(m.alvo)) < int(m.qtd):
		return false
	gastar({String(m.alvo): int(m.qtd)})
	m.feito = true
	pegar_cacada(m)
	var p := premio_cacada(m)
	s.ouro = int(s.ouro) + int(p.ouro) / 2
	ganhar_xp(float(p.xp) * 0.5)
	return true

static func premio_cacada(m: Dictionary) -> Dictionary:
	var nv: int = m.nv
	var t := D.mundo_do_nivel(nv)
	if String(m.get("tipo", "")) == "procurado":
		return {"xp": D.xp_proximo(nv) * 0.25, "ouro": int(D.ouro_monstro(nv) * 150.0), "itens": {"frag_%d" % t: 10, "essencia": 4, "runa": 1}}
	return {"xp": D.xp_proximo(nv) * 0.12, "ouro": int(D.ouro_monstro(nv) * 60.0), "itens": {"frag_%d" % t: 5, "essencia": 1}}

static func pegar_cacada(m: Dictionary) -> void:
	if not m.feito or m.pego:
		return
	m.pego = true
	var p := premio_cacada(m)
	s.ouro = int(s.ouro) + int(p.ouro)
	for id in p.itens:
		dar_item(id, int(p.itens[id]))
	ganhar_xp(float(p.xp))
	aviso("Prêmio da caçada: +%d ouro, +%d XP" % [p.ouro, p.xp], Color(1, 0.85, 0.3))
	salvar()
