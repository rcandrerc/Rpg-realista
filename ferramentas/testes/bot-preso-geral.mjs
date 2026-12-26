// Destrava geral (André 2026-12-26: "por que ficam parados se eles teleportam ao travar?"): bot com destino que não sai do lugar em
// 3 min segue adiante no caminho, esteja a pé, pendurado na encosta ou de barquinho; quem está parado de propósito fica quieto.
// Uso: node ferramentas/testes/bot-preso-geral.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { presoLongoBot, BOT_PRESO } from '../../shared/regra-bot.js';
import { fundoAgua } from '../../shared/transporte.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), ctx = s.amigosIa.find((c) => c.irDireto), DT = 0.5;
const bot = (o) => ({ ...s.novoCorpo({ id: 't', x: o.x, z: o.z }), nome: 'Teste', y: s.terreno.altura(o.x, o.z), bot: true, ry: 0, chao: true, entrada: { mx: 0, mz: 0 }, prog: { mochila: [null, null] }, ...o, ia: { ...(o.ia || {}) } });
// roda `seg` s com o bot no mesmo lugar (tremendo uns metros); mexe(j, t) muda o estado antes de cada passo
const roda = (j, seg, mexe = () => {}) => { const x = j.x, z = j.z; for (let t = 0; t < seg; t += DT) { s.tempo = (s.tempo || 0) + DT; mexe(j, t); if (presoLongoBot(ctx, j, DT)) return { t, d: Math.hypot(j.x - x, j.z - z) }; } return null; };
const foi = (r) => r && r.t >= BOT_PRESO.seg - 1 && r.d >= BOT_PRESO.salto - 1 && r.d <= BOT_PRESO.ate + 1;
const longe = { fx: 189, fz: -255 }, andando = { mx: -0.95, mz: -0.3 };
let j, r;
j = bot({ x: 147, z: -27, entrada: andando, ia: { viagem: { ...longe, rota: [], i: 0 } } });
r = roda(j, 300, (k, t) => { k.x = 147 + Math.sin(t) * 4; k.esc = t % 3 < 1.5 ? {} : null; });
ok(foi(r) && !j.esc && fundoAgua(j.x, j.z) < 0.3, `indo e voltando e escalando na boca da Fenda: segue ${r?.d.toFixed(0)} m adiante em ${r?.t} s`);
j = bot({ x: 522.6, z: 297.7, esc: {}, ia: { viagem: { fx: 1076, fz: 398, rota: [], i: 0, totem: { de: 'pouso_serra' } } } });
r = roda(j, 300); ok(foi(r) && !j.esc, `pendurado na encosta do Pé da Serra: segue ${r?.d.toFixed(0)} m adiante`);
j = bot({ x: 1327, z: 101.2, veiculo: 'barquinho', entrada: andando });
r = roda(j, 300, (k) => { k.ia.mira = { x: 189, z: -255 }; });
ok(foi(r) && (j.veiculo ? fundoAgua(j.x, j.z) > 1 : j.prog.mochila.some((o) => o?.k === 'barquinho')), `de barquinho na praia de Vael: segue ${r?.d.toFixed(0)} m, ${j.veiculo ? 'na água' : 'em terra, barquinho na mochila'}`);
// quem não está preso
j = bot({ x: 147, z: -10 }); ok(!roda(j, 400), 'parado sem destino: fica');
j = bot({ x: 147, z: -10, ia: { viagem: { ...longe, rota: [], i: 0 } } }); ok(!roda(j, 400), 'com viagem marcada, parado de propósito: fica');
j = bot({ x: 147, z: -10, entrada: andando, coleta: {}, ia: { viagem: { ...longe, rota: [], i: 0 } } }); ok(!roda(j, 400), 'colhendo: fica');
j = bot({ x: 147, z: -10, entrada: andando, ia: { viagem: { ...longe, rota: [], i: 0 } } }); ok(!roda(j, 400, (k) => { k.combateAte = s.tempo + 1; }), 'lutando: fica');
j = bot({ x: 147, z: -10, entrada: andando }); ok(!roda(j, 400, (k) => { k.ia.mira = { x: k.x + 5, z: k.z }; }), 'passeando em volta: fica');
j = bot({ x: 60, z: 0, entrada: andando, ia: { viagem: { ...longe, rota: [], i: 0 } } }); ok(!roda(j, 400, (k) => { k.x += 0.05; }), 'andando devagar, mas andando: fica');
