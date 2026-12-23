extends RefCounted
# Roupa de Lore (André 2026-12-16): traje só de visual, por cima da armadura. A armadura continua valendo (números,
# bônus, o que o servidor guarda); com o Lore à mostra nenhuma peça dela aparece (nem capacete e capa), e a roupa
# inteira de um modelo VRoid livre aparece no lugar (lore/<id>/, feito por ferramentas/aparencia/lore-prep.gd). As
# armas continuam como estão. A caixinha "Mostrar Lore" (prog.semLore) esconde o traje sem tirar a escolha.
# Método do Crônicas de Yukmei (roupa_troca.gd do irmão do André): cada parte da roupa fica no mesmo lugar em relação ao
# osso dela que estava no doador; ossos que o herói não tem (manga, saia, barra do casaco) entram no esqueleto com as
# molas do doador; o que ficou por dentro da pele é empurrado para fora.
# Quem chama: Armadura.vestir (no fim). O id vem do meta "lore" do corpo (Aparencia.aplicar).

const FOLGA := 0.014 # roupa pelo menos 14 mm por fora da pele (com 7 mm o top da Ruiva furava o peito do vestido curto)
const CAMADA := {"pe": 0.008, "cima": 0.004} # a mais que a calça (FOLGA): bota e blusa por fora dela
const PERTO := 0.06 # só ajusta o que está a menos de 6 cm do corpo
const ESTICA := 0.035 # camadas até 3,5 cm da pele são afastadas sem trocar de ordem (_por_fora)
const CELULA := 0.03
const NOME := "Lore"
const RIGIDEZ_X := 1.0
const FREIO_MAX := 0.9

static var _dados := {} # id -> dados.json
static var _origens := {} # malha recortada -> superfícies da malha ajustada que ficaram nela (na ordem)
static var _ajustadas := {} # "id|modelo|giro" -> ArrayMesh empurrada para fora da pele daquele corpo
static var _materiais := {} # "id|peça" -> material
static var _sup_ajustadas := {} # mesma chave de _ajustadas -> [[nome, arrays], ...] (as listas que subiram para a placa)
static var _nome_disco := {} # chave de _ajustadas -> nome do arquivo no disco (o recorte usa como base)
static var _md5_malha := {} # arq -> md5 do malha.res (a chave do disco muda quando a roupa muda numa atualização)

# Ajuste guardado no celular (André 2026-12-21, "picos de travada"): empurrar a roupa para fora da pele (_por_fora) custava
# 200-670 ms num quadro no Poco cada vez que um bot com Lore (todos, com a Armadura Arcana) aparecia. O resultado vai para
# user://lore_ajuste/ e, da próxima vez (outra sessão também), sai do disco em poucos ms. Mudou o _por_fora, a FOLGA,
# as camadas ou o corpo por baixo? Suba AJUSTE_VERSAO (o disco velho deixa de valer).
const AJUSTE_VERSAO := 1
const PASTA_AJUSTE := "user://lore_ajuste/"
static var _gravando := [] # tarefas de _gravar ainda não recolhidas

static func _ajuste(chave: String, raiz: Node3D, esq: Skeleton3D, arq: String, T: Array, giro: Basis, canela: PackedFloat32Array) -> Array:
	var res := "res://lore/%s/malha.res" % arq
	if not _md5_malha.has(arq):
		_md5_malha[arq] = FileAccess.get_md5(res)
	var nome := ("%d|%s|%s|%s|%s" % [AJUSTE_VERSAO, chave, _md5_malha[arq], var_to_str(T).md5_text(), var_to_str(canela).md5_text()]).md5_text()
	_nome_disco[chave] = nome
	if str(_indice.get(chave, "")) != nome: # a pré-leitura (preparar) acha o arquivo pela chave da próxima vez
		_indice[chave] = nome
		_gravando.append(WorkerThreadPool.add_task(_gravar_indice.bind(_indice.duplicate())))
	var v = _ler(nome)
	if v is Array and not (v as Array).is_empty():
		return v
	var sup := _por_fora(raiz, esq, load(res), T, giro, canela)
	_guardar(nome, sup)
	return sup

static func _ler(nome: String):
	_pre_mutex.lock()
	var lido := _pre.has(nome)
	var v0 = _pre.get(nome)
	_pre.erase(nome)
	_pre_mutex.unlock()
	if lido:
		return v0
	return _ler_arquivo(nome)

static func _ler_arquivo(nome: String):
	var no_disco := PASTA_AJUSTE + nome + ".bin"
	if not FileAccess.file_exists(no_disco):
		return null
	var f := FileAccess.open(no_disco, FileAccess.READ)
	return f.get_var() if f else null

static func _guardar(nome: String, v: Array) -> void:
	for t in _gravando.duplicate():
		if WorkerThreadPool.is_task_completed(t):
			WorkerThreadPool.wait_for_task_completion(t)
			_gravando.erase(t)
	_gravando.append(WorkerThreadPool.add_task(_gravar.bind(PASTA_AJUSTE + nome + ".bin", v))) # grava fora do quadro

# Recorte de uma parte (cima/baixo/pé, vestido cortado na cintura): também guardado no celular (André 2026-12-22, boss:
# ainda 350-700 ms por bot no app 5511, o recorte (_metade) e a malha inteira subiam de novo a cada sessão).
# -> [superfícies da malha ajustada que ficaram, [[nome, arrays], ...]]
static func _recorte(chave: String, ch2: String, origem: Array, cortar: Dictionary, d: Dictionary) -> Array:
	var nome := ("%s|%s" % [_nome_disco.get(chave, ""), ch2]).md5_text()
	var v = _ler(nome)
	if v is Array and (v as Array).size() == 2:
		return v
	var r := _recorte_puro(_sup_ajustadas[chave], origem, cortar, d)
	_guardar(nome, r)
	return r

static func _recorte_puro(sup: Array, origem: Array, cortar: Dictionary, d: Dictionary) -> Array:
	var ficou := []
	var sup2 := []
	for s in origem:
		var arr: Array = sup[s][1] # os dados de antes de subir (ler de volta da placa trava o celular)
		if cortar.has(s):
			arr = _metade(arr, d, cortar[s])
		# metade vazia (a peça toda ficou do outro lado da cintura) não vira superfície: antes ela sumia calada
		# e as texturas de depois escorregavam uma casa (saia do vestido azul de avental com buracos, André 2026-12-18)
		if cortar.has(s) and (arr[Mesh.ARRAY_INDEX] as PackedInt32Array).size() < 3:
			continue
		sup2.append([sup[s][0], arr])
		ficou.append(s)
	return [ficou, sup2]

# Pré-leitura (André 2026-12-23, travada ao entrar no app 5554: 0,9 s num quadro, rx:jogadores 630 ms, dos quais
# ar:lore 359 = lo:ajuste 180 (ler 4 ajustes do disco) + lo:material 101 (3 texturas carregando no quadro)). Antes de
# vestir, online.gd chama preparar com o traje que vai vestir: os arquivos do disco e as texturas vêm numa linha de
# fundo e a roupa só troca quando tudo está na memória (até lá o corpo fica com a roupa de antes ou escondido, nunca
# sem Lore). Combinação nunca vista (sem arquivo) continua ajustando no quadro, como antes.
const INDICE := PASTA_AJUSTE + "indice.txt" # chave de _ajustadas -> nome do arquivo (o nome leva o corpo por baixo)
static var _indice := {}
static var _indice_lido := false
static var _pre := {} # nome -> o que _ler_arquivo devolveu (null = não tem no disco)
static var _pre_mutex := Mutex.new()
static var _lendo := {} # nome -> tarefa da linha de fundo
static var _indice_mutex := Mutex.new()
static var _texturas := {} # caminho -> false (pedida) / true (pronta ou falhou)
static var _tex_ref := {} # caminho -> textura lida no fundo (segura no cache até o material ficar com ela)

