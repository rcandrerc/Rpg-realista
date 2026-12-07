extends SceneTree
# Gera anims/mx_<monstro>.res: animações Mixamo de monstro (fontes: mixamo/animacoes_monstros, no esqueleto do Warrok)
# passadas para cada monstro Mixamo (Warrok, Maw, Pumpkinhulk e o Golem de Lava do André) pelo retarget.gd.
# Os .fbx não vão para o repositório (Mixamo solto não se publica).
# Rodar: copie os .fbx para anims_src/monstros/ e  godot --headless --path ferramentas/rpg-offline -s prep_monstros.gd
const Retarget = preload("res://retarget.gd")
const OSSOS := ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand",
	"RightShoulder", "RightArm", "RightForeArm", "RightHand", "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase",
	"RightUpLeg", "RightLeg", "RightFoot", "RightToeBase", "LeftHandMiddle1", "RightHandMiddle1",
	"LeftHandThumb1", "LeftHandThumb2", "LeftHandIndex1", "LeftHandIndex2", "RightHandThumb1", "RightHandThumb2", "RightHandIndex1", "RightHandIndex2"]
const ANIMS := {
	"idle": "Zombie_Alert_Idle", "idle2": "Mutant_Stretching_Idle", "andar": "Mutant_Brutal_Walk", "correr": "Mutant_Running",
	"atk1": "Zombie_Attack_With_Right_Hand", "atk2": "Mutant_Attacking_With_Left_Hand", "atk3": "Zombie_Overhead_Two-Hand_Attack",
	"salto": "Mutant_Jump_Attack_To_Idle", "rugir": "Mutant_Roaring", "dano": "Zombie_Reaction_Hit_Flinches",
	"morrer": "Mutant_Dying_Falling_Onto_Back",
}
const LOOP := ["idle", "idle2", "andar", "correr"]

func _init() -> void:
	for id in ["Warrok", "Maw", "Pumpkinhulk", "GolemLava"]:
		var m: Node = (load("res://modelos/monstros2/%s.glb" % id) as PackedScene).instantiate()
		root.add_child(m)
		var dst: Skeleton3D = m.find_children("*", "Skeleton3D", true, false)[0]
		var mapa := {}
		for o in OSSOS:
			if dst.find_bone("mixamorig" + o) >= 0:
				mapa[o] = "mixamorig" + o
		var caminho := String(m.get_path_to(dst))
		var lib := AnimationLibrary.new()
		var rt = null
		for chave in ANIMS:
			var cena: Node = (load("res://anims_src/monstros/%s.fbx" % ANIMS[chave]) as PackedScene).instantiate()
			var sk: Skeleton3D = cena.find_children("*", "Skeleton3D", true, false)[0]
			var ap: AnimationPlayer = cena.find_children("*", "AnimationPlayer", true, false)[0]
			if rt == null:
				rt = Retarget.new(sk, dst, mapa)
			else:
				rt.src = sk
			var a: Animation = rt.converter(ap.get_animation(ap.get_animation_list()[0]), caminho, true)
			a.loop_mode = Animation.LOOP_LINEAR if chave in LOOP else Animation.LOOP_NONE
			lib.add_animation(chave, a)
			cena.free()
		print(id, " ", caminho, " ossos ", mapa.size(), " ", ResourceSaver.save(lib, "res://anims/mx_%s.res" % id.to_lower(), ResourceSaver.FLAG_COMPRESS))
		m.free()
	quit()
