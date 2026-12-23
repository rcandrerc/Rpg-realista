// Teste da progressão até o Nv 100 (André 2026-11-10): zonas fechadas pela névoa e o que abre por nível (a história, que
// também abria, saiu em 2026-12-22: só o nível abre, pela tabela HISTORIA de shared/dados.js) e conta antiga com o que já
// tinha aberto. Uso: node ferramentas/testes/progressao.mjs
import { NEVOA_ABERTA } from '../../shared/dados.js';
import { Simulacao, MAPA_CLAREIRA, HISTORIA, ZONAS, CACA, TOTENS, xpProximo } from '../../shared/index.js';
import { progressoValido } from '../../shared/progresso.js';
import { ZONAS_GEO, zonaFechadaEm, liberado, motivoLibera, naZona } from '../../shared/historia.js';
// o motor da névoa testado sem a faixa que já começa aberta (no jogo, NEVOA_ABERTA.ate abre as regiões até o Nv 48)
const ATE = NEVOA_ABERTA.ate; NEVOA_ABERTA.ate = 0;
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana');
const correr = (seg) => { const ev = []; for (let t = 0; t < seg / 0.05; t++) ev.push(...s.passo(0.05)); return ev; };
const avisos = (ev) => ev.filter((e) => e.t === 'aviso' && e.para === 'A').map((e) => e.texto).join(' | ');
const npc = (id) => s.mapa.npcs.find((n) => n.id === id);
const ir = (x, z) => Object.assign(j, { x, z, y: s.terreno.altura(x, z), cliente: null, orcT: null });

// dados: cada zona abre numa linha da tabela, e a tabela está em ordem de nível
for (const Z of ZONAS) ok(HISTORIA.some((M) => M.libera.includes(Z.id)), `zona ${Z.id} abre num nível`);
ok(HISTORIA.every((M, i) => !i || M.nv >= HISTORIA[i - 1].nv), 'tabela em ordem de nível');

// regiões (André 2026-11-11): a Vila (R0) começa aberta com o campo Nv 1 e o Nv 3; o que é de nível mais alto, fechado
const novo = { nivel: 1, hist: { v: 3, p: 0 } };
const campo = (id) => CACA.find((k) => k.id === id);
ok(!zonaFechadaEm(novo, campo('caca1').x, campo('caca1').z) && !zonaFechadaEm(novo, campo('caca2').x, campo('caca2').z), 'campos Nv 1 e Nv 3 abertos no começo');
for (const id of ['caca6', 'caca7', 'caca8', 'caca11']) ok(!!zonaFechadaEm(novo, campo(id).x, campo(id).z), `${id} fechado no começo`);
for (const n of ['lider', 'ferreiro', 'curandeira', 'andarilho', 'comerciante', 'reset']) ok(!zonaFechadaEm(novo, npc(n).x, npc(n).z), `${n} fora da névoa no começo`);
// a Mirela, a alquimista, tinha mudado para a Vila do Rio Claro; com as cidades fixas fora do mapa (André 2026-12-21) ela
// fica na casa dela, na Clareira
ok(!npc('alquimista').vila && !zonaFechadaEm(novo, npc('alquimista').x, npc('alquimista').z) && liberado(progressoValido({ nivel: 31, mochila: [] }), 'B1'), 'alquimista na Clareira, aberto com o Oeste de Vael');
// toda região cobre um pedaço de terra de verdade e todo campo de caça fora da Vila cai em alguma região
for (const k of CACA) { const Z = ZONAS_GEO.find((z) => naZona(z, k.x, k.z)); ok(['caca1', 'caca2'].includes(k.id) ? !Z : !!Z, `campo ${k.id} na região ${Z?.id || 'Vila'}`); }
for (const t of TOTENS.lista) { const Z = ZONAS_GEO.find((z) => naZona(z, t.x, t.z)); ok(t.id === 'clareira' ? !Z : !!Z, `totem ${t.id} na zona ${Z?.id || '-'}`); }

// conta antiga sem hist: o que o nível dela abre conta como aberto
ok(progressoValido({ nivel: 31, mochila: [] }).hist.p === HISTORIA.filter((M) => M.nv <= 31).length && liberado(progressoValido({ nivel: 31, mochila: [] }), 'B1'), 'conta antiga Nv 31 abre até o Oeste de Vael');
ok(progressoValido({ nivel: 300, mochila: [] }).hist.p === HISTORIA.length, 'conta antiga Nv 300 abre tudo (mapa novo: o gelo vai até o 300)');
ok(j.prog.hist.p === 0, 'personagem novo não tem nada aberto além do nível');

