shader_type spatial;
// Chão do Mundo Livre (terreno_liso.gd): textura projetada dos 3 lados (sem esticar no barranco nem no túnel).
// A cor do vértice diz o material: r = rocha, g = areia, b = pedra lavrada, a = terra batida; o resto é natural
// (grama onde é plano, terra no barranco). Os vizinhos se misturam sozinhos no meio do triângulo.
render_mode cull_back, diffuse_burley, specular_disabled;

uniform sampler2D t_grama : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D t_terra : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D t_rocha : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D t_areia : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D t_lavrada : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D t_caminho : source_color, filter_linear_mipmap, repeat_enable;
uniform float escala = 0.22;
uniform float escala_pedra = 0.4;
uniform vec3 tom_grama : source_color = vec3(0.92, 1.0, 0.86);
uniform vec3 tom_areia : source_color = vec3(1.25, 1.12, 0.86);
// grade de 1 m em volta da mira (as bordas dos blocos ficam em x,y,z = n + 0,5)
uniform vec3 mira = vec3(0.0, -1000.0, 0.0);
uniform float grade_raio = 3.5;
// onde fica o canto do terreno no mundo (mapa.LIVRE_O): as pintas de minério usam a conta do bloco (construcao.minerio_de)
uniform vec3 origem = vec3(-64.0, -12.0, -64.0);
uniform float minerio_vis = 1.0;

varying vec3 wpos;
varying vec3 wnor;
varying vec4 mat;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnor = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
	mat = COLOR;
}

vec3 tri(sampler2D t, vec3 p, vec3 w) {
	return texture(t, p.zy).rgb * w.x + texture(t, p.xz).rgb * w.y + texture(t, p.xy).rgb * w.z;
}

// mesma conta de construcao.gd (minerio_de): 0 nada, 1 cobre, 2 ferro, 3 ametista, 4 fragmento, 5 prata, 6 ouro, 7 carvão
int minerio(ivec3 b) {
	uint h = (uint(b.x) * 73856093u) ^ (uint(b.y) * 19349663u) ^ (uint(b.z) * 83492791u);
	h ^= h >> 13u;
	h *= 1274126177u;
	h ^= h >> 16u;
	float v = float(h & 65535u) / 65536.0;
	if (v < 0.12) return 1;
	if (v < 0.19 && b.y <= 10) return 2;
	if (v < 0.205 && b.y <= 7) return 3;
	if (v < 0.22) return 4;
	if (v < 0.235 && b.y <= 6) return 5;
	if (v < 0.245 && b.y <= 3) return 6;
	if (v < 0.335) return 7; // carvão: o minério mais comum, como no Minecraft
	return 0;
}

void fragment() {
	vec3 w = pow(abs(wnor), vec3(4.0));
	w /= (w.x + w.y + w.z);
	vec3 p = wpos * escala;
	float plano = smoothstep(0.6, 0.85, wnor.y);
	vec3 natural = mix(tri(t_terra, p, w), tri(t_grama, p, w) * tom_grama, plano);
	vec4 m = clamp(mat, 0.0, 1.0);
	float resto = clamp(1.0 - (m.r + m.g + m.b + m.a), 0.0, 1.0);
	vec3 cor = natural * resto;
	if (m.r > 0.01) cor += tri(t_rocha, p, w) * 0.85 * m.r;
	if (m.g > 0.01) cor += tri(t_areia, p * 1.3, w) * tom_areia * m.g;
	if (m.b > 0.01) cor += tri(t_lavrada, wpos * escala_pedra, w) * 0.82 * m.b;
	if (m.a > 0.01) cor += tri(t_caminho, wpos * escala_pedra, w) * m.a;
	float brilho = 0.0;
	if (m.r > 0.35 && minerio_vis > 0.5) {
		vec3 lp = wpos - origem - wnor * 0.35;
		int q = minerio(ivec3(round(lp)));
		if (q > 0) {
			// pintas: células de 30 cm, uma boa parte acende (redondas, com borda escura para destacar da pedra)
			vec3 c = wpos * 3.3;
			vec3 ci = floor(c);
			float n = fract(sin(dot(ci, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
			float raio = 0.2 + 0.14 * fract(n * 7.13);
			vec3 off = vec3(fract(n * 3.1), fract(n * 5.7), fract(n * 9.3)) * 0.3 - 0.15;
			float d = length(fract(c) - 0.5 - off);
			float aceso = step(0.6, n);
			float pinta = aceso * (1.0 - smoothstep(raio - 0.07, raio, d));
			float borda = aceso * smoothstep(raio - 0.07, raio, d) * (1.0 - smoothstep(raio, raio + 0.07, d));
			vec3 cm = q == 1 ? vec3(0.98, 0.48, 0.16) : q == 2 ? vec3(0.9, 0.7, 0.55) : q == 3 ? vec3(0.7, 0.3, 1.0) : q == 5 ? vec3(0.92, 0.95, 1.0) : q == 6 ? vec3(1.0, 0.78, 0.2) : q == 7 ? vec3(0.07, 0.07, 0.08) : vec3(0.45, 0.85, 0.7);
			cor = mix(cor, cor * 0.35, borda * m.r);
			cor = mix(cor, cm * (0.8 + 0.3 * fract(n * 3.7)), pinta * m.r);
			brilho = pinta * m.r * (q == 3 ? 0.6 : q == 6 ? 0.7 : q == 5 ? 0.45 : q == 4 ? 0.25 : 0.1);
		}
	}
	float dm = distance(wpos, mira);
	if (dm < grade_raio) {
		vec3 f = abs(fract(wpos + 0.5) - 0.5);
		// linha só nos eixos que correm pela face (a face de cima mostra x e z, a do lado y e o outro)
		float lx = (1.0 - smoothstep(0.012, 0.035, f.x)) * (1.0 - w.x);
		float ly = (1.0 - smoothstep(0.012, 0.035, f.y)) * (1.0 - w.y);
		float lz = (1.0 - smoothstep(0.012, 0.035, f.z)) * (1.0 - w.z);
		float linha = clamp(max(lx, max(ly, lz)), 0.0, 1.0) * (1.0 - smoothstep(grade_raio * 0.5, grade_raio, dm));
		cor = mix(cor, vec3(1.0, 0.95, 0.75), linha * 0.55);
	}
	ALBEDO = cor;
	EMISSION = cor * brilho;
	ROUGHNESS = 0.95;
}
