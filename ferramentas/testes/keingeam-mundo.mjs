// Keingeam no mundo (parte 2, André 2026-12-23): corpo, jogo, conversa e amizade, separados dos outros bots.
// Confere: sem o servidor ligar ele não existe; entra e sai nas sessões da cabeça, com a roupa do dia; caça e sobe de nível
// como jogador do modo leve; estranho que pede amizade leva recusa; conversa no Local e no privado; com apreço vira amigo,
// aparece na lista e aceita time; tirar ele da lista dói; o pulo quando trava; o save volta igual; nada dos outros bots.
// Uso: node ferramentas/testes/keingeam-mundo.mjs
import './_relogio-fixo.mjs'; // 24/12: sorte com semente e relógio que só anda com a simulação: o mesmo resultado em toda máquina (falhava às vezes no CI)
import { readFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, KEINGEAM, LORE, CLA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const K = KEINGEAM, T0 = Date.parse('2026-12-24T03:00:00Z'); // meia-noite de Brasília
K.dia.extras = []; // sessões extras do André não entram no teste

// 1) sem o servidor ligar, ele não existe (testes e simuladores dos outros bots ficam como estavam)
{
  const s = new Simulacao(MAPA_CLAREIRA);
  for (let i = 0; i < 40; i++) s.passo(1 / 20);
  ok(!s.kein && !s.jogadores.has(K.id), 'desligado: nem cabeça nem corpo');
  ok(!s.amigosIa.some((x) => x.AMIGA?.conta === K.conta), 'não entra na lista dos bots (amigosIa)');
}

// o mundo de teste: relógio de verdade = base + tempo da simulação
function mundo(salvo = null, semente = 11) {
  const s = new Simulacao(MAPA_CLAREIRA);
  const w = { s, base: 0 };
  const k = s.ligarKeingeam(salvo, () => w.base + s.tempo * 1000);
  if (!salvo) k.cab.s.r = semente;
  w.k = k;
  w.sessao = () => { const D = k.cab.acordar(T0 + 6 * 3600e3 + (w.dias || 0) * 86400e3); return D.sessoes[0]; };
  w.entrar = () => { const x = w.sessao(); w.base = x.de + 500 - s.tempo * 1000; w.passos(25); return x; };
  w.passos = (n) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...s.passo(1 / 20)); return ev; };
  w.segundos = (seg) => w.passos(Math.round(seg * 20));
  return w;
}
const prontos = (s, j) => { j.criando = false; j.ciente = true; return j; };

// 2) entra na hora da sessão, como jogador do modo leve, rapaz, com a roupa que a cabeça escolheu
const w = mundo();
const ses = w.entrar();
const j = w.k.j;
ok(!!j && w.s.jogadores.get(K.id) === j, 'entrou no mundo na hora da sessão');
ok(j.leve && !j.bot && j.conta === K.conta && j.visual === 'cabelo_m', 'é um jogador do modo leve, rapaz, com a conta dele');
const roupa = w.k.cab.s.dia.roupa;
ok(LORE.pecas[roupa]?.[2]?.includes('cabelo_m') && String(j.aparencia?.lore || '').split('+').includes(roupa), `veste a roupa do dia (${roupa})`);

// 3) caça e sobe de nível (5 min de jogo)
w.segundos(300);
ok(j.prog.nivel >= 2, `caçou e subiu de nível (Nv ${j.prog.nivel})`);
ok((w.k.cab.s.armas?.Espada?.abates || 0) + (w.k.cab.s.armas?.Magia?.abates || 0) >= 3, 'abateu monstros');
ok(w.k.cab.s.nivel === j.prog.nivel, 'a cabeça sabe o nível de verdade');
ok(j.prog.pontos === 0, 'distribuiu os pontos de atributo');

