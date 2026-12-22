// Avisos de bases juntos (André 2026-12-22, boss: passo de 783 ms no servidor e 1,6 s no app): na virada da hora cada
// cidade com farm chamava avisarBases, e cada chamada refazia e gravava todas as bases e avisava todo app. Agora o
// passoCidades junta: no máximo UM aviso no fim, com tudo o que mudou. Sem rede.
// Uso: node ferramentas/testes/bases-aviso-junto.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
let refeitas = 0, gravadas = 0;
const r0 = s.refazerBases, g0 = s.salvarBases;
s.refazerBases = function (...a) { refeitas++; return r0.apply(this, a); };
s.salvarBases = function (...a) { gravadas++; return g0.apply(this, a); };
// dentro do bloco: 5 avisos viram 1, no fim
refeitas = 0;
const r = s.juntarAvisosBases(() => { for (let i = 0; i < 5; i++) s.avisarBases(); return 7; });
ok(r === 7, 'o bloco devolve o que a função devolveu');
ok(refeitas === 1, `5 avisos no bloco = 1 refazer (${refeitas})`);
refeitas = 0; s.juntarAvisosBases(() => {});
ok(refeitas === 0, 'bloco sem aviso: nada refeito');
// bloco dentro de bloco: o de fora avisa uma vez
refeitas = 0; s.juntarAvisosBases(() => { s.avisarBases(); s.juntarAvisosBases(() => s.avisarBases()); s.avisarBases(); });
ok(refeitas === 1, `bloco dentro de bloco = 1 refazer (${refeitas})`);
// erro no meio: o aviso sai mesmo assim e o bloco não fica preso
refeitas = 0; try { s.juntarAvisosBases(() => { s.avisarBases(); throw new Error('x'); }); } catch { /* esperado */ }
ok(refeitas === 1 && !s._basesAdiadas, 'erro no meio: o aviso sai e o bloco solta');
refeitas = 0; s.avisarBases();
ok(refeitas === 1, 'fora do bloco: avisa na hora, como antes');
// a virada da hora com todas as cidades: no máximo um aviso
s.passoCidades(Date.now()); // a primeira vez põe o Armazém que falta (uma vez só na vida da cidade, refaz na hora)
const agora = Date.now();
for (const B of Object.values(s.basesCla)) { const C = s.cidadeDe(B); if (C) { delete C.gov; C.t = agora - 3 * 3600e3; } }
s.horaCidade = () => true; // toda cidade com obra pronta nesta hora: cada uma pede o seu aviso
refeitas = 0; gravadas = 0;
s.passoCidades(agora);
ok(refeitas === 1 && gravadas <= 2, `virada da hora de ${Object.keys(s.basesCla).length} cidades: ${refeitas} refazer, ${gravadas} gravação`);
