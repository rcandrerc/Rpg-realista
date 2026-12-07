shader_type spatial;
// Água (rios e lagos) e lava (Terras Vulcânicas): ondinhas de ruído, borda clara e reflexo do céu pelo fresnel.
render_mode cull_disabled, depth_draw_always, specular_schlick_ggx;

uniform vec4 cor : source_color = vec4(0.18, 0.42, 0.55, 1.0);
uniform sampler2D t_ruido : filter_linear_mipmap, repeat_enable;
uniform float lava = 0.0;

void fragment() {
	vec3 w = (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
	vec2 uv = w.xz * 0.05;
	float a = texture(t_ruido, uv + vec2(TIME * 0.012, TIME * 0.007)).r;
	float b = texture(t_ruido, uv * 1.7 - vec2(TIME * 0.01, -TIME * 0.015)).r;
	float o = (a + b) * 0.5;
	float fres = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	if (lava > 0.5) {
		vec3 quente = mix(vec3(0.9, 0.18, 0.02), vec3(1.0, 0.75, 0.2), smoothstep(0.45, 0.75, o));
		vec3 crosta = vec3(0.08, 0.04, 0.03);
		float c = smoothstep(0.38, 0.32, o);
		ALBEDO = mix(quente, crosta, c);
		EMISSION = quente * (1.0 - c) * 2.2;
		ROUGHNESS = 0.8;
		ALPHA = 1.0;
	} else {
		ALBEDO = mix(cor.rgb * (0.8 + o * 0.4), vec3(0.75, 0.85, 0.95), fres * 0.6);
		ROUGHNESS = 0.08;
		METALLIC = 0.1;
		ALPHA = mix(0.72, 0.95, fres);
		NORMAL_MAP = normalize(vec3(a - 0.5, b - 0.5, 1.6)) * 0.5 + 0.5;
	}
}
