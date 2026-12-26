// Só a queda de conexão refaz a verificação sozinha; teste que falhou de verdade nunca (26/12, ferramentas/ci/queda-de-rede.mjs).
// Uso: node ferramentas/testes/refazer-queda.mjs
import { quedaDeRede } from '../ci/queda-de-rede.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const job = (name, passo, conclusion = 'failure') => ({ name, conclusion, steps: [{ name: 'Set up job', conclusion: passo === 'Set up job' ? 'failure' : 'success' }, { name: passo, conclusion }, { name: 'Outro', conclusion: 'skipped' }] });
const bom = job('testes (fatia 1)', 'Testes da fatia (4 em paralelo; quem falha roda de novo sozinho)', 'success'), resumo = job('testes', 'Run if [ "" = sim ]');
const caiu = job('testes (fatia 12)', 'Run actions/checkout@v4'), teste = job('testes (fatia 3)', 'Testes da fatia (4 em paralelo; quem falha roda de novo sozinho)');
ok(quedaDeRede([bom, caiu, resumo]), 'caiu ao baixar o código (PR 1947): refaz');
ok(quedaDeRede([bom, job('testes (fatia 2)', 'Run npm ci'), resumo]), 'caiu ao baixar as dependências: refaz');
ok(!quedaDeRede([bom, teste, resumo]), 'teste falhou: não refaz');
ok(!quedaDeRede([caiu, teste, resumo]), 'caiu numa e teste falhou em outra: não refaz');
ok(!quedaDeRede([bom, resumo]), 'só o resumo vermelho: não refaz');
ok(!quedaDeRede([{ name: 'x', conclusion: 'failure', steps: [] }]), 'falhou sem passo nenhum: não refaz');
ok(!quedaDeRede([]), 'sem job: não refaz');