static func preparar(raiz: Node3D, esq: Skeleton3D, combo: String) -> bool:
	var ids := pecas_do(combo)
	if ids.is_empty():
		return true
	if not _indice_lido:
		_indice_lido = true
		var f := FileAccess.open(INDICE, FileAccess.READ)
		if f:
			for linha in f.get_as_text().split("\n", false):
				var par := linha.split("\t")
				if par.size() == 2:
					_indice[par[0]] = par[1]
	var calcado := false
	var fechado := false
	for id in ids: # o mesmo de vestir
		var pt := str(dados(id).get("parte", ""))
		if pt == "pe" or (pt == "" and (str(id).ends_with("_pe") or not str(id).begins_with("p_"))):
			calcado = true
			fechado = fechado or bool(dados(id).get("pe_fechado", false))
	var tira := []
	for id in ids:
		for tp in TIPO_SUPERFICIE:
			if str(id).begins_with("p_") and str(id).ends_with("_" + tp):
				tira.append(TIPO_SUPERFICIE[tp])
	var modelo := str(raiz.scene_file_path) + "|" + str(_masc(esq))
	var pronto := true
	for id in ids:
		var d := dados(id)
		var tira_k := tira.duplicate()
		for tp in TIPO_SUPERFICIE:
			if str(id).begins_with("p_") and str(id).ends_with("_" + tp):
				tira_k.erase(TIPO_SUPERFICIE[tp])
		var chave := "%s|%s|%s|%s|%s" % [str(d.get("malha", id)), modelo, str(_giro(esq, d).x.x), str(calcado), str(fechado)]
		var nome := str(_nome_disco.get(chave, _indice.get(chave, "")))
		if nome != "":
			if not _sup_ajustadas.has(chave):
				pronto = _pedir(nome) and pronto
			var ch2 := chave + "|sem" + str(tira_k) + "|" + str(d.get("parte", ""))
			if not _ajustadas.has(ch2): # (roupa inteira, sem recorte: não tem arquivo e a leitura volta vazia logo)
				pronto = _pedir(("%s|%s" % [nome, ch2]).md5_text()) and pronto
		var pasta := "res://lore/%s/" % str(d.get("pasta", id))
		for s in (d.get("pecas", []) as Array).size():
			if _materiais.has("%s|%d" % [id, s]):
				continue
			var p: Dictionary = d.pecas[s]
			var tx := str(p.get("textura", "t0.png"))
			pronto = _textura("res://lore/" + tx if "/" in tx else pasta + tx) and pronto
			for campo in ["relevo", "metal", "brilho"]:
				if p.has(campo):
					pronto = _textura(pasta + str(p[campo])) and pronto
	return pronto

static func _pedir(nome: String) -> bool:
	_pre_mutex.lock()
	var tem := _pre.has(nome)
	_pre_mutex.unlock()
	if tem:
		return true
	if not _lendo.has(nome):
		_lendo[nome] = WorkerThreadPool.add_task(_ler_fundo.bind(nome))
		return false
	if not WorkerThreadPool.is_task_completed(_lendo[nome]):
		return false
	WorkerThreadPool.wait_for_task_completion(_lendo[nome])
	_lendo.erase(nome)
	return true # (já foi usado por outro corpo neste meio tempo, ou não tem no disco)

static func _ler_fundo(nome: String) -> void:
	var v = _ler_arquivo(nome)
	_pre_mutex.lock()
	_pre[nome] = v
	_pre_mutex.unlock()

static func _textura(caminho: String) -> bool:
	if _texturas.get(caminho, false) or ResourceLoader.has_cached(caminho):
		return true
	if not _texturas.has(caminho):
		_texturas[caminho] = ResourceLoader.load_threaded_request(caminho) != OK # falhou: vestir carrega no quadro, como antes
		return _texturas[caminho]
	if ResourceLoader.load_threaded_get_status(caminho) == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
		return false
	_tex_ref[caminho] = ResourceLoader.load_threaded_get(caminho) # segura no cache: o load() de _material acha pronta
	_texturas[caminho] = true
	return true

# ---- Encaixe prévio (André 2026-12-23, ligação: "todos esses modelos ficarem salvos no celular e quando o jogador se
# aproximar ele só detecta o código de qual lore ele está usando") ----
# Depois de instalar ou atualizar, o celular faz o encaixe de todo traje que um bot pode vestir (o conjunto de cada peça
# de peito, LORE.partes, como loreDoBot) e da Arcana, nos corpos do criador, e guarda em user://lore_ajuste/ igual ao
# _ajuste. Planejar (ler os dados.json, contar T e o nome do arquivo) e a conta do encaixe rodam numa linha de fundo, um
# traje por vez. No quadro ficam só ler da placa a pele do corpo (uma vez por corpo, só se faltar encaixe) e cada malha
# (uma vez; depois fica no disco), no máximo uma a cada PREVIO_MALHA_S e com o quadro folgado. Peça que não mudou numa
# atualização não refaz: o nome do arquivo leva o md5 da malha.
const PREVIO_MALHA_S := 1.0
static var _previo_corpos := {} # modelo -> {raiz, esq} (o corpo da reserva, para ler a pele se faltar encaixe)
static var _previo_planejar := [] # [modelo, masc, ossos, lore] esperando a linha de fundo
static var _previo_fila := [] # [{chave, nome, arq, md5, T, giro, canela, modelo}] faltando encaixe
static var _previo_pele := {} # modelo -> [pos, nor, grade]
static var _previo_malha := {} # arq -> superfícies em listas (lidas da placa nesta sessão)
static var _previo_tarefa := -1
static var _previo_saida := [] # o que a linha de fundo terminou: ["plano", [planos...], {chave: nome}] / ["feito", chave, nome]
static var _previo_t := 0.0

# o corpo da reserva de cada modelo do criador (online.gd, atrás da capa da entrada): só anota os ossos (barato)
static func previo_corpo(raiz: Node3D, esq: Skeleton3D, lore: Dictionary) -> void:
	var modelo := str(raiz.scene_file_path) + "|" + str(_masc(esq))
	if _previo_corpos.has(modelo) or lore.is_empty():
		return
	_previo_corpos[modelo] = {"raiz": raiz, "esq": esq}
	var ossos := {}
	for i in esq.get_bone_count():
		ossos[esq.get_bone_name(i)] = esq.get_bone_global_rest(i)
	_previo_planejar.append([modelo, _masc(esq), ossos, lore])