// 4) estranho pede amizade: ele recusa (e não é de cara: a resposta chega depois de ler)
const a = prontos(w.s, w.s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }));
a.x = j.x + 3; a.z = j.z; a.prog.raca = K.raca;
w.s.definirAmigos('A', [], { rec: [], env: [] });
w.s.amigo('A', { acao: 'buscar', nome: 'kein' });
ok(a.busca?.has(K.conta), 'a busca pelo nome acha ele');
w.s.amigo('A', { acao: 'pedirC', c: K.conta });
ok(a.pedidosEnv.has(K.conta) && !a.amigos.has(K.conta), 'pedido enviado, sem resposta na hora');
let ev = w.segundos(20); // ele lê e digita como gente: se morreu ou estava lutando, a resposta pode passar de 20 s (espera até 60 s)
for (let i = 0; i < 4 && !ev.some((e) => e.para === 'A' && e.t === 'aviso' && /recusou/.test(e.texto)); i++) ev = ev.concat(w.segundos(10));
ok(!a.amigos.has(K.conta) && ev.some((e) => e.para === 'A' && e.t === 'aviso' && /recusou/.test(e.texto)), 'estranho: ele recusa');

// 5) conversa no Local (perto) e ele responde no Local
a.x = j.x + 3; a.z = j.z; a.chatT = -99;
const local = w.s.chat('A', { canal: 'local', texto: 'eae, tudo bem?' });
ok(local?.ouvem?.includes(K.conta), 'ele ouve quem fala perto');
w.s.receberChat(local); w.s.ouvirKeingeam(local);
ev = w.segundos(40);
const resp = ev.find((e) => e.t === 'chat' && e.para === 'A' && e.c === K.conta);
ok(!!resp && resp.texto.length > 1, `responde (no Local, ou no privado se já se afastou): "${resp?.texto}"`);

// 5b) falaram com ele no Local: ele para e fica virado para quem falou (não sai correndo e responde de longe)
{
  a.chatT = -99; a.x = j.x + 3; a.z = j.z;
  const loc = w.s.chat('A', { canal: 'local', texto: 'você caça aqui sempre?' });
  if (loc) { w.s.receberChat(loc); w.s.ouvirKeingeam(loc); }
  w.segundos(1);
  const lutando = w.s.emCombate(j);
  ok(lutando || (!!w.k.conversa && !j.leveRota), `ele para para conversar no Local${lutando ? ' (estava lutando: termina a luta antes)' : ''}`);
  w.k.conversa = null;
}
// 5c) sussurro sem ser amigo: o Keingeam online recebe, e a busca mostra o Msg
{
  a.chatT = -99; a.amigos.delete(K.conta);
  const pm = w.s.chat('A', { canal: 'pm', para: K.conta, texto: 'e aí, posso falar contigo?' });
  ok(!!pm && pm.alvo === K.conta, 'sussurro chega nele mesmo sem ser amigo');
  w.s.amigo('A', { acao: 'buscar', nome: 'keingeam' }); a.buscaT = -99;
  let b = null; for (const e of w.s.eventos) if (e.t === 'amigoBusca' && e.para === 'A') b = e.lista;
  ok(b?.some((x) => x.c === K.conta && x.msg === 1), 'a busca mostra o botão Msg para ele');
}

// 6) com apreço, vira amigo: aparece na lista (online), conversa no privado e aceita time
const P = w.k.cab.pessoa(a.conta, a.nome);
P.apreco = 35; P.conhece = true; P.pedidoT = 0; P.recusas = 0; P.magoa = 0; P.bloqueado = 0;
w.s.amigo('A', { acao: 'buscar', nome: 'keingeam' }); a.buscaT = -99;
w.s.amigo('A', { acao: 'pedirC', c: K.conta });
w.segundos(25);
ok(a.amigos.has(K.conta) && P.amigo, 'com apreço ele aceita a amizade');
let lista = null; for (const e of (w.s.enviarAmigos(a), w.s.eventos)) if (e.t === 'amigos' && e.para === 'A') lista = e.lista;
ok(lista?.some((x) => x.c === K.conta && x.on === 1 && x.nivel === j.prog.nivel), 'aparece na lista de amigos, online, com o nível');
a.chatT = -99;
const pm = w.s.chat('A', { canal: 'pm', para: K.conta, texto: 'qual seu nivel?' });
ok(!!pm, 'dá para mandar mensagem privada para ele');
w.s.receberChat(pm); w.s.ouvirKeingeam(pm);
ev = w.segundos(40);
ok(ev.some((e) => e.t === 'chat' && e.para === 'A' && e.c === K.conta && e.canal === 'pm'), 'responde no privado');
P.apreco = 60; w.k.cab.s.humor = 0.5;
w.s.time('A', { acao: 'convidar', com: K.id });
w.segundos(20);
ok(!!a.time && a.time === j.time, 'aceita o convite para o time');

