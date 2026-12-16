shader_type spatial;
// Água do Mundo Livre: um plano com ondinhas (duas ondas cruzadas mexendo a normal), transparente perto da margem
// pela profundidade da cena e mais azul longe.
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx, depth_draw_always;

uniform vec3 raso : source_color = vec3(0.22, 0.52, 0.55);
uniform vec3 fundo : source_color = vec3(0.05, 0.2, 0.32);
uniform sampler2D tela_prof : hint_depth_texture, filter_linear_mipmap;

varying vec3 wpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 p = wpos.xz;
	float t = TIME;
	vec2 g = vec2(cos(p.x * 0.9 + t * 1.3) * 0.5 + cos((p.x + p.y) * 0.6 - t * 0.9) * 0.4,
			cos(p.y * 0.8 - t * 1.1) * 0.5 + cos((p.x - p.y) * 0.7 + t * 1.2) * 0.4);
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(vec3(-g.x * 0.12, 1.0, -g.y * 0.12)), 0.0)).xyz);
	float prof_cena = texture(tela_prof, SCREEN_UV).r;
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, prof_cena, 1.0);
	v.xyz /= v.w;
	float dist = length(v.xyz) - length(VERTEX);
	float k = clamp(dist / 4.0, 0.0, 1.0);
	ALBEDO = mix(raso, fundo, k);
	ALPHA = mix(0.45, 0.88, k);
	ROUGHNESS = 0.08;
	SPECULAR = 0.6;
}
