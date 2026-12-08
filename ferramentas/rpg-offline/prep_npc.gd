extends SceneTree
# Gera anims/npc.res: animações Mixamo passadas para o esqueleto dos moradores (Quaternius, nomes no padrão UE).
# Rodar: copie os .fbx para anims_src/ e  godot --headless --path ferramentas/rpg-offline -s prep_npc.gd
const Retarget = preload("res://retarget.gd")
const MIXAMO_UE := {
	"Hips": "pelvis", "Spine": "spine_01", "Spine1": "spine_02", "Spine2": "spine_03", "Neck": "neck_01", "Head": "Head",
	"LeftShoulder": "clavicle_l", "LeftArm": "upperarm_l", "LeftForeArm": "lowerarm_l", "LeftHand": "hand_l",
	"RightShoulder": "clavicle_r", "RightArm": "upperarm_r", "RightForeArm": "lowerarm_r", "RightHand": "hand_r",
	"LeftUpLeg": "thigh_l", "LeftLeg": "calf_l", "LeftFoot": "foot_l", "LeftToeBase": "ball_l",
	"RightUpLeg": "thigh_r", "RightLeg": "calf_r", "RightFoot": "foot_r", "RightToeBase": "ball_r",
	"LeftHandThumb1": "thumb_01_l", "LeftHandThumb2": "thumb_02_l", "LeftHandThumb3": "thumb_03_l",
	"LeftHandIndex1": "index_01_l", "LeftHandIndex2": "index_02_l", "LeftHandIndex3": "index_03_l",
	"LeftHandMiddle1": "middle_01_l", "LeftHandMiddle2": "middle_02_l", "LeftHandMiddle3": "middle_03_l",
	"LeftHandRing1": "ring_01_l", "LeftHandRing2": "ring_02_l", "LeftHandRing3": "ring_03_l",
	"LeftHandPinky1": "pinky_01_l", "LeftHandPinky2": "pinky_02_l", "LeftHandPinky3": "pinky_03_l",
	"RightHandThumb1": "thumb_01_r", "RightHandThumb2": "thumb_02_r", "RightHandThumb3": "thumb_03_r",
	"RightHandIndex1": "index_01_r", "RightHandIndex2": "index_02_r", "RightHandIndex3": "index_03_r",
	"RightHandMiddle1": "middle_01_r", "RightHandMiddle2": "middle_02_r", "RightHandMiddle3": "middle_03_r",
	"RightHandRing1": "ring_01_r", "RightHandRing2": "ring_02_r", "RightHandRing3": "ring_03_r",
	"RightHandPinky1": "pinky_01_r", "RightHandPinky2": "pinky_02_r", "RightHandPinky3": "pinky_03_r",
}
const ANIMS := {"idle": "parada", "walk": "andar", "espreguicar": "parada_esticar_bracos", "martelar": "mx_great_sword_downward_slash",
	"magia": "mx_casting_a_healing_spell_with_one_hand", "guarda": "mx_sword_and_shield_idle"}
const BANDIDO := {"idle": "mx_sword_and_shield_idle", "andar": "andar", "correr": "corrida", "atk1": "mx_sword_and_shield_high_attack",
	"atk3": "mx_sword_and_shield_slash_combo", "dano": "mx_sword_and_shield_head_impact", "morrer": "mx_sword_and_shield_falling_back_death",
	"rugir": "mx_sword_and_shield_powering_up"}
const LOOP := ["idle", "walk", "martelar", "magia", "guarda"]

func _init() -> void:
	var base: Node3D = (load("res://modelos/npc/Superhero_Female_FullBody.gltf") as PackedScene).instantiate()
	root.add_child(base)
	var dst: Skeleton3D = base.find_children("*", "Skeleton3D", true, false)[0]
	var caminho := String(base.get_path_to(dst))
	var lib := AnimationLibrary.new()
	var rt = null
	for chave in ANIMS:
		var cena: Node = (load("res://anims_src/%s.fbx" % ANIMS[chave]) as PackedScene).instantiate()
		var sk: Skeleton3D = cena.find_children("*", "Skeleton3D", true, false)[0]
		var ap: AnimationPlayer = cena.find_children("*", "AnimationPlayer", true, false)[0]
		if rt == null:
			rt = Retarget.new(sk, dst, MIXAMO_UE)
		else:
			rt.src = sk
		var a: Animation = rt.converter(ap.get_animation(ap.get_animation_list()[0]), caminho, true)
		a.loop_mode = Animation.LOOP_LINEAR if chave in LOOP else Animation.LOOP_NONE
		lib.add_animation(chave, a)
		print(chave, " ", a.length, " trilhas ", a.get_track_count())
		cena.free()
	print(ResourceSaver.save(lib, "res://anims/npc.res", ResourceSaver.FLAG_COMPRESS))
	# bandidos: mesmos corpos, animações de luta com espada (nomes que o monstro.gd procura)
	var lib2 := AnimationLibrary.new()
	for chave in BANDIDO:
		var cena: Node = (load("res://anims_src/%s.fbx" % BANDIDO[chave]) as PackedScene).instantiate()
		var sk: Skeleton3D = cena.find_children("*", "Skeleton3D", true, false)[0]
		var ap: AnimationPlayer = cena.find_children("*", "AnimationPlayer", true, false)[0]
		rt.src = sk
		var a: Animation = rt.converter(ap.get_animation(ap.get_animation_list()[0]), caminho, true)
		a.loop_mode = Animation.LOOP_LINEAR if chave in ["idle", "andar", "correr"] else Animation.LOOP_NONE
		lib2.add_animation(chave, a)
		print("bandido ", chave, " ", a.length)
		cena.free()
	print(ResourceSaver.save(lib2, "res://anims/bandido.res", ResourceSaver.FLAG_COMPRESS))
	quit()
