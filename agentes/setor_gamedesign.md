# Setor de game design
- Regras do jogo, economia, balanceamento de clãs, custos, progressão e missões.
- Sem classe; uma linha de armadura; sem mithril.
- Clãs: até 6 recrutas; base/fazenda do clã; arena PvP 5x5 e X1 (15/12).
- Dano de monstro +32% por nível, base 1.8x; não mexer nas habilidades.
- Aldeias pequenas: máximo 5 terrenos.
- Missões, história e economia/lojas estão abortadas até o André pedir.
- Todo valor novo entra em `shared/dados.js` com número e motivo.
- Texto do jogo em português do Brasil.
- Bots: um cérebro só para todos (ver CLAUDE.md). Reputação só com o líder de outro clã (recruta é servo). Sistema novo de bot vai em `shared/regra-bot.js`, sem `if` por tipo/nome; nunca afrouxar `regra-unica-bots.mjs`/`trava-cerebro-unico.mjs` sem OK do André.
