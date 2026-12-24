// Base do clã no mapa (André 2026-11-22, shared/base.js): fundar onde o líder está, onde não pode (totem, território
// da outra raça, perto de outra base), o lote 1 do líder, os lotes dos recrutas, a taxa do cofre, a trava, o Baú do
// Clã do salão, a forja (Nv 4) e as bases dos clãs bot.
// Uso: node ferramentas/testes/base-cla.mjs
import { Simulacao, MAPA_CLAREIRA, CLA, CIDADE, TOTENS, contar, MATA_TIRADA } from '../../shared/index.js';
import { motivoPeca, motivoHorta } from '../../shared/simulacao.js';
const foraDoRet = (i, k, d) => i + 1 < d.x0 || i > d.x1 || k + 1 < d.z0 || k > d.z1;
import { motivoBase, acharLugarBase, montarBase, territorioDe } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = () => ev().filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ');

// lugares (os mesmos que o clã bot acharia)
const pc = acharLugarBase(-6, 1, 'chama', []), pg = acharLugarBase(546, 43, 'geada', [{ ...pc, n: 'x' }]);
ok(pc && territorioDe(pc.x, pc.z) === 'chama' && pg && territorioDe(pg.x, pg.z) === 'geada', 'acha lugar no território de cada raça');
const T = TOTENS.lista[0];
ok(/totem/.test(motivoBase(T.x + 20, T.z, 'chama', [])), 'perto de totem não pode');
ok(/território/.test(motivoBase(pg.x, pg.z, 'chama', [])), 'chama não funda no território da Geada');
ok(/Muito perto da base/.test(motivoBase(pc.x + 60, pc.z, 'chama', [{ x: pc.x, z: pc.z, n: 'Lobos' }])), 'perto de outra base não pode (qualquer clã)');

const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
ok(/Funde o seu clã/.test(avisos()), 'sem clã não funda base');
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
const p = a.prog, c = p.cla;
// dois recrutas antes da base (sorteio dos lotes)
const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador');
c.nv = 3; a.x = r.x + 1; a.z = r.z;
s.cla('A', { acao: 'recrutar', tier: 'recruta' }); s.cla('A', { acao: 'recrutar', tier: 'recruta' }); ev();
a.x = T.x + 10; a.z = T.z; c.nv = 2;
s.cla('A', { acao: 'base' }); c.nv = 3;
ok(/totem/.test(avisos()) && !s.baseDe(a), 'fundar perto do totem: recusa e diz por quê');
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
ok(/área PvP/.test(avisos()) && !s.baseDe(a), 'cidade Nv 3 na zona segura: recusa e diz por quê (André 2026-12-24)');
c.nv = 2; s.cla('A', { acao: 'base' }); // funda no Nv 2 (pode) e evolui, só para o teste
const B = s.baseDe(a); c.nv = 3; if (B) { B.nv = 3; s.refazerBases(); s.avisarBases(); }
ok(B && B.x === pc.x && B.nv === 3, 'base fundada onde o líder está, no nível do clã');
const L1 = s.loteDe(a);
ok(L1?.def.baseK === B.k && L1.def.x1 === L1.def.x0 && s.areaBase(L1)?.cidade === 1, 'o lote 1 do líder não tem área: ele constrói na terra da cidade inteira');
ok(!Object.keys(B.donos).length, 'recruta não ganha lote (a base virou cidade, André 2026-12-18)');
const e1 = ev(), eb = e1.find((e) => e.t === 'bases' && e.para === 'A');
ok(eb?.meu === B.k && eb.lista.some((o) => o.k === B.k && o.pecas.length && o.sol.length && !o.lotes.length), 'o app recebe a cidade desenhada (peças, sólidos, nenhum lote)');
ok(s.terreno.solidos.some((o) => o.casa && Math.hypot(o.x - B.x, o.z - B.z) < 20), 'a Casa do Governador é sólida no servidor');
// construir na terra da cidade (atrás da Casa do Governador)
p.mochila.fill(null); p.mochila[0] = { k: 'obra_bau', n: 1 };
a.x = B.x + 3; a.z = B.z - 14;
s.construir('A', { k: 'bau', x: B.x, z: B.z - 14, r: 0 });
ok(L1.pecas.some((o) => o.k === 'bau'), 'constrói na terra da cidade');
// segunda base: não
s.cla('A', { acao: 'base' });
ok(/já fica/.test(avisos()), 'uma base por clã');
// comprar terreno nas vilas: com o servidor, só na base
s.soBaseCla = true;
const b2 = s.adicionarJogador('B', 'Bia', undefined, { conta: 2 }); b2.criando = false; b2.prog.ouro = 9000; b2.x = -24; b2.z = 59;
s.comprarLote('B', { x0: -28, z0: 55, x1: -20, z1: 63 });
ok(!s.loteDe(b2) && /base do seu clã/.test(avisos()), 'terreno novo só na base do clã');
s.soBaseCla = false;

