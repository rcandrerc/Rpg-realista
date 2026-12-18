// Passeio do bot que mora longe (2026-12-01, foto do servidor: o Kael, líder Geada com a casa na base dele a ~660 m,
// sorteava um ponto da praça da Clareira para passear, atravessava o mapa e ficava lá brigando com o Dario). Quem mora
// longe da praça passeia em volta da própria casa.
// Uso: node ferramentas/testes/passeio-casa-longe.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada2'), L = s.liderNpc(C), x = s.amigosIa.find((o) => o.amiga === L);
s.passoBasesNpc();
const Lt = x.loteDaAmiga(true);
ok(!!Lt, 'o líder tem lote na base');
let alvos = 0, praca = 0;
x.plantioDiaFaltaAmiga = () => 0; x.grindAcabouAmiga = () => true; x.temTarefaAmiga = () => false; x.movelForaAmiga = () => null;
x.AMIGA.casa = []; x.AMIGA.horta = { w: 0, d: 0, x: 0, z: 0 }; x.modoLivreAmiga = () => true;
for (let i = 0; i < 200; i++) {
  L.ia.av = null; L.ia.fase = 'pensar'; L.ia.ate = 0; L.trava = 0;
  x.cabecaAmiga(0.05);
  const r = L.ia.rota; if (L.ia.fase !== 'andar' || !r?.length) continue;
  alvos++; const f = r[r.length - 1]; if (Math.hypot(f.x, f.z) < 150) praca++;
}
ok(alvos > 20, `passeou (${alvos} vezes)`);
ok(praca === 0, `nunca na praça da Clareira (${praca})`);