# um passo por quadro (online.gd). leve = o quadro está folgado (pode ler da placa)
static func previo_passo(dt: float, leve: bool) -> void:
	_previo_t -= dt
	if _previo_tarefa >= 0:
		if not WorkerThreadPool.is_task_completed(_previo_tarefa):
			return
		WorkerThreadPool.wait_for_task_completion(_previo_tarefa)
		_previo_tarefa = -1
		_pre_mutex.lock()
		var saida := _previo_saida.duplicate()
		_previo_saida.clear()
		_pre_mutex.unlock()
		var mudou := false
		for sd in saida:
			if sd[0] == "plano":
				_previo_fila.append_array(sd[1])
				for ch in sd[2]:
					if str(_indice.get(ch, "")) != str(sd[2][ch]):
						_indice[ch] = sd[2][ch]
						mudou = true
			elif str(_indice.get(sd[1], "")) != str(sd[2]):
				_indice[sd[1]] = sd[2]
				mudou = true
		if mudou:
			_gravando.append(WorkerThreadPool.add_task(_gravar_indice.bind(_indice.duplicate())))
	if not _previo_planejar.is_empty():
		_previo_tarefa = WorkerThreadPool.add_task(_previo_planos.bind(_previo_planejar.pop_front()), false, "Lore: planejar encaixes")
		return
	if _previo_fila.is_empty():
		return
	var pl: Dictionary = _previo_fila[0]
	if _sup_ajustadas.has(pl.chave): # já vestido de verdade nesta sessão (o _ajuste gravou)
		_previo_fila.pop_front()
		return
	if pl.tem: # o encaixe já está no disco: só faltam recortes (nada da placa)
		_previo_fila.pop_front()
		_previo_tarefa = WorkerThreadPool.add_task(_previo_fazer.bind(pl, null, null, ""), false, "Lore: recortes prévios")
		return
	if not _previo_pele.has(pl.modelo): # da placa, uma vez por corpo por sessão (só se falta algum encaixe)
		var c = _previo_corpos.get(pl.modelo)
		if c == null or not is_instance_valid(c.esq):
			_previo_fila.pop_front()
			return
		if not leve or _previo_t > 0.0:
			return
		_previo_t = PREVIO_MALHA_S
		_previo_pele[pl.modelo] = _pele(c.esq)
		return
	var arq_malha := PASTA_AJUSTE + "malha_" + str(pl.md5) + ".bin"
	if not _previo_malha.has(pl.arq) and not FileAccess.file_exists(arq_malha):
		if not leve or _previo_t > 0.0:
			return
		_previo_t = PREVIO_MALHA_S
		var sups := _sup_de(load("res://lore/%s/malha.res" % pl.arq)) # da placa, uma vez por malha (depois, do disco)
		_previo_malha[pl.arq] = sups
		_gravando.append(WorkerThreadPool.add_task(_gravar.bind(arq_malha, sups)))
	_previo_fila.pop_front()
	_previo_tarefa = WorkerThreadPool.add_task(_previo_fazer.bind(pl, _previo_pele[pl.modelo], _previo_malha.get(pl.arq), arq_malha), false, "Lore: encaixe prévio")

static func previo_falta() -> int:
	return _previo_planejar.size() + _previo_fila.size() + (1 if _previo_tarefa >= 0 else 0)

# (linha de fundo) os trajes de um corpo e o nome do arquivo de cada peça; devolve só os que faltam no disco
static func _previo_planos(job: Array) -> void:
	var modelo: String = job[0]
	var masc: bool = job[1]
	var ossos: Dictionary = job[2]
	var md5 := {}
	var faltam := []
	var tem := {}
	var vistos := {} # chave -> plano (um encaixe por chave; os recortes de cada traje vão juntos)
	for combo in _previo_combos(masc, job[3]):
		var ids := pecas_do(combo)
		var calcado := false
		var fechado := false
		for id in ids: # o mesmo de vestir
			var pt := str(dados(id).get("parte", ""))
			if pt == "pe" or (pt == "" and (str(id).ends_with("_pe") or not str(id).begins_with("p_"))):
				calcado = true
				fechado = fechado or bool(dados(id).get("pe_fechado", false))
		var tira := [] # o mesmo de vestir
		for id in ids:
			for tp in TIPO_SUPERFICIE:
				if str(id).begins_with("p_") and str(id).ends_with("_" + tp):
					tira.append(TIPO_SUPERFICIE[tp])
		for id in ids:
			var tira_k := tira.duplicate()
			for tp in TIPO_SUPERFICIE:
				if str(id).begins_with("p_") and str(id).ends_with("_" + tp):
					tira_k.erase(TIPO_SUPERFICIE[tp])
			var d := dados(id)
			var giro := _giro_de(ossos, d)
			var arq := str(d.get("malha", id))
			if not md5.has(arq):
				md5[arq] = FileAccess.get_md5("res://lore/%s/malha.res" % arq)
			var canela := PackedFloat32Array()
			if calcado:
				for b in d.binds:
					canela.append(1.0 if ("LowerLeg" in str(b.nome) or "Foot" in str(b.nome) or "Toe" in str(b.nome)) else 0.0)
			var chave := "%s|%s|%s|%s|%s" % [arq, modelo, str(giro.x.x), str(calcado), str(fechado)]
			var parte := str(d.get("parte", ""))
			var corte := [chave + "|sem" + str(tira_k) + "|" + parte, parte, tira_k, id]
			if vistos.has(chave):
				var pv: Dictionary = vistos[chave]
				if not pv.recortes.any(func(x): return x[0] == corte[0]):
					pv.recortes.append(corte)
				continue
			var T := _T_de(ossos, d, giro)
			var nome := ("%d|%s|%s|%s|%s" % [AJUSTE_VERSAO, chave, md5[arq], var_to_str(T).md5_text(), var_to_str(canela).md5_text()]).md5_text()
			var pl := {"chave": chave, "nome": nome, "arq": arq, "md5": md5[arq], "T": T, "giro": giro, "canela": canela, "modelo": modelo, "recortes": [corte]}
			vistos[chave] = pl
			pl.tem = FileAccess.file_exists(PASTA_AJUSTE + nome + ".bin")
			if pl.tem:
				tem[chave] = nome
	for pl in vistos.values(): # pronto = o arquivo "ok" desse plano (encaixe e todos os recortes) já existe
		var cortes := []
		for c in pl.recortes:
			cortes.append(c[0])
		cortes.sort()
		pl.ok = "ok_" + ("%s|%s" % [pl.nome, "|".join(cortes)]).md5_text()
		if not (pl.tem and FileAccess.file_exists(PASTA_AJUSTE + pl.ok)):
			faltam.append(pl)
	_pre_mutex.lock()
	_previo_saida.append(["plano", faltam, tem])
	_pre_mutex.unlock()

# os trajes de bot: a peça de peito com a calça/saia e o calçado dela (loreDoBot no servidor), mais a Arcana sozinha
static func _previo_combos(masc: bool, lore: Dictionary) -> Array:
	var corpo := "cabelo_m" if masc else "ruiva"
	var sexo := "m" if masc else "f"
	var pecas: Dictionary = lore.get("pecas", {})
	var partes: Dictionary = lore.get("partes", {})
	var fora: Array = lore.get("foraDoAlbum", [])
	var arcana := func(u: String) -> String: # da_armadura com corpo, pernas e pés vestidos
		var cobre := esconde_de(u)
		var r := []
		for l in ARMADURA_PARTE:
			if not l in cobre:
				r.append("armadura_%s_r0%s" % [sexo, ARMADURA_PARTE[l]])
		return "+".join(r)
	var r := [arcana.call("")]
	for id in pecas:
		var pc = pecas[id]
		if "__" in str(id) or id in fora or not pc is Array or str(pc[1]) != "peito" or not corpo in pc[2] or not existe(str(id)):
			continue
		var u := [str(id)]
		var pt = partes.get(id)
		for l in ["baixo", "pe"]:
			var x = pt.get(l) if pt is Dictionary else null
			if x != null and pecas.has(x) and corpo in pecas[x][2] and existe(str(x)):
				u.append(str(x))
		var us := "+".join(u)
		var a: String = arcana.call(us)
		r.append(us if a == "" else us + "+" + a)
	return r

# _giro e o T de _vestir_um a partir dos ossos anotados (nome -> descanso global), sem o esqueleto
static func _giro_de(ossos: Dictionary, d: Dictionary) -> Basis:
	var xd := 0.0
	for o in d.ossos:
		if o.nome == "J_Bip_L_UpperArm":
			xd = float(o.g[9])
	if ossos.has("J_Bip_L_UpperArm") and signf((ossos["J_Bip_L_UpperArm"] as Transform3D).origin.x) != signf(xd):
		return Basis(Vector3.UP, PI)
	return Basis.IDENTITY

