extends RefCounted
# Triplanar com 1 varying só (PowerVR, Moto G54, ronda de 2026-12-05). O StandardMaterial3D com uv1_triplanar declara 2
# varyings (uv1_triplanar_pos e uv1_power_normal) e o Godot mobile já usa 15 dos 16 lugares que a PowerVR tem: lá o
# shader não compila ("Too many varyings", registro do G54) e a malha some (pedra e madeira das construções, paletes,
# madeira e lona das carroças e dos barcos, cais e pontes, o tablado do criador de personagem).
# de() devolve, só nessa placa, um ShaderMaterial com o mesmo código que o Godot 4.7 monta para o StandardMaterial3D
# (os mesmos uniforms, as mesmas contas, o mesmo render_mode), com uma diferença: os pesos das 3 projeções vão na COLOR
# (esses materiais não usam a cor do vértice) e só a posição fica no varying. Nas outras placas devolve o próprio
# StandardMaterial3D: nada muda. Conferido pixel a pixel contra o StandardMaterial3D no Godot 4.7.1 (renderizador mobile):
# projeção no mundo e na malha, com e sem normal map, toon e padrão, cull desligado.
# Uso: monte o StandardMaterial3D como sempre (duplicate, cor, etc.) e passe por de() só na hora de pôr na malha.

static var forcar := false # testes: usa o ShaderMaterial em qualquer placa
static var _placa := -1 # 1 = PowerVR (precisa), 0 = não
static var _shaders := {} # opções do render_mode e do código -> Shader

static func precisa() -> bool:
	if forcar:
		return true
	if _placa < 0:
		var p := (RenderingServer.get_video_adapter_vendor() + " " + RenderingServer.get_video_adapter_name()).to_lower()
		_placa = 1 if ("powervr" in p or "imgtec" in p or "imagination" in p) else 0
	return _placa == 1

# o material para pôr na malha: o próprio std ou, na PowerVR, o ShaderMaterial igual a ele (um novo a cada chamada:
# quem chama guarda, como já guardava o StandardMaterial3D)
static func de(std: BaseMaterial3D) -> Material:
	if std == null or not std.uv1_triplanar or not precisa():
		return std
	if not _cabe(std):
		push_warning("triplanar.gd: material com recurso que o shader de 1 varying não tem (%s): fica o StandardMaterial3D" % std.resource_name)
		return std
	var sm := ShaderMaterial.new()
	sm.shader = _shader(std)
	sm.resource_name = std.resource_name
	sm.render_priority = std.render_priority
	sm.next_pass = std.next_pass
	sm.set_shader_parameter("albedo", std.albedo_color)
	sm.set_shader_parameter("texture_albedo", std.albedo_texture)
	sm.set_shader_parameter("roughness", std.roughness)
	sm.set_shader_parameter("metallic", std.metallic)
	sm.set_shader_parameter("specular", std.metallic_specular)
	sm.set_shader_parameter("uv1_scale", std.uv1_scale)
	sm.set_shader_parameter("uv1_offset", std.uv1_offset)
	sm.set_shader_parameter("uv1_blend_sharpness", std.uv1_triplanar_sharpness)
	if std.normal_enabled:
		sm.set_shader_parameter("texture_normal", std.normal_texture)
		sm.set_shader_parameter("normal_scale", std.normal_scale)
	return sm

# só o que esses materiais usam: albedo (cor e textura), normal map, rugosidade, metálico, specular, escala e deslocamento
# da projeção, toon/padrão e o cull. Qualquer outro recurso ligado: fica o StandardMaterial3D (não é para cair aqui).
static func _cabe(m: BaseMaterial3D) -> bool:
	return m.transparency == BaseMaterial3D.TRANSPARENCY_DISABLED and m.shading_mode == BaseMaterial3D.SHADING_MODE_PER_PIXEL \
		and m.blend_mode == BaseMaterial3D.BLEND_MODE_MIX and m.depth_draw_mode == BaseMaterial3D.DEPTH_DRAW_OPAQUE_ONLY \
		and not m.vertex_color_use_as_albedo and not m.emission_enabled and not m.rim_enabled and not m.clearcoat_enabled \
		and not m.anisotropy_enabled and not m.ao_enabled and not m.heightmap_enabled and not m.subsurf_scatter_enabled \
		and not m.subsurf_scatter_transmittance_enabled and not m.backlight_enabled and not m.refraction_enabled \
		and not m.detail_enabled and not m.uv2_triplanar and not m.grow and not m.use_point_size and not m.fixed_size \
		and not m.disable_receive_shadows and not m.no_depth_test and not m.disable_ambient_light and not m.disable_fog \
		and not m.shadow_to_opacity and not m.proximity_fade_enabled and not m.albedo_texture_msdf \
		and m.billboard_mode == BaseMaterial3D.BILLBOARD_DISABLED and m.distance_fade_mode == BaseMaterial3D.DISTANCE_FADE_DISABLED \
		and m.metallic_texture == null and m.roughness_texture == null \
		and m.texture_filter == BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS and m.texture_repeat

