// O que o Keingeam SABE do jogo, para conversar (André 24/12: "não quero que ele seja uma enciclopédia do jogo... quero que
// ele seja humano, mas que ele tenha um conhecimento"). Três regras:
// 1. Tudo sai dos dados de hoje (shared/dados.js), nunca de texto fixo: mudou a regra do jogo, mudou a resposta.
// 2. Fala como jogador: uma ideia por resposta, sem lista e com número redondo ("uns 20", "lá pro 46").
// 3. Sabe bem o que já viveu (dungeon e boss que venceu, o que é do nível dele); do que está muito acima só ouviu falar, e às
//    vezes não sabe. Nunca afirma o que não está nos dados.
// saber(n, ele, antes) -> { tema, id, falas } ou null (não é pergunta de jogo). ele = { nivel, cla: {nv}, viveu: {dungeon, boss} }
import { DROPS, TIPOS_INIMIGO, ITENS, RECEITAS, RECEITA_ESTACAO, MINA, CACA, DUNGEONS, BOSSES_MUNDO, CIDADE, CLA, LOJA, MAPA_CLAREIRA, REFORCO, CATALISADOR, MESA_PASSES, GUILDA, DIARIAS, RARIDADES, PAGINA_PRECO, naZonaInicial } from './dados.js';
import { limpa } from './keingeam-entende.js';

const sem = (s) => limpa(s).nu, min = (s) => String(s).charAt(0).toLowerCase() + String(s).slice(1);
const e2 = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
const uns = (n) => { if (n === 1000) return 'uns mil'; const p = n < 20 ? 1 : n < 100 ? 5 : n < 1000 ? 50 : 100; return `uns ${(Math.round(n / p) * p).toLocaleString('pt-BR')}`; };
const fem = (s) => /^(fenda|toca|forja|ilha)\b/i.test(s), na = (s) => (/^terras/i.test(s) ? 'nas ' : fem(s) ? 'na ' : 'no ') + s, da = (s) => (fem(s) ? 'da ' : 'do ') + s;
const PERTO = 4; // níveis acima do dele que ele ainda conhece bem

// ---- drops: que bicho comum dá o quê (o que mais dá primeiro) ----
const COMUNS = ['puglin', 'lobo', 'imp', 'golem_pedra', 'golem', 'maw'];
const quemDa = (k) => COMUNS.map((b) => [b, DROPS[b]?.mat?.[k]?.[0] || 0]).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]).map(([b]) => b);
const bicho = (b) => TIPOS_INIMIGO[b].nome;
// nome que o jogador usa -> chave do item
const COISAS = [
  ['couro', /\bcouros?\b/], ['tecido', /\btecidos?\b|\bpanos?\b/], ['fragmento', /\bfragmentos?\b/], ['carne', /\bcarnes?\b(?! assad)/], ['selo_partido', /\bselos? partidos?\b/],
  ['barra_ferro', /\bbarras? de ferro\b/], ['barra_aco', /\b(barras? de )?aco\b/], ['barra_cobre', /\bbarras? de cobre\b/], ['carvao', /\bcarvao\b/],
  ['minerio_ferro', /\b(minerios? de )?ferro\b/], ['minerio_cobre', /\b(minerios? de )?cobre\b/], ['cristal', /\bcrista(l|is)\b(?!.*\b(dungeon|coracao)\b)/], ['pedra', /\bpedras?\b/], ['lenha', /\b(lenha|madeira)\b/],
  ...['espada', 'cajado', 'colar', 'botas', 'capa', 'calca', 'peitoral'].map((k) => [k, new RegExp(`\\b${k.replace(/s$/, '')}s?\\b`)]), ['chapeu', /\b(capacete|elmo|chapeu)\b/], ['pocao_mana', /\bpoc(ao|oes) de mana\b/], ['pocao', /\bpoc(ao|oes)\b/],
];
const coisaEm = (n) => COISAS.find(([, re]) => re.test(n))?.[0] || null;