static func _T_de(ossos: Dictionary, d: Dictionary, giro: Basis) -> Array:
	var g_d := {}
	var pai_d := {}
	for o in d.ossos:
		g_d[o.nome] = _t(o.g)
		pai_d[o.nome] = o.pai
	var ancora := {}
	for o in d.ossos:
		ancora[o.nome] = o.nome if ossos.has(o.nome) else ancora.get(pai_d[o.nome], "")
	var T := []
	for b in d.binds:
		var a: String = ancora.get(b.nome, "")
		var oy: Vector3 = (ossos[a] as Transform3D).origin if a != "" else Vector3.ZERO
		var od: Vector3 = g_d[a].origin if a != "" else Vector3.ZERO
		T.append(Transform3D(giro, oy - giro * od) * g_d.get(b.nome, Transform3D.IDENTITY) * _t(b.p))
	return T

# (linha de fundo) a conta do encaixe e o arquivo
static func _previo_fazer(pl: Dictionary, pele, sups, arq_malha: String) -> void:
	var r = _ler_arquivo(pl.nome) # encaixe já no disco: faltava só recorte
	if not r is Array or (r as Array).is_empty():
		if sups == null:
			var f := FileAccess.open(arq_malha, FileAccess.READ)
			sups = f.get_var() if f else null
		if not sups is Array or (sups as Array).is_empty() or not pele is Array:
			return
		r = _por_fora_puro(pele, sups, pl.T, pl.giro, pl.canela)
		_gravar(PASTA_AJUSTE + pl.nome + ".bin", r)
	for corte in pl.recortes: # cada parte cortada na cintura (o _recorte do vestir acha pronta)
		var oc := _onde_corta(r, corte[1], corte[2])
		if (oc[0] as Array).size() == (r as Array).size() and (oc[1] as Dictionary).is_empty():
			continue # roupa inteira: sem recorte
		var nr := ("%s|%s" % [pl.nome, corte[0]]).md5_text()
		if not FileAccess.file_exists(PASTA_AJUSTE + nr + ".bin"):
			_gravar(PASTA_AJUSTE + nr + ".bin", _recorte_puro(r, oc[0], oc[1], dados(corte[3])))
	var ok := FileAccess.open(PASTA_AJUSTE + pl.ok, FileAccess.WRITE) # da próxima vez, nada a conferir
	if ok:
		ok.close()
	_pre_mutex.lock()
	_previo_saida.append(["feito", pl.chave, pl.nome])
	_pre_mutex.unlock()

static func _gravar_indice(indice: Dictionary) -> void:
	_indice_mutex.lock()
	DirAccess.make_dir_recursive_absolute(PASTA_AJUSTE)
	var g := FileAccess.open(INDICE + ".tmp", FileAccess.WRITE)
	if g:
		for k in indice:
			g.store_string("%s\t%s\n" % [k, indice[k]])
		g.close()
		DirAccess.rename_absolute(INDICE + ".tmp", INDICE)
	_indice_mutex.unlock()

static func _gravar(no_disco: String, sup: Array) -> void:
	DirAccess.make_dir_recursive_absolute(PASTA_AJUSTE)
	var tmp := no_disco + ".tmp"
	var g := FileAccess.open(tmp, FileAccess.WRITE)
	if g == null:
		return
	g.store_var(sup)
	g.close()
	DirAccess.rename_absolute(tmp, no_disco) # meio arquivo (app fechado no meio) nunca é lido

static func _malha_de(sup: Array) -> ArrayMesh:
	var m := ArrayMesh.new()
	for par in sup:
		m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, par[1])
		m.surface_set_name(m.get_surface_count() - 1, par[0])
	return m

# "molde": roupa pintada por nós (ferramentas/aparencia/lore-cetim.py) com a malha, os ossos e as molas de outra
static var _dados_trava := Mutex.new() # o encaixe prévio planeja numa linha de fundo (recursiva: dados chama dados)
static func dados(id: String) -> Dictionary:
	_dados_trava.lock()
	var d := _dados_de(id)
	_dados_trava.unlock()
	return d

static func _dados_de(id: String) -> Dictionary:
	if not _dados.has(id) and "__" in id:
		# parte de uma roupa inteira (André 2026-12-17: "separar o que for da parte superior na superior, o que for da
		# inferior na inferior" para combinar): "<roupa>__baixo" ou "<roupa>__pe" usam a malha da roupa
		var d0 := dados(id.get_slice("__", 0))
		var dp := {} if d0.is_empty() else d0.duplicate()
		if not dp.is_empty():
			dp.parte = id.get_slice("__", 1)
			dp.malha = str(d0.get("malha", id.get_slice("__", 0)))
		_dados[id] = dp
	if not _dados.has(id):
		var f := FileAccess.open("res://lore/%s/dados.json" % id, FileAccess.READ)
		var d: Dictionary = JSON.parse_string(f.get_as_text()) if f else {}
		if d.has("molde"):
			var base: Dictionary = dados(str(d.molde)).duplicate()
			base.pecas = d.pecas
			base.malha = str(d.molde)
			if d.has("pe_fechado"):
				base.pe_fechado = d.pe_fechado
			d = base
		if not d.is_empty():
			d.pasta = id # as texturas ficam na pasta da própria peça (a cor do molde)
			# roupa inteira no lugar do peito: só a parte de cima (a calça/saia e o calçado são peças próprias)
			d.parte = "" if id.begins_with("p_") else "cima"
		_dados[id] = d
	return _dados[id]

static func existe(id: String) -> bool:
	return id != "" and not dados(id).is_empty()

# Peças para combinar (André 2026-12-16, "no Crônicas também tinha short, calça, tênis, meia"): o meta "lore" do corpo
# pode juntar várias com "+" (traje ou parte de cima, depois baixo, sapato e acessório; Aparencia.aplicar). Uma peça
# solta (p_<doador>_baixo/pe/acessorio) tira do traje a parte do mesmo tipo.
const TIPO_SUPERFICIE := {"baixo": "Bottoms", "pe": "Shoes", "acessorio": "Accessory"}
static func pecas_do(combo: String) -> Array:
	var r := []
	for id in combo.split("+", false):
		if existe(id):
			r.append(id)
	return r

# o id que o corpo veste agora ("" = nenhum ou escondido): o Lore escolhido e, nos lugares que ele não cobre, a
# armadura padrão (da_armadura)
static func do_corpo(raiz: Node3D) -> String:
	var u := str(raiz.get_meta("lore", "")) if raiz.has_meta("lore") else ""
	var a := str(raiz.get_meta("lore_armadura", ""))
	return u if a == "" else (a if u == "" else u + "+" + a)

# Armadura padrão (André 2026-12-19: "vou querer Arcana"; patrulheira, roupão 1 e roupão 2 saíram, a cor de cada
# raridade é fixa): o casaco de mago do VRoid Studio pintado por raridade (lore/armadura_<f|m>_r0..4, feito por
# ferramentas/aparencia/armadura-pinta.py). Peitoral = casaco, calça/short = barra do casaco e meia-calça, botas =
# bota e manopla; cada lugar com a raridade do seu item. Lugar que o Lore escolhido já cobre fica com o Lore.
# lugares: {"corpo": raridade, "pernas": raridade, "pes": raridade} dos itens vestidos (Armadura.vestir)
const ARMADURA_PARTE := {"corpo": "", "pernas": "__baixo", "pes": "__pe"}
static func da_armadura(raiz: Node3D, esq: Skeleton3D, lugares: Dictionary) -> String:
	return da_armadura_de(str(raiz.get_meta("lore", "")) if raiz.has_meta("lore") else "", esq, lugares)

