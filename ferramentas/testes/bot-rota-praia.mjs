// Bot indo para outra terra, ainda longe da água: vai pela estrada até a praia em vez de reto contra o barranco (simulado de
// guerra 26/12: centenas de pulos do destrava por dia em 510,190 e na Ilha do Meio). Uso: node ferramentas/testes/bot-rota-praia.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { guardar } from '../../shared/progresso.js';
console.warn = () => {};
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALHOU') + ' ' + m); if (!c) falhas++; };
const s = new Simulacao(MAPA_CLAREIRA), p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 });
Object.assign(p, { criando: false, x: -900, z: -900 });
const ctx = s.amigosIa.find((x) => x.AMIGA.id === 'dario'); ctx.amigaEntrar('P', false);
const j = ctx.amiga, DT = 0.25; j.prog.nivel = 80; guardar(j.prog.mochila, { k: 'barquinho', n: 1 });
let alvo; ctx.cabecaAmiga = function (dt) { j.ia.fase = 'pensar'; this.irLongeAmiga(j, alvo.x, alvo.z, dt ?? DT); };
for (const [nome, x, z, ax, az, min] of [['barranco da ponte alta', 515, 185, 2054, 1951, 300], ['platô da ponte alta', 530, 180, 2054, 1951, 300], ['pé do morro do oeste', 1003, 1578, 2050, 252, 300], ['Ilha do Meio, saindo da gruta', 1829, 284, 1465, 1404, 150]]) {
  Object.assign(j, { x, z, y: s.terreno.altura(x, z), vy: 0, chao: true, veiculo: null, montado: null }); Object.assign(j.ia, { viagem: null, praia: null, destrava: null });
  alvo = { x: ax, z: az }; const t0 = s.teleportes | 0;
  for (let t = 0; t < 100; t += DT) { j.vida = j.vidaMax; s.inimigos = []; s.passo(DT); }
  const d = Math.hypot(j.x - x, j.z - z), n = (s.teleportes | 0) - t0;
  ok(d > min && n <= 1, `${nome}: andou ${d.toFixed(0)} m em 100 s (mínimo ${min}), ${n} pulo(s) do destrava`);
}
console.log(falhas ? `${falhas} falha(s)` : 'tudo certo'); process.exit(falhas ? 1 : 0);
