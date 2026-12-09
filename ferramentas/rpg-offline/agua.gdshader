shader_type spatial;
// Água (rios e lagos) e lava (Terras Vulcânicas): ondinhas de ruído, borda clara e reflexo do céu pelo fresnel.
render_mode cull_disabled, depth_draw_always, specular_schlick_ggx;

uniform vec4 cor : source_color = vec4(0.18, 0.42, 0.55, 1.0);
uniform sampler2D t_ruido : filter_linear_mipmap, repeat_enable;
uniform float lava = 0.0;
// fundo (profundidade/4 m) na grade de alturas do mapa: espuma na margem e cor pela profundidade
uniform sampler2D t_fundo : filter_linear, repeat_disable;
uniform float meio = 200.0;
uniform float passo_g = 2.5;
uniform float res_g = 161.0;
uniform float chuva = 0.0; // 0..1: pingos abrindo rodinhas na água

// rodinhas de pingo: uma por célula, cada uma no seu tempo
float pingos(vec2 p, float t) {
	vec2 g = p * 1.1;
	vec2 id = floor(g);
	vec2 f = fract(g) - 0.5;
	float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
	vec2 off = vec2(fract(r * 7.13), fract(r * 13.7)) - 0.5;
	float d = length(f - off * 0.5);
	float ph = fract(t * 0.9 + r);
	// só uma parte das células pinga a cada volta (não vira um padrão de bolinhas)
	float liga = step(0.45, fract(sin(dot(id + floor(t * 0.9 + r), vec2(39.3, 11.7))) * 24634.63));
	return smoothstep(0.035, 0.0, abs(d - ph * 0.42)) * (1.0 - ph) * liga;
}

void fragment() {
	vec3 w = (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
	vec2 uv = w.xz * 0.05;
	float a = texture(t_ruido, uv + vec2(TIME * 0.012, TIME * 0.007)).r;
	float b = texture(t_ruido, uv * 1.7 - vec2(TIME * 0.01, -TIME * 0.015)).r;
	float o = (a + b) * 0.5;
	float fres = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	if (lava > 0.5) {
		// na beira a lava esfria e vira crosta escura
		vec2 ufl = ((w.xz + meio) / passo_g + 0.5) / res_g;
		float dl = texture(t_fundo, ufl).r * 4.0;
		vec3 quente = mix(vec3(0.9, 0.18, 0.02), vec3(1.0, 0.75, 0.2), smoothstep(0.45, 0.75, o));
		vec3 crosta = vec3(0.08, 0.04, 0.03);
		float c = max(smoothstep(0.38, 0.32, o), smoothstep(0.7, 0.15, dl + (o - 0.5) * 0.6));
		ALBEDO = mix(quente, crosta, c);
		EMISSION = quente * (1.0 - c) * 2.2;
		ROUGHNESS = 0.8;
		ALPHA = 1.0;
	} else {
		vec2 uf = ((w.xz + meio) / passo_g + 0.5) / res_g;
		float d = texture(t_fundo, uf).r * 4.0;
		// raso: mais claro e esverdeado; fundo: mais escuro
		vec3 base = mix(cor.rgb * vec3(1.0, 1.12, 1.05), cor.rgb * 0.55, smoothstep(0.2, 2.5, d));
		ALBEDO = mix(base * (0.8 + o * 0.4), vec3(0.75, 0.85, 0.95), fres * 0.6);
		// espuma mexendo na beirada
		float esp = smoothstep(0.45, 0.05, d + (o - 0.5) * 0.5) * (0.6 + 0.4 * sin(TIME * 1.7 + o * 12.0));
		ALBEDO = mix(ALBEDO, vec3(0.95, 0.97, 1.0), clamp(esp, 0.0, 1.0) * 0.85);
		ROUGHNESS = mix(0.08, 0.6, clamp(esp, 0.0, 1.0));
		METALLIC = 0.1;
		ALPHA = mix(mix(0.6, 0.8, smoothstep(0.0, 1.5, d)), 0.95, fres);
		ALPHA = max(ALPHA, clamp(esp, 0.0, 1.0) * 0.9);
		if (chuva > 0.01) {
			float rp = max(pingos(w.xz, TIME), pingos(w.xz + vec2(0.37, 0.71), TIME + 0.5));
			ALBEDO += vec3(0.22) * rp * chuva;
			ROUGHNESS = mix(ROUGHNESS, 0.35, chuva * 0.5);
		}
		NORMAL_MAP = normalize(vec3(a - 0.5, b - 0.5, 1.6)) * 0.5 + 0.5;
	}
}
