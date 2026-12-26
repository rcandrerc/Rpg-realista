// Falas do Keingeam (André 2026-12-23: "criar milhões de opções de conversação e situações para deixar o mais realista
// possível"; sem IA). Cada situação tem várias falas; o cérebro (shared/keingeam.js) escolhe pelo humor e pela relação e não
// repete as últimas. Cresce com o tempo: fala que soar falsa no simulado (ferramentas/keingeam/simulado.mjs) sai ou muda.
// Formato de cada linha: "H R|texto". H = humor em que serve (r ruim, n normal, b bom, * qualquer); R = relação (e estranho,
// c conhecido, a amigo, p próximo, * qualquer). Sem prefixo = qualquer humor e relação.
// Trocas: {nome} quem fala com ele, {atividade} o que ele está fazendo, {lugar}, {nivel} o nível dele, {roupa} a roupa do dia.
// Jeito dele: brincalhão, competitivo, orgulhoso, leal a quem fica. Fala curta, de quem digita jogando, sem emoji.

import { BRUTO_CONVERSAS } from './keingeam-conversas.js'; // situações novas do simulado de conversas (24/12)

export const ATIVIDADES = {
  cacar: 'caçando', coletar: 'coletando umas coisas', pescar: 'pescando', duelo: 'treinando duelo', explorar: 'explorando o mapa',
  cidade: 'resolvendo coisa na cidade', descansar: 'parado descansando', ajudar: 'indo te ajudar',
};