// ---- lugares: o campo mais perto dá o nome da terra ("(Vael)") e o nível de lá ----
const CAMPOS = CACA.filter((c) => !Object.values(BOSSES_MUNDO).some((b) => c.nome.startsWith(b.nome)));
const terraDe = (c) => c.nome.match(/\(([^)]*)\)/)?.[1] || 'Clareira';
const pertoDe = (x, z) => CAMPOS.reduce((m, c) => (Math.hypot(c.x - x, c.z - z) < Math.hypot(m.x - x, m.z - z) ? c : m));
const pra = (terra) => (terra === 'Clareira' ? 'perto da Clareira' : terra === 'Juncal' ? 'perto do Juncal' : terra.startsWith('Ilha') ? `na ${terra}` : `em ${terra}`);
const TERRAS = [[/\bilha do meio\b|\bilha\b/, 'Ilha do Meio'], [/\bvael\b/, 'Vael'], [/\baurora\b/, 'Aurora'], [/\bilha leste\b/, 'Ilha Leste'], [/\bclareira\b/, 'Clareira'], [/\bjuncal\b/, 'Juncal']];
const veiosDe = (tipo) => MINA.filter((m) => m.tipo === tipo).map((m) => ({ m, campo: pertoDe(m.x, m.z), segura: naZonaInicial(m.x, m.z) }));
function minaPara(tipo, nivel) {
  const c = veiosDe(tipo); if (!c.length) return null; const v = c.map((x) => x.m);
  const melhor = c.reduce((a, b) => (Math.abs(b.campo.nivel - nivel) < Math.abs(a.campo.nivel - nivel) ? b : a));
  return { terra: terraDe(melhor.campo), segura: c.some((x) => x.segura), grande: v.filter((m) => /mina/i.test(m.nome)).sort((a, b) => b.veios - a.veios)[0]?.nome };
}

// ---- dungeons e bosses pelo nome (as palavras do nome que só ele tem) ----
const PALAVRAS = (s) => sem(s).split(/[\s-]+/).filter((w) => w.length > 3 && !['toca', 'coracao', 'velha', 'dragao', 'colosso', 'santuario', 'forja', 'garra', 'cristal', 'ferro', 'chifre'].includes(w));
const DG = DUNGEONS.map((d) => ({ d, re: new RegExp(`\\b(${[sem(d.nome), ...PALAVRAS(d.nome)].join('|')})\\b`) }));
const BOSS = Object.entries(BOSSES_MUNDO).map(([id, b]) => ({ id, b, re: new RegExp(`\\b(${[sem(b.nome), ...(b.dg ? [] : [sem(b.titulo).replace(/^(o|a) /, '')]), ...PALAVRAS(b.nome)].join('|')})\\b`) }));
const bossDa = (d) => { const id = d.corrida.ondas?.find((o) => o.chefe)?.chefe; return id ? BOSSES_MUNDO[id] : null; };
const bichosDa = (d) => { const s = {}; for (const o of d.corrida.ondas || []) for (const [b, q] of o.m || []) s[b] = (s[b] || 0) + q; return Object.entries(s).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([b]) => bicho(b)); };

