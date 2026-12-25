// Modelo igual gravado em outra ordem conta como igual (André 2026-12-24: a atualização mandou baixar o jogo inteiro).
// ferramentas/apk/glb-ordem.mjs é o que o apk.yml usa para decidir que modelo vai na atualização.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { arrumar, mesmo } from '../apk/glb-ordem.mjs';

// monta um .glb pequeno com os pedaços gravados na ordem dada
function glb(ordem, dados) {
  const lugar = {}, views = [], partes = []; let pos = 0;
  for (const k of ordem) {
    const b = Buffer.from(dados[k]), enche = (4 - (b.length % 4)) % 4;
    lugar[k] = views.length; views.push({ buffer: 0, byteOffset: pos, byteLength: b.length });
    partes.push(b, Buffer.alloc(enche)); pos += b.length + enche;
  }
  const j = { asset: { version: '2.0' }, buffers: [{ byteLength: pos }], bufferViews: views,
    accessors: [{ bufferView: lugar.pos, componentType: 5126, count: 1, type: 'VEC3' }, { componentType: 5126, count: 1, type: 'VEC3', sparse: { count: 1, indices: { bufferView: lugar.esp }, values: { bufferView: lugar.pos } } }],
    images: [{ mimeType: 'image/png', bufferView: lugar.pele }, { mimeType: 'image/png', bufferView: lugar.cabelo }] };
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 0x20)]);
  const c = Buffer.alloc(20), d = Buffer.alloc(8);
  c.writeUInt32LE(0x46546c67, 0); c.writeUInt32LE(2, 4); c.writeUInt32LE(28 + t.length + pos, 8); c.writeUInt32LE(t.length, 12); c.writeUInt32LE(0x4e4f534a, 16);
  d.writeUInt32LE(pos, 0); d.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([c, t, d, ...partes]);
}
const dados = { pos: '123456789012', esp: 'xy', pele: 'imagem da pele', cabelo: 'imagem do cabelo!' };
const a = glb(['pos', 'esp', 'pele', 'cabelo'], dados), b = glb(['cabelo', 'pele', 'esp', 'pos'], dados);
assert(!a.equals(b)); assert(arrumar(a).equals(arrumar(b)), 'mesma coisa em outra ordem sai igual');
assert(arrumar(arrumar(b)).equals(arrumar(b)), 'arrumar duas vezes não muda');
// o arquivo arrumado continua certo: cada uso aponta para o conteúdo dele
const r = arrumar(b), n = r.readUInt32LE(12), j = JSON.parse(r.subarray(20, 20 + n)), ini = 28 + n;
assert.equal(r.readUInt32LE(8), r.length);
const le = (i) => { const v = j.bufferViews[i]; return r.subarray(ini + v.byteOffset, ini + v.byteOffset + v.byteLength).toString(); };
assert.deepEqual([le(j.accessors[0].bufferView), le(j.accessors[1].sparse.indices.bufferView), le(j.images[0].bufferView), le(j.images[1].bufferView)], [dados.pos, dados.esp, dados.pele, dados.cabelo]);
// mudança de verdade continua sendo mudança, até uma troca de textura entre duas peças
const p = fs.mkdtempSync(path.join(os.tmpdir(), 'glb-')), g = (nome, x) => { const f = path.join(p, nome); fs.writeFileSync(f, x); return f; };
const fa = g('a.glb', a);
assert(mesmo(fa, g('b.glb', b)));
assert(!mesmo(fa, g('c.glb', glb(['pos', 'esp', 'pele', 'cabelo'], { ...dados, pele: 'imagem da pelE' }))), 'textura mudada');
assert(!mesmo(fa, g('d.glb', glb(['pos', 'esp', 'pele', 'cabelo'], { ...dados, pele: dados.cabelo, cabelo: dados.pele }))), 'texturas trocadas');
assert(!mesmo(fa, path.join(p, 'nao-existe.glb')));
assert(!mesmo(g('a.png', 'x'), g('b.png', 'y')));
// 25/12: as imagens e as texturas também saem com número trocado, conforme qual o Chromium termina primeiro (na Oracle saía
// outro): cada material apontando para a mesma imagem de antes é o mesmo modelo
const comTexturas = (ordem, troca = false) => { // ordem das imagens no arquivo; o material 0 usa a pele e o 1 o cabelo
  const b = glb(['pos', 'esp', 'pele', 'cabelo'], dados), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), corpo = b.subarray(20 + n);
  const im = { pele: j.images[0], cabelo: j.images[1], solta: { uri: 'solta.png' } }, onde = (k) => ordem.indexOf(k);
  j.images = ordem.map((k) => im[k]); j.textures = ordem.map((_, i) => ({ sampler: 0, source: i })); j.samplers = [{}];
  j.materials = [{ pbrMetallicRoughness: { baseColorTexture: { index: onde(troca ? 'cabelo' : 'pele') } } }, { normalTexture: { index: onde(troca ? 'pele' : 'cabelo') } }];
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 0x20)]);
  const c = Buffer.from(b.subarray(0, 20)); c.writeUInt32LE(20 + t.length + corpo.length, 8); c.writeUInt32LE(t.length, 12);
  return Buffer.concat([c, t, corpo]);
};
const t1 = comTexturas(['pele', 'cabelo', 'solta']);
for (const o of [['cabelo', 'pele', 'solta'], ['solta', 'cabelo', 'pele'], ['cabelo', 'solta', 'pele']]) assert(mesmo(g('t1.glb', t1), g('t2.glb', comTexturas(o))), 'imagens em outra ordem: o mesmo modelo');
assert(!mesmo(g('t1.glb', t1), g('t3.glb', comTexturas(['pele', 'cabelo', 'solta'], true))), 'material com a imagem do outro é mudança');
assert(arrumar(arrumar(comTexturas(['solta', 'cabelo', 'pele']))).equals(arrumar(t1)), 'arrumar duas vezes não muda');
fs.rmSync(p, { recursive: true });
console.log('glb-ordem ok');
