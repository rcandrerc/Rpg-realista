shader_type spatial;
render_mode specular_schlick_ggx, diffuse_toon;
// Água parada do chafariz da Praça (André 2026-12-21): o espelho d'água das taças e da bacia, com marolinha mexendo
// e brilho do céu (UV de cima: 0,5 = meio do chafariz, 1/6 de UV por metro). Só UV, sem varying (PowerVR).
uniform vec3 fundo : source_color = vec3(0.05, 0.17, 0.2);
uniform vec3 raso : source_color = vec3(0.2, 0.4, 0.44);
uniform vec3 brilho : source_color = vec3(0.8, 0.9, 0.92);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void fragment() {
	vec2 p = UV * 60.0;
	float a = ruido(p + vec2(TIME * 0.5, TIME * 0.3));
	float b = ruido(p * 1.9 - vec2(TIME * 0.4, -TIME * 0.6) + 7.0);
	float onda = a * 0.6 + b * 0.4;
	float d = length(UV - 0.5) * 6.0; // metros até o meio: anéis saindo de onde a água cai
	float anel = sin(d * 9.0 - TIME * 3.0) * 0.5 + 0.5;
	ALBEDO = mix(fundo, raso, clamp(onda * 0.9 + anel * 0.25 - 0.2, 0.0, 1.0));
	ALBEDO = mix(ALBEDO, brilho, smoothstep(0.68, 0.85, onda) * 0.7);
	ROUGHNESS = 0.12;
	METALLIC = 0.0;
	SPECULAR = 0.6;
}
