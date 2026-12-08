shader_type spatial;
render_mode cull_disabled, depth_draw_opaque, specular_schlick_ggx;
// Água do rio (FASE 3, Parte 4b): corre ao longo do leito (UV.y = metros rio abaixo / 4), com espuma nas beiras e onde
// desce mais rápido (rapidez = quanto o nível cai, vem na cor do vértice).
// 2026-12-08 (André: "a água do mar tá excelente", o rio "esquisito": uma fita azul-escura lisa): a mesma água do mar
// (agua.gdshader): o mesmo azul, as mesmas ondinhas do mapa agua_ondas.png (aqui andando rio abaixo), o céu refletido de
// longe e o brilho do sol; rio é raso, então o meio não fecha no azul-escuro do fundo do mar e o leito aparece nas beiras.
// Sem NORMAL_MAP e sem varying a mais (PowerVR, 1 varying): a onda entra direto no NORMAL.
uniform vec3 cor_raso : source_color = vec3(0.16, 0.47, 0.6); // o azul do mar (agua.gdshader), um tico mais escuro: aqui a luz do sol soma (o mar não leva luz)
uniform vec3 cor_fundo : source_color = vec3(0.05, 0.24, 0.42);
uniform vec3 cor_espuma : source_color = vec3(0.93, 0.97, 0.98);
uniform vec3 cor_ceu : source_color = vec3(0.6, 0.78, 0.95);
uniform sampler2D ondas_tex : hint_normal, filter_linear_mipmap, repeat_enable;
uniform float velocidade = 0.55;
// qualidade gráfica Baixa (grafico.gd, André 2026-11-09): sem as ondinhas (2 leituras de textura a menos)
uniform bool simples = false;
varying float rapidez;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void vertex() {
	rapidez = COLOR.r;
}
void fragment() {
	vec3 mundo = (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float t = TIME * velocidade * (1.0 + rapidez * 2.0);
	float meio = 1.0 - abs(UV.x - 0.5) * 2.0; // 0 na beira, 1 no meio
	float dist = length(CAMERA_POSITION_WORLD - mundo);
	float perto = 1.0 - smoothstep(18.0, 160.0, dist);
	// ondinhas: as do mar, andando rio abaixo (UV.y) numa camada e de lado na outra
	vec2 inc = vec2(0.0);
	if (!simples) {
		vec2 n1 = texture(ondas_tex, vec2(UV.x * 0.9, UV.y * 0.45 - t * 0.35)).xy * 2.0 - 1.0;
		vec2 n2 = texture(ondas_tex, mundo.xz * 0.29 + vec2(-TIME * 0.016, TIME * 0.027)).xy * 2.0 - 1.0;
		inc = (n1 * 0.6 + n2 * 0.4) * mix(0.35, 0.9, perto) * (0.8 + rapidez * 0.6);
	}
	vec3 nw = normalize(vec3(inc.x, 1.0, inc.y));
	NORMAL = normalize((VIEW_MATRIX * vec4(nw, 0.0)).xyz);
	vec3 olho = normalize(mundo - CAMERA_POSITION_WORLD);
	float fr = 0.03 + 0.97 * pow(1.0 - clamp(dot(-olho, nw), 0.0, 1.0), 5.0);
	vec3 c = mix(cor_raso, cor_fundo, smoothstep(0.15, 0.9, meio) * 0.7);
	c = mix(c, cor_ceu, clamp(fr * 0.55, 0.0, 0.55));
	// espuma: na beira (fio picado) e em pedaços onde a água desce rápido
	float n = ruido(vec2(UV.x * 6.0, UV.y * 1.2 - t) * vec2(2.0, 0.6));
	float espuma = smoothstep(0.66, 0.92, n) * rapidez * 0.9 + (1.0 - smoothstep(0.0, 0.1, meio)) * 0.5 * smoothstep(0.35, 0.7, n);
	ALBEDO = mix(c, cor_espuma, clamp(espuma, 0.0, 1.0));
	ROUGHNESS = 0.06 + espuma * 0.5;
	SPECULAR = 0.6;
	// raso: o leito aparece nas beiras; a beira some macia (sem linha dura)
	ALPHA = clamp(mix(0.55, 0.88, smoothstep(0.0, 0.7, meio)) * smoothstep(0.0, 0.08, meio) + espuma * 0.4 + fr * 0.3, 0.0, 0.95);
}
