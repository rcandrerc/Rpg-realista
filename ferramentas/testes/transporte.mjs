// FASE 1 (André 2026-11-09): packs, carrinho, barquinho e navio mercante, cópia do Quimera (shared/transporte.js).
// Uso: node ferramentas/testes/transporte.mjs
import { Simulacao, MAPA_CLAREIRA, LAGOS } from '../../shared/index.js';
import { PACKS, PACK_REGRAS, VEICULOS, MERCADORES_PACK, ITENS, FERRAMENTAS_FAZENDA } from '../../shared/dados.js';
import { noLago } from '../../shared/relevo.js';
import { progressoValido } from '../../shared/progresso.js';
import { fatorDistancia, precoPack, capacidadeCarrinho, velCarrinho, lugarDoVeiculo } from '../../shared/transporte.js';
import './_tudo-aberto.mjs'; // progressão (2026-11-10): este teste não é sobre a névoa nem a trava de nível
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('P', 'Pia');
j.criando = false; j.morto = false;
const avisos = () => s.eventos.filter((e) => e.t === 'aviso' && e.para === 'P').map((e) => e.texto);
const dar = (k, n) => { const i = j.prog.mochila.indexOf(null); j.prog.mochila[i] = { k, n }; };
const npc = (id) => MAPA_CLAREIRA.npcs.find((n) => n.id === id);
const ir = (x, z) => { j.x = x; j.z = z; j.y = 0; };

// conta do Quimera
ok(Object.keys(PACKS).filter(k => k !== 'sal').length === 12 && PACKS.brasa.base === 220 && PACKS.lenha.base === 45, '12 packs com a base do Quimera (+ sal do Bartolo)');
ok(Math.abs(fatorDistancia(0) - 0.3) < 1e-9 && Math.abs(fatorDistancia(462) - 3.6) < 0.01 && Math.abs(fatorDistancia(140) - 1.3) < 1e-9 && fatorDistancia(5000) === 6, 'distância: 0,3 + d/140 até 462 m, máximo 6');
ok(MERCADORES_PACK.every((m) => (npc(m.id)?.funcao === 'pack') === !m.semPack) && npc('m_peixe') && !npc('m_peixe').funcao, 'mercadores de pack estão no mapa (o Nico ficou só pescador)');
for (const P of Object.values(PACKS)) for (const k of Object.keys(P.custo)) if (!ITENS[k]) ok(false, 'material existe: ' + k);

// fazer pack no Seu Joca (lenha)
// "pedrao": o outro mercador das entregas. 2026-12-03 o Pedrão foi para o Juncal (rota segura, 300 fixo); a conta da distância e a
// Regra F seguem testadas com o Bráulio (PvP, a leste do Rio dos Juncos)
const joca = npc('m_lenha'), pedrao = npc('m_couro');
ir(joca.x + 1, joca.z);
s.eventos = []; s.pack('P', { acao: 'fazer', npc: 'm_lenha' });
ok(avisos().some((t) => /Falta material/.test(t)) && !j.prog.pack, 'sem material não faz');
dar('lenha', 50);
s.eventos = []; s.pack('P', { acao: 'fazer', npc: 'm_lenha' });
ok(!j.prog.pack && j.fabrica?.pk && s.eventos.some((e) => e.t === 'fabricando' && e.k === 'pack' && e.dur >= 3), 'fazer pack abre a barrinha de criar (ainda não saiu)');
s.eventos = []; s.pack('P', { acao: 'fazer', npc: 'm_lenha' });
ok(avisos().some((t) => /Já está criando/.test(t)), 'barrinha carregando: não começa outro');
s.tempo = j.fabrica.fim + 0.01; s.passoFabrica(j);
ok(j.prog.pack?.k === 'lenha' && j.prog.pack.mo === 'm_lenha' && !j.fabrica, 'barrinha encheu: fez o pack de lenha nas costas');
// parar no meio: não gasta nada
{ const p0 = j.prog.pack; j.prog.pack = null; const l0 = j.prog.mochila.filter(Boolean).reduce((a, o) => a + (o.k === 'lenha' ? o.n : 0), 0);
  s.pack('P', { acao: 'fazer', npc: 'm_lenha' }); s.fabricar('P', { parar: true });
  const l1 = j.prog.mochila.filter(Boolean).reduce((a, o) => a + (o.k === 'lenha' ? o.n : 0), 0);
  ok(!j.prog.pack && !j.fabrica && l0 === l1, 'parou a barrinha: nada gasto'); j.prog.pack = p0; }
