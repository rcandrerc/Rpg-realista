shader_type spatial;
render_mode diffuse_burley, specular_disabled;
// Chão do mundo grande (FASE 3, mundo_terreno.gd): os continentes e a ilha em volta do mapa de hoje. Mesmas faixas da
// montanha (grama pintada no plano, cascalho nas encostas médias, rocha nos paredões) e uma praia de areia na beira do
// mar, com a areia molhada mais escura rente à água.
uniform sampler2D grama_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D pedra_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D areia_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D terra_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform vec3 tom_grama : source_color = vec3(0.91, 0.94, 0.85);
uniform vec3 tom_areia : source_color = vec3(1.18, 1.08, 0.86);
uniform float alto = 22.0;
uniform float praia = 1.3; // até essa altura é areia (2026-11-09: 1,1 -> 1,3, prainha mais larga no mar)
// 2026-11-09: estradas e trilhas vêm da máscara de 1 m (relevo/mundo_mascara.png, R), com a borda macia dos dois lados
uniform sampler2D mascara_mundo : filter_linear, repeat_disable;
uniform vec4 mascara_area = vec4(-260.5, -320.5, 1441.0, 741.0);
uniform float com_mascara = 0.0;
// boca da caverna do mundo grande montada agora (caverna.gd _corte_na_montanha): não desenha o que fica dentro do vão
// do arco (a mesma conta do montanha.gdshader)
uniform float boca_on = 0.0;
uniform vec3 boca_o = vec3(0.0);
uniform vec2 boca_d = vec2(1.0, 0.0);
uniform vec2 boca_w = vec2(2.9, 2.4);
uniform vec2 boca_h = vec2(4.6, 4.2);
uniform float boca_incl = 0.0;
uniform float boca_fora = 6.7;
uniform float boca_ate = 10.0;
// sombra pintada das árvores (visual_leve.gd, Sombras "Leves"): mapa do mundo, 1 px por metro, 1 = sol
uniform sampler2D sombra_mapa : filter_linear, repeat_disable;
uniform vec4 sombra_area = vec4(0.0, 0.0, 1.0, 1.0);
uniform float sombra_forca = 0.0;
// Versão PC no modo OpenGL (Compatibility): a foto chega sem a conversão para linear (mais clara) e as contas de ruído
// abaixo mudavam (mais rocha e terra). No celular (Mobile) e no Vulkan do PC não muda nada. Igual ao chao.gdshader.
vec3 brilho_linear(vec3 c) {
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	return pow(c, vec3(2.2));
#else
	return c;
#endif
}
// R = copas (com manchinhas de sol entre as folhas, ruído no chão), G = casas (sombra lisa)
float sp_ruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5);
	float b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5);
	float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5);
	float d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5);
	return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float sombra_pintada(vec2 xz) {
	if (sombra_forca <= 0.0) return 1.0;
	vec2 uv = (xz - sombra_area.xy) / sombra_area.zw;
	if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
	vec2 s = textureLod(sombra_mapa, uv, 0.0).rg;
	float copa = 1.0 - s.r;
	if (copa > 0.01) {
		float n = sp_ruido(xz * 1.35) * 0.65 + sp_ruido(xz * 3.1 + 7.3) * 0.35;
		copa *= clamp(0.35 + 1.1 * smoothstep(0.25, 0.75, n), 0.0, 1.1);
	}
	return 1.0 - clamp(copa + (1.0 - s.g), 0.0, 0.72) * sombra_forca;
}
// PowerVR (Moto G54): o Godot mobile já usa 15 dos 16 varyings do aparelho, então cabe 1 só (com 2 o shader não
// compila e o chão some; ronda de 2026-12-05). O ponto no mundo sai do VERTEX no fragment e a estrada (R) e o rio (G)
// são a cor do vértice, que o fragment já recebe. MediaTek com PowerVR (2026-11-18): o compilador do driver caía
// (libufwriter, SIGSEGV) com escrita em pedaço de varying (v_pk.xyz = ...): o varying sai inteiro de uma vez.
// fazendas de plantio (André 2026-12-26: "deveria ser a área mais rica, bonita e fértil"): x, z e raio de cada uma.
// Dentro delas a grama é mais viva e tem faixas de terra arada escura (mato.gd terra_arada: a mesma conta)
uniform vec3 fazenda_a = vec3(0.0, 0.0, -1.0);
uniform vec3 fazenda_b = vec3(0.0, 0.0, -1.0);
varying vec3 nm;
void vertex() {
	nm = NORMAL;
}
// (leveza 2026-11-10) no chão quase plano só a projeção de cima conta: as dos lados só são lidas onde pesam
vec3 tri(vec3 p, vec3 b, float esc) {
	vec3 c = texture(pedra_tex, p.xz / esc).rgb * b.y;
	float s = b.y;
	if (b.x > 0.02) { c += texture(pedra_tex, p.zy / esc).rgb * b.x; s += b.x; }
	if (b.z > 0.02) { c += texture(pedra_tex, p.xy / esc).rgb * b.z; s += b.z; }
	return c / s;
}
// Revisão do mapa (André 2026-12-08: "as encostas do outro jogo têm o sol batendo nas curvas da pedra"): luz macia
// (diffuse_burley, como o RPG offline) no lugar do toon, que pintava a encosta inteira de uma cor só (sem volume).
// ruído de valor (sem textura): manchas e fendas da rocha
float vruido(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5);
	float b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5);
	float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5);
	float d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5);
	return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// manchas grandes claras e escuras e fendas escuras no paredão (de longe a foto da pedra é quase lisa: cara de reboco)
