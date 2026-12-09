// descomprime EXT_meshopt_compression de um .glb (decodificador do three.js) -> .glb comum
import fs from 'fs';
import { MeshoptDecoder } from '/home/user/rpg-realista/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js';
const [, , ent, sai] = process.argv;
const b = fs.readFileSync(ent);
const jl = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + jl).toString());
const bo = 20 + jl;
const bin = b.slice(bo + 8, bo + 8 + b.readUInt32LE(bo));
await MeshoptDecoder.ready;
const partes = []; let off = 0;
for (const bv of j.bufferViews) {
  const e = bv.extensions && bv.extensions.EXT_meshopt_compression;
  let dados;
  if (e) {
    const src = new Uint8Array(bin.buffer, bin.byteOffset + (e.byteOffset || 0), e.byteLength);
    dados = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(dados, e.count, e.byteStride, src, e.mode, e.filter || 'NONE');
    delete bv.extensions.EXT_meshopt_compression;
    if (!Object.keys(bv.extensions).length) delete bv.extensions;
  } else if (bv.buffer === 0 && bin) {
    dados = new Uint8Array(bin.buffer, bin.byteOffset + (bv.byteOffset || 0), bv.byteLength);
  }
  if (!dados) continue;
  const pad = (4 - (off % 4)) % 4; if (pad) { partes.push(new Uint8Array(pad)); off += pad; }
  bv.buffer = 0; bv.byteOffset = off; bv.byteLength = dados.length; partes.push(dados); off += dados.length;
}
j.buffers = [{ byteLength: off }];
j.extensionsUsed = (j.extensionsUsed || []).filter((x) => x !== 'EXT_meshopt_compression');
j.extensionsRequired = (j.extensionsRequired || []).filter((x) => x !== 'EXT_meshopt_compression');
let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
let bb = Buffer.concat(partes.map((p) => Buffer.from(p))); bb = Buffer.concat([bb, Buffer.alloc((4 - bb.length % 4) % 4)]);
const h = Buffer.alloc(12); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(12 + 8 + js.length + 8 + bb.length, 8);
const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.writeUInt32LE(0x4e4f534a, 4);
const c2 = Buffer.alloc(8); c2.writeUInt32LE(bb.length, 0); c2.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(sai, Buffer.concat([h, c1, js, c2, bb]));
console.log('ok', sai, off);
