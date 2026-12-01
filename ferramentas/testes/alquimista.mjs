// Alquimista (André 2026-11-09): junta catalisadores de uma raridade + ouro e faz 1 da raridade de cima. Até Mítico, com chance de falha (2026-12-01).
// Uso: node ferramentas/testes/alquimista.mjs
import { Simulacao, MAPA_CLAREIRA, CATALISADOR, contar } from '../../shared/index.js';
import './_tudo-aberto.mjs'; // progressão (2026-11-10): este teste não é sobre a névoa nem a trava de nível
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const S = CATALISADOR.sintese, npc = MAPA_CLAREIRA.npcs.find((n) => n.id === S.npc);
ok(npc && npc.acoes.includes('alquimia'), 'a alquimista está na vila com a ação alquimia');
ok(S.custo[4] && S.ate === 4, 'Mítico tem receita (André 2026-12-01)');
ok(S.falha[2] === 0 && S.falha[3] > 0 && S.falha[4] > S.falha[3], 'Épico nunca falha; Lendário e Mítico podem falhar');
const sorte = (v, f) => { const r0 = Math.random; Math.random = () => v; try { f(); } finally { Math.random = r0; } };
const nova = (perto = true) => {
  const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('C', 'Cris');
  j.criando = false; j.morto = false;
  if (perto) { j.x = npc.x + 1; j.z = npc.z; }
  const ev = []; const e0 = s.evento.bind(s); s.evento = (e) => { ev.push(e); e0(e); };
  return { s, j, M: j.prog.mochila, p: j.prog, ev };
};
const E = S.custo[2], L = S.custo[3];
{ // Selo Épico com Selos Raros
  const { s, M, p } = nova();
  M.fill(null); M[0] = { k: 'selo_raro', n: E.n * 2 + 1 }; p.ouro = E.ouro * 2 + 5;
  s.item('C', { acao: 'sintetizar', k: 'selo_epico' });
  ok(contar(M, 'selo_epico') === 1 && contar(M, 'selo_raro') === E.n + 1 && p.ouro === E.ouro + 5, '1 Selo Épico gasta os Raros e o ouro');
  s.item('C', { acao: 'sintetizar', k: 'selo_epico', n: 20 });
  ok(contar(M, 'selo_epico') === 2 && contar(M, 'selo_raro') === 1 && p.ouro === 5, 'máximo: para quando acaba catalisador/ouro');
  s.item('C', { acao: 'sintetizar', k: 'selo_epico' });
  ok(contar(M, 'selo_epico') === 2, 'sem material não faz nada');
}
{ // Runa Lendária com Runas Épicas; Runa não vira Selo
  const { s, M, p } = nova();
  M.fill(null); M[0] = { k: 'runa_epica', n: L.n }; M[1] = { k: 'selo_epico', n: L.n }; p.ouro = L.ouro;
  sorte(0.99, () => s.item('C', { acao: 'sintetizar', k: 'runa_lendaria' }));
  ok(contar(M, 'runa_lendaria') === 1 && contar(M, 'runa_epica') === 0 && contar(M, 'selo_epico') === L.n && p.ouro === 0, 'Runa Lendária usa só Runas Épicas');
}
{ // Lendário que falha: perde catalisadores e ouro
  const { s, M, p, ev } = nova();
  M.fill(null); M[0] = { k: 'runa_epica', n: L.n * 2 }; p.ouro = L.ouro * 2;
  sorte(0, () => s.item('C', { acao: 'sintetizar', k: 'runa_lendaria' }));
  ok(contar(M, 'runa_lendaria') === 0 && contar(M, 'runa_epica') === L.n && p.ouro === L.ouro, 'falhou: perde as Épicas e o ouro');
  ok(ev.some((e) => e.t === 'aviso' && /falhou/.test(e.texto)), 'avisa que falhou');
}
{ // Mítico: 10 Lendários + ouro, quase sempre falha; Raro não tem receita
  const { s, M, p } = nova(), Mi = S.custo[4];
  M.fill(null); M[0] = { k: 'selo_lendario', n: 50 }; p.ouro = 1e7;
  sorte(0.999, () => s.item('C', { acao: 'sintetizar', k: 'selo_mitico' }));
  ok(contar(M, 'selo_mitico') === 1 && contar(M, 'selo_lendario') === 50 - Mi.n && p.ouro === 1e7 - Mi.ouro, 'Selo Mítico sai da alquimista');
  sorte(0.5, () => s.item('C', { acao: 'sintetizar', k: 'selo_mitico', n: 2 }));
  ok(contar(M, 'selo_mitico') === 1 && contar(M, 'selo_lendario') === 50 - Mi.n * 3, 'Mítico falhou: perde os Lendários');
  s.item('C', { acao: 'sintetizar', k: 'selo_raro' });
  ok(contar(M, 'selo_raro') === 0, 'Raro não se sintetiza');
}
{
  const { s, M, p, j } = nova(false);
  j.x = npc.x + 30; j.z = npc.z;
  M.fill(null); M[0] = { k: 'selo_raro', n: 10 }; p.ouro = 1e5;
  s.item('C', { acao: 'sintetizar', k: 'selo_epico' });
  ok(contar(M, 'selo_epico') === 0, 'longe da alquimista não faz');
}
