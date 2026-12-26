# Merge bloqueado = avisar o André na hora (obrigatória)

André 2026-12-22: verificação com falha ou merge bloqueado em qualquer PR = avisar o André IMEDIATAMENTE (o que travou e o que está sendo feito). Acompanhe as verificações de todo PR até o fim; nunca deixe PR verde parado sem merge.

# Atualização sempre na hora (obrigatória)

André 2026-12-26: toda atualização vai ao ar na hora, app e servidor. O merge publica os dois e o servidor instala sozinho até 5 min depois, com aviso na tela. Os reinícios das 05h e 14h são só limpeza, não seguram nada. Esperar um horário, só quando o André pedir naquele caso.

# Regra de agentes por cargo (obrigatória)

Em TODA tarefa (André 2026-12-19: "era para ser obrigatório usar"), antes de começar, leia o `MEMORIA.md`, o `agentes/lider.md` e o agente de cada setor que a tarefa toca em `agentes/` (setor_codigo.md, setor_gamedesign.md, setor_arte.md, setor_cidade.md), e siga o que eles mandam. Se o André citar um cargo, leia esse. Seja direto e econômico nas palavras, execute a tarefa pedida e atualize o `MEMORIA.md` com um resumo curto do que foi feito, mantendo o arquivo enxuto (máx. 30 linhas). Para entregar: parta da main mais recente (`git fetch origin main`), abra PR, passe a verificação do GitHub e só então dê merge. Nunca push direto na main (o irmão do André também mexe). Nunca ponha senha, chave ou endereço de servidor no `MEMORIA.md`: o repositório é público.

# Regras do rpg-realista

- Respostas e textos do jogo em português do Brasil.
- Conteúdo novo (arma, habilidade, inimigo, mapa) entra em `shared/dados.js`. Regra de combate entra em `shared/simulacao.js`, nunca só no cliente: o servidor é quem decide.
- Não existe classe: o estilo muda pela arma equipada.
- Cérebro único dos bots, PROIBIDO DIVERGIR (André 2026-12-02 e 2026-12-04): moral (limita o grind), vigor (limita o farm), campo de caça e TODO comportamento (rotina, decisões, conversa, time e qualquer sistema novo), online ou offline, valem igual para recruta do jogador, recruta Geada/Dário, membro antigo (Kira, Rufo, Lis, Cecília, Lia), aventureiro e líder bot; o líder só soma cuidar do clã. Regra nova de bot vai em `shared/regra-bot.js`, valendo para todos. Proibido: `if` por tipo de bot (clanpc, recruta, fixoClaNpc, liderClaBot, "sou o líder?"...) ou por nome ('gael', 'dario'... entre aspas ou como chave) fora de `regra-bot.js`; subir a catraca; desligar, pular, apagar ou afrouxar `ferramentas/testes/regra-unica-bots.mjs` e `trava-cerebro-unico.mjs`. Só com OK do André citado no PR.
- EXCEÇÃO ÚNICA ao cérebro único: o Keingeam (André 2026-12-23: "esse vai ser meu... totalmente diferenciado"), amigo bot de verdade com cabeça própria em `shared/keingeam.js` (falas em `shared/keingeam-falas.js`, background fixo em `shared/keingeam-historia.js`, corpo e jogo em `shared/keingeam-jogo.js`, números em `KEINGEAM` do `shared/dados.js`, sem IA). Totalmente desconectado dos outros bots (André 2026-12-23: "é beta... não quero destruir os outros"): joga como jogador do modo leve, com o pulo quando trava como único extra. Só ele; nenhum outro bot usa esse cérebro nem ganha exceção.
- Trava do cérebro (senha): REMOVIDA (André 2026-12-22: "tira a trava dos bots... pode fazer alteração sem me avisar"; 2026-12-25: "eu já removi essa trava"). O cérebro dos bots muda sem senha nem OK prévio; consertos de bot que o relatório das 9h achar entram direto (PR, verificação verde, merge). Todo dia às 9h o relatório diz o que foi alterado no cérebro (e na hora, se o André perguntar). A proteção da main ainda exige uma verificação com o nome "Trava do cérebro": `trava-cerebro.yml` é só um job pulado, que conta como aprovado; não apague antes de o André tirar a exigência no GitHub. A regra do cérebro único acima continua valendo.
- Diplomacia entre clãs (André 2026-12-04): recruta é servo do líder e não tem amizade nem reputação com ninguém, nem com o próprio dono. Reputação/favor existe só entre o jogador e o LÍDER de outro clã; ao ser chamado, o líder decide se atende e traz os recrutas dele. O jogador não fala com os recrutas de outro clã nem dá ordem a eles. A diferença é meu clã x outro clã, nunca o tipo de bot: vale igual para todo líder, de clã de jogador ou de bot, e é parte do "cuidar do clã".
- Humanos (NPCs, bandidos, chefes) usam o mesmo corpo do herói com outra cor, tamanho e equipamento. Monstros precisam de modelo próprio.
- Os avatares VRoid AvatarSample A, B e C nunca entram no jogo (licença não permite uso comercial).
- Asset novo vem do repositório New-Game-Anime-fontes e precisa ser livre para uso comercial. Atualize a tabela de assets do README.
- O herói é anime (VRoid, padrão "Ruiva"); NPCs e bandidos usam o corpo do herói com roupa medieval. Lista em `PERSONAGENS` (`shared/dados.js`).
- Só no jogo HTML (reserva): o soldado tem esqueleto Z-para-cima e o Mixamo Y-para-cima; nos VRM as animações usam a pose `_rest` de `anims.json.gz`. Tudo em `client/src/personagens.js`.
- Visual caprichado desde o começo: texturas reais, luz e sombra. Nada com cara de protótipo.
- Teste no celular: mire em 30 quadros por segundo.

## Nada some (regras do André, 2026-11-02 e 2026-11-07)

Atualização nunca apaga nem sobrepõe recurso anterior. Remoção ou troca só quando o André pede, ou quando uma thread sugere e ele diz sim; aí o PR leva a etiqueta "remoção aprovada" citando o pedido. Dois merges já apagaram coisa sem querer (regra Quimera no #123 por chave repetida em `COMBATE_INIMIGO`; capacete escondido no servidor no #225). Em todo PR, antes do merge:

1. Busque a main mais nova (`git fetch origin main`) e junte no ramo. O irmão do André também mexe: nunca sobreponha o que já está na main.
2. Nos conflitos, mantenha os dois lados. Nunca resolva pegando um lado inteiro.
3. Depois do conflito, procure chave repetida nos objetos e dicionários (`shared/dados.js`, `.gd`, `.json`). Em JS a última chave ganha calada; junte numa só.
4. Rode à mão `node ferramentas/protecao/nada-some.mjs` (o que o ramo apaga em relação à main) e `node ferramentas/protecao/conferir.mjs`. Se algo sumiu sem pedido, traga de volta.
5. Sem trava no GitHub (pedido do André): quem abre o PR faz a conferência.

APK:
- APK para o André só sai de ramo com a main mais nova: rode antes `ferramentas/protecao/antes-do-apk.sh`. APK de ramo velho apaga o que entrou depois.
- Recurso que o André aprovou num APK de teste precisa virar merge na main; senão o próximo APK vem sem ele.