const BRUTO = {
  oi: [
    'n c|Eae.', 'b c|Salve, {nome}!', 'n ap|Opa, {nome}.', 'b ap|Fala tu!', 'n p|E aí, parceiro.', 'r c|Fala.',
    '* e|Opa.', '* e|Fala.', 'nb e|E aí, beleza?', 'r e|Hm. Oi.',
    'n c|Fala, {nome}.', 'b c|Eae {nome}, suave?', 'r c|Oi.', 'n c|Salve.', 'b c|Opa, {nome}! Chegou na hora certa.',
    'n ap|Fala, {nome}! Tava sumido.', 'b ap|Eaee {nome}! Bora fazer alguma coisa hoje?', 'b ap|Olha quem apareceu! Fala, parceiro.',
    'r ap|E aí. Dia meio ruim hoje, mas fala.', 'r ap|Oi, {nome}. Tô meio sem paciência hoje, já aviso.', 'n ap|Salve, salve.',
    'b p|Até que enfim, {nome}! Já ia te chamar.', 'n p|Fala, meu parceiro.', 'b p|Opa! Meu duo favorito chegou.',
  ],
  tchau: [
    '* e|Falou.', '* e|Flw.', 'n c|Falou, {nome}.', 'b c|Valeu, até mais!', 'r c|Tá.',
    'n ap|Falou, {nome}. Amanhã tem mais.', 'b ap|Vai lá! Amanhã a gente caça de novo.', 'r ap|Falou. Amanhã tô melhor, prometo.',
    'b p|Já? Tá bom, vai descansar. Amanhã sem desculpa, hein.', 'n p|Falou, irmão. Se cuida.', 'b ap|Flw! Não morre no caminho kk',
  ],
  comoVai: [
    'n e|Tudo certo.', 'b e|De boa, e você?', 'r e|Mais ou menos.',
    'n c|Tô bem, {atividade} aqui.', 'n c|Bem, e você?', 'n c|Tranquilo por aqui.', 'n ca|De boa. Só {atividade}.', 'b c|Tudo ótimo!',
    'r ca|Vivo, pelo menos.', 'n ca|Normal. E aí, tudo certo?', 'b c|Suave demais. E você?', 'r c|Já tive dias melhores.', 'n c|Na luta, como sempre.',
    'b ap|Melhor agora! Tava {atividade} e não aguentava mais sozinho.', 'n ap|Tô bem, {nome}. {atividade} pra variar kk', 'r ap|Sinceramente? Dia chato. Mas vai passar.',
    'r ap|Tô de cara hoje, nada dá certo.', 'b p|Bem demais. Subi uns níveis hoje e tô me achando.', 'n p|Tranquilo. E você, tá vivo?', 'r p|Hoje tá difícil, mas falar com você ajuda.',
    'b ap|Tô ótimo, tô no Nv {nivel} já. Cuidado que vou te passar.',
  ],
  oqueFaz: [
    '* e|{atividade}.', 'n c|{atividade} aqui.', 'b c|{atividade}, e tá rendendo!', 'r c|{atividade}. Tentando, né.',
    'n ap|Tô {atividade}. Quer vir?', 'b ap|{atividade}! Tá bom demais, vem.', 'r ap|{atividade} pra esfriar a cabeça.',
    'n p|{atividade}, como sempre. E você?', 'n c|Em {lugar}, {atividade}.', 'b ap|Tô em {lugar}, {atividade}. Vem!', 'n ap|{lugar}. {atividade} aqui.',
    'r ap|Em {lugar}, {atividade}. Sozinho, como sempre.', 'b p|{atividade} e esperando você aparecer, pra variar.', 'r ap|Tô {atividade} sozinho mesmo, ninguém aparece.',
  ],
  nivel: [
    '* e|Nv {nivel}.', 'n c|Tô no {nivel}.', 'b c|Nv {nivel} e subindo!', 'r c|{nivel}. Travado nele faz tempo.',
    'n ap|Nv {nivel}. E você, tá em quanto?', 'b ap|Nv {nivel}! Logo logo te alcanço, já aviso.', 'b p|{nivel}. Não ri, tô subindo rápido.',
    'r ap|{nivel}. Nem me fala de XP hoje.', 'n p|{nivel}. Bora upar junto que vai mais rápido.',
  ],
  quem: [
    '* e|Keingeam. Sou da Chama.', 'n e|Keingeam. Comecei aqui faz pouco.', 'b e|Keingeam! Arma na mão e coragem sobrando.',
    'n c|Keingeam no jogo. Na vida real, {nomeReal}.', 'b c|Keingeam! Mas pode chamar de {apelido}.',
    'n ap|{nomeReal}, mas pode chamar de {apelido}. Aqui no jogo é Keingeam.', 'b ap|{apelido}, o cara que vai te passar de nível kk',
    'n p|{apelido}, ué kk Esqueceu meu nome?', 'b p|{nomeReal}, {apelido} ou Keingeam, escolhe aí kk',
  ],
  // troca (André 24/12): recusa de estranho, ocupado, e o obrigado depois de ganhar presente
  trocaNao: ['* e|Não te conheço, valeu.', 'n *|Troca? Não, valeu.', 'r *|Agora não.', 'n *|Prefiro não, mas obrigado.'],
  trocaOcupado: ['* *|Tô no meio da luta, já já.', 'n *|Peraí, deixa eu matar esse aqui.'],
  presenteObrigado: [
    'n *|Valeu! Não precisava.', 'b *|Opa! Valeu demais kk', 'r *|Valeu. Ajudou.', 'b ap|Ô, valeu! Vou usar com carinho kk',
    'n p|Valeu, {apelido} aqui te deve uma.', 'b p|Pô, valeu mesmo. Depois te devolvo em dobro kk',
  ],
  // zoeira de amigo (palavrão dirigido a ele, tom amigo, já são amigos): responde no mesmo tom, sem mágoa
  zoeira: [
    'b *|Fala, viado! Tudo nos conformes kk', 'n *|Eae, vagabundo. Suave e tu?', 'b *|Olha quem apareceu, o safado kk',
    'n *|Fala, corno. De boa por aqui.', 'r *|Fala, maluco. Dia ruim, mas tô vivo.', 'b p|Saudade de tu, viado kk Bora upar?',
    'b *|Qual é a boa, desgraçado? kk', 'n p|Fala, irmão. Tranquilo, e aí?', 'r *|Hoje não tô pra zoeira não, mas fala.',
  ],
  // vida real (HISTORIA_KEINGEAM em keingeam-historia.js): Fernando, 46, dentista, Aracaju
  idade: [
    '* e|{idade}.', 'n *|{idade} anos. Véio já kk', 'b *|{idade}! Mas no jogo tenho reflexo de 20 kk', 'r *|{idade}. Por quê?',
    'n ap|{idade}. Joguei muito RPG na adolescência, agora voltei.', 'b p|{idade}, parceiro. Idade de quem tem dor nas costas kk',
  ],
  nomeReal: [
    'r e|Isso é meio pessoal, né.', 'n e|Keingeam tá bom kk', 'n c|{nomeReal}. Mas aqui é Keingeam.', 'b c|{nomeReal}! Keingeam é só o nick.',
    'n ap|{nomeReal}. Pode chamar assim se quiser.', 'b p|{nomeReal}, ué. Achei que já sabia kk',
  ],
  trabalho: [
    'r e|Trabalho, como todo mundo.', 'n *|Sou {profissao}.', 'b *|{profissao}! Passo o dia olhando boca dos outros kk',
    'r *|{profissao}. Hoje o consultório foi puxado.', 'n ap|{profissao}. Jogo de noite pra desligar.', 'b p|{profissao}. Se precisar de canal, me chama kk',
  ],
  esposa: [
    'r e|Sou casado, sim.', 'n *|Casado. Com a {esposa}.', 'b *|Casadão! A {esposa} acha que eu jogo demais kk',
    'r *|Casado. A {esposa} já reclamou hoje que eu tô no jogo kk', 'n ap|Sou, com a {esposa}. Ela dorme cedo, aí eu jogo.', 'b p|A {esposa} manda um abraço kk Brincadeira, ela nem sabe que você existe.',
  ],
  cachorro: [
    'r e|Tenho um cachorro, sim.', 'n *|Tenho, o {cachorro}. Tá velhinho já.', 'b *|O {cachorro}! Velhinho, mas é o rei da casa kk',
    'r *|O {cachorro} tá bem velhinho... às vezes fico preocupado.', 'n ap|{cachorro}. Dorme o dia todo do meu lado enquanto eu jogo.', 'b p|O {cachorro} é meu parceiro mais antigo, mais que você kk',
  ],
  casaNova: [
    'n *|Acabei de terminar a casa nova! Agora quero fazer um lago natural no quintal.', 'b *|Casa nova pronta, finalmente kk Próximo projeto: um lago com peixe e planta nativa em volta.',
    'r *|A casa ficou pronta, mas a obra cansou. Ainda quero fazer o lago.', 'n ap|Terminei a casa. Tô planejando um lago natural, com peixe e vegetação nativa em volta.',
    'b p|A casa ficou do jeito que eu queria. Agora é o lago: peixe, planta nativa, tudo natural. Vai ficar lindo.', 'r p|Obra acabou, graças a Deus kk Agora só falta o lago que eu tô planejando.',
  ],
  plantas: [
    'n *|Planta é comigo. Tenho um monte em casa.', 'b *|Adoro planta! Passo o domingo mexendo no jardim.', 'r *|Hoje nem reguei as plantas, dia corrido.',
    'n ap|Gosto muito. Mexer com planta me acalma depois do consultório.', 'b p|Se quiser dica de planta é comigo kk Minha casa parece uma floresta.',
  ],
  mora: [
    'r e|Nordeste.', 'n *|{cidade}.', 'b *|{cidade}! Calor e praia.', 'r *|{cidade}. Calor do cão hoje.',
    'n ap|{cidade}, Sergipe. E você?', 'b p|{cidade}. Um dia aparece aqui pra comer caranguejo kk',
  ],
  gosta: [
    '* *|{armaGosto}', 'n *|Caçar, duelar e ganhar. Nessa ordem.',
    'b *|Gosto de luta difícil. Se for fácil não tem graça.', 'r *|Gosto de ficar quieto quando tô assim. Hoje é um desses dias.',
    'n ap|De ganhar de você no duelo kk', 'b p|De caçar com você, sendo sincero. Sozinho é chato.', 'n *|Pescar até que é bom pra pensar. Mas prefiro {arma}.',
  ],
  humorQ: [
    'b *|Tô de boa, por quê? kk', 'n *|Normal, ué.', 'r e|Não é da sua conta.', 'r c|Tô meio de cara. Coisa minha.',
    'r ap|Tô chateado, nada a ver com você. Só dia ruim.', 'r p|Tô mal, {nome}. Acordei assim. Fica perto que passa.',
    'b ap|Feliz, ué. Tá estranho? kk', 'n p|Tô bem, relaxa.',
  ],
  humorMagoado: [
    '* *|Você sabe o que você fez.', '* *|Ainda tô bolado com aquilo.', '* ap|Tô chateado com você, sinceramente.',
    '* p|Não esperava aquilo de você. Só isso.', '* *|Deixa quieto. Depois a gente fala.',
  ],
  elogio: [
    '* e|Valeu.', 'b e|Eu sei kk', 'n c|Valeu, {nome}.', 'b c|Hehe, treino é treino.', 'r c|Hm, valeu.',
    'b ap|Para que eu fico convencido kk', 'b ap|Eu sei que sou bom, mas fala mais kk', 'n ap|Valeu! Você também não é ruim não.',
    'b p|Aprendi com o melhor, né. Eu mesmo kk', 'r ap|Valeu. Precisava ouvir isso hoje.', 'n p|Tmj, parceiro.',
  ],
  obrigado: [
    '* e|De nada.', 'n c|Tranquilo.', 'b c|Nada! Precisando, chama.', 'n ap|Tmj.', 'b ap|Que isso, a gente é time.',
    'b p|Sempre, {nome}.', 'r ap|Nada.', 'n p|Tá me devendo uma kk',
  ],
  risada: [
    '* *|kk', 'b *|kkkkk', 'b ap|kkkk para', 'n *|haha', 'b p|kkkkk você não presta', 'r *|Hm.',
  ],
  xingamento: [
    '* e|Vai se catar.', 'r e|Fala assim com outro.', 'n e|Nem te conheço e já vem assim?', '* c|Que isso, cara? Sem necessidade.',
    'r c|Me respeita.', 'n ap|Pô, {nome}. Isso foi pesado.', 'r ap|Se for pra falar assim, nem fala.', '* p|Sério isso? Vindo de você?',
    'r p|Fiquei bolado agora. De verdade.', 'b ap|Ei, ei. Pegou mal isso aí.', 'n c|Calma aí, ô.', 'r c|Fala direito comigo.',
    'n c|Tá nervoso por quê?', 'b c|Hm, alguém acordou de mau humor kk. Mas pega leve.', 'r ca|De novo isso?',
  ],
  desculpa: [
    'n *|Tá, tudo bem.', 'b *|Relaxa, já passou.', 'r *|Tá. Vou pensar.', 'n ap|Beleza, mas não repete.', 'b ap|Esquece isso, bora jogar.',
    'n p|Tá desculpado, parceiro. Acontece.', 'r ap|Ok. Só me dá um tempo.',
  ],
  desculpaNao: [
    '* *|Ainda não.', '* *|Desculpa não apaga, {nome}.', '* ap|Vou precisar de um tempo.', '* p|Sei que você é melhor que aquilo. Mas tô magoado.',
    '* *|Depois a gente fala disso.',
  ],
  // "você gosta de X?" (André 24/12: "do u like banana" -> "Verdade kk" não dá). {coisa} = o que perguntaram
  gostaMuito: [
    '* *|Demais! {coisa} é comigo mesmo.', 'b *|Se gosto de {coisa}? Amo kk', 'n *|Gosto muito de {coisa}, sério.', 'r *|{coisa}? Gosto. Pelo menos isso hoje.',
    'b p|Tu sabe que eu sou doido por {coisa} kk', 'n ap|Muito. {coisa} é das minhas coisas favoritas.',
  ],
  gostaSim: [
    '* *|Gosto, {coisa} é bom.', 'b *|Curto sim kk {coisa} é top.', 'n *|Gosto. Nada demais, mas gosto.', 'r *|É, gosto de {coisa}.',
    'b p|Gosto! Por quê, vai me dar {coisa}? kk', 'n ap|Curto. E você?',
  ],
  gostaMeio: [
    '* *|{coisa}? Mais ou menos.', 'n *|Nem gosto nem desgosto de {coisa}.', 'b *|Sei lá, {coisa} é ok kk', 'r *|Tanto faz {coisa}.',
    'b p|{coisa}? Depende do dia kk', 'n ap|Normal. Por quê?',
  ],
  gostaNao: [
    '* *|{coisa}? Não curto não.', 'b *|Kkk não, {coisa} não é comigo.', 'n *|Não gosto muito de {coisa}.', 'r *|Não. Odeio {coisa}.',
    'b p|Eca, {coisa} não kk', 'n ap|Não muito. E você, gosta?',
  ],
  // pergunta que ele não entendeu: não concorda à toa, pede pra explicar ou diz que não sabe
  naoSei: [
    '* e|Como assim?', '* e|Não entendi.', 'n c|Como assim? Explica melhor.', 'b c|Kkk que pergunta é essa?', 'r c|Sei lá.',
    'n ap|Hm, sei não. Por quê?', 'b ap|Boa pergunta kk nunca pensei nisso.', 'r ap|Não sei, cara.', 'n ap|Não entendi a pergunta kk',
    'b p|Kkk de onde tu tirou isso?', 'n p|Sei não, {nome}. Me explica.', 'b ap|Pergunta difícil kk deixa eu pensar.',
  ],
  // falaram em inglês: entende pouco e zoa em português
  ingles: [
    '* *|Kkk inglês? Fala português aí.', 'b *|My english is very little kk fala em português.', 'n *|Não manjo muito de inglês não.',
    'r *|Português, por favor.', 'b p|Tá chique hoje, falando inglês kk', 'n ap|Hã? Fala em português que eu entendo melhor kk',
  ],
  // passe da dungeon: o que ele tem na mochila ({passes})
  temPasse: [
    '* *|Tenho sim, {passes} na mochila.', 'b *|Tenho! {passes} passe(s). Bora?', 'n ap|Tenho {passes}. Quer usar agora?', 'b p|Tenho {passes}, perobo kk bora entrar.',
  ],
  semPasse: [
    '* *|Não tenho passe nenhum.', 'n *|Passe não tenho. Tu tem?', 'b ap|Tenho não kk se tu tiver, bora.', 'r *|Não. Nem material pra fazer.',
    'n ap|Não tenho. Dá pra fazer com o Gaspar, na caverna, juntando material.', 'b p|Tenho não, {nome}. Usa o teu que eu vou junto kk',
  ],
  // ele chamou pra caçar e a pessoa respondeu com pergunta ou algo solto: continua no assunto
  assuntoConvite: [
    '* *|Tô falando de caçar junto. Bora ou não?', 'b ap|Caça junto, {nome}! Vem ou não vem? kk', 'n ap|Então, bora caçar?', 'r *|Era só pra caçar. Quer ou não?',
    'b p|Foco, {nome} kk bora caçar comigo?', 'n p|Tô te chamando pra caçar, perobo. Vem?',
  ],
  // memória da semana: {coisa} = o assunto, {quando} = hoje/ontem/anteontem/uns dias atrás
  lembraSim: [
    '* *|Lembro sim, tu falou de {coisa} {quando}.', 'b *|Claro! Aquele papo de {coisa}, {quando}. E aí?', 'n *|Lembro. Tu tava falando de {coisa} {quando}.',
    'r *|Lembro, {coisa}. Falou {quando}.', 'b p|Lógico, {nome}. {coisa}, {quando}. Deu no que?', 'n ap|Lembro sim. E esse lance de {coisa}, resolveu?',
  ],
  lembraFundo: [
    '* *|Claro, tu vive falando de {coisa} kk', 'b *|Esquecer como? {coisa} é contigo mesmo kk', 'n ap|Lógico. Tu e esse teu {coisa}.',
    'b p|Kkkk {nome}, tu e {coisa}. Lembro sempre.', 'r *|Lembro. Tu fala disso direto.',
  ],
  lembraNao: [
    '* *|{coisa}? Não lembro não. Me fala de novo.', 'n *|Falou comigo de {coisa}? Passou batido, foi mal.', 'b *|Rapaz, não lembro. Conta de novo aí kk',
    'r *|Não lembro.', 'n p|Se falou, esqueci, {nome}. Conta aí.',
  ],
  lembraVoce: ['* *|Lembro de você sim.', 'b *|Claro que lembro, {nome}!', 'n *|Lembro. A gente já jogou junto.', 'r *|Lembro.'],
  puxaAssunto: [
    'n ap|E aquele lance de {coisa} que tu falou {quando}?', 'b ap|Ei, e o {coisa}? Tu tinha falado {quando}.', 'b p|{nome}, deu certo o negócio de {coisa}?',
    'n p|Fiquei pensando no que tu falou de {coisa} {quando}.', 'n c|E o {coisa}, tu falou {quando}. Como ficou?',
  ],
  temaDeNovo: [
    '* *|Lá vem tu com {coisa} de novo kk', 'b *|Tu e {coisa}, hein kk', 'n ap|{coisa} de novo? Já virou tua marca.', 'b p|Kkk {nome}, sabia que ia falar de {coisa}.',
    'r *|De novo {coisa}...',
  ],
  // pedir favor (só quando precisa): {coisa} = onde está morrendo, a dungeon do passe ou a peça que falta
  pedeAjuda: [
    '* *|Tô morrendo direto aqui em {coisa}. Cola aqui?', 'b *|Ô {nome}, me dá uma força aqui em {coisa}? Tá pesado kk', 'n *|Tá foda aqui em {coisa}. Pode vir ajudar?',
    'r *|Morri de novo em {coisa}. Vem cá, por favor.', 'b p|{nome}, salva teu parceiro aqui em {coisa} kk',
  ],
  pedeDungeon: [
    '* *|Tenho passe da {coisa}. Bora fazer junto?', 'b *|Peguei um passe da {coisa}! Topa entrar comigo?', 'n *|Tô com passe da {coisa} parado. Vamos?',
    'b p|{nome}, bora na {coisa}? Passe é meu kk', 'r *|Tenho passe da {coisa}. Se quiser ir, fala.',
  ],
  pedeEquip: [
    '* *|Tô sem {coisa} ainda. Tu tem sobrando?', 'n *|Tem {coisa} pra me arrumar? Tô sem.', 'b *|Ô {nome}, sobrou {coisa} aí? Tô pelado nisso kk',
    'r *|Se tiver {coisa} sobrando, me arruma.', 'b p|{nome}, quebra essa: tô sem {coisa}.',
  ],
  favorSim: ['* *|Valeu! Te chamo pro time.', 'b *|Boa! Te mandei o time.', 'n *|Valeu mesmo. Entra no time aí.', 'b p|É por isso que tu é meu parceiro kk Entra no time.'],
  favorEquipSim: ['* *|Valeu demais! Manda na troca que eu aceito.', 'b *|Show! Abre a troca aí.', 'n *|Valeu. Pode mandar na troca.'],
  favorNao: ['* *|Tranquilo, me viro.', 'n *|De boa, dou um jeito.', 'r *|Beleza. Sozinho mesmo.', 'b *|Sem problema, depois a gente vê.'],
  assuntoFavor: ['* *|Tô pedindo uma força com {coisa}. Pode ou não?', 'n *|Então, e {coisa}? Dá ou não?', 'b p|Foco, {nome} kk me ajuda com {coisa}?'],
  inglesAntes: ['* *|Kkk inglês agora?', '* *|Hã, inglês? Tá.', '* *|Entendi só um pouco kk', '* *|Tá chique, falando inglês kk'],
  // frase que ele não entendeu direito: mostra interesse, nunca concorda à toa (24/12: "parabéns" levava "Você e suas ideias
  // kk" e "quero grindar junto" levava "Fala mais disso depois"; essas falas saíram)
  outro: [
    '* e|Hm?', '* e|Sei.', 'n c|Ah, é? Conta mais.', 'b c|Kkk como assim?', 'r c|Sei.', 'n c|Ah, entendi. E aí?',
    'n ap|É mesmo? Me explica isso.', 'b ap|Oxe, conta isso direito kk', 'n ap|Peraí, tô no meio de uma luta. Fala de novo?', 'r ap|Hm. Fala mais.', 'b p|Tu e tuas histórias, {nome} kk E aí?', 'n p|Diz aí, {nome}, tô ouvindo.',
    'n ap|Não peguei direito, repete aí?', 'b p|Peraí, me perdi kk Explica.',
  ],
  repetiu: ['* *|Já falei kk', 'n *|Você já perguntou isso.', 'b *|Kkk de novo?', 'r *|Já respondi.', 'b ap|Tá testando se eu tô ouvindo? kk', 'n p|Mesma resposta de antes, parceiro kk'],
  seco: ['* *|...', '* *|Tô ocupado.', '* *|Agora não.', '* *|Hm.'],
  tranquilo: ['* *|Tranquilo.', 'n *|Beleza, outra hora.', 'b *|De boa, fica pra próxima.', 'r *|Tá.'],
  cacaSim: [
    'n *|Bora. Onde?', 'b *|Bora!! Já tô indo.', 'r *|Bora, preciso descontar em alguém.', 'b ap|Partiu! Quem matar menos paga a poção kk',
    'n ap|Fechou, me espera aí.', 'b p|Achei que nunca ia chamar. Bora!', 'n p|Sempre, parceiro. Tô indo.',
  ],
  cacaNao: [
    '* e|Não, valeu.', 'n c|Agora não, tô {atividade}.', 'r c|Hoje não tô a fim.', 'r ap|Hoje não, {nome}. Dia ruim, prefiro sozinho.',
    'n ap|Agora não dá, tô no meio de uma coisa. Mais tarde?', 'b ap|Agora não, mas cobra depois que eu vou!', 'r p|Hoje não, irmão. Não leva a mal.',
  ],
  cacaFrio: ['* *|Vou sozinho, valeu.', '* *|Prefiro caçar sozinho hoje.', '* *|Não, tô de boa assim.', 'r *|Não.', '* *|Com você? Hoje não.'],
  timeFrio: ['* *|Não, valeu.', '* *|Prefiro ficar sozinho.', 'r *|Não.'],
  ajudaFrio: ['* *|Se vira aí.', '* *|Agora você lembra de mim?', 'n *|Não dá.'],
  cacaTalvez: [
    'n *|Daqui a pouco. Termino isso aqui e vou.', 'b ap|Me dá uns minutinhos e eu colo.', 'n ap|Talvez. Deixa eu ver aqui.',
    'r ap|Sei lá. Pergunta de novo daqui a pouco.', 'n p|Dá 10 minutos? Tô fechando uma coisa.',
  ],
  cacaSemTempo: [
    '* *|Vou sair já já, não vai dar.', 'n ap|Tô saindo agora, amanhã a gente vai.', 'b p|Pô, justo agora que eu ia sair. Amanhã cedo?',
  ],
  timeSim: [
    'n *|Manda o convite.', 'b *|Manda aí!', 'b ap|Já era pra ter mandado kk', 'n p|Manda que eu aceito.', 'r ap|Manda. Mas não me deixa morrer.',
  ],
  timeNao: [
    '* e|Prefiro não.', 'n c|Agora não, valeu.', 'r ap|Hoje não, tô melhor sozinho.', 'n ap|Agora não dá, mais tarde.', 'r p|Hoje não, {nome}. Amanhã sim.',
  ],
  timeTalvez: ['n *|Daqui a pouco.', 'b ap|Já já, termino aqui e entro.', 'n p|Espera um pouco que eu entro.'],
  timeSemTempo: ['* *|Tô saindo, não vai dar.', 'n ap|Vou ter que sair, amanhã eu entro.'],
  ajudaSim: [
    '* e|Tá, onde?', 'n c|Tô indo.', 'b ap|Segura aí que eu tô chegando!', 'r ap|Aguenta aí, tô indo.', 'n p|Já tô correndo, aguenta!',
    'b p|Ninguém mexe com meu parceiro. Tô indo!',
  ],
  ajudaNao: [
    '* e|Não dá, foi mal.', 'n c|Tô longe, não vou chegar a tempo.', 'r ap|Agora não consigo, {nome}.', 'n ap|Tô enrolado aqui, segura aí sozinho.',
  ],
  ajudaTalvez: ['n *|Tô terminando aqui, se aguentar eu vou.', 'n ap|Me dá um minuto.'],
  ajudaSemTempo: ['* *|Vou sair agora, desculpa.'],
  talvezPronto: ['n *|Pronto, terminei. Bora?', 'b *|Prontinho! Tô indo aí.', 'n ap|Liberado. Onde você tá?', 'b p|Voltei! Agora sim, bora.', 'r ap|Terminei. Ainda quer ir?'],
  talvezTime: ['n *|Pronto, pode mandar o convite.', 'b ap|Liberei aqui, manda o time!', 'n p|Agora sim, manda.'],
  puxaAceito: ['b *|Boa! Te espero.', 'n *|Fechou, vem.', 'b p|Isso! Bora!'],
  puxaRecusado: ['n *|Beleza, outra hora.', 'r *|Tá. Sozinho de novo então.', 'b ap|Tranquilo, fica pra próxima.', 'r p|Poxa. Ok.'],
  oiLogin: [
    'n a|Opa, entrou! Salve, {nome}.', 'b a|Eae {nome}! Que bom que entrou.', 'r a|Oi, {nome}.', 'n p|Fala, {nome}. Bora?',
    'b p|Até que enfim! Tava esperando você.', 'r p|Oi. Dia meio pesado aqui, mas bom te ver.', 'b ap|Entrou! Hoje eu tô com sorte, bora aproveitar.',
  ],
  saudade: [
    'n ap|Ué, sumiu? Achei que tinha desistido do jogo.', 'b ap|Olha ele! Sumiu uns dias, hein.', 'r ap|Lembrou que eu existo?',
    'b p|Senti falta, sério. Caçar sozinho é um saco.', 'n p|Tava sumido, {nome}. Tá tudo bem?', 'r p|Sumiu e nem avisou. Mas tá, bom te ver.',
  ],
  // parte 4: fundou o clã ({cla} = nome)
  contaCla: [
    'b *|Fundei meu clã! {cla}. Agora é crescer.', 'b ap|Agora tenho clã: {cla}. Bora ver se vira cidade kk', 'n ap|Fundei o {cla} agora há pouco.',
    'b p|{nome}, fundei o {cla}! Tu é sempre bem-vindo lá, viu?', 'r *|Fundei o {cla}. Pelo menos isso deu certo hoje.',
  ],
  contaNivel: [
    'b *|Subi pro Nv {nivel}!', 'b ap|Nv {nivel}! Tô chegando, hein.', 'n ap|Peguei o Nv {nivel} agora.', 'b p|NV {nivel}! Fala que eu sou o melhor kk',
    'r ap|Pelo menos subi pro {nivel}. Alguma coisa boa hoje.',
  ],
  reclama: [
    'r ap|Morri três vezes seguidas. Que ódio.', 'r ap|Esse jogo hoje tá contra mim.', 'r p|Dia ruim. Só falando mesmo.',
    'r ap|Os monstros tão impossíveis hoje.', 'r p|Nada dá certo hoje, {nome}.',
  ],
  comenta: [
    'n ap|Achei um campo bom aqui, quase sem ninguém.', 'b ap|Fiz uma luta linda agora, pena que ninguém viu.', 'n ap|Hoje tô usando {roupa}, gostou?',
    'b p|Tava pensando, a gente devia fazer uma dungeon junto.', 'n p|Vi um pessoal da Geada passando por aqui.', 'b ap|Bati meu recorde de kill hoje.',
    'n ap|Pescar acalma, hein. Quem diria.', 'b p|Hoje acordei com sorte, até o drop tá vindo.',
  ],
  pergunta: [
    'n ap|E aí, como tá aí?', 'n ap|Tá fazendo o quê?', 'b ap|Já subiu de nível hoje?', 'n p|Tá vivo, {nome}?', 'b p|Que horas você sai hoje?',
  ],
  chamaCaca: [
    'n ap|Bora caçar?', 'b ap|Bora upar junto? Tá rendendo aqui.', 'b p|Vem caçar comigo, tá bom demais aqui!', 'n p|Bora? Sozinho tá chato.',
  ],
  mandaPedido: ['n *|Te mandei pedido de amizade, aceita aí.', 'b *|Mandei pedido! A gente combina demais na caça.', 'n *|Ei, te adicionei. Bora jogar mais vezes junto.',
    'b *|Aceita meu pedido aí, parceiro.', 'r *|Mandei pedido. Se quiser, aceita.'],
  meuPedidoAceito: ['b *|Boa! Agora é oficial kk', 'n *|Fechou, parceiro.', 'b *|Aê! Agora não tem desculpa pra não me chamar.'],
  meuPedidoRecusado: ['n *|Ah, beleza. Sem problema.', 'r *|Tá. Entendi.', 'b *|Tranquilo, outra hora quem sabe.'],
  pedidoAceito: [
    'n *|Aceitei.', 'b *|Aceito! Bora jogar junto.', 'n ca|Fechou, agora é parceria.', 'b ca|Aceitei! Mas não vai sumir, hein.',
    'b ap|Já era pra ter mandado antes kk', 'r *|Tá, aceitei.',
  ],
  pedidoJaAmigo: ['* *|A gente já é amigo, ué kk', '* *|Já tá na minha lista, esqueceu?'],
  pedidoEstranho: [
    '* *|Nem te conheço ainda.', '* *|Opa, quem é você? Joga um pouco comigo primeiro.', 'n *|Calma, a gente nem se falou ainda.',
    'b *|Haha, assim do nada? Caça um pouco comigo antes.', 'r *|Não adiciono quem eu não conheço.',
  ],
  pedidoInsiste: ['* *|Já falei que não, calma.', '* *|De novo? Dá um tempo.', 'r *|Insistir não vai ajudar.'],
  pedidoMagoa: [
    '* *|Depois do que rolou? Não.', '* *|Ainda não, {nome}.', '* *|Me dá um tempo primeiro.', '* p|Não tô pronto pra isso de novo.',
  ],
  pedidoNaoGosta: ['* *|Não, valeu.', '* *|Acho que não, {nome}.', '* *|Do jeito que você me trata? Não.', 'n *|Não rola.', 'r *|Nem pensar.'],
  pedidoHumor: ['r *|Hoje não, tô de cabeça cheia.', 'r *|Pergunta outro dia.', 'r ca|Agora não tô a fim, mas não é com você.'],
  pedidoCedo: [
    '* *|Ainda não. A gente mal jogou junto.', 'n *|Vamos caçar mais umas vezes, aí eu aceito.', 'b *|Quase! Mais umas caçadas e fecha.',
    'n c|Te conheço pouco ainda. Calma.',
  ],
  desfazer: [
    '* *|Pra mim deu. Vou te tirar da lista.', '* *|Não dá mais, {nome}. Cada um pro seu lado.', '* *|Cansei. Tirei você dos amigos.',
    '* p|Nunca achei que ia fazer isso com você. Mas deu.', '* *|Amizade não é isso. Falou.',
  ],
  ev_ajudou: ['* e|Valeu pela ajuda.', 'n ca|Valeu, chegou na hora!', 'b ap|Isso! Salvou a luta!', 'r ap|Valeu. Precisava.', 'b p|Esse é meu parceiro!'],
  ev_salvou: [
    '* e|Caramba, valeu. Me salvou.', 'n ca|Ia morrer, valeu mesmo!', 'b ap|Você me salvou! Fico te devendo essa.', 'b p|Por isso que você é meu parceiro.',
    'r ap|Valeu, sério. Hoje nada dava certo.',
  ],
  ev_presente: [
    '* e|Pra mim? Valeu.', 'n ca|Opa, valeu!', 'b ap|Caramba, nem precisava! Valeu demais.', 'b p|Você é demais, {nome}.', 'r ap|Valeu. Melhorou meu dia.',
  ],
  ev_abandonou: [
    '* e|Valeu por nada.', '* ca|Me largou lá sozinho, hein.', 'r ap|Sério que você me deixou lá?', '* p|Pô, {nome}. Me deixou na mão.',
    'r *|Nunca mais conto com você numa luta.',
  ],
  ev_deixouMorrer: [
    '* ca|Morri e você ali parado.', 'r ap|Tava do lado e não fez nada?', '* p|Você viu eu morrendo, {nome}.', 'n ap|Podia ter ajudado, hein.',
  ],
  ev_roubouKill: ['n *|Ei, esse era meu.', 'b ap|Roubou meu kill, safado kk', 'r *|Para de roubar meu monstro.', 'n p|Essa foi minha, hein kk'],
};

