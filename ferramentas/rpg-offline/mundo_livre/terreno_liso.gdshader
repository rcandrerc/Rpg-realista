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

void fragment() {
	vec3 w = pow(abs(wnor), vec3(4.0));
	w /= (w.x + w.y + w.z);
	vec3 p = wpos * escala;
	float plano = smoothstep(0.6, 0.85, wnor.y);
	vec3 natural = mix(tri(t_terra, p, w), tri(t_grama, p, w) * tom_grama, plano);
	vec4 m = clamp(mat, 0.0, 1.0);
	float resto = clamp(1.0 - (m.r + m.g + m.b + m.a), 0.0, 1.0);
	vec3 cor = natural * resto;
	if (m.r > 0.01) cor += tri(t_rocha, p, w) * m.r;
	if (m.g > 0.01) cor += tri(t_areia, p * 1.3, w) * tom_areia * m.g;
	if (m.b > 0.01) cor += tri(t_lavrada, wpos * escala_pedra, w) * 0.82 * m.b;
	if (m.a > 0.01) cor += tri(t_caminho, wpos * escala_pedra, w) * m.a;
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
	ROUGHNESS = 0.95;
}
