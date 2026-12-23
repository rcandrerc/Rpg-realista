shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_disabled, shadows_disabled, specular_disabled;
// Água do chafariz da Praça (André 2026-12-21). modo 0 = queda (fios que descem; UV.x em volta, UV.y de cima para baixo);
// modo 1 = espuma onde a água bate (UV.y de dentro para fora do anel). Só UV, sem varying (PowerVR).
uniform int modo = 0;
uniform vec3 cor_agua : source_color = vec3(0.62, 0.84, 0.92);
uniform vec3 cor_espuma : source_color = vec3(0.96, 0.99, 1.0);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void fragment() {
	if (modo == 0) {
		vec2 p = vec2(UV.x * 30.0, UV.y * 4.0 - TIME * 2.6);
		float fio = ruido(p * vec2(1.0, 0.4)) * 0.65 + ruido(p * vec2(2.6, 0.9) + 5.0) * 0.35;
		float baixo = smoothstep(0.75, 1.0, UV.y);
		float cima = smoothstep(0.0, 0.12, UV.y);
		float veio = smoothstep(0.42, 0.78, fio);
		ALBEDO = mix(cor_agua, cor_espuma, clamp(veio + baixo * 0.6, 0.0, 1.0));
		ALPHA = clamp((0.08 + veio * 0.75 + baixo * 0.3) * (0.5 + 0.5 * cima), 0.0, 0.9);
	} else {
		vec2 p = vec2(UV.x * 26.0, UV.y * 4.0 - TIME * 1.2);
		float m = ruido(p) * 0.6 + ruido(p * 2.3 + vec2(TIME * 0.7, 3.0)) * 0.4;
		float faixa = smoothstep(0.0, 0.25, UV.y) * smoothstep(1.0, 0.45, UV.y);
		ALBEDO = cor_espuma;
		ALPHA = clamp(smoothstep(0.35, 0.75, m) * faixa * 0.85, 0.0, 1.0);
	}
}
