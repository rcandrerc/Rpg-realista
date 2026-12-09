shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_disabled, specular_disabled, unshaded, shadows_disabled;
// Esteira atrás do barco e do navio (transporte.gd _rastro, 2026-11-09): fita colada na água.
// UV.x: 0 = borda esquerda, 1 = borda direita; UV.y: idade (0 = na popa, 1 = sumindo); COLOR.a: velocidade do barco
// quando passou ali. Espuma de ruído nas duas bordas do V (as ondas que abrem) e água mexida no meio, logo atrás da popa.
uniform vec3 cor : source_color = vec3(0.94, 0.98, 1.0);
uniform vec3 cor_mexida : source_color = vec3(0.62, 0.84, 0.86);
uniform float noite = 0.0;
// PowerVR (Moto G54, ronda de 2026-12-05): no máximo 1 varying por shader (o Godot mobile já usa 15 dos 16 do aparelho;
// com 2 o shader não compila e a malha some). O ponto no mundo sai do VERTEX no fragment.
varying float forca;
// FPS (parte 15, 2026-12-09): a fita é montada aqui (transporte.gd _montar_fita, a mesma conta que era feita lá a cada
// quadro). Cada ponto chega com o lugar (VERTEX), o lado (UV.x), quando nasceu (UV.y, em segundos na conta de cabeca[0].w),
// a velocidade (COLOR.a) e a frente do barco ali (CUSTOM0.xy, que não vira varying); COLOR.r = 1 é a ponta, colada na
// popa de agora.
// cabeca (a cada quadro, numa chamada só): [0] a popa agora (xyz) e o relógio agora (w); [1] a frente agora (x, z) e a
// velocidade agora (em 8 bits como a COLOR)
uniform mat4 cabeca;
uniform vec2 largura = vec2(0.32, 2.6); // meia largura na popa e o quanto o V abre no máximo (navio: 1,1 e 6)
void vertex() {
	float s = UV.x * 2.0 - 1.0; // -1 na borda esquerda, 1 na direita
	vec4 c0 = cabeca[0];
	vec4 c1 = cabeca[1];
	if (COLOR.r > 0.5) {
		VERTEX = c0.xyz + vec3(c1.y, 0.0, -c1.x) * s * largura.x;
		UV.y = 0.0;
		forca = c1.z;
	} else {
		float idade = (c0.w - UV.y) / 4.5; // RASTRO_VIDA
		// o V abre com a distância da popa (~20° de cada lado) e a fita alarga com a idade
		float hw = largura.x + min(distance(c0.xyz, VERTEX) * 0.36, largura.y) + idade * 0.4;
		VERTEX += vec3(CUSTOM0.y, 0.0, -CUSTOM0.x) * s * hw;
		UV.y = idade;
		forca = COLOR.a;
	}
}
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float ruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
}
void fragment() {
	vec3 mundo = (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float x = abs(UV.x - 0.5) * 2.0; // 0 no meio, 1 na borda
	float idade = clamp(UV.y, 0.0, 1.0);
	float n = ruido(mundo.xz * 3.2 + vec2(TIME * 0.35, 0.0)) * 0.6 + ruido(mundo.xz * 8.5 - vec2(0.0, TIME * 0.5)) * 0.4;
	// bordas do V: uma faixa de espuma que vai ficando fina e rala
	float borda = smoothstep(0.62, 0.9, x + (n - 0.5) * 0.25) * (1.0 - smoothstep(0.93, 1.0, x));
	borda *= smoothstep(0.32, 0.62, n) * pow(1.0 - idade, 1.4);
	// meio: água revirada logo atrás da popa (espuma em manchas), some rápido
	float meio = (1.0 - smoothstep(0.0, 0.55, x)) * pow(1.0 - idade, 3.0);
	float manchas = smoothstep(0.45, 0.75, n) * meio;
	float liso = (1.0 - x) * pow(1.0 - idade, 1.6) * 0.25; // a esteira lisa, mais clara que a água em volta
	float f = smoothstep(0.05, 0.6, forca);
	vec3 c = mix(cor_mexida, cor, clamp(max(borda, manchas) * 1.3, 0.0, 1.0));
	ALBEDO = c * mix(1.0, 0.3, noite);
	ALPHA = clamp(max(max(borda * 0.75, manchas * 0.8), liso) * f, 0.0, 0.9);
	if (ALPHA < 0.004) discard;
}
