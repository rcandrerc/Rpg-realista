// Entrada protegida (André 2026-12-05: "o servidor reiniciou... enquanto a tela estava carregando eu escutei os mobs me
// matando, e quando a tela realmente carregou eu estava lá morto"): da entrada na sala até o app dizer 'entrei' o herói
// fica fora da luta (monstro não escolhe, golpe e veneno não tiram vida, guerra não pega). Acaba no aviso, ao andar, ao
// sair do lugar e no tempo máximo. Uso: node ferramentas/testes/entrada-segura.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { ENTRADA_SEGURA } from '../../shared/dados.js';
import { Visao } from '../../server/visao.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.nivel = 20;
const mob = s.inimigos.find((e) => !e.morto && !e.bm);
ok(!!mob, 'tem monstro no mapa');
Object.assign(a, { x: mob.x + 1.5, z: mob.z, y: mob.y || 0 });

s.protegerEntrada('A');
ok(s.entrando(a), 'entrou na sala: protegido');
ok(!s.inimigosDe(mob).includes(a), 'monstro não enxerga quem está carregando');
const v0 = a.vida;
s.ferir(a, 50, mob);
s.feridaDot(a, { n: 10, k: 'veneno' });
ok(a.vida === v0, 'golpe e veneno não tiram vida enquanto carrega');
ok(!s.podeGuerra(a), 'a guerra não pega quem está carregando');

s.soltarEntrada('A'); // 'entrei' do app
ok(!s.entrando(a) && s.inimigosDe(mob).includes(a), "app disse 'entrei': volta ao jogo normal");
s.ferir(a, 50, mob);
ok(a.vida < v0, 'depois disso apanha normal');

// andar tira a proteção (joystick ou "Ir para")
s.protegerEntrada('A');
s.entrada('A', { mx: 0, mz: 0 });
ok(s.entrando(a), 'joystick parado mantém');
s.entrada('A', { mx: 0.6, mz: 0 });
ok(!s.entrando(a), 'mexeu o joystick: acabou');
s.protegerEntrada('A');
s.posicaoCliente('A', { x: a.x + ENTRADA_SEGURA.longe + 0.5, y: a.y, z: a.z, ry: 0, e: 1 });
ok(!s.entrando(a), 'saiu do lugar de entrada: acabou');

// posição que o servidor não aceita (o lugar velho do app, longe) não tira a proteção (André 2026-12-24)
s.protegerEntrada('A');
s.posicaoCliente('A', { x: a.x + 300, y: a.y, z: a.z, ry: 0, e: 1 });
ok(s.entrando(a), 'posição recusada (lugar velho do app) mantém a proteção');

// não está no mundo para os outros enquanto carrega (André 2026-12-24: "o personagem não aparece no mundo")
{
  const o = s.adicionarJogador('O', 'Olga', undefined, { conta: 9 });
  o.criando = false; Object.assign(o, { x: a.x + 2, y: a.y, z: a.z });
  const V = new Visao(), ver = (id) => { V.passos = 0; const c = V.preparar(s.foto(), []); return JSON.parse(V.paraJogador(c, id)).foto; };
  const tem = (f, id) => f.jogadores.some((q) => q.id === id), noMapa = (f, id) => (f.mapa || []).some((q) => q[0] === id);
  let f = ver('O');
  ok(!tem(f, 'A') && Array.isArray(f.mapa) && !noMapa(f, 'A'), 'carregando: o vizinho não vê o corpo nem o ponto no mapa');
  ok(tem(ver('A'), 'A') && tem(ver('A'), 'O'), 'carregando: o app dele recebe o próprio herói e o mundo');
  // só o corpo da Ana conta aqui: os monstros nascem em lugar sorteado e às vezes um caía em cima do ponto e empurrava (24/12)
  const mobs = s.inimigos; s.inimigos = mobs.filter((e) => Math.hypot(e.x - a.x, e.z - a.z) > 6); s._posInim = null;
  const ox = (o.x = a.x + 0.2); s.colidirCorpos(o);
  s.inimigos = mobs; s._posInim = null;
  ok(o.x === ox, 'carregando: ninguém esbarra nele');
  o.x = a.x + 2; s.soltarEntrada('A'); f = ver('O');
  ok(tem(f, 'A') && noMapa(f, 'A'), "app disse 'entrei': aparece para o vizinho e no mapa");
  s.removerJogador('O');
}

// a tela preta da dungeon (André 2026-12-26): o dedo no joystick não solta; soltam o app e o tempo; em combate não protege
s.soltarEntrada('A'); a.lutouT = -1e9; s.protegerTela(a);
s.entrada('A', { mx: 1, mz: 0, correr: true }); ok(s.entrando(a), 'tela da dungeon: o dedo no joystick não solta');
s.soltarEntrada('A'); ok(!s.entrando(a), 'tela da dungeon: o aviso do app solta');
s.protegerTela(a); s.tempo += ENTRADA_SEGURA.tela + 0.1; ok(!s.entrando(a), 'tela da dungeon: app antigo, sem aviso, solta pelo tempo');
s.entrada('A', { mx: 0, mz: 0 }); a.lutouT = s.tempo; s.protegerTela(a); ok(!s.entrando(a), 'em combate: a tela da dungeon não protege');
a.lutouT = -1e9; s.protegerEntrada('A'); { const ate = a.entrandoAte; s.protegerTela(a); ok(a.entrandoAte === ate, 'ainda na capa: não encurta a proteção'); }

// tempo máximo
s.protegerEntrada('A');
s.tempo += ENTRADA_SEGURA.max + 1;
ok(!s.entrando(a), `passou de ${ENTRADA_SEGURA.max} s: acabou sozinho`);

// bot nunca ganha
const b = s.adicionarJogador('B', 'Bot', undefined, { conta: 2 }); b.bot = true;
s.protegerEntrada('B');
ok(!s.entrando(b), 'bot não tem entrada protegida');
