// André 2026-12-07 (3ª vez): "tô tentando mover o baú do clã... clico em desmontar e não faz nada, vazio ou cheio". O app
// mandava { bauCla: 1 } e o servidor (server/index.js, ouvir 'desmontar') só deixava passar p, salão, forja, torre, cerca e
// arco: o resto sumia calado. Regra: o líder move o Baú do Clã CHEIO; o que tem dentro fica no baú (não vai para a mochila)
// e ele põe de novo em qualquer lugar da base, quantas vezes quiser.
// Uso: node ferramentas/testes/mover-bau-cla.mjs
import './_base-antiga.mjs';
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const raiz = new URL('../../', import.meta.url).pathname;

// 1) toda chave que o modo Desmontar do app manda passa pelo servidor (a trava desta regressão)
{
  const gd = fs.readFileSync(raiz + 'godot-prototipo/construcao.gd', 'utf8');
  const chaves = new Set([...gd.matchAll(/"tipo": "desmontar", "dados": \{"(\w+)"/g)].map((x) => x[1]));
  const srv = fs.readFileSync(raiz + 'server/index.js', 'utf8');
  const i = srv.indexOf("this.ouvir('desmontar'"), corpo = srv.slice(i, srv.indexOf('\n    });', i));
  ok(i > 0 && chaves.has('bauCla') && chaves.size >= 6, `app manda: ${[...chaves].join(', ')}`);
  for (const k of chaves) ok(new RegExp(`m\\.${k}\\b`).test(corpo), `servidor deixa passar { ${k} } do Desmontar`);
}

// 2) o caminho inteiro no servidor, com o baú cheio
const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = (e) => e.filter((x) => x.t === 'aviso').map((x) => x.texto).join(' | ');
const contar = (l, k) => (l || []).reduce((t, o) => t + (o?.k === k ? o.n || 1 : 0), 0);
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); a.prog.cla.nv = 4; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' }); ev();
const B = s.baseDe(a), L = s.loteDe(a);
const BC = s.bauDoCla({ conta: a.conta });
BC.itens.fill(null); BC.itens[0] = { k: 'lenha', n: 50 }; BC.itens[1] = { k: 'barra_ferro', n: 7 };
const cheio = () => contar(BC.itens, 'lenha') === 50 && contar(BC.itens, 'barra_ferro') === 7 && contar(a.prog.mochila, 'lenha') === 0;
a.prog.mochila = a.prog.mochila.map(() => null);
// da porta do salão, de longe, pelo martelo
a.x = B.x - 4; a.z = B.z + 9;
s.desmontar('A', { bauCla: 1 }); let e = ev();
ok(contar(a.prog.mochila, 'obra_bau_cla') === 1 && !s.basesDesenho[B.k].bau, 'cheio, sai da porta do salão e vai para a mochila: ' + avisos(e));
ok(cheio(), 'os itens ficam no Baú do Clã (não vão para a mochila)');
ok(!!s.bauNaMesa(a), 'guardado na mochila, o Baú do Clã segue valendo na base');
// põe, tira e põe de novo em lugares diferentes da base
const meio = [(L.def.x0 + L.def.x1) / 2 - B.x, (L.def.z0 + L.def.z1) / 2 - B.z]; // o lote 1 do líder
for (const [dx, dz] of [[-4, 6], meio, [-8, 9]]) {
  const x = B.x + dx, z = B.z + dz; a.x = x; a.z = z + 2;
  s.construir('A', { k: 'bau_cla', x, z, r: 0 }); e = ev();
  const p = L.pecas.find((o) => o.k === 'bau_cla');
  ok(!!p && p.x === x && p.z === z && contar(a.prog.mochila, 'obra_bau_cla') === 0, `pôs em (${dx}, ${dz}) da base: ` + avisos(e));
  ok(cheio() && s.bauBase(B)?.x === x, 'continua cheio e a base acha o baú no lugar novo');
  if (!p) continue;
  s.desmontar('A', { p: p.id }); e = ev();
  ok(!L.pecas.some((o) => o.k === 'bau_cla') && contar(a.prog.mochila, 'obra_bau_cla') === 1 && cheio(), 'cheio, desmonta de novo e nada sai de dentro: ' + avisos(e));
}
