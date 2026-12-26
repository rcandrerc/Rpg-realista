// Keingeam: ENTENDER o que o jogador escreveu (André 24/12: simulado de conversas, ferramentas/keingeam/conversas.mjs).
// Duas partes: limpa() deixa o recado do celular em português inteiro (vc -> voce, oq -> o que, letra repetida, palavrão de
// enfeite) e ANTES/DEPOIS são as situações novas, lidas antes e depois das de sempre (INTENCOES em keingeam.js). As falas de
// cada situação ficam em shared/keingeam-conversas.js. Situação nova: uma linha aqui, as falas lá e casos no simulado.
import { PALAVRAS_EXEMPLOS } from './keingeam-exemplos.js';
const semAcento = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const ABREVIA = {
  vc: 'voce', ce: 'voce', cê: 'voce', vcs: 'voces', oq: 'o que', q: 'que', pq: 'por que', porque: 'por que', n: 'nao', nn: 'nao', num: 'nao', hj: 'hoje', tb: 'tambem', tbm: 'tambem', mt: 'muito', mto: 'muito', mta: 'muita', mts: 'muitos',
  esta: 'ta', estou: 'to', estava: 'tava', estao: 'tao', tamo: 'estamos', td: 'tudo', tds: 'todos', nd: 'nada', dps: 'depois', agr: 'agora', qnd: 'quando', qnt: 'quanto', qnto: 'quanto', qnts: 'quantos', qts: 'quantos', qto: 'quanto', qm: 'quem', cmg: 'comigo', ctg: 'contigo',
  msm: 'mesmo', mlr: 'melhor', vlw: 'valeu', obg: 'obrigado', blz: 'beleza', eh: 'e', ne: '', pra: 'pra', para: 'pra', pro: 'pro', cade: 'cade', kd: 'cade', msg: 'mensagem', fds: 'fim de semana', sdd: 'saudade', sdds: 'saudade', lvl: 'nivel', level: 'nivel', nv: 'nivel',
  vamo: 'vamos', vms: 'vamos', bag: 'mochila', bolsa: 'mochila', inventario: 'mochila', gold: 'ouro', pt: 'time', party: 'time', ss: 'sim', aham: 'sim', uhum: 'sim', arram: 'sim', dg: 'dungeon', lek: 'mano', pfv: 'por favor', pf: 'por favor', tmb: 'tambem', oie: 'oi', oii: 'oi', opaa: 'opa', eai: 'eae', iae: 'eae', aew: 'eae',
  dungeom: 'dungeon', ferrovelho: 'ferro velho', clan: 'cla', guild: 'cla', xp: 'xp', nois: 'nos', sera: 'sera', trampo: 'trabalho', trampando: 'trabalhando', trampar: 'trabalhar', role: 'role', rlx: 'relaxa', slk: '', veyr: '',
};
const ENFEITE = /\b(caralho|caraio|krl|crl|carai|porra|puta que pariu|pqp|puta merda|cacete|ne|tipo assim|por favor)\b/g;
const CHAMA = /^(mano|cara|ei|ow|o|rapaz|homi|homem|irmao|velho|vei|fi|filho|parceiro|amigo|nando|fernando|keingeam|kein|perobo|oxe|oxente|ah|ai|entao|aff|eita|poxa|po|hein|e ai|eae)[\s,]+/;
const FIM = /[\s,]+(mano|cara|rapaz|irmao|velho|vei|parceiro|nando|fernando|keingeam|kein|perobo|brother|bro|kk+|haha\w*|rs+|hein|ein|viu|visse|pow)$/;

