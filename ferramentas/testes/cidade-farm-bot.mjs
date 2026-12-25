// O líder bot colhe o farm dos prédios da cidade para o Baú do Clã (André 2026-12-25: "pode consertar... tanto do bot líder quanto do
// Keingeam"): os prédios paravam cheios em 50 porque a colheita procurava o baú no lugar errado. Vale igual para todo clã bot.
// Uso: node ferramentas/testes/cidade-farm-bot.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE } from '../../shared/index.js';
import { contar } from '../../shared/progresso.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null); s.passoBasesNpc();
s.obraBotCidade = () => false; // as obras gastam do mesmo baú e têm o teste delas (cidade-totem)
const T = CIDADE.farm.teto, clas = CLAS_NPC.filter((C) => s.baseDoClaNpc(C)), prep = [];
for (const C of clas) {
  const E = s.clasNpc[C.id], Cd = s.cidadeDe(s.baseDoClaNpc(C)); delete Cd.gov;
  Cd.pr = [{ t: 'lenhador', lx: 20, lz: 0, r: 0, ac: T }, { t: 'pedreira', lx: -20, lz: 0, r: 0, mat: 'minerio_ferro', ac: 7 }, { t: 'celeiro', lx: 0, lz: 24, r: 0, obra: 3, ac: 5 }];
  E.bau = Array(60).fill(null); prep.push([C, E, Cd]);
}
s.passoCidadesNpc(Date.now());
ok(prep.every(([, E, Cd]) => contar(E.bau, 'lenha') === T && contar(E.bau, 'minerio_ferro') === 7 && !Cd.pr[0].ac && !Cd.pr[1].ac), `${prep.length} clãs bot: o farm foi para o Baú do Clã e o prédio volta a juntar`);
ok(prep.every(([, E, Cd]) => Cd.pr[2].ac === 5 && !contar(E.bau, 'tecido')), 'prédio em obra não é colhido');
const [, E, Cd] = prep[0], L = CIDADE.farm.bauBot;
for (let i = 0; i < 10; i++) { Cd.pr[0].ac = T; s.passoCidadesNpc(Date.now()); }
ok(contar(E.bau, 'lenha') === L && Cd.pr[0].ac === T, `para em ${L} do item no baú, e o resto espera no prédio (${contar(E.bau, 'lenha')}, ${Cd.pr[0].ac})`);
E.bau.forEach((_, i) => { E.bau[i] = { k: 'pedra', n: 1 }; }); E.bau[0] = { k: 'lenha', n: 45 }; Cd.pr[0].ac = 30;
s.passoCidadesNpc(Date.now());
ok(contar(E.bau, 'lenha') + Cd.pr[0].ac === 75, 'baú cheio: só entra o que cabe, nada se perde');
const ret = s.retratoClasNpc().find((c) => c.id === prep[0][0].id).cidade;
ok(ret.junto.lenhador === Cd.pr[0].ac && ret.bau.lenha === contar(E.bau, 'lenha'), 'o diagnóstico mostra o que falta colher e o que tem no baú');
