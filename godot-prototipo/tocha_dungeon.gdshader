shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
// Chama das tochas de parede das dungeons (dungeon.gd, André 2026-12-07): a mesma gota que tremula da chama.gdshader,
// mas para MultiMesh (todas as tochas numa chamada só): o "fase" de cada uma sai da posição dela, não de um parâmetro.
uniform vec3 cor : source_color = vec3(1.0, 0.55, 0.18);
void vertex() {
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
}
void fragment() {
	float fase = MODEL_MATRIX[3].x * 3.1 + MODEL_MATRIX[3].z * 1.7;
	vec2 p = UV * 2.0 - 1.0;
	p.y = -p.y;
	float t = TIME * 7.0 + fase;
	p.x += sin(p.y * 4.0 + t) * 0.12 * (p.y + 1.0) * 0.5;
	float larg = mix(0.62, 0.05, clamp((p.y + 0.7) / 1.6, 0.0, 1.0));
	float d = abs(p.x) / max(larg, 0.001);
	float forma = smoothstep(1.0, 0.2, d) * smoothstep(-1.0, -0.55, p.y) * smoothstep(1.0, 0.6, p.y + 0.12 * sin(t * 1.3));
	float miolo = smoothstep(0.6, 0.0, d) * smoothstep(0.3, -0.5, p.y);
	vec3 c = cor * forma * 1.6 + vec3(1.0, 0.9, 0.6) * miolo * 1.3;
	vec2 b = smoothstep(vec2(1.0), vec2(0.8), abs(p));
	ALBEDO = c * b.x * b.y;
}
