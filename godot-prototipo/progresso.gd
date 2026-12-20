extends RefCounted
# Progressão do herói (ideia do Quimera), igual a shared/progresso.js: nível e XP, atributos, skills que sobem
# de nível usando e as duas barras de 6 botões (a da espada e a do cajado; Trocar mostra a outra). Online quem decide é o servidor (chega no evento "prog");
# sem internet o app usa as mesmas contas, a partir do último progresso da conta (treino: não grava na conta).
# Os números das skills vêm de dados/habilidades.json (gerado por client/exportar-godot/mundo.mjs).

const Idioma = preload("res://idioma.gd") # inglês: nome da peça com a raridade na frente ("Rare Sword +2")
const ARQUIVO := "user://progresso.cfg" # última cópia do progresso da conta (para jogar sem internet)

var dados: Dictionary # habilidades.json
var habs: Dictionary
var prog := {}
var st := {} # números do herói: vidaMax, manaMax, defesa, danoFisico...
var xp_prox := 16
var teste := false # conta de teste do André: o menu mostra os botões de mudar o nível (o servidor confere)
var teste_reset := false # só a conta do André: botão "Resetar líderes" no painel do clã (LIDERES_CLA.reset)
var ver_clas := false # só a conta do André: "Ver clãs" no menu do Clã (CONTA_TESTE.verClas)
var teste_missoes := false # só a conta do André: "Voltar 1 missão" e "Zerar missões" na aba Missões (CONTA_TESTE.missoes)
var mudou := false # o menu redesenha quando muda
var diarias: Dictionary = {} # missões diárias (André 2026-11-16): o resumo do servidor (shared/diarias.js diariasInfo)
var diarias_t := 0 # Time.get_ticks_msec() de quando chegou (o relógio "Novas em" conta daí)
var guilda: Dictionary = {} # Guilda dos Aventureiros (André 2026-11-18): o resumo do servidor (shared/guilda.js guildaInfo)
var guilda_t := 0
var cla: Dictionary = {} # clã e recrutas (André 2026-11-22): o resumo do servidor (shared/cla.js claInfo); {sem: 1} = sem clã
var cla_t := 0
var hist_info: Dictionary = {} # história v2 (André 2026-11-11): a etapa da vez que o servidor manda (texto, NPC, alvo do Ir)
var relogio := 0.0 # ms: relógio do servidor - relógio do celular (o vigor enche pelo relógio do servidor)

# ícone (icones/*.svg) e cores dos efeitos (efeitos.gd FXCOR) de cada skill
const ICONE := {"espada_basico": "basico", "cajado_basico": "magia", "corte_duplo": "corte", "giro": "giro", "golpe_esmagador": "salto",
	"pisao_sismico": "fenda", "investida": "investida", "bola_fogo": "bola", "anel_chamas": "explosao", "meteoro": "meteoros",
	"nova_gelo": "gelo", "raio_cadeia": "raio", "salto_arcano": "salto_arcano", "cura_floresta": "cura", "escudo_arcano": "barreira", "vortice": "vortice"}
# Golpe Esmagador e Pisão Sísmico ganharam efeito próprio (golpes.gd, 2026-11-12); antes os dois eram "salto"
const FX := {"espada_basico": "giro", "cajado_basico": "magia", "corte_duplo": "relampago", "giro": "giro", "golpe_esmagador": "esmagar",
	"pisao_sismico": "pisao", "investida": "investida", "bola_fogo": "bola", "anel_chamas": "explosao", "meteoro": "meteoros",
	"nova_gelo": "gelo", "raio_cadeia": "raio", "salto_arcano": "magia", "cura_floresta": "cura", "escudo_arcano": "escudo", "vortice": "vortice"}

func _init() -> void:
	dados = JSON.parse_string(FileAccess.get_file_as_string("res://dados/habilidades.json"))
	habs = dados.habs
	var cfg := ConfigFile.new()
	var p = null
	if cfg.load(ARQUIVO) == OK:
		p = JSON.parse_string(str(cfg.get_value("conta", "progresso", "")))
	definir(p if p is Dictionary else novo())

func novo() -> Dictionary:
	var mochila := []
	mochila.resize(int(dados.mochila))
	mochila[0] = {"k": "pocao", "n": 3}
	mochila[1] = {"k": "pocao_mana", "n": 2}
	return {"nivel": 1, "xp": 0, "pontos": 0, "atr": {"for": 3, "des": 3, "int": 3, "vit": 3}, "habs": {}, "barras": dados.botoesPadrao.duplicate(true),
		"ouro": 20, "mochila": mochila, "paginas": 1, "equip": {}, "vigor": {"v": float(dados.vigor.max), "t": agora_ms()}, "prof": {}}

# Quimera (André 2026-11-09): o carrinho no mundo (no chão ou dirigindo) fica na mochila travado e com outro ícone;
# tocar nele guarda de qualquer distância. transporte.gd avisa quando sobe e desce (dirigindo o "chao" vem vazio).
static var carrinho_fora := false
static var dirigindo_carrinho := false
func carrinho_no_mundo() -> bool:
	var c = prog.get("carrinho")
	carrinho_fora = dirigindo_carrinho or (c is Dictionary and c.get("chao") is Dictionary)
	navio_no_mundo()
	return carrinho_fora
# o navio também (André 2026-11-21: "igual ao carrinho na bag"): na água ou no leme fica travado na mochila, com o ícone
# da seta de voltar; tocar nele guarda de qualquer distância
static var navio_fora := false
static var dirigindo_navio := false
func navio_no_mundo() -> bool:
	var n = prog.get("navio")
	navio_fora = dirigindo_navio or (n is Dictionary and n.get("chao") is Dictionary)
	return navio_fora
# o veículo deste item está no mundo (carrinho ou navio)?
func veiculo_no_mundo(it) -> bool:
	if it == null:
		return false
	if it.k == "carrinho":
		return carrinho_no_mundo()
	if it.k == "navio":
		return navio_no_mundo()
	return false

func definir(p: Dictionary) -> void:
	prog = p
	for k in ["nivel", "xp", "pontos"]:
		prog[k] = int(prog.get(k, 0))
	if not prog.has("atr"):
		prog.atr = novo().atr
	for k in prog.atr:
		prog.atr[k] = int(prog.atr[k])
	if not prog.has("habs") or not (prog.habs is Dictionary):
		prog.habs = {}
	var barras = prog.get("barras")
	if not (barras is Dictionary):
		barras = {}
	for b in ["espada", "cajado"]:
		if not (barras.get(b) is Array) or barras[b].size() != int(dados.nBotoes):
			barras[b] = dados.botoesPadrao[b].duplicate()
	prog.barras = barras
	prog.erase("botoes")
	# mochila e equipamento (o JSON traz número como float: volta para int)
	if not (prog.get("mochila") is Array):
		var n := novo()
		prog.mochila = n.mochila
		prog.ouro = n.ouro
	# páginas da mochila (André 2026-11-03): cada uma tem dados.mochila lugares (10 x 4); começa com 1 e compra até 4.
	# Nada some: a mochila só cresce até as páginas que a conta tem, nunca corta lugar com item.
	prog.paginas = clampi(int(prog.get("paginas", 1)), 1, int(dados.get("mochilaPaginas", 1)))
	prog.mochila.resize(max(prog.mochila.size(), int(dados.mochila) * int(prog.paginas)))
	for i in prog.mochila.size():
		prog.mochila[i] = item_int(prog.mochila[i])
	prog.ouro = int(prog.get("ouro", 0))
	prog.semCapacete = prog.get("semCapacete", false) == true
	prog.semCapa = prog.get("semCapa", false) == true
	prog.semLore = prog.get("semLore", false) == true
	if not (prog.get("equip") is Dictionary):
		prog.equip = {}
	for l in dados.lugares:
		prog.equip[l] = item_int(prog.equip.get(l))
	# álbum de Lore (André 2026-12-16, colecionável): as peças desbloqueadas e a escolhida de cada lugar (id), só visual
	var pecas_lore: Dictionary = dados.get("lore", {}).get("pecas", {})
	var al = prog.get("loreAlbum")
	prog.loreAlbum = []
	if al is Array:
		for id in al:
			if str(id) in pecas_lore and not str(id) in prog.loreAlbum:
				prog.loreAlbum.append(str(id))
	# a que saiu do álbum (LORE.foraDoAlbum) vira as peças separadas dela (igual a shared/progresso.js)
	var troca: Dictionary = dados.get("lore", {}).get("trocaAlbum", {})
	for id in prog.loreAlbum.duplicate():
		for pt in troca.get(id, {}).values():
			if str(pt) in pecas_lore and not str(pt) in prog.loreAlbum:
				prog.loreAlbum.append(str(pt))
	var lo = prog.get("lore")
	prog.lore = {}
	for l in dados.get("lore", {}).get("lugares", []):
		var id = lo.get(l) if lo is Dictionary else null
		if id is String and id in prog.loreAlbum and str(pecas_lore[id][1]) == l:
			prog.lore[l] = id
	var vestia = troca.get(prog.lore.get("peito", ""))
	if vestia is Dictionary:
		prog.lore.erase("peito")
		for l in vestia:
			if not prog.lore.has(l):
				prog.lore[l] = str(vestia[l])
	# vigor e profissões (Parte 3)
	var vg = prog.get("vigor")
	if not (vg is Dictionary) or not vg.has("v") or not vg.has("t"):
		vg = {"v": float(dados.vigor.max), "t": agora_ms()}
	prog.vigor = {"v": float(vg.v), "t": float(vg.t), "m": float(vg.get("m", dados.vigor.max))} # "m" = máximo da conta: sem ele a barra voltava a 100 (André 2026-12-06)
	var pf = prog.get("prof")
	if not (pf is Dictionary):
		pf = {}
	for k in dados.profissoes:
		pf[k] = float(pf.get(k, 0.0))
	prog.prof = pf
	st = calcular_status()
	xp_prox = xp_proximo(prog.nivel)
	mudou = true

