extends RefCounted
# Fornalha igual à do Minecraft (André 2026-12-17: "o sistema de craft, de entrar de fornalha, de tudo, igualzinho").
# Cada forno posto guarda três espaços: o que entra (minério, madeira, peixe), o combustível (carvão, madeira, palha) e o
# que sai. Um item leva 10 s; o fogo de cada combustível dura um tanto e some se não tiver o que fundir; o progresso
# volta a zero quando o fogo apaga, como lá. Funciona sozinho: com a janela fechada, longe e até com o jogo fechado
# (conta o tempo de quando saiu). Pilha de até 64, como no Minecraft.

const E = preload("res://estado.gd")
const DL = preload("res://mundo_livre/dados_livres.gd")
const TEMPO := 10.0 # s por item
const PILHA := 64
# o que entra -> o que sai
const RECEITAS := {
	"minerio_cobre": "barra_cobre", "minerio_ferro": "barra_ferro", "minerio_prata": "barra_prata", "minerio_ouro": "barra_ouro",
	"madeira": "carvao", "areia": "vidro", "carne_crua": "carne_assada", "peixe_lambari": "prato_peixe", "peixe_tilapia": "prato_peixe", "peixe_robalo": "prato_peixe",
}
# combustível: segundos de fogo (madeira = 1,5 item, carvão = 8 itens, como no Minecraft)
const COMBUSTIVEL := {"carvao": 80.0, "madeira": 15.0, "palha": 5.0, "muda": 5.0}
const XP_ITEM := 0.12 # fração do xp de um monstro por item tirado

var c # construcao.gd

func _init(cons) -> void:
	c = cons

static func dado(e: Dictionary) -> Dictionary:
	var d: Dictionary = e.dado
	for k in ["ent", "comb", "sai"]:
		if not d.has(k):
			d[k] = ""
			d["n" + k] = 0
	if not d.has("queima"):
		d["queima"] = 0.0
		d["queima_total"] = 1.0
		d["prog"] = 0.0
	if not d.has("t"):
		d["t"] = Time.get_unix_time_from_system()
	return d

# ---------------------------------------------------------------- itens (mochila da ilha ou do jogo)

func qtd(id: String) -> int:
	return int(c.inv.get(id, 0)) if DL.ITENS.has(id) else E.qtd(id)

func tirar(id: String, n: int) -> void:
	if DL.ITENS.has(id):
		c.inv[id] = maxi(0, int(c.inv.get(id, 0)) - n)
	else:
		E.gastar({id: n})

func dar(id: String, n: int) -> void:
	if n <= 0:
		return
	if DL.ITENS.has(id):
		c.inv[id] = int(c.inv.get(id, 0)) + n
		c._sujo = true
	else:
		E.dar_item(id, n)

func nome(id: String) -> String:
	if DL.ITENS.has(id):
		return DL.nome_item(id)
	var D = load("res://dados.gd")
	return String(D.ITENS[id].nome) if D.ITENS.has(id) else id

# ---------------------------------------------------------------- o fogo

func _pode_fundir(d: Dictionary) -> bool:
	if String(d.ent) == "" or int(d.nent) <= 0 or not RECEITAS.has(d.ent):
		return false
	var r: String = RECEITAS[d.ent]
	return String(d.sai) == "" or (String(d.sai) == r and int(d.nsai) < PILHA)

func acesa(e: Dictionary) -> bool:
	return float(dado(e).queima) > 0.0

# anda o tempo de um forno: por eventos (acender, terminar um item, apagar), assim horas fechadas contam certo
func passo(e: Dictionary, dt: float) -> void:
	var d := dado(e)
	var resta := dt
	var guarda := 0
	while resta > 0.0001 and guarda < 2000:
		guarda += 1
		var pode := _pode_fundir(d)
		if float(d.queima) <= 0.0:
			d.queima = 0.0
			if pode and int(d.ncomb) > 0 and COMBUSTIVEL.has(d.comb):
				d.queima = float(COMBUSTIVEL[d.comb])
				d.queima_total = d.queima
				d.ncomb = int(d.ncomb) - 1
				if int(d.ncomb) <= 0:
					d.comb = ""
					d.ncomb = 0
			else:
				d.prog = 0.0 # apagou: o item volta do começo, como no Minecraft
				break
		var passo_t: float = minf(resta, float(d.queima))
		if pode:
			passo_t = minf(passo_t, TEMPO - float(d.prog))
		d.queima = float(d.queima) - passo_t
		resta -= passo_t
		if pode:
			d.prog = float(d.prog) + passo_t
			if float(d.prog) >= TEMPO - 0.0001:
				d.prog = 0.0
				d.sai = RECEITAS[d.ent]
				d.nsai = int(d.nsai) + 1
				d.nent = int(d.nent) - 1
				if int(d.nent) <= 0:
					d.ent = ""
					d.nent = 0
				c._sujo = true
		else:
			d.prog = 0.0
	d.t = Time.get_unix_time_from_system()

