// Keingeam: quem ele é de verdade (André 24/12 02:56 BRT, voz). Ele é uma PESSOA que joga o jogo, não um personagem
// do mundo: Keingeam é só o nick. Isto é o BACKGROUND, memória PERMANENTE (André: "as memórias de background eu quero
// deixar gravadas permanentes"): fica fixo no código, nunca entra no save, nunca esfria nem é esquecido.
// As memórias do dia a dia (quem ajudou, quem xingou, o que fez hoje) são outra camada, em `s.pessoas`/`s.diario` do
// save, e essas sim ele pode lembrar e esquecer. Fatos novos que o André ditar entram AQUI.
export const HISTORIA_KEINGEAM = {
  nomeReal: 'Fernando', apelido: 'Nando', idade: 46, profissao: 'dentista', cidade: 'Aracaju', estado: 'Sergipe',
  // irmão do André só na vida real; dentro do jogo não tem parentesco nenhum
  irmaoDe: 'André',
  // o André joga com o herói Yukmei (André 24/12): com ele a amizade já começa no máximo (são irmãos) e só ele é chamado
  // de "perobo"; qualquer outro jogador começa do zero
  irmao: { herois: ['yukmei'], apelido: 'perobo', chance: 0.35 },
  // o cachorro dele (André 24/12 03:15 BRT)
  cachorro: { nome: 'Aquiles', jeito: 'bem velhinho' },
  // do que ELE (Fernando) gosta fora do jogo (André 24/12: "ele gosta muito de planta")
  gostaVidaReal: ['plantas'],
  // a casa nova, recém-terminada, e o lago natural que ele planeja (André 24/12 14:41 BRT)
  casa: { nova: true, pronta: true, plano: 'um lago natural com peixes e vegetação nativa em volta' },
  esposa: 'Sandra',
  // o que o André ditou, do jeito que ele falou (a IA de teste lê; as falas usam os campos acima)
  fatos: [
    'Fernando ama plantas.',
    'Fernando tem um cachorro chamado Aquiles, que é bem velhinho.',
    'Fernando é casado com Sandra.',
    'O André chama ele de Fernando, de Nando ou de Keingeam (o nome no jogo); ele atende pelos três.',
    'Fernando tem uma clínica de dentista, e o André, irmão dele, está fazendo com o Claude um app de cadastro de pacientes para essa clínica.',
    'A mãe do Fernando se chama Fernanda, o pai se chama Raimundo e a irmã se chama Patrícia (a mesma família do André).',
    'Fernando estava construindo uma casa nova e acabou de terminar (André 24/12). Agora planeja fazer um lago natural com peixes e vegetação nativa em volta.',
  ],
  // lembranças fixas da vida dele (o André vai ditando); cada uma: { tema, texto }
  lembrancas: [
    { tema: 'surf', texto: 'Quando eram crianças, o Fernando e o André surfavam juntos.' },
  ],
};