# veio do servidor: vale o que ele diz (e guarda uma cópia para jogar sem internet)
func do_servidor(ev: Dictionary) -> void:
	if ev.has("agora"):
		relogio = float(ev.agora) - Time.get_unix_time_from_system() * 1000.0
	definir(ev.prog)
	if ev.has("hi"):
		hist_info = ev.hi if ev.hi is Dictionary else {}
	if ev.has("di"):
		diarias = ev.di if ev.di is Dictionary else {}
		diarias_t = Time.get_ticks_msec()
	if ev.has("gu"):
		guilda = ev.gu if ev.gu is Dictionary else {}
		guilda_t = Time.get_ticks_msec()
	if ev.has("cl"):
		cla = ev.cl if ev.cl is Dictionary else {}
		cla_t = Time.get_ticks_msec()
	carrinho_no_mundo()
	teste = bool(ev.get("teste", false))
	teste_missoes = bool(ev.get("testeMissoes", false))
	teste_reset = bool(ev.get("testeReset", false))
	ver_clas = bool(ev.get("verClas", false)) # "Ver clãs": só a conta do André (menu.gd _secao_ver_clas)
	if ev.has("st"):
		for k in ev.st:
			st[k] = float(ev.st[k])
	_guardar_t = GUARDAR_DEPOIS if _guardar_t < 0.0 else _guardar_t

# Cópia no celular do progresso que veio do servidor. Desempenho (2026-11-03): cada monstro morto manda o progresso
# (XP) e o jogo gravava o arquivo na hora, no meio do quadro: no Android isso dá um tranco bem na morte do bicho.
# Agora grava no máximo a cada GUARDAR_DEPOIS s, fora do quadro (WorkerThreadPool), e na hora quando o app vai para
# o fundo ou fecha (main.gd _notification). O servidor continua sendo quem guarda de verdade.
const GUARDAR_DEPOIS := 8.0
var _guardar_t := -1.0 # s para gravar; -1 = nada pendente
var _tarefa := -1
func passo(dt: float) -> void:
	if _guardar_t < 0.0:
		return
	_guardar_t -= dt
	if _guardar_t > 0.0:
		return
	if _tarefa >= 0 and not WorkerThreadPool.is_task_completed(_tarefa):
		return # a gravação anterior ainda não terminou: tenta no próximo quadro
	if _tarefa >= 0:
		WorkerThreadPool.wait_for_task_completion(_tarefa)
	_guardar_t = -1.0
	var txt := JSON.stringify(prog)
	_tarefa = WorkerThreadPool.add_task(func():
		var cfg := ConfigFile.new()
		cfg.set_value("conta", "progresso", txt)
		cfg.save(ARQUIVO))

func guardar_agora() -> void:
	if _tarefa >= 0:
		WorkerThreadPool.wait_for_task_completion(_tarefa)
		_tarefa = -1
	if _guardar_t < 0.0:
		return
	_guardar_t = -1.0
	var cfg := ConfigFile.new()
	cfg.set_value("conta", "progresso", JSON.stringify(prog))
	cfg.save(ARQUIVO)

static func xp_proximo(n: int) -> int:
	# igual a shared/progresso.js (XP_ESCALA: desde o Nv10 cada nível pede mais, André 2026-11-11;
	# depois do Nv50, vezes 1 + 0,08·d + 0,0016·d², André 2026-11-24)
	var d: float = float(max(0, n - 50))
	return int(round(16.0 * pow(n, 1.45) * (1.0 + max(0, n - 30) / 50.0) * (1.0 + max(0, n - 10) / 50.0) * (1.0 + 0.08 * d + 0.0016 * d * d)))

func passiva(k: String) -> bool:
	return prog.nivel >= int(dados.passivas[k].libera)

# regeneração do Quimera (dados.regen vem de shared/dados.js REGEN); o padrão aqui é o mesmo, para pacote antigo sem a chave
func regen() -> Dictionary:
	if dados is Dictionary and dados.has("regen"):
		return dados.regen
	return {"vida": 1.0, "vidaNivel": 0.05, "vidaVit": 0.25, "vidaCombate": 0.0, "mana": 1.1, "manaNivel": 0.07, "manaInt": 0.05, "manaMente": 0.3, "manaCombate": 0.35}

# Dano da arma em % (DANO_ARMA em shared/dados.js, André 2026-11-28); sem dados novos, a conta antiga (6% por ponto)
func bonus_atr_dano(x: float) -> float:
	var D: Dictionary = dados.get("danoArma", {})
	if D.is_empty():
		return 0.06 * (x - 3)
	return float(D.atr) * max(0.0, min(x, float(D.atrAte)) - 3) + float(D.atrDepois) * max(0.0, x - float(D.atrAte))

func pct_arma_item(it) -> float:
	var D: Dictionary = dados.get("danoArma", {})
	if it == null or D.is_empty():
		return 0.0
	return float(D.pct[int(it.r)]) + float(D.reforco) * int(it.get("e", 0))

func pct_arma(lugar: String) -> float:
	var it = prog.get("equip", {}).get(lugar)
	if it == null or not dados.itens.has(it.k) or quebrado(it) or not reforco_ok(it):
		return 0.0
	return pct_arma_item(it)

# quanto de dano a Força/Int está dando (André 2026-11-28: atributo mostra valor, não %; atualiza a cada ponto
# colocado); a mesma conta de calcular_status, com o % da arma e os bônus de dano do equipamento
func dano_do_atributo(k: String, x: float) -> float:
	var nivel_k := 1.0 + 0.08 * (int(prog.nivel) - 1)
	var pct := pct_arma("espada" if k == "for" else "cajado")
	return 10.0 * nivel_k * bonus_atr_dano(x) * (1 + pct) * (1.0 + bonus_equip().danoK)

func calcular_status() -> Dictionary:
	var a: Dictionary = prog.atr
	var n: int = prog.nivel
	var eq := bonus_equip()
	var nivel_k := 1.0 + 0.08 * (n - 1)
	var R: Dictionary = regen()
	var defesa: float = a["for"] + (3 if passiva("pele_pedra") else 0) + eq.defesa
	return {
		"vidaMax": round(84 + 8 * a.vit + 4 * a["for"] + 6 * (n - 1) + eq.vida),
		"manaMax": round((82 + 6 * a.int + 2 * (n - 1) + eq.mana) * (1.1 if passiva("mente_arcana") else 1.0)),
		# fora de combate (REGEN de shared/dados.js, números do Quimera); em luta main.gd aplica vidaCombate/manaCombate
		"regenMana": (float(R.mana) + float(R.manaNivel) * n + float(R.manaInt) * a.int + (float(R.manaMente) if passiva("mente_arcana") else 0.0)) * (1.0 + eq.regenManaK),
		"regenVida": float(R.vida) + float(R.vidaNivel) * n + float(R.vidaVit) * a.vit,
		"defesa": defesa, "reducao": defesa / (defesa + 24.0),
		# dano da arma em % (DANO_ARMA de shared/dados.js, André 2026-11-28): nível x (1 + bônus do atributo x (1 + % da arma))
		"danoFisico": 10.0 * nivel_k * (1 + bonus_atr_dano(a["for"]) * (1 + pct_arma("espada"))) * (1.0 + eq.danoK),
		"danoMagico": 10.0 * nivel_k * (1 + bonus_atr_dano(a.int) * (1 + pct_arma("cajado"))) * (1.0 + eq.danoK),
		"critico": min(1.0, 0.0455 + 0.0015 * a.des + (0.02 if passiva("sorte_arcana") else 0.0) + eq.critico),
		"danoCritico": eq.danoCritico, # somado no golpe crítico (André 2026-11-17)
		"recarga": min(0.4, 0.0133 * a.des),
		"areaK": eq.areaK,
		"estaminaMax": round(float(dados.estamina.base) + float(dados.estamina.porNivel) * n + float(dados.estamina.porDes) * a.des),
	}