s.eventos = []; s.pack('P', { acao: 'fazer', npc: 'm_lenha' });
ok(avisos().some((t) => /costas já têm/.test(t)), 'costas ocupadas: não faz outro sem carrinho');
s.eventos = []; s.pack('P', { acao: 'entregar', npc: 'm_lenha', de: 'costas' });
ok(j.prog.pack && avisos().some((t) => /feito aqui/.test(t)), 'não vende onde fez');
// costas: devagar, sem montar, sem voltar para a vila
s.eventos = []; s.montar('P'); ok(!j.montado && avisos().some((t) => /pack/.test(t)), 'com pack não monta');
s.eventos = []; s.voltarVila('P'); ok(!j.vila && avisos().some((t) => /pack/.test(t)), 'com pack não volta para a vila');
// entrega no Mestre Pedrão
ir(pedrao.x + 1, pedrao.z);
const d = Math.hypot(pedrao.x - joca.x, pedrao.z - joca.z), esperado = precoPack(j.prog.pack, pedrao, 0);
const ouro0 = j.prog.ouro || 0;
s.eventos = []; s.pack('P', { acao: 'entregar', npc: 'm_couro', de: 'costas' });
ok(!j.prog.pack && j.prog.ouro - ouro0 === esperado && esperado > 45, `entregou a ${d.toFixed(0)} m por ${esperado} de ouro`);
// mercado cheio (regra F, André 2026-12-02): depois de PACK_REGRAS.mercado.livres entregas, em qualquer mercador, cai a cada uma
const { PACK_REGRAS: PRM, mercadoK: mK } = { ...(await import('../../shared/dados.js')), ...(await import('../../shared/transporte.js')) };
for (let i = 0; i < PRM.mercado.livres + 2; i++) { j.prog.pack = { k: 'lenha', ox: joca.x, oz: joca.z, mo: 'm_lenha' }; s.pack('P', { acao: 'entregar', npc: 'm_couro', de: 'costas' }); }
s.eventos = []; j.prog.pack = { k: 'lenha', ox: joca.x, oz: joca.z, mo: 'm_lenha' }; const o1 = j.prog.ouro; s.pack('P', { acao: 'entregar', npc: 'm_couro', de: 'costas' });
ok(j.prog.ouro - o1 < precoPack({ k: 'lenha', ox: joca.x, oz: joca.z }, pedrao, j.prog.prof?.mer) && avisos().some((t) => /mercado cheio/.test(t)), 'mercado cheio paga menos: ' + (j.prog.ouro - o1)); // com os pontos de Mercador de agora (2026-12-03: o Bráulio paga mais e o Mercador sobe mais)
ok(mK(j.prog, 'm_lenha', 'pedra') < 1 && mK(j.prog, 'm_couro', 'metal') === mK(j.prog, 'm_pedra', 'lenha'), 'a queda vale em qualquer mercador e pack (trocar de mercador não zera)');
// teto (André 2026-12-08): pack entregue no fundo não soma mais; parou de fazer, o preço sobe já nas primeiras 2 h
{ const { mercadoConta: mC } = await import('../../shared/transporte.js'), q = { pkD: {} }, t0 = 1e12, T = PRM.mercado.teto;
  for (let i = 0; i < T + 30; i++) mC(q, 'm_couro', 'lenha', t0);
  ok(q.pkD['*'][0] === T && mK(q, 'x', 'y', t0) === PRM.mercado.minimo, `60+ packs: contador para no teto ${T}, preço no fundo`);
  ok(mK(q, 'x', 'y', t0 + PRM.mercado.volta * 1000) > PRM.mercado.minimo, '2 h sem pack: o preço já subiu');
  ok(mK({ pkD: { '*': [80, t0] } }, 'x', 'y', t0 + PRM.mercado.volta * 1000) > PRM.mercado.minimo, 'conta velha acima do teto também sobe em 2 h'); }
