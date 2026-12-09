shader_type spatial;
// Chão dos mundos: grama (ruído + textura de chão da floresta), pedra nos barrancos, trilha de pedrinhas nas estradas,
// areia/lama na beira da água e neve por cima (Picos de Geada). Máscaras na cor do vértice:
// R = estrada, G = beira d'água, B = variação grande, A = praça/calçada.
render_mode cull_back, diffuse_burley, specular_schlick_ggx;

uniform sampler2D t_chao : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D t_chao_n : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D t_pedra : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D t_trilha : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D t_trilha_n : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D t_calcada : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D t_ruido : filter_linear_mipmap, repeat_enable;
uniform vec4 c_grama : source_color = vec4(0.42, 0.62, 0.26, 1.0);
uniform vec4 c_terra : source_color = vec4(0.55, 0.42, 0.28, 1.0);
uniform vec4 c_pedra : source_color = vec4(0.55, 0.55, 0.52, 1.0);
uniform float neve = 0.0;
uniform float brilho_lava = 0.0;
uniform float molhado = 0.0; // chuva: chão mais escuro e brilhante
uniform float nuvens = 0.0; // sombra das nuvens passando (só de dia)

varying vec3 wpos;
varying vec3 wnorm;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnorm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

float h21(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 tinta(vec3 t, vec3 c, float forca) {
	float l = dot(t, vec3(0.299, 0.587, 0.114));
	return mix(t, vec3(l) * c * 1.7, forca);
}

void fragment() {
	vec2 uv = wpos.xz * 0.22;
	float var_g = texture(t_ruido, wpos.xz * 0.012).r;
	float var_p = texture(t_ruido, wpos.xz * 0.06 + vec2(0.3, 0.7)).r;
	// grama: textura do chão pintada na cor do mundo, manchas grandes claras/escuras
	vec3 chao = texture(t_chao, uv).rgb;
	vec3 grama = tinta(chao, c_grama.rgb, 0.85);
	grama *= mix(0.78, 1.18, var_g) * mix(0.92, 1.06, var_p);
	grama = mix(grama, tinta(chao, c_terra.rgb, 0.7), smoothstep(0.62, 0.8, var_g) * 0.55);
	// barrancos de pedra
	float incl = 1.0 - clamp(wnorm.y, 0.0, 1.0);
	float w_pedra = smoothstep(0.2, 0.38, incl + (var_p - 0.5) * 0.12);
	// pedra em três planos: no barranco a textura não estica
	vec3 bw = pow(abs(wnorm), vec3(4.0));
	bw /= (bw.x + bw.y + bw.z);
	vec3 tp = texture(t_pedra, wpos.zy * 0.13).rgb * bw.x + texture(t_pedra, uv * 0.6).rgb * bw.y + texture(t_pedra, wpos.xy * 0.13).rgb * bw.z;
	vec3 pedra = tinta(tp, c_pedra.rgb, 0.75) * mix(0.85, 1.1, var_g);
	// estrada
	float w_trilha = smoothstep(0.25, 0.75, COLOR.r + (var_p - 0.5) * 0.25);
	vec3 trilha = tinta(texture(t_trilha, uv * 0.9).rgb, c_terra.rgb, 0.35);
	// calçada (vila e acampamentos)
	float w_calc = COLOR.a < 0.99 ? smoothstep(0.2, 0.6, 1.0 - COLOR.a) : 0.0;
	vec3 calc = texture(t_calcada, wpos.xz * 0.35).rgb;
	// beira d'água
	float w_beira = smoothstep(0.1, 0.8, COLOR.g);
	vec3 beira = tinta(chao, c_terra.rgb * 0.75, 0.8);
	vec3 cor = grama;
	cor = mix(cor, beira, w_beira);
	cor = mix(cor, pedra, w_pedra);
	cor = mix(cor, trilha, w_trilha * (1.0 - w_pedra * 0.7));
	cor = mix(cor, calc, w_calc);
	// neve nas partes planas
	float w_neve = neve * smoothstep(0.35, 0.15, incl) * (1.0 - w_trilha * 0.6) * (1.0 - w_calc);
	// neve com relevo: a textura do chão vira montinhos e sulcos, manchas grandes azuladas (sombra de vento)
	float lum = dot(chao, vec3(0.299, 0.587, 0.114));
	float det = clamp((lum - 0.22) * 2.2 + 0.5, 0.0, 1.0);
	vec3 c_neve = mix(vec3(0.5, 0.57, 0.72), vec3(0.8, 0.83, 0.88), det * 0.7 + var_p * 0.3);
	c_neve *= mix(0.82, 1.0, smoothstep(0.3, 0.7, var_g));
	cor = mix(cor, c_neve, w_neve);
	// sombra de nuvem: manchas enormes e macias que andam com o vento
	float nv = texture(t_ruido, wpos.xz * 0.009 + TIME * vec2(0.011, 0.007)).r;
	nv = smoothstep(0.5, 0.66, nv) * nuvens;
	// poças na chuva: nas partes planas, manchas escuras que espelham o céu, com anéis dos pingos
	float poca = 0.0;
	if (molhado > 0.01) {
		float rp = texture(t_ruido, wpos.xz * 0.045 + vec2(0.61, 0.13)).r;
		poca = smoothstep(0.61, 0.65, rp + var_p * 0.06) * smoothstep(0.08, 0.02, incl) * (1.0 - w_neve) * (1.0 - w_calc * 0.6) * molhado;
	}
	ALBEDO = cor * mix(1.0, 0.68, molhado * (1.0 - w_neve)) * (1.0 - nv * 0.32) * mix(1.0, 0.42, poca);
	vec3 n1 = texture(t_chao_n, uv).rgb;
	vec3 n2 = texture(t_trilha_n, uv * 0.9).rgb;
	vec3 nm = mix(n1, n2, w_trilha);
	if (poca > 0.01) {
		vec2 gq = wpos.xz * 1.6;
		vec2 cel = floor(gq);
		vec2 fq = fract(gq) - 0.5 - (vec2(h21(cel + 1.3), h21(cel + 2.7)) - 0.5) * 0.5;
		float ph = fract(TIME * 0.8 + h21(cel));
		float d = length(fq);
		float anel = exp(-pow((d - ph * 0.45) * 28.0, 2.0)) * (1.0 - ph);
		vec2 dn = d > 0.001 ? fq / d : vec2(0.0);
		vec3 n_agua = vec3(0.5 + dn.x * anel * 0.45, 0.5 + dn.y * anel * 0.45, 1.0);
		nm = mix(nm, n_agua, poca);
	}
	NORMAL_MAP = nm;
	NORMAL_MAP_DEPTH = mix(0.8, 0.9, w_neve);
	ROUGHNESS = mix(mix(0.92, mix(0.45, 0.75, det), w_neve) * mix(1.0, 0.4, molhado), 0.03, poca);
	SPECULAR = mix(0.5, 0.9, poca);
	EMISSION = vec3(1.0, 0.3, 0.05) * brilho_lava * w_beira * (0.6 + 0.4 * sin(TIME * 1.5 + wpos.x * 0.2));
}