# ---------- vigor e profissões (igual a shared/progresso.js; dados de shared/dados.js) ----------
func agora_ms() -> float:
	return Time.get_unix_time_from_system() * 1000.0 + relogio

func vigor() -> float:
	var s: float = max(0.0, agora_ms() - float(prog.vigor.t)) / 1000.0
	return min(vigor_max(), float(prog.vigor.v) + s / float(dados.vigor.enche) * float(dados.vigor.max))

# máximo da conta (André 2026-11-24): sobe com o nível; o servidor grava em prog.vigor.m (shared/progresso.js vigorMax)
func vigor_max() -> float:
	return float(prog.vigor.get("m", dados.vigor.max)) if prog.vigor is Dictionary else float(dados.vigor.max)

# ---------- dia e noite (igual a shared/progresso.js horaDoJogo; dados em shared/dados.js DIA e CAMA) ----------
# hora do jogo (0 a 24) no relógio da conta: prog.dia = {h, t}; conta que nunca dormiu segue o relógio do mundo
func hora_do_jogo() -> float:
	var D: Dictionary = dados.get("dia", {"horaSeg": 30, "comeco": 8})
	var dia = prog.get("dia")
	var h0: float = float(dia.h) if dia is Dictionary else float(D.comeco)
	var t0: float = float(dia.t) if dia is Dictionary else 0.0
	return fposmod(h0 + (agora_ms() - t0) / 1000.0 / float(D.horaSeg), 24.0)

static func eh_noite_h(h: float, D: Dictionary) -> bool:
	return h >= float(D.get("noite", 19)) or h < float(D.get("manha", 5))

# segundos até a cama dar vigor de novo (0 = pronta)
func cama_vigor_em() -> float:
	var C: Dictionary = dados.get("cama", {"cada": 21600})
	return max(0.0, (float(prog.get("camaT", 0)) + float(C.cada) * 1000.0 - agora_ms()) / 1000.0)

# segundos até o vigor encher
func vigor_cheio_em() -> float:
	return (vigor_max() - vigor()) / float(dados.vigor.max) * float(dados.vigor.enche)

static func prof_nivel_pts(pts: float, maxn: int) -> int:
	return min(maxn, int(floor(sqrt(pts / 8.0))) + 1)

func prof_nivel(k: String) -> int:
	return prof_nivel_pts(float(prog.prof.get(k, 0.0)), int(dados.profMax))

# nível da profissão basta, ou a missão da vez pede essa receita (hi.livre: a missão nunca trava, André 2026-11-12)
func prof_ok(k: String, nivel: int, faz: String) -> bool:
	if prof_nivel(k) >= nivel:
		return true
	var l = hist_info.get("livre", [])
	return l is Array and faz in l

static func prof_pontos(nv: int) -> float:
	return 8.0 * (nv - 1) * (nv - 1)

static func prof_rank(nv: int) -> int:
	return 10 if nv >= 20 else 9 if nv >= 19 else int((nv - 1) / 2)

# o que o rank dá: menos vigor, rapidez e chance de +1 na coleta
func prof_bonus(k: String) -> Dictionary:
	var r := prof_rank(prof_nivel(k))
	return {"rank": r, "menosVigor": 0.04 * r, "rapidez": 1.0 + 0.035 * r, "extra": 0.02 * r}

func mercador() -> Dictionary:
	var f: float = float(prof_nivel("mer") - 1) / float(int(dados.profMax) - 1)
	return {"venda": float(dados.mercador.venda) * f, "compra": float(dados.mercador.compra) * f}

# vigor de um pack (shared/transporte.js vigorPack, André 2026-11-30): profissão Mercador (-4% por rank) + título de Mercador em uso
func vigor_pack() -> float:
	var base := float(dados.get("packRegras", {}).get("vigor", 12))
	var tv := 0.0
	var tit = prog.get("tit")
	if tit is Dictionary:
		var uso := str(tit.get("uso", ""))
		var T: Dictionary = dados.get("titulos", {}).get(uso, {})
		if uso != "" and (tit.get("tem", []) as Array).has(uso) and str(T.get("cond", {}).get("prof", "")) == "mer":
			tv = float(T.get("b", {}).get("vigor", 0.0))
	return round(base * maxf(0.0, 1.0 - prof_bonus("mer").menosVigor - tv) * 10.0) / 10.0

func chance_raridade(k: String) -> float:
	var R: Dictionary = dados.raridadeCriar
	return float(R.base) + (float(R.max) - float(R.base)) * float(prof_nivel(k) - 1) / float(int(dados.profMax) - 1)

func custo_vigor(k: String, base: float) -> float:
	return base * (1.0 - prof_bonus(k).menosVigor)

# quantos de um material tem na mochila
# água do regador de 0 a 1 (shared/dados.js HORTA.agua; prog.agua é o que sobrou)
func agua_frac() -> float:
	var cap := float(dados.get("horta", {}).get("agua", 20))
	return float(prog.get("agua", cap)) / maxf(cap, 1.0)

func contar(k: String) -> int:
	var n := 0
	for o in prog.mochila:
		if o != null and o.k == k and not o.has("h"):
			n += int(o.get("n", 1))
	return n

# André 2026-11-29: nas mesas do clã (criar, fornalha, fogão...) o Baú do Clã vale como mochila. O servidor manda o que ele tem
# ao alcance (evento matcla, e mc na janela da fornalha): mat_cla = { k: quantidade } ({} fora das mesas). Só o Baú do Clã.
var mat_cla := {}
func contar_mat(k: String) -> int: # mochila + Baú do Clã ao alcance (receitas e materiais de criar)
	return contar(k) + int(mat_cla.get(k, 0))

func preco_compra(o: Dictionary) -> int: # poção: preco + porNivel x nível (shared/dados.js precoLoja, André 2026-11-16)
	var base := float(round(float(o.preco) + float(o.get("porNivel", 0)) * float(maxi(1, int(prog.get("nivel", 1))))))
	return max(1, int(round(base * (1.0 - mercador().compra))))

# ---------- mochila e equipamento (igual a shared/progresso.js; os dados vêm de shared/dados.js) ----------
static func item_int(it):
	if not (it is Dictionary) or not it.has("k"):
		return null
	var r := {"k": "peitoral" if str(it.k) == "manto" else "colar" if str(it.k) == "oculos" else str(it.k)} # conta antiga: o Manto virou Peitoral; Óculos virou Colar (André 2026-11-03)
	for c in ["r", "n", "nv", "d", "e"]: # d: durabilidade gasta (sem d = inteira; MORTE em shared/dados.js) · e: reforço (+1, +2...)
		if it.has(c):
			r[c] = int(it[c])
	if it.has("h"):
		r.h = str(it.h)
	if it.get("cad", false): # cadeado (André 2026-11-07): não vende, não joga fora, não vai para troca
		r.cad = 1
	return r

# Raro em diante não se cria direto (André 2026-11-09: "você tem que começar da anterior"): a linha da raridade r
# é evoluir uma peça da raridade r-1 (mesma conta do servidor, Simulacao.receitaEvoluir). rar 0 = a receita de sempre.
func receita_na_raridade(rk: String, rar: int) -> Dictionary:
	var R: Dictionary = dados.receitas[rk]
	if rar <= 0 or not dados.has("catalisador") or not dados.itens[str(R.faz)].has("lugar"):
		return R
	var C: Dictionary = dados.catalisador
	var tipo := "arma" if str(dados.itens[str(R.faz)].lugar) in ["espada", "cajado"] else "armadura"
	var usa := {str(C[tipo][rar - 1]): 1}
	usa.merge(C.usa[tipo][rar - 1])
	return {"prof": R.prof, "faz": R.faz, "nivel": 1, "vigor": float(C.vigor), "usa": usa, "rar": rar}