static func _shader(m: BaseMaterial3D) -> Shader:
	var cull := "cull_back"
	match m.cull_mode:
		BaseMaterial3D.CULL_FRONT: cull = "cull_front"
		BaseMaterial3D.CULL_DISABLED: cull = "cull_disabled"
	var dif := "diffuse_burley"
	match m.diffuse_mode:
		BaseMaterial3D.DIFFUSE_LAMBERT: dif = "diffuse_lambert"
		BaseMaterial3D.DIFFUSE_LAMBERT_WRAP: dif = "diffuse_lambert_wrap"
		BaseMaterial3D.DIFFUSE_TOON: dif = "diffuse_toon"
	var spec := "specular_schlick_ggx"
	match m.specular_mode:
		BaseMaterial3D.SPECULAR_TOON: spec = "specular_toon"
		BaseMaterial3D.SPECULAR_DISABLED: spec = "specular_disabled"
	var mundo: bool = m.uv1_world_triplanar
	var normal: bool = m.normal_enabled
	var k := "%s %s %s %s %s" % [cull, dif, spec, mundo, normal]
	if _shaders.has(k):
		return _shaders[k]
	var c := "shader_type spatial;\nrender_mode blend_mix, depth_draw_opaque, %s, %s, %s;\n" % [cull, dif, spec]
	c += """
uniform vec4 albedo : source_color;
uniform sampler2D texture_albedo : source_color, filter_linear_mipmap, repeat_enable;
uniform float roughness : hint_range(0.0, 1.0);
uniform float specular : hint_range(0.0, 1.0, 0.01);
uniform float metallic : hint_range(0.0, 1.0, 0.01);
"""
	if normal:
		c += """uniform sampler2D texture_normal : hint_roughness_normal, filter_linear_mipmap, repeat_enable;
uniform float normal_scale : hint_range(-16.0, 16.0);
"""
	c += """uniform vec3 uv1_scale;
uniform vec3 uv1_offset;
uniform float uv1_blend_sharpness : hint_range(0.0, 150.0, 0.001);
varying vec3 uv1_triplanar_pos;

void vertex() {
"""
	c += "	vec3 normal = MODEL_NORMAL_MATRIX * NORMAL;\n" if mundo else "	vec3 normal = NORMAL;\n"
	c += """	TANGENT = vec3(0.0, 0.0, -1.0) * abs(normal.x);
	TANGENT += vec3(1.0, 0.0, 0.0) * abs(normal.y);
	TANGENT += vec3(1.0, 0.0, 0.0) * abs(normal.z);
"""
	if mundo:
		c += "	TANGENT = inverse(MODEL_NORMAL_MATRIX) * normalize(TANGENT);\n"
	c += """	TANGENT = normalize(TANGENT);
	BINORMAL = vec3(0.0, 1.0, 0.0) * abs(normal.x);
	BINORMAL += vec3(0.0, 0.0, -1.0) * abs(normal.y);
	BINORMAL += vec3(0.0, 1.0, 0.0) * abs(normal.z);
"""
	if mundo:
		c += "	BINORMAL = inverse(MODEL_NORMAL_MATRIX) * normalize(BINORMAL);\n"
	c += "	BINORMAL = normalize(BINORMAL);\n"
	if mundo:
		c += """	vec3 uv1_power_normal = pow(abs(normal), vec3(uv1_blend_sharpness));
	uv1_triplanar_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz * uv1_scale + uv1_offset;
"""
	else:
		c += """	vec3 uv1_power_normal = pow(abs(NORMAL), vec3(uv1_blend_sharpness));
	uv1_triplanar_pos = VERTEX * uv1_scale + uv1_offset;
"""
	c += """	uv1_power_normal /= dot(uv1_power_normal, vec3(1.0));
	uv1_triplanar_pos *= vec3(1.0, -1.0, 1.0);
	COLOR = vec4(uv1_power_normal, 1.0); // os pesos vão na cor do vértice (o 2º varying que não cabe na PowerVR)
}

vec4 triplanar_texture(sampler2D p_sampler, vec3 p_weights, vec3 p_triplanar_pos) {
	vec4 samp = vec4(0.0);
	samp += texture(p_sampler, p_triplanar_pos.xy) * p_weights.z;
	samp += texture(p_sampler, p_triplanar_pos.xz) * p_weights.y;
	samp += texture(p_sampler, p_triplanar_pos.zy * vec2(-1.0, 1.0)) * p_weights.x;
	return samp;
}

void fragment() {
	vec3 uv1_power_normal = COLOR.rgb;
	vec4 albedo_tex = triplanar_texture(texture_albedo, uv1_power_normal, uv1_triplanar_pos);
	ALBEDO = albedo.rgb * albedo_tex.rgb;
	METALLIC = metallic; // sem textura de metálico e de rugosidade (a branca do Godot vale 1)
	SPECULAR = specular;
	ROUGHNESS = roughness;
"""
	if normal:
		c += """	NORMAL_MAP = triplanar_texture(texture_normal, uv1_power_normal, uv1_triplanar_pos).rgb;
	NORMAL_MAP_DEPTH = normal_scale;
"""
	c += "}\n"
	var sh := Shader.new()
	sh.code = c
	_shaders[k] = sh
	return sh