function dungeon(d, n, ele) {
  const nv = d.corrida.nivel, foi = ele.viveu?.dungeon?.[d.id], b = bossDa(d), longe = nv > ele.nivel + PERTO, id = d.id;
  if (/\bpasse\b|\bentrar\b|\bentra\b/.test(n)) return { id, falas: [`Precisa do passe. Dá pra fazer na ${MESA_PASSES.estacao}, com ${e2(Object.keys(d.passe.usa).slice(0, 2).map((k) => min(ITENS[k].nome)))} e mais umas coisas.`, `O passe tu faz na ${MESA_PASSES.estacao}. Vai bastante ${min(ITENS[Object.keys(d.passe.usa)[0]].nome)}, já vai juntando.`] };
  if (/\b(drop\w*|cai|da o que|vem|bau|recompensa|vale)\b/.test(n)) { const R = d.corrida.reliquias || {}; return { id, falas: longe ? [`Não sei direito, nunca fui. É lá pro ${nv}.`] : [`Vem equipamento no baú e, com sorte, uma relíquia ${R.lendaria ? 'épica ou até lendária' : 'épica'}.`, `O baú dá equipamento. Relíquia ${R.lendaria ? 'boa' : 'épica'} é bem mais difícil de vir.`] }; }
  if (/\bboss\b|\bchefe\b/.test(n) && b) return { id, falas: longe ? [`Dizem que é o ${b.nome}, mas nunca cheguei lá.`] : [`É ${b.nome}. ${foi ? 'Já derrubei, dá trabalho.' : 'Fica no fim, dá trabalho.'}`] };
  if (!foi && /\bja\b/.test(n)) return { id, falas: [`Ainda não. É lá pro nível ${nv}, ${longe ? 'tô longe' : 'quero ir com time'}.`, `Nunca fui, acredita? É pra uns ${nv}.`] };
  if (foi) return { id, falas: [`Já fiz. É pra uns ${nv}, muito ${bichosDa(d)[0]} no caminho e ${b?.nome || 'o boss'} no fim.`, `Essa eu conheço! Vai de time, lá pro nível ${nv}. O ${b?.nome || 'boss'} é que pega.`] };
  if (longe) return { id, falas: [`Essa eu nunca fui, é lá pro nível ${nv}.`, `Só ouvi falar. É pra nível ${nv}, tô longe ainda.`] };
  return { id, falas: [`É pra nível ${nv} mais ou menos. Leva time que tem bastante ${bichosDa(d)[0]}.`, `Dá pra ir no ${nv}. No fim tem ${b?.nome || 'um boss'}, sozinho é ruim.`] };
}
function boss({ id, b }, n, ele) {
  const foi = ele.viveu?.boss?.[id], longe = b.nivel > ele.nivel + PERTO, onde = b.dg ? `no fim ${da(b.regiao)}` : `lá ${na(b.regiao)}`;
  if (/\b(drop\w*|cai|solta|vale)\b/.test(n)) return { id, falas: longe ? ['Não sei te dizer, nunca derrubei esse.'] : b.drop?.mitico ? ['Cai runa e selo bom. Mítico até pode cair, mas eu não contava com isso.', 'Vale pelas runas e selos. Mítico é sorte grande.'] : ['Cai equipamento e selo ou runa. Nada de outro mundo.'] };
  if (foi) return { id, falas: [`Já derrubei esse! Fica ${onde}, nível ${b.nivel}.`, `${b.nome}? Já caiu na minha mão kk fica ${onde}.`] };
  if (longe) return { id, falas: [`Esse é nível ${b.nivel}, nem chego perto ainda kk`, `Fica ${onde}, mas é nível ${b.nivel}. Nunca encarei.`] };
  return { id, falas: [`Fica ${onde}. É nível ${b.nivel}, vai preparado.`, `Nível ${b.nivel}, ${onde}. Melhor ir acompanhado.`] };
}

// ---- criar item ----
function criar(k, ele) {
  const R = RECEITAS[k]; if (!R) return null;
  const est = { fornalha: 'na fornalha', bigorna: 'na bigorna', bancada: 'na bancada', fogao: 'no fogão' }[RECEITA_ESTACAO(R)] || 'na oficina', usa = Object.keys(R.usa).map((x) => min(ITENS[x].nome));
  return { id: k, falas: [`Faz ${est}, com ${e2(usa)}. A quantidade eu não lembro de cabeça.`, `É ${est}. Vai ${e2(usa)}.`] };
}
function ondeAcha(k, ele, n = '') {
  const V = { minerio_ferro: 'ferro', minerio_cobre: 'cobre', cristal: 'cristal', pedra: 'pedra' }[k];
  if (V) {
    const T = TERRAS.filter(([re]) => re.test(n)).at(-1)?.[1];
    if (T && /\btem\b/.test(n)) return { id: k, falas: veiosDe(V).some((x) => terraDe(x.campo) === T) ? [`Tem sim, ${pra(T)} dá pra achar.`, 'Tem, mas não é em todo canto. Dá uma volta que acha.'] : [`Que eu saiba, ${pra(T)} não tem.`] };
    const m = minaPara(V, ele.nivel); if (!m) return null; const nome = V === 'ferro' ? 'Ferro' : V === 'cobre' ? 'Cobre' : V === 'pedra' ? 'Pedra' : 'Cristal';
    if (m.segura) return { id: k, falas: [`${nome} tem perto da cidade inicial mesmo, é só levar a picareta.`, `${nome} é fácil, tem veio na área inicial.`] };
    return { id: k, falas: [`${nome} só fora da área inicial. Eu procuro ${pra(m.terra)}, mas lá é risco, hein.`, m.grande ? `Tem veio ${pra(m.terra)}. Mina grande mesmo é a ${m.grande}.` : `Tem veio ${pra(m.terra)}. Cuidado que lá tem gente da outra raça.`] };
  }
  if (k === 'lenha') return { id: k, falas: ['Machado e árvore, qualquer mato tem.', 'Corta árvore que vem. É a coisa mais fácil do jogo.'] };
  const q = quemDa(k);
  if (q.length) { const nome = ITENS[k].nome; return { id: k, falas: [`${nome}? ${bicho(q[0])} é o que mais dá.`, `Caça ${bicho(q[0])}${q[1] ? ` ou ${bicho(q[1])}` : ''} que cai.`] }; }
  if (k === 'selo_partido') return { id: k, falas: ['Isso cai de chefe, mas não é toda vez.', 'Chefe de campo solta de vez em quando.'] };
  return null;
}

