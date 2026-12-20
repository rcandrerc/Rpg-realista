// Botão Destravar do navio mercante e do carrinho (André 2026-12-17: "um botão pra meio que resumonar o navio ou carrinho
// quando estiver travado... reaparece o mais próximo possível destravado, no máximo 10 metros... sem ter que remover os
// packs... um cooldown razoável"). Uso: node ferramentas/testes/destravar-veiculo.mjs
import { Simulacao, MAPA_CLAREIRA, LAGOS, DESTRAVAR, VEICULOS } from '../../shared/index.js';
import { noLago } from '../../shared/relevo.js';
import { centroNavio } from '../../shared/transporte.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('P', 'Pia');
j.criando = false; j.morto = false;
s.inimigos = []; // sem monstros por perto (o caso com inimigo é testado abaixo)
const avisos = () => s.eventos.filter((e) => e.t === 'aviso' && e.para === 'P').map((e) => e.texto);
const ev = (fase) => s.eventos.some((e) => e.t === 'veiculo' && e.acao === 'destrava' && e.fase === fase);
const correr = (seg) => { for (let i = 0; i < seg * 10; i++) { s.tempo += 0.1; const v = s.timers.filter((t) => t.t <= s.tempo); s.timers = s.timers.filter((t) => t.t > s.tempo); for (const t of v) t.fn(); s.passoVeiculos(); } };
const fundo = (x, z) => noLago(x, z)?.fundo || 0;
const pack = (i) => ({ k: 'pack_trigo', id: 'p' + i, ox: 0, oz: 0 });

// ---- navio encalhado na beira do Lago Grande, com 5 packs no porão ----
const L = LAGOS.find((l) => l.id === 'lago_grande');
// do meio do lago para fora, até o meio do navio ainda na água mas a proa em terra (o app trava)
let st = null;
for (let r = 0; r < 300 && !st; r += 0.5) { const x = L.x + r, z = L.z; if (fundo(x, z) >= 0.85 && fundo(x + 6, z) < 0.3) st = { x, z, ry: Math.PI / 2 }; }
ok(st, 'achou um lugar onde o navio fica encalhado (meio na água, proa em terra)');
j.prog.navio = { porao: [1, 2, 3, 4, 5].map(pack), chao: { ...st }, vida: VEICULOS.navio.vida, quebrado: false };
j.x = st.x - 3; j.z = st.z + 2; j.y = 0;
s.eventos.length = 0;
s.veiculo('P', { acao: 'destravar', k: 'navio' });
ok(j.destrava && ev('comeca'), 'a pé perto do navio: a barra de 5 s começa');
correr(DESTRAVAR.barra - 1);
ok(j.prog.navio.chao.x === st.x, 'antes dos 5 s o navio não muda');
let t0 = performance.now();
correr(1.5);
const dt = performance.now() - t0;
const n = j.prog.navio.chao, dist = Math.hypot(n.x - st.x, n.z - st.z);
ok(ev('feito') && !j.destrava, 'no fim da barra: destravou');
ok(dist >= DESTRAVAR.min - 0.01 && dist <= DESTRAVAR.raio + 0.01, `o navio foi para ${dist.toFixed(1)} m (entre ${DESTRAVAR.min} e ${DESTRAVAR.raio})`);
{ const fx = Math.sin(n.ry), fz = Math.cos(n.ry), pts = [[0, 6.3], [0, -6.3], [1.6, 0], [-1.6, 0]].map(([a, b]) => fundo(n.x + fx * b + fz * a, n.z + fz * b - fx * a));
  ok(pts.every((f) => f >= 0.3), 'o casco inteiro ficou na água (proa, popa e lados)'); }
ok(j.prog.navio.porao.length === 5 && !s.packsChao?.length, 'os 5 packs continuam no porão (nada no chão)');
ok(dt < 400, `a busca do lugar é rápida (${dt.toFixed(0)} ms)`);
ok(j.prog.destravaAte?.navio > Date.now() + 290e3, 'recarga de 5 min começou');
// o mais perto possível: nenhum lugar livre mais perto que o escolhido (do mesmo jeito que o servidor procura)
{ const livre = s.livreNavio(j, st); ok(livre && Math.abs(Math.hypot(livre.x - st.x, livre.z - st.z) - dist) < 0.01, 'é o lugar livre mais perto'); }

// recarga: de novo logo depois não dá
s.eventos.length = 0;
s.veiculo('P', { acao: 'destravar', k: 'navio' });
ok(!j.destrava && avisos().some((t) => /de novo em 4:5\d|de novo em 5:00/.test(t)), 'logo depois: "Destravar o navio de novo em 4:5x"');
j.prog.destravaAte.navio = 0;

// dano durante a barra cancela (e não gasta a recarga)
j.prog.navio.chao = { ...st };
s.eventos.length = 0;
s.veiculo('P', { acao: 'destravar', k: 'navio' });
correr(2); j.vida -= 30; correr(4);
ok(!j.destrava && ev('cancela') && avisos().includes('Atacado! Destravar cancelado') && j.prog.navio.chao.x === st.x, 'apanhou na barra: cancelou e o navio ficou');
ok(!(j.prog.destravaAte.navio > Date.now()), 'cancelado não gasta a recarga');
j.vida = j.vidaMax;

