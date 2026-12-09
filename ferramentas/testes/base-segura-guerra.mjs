// Base de clã segura também na guerra Chama x Geada (André 2026-12-09: "dentro da base não pode atacar"). O centro e os
// lotes abertos de toda base (AREAS_SEGURAS_BASE, a mesma área que já segurava os monstros) entram em zonaSeguraGuerra:
// ninguém ataca nem é atacado ali, nem rouba carrinho/mercante; o ícone do app (guerra 0/1 na foto) segue o servidor.
// Base sem lenha (BASES_FRIAS) não protege, como contra os monstros. Uso: node ferramentas/testes/base-segura-guerra.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { AREAS_SEGURAS_BASE, BASES_FRIAS, naZonaInicial } from '../../shared/dados.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const P = { x: -419, z: 156 }; // fora da área inicial (onde fica a base do André em 09/12)
ok(!naZonaInicial(P.x, P.z) && !s.zonaSeguraGuerra(P.x, P.z), 'sem base: o lugar é zona de guerra');
AREAS_SEGURAS_BASE.push({ k: 'teste', x0: P.x - 10, z0: P.z - 10, x1: P.x + 10, z1: P.z + 10 });
ok(s.zonaSeguraGuerra(P.x, P.z), 'dentro da base: zona segura na guerra');
ok(s.zonaSeguraGuerra(P.x + 9, P.z - 9), 'no canto da base: segura');
ok(!s.zonaSeguraGuerra(P.x + 12, P.z), 'fora da base (2 m da borda): guerra');
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }); a.criando = false; a.ciente = true; a.prog.nivel = 60; Object.assign(a, { x: P.x, z: P.z });
ok(!s.podeGuerra(a), 'herói Nv 60 dentro da base: fora da guerra (ícone pacífico)');
BASES_FRIAS.add('teste');
ok(!s.zonaSeguraGuerra(P.x, P.z) && s.podeGuerra(a), 'base sem lenha: não protege');
BASES_FRIAS.delete('teste'); AREAS_SEGURAS_BASE.length = 0;
