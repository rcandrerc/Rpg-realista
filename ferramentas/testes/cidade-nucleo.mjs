// Cidade do clã, parte 1 (André 2026-12-17): moradores comem, se aquecem e trabalham; crescem até o teto da Era com a
// Satisfação alta (André 2026-12-19); a Era (= nível do clã) sobe quando a população chega no teto; na zona segura para na Aldeia; especialização; a cidade
// dorme 48 h depois que o líder sai; o estado vai para o banco.
// Uso: node ferramentas/testes/cidade-nucleo.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { horaCidade, lerCidade, zonaCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const H = 3600e3;

// zonas
ok(zonaCidade(0, 0) === 'segura', 'Clareira: zona segura');
ok(zonaCidade(760, 100) === 'pvp', `leste do Rio dos Juncos: PvP (${zonaCidade(760, 100)})`);
ok(zonaCidade(200, 662) === 'ilha', `Ilha do Meio: ilha (${zonaCidade(200, 662)})`);

// uma cidade nova se sustenta e cresce até o teto da Era
{
  const C = lerCidade({ mor: CIDADE.inicio, arm: { peixe: 5, grao: 5, carne: 5, lenha: 5 }, pr: [{ t: 'armazem', lx: -10, lz: 0, r: 0 }] });
  for (let h = 0; h < 24; h++) horaCidade(C, 1, 'pvp');
  ok(C.mor === CIDADE.inicio, `sem casa não cresce (${C.mor})`);
  C.pr = [0, 1, 2, 3].map((i) => ({ t: 'casa', lx: 20 + i * 6, lz: 0, r: 0 })); // 4 casas prontas: +16
  // empregos (André 2026-12-19): só quem tem vaga produz; lenhador, pedreira, pescador e Armazém = 11 vagas para 16
  C.pr.push(...['lenhador', 'pedreira', 'pescador', 'pescador', 'armazem'].map((t, i) => ({ t, lx: -20 - i * 8, lz: 0, r: 0 })));
  C.pr.push({ t: 'poco', lx: 0, lz: 20, r: 0 }, { t: 'praca', lx: 0, lz: 30, r: 0 }); // diversão: a Satisfação passa de 70
  for (let h = 0; h < 24 * 5; h++) horaCidade(C, 1, 'pvp');
  ok(C.mor === CIDADE.eras[1].teto, `cresceu até o teto do Acampamento (${C.mor})`);
  ok(C.fome === 0 && C.ale >= 50, `comendo e feliz (alegria ${C.ale})`);
  ok(CIDADE.comidas.every((k) => C.arm[k] >= 1), `variedade no celeiro (${JSON.stringify(C.arm)})`);
  ok((C.arm.madeira || 0) > 0 && (C.arm.pedra || 0) > 0, 'o resto do povo produz madeira e pedra');
  for (let h = 0; h < 24 * 60; h++) horaCidade(C, 1, 'pvp');
  ok(Object.values(C.arm).every((v) => v <= CIDADE.armazem), 'o armazém tem limite');
}
// especialização e zona rendem mais
{
  const prod = (esp, zona) => { const C = lerCidade({ mor: 20, ale: 60, arm: { peixe: 50, grao: 50, carne: 50, lenha: 50 }, esp, pr: [{ t: 'pedreira', lx: 20, lz: 0, r: 0 }] }); horaCidade(C, 1, zona); return C.arm.pedra || 0; };
  ok(prod({ pedra: 2 }, 'pvp') > prod({}, 'pvp'), 'pontos em pedra: mais pedra');
  ok(prod({}, 'ilha') > prod({}, 'pvp') && prod({}, 'pvp') > prod({}, 'segura'), 'zona de risco rende mais');
}
// sem comida: fome, alegria cai e o povo vai embora
{
  const C = lerCidade({ mor: 30, ale: 60, arm: {} });
  for (let h = 0; h < 30; h++) { horaCidade(C, 1, 'segura'); for (const k of CIDADE.comidas) delete C.arm[k]; }
  ok(C.mor < 30 && C.ale < 50, `sem comida perde gente (${C.mor}, alegria ${C.ale})`);
}