// 6b) troca (André 24/12: "tô dando trade para ele, ele não aceita"): amigo dá um item, ele aceita, tranca, confirma e guarda
{
  a.x = j.x + 1; a.z = j.z; a.troca = null; j.troca = null; a.trocaPedidoT = -99; w.k.alvo = null;
  // a troca é o assunto aqui, não a luta: começa com vida cheia e sem bicho em volta (lutando, fugir desfaz a troca pela distância)
  j.vida = j.vidaMax; w.k.recuando = false; for (const e of w.s.inimigos) if (!e.morto && Math.hypot(e.x - j.x, e.z - j.z) < 45) { e.x += 400; e.z += 400; e.alvo = null; }
  const ouroK = j.prog.ouro || 0; a.prog.ouro = 500; const ap0 = P.apreco;
  w.s.troca('A', { acao: 'pedir', com: K.id });
  w.segundos(2); // lutando: avisa "já já" e aceita quando a luta acaba (o pedido vale uns segundos)
  for (let i = 0; i < 30 && !a.troca && j.pedidoTroca?.ate >= w.s.tempo; i++) w.segundos(1);
  ok(!!a.troca && a.troca === j.troca, 'aceita o pedido de troca do amigo');
  if (a.troca) { w.s.troca('A', { acao: 'ouro', n: 120 }); w.s.troca('A', { acao: 'trancar', v: true }); w.segundos(4); w.s.troca('A', { acao: 'confirmar' }); w.segundos(6); }
  ok((j.prog.ouro || 0) === ouroK + 120 && !j.troca, `troca concluída: o ouro foi para ele (${ouroK} -> ${j.prog.ouro})`);
  ok(P.apreco > ap0 && w.k.cab.s.log.some((e) => e.o === 'presente'), 'presente conta no apreço');
  const salvo = w.s.keingeamParaSalvar(true); ok(salvo?.prog?.ouro === j.prog.ouro, 'o que ganhou vai no save (não zera)');
}

// 7) tirar ele da lista dói (apreço cai, mágoa)
const antes = P.apreco;
w.s.amigo('A', { acao: 'remover', c: K.conta });
ok(!a.amigos.has(K.conta) && !P.amigo && P.apreco < antes && P.magoa > 0, `tirar da lista dói (apreço ${antes} -> ${P.apreco.toFixed(1)})`);

// 8) travado: o pulo que jogador não tem (o único extra dele)
{
  const x0 = j.x, z0 = j.z;
  j.morto = false; j.trava = 0; j.esc = null; j.veiculo = null; j.leveRota = null;
  j.entrada = { mx: 1, mz: 0, correr: false };
  w.k.trava = { x: j.x, z: j.z, t: w.s.tempo - K.jogo.trava.seg - 1 };
  const pulou = w.s.destravarKeingeam(j, w.base + w.s.tempo * 1000);
  ok(pulou && Math.hypot(j.x - x0, j.z - z0) > 0.5 && Math.hypot(j.x - x0, j.z - z0) <= K.jogo.trava.pulo + 0.1, 'travado: pula para um lugar livre perto');
  ok(w.k.cab.s.log.some((l) => l.o === 'destrava'), 'o pulo fica no diário dele');
}

// 8b) parte 4: no nível que o jogo deixa, funda o clã pelo comando do jogador e conta para os amigos
{
  ok(!j.prog.cla || j.prog.nivel >= CLA.fundarNv, 'abaixo do nível de fundar, sem clã');
  j.prog.nivel = Math.max(j.prog.nivel, CLA.fundarNv); j.morto = false; j.vida = j.vidaMax; w.k.claT = -99;
  w.segundos(3);
  ok(K.jogo.cla.nomes.includes(j.prog.cla?.n) && w.k.cab.s.cla === j.prog.cla.n, `fundou o clã com nome sorteado da lista (${j.prog.cla?.n})`);
  const n0 = j.prog.cla.n; j.prog.cla.n = 'Maré de Aracaju'; w.s.nomeClaKeingeam(j);
  ok(K.jogo.cla.nomes.includes(j.prog.cla.n) && !K.jogo.cla.nomes.includes('Maré de Aracaju'), `nome que o André não quis vira outro (${j.prog.cla.n})`);
  ok(w.k.cab.s.dia.contou.cla !== undefined && w.k.cab.s.log.some((l) => l.o === 'cla'), `vai contar do clã para os amigos (${w.k.cab.s.dia.contou.cla ? 'já contou' : 'falta contar'})`);
  const salvo = w.s.keingeamParaSalvar(true); ok(salvo?.prog?.cla?.n === j.prog.cla?.n, 'o clã vai no save');
}

