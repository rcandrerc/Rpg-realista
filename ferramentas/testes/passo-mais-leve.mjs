// Passo do servidor mais leve, o mesmo jogo (ronda dos robôs de 07/12, carta branca de desempenho). A medida por parte
// (server/partes-passo.js) mostrou na Oracle o herói de cada jogador/bot como a parte mais cara do passo, e o envio logo
// atrás. Quatro contas ficaram mais baratas sem mudar o resultado; este teste confere cada uma contra a conta de antes:
//  1. teto das casas (shared/terreno.js teto): só as casas da célula de 8 m do ponto (gradeTeto), não as ~600.
//  2. qual peça está mais alta num ponto (rochaEm): só as peças da célula (gradeSolidos); empate de altura = a primeira
//     da lista, como antes (a parede de casa à frente pergunta isso 56 vezes).
//  3. alvo mais perto (shared/simulacao.js maisPerto): sem montar a lista de inimigosDe (a distância antes da regra).
//  4. envio (server/visao.js): o texto de cada corpo só sai quando um celular perto dele precisa (a mesma mensagem).
//  5. lista de inimigos (shared/simulacao.js inimigosDe): a entrada protegida sem chamar (no bot cada chamada passava pela
//     janela dele, amiga.js contextoDeAmigo, uma por monstro); e o bot que coleta, protege ou caça sozinho procura sem
//     montar a lista (primeiroInimigo = inimigosDe(c).find(f); inimigoPerto = o mais perto de P abaixo do máximo).
//     Na procura pelo mais perto, a conta sem raiz vem antes do Math.hypot (distAbaixo: nunca descarta quem ficaria abaixo).
//  6. esbarrão entre corpos (colidirCorpos): sem montar a lista de todos, e longe num eixo ou pela conta sem raiz não paga a
//     raiz (o mesmo empurrão, na mesma ordem).
//  7. linha de visão da magia (visaoLivre) e projétil batendo (projBate): só os obstáculos das células da grade de colisão
//     em volta (obstaculosNaCaixa), não os ~3.100 da Oracle a cada pergunta. Conferido contra a lista inteira (a de antes).
//  8. quadrado de plantio do bot (amiga.js quadradoPlantioAmiga): os ~12 mil quadrados já separados em números e a
//     distância antes (a conta sem raiz); antes cada busca fazia key.split em todos, até 30 buscas por saída (picos de 150 ms).
//  9. chão das bases (terrapleno.js chaoDasBases): com a mesma lista, a mesma grade e as edições dela ainda na grade, não
//     refaz (refazerBases refazia o chão de todas as bases a cada mudança de base); a grade fica igual à da conta refeita.
// 10. peças sólidas dos terrenos (simulacao.js refazerSolidosLotes): o chão embaixo de cada peça olha só as rochas e casas
//     do mapa da célula de 8 m do ponto (terreno.js maiorFixa), não as ~375, e o piso procura só nas fundações do lote, não
//     em todas as peças (~44 ms por vez na Oracle). Os obstáculos e as casas dos jogadores saem iguais aos da conta de antes.
// 11. bot indo para o campo de caça (amiga.js passoSozinhoAmiga, fase 'ir'): procura o monstro só a menos de 10 m dele
//     (alvoSozinhoAmiga com max), porque na ida só o de menos de 10 m importa (briga no caminho); antes a busca sem limite
//     passava o filtro em ~400 dos ~540 monstros a cada passo de cada bot indo caçar. A mesma decisão e o mesmo alvo, no
//     limite de 10 m (exatos, um número abaixo e um acima), empate, nível alto, fora do campo, caverna e nos passos de
//     verdade (na caçada, a busca continua sem limite). E loteDaAmiga lê this.AMIGA.conta uma vez (no bot cada leitura
//     passava pela janela dele): o mesmo lote.
// 12. clãs bot no banco (cla.js passoClasNpc, 1 vez por minuto): uma gravação no fim, se algum clã mudou, com o estado do
//     fim; antes cada clã que mudou gravava o estado de todos (até 12 gravações com o JSON inteiro e uma escrita no banco no
//     mesmo passo: os passos acima de 50 ms que sobravam na Oracle). Todos mudando, um só (cada um dos 12), nada mudando,
//     um clã dando erro no meio e pelo passo de verdade. O jogo é o mesmo (a gravação só escreve no banco).
// 13. bot caçando no campo (amiga.js alvoSozinhoAmiga): a busca vai só até a borda de lá do campo (quem serve está a até
//     (c.r || 12) + A.raio do centro; então a menos disso + a distância do bot ao centro + 1 m do bot), não por todos os ~540
//     monstros (o filtro rodava em ~270 deles por busca). O mesmo alvo que a busca de antes: monstro na borda de lá (na
//     mesma linha e de lado), um número além da borda, bot longe do campo e no centro, campo sem raio, posições sem número.
// 14. lugar de recurso do bot (amiga.js lugarRecursoAmiga: lenha, minério, pedra, peixe): a distância primeiro, e as
//     perguntas (carga, lugar, veio, outra terra) só para quem fica mais perto que o melhor já achado, não para as ~2.850
//     árvores (até 9 ms numa procura de lenha na Oracle). O mesmo lugar que a conta de antes: cada bot em vários pontos do
//     mapa, com e sem o lugar a evitar, empate (vale o primeiro da lista), árvore cortada mais perto, árvore sem número
//     (antes e depois da mais perto na lista), outra terra com e sem barquinho, e nas ordens de verdade dos líderes.
// 15. peças sólidas dos terrenos (simulacao.js refazerSolidosLotes, a cada peça posta ou tirada, ~20 ms na Oracle): o chão de
//     cada ponto guardado (chaoSemCasas) enquanto o terreno, as áreas das bases e o chão nivelado delas não mudam, e a vila
//     de cada ponto (dados.js vilaEm) olhando o maior raio antes do ângulo. Iguais às contas de antes: a vila ponto a ponto
//     (grade, a borda de cada direção, sorteados, sem número) e as peças a cada mudança (peça tirada e posta, área de base
//     nova, chão nivelado trocado, casa do mapa nova, a base andando de verdade), com 0 e -0.
// 16. altura, teto e peça mais alta num ponto (terreno.js): o telhado de cada casa de jogador (sem raio, ficava em `sempre`)
//     entra só nas células de 8 m que a caixa dele toca, não em todo ponto do mundo (com ~50 casas na Oracle, metade do custo
//     dessas contas; o herói correndo faz ~60 delas por passo). Iguais às de antes: os telhados das casas dos bots (as bordas
//     da caixa, um número antes e depois, as bordas das células, sorteados), telhado sem caixa conhecida e com caixa grande
//     demais (em todas as células, na ordem de antes: teto 0 e -0), empate, casa mudando, no chão do mapa e sem número.
// 17. as árvores batidas (a árvore volta em 24 h e o banco guarda: na Oracle, quase todas as ~2.850 na foto a cada passo):
//     no envio (server/visao.js VeiosDaFoto) a chave e o texto de cada uma só saem para o celular perto dela (antes, de todas a
//     cada passo). As mesmas mensagens que as de antes, passo a passo, com batidas e horas novas, árvores voltando e as
//     bordas da lista; e os veios de cada mensagem conferidos também contra a regra do envio escrita no próprio teste.
// 18. o monstro procura o jogador mais perto numa cópia compacta das posições (simulacao.js posJogadores), feita no laço
//     dos monstros, onde nenhum jogador anda (antes, cada um dos ~540 monstros lia os ~44 corpos espalhados na memória:
//     ~1,8 ms por passo na Oracle). Cada pergunta conferida na hora contra o caminho de antes e a lista inteira, e a cópia
//     contra os jogadores de agora; com empates exatos, a borda do máximo, bosses e chefes (de mentira e de verdade) que
//     empurram um jogador e mudam a ordem do Map no meio do laço, e perguntas diretas com x e z sem número, infinitos e -0.
// 19. os bots e os heróis procuram monstro numa cópia compacta das posições dos monstros (simulacao.js posInimigos), usada
//     só enquanto os bots pensam e os jogadores andam, quando nenhum monstro anda (antes, cada busca do bot que caça ou
//     protege e cada esbarrão do herói que anda liam os ~540 monstros espalhados na memória: ~1,8 ms por passo na Oracle).
//     Cada busca e cada esbarrão conferidos na hora contra o caminho de antes e a lista inteira, e a cópia contra a lista de
//     agora; com monstro saindo da lista nessa hora (como a dungeon que acaba), nascendo no lugar de outro,
//     morrendo e a lista trocada; empates, a borda do máximo, bandos colados e x e z sem número, infinitos e -0.
// 20. a foto do mundo (simulacao.js foto, a cada passo para os ~580 corpos; ~1,9 ms por passo na Oracle): cada corpo sai
//     direto num objeto só, sem o "...corpo(c)" e os "...(cond ? {...} : {})" de passagem. Conferida contra a foto de antes
//     (o código de antes, aqui no teste) passo a passo e com cada campo que só entra numa condição ligado e desligado: as
//     mesmas chaves na mesma ordem (a roupa fixa e o esc trocam o valor no lugar da primeira vez), os mesmos valores (até o
//     -0, o NaN e o undefined) e o mesmo texto do envio.
// 21. o esbarrão de quem anda nos monstros (simulacao.js colidirCorpos, na janela da parte 19): o x e o z de quem anda numa
//     variável, lidos de novo depois de cada empurrão (ler c.x a cada um dos ~540 monstros custava metade do laço). Conferido
//     contra o esbarrão fora da janela e o de antes (todos() e Math.hypot) com um boss de mundo (o maior empurrão) jogando o
//     herói para perto de um monstro que estava fora da caixa do começo: só quem lê de novo acha esse monstro.
// 22. os sentidos do bot (amiga.js sentidosAmiga, a cada pensamento de cada bot, 4 por segundo) só com os monstros que podem
//     contar (simulacao.js inimigosDePerto, na janela da parte 19): a menos de 3 m dele, do raio de ajudar o aliado ou do golpe
//     preparado, do bando em volta do alvo, ou com área de perigo marcada; na ordem de inimigosDe. Antes, a lista inteira dos
//     ~530 a cada pensamento. E a busca do mais perto na guerra (inimigoPerto) olha a distância antes da regra (emGuerra e
//     naCaverna, que no bot passam pela janela dele). Conferidos contra o código de antes (aqui no teste) nos passos de verdade,
//     com os bots acima do Nv 30 caçando no campo deles e a outra raça passando no meio, e em casos montados: as bordas de 3,
//     3,2 e 12 m (exatas, um número abaixo e acima), área de perigo de boss longe (e vencida, e sem ele dentro), golpe
//     preparado, aliado apanhando, bando no alvo longe, a outra raça empatada com o monstro mais perto e posições sem número.
// 23. o lugar de cada árvore batida no envio (server/visao.js lugaresVeios): guardado de um passo para o outro enquanto o Map
//     dos coletáveis não muda (simulacao.js MapaContado conta set, delete e clear); antes, o onde() de cada uma das ~1.700 a
//     cada passo e um objeto por veio (~3/4 do preparo do envio na Oracle). As mesmas mensagens que o envio sem guardar e os
//     veios de cada mensagem iguais aos da regra escrita no teste (o lugar perguntado a cada passo), com o Map mudando de todo
//     jeito: coletável tirado e devolvido, o mesmo id em outro lugar, árvore plantada e tirada de verdade (plantio.js), batida
//     nova no fim e no meio da lista, batidos apagados e voltando, o Map trocado por outro com a mesma conta, por um Map sem
//     conta e esvaziado por uns passos; e o MapaContado igual a um Map (ordem, tamanho, chaves do objeto, texto).
// 24. os monstros da foto do passo do servidor (simulacao.js foto(true), server/visao.js MonstrosDaFoto): só os de perto de
//     algum celular são montados (fotoInimigo); a lista inteira (foto.inimigos) só quando alguém lê (o JSON dos apps antigos
//     e do site). As mesmas mensagens que a foto de antes (o monstro montado pelo código de antes, aqui no teste), a regra
//     por fora, exata (quem não ia entra a até 80 m, quem ia continua até 92 m, corrida só para quem está nela; com o mesmo
//     id vale o último monstro da lista, e o monstro antes do herói) e a foto inteira igual lida depois do envio,
//     com o modo leve rodando entre a foto e o envio, campos mexidos de propósito, ids repetidos (perto e longe: vale o
//     último da lista), "Ver" o recruta e um monstro na borda dos 80 m (dentro pelo lugar da foto, arredondado, e fora pelo
//     lugar de verdade: vai, como antes).
// 25. o tiro (simulacao.js passoProjeteis): em quem ele bate sem montar a lista de inimigosDe do dono a cada passo
//     (acertosTiro; antes, ~110 us por tiro a cada passo, ~1 ms por passo na Oracle). O x e o z de todos os corpos numa cópia
//     (lugaresTiro, lida de novo depois de cada golpe) e só quem está a menos da largura do tiro conta; o que não atravessa
//     pega o primeiro da lista (a regra só para quem está perto: o monstro, depois a outra raça na guerra), e o que
//     atravessa, duelo, arena, veículo mirado e tiro de monstro vão pela volta de antes. Dois mundos lado a lado (o tiro de
//     agora e a volta de antes, aqui no teste) iguais passo a passo, cada chamada contra a previsão de antes, e casos
//     montados: a borda da largura (exata, um número abaixo, a de sempre), a ordem da lista, quem já levou, quem não conta,
//     a altura, sem número, a guerra (a outra raça, protegido, voltando da queda, o mesmo corpo nas duas listas),
//     atravessa, duelo, arena, tiro de monstro e o carrinho mirado.
// Uso: node ferramentas/testes/passo-mais-leve.mjs
import { relogio } from './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, MUNDO_SEMPRE } from '../../shared/index.js';
import './_com-mata.mjs'; // 2026-12-19: as nativas saíram do jogo; o envio e a busca de árvore seguem testados com elas
import { NPC_VIDA, NPC_CASA_BASE, TIPOS_INIMIGO, COMBATE_BOSS, PLANTIO, naBaseCla, CONSTRUCOES, CASA, chaoDaVila, CLAS_NPC, VILAS_TERRENO, vilaEm, AREAS_BASE, RACA_PADRAO, patenteDe, pontosGuerra, ITENS, CEREBRO, RACAS, HABILIDADES, VISAO as VISAO_MAGIA } from '../../shared/dados.js';
import { raioNaDirecao } from '../../shared/mapa.js';
import { solidosPeca, ladosDaBorda, pecasCasaSolidas } from '../../shared/simulacao.js';
import { rampasTelhado } from '../../shared/terreno.js';
import { QUADRADOS_PLANTIO, lugarNoQuadrado } from '../../shared/plantio.js';
import { zonaFechadaEm, SEM_NEVOA } from '../../shared/historia.js';
import { lugarQueMataBot, veioPerigosoBot } from '../../shared/regra-bot.js';
import { terraId } from '../../shared/rota.js';
import { contar } from '../../shared/progresso.js';
import { RECURSOS_CLA } from '../../shared/cla.js';
import { chaoDasBases, nivelDaBase, caminhoDaBase, TERRAPLENO } from '../../shared/terrapleno.js';
import { gradeDoMundo, aplicarChaoBases, alturaMontanha, chaoAplicado, chaoDoRelevo } from '../../shared/relevo.js';
import { acharLugarBase } from '../../shared/base.js';
import { dentroDosTuneis, chaoDosTuneis, TUNEL } from '../../shared/caverna.js';
import { Visao, VISAO } from '../../server/visao.js';
import { limites } from '../../shared/cerebro.js';
// 24/12 (verificação do GitHub em 5 min): este arquivo levava 6-7 min sozinho, mais que uma fatia inteira. As partes 10 em
// diante (cada uma uma conferência à parte, depois do mesmo começo) se dividem em 3 arquivos que rodam em paralelo:
// passo-mais-leve.mjs (1/3), passo-mais-leve-2.mjs (2/3) e passo-mais-leve-3.mjs (3/3). Juntos conferem tudo.
// Rodar tudo num processo só: PARTES=todas node ferramentas/testes/passo-mais-leve.mjs
const PARTE = (process.env.PASSO_LEVE_PARTE || '1/3').split('/').map(Number);
const DONO = [-1, 0, 0, 0, -1, 0, 0, 0, 2, 2, 1, 2, 2, 1, 1, 0]; // parte de cada bloco (a partir da 10), pelo tempo de cada um (PARTE_TEMPO no log); -1 = em todas: a 0 e a 4 (9 s) deixam o mundo que as outras usam
const parte = (n) => process.env.PARTES === 'todas' || DONO[n] === -1 || (DONO[n] ?? n % PARTE[1]) === PARTE[0] - 1;
// O preparo (as contas 1 a 9 lá embaixo) anda o mundo que os blocos usam, então roda nas três partes; mas as comparações dele só
// precisam ser feitas uma vez: ficam na parte 1. As outras duas só andam o mundo (26/12: menos ~25 s de processador em cada uma)
const COMPARA = process.env.PARTES === 'todas' || PARTE[0] === 1;
let marcaT = performance.now(), marcaN = -1;
const marcar = (n) => { if (marcaN >= 0 && parte(marcaN)) console.log(`PARTE_TEMPO ${marcaN} ${Math.round(performance.now() - marcaT)} ms`); marcaT = performance.now(); marcaN = n; };

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
let semente = 20261207;
const rnd = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// ---------- 1 e 2: teto e rochaEm contra a lista inteira (as contas de antes, iguais às do terreno.js até 07/12) ----------
const ACIMA = 0.5;
const tetoAntes = (T, x, z, y) => {
  let t = Infinity;
  const cv = dentroDosTuneis(x, z, y); if (cv) t = cv.y + cv.teto;
  for (const r of T.casas) if (r.base > y + ACIMA && r.base < t && T.alturaCasa(r, x, z) >= 0) t = r.base;
  for (const r of T.doJogador) if (r.base > y + ACIMA && r.base < t && T.alturaCasa(r, x, z) >= 0) t = r.base;
  return t;
};
const rochaAntes = (T, x, z, y) => { let melhor = null, h = 0.05; for (const r of T.solidos) { const a = T.alturaNa(r, x, z, y); if (a > h) { h = a; melhor = r; } } return melhor; };

const s = new Simulacao(MAPA_CLAREIRA);
const T = s.terreno;
// peças de casa de jogador de mentira (como pecasCasaSolidas e as bases): perto das casas da vila e no campo, giradas,
// suspensas (base > 0: teto) e algumas empilhadas na mesma altura (empate)
const peca = (x, z, ry, hw, hd, y1, base = 0, comR = true) => ({ casa: true, x, z, cos: Math.cos(ry), sen: Math.sin(ry), hw, hd, sobe: 0, y1, base, ...(comR ? { R: Math.hypot(hw, hd) } : {}) });
const pecas = [];
for (let k = 0; k < 160; k++) {
  const c = T.casas[k % T.casas.length], perto = k % 2 === 0;
  const x = perto ? c.x + (rnd() - 0.5) * 16 : (rnd() - 0.5) * 2400, z = perto ? c.z + (rnd() - 0.5) * 16 : (rnd() - 0.5) * 2400;
  pecas.push(peca(x, z, rnd() * 6.3, 0.3 + rnd() * 5, 0.3 + rnd() * 5, 0.2 + rnd() * 6, k % 5 === 0 ? 2 + rnd() * 3 : 0));
}
// empate: A e B iguais no mesmo lugar (vale A, a primeira); C sem R (fica em "sempre" na grade) depois de D com R (vale D);
// E sem R antes de F com R (vale E)
const A = peca(3000, 3000, 0.4, 2, 2, 3), B = peca(3000, 3000, 0.4, 2, 2, 3);
const D = peca(3100, 3000, 0.1, 1.5, 1.5, 2.5), C = peca(3100, 3000, 0.1, 1.5, 1.5, 2.5, 0, false);
const E = peca(3200, 3000, 0.2, 1.5, 1.5, 2.5, 0, false), F = peca(3200, 3000, 0.2, 1.5, 1.5, 2.5);
T.porCasasDosJogadores([...pecas, A, B, D, C, E, F]);
ok(T.rochaEm(3000, 3000, 10) === A && T.rochaEm(3100, 3000, 10) === D && T.rochaEm(3200, 3000, 10) === E, 'empate de altura: vale a primeira peça da lista, com ou sem R (como antes)');

const conferirTerreno = (rot) => {
  let n = 0, ruins = 0, tetos = 0, rochas = 0;
  const ver = (x, z, y) => {
    n++;
    const a = T.teto(x, z, y), b = tetoAntes(T, x, z, y), ra = T.rochaEm(x, z, y), rb = rochaAntes(T, x, z, y);
    if (!Object.is(a, b) || ra !== rb) { ruins++; if (ruins < 5) console.error(rot, 'diferente em', x, z, y, a, b, T.solidos.indexOf(ra), T.solidos.indexOf(rb)); }
    if (b < Infinity) tetos++;
    if (rb) rochas++;
  };
  const ys = [-30, -1, 0, 0.3, 0.6, 1.5, 3, 5, 8, 20];
  for (const r of T.solidos) {
    const R = Number.isFinite(r.R) ? r.R : 6;
    for (let k = 0; k < 6; k++) { const ang = rnd() * 6.3, d = R * (k < 2 ? 1 : 1.3 * rnd()); for (const y of ys) ver(r.x + Math.sin(ang) * d, r.z + Math.cos(ang) * d, y + (rnd() - 0.5) * 0.2); }
    for (const y of ys) ver(r.x, r.z, y);
  }
  for (let k = 0; k < 4000; k++) ver((rnd() - 0.5) * 3000, (rnd() - 0.5) * 3000, ys[k % ys.length]);
  return { n, ruins, tetos, rochas };
};
const t1 = COMPARA && conferirTerreno('lista 1');
if (COMPARA) ok(t1.ruins === 0 && t1.tetos > 1000 && t1.rochas > 10000, `teto e peça mais alta iguais aos de antes em ${t1.n} pontos (${t1.tetos} debaixo de teto, ${t1.rochas} em cima de peça)`);
// a lista das casas dos jogadores troca (construiu, demoliu): a grade é refeita
T.porCasasDosJogadores(pecas.slice(40));
const t2 = COMPARA && conferirTerreno('lista 2');
if (COMPARA) ok(t2.ruins === 0 && T.gradeTeto().sempre.length === 0, `casas dos jogadores trocadas: a grade é refeita e continua igual (${t2.n} pontos)`);
T.porCasasDosJogadores([]);

// ---------- 3: maisPerto contra o de antes (o primeiro de inimigosDe com a menor distância abaixo do máximo) ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// inimigosDe de antes (até 07/12, tarde): a lista com filter e a entrada protegida chamada (S.entrando); o resto igual
const inimigosDeAntes = (S, c) => {
  const jog = c.tipo === 'jogador', sub = jog ? S.naCaverna(c) : !!c.sub, cr = jog ? c.corrida || null : c.cr || null;
  const l = (jog ? S.inimigos : [...S.jogadores.values()]).filter((o) => !o.morto && !o.criando && !S.entrando(o) && !(o.bot && !o.time)
    && (o.tipo === 'jogador' ? S.naCaverna(o) : !!o.sub) === sub && (jog ? !o.cr || o.cr === cr : !cr || o.corrida === cr));
  if (jog && c.duelo?.luta) { const o = S.oponenteDuelo(c); if (o && !o.morto) l.push(o); }
  if (jog && c.pvp) { for (const o of S.inimigosArena(c)) if (!l.includes(o)) l.push(o); return l; }
  if (jog && c.guerra && !(c.semGuerraAte > S.tempo)) for (const o of S.jogadores.values()) if (S.emGuerra(c, o, true) && S.naCaverna(o) === sub && !l.includes(o)) l.push(o);
  return l;
};
const pertoAntes = (c, max) => { let melhor = null, md = max; for (const o of inimigosDeAntes(s, c)) { const d = dist(o, c); if (d < md) { md = d; melhor = o; } } return melhor; };
s.carregarClasNpc(null);
s.paineis.set(MUNDO_SEMPRE.id, ''); // como o server/index.js ligarMundoSempre, sem contas
for (const ctx of s.amigosIa) ctx.amigaEntrar(MUNDO_SEMPRE.id, false);
let nA = 0, ruinsA = 0, achou = 0;
const conferirAlvos = (rot) => {
  if (!COMPARA) return;
  for (const c of [...s.jogadores.values(), ...s.inimigos]) for (const max of [3, 14, 22, 45, 5000]) {
    nA++; const a = s.maisPerto(c, max), b = pertoAntes(c, max);
    if (a !== b) { ruinsA++; if (ruinsA < 5) console.error(rot, c.id, max, a?.id, b?.id); }
    if (b) achou++;
  }
  conferirListas(rot);
  conferirEsbarrao(rot);
};
// 6: o esbarrão de antes (até 07/12, tarde): todos() e Math.hypot de cada um
const colidirCorposAntes = (S, c) => {
  for (const o of S.todos()) {
    if (o === c || o.morto || o.criando || o.entrandoAte > S.tempo || Math.abs((o.y || 0) - (c.y || 0)) > 1) continue;
    if (o.cr && c.tipo !== 'jogador' && o.cr !== c.cr) continue;
    const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz);
    const m = (c.tipo !== 'jogador' && o.tipo !== 'jogador' ? 1.2 : 0.7) + (c.bm || o.bm ? COMBATE_BOSS.raio - 0.35 : 0);
    if (d < m && d > 0) { c.x = o.x + dx / d * m; c.z = o.z + dz / d * m; }
  }
};
const L6 = { n: 0, ruins: 0, mexeu: 0 };
const conferirEsbarrao = (rot) => {
  const todos = s.todos();
  for (const c of [...s.jogadores.values(), ...s.inimigos.filter((e, k) => k % 4 === 0)]) for (let k = 0; k < 4; k++) {
    const o = todos[(L6.n * 13 + k * 7) % todos.length], x0 = c.x, y0 = c.y, z0 = c.z;
    if (k > 0) { c.x = o.x + (rnd() - 0.5) * 3; c.z = o.z + (rnd() - 0.5) * 3; c.y = (o.y || 0) + (rnd() - 0.5) * 2.4; } // colado em alguém (k = 0: onde está)
    const xa = c.x, za = c.z;
    colidirCorposAntes(s, c); const xb = c.x, zb = c.z;
    c.x = xa; c.z = za; s.colidirCorpos(c);
    L6.n++; if (!Object.is(c.x, xb) || !Object.is(c.z, zb)) { L6.ruins++; if (L6.ruins < 5) console.error(rot, 'colidirCorpos', c.id, c.x, xb, c.z, zb); }
    if (xb !== xa || zb !== za) L6.mexeu++;
    c.x = x0; c.y = y0; c.z = z0;
  }
};
// 5: pela própria sala e, para o bot, pela janela dele (como o amiga.js chama)
const L5 = { listas: 0, ruinsL: 0, buscas: 0, ruinsB: 0, primeiro: 0, perto: 0, sozinho: 0, ruinsS: 0, achouS: 0 };
const pertoDe = (l, P, max, f) => { let alvo = null, md = Infinity; for (const e of l) { if (f && !f(e)) continue; const de = Math.hypot(e.x - P.x, e.z - P.z); if (de < max && de < md) { md = de; alvo = e; } } return alvo; }; // como protegerAmiga
const sozinhoAntes = (S, j, c) => { // alvoSozinhoAmiga de antes
  const A = NPC_VIDA.aventura; let melhor = null, md = Infinity;
  for (const e of inimigosDeAntes(S, j)) {
    if (e.tipo === 'jogador' || e.treino || e.bm || e.hc || e.tipo === 'chefe' || TIPOS_INIMIGO[e.tipo]?.chefe) continue;
    if ((e.nivel || 1) > (j.prog.nivel | 0) + A.mobAcima - (j.licoes?.acima || 0) || Math.hypot(e.x - c.x, e.z - c.z) > (c.r || 12) + A.raio) continue;
    const d = Math.hypot(e.x - j.x, e.z - j.z); if (d < md) { md = d; melhor = e; }
  }
  return melhor;
};
const conferirListas = (rot) => {
  const janela = new Map(s.amigosIa.filter((x) => x.amiga && x !== s).map((x) => [x.amiga, x]));
  const J = [...s.jogadores.values()];
  for (const c of [...J, ...s.inimigos.filter((e, k) => k % 3 === 0)]) for (const S of janela.has(c) ? [s, janela.get(c)] : [s]) {
    const l = inimigosDeAntes(S, c), n = S.inimigosDe(c);
    L5.listas++; if (l.length !== n.length || l.some((o, k) => o !== n[k])) { L5.ruinsL++; if (L5.ruinsL < 5) console.error(rot, 'inimigosDe', c.id, l.length, n.length); }
    const fs = [(e) => !e.morto && !e.treino && e.vez === c.id && Math.hypot(e.x - c.x, e.z - c.z) < 6, (e) => !e.morto && !e.treino, (e) => (e.nivel || 1) % 3 !== 0,
      (e) => e.tipo === 'jogador', (e) => Math.hypot(e.x - c.x, e.z - c.z) < 30, (e) => !!e.vez];
    for (const f of fs) {
      L5.buscas++; const a = S.primeiroInimigo(c, f), b = l.find(f);
      if (a !== b) { L5.ruinsB++; if (L5.ruinsB < 5) console.error(rot, 'primeiroInimigo', c.id, a?.id, b?.id); }
      if (b) L5.primeiro++;
      const o = J[(L5.buscas * 7) % J.length], Ps = [c, o, { x: c.x + 5, z: c.z - 3 }];
      for (const P of Ps) for (const max of [3, 9, 22, Infinity]) {
        L5.buscas++; const pa = S.inimigoPerto(c, P, max, f), pb = pertoDe(l, P, max, f);
        if (pa !== pb) { L5.ruinsB++; if (L5.ruinsB < 5) console.error(rot, 'inimigoPerto', c.id, max, pa?.id, pb?.id); }
        if (pb) L5.perto++;
      }
    }
    for (const max of [9, Infinity]) { L5.buscas++; if (S.inimigoPerto(c, c, max) !== pertoDe(l, c, max, null)) { L5.ruinsB++; if (L5.ruinsB < 5) console.error(rot, 'inimigoPerto sem f', c.id, max); } }
    if (S !== s) for (const campo of [{ x: c.x, z: c.z }, { x: c.x + 20, z: c.z + 10, r: 30 }, { x: c.x - 40, z: c.z, r: 5 }]) {
      L5.sozinho++; const a = S.alvoSozinhoAmiga(c, campo), b = sozinhoAntes(S, c, campo);
      if (a !== b) { L5.ruinsS++; if (L5.ruinsS < 5) console.error(rot, 'alvoSozinhoAmiga', c.id, a?.id, b?.id); }
      if (b) L5.achouS++;
    }
  }
};
for (let i = 0; i < 600; i++) {
  s.passo(0.05);
  if (i % 100 !== 99) continue;
  conferirAlvos('normal');
  // os ramos raros: guerra (raças diferentes), bots em time, monstro na caverna, monstros colados nos jogadores, duelo e Arena PvP
  const J = [...s.jogadores.values()], antes = J.map((j) => ({ guerra: j.guerra, time: j.time, raca: j.raca, duelo: j.duelo, pvp: j.pvp, x: j.x, z: j.z, entrandoAte: j.entrandoAte }));
  J.forEach((j, k) => { j.guerra = k % 2 ? 1 : 0; if (j.bot && !j.time && k % 3 === 0) j.time = 'teste'; if (k % 4 === 0) j.raca = j.raca === 'geada' ? undefined : 'geada'; });
  J.forEach((j, k) => { if (k % 5 === 1) j.entrandoAte = s.tempo + 5; else if (k % 5 === 2) j.entrandoAte = s.tempo; }); // carregando o jogo (entrando) e no limite
  const M = s.inimigos.slice(0, 60), antesM = M.map((e) => ({ x: e.x, z: e.z, sub: e.sub, vez: e.vez, bm: e.bm, cr: e.cr }));
  M.forEach((e, k) => { const j = J[k % J.length]; e.x = j.x + (k % 7) - 3; e.z = j.z + (k % 5) - 2; if (k % 9 === 0) e.sub = true; if (k % 2 === 0) e.vez = j.id; if (k % 11 === 0) e.bm = true; if (k % 13 === 5) e.cr = 'c' + (k % 2); });
  if (J.length >= 6) {
    const [a, b, c, d, e, f] = J, Dl = { a: a.id, b: b.id, luta: true }, Ma = { fase: 'luta', ids: [c.id, d.id, e.id, f.id] };
    a.duelo = b.duelo = Dl; c.pvp = d.pvp = { M: Ma, time: 1 }; e.pvp = f.pvp = { M: Ma, time: 2 }; e.x = c.x + 2; e.z = c.z + 1;
  }
  conferirAlvos('forçado');
  J.forEach((j, k) => { for (const [q, v] of Object.entries(antes[k])) { if (v === undefined) delete j[q]; else j[q] = v; } });
  M.forEach((e, k) => { for (const [q, v] of Object.entries(antesM[k])) { if (v === undefined) delete e[q]; else e[q] = v; } });
}
if (COMPARA) ok(ruinsA === 0 && achou > 1000, `alvo mais perto igual ao de antes em ${nA} perguntas (${achou} com alvo; guerra, time, caverna, duelo e arena)`);
if (COMPARA) ok(L5.ruinsL === 0 && L5.listas > 500, `lista de inimigos igual à de antes em ${L5.listas} listas (pela sala e pela janela de cada bot)`);
if (COMPARA) ok(L5.ruinsB === 0 && L5.primeiro > 200 && L5.perto > 2000, `primeiroInimigo e inimigoPerto iguais à lista de antes em ${L5.buscas} buscas (${L5.primeiro} primeiros e ${L5.perto} mais perto achados)`);
if (COMPARA) ok(L5.ruinsS === 0 && L5.achouS > 50, `alvoSozinhoAmiga igual ao de antes em ${L5.sozinho} perguntas (${L5.achouS} com alvo)`);
if (COMPARA) ok(L6.ruins === 0 && L6.mexeu > 1000, `esbarrão entre corpos igual ao de antes em ${L6.n} casos (${L6.mexeu} empurrados; boss e corrida)`);