// no servidor
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana', undefined, { conta: 7 });
j.criando = false; j.ciente = true; j.prog.nivel = 40; j.prog.ouro = 0;
s.cla('A', { acao: 'fundar', nome: 'Cidade Teste' });
const c = j.prog.cla; c.nv = 2; c.cofre = 1e6;
const K = s.chaveBase(j);
s.basesCla[K] = { k: K, x: 0, z: 10, raca: 'chama', n: c.n, dono: j.conta, nomeDono: 'Ana', nv: 2, taxa: Date.now(), c: Date.now(), donos: {} };
const B = s.basesCla[K];
ok(s.cidadeDe(B).mor === CIDADE.eras[1].teto, `base antiga Nv 2 vira Aldeia com ${B.cidade.mor} moradores`);
ok(/zona segura/.test(s.faltaEraCidade(B)), 'zona segura: para na Aldeia');
const eventos = () => { const e = s.eventos.filter((o) => o.texto); s.eventos = []; return e.map((o) => o.texto).join(' | '); };
s.eventos = [];
s.cla('A', { acao: 'melhorar' });
ok(c.nv === 2 && /zona segura/.test(eventos()), 'o clã não sobe com a cidade na zona segura');
// muda para o PvP: aí falta gente e tempo
B.x = 760; B.z = 100;
ok(/moradores/.test(s.faltaEraCidade(B)), `no PvP falta gente: ${s.faltaEraCidade(B)}`);
B.cidade.pr = Array.from({ length: 5 }, (_, i) => ({ t: 'casa_grande', lx: 14, lz: -20 + i * 9, r: 0, v: 100 })); // casas para os 40 (o povo vem das casas, André 2026-12-18)
B.cidade.pr.push(...['pescador', 'pescador', 'pescador', 'pescador', 'lenhador', 'lenhador', 'pedreira', 'pedreira'].map((t, i) => ({ t, lx: -14, lz: -30 + i * 8, r: 0, v: 100 }))); // 24 vagas para 32 trabalhadores
B.cidade.pr.push({ t: 'ferraria', lx: 32, lz: 0, r: 0, v: 100 }, { t: 'venda', lx: 32, lz: 12, r: 0, v: 100 }); // a Vila pede as duas (André 2026-12-19)
B.cidade.mor = 40; B.cidade.ale = 70; for (const k of CIDADE.comidas) B.cidade.arm[k] = 100; B.cidade.arm.lenha = 100;
const t0 = Date.now(); B.cidade.t = t0; B.cidade.on = t0;
s.passoCidades(t0 + 2 * H);
ok(!s.faltaEraCidade(B, t0 + 2 * H), `cheia: já pode subir, sem esperar dias (${s.faltaEraCidade(B, t0 + 2 * H)})`);
B.cidade.mor = 39;
ok(/1 moradores/.test(s.faltaEraCidade(B)), `falta 1 morador: ainda não (${s.faltaEraCidade(B)})`);
B.cidade.mor = 40;
// dormir: o líder saiu há mais de 48 h, o relógio para
{
  s.jogadores.delete('A');
  const C = B.cidade, t = C.t; C.on = t;
  s.passoCidades(t + 100 * H);
  ok(C.t === t + 48 * H, `dorme depois de 48 h sem o líder (${(C.t - t) / H} h)`);
  s.passoCidades(t + 200 * H);
  ok(C.t === t + 48 * H, 'dormindo não anda');
  s.jogadores.set('A', j);
}
// especialização
{
  B.cidade.esp = {};
  s.especializarCidade(B, { r: 'madeira' }, { pagar: () => true }, () => {});
  s.especializarCidade(B, { r: 'madeira' }, { pagar: () => true }, () => {});
  s.especializarCidade(B, { r: 'pedra' }, { pagar: () => true }, () => {});
  ok(B.cidade.esp.madeira === 2 && !B.cidade.esp.pedra, `Aldeia: 2 pontos (${JSON.stringify(B.cidade.esp)})`);
  let pago = 0; s.especializarCidade(B, { zerar: true }, { pagar: (n) => { pago = n; return true; } }, () => {});
  ok(!Object.keys(B.cidade.esp).length && pago === CIDADE.especializacao.trocaOuro, 'trocar devolve os pontos com ouro');
  let msg = ''; B.cidade.esp = { comida: 1 }; s.especializarCidade(B, { zerar: true }, { pagar: () => true }, (t) => { msg = t; });
  ok(B.cidade.esp.comida === 1 && /de novo/.test(msg), 'só troca de novo depois de 7 dias');
}
// banco: vai e volta
{
  const salvo = JSON.parse(JSON.stringify(s.basesCla));
  const s2 = new Simulacao(MAPA_CLAREIRA); s2.carregarBases(salvo);
  const C1 = B.cidade, C2 = s2.basesCla[K].cidade;
  ok(C2 && C2.mor === C1.mor && C2.ale === C1.ale && C2.arm.peixe === C1.arm.peixe && C2.esp.comida === 1 && C2.t === C1.t, 'a cidade volta igual do banco');
  ok(s2.baseInfoDe(s2.basesCla[K], 'Ana').cidade?.nome === 'Aldeia', 'a aba Clã recebe a cidade');
}
// clã que já passou da Aldeia na zona segura: mantém o nível, a Era e as vagas; só não sobe mais até mudar (nada some)
{
  const s3 = new Simulacao(MAPA_CLAREIRA);
  s3.basesCla.jvelho = { k: 'jvelho', x: 0, z: 10, raca: 'chama', n: 'Velho', dono: 'cX', nomeDono: 'X', nv: 4, taxa: Date.now(), c: Date.now(), donos: {} };
  const Bv = s3.basesCla.jvelho, t = Date.now();
  ok(s3.cidadeDe(Bv).mor === CIDADE.eras[3].teto, `Nv 4 na zona segura vira Era Cidade com ${Bv.cidade.mor} moradores`);
  Bv.cidade.t = t; Bv.cidade.on = t; s3.passoCidades(t + 72 * H);
  ok(Bv.nv === 4 && s3.cidadeInfo(Bv).era === 4 && s3.cidadeInfo(Bv).teto === CIDADE.eras[4].teto, 'não cai de Era');
  ok(/zona segura/.test(s3.faltaEraCidade(Bv)), 'só não sobe mais');
}
// cidade orgânica (André 2026-12-18: "tô com 120/120 habitantes sem casa nenhuma... se eu não cuidar bem dela, ela se
// esbagaça"): sem casa, a Casa do Governador abriga só CIDADE.inicio; quem não tem teto vai embora (1 por hora) e a
// alegria cai
{
  const Cm = B.cidade; Cm.pr = []; Cm.abrigo0 = 999; Cm.mor = 40; Cm.ale = 70; Cm.fome = 0;
  for (const k of CIDADE.comidas) Cm.arm[k] = 100; Cm.arm.lenha = 100;
  const Cl = (await import('../../shared/cidade.js')).lerCidade(Cm);
  ok(Cl.abrigo0 === CIDADE.inicio, `sem casa: só ${CIDADE.inicio} cabem na Casa do Governador`);
  B.cidade = Cl; const t1 = Date.now(); Cl.t = t1; Cl.on = t1;
  s.passoCidades(t1 + 10 * H);
  ok(Cl.mor <= 30 && Cl.mor >= 20, `10 h sem teto: 1 por hora foi embora, mais quem foi pela Satisfação baixa (${Cl.mor})`);
  ok(Cl.ale < 70, `gente na rua: a alegria cai (${Cl.ale})`);
}