// ---- cidade ----
const PREDIOS = Object.entries(CIDADE.predios).map(([k, p]) => [k, p, sem(p.nome)]).sort((a, b) => b[2].length - a[2].length);
const GIRIA = [[/\bferreiro da cidade\b/, 'ferraria'], [/\bloja da cidade\b|\bvendinha\b/, 'venda'], [/\bcasa d[eo] comercio\b/, 'comercio'], [/\bpedreira\b/, 'pedreira'], [/\btotem da cidade\b/, 'totem']];
const nomeP = (k) => min(CIDADE.predios[k].nome);
const FUNCAO = { ferreiro: 'é o ferreiro: conserta e compra equipamento', loja: 'é a loja da cidade', cavalo: 'é onde compra o cavalo' };
function predio(k, n) {
  const p = CIDADE.predios[k], era = p.era || 1, id = k;
  if (/\b(custa|preco|precisa|gasta|material|quanto)\b/.test(n)) { const m = Object.keys(p.custo || {}); return m.length ? { id, falas: [`Vai ${e2(m.map((x) => (x === 'tecido' ? 'tecido' : x)))}. Quantidade eu olho na hora.`, `Pede ${e2(m)}, coisa que tu junta caçando e coletando.`] } : null; }
  if (p.farm) return { id, falas: [`${p.nome} rende ${e2(Object.keys(p.farm).slice(0, 2).map((x) => min(ITENS[x].nome)))}, o pessoal da cidade trabalha sozinho.`] };
  if (p.funcao) return { id, falas: [`${p.nome} ${FUNCAO[p.funcao] || 'é um serviço da cidade'}.${era > 1 ? ` Abre na ${CIDADE.eras[era].nome}.` : ''}`] };
  if (k === 'comercio') return { id, falas: ['A Casa do Comércio junta leilão, alquimista e Guilda no mesmo lugar. Vale muito.'] };
  return { id, falas: [era > 1 ? `${p.nome} só abre quando a cidade vira ${CIDADE.eras[era].nome}.` : `${p.nome} dá pra levantar logo no começo.`] };
}
function era(n, ele) {
  const E = CIDADE.eras, alvo = E.findIndex((x, i) => i > 1 && x && new RegExp(`\\b(${sem(x.nome)}|era ${i}|nivel ${i})\\b`).test(n) && !(x.nome === 'Cidade' && !/\bvirar cidade\b/.test(n))), de = alvo > 0 ? alvo - 1 : Math.min(E.length - 2, Math.max(1, ele.cla?.nv || 1)), s = E[de]?.subir;
  if (!s) return null;
  return { id: `era${de + 1}`, falas: [`Pra virar ${E[de + 1].nome} precisa de umas ${s.casas} casas e uns prédios, tipo ${e2(s.predios.slice(0, 2).map(nomeP))}.`, `Faz casa primeiro, umas ${s.casas}, e depois ${e2(s.predios.slice(0, 2).map(nomeP))}. O resto o painel mostra.`] };
}