# peça da mochila que dá para evoluir para a raridade rar (a mesma peça na raridade de baixo; sem reforço primeiro)
func peca_para_evoluir(k: String, rar: int) -> int:
	var melhor := -1
	for i in prog.mochila.size():
		var o = prog.mochila[i]
		if o != null and str(o.k) == k and int(o.get("r", 0)) == rar - 1 and not o.has("n"):
			if melhor < 0 or int(o.get("e", 0)) < int(prog.mochila[melhor].get("e", 0)):
				melhor = i
	return melhor

func eh_equip(it) -> bool:
	return it is Dictionary and dados.itens.has(it.k) and dados.itens[it.k].has("lugar")

# quantas peças de cada raridade (ou melhor) estão no corpo; a Arma conta pela melhor entre espada e cajado
func pecas_conjunto() -> Array:
	var r := func(l): return int(prog.equip[l].r) if prog.equip.get(l) != null and not quebrado(prog.equip[l]) else -1 # quebrada não conta
	var lugares := [r.call("cabeca"), r.call("corpo"), r.call("pernas"), r.call("capa"), r.call("pes"), r.call("acessorio"), max(r.call("espada"), r.call("cajado"))]
	var n := []
	for i in dados.raridades.size():
		n.append(lugares.filter(func(x): return x >= i).size())
	return n

# o melhor bônus de conjunto para 2, 3 e 6 peças: {"2": raridade, ...} (0 = nenhum)
func conjunto_ativo() -> Dictionary:
	var n := pecas_conjunto()
	var r := {}
	for t in ["2", "3", "6"]:
		r[t] = 0
		for i in range(1, dados.conjunto.size()):
			if n[i] >= int(t):
				r[t] = i
	return r

func bonus_equip() -> Dictionary:
	var b := {"vida": 0.0, "mana": 0.0, "defesa": 0.0, "critico": 0.0, "danoCritico": 0.0, "danoFisico": 0.0, "danoMagico": 0.0, "danoK": 0.0, "areaK": 0.0, "regenManaK": 0.0}
	if not prog.has("equip"):
		return b
	for l in dados.lugares:
		var it = prog.equip.get(l)
		if it == null or not dados.itens.has(it.k) or quebrado(it): # quebrada: sem bônus até o Tomás consertar
			continue
		if not reforco_ok(it): # como no Quimera: reforçada além do seu atributo não dá bônus
			continue
		var st: Dictionary = dados.itens[it.k].st
		for c in st:
			b[c] += float(st[c][int(it.r)]) * reforco_k(it, c)
	# o conjunto antigo (dados.conjunto) não vale mais (André 2026-11-17, remoção aprovada): só o de crítico
	var tab: Array = dados.get("conjuntoCritico", []) # conjunto (André 2026-11-17): níveis 2, 4 e 6 somam
	var n := pecas_conjunto()
	for t in ["2", "4", "6"]:
		var melhor := 0
		for r in range(1, tab.size()):
			if n[r] >= int(t):
				melhor = r
		if melhor > 0:
			var bon: Dictionary = tab[melhor][t]
			for c in bon:
				b[c] += float(bon[c])
	return b

# ---------- reforço de equipamento (igual a shared/progresso.js; REFORCO em shared/dados.js, como no Quimera) ----------
func reforco_dados() -> Dictionary:
	if dados.has("reforco"): # FPS parte 51: o get com a tabela reserva montava a tabela a cada chamada (~110 por atualizar do menu)
		return dados["reforco"]
	return {"max": [0, 10, 20, 30, 40], "chance": [100, 80, 75, 70, 66, 62, 59, 56, 53, 50, 48, 46, 44, 42, 40, 38, 36, 34, 32, 30, 29, 28, 27, 26, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25],
		"custo": {"base": 10, "porRaridade": 12, "sobe": 1.07}, "seguro": 5, "bonus": 0.4, "bonusCritico": 0.2, "atributo": {"livre": 2, "porNivel": 10}, "tempo": 1.6}

# multiplicador de um número da peça pelo reforço (+0 = 1; o crítico sobe a metade)
func reforco_k(it, c: String) -> float:
	var e := int(it.get("e", 0)) if it is Dictionary else 0
	var R := reforco_dados()
	return 1.0 + float(R.bonusCritico if c == "critico" or c == "danoCritico" else R.bonus) * e

func reforco_max(it) -> int:
	return int(reforco_dados().max[int(it.r)]) if eh_equip(it) else 0

func chance_reforco(e: int) -> int:
	var ch: Array = reforco_dados().chance
	return int(ch[min(e, ch.size() - 1)])

# a etapa da história que ensina essa ação não cobra (servidor manda gratis em hist_info; shared/kit.js)
func etapa_gratis(ev: String) -> bool:
	return str(hist_info.get("ev", "")) == ev and bool(hist_info.get("gratis", false))

func custo_reforco(it) -> int:
	if etapa_gratis("reforcar"):
		return 0
	var C: Dictionary = reforco_dados().custo
	return int(round((float(C.base) + float(C.porRaridade) * int(it.r)) * pow(float(C.sobe), int(it.get("e", 0)))))

# Tecido que a tentativa gasta (André 2026-11-09, igual a materialReforco em shared/progresso.js): arma não gasta;
# armadura 1 até +10, 2 até +20... Devolve {"k", "n"} ou {} (não gasta)
func material_reforco(it) -> Dictionary:
	if etapa_gratis("reforcar"):
		return {}
	var M = reforco_dados().get("material", {"k": "tecido", "porFaixa": 10})
	var l: String = str(dados.itens[it.k].get("lugar", ""))
	if M == null or l == "espada" or l == "cajado":
		return {}
	return {"k": str(M.k), "n": int(floor(float(int(it.get("e", 0))) / float(M.porFaixa))) + 1}

func reforco_falhou(e: int) -> int:
	var s := int(reforco_dados().seguro)
	return max(int(floor(float(e) / s)) * s, e - 1)

# atributo que a peça pede para chegar no reforço e: [chave ("for", "int" ou "maior"), quanto] (0 = não pede)
func reforco_precisa(it, e: int) -> Array:
	var A: Dictionary = reforco_dados().atributo
	var n := 0 if e <= int(A.livre) else int(A.porNivel) * e
	var l: String = dados.itens[it.k].lugar
	return ["for" if l == "espada" else "int" if l == "cajado" else "maior", n]

func atributo_reforco(k: String) -> int:
	var a: Dictionary = prog.get("atr", {})
	return max(int(a.get("for", 0)), int(a.get("int", 0))) if k == "maior" else int(a.get(k, 0))

static func nome_atributo_reforco(k: String) -> String:
	return "Força" if k == "for" else "Inteligência" if k == "int" else "Força ou Inteligência"

# pode usar a peça com o reforço que ela tem? (Quimera: sem o atributo não equipa e, no corpo, não dá bônus)
func reforco_ok(it) -> bool:
	var e := int(it.get("e", 0)) if it is Dictionary else 0
	if e <= 0:
		return true
	var pr := reforco_precisa(it, e)
	return atributo_reforco(pr[0]) >= int(pr[1])

func texto_reforco_precisa(it) -> String:
	var pr := reforco_precisa(it, int(it.get("e", 0)))
	return "Precisa %d de %s (você tem %d)" % [pr[1], nome_atributo_reforco(pr[0]), atributo_reforco(pr[0])]

# por que não dá para tentar agora ("" = dá)
func reforco_erro(it) -> String:
	if not eh_equip(it):
		return "Só equipamento se reforça"
	var e := int(it.get("e", 0))
	if reforco_max(it) <= 0:
		return "Peça Comum não dá pra reforçar"
	if e >= reforco_max(it):
		return "Reforço no máximo!"
	var pr := reforco_precisa(it, e + 1)
	if atributo_reforco(pr[0]) < int(pr[1]):
		return "Você não pode reforçar mais: não tem atributo suficiente (precisa %d de %s, você tem %d)" % [pr[1], nome_atributo_reforco(pr[0]), atributo_reforco(pr[0])]
	if int(prog.ouro) < custo_reforco(it):
		return "Ouro insuficiente (%d/%d)" % [int(prog.ouro), custo_reforco(it)]
	var mat := material_reforco(it)
	if not mat.is_empty() and contar(mat.k) < int(mat.n):
		return "%s insuficiente (%d/%d)" % [str(dados.itens[mat.k].nome), contar(mat.k), int(mat.n)]
	return ""

