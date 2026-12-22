// Lobo só no nível dele (André 2026-11-11: "até eu fazer a missão, vou a pé"; desde 2026-12-22 a história saiu e só o
// nível libera, pela tabela HISTORIA de shared/dados.js). Trava as duas pontas: o servidor não deixa montar antes do nível
// e o app (Godot) não mostra o botão nem chama o lobo no "Ir para", nem com a conexão caída.
// Uso: node ferramentas/testes/lobo-nivel.mjs
import { readFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, HISTORIA } from '../../shared/index.js';
import { liberado } from '../../shared/historia.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const gd = (f) => readFileSync(new URL(`../../godot-prototipo/${f}`, import.meta.url), 'utf8');

// servidor: abaixo do nível não monta; no nível monta; conta antiga que já tinha amansado o lobo (hist.p) monta
const iLobo = HISTORIA.findIndex((M) => M.libera.includes('lobo')), nv = HISTORIA[iLobo]?.nv;
ok(iLobo >= 0 && nv > 1, `uma linha da tabela libera o lobo (Nv ${nv})`);
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana');
j.prog.cavalo = 1; // tem cavalo (desde o Estábulo, 2026-12-19, conta nova compra o dela; aqui o teste é o nível)
const tentar = () => { j.montado = null; j.trava = 0; s.montar('A'); return !!j.montado; };
ok(!liberado(j.prog, 'lobo') && !tentar(), 'personagem novo: não monta');
j.prog.nivel = nv - 1; ok(!tentar(), `Nv ${nv - 1}: ainda não monta`);
j.prog.nivel = nv; ok(tentar(), `Nv ${nv}: monta`);
j.prog.nivel = 1; j.prog.hist = { v: 3, p: iLobo + 1 }; ok(tentar(), 'conta antiga que já tinha aberto o lobo: monta');
j.prog.hist = { v: 3, p: iLobo }; ok(!tentar(), 'conta antiga que ainda não tinha aberto o lobo, no Nv 1: não monta');

// app: o botão e o "Ir para" usam a regra estrita (progresso da conta, mesmo sem conexão)
const main = gd('main.gd'), rota = gd('rota.gd'), nevoa = gd('nevoa.gd'), online = gd('online.gd');
ok(/hud\.mostrar_botao\("montar", montaria != null or nevoa == null or nevoa\.liberado\("lobo", true\)\)/.test(main), 'main.gd: botão do lobo some até liberar (estrito)');
ok(main.includes('elif nevoa and not nevoa.liberado("lobo", true):'), 'main.gd: tocar no botão antes do nível não monta');
ok(rota.includes('if m.nevoa and not m.nevoa.liberado("lobo", true):'), 'rota.gd: o "Ir para" vai a pé antes do nível');
ok(/func liberado\(k: String, estrito := false\)/.test(nevoa) && /var h: Dictionary = hist_conta\(\) if estrito else hist\(\)/.test(nevoa), 'nevoa.gd: liberado estrito usa o progresso da conta');
ok(/func hist_conta\(\)[\s\S]*?if h is Dictionary:\n\t\treturn h\n\tif tem_conta\(\):\n\t\treturn \{"p": 0/.test(nevoa), 'nevoa.gd: queda de conexão não abre o lobo');
ok(/if not sm and m\.rota and m\.rota\.ativo:[^\n]*\n\t+m\.rota\.a_pe = true/.test(online), 'online.gd: servidor recusou o lobo, o "Ir para" segue a pé (sem chamar e soltar)');
