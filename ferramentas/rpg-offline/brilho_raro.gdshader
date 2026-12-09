shader_type canvas_item;
// Brilho que passa pelas figurinhas de peças raras (Épico para cima): uma faixa de luz atravessa a tela na diagonal,
// então as células vizinhas brilham em sequência, como uma onda.
uniform vec4 cor : source_color = vec4(1.0, 0.8, 0.3, 1.0);
uniform float forca = 1.0;

void fragment() {
	float t = fract(TIME * 0.22);
	float x = (FRAGCOORD.x + FRAGCOORD.y * 0.6) / (1.0 / SCREEN_PIXEL_SIZE.x * 1.6);
	float faixa = smoothstep(0.07, 0.0, abs(x - (t * 1.6 - 0.3)));
	float e = min(min(UV.x, 1.0 - UV.x), min(UV.y, 1.0 - UV.y));
	float borda = smoothstep(0.16, 0.0, e);
	COLOR = vec4(cor.rgb, (faixa * 0.35 + borda * (0.45 + faixa * 0.5)) * forca);
}