// rota segura (André 2026-12-03): Joca (Clareira) -> Pedrão (Juncal), os dois na área inicial: 300 fixo e entra na Regra F
// como qualquer pack (André 2026-12-03, depois: "quero regra F nos packs da safe sim")
{ const seg = npc('m_pedra'), n0 = j.prog.pkD['*'][0], k0 = mK(j.prog, 'm_pedra', 'lenha'), e3 = Math.max(1, Math.round(precoPack({ k: 'lenha', ox: joca.x, oz: joca.z }, seg, j.prog.prof?.mer) * k0)); ir(seg.x + 1, seg.z);
  s.eventos = []; j.prog.pack = { k: 'lenha', ox: joca.x, oz: joca.z, mo: 'm_lenha' }; const o3 = j.prog.ouro; s.pack('P', { acao: 'entregar', npc: 'm_pedra', de: 'costas' });
  ok(!j.prog.pack && k0 < 1 && j.prog.ouro - o3 === e3 && precoPack({ k: 'lenha', ox: joca.x, oz: joca.z }, seg, 0) === PRM.segura.preco && j.prog.pkD['*'][0] > n0, `rota segura Joca -> Pedrão no Juncal: ${j.prog.ouro - o3} de ouro, com a Regra F (mercado ${Math.round(k0 * 100)}%) e conta mais um`);
  const { naZonaInicial: nz } = await import('../../shared/dados.js');
  // segura -> PvP segue a conta cheia (o risco da entrega; coordenação 2026-12-03, pedido do André de estimular o PvP)
  ok(precoPack({ k: 'lenha', ox: joca.x, oz: joca.z }, npc('m_metal'), 0) > 1000, 'pack do Joca entregue no Malaquias (PvP) paga a conta cheia');
  ok(nz(joca.x, joca.z) && nz(seg.x, seg.z) && !nz(pedrao.x, pedrao.z) && !nz(npc('m_metal').x, npc('m_metal').z) && !nz(npc('m_horta').x, npc('m_horta').z), 'só Joca, Pedrão e Marta ficam na área segura; Malaquias e Sálvia no PvP');
  ok(MERCADORES_PACK.filter((m) => !m.semPack && nz(m.x, m.z)).map((m) => m.id).sort().join() === 'm_conserva,m_lenha,m_pedra', 'mercadores na área segura: Joca, Pedrão e Marta (cais)');
  ir(pedrao.x + 1, pedrao.z); }

// pack largado e pego
j.prog.pack = { k: 'pedra', ox: 0, oz: 0 };
s.pack('P', { acao: 'largar' });
ok(!j.prog.pack && s.packsChao.length === 1 && s.foto().carga.packs.length === 1, 'largou no chão (aparece na foto)');
s.pack('P', { acao: 'pegar', g: s.packsChao[0].g });
ok(j.prog.pack?.k === 'pedra' && !s.packsChao.length, 'pegou de volta');
// morrer com pack: cai no chão
s.morrer(j); ok(!j.prog.pack && s.packsChao.length === 1, 'morreu: o pack caiu');
j.morto = false; j.trava = 0; s.packsChao = [];

