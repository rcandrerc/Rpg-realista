// A outra metade das partes de aliados-robo.mjs (24/12: dividido em 2 para a verificação do GitHub rodar em paralelo).
// Uso: node ferramentas/testes/aliados-robo-2.mjs
process.env.ALIADOS_ROBO_PARTE = '2/2';
await import('./aliados-robo.mjs');
