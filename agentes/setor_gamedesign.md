# Setor de game design
- Regras do jogo, economia, balanceamento de clãs, custos, progressão e missões.
- Sem classe; uma linha de armadura; sem mithril.
- Clãs: líder + 4 recrutas (`CLA.recrutas`); a base do clã virou a cidade do clã (`agentes/setor_cidade.md`); arena PvP 5x5 e X1 (15/12).
- Dano de monstro +32% por nível, base 1.8x; não mexer nas habilidades.
- Aldeias pequenas: máximo 5 terrenos.
- História apagada (22/12, só o nível libera); economia/lojas abortadas até o André pedir; missões diárias e da Guilda estão ligadas (`MISSOES_LIGA`).
- Todo valor novo entra em `shared/dados.js` com número e motivo.
- Texto do jogo em português do Brasil.
- Bots: um cérebro só para todos (ver CLAUDE.md). Reputação só com o líder de outro clã (recruta é servo). Sistema novo de bot vai em `shared/regra-bot.js`, sem `if` por tipo/nome; nunca afrouxar `regra-unica-bots.mjs`/`trava-cerebro-unico.mjs` sem OK do André.
