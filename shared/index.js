export * from './dados.js';
export { Simulacao, motivoTerreno, retTerreno } from './simulacao.js';
export { Terreno, TELHADO } from './terreno.js';
export { GOOGLE_CLIENT_ID } from './conta.js';
export * from './progresso.js';
export { xpOfflineNpc } from './amiga.js';
export { Leilao, LEILAO, TIPOS_LEILAO, anuncioParaApp } from './leilao.js';
export { QUADRADOS_PLANTIO, areaPlantio, lugarNoQuadrado, tempoArvore, faseArvore } from './plantio.js'; // árvores plantadas (2026-11-16)
export { CAIXA, lancarCaixa, resumoCaixa, diaCaixa, faixaCaixa } from './economia.js'; // livro-caixa da economia (2026-11-16)
export { LEVE } from './leve.js'; // modo leve pelo painel do clã (2026-11-25)
export { moralAgora, nomeUnico, nomesFixosBots, marcarNome, chaveNome, nomeSimples } from './cla.js'; // + nome único dos recrutas (2026-12-08, server/contas.js); // a moral de agora dos recrutas: o diag da ronda (/npcs.json, server/index.js)
export { relatorioTeleportes, teleportesParaSalvar, carregarTeleportes, BOT_DESTRAVA } from './regra-bot.js'; // teleportes de bot do dia: o diag da ronda das 9h (/npcs.json, server/index.js)
export { HISTORIA_KEINGEAM } from './keingeam-historia.js'; // background fixo do Keingeam: a IA de teste lê (server/keingeam-ia.js)