// 9) sai quando a sessão acaba, e o save volta igual
w.base = ses.ate + 1000 - w.s.tempo * 1000; w.segundos(3);
ok(!w.k.j && !w.s.jogadores.has(K.id), 'saiu do mundo quando a sessão acabou');
const salvo = JSON.parse(JSON.stringify(w.s.keingeamParaSalvar(true)));
ok(salvo.prog?.nivel === j.prog.nivel && salvo.cabeca?.pessoas?.[a.conta], 'o save leva o progresso e a cabeça');
const w2 = mundo(salvo);
ok(JSON.stringify(w2.k.cab.s.pessoas) === JSON.stringify(salvo.cabeca.pessoas) && w2.k.prog.nivel === salvo.prog.nivel, 'o save volta igual');
// 9b) o servidor reinicia no meio da sessão (save com ele online): volta para o mundo sozinho
{
  const w3 = mundo(null, 23); w3.entrar();
  ok(!!w3.k.j, 'entrou antes do reinício');
  const meio = JSON.parse(JSON.stringify(w3.s.keingeamParaSalvar(true)));
  const w4 = mundo(meio); w4.base = w3.base + w3.s.tempo * 1000 - w4.s.tempo * 1000; w4.segundos(3);
  ok(!!w4.k.j && w4.s.jogadores.has(K.id), 'depois de reiniciar o servidor ele volta para o mundo');
}

// 10) separado dos outros bots: nada do cérebro único conhece ele, e ele não usa o cérebro único
// 8d) o que ele precisa (pedir favor, André 24/12 10:57): peça vazia, passe na mochila, morrendo direto
{
  const W = mundo(); W.entrar(); const k = W.k, jk = k.j, t = W.s.agoraKein();
  for (const e of W.s.inimigos?.values?.() || []) e.morto = true;
  jk.prog.equip = {}; jk.prog.mochila = (jk.prog.mochila || []).filter((o) => !o || !/^passe_/.test(o.k));
  const n1 = W.s.precisaKeingeam(k, t);
  ok(n1?.tipo === 'equip', `sem peça: pede equipamento (${JSON.stringify(n1)})`);
  jk.prog.mochila.push({ k: 'passe_caverna', n: 1 });
  const n2 = W.s.precisaKeingeam(k, t);
  ok(n2?.tipo === 'dungeon' && n2.coisa === 'Fenda do Warrok', `com passe: chama pra dungeon (${JSON.stringify(n2)})`);
  k.mortesT = [t - 60e3, t - 30e3, t - 10e3];
  ok(W.s.precisaKeingeam(k, t)?.tipo === 'ajuda', 'morreu 3 vezes em 20 min: pede ajuda');
  k.mortesT = [t - 30 * 60e3, t - 25 * 60e3, t - 21 * 60e3];
  ok(W.s.precisaKeingeam(k, t)?.tipo !== 'ajuda', 'mortes antigas não contam');
}