// clã sobe: a cidade acompanha; recruta novo continua sem lote
c.nv = 4; s.baseDoClaMudou(a);
s.cidadeDe(B).pr.push({ t: 'forja', lx: -12, lz: -1, r: 0 }); s.refazerBases(); // a forja agora é prédio da cidade (23/12): aqui, uma pronta
a.x = r.x + 1; a.z = r.z;
s.cla('A', { acao: 'recrutar', tier: 'recruta' });
ok(B.nv === 4 && !Object.keys(B.donos).length, 'Nv 4: recruta novo sem lote');

// a taxa semanal acabou (plano da cidade, André 17/12): nada sai do cofre e nada trava
c.cofre = 10000; B.taxa = Date.now() - 2.5 * CLA.semana;
s.cobrarCla(a);
ok(c.cofre === 10000 && !s.baseTravada(B) && s.claInfo(a).base.taxa === 0, 'sem taxa: o cofre fica como está e nada trava');
// a regra antiga segue no código (CIDADE.semTaxa = false): sai do cofre; sem ouro, trava o lote e o Baú do Clã
CIDADE.semTaxa = false;
c.cofre = 10000; B.taxa = Date.now() - 2.5 * CLA.semana;
s.cobrarCla(a);
ok(s.semanasBase(B) === 0 && c.cofre === 10000 - 2 * CLA.base.niveis[4].taxa, 'a taxa de 2 semanas saiu do cofre');
c.cofre = 0; B.taxa = Date.now() - 2.5 * CLA.semana; s.cobrarCla(a); ev();
p.mochila[1] = { k: 'obra_bau', n: 1 };
a.x = B.x + 7; a.z = B.z - 14;
s.construir('A', { k: 'bau', x: B.x + 4, z: B.z - 14, r: 0 });
ok(L1.pecas.filter((o) => o.k === 'bau').length === 1 && /Taxa do clã atrasada/.test(avisos()), 'taxa atrasada 2 semanas: não constrói');
const D = s.basesDesenho[B.k];
a.x = D.bau.x; a.z = D.bau.z + 1;
s.bau('A', { acao: 'abrir', cla: true });
ok(/Taxa do clã atrasada/.test(avisos()), 'taxa atrasada: o Baú do Clã trava');
{ const x0 = a.x, z0 = a.z; a.x = D.bau.x + 40; a.z = D.bau.z + 40; const c0 = a.prog.cla.cofre; s.bau('A', { acao: 'depositar', ouro: 10000, cla: true });
  ok(a.prog.cla.cofre === c0 && /perto do Baú do Clã/.test(avisos()), 'longe do Baú do Clã não deposita');
  s.cla('A', { acao: 'depositar', ouro: 10000 }); ok(a.prog.cla.cofre === c0 && /Baú do Clã na base/.test(avisos()), 'pelo menu do clã não deposita');
  a.x = x0; a.z = z0; }