// ---------- 7: visaoLivre e projBate com os obstáculos da caixa x com a lista inteira (como antes) ----------
{
  const J = [...s.jogadores.values()], O = s.obstaculos.filter((k) => Number.isFinite(k.r) && k.r > 0);
  const veios = O.filter((k) => k.veio).slice(0, 40), antesV = new Map(veios.map((k) => [k.veio, s.veiosComuns.get(k.veio)]));
  veios.forEach((k, i) => { if (i % 2 === 0 && s.comum(s.coletaveis.get(k.veio) || {})) s.veiosComuns.set(k.veio, { n: 0, volta: s.tempo + 100 }); }); // metade esgotada
  const cheia = (f) => { s.obstaculosNaCaixa = () => s.obstaculos; try { return f(); } finally { delete s.obstaculosNaCaixa; } }; // a de antes
  let nV = 0, ruinsV = 0, tapadas = 0, nP = 0, ruinsP = 0, bateu = 0;
  for (let i = 0; i < 6000; i++) {
    // metade das linhas passa raspando num obstáculo; a outra metade sai de um bot para qualquer lado (5 a 25 m)
    const k = O[(i * 7919) % O.length], ang = rnd() * 6.3, d1 = 1 + rnd() * 12, d2 = 1 + rnd() * 12, lado = (rnd() - 0.5) * 3 * k.r, quem = J[i % J.length];
    const a = i % 2 ? { x: k.x + Math.sin(ang) * d1 + Math.cos(ang) * lado, z: k.z + Math.cos(ang) * d1 - Math.sin(ang) * lado, ...(i % 3 ? { y: rnd() * 3 } : {}) } : { x: quem.x, y: quem.y, z: quem.z };
    const b = i % 2 ? { x: k.x - Math.sin(ang) * d2 + Math.cos(ang) * lado, z: k.z - Math.cos(ang) * d2 - Math.sin(ang) * lado, ...(i % 4 ? { y: rnd() * 3 } : {}) } : { x: a.x + Math.sin(ang) * (5 + d1 * 1.7), z: a.z + Math.cos(ang) * (5 + d1 * 1.7) };
    const v1 = s.visaoLivre(a, b, quem), v0 = cheia(() => s.visaoLivre(a, b, quem));
    nV++; if (v1 !== v0) { ruinsV++; if (ruinsV < 5) console.error('visaoLivre diferente', a, b); } if (!v0) tapadas++;
    const p = { x: k.x + (rnd() - 0.5) * 2.4 * k.r, z: k.z + (rnd() - 0.5) * 2.4 * k.r, y: rnd() * 4, dono: quem };
    const p1 = s.projBate(p), p0 = cheia(() => s.projBate(p));
    nP++; if (p1 !== p0) { ruinsP++; if (ruinsP < 5) console.error('projBate diferente', p.x, p.z, p.y); } if (p0) bateu++;
  }
  for (const [id, v] of antesV) { if (v === undefined) s.veiosComuns.delete(id); else s.veiosComuns.set(id, v); }
  ok(ruinsV === 0 && tapadas > 1000 && tapadas < nV - 1000, `linha de visão igual à de antes em ${nV} linhas (${tapadas} tapadas), com veio esgotado`);
  ok(ruinsP === 0 && bateu > 1000 && bateu < nP - 1000, `projétil batendo igual ao de antes em ${nP} pontos (${bateu} bateram)`);
  const longe = [{ x: NaN, z: 0 }, { x: 0, z: 3 }], caixaGrande = s.obstaculosNaCaixa(-500, -500, 500, 500);
  ok(s.obstaculosNaCaixa(NaN, 0, 0, 3) === s.obstaculos && s.obstaculosNaCaixa(0, 0, Infinity, 3) === s.obstaculos && caixaGrande === s.obstaculos && s.visaoLivre(...longe) === cheia(() => s.visaoLivre(...longe)), 'caixa sem número ou enorme: a lista inteira, como antes');
}

// ---------- 8: quadrado de plantio do bot contra o de antes (key.split em todos os quadrados, na ordem do mapa) ----------
{
  const antes = (S, j, ruins) => { // quadradoPlantioAmiga de antes (até 07/12)
    const M = S.moradiaAmiga(j), Q = PLANTIO.quadrado; let melhor = null, md = Infinity;
    for (const key of QUADRADOS_PLANTIO.keys()) {
      if (S.plantioQ?.has(key) || ruins?.has(key)) continue;
      const [i, k] = key.split(',').map(Number), x = i * Q + Q / 2, z = k * Q + Q / 2, d = Math.hypot(x - M.x, z - M.z);
      if (d >= md || d > NPC_VIDA.diaria.raio) continue;
      if (j.tarefas && zonaFechadaEm(j.prog, x, z)) continue;
      if (S.ladoInimigoAmiga(j, x, z)) continue;
      if (lugarQueMataBot(S, j, x, z)) continue;
      if (naBaseCla(x, z)) continue;
      md = d; melhor = { key, i, k, ...lugarNoQuadrado(i, k) };
    }
    return melhor;
  };
  const igual = (a, b) => (a === null || b === null ? a === b : a.key === b.key && Object.is(a.x, b.x) && Object.is(a.z, b.z) && a.i === b.i && a.k === b.k);
  const Q = PLANTIO.quadrado, chaves = [...QUADRADOS_PLANTIO.keys()], janelas = s.amigosIa.filter((x) => x.amiga && x !== s);
  const perto = (M, n) => chaves.map((q) => { const [i, k] = q.split(',').map(Number); return [q, Math.hypot(i * Q + Q / 2 - M.x, k * Q + Q / 2 - M.z)]; }).sort((a, b) => a[1] - b[1]).slice(0, n).map(([q]) => q);
  const PQ0 = s.plantioQ; let n = 0, ruins = 0, achou = 0, empates = 0;
  for (const [w, x] of janelas.entries()) {
    const j = x.amiga, casa = s.moradiaAmiga(j);
    // a casa dele e casas de mentira na quina de 4 quadrados (empate de distância: vale o primeiro do mapa, como antes)
    const [qi, qk] = chaves[(w * 977) % chaves.length].split(',').map(Number), quina = { x: qi * Q + Q, z: qk * Q + Q };
    for (const M of [null, quina, { x: quina.x + 0.37, z: quina.z - 1.1 }, { x: NaN, z: 3 }]) {
      if (M) s.moradiaAmiga = () => ({ ...M }); // a janela do bot lê a da sala
      const Mc = M || casa, viz = perto(Mc, 60);
      for (const [r, q] of [[null, null], [new Set(viz.slice(0, 25)), null], [new Set(chaves.filter((_, k) => k % 3 === w % 3)), new Map(viz.slice(10, 40).map((c) => [c, 1]))], [new Set(), new Map(viz.map((c) => [c, 1]))]]) {
        if (q) s.plantioQ = q;
        for (const tarefas of [j.tarefas, true]) {
          const t0 = j.tarefas; j.tarefas = tarefas;
          const a = x.quadradoPlantioAmiga(j, r), b = antes(x, j, r);
          j.tarefas = t0;
          n++; if (!igual(a, b)) { ruins++; if (ruins < 5) console.error('quadradoPlantioAmiga diferente', j.id, M, a?.key, b?.key); }
          if (b) achou++;
          if (b && M === quina) empates++;
        }
        s.plantioQ = PQ0;
      }
      delete s.moradiaAmiga;
    }
  }
  ok(ruins === 0 && achou > n / 2 && empates > 20, `quadrado de plantio do bot igual ao de antes em ${n} buscas (${achou} achados, ${empates} na quina de 4 quadrados), com quadrados plantados, ruins e casa sem número`);
}

// ---------- 9: chão das bases: a mesma lista não refaz e a grade fica igual à da conta refeita ----------
{
  const G = gradeDoMundo(), copia = () => Float64Array.from(G.h), iguais = (a, b) => a.length === b.length && a.every((v, k) => Object.is(v, b[k]));
  const p1 = acharLugarBase(-6, 1, 'chama', []), p2 = p1 && acharLugarBase(546, 43, 'geada', [{ ...p1, k: 'a' }]);
  const base = (k, p) => { const n0 = nivelDaBase({ k, ...p }, []); return { k, x: p.x, z: p.z, y: n0?.y ?? null, wmax: n0?.wmax ?? 0, estrada: null }; };
  const A = base('nA', p1), B = base('nB', p2);
  chaoDasBases([A, B]); A.estrada = caminhoDaBase(A, A.y, [B]); B.estrada = caminhoDaBase(B, B.y, [A]); // como refazerChaoBases
  const LA = [A, B], LB = [{ ...A, x: A.x + 4 }, B]; // a mesma, e com a base A 4 m para o lado
  const refeita = (l) => { aplicarChaoBases(null); return chaoDasBases(l); }; // a conta refeita do zero (como antes)
  const e1 = refeita(LA), gA = copia(), e2 = chaoDasBases(LA), e3 = chaoDasBases([B, A].map((b) => ({ ...b })));
  ok(e1.size > 100 && e2 === e1 && e3 === e1 && iguais(copia(), gA), `mesma lista (até em outra ordem e outros objetos): não refaz, a mesma grade (${e1.size} pontos do chão)`);
  const eB = chaoDasBases(LB), gB = copia(), eA2 = chaoDasBases(LA);
  ok(eB !== e1 && !iguais(gB, gA) && eA2 !== eB && iguais(copia(), gA) && iguais((refeita(LB), copia()), gB), 'base mudou de lugar (ou duas salas, uma depois da outra): refaz, igual à conta refeita');
  chaoDasBases(LA); const ponta = LA.map((b) => ({ ...b, estrada: b.estrada.map((q) => [...q]) })); ponta[0].estrada[3][2] += 0.5;
  const eP = chaoDasBases(ponta), gP = copia();
  ok(eP !== chaoDasBases(LA) && iguais((refeita(ponta), copia()), gP), 'um ponto da estrada mudou: refaz, igual à conta refeita');
  chaoDasBases(LA); aplicarChaoBases(new Map()); const eX = chaoDasBases(LA);
  ok(eX !== e1 && iguais(copia(), gA), 'outra conta mexeu na grade no meio: refaz (a grade volta como a da lista)');
  const larg0 = TERRAPLENO.larg; TERRAPLENO.larg = larg0 + 1; const eT = chaoDasBases(LA), gT = copia(); TERRAPLENO.larg = larg0;
  ok(eT !== eX && !iguais(gT, gA) && chaoDasBases(LA) !== eT && iguais(copia(), gA), 'TERRAPLENO mudou: refaz');
  s.refazerChaoBases(); // a grade volta para as bases da sala do teste
}

// ---------- 4: envio: o texto de cada corpo montado só quando precisa dá a mesma mensagem que montado na hora ----------
const vPreguica = new Visao((id) => s.coletaveis.get(id)), vNaHora = new Visao((id) => s.coletaveis.get(id));
let msgs = 0, ruinsV = 0, montados = 0, corpos = 0;
for (let i = 0; i < 300; i++) {
  const eventos = s.passo(0.05);
  if (!COMPARA) continue;
  const foto = s.foto(), ids = [...s.jogadores.keys()];
  const cel = [ids[0], ids[3 % ids.length], ids[(Math.floor(i / 40) * 5) % ids.length], 'ninguem'];
  const c1 = vPreguica.preparar(foto, eventos), c2 = vNaHora.preparar(foto, eventos);
  for (const o of [...c2.jogadores, ...c2.mob.E.map((_, k) => c2.mob.corpo(k))]) if (!o.fora) void (o.id + o.m + o.f); // como antes: todos os corpos na hora
  for (const id of cel) { msgs++; if (vPreguica.paraJogador(c1, id) !== vNaHora.paraJogador(c2, id)) ruinsV++; }
  for (const o of c1.jogadores) if (!o.fora) { corpos++; if (o._m !== null) montados++; }
  corpos += c1.mob.E.length; for (const o of c1.mob.cs) if (o && o._m !== null) montados++; // monstro: o corpo só existe se alguém precisou (parte 24)
}
if (COMPARA) ok(ruinsV === 0 && msgs === 1200, `envio: as ${msgs} mensagens iguais com o texto montado só quando precisa`);
if (COMPARA) ok(montados < corpos * 0.5, `envio: só o texto dos corpos perto de algum celular é montado (${montados} de ${corpos})`);

// ---------- 10: peças sólidas dos terrenos contra a conta de antes (o chão passando por todas as rochas e casas) ----------
marcar(0);
if (parte(0)) {
  const tipoP = (k) => CONSTRUCOES[k]?.tipo || 'movel', g = CASA.grade / 2;
  const maiorAntes = (x, z, h) => { for (const r of T.rochas) { const a = T.alturaNa(r, x, z); if (a > h) h = a; } for (const r of T.casas) { const a = T.alturaNa(r, x, z); if (a > h) h = a; } return h; };
  const chaoAntes = (x, z) => maiorAntes(x, z, chaoDaVila(x, z));
  const casaAntes = (L, chao) => { // pecasCasaSolidas de antes (até 07/12): o piso passando por todas as peças do lote
    const l = [], peca = (x, z, hw, hd, y1, base) => ({ casa: true, x, z, cos: 1, sen: 0, hw, hd, sobe: 0, y1, base, R: Math.hypot(hw, hd) });
    const piso = (x, z) => chao(x, z) + (L.pecas.some((o) => tipoP(o.k) === 'fundacao' && Math.abs(o.x - x) < g && Math.abs(o.z - z) < g) ? CASA.fundacao : 0);
    const cel = []; let topo = -Infinity;
    for (const p of L.pecas) {
      const TP = tipoP(p.k);
      if (TP === 'fundacao') l.push(peca(p.x, p.z, g, g, chao(p.x, p.z) + CASA.fundacao, chao(p.x, p.z)));
      else if (TP === 'borda') {
        const eixo = p.r & 1, y0 = chao(p.x, p.z), y1 = Math.max(...ladosDaBorda(p).map(([x, z]) => piso(x, z))) + CASA.parede, e = CASA.espessura / 2 + 0.02;
        const ret = (u, hu, base, alto) => (eixo ? peca(p.x, p.z + u, e, hu, alto, base) : peca(p.x + u, p.z, hu, e, alto, base));
        if ((CONSTRUCOES[p.k]?.como || p.k) === 'porta') l.push(ret(-0.85, 0.3, y0, y1), ret(0.85, 0.3, y0, y1), ret(0, g + 0.15, y1 - CASA.parede + CASA.porta, y1));
        else l.push(ret(0, g + 0.15, y0, y1));
      } else if (TP === 'telhado') { cel.push([p.x, p.z, p.r | 0]); topo = Math.max(topo, piso(p.x, p.z) + CASA.parede); }
    }
    if (cel.length) {
      const tem = new Set(cel.map(([x, z]) => x + ',' + z)), seg = [];
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const [x, z] of cel) {
        if (!tem.has((x - 2 * g) + ',' + z)) seg.push([x - g, z - g, x - g, z + g]);
        if (!tem.has((x + 2 * g) + ',' + z)) seg.push([x + g, z - g, x + g, z + g]);
        if (!tem.has(x + ',' + (z - 2 * g))) seg.push([x - g, z - g, x + g, z - g]);
        if (!tem.has(x + ',' + (z + 2 * g))) seg.push([x - g, z + g, x + g, z + g]);
        x0 = Math.min(x0, x - g - CASA.beiral); x1 = Math.max(x1, x + g + CASA.beiral);
        z0 = Math.min(z0, z - g - CASA.beiral); z1 = Math.max(z1, z + g + CASA.beiral);
      }
      l.push({ casa: true, cel, seg, g, base: topo, beiral: CASA.beiral, inclina: CASA.inclina, max: CASA.telhaMax, x0, z0, x1, z1,
        x: (x0 + x1) / 2, z: (z0 + z1) / 2, cos: 1, sen: 0, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, sobe: 0, y1: topo, R: Math.hypot(x1 - x0, z1 - z0) / 2,
        rampa: rampasTelhado(cel, 2 * g, CASA.telhaSobe) });
    }
    return l;
  };
  const solidosAntes = () => { // refazerSolidosLotes de antes, sem mexer na sala: os obstáculos e as casas dos jogadores
    const obst = s.obstaculos.filter((k) => !k.peca);
    const piso = (L, p) => chaoAntes(p.x, p.z) + (L.pecas.some((o) => tipoP(o.k) === 'fundacao' && Math.abs(o.x - p.x) < CASA.grade / 2 && Math.abs(o.z - p.z) < CASA.grade / 2) ? CASA.fundacao : 0);
    for (const L of s.lotes.values()) for (const p of L.pecas) obst.push(...solidosPeca(p, CONSTRUCOES[p.k].alto ? piso(L, p) : null));
    return { obst, dj: [...[...s.lotes.values()].flatMap((L) => (L.dono ? casaAntes(L, chaoAntes) : [])), ...(s.solidosBase || [])] };
  };
  const mesmo = (a, b) => { // igual de verdade: números com Object.is (0 e -0, NaN), as mesmas chaves na mesma ordem
    if (typeof a === 'number' || typeof b === 'number') return Object.is(a, b);
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k, i) => k === kb[i] && mesmo(a[k], b[k]));
  };
  // as casas dos bots prontas (como na Oracle, onde a casa de cada bot já está de pé) e terrenos de mentira: em cima de uma
  // rocha, de uma casa da vila e no campo, com móvel alto (bancada, baú, cama) em cima e fora da fundação, porta, janela,
  // telhado; um terreno sem dono (só obstáculos) e um cujo móvel cai onde o terreno anterior tem fundação (e ele não)
  // (a cidade tirou os lotes dos bots, André 2026-12-18: as casas deles agora são terrenos de mentira, 12 casinhas lado a lado)
  let prox = 1;
  const pc = (k, x, z, r = 0) => ({ id: 'p' + prox++, k, x, z, r, lote: 'teste' });
  const casinha = (cx, cz, giro) => { // 2 x 2 fundações (centros nos ímpares), paredes em volta, porta, janela, telhado e móveis
    const ox = 2 * Math.round((cx - 1) / 2) + 1, oz = 2 * Math.round((cz - 1) / 2) + 1, l = [];
    for (const [i, k] of [[0, 0], [2, 0], [0, 2], [2, 2]]) l.push(pc(k === 2 && i === 2 ? 'fundacao_pedra' : 'fundacao', ox + i, oz + k));
    for (const i of [0, 2]) { l.push(pc(i ? 'janela' : 'parede', ox + i, oz - 1, 0), pc(i ? 'porta' : 'parede_pedra', ox + i, oz + 3, 2)); }
    for (const k of [0, 2]) { l.push(pc('parede', ox - 1, oz + k, 1), pc(k ? 'janela_pedra' : 'porta_pedra', ox + 3, oz + k, 3)); }
    for (const [i, k] of [[0, 0], [2, 0], [0, 2], [2, 2]]) l.push(pc('telhado', ox + i, oz + k, giro));
    l.push(pc('bancada', ox + 0.4, oz + 0.3, giro), pc('bau', ox + 2.95, oz + 2.95, 1), pc('cama', ox + 1, oz + 1), pc('bigorna', ox + 5.2, oz + 0.5), pc('tocha', ox + 4.5, oz - 2));
    return l;
  };
  const lote = (id, dono, pecas) => { const L = { def: { id, nome: 'Terreno', x0: -1e4, z0: -1e4, x1: 1e4, z1: 1e4 }, dono, nomeDono: '', pecas, horta: {}, prox: 999 }; s.lotes.set(id, L); return L; };
  for (let i = 0; i < 600; i++) s.passo(0.05); // o mundo andando um pouco (as cidades dos clãs bot nascem)
  { let n = 0; // nas cidades dos clãs bot (onde ficavam os lotes deles: o chão de lá é aplainado), duas casinhas por lote
    for (const B of Object.values(s.basesCla || {})) for (const [dx, dz] of [[26, 26], [-26, 26]]) { lote('tbot' + n, 'a:bot' + n, [...casinha(B.x + dx, B.z + dz, n & 3), ...casinha(B.x + dx + 6, B.z + dz + 6, (n + 1) & 3)]); n++; } }
  const nBots = [...s.lotes.values()].reduce((n, L) => n + L.pecas.length, 0);
  const R0 = T.rochas[0], R1 = T.rochas[3 % T.rochas.length], C0 = T.casas[7 % T.casas.length], C1 = T.casas[40 % T.casas.length];
  const LA = lote('tA', 'teste:a', [...casinha(R0.x, R0.z, 0), ...casinha(C0.x + 3, C0.z - 2, 1)]);
  lote('tB', 'teste:b', [...casinha(R1.x - 4, R1.z + 4, 2), ...LA.pecas.filter((p) => tipoP(p.k) === 'fundacao').map((p) => pc('bau', p.x, p.z))]); // baú onde o tA tem fundação
  lote('tC', null, casinha(C1.x, C1.z, 3)); // sem dono: só os obstáculos
  lote('tD', 'teste:d', casinha(613, -287, 1)); // no campo
  // parede e telhado sem fundação embaixo, com móvel colado: o piso deles é o chão (móvel não é fundação)
  lote('tE', 'teste:e', [pc('parede', 701, -300, 0), pc('bau', 701.5, -299.5), pc('telhado', 707, -299), pc('cama', 707.3, -298.8, 1), pc('porta', 711, -298, 1), pc('tocha', 711.6, -298.4)]);
  const antes = solidosAntes();
  s.refazerSolidosLotes();
  const nPecas = [...s.lotes.values()].reduce((n, L) => n + L.pecas.length, 0), nAltos = antes.obst.filter((k) => k.peca && k.alto != null).length;
  const emCima = antes.dj.filter((r) => r.casa && r.base > chaoDaVila(r.x, r.z) + 0.01 && !r.cel).length;
  ok(nBots > 200 && mesmo(s.obstaculos, antes.obst) && mesmo(T.doJogador, antes.dj) && T.doJogador.length > nBots / 2, `peças sólidas dos terrenos iguais às de antes: ${nPecas} peças (${nBots} das casas dos bots), ${antes.obst.length} obstáculos (${nAltos} móveis com topo), ${antes.dj.length} peças de casa (${emCima} acima do chão da vila)`);
  // o chão ponto a ponto (maiorFixa x a conta de antes), com h de todo jeito: o da vila, abaixo de -1, NaN, 0 e -0, infinitos
  let n = 0, ruins = 0, acima = 0;
  const hs = (x, z) => [chaoDaVila(x, z), -5, -1, -1 - 1e-12, -0.999, NaN, 0, -0, 3.3, Infinity, -Infinity];
  const ver = (x, z) => { for (const h of hs(x, z)) { n++; const a = T.maiorFixa(x, z, h), b = maiorAntes(x, z, h); if (!Object.is(a, b)) { ruins++; if (ruins < 5) console.error('chão diferente em', x, z, h, a, b); } if (b > h) acima++; } };
  // sem R e x NaN: ficam em "sempre"; e duas no mesmo lugar, uma dando -0 (com R) antes de outra dando +0 (sem R): com h
  // negativo vale a primeira da lista, -0 (a ordem da grade é outra: h negativo faz a conta de antes)
  const extra = [{ casa: true, x: 905, z: 905, cos: 1, sen: 0, hw: 2, hd: 3, sobe: 0, y1: 7, base: 0 }, { casa: true, x: NaN, z: 905, cos: 1, sen: 0, hw: 2, hd: 2, sobe: 0, y1: 5, base: 0, R: 3 },
    { casa: true, x: 960, z: 960, cos: 1, sen: 0, hw: 2, hd: 2, sobe: -0, y1: -0, base: 0, R: Math.hypot(2, 2) }, { casa: true, x: 960, z: 960, cos: 1, sen: 0, hw: 2, hd: 2, sobe: 0, y1: 0, base: 0 }];
  const pontos = () => {
    for (const L of s.lotes.values()) for (const p of L.pecas) { ver(p.x, p.z); for (const [x, z] of ladosDaBorda(p)) ver(x, z); }
    for (const r of [...T.rochas, ...T.casas]) {
      ver(r.x, r.z);
      for (let k = 0; k < 8; k++) { const ang = rnd() * 6.3, d = k < 3 ? r.R * (1 + [-1e-9, 0, 1e-9][k]) : r.R * 1.3 * rnd(); ver(r.x + Math.sin(ang) * d, r.z + Math.cos(ang) * d); }
    }
    for (let k = 0; k < 3000; k++) ver((rnd() - 0.5) * 3000, (rnd() - 0.5) * 3000);
    for (const [x, z] of [[NaN, 0], [0, NaN], [Infinity, 3], [-Infinity, -Infinity], [0, 0], [-0, -0], [1e300, -1e300], [904, 906], [905.5, 903.2], [960, 959], [961.5, 958.5]]) ver(x, z);
  };
  pontos();
  T.casas.push(...extra); pontos(); T.casas.length -= extra.length; // as listas do mapa trocaram: a grade é refeita
  pontos();
  T.casas.push(...extra); const z0 = maiorAntes(960, 959, -0.5), z1 = T.maiorFixa(960, 959, -0.5); T.casas.length -= extra.length;
  ok(ruins === 0 && acima > 5000 && Object.is(z0, -0) && Object.is(z1, -0), `chão embaixo das peças igual ao de antes em ${n} perguntas (${acima} em cima de rocha ou casa), com peça sem R, x NaN, h negativo e o sinal do zero`);
  for (const id of ['tA', 'tB', 'tC', 'tD', 'tE']) s.lotes.delete(id);
  s.refazerSolidosLotes();
}

