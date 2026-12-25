shader_type spatial;
render_mode diffuse_toon, specular_disabled, cull_disabled, blend_mix, depth_draw_opaque;
// Chão pisado da vila inicial (vilas_mundo.gd _pisado; André 2026-12-24: "em volta da cinta onde tem as casas, a textura
// da grama não ser tão verde... quase terra mesmo... terra misturada com grama"). Terra batida em manchas com grama gasta
// (seca, mais parda) entre elas; mais terra perto do meio, e na beirada some aos poucos (borda torta) na grama de fora.
// UV2.x = 0 no meio da praça, 1 na beirada do disco. Um varying só (PowerVR, ver calcada_musgo.gdshader).
uniform sampler2D terra_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform vec3 grama_gasta : source_color = vec3(0.47, 0.47, 0.25);
varying vec3 mundo;

// FPS (André 2026-12-24: "a minha performance na minha cidade é melhor do que na vila"): o sorteio de cada canto do
// ruído era fract(sin(...) * 43758.5), 4 senos por ruído e 7 a 12 ruídos por ponto, em camadas transparentes por cima
// do chão (o chão pisado tem 27 m de raio: quase a tela toda na vila). Agora o sorteio sai só de multiplicações (o
// hash de Inigo Quilez): o mesmo jeito de ruído (média, espalhamento e manchas iguais), só as manchas em outro lugar.
// No PC (llvmpipe) o custo a mais deste shader sobre um material simples caiu ~90%
float sorteio(vec2 p) {
	p = 50.0 * fract(p * 0.3183099 + vec2(0.71, 0.113));
	return fract(p.x * p.y * (p.x + p.y));
}
float ruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	float a = sorteio(i);
	float b = sorteio(i + vec2(1, 0));
	float c = sorteio(i + vec2(0, 1));
	float d = sorteio(i + vec2(1, 1));
	return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
void vertex() {
	mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	vec2 w = mundo.xz;
	float r = UV2.x;
	float n = ruido(w * 0.18) * 0.55 + ruido(w * 0.7 + 3.1) * 0.3 + ruido(w * 2.4 + 7.7) * 0.15;
	// borda: some entre 70% e 100% do raio, torta
	float a = 1.0 - smoothstep(0.62, 1.0, r + (n - 0.5) * 0.35);
	if (a < 0.02) discard;
	vec3 terra = texture(terra_tex, w / 3.2).rgb * mix(0.78, 0.95, ruido(w * 0.8 + 9.1));
	terra = mix(terra, vec3(dot(terra, vec3(0.3, 0.59, 0.11))), 0.35) * vec3(1.0, 0.96, 0.9) * 1.08;
	vec3 gasta = grama_gasta * mix(0.8, 1.12, ruido(w * 3.3 + 1.7)) * mix(0.9, 1.05, ruido(w * 11.0));
	// quanto é terra: manchas grandes, mais terra perto do meio
	float t = smoothstep(0.42, 0.62, n + (0.5 - r) * 0.35);
	vec3 cor = mix(gasta, terra, t);
	// tufos de grama que sobram na terra (deixam a grama de baixo aparecer um pouco)
	float tufo = smoothstep(0.62, 0.8, ruido(w * 1.9 + 5.5) * 0.6 + ruido(w * 6.5 + 2.2) * 0.4);
	ALBEDO = cor;
	ALPHA = a * (1.0 - tufo * 0.45) * mix(0.82, 1.0, t);
	ROUGHNESS = 1.0;
}