s.bau('A', { acao: 'depositar', ouro: 10000, cla: true });
ok(ev().some((e) => e.t === 'bau' && e.cla === 1 && e.cofre > 0), 'perto do baú deposita e o baú devolve o saldo');
{ const c1 = a.prog.cla.cofre; s.bau('A', { acao: 'sacar', ouro: 5, cla: true }); ok(a.prog.cla.cofre === c1 - 5, 'perto do baú saca'); s.bau('A', { acao: 'depositar', ouro: 5, cla: true }); }
s.bau('A', { acao: 'abrir', cla: true });
ok(s.semanasBase(B) === 0 && ev().some((e) => e.t === 'bau' && e.cla === 1), 'depositou: pagou a taxa e o Baú do Clã do salão abre');
CIDADE.semTaxa = true;
ok(s.claInfo(a).base?.nv === 4 && s.claInfo(a).baseNiveis.length === 5, 'o painel mostra a base e a tabela dos níveis');

// forja (Nv 4): serve de bigorna para o clã
a.x = D.forja.x; a.z = D.forja.z;
ok(s.forjaBasePerto(a)?.k === 'bigorna', 'a forja da base serve de bigorna');

// Nv 6: a cidade é a Casa do Governador e a forja, sem castelo, torre, portão nem lote
const D6 = montarBase({ k: 'jteste', x: B.x, z: B.z, nv: 6, cidade: B.cidade });
ok(D6.pecas.some((o) => /^cid_governador/.test(o.m)) && D6.pecas.some((o) => o.m === 'forja') && !D6.pecas.some((o) => /salao_|aurora_torre|aurora_portao|cerca|muro/.test(o.m)), 'Nv 6: Casa do Governador e forja, sem nada da base antiga');

// salvar e carregar
const salvo = JSON.parse(JSON.stringify(s.basesCla));
const s2 = new Simulacao(MAPA_CLAREIRA); s2.carregarBases(salvo);
ok(s2.basesCla[B.k]?.x === B.x && Object.keys(s2.basesCla[B.k].donos).length === Object.keys(B.donos).length, 'a base volta do banco com os donos dos lotes');
const ls = s.lotesParaSalvar().find((o) => o.id === L1.def.id);
s2.carregarLotes([ls]);
ok(s2.lotes.get(L1.def.id)?.def.baseK === B.k && s2.lotes.get(L1.def.id).taxa == null, 'o lote da base volta do banco sem aluguel');

// clãs bot: fundam a base sozinhos, no território deles, longe das outras
s.passoClasNpc(); s.passoBasesNpc();
const bg = s.basesCla.ngeada, bc = s.basesCla.nchama;
ok(bg && territorioDe(bg.x, bg.z) === 'geada' && bc && territorioDe(bc.x, bc.z) === 'chama', 'clãs bot fundam a base no território da raça');
ok(Object.values(s.basesCla).every((o) => Object.values(s.basesCla).every((q) => q === o || Math.hypot(o.x - q.x, o.z - q.z) >= CLA.base.distMin)), 'todas as bases a pelo menos a distância mínima umas das outras');
ok(!Object.values(bg.donos).length, 'os membros do clã bot não ganham lote (cidade)');

