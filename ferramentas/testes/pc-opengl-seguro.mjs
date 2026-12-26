// PC sem Vulkan (André 2026-12-26): em OpenGL com o desenho em paralelo o motor aborta (0xc000001d) ao editar o
// personagem ou trocar de arma. Prende: o pacote do PC abre sem o paralelo, o jogo nunca liga o paralelo no OpenGL e
// reabre no modo seguro. E o cajado: trocar de arma com as armas guardadas deixava ele solto no pé do herói.
import { readFileSync, mkdtempSync, mkdirSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let falhas = 0;
const ok = (c, t) => { console.log(`${c ? 'ok' : 'FALHOU'}: ${t}`); if (!c) falhas++; };
const ler = (a) => readFileSync(new URL(`../../${a}`, import.meta.url), 'utf8');

// o preparar.sh de verdade, numa cópia
const d = mkdtempSync(join(tmpdir(), 'pc-'));
mkdirSync(join(d, 'godot-prototipo')); mkdirSync(join(d, 'ferramentas/pc'), { recursive: true });
for (const a of ['godot-prototipo/project.godot', 'godot-prototipo/export_presets.cfg', 'ferramentas/pc/preparar.sh', 'ferramentas/pc/controles_pc.gd', 'ferramentas/pc/preset-windows.cfg'])
  copyFileSync(new URL(`../../${a}`, import.meta.url), join(d, a));
execFileSync('bash', [join(d, 'ferramentas/pc/preparar.sh')]);
const pc = readFileSync(join(d, 'godot-prototipo/project.godot'), 'utf8');
ok((pc.match(/^driver\/threads\/thread_model=.*$/gm) || []).join() === 'driver/threads/thread_model=1', 'PC: a primeira abertura é sem o desenho em paralelo');
ok(/^driver\/threads\/thread_model=2$/m.test(ler('godot-prototipo/project.godot')), 'celular: continua em paralelo');
ok(/--rendering-driver opengl3 --render-thread safe/.test(ler('ferramentas/pc/Aethra-OpenGL.bat')), 'Aethra-OpenGL.bat abre no modo seguro');

const main = ler('godot-prototipo/main.gd');
const ini = main.slice(main.indexOf('\nfunc _ready()'));
ok(ini.indexOf('opengl_seguro.gd') > 0 && ini.indexOf('opengl_seguro.gd') < ini.indexOf('Idioma.iniciar()'), 'o main confere o OpenGL antes de montar o jogo');
const graf = ler('godot-prototipo/grafico.gd');
const liga = graf.split('\n').filter((l) => /thread_model", 2 if|var liga: bool =/.test(l));
ok(liga.length === 3 && /not OpenglSeguro\.opengl\(\)/.test(liga[0]) && /not OpenglSeguro\.opengl\(\)/.test(liga[2]), 'o jogo nunca grava o paralelo no OpenGL');

const armar = main.slice(main.indexOf('\nfunc armar('), main.indexOf('\n# Montado: as armas continuam'));
ok((armar.match(/_arma_na_mao\(\)/g) || []).length === 2, 'armar: espada ou cajado na mão deixa de contar como guardado');
process.exit(falhas ? 1 : 0);
