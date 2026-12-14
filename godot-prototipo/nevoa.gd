extends Node
# Névoa encantada (progressão até o Nv 100, André 2026-11-10; dados em habilidades.json, chave "historia", feitos por
# shared/historia.js). O mapa começa fechado: cada zona (campos, grutas, vilas do mundo grande, a Ilha do Meio e
# Aurora) fica coberta por uma parede de névoa lilás até a missão principal que a abre. O André escolheu "Névoa
# visível + aviso": nada de parede invisível. O herói para na borda (andar.gd pergunta fechado()) e o servidor
# confere (Simulacao.naNevoa) e manda o aviso de qual missão abre.
# Desempenho (André prefere FPS a enfeite): uma malha por região fechada, um material só para todas; sem sombra, sem luz.

const ALTURA := 16.0 # m da parede de névoa na borda das regiões
const ALTURA_TERRA := 34.0 # m da parede de névoa na costa da ilha e de Aurora
const COR := Color(0.86, 0.82, 0.97)

var m # main.gd
var H: Dictionary = {} # historia
var quem_libera: Dictionary = {} # zona ou recurso -> índice da missão
var _mat: ShaderMaterial
var _malhas: Dictionary = {} # id da zona -> MeshInstance3D
var _feito_p := -1 # hist.p da última montagem
var _t := 0.0

func _init(principal) -> void:
	m = principal
	var d = m.P.dados.get("historia")
	if d is Dictionary:
		H = d
	var ms: Array = H.get("missoes", [])
	for i in ms.size():
		for k in ms[i].get("libera", []):
			quem_libera[str(k)] = i

# ---------- regras (as mesmas de shared/historia.js) ----------
# sem internet (reserva) não tem como fazer missão: tudo aberto, como antes
func hist() -> Dictionary:
	var h = m.P.prog.get("hist")
	if not (m.online and m.online.ligado) or not (h is Dictionary):
		return {"p": H.get("missoes", []).size(), "ac": false, "n": 0}
	return h

# estrito (lobo, André 2026-11-11 de novo: "até eu fazer a missão, vou a pé"): com conta, vale o progresso da conta
# mesmo com a conexão caída ou voltando. O "tudo aberto" sem conexão era a brecha: a cada queda (o servidor reinicia
# quando o código dele muda, e hoje foram vários merges) o botão do lobo voltava e o "Ir para" chamava o lobo; o
# servidor recusava e o app soltava o lobo, e o "Ir para" chamava de novo. Sem conta nenhuma (sozinho): tudo aberto.
func hist_conta() -> Dictionary:
	var h = m.P.prog.get("hist")
	if h is Dictionary:
		return h
	if tem_conta():
		return {"p": 0, "ac": false, "n": 0}
	return hist()

func tem_conta() -> bool:
	return m.online != null and (m.online.ligado or (m.online.rede != null and str(m.online.rede.sessao) != ""))

func feitas() -> int:
	return int(hist().get("p", 0))

# NPC que só aparece a partir da última etapa da missão id (shared/historia.js npcApareceu: o Kael em Aurora)
func npc_apareceu(id: String) -> bool:
	var ms: Array = H.get("missoes", [])
	var h := hist()
	for i in ms.size():
		if str(ms[i].get("id", "")) == id:
			return int(h.get("p", 0)) > i or (int(h.get("p", 0)) == i and h.get("ac", false) == true and int(h.get("e", 0)) >= int(ms[i].get("total", 1)) - 1)
	return true

# a região (não recurso como pesca/lobo/forja) da lista de zonas: só ela abre por NEVOA_ABERTA (André 2026-12-03)
# FPS parte 37: os ids das zonas ficam num dicionário montado uma vez (a lista não muda depois do _init); antes, cada
# pergunta passava pelas ~14 zonas fazendo o texto do id de cada uma, e o liberado() pergunta isso (todo quadro para o
# lobo, e o minimapa de cada zona a cada desenho). A resposta é a mesma
var _zona_ids := {}
var _zona_ids_de = null
func _eh_zona(k: String) -> bool:
	var zs = H.get("zonas", [])
	if not is_same(_zona_ids_de, zs):
		_zona_ids_de = zs
		_zona_ids = {}
		for Z in zs:
			_zona_ids[str(Z.get("id", ""))] = true
	return _zona_ids.has(k)

