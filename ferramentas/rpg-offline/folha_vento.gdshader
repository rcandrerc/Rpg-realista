shader_type spatial;
// Folhas, capim e flores balançando no vento. Faz o mesmo que o material original da folha
// (textura, cor por vértice, recorte e o pontilhado que some perto da câmera) e só soma o balanço.
render_mode cull_disabled, depth_draw_opaque, diffuse_burley, specular_schlick_ggx, world_vertex_coords;

uniform sampler2D tex : source_color, filter_linear_mipmap, repeat_enable;
uniform bool usa_tex = true;
uniform vec4 cor : source_color = vec4(1.0);
uniform bool usa_vcor = false;
uniform bool usa_recorte = true;
uniform float recorte = 0.2;
uniform float forca = 1.0;
uniform bool esmaecer = false;
uniform float esm_min = 1.2;
uniform float esm_max = 3.6;
// capim e flores abrem caminho quando a Yukmei passa
uniform vec3 heroi = vec3(0.0, -1000.0, 0.0);
uniform float empurra = 0.0;

void vertex() {
	// VERTEX já vem no mundo (world_vertex_coords); altura medida da base da planta
	float h = max(VERTEX.y - MODEL_MATRIX[3].y, 0.0);
	float s = sin(TIME * 1.5 + VERTEX.x * 0.31 + VERTEX.z * 0.23) + 0.45 * sin(TIME * 3.1 + VERTEX.x * 0.9 + VERTEX.z * 0.7);
	VERTEX.x += s * forca * h * 0.012;
	VERTEX.z += s * forca * h * 0.008;
	if (empurra > 0.0) {
		vec2 dd = VERTEX.xz - heroi.xz;
		float d = length(dd);
		float k = (1.0 - smoothstep(0.25, 1.1, d)) * min(h, 0.9) * empurra * step(abs(VERTEX.y - heroi.y), 2.0);
		VERTEX.xz += (dd / max(d, 0.001)) * k * 0.55;
		VERTEX.y -= k * 0.25;
	}
}

void fragment() {
	vec4 c = cor;
	if (usa_tex) {
		c *= texture(tex, UV);
	}
	if (usa_vcor) {
		c *= COLOR;
	}
	ALBEDO = c.rgb;
	ROUGHNESS = 1.0;
	SPECULAR = 0.5;
	if (usa_recorte) {
		ALPHA = c.a;
		ALPHA_SCISSOR_THRESHOLD = recorte;
	}
	if (esmaecer) {
		float f = smoothstep(esm_min, esm_max, length(VERTEX));
		int x = int(FRAGCOORD.x) % 4;
		int y = int(FRAGCOORD.y) % 4;
		int i = x + y * 4;
		float limite = 0.0;
		// matriz de Bayer 4x4
		if (i == 0) limite = 0.0625; else if (i == 1) limite = 0.5625; else if (i == 2) limite = 0.1875; else if (i == 3) limite = 0.6875;
		else if (i == 4) limite = 0.8125; else if (i == 5) limite = 0.3125; else if (i == 6) limite = 0.9375; else if (i == 7) limite = 0.4375;
		else if (i == 8) limite = 0.25; else if (i == 9) limite = 0.75; else if (i == 10) limite = 0.125; else if (i == 11) limite = 0.625;
		else if (i == 12) limite = 1.0; else if (i == 13) limite = 0.5; else if (i == 14) limite = 0.875; else limite = 0.375;
		if (f < limite) {
			discard;
		}
	}
}
