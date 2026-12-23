// Recrutas e bots do time no mar com o barquinho na mochila (André 2026-12-01: "tinha gente que tinha barquinho na bag
// e veio nadando"): nadando no mar e o dono em outra terra, entra no barquinho e rema até lá.
// Uso: node ferramentas/testes/time-barco-mar.mjs
import { Simulacao, MAPA_CLAREIRA, DARIO } from '../../shared/index.js';
import { AGUA } from '../../shared/relevo.js';
import { terraId } from '../../shared/rota.js';
import { contar } from '../../shared/progresso.js';
import { fundoAgua } from '../../shared/transporte.js';
import './_amizade-antiga.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const d = s.adicionarJogador('andre', 'André', 'ruiva', {});
const dario = s.amigoIaDe(DARIO.id);
for (const x of s.amigosIa) x.amigaEntrar('andre');
const b = dario.amiga;
Object.assign(d, { x: b.x + 1, z: b.z });
s.ganharRep(s.jogadores.get('andre'), 'chama', 2000); // líder de outro clã no time: reputação com o clã dele (André 2026-12-04, shared/reputacao.js)
const rnd = Math.random; Math.random = () => 0; dario.conversaAmiga('andre', { acao: 'time' }); Math.random = rnd;
ok(b.time && b.time === d.time, 'Dario no time');
const por = (o, x, z) => { o.x = x; o.z = z; o.y = fundoAgua(x, z) > 0.05 ? AGUA.nivel : s.terreno.altura(x, z); o.vy = 0; o.chao = true; o.montado = null; o.veiculo = null; o.bordo = null; };
const dist = () => Math.hypot(b.x - d.x, b.z - d.z);
// 1) o dono já na Ilha do Meio; o Dario nadando no mar entre Vael e a ilha, com o barquinho na mochila
por(d, 1520, 252); // mapa novo (2026-12-23): a Ilha do Meio e o mar até a Costa de Vael
let mar = null;
for (let t = 0.3; t < 0.8 && !mar; t += 0.02) { const x = 1290 + (1520 - 1290) * t, z = 100 + (252 - 100) * t; if (terraId(x, z) === 0 && fundoAgua(x, z) > 2) mar = { x, z }; }
ok(!!mar, 'achou mar fundo no caminho');
por(b, mar.x, mar.z);
b.prog.mochila[b.prog.mochila.indexOf(null)] = { k: 'barquinho', n: 1 };
let remou = false;
for (let i = 0; i < 20 * 20 && !remou; i++) { s.passo(0.05); if (b.veiculo === 'barquinho') remou = true; }
ok(remou, `nadando no mar com barquinho na mochila, entrou no barco (${dist().toFixed(0)} m do dono)`);
for (let i = 0; i < 20 * 300 && !(terraId(b.x, b.z) === terraId(d.x, d.z) && !b.veiculo); i++) s.passo(0.05);
ok(terraId(b.x, b.z) === terraId(d.x, d.z) && contar(b.prog.mochila, 'barquinho') === 1, `chegou na ilha e guardou o barquinho (${dist().toFixed(0)} m)`);
for (let i = 0; i < 20 * 120 && dist() > 6; i++) s.passo(0.05);
ok(dist() < 8, `na ilha, veio até o dono (${dist().toFixed(1)} m)`);
// 2) Dário (líder do clã Chama) voltou da morte sem barquinho e sem madeira: o clã manda um pronto
b.prog.mochila = b.prog.mochila.map((o) => (o && ['barquinho', 'lenha', 'couro'].includes(o.k) ? null : o));
ok(contar(b.prog.mochila, 'barquinho') === 0 && contar(b.prog.mochila, 'lenha') === 0, 'Dário sem barquinho e sem lenha');
const fala = s.amigoIaDe(DARIO.id).barcoPedidoAmiga(b);
ok(contar(b.prog.mochila, 'barquinho') === 1, `pediu o barquinho e ganhou do clã ("${fala}")`);
b.prog.mochila = b.prog.mochila.map((o) => (o && o.k === 'barquinho' ? null : o));
for (let i = 0; i < 20 * 2; i++) s.passo(0.05);
ok(contar(b.prog.mochila, 'barquinho') === 1, 'no time, o líder pega um barquinho sozinho');