static func da_armadura_de(u: String, esq: Skeleton3D, lugares: Dictionary) -> String:
	var cobre := esconde_de(u)
	var sexo := "m" if _masc(esq) else "f"
	var r := []
	for l in ARMADURA_PARTE:
		if lugares.has(l) and not l in cobre:
			r.append("armadura_%s_r%d%s" % [sexo, clampi(int(lugares[l]), 0, 4), ARMADURA_PARTE[l]])
	return "+".join(r)

# lugares da armadura que somem com o Lore à mostra (Armadura.vestir): toda a armadura; as armas ficam
# André 2026-12-16: com o Lore à mostra, o capacete também some; a capa fica com todas (André 2026-12-18: "alterar pra
# todos tanto masculino quanto feminino"), e o dono a esconde em "Mostrar capa" (semCapa)
const ESCONDE := ["cabeca", "corpo", "pernas", "pes"]
# peça solta (p_<doador>_<tipo>) esconde só a parte da armadura dela; roupa inteira esconde toda (ESCONDE)
# parte de uma roupa inteira (dados.parte): a de cima esconde o peitoral e o capacete; a de baixo a calça
const ESCONDE_PARTE := {"cima": ["corpo", "cabeca"], "baixo": ["pernas"], "pe": ["pes"]}
const ESCONDE_PECA := {"cima": ["corpo"], "baixo": ["pernas"], "pe": ["pes"], "acessorio": []}
static func esconde(raiz: Node3D) -> Array:
	return esconde_de(do_corpo(raiz))

static func esconde_de(combo: String) -> Array:
	var r := []
	for id in pecas_do(combo):
		var lista: Array = ESCONDE_PARTE.get(str(dados(id).get("parte", "")), ESCONDE)
		for tp in ESCONDE_PECA:
			if str(id).begins_with("p_") and str(id).ends_with("_" + tp):
				lista = ESCONDE_PECA[tp]
		for l in lista:
			if not l in r:
				r.append(l)
	return r

static func vestir(raiz: Node3D, esq: Skeleton3D) -> void:
	var combo := do_corpo(raiz)
	var ids := pecas_do(combo)
	var calcado := false
	var fechado := false
	for id in ids:
		var pt := str(dados(id).get("parte", ""))
		if pt == "pe" or (pt == "" and (str(id).ends_with("_pe") or not str(id).begins_with("p_"))):
			calcado = true
			fechado = fechado or bool(dados(id).get("pe_fechado", false))
	var velho := esq.get_node_or_null(NOME)
	if velho and str(velho.get_meta("lore_combo", velho.get_meta("lore", ""))) == combo:
		if fechado:
			_pe_dentro(raiz, true) # a armadura remonta a forma do corpo a cada troca: o pé volta e é escondido de novo
		return
	_tirar(raiz, esq)
	if ids.is_empty():
		return
	if calcado:
		_sapato_proprio(raiz, false) # só com calçado de Lore (a parte de cima sozinha fica com o sapato de sempre)
	if fechado:
		_pe_dentro(raiz, true)
	var tira := [] # partes que uma peça solta troca no traje
	for id in ids:
		for tp in TIPO_SUPERFICIE:
			if str(id).begins_with("p_") and str(id).ends_with("_" + tp):
				tira.append(TIPO_SUPERFICIE[tp])
	for k in ids.size():
		var tira_k := tira.duplicate() # a peça solta não tira a si mesma
		for tp in TIPO_SUPERFICIE:
			if str(ids[k]).begins_with("p_") and str(ids[k]).ends_with("_" + tp):
				tira_k.erase(TIPO_SUPERFICIE[tp])
		var mi := _vestir_um(raiz, esq, ids[k], k, tira_k, calcado, fechado)
		if k == 0 and mi:
			mi.set_meta("lore_combo", combo)

static func _vestir_um(raiz: Node3D, esq: Skeleton3D, id: String, k: int, tira: Array, aperta := false, fechado := false) -> MeshInstance3D:
	var d := dados(id)
	var giro := _giro(esq, d)
	var g_d := {}
	var pai_d := {}
	for o in d.ossos:
		g_d[o.nome] = _t(o.g)
		pai_d[o.nome] = o.pai
	var g_y := {} # pose de descanso no corpo do herói
	var ancora := {} # osso do doador -> osso que existe no herói (ele mesmo ou o antepassado mais perto)
	var no_esq := {} # osso do doador -> nome no esqueleto do herói
	for o in d.ossos:
		var nome: String = o.nome
		var i := esq.find_bone(nome)
		if i >= 0:
			g_y[nome] = esq.get_bone_global_rest(i)
			ancora[nome] = nome
			no_esq[nome] = nome
		else:
			ancora[nome] = ancora.get(pai_d[nome], "")
	var leva := func(nome: String) -> Transform3D: # ponto do doador -> ponto no herói (pelo osso âncora)
		var a: String = ancora.get(nome, "")
		var oy: Vector3 = g_y[a].origin if a != "" else Vector3.ZERO
		var od: Vector3 = g_d[a].origin if a != "" else Vector3.ZERO
		return Transform3D(giro, oy - giro * od)
	for o in d.ossos:
		var nome: String = o.nome
		if (g_y.has(nome) and ancora[nome] == nome) or ancora[nome] == "":
			continue
		var gd: Transform3D = g_d[nome]
		var gy := Transform3D(giro * gd.basis * giro.inverse(), leva.call(nome) * gd.origin)
		g_y[nome] = gy
		var novo := ("lore_" if k == 0 else "lore%d_" % k) + nome # o mesmo nome em todo traje: o esqueleto não cresce a cada troca
		no_esq[nome] = novo
		var i := esq.find_bone(novo)
		if i < 0:
			i = esq.add_bone(novo)
		esq.set_bone_parent(i, esq.find_bone(no_esq[pai_d[nome]]))
		var local: Transform3D = g_y[pai_d[nome]].affine_inverse() * gy
		esq.set_bone_rest(i, local)
		esq.set_bone_pose(i, local)
	var pele := Skin.new()
	var T := [] # por bind: ponto da malha do doador -> ponto no herói, na pose de descanso
	for b in d.binds:
		var nome: String = b.nome
		var x0: Transform3D = leva.call(nome) * g_d.get(nome, Transform3D.IDENTITY) * _t(b.p)
		T.append(x0)
		if not g_y.has(nome):
			nome = "J_Bip_C_Hips"
		pele.add_named_bind(no_esq.get(nome, nome), g_y[nome].affine_inverse() * x0)
	var modelo := str(raiz.scene_file_path) + "|" + str(_masc(esq))
	var arq := str(d.get("malha", id)) # as cores do mesmo molde dividem a malha ajustada
	# com calçado de Lore, a barra larga da calça entra na bota (furava o cano): da canela para baixo ela fica justa
	var canela := PackedFloat32Array()
	if aperta:
		for b in d.binds:
			canela.append(1.0 if ("LowerLeg" in str(b.nome) or "Foot" in str(b.nome) or "Toe" in str(b.nome)) else 0.0)
	var chave := "%s|%s|%s|%s|%s" % [arq, modelo, str(giro.x.x), str(aperta), str(fechado)]
	var tp := Time.get_ticks_usec()
	if not _sup_ajustadas.has(chave):
		_sup_ajustadas[chave] = _ajuste(chave, raiz, esq, arq, T, giro, canela)
		tp = _parte("lo:ajuste", tp)
	var sup: Array = _sup_ajustadas[chave]
	var parte := str(d.get("parte", ""))
	var oc := _onde_corta(sup, parte, tira)
	var origem: Array = oc[0] # superfície da malha vestida -> peça de dados.pecas
	var cortar: Dictionary = oc[1] # superfície -> true (fica a metade de cima) / false (a de baixo): vestido de uma peça só
	var malha: ArrayMesh
	if origem.size() != sup.size() or not cortar.is_empty():
		var ch2 := chave + "|sem" + str(tira) + "|" + parte
		if not _ajustadas.has(ch2):
			var r := _recorte(chave, ch2, origem, cortar, d)
			_ajustadas[ch2] = _malha_de(r[1])
			_origens[ch2] = r[0]
			tp = _parte("lo:recorte", tp)
		malha = _ajustadas[ch2]
		origem = _origens[ch2]
	else:
		if not _ajustadas.has(chave): # a malha inteira só sobe para a placa se alguém veste a roupa inteira
			_ajustadas[chave] = _malha_de(sup)
			tp = _parte("lo:malha", tp)
		malha = _ajustadas[chave]
	if origem.is_empty():
		return null
	var mi := MeshInstance3D.new()
	mi.name = NOME if k == 0 else NOME + str(k)
	mi.set_meta("lore", id)
	mi.mesh = malha
	mi.skin = pele
	esq.add_child(mi)
	mi.skeleton = mi.get_path_to(esq)
	for s in mi.mesh.get_surface_count():
		var o: int = origem[s]
		mi.set_surface_override_material(s, _material(id, o, d.pecas[o] if o < d.pecas.size() else {}))
	tp = _parte("lo:material", tp)
	_molas(esq, d, g_y, g_d, leva, no_esq, id)
	_parte("lo:molas", tp)
	return mi

