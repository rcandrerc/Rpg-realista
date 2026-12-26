// Ordem fixa dentro do .glb (André 2026-12-24: a atualização mandou baixar o jogo inteiro de novo, quase 500 MB).
// O GLTFExporter grava cada imagem no arquivo quando o Chromium termina de comprimir, e essa ordem muda a cada exportação.
// Os modelos saíam com o MESMO conteúdo em outra ordem, o apk.yml comparava byte a byte, achava que 10 a 12 corpos tinham
// mudado e a atualização levava 70 a 90 MB repetidos; em poucas o celular passava do limite e baixava o completo.
//  - arrumar(buf): devolve o .glb com os pedaços na ordem em que o próprio JSON usa cada um (sempre a mesma);
//  - mesmo(a, b): os dois arquivos têm o mesmo conteúdo? (.glb: sem contar a ordem; outro arquivo: byte a byte).
// Uso: node ferramentas/apk/glb-ordem.mjs mesmo A B          → sai com 0 se são iguais, 1 se não
//      node ferramentas/apk/glb-ordem.mjs mudaram NOVOS VELHOS → lista os nomes de NOVOS que mudaram (ou faltam) em VELHOS
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const JSON_ = 0x4e4f534a, BIN = 0x004e4942;

export function arrumar(buf) {
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) return buf;
  let gltf = null, bin = null;
  for (let o = 12; o + 8 <= buf.length;) {
    const n = buf.readUInt32LE(o), tipo = buf.readUInt32LE(o + 4), corpo = buf.subarray(o + 8, o + 8 + n);
    if (tipo === JSON_) gltf = JSON.parse(corpo.toString('utf8')); else if (tipo === BIN) bin = corpo;
    o += 8 + n;
  }
  const views = gltf?.bufferViews;
  if (!bin || !views || gltf.buffers.length !== 1) return buf;
  imagensEmOrdem(gltf);
  // número novo de cada pedaço = a ordem em que aparece no JSON
  const novo = new Map();
  (function andar(v) {
    if (Array.isArray(v)) { v.forEach(andar); return; }
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (k === 'bufferView' && typeof x === 'number') { if (!novo.has(x)) novo.set(x, novo.size); v[k] = novo.get(x); } else andar(x);
    }
  })({ ...gltf, bufferViews: null });
  views.forEach((_, i) => { if (!novo.has(i)) novo.set(i, novo.size); });
  const lista = [], partes = [];
  for (const [velho, n] of novo) lista[n] = views[velho];
  let pos = 0;
  gltf.bufferViews = lista.map((v) => {
    const ini = v.byteOffset || 0, enche = (4 - (v.byteLength % 4)) % 4;
    partes.push(bin.subarray(ini, ini + v.byteLength), Buffer.alloc(enche));
    const r = { ...v, byteOffset: pos };
    pos += v.byteLength + enche;
    return r;
  });
  gltf.buffers[0].byteLength = pos;
  let txt = Buffer.from(JSON.stringify(gltf), 'utf8');
  txt = Buffer.concat([txt, Buffer.alloc((4 - (txt.length % 4)) % 4, 0x20)]);
  const cab = Buffer.alloc(20), cabBin = Buffer.alloc(8);
  cab.writeUInt32LE(0x46546c67, 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + txt.length + pos, 8);
  cab.writeUInt32LE(txt.length, 12); cab.writeUInt32LE(JSON_, 16);
  cabBin.writeUInt32LE(pos, 0); cabBin.writeUInt32LE(BIN, 4);
  return Buffer.concat([cab, txt, cabBin, ...partes]);
}

// texturas e imagens na ordem em que os materiais usam (25/12): o número de cada uma também dependia de qual o Chromium
// terminava primeiro. Na Oracle saía outro, com a mesma imagem no mesmo lugar, e todos os corpos contavam como mudados.
// As que nenhum material usa ficam no fim, na ordem de antes
function imagensEmOrdem(gltf) {
  if (!gltf.textures?.length || !gltf.images?.length) return;
  const usos = []; // cada { index } de textura dentro dos materiais
  (function andar(v) {
    if (Array.isArray(v)) { v.forEach(andar); return; }
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) { if (/Texture$/.test(k) && typeof x?.index === 'number') usos.push(x); andar(x); }
  })(gltf.materials || []);
  const ordem = (total, usadas) => { const l = [...new Set(usadas)]; for (let i = 0; i < total; i++) if (!l.includes(i)) l.push(i); return l; };
  const tex = ordem(gltf.textures.length, usos.map((u) => u.index));
  for (const u of usos) u.index = tex.indexOf(u.index);
  gltf.textures = tex.map((i) => gltf.textures[i]);
  const img = ordem(gltf.images.length, gltf.textures.filter((x) => typeof x.source === 'number').map((x) => x.source));
  for (const x of gltf.textures) if (typeof x.source === 'number') x.source = img.indexOf(x.source);
  gltf.images = img.map((i) => gltf.images[i]);
}

export function mesmo(a, b) {
  if (!fs.existsSync(a) || !fs.existsSync(b)) return false;
  const x = fs.readFileSync(a), y = fs.readFileSync(b);
  if (x.equals(y)) return true;
  return a.endsWith('.glb') && b.endsWith('.glb') && arrumar(x).equals(arrumar(y));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , cmd, a, b] = process.argv;
  if (cmd === 'mesmo') process.exit(mesmo(a, b) ? 0 : 1);
  else if (cmd === 'mudaram') {
    for (const n of fs.readdirSync(a).sort()) if (n !== 'mudaram.txt' && !mesmo(path.join(a, n), path.join(b, n))) console.log(n);
  } else { console.error('uso: glb-ordem.mjs mesmo A B | mudaram NOVOS VELHOS'); process.exit(2); }
}