const P_ONDE = /\b(onde|cade|aonde|qual lugar|que lugar|de onde|em que|qual bicho|que bicho|qual monstro|que monstro|quem|como (consigo|pego|acho|arranjo|arrumo|arruma|consegue|pega|acha|farmo|junto)|dropa|drop|cai|solta|sabe se tem|acha)\b/;
const P_COMO = /\b(como (que )?(eu )?(faz|faco|fazer|crio|cria|craft\w*|forjo|se faz)|receita|precisa (de que|pra fazer)|faz com o que|do que (e|eh) feit\w|o que (precisa|vai|usa))\b/;
const P_PRECO = /\b(quanto (custa|e|ta|sai|que e|que custa)|preco|e caro|ta caro|custa caro|custa quanto|quanto .{0,12}cobra)\b/;
const PERGUNTA = /\?|\b(onde|cade|como|qual|quais|quanto|quando|quem|que|sabe|conhece|ja (foi|fez|matou|derrubou|enfrentou)|e bo[ma]|vale a pena|da pra|tem|serve|custa|preco|dropa|drop)\b/;

// a resposta de jogador, ou null quando não é pergunta sobre o jogo. antes = { tema, id } da resposta anterior (seguimento)
export function saber(texto, ele, antes = null) {
  const L = limpa(texto), n = L.nu.replace(/\bo que (cai|sai) d(o|a|os|as|e)\b/, 'o que dropa d$2'); if (!PERGUNTA.test(L.n) || /\bme ferro\b/.test(n)) return null; // "só me ferro" não é minério
  const de = (tema, r) => (r ? { tema, ...r } : null);
  // dungeon ou boss pelo nome; e a pergunta seguinte sem repetir o nome ("e o boss?", "que nível?", "o que dropa lá?")
  const D = DG.find((x) => x.re.test(n)); if (D) return de('dungeon', dungeon(D.d, n, ele));
  const B = BOSS.find((x) => x.re.test(n)); if (B) return de('boss', boss(B, n, ele));
  // hora do boss: volta de tantas em tantas horas depois de cair, ele sabe por alto
  if (/\bboss(es)?\b/.test(n) && /\b(que horas|quando|quanto tempo|horario|demora)\b/.test(n) && /\b(nasce\w*|volta|spawna|aparece|renasce|vem)\b/.test(n)) { const [min0] = Object.values(BOSSES_MUNDO).find((b) => !b.dg).volta; return de('boss', { id: 'hora', falas: [`Hora certa não tem. Depois que cai, demora umas ${min0} horas pra voltar.`, `Umas ${min0} horas depois que matam. Eu nunca acerto a hora kk`] }); }
  if (antes && n.split(' ').length <= 6 && !coisaEm(n) && /\b(boss|chefe|nivel|passe|la|nela|nele|ela|ele|essa|esse|dela|dele|dropa|drop|cai)\b/.test(n) && !/\b(voce|tu|seu|teu)\b/.test(n)) {
    const d = antes.tema === 'dungeon' && DUNGEONS.find((x) => x.id === antes.id), b = antes.tema === 'boss' && BOSS.find((x) => x.id === antes.id);
    if (d) return de('dungeon', /\bnivel\b/.test(n) ? { id: d.id, falas: [`Lá pro ${d.corrida.nivel}.`, `Uns ${d.corrida.nivel} pra ir tranquilo.`] } : dungeon(d, n, ele));
    if (b) return de('boss', /\bnivel\b/.test(n) ? { id: b.id, falas: [`É ${b.b.nivel}.`] } : boss(b, n, ele));
  }
  if (/\b(dungeon|dungeons|masmorra)\b/.test(n) && /\b(qual|quais|que|boa|melhor|meu nivel|no \d+)\b/.test(n) && !/\b(como|passe)\b/.test(n)) {
    const nv = +(n.match(/\b(\d{1,3})\b/)?.[1] || ele.nivel), d = DUNGEONS.filter((x) => x.corrida.nivel <= nv + 2).at(-1) || DUNGEONS[0];
    return de('dungeon', { id: d.id, falas: [`Nesse nível eu iria ${na(d.nome)}.`, `${d.nome}, lá pro ${d.corrida.nivel}. ${ele.viveu?.dungeon?.[d.id] ? 'Já fiz, é boa.' : 'Mas vai de time.'}`] });
  }
  if (/\bpasse\b/.test(n) && /\b(como|onde|faz|faco|consigo|compra)\b/.test(n)) return de('dungeon', dungeon(DUNGEONS.filter((x) => x.corrida.nivel <= ele.nivel + 2).at(-1) || DUNGEONS[0], 'passe', ele));
  // reforço e evolução
  if (/\b(reforc\w+|refin\w+)\b/.test(n) && /\b(como|vale|falha\w*|chance|risco|ate|maximo|perde|quebra|quanto)\b/.test(n)) return de('reforco', { id: 'reforco', falas: [`Até o +${REFORCO.seguro} costuma ir. Depois falha cada vez mais.`, `Se falhar volta um, mas não passa pra baixo do +${REFORCO.seguro} depois que chega nele. Vai com calma no ouro.`, `Peça comum nem reforça. ${RARIDADES[1].nome} já vai até o +${REFORCO.max[1]}.`] });
  { const r = /\bmitic\w\b/.test(n) ? 4 : /\blendari\w\b/.test(n) ? 3 : /\bepic\w\b/.test(n) ? 2 : /\brar[oa]\b/.test(n) ? 1 : 0;
    if (r && /\b(como|onde|consigo|pego|faz|faco|dropa|evolu\w+|cai|chance)\b/.test(n)) return de('raridade', { id: `r${r}`, falas: r === 4 ? ['Mítico? Boss do mundo pode dar, mas é raríssimo. Eu nunca contei com isso.', `Evoluindo ${min(RARIDADES[3].nome)} com runa ou selo mítico. Só que achar isso é que é difícil.`] : [`Evoluindo a peça: runa pra arma, selo pra armadura, tudo ${min(RARIDADES[r].nome)}. E pode falhar.`, `Eu junto runa e selo destruindo equipamento que não uso, aí evoluo.`] }); }
  if (/\b(selos?|runas?)\b/.test(n) && P_ONDE.test(n)) return de('raridade', { id: 'selo', falas: ['Destruindo equipamento. Quanto melhor a peça, melhor o que sai.', `Sai de peça destruída. A alquimista também junta ${CATALISADOR.sintese.custo[2].n} e tenta fazer uma melhor.`] });
  // cidade e clã
  if (/\b(cidade|cla|era|vila|capital|aldeia)\b/.test(n) && /\b(subir|sobe|subo|evolu\w+|virar|vira|proxima era|passar (de|pra)|crescer)\b/.test(n)) return de('cidade', era(n, ele));
  if (/\b(fundar?|fundo|funda|criar?|crio|abrir|abro) .*\bcla\b/.test(n)) return de('cidade', { id: 'fundar', falas: [`No nível ${CLA.fundarNv} já dá pra fundar o teu.`, `Só chegar no ${CLA.fundarNv}. Junta um ouro antes que cidade gasta.`] });
  { const g = GIRIA.find(([re]) => re.test(n)), p = g ? g[1] : PREDIOS.find(([, , nome]) => new RegExp(`\\b${nome}\\b`).test(n))?.[0]; if (p && /\b(serve|pra que|faz|abre|libera|constru\w+|custa|precisa|vale|quando|como|quanto)\b/.test(n)) return de('cidade', predio(p, n)); }
  // preço
  if (/\bmochila\b/.test(n) && (P_PRECO.test(n) || /\b(como|onde) .*\b(compr\w+|aument\w+|pego|consigo)\b/.test(n))) return de('preco', { id: 'mochila', falas: [`A segunda página sai ${uns(PAGINA_PRECO[1])} de ouro. As outras são bem mais caras.`, `${uns(PAGINA_PRECO[1])} de ouro a primeira que tu compra, direto na mochila mesmo.`] });
  if (/\b(cavalo|montaria)\b/.test(n) && /\b(quanto|preco|caro|onde|como|compr\w+|consigo|pego)\b/.test(n)) return de('preco', { id: 'cavalo', falas: [`Compra no estábulo de uma cidade, ${uns(CIDADE.estabulo.preco)} de ouro.`, `Cidade que tem estábulo vende. Sai ${uns(CIDADE.estabulo.preco)} de ouro.`] });
  if (/\b(pra que|para que|serve|que faz)\b/.test(n) && /\b(runas?|selos?)\b/.test(n)) return de('raridade', { id: 'serve', falas: ['Serve pra subir a raridade do equipamento. Guarda as boas.', 'Pra evoluir a peça. Rara pra épica, épica pra lendária, por aí.'] });
  const k = coisaEm(n), naLoja = k && LOJA.find((x) => x.k === k);
  if (k && (P_PRECO.test(n) || (/^pocao/.test(k) && /\b(onde|como|compr\w+|vende|faz|faco)\b/.test(n))) && naLoja) { const v = naLoja.preco + (naLoja.porNivel || 0) * (naLoja.porNivel ? ele.nivel : 0); return de('preco', { id: k, falas: [`Na loja sai ${uns(v)} de ouro${naLoja.porNivel ? ', vai subindo com o nível' : ''}.`, `${uns(v).replace(/^u/, 'U')} de ouro na loja${naLoja.r === 0 ? ', mas é peça comum' : ''}.`] }); }
  if (k && P_PRECO.test(n)) return de('preco', { id: k, falas: ['Olha no leilão, o preço muda todo dia.', 'Depende de quem tá vendendo. Vê no leilão.'] });
  // criar e achar
  if (k && RECEITAS[k] && (P_COMO.test(n) || (/^barra_|^carvao$/.test(k) && P_ONDE.test(n)))) return de('criar', criar(k, ele));
  if (k && (P_ONDE.test(n) || /\btem\b.*\b(perto|aqui|la|ilha|vael)\b/.test(n))) { const r = ondeAcha(k, ele, n) || (naLoja ? { id: k, falas: ['A loja vende a comum. Boa mesmo é a que cai ou a que tu evolui.', 'Cai de monstro, ou tu mesmo faz. A da loja é só pra começar.'] } : null); if (r) return de('achar', r); }
  // onde caçar / upar no nível tal
  if (/\b(onde|qual campo|que campo|melhor lugar|melhor campo|lugar bom)\b/.test(n) && /\b(cac\w+|upar|upo|farm\w*|grind\w*|xp|nivel|campo)\b/.test(n) && !/\bta\b/.test(n)) {
    const nv = +(n.match(/\b(\d{1,3})\b/)?.[1] || ele.nivel), c = CAMPOS.reduce((m, x) => (Math.abs(x.nivel - nv) < Math.abs(m.nivel - nv) ? x : m));
    return de('campo', { id: c.id, falas: [`Nível ${nv}? Vai de ${bicho(c.bicho)} ${pra(terraDe(c))}.`, `Tem um campo de ${bicho(c.bicho)} ${pra(terraDe(c))} que é nessa faixa.`] });
  }
  // onde fica quem atende
  { const S = [[/\balquimista|alquimia\b/, 'alquimia'], [/\bleilao\b/, 'leilao'], [/\bguilda\b/, 'guilda'], [/\b(resetar|reset|instrutor)\b/, 'resetar']].find(([re]) => re.test(n));
    if (S && /\b(onde|aonde|cade|como|quando|qual nivel|que nivel)\b/.test(n)) {
      if (S[1] === 'guilda' && /\b(nivel|quando)\b/.test(n)) return de('onde', { id: 'guilda', falas: [`A Guilda abre no nível ${GUILDA.nivel}.`] });
      const vila = MAPA_CLAREIRA.npcs.some((x) => x.funcao === S[1] && Math.hypot(x.x, x.z) < 40);
      if (vila) return de('onde', { id: S[1], falas: ['Na Clareira tem. E em cidade com Casa do Comércio também.', 'Clareira, ou numa Casa do Comércio que tiver mais perto.'] });
      if (CIDADE.predios.comercio.npcs.some(([f]) => f === S[1])) return de('onde', { id: S[1], falas: ['Na Casa do Comércio, qualquer cidade que tenha uma serve.', 'Procura uma cidade com Casa do Comércio, fica lá dentro.'] });
    } }
  if (/\bdiarias?\b/.test(n) && /\b(quando|nivel|libera|abre|como)\b/.test(n)) return de('onde', { id: 'diaria', falas: [`As diárias abrem no nível ${DIARIAS.nivel}.`] });
  return null;
}
// perguntou do jogo e ele não sabe: admite, como gente
export const ASSUNTO_JOGO = /\b(drop\w*|dungeon|boss|minerio|item|itens|craft\w*|npc|quest|skill|raid|pack|packs|navio|totem|leilao|pvp|arena|insignia\w*|nevoa|pesca\w*|horta|receita)\b/;