# que superfícies da malha ajustada ficam (e quais cortam na cintura) para esta peça: parte = cima/baixo/pe/"" ,
# tira = tipos que uma peça solta troca no traje (sem nó: o encaixe prévio usa numa linha de fundo)
static func _onde_corta(sup: Array, parte: String, tira: Array) -> Array:
	var origem := []
	var cortar := {}
	var tem_baixo := false
	for s in sup.size():
		if "_Bottoms" in str(sup[s][0]):
			tem_baixo = true
	for s in sup.size():
		var nm := str(sup[s][0])
		var fica := true
		for t in tira:
			if "_" + str(t) in nm:
				fica = false
		var tipo := _tipo(nm)
		if parte == "cima":
			fica = fica and (tipo == "cima" or tipo == "acessorio")
			if fica and tipo == "cima" and not tem_baixo:
				cortar[s] = true
		elif parte == "baixo":
			if tipo == "cima" and not tem_baixo:
				cortar[s] = false
			else:
				fica = fica and tipo == "baixo"
		elif parte == "pe":
			fica = fica and tipo == "pe"
		if fica:
			origem.append(s)
	return [origem, cortar]

# marca no registro de lentidão (lentidao.gd) o que passou de 1 ms (o mesmo de Armadura._parte)
static func _parte(nome: String, t0: int) -> int:
	var agora := Time.get_ticks_usec()
	if agora - t0 >= 1000 and Engine.has_meta("lentidao"):
		Engine.get_meta("lentidao").ev(nome, t0)
	return agora

# tipo de uma superfície da roupa pelo nome (VRoid: F00_002_01_Tops_01_CLOTH; Quaternius: ..._Bottoms_01_CLOTH)
static func _tipo(nome: String) -> String:
	if "_Bottoms" in nome:
		return "baixo"
	if "_Shoes" in nome or "_Socks" in nome: # meia (lore-prep.gd _meias) vai com o calçado
		return "pe"
	if "_Accessory" in nome:
		return "acessorio"
	return "cima"

# vestido de uma peça só (blusa e saia na mesma superfície): corta na cintura pelos ossos. Triângulo preso mais no
# quadril, nas pernas ou nos ossos da saia é de baixo; preso na coluna, braços e pescoço é de cima.
static func _metade(arr: Array, d: Dictionary, de_cima: bool) -> Array:
	var pai := {}
	for o in d.ossos:
		pai[o.nome] = o.pai
	var baixo_b := PackedFloat32Array() # por bind: 1 = osso de baixo
	for b in d.binds:
		var n: String = b.nome
		var r := 0.0
		var passos := 0
		while n != "" and passos < 64:
			if n == "J_Bip_C_Spine":
				break
			if n == "J_Bip_C_Hips":
				r = 1.0
				break
			n = str(pai.get(n, ""))
			passos += 1
		baixo_b.append(r)
	var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var bo: PackedInt32Array = arr[Mesh.ARRAY_BONES]
	var w: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
	var por := w.size() / maxi(1, v.size())
	var baixo_v := PackedFloat32Array()
	baixo_v.resize(v.size())
	for i in v.size():
		var t := 0.0
		for j in por:
			var bi := bo[i * por + j]
			if bi < baixo_b.size():
				t += w[i * por + j] * baixo_b[bi]
		baixo_v[i] = t
	var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX] if arr[Mesh.ARRAY_INDEX] != null else PackedInt32Array()
	if idx.is_empty():
		for i in v.size():
			idx.append(i)
	var nova := PackedInt32Array()
	for k in range(0, idx.size() - 2, 3):
		var m := (baixo_v[idx[k]] + baixo_v[idx[k + 1]] + baixo_v[idx[k + 2]]) / 3.0
		if (m < 0.5) == de_cima:
			nova.append(idx[k])
			nova.append(idx[k + 1])
			nova.append(idx[k + 2])
	var r2 := arr.duplicate()
	r2[Mesh.ARRAY_INDEX] = nova
	return r2

static func _tirar(raiz: Node3D, esq: Skeleton3D) -> void:
	for n in esq.get_children():
		if n.has_meta("lore"):
			esq.remove_child(n)
			n.queue_free()
	_sapato_proprio(raiz, true)

# O doador olha para o outro lado (VRM 0.x) quando o braço esquerdo dele fica do outro lado do eixo x
static func _giro(esq: Skeleton3D, d: Dictionary) -> Basis:
	var i := esq.find_bone("J_Bip_L_UpperArm")
	var xd := 0.0
	for o in d.ossos:
		if o.nome == "J_Bip_L_UpperArm":
			xd = float(o.g[9])
	if i >= 0 and signf(esq.get_bone_global_rest(i).origin.x) != signf(xd):
		return Basis(Vector3.UP, PI)
	return Basis.IDENTITY

static func _masc(esq: Skeleton3D) -> bool:
	return esq.find_bone("J_Sec_L_Bust1") < 0

static func _t(a: Array) -> Transform3D:
	return Transform3D(Basis(Vector3(a[0], a[1], a[2]), Vector3(a[3], a[4], a[5]), Vector3(a[6], a[7], a[8])), Vector3(a[9], a[10], a[11]))

# o sapato do próprio corpo some (o salto furava o sapato do traje); a gravata do uniforme também
static func _sapato_proprio(raiz: Node3D, ver: bool) -> void:
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		if mi.has_meta("lore") or mi.mesh == null or not (mi.get_parent() is Skeleton3D):
			continue
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			var n: String = m.resource_name if m else ""
			if "_Shoes_" in n or "_Accessory_" in n:
				if ver:
					if mi.has_meta("lore_escondeu"):
						mi.visible = true
						mi.remove_meta("lore_escondeu")
				elif mi.visible:
					mi.visible = false
					mi.set_meta("lore_escondeu", true)
	if ver:
		_pe_dentro(raiz, false)