# todo quadro: os fornos da ilha (o tempo de quando o jogo estava fechado entra na primeira vez)
func tick(dt: float) -> void:
	for e in c.estacoes_postas:
		if e.tipo != "forno":
			continue
		var d := dado(e)
		if not e.has("_visto"):
			e["_visto"] = true
			var fora := clampf(Time.get_unix_time_from_system() - float(d.t), 0.0, 6.0 * 3600.0)
			passo(e, fora)
		else:
			passo(e, dt)
		_brilho(e)

# a boca do forno acende com o fogo
func _brilho(e: Dictionary) -> void:
	var no = e.get("no")
	if not is_instance_valid(no):
		return
	var luz = no.find_child("LuzForno", true, false)
	var on := acesa(e)
	if luz == null:
		if not on:
			return
		luz = OmniLight3D.new()
		luz.name = "LuzForno"
		luz.light_color = Color(1.0, 0.55, 0.25)
		luz.omni_range = 5.0
		luz.position = Vector3(0, 0.35, 0.75)
		no.add_child(luz)
	luz.visible = on
	if on:
		luz.light_energy = 1.4 + 0.35 * sin(E.relogio * 9.0 + e.pos.x)
	var boca = no.find_child("Boca", true, false)
	if boca and boca.material_override:
		(boca.material_override as StandardMaterial3D).emission_energy_multiplier = (2.2 + 0.6 * sin(E.relogio * 7.0)) if on else 0.0

# ---------------------------------------------------------------- pôr e tirar (a janela usa)

# põe tudo o que tem daquele item (até a pilha encher); o que estava no espaço volta para a mochila se for outro
func por_para_fundir(e: Dictionary, id: String) -> void:
	var d := dado(e)
	if String(d.ent) != "" and String(d.ent) != id:
		devolver(e, "ent")
	var n: int = mini(qtd(id), PILHA - int(d.nent))
	if n <= 0:
		return
	tirar(id, n)
	d.ent = id
	d.nent = int(d.nent) + n
	c.jogo.som("passo_pedra0", 1.1)
	c._sujo = true

func por_no_fogo(e: Dictionary, id: String) -> void:
	var d := dado(e)
	if String(d.comb) != "" and String(d.comb) != id:
		devolver(e, "comb")
	var n: int = mini(qtd(id), PILHA - int(d.ncomb))
	if n <= 0:
		return
	tirar(id, n)
	d.comb = id
	d.ncomb = int(d.ncomb) + n
	c.jogo.som("passo_madeira0", 1.1)
	c._sujo = true

func devolver(e: Dictionary, campo: String) -> void:
	var d := dado(e)
	var id: String = d[campo]
	var n: int = int(d["n" + campo])
	if id == "" or n <= 0:
		return
	dar(id, n)
	if campo == "sai":
		var D = load("res://dados.gd")
		E.ganhar_xp(D.xp_monstro(int(E.s.nivel)) * XP_ITEM * n)
		c._contar("fundidos", n)
		E.aviso("Pegou %d %s" % [n, nome(id)], Color(0.7, 1.0, 0.6))
		c.jogo.som("moedas", 1.2)
	d[campo] = ""
	d["n" + campo] = 0
	if campo == "ent":
		d.prog = 0.0
	c._sujo = true

# quebrar o forno: o que estava dentro volta para a mochila
func esvaziar(e: Dictionary) -> void:
	for campo in ["ent", "comb", "sai"]:
		devolver(e, campo)