// casa antiga devolvida (André 2026-11-22: "Tudo pode remover as casas")
{
  const s3 = new Simulacao(MAPA_CLAREIRA), e3 = () => { const e = s3.eventos; s3.eventos = []; return e; };
  const c3 = s3.adicionarJogador('C', 'Cris', undefined, { conta: 3 });
  c3.criando = false; c3.ciente = true; c3.prog.ouro = 5000; c3.prog.nivel = 40; c3.x = -24; c3.z = 59;
  s3.comprarLote('C', { x0: -28, z0: 55, x1: -20, z1: 63 });
  const Lv = s3.loteDe(c3), ouro0 = c3.prog.ouro;
  c3.prog.mochila.fill(null); c3.prog.mochila[0] = { k: 'obra_bau', n: 1 };
  s3.construir('C', { k: 'bau', x: -26.5, z: 57, r: 0 });
  Lv.bau = Array(40).fill(null); Lv.bau[0] = { k: 'lenha', n: 25 };
  e3();
  const n = s3.resetTerrenos();
  ok(n === 1 && !s3.loteDe(c3), 'a casa antiga sai do mapa');
  ok(c3.prog.ouro === ouro0 + 64 * 4 && contar(c3.prog.mochila, 'obra_bau') === 1, 'o dono recebe o preço do terreno e as peças na mochila');
  ok(s3.devolucoes[c3.conta]?.bau?.some((o) => o.k === 'lenha'), 'o baú espera o lote da base');
  s3.cla('C', { acao: 'fundar', nome: 'Volta' });
  const p3 = acharLugarBase(-6, 1, 'chama', []); c3.x = p3.x; c3.z = p3.z;
  s3.cla('C', { acao: 'base' });
  ok(contar(s3.loteDe(c3)?.bau || [], 'lenha') === 25 && !s3.devolucoes[c3.conta], 'fundou a base: o baú antigo está no lote 1');
}

// as árvores da mata de dentro da base saem da coleta e da batida (2026-12-19: a mata saiu do jogo; a regra segue
// testada com ela de volta só neste bloco)
{
  const mataJogo = MAPA_CLAREIRA.mata; MAPA_CLAREIRA.mata = MATA_TIRADA.mata;
  const s4 = new Simulacao(MAPA_CLAREIRA);
  let alvo = null;
  for (const t of MAPA_CLAREIRA.mata) { if (Math.abs(t.x) < 300 && !motivoBase(Math.round(t.x - 26), Math.round(t.z), 'chama', [])) { alvo = { x: Math.round(t.x - 26), z: Math.round(t.z) }; break; } }
  ok(!!alvo, 'achou um lugar com árvore dentro');
  s4.carregarBases({ jteste: { x: alvo.x, z: alvo.z, raca: 'chama', n: 'T', dono: 't', nv: 1 } });
  const arv = s4.basesDesenho.jteste.arvores;
  ok(arv.length > 0 && arv.every(([id]) => !s4.coletaveis.has(id)), 'as árvores de dentro saem da coleta');
  ok(arv.every(([, x, z]) => !s4.pertoNaMata(x, z).some((a) => a.x === x && a.z === z)), 'e da batida');
  ok(s4.dadosBase(s4.basesCla.jteste).arvores.length === arv.length, 'o app recebe quais árvores saíram');
  MAPA_CLAREIRA.mata = mataJogo;
}

// as casas dos bots também saem (André 2026-11-22: "Não vai existir mais casa de bot nenhum"): o progresso fica; na
// cidade do clã bot ninguém tem lote (André 2026-12-18)
{
  const s5 = new Simulacao(MAPA_CLAREIRA);
  const dario = s5.amigosIa.find((a) => a.AMIGA.id === 'dario'), ce = s5.amigosIa.find((a) => a.AMIGA.id === 'cecilia');
  s5.lotes.set('tdario', { def: { id: 'tdario', nome: 'Terreno', x0: -30, z0: 60, x1: -20, z1: 70 }, dono: dario.AMIGA.conta, nomeDono: 'Dario', pecas: [], horta: {}, prox: 1, taxa: Date.now(), amiga: { prog: { nivel: 33 }, t: 1 } });
  const n = s5.resetTerrenos();
  ok(n === 1 && !s5.lotes.has('tdario') && s5.npcSalvos.get('dario')?.prog.nivel === 33, 'a casa do Dario na vila sai e o progresso dele fica');
  s5.passoClasNpc(); s5.passoBasesNpc();
  const Ld = dario.loteDaAmiga(), Lc = ce.loteDaAmiga(), bc5 = s5.basesCla.nchama;
  ok(bc5 && !Ld && !Lc, 'a Flame Guard tem cidade, e nem o Dario (líder) nem a Cecília têm lote nela');
  ok([...s5.lotes.values()].every((L) => !L.dono || L.def.baseK), 'nenhuma casa fora das bases');
}

