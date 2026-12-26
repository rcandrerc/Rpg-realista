// KEINGEAM NO MUNDO (parte 2, André 2026-12-23). O corpo dele e o jeito de jogar, SEPARADOS dos outros bots: nada aqui
// usa o cérebro único (shared/amiga.js, regra-bot.js), e nada lá sabe dele. André: "eu quero ele totalmente desconectado
// dos outros, porque ele é um experimental mesmo".
// Ele é um JOGADOR do modo leve (shared/leve.js): o servidor anda o herói pela estrada até onde ele tocou (leveIr), e ele
// bate com os mesmos botões (leveHab), distribui os pontos (distribuirAtributo), troca de arma (trocarModo), aceita ou
// recusa time (time) como qualquer um. A única ajuda que jogador não tem é o pulo quando fica travado (André: "o teleporte
// caso fique travado... pra ele não ficar travado lá 5 horas").
// A cabeça (shared/keingeam.js) decide quando joga, o humor, a roupa, o que acha de cada um e o que fala; aqui é só o que
// ela decide virar ação no mundo, e o que acontece no mundo virar notícia para ela.
// Liga pelo servidor (server/index.js: ligarKeingeam). Sem isso (testes, simulador) ele não existe no mundo.
import { KEINGEAM, CACA, LORE, AMIGOS, CHAT, CLA, DUNGEONS, MOCHILA } from './dados.js';
import { Keingeam } from './keingeam.js';
import { limpa } from './keingeam-entende.js';
import { PROMETE } from './keingeam-pedido.js';
import { umDe } from './keingeam-recente.js';
import { iaFugiuDaCidade, iaInventouNumero } from './keingeam-dacidade.js';
import { contar, HABS, calcularStatus, passivasDe, xpProximo } from './progresso.js';
import { planejarRota, terraId } from './rota.js';
import { desviarPredios } from './rota-cidade.js';
import { terraPe } from './keingeam-palavra.js';
import { zonaFechadaEm } from './historia.js';

const K = KEINGEAM, J = K.jogo;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// respostas em que a IA (se ligada) pode conversar solta: não decidem nada do jogo
const nomePasse = (k) => { const id = k.slice(6) === 'caverna' ? 'montanha' : k.slice(6); return DUNGEONS.find((d) => d.id === id)?.nome || 'dungeon'; };
const PECAS_FAVOR = { cajado: 'cajado', espada: 'espada', peitoral: 'corpo', capacete: 'cabeca', calça: 'pernas', bota: 'pes' };
const LIVRE = /^(outro|naoSei|passado|lembra(Nao|Sim|Voce|Fundo)|temaDeNovo|conta|contaBom|contaRuim|boaSolta|zoeira|simSolto|naoSolto)$/;
const ARMA = { Espada: { hab: 'espada_basico', barra: 'espada', atr: ['for', 'for', 'vit'] }, Magia: { hab: 'cajado_basico', barra: 'cajado', atr: ['int', 'int', 'vit'] } };

