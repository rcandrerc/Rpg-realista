// Bot preso no muro da base do clã (André 2026-12-01: "o Dário tá preso na minha muralha... pela cerca eles passavam, pela
// muralha não"). Dentro da base com muro, indo para um ponto atrás do muro de trás, ele tem que sair pelo portão principal
// (saidaDaBase) e chegar lá; e de fora para dentro também. Uso: node ferramentas/testes/bot-muro-portao.mjs
import './_base-antiga.mjs';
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
// alvo colado no muro por fora (André 2026-12-02: "eles não estão encostando no muro, estão próximos... rodando a minha base"):
// o ponto ficava na faixa de 2 m que o contorno trata como "base", e o bot dava volta nos cantos sem nunca chegar
{
  const para = { x: B.x + 2, z: B.z - h - 1 }; // atrás do muro, a 1 m dele
  Object.assign(j, { x: B.x - 3, z: B.z + h + 8, y: s.terreno.altura(B.x - 3, B.z + h + 8), montado: null, time: null });
  j.ia.portao = null; j.ia.muroT = 0; s.teleportes = 0;
  let d = Infinity, i = 0;
  for (; i < 120 / 0.05; i++) {
    d = Math.hypot(j.x - para.x, j.z - para.z); if (d < 1.2) break;
    Object.assign(j.ia, { fase: 'andar', rota: [para], av: null, chegou: null, noTime: false, jantar: null });
    s.passo(0.05);
  }
  ok(d < 1.5 && (s.teleportes | 0) <= 3, `alvo colado no muro por fora: chega sem rodar a base (falta ${d.toFixed(1)} m em ${Math.round(i * 0.05)} s, ${s.teleportes | 0} pulos)`);
}
// diária de plantar (André 2026-12-02: o Dário rodando a base do André): a base fica em cima da área de plantio e ninguém
// planta ali; o bot não escolhe quadrado dentro da área de base nenhuma
{
  const { naBaseCla, QUADRADOS_PLANTIO, PLANTIO } = await import('../../shared/index.js');
  const Q = PLANTIO.quadrado, naBase = [...QUADRADOS_PLANTIO.keys()].filter((k) => { const [i, kk] = k.split(',').map(Number); return naBaseCla(i * Q + Q / 2, kk * Q + Q / 2); });
  x.moradiaAmiga = () => ({ x: B.x, z: B.z }); // mora "dentro" da base: o mais perto seria sempre um quadrado dela
  const q = x.quadradoPlantioAmiga(j, new Set());
  ok(!q || !naBaseCla(q.x, q.z), `plantar: não escolhe quadrado na base do clã (${naBase.length} quadrados de plantio na área da base; escolheu ${q ? Math.round(q.x) + ',' + Math.round(q.z) : 'nenhum'})`);
}
// e qualquer coleta com alvo no mapa (lenha, minério, pesca, farm do clã): nada dentro de base de clã (André 2026-12-02:
// "vai zerar todos, né?")
{
  const { naBaseCla } = await import('../../shared/index.js');
  j.prog.prof = { lenha: { xp: 1e6 }, min: { xp: 1e6 }, pesca: { xp: 1e6 } };
  const dentro = [...s.coletaveis.values()].filter((no) => naBaseCla(no.x, no.z)).length;
  const alvos = ['lenha', 'minerar', 'pescar'].map((t) => x.lugarColetaAmiga(j, t)).filter(Boolean);
  ok(alvos.every((c) => !naBaseCla(c.x, c.z)), `coleta: nenhum alvo dentro de base (${dentro} nós de coleta na área de bases; ${alvos.length} alvos escolhidos fora)`);
}