// névoa: entrar no campo do lago (1c, Nv 8) no Nv 1 não deixa
const lago = campo('caca6'), Zl = zonaFechadaEm(j.prog, lago.x, lago.z);
let fora = null; for (let d = 1; d < 200 && !fora; d++) { const x = lago.x - d, z = lago.z - d; if (!zonaFechadaEm(j.prog, x, z)) fora = { x, z }; }
ok(Zl?.id === '1c' && !!fora, `o campo do lago está na região 1c, fechada no Nv 1 (borda em ${fora?.x}, ${fora?.z})`);
ir(fora.x, fora.z); correr(0.1);
const dentro = { x: fora.x + 1, z: fora.z + 1 }; // o último ponto fechado do caminho até a borda
ok(!!zonaFechadaEm(j.prog, dentro.x, dentro.z) && !s.posicaoCliente('A', { x: dentro.x, y: s.terreno.altura(dentro.x, dentro.z), z: dentro.z, ry: 0 }), 'não entra no campo do lago fechado');
let ev = correr(0.1); ok(true, 'aviso: ' + avisos(ev));
j.prog.nivel = 8; ok(!zonaFechadaEm(j.prog, lago.x, lago.z), 'no Nv 8 o caminho do lago abre');
j.prog.nivel = 1;

// forja: abre no nível dela
ok(motivoLibera({ nivel: 2 }, 'forja') !== '' && motivoLibera({ nivel: 3 }, 'forja') === '', 'forja fechada antes do Nv 3: ' + motivoLibera({ nivel: 2 }, 'forja'));

// níveis
ok(motivoLibera({ nivel: 4 }, 'receita', 'peitoral') === 'Libera no nível 8', 'peitoral no Nv 8');
ok(motivoLibera({ nivel: 9 }, 'evoluir', 2) === 'Libera no nível 20' && motivoLibera({ nivel: 20 }, 'evoluir', 2) === '', 'Épico no Nv 20');
ok(motivoLibera({ nivel: 14 }, 'obra', 'carrinho') === 'Libera no nível 15', 'carrinho no Nv 15');
ok(motivoLibera({ nivel: 11 }, 'pack') !== '' && motivoLibera({ nivel: 12 }, 'pack') === '', 'packs no Nv 12');

// lobo: antes do nível dele não monta (o resto em lobo-nivel.mjs)
j.montado = null; s.montar('A'); ev = correr(0.1); ok(!j.montado, 'no Nv 1 não monta o lobo: ' + avisos(ev));
// subir de nível avisa o que abriu
j.prog.nivel = 3; j.prog.xp = 0;
s.ganharXP(j, xpProximo(3) + xpProximo(4) + 1); ev = correr(0.1);
ok(/Liberado: .*Capacete|Liberado: .*Fornalha/.test(avisos(ev)) && !/Missão nova/.test(avisos(ev)), 'Nv 5 avisa o que abriu (e nada de missão nova) | ' + avisos(ev));

// totem numa zona fechada: não viaja
j.prog.totens = ['clareira', 'ilha']; j.prog.ouro = 5000; const C = TOTENS.lista[0]; ir(C.x + 3, C.z); correr(0.1);
s.irTotem('A', 'ilha'); ev = correr(0.2); ok(/Região fechada: .*nível/.test(avisos(ev)), 'totem dentro da névoa não leva: ' + avisos(ev));
// ilha e Aurora: a terra inteira (e um pouco de mar) fecham
ok(zonaFechadaEm(j.prog, 1520, 252)?.id === 'C' && zonaFechadaEm(j.prog, 1823, 700)?.id === 'D1' && !zonaFechadaEm(j.prog, 1823, 415), 'ilha e Aurora fechadas, o mar do meio aberto');

// monstro de região fechada não persegue nem apanha de quem está fora (André 2026-11-11: puxou mob pela névoa)
{ const s2 = new Simulacao(MAPA_CLAREIRA); const k = s2.adicionarJogador('K', 'Kai');
  const ci6 = s2.cacas.findIndex((c) => c.def.id === 'caca6'); const b = s2.inimigos.find((e) => e.sp?.caca === ci6 && !e.morto) || s2.criarInimigo({ tipo: campo('caca6').tipos?.[0] || 'lobo', x: lago.x, z: lago.z, caca: ci6, nivel: 8 });
  ok(s2.mobFechadoPara(b, k), 'bicho do campo fechado conta como fechado para o herói Nv 1');
  const v0 = b.vida; s2.ferir(b, 50, k); ok(b.vida === v0, 'golpe do herói de fora não tira vida dele');
  k.prog.nivel = 8; ok(!s2.mobFechadoPara(b, k), 'no Nv 8 vale de novo'); }