# sem internet: tenta aqui mesmo (online quem sorteia é o servidor). Devolve como o evento 'reforco' do servidor
func reforcar(it) -> Dictionary:
	var erro := reforco_erro(it)
	if erro != "":
		return {"erro": erro}
	var de := int(it.get("e", 0))
	var custo := custo_reforco(it)
	prog.ouro = int(prog.ouro) - custo
	var mat := material_reforco(it)
	var falta := int(mat.get("n", 0))
	var i: int = prog.mochila.size() - 1 # tipo explícito: mochila não tem tipo e o Godot recusava o script inteiro (jogo não abria)
	while falta > 0 and i >= 0:
		var o = prog.mochila[i]
		if o != null and o.k == mat.k and not o.has("h"):
			var t: int = min(falta, int(o.get("n", 1)))
			falta -= t
			if int(o.get("n", 1)) - t <= 0:
				prog.mochila[i] = null
			else:
				o.n = int(o.n) - t
		i -= 1
	var ok: bool = randf() * 100.0 < chance_reforco(de)
	var e := de + 1 if ok else reforco_falhou(de)
	if e > 0:
		it.e = e
	else:
		it.erase("e")
	st = calcular_status()
	mudou = true
	return {"ok": ok, "de": de, "e": e, "custo": custo, "nome": nome_item(it)}

# ---------- durabilidade e penalidade de morte (igual a shared/progresso.js; MORTE em shared/dados.js) ----------
func morte_dados() -> Dictionary:
	if dados.has("morte"): # FPS parte 51: sem montar a tabela reserva a cada chamada (~115 por atualizar do menu)
		return dados["morte"]
	return {"ouro": 0.1, "desgaste": 10, "durMax": 100, "conserto": 0.3, "xp": 0.05}

func durab(it) -> int:
	return int(it.d) if it is Dictionary and it.has("d") else int(morte_dados().durMax)

func quebrado(it) -> bool:
	return eh_equip(it) and durab(it) <= 0

func custo_conserto(it) -> int:
	var M := morte_dados()
	if not eh_equip(it) or durab(it) >= int(M.durMax):
		return 0
	var inteira: float = float(M.consertoTabela[int(it.r)]) if M.has("consertoTabela") else float(dados.vendaEquip[int(it.r)]) * float(M.conserto) # André 2026-11-16
	return max(1, int(ceil(float(int(M.durMax) - durab(it)) / float(M.durMax) * inteira)))

# ouro para consertar tudo (corpo e mochila)
func custo_conserto_tudo() -> int:
	var t := 0
	for l in dados.lugares:
		t += custo_conserto(prog.equip.get(l))
	for it in prog.mochila:
		t += custo_conserto(it)
	return com_desconto(t)

# vantagem D da Guilda (shared/progresso.js comDesconto): o total do conserto fica mais barato
func com_desconto(t: int) -> int:
	var v = guilda.get("v")
	var d: float = float(v.get("conserto", 0.0)) if v is Dictionary else 0.0
	return max(1, int(ceil(t * (1.0 - d)))) if t > 0 and d > 0.0 else t

# sem internet: o Tomás conserta aqui mesmo. Devolve o aviso
func consertar_tudo() -> String:
	var custo := custo_conserto_tudo()
	if custo <= 0:
		return "Nada para consertar: está tudo inteiro"
	if int(prog.ouro) < custo:
		return "O conserto custa %d de ouro (faltam %d)" % [custo, custo - int(prog.ouro)]
	var n := 0
	for l in dados.lugares:
		if custo_conserto(prog.equip.get(l)) > 0:
			prog.equip[l].erase("d")
			n += 1
	for it in prog.mochila:
		if custo_conserto(it) > 0:
			it.erase("d")
			n += 1
	prog.ouro = int(prog.ouro) - custo
	st = calcular_status()
	mudou = true
	return "Tomás consertou %d %s por %d de ouro" % [n, "peça" if n == 1 else "peças", custo]

# peça gasta escolhida na tela do conserto (André 2026-11-18): {"lugar": l} (no corpo) ou {"i": i} (mochila); null = não há
func peca_em(onde: Dictionary):
	if onde.has("lugar"):
		return prog.equip.get(str(onde.lugar))
	var i := int(onde.get("i", -1))
	return prog.mochila[i] if i >= 0 and i < prog.mochila.size() else null

# todas as peças gastas, corpo primeiro: [{"lugar": l} ou {"i": i}, ...]
func pecas_gastas() -> Array:
	var r := []
	for l in dados.lugares:
		if custo_conserto(prog.equip.get(l)) > 0:
			r.append({"lugar": l})
	for i in prog.mochila.size():
		if custo_conserto(prog.mochila[i]) > 0:
			r.append({"i": i})
	return r

# ouro para consertar as peças marcadas
func custo_conserto_lista(lista: Array) -> int:
	var t := 0
	for o in lista:
		t += custo_conserto(peca_em(o))
	return com_desconto(t)

# sem internet: as peças marcadas, todas inteiras ou nenhuma (igual a shared/progresso.js consertarPecas)
func consertar_pecas(lista: Array) -> String:
	var pecas := []
	var vistos := {} # a mesma peça marcada duas vezes conta uma (pela posição: duas peças iguais são peças diferentes)
	for o in lista:
		var chave := ("l:%s" % o.lugar) if o.has("lugar") else ("i:%d" % int(o.get("i", -1)))
		var it = peca_em(o)
		if custo_conserto(it) > 0 and not vistos.has(chave):
			vistos[chave] = true
			pecas.append(it)
	if pecas.is_empty():
		return "Nada para consertar: está tudo inteiro"
	var custo := 0
	for it in pecas:
		custo += custo_conserto(it)
	if int(prog.ouro) < custo:
		return "O conserto custa %d de ouro (faltam %d)" % [custo, custo - int(prog.ouro)]
	prog.ouro = int(prog.ouro) - custo
	for it in pecas:
		it.erase("d")
	st = calcular_status()
	mudou = true
	return "Tomás consertou %d %s por %d de ouro" % [pecas.size(), "peça" if pecas.size() == 1 else "peças", custo]

# sem internet, caiu: perde XP e o equipamento do corpo desgasta. Devolve o texto para quando levantar (ouro: MORTE.ouro = 0 desde André 2026-11-18)
func penalidade_morte() -> String:
	var M := morte_dados()
	var ouro := int(floor(int(prog.ouro) * float(M.ouro)))
	prog.ouro = int(prog.ouro) - ouro
	var xp := int(floor(max(0, int(prog.get("xp", 0))) * float(M.get("xp", 0.0)))) # André 2026-11-11: 5% do XP do nível atual
	prog.xp = max(0, int(prog.get("xp", 0)) - xp)
	var quebrou := []
	for l in dados.lugares:
		var it = prog.equip.get(l)
		if not eh_equip(it):
			continue
		var antes := durab(it)
		if antes <= 0:
			continue
		it["d"] = max(0, antes - int(M.desgaste))
		if int(it.d) == 0:
			quebrou.append(nome_item(it))
	st = calcular_status()
	mudou = true
	var t := (". Perdeu %d de ouro" % ouro) if ouro > 0 else ""
	if xp > 0:
		t += ". Perdeu %d de XP" % xp
	t += ". O equipamento desgastou"
	if quebrou.size() > 0:
		t += "; quebrou: %s (o Tomás conserta)" % ", ".join(quebrou)
	return t

# ---------- organizar a mochila (André 2026-11-07; igual a organizar() de shared/progresso.js, que é quem vale online) ----------
func grupo_item(it: Dictionary) -> String:
	var d: Dictionary = dados.itens.get(it.k, {})
	if d.has("lugar"):
		return "equip"
	if it.k == "tomo":
		return "tomo"
	if d.has("usar"):
		return "consumivel"
	if d.has("ferramenta"):
		return "ferramenta"
	if d.has("obra"):
		return "obra"
	if str(it.k).begins_with("semente_"):
		return "semente"
	if d.get("mat", false):
		return "material"
	return "outro"

