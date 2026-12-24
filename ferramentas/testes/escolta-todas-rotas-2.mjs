// A outra metade das rotas de escolta-todas-rotas.mjs (24/12: dividido em 2 para a verificação do GitHub rodar em paralelo).
// Uso: node ferramentas/testes/escolta-todas-rotas-2.mjs
process.env.ESCOLTA_ROTAS_PARTE = '2/2';
await import('./escolta-todas-rotas.mjs');