# André 2026-12-19 (bota 51, "as pontas dos dedos ficam aparecendo"): o pé do herói é chato e mais alto que o pé de
# salto do doador; dentro de bota fechada ("pe_fechado" no dados.json da roupa) ele furava o peito do pé e, empurrada
# por ele (_por_fora), a ponta da bota rasgava em bico. Com bota fechada o pé da pele some (fica dentro dela, antes do
# ajuste) e a bota mantém a forma dela. Sandália e sapato aberto não têm a marca: o pé continua à mostra.
static var _sem_pe := {} # malha da pele -> a mesma sem os triângulos do pé
static func _pe_dentro(raiz: Node3D, esconder: bool) -> void:
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		if mi.has_meta("lore") or mi.mesh == null or mi.skin == null or not (mi.get_parent() is Skeleton3D):
			continue
		var ja: bool = mi.has_meta("lore_pe") and _sem_pe.get(mi.get_meta("lore_pe")) == mi.mesh
		if not esconder:
			if ja:
				mi.mesh = mi.get_meta("lore_pe")
			mi.remove_meta("lore_pe")
			continue
		if ja or not (mi.mesh is ArrayMesh):
			continue
		var orig: ArrayMesh = mi.mesh
		if not _sem_pe.has(orig):
			_sem_pe[orig] = _tirar_pe(orig, mi.skin)
		if _sem_pe[orig] != null:
			mi.set_meta("lore_pe", orig)
			mi.mesh = _sem_pe[orig]

