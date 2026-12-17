extends RefCounted
# Craft igual ao do Minecraft (André 2026-12-17: "o sistema de craft... igualzinho mesmo"): receitas com forma numa
# grade (3x3 na Bancada, 2x2 da mochila), madeira vira tábuas, tábuas viram gravetos, e as ferramentas saem com o
# desenho de lá (picareta: três em cima e dois gravetos no meio). O livro de receitas mostra tudo e põe na grade sozinho,
# como o livro do Minecraft (no celular arrastar item por item seria um suplício).

const E = preload("res://estado.gd")
const DL = preload("res://mundo_livre/dados_livres.gd")

const TIER_NOME := ["de pedra", "de cobre", "de ferro", "de prata", "de ouro"]
const FERR_NOME := {"picareta": "Picareta", "machado": "Machado", "pa": "Pá"}
const FORMA_FERR := {
	"picareta": ["XXX", ".G.", ".G."],
	"machado": ["XX", "XG", ".G"],
	"pa": ["X", "G", "G"],
}

# [id, quantidade que sai, forma (linhas), chaves (letra -> item)]
static func receitas() -> Array:
	var l := [
		{"id": "tabua", "nome": "Tábuas", "q": 4, "forma": ["M"], "chaves": {"M": "madeira"}},
		{"id": "graveto", "nome": "Gravetos", "q": 4, "forma": ["T", "T"], "chaves": {"T": "tabua"}},
		{"id": "pao", "nome": "Pão", "q": 1, "forma": ["TTT"], "chaves": {"T": "trigo"}},
		{"id": "torta_abobora", "nome": "Torta de abóbora", "q": 1, "forma": ["AO", "T."], "chaves": {"A": "abobora", "O": "ovo", "T": "trigo"}},
		{"id": "bancada", "nome": "Bancada", "q": 1, "forma": ["TT", "TT"], "chaves": {"T": "tabua"}, "nv": DL.nivel_de("bancada")},
		{"id": "tocha", "chave": "tocha_carvao", "nome": "Tochas", "q": 4, "forma": ["C", "G"], "chaves": {"C": "carvao", "G": "graveto"}, "nv": DL.nivel_de("tocha")},
		{"id": "tocha", "chave": "tocha_palha", "nome": "Tochas de palha", "q": 2, "forma": ["P", "G"], "chaves": {"P": "palha", "G": "graveto"}, "nv": DL.nivel_de("tocha")},
		{"id": "bau", "nome": "Baú", "q": 1, "forma": ["TTT", "T.T", "TTT"], "chaves": {"T": "tabua"}, "nv": DL.nivel_de("bau")},
		{"id": "forno", "nome": "Fornalha", "q": 1, "forma": ["PPP", "P.P", "PPP"], "chaves": {"P": "pedra"}, "nv": DL.nivel_de("forno")},
		{"id": "cama", "nome": "Cama", "q": 1, "forma": ["LLL", "TTT"], "chaves": {"L": "la", "T": "tabua"}, "nv": DL.nivel_de("cama")},
	]
	for nv in range(1, DL.FERR_NIVEIS.size()):
		var barra: String = DL.FERR_NIVEIS[nv][1]
		for f in ["picareta", "machado", "pa"]:
			l.append({"id": f, "nome": "%s %s" % [FERR_NOME[f], TIER_NOME[nv]], "q": 1, "forma": FORMA_FERR[f], "chaves": {"X": barra, "G": "graveto"}, "ferr": f, "nivel": nv})
	# armaduras com o desenho do Minecraft; o material dá a raridade (couro comum, cobre incomum ... ouro lendário)
	for nv in range(0, DL.FERR_NIVEIS.size()):
		var barra2: String = "couro" if nv == 0 else String(DL.FERR_NIVEIS[nv][1])
		for b in ["elmo", "peito", "calca", "botas"]:
			l.append({"id": b, "chave": "%s_%d" % [b, nv], "nome": "%s %s" % [ARM_NOME[b], "de couro" if nv == 0 else TIER_NOME[nv]], "q": 1, "forma": FORMA_ARM[b], "chaves": {"X": barra2}, "armadura": b, "rar": nv, "nivel": nv, "nv": int(ARM_NV[nv])})
	return l

const ARM_NOME := {"elmo": "Elmo", "peito": "Peitoral", "calca": "Calça", "botas": "Botas"}
const FORMA_ARM := {
	"elmo": ["XXX", "X.X"],
	"peito": ["X.X", "XXX", "XXX"],
	"calca": ["XXX", "X.X", "X.X"],
	"botas": ["X.X", "X.X"],
}
const ARM_NV := [1, 4, 8, 14, 20] # nível do herói para fazer armadura de couro, cobre, ferro, prata, ouro

