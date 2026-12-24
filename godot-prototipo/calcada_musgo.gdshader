shader_type spatial;
render_mode diffuse_toon, specular_disabled, cull_disabled, blend_mix, depth_draw_always;
// Calçamento das cidades (Aurora e Rio Claro; André 2026-11-28: "chão liso de branco não combinou com a grama... queria
// chão de pedra com musgo e estradinhas de terra"). Pedra velha (cobblestone_floor_01, a mesma da praça da Clareira) com
// musgo nas frestas e em manchas. As trilhas até as portas usam o mesmo shader só com a terra (so_terra = 1).
// André 2026-11-30 ("a conexão entre a grama e o cascalho ficou muito esquisita... parece que pegaram uma textura
// qualquer e juntaram uma na outra... faltando um meio-fio"): a pedra acaba numa fileira de pedras de meio-fio
// (vilas_mundo.gd _meio_fio, a meio_fio m da beirada) e de lá para fora vem uma faixa curta de terra pisada com
// pedrinhas soltas que SOME aos poucos na grama (transparência macia, sem o corte duro de antes), com tufos de grama
// entrando na terra. A grama do terreno aparece por baixo.
// UV2.x = distância (m) até a beirada do calçamento (já contando a praça e as outras ruas: vilas_mundo.gd _calcada).
uniform sampler2D pedra_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D terra_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform float so_terra = 0.0;
uniform float meio_fio = 0.55; // a pedra vai até aqui (m da beirada); daqui para fora é a terra que some na grama
uniform float faixa_terra = 0.8; // largura (m) da terra que some na grama nas trilhas (aqui 70% dela)
uniform float torto = 0.35; // quanto a borda da terra entra e sai (m)
uniform vec3 grama_pisada : source_color = vec3(0.36, 0.42, 0.2);
uniform float clareia = 1.0; // a terra um pouco mais clara (vila inicial: 1.1)
// PowerVR (Moto G54, ronda de 2026-12-05): no máximo 1 varying por shader (o Godot mobile já usa 15 dos 16 do aparelho;
// com 2 o shader não compila e a malha some). A beira (UV2.x) vem pronta no fragment.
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
	float beira = UV2.x;
	vec2 w = mundo.xz;
	vec2 wl = w;
	float n = ruido(wl * 0.55) * 0.55 + ruido(wl * 1.9 + 4.7) * 0.3 + ruido(wl * 6.0) * 0.15;
	vec3 terra = texture(terra_tex, w / 3.2).rgb * mix(0.72, 0.9, ruido(wl * 0.8 + 9.1));
	terra = mix(terra, vec3(dot(terra, vec3(0.3, 0.59, 0.11))), 0.35) * vec3(1.0, 0.96, 0.9) * clareia; // terra batida, menos laranja
	// a terra de fora: quanto mais perto da grama, mais esverdeada (grama pisada) e mais transparente
	float fora = so_terra > 0.5 ? beira : min(beira, meio_fio);
	float d = fora + (n - 0.5) * 2.0 * torto;
	float largura = so_terra > 0.5 ? faixa_terra * 0.7 : meio_fio * 0.9;
	float a = smoothstep(0.0, largura, d);
	// tufos: manchas de grama que entram na terra perto da borda
	float tufo = smoothstep(0.55, 0.8, ruido(wl * 2.2 + 3.3) * 0.6 + ruido(wl * 7.0 + 1.1) * 0.4) * (1.0 - smoothstep(0.2, 0.9, d / largura));
	a *= 1.0 - tufo * 0.85;
	// praça de terra das mini vilas (vilas_mundo.gd _praca_terra; revisão do mapa 2026-12-08): no meio de uma terra larga,
	// manchas de grama rala que sobrou (a grama do terreno aparece) e a terra mais clara onde se pisa mais
	if (so_terra > 0.5 && beira > 1.2) {
		float ralo = smoothstep(0.6, 0.82, ruido(wl * 0.42 + 1.7) * 0.7 + ruido(wl * 2.6 + 5.1) * 0.3) * smoothstep(1.2, 2.6, beira);
		a *= 1.0 - ralo * 0.75;
		terra *= mix(1.0, 1.12, smoothstep(0.4, 0.7, ruido(wl * 0.25 + 8.8)));
	}
	if (a < 0.02) discard;
	vec3 verde = grama_pisada * mix(0.8, 1.15, ruido(wl * 3.1 + 6.6));
	vec3 cor = mix(verde, terra, smoothstep(0.15, 0.85, d / largura));
	if (so_terra < 0.5) {
		// pedrinhas soltas na terra, mais perto do meio-fio
		vec3 seixo = texture(pedra_tex, w / 1.1).rgb * vec3(0.92, 0.9, 0.84);
		float solta = smoothstep(0.62, 0.8, ruido(wl * 3.7 + 8.2)) * smoothstep(0.1, 0.5, beira);
		cor = mix(cor, seixo, solta * 0.8);
		// a pedra do calçamento (só de dentro do meio-fio para o meio; a fileira de pedras cobre a costura)
		float k = smoothstep(meio_fio - 0.04, meio_fio + 0.08, beira);
		if (k > 0.001) {
			vec3 pedra = texture(pedra_tex, w / 2.4).rgb;
			float lum = dot(pedra, vec3(0.3, 0.59, 0.11));
			pedra *= mix(vec3(0.72, 0.70, 0.64), vec3(0.9, 0.87, 0.8), ruido(wl * 0.9 + 2.3)); // pedra gasta, cada uma num tom
			// musgo: nas frestas (onde a foto é escura) e em manchas maiores nos cantos úmidos
			float fresta = 1.0 - smoothstep(0.12, 0.36, lum);
			float mancha = smoothstep(0.45, 0.78, ruido(wl * 0.32 + 3.1) * 0.7 + ruido(wl * 1.6 + 1.3) * 0.3);
			vec3 musgo = mix(vec3(0.17, 0.24, 0.08), vec3(0.34, 0.42, 0.15), ruido(wl * 4.0 + 7.7));
			pedra = mix(pedra, musgo, clamp(fresta * 0.85 + mancha * 0.7, 0.0, 0.9));
			// perto do meio-fio, mais musgo nas frestas (umidade da sarjeta)
			pedra = mix(pedra, musgo, fresta * 0.4 * (1.0 - smoothstep(meio_fio, meio_fio + 0.7, beira)));
			cor = mix(cor, pedra, k);
			a = max(a, k);
		}
	}
	ALBEDO = cor;
	ALPHA = a;
	ROUGHNESS = 1.0;
}