// carrinho
ok(FERRAMENTAS_FAZENDA.carrinho && FERRAMENTAS_FAZENDA.galao.varios, 'receitas do carrinho e do galão');
dar('carrinho', 1); s.carrinhoPerto; j.prog.carrinho = undefined;
ir(joca.x + 3, joca.z + 3);
const ic = j.prog.mochila.findIndex((o) => o?.k === 'carrinho');
s.eventos = []; s.item('P', { acao: 'usar', i: ic });
ok(j.prog.carrinho?.chao && j.prog.mochila.some((o) => o?.k === 'carrinho'), 'carrinho no chão e continua na mochila (travado): ' + avisos().join(' | '));
s.eventos = []; s.item('P', { acao: 'apagar', i: ic });
ok(j.prog.mochila[ic]?.k === 'carrinho' && avisos().some((t) => /no mundo/.test(t)), 'carrinho no mundo: não joga fora');
// recolher de longe: tocar no da mochila traz de volta
ir(joca.x + 40, joca.z + 3);
s.item('P', { acao: 'usar', i: ic });
ok(!j.prog.carrinho.chao && j.prog.mochila.filter((o) => o?.k === 'carrinho').length === 1, 'tocar na mochila recolhe de longe');
ir(joca.x + 3, joca.z + 3);
s.item('P', { acao: 'usar', i: ic });
ok(j.prog.carrinho.chao, 'colocou de novo');
ok(capacidadeCarrinho(j.prog.carrinho) === 2, 'Nv 1 leva 2 packs');
s.veiculo('P', { acao: 'subir', k: 'carrinho' });
ok(j.veiculo === 'carrinho', 'subiu no carrinho');
// sem combustível: quase não anda
j.orc = 0; j.orcT = s.tempo; s.tempo += 1;
ok(!s.posicaoCliente('P', { x: j.x + 2.5, y: 0, z: j.z, ry: 0 }), 'sem combustível não anda');
s.veiculo('P', { acao: 'descer' });
dar('galao', 3);
s.veiculo('P', { acao: 'abastecer' });
ok(j.prog.carrinho.comb === 160, 'abasteceu 1 galão = 160 m');
s.veiculo('P', { acao: 'abastecer', n: 8 });
ok(j.prog.carrinho.comb === 480 && !j.prog.mochila.some((o) => o?.k === 'galao'), 'encher: põe os galões que tem (até 8)');
j.prog.carrinho.comb = 160;
s.veiculo('P', { acao: 'subir', k: 'carrinho' });
j.orc = 0; j.orcT = s.tempo; s.tempo += 1;
ok(s.posicaoCliente('P', { x: j.x + 2.5, y: 0, z: j.z, ry: 0 }) && Math.abs(j.prog.carrinho.comb - 157.5) < 0.01, 'anda 2,5 m e gasta 2,5 de combustível');
j.orc = 0; j.orcT = s.tempo; s.tempo += 1;
ok(!s.posicaoCliente('P', { x: j.x + 6, y: 0, z: j.z, ry: 0 }), 'mais rápido que o carrinho não vale');
// carregar packs: 2 no carrinho + 1 nas costas
s.veiculo('P', { acao: 'descer' });
const c = j.prog.carrinho;
for (let i = 0; i < 3; i++) { j.prog.pack = { k: 'lenha', ox: joca.x, oz: joca.z, mo: 'm_lenha' }; s.pack('P', { acao: 'por_carrinho' }); }
ok(c.packs.length === 2 && j.prog.pack, 'carrinho Nv 1 cheio com 2; o terceiro fica nas costas');
ok(Math.abs(velCarrinho(c) - 2.8) < 1e-9, 'até 2 packs: 2,8 m/s');
// melhorar precisa de bancada
s.eventos = []; s.veiculo('P', { acao: 'melhorar' });
ok(c.lv === 1 && avisos().some((t) => /bancada/.test(t)), 'melhorar só na bancada');
s.bancadaPerto = () => ({});
dar('lenha', 50); dar('barra_ferro', 10); dar('barra_cobre', 10); dar('couro', 10); j.prog.ouro = 3000;
s.veiculo('P', { acao: 'melhorar' });
ok(c.lv === 2 && capacidadeCarrinho(c) === 4 && j.prog.ouro === 1000, 'Nv 2: 4 packs por 2.000 de ouro + material');
s.pack('P', { acao: 'por_carrinho' }); j.prog.pack = { k: 'metal', ox: 0, oz: 0 }; s.pack('P', { acao: 'por_carrinho' });
ok(Math.abs(velCarrinho(c) - 2.7) < 1e-9, '4 packs: 2,8 - 2 x 0,05 = 2,7 m/s');
// apanhar dentro do carrinho
s.veiculo('P', { acao: 'subir', k: 'carrinho' });
const v0 = j.vida; c.vida = 50;
s.ferir(j, 100, null);
ok(c.quebrado && !j.veiculo && s.packsChao.length === 4 && j.vida > v0 - 30, 'carrinho quebrou e os packs caíram; o herói levou só 20%');
dar('lenha', 10); dar('barra_ferro', 1);
s.veiculo('P', { acao: 'consertar' });
ok(!c.quebrado && c.vida === VEICULOS.carrinho.vida, 'consertou (8 lenha + 1 barra de ferro)');
// entregar do carrinho perto do mercador
s.packsChao = []; c.packs = [{ k: 'lenha', ox: joca.x, oz: joca.z, mo: 'm_lenha' }];
c.chao = { x: pedrao.x + 3, z: pedrao.z, ry: 0 }; ir(pedrao.x + 1, pedrao.z);
const o2 = j.prog.ouro; s.pack('P', { acao: 'entregar', npc: 'm_couro', de: 'carrinho', i: 0 });
ok(!c.packs.length && j.prog.ouro > o2, 'entregou do carrinho');

