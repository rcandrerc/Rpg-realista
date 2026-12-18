// Bot dentro da casa dele sai pela PORTA, nunca pela parede (relatório das 9h de 2026-12-03: o ponto (700,180) com 31
// teleportes era o Ulric dentro da casa da base dele; ia direto para fora, empurrava a parede do fundo e o destrava de 15 s
// o passava por ela). Vale para todo bot (regra única): indo para fora por irDireto (mira) ou viagem longa (irLongeAmiga),
// sai pela porta e, com o destino atrás da casa, dá a volta pelos cantos. Uso: node ferramentas/testes/bot-porta-casa.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { pecaDaCasa, casaX0, casaZ0 } from '../../shared/amiga.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
s.passoBasesNpc();
const x = s.amigosIa.find((o) => o.AMIGA.id === 'ulric' && o.loteDaAmiga(true)) || s.amigosIa.find((o) => o.AMIGA.rival && o.loteDaAmiga(true));
ok(x, `bot com lote na base do clã (${x?.AMIGA.id})`);
const j = x.amiga, L = x.loteDaAmiga(true);
for (const c of x.AMIGA.casa) x.colocarPeca(L, pecaDaCasa(L.def, c));
ok(L.pecas.some((q) => q.k === 'porta') && L.pecas.some((q) => q.k === 'parede'), 'casa inteira, com porta e paredes');
const [a0, b0, a1, b1] = x.AMIGA.dentro, X0 = casaX0(L.def), Z0 = casaZ0(L.def);
const porta = { x: X0 + x.AMIGA.porta[0], z: Z0 + x.AMIGA.porta[1] };
// conta os teleportes DESTE bot (destrava, parede, portão)
let teles = []; const reg = x.teleRegAmiga;
x.teleRegAmiga = function (jj, para, motivo) { if (jj === j) teles.push(motivo); return reg.call(this, jj, para, motivo); };
// a cabeça DELE só manda ir (o resto da vida dele fica de fora): o que se testa é o caminho do passo, igual para todo bot.
// O contexto do bot é uma janela para a mesma Simulacao (contextoDeAmigo): trocar a função vale para todos, então só o Ulric
let plano = null; const cab = x.cabecaAmiga;
x.cabecaAmiga = function (dt) { if (this.amiga !== j || !plano) return cab.call(this, dt); if (plano.modo === 'longe') this.irLongeAmiga(j, plano.alvo.x, plano.alvo.z, dt); else this.irDireto(j, plano.alvo.x, plano.alvo.z, false); };
const ida = (modo, alvo, seg) => {
  Object.assign(j, { x: X0 + (a0 + a1) / 2 - 1, z: Z0 + b0 + 0.9, y: s.terreno.altura(X0 + (a0 + a1) / 2 - 1, Z0 + b0 + 0.9), montado: null, morto: false });
  Object.assign(j.ia, { fase: 'pensar', av: null, viagem: null, portao: null, destrava: null, desvioParede: null, casaT: 0, muroT: 0, rota: [] });
  teles = [];
  plano = { modo, alvo };
  let saiu = null, minPorta = Infinity, chegou = null;
  for (let i = 0; i < seg * 20; i++) {
    s.passo(0.05);
    if (saiu == null) minPorta = Math.min(minPorta, Math.hypot(j.x - porta.x, j.z - porta.z));
    if (saiu == null && !x.dentroDaCasa(L, j)) saiu = i / 20;
    if (chegou == null && Math.hypot(j.x - alvo.x, j.z - alvo.z) < 1.5) chegou = i / 20;
  }
  return { saiu, minPorta, chegou, teles: [...teles] };
};
ok(x.dentroDaCasa(L, { x: X0 + (a0 + a1) / 2 - 1, z: Z0 + b0 + 0.9 }), 'o ponto de partida é dentro da casa, rente à parede do fundo');
// 1) para trás da casa, 12 m (a linha reta corta a parede do fundo): porta, canto da frente, canto de trás, destino
{ const alvo = { x: X0 + (a0 + a1) / 2, z: Z0 + b0 - 12 }, r = ida('direto', alvo, 60);
  ok(r.saiu != null && r.saiu < 15, `atrás da casa: saiu da casa em ${r.saiu} s (antes: só no destrava de 15 s, pela parede)`);
  ok(r.minPorta < 1.3, `atrás da casa: saiu pela porta (passou a ${r.minPorta.toFixed(2)} m dela)`);
  ok(r.chegou != null, `atrás da casa: chegou ao destino em ${r.chegou} s`);
  ok(!r.teles.length, `atrás da casa: nenhum teleporte (${r.teles.join(', ') || 'nenhum'})`); }
// 2) viagem longa (irLongeAmiga) para trás da casa, 60 m: o mesmo caminho pela porta
{ const alvo = { x: X0 + (a0 + a1) / 2 + 3, z: Z0 + b0 - 60 }, r = ida('longe', alvo, 40);
  ok(r.saiu != null && r.saiu < 15 && r.minPorta < 1.3, `viagem longa: saiu pela porta em ${r.saiu} s (a ${r.minPorta.toFixed(2)} m dela)`);
  ok(!r.teles.some((m) => /destrava|parede|portão/.test(m)), `viagem longa: sem destrava nem pulo de parede (${r.teles.join(', ') || 'nenhum'})`); }
// 3) andando dentro de casa: nada de porta
{ const alvo = { x: X0 + a1 - 1, z: Z0 + b1 - 1 }, r = ida('direto', alvo, 8);
  ok(r.saiu == null && r.chegou != null, `dentro de casa: andou até o outro canto sem sair (chegou em ${r.chegou} s)`);
  ok(!r.teles.length, 'dentro de casa: nenhum teleporte'); }