// ---------- 11: bot indo para o campo (busca até 10 m) e loteDaAmiga contra os de antes ----------
marcar(1);
if (parte(1)) {
  const A = NPC_VIDA.aventura, janelas = s.amigosIa.filter((x) => x.amiga && x !== s);
  // a decisão da ida (passoSozinhoAmiga): monstro a menos de 10 m dele = briga com ele; senão segue para o campo
  const briga = (a, j) => (a && Math.hypot(a.x - j.x, a.z - j.z) < 10 ? a : null);
  const f64 = new Float64Array(1), u64 = new BigUint64Array(f64.buffer);
  const vizinho = (x, k) => { f64[0] = x; u64[0] = x > 0 ? u64[0] + BigInt(k) : u64[0] - BigInt(k); return f64[0]; }; // o número k acima (k < 0: abaixo)
  const serve = (e) => !(e.tipo === 'jogador' || e.treino || e.bm || e.hc || e.tipo === 'chefe' || TIPOS_INIMIGO[e.tipo]?.chefe) && !e.morto && !e.criando;
  const L11 = { n: 0, ruins: 0, ruinsN: 0, ruinsL: 0, briga: 0, dez: 0, abaixo: 0, acima: 0, empate: 0, voltas: 0, ir: 0, irBriga: 0, irLonge: 0, cacar: 0, outros: 0, lotes: 0, achouL: 0 };
  const conferir = (S, j, campo, rot) => {
    const a = S.alvoSozinhoAmiga(j, campo, 10), b = sozinhoAntes(S, j, campo), c = S.alvoSozinhoAmiga(j, campo);
    L11.n++; if (briga(a, j) !== briga(b, j) || c !== b) { L11.ruins++; if (L11.ruins < 5) console.error('alvo da ida diferente', rot, j.id, a?.id, b?.id, c?.id); }
    if (briga(b, j)) L11.briga++;
    return b;
  };
  // os casos do limite, com cada bot e três monstros que servem, longe de todos os outros monstros (posição inteira: as
  // diferenças são exatas)
  const X0 = Math.round(Math.max(...s.inimigos.map((o) => o.x).filter(Number.isFinite)) + 700), Z0 = Math.round(Math.max(...s.inimigos.map((o) => o.z).filter(Number.isFinite)) + 700);
  for (const S of janelas) {
    const j = S.amiga; if (!j || j.morto || !j.prog) continue;
    const M = s.inimigos.filter(serve), k0 = (L11.voltas * 7) % Math.max(1, M.length - 3), [m0, m1, m2] = M.slice(k0, k0 + 3); // m0 vem antes de m1 na lista
    if (!m2) continue;
    L11.voltas++;
    const guarda = [j, m0, m1, m2].map((o) => ({ o, x: o.x, z: o.z, nivel: o.nivel, sub: o.sub, cr: o.cr }));
    j.x = X0 + 3 * L11.voltas; j.z = Z0;
    const sub = S.naCaverna(j), longe = (o) => { o.x = j.x + 3000; o.z = j.z + 3000; };
    for (const o of [m0, m1, m2]) { o.nivel = 1; o.cr = undefined; o.sub = sub ? true : undefined; longe(o); }
    const campo = { x: j.x + 10, z: j.z, r: 30 }, poe = (o, dx, dz) => { o.x = j.x + dx; o.z = j.z + dz; };
    poe(m0, 6, 8); if (Math.hypot(m0.x - j.x, m0.z - j.z) === 10) L11.dez++; conferir(S, j, campo, '10 m');
    m0.z = vizinho(j.z + 8, -1); { const d = Math.hypot(m0.x - j.x, m0.z - j.z); if (d < 10 && d > 10 - 1e-9) L11.abaixo++; } conferir(S, j, campo, 'um abaixo de 10');
    m0.z = vizinho(j.z + 8, 1); { const d = Math.hypot(m0.x - j.x, m0.z - j.z); if (d > 10 && d < 10 + 1e-9) L11.acima++; } conferir(S, j, campo, 'um acima de 10');
    poe(m1, 9.5, 0); poe(m0, -9.5, 0); if (conferir(S, j, campo, 'empate') === m0) L11.empate++; // a mesma distância: o primeiro da lista
    poe(m0, 0, 9.7); poe(m1, 0, -10.2); conferir(S, j, campo, '9,7 e 10,2');
    longe(m0); conferir(S, j, campo, 'só 10,2');
    poe(m2, 3, 0); m2.nivel = 999; poe(m1, 0, 9.9); conferir(S, j, campo, 'nível alto'); m2.nivel = 1; longe(m2);
    poe(m0, 2, 0); conferir(S, j, { x: j.x + 500, z: j.z, r: 12 }, 'fora do campo');
    m0.sub = sub ? undefined : true; poe(m0, 4, 0); poe(m1, 0, 9.99); conferir(S, j, campo, 'caverna');
    for (const g of guarda) { g.o.x = g.x; g.o.z = g.z; for (const q of ['nivel', 'sub', 'cr']) { if (g[q] === undefined) delete g.o[q]; else g.o[q] = g[q]; } }
  }
  // dentro do passo do bot (passoSozinhoAmiga de verdade): o que ele faz com o que achou. Na ida: briga com o monstro a
  // menos de 10 m (cerebroAmiga com ele) ou segue para o campo (irLongeAmiga); na caçada: luta com o mais perto do campo,
  // a qualquer distância, ou passeia esperando (irDireto). Quem decide depois (cerebroAmiga, irLongeAmiga, irDireto) e as
  // contas de antes da busca (moral do dia, outra terra) só anotam, para o passo não mexer no mundo
  const P0 = Object.getPrototypeOf(s), troca = { cerebroAmiga: null, irLongeAmiga: null, irDireto: null, grindAcabouAmiga: null, semBarcoAmiga: null };
  let fez = null;
  for (const k of Object.keys(troca)) troca[k] = P0[k];
  P0.cerebroAmiga = function (j, de, alvo) { fez ||= ['briga', alvo]; return true; };
  P0.irLongeAmiga = function () { fez ||= ['segue']; return false; };
  P0.irDireto = function () { fez ||= ['passeia']; };
  P0.grindAcabouAmiga = () => false; P0.semBarcoAmiga = () => false;
  const L11b = { n: 0, ruins: 0, briga: 0, segue: 0, passeia: 0 };
  for (const S of janelas) {
    const j = S.amiga; if (!j || j.morto || !j.prog || !j.ia) continue;
    const M = s.inimigos.filter(serve), k0 = (L11b.n * 5) % Math.max(1, M.length - 2), [m0, m1] = M.slice(k0, k0 + 2);
    if (!m1) continue;
    const ia = j.ia, guarda = [j, m0, m1].map((o) => ({ o, x: o.x, z: o.z, nivel: o.nivel, sub: o.sub, cr: o.cr })), g2 = { av: ia.av, viagem: ia.viagem, trava: j.trava, montado: j.montado, moch: j.prog.mochila };
    j.x = X0 - 3 * L11b.n; j.z = Z0 + 50; j.trava = 0; j.prog.mochila = g2.moch.map(() => null);
    const sub = S.naCaverna(j), longe = (o) => { o.x = j.x + 3000; o.z = j.z + 3000; }, poe = (o, dx, dz) => { o.x = j.x + dx; o.z = j.z + dz; };
    for (const o of [m0, m1]) { o.nivel = 1; o.cr = undefined; o.sub = sub ? true : undefined; longe(o); }
    const campo = { id: 'teste', x: j.x + 10, z: j.z, r: 30 };
    const caso = (fase, rot, c = campo) => {
      ia.av = { fase, c, coleta: null, ate: s.tempo + 400, dur: fase === 'ir' ? 400 : 0 }; ia.viagem = null; fez = null;
      const b = sozinhoAntes(S, j, c), quer = fase === 'ir' ? (briga(b, j) ? ['briga', b] : ['segue']) : (b ? ['briga', b] : ['passeia']);
      S.passoSozinhoAmiga(j, 0);
      L11b.n++; L11b[quer[0]]++;
      if (!fez || fez[0] !== quer[0] || fez[1] !== quer[1] || ia.av?.fase !== (fase === 'ir' && quer[0] === 'segue' ? 'ir' : 'cacar')) { L11b.ruins++; if (L11b.ruins < 5) console.error('passo do bot diferente', rot, j.id, fez?.[0], fez?.[1]?.id, quer[0], quer[1]?.id, ia.av?.fase); }
    };
    poe(m0, 6, 8); caso('ir', 'ida, 10 m exatos');
    m0.z = vizinho(j.z + 8, -1); caso('ir', 'ida, um abaixo de 10');
    m0.z = vizinho(j.z + 8, 1); caso('ir', 'ida, um acima de 10');
    poe(m1, 9.5, 0); poe(m0, -9.5, 0); caso('ir', 'ida, empate');
    longe(m1); poe(m0, 2, 0); caso('ir', 'ida, fora do campo', { id: 'longe', x: j.x + 500, z: j.z, r: 12 });
    poe(m0, 0, 15); caso('cacar', 'caçada, a 15 m');
    poe(m0, 0, 35); poe(m1, -3, 36); caso('cacar', 'caçada, a 35 m');
    longe(m0); longe(m1); caso('cacar', 'caçada, campo vazio');
    for (const g of guarda) { g.o.x = g.x; g.o.z = g.z; for (const q of ['nivel', 'sub', 'cr']) { if (g[q] === undefined) delete g.o[q]; else g.o[q] = g[q]; } }
    ia.av = g2.av; ia.viagem = g2.viagem; j.trava = g2.trava; j.montado = g2.montado; j.prog.mochila = g2.moch;
  }
  Object.assign(P0, troca);
  // nos passos de verdade: cada busca do bot comparada com a de antes, pelo que a fase usa (na ida, a decisão; senão, o alvo)
  const P = Object.getPrototypeOf(s), orig = P.alvoSozinhoAmiga;
  P.alvoSozinhoAmiga = function (j, c, max) {
    const a = orig.call(this, j, c, max), b = sozinhoAntes(this, j, c), fase = j.ia?.av?.fase;
    L11.n++;
    if (fase === 'ir' && max !== undefined) { L11.ir++; if (briga(b, j)) L11.irBriga++; else if (b) L11.irLonge++; if (briga(a, j) !== briga(b, j)) { L11.ruinsN++; if (L11.ruinsN < 5) console.error('ida diferente', j.id, a?.id, b?.id); } }
    else { if (fase === 'cacar') L11.cacar++; else L11.outros++; if (a !== b) { L11.ruinsN++; if (L11.ruinsN < 5) console.error('alvo diferente', fase, j.id, a?.id, b?.id); } }
    return a;
  };
  // loteDaAmiga de antes (até 07/12): this.AMIGA.conta lido a cada lote
  const loteAntes = (S) => { if (!S.AMIGA.terreno && !(NPC_CASA_BASE.ligado && S.fazTarefasDef())) return null; for (const L of S.lotes.values()) if (L.dono === S.AMIGA.conta && L.def.baseK) return L; return null; };
  const conferirLotes = () => { for (const S of s.amigosIa) { L11.lotes++; const a = S.loteDaAmiga(), b = loteAntes(S); if (a !== b) { L11.ruinsL++; if (L11.ruinsL < 5) console.error('loteDaAmiga diferente', S.AMIGA.id, a?.def.id, b?.def.id); } if (b) L11.achouL++; } };
  conferirLotes();
  // aqui quase todos estão cuidando da casa e da horta: cada um sai para o campo de caça dele (como o escolher faz)
  const irCacar = () => { for (const S of janelas) { const j = S.amiga, ia = j?.ia; if (!j || j.morto || !ia || ia.av?.fase === 'ir' || ia.av?.fase === 'cacar') continue; const c = S.campoAmiga(j); if (c) { ia.av = { fase: 'ir', c, coleta: null, ate: s.tempo + 400, dur: 400 }; ia.viagem = null; } } };
  for (let i = 0; i < 600; i++) {
    if (i % 150 === 0) irCacar();
    s.passo(0.05);
    if (i % 30 !== 15) continue;
    if (i % 60 === 15) conferirLotes();
    // bot indo para o campo colado num monstro de lá (de 8 a 11 m dele): no próximo passo a busca até 10 m decide a briga
    for (const S of janelas) {
      const j = S.amiga, av = j?.ia?.av; if (!j || j.morto || av?.fase !== 'ir' || av.coleta || !av.c) continue;
      const e = s.inimigos.find((o) => serve(o) && !o.cr && (o.nivel || 1) <= (j.prog.nivel | 0) + A.mobAcima - (j.licoes?.acima || 0) && Math.hypot(o.x - av.c.x, o.z - av.c.z) < (av.c.r || 12) + A.raio - 3);
      if (!e) continue;
      const ang = rnd() * 6.3, d = 8 + rnd() * 3; j.x = e.x + Math.cos(ang) * d; j.z = e.z + Math.sin(ang) * d;
    }
  }
  P.alvoSozinhoAmiga = orig;
  ok(L11.ruins === 0 && L11.dez === L11.voltas && L11.abaixo === L11.voltas && L11.acima === L11.voltas && L11.empate === L11.voltas && L11.voltas > 10 && L11.briga === 5 * L11.voltas,
    `bot indo para o campo: a busca até 10 m dá a mesma decisão que a de antes em ${L11.voltas * 9} casos de ${L11.voltas} bots (${L11.briga} brigas; 10 m exatos, um número abaixo e um acima, empate, nível alto, fora do campo e caverna)`);
  ok(L11b.ruins === 0 && L11b.n > 100 && L11b.briga === L11b.n / 2 && L11b.segue === 3 * L11b.n / 8 && L11b.passeia === L11b.n / 8,
    `passo do bot no campo: o mesmo que antes em ${L11b.n} casos (${L11b.briga} brigas, ${L11b.segue} seguindo para o campo, ${L11b.passeia} passeando no campo vazio)`);
  ok(L11.ruinsN === 0 && L11.ir > 20 && L11.cacar > 300,
    `nos passos de verdade, a mesma decisão na ida em ${L11.ir} buscas (${L11.irBriga} brigas no caminho, ${L11.irLonge} com monstro a mais de 10 m) e o mesmo alvo em ${L11.cacar + L11.outros} buscas na caçada e fora dela`);
  ok(L11.ruinsL === 0 && L11.lotes > 100, `loteDaAmiga igual ao de antes em ${L11.lotes} perguntas (${L11.achouL} com lote)`);
}

// ---------- 12: os clãs bot vão para o banco uma vez por minuto, com o estado do fim (cla.js passoClasNpc) ----------
marcar(2);
if (parte(2)) {
  const P = Object.getPrototypeOf(s), Q = { ruins: 0, chamadas: 0, todos: 0, antesTodos: 0, um: 0, quietas: 0, mexeu: 0, erro: 0, natural: 0, natGrav: 0 };
  // cada gravação: o estado (JSON) e se veio do próprio passoClasNpc (o fim do minuto) ou de uma conta dentro dele (jantar,
  // caravana, baú... essas gravam como antes)
  let gravs = null, fimLaco = null;
  s.aoClasNpc = (est) => {
    const pilha = new Error().stack.split('\n'), i = pilha.findIndex((l) => l.includes('salvarClasNpc'));
    gravs?.push({ json: JSON.stringify(est), direta: i > 0 && /\bpassoClasNpc \(.*shared\/cla\.js/.test(pilha[i + 1] || '') });
  };
  s.passoBasesNpc = function (...a) { fimLaco = JSON.stringify(this.clasNpc); return P.passoBasesNpc?.apply(this, a); }; // logo depois do laço dos clãs
  let ultima = null;
  s.passoClasNpc = function () {
    const antes = JSON.stringify(this.clasNpc); gravs = []; fimLaco = null;
    try { return P.passoClasNpc.call(this); } finally {
      const g = gravs, d = g.filter((x) => x.direta); gravs = null;
      Q.chamadas++;
      ultima = { antes, fim: fimLaco, depois: JSON.stringify(this.clasNpc), g, d };
    }
  };
  // a gravação do fim: no máximo uma por chamada, a última da chamada e com o estado do fim do laço (fim: o JSON logo antes
  // das bases; com erro, o de quando o erro saiu)
  const conferir = (r, rot, fim = r.fim, deve = true) => {
    const bom = r.d.length === (deve ? 1 : 0) && (!deve || (r.g[r.g.length - 1] === r.d[0] && r.d[0].json === fim));
    if (!bom) { Q.ruins++; if (Q.ruins < 6) console.error('clãs no banco diferente', rot, 'gravações do fim:', r.d.length, 'todas:', r.g.length, 'estado do fim igual:', r.d.map((x) => x.json === fim)); }
    return bom;
  };
  const C1 = CLAS_NPC.filter((C) => s.clasNpc?.[C.id] && s.liderNpc(C)), velho = (C) => { s.clasNpc[C.id].visto = Date.now() - 700e3; }; // mais de 10 min sem visita: o clã marca que mudou
  s.passoClasNpc(); // a primeira do mundo (o tempo fora, as funções): daqui para frente, só o que cada caso mexe
  // todos mudando: antes, uma gravação por clã
  for (const C of C1) velho(C);
  s.passoClasNpc(); if (conferir(ultima, 'todos')) { Q.todos++; Q.antesTodos = C1.length; }
  // um só mudando (cada um): a gravação sai mesmo que os clãs depois dele não mudem; e logo depois, nada mudando
  for (const C of C1) {
    velho(C); s.passoClasNpc(); if (conferir(ultima, 'um: ' + C.id)) Q.um++;
    s.passoClasNpc();
    if (ultima.antes === ultima.fim && ultima.g.length === ultima.d.length) { if (conferir(ultima, 'nada mudou: ' + C.id, ultima.fim, false)) Q.quietas++; } // nada mudou e nada de dentro gravou
    else { Q.mexeu++; if (ultima.d.length) conferir(ultima, 'depois: ' + C.id); }
  }
  // um clã dando erro no meio: o que os de antes mudaram vai para o banco (antes também ia), com o estado de quando parou
  {
    const ultimo = C1[C1.length - 1], boom = new Error('teste: erro no clã');
    s.jantarNpc = function (C, ...a) { if (C === ultimo) throw boom; return P.jantarNpc?.call(this, C, ...a); }; // (era a escolta do clã, que saiu em 22/12)
    velho(C1[0]);
    let pegou = null; try { s.passoClasNpc(); } catch (e) { pegou = e; }
    delete s.jantarNpc;
    if (pegou === boom && ultima.fim === null && conferir(ultima, 'erro no meio', ultima.depois)) Q.erro++;
    else if (pegou !== boom || ultima.fim !== null) { Q.ruins++; console.error('erro no meio: o erro não saiu do passoClasNpc', pegou?.message, ultima.fim === null); }
  }
  // pelo passo de verdade (o minuto do clã no s.passo), com o relógio andando
  for (let k = 0; k < 3; k++) {
    relogio.andar(60e3); if (k === 0) velho(C1[1]);
    s.claT = 60; const n0 = Q.chamadas; s.passo(0.05);
    if (Q.chamadas !== n0 + 1) { Q.ruins++; console.error('o minuto do clã não rodou no passo', k); continue; }
    Q.natural++; if (ultima.d.length) { Q.natGrav++; conferir(ultima, 'passo ' + k); } else if (ultima.antes !== ultima.fim) Q.mexeu++;
  }
  delete s.passoClasNpc; delete s.passoBasesNpc; s.aoClasNpc = undefined;
  ok(Q.ruins === 0 && Q.todos === 1 && Q.antesTodos >= 10 && Q.um === C1.length && Q.erro === 1,
    `clãs bot no banco: uma gravação no fim, com o estado do fim (todos os ${Q.antesTodos} clãs mudando: 1 gravação, antes ${Q.antesTodos}; um só mudando, cada um dos ${Q.um}; um clã dando erro no meio)`);
  ok(Q.ruins === 0 && Q.quietas >= 6, `nada mudando, nada gravado: ${Q.quietas} chamadas (e ${Q.mexeu} em que algo mexeu: grava se um clã marcou mudança, como antes)`);
  ok(Q.ruins === 0 && Q.natural === 3 && Q.natGrav >= 1, `pelo passo de verdade: ${Q.natural} minutos do clã (${Q.natGrav} com gravação), a mesma conta`);
}

// ---------- 13: a busca do bot caçando vai só até a borda de lá do campo (amiga.js alvoSozinhoAmiga) ----------
marcar(3);
if (parte(3)) {
  const janelas = s.amigosIa.filter((x) => x.amiga && x !== s), A = NPC_VIDA.aventura;
  const f64 = new Float64Array(1), u64 = new BigUint64Array(f64.buffer);
  const vizinho = (x, k) => { f64[0] = x; u64[0] = x > 0 ? u64[0] + BigInt(k) : u64[0] - BigInt(k); return f64[0]; }; // o número k acima (k < 0: abaixo)
  const serve = (e) => !(e.tipo === 'jogador' || e.treino || e.bm || e.hc || e.tipo === 'chefe' || TIPOS_INIMIGO[e.tipo]?.chefe) && !e.morto && !e.criando;
  const L13 = { n: 0, ruins: 0, achou: 0, borda: 0, alem: 0, voltas: 0, diag: 0 };
  const conferir = (S, j, campo, rot, quer) => {
    const a = S.alvoSozinhoAmiga(j, campo), b = sozinhoAntes(S, j, campo);
    L13.n++; if (b) L13.achou++;
    if (a !== b || (quer !== undefined && b !== quer)) { L13.ruins++; if (L13.ruins < 6) console.error('busca na caçada diferente', rot, j.id, a?.id, b?.id, quer === undefined ? '' : quer?.id ?? null); }
  };
  // longe de todos os outros monstros (posições inteiras: as contas da linha reta são exatas)
  const X0 = Math.round(Math.max(...s.inimigos.map((o) => o.x).filter(Number.isFinite)) + 1500), Z0 = Math.round(Math.max(...s.inimigos.map((o) => o.z).filter(Number.isFinite)) + 1500);
  for (const S of janelas) {
    const j = S.amiga; if (!j || j.morto || !j.prog) continue;
    const M = s.inimigos.filter(serve), k0 = (L13.voltas * 5) % Math.max(1, M.length - 3), [m0, m1, m2] = M.slice(k0, k0 + 3); // m0 antes de m1 na lista
    if (!m2) continue;
    L13.voltas++;
    const guarda = [j, m0, m1, m2].map((o) => ({ o, x: o.x, z: o.z, nivel: o.nivel, sub: o.sub, cr: o.cr }));
    j.x = X0 + 4 * L13.voltas; j.z = Z0;
    const sub = S.naCaverna(j), longe = (o) => { o.x = j.x + 5000; o.z = j.z + 5000; }, poe = (o, x, z) => { o.x = x; o.z = z; };
    for (const o of [m0, m1, m2]) { o.nivel = 1; o.cr = undefined; o.sub = sub ? true : undefined; longe(o); }
    for (const [D, r] of [[60, 12], [900, 20], [0, 12], [3, 7]]) {
      const c = { id: 'teste13', x: j.x + D, z: j.z, r }, R = (c.r || 12) + A.raio;
      poe(m0, c.x + R, c.z); conferir(S, j, c, `borda de lá, ${D} m`, m0); L13.borda++; // a D + R dele: o mais longe que serve
      m0.x = vizinho(c.x + R, 1); conferir(S, j, c, `um além da borda, ${D} m`, null); L13.alem++;
      poe(m0, c.x + R, c.z); poe(m1, c.x - R, c.z); conferir(S, j, c, `as duas bordas, ${D} m`, D >= R ? m1 : undefined);
      poe(m1, c.x, c.z + R); poe(m2, c.x + 0.6 * R, c.z - 0.8 * R); conferir(S, j, c, `de lado, ${D} m`);
      longe(m1); longe(m2); poe(m0, c.x + R * Math.SQRT1_2, c.z + R * Math.SQRT1_2); conferir(S, j, c, `na diagonal, ${D} m`);
      longe(m0);
    }
    // campo na diagonal (36, 48: a 60 m), com o monstro na borda de lá na mesma linha (a 88 m dele, com arredondamento)
    { const c = { id: 'diag', x: j.x + 36, z: j.z + 48, r: 12 }, R = 12 + A.raio; poe(m0, c.x + 0.6 * R, c.z + 0.8 * R); conferir(S, j, c, 'diagonal, borda de lá'); if (Math.hypot(m0.x - c.x, m0.z - c.z) <= R) L13.diag++;
      poe(m0, c.x + 0.6 * (R - 1e-9), c.z + 0.8 * (R - 1e-9)); conferir(S, j, c, 'diagonal, quase na borda', m0); longe(m0); }
    // campo sem raio (vale 12), raio zero e sem x; o bot sem número na posição
    poe(m0, j.x + 70 + 12 + A.raio, j.z); conferir(S, j, { id: 'sem r', x: j.x + 70, z: j.z }, 'campo sem raio', m0);
    conferir(S, j, { id: 'r 0', x: j.x + 70, z: j.z, r: 0 }, 'campo com raio 0', m0);
    conferir(S, j, { id: 'sem x', z: j.z }, 'campo sem x');
    { const x = j.x; j.x = NaN; conferir(S, j, { id: 'nan', x: x + 70, z: j.z }, 'bot sem x'); j.x = x; }
    for (const g of guarda) { g.o.x = g.x; g.o.z = g.z; for (const q of ['nivel', 'sub', 'cr']) { if (g[q] === undefined) delete g.o[q]; else g.o[q] = g[q]; } }
  }
  ok(L13.ruins === 0 && L13.voltas > 10 && L13.borda === 4 * L13.voltas && L13.alem === L13.borda && L13.achou > 4 * L13.voltas,
    `bot caçando: a busca até a borda de lá do campo dá o mesmo alvo que a de antes em ${L13.n} casos de ${L13.voltas} bots (${L13.achou} achando; monstro na borda de lá a 88 m, 936 m, 28 m e 26 m dele, um número além da borda, as duas bordas, de lado, na diagonal, campo na diagonal, campo sem raio, raio 0, sem x e bot sem x)`);
}

// ---------- 14: lugar de recurso do bot com a distância primeiro (amiga.js lugarRecursoAmiga) ----------
marcar(4);
if (parte(4)) {
  // lugarRecursoAmiga de antes (até 07/12): as perguntas em todos do tipo, a distância no fim
  const lugarAntes = (S, j, R, menos = null) => {
    let melhor = null, md = Infinity;
    const ok = (x, z) => !(menos && Math.hypot(x - menos.x, z - menos.z) < 12) && !(j.tarefas && zonaFechadaEm(j.prog, x, z)) && !S.ladoInimigoAmiga(j, x, z) && !naBaseCla(x, z);
    if (R.coleta === 'pescar') { for (const v of S.spots || []) if (v.ativo && v.lago && ok(v.x, v.z)) { const d = Math.hypot(v.x - j.x, v.z - j.z); if (d < md) { md = d; melhor = { id: v.id, x: v.x, z: v.z, y: 0 }; } } return melhor; }
    // qualquer terra, com ou sem barquinho (André 2026-12-09: "o ponto mais próximo, independente do continente")
    for (const no of S.coletaveis.values()) {
      if (no.tipo !== R.no || S.cargas(j, no) <= 0 || !ok(no.x, no.z) || veioPerigosoBot(S, j, no)) continue;
      const d = Math.hypot(no.x - j.x, no.z - j.z); if (d < md) { md = d; melhor = { id: no.id, x: no.x, z: no.z, y: no.y ?? null }; }
    }
    return melhor;
  };
  const janelas = s.amigosIa.filter((x) => x.amiga && x !== s), L14 = { n: 0, ruins: 0, achou: 0, empate: 0, cortada: 0, nan: 0, terra: 0, barco: 0, ordens: 0, tipos: new Set() };
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const conferir = (S, j, R, menos, rot, quer) => {
    const a = S.lugarRecursoAmiga(j, R, menos), b = lugarAntes(S, j, R, menos);
    L14.n++; if (b) L14.achou++;
    if (!igual(a, b) || (quer !== undefined && b?.id !== quer)) { L14.ruins++; if (L14.ruins < 6) console.error('lugar de recurso diferente', rot, j.id, JSON.stringify(a), JSON.stringify(b), quer); }
    return b;
  };
  const tiposR = Object.values(RECURSOS_CLA).filter((R, i, l) => R?.no && R.coleta !== 'cacar' && l.findIndex((o) => o?.no === R.no && o.coleta === R.coleta) === i);
  const pescar = Object.values(RECURSOS_CLA).find((R) => R?.coleta === 'pescar');
  const arvores = [...s.coletaveis.values()].filter((no) => no.tipo === 'arvore'), lenha = tiposR.find((R) => R.no === 'arvore');
  const xs = [...s.coletaveis.values()].map((no) => no.x).filter(Number.isFinite), zs = [...s.coletaveis.values()].map((no) => no.z).filter(Number.isFinite);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  // pontos do mapa (de 80 em 80 m) em terra onde o mais perto do tipo está em outra ilha: um por tipo
  const porTipo = {}; for (const no of s.coletaveis.values()) (porTipo[no.tipo] ||= []).push(no);
  const ilhas = [];
  for (let x = x0; x <= x1; x += 80) for (let z = z0; z <= z1; z += 80) {
    const tp = terraId(x, z); if (!(tp > 0)) continue;
    for (const R of tiposR) {
      if (ilhas.some((I) => I.R === R)) continue;
      let m = null, md = Infinity; for (const o of porTipo[R.no] || []) { const d = Math.hypot(o.x - x, o.z - z); if (d < md) { md = d; m = o; } }
      const tm = m && terraId(m.x, m.z); if (tm > 0 && tm !== tp) ilhas.push({ x, z, R, m });
    }
  }
  for (const S of janelas) {
    const j = S.amiga; if (!j || j.morto || !j.prog) continue;
    const g = { x: j.x, z: j.z, veiculo: j.veiculo, moch: j.prog.mochila };
    // pelo mapa: onde ele está e 6 pontos sorteados (alguns na outra terra), com e sem o lugar a evitar, sem e com barquinho
    const pontos = [[j.x, j.z], ...Array.from({ length: 6 }, () => [x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)])];
    for (const [x, z] of pontos) {
      j.x = x; j.z = z;
      for (const R of [...tiposR, ...(pescar ? [pescar] : [])]) {
        L14.tipos.add(R.no || R.coleta);
        const b = conferir(S, j, R, null, 'ponto ' + (R.no || R.coleta));
        if (b) conferir(S, j, R, { x: b.x + 3, z: b.z }, 'evitando o achado ' + (R.no || R.coleta));
      }
    }
    // a outra terra: dos pontos onde o mais perto do tipo é de outra ilha, sem e com barquinho (vale nos dois, André 2026-12-09)
    for (const I of ilhas) {
      j.x = I.x; j.z = I.z; j.veiculo = null;
      const b = conferir(S, j, I.R, null, 'outra terra, sem barquinho ' + I.R.no); if (b?.id === I.m.id) L14.terra++;
      j.prog.mochila = [{ k: 'barquinho', n: 1 }, ...g.moch.slice(1)]; if (conferir(S, j, I.R, null, 'outra terra, com barquinho ' + I.R.no)?.id === I.m.id) L14.barco++; j.prog.mochila = g.moch;
    }
    // longe de tudo: empate de duas árvores (vale a primeira da lista), a primeira cortada (vale a outra), uma sem número
    const [A, B] = arvores.filter((no) => S.cargas(j, no) > 0 && !no.plantada).slice(L14.n % 50, L14.n % 50 + 2);
    if (A && B) {
      const gA = { x: A.x, z: A.z }, gB = { x: B.x, z: B.z }, X = Math.round(x1) + 4000, Z = Math.round(z1) + 4000;
      j.x = X + 7; j.z = Z; A.x = X; A.z = Z; B.x = X + 14; B.z = Z; // as duas a 7 m dele
      const primeira = [...s.coletaveis.values()].find((no) => no === A || no === B);
      if (conferir(S, j, lenha, null, 'empate', primeira.id)) L14.empate++;
      const outra = primeira === A ? B : A, v0 = s.veiosComuns.get(primeira.id);
      s.veiosComuns.set(primeira.id, { n: 0, volta: s.tempo + 600 }); conferir(S, j, lenha, null, 'a primeira cortada', outra.id); L14.cortada++;
      if (v0) s.veiosComuns.set(primeira.id, v0); else s.veiosComuns.delete(primeira.id);
      const px = primeira.x; primeira.x = NaN; conferir(S, j, lenha, null, 'árvore sem número antes da outra', outra.id);
      primeira.x = px; outra.x = NaN; conferir(S, j, lenha, null, 'árvore sem número depois da mais perto', primeira.id); L14.nan++;
      A.x = gA.x; A.z = gA.z; B.x = gB.x; B.z = gB.z;
    }
    j.x = g.x; j.z = g.z; j.veiculo = g.veiculo; j.prog.mochila = g.moch;
  }
  // nas ordens de verdade: cada líder repartindo as ordens (alcança cada recurso?) pergunta o lugar de cada um
  const P = Object.getPrototypeOf(s), orig = P.lugarRecursoAmiga;
  P.lugarRecursoAmiga = function (j, R, menos) { const a = orig.call(this, j, R, menos), b = lugarAntes(this, j, R, menos); L14.ordens++; if (!igual(a, b)) { L14.ruins++; if (L14.ruins < 6) console.error('lugar de recurso diferente nas ordens', j.id, JSON.stringify(a), JSON.stringify(b)); } return a; };
  for (const C of CLAS_NPC) { const E = s.clasNpc?.[C.id]; if (E) E.ordensT = 0; }
  s.passoClasNpc();
  P.lugarRecursoAmiga = orig;
  ok(L14.ruins === 0 && L14.empate > 10 && L14.cortada === L14.empate && L14.nan === L14.empate && L14.achou > L14.n / 2 && L14.tipos.size >= 5,
    `lugar de recurso com a distância primeiro: o mesmo lugar que a conta de antes em ${L14.n} perguntas (${L14.achou} achando; ${[...L14.tipos].join(', ')}; empate, a primeira cortada e árvore sem número antes e depois da mais perto em ${L14.empate} bots)`);
  ok(L14.ruins === 0 && ilhas.length >= 2 && L14.terra >= ilhas.length * 10 && L14.barco >= 10 && L14.ordens > 20, `outra terra (${ilhas.map((I) => I.R.no).join(', ')}): sem barquinho, o mais perto de outra ilha vale em ${L14.terra} perguntas; com barquinho, vale em ${L14.barco}; nas ordens dos líderes, ${L14.ordens} perguntas iguais`);
}

// ---------- 15: o chão das peças guardado por ponto (simulacao.js chaoSemCasas) e a vila pelo maior raio (dados.js vilaEm) ----------
marcar(5);
if (parte(5)) {
  // vilaEm e o chão da vila de antes (até 07/12): a conta do ângulo em todas as vilas
  const vilaAntes = (x, z) => { for (const V of VILAS_TERRENO) if (Math.hypot(x - V.area.x, z - V.area.z) <= raioNaDirecao(V.area, Math.atan2(z - V.area.z, x - V.area.x))) return V; return null; };
  const chaoVilaAntes = (x, z) => (vilaAntes(x, z)?.mundo || naBaseCla(x, z) ? Math.max(0, alturaMontanha(x, z)) : 0);
  // a vila ponto a ponto: grade em volta de cada uma, a borda de cada direção (no raio, um número abaixo e acima), sorteados
  // e sem número
  const L15 = { n: 0, ruins: 0, dentro: 0, borda: 0, alem: 0 };
  const verV = (x, z) => { L15.n++; const a = vilaEm(x, z), b = vilaAntes(x, z); if (a !== b) { L15.ruins++; if (L15.ruins < 5) console.error('vila diferente em', x, z, a?.nome, b?.nome); } if (b) L15.dentro++; return b; };
  for (const V of VILAS_TERRENO) {
    const A = V.area, R = (A.rx == null ? A.r : Math.max(A.rx, A.rz)) * (A.lobos?.length ? 1.6 : 1.2), menor = A.rx == null ? A.r : Math.min(A.rx, A.rz);
    for (let x = A.x - R; x <= A.x + R; x += R / 50) for (let z = A.z - R; z <= A.z + R; z += R / 50) verV(x, z);
    for (let k = 0; k < 3600; k++) {
      const ang = (k / 3600) * 2 * Math.PI - Math.PI, r = raioNaDirecao(A, ang);
      for (const f of [1, 1 - 1e-15, 1 + 1e-15, 1 - 1e-9, 1 + 1e-9]) {
        const dx = Math.cos(ang) * r * f, dz = Math.sin(ang) * r * f;
        if (verV(A.x + dx, A.z + dz) === V && Math.hypot(dx, dz) > menor) L15.alem++; // dentro, mais longe que o eixo menor
        L15.borda++;
      }
    }
  }
  for (let k = 0; k < 20000; k++) verV((rnd() - 0.5) * 3000, (rnd() - 0.5) * 3000);
  for (const [x, z] of [[NaN, 0], [0, NaN], [Infinity, 0], [-Infinity, -Infinity], [0, 0], [-0, -0], [-13.5, 88], [1e300, -1e300]]) verV(x, z);
  ok(L15.ruins === 0 && L15.dentro > 10000 && L15.alem > 1000, `vila de cada ponto pelo maior raio igual à de antes em ${L15.n} pontos (${L15.dentro} numa vila, ${L15.alem} além do eixo menor; ${L15.borda} na borda de cada direção, no raio, um número abaixo e acima; sorteados e sem número)`);

  // refazerSolidosLotes com o chão guardado contra a conta de antes (o chão refeito em cada ponto, com a vila de antes), a
  // cada mudança do que o chão depende. A de antes roda primeiro e não mexe no guardado
  const N = { k: 0, ruins: 0, mudou: [] }, foto = () => ({ obst: s.obstaculos, dj: T.doJogador, tampos: [...T.tampos.entries()] });
  const mesmo = (a, b) => { // igual de verdade: números com Object.is (0 e -0, NaN), as mesmas chaves na mesma ordem
    if (typeof a === 'number' || typeof b === 'number') return Object.is(a, b);
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k, i) => k === kb[i] && mesmo(a[k], b[k]));
  };
  let anterior = null;
  const comparar = (rot) => {
    s.chaoSemCasas = () => (x, z) => T.maiorFixa(x, z, chaoVilaAntes(x, z)); // a conta de antes, sem guardar nada
    s.refazerSolidosLotes(); const a = foto();
    delete s.chaoSemCasas;
    s.refazerSolidosLotes(); const b = foto();
    N.k++; if (!mesmo(a, b)) { N.ruins++; console.error('peças sólidas diferentes', rot); }
    if (anterior && !mesmo(anterior, b)) N.mudou.push(rot);
    anterior = b;
  };
  for (let i = 0; i < 1500 && s.amigosIa.filter((x) => x.loteDaAmiga?.()).length < 10; i++) s.passo(0.05);
  const warn = console.warn; console.warn = () => {};
  for (const x of s.amigosIa) if (x.loteDaAmiga?.()) s.casaFora(x, 1e7);
  console.warn = warn;
  // e um terreno de teste fora das bases e das vilas, no morro (o chão da vila é 0 lá; numa área de base vira o relevo)
  let mx = null; for (let k = 0; k < 20000 && !mx; k++) { const x = (rnd() - 0.5) * 2400, z = (rnd() - 0.5) * 2400; if (alturaMontanha(x, z) > 2 && alturaMontanha(x + 6, z + 6) > 2 && !naBaseCla(x, z) && !vilaEm(x, z)) mx = [x, z]; }
  let idp = 1; const pz = (k, x, z, r = 0) => ({ id: 'q' + idp++, k, x, z, r, lote: 'tF' });
  const ox = 2 * Math.round(mx[0] / 2) + 1, oz = 2 * Math.round(mx[1] / 2) + 1;
  s.lotes.set('tF', { def: { id: 'tF', nome: 'Terreno', x0: ox - 10, z0: oz - 10, x1: ox + 10, z1: oz + 10 }, dono: 'teste:f', nomeDono: '', horta: {}, prox: 999,
    pecas: [pz('fundacao', ox, oz), pz('fundacao', ox + 2, oz), pz('parede', ox, oz - 1, 0), pz('porta', ox + 2, oz + 1, 2), pz('telhado', ox, oz, 1), pz('bancada', ox + 0.4, oz + 0.3), pz('bau', ox + 4.5, oz + 0.5), pz('cama', ox + 2, oz)] });
  const Ls = [...s.lotes.values()].filter((L) => L.dono && L.pecas.length > 3);
  comparar('as casas dos bots prontas');
  comparar('de novo, sem mudar nada');
  const Lx = Ls[0], px = Lx.pecas.pop(); comparar('peça tirada');
  Lx.pecas.push({ ...px, id: px.id + 'b', x: px.x + 0.25 }); comparar('peça posta em outro lugar');
  Lx.pecas.pop(); Lx.pecas.push(px); comparar('a peça de volta');
  // área de base nova em cima de um terreno (o chão da vila vira o relevo lá) e tirada
  const pc = s.lotes.get('tF').pecas[0];
  AREAS_BASE.push({ x: pc.x, z: pc.z, r: 30 }); comparar('área de base nova em cima de um terreno');
  AREAS_BASE.pop(); comparar('a área tirada');
  // o chão nivelado das bases trocado (3 m acima embaixo das peças de um terreno da base) e de volta
  const G = gradeDoMundo(), ch0 = chaoAplicado(), Lb = Ls.find((L) => L.def.baseK && L.pecas.length) || Ls[0], e2 = new Map(ch0 || []);
  for (const p of Lb.pecas) { const ix = Math.floor((p.x - G.x0) / G.passo), iz = Math.floor((p.z - G.z0) / G.passo); for (const k of [iz * G.nx + ix, iz * G.nx + ix + 1, (iz + 1) * G.nx + ix, (iz + 1) * G.nx + ix + 1]) e2.set(k, G.h[k] + 3); }
  aplicarChaoBases(e2); comparar('chão nivelado 3 m acima embaixo de um terreno da base');
  aplicarChaoBases(ch0); comparar('o chão nivelado de volta');
  // uma casa do mapa nova em cima de um terreno (as listas do mapa trocaram) e tirada
  T.casas.push({ casa: true, x: pc.x, z: pc.z, cos: 1, sen: 0, hw: 6, hd: 6, sobe: 0, y1: 90, base: 0, R: Math.hypot(6, 6) }); comparar('casa do mapa nova embaixo de um terreno');
  T.casas.pop(); comparar('a casa tirada');
  // a base andando de verdade (avisarBases refaz as áreas, o chão nivelado e as peças) e voltando
  const B = Object.values(s.basesCla || {}).find((b) => Ls.some((L) => L.def.baseK === b.k)) || Object.values(s.basesCla || {})[0];
  B.x += 4; s.avisarBases(); comparar('base andou 4 m');
  B.x -= 4; s.avisarBases(); comparar('a base voltou');
  // o -0 e o 0 guardados cada um com o seu, e sem número
  const ch = s.chaoSemCasas(); let z0 = 0;
  for (const [x, z] of [[-0, pc.z], [0, pc.z], [pc.x, -0], [pc.x, 0], [-0, -0], [NaN, pc.z], [pc.x, NaN]]) for (let v = 0; v < 2; v++) if (!Object.is(ch(x, z), T.maiorFixa(x, z, chaoVilaAntes(x, z)))) { z0++; console.error('chão guardado diferente em', x, z); }
  s.lotes.delete('tF'); s.refazerSolidosLotes();
  ok(N.ruins === 0 && z0 === 0 && N.k === 13 && ['peça tirada', 'peça posta em outro lugar', 'área de base nova em cima de um terreno', 'chão nivelado 3 m acima embaixo de um terreno da base', 'casa do mapa nova embaixo de um terreno', 'base andou 4 m'].every((r) => N.mudou.includes(r)),
    `peças sólidas com o chão guardado iguais às da conta de antes em ${N.k} mudanças (o chão mudou de verdade em ${N.mudou.length}: ${N.mudou.join(', ')}), com 0 e -0 e sem número`);
}

