shader_type spatial;
render_mode diffuse_burley, cull_disabled, blend_mix, depth_draw_always, specular_disabled;
// Grama pintada a pincel na cidade (aba Ruas, André 2026-12-19: "coloca a grama também... só pincel"): a mesma grama do
// terreno (terreno_mundo.gdshader: forrest_ground_01 em projeção de cima, mesma escala e tom) por cima da terra batida e
// das ruas, com a borda em degradê. UV2.x = metros da borda do pincel + folga (base_cla.gd _malha_chao).
uniform sampler2D grama_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform vec3 tom_grama : source_color = vec3(0.66, 0.86, 0.46); // a grama do chão em volta (o terreno soma luz e sombra pintada)
uniform float faixa = 1.0; // largura (m) do degradê da borda
// PowerVR: 1 varying só (calcada_musgo.gdshader)
varying vec3 mundo;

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
}
void fragment() {
	vec2 w = vec2(mundo.x, -mundo.z);
	vec3 g = texture(grama_tex, w * (70.0 / 320.0)).rgb * tom_grama;
	float n = ruido(mundo.xz * 0.9) * 0.6 + ruido(mundo.xz * 3.1 + 2.7) * 0.4;
	float a = smoothstep(0.0, faixa, UV2.x + (n - 0.5) * 0.7);
	if (a < 0.02) discard;
	ALBEDO = g;
	ALPHA = a;
	ROUGHNESS = 1.0;
}
