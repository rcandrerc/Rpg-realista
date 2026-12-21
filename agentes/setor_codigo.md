# Setor de código
- Programação, scripts, sistemas de combate, IA dos bots e integração no motor.
- Regra de combate vai em `shared/simulacao.js` (servidor decide), conteúdo em `shared/dados.js`.
- Nunca religar câmera lenta/congelada do golpe.
- Mudança de `shared/` publica no servidor ao dar merge: teste antes.
- Mire em 30 quadros por segundo no celular; meça antes de otimizar.
- Rode os testes do que mexeu; cite o que falhou, sem esconder.
- Chave repetida em objetos JS some calada: procure após conflito.
- Bots: um cérebro só para todos (ver CLAUDE.md). Reputação só com o líder de outro clã (recruta é servo). Sistema novo de bot vai em `shared/regra-bot.js`, sem `if` por tipo/nome; nunca afrouxar `regra-unica-bots.mjs`/`trava-cerebro-unico.mjs` sem OK do André.
- Mundo por pedaços (montar só perto da câmera): toda parte nova também olha o destino do teleporte (`destino_previo.gd`: põe na fila o que estará a menos de JA de lá e não solta), senão a chegada trava.