// ---------- 16: o telhado das casas de jogador só nas células da caixa dele (terreno.js porCaixa) ----------
marcar(6);
if (parte(6)) {
  // as contas de antes (até 07/12): as peças de `sempre` (o telhado de cada casa de jogador) em todo ponto, depois as da
  // célula de 8 m. A grade guarda as duas listas como antes (sempre e m)
  const k8 = (x, z) => Math.floor(x / 8) * 10007 + Math.floor(z / 8);
  const alturaAntes = (x, z, y) => {
    let h = chaoDoRelevo(x, z), topo = Infinity;
    const cv = chaoDosTuneis(x, z, y); if (cv != null && cv < h) { h = cv; const dc = dentroDosTuneis(x, z, y); if (dc) topo = dc.y + dc.teto; }
    const G = T.gradeSolidos();
    for (const r of G.sempre) { const a = T.alturaNa(r, x, z, y); if (a > h && a >= 0 && a < topo) h = a; }
    for (const r of G.m.get(k8(x, z)) || []) { const a = T.alturaNa(r, x, z, y); if (a > h && a >= 0 && a < topo) h = a; }
    if (T.tampos.size) h = Math.max(h, T.tampoEm(x, z));
    return h;
  };
  const tetoAntes16 = (x, z, y) => {
    let t = Infinity;
    const cv = dentroDosTuneis(x, z, y); if (cv) t = cv.y + cv.teto;
    const G = T.gradeTeto(), lim = y + ACIMA;
    for (const r of G.sempre) if (r.base > lim && r.base < t && T.alturaCasa(r, x, z) >= 0) t = r.base;
    for (const r of G.m.get(k8(x, z)) || []) if (r.base > lim && r.base < t && T.alturaCasa(r, x, z) >= 0) t = r.base;
    return t;
  };
  const rochaAntes16 = (x, z, y) => {
    const G = T.gradeSolidos(), O = G.ordem;
    let melhor = null, h = 0.05, mi = Infinity;
    for (const r of [...G.sempre, ...(G.m.get(k8(x, z)) || [])]) { const a = T.alturaNa(r, x, z, y); if (a > h || (a === h && melhor && O.get(r) < mi)) { h = a; melhor = r; mi = O.get(r); } }
    return melhor;
  };
  const maiorAntes = (x, z, h) => {
    if (!(h >= 0)) { for (const r of [...T.rochas, ...T.casas]) { const a = T.alturaNa(r, x, z); if (a > h) h = a; } return h; }
    const G = T.gradeFixa();
    for (const r of [...G.sempre, ...(G.m.get(k8(x, z)) || [])]) { const a = T.alturaNa(r, x, z); if (a > h) h = a; }
    return h;
  };
  const L16 = { n: 0, ruins: 0, telhado: 0, sobTelhado: 0, rochaTelhado: 0, fixa: 0, neg: 0, pos: 0, grande: 0, empate: 0, resto: 0, alto: 0 };
  let marcados = {}; // peças de mentira que contam (rochaEm devolve uma delas)
  const ver = (x, z, y, rot) => {
    L16.n++;
    const a = [T.altura(x, z, y), T.teto(x, z, y), T.rochaEm(x, z, y), T.maiorFixa(x, z, 0), T.maiorFixa(x, z, 1.5), T.maiorFixa(x, z, -1)];
    const b = [alturaAntes(x, z, y), tetoAntes16(x, z, y), rochaAntes16(x, z, y), maiorAntes(x, z, 0), maiorAntes(x, z, 1.5), maiorAntes(x, z, -1)];
    if (!a.every((v, i) => Object.is(v, b[i]))) { L16.ruins++; if (L16.ruins < 6) console.error('terreno diferente', rot, x, z, y, a.map((v) => (v?.casa ? 'peça' : v)), b.map((v) => (v?.casa ? 'peça' : v))); }
    const cel = T.gradeSolidos().sempre.filter((r) => r.cel);
    if (cel.some((r) => { const v = T.alturaNa(r, x, z, y); return v >= 0 && v === b[0]; })) L16.telhado++;
    if (b[1] < Infinity && T.gradeTeto().sempre.some((r) => r.cel && Object.is(r.base, b[1]) && T.alturaCasa(r, x, z) >= 0)) L16.sobTelhado++;
    if (b[2]?.cel) L16.rochaTelhado++;
    if (T.gradeFixa().sempre.some((r) => r.cel && T.alturaNa(r, x, z) === b[3] && b[3] > 0)) L16.fixa++;
    if (Object.is(b[1], -0)) L16.neg++;
    if (Object.is(b[1], 0)) L16.pos++;
    if (b[2] && b[2] === marcados.grande) L16.grande++;
    if (b[2] && b[2] === marcados.empate) L16.empate++;
    if (b[2] && b[2] === marcados.resto) L16.resto++;
    if (b[2] && b[2] === marcados.alto) L16.alto++;
  };
  // o próximo número de verdade acima (s = 1) ou abaixo (s = -1)
  const f64 = new Float64Array(1), i64 = new BigInt64Array(f64.buffer);
  const prox = (x, s) => { if (!Number.isFinite(x)) return x; if (x === 0) return s * Number.MIN_VALUE; f64[0] = x; i64[0] += (x > 0) === (s > 0) ? 1n : -1n; return f64[0]; };
  // a caixa de um telhado pelos quadrados dele (a mesma de pecasCasaSolidas; serve também para quem perdeu o x0)
  const caixa = (r) => { const xs = r.cel.map(([x]) => x), zs = r.cel.map(([, z]) => z), m = r.g + r.beiral; return [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m]; };
  const pontosTelhado = (r, rot, sorteados = 120) => {
    const [x0, x1, z0, z1] = caixa(r);
    const lado = (a0, a1) => {
      const l = [a0, a1, prox(a0, -1), prox(a0, 1), prox(a1, -1), prox(a1, 1), a0 - 1e-9, a1 + 1e-9, (a0 + a1) / 2, a0 - 0.6, a1 + 0.6];
      for (let i = Math.floor(a0 / 8) - 1; i <= Math.floor(a1 / 8) + 1; i++) l.push(8 * i, prox(8 * i, -1), prox(8 * i, 1)); // as bordas das células
      return l;
    };
    const xs = lado(x0, x1), zs = lado(z0, z1), b = r.base;
    const ys = [b - ACIMA, prox(b - ACIMA, -1), prox(b - ACIMA, 1), b - 3, b + 0.2, r.y1 + 2, 0, -1];
    for (const x of xs) for (const z of zs) for (const y of ys) ver(x, z, y, rot);
    for (let k = 0; k < sorteados; k++) { const x = x0 - 2 + rnd() * (x1 - x0 + 4), z = z0 - 2 + rnd() * (z1 - z0 + 4); for (const y of ys) ver(x, z, y, rot); }
  };
  // 1) os telhados das casas dos bots (parte 15 ergueu as casas): cada um, as bordas da caixa, um número antes e depois,
  // as bordas das células e sorteados, em alturas em volta da base dele (o teto e o chão mudam lá)
  const reais = T.doJogador.filter((r) => r.cel);
  for (const r of reais) pontosTelhado(r, 'telhado de casa de bot');
  // uma casa mudou (um quadrado de telhado tirado e posto de volta): a grade é refeita
  const Lt = [...s.lotes.values()].find((L) => L.dono && L.pecas.filter((p) => p.k === 'telhado').length > 1);
  if (Lt) {
    const i = Lt.pecas.findIndex((p) => p.k === 'telhado'), p = Lt.pecas[i];
    Lt.pecas.splice(i, 1); s.refazerSolidosLotes();
    for (const r of T.doJogador.filter((q) => q.cel)) if (Math.abs(r.x - p.x) < 20 && Math.abs(r.z - p.z) < 20) pontosTelhado(r, 'quadrado de telhado tirado', 40);
    Lt.pecas.splice(i, 0, p); s.refazerSolidosLotes();
    for (const r of T.doJogador.filter((q) => q.cel)) if (Math.abs(r.x - p.x) < 20 && Math.abs(r.z - p.z) < 20) pontosTelhado(r, 'quadrado de telhado de volta', 40);
  }
  // pelo mundo, e sem número
  for (let k = 0; k < 20000; k++) { const x = (rnd() - 0.5) * 3000, z = (rnd() - 0.5) * 3000; ver(x, z, [-1, 0, 2, 6][k % 4], 'sorteado'); }
  const r0 = reais[0];
  for (const [x, z] of [[NaN, r0.z], [r0.x, NaN], [Infinity, r0.z], [r0.x, -Infinity], [-0, -0], [0, -0], [1e300, -1e300]]) for (const y of [-1, 0, r0.base, NaN, Infinity]) ver(x, z, y, 'sem número');

  // 2) telhados de mentira (pecasCasaSolidas de um terreno sem chão), longe de tudo: sem caixa conhecida (x0 sem número) e
  // com caixa grande demais (passa de 64 células): ficam em todas as células, na ordem de antes. No mesmo lugar, um com
  // caixa e base 0 antes de um sem caixa com base -0 (o teto é o primeiro: 0) e o contrário (-0); dois iguais (empate: o
  // primeiro); um sem caixa sozinho numa célula sem telhado com caixa; e um sem caixa mais alto depois de um com caixa
  const telhado = (x, z, mod = {}) => Object.assign(pecasCasaSolidas({ pecas: [{ k: 'fundacao', x, z, r: 0 }, { k: 'telhado', x, z, r: 1 }, { k: 'telhado', x: x + 2, z, r: 1 }, { k: 'telhado', x, z: z + 2, r: 0 }] }, () => 0).find((p) => p.cel), mod);
  const X = 3601, Z = 3601;
  const Rb1 = telhado(X, Z, { base: 0 }), Rr1 = telhado(X, Z, { base: -0, x0: NaN });
  const Rr2 = telhado(X + 40, Z, { base: -0, x0: NaN }), Rb2 = telhado(X + 40, Z, { base: 0 });
  const Rg = telhado(X + 80, Z); Object.assign(Rg, { x0: Rg.x0 - 300, x1: Rg.x1 + 300 });
  const Re1 = telhado(X + 120, Z), Re2 = telhado(X + 120, Z), Rr3 = telhado(X + 160, Z, { x0: NaN });
  const Rb3 = telhado(X + 280, Z), Rr4 = telhado(X + 280, Z, { x0: NaN, base: 5 });
  const dj0 = T.doJogador;
  marcados = { grande: Rg, empate: Re1, resto: Rr3, alto: Rr4 };
  T.porCasasDosJogadores([...dj0, Rb1, Rr1, Rr2, Rb2, Rg, Re1, Re2, Rr3, Rb3, Rr4]);
  const Gs = T.gradeSolidos();
  ok([Rr1, Rr2, Rg, Rr3, Rr4].every((r) => Gs.resto.includes(r)) && ![Rb1, Rb2, Re1, Re2, Rb3].some((r) => Gs.resto.includes(r)) && Gs.s.get(k8(X, Z))?.indexOf(Rb1) < Gs.s.get(k8(X, Z))?.indexOf(Rr1) && Gs.s.get(k8(X + 40, Z))?.indexOf(Rr2) < Gs.s.get(k8(X + 40, Z))?.indexOf(Rb2),
    'telhado sem caixa conhecida e com caixa grande demais: em todas as células, na ordem de antes');
  for (const r of [Rb1, Rr2, Rg, Re1, Rr3, Rb3]) pontosTelhado(r, 'telhado de mentira', 60);
  // as casas do mapa (o chão embaixo das peças dos terrenos: maiorFixa) também com telhado, com e sem caixa
  const nC = T.casas.length, Rf1 = telhado(X + 200, Z), Rf2 = telhado(X + 240, Z, { x0: NaN });
  T.casas.push(Rf1, Rf2);
  for (const r of [Rf1, Rf2]) pontosTelhado(r, 'telhado nas casas do mapa', 60);
  T.casas.length = nC; T.porCasasDosJogadores(dj0);
  for (const r of reais.slice(0, 3)) pontosTelhado(r, 'de volta às casas dos bots', 20);
  ok(L16.ruins === 0 && reais.length >= 10 && L16.telhado > 5000 && L16.sobTelhado > 5000 && L16.rochaTelhado > 5000 && L16.fixa > 500 && L16.neg > 100 && L16.pos > 100 && L16.grande > 50 && L16.empate > 50 && L16.resto > 50 && L16.alto > 50,
    `altura, teto, peça mais alta e chão do mapa com o telhado só nas células da caixa dele iguais aos de antes em ${L16.n} pontos (${reais.length} telhados de casas de bots e 11 de mentira: as bordas da caixa, um número antes e depois, as bordas das células e sorteados; ${L16.telhado} com o telhado na altura, ${L16.sobTelhado} debaixo de telhado, ${L16.rochaTelhado} em cima dele, ${L16.fixa} no chão do mapa; sem caixa conhecida e caixa grande demais em todas as células, na ordem de antes: teto 0 em ${L16.pos} e -0 em ${L16.neg}, em cima do grande em ${L16.grande}, do sem caixa em ${L16.resto} e do sem caixa mais alto depois de um com caixa em ${L16.alto}; empate em ${L16.empate}; casa mudando; sem número)`);
}

// ---------- 17: as árvores batidas no envio (visao.js Veio): a chave e o texto de cada uma só para o celular perto ----------
marcar(7);
if (parte(7)) {
  // o envio de antes: cada veio da foto com o lugar (onde) e a chave e o texto prontos a cada passo (o resto do envio é o mesmo)
  class VisaoAntes extends Visao {
    preparar(foto, eventos) {
      const ctx = super.preparar(foto, eventos);
      if (ctx.veiosL) {
        const F = foto.veios || [], n = F.length, x = new Float64Array(n), z = new Float64Array(n), tem = new Uint8Array(n), ks = [], ss = [];
        F.forEach((v, i) => { const c = this.onde(v[0]); if (c) { x[i] = c.x; z[i] = c.z; tem[i] = 1; } ks[i] = v[1] + '@' + Math.round(foto.tempo + v[2]); ss[i] = JSON.stringify(v); });
        ctx.veiosL = { F, x, z, tem, k: (i) => ks[i], s: (i) => ss[i] };
      }
      return ctx;
    }
  }
  // e a regra do envio escrita aqui também, por fora do server/visao.js (o envio de antes acima usa o paraJogador de
  // agora, então um erro nele valeria para os dois): só os de perto (até VISAO.veio m), cada um de novo só quando a chave
  // muda, a memória limpa de 30 em 30 s e quem voltou esquecido de 1 em 1 s
  const memoria = new Map(); let passosM = 0;
  const L17 = { passos: 0, fotos: 0, msgs: 0, ruins: 0, ruinsRegra: 0, comVeios: 0, enviados: 0, maxLista: 0 };
  const onde = (id) => s.coletaveis.get(id);
  const vN = new Visao(onde), vA = new VisaoAntes(onde);
  // como na Oracle: quase todas as árvores batidas nas últimas 24 h, com cargas e hora de voltar variadas; umas voltando
  // durante o teste e umas com a hora de voltar perto do meio segundo (a chave arredonda)
  const arv = [...s.coletaveis.values()].filter((no) => no.tipo === 'arvore');
  const fr = [0.004, 0.005, 0.006, 0.495, 0.5, 0.505, 0.994, 0.995, 0.996, 0.25];
  arv.forEach((no, i) => { if (i % 10 !== 9) s.veiosComuns.set(no.id, { n: i % 3, volta: Math.floor(s.tempo) + (i % 4 === 0 ? 5 + (i % 60) : 300 + (i % 86000)) + fr[i % fr.length] }); });
  // as bordas da lista: a hora de voltar igual a agora (não entra), um pouco depois, sem número e cargas -0
  const ex = arv.slice(-6);
  s.veiosComuns.set(ex[0].id, { n: 1, volta: s.tempo }); s.veiosComuns.set(ex[1].id, { n: 1, volta: s.tempo + 1e-9 });
  s.veiosComuns.set(ex[2].id, { n: 2, volta: NaN }); s.veiosComuns.set(ex[3].id, { n: -0, volta: s.tempo + 40.005 });
  s.veiosComuns.set('nao-existe-no-mapa', { n: 1, volta: s.tempo + 50 }); // sem lugar (onde dá nada): fica fora do envio
  // quem recebe: os heróis (bots, como se fossem celulares) e um id que não está no mundo
  const ids = [...s.jogadores.values()].filter((j) => !j.criando).map((j) => j.id).slice(0, 16).concat(['ninguem']);
  // metade deles perto das árvores batidas (cada um a até 60 m de uma)
  ids.slice(0, 8).forEach((id, i) => { const j = s.jogadores.get(id), a = arv[(i * 97) % arv.length]; if (j && a) { j.x = a.x + 20; j.z = a.z - 15; } });
  const warn = console.warn; console.warn = () => {};
  for (let i = 0; i < 1300; i++) {
    const ev = s.passo(0.05); L17.passos++;
    if (i % 100 === 50) { let k = 0; for (const [id, v] of s.veiosComuns) { if (k++ % 13 === 0) { if (v.n > 0) v.n--; else v.volta += 0.5; } } } // batidas e horas novas: a chave muda
    if (i % 250 === 125) { let k = 0; for (const id of [...s.veiosComuns.keys()]) if (k++ % 17 === 0) s.veiosComuns.delete(id); } // voltaram
    const f = s.foto(); L17.fotos++;
    L17.maxLista = Math.max(L17.maxLista, f.veios.length);
    const cN = vN.preparar(f, ev), cA = vA.preparar(f, ev);
    passosM++;
    if (passosM % 600 === 0) for (const mem of memoria.values()) mem.clear();
    const posM = new Map(); for (const j of f.jogadores) posM.set(j.id, j); for (const e of f.inimigos) posM.set(e.id, e);
    const lv = []; for (const v of f.veios) { const c = onde(v[0]); if (c) lv.push({ id: v[0], x: c.x, z: c.z, k: v[1] + '@' + Math.round(f.tempo + v[2]), v }); }
    const idsM = passosM % 20 === 0 ? new Set(lv.map((v) => v.id)) : null;
    for (const id of ids) {
      const a = vN.paraJogador(cN, id), b = vA.paraJogador(cA, id); L17.msgs++;
      let mem = memoria.get(id); if (!mem) memoria.set(id, (mem = new Map()));
      const eu = posM.get(id), esp = eu?.espia ? posM.get(eu.espia) : null, px = esp ? esp.x : eu ? eu.x : 0, pz = esp ? esp.z : eu ? eu.z : 0, esperado = [];
      for (const v of lv) if ((v.x - px) ** 2 + (v.z - pz) ** 2 <= VISAO.veio ** 2 && mem.get(v.id) !== v.k) { mem.set(v.id, v.k); esperado.push(JSON.stringify(v.v)); }
      if (idsM) for (const k of [...mem.keys()]) if (!idsM.has(k)) mem.delete(k);
      let veiosA = null; try { veiosA = JSON.stringify(JSON.parse(a).foto.veios); } catch { /* mensagem quebrada: conta como fora da regra */ }
      if (veiosA !== '[' + esperado.join(',') + ']') { L17.ruinsRegra++; if (L17.ruinsRegra < 4) console.error('veios fora da regra no passo', i, id); }
      if (a !== b) { L17.ruins++; if (L17.ruins < 4) console.error('mensagem diferente no passo', i, id, a.length, b.length); continue; }
      const m = /"veios":\[(.*?)\],"plantadas"/.exec(a); if (m && m[1]) { L17.comVeios++; L17.enviados += m[1].split('],[').length; }
    }
  }
  console.warn = warn;
  for (const id of ids) {
    const a = vN.veiosVistos.get(id), b = vA.veiosVistos.get(id);
    if (JSON.stringify([...(a || [])]) !== JSON.stringify([...(b || [])])) { L17.ruins++; console.error('veios vistos diferentes', id); }
    if (JSON.stringify([...(a || [])]) !== JSON.stringify([...(memoria.get(id) || [])])) { L17.ruinsRegra++; console.error('veios vistos fora da regra', id); }
  }
  ok(L17.ruins === 0 && L17.fotos === 1300 && L17.msgs === 1300 * ids.length && L17.maxLista > 2000 && L17.comVeios > 500 && L17.enviados > 5000,
    `envio com a chave e o texto de cada veio só para o de perto: as mesmas ${L17.msgs} mensagens que o envio de antes (${L17.fotos} fotos com até ${L17.maxLista} árvores batidas, ${ids.length} celulares, ${L17.comVeios} mensagens com veios, ${L17.enviados} veios enviados; com batidas novas, horas novas, voltando, a hora de voltar igual a agora, sem número, cargas -0 e a memória de 30 s e de 1 s), e a mesma memória de cada um no fim`);
  ok(L17.ruinsRegra === 0, `os veios de cada uma das ${L17.msgs} mensagens e a memória de cada um no fim iguais aos da regra escrita no teste (só os de perto, de novo só quando a chave muda, a memória limpa de 30 em 30 s e quem voltou esquecido de 1 em 1 s)`);
}

