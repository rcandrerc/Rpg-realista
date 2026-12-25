// Cidade evoluída não fica na zona segura (André 2026-12-24: "depois que eu evoluo eu volto para a área PVE. E eu não quero
// que isso aconteça") e as que o mapa novo deixou lá são recolhidas uma vez ("cada um escolhe onde quer colocar, de graça...
// se tiver alguém já na base PVP, você deixa lá"). Num banco de verdade (server/contas.js):
// (1) recolhe todas as de clã bot (o prédio além do limite sai) e as de jogador Nv 3+ da zona segura; as outras de jogador não mudam; cópia do banco antes; uma vez só;
// (2) todos os líderes bot recolocam sozinhos em lugar válido, do Nv 3 ao 5 no PvP, sem nada fora do limite;
// (3) guardada passa por reinício e pela entrada do dono; sem Bônus do clã e sem subir de nível;
// (4) o dono recoloca de graça e ela volta montada: prédios, ruas, móveis, Baú do Clã e packs; na zona segura não deixa.
// Uso: node ferramentas/testes/cidade-evoluida-pvp.mjs
import './_relogio-fixo.mjs';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE, CLA } from '../../shared/index.js';
import { acharLugarBase, estradaNoRet, motivoBase } from '../../shared/base.js';
import { zonaFechadaEm } from '../../shared/historia.js';
import { zonaCidade, prediosDaEra, motivoZonaCidade, retPredio } from '../../shared/cidade.js';
import * as BANCO from '../../server/contas.js';
import { recolherCidades, saiDoChao, foraDoLimite, CHAVE } from '../../server/recolher-cidades.js';
import { conferirRecolher } from '../robo-cenarios/recolher.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cidades-')), contas = new BANCO.Contas({ pasta, verificar: async () => null });
const predios = (n) => [...prediosDaEra(n - 1), ...Array(CIDADE.eras[n - 1].subir.casas).fill('casa')].map((t, i) => ({ t, lx: -36 + (i % 7) * 12, lz: i < 7 ? 24 : -24, r: 0 }));
const foto = (B) => JSON.stringify([B.x, B.z, B.nv, B.cidade]);
// o servidor subindo: a mesma ordem do server/index.js
const subir = () => {
  const s = new Simulacao(MAPA_CLAREIRA);
  s.carregarLotes(contas.lotes());
  s.carregarClasNpc(contas.lerMundo('clas_npc')); s.aoClasNpc = (e) => contas.gravarMundo('clas_npc', e);
  s.carregarBases(contas.lerMundo('bases_cla')); s.aoBases = (e) => contas.gravarMundo('bases_cla', e);
  s.carregarPacksBase(contas.lerMundo('packs_base'));
  return s;
};
const gravar = (s) => { for (const l of s.lotesParaSalvar()) contas.salvarLote(l); { const v = s.packsBaseParaSalvar(); if (v) contas.gravarMundo('packs_base', v); } s.salvarBases(); s.salvarClasNpc?.(); };
const entrar = (s, id, conta, cla) => { s.adicionarJogador(id, { nome: id, raca: 'chama' }); const j = s.jogadores.get(id); j.conta = conta; j.nome = id; j.criando = false; j.prog.nivel = 40; j.prog.ouro = 1e6; if (cla) j.prog.cla = cla; return j; };

// ---------- o mundo de antes: 12 clãs bot (Nv 3, 4 e 5; um Nv 2) e 3 jogadores (Nv 4 e Nv 2 na zona segura, Nv 3 no PvP)
const s0 = subir(); s0.passoBasesNpc();
const bots = CLAS_NPC.map((C, i) => ({ C, k: 'n' + C.id, nv: i === 11 ? 2 : 3 + (i % 3) }));
for (const o of bots) { const B = s0.basesCla[o.k]; s0.clasNpc[o.C.id].nv = B.nv = o.nv; const Cd = s0.cidadeDe(B); delete Cd.gov; Cd.pr = [...predios(o.nv), { t: 'casa', lx: 55, lz: 0, r: 0 }]; }
const fundar = (id, conta, nv, filtro) => {
  const j = entrar(s0, id, conta); s0.cla(id, { acao: 'fundar', nome: 'Cla ' + id });
  const p = acharLugarBase(-6, 1, 'chama', Object.values(s0.basesCla), 1600, filtro); s0.cla(id, { acao: 'base', x: p.x, z: p.z });
  const B = s0.baseDe(j); B.nv = j.prog.cla.nv = nv; const Cd = s0.cidadeDe(B); delete Cd.gov; Cd.pr = predios(nv); return { j, B };
};
const seg = (x, z) => zonaCidade(x, z) === 'segura', pvpAberto = (x, z) => zonaCidade(x, z) === 'pvp' && !zonaFechadaEm({ nivel: 40, raca: 'chama', hist: {} }, x, z);
const A = fundar('Ana', 'c1', 4, seg), N = fundar('Novato', 'c2', 2, seg), P = fundar('Pedro', 'c3', 3, pvpAberto);
A.B.cidade.chao = [[6, 18, 1], [7, 18, 2]]; A.B.cidade.pin = [[10, 10, 3]]; A.B.cidade.pr.find((p) => p.t === 'lenhador').ac = 7;
P.B.nomeDono = 'Yukmei'; // o herói do André: a conferência confere a cidade dele pelo nome
s0.refazerBases();
{ const L = s0.loteDaConta('c1'); ok(!!L, 'a Ana tem o lote do líder na cidade');
  L.pecas = [{ id: 'p1', k: 'palete', x: A.B.x + 5, z: A.B.z + 40, r: 0, lote: L.def.id }]; L.bauCla = Array(CLA.bauCla).fill(null); L.bauCla[0] = { k: 'lenha', n: 33 }; s0.lotesMudados.add(L.def.id);
  s0.packsChao = [{ k: 'lenha', ox: 0, oz: 0, o: 'clareira', q: 1, x: A.B.x + 5, z: A.B.z + 40, fica: 1, bk: A.B.k, pal: 'p1', sl: 0, fim: Infinity, g: 'g1' }]; }
