// Foto comprimida (mundoZ, André 2026-12-23: ping de 600 a 7.000 ms na rede fraca; o app recebia 60-90 KB/s parado e
// rajadas de 400-540 KB/s). Confere: (1) o texto volta igual depois de abrir; (2) fica bem menor (foto de verdade de
// server/visao.js com bots andando perto); (3) foto pequena vai como texto; (4) a mensagem do Colyseus leva bytes (bin do
// MessagePack, que o rede.gd lê como PackedByteArray). Com 2 caminhos de arquivo, grava a mensagem inteira e o texto
// original para o teste do app (ferramentas/testes/mundo_z.gd) abrir do mesmo jeito que o celular.
// Uso: node ferramentas/testes/mundo-z.mjs [mensagem.bin texto.json]
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { Visao, mundoZ, Z_MIN } from '../../server/visao.js';
const require = createRequire(import.meta.url);
const { getMessageBytes, Protocol } = require('@colyseus/core');
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const sim = new Simulacao(MAPA_CLAREIRA);
sim.adicionarJogador('eu', 'Eu', 'ruiva', {});
for (let i = 0; i < 12; i++) { sim.adicionarJogador('b' + i, 'Bot ' + i, 'ruiva', {}); sim.jogadores.get('b' + i).bot = true; }
const visao = new Visao();
let txt = '', bruto = 0, comp = 0;
for (let p = 0; p < 200; p++) {
  for (let i = 0; i < 12; i++) { const j = sim.jogadores.get('b' + i); j.x = Math.sin(p / 20 + i) * 10; j.z = Math.cos(p / 20 + i) * 10; }
  txt = visao.paraJogador(visao.preparar(sim.foto(), sim.passo(1 / 20)), 'eu');
  if (p < 40) continue;
  const z = mundoZ(txt);
  if (!(z && zlib.inflateSync(z).toString('utf8') === txt)) ok(false, 'o texto volta igual depois de abrir (passo ' + p + ')');
  bruto += Buffer.byteLength(txt); comp += z ? z.length : Buffer.byteLength(txt);
}
ok(true, 'o texto volta igual depois de abrir (160 fotos)');
console.log(`foto: ${(bruto / 160) | 0} B -> ${(comp / 160) | 0} B (${((comp / bruto) * 100).toFixed(0)}%)`);
ok(comp < bruto * 0.5, 'a foto comprimida fica com menos da metade dos bytes');
ok(mundoZ('{"foto":{}}') === null && Z_MIN > 11, 'foto pequena vai como texto');
const msg = Buffer.from(getMessageBytes.raw(Protocol.ROOM_DATA, 'mundoZ', mundoZ(txt)));
const ini = msg.indexOf('mundoZ') + 6;
ok(msg[0] === Protocol.ROOM_DATA && [0xc4, 0xc5, 0xc6].includes(msg[ini]), 'a mensagem leva os bytes como bin do MessagePack');
if (process.argv[3]) { fs.writeFileSync(process.argv[2], msg); fs.writeFileSync(process.argv[3], txt); console.log('gravou', process.argv[2], process.argv[3]); }