// 8e) Keingeam jogador, a cidade (André 24/12 12:26): numa sessão de cidade ele faz machado e picareta, funda a cidade num
// lugar que o jogo aceita e entrega lenha e pedra na Casa do Governador, tudo pelos comandos do jogador
{
  const W = mundo(); const x = W.sessao(); x.o = 'cidade'; x.ate = x.de + 10 * 3600e3; W.entrar();
  const k = W.k, jk = k.j; jk.prog.nivel = 39; W.s.cla(K.id, { acao: 'fundar', nome: 'Teste Kein' });
  let B = null, C = null;
  for (let m = 0; m < 120 && !C?.gov?.fim; m++) { W.segundos(60); B = W.s.baseDe(jk); C = B && W.s.cidadeDe(B); }
  ok(jk.prog.mochila.some((o) => o?.k === 'machado') && jk.prog.mochila.some((o) => o?.k === 'picareta'), 'fez machado e picareta na mochila');
  ok(B && !W.s.motivoLugarBase(jk, B.x, B.z, B.raca, Object.values(W.s.basesCla).filter((o) => o !== B)), `fundou a cidade num lugar válido (${B?.x}, ${B?.z})`);
  ok(C?.gov?.fim, `entregou a Casa do Governador (${JSON.stringify(C?.gov?.m)})`);
  ok(k.cab.s.log.some((l) => l.o === 'cidade' && /entregou/.test(l.texto)), 'o diário dele conta o que fez na cidade');
  // 8f) parte B, a Era 2 (Aldeia): com a Casa do Governador pronta ele põe 2 casas, o Lenhador e a Pedreira na planta e
  // entrega o material, deposita o ouro do Nv 2 no cofre (Baú do Clã, dentro do Armazém) e guarda lá a lenha e a pedra do Nv 2
  jk.prog.ouro = 5000; W.s.govPronta(B); // o do cofre e o do conserto (8h)
  const N = CLA.niveis[2], bau = () => W.s.bauDoCla({ conta: jk.conta }).itens, tem = (k) => bau().reduce((n, o) => n + (o?.k === k ? o.n : 0), 0);
  const feito = () => W.s.requisitosEraCidade(B).every((q) => q[1] || !q[2]) && jk.prog.cla.cofre >= N.ouro && tem('lenha') >= N.mat.lenha && tem('pedra') >= N.mat.pedra;
  for (let m = 0; m < 240 && !feito(); m++) { W.segundos(60); if (m % 20 === 19) for (const p of C.pr) if (p.obra > 0 && !p.f) p.obra = 0; } // o tempo das obras passa
  ok(W.s.requisitosEraCidade(B).every((q) => q[1] || !q[2]), `fez os prédios da Era 2 (${C.pr.map((p) => p.t).join(', ')})`);
  ok(jk.prog.cla.cofre >= N.ouro && jk.prog.ouro >= K.jogo.cidade.reserva, `pôs ${jk.prog.cla.cofre} de ouro no cofre e guardou ${jk.prog.ouro} para ele`);
  ok(tem('lenha') >= N.mat.lenha && tem('pedra') >= N.mat.pedra, `guardou no Baú do Clã ${tem('lenha')} lenha e ${tem('pedra')} pedra`);
  // 8g) parte C: com 45 minério de ferro (a mineração longe fica para o simulado) ele faz carvão e funde as 15 barras no
  // forninho da ferraria, guarda, sobe o clã para o Nv 2, contrata no Recrutador e dá uma ordem ao recruta
  const mo = jk.prog.mochila; mo[mo.findIndex((o) => !o)] = { k: 'minerio_ferro', n: 45 }; mo[mo.findIndex((o) => !o)] = { k: 'lenha', n: 30 };
  jk.prog.ouro = 12000;
  for (let m = 0; m < 120 && !(jk.prog.cla.nv >= 2 && jk.prog.cla.m[0]?.fn); m++) W.segundos(60);
  const diario = k.cab.s.log.filter((l) => l.o === 'cidade').map((l) => l.texto);
  ok(diario.some((t) => /carvão/.test(t)) && diario.some((t) => /tirou barra_ferro/.test(t)), 'fez carvão e barras de ferro no forninho da ferraria');
  ok(jk.prog.cla.nv === 2, `subiu o clã para o Nv ${jk.prog.cla.nv} pelo botão Melhorar`);
  const r = jk.prog.cla.m[0];
  ok(r && r.fn, `contratou ${r?.nome} (Nv ${r?.nv}) e mandou ${JSON.stringify(r?.fn)}`);
}