// barquinho e navio no Lago Grande
const L = LAGOS.find((l) => l.id === 'lago_grande');
const fundo = (x, z) => noLago(x, z)?.fundo || 0;
let bx = L.x, bz = L.z; while (fundo(bx, bz) > 2) bz -= 0.5; // perto da margem sul, ainda funda
ir(bx, bz - 1);
dar('barquinho', 1);
s.eventos = []; j.ry = 0; s.veiculo('P', { acao: 'colocar', k: 'barquinho' }); // acha a água sozinho
ok(j.veiculo === 'barquinho', 'subiu no barquinho: ' + avisos().join(' | '));
j.orc = 0; j.orcT = s.tempo; s.tempo += 1;
ok(s.posicaoCliente('P', { x: j.x, y: j.y, z: j.z + 2, ry: 0 }), 'barquinho rema 2 m/s (2026-11-09: 3,2 m/s; 2026-11-13: 2,1 m/s, barco a remo de verdade)');
let tx = j.x, tz = j.z; while (fundo(tx, tz) > 0.05) tz -= 0.5;
j.z = tz + 2; // remou até perto da margem
s.eventos = []; s.veiculo('P', { acao: 'descer' }); // acha a margem sozinho
ok(!j.veiculo && j.prog.mochila.some((o) => o?.k === 'barquinho'), 'desceu na margem e o barquinho voltou para a mochila: ' + avisos().join(' | '));
// cadeado (André 2026-11-15: "travei ele... e sumiu da bag"): o barquinho volta da água ainda trancado
{ const ib = j.prog.mochila.findIndex((o) => o?.k === 'barquinho'); j.prog.mochila[ib].cad = 1;
  ir(bx, bz - 1); j.ry = 0; s.veiculo('P', { acao: 'colocar', k: 'barquinho' });
  ok(j.veiculo === 'barquinho' && !j.prog.mochila.some((o) => o?.k === 'barquinho'), 'trancado também vai para a água');
  const gravado = progressoValido(s.progParaSalvar(j));
  ok(gravado.mochila.some((o) => o?.k === 'barquinho' && o.cad), 'gravado no meio do lago (reinício do servidor): volta trancado');
  ok(j.prog.vcad?.barquinho === 1, 'a cópia gravada não mexe no cadeado de quem está remando');
  ok(progressoValido({ ...j.prog }).vcad?.barquinho === 1, 'o cadeado do barco na água fica salvo na conta');
  j.z = tz + 2; s.veiculo('P', { acao: 'descer' });
  ok(!j.veiculo && j.prog.mochila.some((o) => o?.k === 'barquinho' && o.cad) && !j.prog.vcad, 'desceu: o barquinho volta para a mochila com o cadeado');
  const i2 = j.prog.mochila.findIndex((o) => o?.k === 'barquinho');
  delete j.prog.mochila[i2].cad;
  ir(bx, bz - 1); j.ry = 0; s.veiculo('P', { acao: 'colocar', k: 'barquinho' }); j.z = tz + 2; s.veiculo('P', { acao: 'descer' });
  ok(j.prog.mochila.some((o) => o?.k === 'barquinho' && !o.cad), 'sem cadeado continua sem cadeado'); }