// a prévia de escolher o lugar (André 2026-11-22: "pode escolher exatamente onde a gente quer posicionar")
{
  const s6 = new Simulacao(MAPA_CLAREIRA);
  const d = s6.adicionarJogador('D', 'Davi', undefined, { conta: 6 }); d.criando = false; d.ciente = true;
  s6.cla('D', { acao: 'fundar', nome: 'Previa' });
  const T = TOTENS.lista[0]; d.x = T.x + 3; d.z = T.z; s6.eventos = [];
  s6.cla('D', { acao: 'baseVer' });
  let v = s6.eventos.find((e) => e.t === 'baseVer');
  ok(v && !v.ok && /totem/.test(v.motivo) && !s6.baseDe(d), 'a prévia diz que perto do totem não pode e não funda');
  const p = acharLugarBase(-6, 1, 'chama', []); d.x = p.x; d.z = p.z; s6.eventos = [];
  s6.cla('D', { acao: 'baseVer' });
  v = s6.eventos.find((e) => e.t === 'baseVer');
  ok(v?.ok && v.x === p.x && !s6.baseDe(d), 'a prévia mostra verde onde pode, sem fundar');
}

// escolher no mapa: funda longe do herói, no ponto marcado
{
  const s7 = new Simulacao(MAPA_CLAREIRA);
  const e = s7.adicionarJogador('E', 'Eva', undefined, { conta: 7 }); e.criando = false; e.ciente = true;
  s7.cla('E', { acao: 'fundar', nome: 'Longe' });
  const p = acharLugarBase(-6, 1, 'chama', []); e.x = p.x + 300; e.z = p.z + 300; s7.eventos = [];
  s7.cla('E', { acao: 'baseVer', x: p.x, z: p.z });
  ok(s7.eventos.find((o) => o.t === 'baseVer')?.ok, 'a prévia confere o ponto marcado no mapa');
  s7.cla('E', { acao: 'base', x: p.x, z: p.z });
  ok(s7.baseDe(e)?.x === p.x && s7.baseDe(e)?.z === p.z, 'funda no ponto marcado no mapa, longe do herói');
}

// realocar a base (André 2026-11-22): a 1ª grátis e leva o lote com as peças; a 2ª paga e espera
{
  const s8 = new Simulacao(MAPA_CLAREIRA), av = () => s8.eventos.filter((o) => o.t === 'aviso').map((o) => o.texto).join(' | ');
  const f = s8.adicionarJogador('F', 'Fabi', undefined, { conta: 8 }); f.criando = false; f.ciente = true; f.prog.nivel = 40; f.prog.ouro = 1000;
  s8.cla('F', { acao: 'fundar', nome: 'Muda' });
  const p = acharLugarBase(-6, 1, 'chama', []);
  s8.cla('F', { acao: 'base', x: p.x, z: p.z });
  const L = s8.loteDe(f); f.x = p.x + 3; f.z = p.z - 14;
  f.prog.mochila.fill(null); f.prog.mochila[0] = { k: 'obra_bau', n: 1 };
  s8.construir('F', { k: 'bau', x: p.x, z: p.z - 14, r: 0 });
  const peca = L.pecas.find((o) => o.k === 'bau'), x0 = peca?.x;
  const q = acharLugarBase(p.x + 160, p.z, 'chama', Object.values(s8.basesCla));
  s8.eventos = []; s8.cla('F', { acao: 'mudarBase', x: q.x, z: q.z });
  const B = s8.baseDe(f);
  ok(B.x === q.x && B.z === q.z && peca && peca.x === x0 + (q.x - p.x), 'a 1ª mudança é grátis e as peças vão junto');
  s8.eventos = []; s8.cla('F', { acao: 'mudarBase', x: p.x, z: p.z });
  ok(/só pode mudar de novo/.test(av()) && B.x === q.x, 'a 2ª espera os dias');
  B.mudouEm -= 8 * 86400000; f.prog.cla.cofre = 500; s8.eventos = []; s8.cla('F', { acao: 'mudarBase', x: p.x, z: p.z });
  ok(/custa 10000/.test(av()) && B.x === q.x, 'depois dos dias: paga do cofre');
  f.prog.cla.cofre = 12000; s8.cla('F', { acao: 'mudarBase', x: p.x, z: p.z });
  ok(B.x === p.x && f.prog.cla.cofre === 2000, 'pagou e mudou');
}