# quanto de cada item a receita pede
static func pede(r: Dictionary) -> Dictionary:
	var t := {}
	for linha in r.forma:
		for ch in String(linha):
			if ch != ".":
				var id: String = r.chaves[ch]
				t[id] = int(t.get(id, 0)) + 1
	return t

static func cabe(r: Dictionary, lado: int) -> bool:
	if r.forma.size() > lado:
		return false
	for linha in r.forma:
		if String(linha).length() > lado:
			return false
	return true

var c # construcao.gd

func _init(cons) -> void:
	c = cons

func qtd(id: String) -> int:
	return int(c.inv.get(id, 0)) if DL.ITENS.has(id) else E.qtd(id)

func nome(id: String) -> String:
	if DL.ITENS.has(id):
		return DL.nome_item(id)
	var D = load("res://dados.gd")
	return String(D.ITENS[id].nome) if D.ITENS.has(id) else id

# por que não dá (vazio = dá)
func motivo(r: Dictionary) -> String:
	if int(r.get("nv", 1)) > int(E.s.nivel):
		return "Abre no nível %d" % int(r.nv)
	if r.has("armadura") and E.s.mochila.size() >= E.MOCHILA_MAX:
		return "Mochila cheia"
	if r.has("ferr"):
		var tem := int(c.ferr_nivel.get(r.ferr, 0))
		if tem >= int(r.nivel):
			return "Você já tem esta ou melhor"
	var falta := []
	var p := pede(r)
	for id in p:
		if qtd(id) < int(p[id]):
			var n_f: int = int(p[id]) - qtd(id)
			falta.append("%d %s" % [n_f, _plural(nome(id).to_lower()) if n_f > 1 else nome(id).to_lower()])
	if not falta.is_empty():
		return "Falta " + ", ".join(falta)
	return ""

func pode(r: Dictionary) -> bool:
	return motivo(r) == ""

# faz uma vez (ou n vezes, para tábuas e gravetos); devolve quantas fez
func fazer(r: Dictionary, n := 1) -> int:
	var feitas := 0
	for _i in n:
		if not pode(r):
			break
		var p := pede(r)
		for id in p:
			if DL.ITENS.has(id):
				c.inv[id] = int(c.inv.get(id, 0)) - int(p[id])
			else:
				E.gastar({id: int(p[id])})
		if r.has("armadura"):
			var it: Dictionary = E.gerar_equip(String(r.armadura), mini(int(E.s.nivel), int(load("res://dados.gd").NIVEL_MAX)), int(r.rar))
			it.nome = String(r.nome)
			if not E.dar_equip(it):
				break
			E.aviso("Fez %s (vai para a Mochila: vista no Herói)" % r.nome, Color(1, 0.85, 0.45))
			c._contar("armaduras")
		elif r.has("ferr"):
			c.ferr_nivel[r.ferr] = int(r.nivel)
			c._contar("ferramentas")
			E.aviso("Fez %s" % r.nome, Color(1, 0.85, 0.45))
			c.jogo.som("nivel", 1.3)
		elif DL.ITENS.has(r.id):
			c.inv[r.id] = int(c.inv.get(r.id, 0)) + int(r.q)
		else:
			E.dar_item(r.id, int(r.q)) # pão e o que mais for item do jogo (vai para a Mochila)
		feitas += 1
		if r.has("ferr") or r.has("armadura"):
			break
	if feitas > 0:
		c._sujo = true
		c._contar("crafts", feitas)
		c.jogo.som("forja" if r.has("ferr") or r.has("armadura") else "passo_madeira0", 1.2)
	return feitas


# figurinha da receita (armadura usa a mesma do Herói naquela raridade)
func textura(r: Dictionary) -> Texture2D:
	if r.has("armadura"):
		var ic: Array = E.icone_item({"eq": true, "base": r.armadura, "rar": int(r.rar)})
		if not ic.is_empty() and ic[0] is Texture2D:
			return ic[0]
	return c.tex(String(r.id))


# "barra de ferro" -> "barras de ferro", "carvão" -> "carvões"
static func _plural(t: String) -> String:
	var p := t.split(" ", true, 1)
	var w: String = p[0]
	if w.ends_with("ão"):
		w = w.left(w.length() - 2) + "ões"
	elif not w.ends_with("s"):
		w += "s"
	return w + (" " + p[1] if p.size() > 1 else "")
