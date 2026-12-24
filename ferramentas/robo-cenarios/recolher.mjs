// Confere o recolhimento das cidades (server/recolher-cidades.js, André 2026-12-24) numa cópia do banco, antes de ligar no
// servidor de verdade: nenhuma cidade, prédio, móvel, baú ou pack se perde; quem está no PvP ou no Nv 1 e 2 fica igual; todo
// líder bot recoloca; e a cidade de jogador guardada volta inteira. O log do Actions é público: aqui só saem contagens,
// nunca nome, conta ou lugar (o console das regras fica calado durante a conta).
// Uso: conferirRecolher(<pasta com contas.db>, (ok, texto) => ...)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC } from '../../shared/index.js';
import { lugarRisco, motivoZonaCidade, zonaCidade, retPredio } from '../../shared/cidade.js';
import { Contas } from '../../server/contas.js';
import { recolherCidades, saiDoChao, foraDoLimite } from '../../server/recolher-cidades.js';

// a mesma ordem do server/index.js
function subir(contas) {
  const s = new Simulacao(MAPA_CLAREIRA);
  s.carregarLotes(contas.lotes());
  s.carregarClasNpc(contas.lerMundo('clas_npc'));
  s.carregarBases(contas.lerMundo('bases_cla')); s.aoBases = (e) => contas.gravarMundo('bases_cla', e);
  s.carregarPacksBase(contas.lerMundo('packs_base'));
  return s;
}
const todas = (s) => ({ ...s.basesCla, ...(s.basesGuardadas || {}) });
// o que a cidade tem, sem o lugar: prédios (no chão ou guardados) por tipo, reforço e farm (o da cidade bot além do limite sai)
const predios = (B) => [...(B.cidade?.pr || []).filter((p) => B.k[0] !== 'n' || !foraDoLimite(B, p)), ...(B.cidade?.gd || [])].map((p) => JSON.stringify([p.t, p.ac ?? 0, p.mat ?? 0])).sort().join();
const armazem = (B) => JSON.stringify([B.nv, B.cidade?.arm, B.cidade?.mor, B.cidade?.esp]);
// o lote da cidade, sem o lugar: móveis, Baú do Clã, baús e fornalhas
const lotes = (s, k) => JSON.stringify([...(s.lotes || []), ...(s.lotesGuardados || [])].filter(([, L]) => L.def.baseK === k).map(([id, L]) => [id, L.pecas.map((p) => [p.id, p.k]), L.bauCla, L.bau, L.baus, L.fornos, Object.keys(L.horta || {}).length]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
const packs = (s, k) => [...(s.packsChao || []), ...(s.packsGuardados || [])].filter((o) => o.fica && o.bk === k).length;
const inteira = (s, k, B) => ({ predios: predios(B), armazem: armazem(B), lotes: lotes(s, k), packs: packs(s, k) });
const igual = (a, b) => ['predios', 'armazem', 'lotes', 'packs'].filter((c) => a[c] !== b[c]);

export function conferirRecolher(dados, diz) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'recolher-')), cala = ['log', 'warn', 'error'].map((k) => [k, console[k]]);
  const fala = (ok, texto) => { for (const [k, f] of cala) console[k] = f; diz(ok, texto); for (const [k] of cala) console[k] = () => {}; };
  try {
    { const db = new DatabaseSync(path.join(dados, 'contas.db')); db.prepare('VACUUM INTO ?').run(path.join(pasta, 'contas.db')); db.close(); }
    for (const [k] of cala) console[k] = () => {};
    const contas = new Contas({ pasta, verificar: async () => null }), s = subir(contas);
    const B0 = todas(s), chaves = Object.keys(B0), sai = chaves.filter((k) => saiDoChao(B0[k]));
    const jog = (l) => l.filter((k) => k[0] !== 'n').length, foto = Object.fromEntries(chaves.map((k) => [k, JSON.stringify([B0[k].x, B0[k].z, B0[k].nv, B0[k].cidade])]));
    const antes = Object.fromEntries(chaves.map((k) => [k, inteira(s, k, B0[k])])), bau = JSON.stringify(Object.values(s.clasNpc || {}).map((E) => [E.id, E.nv, E.cofre, E.bau]));
    fala(chaves.length > 0, `mundo com ${chaves.length} cidades (${jog(chaves)} de jogador); vão ser recolhidas: ${sai.length} (${jog(sai)} de jogador, ${sai.length - jog(sai)} de clã bot)`);
    // quanto do terreno está em uso (André escolhendo o raio final da cidade): prédio com algum canto além de tantos metros do centro
    const canto = (p) => { const R = retPredio(0, 0, p); return R ? Math.max(...[R.x0, R.x1].flatMap((x) => [R.z0, R.z1].map((z) => Math.hypot(x, z)))) : 0; };
    const alem = (m) => { let c = 0, cj = 0, p = 0, pj = 0; for (const k of chaves) { const q = (B0[k].cidade?.pr || []).filter((o) => canto(o) > m).length; if (!q) continue; c++; p += q; if (k[0] !== 'n') { cj++; pj += q; } } return `além de ${m} m: ${p} prédios em ${c} cidades (de jogador: ${pj} em ${cj})`; };
    fala(true, `prédios no chão: ${chaves.reduce((t, k) => t + (B0[k].cidade?.pr?.length || 0), 0)}; ${[38, 40, 45, 50].map(alem).join('; ')}`);
    const todasAntes = structuredClone(B0);
    const n = recolherCidades(contas, s, true), B1 = todas(s);
    fala(n === sai.length, `recolheu ${n}`);
    fala(chaves.every((k) => B1[k]), `nenhuma cidade sumiu (${chaves.filter((k) => B1[k]).length} de ${chaves.length})`);
    const fica = chaves.filter((k) => !sai.includes(k)), mexeu = fica.filter((k) => !s.basesCla[k] || JSON.stringify([s.basesCla[k].x, s.basesCla[k].z, s.basesCla[k].nv, s.basesCla[k].cidade]) !== foto[k] || igual(antes[k], inteira(s, k, s.basesCla[k])).length);
    fala(!mexeu.length, `as outras ${fica.length} ficaram iguais: ${fica.length - mexeu.length}`);
    // a do André pelo nome do herói dele, o mesmo que o server/index.js já usa
    const dele = chaves.filter((k) => k[0] !== 'n' && B0[k].nomeDono === 'Yukmei');
    fala(dele.length > 0 && dele.every((k) => fica.includes(k) && !mexeu.includes(k)), dele.length ? `a cidade do André (Nv ${dele.map((k) => B0[k].nv)}, zona ${dele.map((k) => zonaCidade(B0[k].x, B0[k].z))}): ${dele.every((k) => fica.includes(k) && !mexeu.includes(k)) ? 'não foi mexida' : 'foi recolhida ou mudou'}` : 'a cidade do André não foi achada pelo nome do herói');
    const bots = sai.filter((k) => k[0] === 'n'), bemBot = bots.filter((k) => s.basesCla[k] && !motivoZonaCidade(B0[k].nv, s.basesCla[k].x, s.basesCla[k].z));
    fala(bemBot.length === bots.length, `líderes bot que recolocaram em lugar permitido: ${bemBot.length} de ${bots.length}`);
    { const nB = chaves.filter((k) => k[0] === 'n'), alemDo = (B) => (B?.cidade?.pr || []).filter((p) => foraDoLimite(B, p)).length, tot = (O) => nB.reduce((t, k) => t + alemDo(O[k]), 0);
      fala(tot(s.basesCla) === 0, `prédios de clã bot fora do limite: ${tot(todasAntes)} antes, ${tot(s.basesCla)} depois`); }
    fala(CLAS_NPC.every((C) => !B0['n' + C.id] || s.basesCla['n' + C.id]), 'todo clã bot tem a cidade no mundo');
    const conta = (sim, quais, B) => { const ruins = {}; for (const k of quais) for (const c of B[k] ? igual(antes[k], inteira(sim, k, B[k])) : ['cidade']) ruins[c] = (ruins[c] | 0) + 1; return ruins; };
    const diff = (r) => (Object.keys(r).length ? ' | diferente: ' + Object.entries(r).map(([k, v]) => `${k} em ${v}`).join(', ') : '');
    let r = conta(s, sai, B1); fala(!Object.keys(r).length, `prédios, armazém, móveis, baús e packs das recolhidas: tudo igual${diff(r)}`);
    fala(JSON.stringify(Object.values(s.clasNpc || {}).map((E) => [E.id, E.nv, E.cofre, E.bau])) === bau, 'cofre e Baú do Clã dos clãs bot iguais');
    fala(fs.existsSync(path.join(pasta, 'copias')) && fs.readdirSync(path.join(pasta, 'copias')).some((f) => f.startsWith('antes-recolher')), 'cópia de segurança feita antes');
    // reinício e cada jogador recolocando
    const s2 = subir(contas); r = conta(s2, chaves, todas(s2));
    fala(!Object.keys(r).length, `depois de reiniciar, tudo igual nas ${chaves.length}${diff(r)}`);
    const jogs = sai.filter((k) => k[0] !== 'n'); let achou = 0;
    for (const k of jogs) { const B = s2.basesGuardadas?.[k], p = B && lugarRisco(B.x, B.z, B.raca, Object.values(s2.basesCla)); if (p && s2.recolocarBase(k, p.x, p.z)) achou++; }
    r = conta(s2, jogs, s2.basesCla);
    fala(achou === jogs.length && !Object.keys(r).length, `cidades de jogador que voltam inteiras ao recolocar: ${achou} de ${jogs.length}${diff(r)}`);
  } finally { for (const [k, f] of cala) console[k] = f; fs.rmSync(pasta, { recursive: true, force: true }); }
}