// André 2026-11-11: "consegui passar pela névoa andando esquisito". O celular insiste em andar para dentro; o servidor
// recusa, anda o herói pelo joystick e antes ele escalava a borda da névoa como parede. Agora tem que ficar fora.
{ const s3 = new Simulacao(MAPA_CLAREIRA); const k = s3.adicionarJogador('K', 'Kai'); k.prog.nivel = 1; k.prog.hist = { v: 3, p: 0 };
  // de 4 pontos fora da névoa, insiste andando na direção de 4 campos fechados (1c, 1d, 1f)
  const alvos = ['caca6', 'caca8', 'caca7', 'caca11'].map(campo);
  for (const mont of [null, 'lobo']) for (const a of alvos) {
    let x0 = a.x, z0 = a.z; const ang = Math.atan2(a.z, a.x), dx = Math.cos(ang), dz = Math.sin(ang);
    while (zonaFechadaEm(k.prog, x0, z0) && Math.hypot(x0, z0) > 5) { x0 -= dx; z0 -= dz; }
    x0 -= dx * 4; z0 -= dz * 4;
    Object.assign(k, { x: x0, z: z0, y: s3.terreno.altura(x0, z0), cliente: null, orcT: null, montado: mont, esc: null });
    let cx = x0, cz = z0;
    for (let t = 0; t < 600; t++) {
      k.entrada = { mx: dx, mz: dz, correr: true };
      const c = s3.passo(0.05).find((e) => e.t === 'corrigir' && e.para === 'K'); if (c) { cx = c.x; cz = c.z; }
      cx += dx * 0.4; cz += dz * 0.4; s3.posicaoCliente('K', { x: cx, y: s3.terreno.altura(cx, cz), z: cz, ry: 0 });
    }
    ok(!zonaFechadaEm(k.prog, k.x, k.z), `insistindo para ${a.id}${mont ? ' de lobo' : ''} não entra na névoa (parou em ${k.x.toFixed(0)}, ${k.z.toFixed(0)})`);
  } }
NEVOA_ABERTA.ate = ATE;

// regiões redondas (André 2026-11-11, desenho regioes-v3-arredondadas.png): cada campo, vila e totem na região certa
{ const { LUGARES_MUNDO } = await import('../../shared/mundo.js');
  const onde = (x, z) => ZONAS_GEO.find((Z) => !Z.selo && naZona(Z, x, z))?.id || 'Vila';
  const pos = {}; for (const c of CACA) pos[c.id] = c; for (const l of LUGARES_MUNDO) pos[l.id] ??= l; for (const t of TOTENS.lista) pos['t_' + t.id] = t; for (const n of MAPA_CLAREIRA.npcs) pos['n_' + n.id] ??= n;
  // mapa novo do André (2026-12-23): a Clareira de antes (1b a 1f) igual; o resto pelas regiões novas (ZONAS)
  // mapa novo (2026-12-23): menos mercadores de pack, espalhados; o do metal e o do couro ficam na costa de Vael
  const esp = { Vila: 'caca1 caca2 t_clareira n_lider n_ferreiro n_curandeira n_andarilho n_comerciante n_reset n_recrutador n_alquimista n_m_lenha', '1b': 'caca3 caca4 caca5 n_guardiao', '1c': 'caca6 caca8 n_m_peixe', '1d': 'caca7 caca9 caca10', '1f': 'caca11 caca12', B1: 'c_v1 c_v2 c_v3 boss_uivo_rei n_m_couro', B2: 'c_v4 c_v7 cav_serra_norte boss_mandibula vila_vael porto_vael t_rio_claro t_porto_vael n_m_conserva', B3: 'c_v5 c_v8 c_v9 cav_juncos boss_chifre_ferro n_m_metal', B4: 'c_v6 posto_oeste n_m_abobora', C: 'c_i1 c_i2 c_i3 c_i4 cav_ilha boss_garra_abismo porto_ilha_o porto_ilha_l t_ilha n_m_perola n_m_sal', D1: 'c_a1 c_a2 c_a3 c_a4 c_a5 cav_aurora boss_colosso_gelido porto_aurora vila_aurora t_aurora t_posto_leste n_m_ervas n_m_obsid', D3: 'c_a6 c_a7 c_a8 boss_dragao_cinzas', D2: 'c_a9 cav_nevoa t_ultimo_pouso n_m_horta', E1: 'c_l1 c_l2 c_l3 porto_leste posto_leste t_costa_leste n_m_brasa', E2: 'c_l4 c_l5 c_l6 t_norte_leste', G: 'boss_brasaferro gcaca1 gcaca2 gcaca3 gcaca4 gcaca5 gcaca6 gcaca7 gcaca8 gcaca9 gcaca10 gcaca11 gcaca12 t_juncos t_pouso_serra n_m_pedra n_v_tiao n_v_recrutador_geada n_v_lia n_v_zeca', F1: 't_gelo_leste', F2: 't_picos_gelo', F3: 't_gelo_oeste' };
  for (const [Z, lista] of Object.entries(esp)) for (const id of lista.split(' ')) ok(onde(pos[id].x, pos[id].z) === Z, `${id} na região ${Z} (está em ${onde(pos[id].x, pos[id].z)})`);
  // as minas de cada campo do mundo ficam na região do campo
  for (const l of LUGARES_MUNDO.filter((q) => q.tipo === 'mina')) { const c = pos[l.id.split('_').slice(1, 3).join('_')]; if (c) ok(onde(l.x, l.z) === onde(c.x, c.z), `mina ${l.id} na região do campo`); }
  // borda redonda: nenhum canto em ângulo reto nos contornos das regiões de Vael
  let reto = 0; for (const Z of ZONAS_GEO.filter((q) => /^1|^B/.test(q.id) && q.poligono)) { const P = Z.poligono; for (let i = 0; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length]; const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]]; const cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1); if (cos < 0.3 && Math.abs(b[0]) < 590 && b[1] > -570) reto++; } }
  ok(reto === 0, `regiões sem quina (${reto})`); }
