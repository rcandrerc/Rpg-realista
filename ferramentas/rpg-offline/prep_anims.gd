extends SceneTree
# Gera anims/yukmei.res: as animações Mixamo das fontes (mixamo/movimento e mixamo/combate) passadas para o
# esqueleto da Yukmei pelo retarget.gd. Os .fbx não vão para o repositório (regra das fontes: Mixamo solto não se publica).
# Rodar: copie os .fbx para anims_src/ e  godot --headless --path ferramentas/rpg-offline -s prep_anims.gd
const VrmCarregar = preload("res://vrm_carregar.gd")
const Retarget = preload("res://retarget.gd")
const MIXAMO_VRM := {
	"Hips": "hips", "Spine": "spine", "Spine1": "chest", "Spine2": "upperChest", "Neck": "neck", "Head": "head",
	"LeftShoulder": "leftShoulder", "LeftArm": "leftUpperArm", "LeftForeArm": "leftLowerArm", "LeftHand": "leftHand",
	"RightShoulder": "rightShoulder", "RightArm": "rightUpperArm", "RightForeArm": "rightLowerArm", "RightHand": "rightHand",
	"LeftUpLeg": "leftUpperLeg", "LeftLeg": "leftLowerLeg", "LeftFoot": "leftFoot", "LeftToeBase": "leftToes",
	"RightUpLeg": "rightUpperLeg", "RightLeg": "rightLowerLeg", "RightFoot": "rightFoot", "RightToeBase": "rightToes",
	"LeftHandThumb1": "leftThumbMetacarpal", "LeftHandThumb2": "leftThumbProximal", "LeftHandThumb3": "leftThumbDistal",
	"LeftHandIndex1": "leftIndexProximal", "LeftHandIndex2": "leftIndexIntermediate", "LeftHandIndex3": "leftIndexDistal",
	"LeftHandMiddle1": "leftMiddleProximal", "LeftHandMiddle2": "leftMiddleIntermediate", "LeftHandMiddle3": "leftMiddleDistal",
	"LeftHandRing1": "leftRingProximal", "LeftHandRing2": "leftRingIntermediate", "LeftHandRing3": "leftRingDistal",
	"LeftHandPinky1": "leftLittleProximal", "LeftHandPinky2": "leftLittleIntermediate", "LeftHandPinky3": "leftLittleDistal",
	"RightHandThumb1": "rightThumbMetacarpal", "RightHandThumb2": "rightThumbProximal", "RightHandThumb3": "rightThumbDistal",
	"RightHandIndex1": "rightIndexProximal", "RightHandIndex2": "rightIndexIntermediate", "RightHandIndex3": "rightIndexDistal",
	"RightHandMiddle1": "rightMiddleProximal", "RightHandMiddle2": "rightMiddleIntermediate", "RightHandMiddle3": "rightMiddleDistal",
	"RightHandRing1": "rightRingProximal", "RightHandRing2": "rightRingIntermediate", "RightHandRing3": "rightRingDistal",
	"RightHandPinky1": "rightLittleProximal", "RightHandPinky2": "rightLittleIntermediate", "RightHandPinky3": "rightLittleDistal",
}
const ANIMS := {
	"idle": "parada", "walk": "andar", "trot": "trote", "run": "corrida", "roll": "rolamento", "espreguicar": "parada_esticar_bracos",
	"atk1": "mx_inward_slashing_with_a_sword_standing_st", "atk2": "mx_outward_slashing_with_a_sword_standing_s",
	"atk3": "mx_sword_and_shield_slash_combo", "pesado": "mx_great_sword_power_slash", "giro": "mx_great_sword_spin_kick",
	"minerar": "mx_great_sword_downward_slash", "magia": "mx_one_handed_casting_spell_fowards",
	"magia_area": "mx_casting_a_magic_spell_wide_with_two_arms", "cura": "mx_casting_a_healing_spell_with_one_hand",
	"dano": "mx_sword_and_shield_head_impact", "morte": "mx_sword_and_shield_falling_back_death",
	"luta": "mx_sword_and_shield_sword_play_idle",
	# habilidades novas (2026-12-07)
	"poder2": "mx_sword_and_shield_power_slash", "combo_duplo": "mx_dual_weapon_combo_attack",
	"energia": "mx_sword_and_shield_powering_up", "salto": "mx_sword_and_shield_jump_attack",
	"estocada": "mx_thrust_and_slash_with_blade", "cruzado": "mx_sword_and_shield_cross_slash",
	"atk_alto": "mx_sword_and_shield_high_attack", "combo_grande": "mx_great_sword_combo_slash",
	"combo_2maos": "mx_two_handed_sword_combo_attack", "magia_frente": "mx_two_handed_casting_spell_fowards",
	"magia_cima": "mx_two_handed_casting_spell_upward_pull", "magia_chao": "mx_two_handed_casting_spell_towards_ground",
	# montante (2026-12-07)
	"gs_luta": "mx_great_sword_idle", "gs_baixo": "mx_great_sword_low_slash", "gs_agachado": "mx_great_sword_crouching_slash",
	"gs_cabo": "mx_great_sword_hilt_melee", "gs_chute": "mx_great_sword_side_kick", "gs_carga": "mx_great_sword_powering_up",
	"gs_magia": "mx_spell_casting_with_a_two_handed_sword",
	"arremesso": "mx_conjuring_magic_and_throwing", "invocar": "mx_casting_a_ressurection_or_summon_spell",
}
const LOOP := ["idle", "walk", "trot", "run", "luta", "gs_luta"]

func _init() -> void:
	var h := VrmCarregar.carregar("res://yukmei.vrm")
	root.add_child(h)
	var humano: Dictionary = h.get_meta("humano", {})
	var mapa := {}
	for k in MIXAMO_VRM:
		if humano.has(MIXAMO_VRM[k]):
			mapa[k] = humano[MIXAMO_VRM[k]]
	var dst := VrmCarregar._esqueleto(h)
	var caminho := String(h.get_path_to(dst))
	var lib := AnimationLibrary.new()
	var rt = null
	for chave in ANIMS:
		var arq: String = "res://anims_src/%s.fbx" % ANIMS[chave]
		var cena: Node = (load(arq) as PackedScene).instantiate()
		var sk: Skeleton3D = cena.find_children("*", "Skeleton3D", true, false)[0]
		var ap: AnimationPlayer = cena.find_children("*", "AnimationPlayer", true, false)[0]
		if rt == null:
			rt = Retarget.new(sk, dst, mapa)
		else:
			rt.src = sk
		var a: Animation = rt.converter(ap.get_animation(ap.get_animation_list()[0]), caminho, chave != "roll")
		a.loop_mode = Animation.LOOP_LINEAR if chave in LOOP else Animation.LOOP_NONE
		lib.add_animation(chave, a)
		print(chave, " ", a.length)
		cena.free()
	DirAccess.make_dir_recursive_absolute("res://anims")
	print(ResourceSaver.save(lib, "res://anims/yukmei.res", ResourceSaver.FLAG_COMPRESS))
	quit()