func organizar(lista: Array) -> Array:
	var ordem: Array = dados.get("organizar", ["equip", "consumivel", "tomo", "ferramenta", "obra", "semente", "material", "outro"])
	var pilhas := {}
	var itens: Array = []
	for o in lista:
		if o == null:
			continue
		if eh_equip(o) or not o.has("n") or not dados.itens.has(o.k):
			itens.append(o.duplicate())
			continue
		var chave := "%s|%s|%s|%s" % [o.k, o.get("h", ""), o.get("nv", ""), 1 if o.get("cad", false) else ""] # pilha com cadeado fica à parte
		if pilhas.has(chave):
			pilhas[chave].n = int(pilhas[chave].n) + int(o.n)
		else:
			pilhas[chave] = o.duplicate()
	for o in pilhas.values():
		var mx: int = max(1, int(dados.itens[o.k].get("pilha", 1)))
		var n: int = int(o.n)
		while n > 0:
			var q: Dictionary = o.duplicate()
			q.n = min(n, mx)
			itens.append(q)
			n -= mx
	var g := func(it) -> int:
		var x: int = ordem.find(grupo_item(it))
		return x if x >= 0 else ordem.size()
	var l := func(it) -> int:
		var x: int = dados.lugares.find(dados.itens.get(it.k, {}).get("lugar", ""))
		return x if x >= 0 else dados.lugares.size()
	itens.sort_custom(func(a, b):
		var ca: bool = bool(a.get("cad", false)) # André 2026-11-09: trancados vão para o começo
		if ca != bool(b.get("cad", false)): return ca
		if g.call(a) != g.call(b): return g.call(a) < g.call(b)
		if l.call(a) != l.call(b): return l.call(a) < l.call(b)
		if int(a.get("r", 0)) != int(b.get("r", 0)): return int(a.get("r", 0)) > int(b.get("r", 0))
		if int(a.get("e", 0)) != int(b.get("e", 0)): return int(a.get("e", 0)) > int(b.get("e", 0))
		var na := nome_item(a)
		var nb := nome_item(b)
		if na != nb: return na.naturalnocasecmp_to(nb) < 0
		if int(a.get("nv", 0)) != int(b.get("nv", 0)): return int(a.get("nv", 0)) > int(b.get("nv", 0))
		return int(a.get("n", 0)) > int(b.get("n", 0)))
	if itens.size() > lista.size():
		return lista
	var r: Array = []
	r.resize(lista.size())
	for i in itens.size():
		r[i] = itens[i]
	return r

func nome_item(it) -> String:
	if not (it is Dictionary) or not dados.itens.has(it.k):
		return ""
	if eh_equip(it):
		var mais := " +%d" % int(it.e) if int(it.get("e", 0)) > 0 else ""
		if Idioma.ingles():
			return "%s %s" % [Idioma.t(dados.raridades[int(it.r)].nome), Idioma.t(dados.itens[it.k].nome)] + mais
		return "%s %s" % [dados.itens[it.k].nome, dados.raridades[int(it.r)].nome] + mais
	if it.k == "tomo":
		return "%s %s" % [Idioma.t(habs[it.h].tomo), dados.romano[int(it.nv)]]
	return Idioma.t(dados.itens[it.k].nome)

const COR_MAT := {"minerio_ferro": "b9b2a6", "minerio_cobre": "d99060", "cristal": "a98cff", "lenha": "c79a62", "barra_ferro": "d6dbe0",
	"barra_cobre": "e8a06a", "carvao": "4a4644", "pedra": "9a958c", "barra_aco": "9fb0c2", "couro": "b07a4a", "tecido": "c9a6e8"}
func cor_item(it) -> Color:
	if eh_equip(it):
		return Color(dados.raridades[int(it.r)].cor)
	if eh_lore(it): # roupa de Lore: lilás (só visual, sem raridade)
		return Color("e2a6ff")
	if dados.itens.has(it.k) and dados.itens[it.k].has("cr"): # catalisador (Runa/Selo): cor da raridade que ele dá
		return Color(dados.raridades[int(dados.itens[it.k].cr)].cor)
	if COR_MAT.has(it.k):
		return Color(COR_MAT[it.k])
	if dados.itens.has(it.k) and dados.itens[it.k].has("cor"): # sementes e colheita da horta (cor da planta)
		return Color(str(dados.itens[it.k].cor))
	if it.k == "pocao":
		return Color("ff6b5e")
	if it.k == "pocao_mana":
		return Color("5aa8ff")
	if it.k == "tomo": # borda do livro (André 2026-11-07): cinza = não precisa mais, verde = usa agora, laranja = vai precisar
		return [Color("8a8a8a"), Color("5fd35a"), Color("ff9a3c")][estado_tomo(it)]
	return Color.WHITE

# 0 = não precisa mais (a skill já passou desse nível), 1 = dá para usar agora, 2 = vai precisar, mas ainda não dá
func estado_tomo(it) -> int:
	if not it.has("h") or not it.has("nv") or not habs.has(it.h):
		return 0
	var nv := nivel_de(it.h)
	if nv >= int(it.nv) or nv >= maximo(it.h):
		return 0
	if liberada(it.h) and nv == int(it.nv) - 1 and uso_de(it.h) >= usos_para_subir(nv):
		return 1
	return 2

# o que se colhe na horta da Vila dos Lotes (shared/dados.js PLANTAS): ícone de colheita na cor da planta
const COLHEITA := ["rabanete", "cenoura", "batata", "tomate", "milho", "abobora"]
# FPS parte 51: ResourceLoader.exists custa uns 10 µs e o ícone de cada item perguntava até duas vezes a cada atualizar
# do menu (umas 100 perguntas com a mochila aberta). O res:// só muda quando o inicio.gd carrega os pacotes, antes de o
# jogo abrir, então a resposta de cada arquivo fica guardada.
static var _arquivo_existe := {}
static func _existe(caminho: String) -> bool:
	var r = _arquivo_existe.get(caminho)
	if r == null:
		r = ResourceLoader.exists(caminho)
		_arquivo_existe[caminho] = r
	return r
# a heroína usa o elmo como tiara (armadura.gd usa_tiara, André 2026-12-16): o ícone do elmo vira a tiara também
static var heroi_tiara := false
static func icone_item(it) -> String:
	if heroi_tiara and it.k == "chapeu":
		return "it_tiara_ouro" if int(it.get("r", 0)) >= 2 else "it_tiara"
	if it.k == "carrinho" and carrinho_fora:
		return "it_carrinho_fora" # no mundo: o mesmo carrinho com a seta de voltar (toque = guarda)
	if it.k == "navio" and navio_fora:
		return "it_navio_fora"
	# pintado em icones/itens/<k>.png vem primeiro (minérios, barras, colheita, sementes... ganharam pintura própria em 2026-11-06)
	if not (it.has("r") and int(it.r) >= (2 if it.k == "calca" else 1) and _existe("res://icones/itens/%s_aco.png" % it.k)) \
			and _existe("res://icones/itens/%s.png" % it.k):
		return "it_" + str(it.k)
	if str(it.k).begins_with("barra_"):
		return "it_barra"
	if str(it.k).begins_with("minerio_") or it.k == "carvao" or it.k == "pedra":
		return "it_minerio"
	if str(it.k).begins_with("semente_"): # Vila dos Lotes: sementes e o que se colhe na horta (cor de cada planta)
		return "it_semente"
	if it.k in COLHEITA or it.k == "maca": # maçã da macieira plantada (2026-11-16): o mesmo desenho, na cor dela
		return "it_colheita"
	if it.k == "resina": # resina do pinheiro plantado (2026-11-16)
		return "it_minerio"
	if str(it.k).begins_with("obra_"): # peças da construção (criar e colocar, 2026-11-04): o mesmo ícone da barra
		return "cs_" + str(it.k).substr(5)
	if it.k == "enxada":
		return "cs_enxada"
	if it.k == "regador":
		return "cs_regar"
	if it.k == "picareta": # picareta e machado de pedra (André 2026-11-07): o mesmo desenho das profissões
		return "pf_min"
	if it.k == "machado":
		return "pf_len"
	# pintado em icones/itens/<k>.png; armadura do Raro em diante é de aço (<k>_aco.png)
	if it.has("r") and int(it.r) >= (2 if it.k == "calca" else 1) and _existe("res://icones/itens/%s_aco.png" % it.k):
		return "it_%s_aco" % it.k
	if _existe("res://icones/itens/%s.png" % it.k):
		return "it_" + str(it.k)
	return "it_" + ("pocao" if it.k == "pocao_mana" else str(it.k))

func eh_mat(it) -> bool:
	return it is Dictionary and dados.itens.has(it.k) and dados.itens[it.k].get("mat", false)

func preco_venda(it) -> int:
	var v := 0
	if eh_equip(it):
		v = int(dados.vendaEquip[int(it.r)])
	elif it.k == "tomo":
		v = int(dados.vendaTomo) * int(it.nv)
	else:
		v = int(dados.itens[it.k].get("venda", 1))
	return int(round(v * (1.0 + mercador().venda)))

const NOME_ST := {"vida": "Vida", "mana": "Mana", "defesa": "Defesa", "critico": "Crítico", "danoCritico": "Dano crítico", "danoFisico": "Dano físico", "danoMagico": "Dano mágico",
	"danoK": "Dano", "areaK": "Área das skills", "regenManaK": "Regeneração de mana"}
