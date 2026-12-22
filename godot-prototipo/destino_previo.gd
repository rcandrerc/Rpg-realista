extends RefCounted
# Teleporte sem travada (André 2026-12-21: "carregar a área que estou teleportando antecipadamente tá dando umas travadas
# grandes quando teleporto, pois começa a carregar"). O mundo é montado aos pedaços perto da câmera (mundo por pedaços:
# chão de perto e de longe, cenário, mata, veios, terrenos e bases, vilas, monstros); o que já devia estar na tela
# quando a câmera pula (JA de cada um) era montado inteiro no quadro da chegada. Agora, assim que se sabe o destino
# (a canalização da casinha, do totem, da Guilda e da missão de clã aliado), o ponto fica marcado aqui e cada parte
# põe na fila dela, com o mesmo orçamento por quadro de quando se anda, o que estaria a menos de JA + MARGEM m dele,
# e não solta o que já montou lá. Na chegada a conta da hora não acha nada para montar. Cancelou ou chegou: desmarca.
# Sem preload nos testes soltos: as partes leem só o Engine.
const META := "destino_previo"
const MARGEM := 25.0 # m: a câmera fica atrás e acima do herói (e o lugar exato da chegada tem um sorteio pequeno)

static func marcar(p: Vector3) -> void:
	Engine.set_meta(META, p)

static func limpar() -> void:
	if Engine.has_meta(META):
		Engine.remove_meta(META)

# (has_meta antes: get_meta com padrão ainda escreve um erro no registro quando a chave não existe)
static func ponto():
	return Engine.get_meta(META) if Engine.has_meta(META) else null

# distância no chão (x, z) do ponto ao destino marcado; INF sem destino. A distância de verdade (3D) nunca é menor
static func dist(x: float, z: float) -> float:
	if not Engine.has_meta(META):
		return INF
	var d = Engine.get_meta(META)
	return Vector2(x - (d as Vector3).x, z - (d as Vector3).z).length()

# o ponto vai estar a menos de ja m da câmera na chegada? (então monta já, pela fila, e não solta)
static func perto(x: float, z: float, ja: float) -> bool:
	return dist(x, z) < ja + MARGEM