// navio: Nv 60 e 40.000 de ouro
s.eventos = []; j.prog.nivel = 10; j.prog.ouro = 50000;
ok(/Nv 60/.test(s.motivoFabricar(j, 'navio')), 'navio pede Nv 60');
j.prog.nivel = 60; j.prog.ouro = 100;
ok(/40.000/.test(s.motivoFabricar(j, 'navio')), 'navio pede 40.000 de ouro');
j.prog.ouro = 50000; dar('lenha', 50); for (let i = 0; i < 8; i++) dar('lenha', 50); dar('barra_ferro', 40); dar('barra_cobre', 30); dar('couro', 40);
s.fabricarUm('P', 'navio');
ok(j.prog.mochila.some((o) => o?.k === 'navio') && j.prog.ouro === 10000, 'fez o navio (40.000 de ouro)');
ir(bx, bz - 1);
s.eventos = []; s.veiculo('P', { acao: 'colocar', k: 'navio', x: bx, z: bz, ry: 0 });
ok(j.prog.navio?.chao, 'navio na água: ' + avisos().join(' | '));
for (let i = 0; i < 17; i++) { j.prog.pack = { k: 'lenha', ox: joca.x, oz: joca.z, mo: 'm_lenha' }; s.pack('P', { acao: 'por_porao' }); }
ok(j.prog.navio.porao.length === VEICULOS.navio.porao && j.prog.pack, 'porão leva 16 packs (+1 nas costas)');
s.veiculo('P', { acao: 'subir', k: 'navio' });
ok(j.veiculo === 'navio', 'no leme');
for (let i = 0; i < 12; i++) { j.orc = 0; j.orcT = s.tempo; s.tempo += 1; s.posicaoCliente('P', { x: j.x, y: j.y, z: j.z + (i % 4 < 2 ? 3.9 : -3.9), ry: 0 }); }
ok(j.prog.navio.porao.every((pk) => pk.nav >= PACK_REGRAS.navioMin), 'packs do porão contam a travessia: ' + j.prog.navio.porao[0].nav);
const viaNavio = precoPack(j.prog.navio.porao[0], pedrao, 0), porTerra = precoPack({ ...j.prog.navio.porao[0], nav: 0 }, pedrao, 0);
// tabela por zonas (André 2026-12-03): o mar já está na tabela, o navio não multiplica mais (só leva 16)
ok(PACK_REGRAS.zonas?.ligada ? viaNavio === porTerra : viaNavio === Math.round(porTerra * PACK_REGRAS.navio) || Math.abs(viaNavio - porTerra * 1.5) <= 1, `entrega de navio: ${viaNavio} x ${porTerra}`);
{ // tabela por zonas + regra dos 400 m (André 2026-12-03)
  const N = (id) => MAPA_CLAREIRA.npcs.find((n) => n.id === id), pk = (n) => ({ k: n.merch, ox: n.x, oz: n.z });
  const Z = PACK_REGRAS.zonas.tabela;
  ok(precoPack(pk(N('m_lenha')), N('m_pedra'), 0) === Z.SS, 'Joca -> Pedrão: zona segura paga ' + Z.SS);
  ok(precoPack(pk(N('m_lenha')), N('m_metal'), 0) === Z.SC, 'Joca -> Malaquias: segura -> PvP paga ' + Z.SC);
  ok(precoPack(pk(N('m_metal')), N('m_brasa'), 0) === Z.CA, 'Malaquias -> Fagulha: continente -> Aurora paga ' + Z.CA);
  const vs = N('m_ervas'), ox = N('m_obsid'), d = Math.hypot(vs.x - ox.x, vs.z - ox.z);
  ok(d < PACK_REGRAS.zonas.curto && precoPack(pk(vs), ox, 0) === Math.round(Z.AA * d / PACK_REGRAS.zonas.curto), 'Velho Sálvio -> Ônix (mesma terra, curta) paga a parte proporcional: ' + precoPack(pk(vs), ox, 0));
  const ma = N('m_conserva'), mr = N('m_perola');
  ok(Math.hypot(ma.x - mr.x, ma.z - mr.z) < PACK_REGRAS.zonas.curto && precoPack(pk(ma), mr, 0) === Z.SI, 'Marta -> Maré atravessa o mar: paga cheio mesmo curta');
  ok(precoPack(pk(N('m_couro')), N('m_metal'), 0) < Z.CC, 'Bráulio -> Malaquias (214 m, mesma terra) paga menos que a tabela');
}
// salvar e voltar
const salvo = progressoValido(JSON.parse(JSON.stringify(j.prog)));
ok(salvo.navio.porao.length === 16 && salvo.carrinho.lv === 2 && salvo.pack?.k === 'lenha', 'pack, carrinho e navio ficam na conta');
s.saiuComVeiculo(j);
ok(!j.veiculo && j.prog.navio.chao, 'saiu do jogo no leme: o navio fica ancorado onde estava');
ok(s.foto().carga.veic.some((v) => v[0] === 'n') && s.foto().carga.veic.some((v) => v[0] === 'c'), 'navio e carrinho aparecem na foto');