static func texto_st(c: String, v: float) -> String:
	if c in ["critico", "danoK", "areaK", "regenManaK"]:
		return "+%s%% %s" % [num(v * 100, 1), Idioma.t(NOME_ST[c])]
	return "+%s %s" % [num(v, 0), Idioma.t(NOME_ST[c])]

# o que a peça dá: "+3 Defesa · +7 Vida"
func texto_item(it) -> String:
	if eh_equip(it):
		var p := []
		var st: Dictionary = dados.itens[it.k].st
		for c in st:
			if (c == "danoFisico" or c == "danoMagico") and dados.has("danoArma"): # arma dá % de dano (André 2026-11-28)
				# "Int +13% (+28 dano)": entre parênteses o dano que a arma soma com o atributo de agora (André 2026-11-28)
				var ka: String = "for" if c == "danoFisico" else "int"
				var extra: float = 10.0 * (1.0 + 0.08 * (int(prog.get("nivel", 1)) - 1)) * bonus_atr_dano(float(prog.get("atr", {}).get(ka, 3))) * pct_arma_item(it) * (1.0 + bonus_equip().danoK)
				p.append("%s +%s%% (+%s dano)" % [Idioma.t("For" if c == "danoFisico" else "Int"), num(pct_arma_item(it) * 100, 0), num(extra, 0)])
				continue
			var v: float = float(st[c][int(it.r)]) * reforco_k(it, c)
			if v > 0:
				p.append(texto_st(c, v))
		return " · ".join(p)
	if it.k == "tomo":
		return "Sobe %s do Nv %d para o %d (com a barra de usos cheia)." % [habs[it.h].nome, int(it.nv) - 1, int(it.nv)]
	return str(dados.itens[it.k].get("desc", ""))

func texto_bonus(raridade: int, t: String) -> String:
	var p := []
	var bon: Dictionary = dados.conjunto[raridade][t]
	for c in bon:
		p.append(texto_st(c, float(bon[c])))
	return ", ".join(p)

# ---------- sem internet: mexer na mochila só neste celular (não grava na conta, como o resto do treino) ----------
# o que aparece no corpo: o equipamento, sem o capacete quando o jogador escolheu esconder (o bônus continua)
func equip_visivel() -> Dictionary:
	var eq: Dictionary = prog.get("equip", {}).duplicate()
	if prog.get("semCapacete", false):
		eq.erase("cabeca")
	if prog.get("semCapa", false): # capa escondida (André 2026-12-18)
		eq.erase("capa")
	return eq

func equipar(i: int) -> void:
	var it = prog.mochila[i]
	if not eh_equip(it) or not reforco_ok(it): # reforço acima do atributo não equipa (igual ao Quimera)
		return
	var l: String = dados.itens[it.k].lugar
	prog.mochila[i] = prog.equip.get(l)
	prog.equip[l] = it
	st = calcular_status()
	mudou = true

func tirar(l: String) -> String:
	if prog.equip.get(l) == null:
		return ""
	var v: int = prog.mochila.find(null)
	if v < 0:
		return "Mochila cheia"
	prog.mochila[v] = prog.equip[l]
	prog.equip[l] = null
	st = calcular_status()
	mudou = true
	return ""

# ---------- roupa de Lore (André 2026-12-16; igual a Simulacao.item lore_vestir/lore_tirar, que é quem vale online) ----------
# corpo de base de um visual: moça "ruiva" ou rapaz "cabelo_m" (shared/dados.js corpoLore)
func corpo_lore(visual: String) -> String:
	var v: String = str(dados.criador.get("corposAntigos", {}).get(visual, visual))
	return "cabelo_m" if v == "cabelo_m" else "ruiva"

func lore_serve(id: String, visual: String) -> bool:
	var pc = dados.get("lore", {}).get("pecas", {}).get(id)
	return pc is Array and corpo_lore(visual) in pc[2]

# a roupa escolhida no álbum no texto do lore.gd ("a+b+c"), só as peças do corpo de agora; null = nenhuma (loreCombo)
func lore_combo(visual: String, lore = null):
	var lo = lore if lore is Dictionary else prog.get("lore", {})
	var ids := []
	for l in dados.get("lore", {}).get("lugares", []):
		var id = lo.get(l)
		if id is String and lore_serve(id, visual):
			ids.append(id)
	return "+".join(ids) if not ids.is_empty() else null

func eh_lore(it) -> bool:
	return it is Dictionary and dados.itens.has(it.k) and dados.itens[it.k].has("lore")

func tem_lore(id: String) -> bool:
	return id in prog.get("loreAlbum", [])

# sem internet (igual a Simulacao.item lore_usar / lore_registrar, que é quem vale online)
func lore_usar(lugar: String, id, visual: String) -> String:
	if not prog.has("lore"):
		prog.lore = {}
	if id == null:
		prog.lore.erase(lugar)
	else:
		var pc = dados.get("lore", {}).get("pecas", {}).get(str(id))
		if not (pc is Array) or str(pc[1]) != lugar or not tem_lore(str(id)):
			return ""
		if not lore_serve(str(id), visual):
			return "Essa peça é de %s: só veste com esse corpo" % ("rapaz" if corpo_lore(visual) == "ruiva" else "moça")
		prog.lore[lugar] = str(id)
	mudou = true
	return ""

func lore_registrar(i: int) -> String:
	var it = prog.mochila[i] if i >= 0 and i < prog.mochila.size() else null
	if not eh_lore(it):
		return ""
	if it.get("cad", false):
		return "Item trancado. Abra o cadeado para registrar"
	if tem_lore(str(it.k).substr(5)):
		return "Já está no seu álbum de Lore: pode vender ou trocar"
	prog.loreAlbum.append(str(it.k).substr(5))
	prog.mochila[i] = null
	mudou = true
	return "Lore nova no álbum: %s" % Idioma.t(str(dados.itens[it.k].nome))

# Tomo (sem internet): devolve o aviso; poção quem aplica é o main.gd (vida e mana do herói)
func usar_tomo(i: int) -> String:
	var it = prog.mochila[i]
	var nv := nivel_de(it.h)
	if nv >= int(it.nv):
		return "%s já está no Nv %d" % [habs[it.h].nome, nv]
	if nv != int(it.nv) - 1:
		return "Este Tomo é para subir do Nv %d para o %d" % [int(it.nv) - 1, int(it.nv)]
	if uso_de(it.h) < usos_para_subir(nv):
		return "Encha a barra de usos de %s primeiro" % habs[it.h].nome
	prog.habs[it.h] = {"nv": int(it.nv), "uso": 0}
	gastar(i)
	return "%s subiu para Nv %d!" % [habs[it.h].nome, int(it.nv)]

func gastar(i: int) -> void:
	prog.mochila[i].n = int(prog.mochila[i].n) - 1
	if prog.mochila[i].n <= 0:
		prog.mochila[i] = null
	mudou = true

# precisa de Tomo agora? (barra de usos cheia do Nv 5 em diante): devolve o lugar do Tomo na mochila, -1 se não tem, -2 se não precisa
func tomo_para(id: String) -> int:
	var nv := nivel_de(id)
	if not habs[id].has("tomo") or nv >= maximo(id) or nv < int(dados.nivelSemTomo) or uso_de(id) < usos_para_subir(nv):
		return -2
	for i in prog.mochila.size():
		var it = prog.mochila[i]
		if it != null and it.k == "tomo" and it.h == id and int(it.nv) == nv + 1:
			return i
	return -1

func nivel_de(id: String) -> int:
	return int(prog.habs.get(id, {}).get("nv", 1))

func uso_de(id: String) -> int:
	return int(prog.habs.get(id, {}).get("uso", 0))

static func usos_para_subir(nv: int) -> int:
	return 6 + 4 * nv

func maximo(id: String) -> int:
	return int(habs[id].get("max", dados.skillMax))

func liberada(id: String) -> bool:
	return prog.nivel >= int(habs[id].libera)

# números da skill no nível nv, como habNoNivel: dano +18% (o Lm do Quimera), recarga -6% e os campos de "nv" somados
func hab_nivel(id: String, nv := -1) -> Dictionary:
	if nv < 0:
		nv = nivel_de(id)
	var h: Dictionary = habs[id].duplicate(true)
	var k := nv - 1
	h.nv = nv
	h.id = id
	h.pct = float(h.get("pct", 0)) * (1 + 0.18 * k)
	if h.has("cd") and not h.get("basico", false):
		h.cd = h.cd * (1 - 0.06 * k)
	var cresce: Dictionary = habs[id].get("nv", {})
	for c in cresce:
		var v: float = float(cresce[c]) * k
		if c == "explosao":
			h.proj.explosao = float(h.proj.explosao) + v
		elif c == "lentoK":
			h.lento.k = float(h.lento.k) + v
		else:
			h[c] = float(h[c]) + v
	return h

