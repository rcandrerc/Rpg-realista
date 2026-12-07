shader_type spatial;
// Véu do portal: redemoinho de luz que gira devagar.
render_mode unshaded, cull_disabled, blend_add, depth_draw_never;
uniform vec4 cor : source_color = vec4(0.4, 0.7, 1.0, 1.0);

void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float r = length(p);
	float ang = atan(p.y, p.x);
	float espiral = sin(ang * 5.0 + r * 12.0 - TIME * 3.0) * 0.5 + 0.5;
	float borda = smoothstep(1.0, 0.6, r);
	float miolo = smoothstep(0.15, 0.0, r);
	ALBEDO = cor.rgb * (0.6 + espiral * 0.8) + vec3(miolo);
	ALPHA = borda * (0.45 + espiral * 0.4);
}
