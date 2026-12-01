// Bot preso no muro da base do clã (André 2026-12-01: "o Dário tá preso na minha muralha... pela cerca eles passavam, pela
// muralha não"). Dentro da base com muro, indo para um ponto atrás do muro de trás, ele tem que sair pelo portão principal
// (saidaDaBase) e chegar lá; e de fora para dentro também. Uso: node ferramentas/testes/bot-muro-portao.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); a.prog.cla.nv = 5; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a); B.muro = 1; s.refazerBases(); if (s.terreno) s.refazerSolidosLotes();
const D = s.basesDesenho[B.k], h = D.centro / 2;
const x = s.amigosIa.find((y) => y.AMIGA.terreno) || s.amigosIa[0];
x.amigaEntrar('A', false);
const j = x.amiga;
// o bot só anda até o ponto (a cabeça dele fica presa no "andar" para o ponto, sem passeio, time nem trabalho)
const tenta = (de, para, seg, nome) => {
  Object.assign(j, { x: de.x, z: de.z, y: s.terreno.altura(de.x, de.z), montado: null, time: null });
  j.ia.portao = null; j.ia.muroT = 0; s.teleportes = 0;
  let d = Infinity, portao = false;
  for (let i = 0; i < seg / 0.05; i++) {
    d = Math.hypot(j.x - para.x, j.z - para.z); if (d < 1) break;
    Object.assign(j.ia, { fase: 'andar', rota: [para], av: null, chegou: null, noTime: false, jantar: null });
    s.passo(0.05);
    if (Math.abs(j.x - B.x) < 3 && Math.abs(j.z - (B.z + h)) < 1.5) portao = true; // passou pelo portão principal
    if (process.env.DBG && i % 40 === 0) console.log(i, j.x.toFixed(1), j.z.toFixed(1), JSON.stringify(j.ia.portao), s.teleportes | 0, JSON.stringify(j.entrada));
  }
  // pode "aparecer" uns metros adiante quando um móvel tapa o ponto do caminho, mas nunca atravessa o muro: passa pelo portão
  ok(d < 1.5 && (s.teleportes | 0) <= 3, `${nome}: chegou (falta ${d.toFixed(1)} m, ${s.teleportes | 0} pulos curtos)`);
  ok(portao, `${nome}: passou pelo portão principal`);
};
tenta({ x: B.x, z: B.z - h + 3 }, { x: B.x, z: B.z - h - 6 }, 240, 'de dentro para trás do muro');
tenta({ x: B.x, z: B.z - h - 6 }, { x: B.x + 3, z: B.z - h + 3 }, 240, 'de trás do muro para dentro');
