extends SceneTree
# A ovelha do Celeiro da cidade (André 2026-12-19: "no celeiro já tem uma pessoa lá dentro, mas não tem animal nenhum...
# acho que a gente tem até ovelha lá no nosso fontes"): a Sheep do Lowpoly Animated Animals (Quaternius, CC0), do
# repositório New-Game-Anime-fontes (pacotes_cc0/quaternius_lowpoly-animated-animals/FBX/Sheep.fbx), em metros (1 m até a
# cabeça), olhando para +z, só com a animação parada ("Idle" vira "parada"). Sai em godot-prototipo/animais3d/ovelha.glb.
# Uso: FONTES=/caminho/New-Game-Anime-fontes godot --headless --path godot-prototipo -s ../ferramentas/animais/ovelha.gd
const ESCALA := 0.21 # o modelo vem com ~4,7 unidades até a cabeça
const SAIDA := "res://animais3d/ovelha.glb"

func _initialize() -> void:
	var fontes := OS.get_environment("FONTES")
	var arq := fontes.path_join("pacotes_cc0/quaternius_lowpoly-animated-animals/FBX/Sheep.fbx")
	if fontes == "" or not FileAccess.file_exists(arq):
		print("ERRO: FONTES não aponta para o New-Game-Anime-fontes (", arq, ")")
		quit(1)
		return
	var doc := FBXDocument.new()
	var st := FBXState.new()
	var err := doc.append_from_file(arq, st)
	if err != OK:
		print("ERRO lendo ", arq, ": ", err)
		quit(1)
		return
	var sc: Node3D = doc.generate_scene(st)
	var raiz := Node3D.new()
	raiz.name = "Ovelha"
	root.add_child(raiz)
	raiz.add_child(sc)
	sc.owner = null
	sc.scale = Vector3.ONE * ESCALA
	# só a parada (o pulo não serve dentro do cercado), com o nome do jogo
	var an: AnimationPlayer = sc.find_child("AnimationPlayer", true, false)
	if an != null:
		var lib: AnimationLibrary = an.get_animation_library("")
		for nome in lib.get_animation_list():
			if str(nome) != "Armature|Idle":
				lib.remove_animation(nome)
		if lib.has_animation("Armature|Idle"):
			lib.rename_animation("Armature|Idle", "parada")
			lib.get_animation("parada").loop_mode = Animation.LOOP_LINEAR
	_dono(raiz, raiz)
	await process_frame
	var doc2 := GLTFDocument.new()
	var st2 := GLTFState.new()
	err = doc2.append_from_scene(raiz, st2)
	if err == OK:
		err = doc2.write_to_filesystem(st2, ProjectSettings.globalize_path(SAIDA))
	print("gravou ", SAIDA, " err=", err)
	quit(0 if err == OK else 1)

func _dono(n: Node, dono: Node) -> void:
	for c in n.get_children():
		c.owner = dono
		_dono(c, dono)