// o servidor de verdade (server/index.js) passa x, z e mudar do mapa (até 2026-11-22 cortava e ficava "Conferindo...")
{
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../../server/index.js', import.meta.url), 'utf8');
  ok(/this\.ouvir\('cla'[^\n]*x: \+m\.x, z: \+m\.z[^\n]*mudar: m\.mudar === true/.test(src), 'o servidor repassa o ponto do mapa (x, z) e o mudar');
}

// chão nivelado e estrada (André 2026-11-23: "nivelar-se um pouco o terreno"; "uma estrada criada automaticamente para
// a estrada mais próxima"; "caso mude o lugar da base, o terreno volta a ser como era")
{
  const { alturaMontanha, alturaMontanhaOrig } = await import('../../shared/relevo.js');
  const s9 = new Simulacao(MAPA_CLAREIRA);
  const g = s9.adicionarJogador('G', 'Gabi', undefined, { conta: 9 }); g.criando = false; g.ciente = true; g.prog.nivel = 40;
  s9.cla('G', { acao: 'fundar', nome: 'Plano' });
  const p = acharLugarBase(1000, -150, 'chama', []); // nas terras do mundo grande (o mapa de hoje não nivela); mapa novo 2026-12-23: Costa de Vael
  const antes = alturaMontanha(p.x + 20, p.z - 20);
  s9.cla('G', { acao: 'base', x: p.x, z: p.z });
  const C = s9.chaoBases[s9.baseDe(g).k];
  // perto da estrada, do mar e do rio o chão volta ao de antes (estrada intocável, André 2026-12-24:
  // ferramentas/testes/estrada-intocavel.mjs): aqui só o que fica longe deles
  const { distEstrada, fatorEstrada } = await import('../../shared/terrapleno.js'), { gradeDoMundo, alturaOrigGrade } = await import('../../shared/relevo.js');
  const GG = gradeDoMundo(), DD = distEstrada(GG), longe = (x, z) => { const i = Math.floor((x - GG.x0) / GG.passo), j = Math.floor((z - GG.z0) / GG.passo); for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) { const k = (j + b) * GG.nx + i + a; if (fatorEstrada(GG, DD[k], C.y - alturaOrigGrade(k)) < 1) return false; } return true; };
  let mx = 0, vistos = 0; for (let dx = -30; dx <= 30; dx += 5) for (let dz = -30; dz <= 30; dz += 5) if (longe(p.x + dx, p.z + dz)) { vistos++; mx = Math.max(mx, Math.abs(alturaMontanha(p.x + dx, p.z + dz) - C.y)); }
  ok(C.y != null && mx < 0.6, `o chão da base fica nivelado (desvio ${mx.toFixed(2)} m, com a ondinha, em ${vistos} pontos longe de estrada e água)`);
  ok(C.estrada.length > 3, `a base ganha estrada até a estrada mais perto (${C.estrada.length} pontos)`);
  let sl = 0; for (let i = 1; i < C.estrada.length; i++) { const a = C.estrada[i - 1], b = C.estrada[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > 0.5) sl = Math.max(sl, Math.abs(b[2] - a[2]) / d); }
  ok(sl < 0.3, `a estrada não tem rampa de penhasco (${(sl * 100).toFixed(0)}% no pior trecho)`);
  const d = s9.dadosBase(s9.baseDe(g));
  ok(d.chao?.y === C.y && d.chao.estrada.length === C.estrada.length * 3, 'o app recebe o platô e a estrada');
  // 6 mudanças grátis (André 2026-11-23, só para testes)
  s9.baseDe(g).livres = 6; s9.baseDe(g).mudou = 1; s9.baseDe(g).mudouEm = Date.now(); g.prog.cla.cofre = 0;
  const q = acharLugarBase(p.x + 160, p.z, 'chama', Object.values(s9.basesCla));
  s9.cla('G', { acao: 'mudarBase', x: q.x, z: q.z });
  ok(s9.baseDe(g).x === q.x && s9.baseDe(g).livres === 5, 'mudança grátis dada à mão: sem custo e sem espera');
  ok(Math.abs(alturaMontanha(p.x + 20, p.z - 20) - antes) < 0.01 && Math.abs(alturaMontanhaOrig(p.x, p.z) - alturaMontanha(p.x, p.z)) < 0.01, 'a base saiu: o chão velho voltou como era');
  // a fornalha da forja (Nv 4+)
  s9.baseDe(g).nv = 4; s9.cidadeDe(s9.baseDe(g)).pr.push({ t: 'forja', lx: -12, lz: -1, r: 0 }); s9.refazerBases(); const D = s9.basesDesenho[s9.baseDe(g).k];
  g.x = D.forja.fx; g.z = D.forja.fz + 1; s9.eventos = []; s9.forno('G', { acao: 'abrir', p: 'base_fornalha' });
  ok(s9.eventos.some((e) => e.t === 'forno' && e.p === 'base_fornalha'), 'a fornalha da forja do clã abre');
  ok(Math.abs(D.forja.x - D.forja.fx) < 2.6 && D.forja.z - D.forja.fz > 1 && D.forja.z - D.forja.fz < 2.6 && D.forja.bz - D.forja.fz < 2.6 && D.forja.bx - D.forja.fx < 2, 'a bigorna e a bancada ficam dentro do telheiro, junto da fornalha');
  s9.basesCla = {}; s9.refazerBases(); // devolve o chão para os outros testes
}