func liberado(k: String, estrito := false) -> bool:
	if not quem_libera.has(k):
		return true
	var i := int(quem_libera[k])
	var h: Dictionary = hist_conta() if estrito else hist()
	if int(h.get("p", 0)) > i:
		return true
	# história v2 (shared/historia.js liberado): o recurso abre no meio da própria missão (fundir, montar, pescar)
	var M: Dictionary = H.get("missoes", [])[i]
	if H.get("liga", true) == false: # missões desligadas (André 2026-11-27): abre no nível da missão que abria
		# André 2026-12-03: até o Nv de H.abertaAte (30) a região já começa aberta (shared/historia.js NEVOA_ABERTA)
		return int(m.P.prog.get("nivel", 1)) >= int(M.get("nv", 1)) or (_eh_zona(k) and int(M.get("nv", 1)) <= int(H.get("abertaAte", 0)))
	return int(h.get("p", 0)) == i and h.get("ac", false) == true and int(M.get("liberaNaEtapa", -1)) >= 0 and int(h.get("e", 0)) >= int(M.liberaNaEtapa)

func missao_atual() -> Dictionary:
	if H.get("liga", true) == false: # missões desligadas (André 2026-11-27)
		return {}
	var ms: Array = H.get("missoes", [])
	var p := feitas()
	return ms[p] if p < ms.size() else {}

func zona(id: String) -> Dictionary:
	for z in H.get("zonas", []):
		if str(z.id) == id:
			return z
	return {}

# (x, z) dentro da região? (André 2026-11-11: regiões grandes; toda zona vem como polígono, a ilha também)
# (2026-11-11: regiões redondas têm centenas de pontos; a caixa em volta corta a conta quando o ponto está longe)
func na_zona(Z: Dictionary, x: float, z: float) -> bool:
	var pol: PackedVector2Array = _pol(Z)
	if pol.size() < 3 or not _caixas[str(Z.id)].has_point(Vector2(x, z)):
		return false
	return Geometry2D.is_point_in_polygon(Vector2(x, z), pol)

var _pols: Dictionary = {}
var _caixas: Dictionary = {} # id -> Rect2 do polígono
func _pol(Z: Dictionary) -> PackedVector2Array:
	var id := str(Z.id)
	if not _pols.has(id):
		var pol := PackedVector2Array()
		var lista = Z.get("poligono")
		if lista is Array:
			for q in lista:
				pol.append(Vector2(float(q[0]), float(q[1])))
		_pols[id] = pol
		var cx := Rect2(pol[0], Vector2.ZERO) if pol.size() > 0 else Rect2()
		for q in pol:
			cx = cx.expand(q)
		_caixas[id] = cx.grow(0.01)
	return _pols[id]

# a zona ainda na névoa em (x, z), ou {}
# FPS (08/12, medido no jogo sem tela: ~11 µs por pergunta no PC, e correndo o andar.gd pergunta umas 12 vezes por
# quadro no celular): cada zona fechada buscava o polígono e a caixa dela pelo id (dois textos novos e duas buscas no
# dicionário por zona). Agora a caixa e o polígono de cada zona fechada ficam em listas junto da lista das fechadas, na
# mesma ordem; a conta de cada uma é a mesma do na_zona (caixa, depois o polígono) e a resposta é a mesma
func fechada_em(x: float, z: float) -> Dictionary:
	if H.is_empty():
		return {}
	if m.arena_pvp and m.arena_pvp.livre_em(x, z): # na Arena PvP a névoa não vale (arena_pvp.gd, shared/arena.js)
		return {}
	var l := _zonas_fechadas()
	var p := Vector2(x, z)
	for i in l.size():
		var pol: PackedVector2Array = _fech_pol[i]
		if pol.size() < 3 or not (_fech_cx[i] as Rect2).has_point(p): # (= na_zona)
			continue
		if Geometry2D.is_point_in_polygon(p, pol):
			return l[i]
	return {}

# FPS (Poco do André, 08/12): andando, o andar.gd pergunta fechado() umas 13 vezes por quadro, e cada pergunta passava
# pelas 14 zonas conferindo a missão de cada uma (liberado: progresso, nível, ~20 contas por zona, ~170 por quadro).
# Quais zonas ainda estão fechadas só muda quando muda o que o liberado() olha (conexão, progresso da história e nível):
# com essa chave guardada, a pergunta passa só pelas fechadas, na mesma ordem de H.zonas (a mesma resposta de antes)
var _fech_chave: Array = []
var _fech: Array = [] # zonas ainda na névoa (sem selo), na ordem de H.zonas
var _fech_pol: Array = [] # o polígono de cada zona de _fech (_pol), na mesma ordem
var _fech_cx: Array = [] # a caixa de cada uma (_caixas), na mesma ordem
func _zonas_fechadas() -> Array:
	var h = m.P.prog.get("hist")
	var d: bool = h is Dictionary
	var ligado: bool = m.online and m.online.ligado # (o mesmo teste do hist())
	var ch: Array = [ligado, d, h.get("p") if d else null, h.get("ac") if d else null, h.get("e") if d else null,
		m.P.prog.get("nivel", 1)]
	if ch != _fech_chave:
		_fech_chave = ch
		_fech = []
		_fech_pol = []
		_fech_cx = []
		for Z in H.get("zonas", []):
			if not Z.get("selo", false) and not liberado(str(Z.id)):
				_fech.append(Z)
				_fech_pol.append(_pol(Z)) # (o polígono e a caixa de cada id são montados uma vez e não mudam)
				_fech_cx.append(_caixas[str(Z.id)])
	return _fech