// 8h) a mochila (André 24/12 14:24-14:26 BRT: Tomo sem ler, cajado raro na mochila sem usar, tudo quebrado, sem ouro): ele
// lê o Tomo pronto, veste o que deixa mais forte, vende a tralha e conserta no ferreiro, pelos botões do jogador
{
  const W = mundo(); const x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar();
  const k = W.k, jk = k.j, p = jk.prog, mo = p.mochila, livre = () => mo.findIndex((o) => !o);
  p.nivel = 20; k.cab.s.arma = 'Magia'; k.modo = 'Magia'; W.s.trocarModo(K.id, 'Magia');
  p.equip.cajado = { k: 'cajado', r: 0, d: 0 }; p.equip.corpo = { k: 'peitoral', r: 0, d: 5 }; p.equip.capa = { k: 'capa', r: 0, d: 5 }; // a capa não tem outra: conserta
  mo[livre()] = { k: 'cajado', r: 2 }; mo[livre()] = { k: 'peitoral', r: 1 };
  for (const q of ['botas', 'chapeu', 'chapeu', 'espada', 'calca']) mo[livre()] = { k: q, r: 0 };
  p.habs.bola_fogo = { nv: 5, uso: 99 }; mo[livre()] = { k: 'tomo', h: 'bola_fogo', nv: 6, n: 1 }; mo[livre()] = { k: 'tomo', h: 'bola_fogo', nv: 4, n: 1 };
  p.ouro = 5000;
  for (let m = 0; m < 10; m++) W.segundos(60);
  ok(p.equip.cajado?.r === 2 && p.equip.corpo?.r === 1, `vestiu o cajado raro e o peitoral incomum (${JSON.stringify(p.equip.cajado)})`);
  ok(p.habs.bola_fogo.nv === 6, 'leu o Tomo pronto e subiu a Bola de Fogo');
  ok(!mo.some((o) => o?.k === 'tomo' && o.nv === 4) && k.cab.s.log.some((l) => /vendeu/.test(l.texto)), 'vendeu a tralha no ferreiro (o Tomo velho junto)');
  ok(k.cab.s.log.some((l) => /consertou/.test(l.texto)), 'consertou o equipamento gasto');
}

// 8c) "Ver clãs" do André (24/12 11:03): o Keingeam aparece na lista, com Ver (câmera) e Ver menu, só olhando; outra conta nada
{
  const W = mundo(); W.entrar();
  const dono = prontos(W.s, W.s.adicionarJogador('Y', 'Yukmei', undefined, { conta: 7 })); dono.testador = true;
  const outro = prontos(W.s, W.s.adicionarJogador('Z', 'Zé', undefined, { conta: 8 }));
  const pega = (tipo, para) => W.s.eventos.filter((e) => e.t === tipo && e.para === para).pop();
  W.s.eventos.length = 0; W.s.cla('Y', { acao: 'clasVer' });
  const lista = pega('clasVer', 'Y')?.clas || [], kc = lista.find((c) => c.id === 'keingeam');
  ok(kc && kc.lado === 'chama' && kc.membros[0]?.id === K.id && kc.membros[0]?.lider === 1, 'o clã do Keingeam está no Ver clãs, com ele de líder');
  W.s.cla('Y', { acao: 'fichaVer', id: K.id });
  const f = pega('claFicha', 'Y');
  ok(f && f.rid === K.id && f.bot === 1 && f.prog === W.k.j.prog, 'Ver menu dele abre a ficha (só olhando)');
  W.s.cla('Y', { acao: 'espiar', id: K.id });
  ok(dono.espia === W.k.j.id, 'Ver mostra onde ele está');
  W.s.eventos.length = 0; W.s.cla('Z', { acao: 'clasVer' }); W.s.cla('Z', { acao: 'fichaVer', id: K.id });
  ok(!pega('clasVer', 'Z') && !pega('claFicha', 'Z'), 'outra conta não vê nada');
}

{
  const ler = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
  const meu = ler('shared/keingeam-jogo.js') + ler('shared/keingeam-cidade.js') + ler('shared/keingeam-bolsa.js');
  ok(!/from '\.\/(amiga|regra-bot|cla|revanche)\.js'/.test(meu), 'o jogo dele não importa o cérebro dos bots');
  ok(!/keingeam|KEINGEAM/i.test(ler('shared/amiga.js') + ler('shared/regra-bot.js')), 'o cérebro dos bots não sabe dele');
}