// a casinha do topo leva para a base (André 2026-11-23: "O botão casa agora vai pra a base")
{
  const s10 = new Simulacao(MAPA_CLAREIRA);
  const h = s10.adicionarJogador('H', 'Hugo', undefined, { conta: 10 }); h.criando = false; h.ciente = true; h.chao = true;
  s10.cla('H', { acao: 'fundar', nome: 'Casa' });
  const p = acharLugarBase(-420, -330, 'chama', []);
  s10.cla('H', { acao: 'base', x: p.x, z: p.z });
  h.x = p.x + 200; h.z = p.z + 200;
  s10.chegarNaVila(h);
  const D = s10.basesDesenho[s10.baseDe(h).k];
  // a cidade (André 2026-12-19: "o recall da cidade tem que ser dentro da casa do governador"): entra na Casa do Governador
  const Bc = s10.baseDe(h), alvo = Bc.cidade ? (Bc.cidade.gov ? [Bc.x, Bc.z + 9] : [Bc.x + CIDADE.governador.chegada[0], Bc.z + CIDADE.governador.chegada[1]]) : [D.bau.x, D.bau.z + 2.5];
  ok(Math.hypot(h.x - alvo[0], h.z - alvo[1]) < 3, 'a casinha leva para a base (na cidade, para dentro da Casa do Governador)');
  s10.basesCla = {}; s10.refazerBases();
}

// base perto da praia (André 2026-11-23, v2971: sem estrada, "Ir" batendo na cerca, grama na terra arada): a areia da
// beira não cancela mais o nivelamento nem a estrada
{
  const { nivelDaBase: nv, caminhoDaBase: cm, chaoDasBases: cb } = await import('../../shared/terrapleno.js');
  const Bp = { k: 'praia', x: 400, z: -230 }, n = nv(Bp, []); // mapa novo (2026-12-23): na costa norte do oeste de Vael
  ok(n && n.y > 0, 'base perto da praia também fica nivelada');
  if (n) { cb([{ ...Bp, ...n, estrada: null }]); ok(cm(Bp, n.y, []).length > 3, 'e ganha a estrada até a estrada do mundo'); cb([]); }
}

