// (sem IA desde 2026-12-23: saíram as partes da ficha da IA) Achados da ronda de 2026-11-17 (chat do André com a Cecília): pedido repetido, "Tô montando no lobo" repetido,
// "morreu também?" sem saber que caiu, e barquinho "não consigo".
// Sem rede. Uso: node ferramentas/testes/cecilia-ronda.mjs
import { Simulacao, MAPA_CLAREIRA, HISTORIA } from '../../shared/index.js';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === '@rpg/shared' ? { url: ${JSON.stringify(new URL('../../shared/index.js', import.meta.url).href)}, shortCircuit: true } : n(s, c); }`));
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
for (const x of s.amigosIa) x.amigaEntrar('andre', true); s.passo(0.05);
const c = s.amigosIa.find((x) => x.AMIGA.id === 'cecilia'), a = c.amiga;
// 2) "Tô montando no lobo" no máximo 1 vez a cada 10 min
{
  const falas = []; const d0 = c.dizerAmiga.bind(c); c.dizerAmiga = (t, ...r) => { if (c.AMIGA.chat.falas.aCaminho.includes(t)) falas.push(t); return d0(t, ...r); };
  const L = c.AMIGA.chat.falas.aCaminho, ia = a.ia;
  void L; a.time = null; j.x = a.x + 400; j.z = a.z;
  for (let k = 0; k < 3; k++) { ia.viagem = null; ia.vir = null; s.tempo += 130; c.longeAmiga(a, j, Math.hypot(j.x - a.x, j.z - a.z), 0.05); }
  ok(falas.length === 1, `em 6 min de viagem só um "a caminho" (${falas.length})`);
  c.dizerAmiga = d0;
}
// 4) a ficha diz que ela caiu
{
  a.morto = true; a.ia.caiu = false; c.cabecaAmiga(0.05);
  let ctx = c.contextoAmiga('andre');
  ok(ctx.morta && ctx.caiuHa === 0, 'caída agora: a ficha diz');
  a.morto = false; s.tempo += 180; ctx = c.contextoAmiga('andre');
  ok(!ctx.morta && ctx.caiuHa === 3, 'renasceu: a ficha diz que caiu há 3 min');
}
// 5) barquinho: ela sabe que pode fazer
{
  const ctx = c.contextoAmiga('andre');
  ok(/dá para fazer/.test(ctx.barco) && /lenha/.test(ctx.barco), `barquinho na ficha: ${ctx.barco}`);
}
