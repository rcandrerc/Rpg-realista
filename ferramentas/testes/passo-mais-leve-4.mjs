// Passo do servidor mais leve, o mesmo jogo, parte 4 (André 2026-12-25: "deixe mais otimizado possível, mesmo usando esse
// computador mais vagabundo"). Três contas ficaram mais baratas; cada chamada do passo de verdade é refeita na hora pelo
// caminho de antes (sem a cópia, a lista inteira) e tem que dar o mesmo:
//  1. esbarrão entre monstros (simulacao.js colidirCorpos): o longe lido da cópia compacta (posMobs), posta em dia a cada
//     monstro que anda.
//  2. "quem está me batendo?" do bot (primeiroInimigo com raio): só as células em volta, o primeiro na ordem da lista.
//  3. a vez de bater (vezesCheias): para no n-ésimo, sem montar a lista.
// O monstro sem jogador perto (posJogadores `perto`) é conferido em passo-mais-leve.mjs, item 18.
// Sem rede. Uso: node ferramentas/testes/passo-mais-leve-4.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const P = Simulacao.prototype, C = { corpos: 0, empurrou: 0, corposRuim: 0, copiaVelha: 0, raio: 0, raioAchou: 0, raioRuim: 0, vez: 0, vezCheia: 0, vezRuim: 0 };

const corpos = P.colidirCorpos;
P.colidirCorpos = function (c) {
  if (!this._janelaMob) return corpos.call(this, c);
  const x = c.x, z = c.z;
  this._janelaMob = false; corpos.call(this, c); this._janelaMob = true;
  const ax = c.x, az = c.z; c.x = x; c.z = z;
  corpos.call(this, c); C.corpos++;
  if (ax !== x || az !== z) C.empurrou++;
  if (!Object.is(c.x, ax) || !Object.is(c.z, az)) C.corposRuim++;
  // a cópia é a posição de agora de todos, menos a do próprio c, que está andando
  if (C.corpos % 500 === 0) { const Q = this._posMob; if (Q.l.length !== this.inimigos.length || this.inimigos.some((o, i) => Q.l[i] !== o || (o !== c && (Q.xz[2 * i] !== o.x || Q.xz[2 * i + 1] !== o.z)))) C.copiaVelha++; }
};
const primeiro = P.primeiroInimigo;
P.primeiroInimigo = function (c, f, raio = 0) {
  const r = primeiro.call(this, c, f, raio);
  if (raio && this._janelaInim) { C.raio++; if (r) C.raioAchou++; if (r !== primeiro.call(this, c, f)) C.raioRuim++; }
  return r;
};
const cheias = P.vezesCheias;
P.vezesCheias = function (b, id, n) {
  const r = cheias.call(this, b, id, n); C.vez++; if (r) C.vezCheia++;
  if (r !== (this.inimigos.filter((o) => o !== b && !o.morto && o.vez === id).length >= n)) C.vezRuim++;
  return r;
};

const H = [0, 1, 2].map((i) => s.adicionarJogador('p' + i, 'P' + i, 'ruiva', { conta: 9 + i }));
for (const a of s.amigosIa) a.amigaEntrar('p0', false);
for (let i = 0; i < 250; i++) {
  if (i % 50 === 0) H.forEach((h, k) => { // no meio de um grupo, para eles virem, se amontoarem e disputarem a vez
    const L = s.inimigos.filter((e) => !e.morto && !e.sub && !e.bm && !e.treino), m = L[(i * 7 + k * 331) % L.length];
    h.x = m.x + 2; h.z = m.z; h.y = m.y; h.vida = h.vidaMax = 1e9; h.protegidoAte = 0; h.entrandoAte = 0;
  });
  // monstros colados uns nos outros: o empurrão acontece de verdade
  if (i % 10 === 0) for (let k = 0; k < 40; k++) { const a = s.inimigos[(i * 3 + k * 37) % s.inimigos.length], b = s.inimigos[(i * 5 + k * 41 + 1) % s.inimigos.length]; if (a !== b && !a.bm && !b.bm && !a.treino && !a.sub && !b.sub) { a.x = b.x + 0.5; a.z = b.z + 0.3; a.y = b.y; } }
  s.passo(0.05);
}
ok(C.corposRuim === 0 && C.copiaVelha === 0 && C.corpos > 10000 && C.empurrou > 500, `esbarrão entre monstros pela cópia igual ao de antes em ${C.corpos} chamadas (${C.empurrou} empurrando; ${C.corposRuim} diferentes, cópia velha ${C.copiaVelha})`);
// quem bate no bot e a vez de bater: perguntas diretas, com vários dentro do raio e na borda dele (células de 24 m)
{
  const j = H[0], M = s.inimigos.filter((e) => !e.morto && !e.sub && !e.bm && !e.treino).slice(0, 60);
  s._janelaInim = true;
  for (let k = 0; k < 3000; k++) {
    j.x = Math.floor(M[0].x / 24) * 24 + ((k % 13) - 6); j.z = Math.floor(M[0].z / 24) * 24 + ((k % 11) - 5); // nas quinas das células
    M.forEach((m, i) => { const r = 3 + ((i * 7 + k) % 9), a = i * 2.4 + k; m.x = j.x + Math.cos(a) * r; m.z = j.z + Math.sin(a) * r; m.vez = (i + k) % 9 ? null : j.id; });
    s._posInim = null; // a cópia dos monstros é refeita a cada passo
    s.primeiroInimigo(j, (e) => !e.morto && !e.treino && e.vez === j.id && Math.hypot(e.x - j.x, e.z - j.z) < 6, 6);
    s.vezesCheias(M[k % M.length], j.id, k % 10);
  }
  s._janelaInim = false;
}
ok(C.raioRuim === 0 && C.raio >= 3000 && C.raioAchou > 1000, `quem está batendo no bot, só pelas células em volta, igual à lista inteira em ${C.raio} perguntas (${C.raioAchou} com alguém; ${C.raioRuim} diferentes)`);
ok(C.vezRuim === 0 && C.vez > 3000 && C.vezCheia > 1000 && C.vezCheia < C.vez - 500, `a vez de bater sem montar a lista igual à de antes em ${C.vez} perguntas (${C.vezCheia} com a roda cheia; ${C.vezRuim} diferentes)`);
