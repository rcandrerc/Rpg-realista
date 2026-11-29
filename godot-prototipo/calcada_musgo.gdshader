shader_type spatial;
render_mode diffuse_toon, specular_disabled, cull_disabled;
// Calçamento das cidades (Aurora e Rio Claro; André 2026-11-28: "chão liso de branco não combinou com a grama... queria
// chão de pedra com musgo e estradinhas de terra"). Pedra velha (cobblestone_floor_01, a mesma da praça da Clareira) com
// musgo nas frestas e em manchas, e a beirada vira terra (stony_dirt_path) com a borda torta entrando na grama, como as
// trilhas da primeira vila. As trilhas até as portas usam o mesmo shader só com a terra (so_terra = 1).
// UV2.x = distância (m) até a beirada da faixa (vilas_mundo.gd _calcada / _trilhas).
uniform sampler2D pedra_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D terra_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform float so_terra = 0.0;
uniform float faixa_terra = 0.8; // largura (m) da terra na beirada do calçamento
uniform float torto = 1.2; // quanto a borda entra e sai (m)
varying vec3 mundo;
varying float beira;

float ruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5);
	float b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5);
	float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5);
	float d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5);
	return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
void vertex() {
	mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	beira = UV2.x;
}
void fragment() {
	vec2 w = mundo.xz;
	float n = ruido(w * 0.55) * 0.55 + ruido(w * 1.9 + 4.7) * 0.3 + ruido(w * 6.0) * 0.15;
	float d = beira + (n - 0.5) * 2.0 * torto;
	if (d < 0.0) discard; // a borda torta: a grama do terreno aparece por baixo
	vec3 terra = texture(terra_tex, w / 3.2).rgb * mix(0.7, 0.88, ruido(w * 0.8 + 9.1));
	terra = mix(terra, vec3(dot(terra, vec3(0.3, 0.59, 0.11))), 0.35) * vec3(1.0, 0.96, 0.9); // terra batida, menos laranja
	vec3 cor;
	if (so_terra > 0.5) {
		cor = terra;
	} else {
		vec3 pedra = texture(pedra_tex, w / 2.4).rgb;
		float lum = dot(pedra, vec3(0.3, 0.59, 0.11));
		pedra *= mix(vec3(0.72, 0.70, 0.64), vec3(0.9, 0.87, 0.8), ruido(w * 0.9 + 2.3)); // pedra gasta, cada uma num tom
		// musgo: nas frestas (onde a foto é escura) e em manchas maiores nos cantos úmidos
		float fresta = 1.0 - smoothstep(0.12, 0.36, lum);
		float mancha = smoothstep(0.45, 0.78, ruido(w * 0.32 + 3.1) * 0.7 + ruido(w * 1.6 + 1.3) * 0.3);
		vec3 musgo = mix(vec3(0.17, 0.24, 0.08), vec3(0.34, 0.42, 0.15), ruido(w * 4.0 + 7.7));
		cor = mix(pedra, musgo, clamp(fresta * 0.85 + mancha * 0.7, 0.0, 0.9));
		// a beirada: pedras soltas na terra
		float t = 1.0 - smoothstep(faixa_terra * 0.35, faixa_terra * 1.25, d);
		t = clamp(t + (ruido(w * 2.6 + 5.5) - 0.5) * 1.2 * t, 0.0, 1.0); // pedras soltas no meio da terra
		cor = mix(cor, terra, t);
	}
	ALBEDO = cor;
	ROUGHNESS = 1.0;
}
