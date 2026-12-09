shader_type spatial;
render_mode cull_disabled;

// bandeirolas da vila: a ponta de cada bandeirinha balança no vento (UV.x = 0 na corda, 1 na ponta)
void vertex() {
	vec3 wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float s = UV.x;
	float o = sin(TIME * 2.6 + wp.x * 0.7 + wp.z * 0.5) * 0.2 * s + sin(TIME * 5.3 + wp.x * 1.7 + wp.z * 1.1) * 0.06 * s;
	VERTEX += NORMAL * o;
}

void fragment() {
	ALBEDO = COLOR.rgb;
	ROUGHNESS = 0.85;
	BACKLIGHT = COLOR.rgb * 0.45;
}
