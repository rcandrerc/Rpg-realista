// Bônus do clã só com os prédios que a Era pede prontos (André 2026-12-23): construir, tirar tudo e ficar igual não pode.
// Uso: node ferramentas/testes/cidade-bonus-predios.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, CLA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { nivelBonusCidade, prediosDaEra, requisitosBonusCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z; s.cla('A', { acao: 'base' });
const B = s.baseDe(a), C = s.cidadeDe(B); delete C.gov;
a.prog.cla.nv = 4; B.nv = 4;
ok(nivelBonusCidade(B) === 1, 'Nv 4 sem prédio nenhum: bônus do Nv 1');
ok(s.bonusCla(a)?.dano === CLA.bonus.dano * 1, `bônus do clã = 1 nível (${s.bonusCla(a)?.dano})`);
// põe pronto tudo o que as Eras 1 a 3 pedem
const pronto = (t) => C.pr.push({ t, lx: 0, lz: 0, r: 0 });
for (let e = 1; e < 4; e++) { const S = CIDADE.eras[e].subir; for (let i = 0; i < (S.casas || 0); i++) pronto('casa'); for (const t of prediosDaEra(e)) if (!C.pr.some((p) => p.t === t)) pronto(t); }
ok(nivelBonusCidade(B) === 4, `com tudo pronto: o bônus do Nv 4 (${nivelBonusCidade(B)})`);
ok(s.bonusCla(a)?.dano === Math.round(CLA.bonus.dano * 4 * 1e4) / 1e4, 'bônus cheio de 4 níveis');
const i = C.pr.findIndex((p) => p.t === 'pescador'); const [tira] = C.pr.splice(i, 1);
ok(nivelBonusCidade(B) === 2, `tirou o pescador (pedido da Aldeia): cai para o Nv 2 (${nivelBonusCidade(B)})`);
// o painel mostra o que falta para o bônus voltar (André 2026-12-24): o pescador vermelho, o resto verde, com ícone e conta
{ const R = requisitosBonusCidade(B), ci = s.cidadeInfo(B);
  ok(R.filter((q) => !q[1]).map((q) => q[2]).join() === 'pescador' && R.every((q) => q.length === 5), `bônus perdido: só o pescador falta (${JSON.stringify(R.filter((q) => !q[1]))})`);
  ok(ci.nb === 2 && Array.isArray(ci.rb) && ci.rb.length === R.length, `cidadeInfo leva o nível do bônus e o quadro dele (nb ${ci.nb})`); }
tira.obra = 3; C.pr.push(tira);
ok(nivelBonusCidade(B) === 2, 'prédio em obra não conta');
delete tira.obra;
ok(nivelBonusCidade(B) === 4, 'pronto de novo: o bônus volta');
ok(requisitosBonusCidade(B).every((q) => q[1] === 1) && s.cidadeInfo(B).nb === 4, 'pronto de novo: o quadro do bônus fica todo verde');
a.prog.cla.nv = 2; B.nv = 2;
ok(nivelBonusCidade(B) <= 2, 'nunca passa do nível do clã');
