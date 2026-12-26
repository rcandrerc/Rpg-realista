// A verificação falhou só porque a conexão caiu antes de começar a testar? (26/12, PR 1947: numa das 14 fatias o GitHub não
// conseguiu baixar o código de si mesmo em 3 tentativas, e o merge esperou alguém mandar refazer.)
// Lê os jobs do run (API do GitHub, na entrada) e escreve "sim" se TODO job que falhou parou num passo de preparo (baixar o
// código, o Node, as dependências). Um teste que falhou de verdade nunca conta: aí é "nao" e fica vermelho.
// Uso: gh api repos/R/actions/runs/ID/jobs?per_page=100 | node ferramentas/ci/queda-de-rede.mjs
const PREPARO = /^(Set up job|Run actions\/(checkout|setup-node|cache)@|Run npm ci$|Cópia do mundo)/;
const RESUMO = 'testes'; // o job que só junta o resultado das fatias: vermelho porque uma delas caiu

export function quedaDeRede(jobs) {
  const ruins = jobs.filter((j) => ['failure', 'timed_out', 'startup_failure'].includes(j.conclusion) && j.name !== RESUMO);
  return ruins.length > 0 && ruins.every((j) => {
    const p = (j.steps || []).find((s) => s.conclusion === 'failure');
    return !!p && PREPARO.test(p.name);
  });
}

if (process.argv[1]?.endsWith('queda-de-rede.mjs')) {
  let t = ''; for await (const p of process.stdin) t += p;
  console.log(quedaDeRede(JSON.parse(t).jobs || []) ? 'sim' : 'nao');
}
