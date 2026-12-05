// PowerVR (Moto G54, ronda de 2026-12-05): o Godot 4.7 no renderizador mobile já usa 15 dos 16 lugares de varying que a
// PowerVR BXM tem (os varyings do próprio motor ficam fixos nos lugares 0 a 14). Sobra UM para o shader: um shader spatial
// com 2 ou mais varyings não compila lá ("Too many varyings" no registro do G54) e a malha some (sem erro nas outras
// placas). Este teste barra:
// 1. shader spatial (.gdshader, .gdshaderinc e código de shader dentro dos .gd) que declara mais de 1 lugar de varying;
//    mat3 ocupa 3, mat4 4, vetor[N] N. Conta TODO varying declarado, também o que só passa do fragment() para o
//    light(): a arma.gdshader tinha 1 do vertex() e 2 do fragment() para o light() e não compilou no G54 ("17 used,
//    maximum supported is 16").
// 2. StandardMaterial3D com triplanar (o Godot declara 2 varyings para ele) que não passa por Triplanar.de()
//    (godot-prototipo/triplanar.gd, que na PowerVR troca pelo shader de 1 varying) e qualquer uv2_triplanar (o
//    triplanar.gd não tem a versão do uv2).
// Como passar mais coisa do vertex() para o fragment() com 1 varying só: use COLOR (se o material não usa a cor do
// vértice), UV2 (se a malha não tem uv2) ou BACKLIGHT (se não usa luz de trás), como os shaders já fazem.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const pasta = join(raiz, 'godot-prototipo');
const MAX = 1;

const arquivos = [];
(function andar(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue; // .godot (importados), .git
    const p = join(d, e.name);
    if (e.isDirectory()) andar(p);
    else if (/\.(gdshader|gdshaderinc|gd|tres|tscn)$/.test(e.name)) arquivos.push(p);
  }
})(pasta);

const semComentario = (c) => c.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
const lugares = (tipo) => (/^mat4/.test(tipo) ? 4 : /^mat3/.test(tipo) ? 3 : /^mat2/.test(tipo) ? 2 : 1);

function contar(code) {
  code = semComentario(code);
  let n = 0;
  const nomes = [];
  for (const m of code.matchAll(/(?<=^|[;\n}{])\s*(?:flat\s+|smooth\s+)?varying\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([^;]+);/g)) {
    for (const parte of m[2].split(',')) {
      const d = /^\s*(\w+)\s*(?:\[\s*(\d+)\s*\])?\s*$/.exec(parte);
      if (!d) continue;
      n += lugares(m[1]) * (d[2] ? Number(d[2]) : 1);
      nomes.push(m[1] + ' ' + d[1] + (d[2] ? '[' + d[2] + ']' : ''));
    }
  }
  return { n, nomes };
}

// Código de shader dentro de um .gd: junta os textos ("""...""" e "...") na ordem do arquivo e corta em cada
// shader_type. Pedaços montados em vários textos (c += """...""") ficam no mesmo shader; os dois lados de um if contam
// juntos (é mais rígido, nunca menos).
function shadersNoGd(txt) {
  const textos = [];
  const triplos = [];
  for (const m of txt.matchAll(/"""([\s\S]*?)"""/g)) {
    textos.push({ i: m.index, s: m[1] });
    triplos.push([m.index, m.index + m[0].length]);
  }
  const dentroTriplo = (i) => triplos.some(([a, b]) => i >= a && i < b);
  for (const m of txt.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) {
    if (dentroTriplo(m.index)) continue;
    textos.push({ i: m.index, s: m[1].replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"') });
  }
  textos.sort((a, b) => a.i - b.i);
  const out = [];
  let atual = null;
  for (const t of textos) {
    const partes = t.s.split(/(?=shader_type\s)/);
    for (const p of partes) {
      if (/^shader_type\s/.test(p)) {
        atual = { i: t.i, code: '' };
        out.push(atual);
      }
      if (atual) atual.code += p + '\n';
    }
  }
  return out;
}

const linha = (txt, i) => txt.slice(0, i).split('\n').length;
let falhou = 0;
let spatial = 0;
const ruim = (t) => {
  console.log('FALHOU ' + t);
  falhou++;
};

for (const f of arquivos) {
  const txt = readFileSync(f, 'utf8');
  const rel = relative(raiz, f);
  const shaders = [];
  if (/\.gdshader(inc)?$/.test(f)) shaders.push({ i: 0, code: txt, inc: /\.gdshaderinc$/.test(f) });
  else if (/\.gd$/.test(f)) shaders.push(...shadersNoGd(txt));
  for (const s of shaders) {
    if (!s.inc && !/shader_type\s+spatial/.test(s.code)) continue;
    spatial++;
    const c = contar(s.code);
    if (c.n > MAX) ruim(`${rel}:${linha(txt, s.i)}: ${c.n} lugares de varying (${c.nomes.join(', ')}); a PowerVR só tem ${MAX}`);
  }
  if (/\.(tres|tscn)$/.test(f)) {
    for (const m of txt.matchAll(/uv[12]_triplanar\s*=\s*true/g)) ruim(`${rel}:${linha(txt, m.index)}: material triplanar em recurso (não passa pelo Triplanar.de); monte no .gd`);
    continue;
  }
  if (!/\.gd$/.test(f) || /triplanar\.gd$/.test(f)) continue;
  for (const m of txt.matchAll(/uv2_triplanar\s*=\s*true/g)) ruim(`${rel}:${linha(txt, m.index)}: uv2_triplanar (2 varyings a mais; o triplanar.gd só tem o uv1)`);
  if (/uv1_triplanar\s*=\s*true/.test(txt) && !/Triplanar\.de\(/.test(txt)) {
    const m = /uv1_triplanar\s*=\s*true/.exec(txt);
    ruim(`${rel}:${linha(txt, m.index)}: StandardMaterial3D com triplanar sem Triplanar.de() (some na PowerVR)`);
  }
}

if (spatial < 30) ruim(`só ${spatial} shaders spatial achados: o teste deixou de ler os arquivos?`);
console.log(`${spatial} shaders spatial conferidos; ${falhou ? falhou + ' problema(s)' : 'todos com no máximo ' + MAX + ' varying'}`);
process.exit(falhou ? 1 : 0);