// André 2026-11-21: "barcos e navios mercantes... surgem no meio do continente"
{ // navio ancorado em terra (conta velha) volta para a água mais perto
  j.prog.navio.chao = { x: tx, z: tz - 6, ry: 0 };
  ok(!lugarDoVeiculo('navio', tx, tz - 6), 'o ponto do teste é terra');
  s.tempo += 2; s.passoVeiculos();
  const c = j.prog.navio.chao;
  ok(lugarDoVeiculo('navio', c.x, c.z) && Math.hypot(c.x - tx, c.z - tz) < 60, `navio ancorado em terra voltou para a água (${c.x}, ${c.z})`); }
{ // servidor recusou a posição do celular (cliente null): andando pelo joystick, o barquinho não sobe na terra
  ir(bx, bz - 1); j.ry = 0; dar('barquinho', 1); s.veiculo('P', { acao: 'colocar', k: 'barquinho' });
  ok(j.veiculo === 'barquinho', 'no barquinho de novo');
  j.z = tz + 1.5; j.esc = null; j.chao = true; j.vy = 0; j.y = 0;
  for (let i = 0; i < 100; i++) s.mover(j, 0, -0.1); // o servidor andando o herói pelo joystick (após recusar a posição do celular)
  ok(j.veiculo === 'barquinho' && lugarDoVeiculo('barquinho', j.x, j.z) && j.z > tz - 0.6, `joystick para a margem: o barco parou na água (z ${j.z.toFixed(2)}, margem ${tz})`);
  j.entrada = { mx: 0, mz: 0, correr: false };
  // já estava em terra (antes do conserto): volta para a água e o celular recebe a correção
  j.z = tz - 8; j.x = tx; s.eventos = []; s.tempo += 2; s.passoVeiculos();
  ok(lugarDoVeiculo('barquinho', j.x, j.z) && s.eventos.some((e) => e.t === 'corrigir' && e.para === 'P'), 'barquinho em terra voltou para a água'); }

// André 2026-11-21: "quero que o mercante seja igual ao carrinho na bag": na água ou no leme ele fica travado na
// mochila; usar o item de qualquer distância guarda (no leme, o herói fica nadando; os packs vão para a margem)
{ const nv = j.prog.navio; j.veiculo = null; j.morto = false;
  if (!nv.chao) { ir(bx, bz - 1); s.veiculo('P', { acao: 'colocar', k: 'navio', x: bx, z: bz, ry: 0 }); }
  ok(nv.chao && j.prog.mochila.some((o) => o?.k === 'navio'), 'navio na água continua na mochila');
  ok(s.carrinhoFora(j, { k: 'navio' }), 'o navio na água fica travado (não vende nem troca)');
  nv.porao = [{ k: 'lenha', ox: 0, oz: 0, mo: 'm_lenha' }];
  ir(bx + 300, bz + 300); s.eventos = [];
  const i = j.prog.mochila.findIndex((o) => o?.k === 'navio');
  s.veiculo('P', { acao: 'colocar', k: 'navio' });
  ok(!nv.chao && !nv.porao.length && j.prog.mochila.filter((o) => o?.k === 'navio').length === 1, 'guardou o navio de longe pela mochila: ' + avisos().join(' | '));
  ok(i >= 0 && !s.carrinhoFora(j, { k: 'navio' }), 'guardado: destravado');
  // no leme: guarda e o herói fica na água
  ir(bx, bz - 1); s.veiculo('P', { acao: 'colocar', k: 'navio', x: bx, z: bz, ry: 0 }); s.veiculo('P', { acao: 'subir', k: 'navio' });
  ok(j.veiculo === 'navio' && j.prog.mochila.some((o) => o?.k === 'navio'), 'no leme, o navio continua na mochila');
  s.eventos = []; s.veiculo('P', { acao: 'colocar', k: 'navio' });
  ok(!j.veiculo && !nv.chao && s.eventos.some((e) => e.t === 'veiculo' && e.acao === 'desceu' && e.nado === 1), 'guardou do leme: desceu nadando');
  // conta velha: navio na água fora da mochila volta para ela, travado
  const k2 = j.prog.mochila.findIndex((o) => o?.k === 'navio'); j.prog.mochila[k2] = null; nv.chao = { x: bx, z: bz, ry: 0 };
  s.voltarBarquinho(j);
  ok(j.prog.mochila.some((o) => o?.k === 'navio') && nv.chao, 'conta velha: o navio da água aparece travado na mochila'); }