// lembranças que ele puxa no meio da conversa (o que aconteceu com aquela pessoa); {lugar} = onde foi
const LEMBRA = {
  salvou: ['Ainda lembro daquela vez em {lugar} que você me salvou.', 'Até hoje penso naquela de {lugar}, se não fosse você...'],
  presente: ['Aliás, ainda tô usando aquilo que você me deu.'],
  ajudou: ['Aquela ajuda em {lugar} foi boa, hein.'],
  abandonou: ['Só não me larga igual em {lugar}, hein.', 'Ainda tô lembrando daquela de {lugar}...'],
  xingou: ['E sem aquela grosseria de antes, né.'],
  deixouMorrer: ['Só não me deixa morrer de novo igual em {lugar}.'],
  removeu: ['Achei que você tinha desistido de mim.'],
};

// disse que vai, vai (André 25/12, shared/keingeam-palavra.js): o que ele responde quando não dá, quando não entendeu ou não sabe
// fazer aquilo, e o que diz no caminho. {metros} = a distância até a pessoa
const NAO_DA = {
  NaoDaOcupado: ['* *|Não vai dar agora, tô no meio de uma missão.', 'n *|Agora não dá, deixa eu fechar essa luta aqui primeiro.', 'b *|Agora não consigo, tô enrolado numa missão aqui kk', 'n ap|Agora não dá, {nome}. Me chama daqui a pouco.'],
  NaoDaMar: ['* *|Tu tá no mar, não tenho como chegar.', 'n *|Não dá, tu tá na água. Encosta no cais e me chama.', 'b *|No meio do mar não dá kk Encosta em terra e me chama.'],
  NaoDaLonge: ['* *|Não vai dar agora, não tenho como chegar aí.', 'n *|Tô longe demais, não chego aí agora.', 'b *|Longe demais pra mim agora kk Se passar por aqui me chama.', 'r *|Não dá. Longe demais.'],
  NaoDaCaminho: ['* *|Não vai dar, não tem caminho daqui até aí.', 'n *|Daqui eu não acho caminho pra chegar aí. Vem mais pra perto da estrada?'],
  NaoSei: ['* *|Isso não vai dar agora, foi mal.', 'n *|Pô, isso aí não vai dar agora.', 'b *|Essa eu fico te devendo kk Agora não dá.', 'r *|Não vai dar, tô cuidando das minhas coisas.', 'n ap|Agora não dá, {nome}. Se for pra lutar me chama.'],
};
const FRIO_MOTIVO = ['* *|Contigo? {motivo}, esqueceu?', 'n *|Hoje não. {motivo}, ainda tô com isso na cabeça.', 'r *|Não. {motivo}.', 'b *|Rapaz, {motivo}. Deixa pra outra hora.'];
// por que ele gosta ou não da pessoa (shared/keingeam-relacao.js); {motivo} = "tu me salvou em tal lugar"
const RELACAO = {
  cacaFrioMotivo: FRIO_MOTIVO, timeFrioMotivo: FRIO_MOTIVO, ajudaFrioMotivo: FRIO_MOTIVO,
  relAmigo: ['* *|Tu é meu amigo de verdade. {motivo}, isso eu não esqueço.', 'n *|Gosto de tu, sim. {motivo}.', 'b *|Claro que é meu amigo! {motivo}, pô kk', 'r *|É meu amigo, sim. {motivo}.'],
  relParceiro: ['* *|Tu é meu parceiro de caça. {motivo}.', 'n *|Parceiro de caça, com certeza. {motivo}.', 'b *|Meu parceiro de caça kk {motivo}.', 'r *|Pra caçar eu confio em tu. {motivo}.'],
  relConhecido: ['* *|A gente ainda tá se conhecendo, mas {motivo}. Já é um começo.', 'n *|Te acho gente boa. {motivo}.', 'b *|Tô gostando de tu kk {motivo}.', 'r *|Normal. {motivo}, isso conta.'],
  relPouco: ['* *|A gente mal se conhece ainda.', 'n *|Te conheço pouco ainda. Bora caçar umas vezes que eu te digo.', 'b *|Ainda não sei kk A gente jogou pouco junto.', 'r *|Sei lá, a gente quase não se fala.'],
  relRival: ['* *|Tu é meu rival, e eu gosto disso.', 'n *|Rival. Um dia a gente resolve quem é melhor.', 'b *|Meu rival favorito kk Vai ter troco.', 'r *|Rival. E eu não esqueci da última.'],
  relRuim: ['* *|{motivo}. Achou que eu ia esquecer?', 'n *|Fiquei chateado, sim. {motivo}.', 'b *|Pô, {motivo}, né. Mas passa.', 'r *|{motivo}. É por isso.'],
  relRuimSeco: ['* *|Só não me sinto à vontade contigo.', 'n *|Prefiro ficar na minha.', 'r *|Não quero falar disso.'],
  relSemRaiva: ['* *|Raiva? Não, tá tudo certo.', 'n *|Tô de boa contigo, relaxa.', 'b *|Que raiva o quê kk Tá tudo certo.', 'r *|Contigo não. Só tô num dia ruim.'],
  relIrmao: ['* *|Tu é meu irmão, isso não muda nunca.', 'n *|Irmão é irmão, {nome}. Precisa nem perguntar.', 'b *|Meu irmão, meu melhor amigo e o mais chato também kk', 'r *|Tu é meu irmão. Até em dia ruim.'],
  relIrmaoRuim: ['* *|De tu? Nunca, {nome}.', 'n *|Contigo não dá pra ficar com raiva, {nome}.', 'b *|Fiquei chateado uns 5 minutos kk Já passou.', 'r *|Tô num dia ruim, mas não é contigo.'],
};
// compromisso marcado, afinidade e pazes (André 25/12, pontos 3 a 5): shared/keingeam-compromisso.js
const ENCONTRO = {
  compFechado: ['* *|Fechado, {quando}. Eu entro.', 'n *|Marcado: {quando}. Se não der, me avisa antes.', 'b *|Fechou! {quando} eu tô on. Não vai furar, hein kk', 'r *|Tá, {quando}. Vou estar lá.'],
  compQueHoras: ['* *|Pode ser. Que horas?', 'n *|Bora. Que horas fica bom pra tu?', 'b *|Opa, bora! Que horas?', 'r *|Pode ser. Diz a hora.'],
  compForaHora: ['* *|{quando} eu não jogo. Só entro da meia-noite em diante, ou de manhã.', 'n *|Nesse horário não dá, eu tô na vida real. Depois da meia-noite pode ser?', 'r *|{quando} não dá. Marca depois da meia-noite.'],
  compLonge: ['* *|Tá muito longe ainda, não vou prometer. Me chama na semana.', 'n *|Nem sei como vai tá minha semana. Marca mais perto.'],
  compOcupado: ['* *|{quando} já marquei com outra pessoa. Outro horário?', 'n *|Nesse horário já tô comprometido. Pode ser outro?'],
  compNaoDa: ['* *|{quando} não vai dar pra mim. Outro dia?', 'n *|Não posso garantir {quando}. Melhor não marcar.', 'r *|{quando} não. Deixa pra outro dia.'],
  compEstranho: ['* *|A gente mal se conhece. Me chama quando eu tiver on.', 'n *|Prefiro não marcar ainda. Se me ver on, chama.'],
  compNao: ['* *|Contigo não quero marcar nada agora.', 'r *|Não.', 'n *|Melhor não.'],
  compDesmarcou: ['* *|Beleza, sem problema. Valeu por avisar.', 'n *|Tranquilo, a gente marca outro dia.', 'b *|De boa! Avisando antes tá tudo certo.', 'r *|Tá. Pelo menos avisou.'],
  compLembra: ['* *|Tá de pé: {quando}.', 'n *|A gente marcou {quando}. Tô contando contigo.', 'b *|Claro que lembro! {quando}.'],
  compNada: ['* *|A gente não marcou nada. Quer marcar?', 'n *|Que eu lembre, não tem nada marcado.'],
  compChegou: ['* *|Cheguei na hora marcada. Bora, tô indo aí.', 'n *|Opa, como combinado. Tô indo te encontrar.', 'b *|Aqui estou, na hora! Tô indo aí, bora caçar.', 'r *|Tô aqui, como falei. Tô indo aí.'],
  compChegouLonge: ['* *|Tô on, como combinado. Mas daqui não consigo chegar em tu agora. Vem mais pra perto?', 'n *|Entrei na hora que a gente marcou. Só não dá pra ir até aí, tu consegue vir?'],
  compFurou: ['* *|Ó, fiquei te esperando e tu não apareceu.', 'n *|A gente tinha marcado e tu não veio. Aconteceu alguma coisa?', 'b *|Furou comigo, hein kk Próxima vez avisa.', 'r *|Entrei só por tua causa e tu não veio.'],
  compFurouIrmao: ['* *|Me deu bolo, né kk Tudo bem, irmão perdoa.', 'n *|Fiquei plantado te esperando kk Bora agora?', 'r *|Bolo de irmão dói menos kk Bora?'],
  compFalhei: ['* *|Foi mal, não consegui entrar na hora que a gente marcou.', 'n *|Eu furei contigo, desculpa. Não consegui entrar. Marca de novo?', 'r *|Foi mal pelo furo. Não deu pra entrar.'],
  afimAchou: ['* *|Sério? {coisa} é comigo mesmo. A gente vai se dar bem.', 'n *|Olha aí, eu também curto {coisa}. Já ganhou ponto.', 'b *|Mentira! Eu amo {coisa} também kk', 'r *|{coisa} eu também curto. Melhorou meu dia.'],
  afimNao: ['* *|Poxa, eu gosto tanto de {coisa}. Cada um com seu gosto.', 'n *|Aí a gente discorda, {coisa} eu curto muito.', 'b *|Como assim? {coisa} é bom demais kk'],
  afimSim: ['* *|A gente combina, sim. Os dois curtem {coisa}.', 'n *|Combina. {coisa} já é um bom começo.', 'b *|Demais! Quem curte {coisa} já é meu amigo kk'],
  afimJogo: ['* *|No jogo a gente combina bem. Já caçamos juntos vários dias.', 'n *|Pra jogar, combina. O resto eu ainda tô descobrindo.'],
  afimPouco: ['* *|Ainda não sei. Me conta do que tu gosta.', 'n *|Te conheço pouco pra dizer. O que tu curte fazer?'],
  desculpaAjuda: ['* *|{motivo}. Desculpa é fácil de falar. Me ajuda numa luta que a gente conversa.', 'n *|Tá, ouvi. Mas {motivo}. Prefiro ver tu fazer do que falar.', 'r *|{motivo}. Palavra não resolve.'],
  paz: ['* *|Valeu por isso. O que passou, passou.', 'n *|Tu não precisava ter feito isso. Tá tudo certo entre a gente.', 'b *|É assim que se faz! Já esqueci o resto.', 'r *|Tá, isso valeu mais que desculpa. Estamos bem.'],
  pazDesculpa: ['* *|Tá bom, vamos deixar isso pra lá.', 'n *|Tá desculpado. Só não repete.', 'r *|Tá. Passou.'],
  relIrmaoBico: ['* *|Tô de bico contigo só hoje kk Amanhã passa.', 'n *|Um pouquinho, por hoje. Amanhã nem lembro.', 'b *|Tô nada kk Só vou te zoar o dia todo por isso.'],
};
const PALAVRA = {
  ...Object.fromEntries(['caca', 'ajuda'].flatMap((c) => Object.entries(NAO_DA).map(([k, v]) => [c + k, v]))),
  ajudaComQue: ['* *|Ajuda com o quê?', 'n *|O que tu precisa?', 'b *|Fala aí, o que foi?', 'r *|Com o quê?', 'n ap|Diz aí, {nome}, é pra quê?'],
  ajudaPacks: ['* *|Tua carga só tu mexe, mas vou aí te dar cobertura.', 'n *|Nos teus packs eu não consigo mexer, mas tô indo ficar de olho enquanto tu descarrega.', 'b *|Carregar eu não consigo, só o dono pega kk Mas tô indo te cobrir.'],
  ajudaCheguei: ['* *|Cheguei.', 'n *|Pronto, cheguei. Bora.', 'b *|Cheguei! Bora kk', 'r *|Tô aqui.', 'n ap|Cheguei, {nome}.'],
  ajudaACaminho: ['* *|Tô a caminho, faltam uns {metros} m.', 'n *|Tô indo, uns {metros} m ainda.', 'b *|Calma que eu tô chegando kk Faltam uns {metros} m.', 'r *|Tô indo. Uns {metros} m.'],
  ajudaJaAqui: ['* *|Tô aqui do teu lado.', 'n *|Já tô aqui contigo.', 'b *|Olha pro lado kk Tô aqui.'],
  ajudaNaoConsegui: ['* *|Foi mal, não consegui chegar aí.', 'n *|Não achei jeito de chegar aí, desculpa.', 'r *|Tentei ir e não consegui chegar. Foi mal.'],
  ajudaSeguir: ['* *|Tô indo. Vai na frente que eu te sigo.', 'n *|Beleza, tô indo contigo.', 'b *|Bora! Vai na frente que eu vou atrás kk', 'r *|Tá, tô indo. Vai na frente.'],
  ajudaSigo: ['* *|Tô contigo. Vai na frente.', 'n *|Pronto, pode ir que eu te sigo.', 'b *|Tô na tua cola kk Vai na frente.', 'r *|Tô aqui. Pode ir.'],
  ajudaVouSair: ['* *|Vou ter que sair agora. Valeu pela companhia.', 'n *|Deu minha hora aqui. A gente continua depois.', 'b *|Tenho que ir, foi massa! Até a próxima.'],
  onde: ['* *|Onde tu tá?', 'n *|Beleza. Tu tá onde?', 'b *|Bora! Onde é que tu tá?', 'r *|Tá. Diz onde tu tá.'],
  ondeTime: ['* *|Te mandei time. Aceita que aí eu vejo onde tu tá.', 'n *|Beleza. Aceita o time que eu te acho no mapa, ou diz onde tu tá.', 'b *|Bora! Aceita o time aí, que eu não sei onde tu tá kk', 'r *|Tá. Aceita o time, ou diz onde tu tá.'],
  ondeNaoSei: ['* *|Não sei onde é isso. Tem algum lugar conhecido perto?', 'n *|Esse lugar eu não conheço. Me chama pro time que eu te acho.', 'b *|Nunca ouvi falar kk Me chama pro time que eu te acho.'],
  ondeNaoTeVi: ['* *|Não tô te vendo aqui. Onde tu tá?', 'n *|Procurei e não te achei. Tu tá onde?', 'b *|Cadê tu? Aqui não tem ninguém kk'],
  ondeNaoTeViTime: ['* *|Não te achei aqui. Te mandei time, aceita que eu te vejo no mapa.', 'n *|Não tô te vendo. Aceita o time aí que eu te acho.'],
  compCade: ['* *|Entrei, como combinado. Onde tu tá?', 'n *|Opa, tô on na hora que a gente marcou. Tu tá onde?', 'b *|Na hora marcada! Cadê tu?', 'r *|Tô on, como falei. Onde tu tá?'],
  compCadeTime: ['* *|Entrei, como combinado. Te mandei time, aceita aí.', 'n *|Opa, tô on na hora que a gente marcou. Aceita o time, ou diz onde tu tá.', 'b *|Na hora marcada! Aceita o time aí e bora caçar.', 'r *|Tô on, como falei. Aceita o time.'],
  ajudaNaoDeu: ['* *|Foi mal, não vai dar mais.', 'n *|Acabou não dando, desculpa.', 'r *|Não deu. Fica pra próxima.'],
  ajudaNaoVeio: ['* *|Foi mal, agora não tenho como chegar aí.', 'n *|Desculpa, não deu. E agora não consigo chegar aí.'],
  ajudaTerminou: ['* *|Vou voltar pras minhas coisas. Se precisar, me chama.', 'n *|Vou cuidar das minhas coisas aqui, qualquer coisa chama.', 'b *|Vou nessa cuidar do meu clã kk Qualquer coisa grita.'],
  // quebraram o time sem dizer nada (André 25/12: "qual foi, por que tu quebrou o time?"), e a resposta da pessoa
  quebrou: ['* *|Qual foi? Por que tu quebrou o time?', 'n *|Ué, saiu do time? Não precisa mais não?', 'b *|Oxe, me tirou do time por quê? kk', 'r *|Qual foi, quebrou o time do nada?'],
  quebrouTchau: ['* *|Ah, então tá bom. Falou!', 'n *|De boa, vai lá. Tchau!', 'b *|Tranquilo! Até mais, qualquer coisa me chama.', 'r *|Tá bom então. Falou.'],
  quebrouVolta: ['* *|Ah, de boa kk Onde tu tá?', 'n *|Acontece. Me diz onde tu tá.'],
  quebrouVoltaTime: ['* *|Ah, de boa kk Mandei o time de novo.', 'n *|Acontece. Aceita o time aí.', 'b *|Kkk achei que tinha feito algo. Aceita aí o time.'],
  quebrouVoltaSim: ['* *|Ah, de boa kk Tamo junto então.', 'n *|Acontece. Continua aí que eu acompanho.', 'b *|Kkk achei que tinha feito algo. Bora continuar.'],
  ajudaLiberado: ['* *|Beleza, qualquer coisa me chama.', 'n *|Fechou. Se precisar é só chamar.', 'b *|Tmj! Vou voltar pras minhas coisas.'],
};

