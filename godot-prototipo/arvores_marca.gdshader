shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled, fog_disabled, depth_draw_never;
// Quadrado do "Editar árvores" (arvores_admin.gd): a mesma moldura de luz da marca da fazenda (marca_fazenda.gdshader),
// com o miolo mais cheio, para ver a área inteira pintada. Uma cor por MultiMesh (uniform, sem COLOR: placas PowerVR
// aguentam um varying só por shader, e o UV já é um).
uniform vec3 cor : source_color = vec3(0.45, 0.92, 0.30);
uniform float miolo_forca = 0.34;

float caixa(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void fragment() {
	vec2 p = UV - 0.5;
	float d = caixa(p, vec2(0.46), 0.08);
	float respira = 0.85 + 0.15 * sin(TIME * 2.2);
	float linha = 1.0 - smoothstep(0.0, 0.018, abs(d + 0.012));
	float halo = exp(-abs(d + 0.012) * 30.0) * 0.5;
	float miolo = (d < 0.0) ? miolo_forca : 0.0;
	ALBEDO = mix(cor, vec3(1.0), linha * 0.35);
	ALPHA = clamp((linha * 0.95 + halo) * respira + miolo, 0.0, 1.0) * step(d, 0.04);
}