// ---------- 18: o monstro procura o jogador mais perto na cópia compacta das posições (simulacao.js posJogadores) ----------
marcar(8);
if (parte(8)) {
  const maisPertoP = Object.getPrototypeOf(s).maisPerto;
  const L18 = { passos: 0, perguntas: 0, janela: 0, ruins: 0, ruinsAntes: 0, achou: 0, velha: 0, copias: 0, empates: 0, empateA: 0, empateB: 0, especiais: 0, mexidos: 0, borda: 0, bordaAchou: 0, diretas: 0, ruinsD: 0, achouD: 0 };
  // quatro jogadores de verdade (os bots fora de time não são alvo de monstro): dois para o empate, um que o boss de mentira
  // leva para perto do próximo monstro e um na borda do máximo (14 m)
  const H = ['h18a', 'h18b', 'h18c', 'h18d'].map((id, k) => { s.adicionarJogador(id, 'Teste ' + k, undefined, { conta: 1800 + k }); const j = s.jogadores.get(id); j.entrandoAte = 0; return j; });
  // no laço dos monstros cada pergunta de monstro comum é conferida na hora contra o caminho de antes (o Map dos jogadores
  // com distAbaixo: this._janelaPos desligado) e contra a lista inteira (pertoAntes); e a cópia contra os jogadores de agora
  // (a mesma ordem e o mesmo x e z: nenhum jogador andou, entrou ou saiu desde que ela foi feita)
  let copia = null, empate = null;
  s.maisPerto = function (c, max = 22) {
    const jan = this._janelaPos, r = maisPertoP.call(this, c, max);
    if (c.tipo === 'jogador') return r;
    L18.perguntas++;
    if (!jan) return r;
    L18.janela++;
    this._janelaPos = false; const b = maisPertoP.call(this, c, max); this._janelaPos = jan;
    if (r !== b) { L18.ruins++; if (L18.ruins < 4) console.error('maisPerto diferente do caminho de antes no passo', L18.passos, c.id, r?.id, b?.id); }
    if (r !== pertoAntes(c, max)) { L18.ruinsAntes++; if (L18.ruinsAntes < 4) console.error('maisPerto diferente da lista inteira no passo', L18.passos, c.id); }
    if (r) L18.achou++;
    const P = this._posJog, J = [...this.jogadores.values()];
    if (P !== copia) { L18.copias++; copia = P; }
    if (!P || P.l.length !== J.length || J.some((o, i) => P.l[i] !== o || !Object.is(P.xz[2 * i], Number(o.x)) || !Object.is(P.xz[2 * i + 1], Number(o.z)))) L18.velha++;
    // só vale como empate se os dois ainda estão a exatamente a mesma distância (um golpe ou esbarrão entre a colocação e a
    // pergunta mexe um deles, e aí o mais perto ganha certo)
    if (empate && c === empate.m && Math.hypot(c.x - empate.a.x, c.z - empate.a.z) === Math.hypot(c.x - empate.b.x, c.z - empate.b.z)) { L18.empates++; if (r === empate.a) L18.empateA++; else if (r === empate.b) L18.empateB++; }
    return r;
  };
  // antes do laço dos monstros (passoTimes é o último antes dele): os jogadores de teste colados em monstros comuns, um
  // empate exato (a mesma distância dos dois lados: o primeiro do Map ganha) e um na borda do máximo (14 m: não vale)
  const comum = (e) => !e.morto && !e.bm && !e.hcSk && !e.treino && !e.sub && !e.cr && !e.sp?.missao && !(e.parado > s.tempo) && !(e.trava > 0);
  const passoTimesP = Object.getPrototypeOf(s).passoTimes, passoCacasP = Object.getPrototypeOf(s).passoCacas;
  let falsos = [];
  s.passoTimes = function (dt) {
    const r = passoTimesP.call(this, dt);
    const M = this.inimigos.filter(comum); if (M.length < 8) return r;
    for (const h of H) { h.vida = h.vidaMax; h.entrandoAte = 0; }
    const m = M[(L18.passos * 7) % M.length], [a, b] = L18.passos % 2 ? [H[1], H[0]] : [H[0], H[1]];
    m.x = Math.round(m.x) + 0.5; m.z = Math.round(m.z) + 0.5; // somas exatas: os dois a exatamente a mesma distância
    a.x = m.x + 3.25; a.z = m.z + 1.5; b.x = m.x - 3.25; b.z = m.z - 1.5; a.y = b.y = m.y;
    const ordem = [...this.jogadores.values()];
    empate = { m, a: ordem.indexOf(a) < ordem.indexOf(b) ? a : b, b: ordem.indexOf(a) < ordem.indexOf(b) ? b : a };
    const m2 = M[(L18.passos * 11 + 3) % M.length]; m2.x = Math.round(m2.x) + 0.5; H[3].x = m2.x + 14; H[3].z = m2.z; H[3].y = m2.y; // a 14 m exatos
    const m3 = M[(L18.passos * 13 + 5) % M.length]; H[2].x = m3.x + (rnd() - 0.5) * 20; H[2].z = m3.z + (rnd() - 0.5) * 20; H[2].y = m3.y;
    // de 3 em 3 passos, dois monstros viram boss de mundo e chefe da história de mentira: no passo deles o jogador c vai
    // para perto do próximo monstro comum da lista e o Map muda de ordem (como um empurrão ou puxão de verdade)
    if (L18.passos % 3 === 0) {
      const i1 = this.inimigos.indexOf(M[(L18.passos * 17 + 1) % M.length]), i2 = this.inimigos.indexOf(M[(L18.passos * 19 + 2) % M.length]);
      for (const [i, q] of [[i1, 'bm'], [i2, 'hcSk']]) {
        const e = this.inimigos[i]; if (!e || e.bm || e.hcSk) continue;
        falsos.push({ e, q, antes: { arena: e.arena, skillCd: e.skillCd, faseI: e.faseI, furia: e.furia } });
        if (q === 'bm') { e.bm = 'teste18'; e.arena = { x: e.x, z: e.z, r: 10 }; } else e.hcSk = true;
        e.skillCd = 99; e.faseI = 0;
      }
    }
    return r;
  };
  const mexer = (S, b) => { // o "golpe" de todo boss e chefe (os de mentira e os de verdade): o jogador c vai para 1 m do próximo
    // monstro comum e o Map muda de ordem
    L18.especiais++;
    const i = S.inimigos.indexOf(b), prox = S.inimigos.slice(i + 1).find(comum);
    if (prox) { H[2].x = prox.x + 1; H[2].z = prox.z; H[2].y = prox.y; L18.mexidos++; }
    const o = S.jogadores.get(H[0].id); S.jogadores.delete(H[0].id); S.jogadores.set(H[0].id, o);
    return true;
  };
  s.passoBoss = function (b) { return mexer(this, b); };
  s.passoChefeSkills = function (b) { return mexer(this, b); };
  s.passoCacas = function (dt) { // logo depois do laço: os bosses de mentira voltam a ser monstros comuns
    for (const { e, q, antes } of falsos) { delete e[q]; for (const [k, v] of Object.entries(antes)) { if (v === undefined) delete e[k]; else e[k] = v; } }
    falsos = [];
    return passoCacasP.call(this, dt);
  };
  const warn = console.warn; console.warn = () => {};
  for (let i = 0; i < 600; i++) { s.passo(0.05); L18.passos++; }
  console.warn = warn;
  delete s.passoTimes; delete s.passoCacas; delete s.passoBoss; delete s.passoChefeSkills;
  // perguntas feitas direto com a janela ligada, nas bordas: x e z sem número, infinitos, -0, longe demais para o quadrado
  // (1e200), empates e máximos 0, -1, sem número e infinito (cada uma com a cópia nova, como no começo do laço)
  const J0 = [...s.jogadores.values()], antes = J0.map((j) => ({ x: j.x, z: j.z, y: j.y }));
  const M0 = s.inimigos.filter(comum).slice(0, 40), antesM = M0.map((e) => ({ x: e.x, z: e.z }));
  const xs = [NaN, Infinity, -Infinity, -0, 0, 1e200, -1e200, 1e-300, 5e-324];
  for (let k = 0; k < 400; k++) {
    J0.forEach((j, q) => { const m = M0[(k + q) % M0.length]; j.x = m.x + (q % 5 === 0 ? xs[(k + q) % xs.length] : (rnd() - 0.5) * 30); j.z = m.z + (q % 7 === 0 ? xs[(k * 3 + q) % xs.length] : (rnd() - 0.5) * 30); });
    if (k % 4 === 0) { const m = M0[k % M0.length]; m.x = Math.round(m.x) + 0.5; m.z = Math.round(m.z) + 0.5; H[0].x = m.x + 2; H[0].z = m.z; H[1].x = m.x - 2; H[1].z = m.z; H[2].x = m.x; H[2].z = m.z + 2; } // empate de três
    if (k % 9 === 0) { const m = M0[(k + 1) % M0.length]; m.x = xs[k % xs.length]; }
    for (const m of M0) for (const max of [0, -1, NaN, 3, 14, 22, 45, 5000, Infinity]) {
      s._posJog = null; s._janelaPos = true; const r = maisPertoP.call(s, m, max); s._janelaPos = false;
      const b = maisPertoP.call(s, m, max); L18.diretas++;
      if (r !== b || r !== pertoAntes(m, max)) { L18.ruinsD++; if (L18.ruinsD < 4) console.error('maisPerto direto diferente', k, m.id, max, r?.id, b?.id); }
      if (r) L18.achouD++;
    }
    M0.forEach((e, q) => { e.x = antesM[q].x; e.z = antesM[q].z; });
  }
  // a borda do máximo: Math.hypot abaixo de md com dx² + dz² acima de md² (a folga de 1e-9 do distAbaixo existe por eles),
  // com o monstro em (0, 0) para o dx e o dz saírem exatos
  const f64 = new Float64Array(1), i64 = new BigInt64Array(f64.buffer), ulp = (x, n) => { f64[0] = x; i64[0] += BigInt(n); return f64[0]; };
  const mb = M0[0], mbx = mb.x, mbz = mb.z; mb.x = 0; mb.z = 0;
  for (const md of [3, 14, 20, 22, 45]) for (let k = 0; k < 2000; k++) {
    const t = 0.05 + k * 1.4 / 2000, dx = md * Math.cos(t), dz0 = md * Math.sin(t);
    for (let u = -3; u <= 3; u++) {
      const dz = ulp(dz0, u); if (!(Math.hypot(dx, dz) < md && dx * dx + dz * dz > md * md)) continue;
      L18.borda++;
      for (const h of H) { h.x = 9e6; h.z = 9e6; }
      H[3].x = dx; H[3].z = dz;
      s._posJog = null; s._janelaPos = true; const r = maisPertoP.call(s, mb, md); s._janelaPos = false;
      const b = maisPertoP.call(s, mb, md);
      if (r !== b || r !== pertoAntes(mb, md)) { L18.ruinsD++; if (L18.ruinsD < 4) console.error('maisPerto na borda diferente', md, dx, dz, r?.id, b?.id); }
      if (r === H[3]) L18.bordaAchou++;
    }
  }
  mb.x = mbx; mb.z = mbz;
  s._posJog = null;
  J0.forEach((j, q) => { j.x = antes[q].x; j.z = antes[q].z; j.y = antes[q].y; });
  delete s.maisPerto;
  ok(L18.ruins === 0 && L18.ruinsAntes === 0 && L18.velha === 0 && L18.passos === 600 && L18.janela > 100000 && L18.achou > 1000 && L18.copias > 600 && L18.especiais > 200 && L18.mexidos > 200,
    `monstro procurando o jogador mais perto na cópia das posições igual ao caminho de antes e à lista inteira em ${L18.janela} perguntas no laço dos monstros (${L18.achou} com alvo; ${L18.copias} cópias, sempre iguais aos jogadores de agora; ${L18.especiais} passos de boss ou chefe empurrando um jogador e mudando a ordem do Map no meio do laço)`);
  ok(L18.empates > 300 && L18.empateB === 0 && L18.empateA > 100, `empate exato: vale o primeiro do Map (${L18.empateA} de ${L18.empates} perguntas com o empate deram o primeiro; ${L18.empateB} o segundo)`);
  ok(L18.ruinsD === 0 && L18.diretas > 100000 && L18.achouD > 10000 && L18.borda > 60 && L18.bordaAchou === L18.borda,
    `perguntas diretas com a cópia iguais às de antes em ${L18.diretas} casos (${L18.achouD} com alvo; x e z sem número, infinitos, -0, 1e200, empates e máximos 0, -1, sem número e infinito) e em ${L18.borda} pontos da borda do máximo (Math.hypot abaixo, dx² + dz² acima: todos achados)`);
}
// ---------- 19: os bots e os heróis procuram monstro na cópia compacta das posições dos monstros (simulacao.js posInimigos) ----------
marcar(9);
if (parte(9)) {
  const Pr = Object.getPrototypeOf(s), inimigoPertoP = Pr.inimigoPerto, maisPertoP = Pr.maisPerto, colidirCorposP = Pr.colidirCorpos;
  const passoJantaresP = Pr.passoJantares, passoTrocasP = Pr.passoTrocas, passoJogadorP = Pr.passoJogador;
  const L19 = { passos: 0, perto: 0, pertoJ: 0, ruinsP: 0, achouP: 0, mais: 0, maisJ: 0, ruinsM: 0, achouM: 0, esbarra: 0, ruinsE: 0, mexeuE: 0, fora: 0,
    copias: 0, velha: 0, movidos: 0, aberta: 0, tirados: 0, nascidos: 0, trocadas: 0, mortos: 0, depoisMexer: 0, erro: 0,
    diretas: 0, ruinsD: 0, achouD: 0, empates: 0, empateA: 0, empateB: 0, esbarraD: 0, mexeuD: 0, borda: 0, bordaAchou: 0 };
  // quatro heróis de teste andando no meio dos monstros (o esbarrão), e os bots indo caçar (a busca do bot que caça ou protege)
  const H = ['h19a', 'h19b', 'h19c', 'h19d'].map((id, k) => { s.adicionarJogador(id, 'Teste ' + k, undefined, { conta: 1900 + k }); const j = s.jogadores.get(id); j.entrandoAte = 0; return j; });
  SEM_NEVOA.add(H[1].prog); // o herói que mata bate em monstro de qualquer região (a névoa não protege)
  const comum = (e) => !e.morto && !e.criando && !e.bm && !e.hcSk && !e.hc && !e.treino && !e.sub && !e.cr && !e.sp?.missao;
  let copia = null;
  const conferirCopia = (S) => { // a cópia igual à lista de agora: os mesmos monstros, na mesma ordem, com o mesmo x e z
    const Q = S._posInim, L = S.inimigos;
    if (Q !== copia) { L19.copias++; copia = Q; }
    if (!Q || Q.l.length !== L.length || L.some((o, i) => Q.l[i] !== o || !Object.is(Q.xz[2 * i], Number(o.x)) || !Object.is(Q.xz[2 * i + 1], Number(o.z)))) L19.velha++;
  };
  // cada busca de jogador na janela (bots pensando e jogadores andando) conferida na hora contra o caminho de antes (a lista
  // dos monstros, this._janelaInim desligado) e contra a lista inteira de antes (inimigosDeAntes); fora da janela, só contada
  s.inimigoPerto = function (c, P, max = Infinity, f = null) {
    const jan = this._janelaInim, r = inimigoPertoP.call(this, c, P, max, f);
    if (c.tipo !== 'jogador') return r;
    L19.perto++;
    if (!jan) { L19.fora++; return r; }
    L19.pertoJ++;
    this._janelaInim = false; const b = inimigoPertoP.call(this, c, P, max, f); this._janelaInim = jan;
    const o = pertoDe(inimigosDeAntes(this, c), P, max, f);
    if (r !== b || r !== o) { L19.ruinsP++; if (L19.ruinsP < 4) console.error('inimigoPerto diferente do de antes no passo', L19.passos, c.id, r?.id, b?.id, o?.id); }
    if (r) L19.achouP++;
    conferirCopia(this);
    return r;
  };
  s.maisPerto = function (c, max = 22) {
    const jan = this._janelaInim, r = maisPertoP.call(this, c, max);
    if (c.tipo !== 'jogador') return r;
    L19.mais++;
    if (!jan) { L19.fora++; return r; }
    L19.maisJ++;
    this._janelaInim = false; const b = maisPertoP.call(this, c, max); this._janelaInim = jan;
    if (r !== b || r !== pertoAntes(c, max)) { L19.ruinsM++; if (L19.ruinsM < 4) console.error('maisPerto de jogador diferente do de antes no passo', L19.passos, c.id, r?.id, b?.id); }
    if (r) L19.achouM++;
    conferirCopia(this);
    return r;
  };
  s.colidirCorpos = function (c) {
    const jan = this._janelaInim;
    if (c.tipo !== 'jogador' || !jan) { if (c.tipo === 'jogador') L19.fora++; return colidirCorposP.call(this, c); }
    L19.esbarra++;
    const x0 = c.x, z0 = c.z;
    colidirCorposP.call(this, c); const xa = c.x, za = c.z;
    c.x = x0; c.z = z0; this._janelaInim = false; colidirCorposP.call(this, c); this._janelaInim = jan; const xb = c.x, zb = c.z;
    c.x = x0; c.z = z0; colidirCorposAntes(this, c); const xc = c.x, zc = c.z;
    c.x = xa; c.z = za;
    if (!Object.is(xa, xb) || !Object.is(za, zb) || !Object.is(xa, xc) || !Object.is(za, zc)) { L19.ruinsE++; if (L19.ruinsE < 4) console.error('colidirCorpos diferente do de antes no passo', L19.passos, c.id, xa, xb, xc, za, zb, zc); }
    if (xa !== x0 || za !== z0) L19.mexeuE++;
    conferirCopia(this);
  };
  // o que o teste faz na janela, no passo do herói h19b (no meio da ordem do Map: os heróis depois dele ainda andam e esbarram
  // com a cópia; ela já existe, feita pelas buscas de antes): tira um monstro da lista (como a corrida da
  // dungeon que acaba), tira um e faz nascer outro (o mesmo tamanho: só a criarInimigo avisa), troca a lista por outra com
  // dois monstros trocados de lugar e mata um monstro perto dos heróis (a morte de verdade). Depois da janela, o que foi
  // tirado ou trocado volta (o chefe da história que fugia, saindo da lista na hora, saiu do jogo em 2026-12-22)
  let desfazer = null;
  const mexerNaJanela = (S) => {
    const tipo = L19.passos % 6, M = S.inimigos.filter(comum);
    if (M.length < 20) return;
    S.posInimigos(); // a cópia já feita antes da mudança
    if (tipo === 0 || tipo === 1) {
      const e = M[(L19.passos * 7) % M.length], i = S.inimigos.indexOf(e);
      S.inimigos.splice(i, 1); L19.tirados++;
      let novo = null;
      if (tipo === 1) { novo = S.criarInimigo({ ...e.sp, v: e.v }); novo.x = H[2].x + 0.6; novo.z = H[2].z + 0.3; novo.y = H[2].y; L19.nascidos++; } // nasce colado no próximo herói
      desfazer = () => { if (novo) { const k = S.inimigos.indexOf(novo); if (k >= 0) S.inimigos.splice(k, 1); } S.inimigos.splice(Math.min(i, S.inimigos.length), 0, e); };
    } else if (tipo === 2) {
      const L = S.inimigos, L2 = L.slice(), a = L2.indexOf(M[(L19.passos * 3) % M.length]), b = L2.indexOf(M[(L19.passos * 5 + 1) % M.length]);
      [L2[a], L2[b]] = [L2[b], L2[a]]; S.inimigos = L2; L19.trocadas++;
      desfazer = () => { S.inimigos = L; };
    } else if (tipo === 3) {
      const e = M.reduce((m, o) => (Math.hypot(o.x - H[2].x, o.z - H[2].z) < Math.hypot(m.x - H[2].x, m.z - H[2].z) ? o : m));
      S.ferir(e, 1e9, H[1]); if (e.morto) L19.mortos++;
    }
    L19.depoisMexer++;
  };
  // antes da janela: os heróis vivos, de frente para um monstro comum e andando até ele (de 50 em 50 passos, levados para o
  // meio de um bando); os bots à toa vão caçar e quem está indo aparece de 8 a 11 m de um monstro do campo (como a parte 11)
  let foto = null;
  const janelas19 = s.amigosIa.filter((x) => x.amiga && x !== s), A19 = NPC_VIDA.aventura;
  s.passoJantares = function (dt) {
    const r = passoJantaresP.call(this, dt);
    const M = this.inimigos.filter(comum);
    H.forEach((h, k) => {
      h.vida = h.vidaMax; h.entrandoAte = 0;
      if (h.morto || !M.length) return;
      if (L19.passos % 50 === k) { const m = M[(L19.passos * 13 + k * 101) % M.length]; h.x = m.x + (k % 2 ? 2.5 : -2.5); h.z = m.z + (k > 1 ? 1.5 : -1.5); h.y = m.y; }
      const m = M.reduce((a, o) => (Math.hypot(o.x - h.x, o.z - h.z) < Math.hypot(a.x - h.x, a.z - h.z) ? o : a)), d = Math.hypot(m.x - h.x, m.z - h.z) || 1;
      h.entrada = { mx: (m.x - h.x) / d, mz: (m.z - h.z) / d, correr: k % 2 === 0 };
    });
    if (L19.passos % 100 === 0) for (const S of janelas19) {
      const j = S.amiga, ia = j?.ia; if (!j || j.morto || !ia || ia.av?.fase === 'ir' || ia.av?.fase === 'cacar') continue;
      const c = S.campoAmiga(j); if (c) { ia.av = { fase: 'ir', c, coleta: null, ate: this.tempo + 400, dur: 400 }; ia.viagem = null; }
    }
    if (L19.passos % 25 === 0) for (const S of janelas19) {
      const j = S.amiga, av = j?.ia?.av; if (!j || j.morto || av?.fase !== 'ir' || av.coleta || !av.c) continue;
      const e = M.find((o) => (o.nivel || 1) <= (j.prog.nivel | 0) + A19.mobAcima - (j.licoes?.acima || 0) && Math.hypot(o.x - av.c.x, o.z - av.c.z) < (av.c.r || 12) + A19.raio - 3);
      if (!e) continue;
      const ang = rnd() * 6.3, d = 8 + rnd() * 3; j.x = e.x + Math.cos(ang) * d; j.z = e.z + Math.sin(ang) * d;
    }
    foto = this.inimigos.map((e) => [e, e.x, e.z]); // a janela começa agora: nenhum monstro pode andar até ela fechar
    return r;
  };
  s.passoJogador = function (j, dt) {
    if (j === H[1] && this._janelaInim) mexerNaJanela(this);
    return passoJogadorP.call(this, j, dt);
  };
  s.passoTrocas = function () { // a janela acabou de fechar: nenhum monstro andou, a cópia foi jogada fora e o que o teste mexeu volta
    if (foto) for (const [e, x, z] of foto) if (!Object.is(e.x, x) || !Object.is(e.z, z)) L19.movidos++;
    foto = null;
    if (this._janelaInim || this._posInim) L19.aberta++;
    if (desfazer) { desfazer(); desfazer = null; }
    return passoTrocasP.call(this);
  };
  const warn = console.warn; console.warn = () => {};
  for (let i = 0; i < 600; i++) { s.passo(0.05); L19.passos++; }
  // a janela fecha mesmo com erro no meio (try/finally): um passoJogador que quebra uma vez
  s.passoJogador = function (j, dt) { if (j === H[2] && this._janelaInim) { this.posInimigos(); throw new Error('teste 19'); } return passoJogadorP.call(this, j, dt); };
  try { s.passo(0.05); } catch (e) { if (e.message === 'teste 19') L19.erro++; }
  if (s._janelaInim || s._posInim) L19.aberta++;
  console.warn = warn;
  delete s.passoJantares; delete s.passoJogador; delete s.passoTrocas;
  // perguntas diretas com a janela ligada (o mundo parado): heróis e bots em volta dos monstros e em pontos com x e z sem
  // número, infinitos, -0 e 1e200; máximos 0, -1, sem número e infinito; filtros; empate de dois monstros; monstro sem número;
  // e o esbarrão com bandos de três monstros colados (a ordem dos empurrões conta), na mesma altura e não
  const J0 = [...s.jogadores.values()].filter((j) => !j.morto), M0 = s.inimigos.filter(comum).slice(0, 80);
  const antesJ = J0.map((j) => ({ x: j.x, y: j.y, z: j.z })), antesM = s.inimigos.map((e) => [e, e.x, e.y, e.z]);
  const xs = [NaN, Infinity, -Infinity, -0, 0, 1e200, -1e200, 1e-300, 5e-324];
  const fs = [null, (e) => !e.morto && !e.treino, (e) => (e.nivel || 1) % 3 !== 0, (e) => e.x > -1e9];
  const naJanela = (fn) => { s._janelaInim = true; try { return fn(); } finally { s._janelaInim = false; } };
  const voltarM = () => { for (const [e, x, y, z] of antesM) { e.x = x; e.y = y; e.z = z; } };
  for (let k = 0; k < 200; k++) {
    const c = J0[k % J0.length], m = M0[k % M0.length], o2 = J0[(k + 1) % J0.length];
    c.x = m.x + (k % 5 === 0 ? xs[k % xs.length] : (rnd() - 0.5) * 30); c.z = m.z + (k % 7 === 0 ? xs[(k * 3) % xs.length] : (rnd() - 0.5) * 30); c.y = m.y;
    let ea = null, eb = null;
    if (k % 3 === 0) { // empate exato: dois monstros à mesma distância de c (somas exatas), longe do resto; vale o primeiro da lista
      c.x = 9e5 + k * 100 + 0.5; c.z = 9e5 + 0.5;
      ea = M0[(k + 1) % M0.length]; eb = M0[(k + 2) % M0.length];
      ea.x = c.x + 3.25; ea.z = c.z + 1.5; eb.x = c.x - 3.25; eb.z = c.z - 1.5; ea.y = eb.y = c.y;
    }
    if (k % 9 === 0) M0[(k + 3) % M0.length].x = xs[k % xs.length]; // monstro sem número, infinito, -0...
    s._posInim = null; // o teste mexeu nos monstros: a cópia é feita de novo (no jogo, ninguém mexe nessa hora)
    const l = inimigosDeAntes(s, c), Ps = [c, o2, { x: c.x + 5, z: c.z - 3 }, { x: xs[k % xs.length], z: c.z }];
    for (const f of fs) for (const max of [0, -1, NaN, 3, 9, 14, 22, 45, 5000, Infinity]) for (const P of Ps) {
      const r = naJanela(() => inimigoPertoP.call(s, c, P, max, f)), b = inimigoPertoP.call(s, c, P, max, f), o = pertoDe(l, P, max, f);
      L19.diretas++; if (r !== b || r !== o) { L19.ruinsD++; if (L19.ruinsD < 4) console.error('inimigoPerto direto diferente', k, c.id, max, r?.id, b?.id, o?.id); }
      if (r) L19.achouD++;
      if (ea && P === c && !f && max === 22 && (r === ea || r === eb)) { L19.empates++; const pa = s.inimigos.indexOf(ea) < s.inimigos.indexOf(eb) ? ea : eb; if (r === pa) L19.empateA++; else L19.empateB++; }
    }
    for (const max of [0, -1, NaN, 3, 14, 22, 45, 5000, Infinity]) {
      const r = naJanela(() => maisPertoP.call(s, c, max)), b = maisPertoP.call(s, c, max), o = pertoAntes(c, max);
      L19.diretas++; if (r !== b || r !== o) { L19.ruinsD++; if (L19.ruinsD < 4) console.error('maisPerto direto diferente', k, c.id, max, r?.id, b?.id); }
      if (r) L19.achouD++;
    }
    // o esbarrão: c no meio de um bando de três monstros colados (a menos de 1 m dele), às vezes um degrau acima
    const B = [M0[(k + 4) % M0.length], M0[(k + 5) % M0.length], M0[(k + 6) % M0.length]], cx = Number.isFinite(c.x) ? c.x : m.x, cz = Number.isFinite(c.z) ? c.z : m.z;
    B.forEach((e, q) => { e.x = cx + (rnd() - 0.5) * 1.6; e.z = cz + (rnd() - 0.5) * 1.6; e.y = c.y + (q === 2 && k % 2 ? 1.2 : (rnd() - 0.5) * 0.4); });
    s._posInim = null;
    for (const [dx, dz] of [[0, 0], [0.3, -0.2], [(rnd() - 0.5) * 3, (rnd() - 0.5) * 3], [xs[k % xs.length], 0]]) {
      const x0 = cx + dx, z0 = cz + dz;
      c.x = x0; c.z = z0; naJanela(() => colidirCorposP.call(s, c)); const xa = c.x, za = c.z;
      c.x = x0; c.z = z0; colidirCorposP.call(s, c); const xb = c.x, zb = c.z;
      c.x = x0; c.z = z0; colidirCorposAntes(s, c); const xc = c.x, zc = c.z;
      L19.esbarraD++; if (!Object.is(xa, xb) || !Object.is(za, zb) || !Object.is(xa, xc) || !Object.is(za, zc)) { L19.ruinsD++; if (L19.ruinsD < 4) console.error('colidirCorpos direto diferente', k, c.id, xa, xb, xc, za, zb, zc); }
      if (xa !== x0 || za !== z0) L19.mexeuD++;
    }
    voltarM(); c.x = antesJ[k % J0.length].x; c.y = antesJ[k % J0.length].y; c.z = antesJ[k % J0.length].z;
  }
  // a borda do máximo: Math.hypot abaixo de md com dx² + dz² acima de md² (a folga de 1e-9 do distAbaixo existe por eles),
  // com o monstro em (0, 0) e todos os outros longe, para o dx e o dz saírem exatos
  const f64 = new Float64Array(1), i64 = new BigInt64Array(f64.buffer), ulp = (x, n) => { f64[0] = x; i64[0] += BigInt(n); return f64[0]; };
  const mb = M0[0], hb = H[3];
  for (const e of s.inimigos) { e.x = 9e6; e.z = 9e6; }
  mb.x = 0; mb.z = 0; mb.y = 0; hb.y = 0;
  s._posInim = null;
  for (const md of [3, 14, 20, 22, 45]) for (let k = 0; k < 2000; k++) {
    const t = 0.05 + k * 1.4 / 2000, dx = md * Math.cos(t), dz0 = md * Math.sin(t);
    for (let u = -3; u <= 3; u++) {
      const dz = ulp(dz0, u); if (!(Math.hypot(dx, dz) < md && dx * dx + dz * dz > md * md)) continue;
      L19.borda++;
      hb.x = dx; hb.z = dz;
      const r1 = naJanela(() => inimigoPertoP.call(s, hb, hb, md)), b1 = inimigoPertoP.call(s, hb, hb, md);
      const r2 = naJanela(() => maisPertoP.call(s, hb, md)), b2 = maisPertoP.call(s, hb, md);
      if (r1 !== b1 || r2 !== b2 || r1 !== pertoDe(inimigosDeAntes(s, hb), hb, md, null) || r2 !== pertoAntes(hb, md)) { L19.ruinsD++; if (L19.ruinsD < 4) console.error('na borda diferente', md, dx, dz, r1?.id, b1?.id, r2?.id, b2?.id); }
      if (r1 === mb && r2 === mb) L19.bordaAchou++;
    }
  }
  voltarM(); s._posInim = null;
  J0.forEach((j, q) => { j.x = antesJ[q].x; j.y = antesJ[q].y; j.z = antesJ[q].z; });
  delete s.inimigoPerto; delete s.maisPerto; delete s.colidirCorpos;
  ok(L19.ruinsP === 0 && L19.ruinsM === 0 && L19.ruinsE === 0 && L19.velha === 0 && L19.passos === 600 && L19.pertoJ > 1000 && L19.achouP > 300 && L19.esbarra > 1500 && L19.mexeuE > 300 && L19.copias > 600,
    `bots e heróis procurando monstro na cópia das posições iguais ao caminho de antes e à lista inteira na janela: ${L19.pertoJ} buscas do bot (${L19.achouP} com alvo), ${L19.maisJ} do mais perto (${L19.achouM} com alvo) e ${L19.esbarra} esbarrões (${L19.mexeuE} empurrados); ${L19.copias} cópias, sempre iguais à lista de agora`);
  ok(L19.movidos === 0 && L19.aberta === 0 && L19.erro === 1,
    `na janela nenhum monstro andou (${L19.passos} passos, com os bots caçando e os heróis no meio dos bandos), e ela fecha e joga a cópia fora no fim, mesmo com erro no meio; fora dela (${L19.fora} buscas e esbarrões) vale o caminho de antes`);
  ok(L19.tirados > 150 && L19.nascidos > 80 && L19.trocadas > 80 && L19.mortos > 50 && L19.depoisMexer > 400,
    `monstro saindo da lista na janela (${L19.tirados}, como a corrida da dungeon que acaba), nascendo no lugar de outro (${L19.nascidos}, o mesmo tamanho), a lista trocada (${L19.trocadas}) e monstros mortos (${L19.mortos}): a cópia refeita e as buscas iguais às de antes`);
  ok(L19.ruinsD === 0 && L19.diretas > 30000 && L19.achouD > 3000 && L19.esbarraD === 800 && L19.mexeuD > 300 && L19.empates > 30 && L19.empateB === 0 && L19.borda > 60 && L19.bordaAchou === L19.borda,
    `perguntas diretas com a cópia iguais às de antes em ${L19.diretas} buscas (${L19.achouD} com alvo; x e z sem número, infinitos, -0, 1e200, máximos 0, -1, sem número e infinito, filtros), ${L19.esbarraD} esbarrões em bandos (${L19.mexeuD} empurrados), ${L19.empates} empates (vale o primeiro da lista) e ${L19.borda} pontos da borda do máximo (todos achados)`);
}

