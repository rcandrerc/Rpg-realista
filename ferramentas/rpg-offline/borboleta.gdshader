shader_type spatial;
// borboleta: duas asas que abrem e fecham (a cor vem da partícula)
render_mode cull_disabled, shadows_disabled, diffuse_lambert, specular_disabled;
uniform float brilho = 0.25;
varying float asa_x;
void vertex() {
	float s = sign(VERTEX.x);
	float x = abs(VERTEX.x);
	float ang = (0.5 + 0.5 * sin(TIME * 17.0 + float(INSTANCE_ID) * 1.7)) * 1.25;
	VERTEX.y += sin(ang) * x;
	VERTEX.x = s * cos(ang) * x;
	asa_x = x;
}
void fragment() {
	// borda escura e corpo escuro, miolo na cor da borboleta
	vec3 c = COLOR.rgb;
	float borda = smoothstep(0.5, 0.75, asa_x);
	c = mix(c, c * 0.25, borda * 0.8);
	c = mix(vec3(0.05), c, smoothstep(0.02, 0.08, asa_x));
	ALBEDO = c;
	EMISSION = c * brilho;
}
