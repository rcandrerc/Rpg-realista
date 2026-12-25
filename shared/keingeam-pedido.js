// KEINGEAM: O QUE A PESSOA PEDIU (André 2026-12-25: se ele não entender, diz que não dá ou pergunta). Só leitura de texto já
// limpo (keingeam-entende.js limpa().nu), sem conhecer o jogo; quem faz é shared/keingeam-palavra.js.
const PACKS = /\b(packs?|descarreg\w+|carreg(a|ar|ando) (o|a|os|as|meu|minha|no|na) (carrinho|navio|barco|mercante|carga)|cargas?|carrinho|porao|mercante)\b/;
const LUTA = /\b(apanhando|morrendo|morri|couro|surra|sova|sacode|mat(a|ar|ando)|derrub\w+|boss|chefe|defend\w+|proteg\w+|atac\w+|invad\w+|invas\w+|geadas?|inimigos?|pvp|guerra|luta\w*|cac(a|ar|ada|ando)|farm\w*|up(a|ar|ando)|grind\w*|mobs?|bichos?|monstros?|lobos?|golens?|golem|maws?|socorro|derreter|amassar|moer|varrer|elite|xp)\b/;
const DUNGEON = /\b(dungeons?|masmorras?|raids?|fenda|gruta|passe)\b/;
const NAO_SEI = /\b(lenha|madeira|troncos?|arvores?|pedras?|ferro|minerios?|minerar|cavar|cristal|cristais|carvao|pesc\w+|peixes?|plant(a|ar|ando)|sementes?|colh\w+|constru\w+|casa|muros?|obra|torre|cidade|missao|missoes|diarias?|quest|entreg\w+|vend\w+|compr\w+|craft\w*|forja\w*|reforc\w+|upgrade|equipamentos?|armas?|ouro|dinheiro|grana)\b/;
const VIR = /\b(vem|venha|vir|cola|colar|chega|encosta|aparece|corre aqui|pulo aqui|me (segue|acompanha|encontra|escolta|cobre)|comigo|companhia|teleporta|aqui)\b/;
// "me segue aqui" (André 25/12: "aí eu vou lá para o spot de monstro, ele vai me seguir e vai me ajudar")
const SEGUE = /(?<!\b(nao|para de|parar de|precisa) )\b(me (segue|siga|acompanha|seguir)|(vem|venha|anda) (comigo|atras( de mim)?)|(gruda|cola) em mim|segue (eu|aqui|a gente))\b/;
// 'seguir' | 'packs' | 'dungeon' | 'luta' | 'naoSei' (entendeu, mas o corpo dele não faz isso para os outros) | 'vir' | null (não disse o quê)
export function lerTarefa(n) {
  return SEGUE.test(n) ? 'seguir' : PACKS.test(n) ? 'packs' : DUNGEON.test(n) ? 'dungeon' : NAO_SEI.test(n) ? 'naoSei' : LUTA.test(n) ? 'luta' : VIR.test(n) ? 'vir' : null;
}
// pedido dito como ordem que as regras de conversa não pegavam ("vem aqui me ajudar com os packs", "me escolta até Aurora", "pega
// lenha pra mim"): sem isto virava papo solto
const PEDIDO = /\b(vem|venha|bora|vamos|me ajuda|ajudar?)\b.*\b(packs?|carga|carrinho|descarreg\w+|mercante)\b|\bme (escolta|protege|cobre|defende|leva|busca)\b|\bvem (comigo|junto)\b|^(bora|vamos|partiu) (pescar|plantar|minerar|colher|construir|cavar|cortar)\b|^(vai|va) (pra|para|ate|la (na|no|em)|buscar|pegar|pro) (?!(casa|cama|la|inferno|caralho)\b)|^(fica|me espera|espera) (parado )?(ai|aqui)\b|^(faz|pega|busca|traz|compra|vende|corta|planta|constroi|leva|guarda|farma|coleta|minera) (?!(leve|tempo|favor|sentido|parte|mal|bem)\b).*\b(pra|para) (mim|eu)\b|^(faz|pega|busca|traz|corta|planta|constroi|farma|coleta|minera) (a|o|as|os|um|uma|uns|umas|minhas?|meus?) (lenha|madeira|pedra|ferro|missao|diaria|casa|muro|packs?)\b/;
export const ehPedido = (n) => PEDIDO.test(n) || SEGUE.test(n);
// para de seguir: "pode parar", "para de me seguir", "valeu pela ajuda" (só "valeu" não: pode ser por uma cura no meio da luta)
export const PARA = /\b(pode parar|(para|pare|parar) de (me )?(seguir|acompanhar)|nao (precisa )?(mais )?(me )?(segue|siga|seguir)( mais)?|ja deu|fica (por )?(ai|aqui)|valeu (pela|por) (ajuda|hoje|forca|companhia)|obrigado (pela|por) (ajuda|hoje|forca|companhia)|vou sair|to saindo)\b/;
// "tô no Juncal", "aqui perto do Lago Raso": a pessoa está dizendo onde está
export const AQUI = /\b(to|tou|estou|eu|aqui|perto|do lado|vem|fico|na frente)\b.*\b(no|na|nos|nas|em|do|da|de)\b|^(no|na|em|perto d[aoe]|do lado d[aoe])\b/;
// "tu falou que vinha", "cadê tu que não chega": cobrando a palavra dele
export const COBRA = /\b(falou|disse|falasse|dissesse|prometeu) que (tu |voce |vc )?(vinha|ia vir|ia ajudar|tava vindo|tava indo|vem)\b|\b(voce|tu|vc) nao (veio|vem|chega|apareceu)\b|^(nao veio|ta vindo|ta chegando|ja ta vindo|tu vem|voce vem|vem ou nao vem|vem logo)( mesmo| ainda| ne)?$/;
export const DISPENSA = /\b(pode ir|ta (liberado|dispensado)|nao precisa mais|nao precisa vir|deixa quieto|ja (terminei|acabei|resolvi|descarreguei)|era so isso)\b/;
// despedida (André 25/12: "falei, pô, valeu, vai lá fazer suas coisas, tchau... ele ficou tentando ainda ir atrás de mim"):
// encerra o chamado na hora. "Já volto", "me espera" e "vou nessa dungeon" não são despedida
const TCHAU = /\b(vai la( (fazer|cuidar|resolver)\b.*| entao| mano| cara| irmao| k+)?$|(vai|va|pode ir|volta|pode voltar) (fazer|cuidar|la fazer|la cuidar|pra?s?|para|nas?|das?) ?(as )?(tuas|suas|teu|seu|tua|sua) (coisas?|vida|cidade|base|farm|rumo|caca)|pode (ir|voltar)( embora| la| agora)?$|vai embora|pode ir embora|ta (liberado|dispensado)|(vou|to indo|ja vou) (embora|nessa|indo|la fazer|fazer (as |umas )?(minhas |outras )?coisas|resolver (umas|minhas)|cuidar d)|segue (teu|seu) (caminho|rumo)|(ate (mais|depois|logo|amanha|a proxima|outra hora|ja))|(depois|amanha|mais tarde) a gente (se (fala|ve)|joga|continua)|(tchau|xau|flw|fui)(,? \w+)?$|^falou(,? (ai|mano|cara|tmj|irmao|perobo|nando|brigado|k+))*$|^(tchau|xau|flw)\b)/;
const NAO_TCHAU = /\b(ja volto|volto (ja|logo|em)|(me|pera|perai) ?espera|espera (ai|aqui|eu)|nao (vai|va|vou) (embora|nessa|ainda)|vou nessa (dungeon|missao|fenda|toca|cidade|caca\w*|parada)|vem (comigo|junto|aqui)|me segue|bora|vamos)\b/;
export const ehDespedida = (n, it) => (TCHAU.test(n) || (it === 'tchau' && !/\bdormir\b.*\b(como|bem)\b/.test(n))) && !NAO_TCHAU.test(n);
// resposta ao "por que tu quebrou o time?": foi sem querer, ou quer ele de volta
export const VOLTA = /(?<!\bnao (foi )?)\b(sem querer|engano|me enganei|apertei (errado|sem)|cliquei (errado|sem)|errei|bug(ou)?|volta|vem|cola|entra (de novo|ai)|(manda|me da|da|chama|aceita|refaz|faz) (o |um |pro |pra )?(time|convite|grupo|pt|party)|me (segue|chama|convida))\b(?! (nao|sozinho))/;
// frase que promete ir ou fazer: só pode sair quando a cabeça decidiu mesmo ir (server/keingeam-ia.js e o teste da biblioteca)
export const PROMETE = /\b(to|tou|estou|ja to) (indo|chegando|correndo|colando|a caminho)\b|\b(ja|eu) (vou|colo) (ai|la|sim|agora|contigo|te ajudar|descarregar)\b|\b(vou|colo|chego|passo) ai\b|\bja (vou|colo|chego)\b|\bvou (te )?ajudar\b|\bme espera( ai)?\b|\bsegura ai que\b|\bpartiu\b|\bdeixa comigo\b/;
