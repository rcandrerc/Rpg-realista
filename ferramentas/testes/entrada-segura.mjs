// Entrada protegida (André 2026-12-05: "o servidor reiniciou... enquanto a tela estava carregando eu escutei os mobs me
// matando, e quando a tela realmente carregou eu estava lá morto"): da entrada na sala até o app dizer 'entrei' o herói
// fica fora da luta (monstro não escolhe, golpe e veneno não tiram vida, guerra não pega). Acaba no aviso, ao andar, ao
// sair do lugar e no tempo máximo. Uso: node ferramentas/testes/entrada-segura.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { ENTRADA_SEGURA } from '../../shared/dados.js';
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

// tempo máximo
s.protegerEntrada('A');
s.tempo += ENTRADA_SEGURA.max + 1;
ok(!s.entrando(a), `passou de ${ENTRADA_SEGURA.max} s: acabou sozinho`);

// bot nunca ganha
const b = s.adicionarJogador('B', 'Bot', undefined, { conta: 2 }); b.bot = true;
s.protegerEntrada('B');
ok(!s.entrando(b), 'bot não tem entrada protegida');