// ---------- 20: a foto do mundo sem objetos de passagem (simulacao.js foto) contra a foto de antes ----------
marcar(10);
if (parte(10)) {
  const r2a = (n) => Math.round(n * 100) / 100, TAUa = Math.PI * 2;
  const fotoAntes = (S) => { // a foto de antes (shared/simulacao.js foto até 07/12, o S é a Simulacao)
    const roupa = (eq) => ['cabeca', 'corpo', 'pernas', 'pes', 'capa'].map((l) => (eq?.[l] ? eq[l].k + eq[l].r : '')).filter(Boolean).join(',');
    const corpo = (c) => ({ id: c.id, x: r2a(c.x), y: r2a(c.y), z: r2a(c.z), ry: r2a(((c.ry % TAUa) + TAUa) % TAUa), vida: c.vida, vidaMax: c.vidaMax,
      morto: c.morto, anim: c.anim, acao: c.acao, acaoSeq: c.acaoSeq, nome: c.nome });
    S._bfMs = Date.now(); // bfJogador: o relógio da comida, uma vez por foto
    return {
      tempo: r2a(S.tempo),
      jogadores: [...S.jogadores.values()].map((j) => ({ ...corpo(j), vida: Math.round(j.vida), criando: !!j.criando, mana: Math.round(j.mana), manaMax: j.manaMax, nivel: j.prog.nivel, sta: Math.round(j.sta), staMax: j.staMax, coleta: j.coleta?.no || null,
        roupa: roupa(j.prog.equip), // o que aparece no corpo para os outros: "peitoral3,capa1"
        ...(j.roupaFixa ? { roupa: roupa(j.roupaFixa) } : {}), // a Cecília: aparência fixa do look B (as peças de verdade são outras)
        semCapacete: !!j.prog.semCapacete,
        semLore: !!j.prog.semLore, // roupa de Lore escondida (godot lore.gd)
        semCapa: !!j.prog.semCapa, // capa escondida pelo dono (André 2026-12-18)
        ...(j.espia && S.jogadores.get(j.espia) ? { espia: j.espia } : {}), // "Ver" o recruta (shared/cla.js): a visão do servidor fica em volta dele
        tit: j.prog.tit?.uso || null, // título em uso (aparece em cima da cabeça para todos)
        cn: S.nomeClaFoto(j), // nome do clã em cima da cabeça (André 2026-11-26)
        pt: j.prog.gu?.m === S.guerraMes?.m ? patenteDe(pontosGuerra(j.prog.gu)).i : 0, // Patente de Guerra do mês (escudo em cima da cabeça; 0 = Recruta)
        ...(j.prog.guilda?.r >= 7 && S.vantagensDe(j).marca ? { gss: 1 } : {}), // vantagem SS da Guilda: "SS" no nome para todos
        pack: j.prog.pack?.k || null, veiculo: j.veiculo || null, ...((bd) => (bd ? { bd } : {}))(j.bordo ? S.fotoBordo(j) : null), // bd: o lugar no navio (fotoBordo) // pack nas costas e veículo (os outros veem) // capacete escondido pelo dono: os outros também não veem
        escudo: j.escudo && j.escudo.ate > S.tempo ? j.escudo.n : 0, build: j.build, visual: j.visual, aparencia: j.aparencia || null, modo: j.modo, missoes: j.missoes, montado: j.montado || null, caverna: !!j.caverna, ...(j.corrida ? { cr: j.corrida } : {}),
        cds: Object.fromEntries(Object.entries(j.cds).map(([k, v]) => [k, r2a(Math.max(0, v - S.tempo))])), bf: S.bfJogador(j), ...(j.bot ? { bot: 1 } : {}),
        ...(S.racaDe(j) !== RACA_PADRAO ? { raca: S.racaDe(j) } : {}), guerra: j.guerra ? 1 : 0, prot: S.protegido(j) ? 1 : 0, ...(j.radarGuerraAte > S.tempo && !j.bot ? { rg: Math.ceil(j.radarGuerraAte - S.tempo) } : {}) })), // guerra/prot sempre (0 ou 1): a foto por área de interesse só manda o que mudou, e o app mira na outra raça por eles (André 2026-11-22) // Chama x Geada: a raça (só quem não é da Chama) e se está na zona de guerra // bot: a Cecília (só o dono conversa)
      inimigos: S.inimigos.map((e) => ({ ...corpo(e), tipo: e.tipo, v: e.v, nivel: e.nivel, ...(e.hc ? { hc: e.hc, esc: e.esc, cor: e.cor } : {}), ...(e.cr ? { cr: e.cr, ...(e.bm ? { esc: e.esc, bm: e.bm } : {}) } : {}), ef: e.parado > S.tempo ? e.ef : e.lento?.ate > S.tempo ? 'lento' : null, bf: S.bfInimigo(e) })),
      // veios das zonas de mineração e árvores já batidos: [id, cargas que sobram, s para voltar] (quem entra depois também vê)
      veios: [...S.veiosComuns].filter(([, v]) => v.volta > S.tempo).map(([id, v]) => [id, v.n, r2a(v.volta - S.tempo)]),
      // árvores plantadas (shared/plantio.js): server/visao.js manda só as de perto, uma vez, com o tempo para ficar adulta
      plantadas: S.fotoPlantadas(), agoraMs: S.agoraMs(),
      // spots de pesca que estão na água agora: [id, tipo (comum/raro/epico), x, z]
      spots: S.spots.filter((v) => v.ativo).map((v) => [v.id, v.tipo, r2a(v.x), r2a(v.z)]),
      // FASE 1: packs no chão [g, tipo, x, z] e veículos ['c'|'n'|'b', dono, x, z, ry, nv, packs, quebrado, dirigindo]
      carga: S.fotoCarga(),
    };
  };
  // valor a valor, com a ordem das chaves, o undefined (a chave existe), o -0 e o NaN (o JSON perde esses)
  const ser = (v) => {
    if (v === undefined) return 'u';
    if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
    if (v === null || typeof v !== 'object') return typeof v + ':' + JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(ser).join(',') + ']';
    return '{' + Object.keys(v).map((k) => JSON.stringify(k) + ':' + ser(v[k])).join(',') + '}';
  };
  // ser(a) === ser(b), sem escrever os dois textos (26/12: eram 1/5 da parte 2); iguais assim, o JSON também sai igual
  const mesmo = (a, b) => {
    if (typeof a !== 'object' || a === null) return typeof a === 'function' ? typeof b === 'function' : Object.is(a, b);
    if (typeof b !== 'object' || b === null || Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!mesmo(a[i], b[i])) return false; return true; }
    const ka = Object.keys(a), kb = Object.keys(b); if (ka.length !== kb.length) return false;
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i] || !mesmo(a[ka[i]], b[kb[i]])) return false;
    return true;
  };
  ok(['n', 1, null].every((x) => mesmo({ x, y: [x] }, { x, y: [x] })) && mesmo(NaN, NaN) && ![[0, -0], [{ a: 1, b: 2 }, { b: 2, a: 1 }], [{ a: undefined }, {}], [[1], [1, 2]], [[1], { 0: 1 }], [null, undefined], [1, '1']].some(([x, y]) => mesmo(x, y)),
    'a comparação das fotos vê ordem das chaves, undefined, -0 e tamanho');
  const L20 = { fotos: 0, corposJ: 0, corposI: 0, ruins: 0, textos: 0, ruinsTexto: 0, passos: 0, mexidas: 0, r: {} };
  const conta = (k) => { L20.r[k] = (L20.r[k] || 0) + 1; };
  const onde = (id) => s.coletaveis.get(id), va = new Visao(onde), vb = new Visao(onde);
  const V = ['h20a', 'h20b'].map((id, k) => { s.adicionarJogador(id, 'Foto ' + k, undefined, { conta: 2000 + k }); const j = s.jogadores.get(id); j.entrandoAte = 0; return j; });
  // a foto de antes e a de agora, uma depois da outra (a ordem troca a cada foto: bfJogador e nomeClaFoto guardam coisa no corpo),
  // e o envio de cada uma para os dois celulares de teste (dois Visao, cada um com a sua foto)
  const conferir = (ev) => {
    let a, b;
    // a carga da foto leva os nomes dos donos dos veículos de 40 em 40 fotos (shared/transporte.js fotoCarga, _cargaN): a
    // segunda foto do mesmo passo conta do mesmo ponto que a primeira (no servidor sai uma foto por passo)
    const n0 = s._cargaN;
    if (L20.fotos++ % 2 === 0) { a = fotoAntes(s); s._cargaN = n0; b = s.foto(); } else { b = s.foto(); s._cargaN = n0; a = fotoAntes(s); }
    if (!mesmo(a, b)) {
      L20.ruins++;
      if (L20.ruins < 4) {
        const q = ['jogadores', 'inimigos'].flatMap((k) => a[k].map((o, i) => [k, i, ser(o), ser(b[k][i])])).find(([, , x, y]) => x !== y);
        console.error('foto diferente da de antes', L20.fotos, q ? q[0] + ' ' + q[1] + '\n antes ' + q[2].slice(0, 900) + '\n agora ' + q[3].slice(0, 900) : '(fora dos corpos)');
      }
    }
    L20.corposJ += b.jogadores.length; L20.corposI += b.inimigos.length;
    for (const o of b.jogadores) { for (const k of ['espia', 'gss', 'bd', 'cr', 'bot', 'raca', 'rg']) if (k in o) conta(k); if (s.jogadores.get(o.id)?.roupaFixa) conta('roupaFixa'); if (o.bf.length) conta('bfJ'); }
    for (const o of b.inimigos) { if ('hc' in o) conta('ihc'); if ('cr' in o) conta('icr'); if ('bm' in o) conta('ibm'); if ('hc' in o && 'bm' in o) conta('iesc2'); if (o.ef !== null) conta('ef'); if (o.bf.length) conta('bfI'); }
    const pa = va.preparar(a, ev), pb = vb.preparar(b, ev);
    for (const j of V) { L20.textos++; if (va.paraJogador(pa, j.id) !== vb.paraJogador(pb, j.id)) { L20.ruinsTexto++; if (L20.ruinsTexto < 3) console.error('envio diferente', j.id, L20.fotos); } }
  };
  // 1) passo a passo, com os dois heróis de teste no meio dos monstros
  const warn20 = console.warn; console.warn = () => {};
  for (let i = 0; i < 400; i++) {
    if (i % 50 === 0) { const vivos = s.inimigos.filter((e) => !e.morto); V.forEach((j) => { const m = vivos[Math.floor(rnd() * vivos.length)]; if (m) { j.x = m.x + (rnd() - 0.5) * 10; j.z = m.z + (rnd() - 0.5) * 10; j.y = m.y; } }); }
    for (const j of V) if (!j.morto) j.vida = j.vidaMax;
    const ev = s.passo(0.05); L20.passos++;
    conferir(ev);
  }
  console.warn = warn20;
  // 2) cada campo que só entra numa condição ligado e desligado (e valores estranhos), em monstros e jogadores sorteados; tudo
  // volta como estava antes do próximo passo (o jogo não anda com eles mexidos)
  const APAGA = Symbol('apaga'), guardado = [];
  const por = (o, k, v) => { guardado.push([o, k, Object.prototype.hasOwnProperty.call(o, k), o[k]]); if (v === APAGA) delete o[k]; else o[k] = v; };
  const voltar = () => { for (let i = guardado.length - 1; i >= 0; i--) { const [o, k, tinha, v] = guardado[i]; if (tinha) o[k] = v; else delete o[k]; } guardado.length = 0; };
  const um = (l) => l[Math.floor(rnd() * l.length)];
  const t = () => s.tempo, agora = () => Date.now();
  const VI = {
    hc: () => um([APAGA, 'kael', '', 0, 'vesper']), esc: () => um([APAGA, 1.35, 0, undefined]), cor: () => um([APAGA, '#a33', null]),
    cr: () => um([APAGA, 'c7', { id: 'c7' }, 0]), bm: () => um([APAGA, 'bm3', 1, '']), parado: () => um([APAGA, t() + 1, t() - 1]),
    ef: () => um([APAGA, 'congelado', 'atordoa', undefined]), lento: () => um([APAGA, { ate: t() + 2, k: 0.4 }, { ate: t() - 1, k: 0.3 }, null]),
    vuln: () => um([APAGA, { ate: t() + 3, k: 0.25 }]),
  };
  const vals = (o, k, l) => { if (rnd() < 0.15) por(o, k, um(l)); };
  const outro = () => um([...s.jogadores.keys()]);
  const VJ = {
    roupaFixa: () => um([APAGA, { cabeca: { k: 'elmo', r: 2 }, capa: { k: 'capa', r: 1 } }, {}, { corpo: { k: 0, r: 0 }, pes: { k: 'bota', r: 3 } }]),
    espia: () => um([APAGA, outro(), 'ninguem']), bordo: () => um([APAGA, { dono: V[0].id, lx: 1.234, lz: -2.345 }, { dono: 'ninguem', lx: 0, lz: 0 }, { dono: null }]),
    corrida: () => um([APAGA, 'c1', { id: 'c2' }]), bot: () => um([APAGA, true, 1, 0]), raca: () => um([APAGA, 'geada', 'chama', '']),
    radarGuerraAte: () => um([APAGA, t() + 5.3, t() - 1]), escudo: () => um([APAGA, { ate: t() + 1, n: 50 }, { ate: t() - 1, n: 9 }]),
    cds: () => um([{}, { bola: t() + 2.345, 7: t() + 1, z: t() - 3, 1: t() + 0.001 }]), veiculo: () => um([APAGA, 'carrinho', 'navio']),
    montado: () => um([APAGA, 'lobo']), caverna: () => um([APAGA, true]), coleta: () => um([APAGA, { no: 'arv1' }, { no: null }, { no: '' }, { no: 0 }]), criando: () => um([APAGA, true]),
    guerra: () => um([APAGA, true]), protGuerraAte: () => um([APAGA, t() + 3]), presoAte: () => um([APAGA, t() + 2]), presoEf: () => um([APAGA, 'congela']),
    lentoH: () => um([APAGA, { ate: t() + 2, k: 0.3 }]), dots: () => um([APAGA, [{ k: 'veneno', ate: t() + 2 }, { k: 'veneno', ate: t() + 3 }, { k: 'fogo', ate: t() - 1 }]]),
    mesa: () => um([APAGA, 1, -1]), aparencia: () => um([APAGA, null, { cabelo: 2 }]),
  };
  const VP = { // no prog
    guilda: () => um([APAGA, { r: 7 }, { r: 6 }, { r: 9 }]), tit: () => um([APAGA, { uso: 'heroi' }, { uso: '' }]), gu: () => um([APAGA, { m: s.guerraMes?.m, a: 120, p: 5 }, { m: 'outro', a: 3 }]),
    pack: () => um([APAGA, { k: 'pk1' }]), semCapacete: () => um([APAGA, true]), semLore: () => um([APAGA, true]), semCapa: () => um([APAGA, true]), buff: () => um([APAGA, { k: 'carne_assada', ate: agora() + 5000 }, { k: 'carne_assada', ate: agora() - 5 }]),
    banq: () => um([APAGA, { ate: agora() + 9000 }]), xp2: () => um([APAGA, { ate: agora() + 9000 }]),
  };
  const estranho = [-0, NaN, 1e21, -0.004, 12.345678, Infinity];
  s.vantagensDe = (j) => ({ marca: j.id.length % 2 }); // a vantagem SS da Guilda (as missões estão desligadas no jogo): só nas fotos daqui
  for (let k = 0; k < 300; k++) {
    for (let q = 0; q < 40; q++) {
      const e = um(s.inimigos);
      for (const [c, f] of Object.entries(VI)) if (rnd() < 0.3) por(e, c, f());
      if (k % 10 === 0) { por(e, 'hc', 'kael'); por(e, 'esc', 1.2); por(e, 'cr', 'c9'); por(e, 'bm', 'bm9'); } // hc, cr e bm juntos: o esc troca de valor no lugar
      vals(e, 'x', estranho); vals(e, 'ry', [-0, -7.5, 100, NaN]); vals(e, 'z', estranho); vals(e, 'vida', [12.5, NaN, -0]); vals(e, 'nome', [undefined, '']);
    }
    if (k % 3 === 0) por(V[0].prog, 'navio', { chao: { x: V[0].x + 3, z: V[0].z, ry: 0.3 }, porao: [] }); // o navio parado de quem leva o outro a bordo (fotoBordo)
    for (let q = 0; q < 6; q++) {
      const j = q < 2 ? V[q] : um([...s.jogadores.values()]);
      for (const [c, f] of Object.entries(VJ)) if (rnd() < 0.3) por(j, c, f());
      for (const [c, f] of Object.entries(VP)) if (rnd() < 0.3) por(j.prog, c, f());
      vals(j, 'x', estranho); vals(j, 'ry', [-0, 31.4, NaN]); vals(j, 'vida', [12.5, NaN, -0.4]); vals(j, 'mana', [3.5, -0]); vals(j, 'sta', [7.49]);
    }
    L20.mexidas++;
    conferir([]);
    voltar();
  }
  delete s.vantagensDe;
  ok(L20.ruins === 0 && L20.ruinsTexto === 0 && L20.passos === 400 && L20.fotos === 700 && L20.corposI > 300000 && L20.textos === 1400,
    `a foto sem objetos de passagem igual à de antes em ${L20.fotos} fotos (${L20.passos} passos e ${L20.mexidas} com campos mexidos; ${L20.corposJ} jogadores e ${L20.corposI} monstros): as mesmas chaves na mesma ordem e os mesmos valores (com -0, NaN e undefined), e o mesmo envio para os celulares (${L20.textos} mensagens)`);
  const R = L20.r, faltou = ['espia', 'gss', 'bd', 'cr', 'bot', 'raca', 'rg', 'roupaFixa', 'bfJ', 'ihc', 'icr', 'ibm', 'iesc2', 'ef', 'bfI'].filter((k) => !(R[k] > 40));
  ok(faltou.length === 0, `cada campo que só entra numa condição apareceu (mais de 40 vezes cada): ${JSON.stringify(R)}${faltou.length ? ' FALTOU ' + faltou.join(',') : ''}`);
}

// ---------- 21: o esbarrão de quem anda com o x e o z numa variável (simulacao.js colidirCorpos, na janela) ----------
marcar(11);
if (parte(11)) {
  // um boss de mundo (o maior empurrão: 1,75 m) com o herói quase no centro dele e monstros depois dele na lista: o boss joga o
  // herói para perto de um monstro que estava fora da caixa de M no começo. Só acha esse monstro quem lê o x e o z do herói de
  // novo depois de cada empurrão; o "parado" daqui (a caixa sempre com o x e o z do começo) conta quantas vezes o teste passa por isso
  const TAUb = Math.PI * 2, M = 1.2 + Math.max(0, COMBATE_BOSS.raio - 0.35), mB = 0.7 + COMBATE_BOSS.raio - 0.35;
  const L21 = { n: 0, ruins: 0, mexeu: 0, parado: 0, semBoss: 0 };
  s.adicionarJogador('h21', 'Esbarra', undefined, { conta: 2100 }); const c = s.jogadores.get('h21'); c.entrandoAte = 0;
  const c0 = { x: c.x, y: c.y, z: c.z };
  const guardaM = s.inimigos.map((e) => [e, e.x, e.y, e.z, Object.prototype.hasOwnProperty.call(e, 'bm'), e.bm]);
  const livres = s.inimigos.filter((e) => !e.morto && !e.criando && !e.bm && !e.cr);
  const umAntes = (o) => { // o esbarrão de um corpo, como no colidirCorposAntes
    if (o === c || o.morto || o.criando || Math.abs((o.y || 0) - (c.y || 0)) > 1) return;
    const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz);
    const m = 0.7 + (o.bm ? COMBATE_BOSS.raio - 0.35 : 0);
    if (d < m && d > 0) { c.x = o.x + dx / d * m; c.z = o.z + dz / d * m; }
  };
  const parado = () => { // a caixa de M dos monstros sempre com o x e o z do começo (o que daria sem ler de novo)
    for (const o of s.jogadores.values()) umAntes(o);
    const cx = c.x, cz = c.z;
    for (const o of s.inimigos) { const ex = cx - o.x, ez = cz - o.z; if (ex > M || ex < -M || ez > M || ez < -M) continue; umAntes(o); }
  };
  for (let k = 0; k < 800; k++) {
    const g = []; while (g.length < 7) { const e = livres[Math.floor(rnd() * livres.length)]; if (!g.includes(e)) g.push(e); }
    g.sort((a, b) => s.inimigos.indexOf(a) - s.inimigos.indexOf(b)); // o primeiro (o boss) vem antes dos outros na lista
    const bx = 7e5 + (k % 40) * 50, bz = 7e5 + Math.floor(k / 40) * 50, y = (k % 11) * 0.37, comBoss = k % 4 !== 3;
    if (comBoss) g[0].bm = 'bm-teste'; else L21.semBoss++;
    // o herói quase no centro do primeiro, perto de um dos eixos (o monstro de fora da caixa fica fora num eixo só)
    const th = (k % 4) * (TAUb / 4) + (rnd() - 0.5) * 0.4, eps = 0.003 + rnd() * 0.06, m1 = comBoss ? mB : 0.7;
    g[0].x = bx; g[0].z = bz; g[0].y = y;
    c.x = bx + eps * Math.cos(th); c.z = bz + eps * Math.sin(th); c.y = y;
    const nx = bx + m1 * Math.cos(th), nz = bz + m1 * Math.sin(th); // onde o primeiro empurrão deixa o herói
    g.slice(1).forEach((e, q) => {
      if (q < 2) { const r = 0.4 + rnd() * 0.29, ph = th + (rnd() - 0.5) * 1.0; e.x = nx + r * Math.cos(ph); e.z = nz + r * Math.sin(ph); } // encosta no herói depois do empurrão
      else { e.x = bx + (rnd() - 0.5) * 6; e.z = bz + (rnd() - 0.5) * 6; } // em volta
      e.y = y + (q === 3 && k % 5 === 0 ? 1.3 : (rnd() - 0.5) * 0.4);
    });
    const x0 = c.x, z0 = c.z;
    s._posInim = null; s._janelaInim = true;
    try { s.colidirCorpos(c); } finally { s._janelaInim = false; s._posInim = null; }
    const xa = c.x, za = c.z;
    c.x = x0; c.z = z0; s.colidirCorpos(c); const xb = c.x, zb = c.z;
    c.x = x0; c.z = z0; colidirCorposAntes(s, c); const xc = c.x, zc = c.z;
    c.x = x0; c.z = z0; parado(); const xp = c.x, zp = c.z;
    L21.n++;
    if (!Object.is(xa, xb) || !Object.is(za, zb) || !Object.is(xa, xc) || !Object.is(za, zc)) { L21.ruins++; if (L21.ruins < 4) console.error('colidirCorpos na janela diferente do de antes', k, xa, xb, xc, za, zb, zc); }
    if (xc !== x0 || zc !== z0) L21.mexeu++;
    if (!Object.is(xp, xc) || !Object.is(zp, zc)) L21.parado++;
    if (comBoss) delete g[0].bm;
  }
  for (const [e, x, y, z, tinha, bm] of guardaM) { e.x = x; e.y = y; e.z = z; if (tinha) e.bm = bm; else delete e.bm; }
  c.x = c0.x; c.y = c0.y; c.z = c0.z;
  ok(L21.ruins === 0 && L21.n === 800 && L21.mexeu > 700 && L21.parado > 200,
    `esbarrão na janela com o x e o z de quem anda numa variável igual ao de antes em ${L21.n} casos (${L21.mexeu} empurrados, ${L21.n - L21.semBoss} com boss de mundo); em ${L21.parado} o empurrão levou o herói até um monstro de fora da caixa do começo (só quem lê o x e o z de novo acha)`);
}

// ---------- 22: os sentidos do bot só com os monstros que contam (simulacao.js inimigosDePerto) e a guerra pela distância (inimigoPerto) ----------
marcar(12);
if (parte(12)) {
  // o código de antes (a main de 07/12, 413843e: inimigosDe, inimigoPerto e amiga.js sentidosAmiga), aqui no teste
  const ehAlvoV = (S, o, jog, sub, cr, T) => !o.morto && !o.criando && !(o.tipo === 'jogador' && o.entrandoAte > T) && !(o.bot && !o.time) && (o.tipo === 'jogador' ? S.naCaverna(o) : !!o.sub) === sub
    && (jog ? !o.cr || o.cr === cr : !cr || o.corrida === cr);
  const inimigosDeV = (S, c) => {
    const jog = c.tipo === 'jogador', sub = jog ? S.naCaverna(c) : !!c.sub;
    const cr = jog ? c.corrida || null : c.cr || null, T = S.tempo, l = [];
    for (const o of jog ? S.inimigos : S.jogadores.values()) if (ehAlvoV(S, o, jog, sub, cr, T)) l.push(o);
    if (jog && c.duelo?.luta) { const o = S.oponenteDuelo(c); if (o && !o.morto) l.push(o); }
    if (jog && c.pvp) { for (const o of S.inimigosArena(c)) if (!l.includes(o)) l.push(o); return l; }
    if (jog && c.guerra && !(c.semGuerraAte > S.tempo)) for (const o of S.jogadores.values()) if (S.emGuerra(c, o, true) && S.naCaverna(o) === sub && !l.includes(o)) l.push(o);
    if (jog && c.alvoVeic) { const v = S.alvoVeiculo(c); if (v) l.push(v); }
    return l;
  };
  // inimigoPerto de antes: o primeiro da lista com a menor distância até P abaixo de max, entre os que passam em f
  const pertoV = (S, c, P, max = Infinity, f = null) => { let melhor = null, md = max; for (const o of inimigosDeV(S, c)) { const d = dist(o, P); if (d < md && (!f || f(o))) { md = d; melhor = o; } } return melhor; };
  const sentidosV = (S, j, dono, alvo) => { // amiga.js sentidosAmiga de antes, com a lista inteira
    const C = CEREBRO, R = S.AMIGA.time, J = S.AMIGA.justa, ia = j.ia, t = S.tempo;
    const jeito = C.jeitos[S.AMIGA.id] || S.AMIGA.luta || C.jeitos.padrao;
    const Li = j.licoes || {};
    const q = limites(jeito, { pocao: Math.min(0.95, (S.regraAmiga('pocao') ?? R.pocao) + (Li.pocao || 0)), curaDono: S.regraAmiga('curaDono') ?? J.curaDono, curaVida: J.curaVida, fugir: Math.min(0.9, R.fugir + (Li.fugir || 0)) });
    q.limRecuar = Math.min(0.95, q.limRecuar + (Li.recuar || 0));
    q.vida = j.vida / j.vidaMax; q.mana = j.mana / (j.manaMax || 1);
    q.temPocao = j.prog.mochila.some((o) => o?.k === 'pocao');
    q.pocaoPronta = (ia.pocaoT || 0) <= t && (j.pocaoAte?.pocao || 0) <= t;
    q.curaPronta = S.habOkAmiga(j, 'cura_floresta') && !(j.trava > 0);
    const inimigos = inimigosDeV(S, j);
    const aliados = (j.time?.membros || [dono.id]).filter((k) => k !== j.id).map((k) => S.jogadores.get(k)).filter((o) => o && !o.morto);
    const aj2 = R.ajudar * R.ajudar, pp2 = C.preparoPerto * C.preparoPerto, ag2 = C.agrupados * C.agrupados;
    const batendo = aliados.map(() => null);
    let prep, area = null, pertoDeMim = 0, agrupados = 0;
    for (const e of inimigos) {
      const dx = e.x - j.x, dz = e.z - j.z, d2 = dx * dx + dz * dz;
      if (!e.treino) {
        if (d2 < 9) pertoDeMim++;
        if (alvo) { const ax = e.x - alvo.x, az = e.z - alvo.z; if (ax * ax + az * az < ag2) agrupados++; }
        if (d2 < aj2) for (let k = 0; k < aliados.length; k++) if (!batendo[k] && e.vez === aliados[k].id) batendo[k] = e;
      }
      if (!prep && e.preparoAte > t && e.vez === j.id && d2 < pp2) prep = e;
      if (!area && e.perigo?.ate > t) { const F = e.perigo.formas.find((F) => S.dentroDaForma(F, j)); if (F) area = { F, bx: e.x, bz: e.z }; }
    }
    let mal = null, bate = null, bateEm = null;
    for (let k = 0; k < aliados.length; k++) {
      const o = aliados[k], e = batendo[k];
      if (!mal || o.vida / o.vidaMax < mal.vida / mal.vidaMax) mal = o;
      if (e && (!bateEm || o.vida / o.vidaMax < bateEm.vida / bateEm.vidaMax)) { bate = e; bateEm = o; }
    }
    q.aliadoVida = mal ? mal.vida / mal.vidaMax : 1; q.aliadoPerto = !!mal && Math.hypot(mal.x - j.x, mal.z - j.z) < R.ajudar;
    q.aliadoApanhando = !!bate; q.apanhandoVida = bateEm ? bateEm.vida / bateEm.vidaMax : 1;
    q.preparando = !!prep; q.preparoChefe = !!prep && !!(prep.tipo === 'chefe' || TIPOS_INIMIGO[prep.tipo]?.chefe || prep.hc || prep.bm);
    if (!area) for (const f of S.camposBoss || []) if (Math.hypot(f.x - j.x, f.z - j.z) <= f.r + 0.3) { area = { F: { f: 'c', x: f.x, z: f.z, r: f.r } }; break; }
    q.naAreaDePerigo = !!area;
    q.alvoChefe = !!alvo && !!(alvo.tipo === 'chefe' || TIPOS_INIMIGO[alvo.tipo]?.chefe || alvo.hc || alvo.bm);
    q.alvoAcima = alvo ? (alvo.nivel || alvo.prog?.nivel || 1) - (j.prog.nivel | 0) : 0;
    q.arma = j.modo === 'Magia' ? 'Magia' : 'Espada';
    q.temAlvo = !!alvo; q.distAlvo = alvo ? Math.hypot(alvo.x - j.x, alvo.z - j.z) : 99;
    q.pertoDeMim = pertoDeMim; q.agrupados = agrupados;
    return { s: q, jeito, mal, bate, prep, area };
  };
  // valor a valor (com a ordem das chaves, -0, NaN e undefined); o bate, o mal, o prep e a forma da área pela identidade
  const ser22 = (v) => {
    if (v === undefined) return 'u';
    if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
    if (v === null || typeof v !== 'object') return typeof v + ':' + JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(ser22).join(',') + ']';
    return '{' + Object.keys(v).map((k) => JSON.stringify(k) + ':' + ser22(v[k])).join(',') + '}';
  };
  const igual = (a, b) => a.jeito === b.jeito && a.mal === b.mal && a.bate === b.bate && a.prep === b.prep && ser22(a.s) === ser22(b.s)
    && ser22(a.area) === ser22(b.area) && (!a.area || a.area.bx === undefined || a.area.F === b.area.F);
  const C22 = CEREBRO, ag2 = C22.agrupados * C22.agrupados, pp2 = C22.preparoPerto * C22.preparoPerto;
  const L22 = { sent: 0, sentJ: 0, ruinsS: 0, area: 0, prep: 0, bate: 0, agrup: 0, perto: 0, sub: 0, ruinsSub: 0, lista: 0, ruinsL: 0, guerraL: 0,
    perto2: 0, pertoJ: 0, ruinsP: 0, guerraP: 0, passos: 0, diretos: 0, ruinsD: 0, areaD: 0, prepD: 0, bateD: 0, agrupD: 0, pertoD: 0, longeD: 0,
    guerraD: 0, ruinsG: 0, empateG: 0, pertoG: 0, foraD: 0 };
  const Pr = Object.getPrototypeOf(s), sentidosP = Pr.sentidosAmiga, inimigoPertoP = Pr.inimigoPerto, inimigosDeP = Pr.inimigosDe, inimigosDePertoP = Pr.inimigosDePerto;
  const janelas = s.amigosIa.filter((x) => x.amiga && !x.amiga.morto);
  // a lista curta é a lista de antes sem os monstros que não contam: na mesma ordem e com todos os que contam
  const subseq = (S, j, alvo, R) => {
    const aj2 = R.ajudar * R.ajudar, l = inimigosDePertoP.call(S, j, j, Math.max(9, aj2 || 0, pp2 || 0), alvo || null, ag2), v = inimigosDeV(S, j), t = S.tempo;
    let i = 0; for (const o of v) if (i < l.length && l[i] === o) i++;
    else { const dx = o.x - j.x, dz = o.z - j.z, d2 = dx * dx + dz * dz; if (d2 < 9 || d2 < aj2 || d2 < pp2 || (alvo && (o.x - alvo.x) ** 2 + (o.z - alvo.z) ** 2 < ag2) || o.perigo?.ate > t) return false; }
    return i === l.length;
  };
  s.sentidosAmiga = function (j, dono, alvo) { // cada pensamento de verdade: o de agora, o de agora fora da janela e o de antes
    const jan = this._janelaInim, r = sentidosP.call(this, j, dono, alvo);
    this._janelaInim = false; const b = sentidosP.call(this, j, dono, alvo); this._janelaInim = jan;
    const o = sentidosV(this, j, dono, alvo);
    L22.sent++; if (jan) L22.sentJ++;
    if (!igual(r, o) || !igual(b, o)) { L22.ruinsS++; if (L22.ruinsS < 4) console.error('sentidos do bot diferentes dos de antes no passo', L22.passos, j.id, ser22(r.s).slice(0, 300), '\n', ser22(o.s).slice(0, 300)); }
    if (o.area) L22.area++; if (o.prep) L22.prep++; if (o.bate) L22.bate++; if (o.s.agrupados) L22.agrup++; if (o.s.pertoDeMim) L22.perto++;
    if (jan) { L22.sub++; if (!subseq(this, j, alvo, this.AMIGA.time)) { L22.ruinsSub++; if (L22.ruinsSub < 4) console.error('lista curta fora da ordem ou sem um que conta', L22.passos, j.id); } }
    return r;
  };
  s.inimigoPerto = function (c, P, max = Infinity, f = null) {
    const jan = this._janelaInim, r = inimigoPertoP.call(this, c, P, max, f);
    if (c.tipo !== 'jogador') return r;
    L22.perto2++; if (jan) L22.pertoJ++;
    const o = pertoV(this, c, P, max, f);
    if (r !== o) { L22.ruinsP++; if (L22.ruinsP < 4) console.error('inimigoPerto diferente do de antes no passo', L22.passos, c.id, r?.id, o?.id); }
    if (o?.tipo === 'jogador') L22.guerraP++;
    return r;
  };
  s.inimigosDe = function (c) {
    const r = inimigosDeP.call(this, c), o = inimigosDeV(this, c);
    L22.lista++; if (r.length !== o.length || r.some((x, i) => x !== o[i])) { L22.ruinsL++; if (L22.ruinsL < 4) console.error('inimigosDe diferente do de antes no passo', L22.passos, c.id, r.length, o.length); }
    if (c.tipo === 'jogador' && r.some((x) => x.tipo === 'jogador')) L22.guerraL++;
    return r;
  };
  // 1) passo a passo: os bots acima do Nv 30 (na guerra fora da zona segura), caçando no campo deles desde o começo, dois
  // perto de um boss de mundo vivo e um herói da outra raça passando no meio deles
  const nv0 = janelas.map((S) => S.amiga.prog.nivel);
  janelas.forEach((S) => { S.amiga.prog.nivel = 31 + Math.floor(rnd() * 40); });
  s.adicionarJogador('h22', 'Outra raça', undefined, { conta: 2200 }); const h22 = s.jogadores.get('h22'); h22.entrandoAte = 0; h22.prog.nivel = 50;
  const racas = new Set(janelas.map((S) => s.racaDe(S.amiga)));
  h22.prog.raca = [...Object.keys(RACAS)].find((r) => racas.has(r) && r !== RACA_PADRAO) || RACA_PADRAO;
  const noCampo = () => { for (const S of janelas) { const j = S.amiga, ia = j?.ia; if (!j || j.morto || !ia || ia.av?.fase === 'cacar') continue; const c = S.campoAmiga(j); if (!c) continue; const [cx, cz] = c.centros ? c.centros[Math.floor(rnd() * c.centros.length)] : [c.x, c.z]; j.x = cx + (rnd() - 0.5) * 6; j.z = cz + (rnd() - 0.5) * 6; /* 23/12: no meio de um grupo (GRUPOS_CACA espalhados) */ j.y = s.terreno.altura(j.x, j.z, 999); ia.av = { fase: 'cacar', c, coleta: null, ate: s.tempo + 400, dur: 400 }; ia.viagem = null; } };
  const warn22 = console.warn; console.warn = () => {};
  for (let i = 0; i < 500; i++) {
    if (i % 100 === 0) {
      noCampo();
      const bv = s.inimigos.filter((e) => !e.morto && e.bm);
      if (bv.length) for (const S of janelas.slice((i / 100) * 2 % janelas.length, (i / 100) * 2 % janelas.length + 2)) { const j = S.amiga; if (!j || j.morto) continue; const b = bv[Math.floor(rnd() * bv.length)]; j.x = b.x + (rnd() - 0.5) * 10; j.z = b.z + (rnd() - 0.5) * 10; j.y = b.y; }
    }
    if (i % 20 === 0) { const S = janelas[Math.floor(rnd() * janelas.length)], j = S.amiga; if (j && !j.morto) { h22.x = j.x + (rnd() - 0.5) * 20; h22.z = j.z + (rnd() - 0.5) * 20; h22.y = j.y; } }
    h22.vida = h22.vidaMax;
    s.passo(0.05); L22.passos++;
  }
  console.warn = warn22;
  // 2) sentidos e busca direto na janela, longe de tudo (6e5): o bot, o dono (o aliado), um monstro de cada jeito em volta
  // (a 3, 3,2 e 12 m exatos e um número abaixo e acima, batendo no dono, preparando o golpe nele, de treino, morto, de outra
  // corrida, sem número, infinito, -0), bando em volta do alvo longe dele, um boss longe com a área de perigo em cima dele (e
  // vencida, e sem ele dentro) e a outra raça na guerra (mais perto, longe, empatada com o monstro mais perto e sem número)
  const APAGA = Symbol('apaga'), guardado = [];
  const por = (o, k, v) => { guardado.push([o, k, Object.prototype.hasOwnProperty.call(o, k), o[k]]); if (v === APAGA) delete o[k]; else o[k] = v; };
  const voltar = () => { for (let i = guardado.length - 1; i >= 0; i--) { const [o, k, tinha, v] = guardado[i]; if (tinha) o[k] = v; else delete o[k]; } guardado.length = 0; };
  const livres = s.inimigos.filter((e) => !e.morto && !e.criando && !e.bm && !e.hc && !e.hcSk && !e.cr && !e.sub && !e.treino && !e.sp?.missao);
  const ws = janelas.filter((S) => !S.amiga.morto && !S.amiga.time);
  s.adicionarJogador('h22d', 'Dono', undefined, { conta: 2201 }); const dono = s.jogadores.get('h22d'); dono.entrandoAte = 0;
  const um = (l) => l[Math.floor(rnd() * l.length)];
  const raios = [0.5, 2.9, 3, 3.0000000001, 3.1, 3.2, 3.2000000001, 5, 11.99, 12, 12.000000001, 14, 25, 60];
  const fs = [null, (e) => !e.morto && !e.treino, (e) => e.tipo !== 'jogador']; // o último deixa a outra raça de fora (o filtro vale na guerra também)
  for (let k = 0; k < 1500; k++) {
    const S = ws[k % ws.length], j = S.amiga, t = s.tempo, X0 = 6e5 + (k % 40) * 300, Z0 = 6e5 + Math.floor(k / 40) * 300;
    por(j, 'x', X0); por(j, 'z', Z0); por(j, 'y', 0); por(j, 'guerra', k % 3 === 0); por(j, 'semGuerraAte', APAGA);
    por(dono, 'x', X0 + (rnd() - 0.5) * 16); por(dono, 'z', Z0 + (rnd() - 0.5) * 16); por(dono, 'y', 0); por(dono, 'morto', k % 13 === 0); por(dono, 'vida', 1 + Math.floor(rnd() * dono.vidaMax));
    const g = []; while (g.length < 12) { const e = um(livres); if (!g.includes(e)) g.push(e); }
    g.forEach((e, q) => {
      const r = um(raios), eixo = rnd() < 0.4, th = eixo ? (Math.floor(rnd() * 4) * Math.PI) / 2 : rnd() * Math.PI * 2;
      por(e, 'x', eixo ? X0 + Math.round(Math.cos(th)) * r : X0 + Math.cos(th) * r); por(e, 'z', eixo ? Z0 + Math.round(Math.sin(th)) * r : Z0 + Math.sin(th) * r); por(e, 'y', 0);
      const u = rnd();
      if (u < 0.2) por(e, 'vez', dono.id); else if (u < 0.4) { por(e, 'vez', j.id); por(e, 'preparoAte', t + (rnd() < 0.8 ? 1 : -1)); } else if (u < 0.45) por(e, 'vez', 'ninguem');
      if (rnd() < 0.06) por(e, 'treino', true);
      if (rnd() < 0.05) por(e, 'morto', true);
      if (rnd() < 0.04) por(e, 'cr', 'c-teste');
      if (q === 11 && k % 5 === 0) por(e, 'x', um([NaN, Infinity, -Infinity, -0, 1e200]));
    });
    // o alvo: nenhum, um dos monstros, ou um monstro longe (30 m) com um bando colado nele
    let alvo = null; const ua = k % 4;
    if (ua === 1) alvo = g[0];
    else if (ua >= 2) { alvo = g[1]; por(alvo, 'x', X0 + 30); por(alvo, 'z', Z0 - 7); for (const e of g.slice(2, 5)) { por(e, 'x', alvo.x + (rnd() - 0.5) * 7); por(e, 'z', alvo.z + (rnd() - 0.5) * 7); } }
    // o boss: longe (40 a 120 m), com a área de perigo em cima dele (ou vencida, ou sem ele dentro)
    if (k % 2 === 0) {
      const b = g[5], ub = rnd(); por(b, 'bm', 'bm-teste'); por(b, 'x', X0 + 40 + rnd() * 80); por(b, 'z', Z0 - 40);
      por(b, 'perigo', { formas: [{ f: 'c', x: ub < 0.75 ? X0 + 0.5 : X0 + 50, z: Z0, r: 3 }], ate: ub < 0.6 || ub >= 0.75 ? t + 2 : t - 1 });
    }
    // a outra raça na guerra: mais perto, longe, empatada com o monstro mais perto do bot e sem número
    if (j.guerra) {
      const P0 = g.filter((e) => Number.isFinite(e.x) && !e.morto && !e.treino && !e.cr).sort((a, b) => dist(a, j) - dist(b, j))[0];
      const uh = k % 12;
      por(h22, 'guerra', true); por(h22, 'morto', false); por(h22, 'protGuerraAte', APAGA); por(h22, 'y', 0);
      if (uh < 3 && P0) { const d0 = dist(P0, j); por(h22, 'x', j.x - (P0.x - j.x)); por(h22, 'z', j.z - (P0.z - j.z)); L22.empateG += Object.is(dist(h22, j), d0) ? 1 : 0; } // o mesmo dx e dz do outro lado: a mesma distância
      else if (uh < 6) { por(h22, 'x', j.x + 1); por(h22, 'z', j.z + 0.5); }
      else if (uh < 9) { por(h22, 'x', j.x + 90); por(h22, 'z', j.z); }
      else { por(h22, 'x', NaN); por(h22, 'z', j.z); }
    }
    s._posInim = null; s._janelaInim = true;
    let r, rs = [];
    try {
      r = sentidosP.call(S, j, dono, alvo);
      for (const f of fs) for (const max of [3, 10, 12, 45, Infinity]) rs.push(inimigoPertoP.call(S, j, j, max, f));
    } finally { s._janelaInim = false; s._posInim = null; }
    const b = sentidosP.call(S, j, dono, alvo), o = sentidosV(S, j, dono, alvo);
    L22.diretos++;
    if (!igual(r, o) || !igual(b, o)) { L22.ruinsD++; if (L22.ruinsD < 4) console.error('sentidos direto diferentes dos de antes', k, ser22(r.s).slice(0, 400), '\n', ser22(o.s).slice(0, 400), r.area, o.area); }
    if (o.area) L22.areaD++; if (o.prep) L22.prepD++; if (o.bate) L22.bateD++; if (o.s.agrupados) L22.agrupD++; if (o.s.pertoDeMim) L22.pertoD++;
    if (o.area?.bx !== undefined && Math.hypot(o.area.bx - j.x, o.area.bz - j.z) > 30) L22.longeD++;
    let q = 0; for (const f of fs) for (const max of [3, 10, 12, 45, Infinity]) {
      const v = pertoV(S, j, j, max, f), rq = rs[q++]; if (j.guerra) L22.guerraD++;
      if (rq !== v) { L22.ruinsG++; if (L22.ruinsG < 4) console.error('inimigoPerto direto diferente do de antes', k, max, rq?.id, v?.id); }
      if (v === h22) L22.pertoG++;
      const fora = inimigoPertoP.call(S, j, j, max, f); if (fora !== v) { L22.ruinsG++; L22.foraD++; }
    }
    voltar();
  }
  delete s.sentidosAmiga; delete s.inimigoPerto; delete s.inimigosDe;
  janelas.forEach((S, q) => { S.amiga.prog.nivel = nv0[q]; });
  // 2026-12-19: com o mapa todo de plantar, os bots da cena passam mais tempo plantando e brigam menos nos 500 passos (885 -> ~540)
  ok(L22.ruinsS === 0 && L22.ruinsSub === 0 && L22.passos === 500 && L22.sentJ > 400 && L22.sub === L22.sentJ && L22.agrup > 300 && L22.perto > 100,
    `sentidos do bot com a lista curta (só os monstros que contam) iguais aos de antes em ${L22.sent} pensamentos de verdade (${L22.sentJ} na janela; com bando no alvo ${L22.agrup}, monstro colado ${L22.perto}, área de perigo ${L22.area}, golpe preparado ${L22.prep}, aliado apanhando ${L22.bate}), e a lista curta sempre na ordem de antes e com todos os que contam`);
  ok(L22.ruinsP === 0 && L22.ruinsL === 0 && L22.pertoJ > 1000 && L22.guerraL > 50 && L22.lista > 500,
    `busca de monstro (${L22.perto2}, ${L22.pertoJ} na janela; ${L22.guerraP} acharam a outra raça) e lista de inimigos (${L22.lista}; ${L22.guerraL} com a outra raça na guerra) iguais às de antes nos passos de verdade, com os bots acima do Nv 30 caçando`);
  ok(L22.ruinsD === 0 && L22.diretos === 1500 && L22.areaD > 200 && L22.longeD > 200 && L22.prepD > 300 && L22.bateD > 300 && L22.agrupD > 300 && L22.pertoD > 300,
    `sentidos direto na janela iguais aos de antes em ${L22.diretos} casos montados (área de perigo ${L22.areaD}, ${L22.longeD} com o boss a mais de 30 m; golpe preparado ${L22.prepD}; aliado apanhando ${L22.bateD}; bando no alvo ${L22.agrupD}; colado ${L22.pertoD}; nas bordas de 3, 3,2 e 12 m e sem número)`);
  ok(L22.ruinsG === 0 && L22.guerraD > 6000 && L22.pertoG > 150 && L22.empateG > 50,
    `busca com a outra raça pela distância primeiro igual à de antes em ${L22.guerraD} buscas na guerra (${L22.pertoG} acharam a outra raça; ${L22.empateG} empatadas com o monstro mais perto, que fica; sem número) e fora da janela também`);
}