vec3 pedra_viva(vec3 rocha, vec3 p, float incl) {
	float mr = vruido(p.xz * 0.11 + p.y * 0.07) * 0.6 + vruido(p.xz * 0.37 - p.y * 0.21 + 3.7) * 0.4;
	rocha *= mix(0.74, 1.16, mr);
	// (2026-12-08, André achou o rio esquisito) as fendas escuras e as camadas viravam rabiscos ondulados nos barrancos
	// dos rios e nas encostas: saíram; ficam só as manchas grandes
	return rocha;
}
void fragment() {
	vec3 mundo = (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float estrada = COLOR.r;
	float rio = COLOR.g;
	if (boca_on > 0.5) {
		vec2 r = mundo.xz - boca_o.xz;
		float t = dot(r, boca_d);
		float u = dot(r, vec2(-boca_d.y, boca_d.x));
		if (t > 0.12 && t < boca_ate) {
			float k = smoothstep(0.0, 4.0, t);
			float W = mix(boca_w.x, boca_w.y, k), H = mix(boca_h.x, boca_h.y, k);
			float yf = boca_o.y + boca_incl * (1.0 - k) * u;
			float a = clamp(abs(u) / W, 0.0, 1.0);
			float teto = H * pow(max(0.0, 1.0 - a * a), 0.36);
			if (abs(u) < W * 0.995 && mundo.y > yf - 0.5 && mundo.y < yf + teto * 0.995) discard;
		}
	}
	vec3 n = normalize(nm);
	vec2 w = vec2(mundo.x, -mundo.z);
	vec3 grama = texture(grama_tex, w * (70.0 / 320.0)).rgb * tom_grama;
	vec3 b = pow(abs(n), vec3(4.0));
	b /= b.x + b.y + b.z;
	float hk = clamp(mundo.y / alto, 0.0, 1.0);
	float incl = 1.0 - n.y;
	float ruido = brilho_linear(texture(pedra_tex, w / 37.0).rgb).g;
	float ruido2 = brilho_linear(texture(pedra_tex, w / 11.0).rgb).r;
	float pr = smoothstep(0.2, 0.36, incl + (ruido - 0.5) * 0.25 + smoothstep(0.45, 0.8, hk) * 0.3);
	float talus = smoothstep(0.12, 0.25, incl) * (1.0 - smoothstep(0.42, 0.6, incl));
	float kr = smoothstep(0.25, 0.7, rio + (ruido2 - 0.5) * 0.3);
	// (leveza 2026-11-10) rocha e cascalho (6 a 12 leituras) só onde aparecem: na grama plana não lê nada disso
	vec3 cascalho = vec3(0.0);
	vec3 rocha = vec3(0.0);
	if (pr > 0.001 || kr > 0.001) {
		vec3 base = tri(mundo, b, 4.0);
		vec3 det = tri(mundo, b, 0.5);
		vec3 pedra = base * (0.75 + 0.5 * dot(det, vec3(0.333)));
		cascalho = mix(base, det, 0.6) * vec3(1.12, 1.1, 1.04) * (0.85 + 0.3 * ruido2);
		rocha = mix(pedra, cascalho, talus * smoothstep(0.35, 0.55, ruido2 + 0.2));
		rocha *= mix(1.0, 0.78, smoothstep(0.45, 0.78, incl));
		// (revisão do mapa 2026-12-08: de longe a pedra virava um cinza liso, cara de reboco) camadas de rocha onduladas no
		// paredão, manchas grandes claras e escuras e um tom ora frio, ora quente: pedra de verdade, sem leitura a mais
		rocha = pedra_viva(rocha, mundo, incl);
		rocha *= mix(vec3(0.97, 0.99, 1.02), vec3(1.06, 1.0, 0.9), smoothstep(0.3, 0.7, ruido2));
	}
	// a máscara do mundo, lida uma vez só: R = estrada, A = praia (1 perto do mar, 0,5 longe: mascara_mundo.mjs)
	float est = estrada;
	float praia_aqui = 1.0;
	if (com_mascara > 0.5) {
		vec4 mm = texture(mascara_mundo, (mundo.xz - mascara_area.xy) / mascara_area.zw);
		est = mm.r;
		praia_aqui = clamp(mm.a * 2.0 - 1.0, 0.0, 1.0);
	}
	vec3 g = mix(grama, grama * vec3(1.08, 1.0, 0.78), smoothstep(0.35, 0.8, hk));
	// 2026-11-09 (André: "como na estradinha: a grama vai ficando mais clarinha e a faixa em volta cor de terra, uma
	// prainha"): antes da areia do mar e na beira dos rios a grama clareia (seca, amarelada) numa faixa larga e macia
	float kc = 1.0 - smoothstep(praia + 0.3, praia + 2.2, mundo.y + (ruido - 0.5) * 1.1);
	kc *= praia_aqui; // longe do mar o chão baixo é grama viva, não beira de praia (André 2026-12-26)
	kc = max(kc, smoothstep(0.02, 0.22, rio + (ruido2 - 0.5) * 0.15));
	g = mix(g, g * vec3(1.22, 1.16, 0.86) + vec3(0.05, 0.04, 0.0), kc * 0.85);
	float dentro = max(fazenda_a.z - distance(mundo.xz, fazenda_a.xy), fazenda_b.z - distance(mundo.xz, fazenda_b.xy));
	if (dentro > -8.0) {
		float fz = smoothstep(-2.0, 14.0, dentro + (ruido - 0.5) * 14.0) * (1.0 - kc);
		g = mix(g, g * vec3(0.62, 0.86, 0.52), fz);
		float faixa = sin(mundo.x * 0.19 + sin(mundo.z * 0.13) * 1.6) * 0.5 + sin(mundo.z * 0.23 + sin(mundo.x * 0.11) * 1.9) * 0.5;
		float kt = smoothstep(0.24, 0.42, faixa + (ruido2 - 0.5) * 0.35) * fz;
		if (kt > 0.001) {
			float sulco = 0.5 + 0.5 * sin((mundo.x * 0.8 + mundo.z * 0.6) * 6.2832 / 0.9);
			// de longe o sulco vira a cor média: sem cintilar
			sulco = mix(sulco, 0.5, smoothstep(18.0, 45.0, -VERTEX.z));
			g = mix(g, texture(terra_tex, w / 2.4).rgb * vec3(0.82, 0.66, 0.52) * mix(0.72, 1.1, sulco), kt);
		}
	}
	vec3 c = mix(g, rocha, pr);
	// praia: faixa de terra/areia que entra na grama em ondas; rente à água (e embaixo dela) a areia molhada escurece
	float ka = 1.0 - smoothstep(praia - 0.35, praia + 0.25, mundo.y + (ruido - 0.5) * 0.6);
	ka *= smoothstep(0.25, 0.75, praia_aqui + (ruido2 - 0.5) * 0.3);
	if (ka > 0.001) {
		// (revisão do mapa 2026-12-08) a areia_tex é a mesma terra marrom das estradas: a praia e o pátio dos portos
		// pareciam estrada de terra. Agora só o desenho (brilho) da foto entra, meio apagado, numa cor de areia clara.
		float la = dot(texture(areia_tex, w / 3.0).rgb, vec3(0.333)) / 0.074;
		vec3 areia = vec3(0.29, 0.225, 0.135) * mix(1.0, la, 0.65) * (0.92 + 0.16 * ruido2);
		// (2026-11-09, André: sem a faixa escura molhada rente à água, parecia borda de piscina; só embaixo d'água escurece)
		c = mix(c, areia, ka * (1.0 - pr * 0.7));
	}
	// estrada de terra batida (shared/mundo.js), com a borda comida pela grama
	// (leveza 2026-11-10) longe da estrada a terra nem é lida (a borda comida chega a no máximo +0,35)
	if (est + (ruido2 - 0.5) * 0.4 + 0.15 > 0.3) {
		float ke = smoothstep(0.3, 0.75, est + (ruido2 - 0.5) * 0.4 + (brilho_linear(texture(terra_tex, w / 0.9).rgb).g - 0.4) * 0.25);
		c = mix(c, texture(terra_tex, w / 3.2).rgb * 0.82, ke * (1.0 - 0.4 * ka)); // na praia a areia cobre um pouco a estrada
	}
	// leito e barranco do rio (Parte 4b): seixo e cascalho molhado, mais escuro no fundo
	c = mix(c, cascalho * mix(0.85, 0.55, smoothstep(0.6, 1.0, rio)), kr);
	// 2026-11-09: embaixo da água o fundo escurece e esverdeia com a fundura (a água do agua.gdshader é translúcida
	// no raso: sem isso a areia do fundo parecia praia seca com o barco em cima)
	float sub = -0.05 - mundo.y;
	c *= mix(vec3(1.0), vec3(0.5, 0.68, 0.7), smoothstep(-0.02, 1.2, sub));
	ALBEDO = c * sombra_pintada(mundo.xz);
	ROUGHNESS = mix(1.0, 0.55, max(kr * smoothstep(0.6, 1.0, rio), smoothstep(-0.3, 0.0, sub)));
}
