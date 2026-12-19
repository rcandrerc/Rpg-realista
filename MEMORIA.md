# MEMORIA (só o que vale hoje, máx 30 linhas; o histórico fica nos PRs)
Repo público: nunca pôr senha, chave ou endereço de servidor aqui.
## Jogo
- Age of Embers, mundo Aethra, vilão Vesper. APK Android 10+ 64-bit. Herói VRoid "Ruiva". Sem classe (estilo pela arma), uma linha de armadura, sem mithril.
- Armadura padrão = Arcana (19/12): casaco de mago do VRoid como Lore base `armadura_{f,m}_r0..r4` (lore.gd `da_armadura`, por raridade de cada peça corpo/pernas/pés; Lore do jogador cobre por cima). Cor do set FIXA por raridade (sem escolha de cor nem de Traje). Pintura: `ferramentas/aparencia/armadura-pinta.py`. Rosto/tiara: depois, à mão.
- Servidor decide o combate (`shared/simulacao.js`); conteúdo em `shared/dados.js`; regra de bot em `shared/regra-bot.js`.
- Jogo = guerra de clãs (desde 20/11, nunca voltar ao de antes). Jogadores nascem Chama; líderes bot da Geada (Gael, Kael, Varek, Ulric, Sigrun, Thorvald) e da Chama (Dário, Leandro, Renata, Rômulo, Moana, Caetano); líderes fixos nunca saem.
- Clã = líder + 4 recrutas (`CLA.recrutas` 4, `vagasCla`: clã Nv 1 = 0 vagas, +1 por nível até o Nv 5). Fundar clã a partir do Nv 5 do herói (`CLA.fundarNv`). A base do clã virou a CIDADE do clã (18/12): ver `agentes/setor_cidade.md`.
- Cérebro único dos bots e diplomacia entre clãs: regras no `CLAUDE.md`; cérebro travado pela frase-código do André (`ferramentas/trava/trava.mjs`, `trava/cerebro.json`).
- Missões (`MISSOES_LIGA`): diárias (Nv 11) e Guilda (Nv 30) ligadas, com bolinha vermelha de prontas (`_bolinha_aba`); história, escolta e Aldo desligadas. Mudou dado que o app lê? Rode `node client/exportar-godot/mundo.mjs`.
- Mundo: névoa aberta até o Nv 30 (`NEVOA_ABERTA`), regiões acima abrem por nível. Área inicial é zona segura (`ZONA_INICIAL`); ferro e cristal só nas minas PvP (`MINAS_PVP`). Plantio (19/12): mapa todo é área de plantio (`shared/plantio-mapa.js`, gere com `ferramentas/cenario/plantio-mapa.mjs`; 2 m de obra, 1 m de estrada, fora de vila), sem árvore permanente (`ARVORES_PERMANENTES`), teto 9.000.
- Botão Destravar (17/12, `DESTRAVAR`): navio mercante/carrinho reaparece no lugar livre mais perto (até 10 m) com a carga; recarga 5 min, barra 5 s, sem combate.
- Lore (roupa só de visual por cima da armadura, álbum que cai de drop): `LORE` em dados.js, `lore.gd`, peças em `godot-prototipo/lore/`. Rapaz: patrulheiro e camponês da Quaternius (`ferramentas/aparencia/lore-outfit.gd`); fotos com `lore-foto.gd`. Roupa inteira no peito veste só a parte de cima; calça/saia e calçado são `<roupa>__baixo/__pe` (`LORE.partes`); número do conjunto em `LORE.numero` (peça nova no fim da lista). Roupas novas: VRoid Studio no PC do GitHub (workflow vroid-teste, pedidos em claude/vroid-cmd). Moça: 8 vestidos do VRoid; meia pintada no corpo vira malha `_Socks` (lore-prep `_meias`). Cor/estampa nossa por cima: `lore-pinta.py` (rodar depois do lore-prep). Cano de bota comprida do VRoid sai como `Onepiece` e vira meia-calça: tirar a superfície ou usar outro calçado (`partes.pe` de outra roupa). Calçado fechado leva `"pe_fechado": true` no dados.json da roupa (esconde o pé da pele, lore.gd `_pe_dentro`; sem isso os dedos furam); sandália de tira (casaco_*, p_d_escuro_pe, p_gotico_pe) fica sem. Bots (19/12): sorteiam 1 Lore (`loreDoBot`, simulacao.js, prog.lore); não dropam.
- Arena PvP 5x5 (clã inteiro) e X1 duelo melhor de 3 na `ARENA_X1` (`PVP.modos`, 15/12). Totem (19/12): preço pela distância, 0,8 ouro/m de 5 em 5, mín. 50 (`taxaTotem(de, para)`).
- Dungeons: 6, todas planas (sem parkour), cada uma é um mundo à parte (a superfície some); líder entra e o time vai junto; máx. 10 ondas.
- Monstros: dano +32%/nível (base 1,8x, golpe máx. 30% da vida), vida +16%/nível. Não mexer nas skills.
- Câmera lenta/congelada do golpe foi removida pelo irmão: nunca religar. Montaria de todos = cavalo (Horse de Henry S, CC-BY 4.0, 19/12; `montaria.gd` DADOS.cavalo, o lobo fica guardado); som de casco `casco_*.ogg` (CC0), o lobo segue com `pata_*`.
## Foco agora (André 18-19/12)
- Cidade do clã (setor Cidade): cidade viva, prédios de entrar, Totem da cidade. Feito 19/12: ruas a pincel (rua/praça sem mato), modo 2D, Armazém no lugar do Baú do Clã (sem Armazém pronto o baú também não é desenhado, `arm: 1` sempre), botão Entregar, botão Salvar (tudo de uma vez), servidor manda só as bases que mudaram, casas por dentro refeitas, taverna com prédio próprio, EMPREGOS parte 1 (`CIDADE.empregos`), Ferraria e Vendinha (exigidas para a Vila), recall na Casa do Governador. Também: encontro do clã na taverna com hidromel, contador de prédios, quadro da Era + SATISFAÇÃO (população sobe/cai por ela, Evoluir com a população no teto). Depois: dicas do Intendente (proposta enviada), empregos parte 2; escola só com OK do André. Ronda das 9h e robôs PARADOS desde 15/12.
## Abortado (não retomar sem pedido)
- Cecília/Dário, segurança, história, economia/lojas, campar boss, jogador offline vira bot.
## Regras do André
- Gameplay/equilíbrio novo: OK do André ANTES de codar. Bug e desempenho: pode fazer e dar merge direto.
- Visual novo: foto no jogo e OK antes; animação: vídeo antes. Mapa: carta branca (08/12).
- Nada some: remoção só com pedido dele e etiqueta "remoção aprovada" (ver `CLAUDE.md`).
- O irmão do André também mexe no repo: mudança dele é intencional, não "consertar" sem OK.
- Avisar atualização pela versão do app ("app 5001"), não só pelo PR. Sempre "merge", nunca "mesclar". Asset só livre para uso comercial, do repo de fontes; nunca VRoid AvatarSample A/B/C.
## Fluxo
- Agentes por cargo: `agentes/` (líder, código, game design, arte, cidade) + regra no topo do `CLAUDE.md`. Antes de mexer num setor, leia o agente dele.
- Todo merge: parte da main mais recente, PR, verificações verdes (inclui "Trava do cérebro"), `nada-some.mjs` e `conferir.mjs` à mão. Merge publica cliente e servidor juntos. Testes em 6 fatias paralelas (`ferramentas/ci/fatiar.mjs`). Inglês do menu do Clã cobrado por `ferramentas/testes/idioma.mjs`.
