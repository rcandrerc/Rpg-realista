// Keingeam jogador, a cidade (partes A e B): do nada até os prédios da Era 2, o cofre e o Baú do Clã.
// Uso: node ferramentas/testes/keingeam-cidade.mjs
import { ok, K, mundo } from './_keingeam-mundo-base.mjs';
import { CLA } from '../../shared/index.js';

// 8e) Keingeam jogador, a cidade (André 24/12 12:26): numa sessão de cidade ele faz machado e picareta, funda a cidade num
// lugar que o jogo aceita e entrega lenha e pedra na Casa do Governador, tudo pelos comandos do jogador
{
  const W = mundo(); const x = W.sessao(); x.o = 'cidade'; x.ate = x.de + 10 * 3600e3; W.entrar();
  const k = W.k, jk = k.j; jk.prog.nivel = 39; W.s.cla(K.id, { acao: 'fundar', nome: 'Teste Kein' });
  // 24/12 (verificação do GitHub em 5 min): são ~5 h de jogo e quase todo o tempo ia nos ~1.750 monstros parados do mapa
  // inteiro. Aqui ficam só os de perto dele (a cidade, a coleta e o campo de caça dele cabem com folga)
  W.s.inimigos = W.s.inimigos.filter((e) => Math.hypot(e.x - jk.x, e.z - jk.z) < 700);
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
}