// ---------- 23: o lugar de cada árvore batida guardado no envio (visao.js lugaresVeios) enquanto os coletáveis não mudam ----------
marcar(13);
if (parte(13)) {
  // o MapaContado é um Map: a mesma ordem, o mesmo tamanho, nada nas chaves do objeto nem no texto; conta set, delete e clear
  const MC = s.coletaveis.constructor, mc = new MC([['b', 1], ['a', 2], ['b', 3]]), mp = new Map([['b', 1], ['a', 2], ['b', 3]]);
  const igualMap = () => JSON.stringify([...mc]) === JSON.stringify([...mp]) && mc.size === mp.size && mc instanceof Map && Object.keys(mc).length === 0 && JSON.stringify(mc) === '{}';
  let okMC = mc.mudou === 0 && igualMap();
  mc.set('c', 4); mp.set('c', 4); okMC &&= mc.mudou === 1 && igualMap();
  mc.delete('b'); mp.delete('b'); mc.delete('nada'); okMC &&= mc.mudou === 3 && igualMap() && mc.get('a') === 2 && !mc.has('b');
  mc.clear(); mp.clear(); okMC &&= mc.mudou === 4 && igualMap() && s.coletaveis instanceof MC && typeof s.coletaveis.mudou === 'number';
  ok(okMC, 'MapaContado: a mesma ordem, tamanho, get e has de um Map, nada nas chaves do objeto nem no texto, e conta cada set, delete e clear (o construtor não conta)');

  const onde = (id) => s.coletaveis.get(id);
  let nOnde = 0;
  const vG = new Visao((id) => { nOnde++; return onde(id); }, () => s.coletaveis), vS = new Visao(onde); // guardando e sem guardar (onde a cada passo)
  const L23 = { passos: 0, msgs: 0, ruins: 0, ruinsRegra: 0, comVeios: 0, enviados: 0, reusos: 0, perguntas: 0, maxLista: 0, mudancas: {} };
  const conta = (k) => { L23.mudancas[k] = (L23.mudancas[k] || 0) + 1; };
  const todos = [...s.coletaveis.values()];
  // batidos como na Oracle: quase todos os coletáveis, com cargas e horas de voltar variadas (uns voltando durante o teste)
  todos.forEach((no, i) => { if (i % 3 !== 2) s.veiosComuns.set(no.id, { n: i % 3, volta: Math.floor(s.tempo) + (i % 5 === 0 ? 3 + (i % 90) : 300 + (i % 86000)) + 0.25 }); });
  s.veiosComuns.set('nao-existe-no-mapa', { n: 1, volta: s.tempo + 500 }); // sem lugar: fica fora
  const ids = [...s.jogadores.values()].filter((j) => !j.criando).map((j) => j.id).slice(0, 12).concat(['ninguem']);
  const H = ids.slice(0, 4).map((id) => s.jogadores.get(id)).filter(Boolean);
  const memoria = new Map(); let passosM = 0;
  const especie = 'betula', longe = []; let plantadas = [];
  const warn = console.warn; console.warn = () => {};
  for (let i = 0; i < 1600; i++) {
    const ev = s.passo(0.05); L23.passos++;
    // os heróis andando em cima das árvores batidas (cada 40 passos num lugar novo)
    if (i % 40 === 0) for (const j of H) { const a = todos[Math.floor(rnd() * todos.length)]; j.x = a.x + (rnd() - 0.5) * 60; j.z = a.z + (rnd() - 0.5) * 60; }
    if (i % 7 === 3) { const v = [...s.veiosComuns.keys()][Math.floor(rnd() * s.veiosComuns.size)], no = s.coletaveis.get(v); if (no) { s.coletaveis.delete(v); longe.push([v, no]); conta('tirado'); } } // base em cima
    if (i % 11 === 5 && longe.length) { const [v, no] = longe.shift(); s.coletaveis.set(v, no); conta('devolvido'); }
    if (i % 13 === 6) { const v = [...s.veiosComuns.keys()][Math.floor(rnd() * s.veiosComuns.size)], no = s.coletaveis.get(v); if (no) { s.coletaveis.set(v, { ...no, x: no.x + 30 * (rnd() - 0.5), z: no.z + 30 * (rnd() - 0.5) }); conta('outroLugar'); } }
    if (i % 17 === 8) { const no = todos[Math.floor(rnd() * todos.length)]; s.veiosComuns.set(no.id, { n: Math.floor(rnd() * 3), volta: s.tempo + 1 + rnd() * 200 }); conta('batida'); } // no fim, ou no meio se já estava
    if (i % 97 === 9) { let k = 0; for (const id of [...s.veiosComuns.keys()]) if (k++ % 50 === 0) s.veiosComuns.delete(id); conta('apagados'); }
    if (i % 29 === 10) { for (let k = 0; k < 5; k++) { const v = s.veiosComuns.get(todos[Math.floor(rnd() * todos.length)].id); if (v) v.volta = s.tempo - 1; } conta('voltaram'); }
    if (i % 31 === 12 && H[0]) { // árvore plantada de verdade (plantio.js) perto de um herói, batida; e uma tirada
      const P = { id: 'p23-' + i, s: especie, x: Math.round((H[0].x + 3) * 100) / 100, z: Math.round((H[0].z + 3) * 100) / 100, ry: 0, sc: 1, dono: 'teste', nome: 'Teste', quando: s.agoraMs() };
      s.botarPlantada(P); s.veiosComuns.set(P.id, { n: 1, volta: s.tempo + 100 }); plantadas.push(P.id); conta('plantada');
      if (plantadas.length > 3) { s.tirarPlantada(plantadas.shift()); conta('plantadaTirada'); }
    }
    if (i % 37 === 14) { s.coletaveis.delete('nada-' + i); conta('deleteVazio'); }
    if (i === 500) { s.coletaveis = new MC(s.coletaveis); conta('MapNovo'); }
    if (i === 700 && H[0]) { // outro Map com a mesma conta e um batido longe de todos os heróis no lado do primeiro, com a chave nova: só o Map trocado avisa
      const velho = s.coletaveis, novo = new MC(velho), v = [...s.veiosComuns.keys()].find((k) => velho.get(k) && H.every((j) => Math.hypot(velho.get(k).x - j.x, velho.get(k).z - j.z) > 300));
      if (v) { const no = velho.get(v), vc = s.veiosComuns.get(v); novo.set(v, { ...no, x: H[0].x + 5, z: H[0].z + 5 }); vc.n = 7; vc.volta = Math.max(vc.volta, s.tempo + 100); }
      let g = 0; while (novo.mudou < velho.mudou && g++ < 1e7) novo.delete('nada-' + g);
      if (v && novo.mudou === velho.mudou) { s.coletaveis = novo; conta('MapMesmaConta'); }
    }
    if (i === 900) { s.coletaveis = new Map(s.coletaveis); conta('MapSemConta'); } // sem conta: pergunta sempre
    if (i === 1000) { s.coletaveis = new MC(s.coletaveis); conta('MapaContadoDeVolta'); }
    if (i === 1200) { s.coletaveis.clear(); conta('vazio'); } // vazio por 3 passos (sem set no meio)
    if (i === 1203) { for (const no of todos) s.coletaveis.set(no.id, no); conta('cheio'); }
    const f = s.foto(); L23.maxLista = Math.max(L23.maxLista, f.veios.length);
    nOnde = 0;
    const cG = vG.preparar(f, ev), cS = vS.preparar(f, ev);
    L23.perguntas += nOnde; L23.reusos += f.veios.length - nOnde;
    // a regra escrita aqui: o lugar perguntado a cada passo, só os de perto, de novo só quando a chave muda, a memória limpa de
    // 30 em 30 s e quem voltou (ou ficou sem lugar) esquecido de 1 em 1 s
    passosM++;
    if (passosM % 600 === 0) for (const mem of memoria.values()) mem.clear();
    const posM = new Map(); for (const j of f.jogadores) posM.set(j.id, j);
    const lv = []; for (const v of f.veios) { const c = onde(v[0]); if (c) lv.push({ id: v[0], x: c.x, z: c.z, k: v[1] + '@' + Math.round(f.tempo + v[2]), v }); }
    const idsM = passosM % 20 === 0 ? new Set(lv.map((v) => v.id)) : null;
    for (const id of ids) {
      const a = vG.paraJogador(cG, id), b = vS.paraJogador(cS, id); L23.msgs++;
      let mem = memoria.get(id); if (!mem) memoria.set(id, (mem = new Map()));
      const eu = posM.get(id), esp = eu?.espia ? posM.get(eu.espia) : null, px = esp ? esp.x : eu ? eu.x : 0, pz = esp ? esp.z : eu ? eu.z : 0, esperado = [];
      for (const v of lv) if ((v.x - px) ** 2 + (v.z - pz) ** 2 <= VISAO.veio ** 2 && mem.get(v.id) !== v.k) { mem.set(v.id, v.k); esperado.push(JSON.stringify(v.v)); }
      if (idsM) for (const k of [...mem.keys()]) if (!idsM.has(k)) mem.delete(k);
      let veiosA = null; try { veiosA = JSON.stringify(JSON.parse(a).foto.veios); } catch { /* mensagem quebrada: conta como fora da regra */ }
      if (veiosA !== '[' + esperado.join(',') + ']') { L23.ruinsRegra++; if (L23.ruinsRegra < 4) console.error('veios fora da regra no passo', i, id); }
      if (a !== b) { L23.ruins++; if (L23.ruins < 4) console.error('mensagem guardando diferente da sem guardar no passo', i, id, a.length, b.length); continue; }
      const m = /"veios":\[(.*?)\],"plantadas"/.exec(a); if (m && m[1]) { L23.comVeios++; L23.enviados += m[1].split('],[').length; }
    }
  }
  console.warn = warn;
  for (const id of ids) {
    const a = JSON.stringify([...(vG.veiosVistos.get(id) || [])]);
    if (a !== JSON.stringify([...(vS.veiosVistos.get(id) || [])])) { L23.ruins++; console.error('memória guardando diferente', id); }
    if (a !== JSON.stringify([...(memoria.get(id) || [])])) { L23.ruinsRegra++; console.error('memória fora da regra', id); }
  }
  for (const id of plantadas) s.tirarPlantada(id);
  if (!(s.coletaveis instanceof MC)) s.coletaveis = new MC(s.coletaveis);
  const M = L23.mudancas;
  ok(L23.ruins === 0 && L23.ruinsRegra === 0 && L23.msgs === 1600 * ids.length && L23.comVeios > 500 && L23.enviados > 3000 && L23.reusos > L23.perguntas && L23.maxLista > 1500
    && M.tirado > 100 && M.devolvido > 80 && M.outroLugar > 80 && M.plantada > 40 && M.plantadaTirada > 30 && M.MapMesmaConta === 1 && M.vazio === 1,
    `lugar de cada árvore batida guardado entre os passos: as mesmas ${L23.msgs} mensagens que o envio sem guardar e os veios de cada uma iguais aos da regra (o lugar perguntado a cada passo; ${L23.comVeios} mensagens com veios, ${L23.enviados} veios enviados, até ${L23.maxLista} na lista; ${L23.reusos} lugares guardados e ${L23.perguntas} perguntados), com ${M.tirado} tirados do mapa e ${M.devolvido} devolvidos, ${M.outroLugar} no mesmo id em outro lugar, ${M.plantada} plantadas e ${M.plantadaTirada} tiradas, batidas novas no fim e no meio, apagados e voltando, o Map trocado (com a mesma conta e sem conta) e vazio por 3 passos`);
}

// ---------- 24: os monstros da foto montados só para quem precisa (simulacao.js foto com preguica, visao.js MonstrosDaFoto) ----------
marcar(14);
if (parte(14)) {
  const r2a = (n) => Math.round(n * 100) / 100, TAUa = Math.PI * 2;
  // o monstro na foto de antes (shared/simulacao.js foto até 08/12), escrito aqui
  const fotoInimigoAntes = (e) => {
    const o = { id: e.id, x: r2a(e.x), y: r2a(e.y), z: r2a(e.z), ry: r2a(((e.ry % TAUa) + TAUa) % TAUa), vida: e.vida, vidaMax: e.vidaMax,
      morto: e.morto, anim: e.anim, acao: e.acao, acaoSeq: e.acaoSeq, nome: e.nome, tipo: e.tipo, v: e.v, nivel: e.nivel };
    if (e.hc) { o.hc = e.hc; o.esc = e.esc; o.cor = e.cor; }
    if (e.cr) { o.cr = e.cr; if (e.bm) { o.esc = e.esc; o.bm = e.bm; } }
    o.ef = e.parado > s.tempo ? e.ef : e.lento?.ate > s.tempo ? 'lento' : null; o.bf = s.bfInimigo(e);
    return o;
  };
  const onde = (id) => s.coletaveis.get(id);
  const vP = new Visao(onde, () => s.coletaveis), vH = new Visao(onde, () => s.coletaveis); // a foto com preguica e a de antes (a lista foto.inimigos montada na hora)
  const H = ['h24a', 'h24b', 'h24c', 'h24d', 'h24e', 'h24f', 'h24g'].map((id, k) => { s.adicionarJogador(id, 'Monstros ' + k, undefined, { conta: 2400 + k }); const j = s.jogadores.get(id); j.entrandoAte = 0; return j; });
  const bots24 = s.amigosIa.map((x) => x.amiga).filter((b) => b && !b.morto).slice(0, 3);
  const ids = [...H.map((j) => j.id), ...bots24.map((b) => b.id), 'ninguem'];
  const comum = (e) => !e.morto && !e.criando && !e.bm && !e.hcSk && !e.hc && !e.treino && !e.sub && !e.cr && !e.sp?.missao;
  const chaves = 'tempo,jogadores,inimigos,veios,plantadas,agoraMs,spots,carga';
  { const f0 = s.foto(); if (Object.keys(f0).join() !== chaves || !Array.isArray(Object.getOwnPropertyDescriptor(f0, 'inimigos').value) || 'inimigosLeves' in f0) ok(false, 'a foto sem preguica (testes e ferramentas) fica como antes: a lista na hora'); }
  const L24 = { passos: 0, msgs: 0, ruins: 0, ruinsRegra: 0, regra: 0, ruinsFoto: 0, ruinsChaves: 0, ruinsLonge: 0, ruinsHeroiLonge: 0, ruinsSumidos: 0, fotos: 0, comMob: 0, mobsEnviados: 0, montados: 0, total: 0, leve: 0, leveErro: 0, mexidos: {} };
  const foiAntes = new Map(); let mexidoAntes = true; // os monstros que foram para cada um no passo anterior (a regra exata)
  const conta = (k) => { L24.mexidos[k] = (L24.mexidos[k] || 0) + 1; };
  const warn = console.warn; console.warn = () => {};
  for (let i = 0; i < 500; i++) {
    const vivos = s.inimigos.filter(comum);
    if (i % 60 === 0) { // os heróis no meio dos monstros (e perto de um boss), um longe de tudo
      const bosses = s.inimigos.filter((e) => !e.morto && (e.bm || e.hcSk));
      H.forEach((j, k) => {
        if (j.morto) return;
        if (k < 5 && vivos.length) { const m = vivos[Math.floor(rnd() * vivos.length)]; j.x = m.x + (rnd() - 0.5) * 8; j.z = m.z + (rnd() - 0.5) * 8; j.y = m.y; }
        else if (k === 5 && bosses.length) { const b = bosses[Math.floor(rnd() * bosses.length)]; j.x = b.x + (rnd() - 0.5) * 6; j.z = b.z + (rnd() - 0.5) * 6; j.y = b.y; }
        else { j.x = 1150; j.z = -1150; }
      });
    }
    H.forEach((j, k) => { // anda até o monstro comum mais perto (entra e sai do raio de quem vê)
      if (j.morto) return;
      j.vida = j.vidaMax; j.entrandoAte = 0;
      if (!vivos.length) return;
      const m = vivos.reduce((a, o) => (Math.hypot(o.x - j.x, o.z - j.z) < Math.hypot(a.x - j.x, a.z - j.z) ? o : a)), d = Math.hypot(m.x - j.x, m.z - j.z) || 1;
      j.entrada = d < 40 ? { mx: (m.x - j.x) / d, mz: (m.z - j.z) / d, correr: k % 2 === 0 } : { mx: 0, mz: 0, correr: false };
    });
    const ev = (s.passo(0.05) || []).slice();
    L24.passos++;
    // campos mexidos depois do passo (desfeitos antes do próximo): chefe com nome, corrida e boss da corrida, parado, lento,
    // vulnerável, giro estranho, x sem número, -0, morto; o herói numa corrida, ids repetidos e "Ver" o recruta
    const desfaz = [], trocados = new Set(), mexe = (o, k, v) => { if (k === 'id') trocados.add(o); const tinha = Object.prototype.hasOwnProperty.call(o, k), velho = o[k]; o[k] = v; desfaz.push(() => { if (tinha) o[k] = velho; else delete o[k]; }); };
    let idMexido = false;
    if (i % 3 !== 2) {
      const perto = s.inimigos.filter((e) => H.slice(0, 4).some((j) => Math.hypot(e.x - j.x, e.z - j.z) < 95));
      for (const e of perto) {
        const r = rnd();
        if (r < 0.06) { mexe(e, 'hc', 'chefe' + (i % 3)); mexe(e, 'esc', 1 + (i % 4) / 10); mexe(e, 'cor', 0xff00ff); conta('hc'); }
        else if (r < 0.12) { mexe(e, 'cr', rnd() < 0.5 ? 'corrida1' : 'corrida2'); if (rnd() < 0.5) { mexe(e, 'bm', 1); mexe(e, 'esc', 2); conta('bm'); } conta('cr'); }
        else if (r < 0.16) { mexe(e, 'parado', s.tempo + (rnd() < 0.5 ? 5 : -5)); mexe(e, 'ef', rnd() < 0.5 ? 'congelado' : 'atordoa'); conta('parado'); }
        else if (r < 0.2) { mexe(e, 'lento', { ate: s.tempo + (rnd() < 0.7 ? 3 : -3), k: 0.5 }); conta('lento'); }
        else if (r < 0.23) { mexe(e, 'vuln', { ate: s.tempo + 4, k: 0.2 }); conta('vuln'); }
        else if (r < 0.25) { mexe(e, 'ry', rnd() < 0.5 ? -7.5 : 100.25); conta('ry'); }
        else if (r < 0.255) { mexe(e, 'x', NaN); conta('semNumero'); }
        else if (r < 0.26) { mexe(e, 'z', -0); conta('menosZero'); }
        else if (r < 0.27) { mexe(e, 'morto', true); conta('morto'); }
      }
      if (i % 7 === 0) { mexe(H[2], 'corrida', 'corrida1'); conta('heroiCorrida'); } // o herói 2 numa corrida: só os monstros dela
      if (i % 11 === 0 && perto.length > 2) { mexe(perto[1], 'id', perto[0].id); conta('idRepetido'); idMexido = true; } // dois monstros com o mesmo id (vale o último)
      if (i % 13 === 0 && perto.length) { mexe(perto[perto.length - 1], 'id', H[3].id); conta('idDeHeroi'); idMexido = true; } // um monstro com o id do herói 3 (o monstro ganha)
      if (i % 5 === 0 && bots24.length) { mexe(H[1], 'espia', bots24[i % bots24.length].id); conta('espia'); } // "Ver" um recruta: em volta dele
      if (i % 17 === 0 && perto.length) { mexe(H[4], 'espia', perto[0].id); conta('espiaMonstro'); idMexido = true; }
    }
    // na borda: um monstro a 80 m do herói 6 pelo lugar da foto (r2) e a 80,004 m pelo lugar de verdade: vai (vale o da foto)
    let bordaId = null, bordaMob = null;
    if (i % 9 === 4 && !H[6].morto) { const vv = s.inimigos.filter((e) => comum(e) && !trocados.has(e)); if (vv.length) { const mb = vv[(i * 5) % vv.length]; mexe(mb, 'x', 1000.496); mexe(mb, 'z', -1150.25); mexe(H[6], 'x', 1080.5); mexe(H[6], 'z', -1150.25); bordaId = mb.id; bordaMob = mb; conta('borda'); } }
    // o mesmo id num monstro perto do herói 0 e num longe de todos: vale o último da lista (como no Map de antes), para o
    // evento com esse id (vai para o herói 0 só se o último é o de perto) e para o herói 5 "vendo" esse id
    let longe = null, heroiLonge = false;
    const solto = (e) => !e.morto && !trocados.has(e) && Number.isFinite(e.x) && Number.isFinite(e.z), longeDeTodos = (e) => H.every((j) => Math.hypot(e.x - j.x, e.z - j.z) > 200);
    if (i % 11 === 5) {
      const a = s.inimigos.find((e) => solto(e) && Math.hypot(e.x - H[0].x, e.z - H[0].z) < 20), b = s.inimigos.find((e) => solto(e) && longeDeTodos(e));
      if (a && b) { const ia = s.inimigos.indexOf(a), ib = s.inimigos.indexOf(b), [p, q] = ia < ib ? [a, b] : [b, a]; mexe(q, 'id', p.id); mexe(H[5], 'espia', p.id); ev.push({ t: 'dano', alvo: p.id, n: 7777 }); longe = { id: p.id, perto: q === a }; conta('idLonge'); idMexido = true; }
    }
    // um monstro longe de todos com o id do herói 3: o herói 3 vê em volta do monstro e o evento com o id dele acontece no
    // monstro (antes, no mesmo Map, o monstro ganhava): vai para o herói 3
    if (i % 13 === 6 && !H[3].morto) { const b = s.inimigos.find((e) => comum(e) && solto(e) && longeDeTodos(e)); if (b) { mexe(b, 'id', H[3].id); ev.push({ t: 'nivel', id: H[3].id, n: 7778 }); heroiLonge = true; conta('idDeHeroiLonge'); idMexido = true; } }
    // dois monstros que o herói 0 via somem da lista por um passo (voltam depois do envio): a limpeza do celular dele tira só
    // os dois da lista do que ele já viu (Visao.vendo), e quem foi agora continua nela (no passo seguinte vai só o que mudou)
    let sumidos = null;
    if (i % 23 === 7 && !idMexido && !mexidoAntes) {
      const viu0 = foiAntes.get(H[0].id), l = viu0 ? s.inimigos.filter((e) => viu0.has(e.id) && !trocados.has(e) && e !== bordaMob).slice(0, 2) : [];
      if (l.length === 2) { sumidos = l.map((e) => [e, s.inimigos.indexOf(e)]); for (const [e] of sumidos) s.inimigos.splice(s.inimigos.indexOf(e), 1); conta('sumidos'); }
    }
    const pm = s.inimigos[(i * 7) % Math.max(1, s.inimigos.length)]; // eventos sem lugar: com o id de um monstro, de um herói e de ninguém
    if (pm) ev.push({ t: 'dano', alvo: pm.id, n: 3 });
    ev.push({ t: 'esquiva', id: H[i % H.length].id }, { t: 'nivel', id: 'ninguem' + i });
    // uma foto só (fotoCarga manda os nomes uma vez: duas fotos no mesmo passo não são iguais): a de antes é a mesma com os
    // monstros montados agora pelo código de antes, sem ler o foto.inimigos da nova (getOwnPropertyDescriptors não chama o get)
    const fL = s.foto(true), D = Object.getOwnPropertyDescriptors(fL), fE = {};
    for (const k of Object.keys(fL)) fE[k] = k === 'inimigos' ? s.inimigos.map(fotoInimigoAntes) : D[k].value;
    if (typeof D.inimigos.get !== 'function' || !D.inimigosLeves || D.inimigosLeves.enumerable || Object.keys(fL).join() !== chaves) L24.ruinsChaves++;
    // o modo leve entre a foto e o envio (server/index.js enviarLeve, quando um celular do leve vem antes na lista)
    const jl = H[i % 5];
    try { for (const e of ev) { s.leveEvento(e); s.fxLeve(jl, e); } s.fotoLeve(jl); s.mochilaLeve(jl); s.packLeve(jl); s.leveReceitas(jl); s.leveMissoes(jl); s.claLeve(jl); s.fazendaLeve(jl); s.cenaLeve(jl); if (i % 50 === 0) s.leveMapa(jl); L24.leve++; } catch (err) { L24.leveErro++; if (L24.leveErro < 3) console.error('modo leve deu erro', err.message); }
    const cP = vP.preparar(fL, ev), cH = vH.preparar(fE, ev);
    const posJ = new Map(fE.jogadores.map((o) => [o.id, o]));
    for (const id of ids) {
      const a = vP.paraJogador(cP, id), b = vH.paraJogador(cH, id); L24.msgs++;
      if (a !== b) { L24.ruins++; if (L24.ruins < 4) console.error('envio com preguiça diferente do de antes no passo', i, id, a.length, b.length); continue; }
      const msg = JSON.parse(a), foram = new Set(msg.foto.inimigos.map((o) => o.id)), antes = foiAntes.get(id);
      foiAntes.set(id, foram);
      if (bordaId !== null && id === H[6].id && foram.has(bordaId)) conta('bordaFoi');
      if (longe && id === H[0].id && msg.eventos.some((o) => o.t === 'dano' && o.alvo === longe.id && o.n === 7777) !== longe.perto) L24.ruinsLonge++;
      if (heroiLonge && id === H[3].id && (!foram.has(H[3].id) || !msg.eventos.some((o) => o.t === 'nivel' && o.id === H[3].id && o.n === 7778))) L24.ruinsHeroiLonge++;
      if (sumidos && id === H[0].id) { const viu = vP.vendo.get(id); if (!viu || [...foram].some((k) => !viu.has(k)) || sumidos.some(([e]) => viu.has(e.id))) L24.ruinsSumidos++; else conta('sumidosOk'); }
      // a regra por fora, exata (sem ids mexidos neste passo nem no anterior): quem foi no passo anterior continua indo até
      // 92 m, quem não foi entra a até 80 m (pelo lugar da foto), e monstro de corrida só para quem está nela
      if (idMexido || mexidoAntes || !antes) continue;
      const eu = posJ.get(id), esp = eu?.espia ? posJ.get(eu.espia) : null, px = esp ? esp.x : eu ? eu.x : 0, pz = esp ? esp.z : eu ? eu.z : 0;
      const meuCr = (esp || eu)?.cr || null;
      L24.regra++;
      for (const e of s.inimigos) {
        const d2 = (r2a(e.x) - px) ** 2 + (r2a(e.z) - pz) ** 2, outraCorrida = e.cr && e.cr !== meuCr, foi = foram.has(e.id), r = antes.has(e.id) ? VISAO.inimigoSai : VISAO.inimigoEntra;
        if (foi !== (!outraCorrida && d2 <= r * r)) { L24.ruinsRegra++; if (L24.ruinsRegra < 4) console.error('monstro fora da regra no passo', i, id, e.id, foi, antes.has(e.id), Math.sqrt(d2)); }
      }
      if (foram.size) { L24.comMob++; L24.mobsEnviados += foram.size; }
    }
    mexidoAntes = idMexido;
    L24.montados += cP.mob.cs.filter(Boolean).length; L24.total += cP.mob.E.length;
    if (i % 10 === 0) { // a foto inteira (o JSON dos apps antigos e do site), lida só agora, depois do envio
      L24.fotos++;
      if (JSON.stringify(fL) !== JSON.stringify(fE)) { L24.ruinsFoto++; if (L24.ruinsFoto < 3) console.error('foto inteira diferente no passo', i); }
    }
    if (sumidos) for (const [e, k] of sumidos.sort((a, b) => a[1] - b[1])) s.inimigos.splice(k, 0, e); // voltam no mesmo lugar da lista
    for (let k = desfaz.length - 1; k >= 0; k--) desfaz[k]();
  }
  console.warn = warn;
  const M = L24.mexidos;
  ok(L24.ruins === 0 && L24.ruinsRegra === 0 && L24.ruinsFoto === 0 && L24.ruinsChaves === 0 && L24.ruinsLonge === 0 && L24.ruinsHeroiLonge === 0 && L24.ruinsSumidos === 0 && L24.leveErro === 0 && L24.msgs === 500 * ids.length && L24.regra > 2000
    && L24.comMob > 1500 && L24.mobsEnviados > 20000 && L24.montados < L24.total / 2 && L24.fotos === 50 && M.hc > 100 && M.cr > 100 && M.bm > 40 && M.parado > 60 && M.lento > 60
    && M.vuln > 40 && M.semNumero > 3 && M.morto > 5 && M.heroiCorrida > 40 && M.idRepetido > 10 && M.idDeHeroi > 10 && M.espia > 60 && M.espiaMonstro > 5 && M.idLonge > 20 && M.idDeHeroiLonge > 20 && M.borda > 40 && M.bordaFoi === M.borda && M.sumidos > 10 && M.sumidosOk === M.sumidos,
    `monstros da foto montados só para quem precisa: as mesmas ${L24.msgs} mensagens que a foto de antes (${L24.comMob} com monstros, ${L24.mobsEnviados} monstros enviados; ${L24.montados} de ${L24.total} montados), a regra por fora em ${L24.regra} (quem não ia entra a até 80 m, até na borda pelo lugar da foto, quem ia continua até 92 m, corrida só para quem está nela; o mesmo id: o último monstro da lista, e o monstro antes do herói), a foto inteira igual em ${L24.fotos} (lida depois do envio, com o modo leve rodando no meio) e as mesmas chaves; com ${JSON.stringify(M)}`);
}

