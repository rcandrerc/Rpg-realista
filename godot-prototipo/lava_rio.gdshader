// Rio de lava no chão da Forja Afundada (André 2026-12-14: "umas lavas correndo dentro da dungeon"). Só desenho: escorre
// ao longo da faixa (UV.x = metros andados, UV.y = 0..1 de um lado ao outro), borda de crosta escura, miolo claro.
// Um varying só (UV), por causa da GPU PowerVR (G54).
shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;

uniform float vel = 0.35;

float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(h(i), h(i + vec2(1.0, 0.0)), u.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), u.x), u.y);
}

void fragment() {
	vec2 p = vec2(UV.x - TIME * vel, UV.y * 1.3);
	float n = ruido(p * 1.6) * 0.6 + ruido(p * 4.3 + 7.0) * 0.4;
	float meio = 1.0 - abs(UV.y - 0.5) * 2.0; // 1 no meio, 0 na borda
	float quente = smoothstep(0.05, 0.6, meio) * (0.55 + 0.6 * n);
	float crosta = smoothstep(0.55, 0.75, ruido(p * 2.2 + 3.0)) * (1.0 - meio * 0.6);
	vec3 cor = mix(vec3(0.55, 0.08, 0.02), vec3(1.0, 0.62, 0.12), quente);
	cor = mix(cor, vec3(1.0, 0.92, 0.55), smoothstep(0.8, 1.05, quente));
	cor = mix(cor, vec3(0.08, 0.04, 0.03), crosta * 0.85);
	ALBEDO = cor * (1.0 + 0.6 * quente);
	ALPHA = smoothstep(0.0, 0.18, meio);
}