static func _tirar_pe(orig: ArrayMesh, skin: Skin) -> ArrayMesh:
	var dedo := {} # índice do bind -> é osso do pé
	for b in skin.get_bind_count():
		if "ToeBase" in str(skin.get_bind_name(b)) or "_Foot" in str(skin.get_bind_name(b)):
			dedo[b] = true
	if dedo.is_empty():
		return null
	var nova := ArrayMesh.new()
	nova.blend_shape_mode = orig.blend_shape_mode
	for k in orig.get_blend_shape_count():
		nova.add_blend_shape(orig.get_blend_shape_name(k))
	var mexeu := false
	for s in orig.get_surface_count():
		var a := orig.surface_get_arrays(s)
		var ossos: PackedInt32Array = a[Mesh.ARRAY_BONES] if a[Mesh.ARRAY_BONES] != null else PackedInt32Array()
		var pesos: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS] if a[Mesh.ARRAY_WEIGHTS] != null else PackedFloat32Array()
		var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX] if a[Mesh.ARRAY_INDEX] != null else PackedInt32Array()
		var nv: int = (a[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
		if not idx.is_empty() and not pesos.is_empty():
			var por := pesos.size() / maxi(1, nv)
			var no_dedo := PackedByteArray()
			no_dedo.resize(nv)
			for i in nv:
				var w := 0.0
				for j in por:
					if dedo.has(ossos[i * por + j]):
						w += pesos[i * por + j]
				no_dedo[i] = 1 if w > 0.5 else 0
			var fica := PackedInt32Array()
			for t in range(0, idx.size(), 3):
				if no_dedo[idx[t]] and no_dedo[idx[t + 1]] and no_dedo[idx[t + 2]]:
					mexeu = true
					continue
				fica.append_array([idx[t], idx[t + 1], idx[t + 2]])
			if fica.is_empty(): # peça toda no pé (bota da armadura): triângulo nulo mantém a superfície e a ordem dos materiais
				fica.append_array([0, 0, 0])
			a[Mesh.ARRAY_INDEX] = fica
		nova.add_surface_from_arrays(orig.surface_get_primitive_type(s), a, orig.surface_get_blend_shape_arrays(s), {}, orig.surface_get_format(s) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS)
		nova.surface_set_name(s, orig.surface_get_name(s))
		nova.surface_set_material(s, orig.surface_get_material(s))
	return nova if mexeu else null

# Cada ponto da roupa que ficou por dentro (ou colado) da pele do herói é empurrado para fora pela normal da pele mais
# perto: o corpo do doador é outro (busto, cintura, ombro).
static func _por_fora(raiz: Node3D, esq: Skeleton3D, malha: ArrayMesh, T: Array, giro: Basis, canela := PackedFloat32Array()) -> Array:
	return _por_fora_puro(_pele(esq), _sup_de(malha), T, giro, canela)

# as superfícies da malha do Lore como listas (lê da placa: só no quadro, uma vez por malha; o encaixe prévio guarda)
static func _sup_de(malha: ArrayMesh) -> Array:
	var r := []
	for s in malha.get_surface_count():
		r.append([malha.surface_get_name(s), malha.surface_get_arrays(s)])
	return r

# a pele do corpo (pontos, normais e a grade de busca): lê da placa, só no quadro
static func _pele(esq: Skeleton3D) -> Array:
	var pos := PackedVector3Array()
	var nor := PackedVector3Array()
	# a pele e tudo que veste o corpo por baixo (blusa, tronco com o biquíni pintado, short da Roupa_base): o top da
	# Ruiva furava o peito do vestido curto
	for mi in esq.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null or mi.has_meta("lore") or not mi.visible or not (mi.mesh is ArrayMesh) or str(mi.get_parent().name).begins_with("Armadura") \
				or str(mi.name).begins_with("Armadura"):
			continue
		var rel := Transform3D.IDENTITY
		var p: Node = mi
		while p != null and p != esq:
			if p is Node3D:
				rel = (p as Node3D).transform * rel
			p = p.get_parent()
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			var n: String = (m.resource_name if m else "") + "|" + str(mi.mesh.surface_get_name(s))
			if "HAIR" in n or "FACE" in n or "EYE" in n or "Face" in n or "Hair" in n or "Shoes" in n:
				continue
			var a: Array = mi.mesh.surface_get_arrays(s)
			var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
			var nn: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
			if nn.size() != v.size():
				continue
			# só ponto que está num triângulo: o pé escondido dentro da bota fechada (_pe_dentro) não conta
			var usado := PackedByteArray()
			usado.resize(v.size())
			var ix = a[Mesh.ARRAY_INDEX]
			if ix == null or (ix as PackedInt32Array).is_empty():
				usado.fill(1)
			else:
				for t in ix:
					usado[t] = 1
			for i in v.size():
				if usado[i] == 0:
					continue
				pos.append(rel * v[i])
				nor.append((rel.basis * nn[i]).normalized())
	var grade := {}
	for i in pos.size():
		var k := Vector3i((pos[i] / CELULA).floor())
		if not grade.has(k):
			grade[k] = PackedInt32Array()
		grade[k].append(i)
	return [pos, nor, grade]

# a conta do encaixe, só com listas (sem nó nem placa): roda também numa linha de fundo (encaixe prévio)
static func _por_fora_puro(pele: Array, sups: Array, T: Array, giro: Basis, canela := PackedFloat32Array()) -> Array:
	var pos: PackedVector3Array = pele[0]
	var nor: PackedVector3Array = pele[1]
	var grade: Dictionary = pele[2]
	var nova := [] # [[nome, arrays], ...] (_malha_de monta)
	var volta := giro.inverse()
	for s in sups.size():
		var nome_s: String = sups[s][0]
		var a: Array = (sups[s][1] as Array).duplicate() # (a lista guardada não muda: a mesma malha veste outros corpos)
		# camadas (roupas em partes, André 2026-12-17): bota por fora da barra da calça, blusa e casaco por fora do cós
		var folga: float = FOLGA + float(CAMADA.get(_tipo(nome_s), 0.0))
		if "_Socks" in nome_s:
			folga = FOLGA * 0.5 # a meia fica por baixo da calça, do sapato e da bota
		var justa := not canela.is_empty() and _tipo(nome_s) == "baixo"
		var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var ossos: PackedInt32Array = a[Mesh.ARRAY_BONES]
		var pesos: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
		var por := pesos.size() / maxi(1, v.size())
		for i in v.size():
			var q := Vector3.ZERO
			var na_canela := 0.0
			for j in por:
				var w := pesos[i * por + j]
				if w > 0.0:
					q += (T[ossos[i * por + j]] * v[i]) * w
					if justa and ossos[i * por + j] < canela.size():
						na_canela += w * canela[ossos[i * por + j]]
			var c := Vector3i((q / CELULA).floor())
			var melhor := -1
			var dm := PERTO * PERTO
			for dx in [-1, 0, 1]:
				for dy in [-1, 0, 1]:
					for dz in [-1, 0, 1]:
						var l = grade.get(c + Vector3i(dx, dy, dz))
						if l == null:
							continue
						for bi in l:
							var dd := pos[bi].distance_squared_to(q)
							if dd < dm:
								dm = dd
								melhor = bi
			if melhor < 0:
				continue
			var fora := (q - pos[melhor]).dot(nor[melhor])
			# camadas da mesma roupa (André 2026-12-17, "a textura de uma parte tá se sobrepondo"): a camisa de dentro a
			# 5 mm e o casaco a 10 mm iam os dois para a FOLGA e um furava o outro. Agora a distância é esticada sem
			# trocar a ordem: a pele vai para a folga, quem estava a ESTICA fica onde estava e o meio acompanha (mais longe,
			# barra de casaco e forro, nada muda: o forro furava a casaca)
			var alvo := folga + maxf(fora, 0.0) * (1.0 - folga / ESTICA)
			if na_canela > 0.5:
				alvo = folga
			if (fora < ESTICA or na_canela > 0.5) and absf(alvo - fora) > 0.0001:
				v[i] += volta * (nor[melhor] * (alvo - fora))
		a[Mesh.ARRAY_VERTEX] = v
		nova.append([nome_s, a])
	return nova

# pano com luz suave e trama em relevo, com a textura da peça; buraco na textura (renda) vira recorte
const TRAMA := preload("res://lore/trama_normal.png")

static func _material(id: String, s: int, p: Dictionary) -> Material:
	var chave := "%s|%d" % [id, s]
	if not _materiais.has(chave):
		var n := StandardMaterial3D.new()
		var tx := str(p.get("textura", "t0.png"))
		n.albedo_texture = load("res://lore/" + tx if "/" in tx else "res://lore/%s/%s" % [str(dados(id).get("pasta", id)), tx])
		var c: Array = p.get("cor", [1, 1, 1])
		n.albedo_color = Color(float(c[0]), float(c[1]), float(c[2]))
		# tecido de verdade (André 2026-12-17: "tô achando a roupa muito desenhada"; aprovou o teste "pode aplicar isso a
		# todas"): luz suave em vez de toon, sem o contorno de desenho e trama de pano em relevo (lore/trama_normal.png)
		n.diffuse_mode = BaseMaterial3D.DIFFUSE_BURLEY
		n.specular_mode = BaseMaterial3D.SPECULAR_SCHLICK_GGX
		n.roughness = 0.85
		n.normal_enabled = true
		n.normal_texture = TRAMA
		n.normal_scale = 0.6
		# armadura pintada (André 2026-12-19): relevo, metal e brilho próprios de cada peça (ferramentas/armadura-vroid)
		var pasta_p := "res://lore/%s/" % str(dados(id).get("pasta", id))
		if p.has("relevo"):
			n.normal_texture = load(pasta_p + str(p.relevo))
			n.normal_scale = float(p.get("relevo_forca", 1.0))
		if p.has("metal"):
			var mt: Texture2D = load(pasta_p + str(p.metal))
			n.metallic = 1.0
			n.metallic_texture = mt
			n.metallic_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
			n.roughness = 1.0
			n.roughness_texture = mt
			n.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GREEN
		if p.has("brilho"):
			n.emission_enabled = true
			n.emission_texture = load(pasta_p + str(p.brilho))
			n.emission = Color.BLACK # operador ADD: cor + textura
			n.emission_energy_multiplier = float(p.get("brilho_forca", 2.0))
		n.cull_mode = BaseMaterial3D.CULL_DISABLED # por dentro da manga e da saia
		n.rim_enabled = true
		n.rim = 0.25
		n.rim_tint = 0.6
		if p.get("recorte", false):
			n.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
			n.alpha_scissor_threshold = 0.5
		_materiais[chave] = n
	return _materiais[chave]

static func _molas(esq: Skeleton3D, d: Dictionary, g_y: Dictionary, g_d: Dictionary, leva: Callable, no_esq: Dictionary, id: String) -> void:
	if d.cadeias.is_empty():
		return
	var sim := SpringBoneSimulator3D.new()
	sim.name = "MolasLore"
	sim.set_meta("lore", id)
	esq.add_child(sim)
	var grupos := []
	for cg in d.colisores:
		var l := []
		var nome: String = cg.osso
		var osso := esq.find_bone(nome)
		if osso >= 0 and g_d.has(nome) and g_y.has(nome):
			for e in cg.esferas:
				var p: Vector3 = leva.call(nome) * (g_d[nome] * Vector3(e.o[0], e.o[1], e.o[2]))
				var sp := SpringBoneCollisionSphere3D.new()
				sp.bone = osso
				sp.radius = float(e.r)
				sp.position_offset = esq.get_bone_global_rest(osso).affine_inverse() * p
				sim.add_child(sp)
				l.append(sp)
		grupos.append(l)
	var validas := []
	for c in d.cadeias:
		var ok: bool = c.ossos.size() >= 2
		for n in c.ossos:
			if esq.find_bone(no_esq.get(n, n)) < 0:
				ok = false
		if ok:
			validas.append(c)
	sim.setting_count = validas.size()
	for k in validas.size():
		var c: Dictionary = validas[k]
		var o0: String = c.ossos[0]
		var o1: String = c.ossos[c.ossos.size() - 1]
		sim.set_root_bone(k, esq.find_bone(no_esq.get(o0, o0)))
		sim.set_end_bone(k, esq.find_bone(no_esq.get(o1, o1)))
		sim.set_extend_end_bone(k, false)
		sim.set_individual_config(k, false)
		sim.set_stiffness(k, float(c.rigidez) * RIGIDEZ_X)
		sim.set_drag(k, minf(FREIO_MAX, float(c.freio)))
		sim.set_gravity(k, maxf(float(c.gravidade), 0.5))
		sim.set_gravity_direction(k, Vector3(c.dir[0], c.dir[1], c.dir[2]))
		sim.set_radius(k, float(c.raio))
		var lista := []
		for gi in c.colisores:
			if int(gi) < grupos.size():
				for sp in grupos[int(gi)]:
					var centro: Vector3 = esq.get_bone_global_rest(sp.bone) * sp.position_offset
					var dentro := false
					for n in c.ossos:
						if esq.get_bone_global_rest(esq.find_bone(no_esq.get(n, n))).origin.distance_to(centro) < sp.radius + float(c.raio) + 0.02:
							dentro = true
					if not dentro and not lista.has(sp):
						lista.append(sp)
		sim.set_enable_all_child_collisions(k, false)
		sim.set_exclude_collision_count(k, 0)
		sim.set_collision_count(k, lista.size())
		for ci in lista.size():
			sim.set_collision_path(k, ci, sim.get_path_to(lista[ci]))
