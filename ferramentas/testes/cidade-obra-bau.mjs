// O Baú do Clã alimenta as obras da cidade sozinho (André 2026-12-19: "fiz barra de ferro pra caramba, atualizou lá no baú,
// porém no totem continua lá 74"): a cada passo da cidade, o que falta na obra e está no Baú do Clã do líder entra nela.
// Uso: node ferramentas/testes/cidade-obra-bau.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const itens = [{ k: 'barra_ferro', n: 50 }, { k: 'barra_ferro', n: 50 }, { k: 'barra_ferro', n: 60 }, { k: 'tecido', n: 40 }, null];
s.bauDoCla = ({ conta }) => (conta === 'andre' ? { itens } : null);
let avisou = 0; s.avisarBases = () => { avisou++; }; s.salvarBases = () => {};
const B = { k: 'jandre', dono: 'andre', x: 0, z: 0, nv: 5, cidade: { pr: [{ t: 'totem', lx: 20, lz: 0, r: 0, obra: 72, f: { metal: 74, tecido: 74 } }], arm: {} } };
const p = B.cidade.pr[0];
ok(s.obraDoBau(B) === 114, 'puxou 74 barras e 40 tecidos do Baú do Clã');
ok(!p.f.metal && p.f.tecido === 34, `a obra conta o que falta: ${JSON.stringify(p.f)}`);
ok(itens.filter(Boolean).reduce((a, o) => a + (o.k === 'barra_ferro' ? o.n : 0), 0) === 86 && !itens.some((o) => o?.k === 'tecido'), 'saiu do baú');
ok(avisou === 1, 'o app recebe a placa nova');
ok(s.obraDoBau(B) === 0 && avisou === 1, 'nada novo no baú: não mexe');
itens.push({ k: 'tecido', n: 50 });
ok(s.obraDoBau(B) === 34 && !p.f, 'tecido chegou: obra completa');
const Bot = { k: 'ngeada', dono: '', cidade: { pr: [{ t: 'casa', lx: 0, lz: 0, obra: 2, f: { madeira: 5 } }] } };
ok(s.obraDoBau(Bot) === 0, 'clã bot: o cérebro dele cuida');
