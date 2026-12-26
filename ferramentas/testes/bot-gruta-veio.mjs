// Bot indo ao veio de dentro da gruta e saindo dela: pela boca (simulado de guerra 26/12: subia o morro em cima do cristal e
// raspava lá por horas; solto dentro do túnel, andava contra a rocha). Uso: node ferramentas/testes/bot-gruta-veio.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, MINA } from '../../shared/index.js';
import { TUNEIS, pontoDoTunel } from '../../shared/caverna.js';
import { relevo } from '../../shared/relevo.js';
console.warn = () => {};
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALHOU') + ' ' + m); if (!c) falhas++; };
const s = new Simulacao(MAPA_CLAREIRA), p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 });
Object.assign(p, { criando: false, x: -900, z: -900 });
const ctx = s.amigosIa.find((x) => x.AMIGA.id === 'dario'); ctx.amigaEntrar('P', false);
const j = ctx.amiga, DT = 0.25; j.prog.nivel = 80;
let alvo, chegou; ctx.cabecaAmiga = function (dt) { j.ia.fase = 'pensar'; if (this.irLongeAmiga(j, alvo.x, alvo.z, dt ?? DT)) chegou = true; };
const anda = (seg, fim) => { chegou = false; for (let t = 0; t < seg; t += DT) { j.vida = j.vidaMax; s.inimigos = []; s.passo(DT); if (fim()) return t; } return null; };
for (const M of MINA.filter((m) => m.tunel)) {
  const T = TUNEIS.find((t) => t.def?.id === M.tunel), a = T.amostras[0], de = { x: a.x - a.dx * 25, z: a.z - a.dz * 25 };
  const no = [...s.coletaveis.values()].find((v) => v.mina === M.id);
  Object.assign(j, { ...de, y: s.terreno.altura(de.x, de.z), vy: 0, chao: true, veiculo: null, montado: null, vila: null, esc: null, trava: 0 }); Object.assign(j.ia, { viagem: null, destrava: null, praia: null, voo: null, outraTerra: false });
  alvo = no; const t = anda(120, () => Math.hypot(j.x - no.x, j.z - no.z) < 3 && Math.abs(j.y - no.y) < 3);
  ok(t != null, `${M.nome}: chega no veio por dentro (${t == null ? `parou em ${j.x.toFixed(0)},${j.y.toFixed(0)},${j.z.toFixed(0)}` : `${t.toFixed(0)} s`})`);
  const q = pontoDoTunel(T.amostras.at(-1).s - 3, 0, T); Object.assign(j, { x: q.x, z: q.z, y: q.y, vy: 0, chao: true, esc: null, trava: 0 }); Object.assign(j.ia, { viagem: null, destrava: null, praia: null, voo: null, outraTerra: false });
  alvo = { x: a.x - a.dx * 40, z: a.z - a.dz * 40 };
  const f = anda(60, () => Math.hypot(j.x - alvo.x, j.z - alvo.z) < 8 && relevo(j.x, j.z) - j.y < 3);
  ok(f != null, `${M.nome}: sai do fundo do túnel (${f == null ? `parou em ${j.x.toFixed(0)},${j.y.toFixed(0)},${j.z.toFixed(0)}` : `${f.toFixed(0)} s`})`);
}
console.log(falhas ? `${falhas} falha(s)` : 'tudo certo'); process.exit(falhas ? 1 : 0);
