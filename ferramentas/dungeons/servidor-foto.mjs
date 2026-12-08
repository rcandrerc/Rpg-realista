// Servidor de TESTE para as fotos e o vídeo da dungeon (nunca na Oracle): o servidor de sempre com 3 atalhos só para a
// câmera: o herói que entra ganha Nv 24 (FOTO_NV) e um passe de cada dungeon; a posição que o app manda vale sempre (o roteiro teleporta o herói
// pelos salões); e os monstros da corrida caem sozinhos alguns segundos depois de nascer (o chefe também), para a foto
// do ranking e do baú sair sem precisar de alguém jogando. Uso: PORT=2567 node ferramentas/dungeons/servidor-foto.mjs
import { Simulacao } from '../../shared/simulacao.js';
import { DUNGEONS } from '../../shared/dados.js';

const add = Simulacao.prototype.adicionarJogador;
Simulacao.prototype.adicionarJogador = function (...a) {
  const j = add.apply(this, a);
  if (j && !j.bot) {
    j.prog.nivel = Number(process.env.FOTO_NV || 24);
    for (const G of DUNGEONS) { // um passe de cada dungeon (com a mochila cheia do saque das outras fotos, abre lugar)
      const M = j.prog.mochila; let i = M.findIndex((o) => o?.k === G.passe.k); if (i < 0) i = M.indexOf(null);
      if (i < 0) i = M.findIndex((o) => !String(o?.k).startsWith('passe_'));
      if (i >= 0) M[i] = { k: G.passe.k, n: 3 };
    }
    this.aplicarStatus?.(j);
    j.fotoDg = true;
  }
  return j;
};
const pos = Simulacao.prototype.posicaoCliente;
Simulacao.prototype.posicaoCliente = function (id, p) {
  const j = this.jogadores.get(id);
  // logo depois de o servidor levar o herói (poço, corda, selo, botão Sair: evento 'vila'), a posição velha do app que
  // ainda vem a caminho não vale (o servidor de verdade recusa o pulo pelo orçamento); senão o herói voltava lá para dentro
  if (j?.fotoDg && (j.levadoT ?? -9) > this.tempo - 2 && Math.hypot(p.x - j.x, p.z - j.z) > 25) return false;
  if (j?.fotoDg && p && Number.isFinite(p.x) && !j.morto) { j.x = p.x; j.y = p.y; j.z = p.z; j.ry = p.ry || 0; j.vivoT = this.tempo; return true; }
  return pos.call(this, id, p);
};
const ferir = Simulacao.prototype.ferir;
Simulacao.prototype.ferir = function (alvo, n, de, h) {
  if (alvo?.fotoDg) n = Math.min(n, 3); // o herói da foto não cai
  return ferir.call(this, alvo, n, de, h);
};
const passo = Simulacao.prototype.passoCorridas;
Simulacao.prototype.passoCorridas = function (dt) {
  passo.call(this, dt);
  for (const C of this.corridas?.values() || []) {
    const j = this.jogadores.get(C.lider); if (!j) continue;
    for (const e of [...C.mobs]) {
      if (e.nasceuT == null && Math.hypot(e.x - j.x, e.z - j.z) < 9) e.nasceuT = this.tempo; // a espera conta de quando o herói chega perto
      if (e.nasceuT == null) continue;
      const espera = e === C.chefe ? Number(process.env.FOTO_CHEFE || 14) : Number(process.env.FOTO_ONDA || 7);
      // depois da espera, golpes de 20% da vida a cada 0,8 s (parece luta, não um número gigante)
      if (!e.morto && this.tempo - e.nasceuT > espera && this.tempo >= (e.golpeT || 0)) { e.golpeT = this.tempo + 0.8; this.ferir(e, Math.ceil(e.vidaMax * 0.2), j); }
    }
  }
};
const evento = Simulacao.prototype.evento;
Simulacao.prototype.evento = function (e) {
  if (e?.t === 'vila' && e.fase === 'chegou') { const j = this.jogadores.get(e.id); if (j?.fotoDg) j.levadoT = this.tempo; }
  return evento.call(this, e);
};
await import('../../server/index.js');