func fechado(x: float, z: float) -> bool:
	return not fechada_em(x, z).is_empty()

# a missão que abre a zona ou o recurso k (André 2026-11-11: "falar concluir tal missão para desbloquear")
func texto(k: String) -> String:
	if not quem_libera.has(k):
		return ""
	var M: Dictionary = H.missoes[int(quem_libera[k])]
	var Z := zona(k)
	if H.get("liga", true) == false: # missões desligadas (André 2026-11-28: "chegue no nível 80 pra liberar")
		return "%s: %s. Chegue no nível %d para liberar" % ["Região fechada" if not Z.is_empty() else "Ainda fechado", Z.nome if not Z.is_empty() else str(H.get("recursos", {}).get(k, k)), int(M.nv)]
	return "%s: %s. Conclua a missão \"%s\" (fale com %s, Nv %d) para desbloquear" % ["Região fechada" if not Z.is_empty() else "Ainda fechado", Z.nome if not Z.is_empty() else str(H.get("recursos", {}).get(k, k)), M.nome, str(M.get("npcNome", M.npc)), int(M.nv)]

# o que muda as paredes: a missão entregue e, com as missões desligadas (André 2026-11-28), o nível (a região abre
# no nível: a parede some quando chega nele, sem precisar entrar de novo)
func _chave() -> int:
	if H.get("liga", true) == false:
		return feitas() * 1000 + int(m.P.prog.get("nivel", 1))
	return feitas()

# André 2026-11-28 ("quando chegar perto de uma barra de névoa, falar qual nível que precisa"): com as missões
# desligadas, chegou a 12 m de uma região fechada = o aviso do nível dela (a mesma região no máximo a cada 20 s)
const PERTO := 12.0
var _perto_t: Dictionary = {} # id da zona -> quando pode avisar de novo (ms)
func _perto() -> void:
	if H.get("liga", true) != false or m.heroi == null:
		return
	var p: Vector3 = m.heroi.position
	if fechado(p.x, p.z):
		return
	for i in 8:
		var a := TAU * float(i) / 8.0
		var Z := fechada_em(p.x + cos(a) * PERTO, p.z + sin(a) * PERTO)
		if Z.is_empty():
			continue
		var id := str(Z.id)
		var agora := Time.get_ticks_msec()
		if agora < float(_perto_t.get(id, 0.0)):
			return
		_perto_t[id] = agora + 20000.0
		_aviso_t = agora + 4000.0 # não repete o mesmo aviso se bater logo em seguida
		m.hud.aviso(texto(id))
		return

# andar.gd: o herói bateu na névoa em (x, z). Avisa qual missão abre (no máximo a cada 4 s)
var _aviso_t := 0.0
func bateu(x: float, z: float) -> void:
	var Z := fechada_em(x, z)
	if Z.is_empty() or Time.get_ticks_msec() < _aviso_t:
		return
	_aviso_t = Time.get_ticks_msec() + 4000.0
	m.hud.aviso(texto(str(Z.id)))

# ---------- desenho ----------
func _material() -> ShaderMaterial:
	if _mat:
		return _mat
	var sh := Shader.new()
	sh.code = """
shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
uniform vec3 cor = vec3(0.86, 0.82, 0.97);
// PowerVR (Moto G54, ronda de 2026-12-05): no máximo 1 varying por shader (o Godot mobile já usa 15 dos 16); alto = UV.y
varying vec3 mundo;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void vertex() { mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float alto = UV.y;
	vec2 q = vec2(mundo.x + mundo.z, mundo.y) * 0.09;
	float n = ruido(q + vec2(TIME * 0.13, -TIME * 0.05)) * 0.6 + ruido(q * 2.3 - vec2(TIME * 0.21, TIME * 0.08)) * 0.4;
	float a = (0.35 + 0.65 * n) * pow(1.0 - alto, 1.4) * smoothstep(0.0, 0.08, alto + 0.02);
	float perto = smoothstep(2.0, 9.0, length(VERTEX)); // colado na câmera fica mais transparente (não tampa a tela)
	ALBEDO = cor * (0.9 + 0.2 * n);
	ALPHA = clamp(a * 0.85 * perto, 0.0, 0.9);
}
"""
	_mat = ShaderMaterial.new()
	_mat.shader = sh
	_mat.set_shader_parameter("cor", Vector3(COR.r, COR.g, COR.b))
	return _mat

