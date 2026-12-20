// Começo do zero (André 2026-12-03, depois do reset: "não consigo escolher meu lugar... o terreno tá travado"; "a área até o
// nível 30 já devia começar toda desbloqueada"; "vê se resolve mesmo"): jogador Nv 1 sem clã funda o clã, contrata no
// Recrutador e escolhe o lugar da base na área do começo. Uso: node ferramentas/testes/comeco-nv1-base.mjs
import { Simulacao, MAPA_CLAREIRA, NEVOA_ABERTA, CLA } from '../../shared/index.js';
import { zonaFechadaEm, ZONAS_GEO, liberado } from '../../shared/historia.js';
const ok = (v, m) => { if (!v) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

ok(NEVOA_ABERTA.ate === 48, 'névoa aberta até o Nv 48 (André 2026-12-17: Vael inteiro sem névoa)');
const abertas = ZONAS_GEO.filter((Z) => !Z.selo && liberado({ nivel: 1 }, Z.id)).map((Z) => Z.id);
ok(['1b', '1c', '1d', '1f', 'B1', 'B2', 'B3', 'B4'].every((id) => abertas.includes(id)), `Nv 1: Vael inteiro aberto (${abertas})`);
ok(!liberado({ nivel: 1 }, 'C'), 'acima do Nv 48 continua pelo nível (Ilha do Meio, Nv 50)');

const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }); a.criando = false; a.ciente = true;
const av = []; const ev = () => { const l = s.eventos.filter((e) => e.para === 'A'); s.eventos = []; return l; };
ok(a.prog.nivel === 1 && !a.prog.cla, 'jogador novo: Nv 1, sem clã');
s.cla('A', { acao: 'fundar', nome: 'Brasil' });
ok(!a.prog.cla, 'no Nv 1 ainda não funda o clã (só do Nv 5: CLA.fundarNv)');
a.prog.nivel = 5; // André 2026-12-03: "pode criar o clã nível 5"
s.cla('A', { acao: 'fundar', nome: 'Brasil' });
ok(a.prog.cla?.n === 'Brasil', 'funda o clã no Nv 5');
// contrata no Recrutador da Clareira
const R = MAPA_CLAREIRA.npcs.find((n) => /recrutador/i.test(n.nome || '') && !/geada/i.test(n.id || '')) || MAPA_CLAREIRA.npcs.find((n) => /recrut/i.test(n.id || ''));
if (R) { a.x = R.x + 1; a.z = R.z + 1; }
a.prog.ouro = 100000;
const T = CLA.tiers[0];
s.cla('A', { acao: 'recrutar', tier: T.id }); s.passo(0.1);
ok(a.prog.cla.m.length === 0, 'clã Nv 1 não tem vaga (só a base, André 2026-12-03)');
a.prog.cla.nv = 2; s.cla('A', { acao: 'recrutar', tier: T.id }); s.passo(0.1);
ok(a.prog.cla.m.length === 1, `contrata um recruta no Recrutador (${ev().filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ')})`);
// escolhe a base perto da Clareira: o primeiro lugar bom num anel em volta do começo
let lugar = null;
for (let r = 60; r <= 400 && !lugar; r += 20) for (let i = 0; i < 24 && !lugar; i++) {
  const x = Math.round(Math.cos(i / 24 * 2 * Math.PI) * r), z = Math.round(Math.sin(i / 24 * 2 * Math.PI) * r);
  if (!s.motivoLugarBase(a, x, z, 'chama', Object.values(s.basesCla || {}))) lugar = { x, z };
}
ok(!!lugar, `há lugar para a base perto do começo (${lugar?.x}, ${lugar?.z})`);
ev(); s.verLugarBase(a, lugar);
ok(ev().some((e) => e.t === 'baseVer' && e.ok), 'a prévia no mapa mostra o lugar liberado');
s.cla('A', { acao: 'base', ...lugar });
ok(!!s.baseDe(a), `funda a base no lugar escolhido (${ev().filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ')})`);
process.exit(process.exitCode || 0);
