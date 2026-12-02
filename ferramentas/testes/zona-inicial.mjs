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
for (const [nome, x, z] of [['Vila da Clareira', -6, 1], ['Juncal (casa da Geada)', 546, 43], ['Porto de Vael', 104, 300], ['Vila do Rio Claro', -234, 85], ['Pouso da Serra', 4, -271], ['campos da Geada', 400, 40]])
  ok(naZonaInicial(x, z), `${nome} fica dentro da zona segura`);
// o rio é combate: no meio do leito e logo do lado de fora
for (const R of RIOS_MUNDO.filter((r) => ZONA_INICIAL.rios.includes(r.id))) {
  const meio = R.curva[Math.floor(R.curva.length / 2)];
  ok(!naZonaInicial(meio[0], meio[1]), `${R.nome}: no rio é combate`);
}
ok(!naZonaInicial(-400, 0) && !naZonaInicial(-450, -200), 'do outro lado do Rio Claro (oeste) é combate');
ok(!naZonaInicial(720, 0) && !naZonaInicial(800, -200), 'do outro lado do Rio dos Juncos (leste) é combate');
ok(!naZonaInicial(104, 480) && !naZonaInicial(241, 624), 'o mar e a Ilha do Meio são combate');

// a borda que o app desenha é a do servidor
const Z = JSON.parse(readFileSync(new URL('../../godot-prototipo/dados/zona_inicial.json', import.meta.url), 'utf8'));
ok(JSON.stringify(Z) === JSON.stringify(montarZonaInicial()), 'dados/zona_inicial.json em dia (rode node ferramentas/zona-inicial/exportar.mjs)');
ok(Z.borda.length > 100, `borda com ${Z.borda.length} pontos`);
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
por(a, -420, 0); por(b, -425, 0); passos(1);
ok(a.guerra && b.guerra && s.emGuerra(a, b, true), 'do outro lado do Rio Claro: guerra como antes');
evs.length = 0; por(a, 200, 60); passos(1);
ok(evs.some((e) => e.t === 'aviso' && e.para === a.id && /Área inicial: zona segura/.test(e.texto)), 'aviso ao entrar na área inicial');
ok(!evs.some((e) => e.t === 'aviso' && e.para === a.id && e.texto === 'Zona segura'), 'sem o "Zona segura" repetido junto');
evs.length = 0; por(a, -420, 0); passos(1);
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
