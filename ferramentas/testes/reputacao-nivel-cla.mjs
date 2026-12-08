// André 2026-12-07 ("perdi meu Clan conhecido em poucos minutos de time"): o clã aliado subir de nível não derruba o seu
// nível de reputação (os pontos acompanham o multiplicador multCla), e ter o líder no time não tira pontos, só o tempo da semana.
// Uso: node ferramentas/testes/reputacao-nivel-cla.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC } from '../../shared/index.js';
import { nivelRep } from '../../shared/reputacao.js';
import { progressoValido } from '../../shared/progresso.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const j = s.adicionarJogador('J', 'Herói', undefined, { conta: 803 }); j.criando = false;
const K = CLAS_NPC.find((k) => k.raca === REPUTACAO.raca); s.clasNpc[K.id].nv = 1;
s.ganharRep(j, K.id, 110);
ok(nivelRep(s.repCom(j, K.id).r, s.multCla(K.id)) === 1, 'com 110 pontos num clã Nv 1: Conhecido');
s.clasNpc[K.id].nv = 3; // o clã subiu (multCla 1 -> 1,5)
const R = s.repCom(j, K.id);
ok(nivelRep(R.r, s.multCla(K.id)) === 1 && R.r === 165, `o clã subiu para Nv 3: segue Conhecido (${R.r} pontos)`);
j.prog.repM = { dia: '2026-12-07', f: { [K.id]: 'falhou' }, m: { [K.id]: 'O tempo da missão acabou' } };
const salvo = progressoValido(JSON.parse(JSON.stringify(j.prog)));
ok(salvo?.rep?.[K.id]?.m === R.m, 'o multiplicador fica salvo (não reescala de novo ao entrar)');
ok(salvo?.repM?.m?.[K.id] === 'O tempo da missão acabou', 'o motivo da falha fica salvo');
const antes = R.r; R.us = 600; s.repCom(j, K.id);
ok(s.repCom(j, K.id).r === antes, 'usar o tempo da semana não mexe nos pontos');
