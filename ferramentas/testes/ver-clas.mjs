// "Ver clãs" (André 2026-12-01: "isso é só pra mim... quero poder ver qualquer clã"): só a conta do André (testador)
// lista os clãs bot e usa "Ver" (a visão do servidor em volta do bot) e "Ver menu" (a ficha inteira, só olhando).
// Outra conta (Luiza, qualquer jogador) não recebe nada. Uso: node ferramentas/testes/ver-clas.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1, testador: true }); a.criando = false; a.ciente = true;
const l = s.adicionarJogador('L', 'Luiza', undefined, { conta: 2 }); l.criando = false; l.ciente = true;
for (let i = 0; i < 40; i++) s.passo(0.05);
s.carregarClasNpc(null);
s.eventos = []; s.avisarProg(a); s.avisarProg(l);
ok(s.eventos.some((e) => e.t === 'prog' && e.para === 'A' && e.verClas) && !s.eventos.some((e) => e.t === 'prog' && e.para === 'L' && e.verClas), 'botão só na conta do André');

s.eventos = []; s.cla('A', { acao: 'clasVer' });
const ev = s.eventos.find((e) => e.t === 'clasVer' && e.para === 'A');
ok(ev && ev.clas.length === CLAS_NPC.length, 'lista todos os clãs bot');
ok(ev.clas.every((C) => C.membros[0]?.lider === 1 && C.membros.length >= 1), 'cada clã começa pelo líder');
ok(ev.clas.find((C) => C.id === 'chama')?.membros.some((o) => o.id === 'dario'), 'Dário na Guarda da Chama');
ok(ev.clas.every((C) => Number.isFinite(C.semana) && Number.isFinite(C.cobra) && Number.isFinite(C.contrata) && C.bau && typeof C.bau === 'object'), 'painel do clã: semana, cobrança, contratação e Baú do Clã');

s.eventos = []; s.cla('L', { acao: 'clasVer' });
ok(!s.eventos.some((e) => e.t === 'clasVer'), 'Luiza: não recebe a lista');

// um bot com corpo no mundo
const x = s.amigosIa.find((o) => CLAS_NPC.some((C) => C.lider === o.AMIGA.id) && o.amiga) || (() => { const o = s.amigosIa.find((q) => q.AMIGA.id === 'dario'); o?.amigaEntrar?.('A', false); return o?.amiga ? o : null; })();
ok(!!x, 'tem líder bot no mundo para olhar: ' + x?.AMIGA.id);
if (x) {
  const id = x.AMIGA.id, antes = JSON.stringify(x.amiga.prog);
  s.cla('A', { acao: 'espiar', id });
  ok(a.espia === x.amiga.id, 'Ver: a visão do André vai para o bot');
  s.eventos = []; s.cla('A', { acao: 'clasVer' });
  const eu = s.eventos.find((e) => e.t === 'clasVer').clas.flatMap((C) => C.membros).find((o) => o.id === id);
  ok(Number.isFinite(eu?.ouro) && typeof eu.fz === 'string', 'membro no mundo: ouro e o que está fazendo');
  s.cla('A', { acao: 'espiar', id: '' });
  ok(a.espia == null, 'Voltar: a visão volta para o herói');
  s.cla('L', { acao: 'espiar', id });
  ok(!l.espia, 'Luiza: Ver num bot não funciona');
  s.eventos = []; s.cla('A', { acao: 'fichaVer', id });
  const f = s.eventos.find((e) => e.t === 'claFicha' && e.para === 'A');
  ok(f && f.rid === id && f.mundo === true && Array.isArray(f.prog.mochila) && Number.isFinite(f.prog.ouro) && f.prog.equip && f.st?.vidaMax > 0, 'Ver menu: mochila, ouro, equipamento e status do bot');
  ok(JSON.stringify(x.amiga.prog) === antes, 'nada mudou no bot');
  s.eventos = []; s.cla('L', { acao: 'fichaVer', id });
  ok(!s.eventos.some((e) => e.t === 'claFicha'), 'Luiza: Ver menu num bot não abre');
}
