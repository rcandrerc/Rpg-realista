// Mercante e cais (André 2026-11-28): um mercador de pack em terra na beira de cada cais; porão só de perto do casco;
// entrega só em terra; recruta no convés desce no cais e vai andando (antes ficava parado debaixo do navio); o casco
// não nasce em cima do cais. Uso: node ferramentas/testes/mercante-cais.mjs
import { Simulacao, MAPA_CLAREIRA, VEICULOS, PACK_REGRAS } from '../../shared/index.js';
import { distCasco, fundoAgua } from '../../shared/transporte.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const N = VEICULOS.navio;

// 1. um mercador em cada cais, em terra, perto da raiz
for (const c of MAPA_CLAREIRA.cais.filter((k) => !k.de)) { // as partes do píer em pente (16/12) não têm mercador
  const rx = c.x - Math.sin(c.ry) * c.d / 2, rz = c.z - Math.cos(c.ry) * c.d / 2;
  const m = MAPA_CLAREIRA.npcs.filter((n) => n.funcao === 'pack' && Math.hypot(n.x - rx, n.z - rz) < 9);
  ok(m.length === 1 && fundoAgua(m[0].x, m[0].z) === 0, `${c.nome}: ${m.map((n) => n.nome).join(', ') || 'nenhum'} em terra na beira`);
}
// 2. distância até o casco
const meio = { x: 0, z: 0, ry: 0 };
ok(distCasco(meio, 0, 0) === 0 && distCasco(meio, 1, 3) === 0, 'no convés: 0');
ok(Math.abs(distCasco(meio, 3.9, 0) - 2) < 0.1, `do lado, 2 m do costado (${distCasco(meio, 3.9, 0).toFixed(2)})`);
ok(distCasco(meio, 0, 18) > 11, 'a 18 m do meio, na frente da proa: longe do casco');

