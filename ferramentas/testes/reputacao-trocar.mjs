// Trocar missão de reputação (André 2026-12-17): sorteia outra missão do clã, só 1 troca por missão (clã) a cada 24 h, não vale com missão
// em andamento nem depois de cumprida, e o servidor guarda a troca (sobrevive a salvar/carregar).
// Uso: node ferramentas/testes/reputacao-trocar.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO } from '../../shared/index.js';
import { progressoValido } from '../../shared/progresso.js';
import './_relogio-fixo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const j = s.adicionarJogador('F', 'Fogo', undefined, { conta: 801 }); j.criando = false; j.ciente = true; j.prog.nivel = 30;
for (const x of s.amigosIa) x.amigaEntrar?.('F', false);
const avisos = []; const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para) avisos.push(e.texto); return ev0(e); };
const t0 = Date.now(), tipo = (cid = 'chama') => s.missaoRep(j, cid, t0)?.tipo;

const antes = tipo();
ok(s.aliadosInfo(j, t0).every((c) => c.troca === 0), 'sem troca feita: botão livre (troca 0)');
ok(s.trocarMissaoRep(j, 'chama', t0, () => 0) === '' && tipo() !== antes, `Trocar sorteia outra missão (${antes} -> ${tipo()})`);
const depois = tipo();
ok(s.trocarMissaoRep(j, 'chama', t0 + 3600e3).includes('Troca de novo em 23 h'), 'segunda troca na mesma hora: recusa e diz quanto falta');
ok(tipo() === depois, 'a recusa não muda a missão');
ok(s.aliadosInfo(j, t0 + 3600e3).find((c) => c.id === 'chama').troca === 23 * 3600, 'a aba mostra o tempo que falta (23 h)');
// outro clã também fica travado (1 troca por jogador a cada 24 h)
const outro = s.aliadosInfo(j, t0).find((c) => c.id !== 'chama');
ok(outro && outro.troca === 0 && s.aliadosInfo(j, t0 + 3600e3).find((c) => c.id === outro.id).troca === 0, 'outro clã: o Trocar dele segue livre (espera é por missão)');
ok(outro && s.trocarMissaoRep(j, outro.id, t0 + 1e3, () => 0) === '' && s.trocarMissaoRep(j, outro.id, t0 + 2e3).startsWith('Você já trocou'), 'trocar o outro clã funciona, e ele também espera 24 h');
ok(s.trocarMissaoRep(j, 'chama', t0 + 3e3).startsWith('Você já trocou'), 'o clã trocado antes segue em espera');
// 24 h depois: troca de novo, e a missão fica o dia todo igual (sorteio guardado)
ok(s.trocarMissaoRep(j, 'chama', t0 + 86400e3 + 1, () => 0.99) === '', 'depois de 24 h pode trocar');
// guardar e carregar: a missão trocada e o relógio ficam
const p = progressoValido(JSON.parse(JSON.stringify(j.prog)));
ok(p.repTroca?.chama === j.prog.repTroca.chama && p.repM?.s?.chama === j.prog.repM.s.chama, 'salvar/carregar guarda a troca e o relógio');
// já cumprida: não troca
const j2 = s.adicionarJogador('G', 'Gelo', undefined, { conta: 802 }); j2.criando = false; j2.ciente = true; j2.prog.nivel = 30;
s.feitasHojeRep(j2, t0).f.chama = 'ok';
ok(s.trocarMissaoRep(j2, 'chama', t0).includes('já foi cumprida'), 'missão cumprida hoje: não troca');
// falhou: pode trocar e a nova fica livre para aceitar
s.feitasHojeRep(j2, t0).f.chama = 'falhou';
ok(s.trocarMissaoRep(j2, 'chama', t0, () => 0) === '' && !s.feitasHojeRep(j2, t0).f.chama, 'missão que falhou: troca e libera a nova');
// em andamento: não troca
delete j2.prog.repTroca; j2.prog.repA = { cid: 'chama', tipo: 'cacada' };
ok(s.trocarMissaoRep(j2, 'chama', t0).includes('desista'), 'missão em andamento: não troca');
// só o dia: amanhã volta ao sorteio do dia
ok(s.feitasHojeRep(j2, t0 + 86400e3).s?.chama === undefined, 'no dia seguinte o sorteio volta ao normal');