gravar(s0);
const antes = Object.fromEntries(Object.values(s0.basesCla).map((B) => [B.k, { f: foto(B), x: B.x, z: B.z, pr: B.cidade.pr.length, dentro: B.cidade.pr.filter((p) => !foraDoLimite(B, p)).length }]));
const recolhe = Object.values(s0.basesCla).filter(saiDoChao).map((B) => B.k);
ok(recolhe.length === 13 && recolhe.includes('jc1'), `saem as 12 de bot e a da Ana (${recolhe.length})`);

// a conferência que roda na cópia do save de verdade (robôs de cenário), neste banco
conferirRecolher(pasta, (bom, texto) => ok(bom, 'conferência: ' + texto));

// ---------- (1) a atualização
const s = subir(); const t0 = performance.now(), n = recolherCidades(contas, s, true); console.log(`   levou ${Math.round(performance.now() - t0)} ms`);
ok(n === 13, `recolheu as 13 (${n})`);
ok(fs.existsSync(path.join(pasta, 'copias', `antes-${CHAVE}.db`)) && contas.lerMundo('bases_cla_antes_recolher')?.jc1?.x === antes.jc1.x, 'cópia inteira do banco e o estado das bases de antes guardados');
for (const [k, q] of [['jc2', 'Nv 2 do jogador na zona segura'], ['jc3', 'Nv 3 do jogador no PvP']]) ok(s.basesCla[k] && s.basesCla[k].x === antes[k].x && s.basesCla[k].z === antes[k].z, `${q}: ficou onde estava`);
ok(!s.basesCla.jc1 && s.basesGuardadas.jc1 && !s.lotes.get('qjc1_1'), 'a da Ana saiu do mundo com o lote e espera guardada');
// ---------- (2) os líderes bot
for (const o of bots) {
  const B = s.basesCla[o.k]; if (!B) { ok(false, `${o.C.n} (Nv ${o.nv}) não recolocou a cidade`); continue; }
  const m = motivoBase(B.x, B.z, B.raca, Object.values(s.basesCla).filter((q) => q !== B));
  ok((zonaCidade(B.x, B.z) === 'pvp' || o.nv < 3) && !m && B.cidade.pr.length + (B.cidade.gd?.length || 0) === antes[o.k].dentro && !B.cidade.pr.some((p) => foraDoLimite(B, p)) && B.nv === o.nv, `${o.C.n} (Nv ${o.nv}) recolocou em ${B.x}, ${B.z}: ${B.cidade.pr.length} prédios no chão, ${B.cidade.gd?.length || 0} guardados${m ? ' | ' + m : ''}`);
}
ok(Object.values(s.basesCla).every((B) => (B.cidade?.pr || []).every((p) => !estradaNoRet(retPredio(B.x, B.z, p)))), 'nenhum prédio em cima da estrada');
ok(s.retratoClasNpc().every((K) => K.cidade && (K.nv < 3 || K.cidade.zona === 'pvp') && K.cidade.usa <= K.cidade.raio), 'o diagnóstico dos clãs bot mostra a cidade no chão, na zona certa e dentro do limite');
gravar(s);
// ---------- (3) reinício
const s2 = subir(); ok(recolherCidades(contas, s2, true) === 0, 'reiniciou: não recolhe de novo');
const claAna = A.j.prog.cla, a = entrar(s2, 'Ana', 'c1', claAna);
s2.carregarLotes([contas.lotes().find((l) => l.dono === 'c1')]); s2.eventos = []; s2.enviarLotes('Ana');
ok(!s2.baseDe(a) && s2.basesGuardadas.jc1 && ![...s2.lotes.values()].some((L) => L.dono === 'c1'), 'guardada depois do reinício e da entrada do dono, sem lote solto no mundo');
ok(s2.eventos.some((e) => e.t === 'aviso' && /guardada/.test(e.texto)), 'o dono é avisado ao entrar');
ok(!s2.packsChao?.some((o) => o.fica) && s2.packsBaseParaSalvar() === null, 'os packs do palete esperam guardados e continuam no banco');
ok(!s2.bonusCla(a) && s2.claInfo(a).baseRec === 1 && !s2.claInfo(a).base, 'guardada: sem Bônus do clã, e o painel sabe');
s2.eventos = []; s2.cla('Ana', { acao: 'melhorar' }); ok(claAna.nv === 4 && s2.eventos.some((e) => /antes de subir/.test(e.texto || '')), 'não sobe de nível com a cidade guardada');
for (let i = 0; i < 40; i++) s2.passo(0.05);
s2.passoCidades(); s2.passoBasesNpc();
// ---------- (4) o dono recoloca
const outras = () => Object.values(s2.basesCla);
const zs = acharLugarBase(-6, 1, 'chama', outras(), 1600, seg), zp = acharLugarBase(-6, 1, 'chama', outras(), 1600, pvpAberto);
ok(!!zs && !!zp, `há lugar nas duas zonas (${zs?.x}, ${zs?.z} e ${zp?.x}, ${zp?.z})`);
s2.eventos = []; s2.cla('Ana', { acao: 'baseVer', x: zs.x, z: zs.z });
{ const e = s2.eventos.find((o) => o.t === 'baseVer'); ok(e && !e.ok && /PvP/.test(e.motivo) && e.rec === 1, `na zona segura a prévia recusa ("${e?.motivo}")`); }
s2.cla('Ana', { acao: 'base', x: zs.x, z: zs.z }); ok(!s2.baseDe(a), 'e colocar lá não funciona');
const cofre = claAna.cofre | 0, ouro = a.prog.ouro;
s2.cla('Ana', { acao: 'base', x: zp.x, z: zp.z }); const B = s2.baseDe(a), dx = zp.x - antes.jc1.x, dz = zp.z - antes.jc1.z;
ok(B && B.x === zp.x && B.z === zp.z && !B.rec && !s2.basesGuardadas.jc1, `no PvP a cidade volta (${B?.x}, ${B?.z})`);
ok((claAna.cofre | 0) === cofre && a.prog.ouro === ouro && !B.mudou, 'de graça, sem gastar a mudança grátis');
ok(B.cidade.pr.length + (B.cidade.gd?.length || 0) === antes.jc1.pr && B.cidade.chao.length === 2 && B.cidade.pin.length === 1, `montada: ${B.cidade.pr.length} prédios no chão, ${B.cidade.gd?.length || 0} guardados, ruas junto`);
ok([...B.cidade.pr, ...(B.cidade.gd || [])].some((p) => p.t === 'lenhador' && p.ac === 7), 'o farm guardado no prédio veio junto');
{ const L = s2.loteDaConta('c1'), p = L?.pecas[0]; ok(p && p.x === antes.jc1.x + 5 + dx && p.z === antes.jc1.z + 40 + dz && L.bauCla?.[0]?.n === 33, 'os móveis e o Baú do Clã vieram junto');
  const o = (s2.packsChao || []).find((q) => q.fica); ok(o && Math.abs(o.x - p.x) < 0.1 && Math.abs(o.z - p.z) < 0.1, 'o pack continua em cima do palete'); }
ok(!!s2.bonusCla(a), 'o Bônus do clã volta');
s2.cla('Ana', { acao: 'mudarBase', x: zs.x, z: zs.z }); ok(B.x === zp.x && B.z === zp.z, 'depois, mudar de volta para a zona segura não deixa');
gravar(s2);
const s3 = subir(); ok(s3.basesCla.jc1?.x === zp.x && s3.lotes.get('qjc1_1')?.pecas[0]?.x === zp.x + 5 && !Object.keys(s3.basesGuardadas).length, 'reiniciou de novo: tudo no lugar novo');
for (const nv of [1, 2]) ok(!motivoZonaCidade(nv, zs.x, zs.z), `Nv ${nv} pode na zona segura (novato)`);
for (const nv of [3, 4, 5]) ok(!!motivoZonaCidade(nv, zs.x, zs.z), `Nv ${nv} não pode na zona segura`);
fs.rmSync(pasta, { recursive: true, force: true });
process.exit(process.exitCode || 0);
