shader_type spatial;
// pássaro de longe: silhueta escura que bate as asas e às vezes plana
render_mode unshaded, cull_disabled, shadows_disabled;
uniform vec4 cor : source_color = vec4(0.07, 0.07, 0.09, 1.0);
uniform float bate = 9.0;
instance uniform float fase = 0.0;
void vertex() {
	float asa = abs(VERTEX.x);
	float plana = smoothstep(-0.3, 0.4, sin(TIME * 0.45 + fase * 3.0));
	float a = sin(TIME * bate + fase) * mix(0.12, 1.0, plana);
	VERTEX.y += a * pow(asa, 1.3) * 0.38;
	VERTEX.y += a * 0.05;
}
void fragment() {
	ALBEDO = cor.rgb;
}
