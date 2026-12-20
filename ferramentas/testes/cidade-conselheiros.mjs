// Os conselheiros da cidade (plano aprovado pelo André em 17/12, parte 6): cada Era traz um (Intendente, Mestre de obras,
// Tesoureiro, Capitão); o Intendente avisa antes de faltar comida e lenha; o Mestre de obras conserta mais rápido e avisa
// o prédio caindo. Sem rede. Uso: node ferramentas/testes/cidade-conselheiros.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE } from '../../shared/index.js';
import { conselheirosCidade, temConselheiro, alertaCidade, desgasteHora, vidaPredio, lerCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

// cada Era traz um conselheiro
ok(conselheirosCidade(1).join() === 'intendente', 'Acampamento: só o Intendente');
ok(conselheirosCidade(2).join() === 'intendente,mestre', 'Aldeia: + Mestre de obras');
ok(conselheirosCidade(3).length === 3 && conselheirosCidade(4).length === 4 && conselheirosCidade(5).length === 4, 'Vila + Tesoureiro, Cidade + Capitão, Capital com os 4');
ok(!temConselheiro(1, 'mestre') && temConselheiro(2, 'mestre'), 'o Mestre de obras chega na Aldeia');

// o Intendente avisa antes de faltar
{
  const C = lerCidade({ mor: 20, arm: { peixe: 100, grao: 100, carne: 100, lenha: 100 } });
  ok(alertaCidade(C, 1) === '', 'tudo guardado: nenhum aviso');
  C.arm = { peixe: 3, grao: 3, carne: 3, lenha: 100 }; // 9 de comida para 20 x 0,5 por dia = ~21 h
  ok(/^Intendente: a comida acaba em \d+ h$/.test(alertaCidade(C, 1)), `comida curta: ${alertaCidade(C, 1)}`);
  C.arm = { peixe: 100, grao: 100, carne: 100, lenha: 0.5 };
  ok(/^Intendente: a lenha acaba em \d+ h$/.test(alertaCidade(C, 1)), `lenha curta: ${alertaCidade(C, 1)}`);
  C.fome = 2;
  ok(alertaCidade(C, 1) === 'Intendente: o povo está com fome!', 'fome vem primeiro');
}
// o Mestre de obras: avisa o prédio caindo (só da Aldeia em diante) e conserta mais rápido
{
  const C = lerCidade({ mor: 10, arm: { peixe: 100, grao: 100, carne: 100, lenha: 100 }, pr: [{ t: 'casa', lx: 10, lz: 0, v: 20 }] });
  ok(alertaCidade(C, 1) === '', 'no Acampamento ninguém avisa o prédio caindo');
  ok(/^Mestre de obras: Casa de madeira está caindo \(20%\)$/.test(alertaCidade(C, 2)), `Aldeia: ${alertaCidade(C, 2)}`);
  C.pr[0].v = 0;
  ok(/virou ruína/.test(alertaCidade(C, 2)), `ruína: ${alertaCidade(C, 2)}`);
  const sem = lerCidade({ mor: 10, arm: { madeira: 500, pedra: 500 }, pr: [{ t: 'casa', lx: 10, lz: 0, v: 40 }] });
  const com = lerCidade({ mor: 10, arm: { madeira: 500, pedra: 500 }, pr: [{ t: 'casa', lx: 10, lz: 0, v: 40 }] });
  desgasteHora(sem, 1); desgasteHora(com, 2);
  const a = vidaPredio(sem.pr[0]) - 40, b = vidaPredio(com.pr[0]) - 40;
  ok(Math.abs(b / a - CIDADE.mestre.conserto) < 0.05, `com o Mestre o conserto anda ${Math.round((b / a - 1) * 100)}% mais rápido (${a.toFixed(2)} -> ${b.toFixed(2)} por hora)`);
}

// no servidor: o aviso vai para o app (desenho e info) e para o líder no jogo, sem repetir
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const C0 = CLAS_NPC.find((C) => C.id === 'geada'), B = s.baseDoClaNpc(C0);
B.nv = 1; s.clasNpc.geada.nv = 1; delete B.cidade;
s.clasNpc.geada.cofre = 1e5; // o salário sai do cofre do clã (CIDADE.mercado, André 2026-12-20): sem ouro, o Tesoureiro avisaria antes
s.obraBotCidade = () => false;
const Cd = s.cidadeDe(B);
ok(s.cidadeInfo(B).cons.join() === 'intendente', 'o app sabe quais conselheiros a cidade tem');
const j = s.adicionarJogador('L', 'Líder', undefined, { conta: 9001 }); j.criando = false;
B.dono = j.conta; j.prog.cla = { n: 'Teste', c: Date.now(), cofre: 0, sem: Date.now() + 1e9, m: [], log: [], nv: 1 };
const avisos = [];
const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para === 'L') avisos.push(e.texto); return ev0(e); };
const t0 = Date.now(); Cd.t = t0; Cd.on = t0; Cd.mor = 20; Cd.arm = { peixe: 2, grao: 2, carne: 2, lenha: 100, madeira: 0, pedra: 0 };
s.passoCidades(t0 + 3600e3);
ok(avisos.length === 1 && /^Intendente:/.test(avisos[0]), `o líder recebeu: ${avisos[0]}`);
ok(j.prog.cla.log.some((l) => /^Intendente:/.test(l.txt)), 'e ficou no registro do clã');
ok(/^Intendente:/.test(s.cidadeDesenho(B).al || ''), `o desenho da base leva o aviso: ${s.cidadeDesenho(B).al}`);
const n = avisos.length;
s.passoCidades(t0 + 2 * 3600e3);
ok(avisos.length === n, `o mesmo aviso não repete toda hora (${avisos.length} aviso)`);
// tudo em ordem de novo: o aviso some do desenho
Cd.arm = { peixe: 300, grao: 300, carne: 300, lenha: 300 }; Cd.fome = 0;
s.passoCidades(t0 + 3 * 3600e3);
ok(!s.cidadeDesenho(B).al, 'comida guardada de novo: o aviso some');