export const KeingeamMundo = {
  // o servidor liga com o save (tabela mundo 'npc:keingeam'): { cabeca, prog }. relogio: ms de verdade (testes passam outro)
  ligarKeingeam(salvo = null, relogio = () => Date.now()) {
    const cab = new Keingeam(salvo?.cabeca || null, salvo?.cabeca ? 7 : (Date.now() & 0x7fffffff));
    cab.s.mundo = true; // o nível vem do jogo de verdade, não da conta de horas da cabeça
    cab.s.online = false; // o corpo ainda não está no mundo: se a sessão continua, o próximo passo faz ele entrar de novo (antes, depois de reiniciar o servidor o save dizia online e ele nunca voltava)
    cab.podeIr = (conta) => this.podeIrKeingeam(conta); cab.indo = (conta) => this.indoKeingeam(conta); cab.lugarDito = (conta, n) => this.lugarDitoKeingeam(conta, n); cab.podeTime = (conta) => this.podeTimeKeingeam(conta); cab.faltasAgora = () => this.oQueFaltaKeingeam(); cab.aindaQuer = (q) => this.aindaQuerKeingeam(q); // a cabeça só diz que vai se o corpo consegue
    this.kein = { cab, prog: salvo?.prog || null, j: null, relogio, acc: 0, luta: 0, fila: [], sujo: true, salvoT: 0, juntos: {}, trava: null, pulos: 0 };
    // o medo da ilha (morreu demais lá) vai no save da cabeça: na noite de 26/12 o servidor reiniciou várias vezes, ele esquecia e
    // voltava para o mesmo campo que o tinha matado 4 vezes
    const E = (cab.s.espera ||= {}); for (const c of ['ilhaT', 'faixaT']) Object.defineProperty(this.kein, c, { get: () => E[c] || 0, set: (v) => { E[c] = v; this.kein.sujo = true; }, enumerable: true });
    return this.kein;
  },
  ehKeingeam(c) { return !!this.kein && c === K.conta; },
  // "Ver clãs" do André (André 24/12 11:03 BRT: "quero ver o Keingeam também... acessar o menu dele sem alterar nada, ver
  // onde ele tá"): o clã dele entra na lista junto dos clãs bot (shared/cla.js verClasBot chama só estes dois), só olhando
  ehKeingeamId(id) { return !!this.kein && String(id) === K.id; },
  claVerKeingeam() {
    const k = this.kein; if (!k) return null;
    const prog = k.j?.prog || k.prog || {}, c = prog.cla;
    return { id: 'keingeam', n: c?.n || 'Keingeam (sem clã)', raca: 'Chama', lado: K.raca, nv: c?.nv || 1,
      membros: [{ id: K.id, nome: K.nome, nv: prog.nivel | 0, lider: 1, ...(k.j ? { mundo: 1 } : {}) }] };
  },
  verKeingeam(j, m, aviso) {
    const k = this.kein, b = k?.j;
    if (m.acao === 'espiar') { if (!b) return aviso(`${K.nome} está fora do mundo agora`); j.espia = b.id; return; }
    const prog = b?.prog || k?.prog; if (!prog) return aviso(`${K.nome} ainda não tem ficha salva`);
    let st = b?.st; if (!st) { try { st = calcularStatus(prog, passivasDe(prog)); } catch { st = {}; } }
    let cl = null; try { cl = this.claInfo(b || { conta: K.conta, prog }); } catch { cl = null; }
    return this.evento({ t: 'claFicha', para: j.id, rid: K.id, nome: K.nome, visual: b?.visual || J.visual, aparencia: b?.aparencia || J.aparencia,
      prog, st: Object.fromEntries(Object.entries(st || {}).map(([x, v]) => [x, Math.round(v * 1e4) / 1e4])), xpProx: xpProximo(prog.nivel | 0 || 1), agora: Date.now(), mundo: !!b, bot: 1, ...(cl ? { cl } : {}) });
  },
  agoraKein() { return this.kein.relogio(); },

  // ---------------- o passo ----------------
  passoKeingeam(dt) {
    const k = this.kein; if (!k) return;
    const t = this.agoraKein();
    for (let i = k.fila.length - 1; i >= 0; i--) if (k.fila[i].em <= t) { const f = k.fila.splice(i, 1)[0]; try { f.fazer(); } catch (e) { console.error('keingeam: fila deu erro:', e); } }
    if (k.j) { k.luta += dt; if (k.luta >= J.pensa) { const d = k.luta; k.luta = 0; try { this.fimDoTimeKeingeam(k.j, t); this.jogarKeingeam(k.j, d, t); } catch (e) { console.error('keingeam: jogar deu erro:', e); } } }
    k.acc += dt; if (k.acc < 1) return; k.acc = 0;
    const contas = [];
    for (const o of this.jogadores.values()) if (o !== k.j && !o.bot && o.conta && !o.criando && k.cab.s.pessoas[o.conta]) contas.push({ conta: o.conta, online: true, ocupado: this.emCombate(o) });
    if (!(k.faltasT > t)) { k.faltasT = t + 30e3; k.cab.atualizarFaltas(this.oQueFaltaKeingeam(), t); }
    k.cab.precisa = this.precisaKeingeam(k, t); // o que ele precisa agora (pedir favor a um amigo, só a cabeça decide se pede)
    for (const a of k.cab.passo(t, contas)) this.fazerKeingeam(a, t);
    if (k.j) this.notarKeingeam(k.j, t);
  },
  // o que a cabeça decidiu vira ação
  fazerKeingeam(a, t) {
    const k = this.kein;
    if (a.tipo === 'entrou') return this.entrarKeingeam(t);
    if (a.tipo === 'saiu') return this.sairKeingeam();
    if (a.tipo === 'pedido') return this.respostaPedidoKeingeam(a.conta, a, t); // pedido que chegou com ele fora
    if (a.fala) { this.dizerKeingeam(a.conta, a.fala, a.atraso, a.canal); if (k.cab.s.ia?.on && this.porConta(a.conta)?.testador) (k.papo ||= []).push({ disse: a.fala, so: (a.canal || 'pm') === 'pm' }); } // a IA também lê o que ele falou por conta própria
    if (a.acao) this.acaoKeingeam(a.acao, t, a.atraso || 0);
  },
  acaoKeingeam(ac, t, atraso = 0) {
    const k = this.kein, depois = (fn) => k.fila.push({ em: t + (atraso + 1) * 1000, fazer: fn });
    if (ac.tipo === 'desfazer') return depois(() => this.desfazerKeingeam(ac.conta));
    if (ac.tipo === 'pedirAmizade') return depois(() => this.pedirAmizadeKeingeam(ac.conta));
    const chama = () => depois(() => { const o = this.porConta(ac.conta); if (o && !(k.cab.pessoa(ac.conta).livre >= t) && k.j && !o.time?.membros?.includes(k.j.id)) this.time(K.id, { acao: 'convidar', com: o.id }); });
    if (ac.tipo === 'time') return chama(); if (ac.time) chama(); // se despediu antes de o convite sair: não manda
    if (ac.tipo === 'cacarJunto' || ac.tipo === 'ajudar') this.prometeKeingeam(ac, t);
    if (ac.tipo === 'liberar') { k.cab.pessoa(ac.conta).livre = t; if (k.junto?.conta === ac.conta) this.largaKeingeam('foi dispensado'); }
  },

  // o que ele precisa de um amigo agora: ajuda (morrendo direto), dungeon (tem passe) ou equipamento (peça vazia)
  precisaKeingeam(k, t) {
    const j = k.j, F = J.favor; if (!j || j.morto || !F) return null;
    k.mortesT = (k.mortesT || []).filter((x) => t - x < F.janela * 60e3);
    if (k.mortesT.length >= F.mortes) return { tipo: 'ajuda', coisa: k.cab.s.lugar || 'aqui' };
    if (this.emCombate(j)) return null;
    const p = (j.prog.mochila || []).find((o) => o && /^passe_/.test(o.k));
    if (p) return { tipo: 'dungeon', coisa: nomePasse(p.k) };
    const arma = j.modo === 'Magia' ? 'cajado' : 'espada', E = j.prog.equip || {};
    const falta = [[arma, arma], ['corpo', 'peitoral'], ['cabeca', 'capacete'], ['pernas', 'calça'], ['pes', 'bota']].find(([l]) => !E[l]);
    return falta ? { tipo: 'equip', coisa: falta[1] } : null;
  },

  // tudo o que falta a ele agora: material e ouro da cidade e peça de equipamento vazia. null = fora do jogo, não dá para saber
  oQueFaltaKeingeam() {
    const j = this.kein.j; if (!j) return null; const E = j.prog.equip || {}, arma = j.modo === 'Magia' ? 'cajado' : 'espada';
    return [...(this.cidadeParaConversa()?.falta || []), ...Object.entries(PECAS_FAVOR).filter(([nome, l]) => !E[l] && (nome === arma || !['cajado', 'espada'].includes(nome))).map(([nome, l]) => ({ k: `equip:${l}`, nome, um: umDe(nome) }))];
  },
  // o que ele pediu antes (P.quis) ainda faz falta? undefined = não dá para saber agora
  aindaQuerKeingeam(q) {
    const p = this.kein.j?.prog || this.kein.prog; if (!p) return undefined;
    if (q.tipo === 'dungeon') return (p.mochila || []).some((o) => o && /^passe_/.test(o.k) && nomePasse(o.k) === q.coisa);
    if (q.tipo === 'equip') { const l = PECAS_FAVOR[q.coisa]; return l ? !p.equip?.[l] : undefined; }
    return undefined;
  },

  // ---------------- corpo: entra e sai do jogo como gente ----------------
  entrarKeingeam(t) {
    const k = this.kein; if (k.j) return;
    const j = this.adicionarJogador(K.id, K.nome, J.visual, { aparencia: J.aparencia, progresso: k.prog });
    j.conta = K.conta; j.leve = true; j.criando = false; j.ciente = true; j.kein = true;
    if (!j.prog.raca) j.prog.raca = K.raca;
    k.j = j; k.prog = j.prog; k.sujo = true; k.trava = null; k.pulos = 0; k.alvo = null; k.campo = null;
    this.vestirKeingeam(j);
    this.nomeClaKeingeam(j);
    this.armaDaSessaoKeingeam(j, t);
    j.amigos = new Map(Object.values(k.cab.s.pessoas).filter((P) => P.amigo).map((P) => [P.conta, P.nome]));
    k.nivel = j.prog.nivel; k.cab.s.nivel = j.prog.nivel;
    for (const o of this.jogadores.values()) if (o !== j && o.amigos?.has(K.conta)) { this.evento({ t: 'aviso', para: o.id, texto: `Seu amigo ${K.nome} entrou no jogo` }); this.enviarAmigos(o); }
  },
  sairKeingeam() {
    const k = this.kein, j = k.j; if (!j) return;
    if (k.junto) this.largaKeingeam('saiu do jogo', 'ajudaVouSair');
    this.contarArmaKeingeam(j);
    this.saiuComVeiculo?.(j); this.guardarPosicao(j);
    k.prog = j.prog; k.sujo = true; k.j = null;
    this.removerJogador(j.id);
  },
  // a roupa que a cabeça escolheu para o dia (a peça do peito e as partes do mesmo conjunto)
  vestirKeingeam(j) {
    const roupa = this.kein.cab.s.dia?.roupa; if (!roupa || !LORE.pecas[roupa]) return;
    const lore = { peito: roupa }, pt = LORE.partes?.[roupa];
    if (pt) for (const l of ['baixo', 'pe']) if (pt[l] && LORE.pecas[pt[l]]?.[2]?.includes(j.visual)) lore[l] = pt[l];
    j.prog.lore = lore; j.loreBot = true; j.progSujo = true;
    this.loreAparencia(j);
  },

  // ---------------- espada ou magia: ele mesmo decide ----------------
  // no começo alterna a cada J.testaArma.troca min de jogo; com J.testaArma.min min de cada fica com a que rendeu mais
  // (abates por minuto, morte pesa). Depois disso só troca se a escolhida começar a dar muita morte (a cabeça reavalia)
  armaDaSessaoKeingeam(j, t) {
    const s = this.kein.cab.s, A = (s.armas ||= { Espada: { abates: 0, mortes: 0, min: 0 }, Magia: { abates: 0, mortes: 0, min: 0 } });
    if (!s.arma && A.Espada.min >= J.testaArma.min && A.Magia.min >= J.testaArma.min) {
      const nota = (x) => x.abates / Math.max(1, x.min) - x.mortes * J.testaArma.morte;
      s.arma = nota(A.Magia) > nota(A.Espada) ? 'Magia' : 'Espada';
      this.kein.cab.anotar(t, 'arma', `escolheu ${s.arma === 'Magia' ? 'o cajado' : 'a espada'} (espada ${nota(A.Espada).toFixed(2)}, cajado ${nota(A.Magia).toFixed(2)})`);
    }
    const modo = s.arma || (A.Espada.min <= A.Magia.min ? 'Espada' : 'Magia');
    if (j.leveRota) this.leveParar(K.id, null);
    this.trocarModo(K.id, modo);
    this.kein.armaDesde = t; this.kein.modo = modo;
  },
  // morreu `refaz` vezes no dia com a arma que escolheu: testa as duas de novo, uma vez por dia (simulado 24/12: de cajado
  // morria 28 vezes no 1º dia e 16 no 2º, de espada 10 e 0, e ficava com o cajado para sempre)
  repensarArmaKeingeam(t) {
    const s = this.kein.cab.s, D = s.dia; if (!s.arma || !D || D.refezArma) return;
    D.mortesArma = (D.mortesArma || 0) + 1; if (D.mortesArma < J.testaArma.refaz) return;
    D.refezArma = 1; this.kein.cab.anotar(t, 'arma', `está morrendo muito de ${s.arma === 'Magia' ? 'cajado' : 'espada'}: vai testar as duas armas de novo`);
    s.arma = null; s.armas = null;
  },
  contarArmaKeingeam(j) {
    const k = this.kein, A = k.cab.s.armas?.[k.modo]; if (!A || !k.armaDesde) return;
    A.min += (this.agoraKein() - k.armaDesde) / 60e3; k.armaDesde = this.agoraKein();
  },
  // pontos de atributo: como quem joga de espada (força) ou de cajado (inteligência), com vitalidade
  pontosKeingeam(j) {
    const ordem = this.kein.cab.s.arma ? ARMA[this.kein.cab.s.arma].atr : ['for', 'int', 'vit']; // testando as duas: meio a meio
    let i = 0; while (j.prog.pontos > 0 && i < 50) { this.distribuirAtributo(j.id, ordem[(j.prog.atr?.for + j.prog.atr?.int + j.prog.atr?.vit + i) % ordem.length]); i++; }
  },

  // ---------------- jogar: caçar como gente ----------------
  jogarKeingeam(j, dt, t) {
    const k = this.kein;
    if (j.morto) { if (!k.morreu) { k.morreu = true; const A = k.cab.s.armas?.[k.modo]; if (A) A.mortes++; this.repensarArmaKeingeam(t); (k.mortesT ||= []).push(t); (k.perigo ||= []).push({ x: j.x, z: j.z, t: this.tempo }); if (k.perigo.length > 30) k.perigo.shift(); this.freioKeingeam(t); k.cab.anotar(t, 'morreu', `morreu (${k.modo})`); k.alvo = null; if (k.boss) k.boss.mortes++; } return; }
    k.morreu = false;
    if (j.prog.pontos > 0) this.pontosKeingeam(j);
    if (!k.cab.s.arma && (t - k.armaDesde) / 60e3 >= J.testaArma.troca && !this.emCombate(j)) { this.contarArmaKeingeam(j); this.armaDaSessaoKeingeam(j, t); }
    if (j.conviteTime && j.conviteTime.ate >= this.tempo) this.conviteTimeKeingeam(j, t);
    if (j.pedidoTroca || j.troca || k.trocaAntes) this.trocaKeingeam(j, t);
    if (j.troca && !this.emCombate(j)) { this.leveParar(K.id, null); return; } // trocando: fica parado como gente, sem sair caçando
    if (j.prog.nivel !== k.nivel) { const subiu = j.prog.nivel > k.nivel; k.nivel = j.prog.nivel; if (subiu) k.cab.subiuNivel?.(j.prog.nivel, t); }
    if (!j.prog.cla && (j.prog.nivel | 0) >= (CLA.fundarNv | 0) && !this.emCombate(j)) this.claKeingeam(j, t);
    if (this.dentroKeingeam?.(j, t)) return; // dentro da dungeon: só a luta de lá (shared/keingeam-dungeon.js)
    if (j.vila?.totem) return; // canalizando no totem: parado (apanhou: o jogo cancela)
    if (this.destravarKeingeam(j, t)) return;
    if (k.conversa && k.junto?.tarefa === 'seguir') k.conversa = null; // seguindo alguém: conversa andando
    if (k.conversa && (t > k.conversa.ate || this.emCombate(j))) k.conversa = null;
    if (k.conversa) { // parado conversando no Local
      const o = this.porConta(k.conversa.conta);
      if (j.leveRota) this.leveParar(K.id, null);
      if (o) j.ry = Math.atan2(o.x - j.x, o.z - j.z);
      return;
    }
    // vida baixa: corre para longe dos monstros e espera a vida voltar; encurralado (fugiu e eles continuam em cima), luta
    if (k.boss?.bateu && this.bossKeingeam?.(j, t)) return; // luta com o boss: não foge no meio (poção e desistir depois de cair)
    if (this.emCombate(j) || k.recuando) this.pocaoKeingeam?.(j); // bebe caçando também (simulado 24/12: morria 20 a 30 vezes no 1º dia com 80 poções na mochila)
    if (!k.boss && this.guerraKeingeam?.(j, t)) { k.recuando = false; return; } // alguém da outra raça: correr dele não adianta, luta (shared/keingeam-guerra.js)
    const foge = j.modo !== 'Magia' && contar(j.prog.mochila, 'pocao') > 0 ? J.fogePocao : J.foge; // de espada e com poção ele aguenta mais: correr de costas puxava outro grupo
    if (j.vida < j.vidaMax * foge || (k.recuando && j.vida < j.vidaMax * J.volta)) {
      if (!k.recuando) { k.recuando = true; k.alvo = null; k.fugas = 0; }
      if (j.leveRota) return;
      let perto = null, md = 7;
      for (const e of this.inimigos) { if (e.morto || e.sub || e.cr) continue; const d = dist(e, j); if (d < md) { md = d; perto = e; } }
      if (!perto) { k.fugas = 0; return; } // longe deles: descansa
      if (k.fugas >= 2) return this.baterKeingeam(j, perto, t);
      k.fugas++;
      const d = md || 1; this.leveIrKein(j, { x: j.x + (j.x - perto.x) / d * 30, z: j.z + (j.z - perto.z) / d * 30 });
      return;
    }
    k.recuando = false;
    if (this.caminhoKeingeam(j, t)) return; // disse que ia até alguém: vai (shared/keingeam-palavra.js)
    // com alguém: caça perto dessa pessoa (time ou "bora caçar")
    const junto = this.juntoKeingeam(j, t), solto = this.quietoKeingeam(j, t);
    const ilha = k.soltou > t || junto || j.prog.repA ? null : this.ilhaKeingeam?.(j, t); if (ilha === 'viaja') return; // passeio de caça na ilha do nível dele (shared/keingeam-ilhas.js)
    if (!junto && !j.prog.repA && !ilha && this.casaKeingeam(j, t)) return; // caiu e levantou no totem de outra ilha: volta pela casinha
    if (!junto && !solto && !ilha && !j.prog.repA && this.bolsaKeingeam?.(j, t)) return; // Tomo, equipamento, venda e conserto na vila (shared/keingeam-bolsa.js)
    this.receberKeingeam?.(j, t);
    if (!junto && !solto && !ilha && (this.dungeonKeingeam?.(j, t) || this.bossKeingeam?.(j, t))) return; // dungeon e boss do dia (shared/keingeam-dungeon.js)
    if (!junto && !solto && !ilha && !j.prog.repA && this.defendeTarefaKeingeam?.(j, t)) return; // monstro em cima no meio da tarefa: mata ali e continua (shared/keingeam-missoes.js)
    if (!junto && !solto && !ilha && !j.prog.repA && !j.pesca && this.cidadeKeingeam?.(j, t)) return; // sessão de cidade/coleta: cuida da cidade do clã (shared/keingeam-cidade.js)
    if (!junto && !solto && !ilha && this.missoesKeingeam?.(j, t)) return; // diárias, guilda e reputação (shared/keingeam-missoes.js)
    if (!junto && !solto && !j.prog.repA && this.sairIlhaKeingeam?.(j, t)) return;
    if (junto && !j.prog.repA && dist(junto, j) > 25) { if (!j.leveRota || dist(j.leveRota.pontos[j.leveRota.pontos.length - 1], junto) > 8) this.leveIrKein(j, { x: junto.x, z: junto.z }, { aPe: 1 }); return; }
    const rep = this.centroRepKeingeam?.(j), centro = rep || junto || this.campoKeingeam(j); // rep: a clareira da missão do clã aliado
    if (!centro) return;
    let e = k.alvo && this.inimigos.find((o) => o.id === k.alvo && !o.morto && dist(o, j) < J.alvoLonge); // foi à vila no meio: larga o bicho de lá (simulado 24/12: ficava parado mirando um lobo a 180 m)
    if (!e) {
      if (k.alvo) { const A = k.cab.s.armas?.[k.modo]; if (A && this.tempo - (k.bateuT ?? -99) < 4) A.abates++; k.alvo = null; }
      // trocando ou com troca esperando a luta acabar: termina a luta de agora e não puxa bicho novo (como gente)
      if (j.troca || (k.trocaEspera && k.trocaEspera === j.pedidoTroca && j.pedidoTroca.ate >= this.tempo)) { if (j.leveRota) this.leveParar(K.id, null); return; }
      e = junto ? this.presaSeguindoKeingeam(j) : undefined; if (e === undefined) e = this.presaKeingeam(j, centro);
      if (!e) {
        if (dist(centro, j) > 12) { k.vazioT = this.tempo; if (!j.leveRota) this.leveIrKein(j, { x: centro.x, z: centro.z }); if (!j.leveRota && centro === k.campo) k.campo = null; }
        else if (centro === k.campo && this.tempo - (k.vazioT ??= this.tempo) > 40) { (k.campoVazio ||= {})[k.campo.id] = this.tempo + 1200; k.campo = null; k.vazioT = null; } // só tem bicho forte demais ou de ninguém: outro campo
        return;
      }
      k.vazioT = null;
      k.alvo = e.id; this.leveMirar(K.id, e.id);
    }
    // não consegue acertar esse (muro, pedra, cerca no meio): larga e pega outro (simulado 24/12: travava horas num lobo atrás da cerca)
    const V = k.vendo; if (!V || V.id !== e.id || V.vida !== e.vida || dist(e, j) > J.alvoLonge) k.vendo = { id: e.id, vida: e.vida, t: this.tempo };
    else if (this.tempo - V.t > J.semAcertar) { (k.ignora ||= {})[e.id] = this.tempo + 180; k.alvo = null; k.vendo = null; if (j.leveRota) this.leveParar(K.id, null); return; }
    this.baterKeingeam(j, e, t);
    if (k.alvo === e.id && !j.leveRota && !j.vila && dist(e, j) > J.alvoLonge) this.semCaminhoKeingeam(j, e);
  },
  // o jogo não deixou ir até o bicho (água no meio) e ele está longe: esquece o bicho e o campo por um tempo e escolhe outro. Antes
  // ele pedia o mesmo caminho 10 vezes por segundo para sempre (simulado de guerra 26/12: 8 dias parado perto de 189, -255)
  semCaminhoKeingeam(j, e) {
    const k = this.kein; (k.ignora ||= {})[e.id] = this.tempo + J.semRota * 60; k.alvo = null; k.vendo = null;
    if (k.campo && dist(k.campo, j) > J.alvoLonge) { (k.campoVazio ||= {})[k.campo.id] = this.tempo + J.semRota * 60; k.campo = null; }
  },
  // rede de segurança: parado no mesmo lugar por J.quieto min sem lutar nem trabalhar = solta o que estava tentando e vai caçar
  // por um tempo. true = cidade, vila e missões esperam
  quietoKeingeam(j, t) {
    const k = this.kein, Q = (k.quieto ||= { x: j.x, z: j.z, t }); if (k.soltou > t) return true;
    if (dist(Q, j) > 3 || t - Q.v > 5000 || this.emCombate(j) || j.coleta || j.pesca || j.fabrica || j.troca || /^fundindo/.test(k.obra?.o || '')) { k.quieto = { x: j.x, z: j.z, t, v: t }; return false; }
    Q.v = t; if (t - Q.t < J.quieto * 60e3) return false;
    k.cab.anotar(t, 'destrava', `parado demais (${k.missao || k.noAlvo || k.alvo || 'nada'}): vai caçar`);
    // de novo parado no mesmo lugar em que já tinha desistido: volta para casa pela casinha, como o jogador faria
    const P = k.parou && dist(k.parou, j) <= 3 ? k.parou : (k.parou = { x: j.x, z: j.z, n: 0 });
    if (++P.n > 1 && !j.vila && !((j.prog.vilaAte || 0) > t)) { this.leveParar(K.id, null); this.voltarVila(K.id); if (j.vila) k.cab.anotar(t, 'casa', 'preso no mesmo lugar: volta para casa'); }
    k.soltou = t + J.solta * 60e3; k.quieto = null; k.alvo = null; k.noAlvo = null; k.dg = null; k.missao = null; if (j.leveRota) this.leveParar(K.id, null);
    return true;
  },
  // parte 4 (André 23/12: "fundar o clã quando o jogo deixar"): funda pelo mesmo comando do botão do jogador (cla 'fundar'),
  // no nível em que o jogo deixa (CLA.fundarNv); o nome é dele (J.cla.nomes, o primeiro que estiver livre e for válido)
  claKeingeam(j, t) {
    const k = this.kein; if ((k.claT ?? -99) > this.tempo - 60) return; k.claT = this.tempo;
    const l = [...J.cla.nomes]; while (l.length && !j.prog.cla) this.cla(j.id, { acao: 'fundar', nome: l.splice(Math.floor(k.cab.sorte() * l.length), 1)[0] });
    if (!j.prog.cla) return;
    k.cab.fundouCla(j.prog.cla.n, t); k.sujo = true;
  },
  // nome de clã que o André não quis (J.cla.trocar): troca por um sorteado da lista, sem mexer no resto do clã
  nomeClaKeingeam(j) {
    const c = j.prog.cla; if (!c || !(J.cla.trocar || []).includes(c.n)) return;
    const k = this.kein, novo = J.cla.nomes[Math.floor(k.cab.sorte() * J.cla.nomes.length)];
    this.logCla?.(c, `Clã ${c.n} agora se chama ${novo}`); c.n = novo; k.cab.s.cla = novo; k.sujo = true;
  },
  leveIrKein(j, p, extra = {}) {
    if (this.totemKeingeam(j, p, extra)) return; // viagem longa: pelo totem, quando compensa (shared/keingeam-viagem.js)
    j.leveIrT = -9;
    const r = terraId(p.x, p.z) === 0 && terraPe(p.x, p.z) > 0 ? planejarRota(this.mapa, j, p) : null; // a pessoa parada na ponte ou na passagem do Juncal: o "Ir para" recusa esse chão, ele anda até lá
    if (r?.pontos?.length && !r.bloqueio) j.leveRota = { pontos: r.pontos, i: 0, t: 0, ux: j.x, uz: j.z, presas: 0, nome: '' };
    else this.leveIr(K.id, { x: p.x, z: p.z, nome: '', ...extra });
    // alvo do lado e o caminho dando a volta pela estrada lá longe (dentro do Armazém: 8 m virava 130 m e ele nunca chegava
    // ao Baú do Clã): vai reto, como quem anda pelo analógico; se prender, o destrava resolve
    const R = j.leveRota, d = dist(p, j);
    if (!R && d > 3) (this.kein.semRota ||= {})[`${Math.round(p.x)},${Math.round(p.z)}`] = this.tempo + J.semRota * 60; // o jogo não deixa ir (outra terra, água no meio): esquece esse lugar por um tempo
    if (R?.pontos?.length && !R.pontos[0].c) { const S = this.portaDeSaidaKeingeam(j, p); if (S.length) { R.pontos = [...S, ...(d > J.reto.ate ? R.pontos : [{ x: p.x, z: p.z }])]; R.i = 0; return; } }
    if (!R?.pontos?.length || d > J.reto.ate) return;
    let anda = 0, de = j; for (const q of R.pontos) { anda += dist(q, de); de = q; }
    if (anda > d * J.reto.volta + 10) { R.pontos = desviarPredios(this, j, [{ x: p.x, z: p.z }]); R.i = 0; }
  },
  // morrendo direto no campo: desce para um mais fraco; quando sobe de nível, volta a tentar
  freioKeingeam(t) {
    const k = this.kein, F = J.freio; if (k.boss || k.ilha || // na ilha quem conta as quedas é ilhaKeingeam
       k.j?.corrida || k.mortesT.filter((x) => t - x < F.janela * 60e3 && x > (k.freioT || 0)).length < F.mortes) return;
    k.freioT = t; k.freio = Math.min(F.max, (k.freio || 0) + F.desce); k.campo = null; k.cab.anotar(t, 'campo', 'morreu demais aqui: vai caçar num lugar mais fraco');
  },
  semRotaKeingeam(p) { return (this.kein.semRota?.[`${Math.round(p.x)},${Math.round(p.z)}`] || 0) > this.tempo; },
  // caiu ali `vezes` vezes há pouco: não volta lá para minerar nem cortar (simulado 24/12: o mago morreu 38 vezes no mesmo veio de ferro)
  perigosoKeingeam(p) { const F = J.perigo; let n = 0; for (const m of this.kein.perigo || []) if (this.tempo - m.t < F.min * 60 && dist(m, p) < F.raio) n++; return n >= F.vezes; },
  // a casinha (o botão de voltar para casa) quando ele está noutra terra: quem cai perto do mar levanta no totem mais perto,
  // que pode ser de uma ilha sem campo do nível dele nem ferreiro (simulado 24/12: ficou 2 dias parado no totem da Maré)
  casaKeingeam(j, t) {
    if (j.vila) return true; // canalizando: parado
    const casa = this.destinoCasa(j);
    if (terraId(casa.x, casa.z) === terraPe(j.x, j.z) || (j.prog.vilaAte || 0) > t || this.emCombate(j)) return false;
    if (j.leveRota) this.leveParar(K.id, null);
    this.voltarVila(K.id);
    if (j.vila) this.kein.cab.anotar(t, 'casa', 'está noutra ilha: volta para casa');
    return !!j.vila;
  },
  // o campo do nível dele (mais alto que ele aguenta, na terra dele, não muito longe); recalcula quando sobe de nível
  campoKeingeam(j) {
    const k = this.kein;
    if (k.campo && k.campoNv === j.prog.nivel) return k.campo;
    const terra = terraId(j.x, j.z), nv = j.prog.nivel, teto = k.ilha ? k.ilha.nv : nv + J.campoAcima;
    let melhor = (k.ilha?.terra === terra && CACA.find((c) => c.id === k.ilha.id && !((k.campoVazio?.[c.id] || 0) > this.tempo))) || null, nota = -Infinity;
    if (!melhor) for (const c of CACA) {
      if (c.boss || c.tunel || (c.raca && c.raca !== K.raca) || c.nivel > teto - (k.freio || 0) || terraId(c.x, c.z) !== terra || zonaFechadaEm(j.prog, c.x, c.z)) continue; // nunca a arena do boss (simulado 24/12: morreu 86 vezes num dia caçando no Brasaferro)
      if (this.semRotaKeingeam(c) || (k.campoVazio?.[c.id] || 0) > this.tempo) continue;
      const d = dist(c, j), n = c.nivel * 10 - d / 25 - Math.max(0, d - J.campoLonge) / 5; if (n > nota) { nota = n; melhor = c; }
    }
    if (k.campoNv && nv > k.campoNv && k.freio) k.freio = Math.max(0, k.freio - 1);
    k.campo = melhor; k.campoNv = nv;
    return melhor;
  },
  // o monstro mais perto do centro (campo ou amigo), do nível que ele aguenta
  presaKeingeam(j, centro) {
    const r = (centro.r || 20) + 8, nv = j.prog.nivel;
    let melhor = null, md = Infinity;
    for (const e of this.inimigos) {
      if (e.morto || e.sub || e.cr || e.bm || (e.nivel || 1) > nv + (centro.bicho ? 3 : J.presaAcima) || (centro.bicho && e.tipo !== centro.bicho) || dist(e, centro) > r || (this.kein.ignora?.[e.id] || 0) > this.tempo) continue;
      const d = dist(e, j) + (e.hc ? 25 : 0); if (d < md) { md = d; melhor = e; } // o elite da Guilda por último: antes limpa os que estão com ele
    }
    return melhor;
  },
  baterKeingeam(j, e, t) {
    const k = this.kein, A = ARMA[j.modo === 'Magia' ? 'Magia' : 'Espada'], d = dist(e, j);
    if (j.modo === 'Magia') {
      if (d > J.distancia.magia + 1.5) { if (!j.leveRota || (this.tempo - (k.irT ?? -9) > 1.5 && dist(j.leveRota.pontos.at(-1), e) > J.distancia.magia + 2)) { k.irT = this.tempo; this.leveIrKein(j, { x: e.x - (e.x - j.x) / d * J.distancia.magia, z: e.z - (e.z - j.z) / d * J.distancia.magia }); } return; }
      // colado nele: recua um passo de vez em quando, não sempre (o monstro corpo a corpo segue, e recuar toda hora virava
      // um vai e vem sem bater nunca; André 2026-12-24 "andando pra um lado pro outro que nem um maluco, sem usar skill")
      if (d < J.distancia.perto && !(j.trava > 0) && this.tempo - (k.recuoT ?? -99) > J.distancia.recuaCada) { k.recuoT = this.tempo; this.leveIrKein(j, { x: j.x + (j.x - e.x) / (d || 1) * 5, z: j.z + (j.z - e.z) / (d || 1) * 5 }); return; }
      if (j.leveRota && this.tempo - (k.recuoT ?? -99) < 1.2) return; // termina o passo para trás
      if (j.leveRota) this.leveParar(K.id, null);
    } else if (d > (HABS[A.hab].persegue || 12)) { if (!j.leveRota || this.tempo - (k.irT ?? -9) > 1.5) { k.irT = this.tempo; this.leveIrKein(j, e, { alvo: e.id }); } return; }
    // uma skill da barra de vez em quando (pronta, com mana); senão o golpe básico
    const barra = j.prog.barras?.[A.barra] || [];
    // a pronta de recarga mais longa primeiro (a mais forte): pegando a 1ª da barra só saía Corte Duplo, e Giro, Vórtice e
    // Pisão Sísmico nunca eram usados nem subiam de nível (simulado 25/12)
    const sk = this.tempo - (k.skillT ?? -9) > J.skillCada ? barra.filter((h) => HABS[h] && !HABS[h].basico && (HABS[h].libera || 1) <= j.prog.nivel && (j.cds[h] || 0) <= this.tempo && j.mana >= (HABS[h].mana || 0) + 5).sort((a, b) => (HABS[b].cd || 0) - (HABS[a].cd || 0))[0] : null;
    if (sk) k.skillT = this.tempo;
    k.bateuT = this.tempo;
    this.leveHab(K.id, sk || A.hab);
  },
  juntoKeingeam(j, t) {
    const k = this.kein;
    if (k.junto && k.junto.ate > t) { const o = this.porConta(k.junto.conta); if (o && this.veKeingeam(o)) return o; if (!o && k.junto.caiu && k.junto.alvo) return k.junto.alvo; } // ele disse que ia: vale para qualquer nível
    // quem está muito acima dele não serve de centro de caça: perto dele só tem monstro alto e ele ficava andando atrás sem bater
    if (j.time) { const T = j.time; for (const id of T.membros) { const o = this.jogadores.get(id); if (o && o !== j && !o.bot && !k.cab.s.pessoas[o.conta]?.livre && Math.abs((o.prog?.nivel || 1) - j.prog.nivel) <= J.juntoNiveis) return o; } }
    return null;
  },
  livreKeingeam(j, x, z) { const y = this.terreno.altura(x, z, j.y + 2); return terraId(x, z) !== 0 && Math.abs(y - j.y) < 2.5 && this.livreParaHeroi({ ...j, y }, x, z); },
  // o lugar livre, ao alcance do pulo, mais perto do alvo
  lugarPertoKeingeam(j, alvo) {
    let p = null, md = dist(alvo, j) - 0.8;
    for (let r = 1.5; r <= J.trava.pulo; r += 0.75) for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, x = j.x + Math.sin(a) * r, z = j.z + Math.cos(a) * r, d = Math.hypot(x - alvo.x, z - alvo.z);
      if (d < md && this.livreKeingeam(j, x, z)) { md = d; p = { x, z }; }
    }
    return p;
  },
  // parado há trava.seg s com o alvo logo ali (parede ou prédio colado no meio; a rota acaba ou empurra a parede): pula para o
  // lugar livre mais perto dele que sirva (`serve(x, z)`), até trava.perto m
  teimaKeingeam(j, alvo, serve = null) {
    const k = this.kein, Q = J.trava, P = k.teima;
    if (!P || P.x0 !== alvo.x || P.z0 !== alvo.z || dist(P, j) > 1 || this.tempo - P.v > 5) { k.teima = { x: j.x, z: j.z, x0: alvo.x, z0: alvo.z, t: this.tempo, v: this.tempo }; return false; }
    P.v = this.tempo; if (this.tempo - P.t < Q.seg - 3 || dist(alvo, j) > Q.perto + 5) return false;
    let p = null, md = Infinity;
    if (serve) for (let r = 1; r <= Q.perto; r += 1) for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12, x = j.x + Math.sin(a) * r, z = j.z + Math.cos(a) * r; if (r < md && serve(x, z) && this.livreKeingeam(j, x, z)) { md = r; p = { x, z }; }
    }
    p ||= this.lugarPertoKeingeam(j, alvo); k.teima = null; if (!p) return false;
    if (j.leveRota) this.leveParar(K.id, null);
    j.x = p.x; j.z = p.z; j.y = this.terreno.altura(p.x, p.z, j.y + 2); j.vy = 0; j.chao = true;
    k.cab.anotar(this.agoraKein(), 'destrava', `travado perto do alvo: pulou para ${Math.round(p.x)}, ${Math.round(p.z)}`);
    return true;
  },
  // travado (querendo andar e não sai do lugar): o pulo que jogador não tem. Primeiro para o ponto seguinte do caminho;
  // sem caminho, para um lugar livre perto. Depois de J.trava.desiste pulos no mesmo alvo, larga o alvo
  destravarKeingeam(j, t) {
    const k = this.kein, e = j.entrada, Q = J.trava;
    const quer = e && Math.hypot(e.mx, e.mz) > 0.15 && !j.veiculo && !(j.trava > 0) && !j.esc;
    if (!quer) { if (k.trava && this.tempo - k.trava.t > 3) k.trava = null; k.roda = null; return false; }
    // andando de lado contra a parede: sai do lugar, mas não de perto dele (simulado 25/12: 25 min assim, sem contar como travado)
    if (!k.roda || Math.hypot(j.x - k.roda.x, j.z - k.roda.z) > Q.roda || this.emCombate(j)) k.roda = { x: j.x, z: j.z, t: this.tempo };
    const roda = this.tempo - k.roda.t > Q.rodaSeg;
    if (!k.trava) { k.trava = { x: j.x, z: j.z, t: this.tempo }; return false; }
    if (this.tempo - k.trava.t < Q.seg) return false;
    const andou = Math.hypot(j.x - k.trava.x, j.z - k.trava.z);
    k.trava = { x: j.x, z: j.z, t: this.tempo };
    if (andou > Q.raio && !roda) { if (this.tempo - k.roda.t < Q.seg) k.pulos = 0; return false; }
    k.roda = null;
    const R = j.leveRota, w = R?.pontos?.[Math.min(R.i + 1, R.pontos.length - 1)];
    const livre = (x, z) => this.livreKeingeam(j, x, z);
    let p = w && dist(w, j) <= Q.pulo * 2 && livre(w.x, w.z) ? w : null;
    // o alvo está logo ali (balcão, muro, parede no meio): o lugar livre mais perto dele, senão ele pula para lá e para cá na porta
    const fim = R?.pontos?.at(-1), df = fim ? dist(fim, j) : Infinity;
    if (df <= Q.perto) p = this.lugarPertoKeingeam(j, fim);
    // um lugar livre a pelo menos 2 m (perto demais é o mesmo canto onde travou), começando pela frente
    for (let r = 2; !p && r <= Q.pulo; r += 1) for (let i = 0; i < 12 && !p; i++) {
      const ang = (j.ry || 0) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6), x = j.x + Math.sin(ang) * r, z = j.z + Math.cos(ang) * r;
      if (livre(x, z)) p = { x, z };
    }
    // pulando sem sair do mesmo pedaço (25/12: preso 9 min entre os prédios da cidade dele, o pulo curto caía sempre do mesmo lado
    // da parede): depois de `presoPulos` pulos num raio de `presoRaio` m, o pulo vai mais longe, de preferência adiante no caminho
    if (!k.preso || Math.hypot(j.x - k.preso.x, j.z - k.preso.z) > Q.presoRaio || this.tempo - k.preso.t > Q.presoSeg) k.preso = { x: j.x, z: j.z, n: 0 };
    k.preso.t = this.tempo;
    if (++k.preso.n > Q.presoPulos) {
      const longe = (q) => { const d = dist(q, j); return d > Q.presoRaio && d <= Q.presoRaio * 2 && livre(q.x, q.z); };
      let q = R?.pontos?.slice(R.i).find(longe);
      for (let r = Q.presoRaio + 1; !q && r <= Q.presoRaio * 2; r += 2) for (let i = 0; i < 16 && !q; i++) { const a = i * Math.PI / 8, c = { x: j.x + Math.sin(a) * r, z: j.z + Math.cos(a) * r }; if (longe(c)) q = c; }
      if (q) { p = { x: q.x, z: q.z }; k.preso = null; if (j.leveRota) this.leveParar(K.id, null); } // de lá ele traça o caminho de novo
    }
    if (!p) return false;
    const de = { x: Math.round(j.x), z: Math.round(j.z) };
    j.x = p.x; j.z = p.z; j.y = this.terreno.altura(p.x, p.z, j.y + 2); j.vy = 0; j.chao = true;
    k.cab.anotar(t, 'destrava', `travado em ${de.x}, ${de.z}: pulou para ${Math.round(p.x)}, ${Math.round(p.z)}`);
    if (++k.pulos >= Q.desiste) { k.pulos = 0; k.alvo = null; k.campo = null; this.leveParar(K.id, null); }
    return true;
  },
  // o que aconteceu no mundo vira notícia para a cabeça (por enquanto: lutar perto de alguém da mesma raça)
  notarKeingeam(j, t) {
    const k = this.kein; if (!this.emCombate(j)) return;
    for (const o of this.jogadores.values()) {
      if (o === j || o.bot || o.criando || !o.conta || this.outraRaca?.(o, j) || dist(o, j) > J.lutaJunto.raio || !this.emCombate(o)) continue;
      if (t - (k.juntos[o.conta] || 0) < J.lutaJunto.entre * 1000) continue;
      k.juntos[o.conta] = t;
      const f = k.cab.evento(o.conta, o.nome, 'lutaramJuntos', t, { lugar: k.campo?.nome });
      if (f?.fala) this.dizerKeingeam(o.conta, f.fala, f.atraso, 'local');
    }
  },

  // guerra entre ele e um jogador (bot não conta): fica guardado quem derrubou quem
  abateKeingeam(c, algoz) {
    const k = this.kein, o = c.kein ? algoz : c; if (!k || o.bot || !o.conta) return;
    k.cab.evento(o.conta, o.nome, c.kein ? 'matou' : 'derrubei', this.agoraKein(), { lugar: k.campo?.nome });
  },

  // ---------------- conversa ----------------
  // alguém falou com ele (privado, time ou perto, no Local)
  ouvirKeingeam(msg) {
    const k = this.kein; if (!k || !msg || msg.c === K.conta) return;
    const praMim = (msg.canal === 'pm' && msg.alvo === K.conta) || (msg.canal === 'time' && msg.membros?.includes(K.conta)) || (msg.canal === 'local' && msg.ouvem?.includes(K.conta));
    if (!praMim) return;
    const t = this.agoraKein(), o = this.porConta(msg.c);
    const r = k.cab.ouvir(msg.c, msg.nome, msg.texto, t, { ocupado: k.j ? this.emCombate(k.j) : false, passes: (k.j?.prog || k.prog)?.mochila?.reduce((n, o) => n + (o && /^passe_/.test(o.k) ? o.n || 1 : 0), 0) || 0, ...this.ctxConversa() });
    if (!r) return;
    const canal = r.privado ? 'pm' : msg.canal; // lembrança que só o irmão conhece (server/keingeam-passado.js): sempre no privado
    // IA de teste (o André liga em Configurações; só no servidor e só com ele): reescreve a fala das regras; se falhar, vale a
    // das regras. No privado ela sabe o passado inteiro dele (André 24/12); no Local e no time as lembranças trancadas ficam fora
    const P = k.cab.s.pessoas[msg.c] || {}, ia = k.cab.s.ia;
    if (r.fala && P.disse !== 'desespero' && !/^comp/.test(P.disse || '') && K.ia?.ligado && ia?.on && o?.testador && this.falaIaKein) {
      const so = canal === 'pm', segredos = k.cab.privado || [], papo = (k.papo ||= []); // papo: as últimas falas de verdade, só na memória do servidor
      const toca = (x) => segredos.some((h) => new RegExp(h.re).test(limpa(x).n)), livre = !r.acao && LIVRE.test(P.disse || ''), daCidade = P.disse === 'cidade';
      const chat = papo.filter((e) => so || !e.so).slice(-12), guarda = (e) => { papo.push({ ...e, so }); if (papo.length > 40) papo.shift(); };
      guarda({ de: msg.nome, ouviu: msg.texto });
      const sai = (v0) => { const v = v0 !== r.fala && ((!r.acao && !k.cab.indo(msg.c) && PROMETE.test(limpa(v0).n)) || (daCidade && iaFugiuDaCidade(v0, r.fala)) || (/^(precisa|pediu)/.test(P.disse || '') && iaInventouNumero(v0, r.fala))) ? r.fala : v0; // a IA não promete o que a cabeça não decidiu, nem troca a cidade do jogo pela vida real
        guarda({ disse: v }); this.dizerKeingeam(msg.c, v, r.atraso, canal); };
      this.falaIaKein({ nome: msg.nome, texto: msg.texto, fala: r.fala, humor: k.cab.s.humor, apreco: P.apreco || 0, amigo: !!P.amigo, chat, livre, daCidade, pedido: k.cab.pedidoDele(P, t), cidade: this.cidadeParaConversa(), passado: so ? segredos.map((h) => h.resumo).filter(Boolean) : null }, ia)
        .then((v) => { this.avisarIaKein?.(); if (v && (r.acao || k.cab.indo(msg.c) || !PROMETE.test(limpa(v).n))) k.cab.anotarConversa(this.agoraKein(), { para: msg.nome, ia: r.privado || toca(v) || toca(msg.texto) ? '(uma lembrança dele)' : v }); sai(v || r.fala); }, () => sai(r.fala));
    } else if (r.fala) this.dizerKeingeam(msg.c, r.fala, r.atraso, canal);
    if (r.acao) this.acaoKeingeam(r.acao, t, r.atraso || 0);
    // falaram com ele no Local: como gente, ele para, vira para quem falou e responde ali mesmo (antes seguia correndo e a
    // resposta, uns segundos depois, saía como sussurro porque ele já estava longe; André 2026-12-24 "passou correndo e me ignorou")
    if (o && k.j && msg.canal === 'local' && !this.emCombate(k.j)) k.conversa = { conta: msg.c, ate: t + ((r.atraso || 0) + J.conversaParado) * 1000 };
  },
  // o que o corpo dele tem agora, para a conversa bater com o jogo: ouro, espaço na mochila, clã (shared/keingeam-conversas.js)
  ctxConversa() {
    const k = this.kein, p = k.j?.prog || k.prog; if (!p) return {};
    const vagas = (p.paginas || 1) * MOCHILA, usadas = (p.mochila || []).filter(Boolean).length, c = p.cla;
    return { cidade: this.cidadeParaConversa(), ouro: p.ouro | 0, vagas, livres: Math.max(0, vagas - usadas), ...(c ? { cla: { n: c.n, nv: c.nv || 1 } } : {}) };
  },
  // a fala sai depois do tempo de ler e digitar (atraso, em s)
  dizerKeingeam(conta, texto, atraso = 0, canal = 'pm') {
    const k = this.kein; if (!texto) return;
    k.fila.push({ conta, em: this.agoraKein() + Math.max(0, atraso) * 1000, fazer: () => {
      const j = k.j, o = this.porConta(conta) || null;
      if (!o && !this.onlineFora?.(conta)) return; // a pessoa saiu: fala para ninguém não
      if (canal === 'local' && j && o) {
        if (dist(o, j) > CHAT.local) canal = 'pm'; else { const msg = { canal: 'local', c: K.conta, nome: K.nome, texto, hora: Date.now(), id: j.id, ouvem: this.ouvemLocal(j) }; this.receberChat(msg); return; }
      }
      if (canal === 'time' && j?.time) { const msg = { canal: 'time', c: K.conta, nome: K.nome, texto, hora: Date.now(), membros: this.contasDoTime(j.time) }; return this.aoChatAmiga ? this.aoChatAmiga(msg) : this.receberChat(msg); }
      const msg = { canal: 'pm', c: K.conta, nome: K.nome, texto, hora: Date.now(), alvo: conta, alvoNome: o?.nome || k.cab.s.pessoas[conta]?.nome || '' };
      if (this.aoChatAmiga) this.aoChatAmiga(msg); else this.receberChat(msg); // aoChatAmiga (servidor): entra no histórico e chega aqui
      for (const s of this.sims()) if (s !== this) s.receberChat(msg); // e em outra sala, se a pessoa estiver lá
    } });
  },
  // troca como jogador, pelos mesmos comandos (this.troca): aceita o pedido de quem gosta, não põe nada dele, tranca e
  // confirma quando o outro trancou; ganhou item ou ouro = presente (apreço). Tudo vai para a mochila dele, que salva.
  trocaKeingeam(j, t) {
    const k = this.kein, J2 = J.troca, p = j.pedidoTroca;
    if (p && p.ate >= this.tempo && k.trocaVista !== p && !j.troca) {
      const o = this.jogadores.get(p.de); if (!o) { k.trocaVista = p; return; }
      const P = k.cab.pessoa(o.conta, o.nome), quer = (P.amigo || P.apreco >= J2.aceita) && P.magoa < 0.4;
      if (!quer) {
        k.trocaVista = p; this.troca(j.id, { acao: 'recusar', com: p.de });
        const f = k.cab.falar('trocaNao', P, t); if (f?.fala) this.dizerKeingeam(o.conta, f.fala, f.atraso, 'pm');
        return;
      }
      // no meio da luta: avisa uma vez ("já já") e aceita quando a luta acabar, se o pedido ainda valer (como gente)
      if (this.emCombate(j)) {
        if (k.trocaEspera !== p) { k.trocaEspera = p; const f = k.cab.falar('trocaOcupado', P, t); if (f?.fala) this.dizerKeingeam(o.conta, f.fala, f.atraso, 'pm'); }
        return;
      }
      k.trocaVista = p;
      k.trocaAntes = { ouro: j.prog.ouro || 0, itens: j.prog.mochila.reduce((s, x) => s + (x ? x.n || 1 : 0), 0), conta: o.conta, nome: o.nome, desde: this.tempo };
      this.troca(j.id, { acao: 'aceitar', com: p.de });
      if (!j.troca) k.trocaAntes = null;
      return;
    }
    const T = j.troca, A = k.trocaAntes;
    if (T) {
      const eu = T.of[j.id], outro = T.of[T.a === j.id ? T.b : T.a];
      if (!A || this.tempo - A.desde > J2.espera) return this.troca(j.id, { acao: 'cancelar' });
      const deu = (outro.ouro || 0) > 0 || outro.itens.length > 0;
      if (outro.tranca && !eu.tranca && deu && this.tempo - (outro.trancaT ??= this.tempo) >= J2.pensa) this.troca(j.id, { acao: 'trancar', v: true });
      else if (outro.tranca && eu.tranca && !eu.ok) this.troca(j.id, { acao: 'confirmar' });
      return;
    }
    if (A) { // a troca fechou: ganhou alguma coisa?
      k.trocaAntes = null; k.sujo = true;
      const itens = j.prog.mochila.reduce((s, x) => s + (x ? x.n || 1 : 0), 0);
      if ((j.prog.ouro || 0) > A.ouro || itens > A.itens) {
        k.cab.evento(A.conta, A.nome, 'presente', t);
        k.cab.anotar(t, 'presente', `ganhou presente de ${A.nome} (ouro ${A.ouro} -> ${j.prog.ouro || 0}, itens ${A.itens} -> ${itens})`);
        const f = k.cab.falar('presenteObrigado', k.cab.pessoa(A.conta, A.nome), t); if (f?.fala) this.dizerKeingeam(A.conta, f.fala, f.atraso, 'pm');
      }
    }
  },
  conviteTimeKeingeam(j, t) {
    const k = this.kein, p = j.conviteTime; j.conviteTime = { ...p, visto: true };
    if (p.visto) return;
    const o = this.jogadores.get(p.de); if (!o) return;
    const P = k.cab.pessoa(o.conta, o.nome), r = k.cab.decidirConvite(P, 'conviteTime', t);
    const sim = r?.acao?.tipo === 'time';
    k.fila.push({ em: t + Math.min(r?.atraso || 3, 2 + this.kein.cab.sorte() * 5) * 1000, fazer: () => { if (k.j?.conviteTime?.de === o.id) this.time(K.id, { acao: sim ? 'aceitar' : 'recusar', com: o.id }); } });
    if (r?.fala) this.dizerKeingeam(o.conta, r.fala, r.atraso, 'pm');
  },

  // ---------------- amizade: igual entre jogadores, mas quem decide é a cabeça dele ----------------
  // a lista de quem entra: ele aparece se a cabeça diz que são amigos; o pedido que ele mandou e ainda não teve resposta
  amigosKeingeam(j) {
    const P = this.kein?.cab.s.pessoas[j.conta]; if (!P) return;
    if (P.amigo && j.amigos.size < AMIGOS.max) j.amigos.set(K.conta, K.nome); else j.amigos.delete(K.conta);
    if (!P.amigo && P.meuPedido) j.pedidosRec.set(K.conta, K.nome);
  },
  // a busca pelo nome acha ele (só ele: os outros bots ficaram fora da lista, AMIGOS.bots)
  buscaKeingeam(termo, achou) {
    if (!this.kein) return;
    const tira = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
    if (tira(K.nome).includes(tira(termo)) && !achou.some((a) => a.c === K.conta)) achou.unshift({ c: K.conta, nome: K.nome });
  },
  pedidoKeingeam(j) {
    const k = this.kein, t = this.agoraKein(), aviso = (texto) => this.evento({ t: 'aviso', para: j.id, texto });
    if (j.amigos.has(K.conta)) return aviso(`${K.nome} já é seu amigo`);
    if (j.pedidosEnv.has(K.conta)) return aviso(`Pedido já enviado para ${K.nome}`);
    if (j.amigos.size >= AMIGOS.max) return aviso(`Sua lista já tem ${AMIGOS.max} amigos`);
    { const ele = { prog: { raca: K.raca } }; if (this.outraRaca?.(j, ele)) return aviso(`${K.nome} é da ${this.nomeRaca(ele)}: aqui é guerra`); }
    const r = k.cab.pedidoAmizade(j.conta, j.nome, t);
    j.pedidosEnv.set(K.conta, K.nome);
    aviso(`Pedido de amizade enviado para ${K.nome}`);
    if (r.aceita !== null) this.respostaPedidoKeingeam(j.conta, r, t);
  },
  // a resposta dele chega depois de ler (como gente): vira amigo ou recusa, e às vezes fala por quê
  respostaPedidoKeingeam(conta, r, t) {
    const k = this.kein;
    k.fila.push({ em: t + ((r.atraso || 4) + 2) * 1000, fazer: () => {
      this.noJogo(conta, (o, s) => {
        o.pedidosEnv?.delete(K.conta);
        if (r.aceita) { o.amigos.set(K.conta, K.nome); s.evento({ t: 'aviso', para: o.id, texto: `${K.nome} agora é seu amigo!` }); }
        else s.evento({ t: 'aviso', para: o.id, texto: `${K.nome} recusou o pedido de amizade` });
        s.enviarAmigos(o);
      });
      if (r.aceita && k.j) k.j.amigos.set(conta, k.cab.s.pessoas[conta]?.nome || '');
      k.sujo = true;
    } });
    if (r.fala) this.dizerKeingeam(conta, r.fala, (r.atraso || 4) + 3, 'pm');
  },
  // ele mesmo manda o pedido (a cabeça gostou da pessoa)
  pedirAmizadeKeingeam(conta) {
    const k = this.kein, P = k.cab.s.pessoas[conta]; if (!P || P.amigo) return;
    P.meuPedido = this.agoraKein(); k.sujo = true;
    this.noJogo(conta, (o, s) => {
      if (o.amigos.size >= AMIGOS.max) return;
      o.pedidosRec.set(K.conta, K.nome);
      s.evento({ t: 'amigo', para: o.id, fase: 'pedidoC', c: K.conta, nome: K.nome, dur: AMIGOS.pedido });
      s.enviarAmigos(o);
    });
  },
  // o jogador respondeu o pedido que ele mandou
  respostaMeuPedidoKeingeam(j, aceitou) {
    const k = this.kein, t = this.agoraKein(), P = k.cab.s.pessoas[j.conta];
    j.pedidosRec.delete(K.conta);
    if (P) P.meuPedido = 0;
    const f = k.cab.respostaMeuPedido(j.conta, aceitou, t);
    if (aceitou) { j.amigos.set(K.conta, K.nome); k.j?.amigos.set(j.conta, j.nome); this.evento({ t: 'aviso', para: j.id, texto: `${K.nome} agora é seu amigo!` }); }
    this.enviarAmigos(j); k.sujo = true;
    if (f?.fala) this.dizerKeingeam(j.conta, f.fala, f.atraso, 'pm');
  },
  // o jogador tirou ele da lista
  removidoKeingeam(j) {
    const k = this.kein, t = this.agoraKein();
    j.amigos.delete(K.conta); k.j?.amigos.delete(j.conta);
    k.cab.removido(j.conta, j.nome, t); k.sujo = true;
    this.enviarAmigos(j);
    this.evento({ t: 'aviso', para: j.id, texto: `${K.nome} saiu da sua lista de amigos` });
  },
  // ele tirou o jogador da lista (a cabeça desfez a amizade): some da lista dos dois, sem aviso (como gente faz)
  desfazerKeingeam(conta) {
    const k = this.kein; k.j?.amigos.delete(conta); k.sujo = true;
    this.noJogo(conta, (o, s) => { if (o.amigos.delete(K.conta)) s.enviarAmigos(o); });
  },

  // ---------------- save ----------------
  // { cabeca, prog } a cada J.salvar s (ou quando mudou algo de amizade); o servidor grava na tabela mundo
  keingeamParaSalvar(forcar = false) {
    const k = this.kein; if (!k) return null;
    const t = this.agoraKein();
    if (!forcar && !k.sujo && !k.j && t - k.salvoT < J.salvar * 1000) return null;
    if (k.j) { this.contarArmaKeingeam(k.j); this.guardarPosicao(k.j); k.prog = k.j.prog; }
    k.sujo = false; k.salvoT = t;
    return { cabeca: k.cab.s, prog: k.prog };
  },
  // para o André perguntar ao Claude (nunca vai para o jogo): o apreço escondido por conta
  aprecoKeingeam(conta) { return this.kein?.cab.apreco(conta) || null; },
};