const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
for (const x of s.amigosIa) x.amigaEntrar?.('andre', true); s.passo(0.05);
const ev = [], orig = s.evento.bind(s); s.evento = (e) => { ev.push(e); orig(e); };
const avisos = () => ev.filter((e) => e.t === 'aviso').map((e) => e.texto);
const C = MAPA_CLAREIRA.cais.find((c) => c.id === 'cais_porto_vael'), dx = Math.sin(C.ry), dz = Math.cos(C.ry);
const marta = MAPA_CLAREIRA.npcs.find((n) => n.id === 'm_conserva');
// navio encostado do lado do cais, perto da ponta
const nx = C.x + dx * 5 + dz * 3.4, nz = C.z + dz * 5 - dx * 3.4;
const lenha = () => ({ k: 'lenha', ox: 20, oz: 10, mo: 'm_lenha', ra: 'chama' });
j.prog.navio = { porao: [lenha(), lenha()], chao: { x: nx, z: nz, ry: C.ry }, vida: N.vida, quebrado: false };
// 3. porão: longe do casco não; do lado sim
Object.assign(j, { x: nx - dz * 12, z: nz + dx * 12, y: 0.8, criando: false, morto: false });
ok(distCasco(j.prog.navio.chao, j.x, j.z) > 8 && Math.hypot(j.x - nx, j.z - nz) < N.perto, 'a 12 m do meio (antes valia, perto 18 m)');
s.pack('andre', { acao: 'tirar_porao', i: 0 });
ok(!j.prog.pack && /Chegue perto do navio/.test(avisos().at(-1)), 'longe do casco: não tira do porão');
Object.assign(j, { x: C.x + dx * 5 + dz * 0.8, z: C.z + dz * 5 - dx * 0.8, y: 0.6 }); // no cais, do lado do navio
ok(distCasco(j.prog.navio.chao, j.x, j.z) <= N.casco, `no cais do lado do navio (${distCasco(j.prog.navio.chao, j.x, j.z).toFixed(1)} m do casco)`);
s.pack('andre', { acao: 'tirar_porao', i: 0 });
// André 2026-11-30 ("carregar e descarregar o mercante só por cima"): do lado do casco não vale mais; só a bordo
ok(!j.prog.pack && /Suba no navio/.test(avisos().at(-1)), 'do lado do casco, no cais: não tira (só a bordo, 30/11)');
Object.assign(j, { x: nx, z: nz, y: 0.9 - 0.05 });
s.pack('andre', { acao: 'tirar_porao', i: 0 });
ok(j.prog.pack?.k === 'lenha', 'no convés: tira do porão');
s.pack('andre', { acao: 'por_porao' }); ok(!j.prog.pack && j.prog.navio.porao.length === 2, 'e põe de volta');
// 4. entrega: do convés não vale
j.prog.pack = lenha();
Object.assign(j, { x: nx, z: nz, y: 0.9 + 0.05 });
ok(!!s.aBordo(j.x, j.z, j.y), 'André no convés');
const mx = marta.x, mz = marta.z; marta.x = nx + 1; marta.z = nz; // mercador de mentira encostado no navio
s.pack('andre', { acao: 'entregar', npc: 'm_conserva', de: 'costas' });
ok(j.prog.pack && /Desça do navio/.test(avisos().at(-1)), 'do convés não entrega');
marta.x = mx; marta.z = mz; j.prog.pack = null;
// 5. recruta no convés: Mercante -> Mercador desce no cais e anda até a Dona Marta
const dario = s.amigosIa.find((x) => x.AMIGA.id === 'dario'), d = dario.amiga; d.amigosDe = { [j.conta]: 1 };
s.ganharRep(j, 'chama', 2000); // líder de outro clã no time: reputação com o clã dele (André 2026-12-04, shared/reputacao.js)
Object.assign(d, { x: C.x, z: C.z }); dario.entrarTimeAmiga(d, j);
for (let i = 0; i < 100; i++) s.passo(0.05);
ok(!!d.bordo, 'Dario subiu no navio (passeia no convés)');
j.prog.cla = { n: 'Brasa', c: Date.now(), cofre: 0, sem: Date.now() + 1e9, m: [], log: [], nv: 1 };
// 30/11: o recruta só alcança o porão a bordo; com o navio atracado no lugar do cais ele sobe e desce pela prancha
const A = s.atracas().find((a) => a.cais === C.id); j.prog.navio.chao = { x: A.x, z: A.z, ry: A.ry };
s.tempo += 3; s.ordemPackTime('andre', { de: 'mercante', pra: 'mercador', para: d.id });
let ondeEntregou = null, embaixo = 0, nev = ev.length;
for (let i = 0; i < 20 * 120 && j.prog.navio.porao.length + (d.prog.pack ? 1 : 0) > 0; i++) {
  s.passo(0.05);
  if (d.y < 0 && !d.bordo) embaixo++;
  for (; nev < ev.length; nev++) if (ev[nev].t === 'aviso' && /entregou um pack/.test(ev[nev].texto)) ondeEntregou ||= { x: d.x, z: d.z, bordo: !!s.aBordo(d.x, d.z, d.y) };
}
for (let i = 0; i < 20 * 60 && j.prog.cla.cofre === 0; i++) s.passo(0.05);
ok(j.prog.navio.porao.length === 0 && j.prog.cla.cofre > 0, `levou o porão para a Dona Marta (cofre ${j.prog.cla.cofre}) ${d.ia.funcaoSt?.txt || ''}`);
ok(ondeEntregou && !ondeEntregou.bordo && Math.hypot(ondeEntregou.x - marta.x, ondeEntregou.z - marta.z) <= 4, `entregou em terra, do lado dela (${ondeEntregou && Math.hypot(ondeEntregou.x - marta.x, ondeEntregou.z - marta.z).toFixed(1)} m)`);
ok(embaixo < 10, `não ficou debaixo do navio (${embaixo} passos na água)`);
// 6. o navio não nasce em cima do cais
ok(s.cascoNoCais(C.x, C.z, C.ry) && !s.cascoNoCais(C.x + dz * 12, C.z - dx * 12, C.ry), 'casco no cais: detecta');
