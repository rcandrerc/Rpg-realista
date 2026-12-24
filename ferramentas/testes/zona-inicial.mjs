// Zona segura da área inicial (André 2026-12-02: "toda essa área dentro do retângulo vai ser safe... no rio já é zona
// de combate, no rio do lado esquerdo e no rio do lado direito. E o mar também já começa o combate"). Entre o Rio Claro e
// o Rio dos Juncos, da cordilheira até a costa: ninguém (jogador ou bot) ataca a outra raça; o rio e o mar são combate;
// a borda do app (dados/zona_inicial.json) é a mesma conta do servidor; aviso ao entrar e ao sair.
// Uso: node ferramentas/testes/zona-inicial.mjs
import { readFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { ZONA_INICIAL, naZonaInicial, RIOS_MUNDO, GUERRA } from '../../shared/dados.js';
import { montarZonaInicial } from '../zona-inicial/exportar.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

ok(ZONA_INICIAL.ligada, 'zona segura da área inicial ligada');
// mapa novo do André (2026-12-23): a zona segura é o polígono do Nv 1-30 (as duas vilas na ponta do oeste e o meio até o
// rio); o Rio Claro corre por dentro dela. Fora: a Costa de Vael (PvP Nv 30-50), o mar e as outras terras
for (const [nome, x, z] of [['Vila da Clareira', -6, 1], ['Juncal (casa da Geada)', 73, 559], ['Pouso da Serra', 520, 300], ['campos da Geada', 195, 512], ['Estrada da Costa', 640, 190]])
  ok(naZonaInicial(x, z), `${nome} fica dentro da zona segura`);
ok(!naZonaInicial(1100, -100) && !naZonaInicial(1290, 40), 'a Costa de Vael (PvP) é combate');
ok(!naZonaInicial(1290, 240) && !naZonaInicial(1520, 252), 'o mar e a Ilha do Meio são combate');

// a borda que o app desenha é a do servidor
const Z = JSON.parse(readFileSync(new URL('../../godot-prototipo/dados/zona_inicial.json', import.meta.url), 'utf8'));
ok(JSON.stringify(Z) === JSON.stringify(montarZonaInicial()), 'dados/zona_inicial.json em dia (rode node ferramentas/zona-inicial/exportar.mjs)');
ok(Z.borda.length >= 8, `borda com ${Z.borda.length} pontos (mapa novo: o polígono da zona segura)`);
ok(/zona_inicial\.gd/.test(readFileSync(new URL('../../godot-prototipo/minimapa.gd', import.meta.url), 'utf8')) && /ZonaInicial\.desenhar/.test(readFileSync(new URL('../../godot-prototipo/mapa3d.gd', import.meta.url), 'utf8')), 'mapa 2D, minimapa e mapa 3D desenham a borda');

// guerra: dois da outra raça acima da Trégua não brigam dentro; fora (do outro lado do rio) brigam
const s = new Simulacao(MAPA_CLAREIRA);
const evs = []; { const ev = s.evento.bind(s); s.evento = (e) => { evs.push(e); return ev(e); }; }
const a = s.adicionarJogador('a', 'Ana', 'ruiva', {}); a.conta = 'ca';
const b = s.adicionarJogador('b', 'Bia', 'ruiva', {}); b.conta = 'cb'; b.prog.raca = 'geada';
for (const j of [a, b]) { j.prog.nivel = 45; s.aplicarStatus(j); j.vida = j.vidaMax; }
const por = (j, x, z) => Object.assign(j, { x, z, y: s.terreno.altura(x, z), vy: 0, chao: true });
const passos = (seg) => { for (let i = 0; i < seg * 20; i++) s.passo(0.05); };
por(a, 200, 60); por(b, 205, 60); passos(1);
ok(s.zonaSeguraGuerra(200, 60) && !a.guerra && !b.guerra && !s.emGuerra(a, b, true), 'dentro da área inicial: Chama e Geada Nv 45 não podem se atacar');
ok(!s.inimigosDe?.(a)?.includes?.(b), 'a outra raça não entra na lista de alvos dentro da zona');
por(a, 1100, -100); por(b, 1105, -100); passos(1);
ok(a.guerra && b.guerra && s.emGuerra(a, b, true), 'na Costa de Vael: guerra como antes');
evs.length = 0; por(a, 200, 60); passos(1);
ok(evs.some((e) => e.t === 'aviso' && e.para === a.id && /Área inicial: zona segura/.test(e.texto)), 'aviso ao entrar na área inicial');
ok(!evs.some((e) => e.t === 'aviso' && e.para === a.id && e.texto === 'Zona segura'), 'sem o "Zona segura" repetido junto');
evs.length = 0; por(a, 1100, -100); passos(1);
ok(evs.some((e) => e.t === 'aviso' && e.para === a.id && /Saiu da área inicial/.test(e.texto)), 'aviso ao sair da área inicial');
// o bot de guerra (mesmo cérebro de todos) não ataca dentro: o Rufo Nv 45 ao lado de um Chama Nv 45 na Clareira
for (const x of s.amigosIa) x.amigaEntrar('a');
const rufo = s.amigoIaDe('rufo')?.amiga;
ok(!!rufo, 'Rufo (Geada) no mundo');
if (rufo) {
  rufo.prog.nivel = 45; s.aplicarStatus(rufo); rufo.vida = rufo.vidaMax;
  por(a, -6, 30); por(rufo, -6, 40); const v0 = a.vida; passos(8);
  ok(!rufo.guerra && a.vida === v0 && !rufo.ia?.guerra?.alvo, 'bot da Geada na Clareira não ataca ninguém da Chama');
}
ok(GUERRA.tregua === 30, 'Trégua até o Nv 30 continua valendo fora da zona');