func _chao(x: float, z: float) -> float:
	return m.terreno.altura(x, z) if m.terreno else 0.0

# um pedaço de parede de a até b, subindo h m (UV.y: 0 embaixo, 1 em cima; o shader desbota para cima)
func _parede(st: SurfaceTool, a: Vector3, b: Vector3, h: float) -> void:
	var a2 := a + Vector3(0, h, 0)
	var b2 := b + Vector3(0, h, 0)
	for v in [[a, 0.0], [b, 0.0], [b2, 1.0], [a, 0.0], [b2, 1.0], [a2, 1.0]]:
		st.set_uv(Vector2(0.0, v[1]))
		st.add_vertex(v[0])

# a parede de névoa em toda a borda da região, em pedaços de PASSO m que seguem o chão (no mar fica um pouco abaixo da
# água). Bordas fora do mundo não aparecem para ninguém, então tanto faz.
const PASSO := 6.0
func _montar(Z: Dictionary) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var pol := _pol(Z)
	var alt := ALTURA_TERRA if Z.get("terra") else ALTURA
	for i in pol.size():
		var a: Vector2 = pol[i]
		var b: Vector2 = pol[(i + 1) % pol.size()]
		var n: int = maxi(1, int(ceil(a.distance_to(b) / PASSO)))
		var q0 := a
		for k in n:
			var q1: Vector2 = a.lerp(b, float(k + 1) / n)
			_parede(st, Vector3(q0.x, maxf(_chao(q0.x, q0.y), -1.0) - 0.5, q0.y), Vector3(q1.x, maxf(_chao(q1.x, q1.y), -1.0) - 0.5, q1.y), alt)
			q0 = q1
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = _material() # um material só para todas as zonas
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.name = "Nevoa_%s" % Z.id
	return mi

# ainda tem parede para montar ou tirar (a história da conta chegou e mudou o que está fechado): a capa da entrada
# espera (main.gd montando). André 2026-11-15: a parede montava logo depois da capa sair e dava um tranco de 150 a
# 340 ms no Poco X7 em toda entrada no jogo.
func pendente() -> bool:
	return not _fila_zonas.is_empty() or (not H.is_empty() and m.heroi != null and m.terreno != null and _feito_p != _chave())

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:nevoa", us_parte)
		if us_parte >= 1000:
			L_parte.ev("nevoa", t0_parte)

# Paredes aos poucos (2026-11-14, registro do quadro lento: logo depois de entrar, a névoa levou 141 ms num quadro no
# PC montando a parede de todas as regiões fechadas de uma vez). Cada região entra numa fila e a parede sai igual,
# NEVOA_US por quadro (pelo menos uma por quadro). Quem para o herói na borda é a conta (fechado()), não a malha.
const NEVOA_US := 3000
var _fila_zonas: Array = []
func _montar_fila() -> void:
	var t0 := Time.get_ticks_usec()
	while not _fila_zonas.is_empty():
		var Z: Dictionary = _fila_zonas.pop_front()
		var id := str(Z.id)
		if not liberado(id) and not _malhas.has(id):
			var mi := _montar(Z)
			m.add_child(mi)
			_malhas[id] = mi
		if Time.get_ticks_usec() - t0 >= NEVOA_US:
			break

func _process_parte(dt: float) -> void:
	if H.is_empty() or m.heroi == null or m.terreno == null:
		return
	if not _fila_zonas.is_empty():
		_montar_fila()
	_t -= dt
	if _t > 0.0:
		return
	_t = 0.5
	_perto()
	if _feito_p == _chave():
		return
	_feito_p = _chave() # missão entregue (ou o progresso chegou): a névoa da região liberada some, a das fechadas aparece
	if m.relevo != null: # o fim da história (Entrega 5): a névoa some do céu, o ar fica mais limpo no mundo inteiro
		m.relevo.ceu_limpo = 0.6 if tem_conta() and quem_libera.has("fim") and liberado("fim", true) else 1.0
	for id in _malhas.keys():
		if liberado(id):
			_malhas[id].queue_free()
			_malhas.erase(id)
	for Z in H.get("zonas", []):
		var id := str(Z.id)
		if Z.get("selo", false) or liberado(id) or _malhas.has(id) or _fila_zonas.has(Z):
			continue
		_fila_zonas.append(Z)
