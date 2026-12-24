shader_type canvas_item;
render_mode blend_add;
// Abertura (abertura_simbolo.gd): faixa de luz que passa em diagonal pelo símbolo e o clarão da batida, só onde há letra.
uniform float faixa = -9999.0; // posição da faixa, em pixels do símbolo (763 x 382)
uniform float clarao = 0.0;

void fragment() {
	vec4 c = texture(TEXTURE, UV);
	float x = UV.x * 763.0 + (UV.y - 0.5) * 382.0 * 0.37;
	float b = clamp(1.0 - abs(x - faixa) / 90.0, 0.0, 1.0) * 0.75;
	COLOR = vec4((vec3(1.0, 1.0, 0.94) * b + c.rgb * clarao * 1.5) * c.a, 1.0);
}
