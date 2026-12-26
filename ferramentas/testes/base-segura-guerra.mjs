// Base de clã segura também na guerra Chama x Geada (André 2026-12-09: "dentro da base não pode atacar"). A terra
// inteira de toda cidade (AREAS_SEGURAS_BASE, a mesma área que já segurava os monstros) entram em zonaSeguraGuerra:
// ninguém ataca nem é atacado ali, nem rouba carrinho/mercante; o ícone do app (guerra 0/1 na foto) segue o servidor.
// Base sem lenha (BASES_FRIAS) não protege, como contra os monstros. Uso: node ferramentas/testes/base-segura-guerra.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { AREAS_SEGURAS_BASE, BASES_FRIAS, naZonaInicial } from '../../shared/dados.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const P = { x: -419, z: 156 }; // fora da área inicial (onde fica a base do André em 09/12)
ok(!naZonaInicial(P.x, P.z) && !s.zonaSeguraGuerra(P.x, P.z), 'sem base: o lugar é zona de guerra');
AREAS_SEGURAS_BASE.push({ k: 'teste', x: P.x, z: P.z, r: 10 });
ok(s.zonaSeguraGuerra(P.x, P.z), 'dentro da base: zona segura na guerra');
ok(s.zonaSeguraGuerra(P.x + 7, P.z - 7), 'perto da borda da cidade: segura');
ok(!s.zonaSeguraGuerra(P.x + 12, P.z), 'fora da base (2 m da borda): guerra');
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }); a.criando = false; a.ciente = true; a.prog.nivel = 60; Object.assign(a, { x: P.x, z: P.z });
ok(!s.podeGuerra(a), 'herói Nv 60 dentro da base: fora da guerra (ícone pacífico)');
BASES_FRIAS.add('teste');
ok(!s.zonaSeguraGuerra(P.x, P.z) && s.podeGuerra(a), 'base sem lenha: não protege');
BASES_FRIAS.delete('teste'); AREAS_SEGURAS_BASE.length = 0;
// Carrinho e pack do dono dentro da cidade (André 2026-12-24: um bot quebrou o carrinho dele dentro da vila e levou o
// pack): a cidade inteira protege, o bot não bate e não entra atrás. O pack largado fora do palete qualquer um pega, até lá dentro (André 2026-12-26)
AREAS_SEGURAS_BASE.push({ k: 'teste', x: P.x, z: P.z, r: 45 });
const ini = s.adicionarJogador('I', 'Inimigo', undefined, { conta: 2 }); ini.criando = false; ini.ciente = true; ini.prog.raca = 'geada'; ini.prog.nivel = 60;
const carro = { x: P.x + 40, z: P.z, ry: 0 }, vida = () => a.prog.carrinho.vida;
a.prog.carrinho = { ...(a.prog.carrinho || {}), lv: 1, chao: { ...carro }, packs: [], vida: 100, quebrado: false };
Object.assign(ini, { x: carro.x + 2, z: carro.z, guerra: true, ia: {} });
ok(!s.rouboAmiga(ini, 0.1), 'bot não vai atrás do carrinho parado dentro da cidade');
s.danoVeiculo(a, 'carrinho', 9999, ini);
ok(vida() === 100 && !a.prog.carrinho.quebrado, 'golpe no carrinho dentro da cidade não tira vida');
ok(!s.veiculoAtacavel(ini, a, 'c'), 'jogador da outra raça não mira o carrinho dentro da cidade');
const g = { alvo: null, emb: { dono: a.id, conta: a.conta, k: 'carrinho', ate: s.tempo + 60, x: carro.x, z: carro.z, golpeT: 0, saque: 0 } };
ok(!s.passoEmboscadaAmiga(ini, g, 0.1) && !g.emb, 'emboscada desiste quando o carrinho está dentro da cidade');
s.packsChao.push({ k: 'x', ra: 'chama', g: 'teste', x: ini.x, z: ini.z, fim: s.tempo + 60 });
s.packsChao.push({ k: 'x', ra: 'chama', g: 'pal', x: ini.x, z: ini.z, fica: 1, bk: 'jc1' });
ok(!(() => { const l = s.packsChao; s.packsChao = l.filter((o) => o.fica); const r = s.rouboAmiga(ini, 0.1); s.packsChao = l; return r; })() && !ini.prog.pack, 'bot de fora não tira o pack do palete');
{ const p0 = s.pararAmiga, r0 = s.pegarRoubadoAmiga; s.pararAmiga = () => {}; s.pegarRoubadoAmiga = (j, o) => { j.prog.pack = o; }; ini.guerra = false; ini.ia.rouboPack = s.tempo + 20;
  ok(s.rouboAmiga(ini, 0.1) && ini.prog.pack?.g === 'teste' && s.packsChao.length === 1, 'bot pega o pack largado no chão da cidade'); ini.prog.pack = null; s.packsChao.length = 0; s.pararAmiga = p0; s.pegarRoubadoAmiga = r0;
  ini.guerra = false; ok(!s.rouboAmiga(ini, 0.1), 'e sem pack à vista, dentro da cidade ele não faz nada'); ini.guerra = true; }
a.prog.carrinho.chao.x = P.x + 47; s.danoVeiculo(a, 'carrinho', 10, ini);
ok(vida() === 90, 'fora da cidade o carrinho apanha como antes');
AREAS_SEGURAS_BASE.length = 0;