// ---------- 25: o tiro sem montar a lista (simulacao.js acertosTiro, lugaresTiro) contra a volta de antes ----------
marcar(15);
if (parte(15)) {
  const r2b = (n) => Math.round(n * 100) / 100;
  // o passoProjeteis de antes (a main de 08/12, 1c80cf4), aqui no teste: a cada passo, cada tiro passava pela lista inteira
  // de inimigosDe do dono. A lista é a regra de hoje (this.inimigosDe): se ela mudar e o tiro não, este teste pega
  function passoProjeteisV(dt) {
    for (let i = this.projeteis.length - 1; i >= 0; i--) {
      const p = this.projeteis[i], v = p.h.proj.vel;
      this.ator = p.dono;
      p.vida -= dt; p.x += p.dx * v * dt; p.y += p.dy * v * dt; p.z += p.dz * v * dt;
      let fim = p.vida <= 0 || p.y < this.terreno.altura(p.x, p.z, p.y);
      if (!fim && this.mata.size) for (const k of this.pertoNaMata(p.x, p.z)) {
        if (k.arena && p.y < k.alto && Math.hypot(p.x - k.x, p.z - k.z) < k.r + 0.1) { fim = true; break; }
      }
      if (!fim && this.projBate(p)) fim = true;
      for (const o of this.inimigosDe(p.dono)) {
        if (p.acertou.has(o)) continue;
        const esc = o.bmEsc || TIPOS_INIMIGO[o.tipo]?.escala || 1;
        if (Math.hypot(o.x - p.x, o.z - p.z) < (p.h.proj.largura || 0.6) && p.y - (o.y || 0) < 2.1 * esc && p.y > (o.y || 0) - 0.3) {
          p.acertou.add(o); this.ferir(o, p.h.dmg, p.dono, p.h);
          if (!p.h.proj.atravessa) { fim = true; break; }
        }
      }
      if (!fim) continue;
      const ex = p.h.proj.explosao;
      if (ex) for (const o of this.inimigosDe(p.dono)) if (!p.acertou.has(o) && Math.hypot(o.x - p.x, o.z - p.z) < ex && this.visaoLivre({ x: p.x, y: p.y - VISAO_MAGIA.peito, z: p.z }, o, p.dono)) this.ferir(o, p.h.dmg * (p.h.q ? 1 : 0.6), p.dono, p.h);
      this.evento({ t: 'projFim', id: p.id, x: r2b(p.x), y: r2b(p.y), z: r2b(p.z), explosao: ex || 0, cor: p.h.proj.cor, estilo: p.h.proj.estilo });
      this.projeteis.splice(i, 1);
    }
    this.ator = null;
  }
  // o primeiro que a volta de antes pega (antes do primeiro golpe nada muda): a previsão de cada chamada do tiro novo
  const pega25 = (p, o) => { const esc = o.bmEsc || TIPOS_INIMIGO[o.tipo]?.escala || 1; return Math.hypot(o.x - p.x, o.z - p.z) < (p.h.proj.largura || 0.6) && p.y - (o.y || 0) < 2.1 * esc && p.y > (o.y || 0) - 0.3; };
  const primeiroV = (S, p) => { for (const o of S.inimigosDe(p.dono)) if (!p.acertou.has(o) && pega25(p, o)) return o; return null; };
  // os lugares (lugaresTiro) iguais aos de agora: a mesma lista de monstros, os mesmos jogadores na ordem, os mesmos x e z
  const lugaresDeAgora = (S, Q) => {
    const J = [...S.jogadores.values()];
    if (Q.I !== S.inimigos || Q.n !== S.inimigos.length || Q.J.length !== J.length || Q.xz.length !== 2 * (Q.n + J.length)) return false;
    for (let j = 0; j < J.length; j++) if (Q.J[j] !== J[j]) return false;
    for (let i = 0; i < Q.n; i++) { const o = S.inimigos[i]; if (!Object.is(Q.xz[2 * i], +o.x) || !Object.is(Q.xz[2 * i + 1], +o.z)) return false; }
    for (let j = 0; j < J.length; j++) { const o = J[j], k = 2 * (Q.n + j); if (!Object.is(Q.xz[k], +o.x) || !Object.is(Q.xz[k + 1], +o.z)) return false; }
    return true;
  };
  // dois mundos iguais (a mesma sorte e o mesmo relógio, cada um o seu): N com o tiro de agora, V com a volta de antes
  const P = Simulacao.prototype;
  const C25 = { chamadas: 0, previstos: 0, ruinsPrevisto: 0, ruinsQ: 0, monstro: 0, guerra: 0, nada: 0, lista: 0, porque: {}, lugares: 0, lugaresDeNovo: 0, ultimo: null };
  const instrumentar = (S) => { // só olha (não muda nada): confere cada chamada do tiro novo contra a previsão de antes
    let noPasso = 0, listaAgora = 0;
    S.passoProjeteis = function (dt) { noPasso = 0; return P.passoProjeteis.call(this, dt); };
    S.lugaresTiro = function () { C25.lugares++; if (++noPasso > 1) C25.lugaresDeNovo++; return P.lugaresTiro.call(this); };
    S.acertosTiroLista = function (p) { listaAgora++; return P.acertosTiroLista.call(this, p); };
    S.acertosTiro = function (p, Q) {
      C25.chamadas++;
      if (!lugaresDeAgora(this, Q)) C25.ruinsQ++;
      const c = p.dono, prever = c != null && !c.alvoVeic; // o veículo mirado: alvoVeiculo mexe (fica para os dois mundos)
      const prev = prever ? primeiroV(this, p) : undefined, feridos = [];
      const porque = c?.tipo !== 'jogador' ? 'monstroAtira' : c.alvoVeic ? 'veiculo' : p.h.proj.atravessa ? 'atravessa' : c.duelo?.luta ? 'duelo' : c.pvp ? 'arena' : 'outro'; // antes (o alvoVeiculo pode largar o veículo)
      const f0 = Object.getOwnPropertyDescriptor(this, 'ferir'), ferir0 = this.ferir;
      this.ferir = function (o, ...a) { feridos.push(o); return ferir0.call(this, o, ...a); };
      listaAgora = 0;
      let r; try { r = P.acertosTiro.call(this, p, Q); } finally { if (f0) Object.defineProperty(this, 'ferir', f0); else delete this.ferir; }
      if (prever) {
        C25.previstos++;
        if ((feridos[0] ?? null) !== prev || (!p.h.proj.atravessa && r !== (prev ? 1 : 0)) || r !== feridos.length) { C25.ruinsPrevisto++; if (C25.ruinsPrevisto < 4) console.error('tiro diferente da volta de antes', p.h.id, prev?.id, feridos.map((o) => o.id), r); }
      }
      if (listaAgora) { C25.lista++; C25.porque[porque] = (C25.porque[porque] || 0) + 1; }
      else if (!r) C25.nada++;
      else if (feridos[0].tipo === 'jogador') C25.guerra++;
      else C25.monstro++;
      C25.ultimo = { r, feridos, lista: listaAgora };
      return r;
    };
  };
  const sorte = (k) => () => { k = (k + 0x6d2b79f5) >>> 0; let t = k; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const R0 = Math.random, D0 = Date.now, t0 = D0();
  const com = (W, f) => { Math.random = W.rnd; Date.now = () => Math.floor(W.t); return f(W.S); };
  const mundo25 = (velho) => {
    const W = { rnd: sorte(2512), t: t0 };
    com(W, () => { const S = new Simulacao(MAPA_CLAREIRA); S.carregarClasNpc(null); S.paineis.set(MUNDO_SEMPRE.id, ''); for (const ctx of S.amigosIa) ctx.amigaEntrar(MUNDO_SEMPRE.id, false); W.S = S; });
    const S = W.S; if (velho) S.passoProjeteis = passoProjeteisV; else instrumentar(S);
    let sem = 2525; W.lcg = () => ((sem = (sem * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const janelas = S.amigosIa.filter((x) => x.amiga); // os bots Nv 31-70 no campo de caça deles (como na Oracle: a guerra ligada)
    for (const Q of janelas) { const j = Q.amiga; if (j?.prog) j.prog.nivel = 31 + Math.floor(W.lcg() * 40); }
    for (const Q of janelas) { const j = Q.amiga, ia = j?.ia; if (!j || !ia) continue; const c = Q.campoAmiga(j); if (!c) continue; j.x = c.x + (W.lcg() - 0.5) * 6; j.z = c.z + (W.lcg() - 0.5) * 6; j.y = S.terreno.altura(j.x, j.z, 999); ia.av = { fase: 'cacar', c, coleta: null, ate: S.tempo + 400, dur: 400 }; ia.viagem = null; }
    W.H = com(W, () => [0, 1, 2, 3, 4, 5].map((k) => { S.adicionarJogador('t25' + k, 'Tiro ' + k, undefined, { conta: 2500 + k }); const j = S.jogadores.get('t25' + k); j.entrandoAte = 0; j.prog.nivel = 50; return j; }));
    for (let i = 0; i < 60; i++) { com(W, (S) => S.passo(0.05)); W.t += 50; }
    return W;
  };
  const perto25 = (S, j, f) => { let m = null, md = Infinity; for (const e of S.inimigos) { if (!f(e)) continue; const d = Math.hypot(e.x - j.x, e.z - j.z); if (d < md) { md = d; m = e; } } return m; };
  // o que cada mundo faz antes do passo (igual nos dois): os heróis no meio dos monstros, um duelo, um herói perto da outra
  // raça, bola e leque (explosão), lança e corte (atravessam), tiro de monstro e veículo mirado
  const agir = (W, i) => com(W, (S) => {
    const H = W.H;
    if (i % 150 === 0) {
      const vivos = S.inimigos.filter((e) => !e.morto && !e.bm && !e.sub);
      for (const j of H) { const m = vivos[Math.floor(W.lcg() * vivos.length)]; if (m) { j.x = m.x + 3 + W.lcg() * 3; j.z = m.z + W.lcg(); j.y = m.y || 0; } j.vida = j.vidaMax; j.morto = false; }
      const bot = S.amigosIa.map((x) => x.amiga).find((b) => b && !b.morto && b.guerra && S.racaDe(b) !== S.racaDe(H[5]));
      if (bot) { H[5].x = bot.x + 4; H[5].z = bot.z; H[5].y = bot.y || 0; }
      const D = { a: H[0].id, b: H[1].id, x: H[0].x + 1, z: H[0].z, inicio: S.tempo, luta: true }; H[1].x = H[0].x + 2; H[1].z = H[0].z; H[0].duelo = H[1].duelo = D; (S.duelos ||= new Set()).add(D);
    }
    for (let k = 0; k < H.length; k++) {
      const j = H[k]; if (j.morto || (i + k) % (3 + k) !== 0) continue;
      const alvo = perto25(S, j, (e) => !e.morto); if (alvo) j.ry = Math.atan2(alvo.x - j.x, alvo.z - j.z);
      const h = [HABILIDADES.bola, HABILIDADES.lanca, HABILIDADES.corte, null, HABILIDADES.bola, HABILIDADES.lanca][k];
      const rival = k === 5 && j.guerra ? [...S.jogadores.values()].find((o) => !o.morto && S.emGuerra(j, o, true) && Math.hypot(o.x - j.x, o.z - j.z) < 15) : null;
      if (rival) { j.ry = Math.atan2(rival.x - j.x, rival.z - j.z); S.lancar(j, HABILIDADES.bola, rival); } // na guerra: na outra raça
      else if (k === 1 && j.duelo) S.lancar(j, HABILIDADES.bola, H[0]);
      else if (h) S.lancar(j, h, k === 2 ? null : alvo);
      else S.efeitoHabilidade(j, HABILIDADES.rajada);
    }
    if (i % 40 === 7) { const m = perto25(S, H[2], (e) => !e.morto && !e.bm); if (m) { m.ry = Math.atan2(H[2].x - m.x, H[2].z - m.z); S.lancar(m, HABILIDADES.bola, H[2]); } }
    if (i % 50 === 9) { const b = S.amigosIa.map((x) => x.amiga).find((b) => b && !b.morto); if (b) S.travarVeiculo(H[5], 'veic:c:' + b.id); }
  });
  const estado25 = (S, ev) => {
    const e = [];
    for (const o of S.jogadores.values()) e.push(o.id, o.x, o.y, o.z, o.vida, o.morto ? 1 : 0, o.anim);
    for (const o of S.inimigos) e.push(o.id, o.x, o.y, o.z, o.vida, o.morto ? 1 : 0, o.anim);
    for (const p of S.projeteis) e.push(p.id, p.x, p.y, p.z, p.vida, [...p.acertou].map((o) => o.id).join());
    return [JSON.stringify(ev), ...e];
  };
  const igual25 = (a, b) => a.length === b.length && a.every((v, i) => v === b[i] || (v !== v && b[i] !== b[i]));
  const warn = console.warn; console.warn = () => {};
  const WN = mundo25(false), WV = mundo25(true);
  let ruins25 = 0, tiros25 = 0, iguaisAntes = igual25(estado25(WN.S, []), estado25(WV.S, []));
  for (let i = 0; i < 900; i++) {
    agir(WN, i); agir(WV, i);
    tiros25 += WN.S.projeteis.length;
    const en = com(WN, (S) => S.passo(0.05)); WN.t += 50;
    const ev = com(WV, (S) => S.passo(0.05)); WV.t += 50;
    if (!igual25(estado25(WN.S, en), estado25(WV.S, ev))) { ruins25++; if (ruins25 < 3) console.error('o mundo do tiro novo saiu diferente do de antes no passo', i); }
  }
  const C = { ...C25, porque: { ...C25.porque } }; delete C.ultimo;
  console.warn = warn;
  ok(iguaisAntes && ruins25 === 0 && C25.ruinsPrevisto === 0 && C25.ruinsQ === 0 && tiros25 > 2500 && C25.monstro > 250 && C25.guerra > 5 && C25.nada > 2000 && C25.porque.atravessa > 100
    && C25.porque.duelo > 10 && C25.porque.monstroAtira > 10 && !C25.porque.outro && C25.lugaresDeNovo > 50,
    `o tiro sem montar a lista: os dois mundos (o tiro de agora e a volta de antes) iguais em 900 passos (${tiros25} tiros-passo; eventos, corpos, vida e tiros), cada chamada igual à previsão de antes (${C25.previstos}) e os lugares sempre os de agora; com ${JSON.stringify(C)}`);

  // casos montados, no mundo do tiro novo (cada chamada conferida pela previsão de antes e pelo esperado)
  const S = WN.S, H = WN.H, c = H[0], X = 3000, Z = 0; // longe de tudo; no z perto do 0, os números exatos (0,6 é 0,6)
  com(WN, () => {
    const livres = S.inimigos.filter((e) => !e.morto && !e.bm && !e.hcSk && !e.hc && !e.treino && !e.sub && !e.cr && !e.sp?.missao && !e.criando).slice(0, 4);
    const outra = S.amigosIa.map((x) => x.amiga).find((b) => b && !b.morto && S.racaDe(b) !== S.racaDe(c) && !b.robo);
    const mesma = H[3];
    const todos = [...livres, ...H, outra];
    const guarda = todos.map((o) => [o, { ...o }]);
    for (const o of todos) { o.x = X + 50; o.z = Z + 50; o.y = 0; o.vida = o.vidaMax = 1e7; o.morto = false; o.duelo = null; o.pvp = null; o.guerra = false; o.semGuerraAte = 0; o.alvoVeic = null; o.protGuerraAte = 0; }
    const [A, B, M3] = livres;
    const hL = (L, extra = {}) => ({ id: 'teste25', dmg: 3, proj: { vel: 10, largura: L, ...extra } });
    const atira = (dono, h, x, z, y = 1, ja = []) => { const p = { id: 'p25', x, y, z, dx: 0, dy: 0, dz: 0, h, dono, vida: 1, acertou: new Set(ja) }; S.acertosTiro(p, S.lugaresTiro()); return C25.ultimo; };
    const casos = [];
    const caso = (nome, u, quem, lista = null) => { const okc = u.feridos.length === quem.length && u.feridos.every((o, k) => o === quem[k]) && (lista == null || !!u.lista === lista); casos.push([nome, okc]); if (!okc) console.error('caso do tiro:', nome, u.feridos.map((o) => o.id), u.lista); };
    const poe = (o, x, z, y = 0) => { o.x = x; o.z = z; o.y = y; };
    const longe = () => { for (const o of todos) poe(o, X + 50, Z + 50); };
    const vizinho = (v, d) => { const b = new Float64Array([v]), u = new BigInt64Array(b.buffer); u[0] += BigInt(d); return b[0]; }; // o número logo acima (d = 1) ou abaixo (-1), para v > 0
    // a borda da largura: exato não pega (Math.hypot igual), um número abaixo pega; na diagonal, o que o Math.hypot disser
    longe(); poe(A, X + 0.75, Z); caso('borda exata não pega', atira(c, hL(0.75), X, Z), []);
    longe(); poe(A, vizinho(X + 0.75, -1), Z); caso('um número abaixo da borda pega', atira(c, hL(0.75), X, Z), [A], false);
    longe(); poe(A, X, Z - 0.6); caso('borda no z (largura de sempre, 0,6)', atira(c, hL(0), X, Z), []);
    longe(); poe(A, X, -vizinho(0.6, -1)); caso('um número dentro da borda no z pega', atira(c, hL(0), X, Z), [A], false);
    longe(); poe(A, X + 0.75 / Math.SQRT2, Z + 0.75 / Math.SQRT2); atira(c, hL(0.75), X, Z); casos.push(['diagonal na borda: a previsão decide', true]);
    // a ordem da lista (não a distância), quem já levou e quem não conta
    longe(); poe(A, X + 0.5, Z); poe(B, X + 0.1, Z); caso('o primeiro da lista, não o mais perto', atira(c, hL(0.8), X, Z), [A], false);
    caso('quem já levou fica de fora', atira(c, hL(0.8), X, Z, 1, [A]), [B], false);
    A.morto = true; caso('morto não conta', atira(c, hL(0.8), X, Z), [B]); A.morto = false;
    A.criando = true; caso('nascendo não conta', atira(c, hL(0.8), X, Z), [B]); A.criando = false;
    A.cr = 'outra'; caso('monstro de outra corrida não conta', atira(c, hL(0.8), X, Z), [B]); A.cr = undefined;
    A.sub = true; caso('monstro da caverna não conta para quem está fora', atira(c, hL(0.8), X, Z), [B]); A.sub = undefined;
    // a altura: no limite não pega; monstro grande (bmEsc) pega mais alto
    longe(); poe(A, X + 0.1, Z, 0); caso('alto demais não pega', atira(c, hL(0.8), X, Z, 2.1), []);
    A.bmEsc = 2; caso('monstro grande pega mais alto', atira(c, hL(0.8), X, Z, 2.1), [A]); delete A.bmEsc;
    caso('baixo demais não pega', atira(c, hL(0.8), X, Z, -0.3), []);
    longe(); poe(A, X + 0.1, Z, 30); caso('monstro no alto (o y longe do z) pega', atira(c, hL(0.8), X, Z, 30.5), [A], false);
    // sem número: o monstro sem x fica de fora (a volta decide), o de antes dele na lista também
    longe(); A.x = NaN; A.z = Z; poe(B, X + 0.2, Z); caso('x sem número não pega, o próximo sim', atira(c, hL(0.8), X, Z), [B]);
    A.x = Infinity; caso('x infinito não pega', atira(c, hL(0.8), X, Z), [B]); poe(A, X + 50, Z + 50);
    // guerra: a outra raça pega (sem montar a lista), a mesma raça não, o dono nunca; protegido e sem guerra não
    longe(); c.guerra = true; outra.guerra = true; mesma.guerra = true;
    poe(outra, X + 0.3, Z); poe(mesma, X + 0.1, Z); poe(c, X - 0.1, Z);
    caso('guerra: a outra raça pega', atira(c, hL(0.8), X, Z), [outra], false);
    poe(A, X + 0.5, Z); caso('guerra: o monstro vem antes na lista', atira(c, hL(0.8), X, Z), [A], false); poe(A, X + 50, Z + 50);
    c.semGuerraAte = S.tempo + 5; caso('guerra: voltando da queda não pega', atira(c, hL(0.8), X, Z), []); c.semGuerraAte = 0;
    outra.protGuerraAte = S.tempo + 5; caso('guerra: o protegido não pega', atira(c, hL(0.8), X, Z), []); outra.protGuerraAte = 0;
    outra.guerra = false; caso('guerra: quem não está na guerra não pega', atira(c, hL(0.8), X, Z), []); outra.guerra = true;
    caso('guerra: quem já levou fica de fora', atira(c, hL(0.8), X, Z, 1, [outra]), [], false);
    poe(outra, X + 0.75, Z); caso('guerra: borda exata não pega', atira(c, hL(0.75), X, Z), [], false);
    poe(outra, vizinho(X + 0.75, -1), Z); caso('guerra: um número abaixo da borda pega', atira(c, hL(0.75), X, Z), [outra], false);
    poe(outra, X + 0.3, Z, 30); caso('guerra: no alto (o y longe do z) pega', atira(c, hL(0.8), X, Z, 30.5), [outra], false); poe(outra, X + 0.3, Z);
    // a guerra na caverna: de fora não pega quem está lá dentro (naCaverna dos dois); os dois lá dentro, a previsão decide
    const fundo = TUNEL.amostras[Math.floor(TUNEL.amostras.length / 2)]; // o meio do túnel da montanha
    if (fundo) {
      poe(outra, fundo.x, fundo.z, fundo.y || 0); poe(c, X, Z); const dentro = S.naCaverna(outra);
      casos.push(['guerra na caverna: os dois em guerra ali (o caso testa só a caverna)', S.emGuerra(c, outra, true)]);
      caso('guerra: de fora não pega quem está na caverna', atira(c, hL(0.8), fundo.x + 0.1, fundo.z, (fundo.y || 0) + 1), dentro ? [] : ['fora da caverna?']);
      poe(c, fundo.x - 0.1, fundo.z, fundo.y || 0); atira(c, hL(0.8), fundo.x + 0.1, fundo.z, (fundo.y || 0) + 1); casos.push(['guerra: os dois na caverna, a previsão decide', S.naCaverna(c)]);
    } else casos.push(['guerra na caverna: sem túnel no mapa', false]);
    poe(outra, X + 0.3, Z); poe(c, X - 0.1, Z);
    // o mesmo corpo nas duas listas (o !l.includes do fim): pela volta de antes
    S.inimigos.push(outra); caso('jogador também na lista dos monstros', atira(c, hL(0.8), X, Z), [outra]); S.inimigos.pop();
    // atravessa: pega todos, na ordem da lista (pela volta de antes)
    poe(A, X + 0.2, Z); poe(B, X - 0.4, Z);
    caso('atravessa: todos, na ordem da lista', atira(c, hL(0.8, { atravessa: true }), X, Z), [A, B, outra], true);
    caso('atravessa sem ninguém perto', atira(c, hL(0.8, { atravessa: true }), X + 20, Z), [], false);
    longe(); c.guerra = false; outra.guerra = false; mesma.guerra = false;
    // duelo e arena (pela volta de antes)
    const D = { a: c.id, b: mesma.id, x: X, z: Z, inicio: S.tempo, luta: true }; c.duelo = mesma.duelo = D;
    poe(c, X - 0.1, Z); poe(mesma, X + 0.3, Z); caso('duelo: o outro pega', atira(c, hL(0.8), X, Z), [mesma], true);
    c.duelo = mesma.duelo = null;
    const Mp = { fase: 'luta', ids: [c.id, mesma.id, H[4].id], placar: { sol: 0, lua: 0 }, stats: {} };
    c.pvp = { M: Mp, time: 'sol' }; mesma.pvp = { M: Mp, time: 'lua' }; H[4].pvp = { M: Mp, time: 'sol' }; poe(H[4], X + 0.1, Z);
    caso('arena: o outro time pega, o meu não', atira(c, hL(0.8), X, Z), [mesma], true);
    c.pvp = mesma.pvp = H[4].pvp = null; longe();
    // monstro atirando (a lista dele são os jogadores) e veículo mirado: pela volta de antes
    poe(M3, X, Z); poe(c, X + 0.2, Z); caso('tiro de monstro', atira(M3, hL(0.8), X, Z), [c], true);
    c.alvoVeic = { id: 'veic:c:ninguem', t: -1, ate: S.tempo + 5, o: { tipo: 'veiculo', veicAlvo: true, id: 'veic:c:ninguem', k: 'c', dono: 'ninguem', x: 0, y: 0, z: 0, morto: false } };
    poe(A, X + 0.2, Z); atira(c, hL(0.8), X, Z); caso('veículo mirado (que não dá mais): pela volta de antes', C25.ultimo, [A], true); c.alvoVeic = null; longe();
    // o carrinho da outra raça mirado de verdade (na guerra): só a lista inteira tem ele
    const carro0 = outra.prog.carrinho; c.guerra = true; outra.guerra = true; outra.prog.carrinho = { chao: { x: X + 0.2, z: Z }, quebrado: false };
    S.travarVeiculo(c, 'veic:c:' + outra.id); const veic = c.alvoVeic?.o;
    caso('o carrinho mirado pega', atira(c, hL(0.8), X, Z, (veic?.y ?? 0) + 0.5), veic ? [veic] : ['sem veículo'], true); // na altura do carrinho (o chão de lá)
    outra.prog.carrinho = carro0; c.alvoVeic = null; c.guerra = false; outra.guerra = false;
    // o golpe mexe em alguém (hoje nenhum golpe empurra na hora; se um dia empurrar): o tiro seguinte lê os lugares de novo.
    // Dois tiros no mesmo passo (o último da lista sai primeiro); o golpe em A joga B para perto do segundo tiro
    const empurraB = (pB) => { S.ferir = function (o, ...a) { const r = P.ferir.call(this, o, ...a); if (o === A) poe(B, pB, Z); return r; }; };
    const doisTiros = (h1, vida1, xA) => {
      longe(); poe(A, xA, Z); poe(B, X + 40, Z); empurraB(X + 20.1);
      const p1 = { id: 'p25a', x: X, y: 1, z: Z, dx: 0, dy: 0, dz: 0, h: h1, dono: c, vida: vida1, acertou: new Set() }, p2 = { ...p1, id: 'p25b', x: X + 20, h: hL(0.8), vida: 1, acertou: new Set() };
      S.projeteis.push(p2, p1);
      try { S.passoProjeteis(0); } finally { delete S.ferir; S.projeteis = S.projeteis.filter((q) => q !== p1 && q !== p2); }
      return [...p1.acertou, ...p2.acertou];
    };
    { const f = doisTiros(hL(0.8), 1, X + 0.1); caso('o golpe mexe em alguém: o próximo tiro lê os lugares de novo', { feridos: f, lista: 0 }, [A, B]); }
    { const f = doisTiros(hL(0.8, { explosao: 2 }), 0, X + 1.5); caso('a explosão mexe em alguém: o próximo tiro lê os lugares de novo', { feridos: f, lista: 0 }, [B]); }
    // a lista dos monstros muda entre dois tiros sem golpe (hoje nada faz isso no meio do passo; se um dia fizer): outra lista
    // do mesmo tamanho ou um monstro a mais na mesma, e o tiro seguinte lê os lugares de novo. M3 fora da lista, perto do segundo
    const listaMuda = (muda) => {
      longe(); const I0 = S.inimigos, i3 = I0.indexOf(M3); I0.splice(i3, 1); poe(M3, X + 20.1, Z);
      const p1 = { id: 'p25c', x: X, y: 1, z: Z, dx: 0, dy: 0, dz: 0, h: hL(0.8), dono: c, vida: 1, acertou: new Set() }, p2 = { ...p1, id: 'p25d', x: X + 20, acertou: new Set() };
      S.projeteis.push(p2, p1);
      S.projBate = function (p) { if (p === p2) muda(); return P.projBate.call(this, p); };
      try { S.passoProjeteis(0); } finally {
        delete S.projBate; S.projeteis = S.projeteis.filter((q) => q !== p1 && q !== p2);
        S.inimigos = I0; const k3 = I0.indexOf(M3); if (k3 >= 0) I0.splice(k3, 1); I0.splice(i3, 0, M3);
      }
      return [...p1.acertou, ...p2.acertou];
    };
    { const f = listaMuda(() => { S.inimigos = S.inimigos.map((o) => (o === A ? M3 : o)); }); caso('outra lista de monstros (do mesmo tamanho) entre dois tiros: lida de novo', { feridos: f, lista: 0 }, [M3]); }
    { const f = listaMuda(() => { S.inimigos.push(M3); }); caso('um monstro a mais na lista entre dois tiros: lido de novo', { feridos: f, lista: 0 }, [M3]); }
    for (const [o, g] of guarda) { for (const k of Object.keys(o)) if (!(k in g)) delete o[k]; Object.assign(o, g); }
    const ruins = casos.filter((q) => !q[1]).map((q) => q[0]);
    ok(ruins.length === 0 && C25.ruinsPrevisto === 0 && C25.ruinsQ === 0 && casos.length > 30, `o tiro sem montar a lista, casos montados (${casos.length}, cada um também pela previsão de antes): ${ruins.length ? 'falharam ' + ruins.join('; ') : casos.map((q) => q[0]).join('; ')}`);
  });
  Math.random = R0; Date.now = D0;
}
marcar(99);