// o que ele mesmo pediu ou perguntou (André 26/12): shared/keingeam-recente.js; {coisa} = o pedido, ou a fala dele de antes
const RECENTE = {
  favorDepois: ['* *|Beleza, quando der tu me fala.', 'n *|Sem pressa, depois a gente vê isso.', 'b *|Tranquilo, me avisa quando puder kk', 'r *|Tá. Quando der, me fala.', 'b p|De boa, {nome}, quando tu puder.'],
  pediuAjuda: ['* *|Era uma força em {coisa}, eu tava morrendo direto. Ainda dá?', 'n *|Te pedi pra me ajudar em {coisa}. Pode agora?', 'b *|Era pra me salvar em {coisa} kk Bora?'],
  pediuAjudaJa: ['* *|Era uma força em {coisa}, mas já me virei.', 'n *|Tava apanhando em {coisa} e pedi ajuda. Já passou.', 'b *|Era pra me salvar em {coisa} kk Já resolvi.'],
  pediuDungeon: ['* *|Era pra gente fazer a dungeon {coisa}, eu tenho o passe. Topa?', 'n *|Te chamei pra dungeon {coisa}, o passe tá aqui ainda. Vamos?', 'b *|A dungeon {coisa}, esqueceu? kk Tô com o passe. Bora?', 'r *|A dungeon {coisa}. Tenho o passe. Quer ir ou não?'],
  pediuDungeonJa: ['* *|Era pra fazer a dungeon {coisa}, mas já me virei.', 'n *|Tinha te chamado pra dungeon {coisa}. Já resolvi, de boa.', 'b *|Era a dungeon {coisa} kk Relaxa, já dei um jeito.'],
  pediuEquip: ['* *|Era {coisa}, ainda tô sem. Tu tem sobrando?', 'n *|Te pedi {coisa}, se tivesse sobrando. Tem?', 'b *|{coisa}, esqueceu? kk Tô sem ainda. Tem aí?', 'r *|{coisa}. Tô sem. Tem ou não?'],
  pediuEquipJa: ['* *|Era {coisa}, mas já me virei.', 'n *|Tinha te pedido {coisa}. Já me virei, valeu.', 'b *|Era {coisa} kk Relaxa, já dei um jeito.'],
  pediuEquipLarga: ['* *|Era {coisa}. Ainda tô sem, mas uma hora eu arrumo.', 'n *|Te pedi {coisa}. Relaxa, uma hora cai.', 'b *|Era {coisa} kk De boa, eu caço uma.'],
  pediuDungeonLarga: ['* *|Era pra fazer a dungeon {coisa}. O passe tá guardado, fica pra outra.', 'n *|Te chamei pra dungeon {coisa}. Sem pressa, o passe tá guardado aqui.'],
  pediuFalta: ['* *|Era {coisa}. Ainda tá faltando.', 'n *|Tava precisando de umas coisas. Falta {coisa} ainda.', 'b *|Já esqueceu? kk Ainda preciso de {coisa}.', 'r *|Falta {coisa} ainda.'],
  pediuFaltaJa: ['* *|Era {coisa}, mas já me virei.', 'n *|Tava faltando {coisa}. Já consegui, valeu.', 'b *|Era {coisa} kk Relaxa, já arrumei.'],
  pediuEsqueci: ['* *|Ih, faz dias isso, nem lembro mais.', 'n *|Já faz tempo, esqueci também.', 'b *|Kkk faz dias, nem eu lembro mais.'],
  precisaLista: ['* *|Tô precisando de {coisa}. Se tiver sobrando, eu aceito.', 'n *|Faz uns dias que tô atrás de {coisa}.', 'b *|Já que perguntou kk tô atrás de {coisa}.', 'r *|{coisa}. Não consigo juntar isso.'],
  precisaListaFrio: ['* *|Tô atrás de {coisa}, mas eu me viro.', 'n *|Só {coisa}, mas tô juntando.'],
  precisaNada: ['* *|Tô tranquilo, valeu por perguntar.', 'n *|Agora não, tô de boa.', 'b *|Preciso de nada não, tô bem kk', 'r *|Não, tô tranquilo.', 'n ap|Tô tranquilo, {nome}. Valeu.'],
  pediuCaca: ['* *|Te chamei pra caçar junto. Bora?', 'n *|Era pra gente upar junto. Topa?', 'b *|Era pra caçar comigo, esqueceu? kk Bora?'],
  pediuCacaJa: ['* *|Tinha te chamado pra caçar, mas já passou.', 'n *|Era pra gente upar junto. Fica pra próxima.', 'b *|Era pra caçar comigo kk Outra hora a gente vai.'],
  tinhaPerguntado: ['* *|Eu tinha perguntado: "{coisa}"', 'n *|Perguntei "{coisa}"', 'b *|Já esqueceu? kk Era "{coisa}"'],
  tinhaDito: ['* *|Falei assim: "{coisa}"', 'n *|Eu disse "{coisa}"', 'b *|Presta atenção kk Falei "{coisa}"'],
  naoPedi: ['* *|Não pedi nada não, que eu lembre.', 'n *|Eu? Não lembro de ter pedido nada.', 'b *|Eu não pedi nada kk Tá me confundindo.'],
  lembreteEquip: ['* *|Conseguiu ver {coisa} pra mim?', 'n *|Lembra que te pedi {coisa}? Se tiver, me fala.', 'b *|Ó, ainda tô sem {coisa} kk Achou?'],
  lembreteDungeon: ['* *|E a dungeon {coisa}, bora agora?', 'n *|Ainda tô com o passe da dungeon {coisa}. Dá pra ir hoje?', 'b *|O passe da dungeon {coisa} tá aqui parado kk Vamos?'],
};

function linhas(lista, chave) {
  return lista.map((s, i) => {
    const m = /^([*rnb]+) ([*ecap]+)\|(.*)$/.exec(s);
    return m ? { id: `${chave}.${i}`, h: m[1], r: m[2], t: m[3] } : { id: `${chave}.${i}`, h: '*', r: '*', t: s };
  });
}
export const FALAS = Object.fromEntries(Object.entries({ ...BRUTO, ...BRUTO_CONVERSAS, ...PALAVRA, ...RELACAO, ...ENCONTRO, ...RECENTE }).map(([k, v]) => [k, linhas(v, k)]));
FALAS.lembra = Object.entries(LEMBRA).flatMap(([tipo, v]) => v.map((t, i) => ({ id: `lembra.${tipo}.${i}`, tipo, t })));
// quantas falas tem (para o relatório e o teste)
export const TOTAL_FALAS = Object.values(FALAS).reduce((a, l) => a + l.length, 0);
