// André 2026-12-08: "quando eu morro dentro da água, ou no barco, ou no mercante, renasço dentro da terra e não consigo sair".
// O servidor solta o veículo na morte (shared/transporte.js morreuComCarga) e não manda "desceu": o app seguia no barquinho/
// navio e, levantado no totem em terra, o barco prendia o herói na altura da água (debaixo do chão). Aqui: o servidor
// levanta a pé, no chão do totem; e o app desce do veículo na morte e ao levantar (transporte.gd soltar_na_morte).
// Uso: node ferramentas/testes/renascer-fora-do-barco.mjs
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, HEROI } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
for (const k of ['barquinho', 'navio', 'carrinho', null]) {
  const s = new Simulacao(MAPA_CLAREIRA);
  const j = s.adicionarJogador('A' + k, 'Ana');
  j.criando = false; j.prog.nivel = 20;
  if (k === 'navio') j.prog.navio = { porao: [] };
  if (k === 'carrinho') j.prog.carrinho = { packs: [], comb: 0 };
  j.veiculo = k; j.vida = 1;
  s.morrer(j);
  ok(!j.veiculo, `${k || 'nadando'}: morreu e o servidor soltou o veículo`);
  for (let t = 0; t < (HEROI.renascer + 0.5) / 0.05; t++) s.passo(0.05);
  ok(!j.morto && !j.veiculo, `${k || 'nadando'}: levantou a pé`);
  const chao = s.terreno.altura(j.x, j.z);
  ok(Math.abs((j.y || 0) - chao) < 0.6, `${k || 'nadando'}: em cima do chão (y ${(j.y || 0).toFixed(2)}, chão ${chao.toFixed(2)})`);
}
const G = new URL('../../godot-prototipo/', import.meta.url);
const on = fs.readFileSync(new URL('online.gd', G), 'utf8'), tr = fs.readFileSync(new URL('transporte.gd', G), 'utf8');
const i = on.indexOf('if j.morto:'), fim = on.indexOf('h.vida = float(j.vida)', i), bloco = on.slice(i, fim);
ok((bloco.match(/transporte\.soltar_na_morte\(\)/g) || []).length >= 2, 'app: desce do veículo ao morrer e ao levantar (online.gd meu)');
ok(/func soltar_na_morte\(\)[\s\S]{0,700}m\.mov\.veiculo = \{\}/.test(tr), 'app: soltar_na_morte zera o veículo do herói (transporte.gd)');