// o recado em português inteiro, sem acento, sem enfeite: { n: tudo, nu: sem chamar nem risada no fim, xingou: tinha palavrão de enfeite }
export function limpa(texto) {
  let t = semAcento(texto).replace(/([a-jl-z])\1{2,}/g, '$1').replace(/[“”"*_~]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/[a-z]+/g, (w) => (Object.hasOwn(ABREVIA, w) ? ABREVIA[w] : w)).replace(/\be ai\b/g, 'eae').replace(/\bpor por que\b/g, 'por que');
  const semX = t.replace(ENFEITE, ' ').replace(/\s+([?!.,])/g, '$1').replace(/\s+/g, ' ').trim();
  const semRi = semX.replace(/(^|\s)(k{2,}|(ha|he|rs|ks){2,}\w*|rs+)(?=[\s?!.,]|$)/g, ' ').replace(/\s+/g, ' ').trim(), n = /[a-z0-9]/.test(semRi) ? semRi : semX; // risada junto de frase não é o assunto
  let nu = n; for (let i = 0; i < 4; i++) nu = nu.replace(/[?!.,;:\s]+$/, '').replace(FIM, '').replace(CHAMA, '').trim();
  return { n, nu: nu || semX, xingou: semX.length < t.length && /caralho|caraio|krl|crl|carai|porra|puta|pqp|cacete/.test(t) };
}

const VC = '(voce|tu)';
const R = (s) => new RegExp(s.replace(/VC/g, VC));
// [situação, regra, só quando...]. nu = recado limpo; n = com pontuação. Ordem importa: a primeira que bate ganha.
// respostas e desabafos: com interrogação são pergunta sobre ELE ("ta de boa?"), não valem
export const SEM_PERGUNTA = new Set(['respBem', 'respMal', 'respNivel', 'contaBom', 'contaRuim', 'raiva', 'feliz', 'triste', 'cansado', 'sono', 'fome', 'planoEu', 'conta', 'boaSolta']);
export const ANTES = [
  // ---- rodada 4 ----
  ['triste', R('\\bmeu (casamento|namoro|noivado) (\\w+ )?(acabou|acabando|terminou|terminando|por um fio)\\b')],
  ['contaRuim', R('^desde (ontem|cedo|hoje|segunda|domingo|sabado)$')],
  ['oi', R('^(fala|salve|diga|eae),? (campeao|chefe|lenda|craque|patrao|guerreiro|meu rei)\\b')],
  ['eTu', R('^e (o|a|os|as) (teu|tua|teus|tuas|seu|sua)$')],
  ['comoAssim', R('\\bfala (em portugues|direito|minha lingua)\\b')],
  ['bug', R('\\b(meu|minha) (item|ouro|espada|cajado|arma|armadura|elmo|bota|capa|cavalo|montaria|barco|runa|missao) (sumiu|desapareceu|evaporou)\\b')],
  ['esposa', R('\\bVC (ja )?(casou|e casado|ta casado|casado) (faz |ha |tem )?(quanto tempo|muito tempo|quantos anos)\\b')],
  ['carinho', R('\\bse precisar( de mim| de algo)?,? (eu )?(to aqui|me chama|e so chamar)\\b|\\bpode contar comigo\\b')],
  ['serio', R('^(so isso|so isso mesmo|nao me diga|ta de brincadeira( comigo)?)$')],
  ['medico', R('\\b(retorno|consulta|exame) (no|com o|do) (medico|cardiologista|ortopedista|doutor)\\b')],
  ['doente', R('\\b(pronto socorro|pressao (ta |subiu|alta)|de gesso)\\b')],
  ['jaVolto', R('\\b(entregador|motoboy|a comida chegou|minha pizza chegou)\\b')],
  // ---- rodada 3 ----
  ['ondeTa', R('^em que (ilha|terra|regiao|cidade|canto|campo|lugar) (e que )?VC (ta|anda|esta)$')],
  ['tchau', R('\\b(ja )?(deu|chegou) (a )?minha hora\\b')],
  ['jogoRuim', R('\\bnao aguento mais (farmar|cacar|upar|minerar|esse jogo|morrer)\\b')],
  ['triste', R('\\bninguem (se )?(lembra|liga|gosta|quer saber|sente falta) (de |d|pra )?(mim|eu)\\b')],
  ['bug', R('\\bsumi(u|ram) (com )?(o |a |os |as )?(meu|minha|meus|minhas) (item|itens|ouro|espada|cajado|arma|armadura|elmo|bota|capa|cavalo|barco|runa|pack|missao)\\b')],
  ['naoSei', R('^quem (inventou|descobriu|criou|escreveu|pintou|compos) (?!esse jogo|o jogo|VC|teu|tua|seu|sua)')],
  ['morriEu', R('\\b(lobo|lobos|golem|golens|boss|dragao|imp|imps|maw|maws|bicho|bichos|geada|geadas) (\\w+ )?me (comeu|comeram|matou|mataram|amassou|amassaram|moeu|esmagou|engoliu)\\b')],
  ['provoca', R('\\b(te ensino|vou te ensinar|aprende) (a jogar|comigo|como (se )?joga)\\b')],
  ['relaxa', R('^(tranquilo|de boa|suave|beleza)?[ ,]*sem pressa( nenhuma)?$')],
  ['botQ', R('\\b(falando|conversando|to) (com|contra) (um |uma )?(computador|maquina|robo|programa|bot|ia)\\b')],
  // ---- rodada 2 do simulado (25/12): gíria que caía na situação errada ----
  // desespero de verdade ("quero morrer", "não aguento mais viver"): vem antes de tudo e nunca vira piada; "morrer de rir" não é
  ['desespero', R('\\b(quero|queria|vontade de|penso em|pensando em|pensei em) (me matar|(so )?morrer|sumir do mundo|acabar com (tudo|a minha vida))\\b(?! de| do| da| no| na| pr[ao])|\\bnao (quero|aguento|consigo) mais viver\\b|\\b(vou me matar(?! de| pr[ao])|a vida nao vale|cansei de viver)\\b')],
  ['triste', R('\\b(so |hoje )*(quero|queria|vontade de) (so )?(sumir|chorar|ficar quieto|ficar sozinho)\\b|\\b(borocoxo|na fossa|na bad|cabisbaixo|pra la de triste|sem chao|coracao partido|pe na bunda|levei um fora)\\b')],
  ['raiva', R('\\b(to|tou|fiquei|tava|ando) (muito |bem |tao )?(puto|p da vida|pistola|virado no (jiraya|diabo|cao)|revoltado|indignado)\\b')],
  ['botQ', R('\\b(de verdade ou|programa ou|gente ou|humano ou|pessoa ou)\\b|\\b(claude|programador|andre) (que )?te (fez|criou|programou)\\b|\\bte (fizeram|criaram|programaram)\\b')],
  ['trabalhoHoje', R('\\b(arrancou|tirou|obturou|limpou) (quantos|muitos|algum|muito) (dente|dentes|siso|sisos)\\b|\\b(tem|teve|abre|atende) (\\w+ )?(consulta|consultas|paciente|pacientes|consultorio|clinica) (hoje|ontem|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|cedo)\\b(?!.*\\b(medico|exame)\\b)')],
  ['ateQueHoras', R('\\bquanto tempo (mais )?(VC )?(ainda )?(mais )?(joga|fica|vai (jogar|ficar))\\b|\\bate quando (VC )?(joga|fica)\\b|\\bvai sair que horas\\b')],
  ['jaVolto', R('\\bja (venho|chego|to de volta)\\b|\\bvolto num (instante|minuto)\\b|\\b(rapidinho|dois palito|dois minutos) (que )?(ja )?volto\\b')],
  ['oferece', R('\\b(achei|peguei|dropei|tenho|consegui|sobrou|fiz) (um|uma) .*\\b(tua cara|sua cara|teu estilo|feit[ao] pra (voce|tu|ti)|combina com (voce|tu|contigo))\\b')],
  ['provoca', R('\\bte dou (uma |um )?(surra|pau|sova|coca|cacete|lavada)\\b|\\b(VC )?joga (igual|que nem|feito|como) (a |o )?(minha|meu|uma|um) (vo|avo|voo|mae|tia|bebe|crianca|sobrinh\\w|filh\\w|cachorro|gato)\\b|\\bjoga (com o pe|de olho fechado|dormindo)\\b')],
  ['carinho', R('\\bte amo\\b|\\bte considero\\b|\\bto contigo sempre\\b')],
  ['demorou', R('\\b(me )?(deixa|deixou|deixando|falando|fiquei falando) .{0,10}\\b(sozinho|no vacuo|no vazio|com as paredes)\\b|\\bme deu (um )?(vacuo|gelo)\\b')],
  ['novidade', R('\\bdesembucha\\b|\\bo que (tem|ta tendo|rola|ta rolando) de (novo|bom)\\b|\\bqua(l|is) (e |sao )?as? (boa|novas|novidades?|fofoca)\\b')],
  ['conviteCaca', R('\\b(bora|vamos|partiu) (\\w+ )?(derreter|amassar|moer|passar o rodo|limpar|varrer|fritar|quebrar|detonar|arrebentar)\\b|\\bcola (em mim|comigo)\\b|\\b(eu )?puxo (os |uns )?(mobs?|bichos?|monstros?|lobos?|golens)\\b')],
  ['conviteTime', R('\\b(forma|faz|fecha|monta|bora de|vamos de) (uma |um )?(dupla|duo|trio|squad|quarteto|time)\\b')],
  ['ajuda', R('\\b(to|tou) (tomando|levando) (um|uma) (couro|surra|pau|sova|sacode)\\b|\\b(da um pulo aqui|corre aqui|chega aqui rapido|cola aqui rapido)\\b|\\bo (bagulho|bicho|negocio|trem) (ta|ficou) (feio|pegando|doido)\\b')],
  ['mateiEu', R('\\bpass(ei|amos) (o rodo|o trator|por cima)\\b|\\b(amassei|moi|detonei|fritei|derreti|varri|arrebentei) (o|a|os|as|um|uma|uns|dois|todo|geral|\\d+)\\b')],
  ['forjaRuim', R('\\b(fui|tentei) (dar|botar|colocar|passar|subir|por) (pra |o |a )?(mais|pro mais) \\d+.*\\b(saco|falhou|quebrou|perdi|voltou|sumiu|espaco|beleleu)\\b|\\b(foi pro saco|foi pro beleleu|virou po)\\b.*\\b(forja|reforco|cajado|espada)\\b|\\b(cajado|espada|armadura|elmo|bota|arma) (foi pro saco|foi pro beleleu|virou po)\\b')],
  ['dropEu', R('\\b(arranquei|saquei|descolei|garimpei|veio|pingou|caiu) (um|uma) (\\w+ )?(epic\\w|lendari\\w|mitic\\w|rar\\w|runa|selo|tomo)\\b')],
  ['upeiEu', R('^(ja )?(bati|cheguei|to|entrei) (no|o|nos) \\d{1,3}( hoje| agora| agorinha| finalmente| enfim| ja)*$')],
  ['morriEu', R('\\b(me (pegou|pegaram|acertou|acertaram|apagou|apagaram|deitou|deitaram|finalizou)) (de costas|pelas costas|de surpresa|na covardia|na saida|na estrada|no caminho|parado|afk)\\b|\\bfui (de base|pro saco|pra vala|de arrasta|de americanas)\\b')],
  ['bug', R('\\b(boneco|personagem|heroi|cavalo|barco|carrinho) (\\w+ )?(preso|presa|presos|agarrado|entalado|travado|sumiu|invisivel|voando)\\b|\\b(preso|entalado|agarrado) (na|no|numa|num) (pedra|parede|arvore|chao|casa|cerca|buraco|ponte)\\b')],
  ['lag', R('\\b(engasg\\w+|dando umas? travad\\w+|teleportando|bonecos? pulando|congel(ou|ando) (a tela|tudo|aqui)|tela (congelou|preta|branca))\\b')],
  ['doente', R('\\b(coluna|pescoco|costas|ombro|joelho|lombar|perna|braco) (\\w+ )?(travad\\w|travou|doendo|inchad\\w|fudid\\w|ferrad\\w|me matando)\\b')],
  ['jogoRuim', R('\\b(so )?me (ferro|lasco|fodo|ferrei|lasquei) (nesse|nessa|com esse|com essa|no|na) (drop|boss|jogo|forja|reforco|arena|sorte)\\b|\\b(boss|bicho|mago|guerreiro|skill|golem|dragao) (e |ta |eh )?(muito |mt )?(apelao|apelona|roubado|injusto|quebrado)\\b')],
  ['jogoBom', R('\\b(jogo|combate|mapa|grafico|luta|pvp|arena|dungeon|atualizacao) (ta |e |ficou |anda )(\\w+ )?(lis[oa]|fluid[oa]|delicia|gostos[oa]|redond[oa]|caprichad[oa]|bonit[oa]|sensacional|show|absurd[oa]|um absurdo)\\b')],
  ['clima', R('\\b(granizo|neblina|serracao|trovoada|trovao|trovejando|relampago|ventania|vendaval|alagou|alagad\\w|enchente|mormaco|abafado|esfriou|esquentou o tempo|frente fria|sol de (rachar|matar|lascar))\\b')],
  ['musicaQ', R('\\b(to |tava )?(ouvindo|escutando|curtindo um som|tocando violao|botei pra tocar)\\b')],
  ['academia', R('\\b(flex(ao|oes)|abdominal|abdominais|agachamento|supino|esteira|treino de (perna|braco|peito|costas)|caminhada|pedalei|bati (meu )?recorde na corrida)\\b')],
  ['viagem', R('\\b(voo|embarque|embarcar|embarcando|decolar|pousei|rodoviaria|malas? prontas?|arrumando (a |as )?malas?|pegando estrada|check in)\\b')],
  ['contaRuim', R('\\b(luz|energia|forca) (\\w+ )?(piscou|caiu|acabou|faltou|foi embora|queimou)\\b|\\b(faltou|acabou|caiu|sem) (a )?(luz|energia|agua)\\b')],
  ['plantas', R('\\b(muda|mudas|semente|sementes|adubo|adubou|poda|podou|regando|canteiro|broto|floriu|flores)\\b(?!.*\\b(missao|horta do cla|missoes)\\b)')],
  ['comidaQ', R('\\bVC (come|bebe|toma|almoca|janta) (o )?que\\b|\\b(o que|que) VC (come|toma|bebe) (de|no|na)\\b|\\btoma cafe\\b')],
  ['boaSorte', R('^(arrebenta|detona|manda ver|mete bronca|vai com tudo|quebra tudo|acaba com eles|mostra pra eles)( la| ai| neles)?$')],
  ['tchau', R('\\b(vou|to indo|bora|partiu|fui) (\\w+ )?(capotar|desmaiar|apagar|deitar|me deitar|dormir|pra cama|desligar|nessa|cair na cama|nanar)\\b(?!.*\\bcomo\\b)')],
  ['boaSolta', R('^(que )?(onda|parada|coisa|noticia|vibe) (boa|massa|top|legal)$|\\b(gay|viad\\w+|estranho|feio|brega) mas (ficou |e |ta |ate que ficou )?(show|bom|boa|legal|massa|bonito|top|foda)\\b')],
  ['relaxa', R('\\bsem (estresse|stress|crise|problemas?|neura)\\b')],
  ['comidaEu', R('\\b(comi|comer|comendo|quero|pedi) .*\\bcachorro quente\\b')],
  ['jaVolto', R('\\b(interfone|campainha|telefone) (tocou|tocando|ta tocando)\\b|\\be (ja )?volto$')],
  ['familia', R('\\bsaudades? d[aeo]s? (noss\\w|meu|minha) (vo|avo|mae|pai|irma|irmao|familia)\\b')],
  ['ondeTa', R('^(VC )?(ta|anda) (por|pra) onde\\b')],
  ['provoca', R('\\bVC nao (dura|aguenta|ganha)\\b|\\b(larga|deixa) de ser (frouxo|medroso|covarde|mole)\\b')],
  ['trabalhoHoje', R('\\b(muito|muita|quantos) (canal|canais|extracao|limpeza|paciente|pacientes|siso)\\b.*\\b(hoje|ontem|clinica|consultorio)\\b')],
  ['oi', R('^(bom dia|boa tarde|boa noite|eae|oi|ola|opa)( (meu|minha) \\w+)$')],
  ['ateQueHoras', R('\\b(virar|vira|vai virar) a (noite|madrugada)\\b')],
  ['cachorroComo', R('\\b(cachorro|cachorrinho|dog|velhinho) (ja |ta )?(comeu|comendo|dormiu|dormindo|latindo|passeou|bem)\\b(?!.*\\b(meu|minha|quente)\\b)')],
  ['trabalhoHoje', R('\\b(caso|paciente) (mais )?(dificil|complicado|chato|doido|engracado)\\b')],
  ['conviteTime', R('\\b(espaco|vaga|lugar) (no|pra mim no|em) (teu |seu |meu )?(time|grupo)\\b')],
  ['pedeEu', R('\\btem (\\w+ )?(\\w+) (pra (me dar|dar|emprestar|vender)|sobrando)\\b')],
  ['entraCla', R('\\b(entrar|entro|bota|coloca|aceita|chama|poe) (no|pro|eu no) (teu|seu) cla\\b|\\bme (bota|coloca|aceita|chama|poe) (no|pro) (teu |seu )?cla\\b')],
  ['botQ', R('\\b(quem (ta|e|fica)|tem (alguem|gente|humano|pessoa)) (\\w+ )?(atras|por tras|digitando|controlando|do outro lado)\\b')],
  ['jaVolto', R('\\b(botar|levar|colocar|tirar|jogar) o lixo\\b')],
  ['semGrana', R('\\b(to|tou|ando) devendo\\b')],
  ['raiva', R('\\b(me (irritou|estressou|encheu o saco|tirou do serio|provocou))\\b')],
  ['triste', R('\\b(me sentindo|me sinto|to (me )?achando) (um |uma )?(lixo|merda|bosta|inutil|nada|fracass\\w+|pessimo|horrivel|burro|idiota)\\b')],
  ['contaRuim', R('\\b(internad[oa]|na uti|no soro|desenganad[oa])\\b')],
  ['jogoBom', R('\\b(atualizacao|update|patch) (\\w+ )?(ficou|ta|foi|e) (\\w+ )?(massa|show|bom|boa|top|legal|foda|lind[oa]|otim[oa])\\b')],
  ['forjaRuim', R('\\b(perdi|falh(ou|aram|ei)|errei) .*\\breforcos?\\b|\\b(gastei|queimei|torrei|perdi) .*\\b(runas?|selos?)\\b')],
  ['elogio', R('\\bVC (ta )?jogando (muito|demais|pra caramba|bem)\\b$')],
  ['relaxa', R('^nao foi nada( nao)?$')],
  ['demorou', R('^(VC )?(ta )?(viv[oa]|dormindo|acordad[oa]) ?(ai)?\\??$')],
  ['serio', R('^(fala serio|ta falando serio|nem fudendo|nem ferrando|mentira tua)$')],
  ['tchau', R('^(ate|ate a) (a )?(proxima|logo|breve|mais ver)\\b')],
  ['carinho', R('\\borgulho de (voce|tu|ti)\\b')],
  ['obrigado', R('\\b(fico|to|vou ficar) te devendo\\b|\\bte devo (uma|essa)\\b')],
  ['casaNova', R('\\bcasa nova\\b')],
  ['oi', R('^(fala|diga|salve|chega|bom te ver|eae|eai) (ai |ai,? )?(minha|meu|grande|seu) (joia|querido|lindo|bom|rei|chapa|patrao|consagrado|campeao|nobre|guerreiro|doutor|lenda|princesa|bruto)$')],
  ['lembraQ', R('\\b(VC )?(ainda )?(se )?lembras? (de|do) (mim|eu)\\b|^(VC )?(ainda )?(se )?lembras? (de|do|da|dos|das|que|quando)\\b')],
  ['mora', R('\\bonde (e que )?(VC )?mora\\b|\\bmora (onde|aonde|em que)\\b|\\bde onde (VC )?(e|veio)$|\\bque cidade (VC )?mora\\b')],
  ['humorQ', R('^(VC )?(ta|tava|ficou|anda) (com (raiva|odio)|bravo|brava|puto|chateado|triste|feliz|irritado|bolado|magoado|estressado|de mal|de mau humor|de bom humor)( comigo| hoje| com algo| com alguem)?$|\\b(ta|tava|ficou) (bravo|puto|bolado|chateado|magoado|com raiva|de mal) comigo\\b|(seu|teu) humor')],
  ['conviteTime', R('\\b(me (chama|convida|coloca|bota|poe|add|adiciona) (pro|no|pra o) (time|grupo)|(manda|aceita) (o |meu |um )?(convite|time|grupo)|faz (um )?(time|grupo)|entrar? (no|pro) (meu |teu |seu )?(time|grupo)|(bora|vamos) (fazer|montar) (um )?(time|grupo))\\b')],
  ['comoVai', R('^(eae|oi|ola|opa|fala|salve|bom dia|boa tarde|boa noite)\\b.{0,14}\\b(beleza|suave|tranquilo|de boa|tudo bem|tudo certo|como (ta|vai|tao)|firmeza|na paz)\\b')],
  // ---- seguimento da conversa (curtos) ----
  ['comoAssim', R('^(como assim|nao entendi( nada)?|entendi nada|que|o que|oi|hein|ha|hum) ?\\?$|^(como assim|nao entendi( nada| direito)?|entendi nada|explica( melhor)?|que que e isso)$')],
  ['porQue', R('^(e )?(mas )?por que( nao| sera| isso| foi)?$|^(qual )?(o )?motivo$')],
  ['serio', R('^(e )?(serio|serio mesmo|jura|mentira|e mesmo|nao acredito|verdade|e verdade|para|ta brincando|ta de brincadeira|ta zoando)$')],
  ['eTu', R('^(e )?(voce|tu|contigo|ai)( ta bem| como ta| tudo bem| ta como)?$|^e (voce|tu|contigo|por ai)\\b.{0,14}$')],
  ['soPergunta', R('\\b(so (to |tava )?(perguntando|perguntei|curiosidade|brincando|zoando|zoeira|queria saber)|(to|tava) (so )?(brincando|zoando|perguntando)|e (so )?(brincadeira|zoeira|curiosidade)|nada nao|deixa (pra la|quieto)|esquece)\\b|^por nada$')],
  ['respBem', R('^(to|tudo|eu to|por aqui|aqui)? ?(muito |tudo )?(bem|otimo|otima|de boa|suave|tranquilo|certo|beleza|na paz|firme|joia|bem demais)( tambem| demais| aqui| gracas a deus| e tu| e voce)*$|^(to|eu to) (bem|otimo|de boa|suave|tranquilo)\\b.{0,16}$')],
  ['respMal', R('^(to |tudo )?(mais ou menos|indo|levando|na luta|na correria|nada bem|mal|pessimo|nao muito bem|uma merda|uma bosta|ruim)( tambem)?$|^(nao to|to nao) (muito )?bem\\b')],
  ['respNivel', R('^(eu )?(to|sou|tava)? ?(no |ja no |nivel |no nivel |sou nivel )*(\\d{1,3})( ja| ainda| agora)?$')],
  // ---- sobre ele ser bot ----
  ['botQ', R('\\b(VC|keingeam) (nao )?(e|eh|parece) (um |uma |o )?(bot|robo|ia|npc|maquina|programa|chatgpt|gpt)\\b|\\b(e|sou|seu) (um )?(bot|robo|npc) ?\\?|^(bot|robo|npc|ia)$|inteligencia artificial|(pessoa|gente|humano) de verdade|(e|eh) (humano|gente|real|pessoa)$')],
  // ---- luto, susto, doença: antes de cachorro/plantas/família ----
  ['luto', R('\\b(morreu|faleceu|faleceram|perdi) (o |a |meu |minha |do |da )?(\\w+ )?(meu |minha )?(vo|avo|voo|pai|mae|tio|tia|primo|prima|amigo|amiga|cachorro|cachorra|gato|gata|sogro|sogra|irmao|irma)\\b|\\b(meu|minha|meus) (\\w+ )?(vo|avo|pai|mae|tio|tia|primo|prima|amigo|amiga|cachorro|cachorra|gato|gata|sogro|sogra|irmao|irma|pet|passarinho)( \\w+)? (morreu|faleceu|se foi|partiu)\\b|\\b(velorio|enterro|luto)\\b')],
  ['susto', R('\\bquase (que )?(mato|matei|morri|morro|bati|bato|cai|caio|atropel\\w+|perdi|perco|quebr\\w+|fui|deu ruim|peguei fogo)\\b|\\b(bati (o|de|meu) (carro|moto)|fui assaltado|me assaltaram|acidente|cai da (moto|escada|bike|bicicleta))\\b')],
  ['dente', R('\\b(dor de dente|dente|dentes|siso|canal|carie|gengiva|aparelho|obturacao|clareamento|bochecha inchada)\\b')],
  ['doente', R('\\b(doente|gripado|gripe|febre|dor (de|na|nas|no|em)|com dor|dengue|covid|virose|resfriado|enjoado|passando mal|hospital|tossindo|garganta|enxaqueca|machuquei|me machuquei|diarreia)\\b')],
  // ---- vida dele, por nome ----
  ['esposaComo', R('\\bsandra\\b|\\b(e|como (ta|vai|anda)|manda (um )?(abraco|beijo|oi) (pra|a)) (a |sua |tua )?(esposa|patroa|mulher)\\b')],
  ['cachorroComo', R('\\baquiles\\b|\\b(e|como (ta|vai|anda)) (o |seu |teu )*(cachorro|cachorrinho|dog|velhinho|pet)\\b')],
  ['patroa', R('\\b(minha (esposa|mulher|namorada|mae|patroa|noiva)|meu (marido|namorado|pai|chefe)) .*(reclam\\w+|brig\\w+|brava|bravo|puta|puto|chamando|enchendo|mandou|mandando|xing\\w+)\\b')],
  ['familia', R('\\b(patricia|raimundo|fernanda)\\b|\\b(e|como (ta|vai|vao|anda)|falou com|viu|cade|ligou pra|visitou|saudade d[aeo]) (o |a |os |as |nossa |nosso |sua |seu |tua |teu |nossos |seus |teus )*(mae|mainha|pai|painho|pais|irma|irmao|familia|velhos|coroa|coroas)\\b|^(a )?familia( ta)?( bem| boa)?$|\\bfamilia (ta )?(bem|boa)\\b')],
  ['appClinica', R('\\b(app|aplicativo|sistema|programa|site) (da|do|de|pra) (a |o )?(clinica|consultorio|paciente\\w*|cadastro)\\b|\\bcadastro de paciente')],
  ['surf', R('\\b(surf\\w*|prancha|pegar onda|pegava onda|pegando onda)\\b')],
  ['trabalhoHoje', R('\\b(ja )?(trabalhou|atendeu|atendendo|trabalhando|trabalha|vai trabalhar|trabalhar) .*\\b(hoje|ontem|amanha|muito|agora|sabado|domingo)\\b|\\bcomo (foi|ta|tava|vai|anda) .*\\b(trabalho|consultorio|clinica|servico|dia)\\b|\\b(consultorio|clinica|pacientes?|servico) .*(hoje|cheio|cheia|lotad\\w|muito|tranquil\\w|puxad\\w|movimentad\\w)|\\b(muito|muitos) (trabalho|paciente|pacientes|servico) (hoje|ai)|^(seu|teu) dia (foi|ta)|\\bta de (folga|ferias)\\b|\\b(foi|como foi) (bem )?(no|o) (trabalho|consultorio)')],
  ['filhosQ', R('\\b(tem|quantos|teus|seus) (um )?filh\\w+|\\bVC (e|ja e|quer ser) pai\\b|\\b(quer|pensa em) ter filh\\w+')],
  ['aniversario', R('\\b(aniversario|aniver|niver|faz anos|fazer anos)\\b')],
  // ---- datas e tempo ----
  ['natalPlano', R('\\b(natal|ceia|ano novo|reveillon|virada)\\b.*\\b(fazer|faz|vai|onde|plano|planos|passar|viajar|como foi|foi bom)\\b|\\b(fazer|faz|passar|passa|vai|planos?|onde|como foi)\\b.*\\b(natal|ceia|ano novo|reveillon|virada)\\b')],
  ['natal', R('\\bnatal\\b|papai noel|boas festas')],
  ['anoNovo', R('\\b(ano novo|feliz 20\\d\\d|reveillon|prospero ano)\\b')],
  ['horas', R('\\bque horas (sao|e agora|e|tem|ta)\\b|^que horas$|\\btem horas\\b|\\bque dia (e|eh|e hoje|estamos|da semana)\\b|\\bhoje e que dia\\b')],
  ['ateQueHoras', R('\\b(ate que horas|que horas (e que )?(VC )?(entra|sai|loga|joga|volta|vai|dorme|para)|vai (jogar|ficar) ate|fica ate|ja vai (sair|dormir|embora)|vai (jogar|entrar|logar|ta on|ta online|dormir) (hoje|amanha|mais tarde|a noite|cedo|agora|ja)|joga (hoje|amanha) (a )?(noite|tarde)?|quando (VC )?(entra|volta|loga|joga)|joga (amanha|mais tarde))\\b')],
  ['clima', R('\\b(chov\\w+|chuva\\w*|calor\\w*|frio|sol|temporal|quente|nublado|ar condicionado|ventilador|garoa)\\b(?!.*\\b(boss|dungeon|gelo|cajado|skill)\\b)')],
  // ---- vida do jogador ----
  ['sumiuQ', R('\\b(VC )?(sumiu|sumido|desapareceu|nao (te vejo|vejo voce)|nunca mais (te vi|vi voce|entrou|apareceu)|(anda|ta|tava) sumido)\\b')],
  ['jaVolto', R('\\b(ja volto|volto ja|volto logo|ja ja (eu )?volto|(pera|espera|peraí|calma) (ai|um|so|que)|^(pera|perai|espera|peraê|calma)$|so um (minuto|segundo|instante|min)|1 min|\\d+ min(utos)?$|(vou|tenho que) (jantar|almocar|comer|tomar banho|no banheiro|atender|ali)|brb|afk)\\b')],
  ['voltei', R('^(ja )?(voltei|to de volta|cheguei|to on|entrei|loguei|to aqui|voltando)( aqui| ai| agora)?$')],
  ['toIndo', R('\\b((to|ja to|tou) (indo|chegando|perto|a caminho|correndo)|(ja )?(chego|chegando) (ai|ja)|(ja )?vou ai|me espera|to colando|colando ai|indo ai)\\b')],
  ['chegueiEu', R('\\b(cheguei|chegando|to|acabei de chegar) (em|do|da|no|na) (casa|trabalho|servico|escola|faculdade|rua|viagem|role|aula)\\b(?<!to no trabalho)(?<!to na escola)(?<!to na rua)')],
  ['trabalhoEu', R('\\b(to|tava|vou|fui|sai) (no|do|pro|ao|trabalhar|trabalhando|estudando|na (escola|faculdade|aula|loja|empresa)|de plantao)\\b ?(trabalho|servico|escola|faculdade|aula|loja|empresa|hoje|ainda|agora|muito|aqui)?$|\\b(tenho|muito|cheio de) (trabalho|servico|prova|aula|reuniao)\\b|\\bmeu (chefe|trabalho|servico)\\b|\\bestudando\\b|\\btrabalhando\\b')],
  ['cansado', R('\\b((to|tou|muito|bem|tava|ando|morto) (muito |bem |meio |tao |super )?(cansad\\w|exaust\\w|acabad\\w|quebrad\\w|morto|destruid\\w|esgotad\\w)|dia (foi )?(puxado|corrido|cheio|longo|cansativo|pesado)|cansei|cansativo|correria)\\b')],
  ['sono', R('\\b(sono|insonia|nao (consigo|consegui) dormir|(nao )?dormi (nada|mal|pouco|bem|tarde|muito)|virei a noite|acordei (cedo|agora|tarde|cansado)|acabei de acordar|bocejando)\\b')],
  ['fome', R('\\b(fome|morrendo de fome|faminto|larica)\\b')],
  ['comidaEu', R('\\b(to |tava |vou |acabei de )?(comendo|comer|comi|almocando|jantando|almocei|jantei|lanchando|cozinhando|fazendo (um |uma )?(almoco|janta|bolo|lanche|comida|churrasco|cafe))\\b|\\b(churrasco|cervej\\w+|gelada|feijoada|rodizio)\\b')],
  ['conquista', R('\\b(passei (na|no|em|de)|fui (aprovado|promovido|contratado|chamado)|consegui (um|o|uma|a)? ?(emprego|vaga|trabalho|promocao|aumento|bolsa|comprar|terminar|passar|nota)|me formei|ganhei (um|uma|o|a|na|no) (premio|promocao|aumento|loteria|campeonato|concurso|sorteio|bolsa)|emprego novo|vou ser pai|vou casar|noivei|casei|(meu|minha) filh\\w (nasceu|passou|ganhou)|tirei (10|dez|a carteira|nota))\\b')],
  ['comprei', R('\\b(comprei|to comprando|vou comprar|troquei de|ganhei (um|uma) (celular|carro|moto|pc|computador|console|bike|bicicleta|relogio|tenis|guitarra|violao|presente))\\b')],
  ['pescar', R('\\b(pesc\\w+)\\b(?!.*\\b(missao|diaria|vara|isca)\\b)')],
  ['praia', R('\\b(praia|piscina|cachoeira|rio com)\\b')],
  ['viagem', R('\\b(viaj\\w+|viagem|ferias|aeroporto|passagem)\\b')],
  ['triste', R('\\b((to|tou|meio|muito|bem|ando|fiquei) (muito |meio |bem |tao |mt )?(triste|mal|chateado|chateada|deprimid\\w|pra baixo|desanimad\\w|sozinh\\w|magoad\\w|preocupad\\w|ansios\\w|arrasad\\w)|dia (foi )?(muito )?(ruim|horrivel|pessimo|de merda|merda|bosta|terrivel)|terminei (o |com|meu)|levei um fora|(briguei|discuti) com|fui demitido|perdi (o |meu )?emprego|quero chorar|chorando|chorei|nada da certo|nao (to|ando) bem)\\b')],
  ['raiva', R('\\b(raiva|odio|que saco|to (muito )?(puto|bravo|irritado|bolado|estressado)|estresse|que merda|que bosta|que droga|inferno)\\b(?!.*\\bVC\\b)')],
  ['feliz', R('\\b((to|tou|muito|tao|super|fiquei) (muito |bem |tao |super )?(feliz|animad\\w|content\\w|empolgad\\w|alegre)|dia (foi )?(muito )?(bom|otimo|incrivel|maravilhoso|perfeito|top)|melhor dia)\\b')],
  ['tedio', R('\\b(tedio|entediad\\w|(nada|nao tem nada) (pra|que) fazer|sem nada pra fazer|a toa|coçando|desocupado)\\b')],
  // ---- gostos e papo ----
  ['futebol', R('\\b(futebol|flamengo|corinthians|palmeiras|sao paulo ganhou|vasco|santos|gremio|bahia|vitoria perdeu|sergipe|confianca|cruzeiro|botafogo|fluminense|copa|brasileirao|libertadores|selecao|neymar|gol|golaco|torce|torcedor|viu o jogo|assistiu o jogo|time de futebol|(seu|teu) time( do coracao)?$|que time)\\b')],
  ['comidaQ', R('\\b(comida (favorita|preferida)|prato (favorito|preferido)|(que|qual) comida|gosta de comer|(ja )?(almocou|jantou|comeu|lanchou)|comeu o que|(o que|que) (VC )?(vai )?(comer|comeu|jantar|almocar))\\b')],
  ['musicaQ', R('\\b(musica\\w*|banda (favorita|preferida)|cantor\\w*|(ouvindo|escuta|escutando|ouve) (o que|que|algo|som)|rock|sertanejo|forro|pagode|samba|funk|show d[aeo])\\b')],
  ['filmeQ', R('\\b(filmes?|series?|netflix|anime|animes|cinema|novela|assistindo|assistiu|assistir|maratona\\w*)\\b')],
  ['piada', R('\\b(piada|conta (uma|algo) (engracad\\w|boa)|me faz rir)\\b')],
  ['desvia', R('\\b(politica|eleicao|presidente|bolsonaro|lula ou|pt ou|religiao|deus existe|igreja|(seu|teu) (telefone|zap|whats\\w*|numero|cpf|endereco|insta\\w*|senha|email)|me passa (seu|teu)|manda foto|(seu|teu) salario|quanto (VC )?ganha)\\b')],
  // ---- o jogo, com ele ----
  ['precisaQ', R('\\b((VC )?(ta )?precis(a|ando) de (algo|alguma coisa|ajuda|alguma ajuda|item|itens|material|ouro|nada|mim|algum)|precisa que eu|quer (alguma )?ajuda|(posso|quer que eu) (te )?(ajud\\w+|de (algo|alguma)|dar (algo|alguma))|ta faltando (algo|alguma|o que)|precisa de que|ta precisando|precisando de (algo|que))\\b')],
  ['oferece', R('\\b(quer (um|uma|meu|minha|esse|essa|uns|umas|ouro|material) ?\\w*|(tenho|sobrou|achei|guardei) (um|uma|uns|umas|esse|essa) .*(pra voce|pra ti|pra tu|sobrando|quer|serve)|(vou|posso) te (dar|passar|mandar|vender)|te (dou|passo|mando) (um|uma|ouro|esse|essa|uns)|aceita (um|uma|ouro)|abre (a )?troca|trouxe (um|uma) .*(voce|ti|tu))\\b')],
  ['pedeEu', R('\\b(me (da|dar|empresta|arruma|arranja|passa|manda|vende|doa) (um|uma|ouro|algum|alguma|seu|sua|teu|tua|esse|essa|uns|umas|\\d+)|tem (ouro|algum|alguma|uma|um) .*(pra (mim|me)|sobrando|me (dar|emprestar|arrumar|vender))|preciso de (ouro|um|uma|material|ferro|couro|dinheiro))\\b')],
  ['bolsaQ', R('\\b((espaco|lugar|vaga) .*mochila|mochila .*(cheia|espaco|lugar|lotada|vazia|grande|tamanho|como|ta)|(tua|sua) mochila|limpou a mochila)\\b')],
  ['ouroQ', R('\\b(quanto (de )?(ouro|dinheiro|grana)|(ta|VC e|ja ta) (muito )?(rico|pobre|liso|sem ouro|sem grana)|(tem|juntou|junta\\w*) (muito |quanto |quantos? (de )?)?(ouro|dinheiro|grana)|(seu|teu) ouro)\\b')],
  ['claQ', R('\\b((seu|teu|do) cla|cla (ta|e|chama|nivel|do keingeam)|(sua|tua) cidade|(tem|fundou|criou|qual|que|esta em algum|participa de) (o |um |algum )?cla|cidade (ta|do seu|do teu|de voces)|(seus|teus|quantos) (recrutas|soldados|predios)|recrutou|que era)\\b')],
  ['armaQ', R('\\b((usa|usando|prefere|joga (de|com)|escolheu|vai de|e de|melhor) (o |a |que |qual )?(espada|cajado|magia|arma|mago|guerreiro)|(qual|que) (a |e a |e )?(sua |tua |essa )?(arma|classe|build)|espada ou (cajado|magia)|(cajado|magia) ou espada|mago ou|(e|eh) (mago|guerreiro))\\b')],
  ['equipQ', R('\\b((seu|teu|sua|tua) (set|equip\\w*|armadura|gear|elmo|capacete|cajado|espada|bota|peca|roupa|capa)|(ta|como ta) (de )?(set|equipado|equipada)|tem (lendario|epico|raro|mitico|algum item)|item (raro|epico|lendario) (tem|voce))\\b')],
  ['ondeTa', R('\\b(onde|aonde|cade|em que (lugar|parte|canto|campo|mapa)|que (lugar|parte|canto|campo)|qual campo|local(izacao)?)\\b.*\\b(VC|voc|ta|anda|se meteu|esta|foi|mapa|parar)\\b|^(ta|ce ta|cade) (onde|aonde|tu|voce)?$|^onde$|\\b(VC )?ta (onde|aonde|longe|perto|em que lugar|em que campo|em qual)\\b|\\bmanda (a )?(localizacao|posicao)\\b')],
  ['oqueFaz', R('\\b(o que|que) (e que )?(VC )?(ta |anda |tava )?(fazendo|aprontando|arrumando|aprontou|fez)\\b|\\b(ta |anda |tava )?(fazendo|aprontando) (o que|que|algo)\\b|\\bta (fazendo|cacando|farmando|upando|pescando|minerando|jogando|ocupado|em combate|lutando)( ainda| muito| agora| ai)?$')],
  ['quandoAlcanca', R('\\b((chegue|chega|chegar|chegando|alcanc\\w+|alcancar)\\b.*(perto|logo|meu nivel|junto|juntos|grindar|upar)|(logo|em breve|um dia|daqui a pouco) .*(junto|juntos|grindar|upar|cacar)|me alcanc\\w+|quero (muito )?(jogar|grindar|upar|cacar|farmar) (junto|contigo|com voce|com tu)|upa (logo|rapido|mais))\\b')],
  ['parabens', R('\\b(parabens|parabens\\w+|congrats|evoluindo (muito )?(rapido|bem)|ta (evoluindo|crescendo|upando) (muito )?(rapido|bem|demais)|(boa|show|arrasou) .*(nivel|clã|cla)|orgulho de (voce|tu|ti))\\b')],
  ['provoca', R('\\b((te|vou te) (ganho|ganhar|venco|quebro|quebrar|mato|bato|amasso|amassar|humilho|humilhar|passo|deixar pra tras)|sou (muito )?(melhor|mais forte|mais brabo) (que|do que)|x1|1v1|mano a mano|duvido|VC (nao )?(aguenta|e fraco|e fraquinho|e ruim|e pessimo|joga mal|e lento|perde|perdeu|ganha (de mim|nada))|ruim (demais|de mira)|ta (com medo|fraco|fugindo|amarelando)|fraquinho|medroso|frango)\\b')],
  ['carinho', R('\\b(melhor amigo|(gosto|curto) (muito )?(de|jogar com|de jogar com) (voce|tu|ti|contigo)|gosto de jogar com|te (amo|adoro|considero)|amo (voce|tu|jogar com)|e bom (jogar|falar|conversar) (com voce|contigo|com tu)|(voce|tu) e (um )?(irmao|parceiro|amigao|gente boa|gente fina|foda pra mim|especial)|irmao de verdade)\\b')],
  ['saudadeEu', R('\\b(saudade|senti (sua |tua )?falta|quanto tempo|tempao)\\b')],
  ['morriEu', R('\\b(morri|to morrendo (muito|direto|toda hora)|me mataram|me mata\\w*|apanhei|tomei (uma )?(surra|hit)|levei (uma )?surra|perdi (pro|pra|a luta|o duelo|na arena|a raid))\\b')],
  ['dropEu', R('\\b(dropei|dropou|caiu (um|uma|o|a|pra mim)|peguei (um|uma) (item|espada|cajado|lendari\\w|epic\\w|mitic\\w|rar\\w|peca|lore|pedra|runa|tomo|elmo|capacete|bota|armadura)|achei (um|uma) (item|espada|cajado|lendari\\w|epic\\w|mitic\\w|rar\\w|lore|bau)|(evolui|reforcei|forjei) (minha|meu|a|o)|(veio|ganhei) (um|uma) (lendari\\w|epic\\w|mitic\\w|rar\\w|lore))\\b')],
  ['upeiEu', R('\\b(upei|subi (de|pro|um|dois|\\d+)|(peguei|cheguei (no|ao)|bati|to quase no|alcancei) (o )?nivel|(peguei|cheguei no|bati) (\\d+)|fiz \\d+ niveis)\\b')],
  ['mateiEu', R('\\b((matei|derrotei|venci|solei|derrubei|limpei|zerei|terminei|fechei|ganhei) (o|a|um|uma|na|no|do|de|\\d+)|ganhamos|vencemos)\\b')],
  ['lag', R('\\b(lag(s|ad\\w+|ando)?|trav\\w+|fps|ping|caindo (a|minha) (net|internet)|internet (caiu|ruim|lenta|horrivel|ta)|(net|wifi) (caiu|ruim|ta)|caiu (a|minha) (net|internet)|delay|celular (esquent\\w+|ta quente|velho))\\b')],
  ['bug', R('\\b(bug\\w*|erro no jogo|glitch|atualiz\\w+|update|patch|manutencao)\\b')],
  ['dicaUpar', R('\\b(como|onde|qual|melhor|dica|jeito|lugar)\\b.*\\b(upar|upo|upa|subir de nivel|grindar|pegar nivel|xp|evoluir rapido)\\b')],
  ['dicaFerro', R('\\b(onde|como|tem)\\b.*\\b(ferro|minerio|cristal|cobre|minerar|mina|minas)\\b')],
  ['dicaOuro', R('\\b(onde|como|jeito|dica|qual)\\b.*\\b(ouro|dinheiro|grana|ficar rico)\\b')],
  ['dicaDungeon', R('\\b(qual|que|como|onde|melhor|sabe|conhece)\\b.*\\b(dungeon|dungeons|boss|raid|masmorra)\\b(?!.*\\b(fazer|bora|vamos|junto)\\b)')],
  ['dicaEquip', R('\\b(como|onde|melhor|qual|vale a pena)\\b.*\\b(equip\\w*|arma|armadura|espada|cajado|reforc\\w+|forja\\w*|evoluir|runa|selo|lendari\\w|epic\\w|item|itens|craft\\w*|build)\\b')],
  ['jogoRuim', R('\\b((esse |este |o )?jogo (ta |e )?(muito |mt )?(ruim|chato|dificil|uma merda|merda|bosta|lixo|injusto|desbalanceado|parado|vazio)|(vou|quase) (parar|desistir|desisti|largar)|enjoei|cansei d(esse|o) jogo)\\b')],
  ['jogoBom', R('\\b((esse |este |o )?jogo (ta |e |ficou |tem )?(muito |mt |bem |cada vez )?(bom|legal|top|massa|foda|viciante|lindo|bonito|incrivel|melhor|show)|(viciado|viciei) (nesse|no|nisso|em)|(amo|adoro|curto|gosto d?)(esse|este|o|desse|do)? ?jogo)\\b')],
  ['boaSolta', R('^(ta |ficou |que |foi |muito |bem )*(top|show|massa|legal|bom|boa|foda|perfeito|otimo|maravilha|da hora|irado|brabo|sensacional|incrivel|bonito|lindo|excelente|show de bola|dahora|boa ideia|ai sim|ate que enfim|finalmente)( demais| mesmo| cara| mano)?$')],
  ['combinado', R('\\b(amanha|mais tarde|sabado|domingo|depois|fim de semana|sexta|segunda) (a gente|nos|eu|agente) (joga|jogamos|se fala|faz|caca|vamos|continua|entro|volto|termina|ve)|(joga|jogamos|se fala|continuamos|vamos) (amanha|mais tarde|sabado|domingo|depois|no fim de semana|sexta)|^(combinado|marcado|ta marcado|entao ta|ate la)$')],
];
// depois das de sempre: frase solta, pelo tom e pelo tipo. Responde perguntando mais, em vez de concordar à toa
const Q = R('\\?|^(o que|que |qual|quais|quando|onde|aonde|por que|como |quem|quanto|quantos|quantas|sera|voce |tu |sabe|conhece|ja (viu|foi|fez|pensou|jogou)|tem |pode |e verdade)');
export const DEPOIS = [
  ['planoEu', (n) => !Q.test(n) && /\b(vou|irei|to pensando em|to querendo|quero|pretendo|planejando|amanha (eu )?(vou|tenho)|tenho que|preciso)\b/.test(n)],
  ['contaRuim', (n) => !Q.test(n) && /\b(ruim|pessim\w|horrivel|chat[oa]|quebr\w+|perdi|perdeu|problema\w*|dificil|pior|estrag\w+|roub\w+|sumiu|caro|errad[oa]|nao (deu|consegui|funcion\w+|presta)|deu ruim|doi|feia?|triste|medo|complicad\w|preso|multa|conta de)\b/.test(n)],
  ['contaBom', (n) => !Q.test(n) && /\b(bom|boa|legal|massa|show|top|otim\w|ganhei|ganhou|consegui|deu certo|lind\w|melhor|feliz|gostei|adorei|amei|gostos\w|incrivel|bonit\w|perfeit\w|engracad\w|maneir\w|divertid\w)\b/.test(n)],
  ['conta', (n) => !Q.test(n) && /\b(eu|meu|minha|meus|minhas|to|tava|fui|fiz|vi|vimos|fomos|ontem|hoje|agora|acabei|sabado|domingo|a gente|semana|cheguei|sai|peguei|tenho|tive|comecei|terminei|arrumei|limpei|ajudei|levei|encontrei|falei|recebi|aprendi)\b/.test(n) && n.split(' ').length >= 3],
];

// palavras que ele conhece: conserta erro de dedo (uma letra trocada, comida, dobrada ou fora do lugar) só quando nada bateu
const VOCAB = ('queria querendo pediu pedido pedindo precisava mesmo faltando liberado engano aldeia trabalho trabalhou trabalhando consultorio paciente pacientes clinica cachorro aquiles sandra plantas cansado cansada preciso precisa precisando mochila espaco cidade nivel espada cajado '
  + 'dungeon cacar farmar grindar jogar jogando fazendo parabens evoluindo morrendo ajuda socorro desculpa obrigado beleza tranquilo suave dormir jantar almocar voltei cheguei feliz triste doente '
  + 'cabeca passei consegui emprego comprei entediado raiva lagado travando dropei lendaria lendario matei ganhei perdi dinheiro natal amanha horas chover calor futebol torce flamengo favorita comida musica '
  + 'assistindo serie series filme filmes filhos familia patricia surfar surfava praia pescar viajar viagem churrasco comendo esposa namorada melhor amigo saudade chegando perto juntos brincando perguntando '
  + 'piada quantos quanto idade verdade banana gosta entendi assim sumiu clan recrutas armadura equipamento capacete convite grupo chama espera minutos reclamando briguei horrivel puxado aplicativo sobrando alguma coisa '
  + 'santuario vesper velados fenda warrok coracao uivo brasaferro guilda leilao alquimista peitoral reforcar reforco cristal couro tecido fragmento runico runas selos taverna pedreira custa consigo quando '
  + 'acredita aniversario briguei demais curte '
  + 'pensou apareceu tambem agora hoje ontem semana sempre porque quando onde como voce muito chegar logo junto upar rapido ferro minerio boss passe lembra casado').split(' ').concat(PALAVRAS_EXEMPLOS);
const VSET = new Set(VOCAB);
function umErro(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
export function conserta(n) { return n.replace(/[a-z]{5,}/g, (w) => (VSET.has(w) ? w : VOCAB.find((v) => v.length >= 5 && umErro(w, v)) || w)); }

// testa uma lista de situações num recado já limpo; as regras de ANTES olham o recado com e sem o chamar ("mano, ...")
export function acha(lista, L) {
  for (const [nome, re] of lista) if (!(SEM_PERGUNTA.has(nome) && L.n.includes('?')) && (typeof re === 'function' ? re(L.nu) || re(L.n) : re.test(L.nu) || re.test(L.n))) return nome;
  return null;
}