// móveis e casa na área da base (André 2026-11-23: "queria poder pôr móveis na área destinada à base também, tipo
// fornalhas e fogão a lenha extra; ou até fundação, casa etc."): o líder constrói na terra da cidade
{
  const s2 = new Simulacao(MAPA_CLAREIRA); s2.eventos = [];
  const q = acharLugarBase(-6, 1, 'chama', []);
  const l = s2.adicionarJogador('L', 'Lia', undefined, { conta: 77 });
  l.criando = false; l.ciente = true; l.prog.ouro = 90000; l.prog.nivel = 40; l.x = q.x; l.z = q.z;
  s2.cla('L', { acao: 'fundar', nome: 'Forno' }); s2.cla('L', { acao: 'base' }); // Nv 3+ não funda na zona segura (André 2026-12-24): evolui depois, só no teste
  { const B = s2.baseDe(l); l.prog.cla.nv = B.nv = 3; s2.refazerBases(); }
  const B2 = s2.baseDe(l), L2 = s2.loteDe(l), A = s2.areaBase(L2);
  ok(A && A.x1 - A.x0 > 15, 'o lote do líder ganha a terra da cidade');
  const pega = (k) => { l.prog.mochila[0] = { k: 'obra_' + k, n: 1 }; };
  const n0 = L2.pecas.length;
  // um canto livre da cidade (longe da Casa do Governador)
  let lugar = null;
  for (let x = A.x0 + 1; x < A.x1 - 1 && !lugar; x += 0.5) for (let z = A.z0 + 1; z < A.z1 - 1; z += 0.5) {
    if (x > B2.x - 4 && x < B2.x + 4) continue;
    const p = { k: 'fornalha', x, z, r: 0 }; if (!motivoPeca(L2, p, null, A)) { lugar = p; break; }
  }
  ok(!!lugar, 'tem lugar livre na cidade');
  l.x = lugar.x + 3; l.z = lugar.z; pega('fornalha');
  s2.construir('L', lugar);
  ok(L2.pecas.length === n0 + 1, 'fornalha construída dentro da base');
  const dl = s2.dadosLote(L2);
  ok(dl.area?.ret?.length === 4 && dl.area.sol.length > 0, 'o app recebe a área da base');
  // arar na área comum (André 2026-11-23: "por móveis, fundação e arar terreno na área comum do Clan")
  let cel = null;
  for (let i = Math.ceil(A.x0) + 1; i < A.x1 - 2 && !cel; i++) for (let k = Math.ceil(A.z0) + 1; k < A.z1 - 2; k++) {
    if (Math.hypot(i - lugar.x, k - lugar.z) < 4 || (i > B2.x - 6 && i < B2.x + 6) || !foraDoRet(i, k, L2.def)) continue;
    if (!motivoHorta(L2, i, k, A)) { cel = [i, k]; break; }
  }
  ok(!!cel, 'tem chão para arar na área comum');
  l.prog.mochila[1] = { k: 'enxada', n: 1 }; l.prog.vigor = { v: 100, t: Date.now() }; l.x = cel[0] + 2; l.z = cel[1];
  s2.horta('L', { acao: 'arar', c: cel.join(',') });
  ok(!!L2.horta[cel.join(',')], 'arou na área comum da base');
  ok(!!motivoHorta(L2, Math.round(B2.x), Math.round(B2.z), A), 'na Casa do Governador não ara');
  const D2 = s2.basesDesenho[B2.k];
  ok(!D2.sol.some((o) => o.m === 'fogueira') && !D2.pecas.some((o) => o.m === 'fogueira'), 'a fogueira do meio saiu');
}