# pronta para usar: dano em pontos (pelo atributo da árvore) e recarga com a Destreza
func hab_pronta(id: String) -> Dictionary:
	var h := hab_nivel(id)
	var dano: float = st.danoMagico if h.arvore == "cajado" else st.danoFisico if h.arvore == "espada" else max(st.danoFisico, st.danoMagico)
	h.dmg = dano * h.pct
	if h.has("cd") and not h.get("basico", false):
		h.cd = h.cd * (1 - st.recarga)
	if h.tipo == "escudo":
		h.absorve = round(h.absorve + st.defesa * h.defK)
	var ak: float = st.get("areaK", 0.0)
	if ak > 0.0 and not h.get("basico", false): # conjunto de 6 peças: área das skills maior
		if h.has("area"):
			h.area = snappedf(h.area * (1.0 + ak), 0.01)
		if h.has("proj") and h.proj.has("explosao"):
			h.proj.explosao = snappedf(h.proj.explosao * (1.0 + ak), 0.01)
	return h

# ---------- texto do menu (igual ao Quimera: "Dano 220% · Área 2,2 m · Mana 10 · Recarga 1,1 s") ----------
static func num(v: float, casas := 1) -> String:
	var s := str(snappedf(v, pow(10, -casas)))
	if s.ends_with(".0"):
		s = s.substr(0, s.length() - 2)
	return s if Idioma.ingles() else s.replace(".", ",") # inglês: 1.5 (português: 1,5)

func linha(h: Dictionary) -> String:
	var p := []
	if h.get("pct", 0) > 0:
		var golpes: int = h.hits.size() if h.has("hits") else 1
		if h.has("dmg") and h.has("arvore"): # André 2026-11-28: dá para fazer a conta olhando: Dano do Status × % da skill
			var base_dano: String = "Dano mágico" if h.arvore == "cajado" else "Dano físico" if h.arvore == "espada" else ("Dano mágico" if st.danoMagico >= st.danoFisico else "Dano físico")
			p.append("Dano %s%% do %s%s" % [num(h.pct * 100, 0), base_dano, (" ×%d" % golpes) if golpes > 1 else ""])
			p.append(("≈ %s por golpe" if golpes > 1 else "≈ %s") % num(h.dmg, 0))
		else:
			p.append("Dano %s%%%s" % [num(h.pct * 100, 0), (" ×%d" % golpes) if golpes > 1 else ""])
	if h.has("alcance"):
		p.append("Alcance %s m" % num(h.alcance))
	if h.has("area"):
		p.append("Raio %s m" % num(h.area))
	if h.has("proj") and h.proj.has("explosao"):
		p.append("Área %s m" % num(h.proj.explosao))
	if h.has("alvos"):
		p.append("Alvos %d" % int(round(h.alvos)))
	if h.has("distancia"):
		p.append("Distância %s m" % num(h.distancia))
	if h.has("curaPct"):
		p.append("Cura %s%% · perto %s%%" % [num(h.curaPct * 100, 0), num(h.curaPct * 50, 0)])
	if h.has("absorve"):
		p.append("Absorve %d · %s s" % [int(h.absorve), num(h.duracao, 0)])
	if h.has("atordoa") and h.tipo != "puxar":
		p.append("Atordoa %s s" % num(h.atordoa))
	if h.has("congela"):
		p.append("Congela %s s" % num(h.congela))
	if h.has("lento"):
		p.append("Lentidão %s%% · %s s" % [num(h.lento.k * 100, 1), num(h.lento.dur, 0)])
	if h.has("vulneravel"):
		p.append("Quebrado +%s%% · %s s" % [num(h.vulneravel.k * 100, 0), num(h.vulneravel.dur, 0)])
	if h.has("canal"):
		p.append("Concentra %s s" % num(h.canal, 2))
	p.append(("Mana %d" % int(h.mana)) if h.get("mana", 0) > 0 else "Sem mana")
	p.append("Recarga %s s" % num(h.cd))
	return " · ".join(p)

func proximo(id: String) -> String:
	var nv := nivel_de(id)
	if nv >= maximo(id):
		return "Nível máximo"
	var a := hab_nivel(id, nv)
	var b := hab_nivel(id, nv + 1)
	var p := []
	if b.get("pct", 0) > 0:
		p.append("Dano %s%%" % num(b.pct * 100, 0))
	for c in ["alcance", "area", "distancia", "alvos", "congela", "atordoa"]:
		if b.has(c) and not is_equal_approx(float(b[c]), float(a[c])):
			p.append({"alcance": "Alcance %s m", "area": "Raio %s m", "distancia": "Distância %s m", "alvos": "Alvos %s", "congela": "Congela %s s", "atordoa": "Atordoa %s s"}[c] % num(b[c]))
	if b.has("curaPct"):
		p.append("Cura %s%%" % num(b.curaPct * 100, 0))
	if b.has("absorve"):
		p.append("Absorve +12")
	if b.get("cd", 0) != a.get("cd", 0):
		p.append("Recarga %s s" % num(b.cd))
	return "Próximo: " + " · ".join(p)

# ---------- sem internet: as mesmas regras do servidor, só neste celular ----------
func ganhar_xp(n: int) -> String:
	if prog.nivel >= int(dados.nivelMax):
		return ""
	prog.xp += n
	var subiu := false
	while prog.nivel < int(dados.nivelMax) and prog.xp >= xp_proximo(prog.nivel):
		prog.xp -= xp_proximo(prog.nivel)
		prog.nivel += 1
		prog.pontos += int(dados.pontosPorNivel)
		subiu = true
	st = calcular_status()
	xp_prox = xp_proximo(prog.nivel)
	mudou = true
	return ("Nível %d! +%d pontos de atributo" % [prog.nivel, int(dados.pontosPorNivel)]) if subiu else ""

func contar_uso(id: String) -> String:
	var s: Dictionary = prog.habs.get(id, {"nv": 1, "uso": 0})
	prog.habs[id] = s
	if int(s.nv) >= maximo(id):
		return ""
	var precisa := usos_para_subir(int(s.nv))
	if int(s.uso) >= precisa: # cheia: esperando o Tomo
		return ""
	s.uso = int(s.uso) + 1
	mudou = true
	if s.uso >= precisa:
		if int(s.nv) < int(dados.nivelSemTomo):
			s.uso = 0
			s.nv = int(s.nv) + 1
			return "%s subiu para Nv %d" % [habs[id].nome, s.nv]
		return "%s: barra cheia. Use o %s %s" % [habs[id].nome, habs[id].tomo, dados.romano[int(s.nv) + 1]]
	return ""

func distribuir(k: String) -> bool:
	if prog.pontos <= 0 or not prog.atr.has(k):
		return false
	prog.atr[k] += 1
	prog.pontos -= 1
	st = calcular_status()
	mudou = true
	return true

# pontos de atributo já gastos (cada atributo começa em 3)
func pontos_gastos() -> int:
	var n := 0
	for k in prog.atr:
		n += int(prog.atr[k]) - 3
	return n

# Mestre Ivo sem internet (treino, como o resto do modo sozinho): mesma conta de Simulacao.resetarBuild
func resetar(custo: int) -> String:
	var gastos := pontos_gastos()
	if gastos <= 0:
		return "Você ainda não gastou nenhum ponto."
	if int(prog.get("ouro", 0)) < custo:
		return "Falta ouro: custa %d" % custo
	prog.ouro = int(prog.ouro) - custo
	for k in prog.atr:
		prog.atr[k] = 3
	prog.pontos = int(prog.pontos) + gastos
	st = calcular_status()
	mudou = true
	return "Build resetada: %d pontos para distribuir de novo" % gastos

# a skill serve nessa barra? (espada só na da espada, cajado só na do cajado, as gerais nas duas)
func cabe(id: String, barra: String) -> bool:
	return habs.has(id) and not habs[id].get("basico", false) and (habs[id].arvore == "geral" or habs[id].arvore == barra)

# barra da arma na mão
static func barra_de(modo: String) -> String:
	return "espada" if modo == "Espada" else "cajado"

# põe a skill no botão i da barra (se já estava em outro botão dela, troca de lugar); id "" esvazia o botão
func por_no_botao(id: String, barra: String, i: int) -> void:
	var b: Array = prog.barras[barra]
	if id == "":
		b[i] = null
	else:
		var antes := b.find(id)
		if antes >= 0:
			b[antes] = b[i]
		b[i] = id
	mudou = true