// em combate não começa
j.combateAte = s.tempo + 3; s.eventos.length = 0;
s.veiculo('P', { acao: 'destravar', k: 'navio' });
ok(!j.destrava && avisos().some((t) => t.startsWith('Em combate')), 'em combate: não começa');
j.combateAte = 0;
// inimigo perto não começa
s.inimigos = [{ id: 'm1', tipo: 'lobo', x: j.x + 5, z: j.z, y: 0, vida: 100, morto: false, nivel: 1 }];
s._janelaInim = false; s.eventos.length = 0;
s.veiculo('P', { acao: 'destravar', k: 'navio' });
ok(!j.destrava && avisos().some((t) => t.startsWith('Inimigo por perto')), 'inimigo a 5 m: não começa');
s.inimigos = [];
// longe do navio não dá
j.x = st.x - 60; s.eventos.length = 0;
s.veiculo('P', { acao: 'destravar', k: 'navio' });
ok(!j.destrava && avisos().some((t) => t.startsWith('Chegue perto')), 'a pé longe do navio: pede para chegar perto');

// ---- no leme, encalhado: o herói vai junto no leme ----
j.prog.navio.chao = null; j.veiculo = 'navio';
const Ll = VEICULOS.navio.leme; j.ry = st.ry; j.x = st.x + Math.sin(st.ry) * Ll; j.z = st.z + Math.cos(st.ry) * Ll;
s.eventos.length = 0;
s.veiculo('P', { acao: 'destravar' });
correr(DESTRAVAR.barra + 1);
{ const c = centroNavio(j); const d = Math.hypot(c.x - st.x, c.z - st.z);
  ok(ev('feito') && j.veiculo === 'navio' && d >= DESTRAVAR.min - 0.01 && d <= DESTRAVAR.raio + 0.01, `no leme: o navio e o piloto foram juntos ${d.toFixed(1)} m`);
  ok(s.eventos.some((e) => e.acao === 'destrava' && e.fase === 'feito' && Math.abs(e.x - j.x) < 0.01), 'o app recebe o lugar novo do leme'); }
j.prog.destravaAte.navio = 0;
// subiu/desceu no meio cancela
j.veiculo = null; j.prog.navio.chao = { ...st }; j.x = st.x - 3; j.z = st.z;

// ---- carrinho com 2 packs, encostado numa casa/árvore: vai para o lugar livre mais perto ----
// um ponto em terra perto de uma árvore (obstáculo)
const arv = s.obstaculos.find((o) => o.r > 0.2 && o.r < 1 && fundo(o.x, o.z) === 0 && Math.abs(o.x) < 400 && Math.abs(o.z) < 400 && !s.caisEm(o.x, o.z, 3));
ok(arv, 'achou uma árvore em terra');
const cx = arv.x + arv.r + 0.3, cz = arv.z; // carrinho colado nela (travado)
j.prog.carrinho = { packs: [pack(7), pack(8)], chao: { x: cx, z: cz, ry: -Math.PI / 2 }, comb: 100, vida: VEICULOS.carrinho.vida, lv: 1, quebrado: false };
j.x = cx + 2; j.z = cz + 1; j.prog.navio.chao = null;
s.eventos.length = 0;
s.veiculo('P', { acao: 'destravar' });
ok(j.destrava?.k === 'carrinho', 'a pé perto do carrinho: destrava o carrinho');
correr(DESTRAVAR.barra + 1);
{ const c = j.prog.carrinho.chao, d = Math.hypot(c.x - cx, c.z - cz);
  ok(ev('feito') && d >= DESTRAVAR.min - 0.01 && d <= DESTRAVAR.raio + 0.01, `carrinho foi ${d.toFixed(1)} m`);
  ok(fundo(c.x, c.z) === 0, 'carrinho em terra');
  ok(j.prog.carrinho.packs.length === 2, 'os 2 packs continuam no carrinho'); }
ok(j.prog.destravaAte.carrinho > Date.now() && j.prog.destravaAte.navio === 0, 'recarga é por veículo');

// ---- navio no MAR, na costa perto do cais (André 2026-12-17, app 5065: "só fica dizendo que não há lugar pra destravar").
// O mar fica fora do mapa andável (dentroDoMapa = terra): a busca recusava todo lugar no mar ----
{
  const cais = s.mapa.cais.filter((c) => !c.de);
  let n = 0, achou = 0;
  for (const c of cais) for (let k = 0; k < 80; k++) {
    const a = k * 0.47, r = 15 + (k % 10) * 5, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, f0 = fundo(x, z);
    if (f0 < 0.8 || f0 > 2.2) continue;
    let terra = false; for (let b = 0; b < 8; b++) if (fundo(x + Math.sin(b * 0.785) * 9, z + Math.cos(b * 0.785) * 9) === 0) terra = true;
    if (!terra) continue;
    n++; const q = s.livreNavio(j, { x, z, ry: a }); if (q && Math.hypot(q.x - x, q.z - z) <= DESTRAVAR.raio + 0.01) achou++;
  }
  ok(n >= 10 && achou === n, `navio no mar perto dos cais: ${achou} de ${n} lugares de costa acham onde destravar`);
}
