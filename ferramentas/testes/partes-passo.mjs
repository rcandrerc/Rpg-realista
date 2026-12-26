// Passo por parte (ronda dos robôs de 07/12, server/partes-passo.js): o servidor mede quanto cada parte do passo gasta
// (IA de cada bot, heróis, monstros, foto, envio) sem mudar nada no jogo. Confere as contas com um relógio falso e, numa
// Simulacao de verdade (mundo sempre ligado, sem contas), que o jogo dá exatamente o mesmo resultado com e sem a medida.
// Uso: node ferramentas/testes/partes-passo.mjs
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PartesPasso, PARTES_PASSO } from '../../server/partes-passo.js';
import { partesDoDia, resumoDia } from '../../server/carga-dia.js';

const FILHO = process.argv[2]; // 'com' ou 'sem': a rodada da Simulacao de verdade (processo separado, a mesma sorte)
if (FILHO) await rodadaDeVerdade(FILHO);
else await conferir();

async function conferir() {
  const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

  // relógio falso: cada função "gasta" o tempo que anda nele
  const real = performance.now; let T = 0; performance.now = () => T;
  const gastar = (ms) => { T += ms; };
  const sim = {
    nome: 'sala',
    passoAmiga(dt) { gastar(3); return this.nome + dt; },
    passoInimigo(e) { gastar(0.5); if (e === 'erro') throw new Error('monstro quebrado'); },
    passoJogador() { gastar(1); this.passoInimigo('dentro'); }, // parte dentro de outra: conta só na de fora
    foto() { gastar(2); return { ok: 1 }; },
    outra() { gastar(50); },
  };
  const P = new PartesPasso({ orcamentoMs: 10, nomes: ['passoAmiga', 'passoInimigo', 'passoJogador', 'foto', 'naoExiste'] });
  ok(P.instrumentar(sim) === 4 && P.instrumentar(sim) === 0, 'embrulha só as funções que existem, uma vez só (instrumentar de novo não embrulha duas vezes)');

  // Proxy como os bots (amiga.js contextoDeAmigo): o embrulho fica na sala e o "this" continua sendo o do bot
  const bot = new Proxy(sim, { get: (t, k) => (k === 'nome' ? 'bot' : Reflect.get(t, k)) });
  ok(bot.passoAmiga(1) === 'bot1', 'o bot (Proxy da sala) usa o embrulho e o this dele continua o mesmo');
  ok(sim.foto().ok === 1, 'o embrulho devolve o que a função devolve');
  ok(Object.keys(P.agora).length === 0, 'fora do passo da sala nada é medido');

  // um passo: 2 bots (3 ms cada), 1 herói (1 ms, com um monstro dentro), 3 monstros (0,5 ms), a foto (2 ms) e o envio (1,5 ms)
  P.comecarPasso();
  const t0 = T;
  for (const b of [bot, sim]) b.passoAmiga(0.05);
  sim.passoJogador();
  for (const e of ['a', 'b', 'c']) sim.passoInimigo(e);
  let erro = null; try { sim.passoInimigo('erro'); } catch (e) { erro = e; }
  sim.foto();
  const tEnvio = P.abrir(); gastar(1); sim.foto(); P.fechar('envio', tEnvio); // a foto dentro do envio conta no envio
  gastar(0.25); // o que ninguém mede vira resto
  P.fecharPasso(T - t0);
  ok(erro?.message === 'monstro quebrado' && !P.dentro, 'erro dentro da parte sobe como antes e a medida não fica presa');
  const m = P.fecharMinuto().partes;
  ok(m.passoAmiga.ms === 6 && m.passoAmiga.n === 2 && m.passoAmiga.cada === 3, 'IA dos bots: 6 ms no passo, 2 chamadas, 3 ms cada bot');
  ok(m.passoJogador.ms === 1.5 && m.passoJogador.n === 1, 'herói: 1,5 ms (o monstro chamado dentro dele conta nele, não nos monstros)');
  ok(m.passoInimigo.ms === 2 && m.passoInimigo.n === 4 && m.passoInimigo.cada === 0.5, 'monstros: 4 chamadas de fora (com a que deu erro), 0,5 ms cada');
  ok(m.foto.ms === 2 && m.foto.n === 1 && m.envio.ms === 3 && m.envio.n === 1, 'foto 2 ms; envio 3 ms com a foto chamada dentro dele');
  ok(m.resto.ms === 0.25, 'resto = o passo menos as partes (0,25 ms)');
  ok(P.ultimoMin.passos === 1 && P.ultimoMin.ms === 14.75 && P.ultimoMin.acima === 1 && m.passoAmiga.culpa === 1, 'passo de 14,75 ms (acima de 10): a culpa é da maior parte, a IA dos bots');
  ok(P.fecharMinuto() === null, 'minuto sem passo: null');

  // fora do passo e parte que não estava no passo
  sim.outra(); sim.passoAmiga(1);
  P.comecarPasso(); const t1 = T; sim.foto(); P.fecharPasso(T - t1 + 9); // 2 ms de foto + 9 ms de resto
  const a = P.fecharAmostra(); // a amostra de 10 min junta os dois passos
  ok(a.passos === 2 && a.acima === 2 && a.partes.resto.culpa === 1 && a.partes.passoAmiga.culpa === 1, 'amostra junta os passos; no 2º o resto foi o maior (culpa do resto)');
  ok(a.partes.foto.pico === 2 && a.partes.passoAmiga.ms === 3 && a.partes.passoAmiga.n === 1, 'chamada fora do passo não conta; pico = o maior num passo; média por passo');
  ok(P.fecharAmostra() === null, 'amostra sem passo nenhum: null');

  // lista curta: as mais caras, mais as culpadas de passo acima que ficaram fora
  const Q = new PartesPasso({ orcamentoMs: 5, nomes: [] });
  const passoQ = (p, total) => { Q.comecarPasso(); for (const [k, v] of Object.entries(p)) Q.somar(k, v); Q.fecharPasso(total); };
  passoQ({ grande: 30 }, 31); // acima do orçamento: culpa da grande
  passoQ({ media: 2, pequena: 0.1 }, 12); // acima: o resto (9,9 ms) foi o maior
  passoQ({ media: 2, rara: 0.5 }, 4); // abaixo do orçamento: culpa de ninguém
  const l3 = PartesPasso.resumir(Q.amostra, 3), l1 = PartesPasso.resumir(Q.amostra, 1);
  ok(Object.keys(l3.partes).join() === 'grande,resto,media' && l3.partes.grande.ms === 10, 'mostra as 3 mais caras por passo (grande 10 ms, resto 4,1 ms, media 1,3 ms)');
  ok(Object.keys(l1.partes).join() === 'grande,resto' && l1.partes.resto.culpa === 1, 'uma só: a mais cara, mais o resto, culpado de um passo acima');
  ok(l3.partes.rara === undefined && Q.amostra.n.rara === 1 && l3.acima === 2, 'parte barata sem culpa fica de fora; 2 passos acima');

  // por dentro das partes: as contas miúdas da sala, do terreno e do envio, com o tempo inteiro de cada uma (o que ela
  // chama conta nela; a mesma conta chamada dentro dela mesma não conta de novo), só 1 passo a cada cadaDentro
  const terreno = { casas: [1, 2], doJogador: [1], solidos: [1, 2, 3, 4], teto(n) { gastar(0.01); return n > 0 ? this.teto(n - 1) : 0; } };
  const sala = { terreno, jogadores: new Map([['a', { bot: 1 }], ['b', {}]]), inimigos: [{ morto: true }, {}], obstaculos: [1, 2, 3], veiosComuns: new Map([['v1', {}], ['v2', {}]]),
    passoJogador() { gastar(1); this.paredeAFrente(); }, paredeAFrente() { gastar(0.2); this.terreno.teto(2); } };
  const visaoF = { preparar() { gastar(0.5); return 7; } };
  const R = new PartesPasso({ orcamentoMs: 50, nomes: ['passoJogador'] });
  R.instrumentar(sala);
  ok(R.instrumentarDentro(sala, visaoF, { sim: ['paredeAFrente', 'naoExiste'], terreno: ['teto'], visao: ['preparar'] }) === 3 && R.instrumentarDentro(sala, visaoF, { sim: ['paredeAFrente'], terreno: ['teto'], visao: ['preparar'] }) === 0, 'por dentro: embrulha só o que existe, uma vez só');
  const cada = PARTES_PASSO.cadaDentro;
  for (let i = 0; i < 2 * cada; i++) { R.comecarPasso(); const t0 = T; sala.passoJogador(); visaoF.preparar(); R.fecharPasso(T - t0); }
  sala.paredeAFrente(); // fora do passo: não conta
  const rd = R.fecharMinuto(), d = rd.dentro?.partes || {};
  ok(rd.dentro?.passos === 2 && rd.passos === 2 * cada, `por dentro: mede 1 passo a cada ${cada} (2 de ${2 * cada})`);
  ok(d.paredeAFrente?.ms === 0.23 && d.paredeAFrente.n === 1 && d.paredeAFrente.us === 230, 'por dentro: a parede à frente conta o teto chamado dentro dela (0,23 ms)');
  ok(d['terreno.teto']?.ms === 0.03 && d['terreno.teto'].n === 1 && d['terreno.teto'].us === 30 && d['terreno.teto'].pico === 0.03, 'por dentro: o teto chamado dentro dele mesmo conta uma vez (3 voltas, 0,03 ms)');
  ok(d['visao.preparar']?.ms === 0.5 && Object.keys(d)[0] === 'visao.preparar', 'por dentro: o envio também, a mais cara primeiro');
  ok(rd.partes.passoJogador.ms === 1.23 && rd.partes.passoJogador.n === 1 && rd.partes.resto.ms === 0.5, 'por dentro não mexe nas partes (o herói continua 1,23 ms em todo passo)');
  ok(JSON.stringify(rd.mundo) === JSON.stringify({ jogadores: 2, bots: 1, inimigos: 2, vivos: 1, casas: 2, doJogador: 1, solidos: 4, obstaculos: 3, veios: 2 }), `mundo no minuto: corpos, casas, peças e árvores batidas (${JSON.stringify(rd.mundo)})`);
  R.comecarPasso(); R.fecharPasso(1);
  ok(R.fecharMinuto().dentro === undefined, 'minuto sem passo medido por dentro: sem a parte de dentro');

  // raras: contas que rodam pouco mas podem segurar um passo inteiro (bot procurando onde plantar, bases...): toda chamada
  // medida, dentro ou fora do passo, com o que ela chama; a mesma dentro dela mesma não conta de novo
  const Ra = new PartesPasso({ orcamentoMs: 50, nomes: ['passoAmiga'] });
  const salaR = {
    nome: 'salaR',
    passoAmiga() { gastar(1); this.quadradoPlantioAmiga(3); },
    quadradoPlantioAmiga(v) { gastar(v); return this.nome; },
    avisarBases() { gastar(2); this.refazerBases(); this.refazerBases(); },
    refazerBases(fundo = 0) { gastar(5); if (fundo) this.refazerBases(fundo - 1); },
  };
  ok(Ra.instrumentar(salaR) === 1 && Ra.instrumentarRaras(salaR, ['quadradoPlantioAmiga', 'avisarBases', 'refazerBases', 'naoExiste']) === 3 && Ra.instrumentarRaras(salaR, ['quadradoPlantioAmiga', 'avisarBases', 'refazerBases']) === 0, 'raras: embrulha só o que existe, uma vez só');
  const botR = new Proxy(salaR, { get: (t, k) => (k === 'nome' ? 'botR' : Reflect.get(t, k)) });
  Ra.comecarPasso(); botR.passoAmiga(); Ra.fecharPasso(4); // dentro do passo, pela janela do bot (3 ms)
  ok(botR.quadradoPlantioAmiga(40) === 'botR', 'raras: o bot usa o embrulho e o this dele continua o mesmo'); // fora do passo também conta (40 ms)
  salaR.avisarBases(); // 2 + 5 + 5 = 12 ms; refazerBases 2 vezes
  salaR.refazerBases(2); // 15 ms numa chamada só (ela dentro dela mesma não conta de novo)
  const rr = Ra.fecharMinuto(), ra = rr.raras || {};
  ok(ra.quadradoPlantioAmiga?.n === 2 && ra.quadradoPlantioAmiga.ms === 43 && ra.quadradoPlantioAmiga.maior === 40, 'raras: toda chamada, dentro e fora do passo (2 chamadas, 43 ms, a maior 40)');
  ok(ra.refazerBases?.n === 3 && ra.refazerBases.ms === 25 && ra.refazerBases.maior === 15 && ra.avisarBases?.n === 1 && ra.avisarBases.maior === 12, 'raras: com o que ela chama, e ela dentro dela mesma conta uma vez');
  ok(Object.keys(ra).join() === 'quadradoPlantioAmiga,refazerBases,avisarBases', 'raras: a de chamada mais longa primeiro');
  ok(rr.partes.passoAmiga.ms === 4 && rr.passos === 1, 'raras não mexem nas partes (a IA do bot continua 4 ms)');
  Ra.comecarPasso(); Ra.fecharPasso(1);
  ok(Ra.fecharMinuto().raras === undefined, 'minuto sem chamada rara: sem a parte das raras');
  const amR = Ra.fecharAmostra();
  ok(amR.raras?.quadradoPlantioAmiga?.n === 2 && amR.raras.refazerBases.maior === 15, 'raras também na amostra de 10 min (/saude/dia)');

  // desligado (PARTES_PASSO=0): nada embrulhado, nada medido
  const D = new PartesPasso({ ligado: false });
  const s2 = { passoAmiga() { return 1; } }, f0 = s2.passoAmiga;
  ok(D.instrumentar(s2) === 0 && s2.passoAmiga === f0 && D.instrumentarDentro(s2, null, { sim: ['passoAmiga'] }) === 0 && s2.passoAmiga === f0 && D.instrumentarRaras(s2, ['passoAmiga']) === 0 && s2.passoAmiga === f0, 'desligado: as funções ficam como estão');
  D.comecarPasso(); D.somar('x', 5); D.fecharPasso(5);
  ok(D.fecharMinuto() === null && D.fecharAmostra() === null && D.abrir() === -1, 'desligado: sem medida e sem resumo');
  ok(PARTES_PASSO.nomes.includes('passoAmiga') && PARTES_PASSO.nomes.includes('passoInimigo') && PARTES_PASSO.nomes.includes('foto'), 'mede a IA dos bots, os monstros e a foto');

  // o dia (/saude/dia): média das amostras com a medida (amostra sem a parte conta 0), pico maior, culpa somada
  const h = 3600e3, agora = 100 * h;
  const amostras = [
    { t: agora - 3 * h, bots: 40, passo: 30, pico: 90, acima: 5, mem: 300 }, // antes da medida: sem partes
    { t: agora - 2 * h, bots: 40, passo: 30, pico: 90, acima: 5, mem: 300, partes: { passos: 12000, acima: 300, gc: { ms: 1, n: 50, maior: 9 }, partes: { passoAmiga: { ms: 20, pico: 60, culpa: 250, n: 40, cada: 0.5 }, foto: { ms: 4, pico: 9, culpa: 0, n: 1, cada: 4 } },
      dentro: { passos: 2400, partes: { 'terreno.teto': { ms: 2, n: 600, us: 3.3, pico: 5 } } }, raras: { avisarBases: { n: 3, ms: 90, maior: 40 }, quadradoPlantioAmiga: { n: 50, ms: 100, maior: 30 } } } },
    { t: agora - 1 * h, bots: 42, passo: 34, pico: 99, acima: 7, mem: 310, partes: { passos: 12000, acima: 500, gc: { ms: 3, n: 70, maior: 12 }, partes: { passoAmiga: { ms: 24, pico: 80, culpa: 400, n: 42, cada: 0.571 }, passoGuerra: { ms: 2, pico: 70, culpa: 100, n: 1, cada: 2 } },
      dentro: { passos: 2400, partes: { 'terreno.teto': { ms: 1, n: 400, us: 2.5, pico: 7 }, maisPerto: { ms: 0.5, n: 500, us: 1, pico: 1 } } }, raras: { quadradoPlantioAmiga: { n: 20, ms: 60, maior: 55 } } } },
  ];
  const dia = partesDoDia(amostras);
  ok(dia.amostras === 2 && dia.passos === 24000 && dia.passosAcima === 800 && dia.gcMs === 2, 'dia: 2 amostras com medida, 24 mil passos, 800 acima, coleta de lixo 2 ms por passo');
  ok(dia.partes.passoAmiga.ms === 22 && dia.partes.passoAmiga.pico === 80 && dia.partes.passoAmiga.culpa === 650 && dia.partes.passoAmiga.n === 41, 'IA dos bots no dia: 22 ms por passo, pico 80, culpada de 650 passos, 41 bots');
  ok(dia.partes.foto.ms === 2 && dia.partes.passoGuerra.ms === 1, 'amostra sem a parte conta 0 na média');
  ok(Object.keys(dia.partes)[0] === 'passoAmiga', 'a mais cara primeiro');
  const dd = dia.dentro?.partes || {};
  ok(dia.dentro?.amostras === 2 && dd['terreno.teto']?.ms === 1.5 && dd['terreno.teto'].n === 500 && dd['terreno.teto'].us === 2.9 && dd['terreno.teto'].pico === 7 && dd.maisPerto?.ms === 0.25 && dd.maisPerto.us === 1, 'por dentro no dia: média das amostras (sem a conta conta 0), us das que têm, pico o maior');
  const dr = dia.raras || {};
  ok(dr.quadradoPlantioAmiga?.n === 70 && dr.quadradoPlantioAmiga.ms === 160 && dr.quadradoPlantioAmiga.maior === 55 && dr.avisarBases?.n === 3 && dr.avisarBases.maior === 40 && Object.keys(dr)[0] === 'quadradoPlantioAmiga', 'raras no dia: chamadas e tempo somados, a chamada mais longa do dia, a mais longa primeiro');
  ok(resumoDia(amostras, agora).partes?.amostras === 2 && partesDoDia([amostras[0]]) === null && resumoDia([], agora).partes === null, '/saude/dia traz as partes; sem medida ainda: null');

  performance.now = real;

  // a máquina (só o servidor liga): o processador do passo, % de um núcleo do servidor, a máquina toda, o roubo da nuvem
  const M = new PartesPasso({ orcamentoMs: 50, nomes: [] });
  M.ligarMaquina();
  const fimM = performance.now() + 40; M.comecarPasso(); while (performance.now() < fimM) { /* passo de 40 ms de conta */ } M.fecharPasso(40);
  const rm = M.fecharMinuto();
  ok(rm.cpu > 5 && rm.maquina?.proc > 0 && rm.maquina.nucleos >= 1 && Number.isFinite(rm.maquina.carga) && (rm.maquina.ocupada === undefined || (rm.maquina.ocupada >= 0 && Number.isFinite(rm.maquina.roubo))), `processador do passo (${rm.cpu} ms de 40) e a máquina (${JSON.stringify(rm.maquina)})`);
  const S2 = new PartesPasso({ nomes: [] }); S2.comecarPasso(); S2.fecharPasso(1); const r2 = S2.fecharMinuto();
  ok(r2?.passos === 1 && !('maquina' in r2), 'sem ligarMaquina (os testes): sem a parte da máquina');

  // Simulacao de verdade: o mesmo jogo com e sem a medida (cada rodada num processo, com a mesma sorte e o mesmo relógio)
  const eu = fileURLToPath(import.meta.url);
  const rodar = (modo) => new Promise((ok2) => execFile(process.execPath, [eu, modo], { encoding: 'utf8', timeout: 300e3, maxBuffer: 1 << 24 }, (e, out, err) => { if (e) console.error(err || e.message); try { ok2(JSON.parse(out.trim().split('\n').pop())); } catch { ok2(null); } }));
  const [com, sem] = await Promise.all([rodar('com'), rodar('sem')]); // as duas ao mesmo tempo
  ok(com && sem && com.hash === sem.hash && com.eventos === sem.eventos, `o jogo dá o mesmo resultado com e sem a medida (${com?.hash} = ${sem?.hash}, ${com?.eventos} eventos)`);
  const perto = (a, b) => Math.abs(a - b) <= 1; // recruta contratado no meio muda a conta de um passo para outro
  ok(com?.bots > 0 && perto(com.partes?.passoAmiga?.n, com.amigosIa) && perto(com.partes.passoJogador?.n, com.jogadores), `mede a IA de cada bot (${com?.partes?.passoAmiga?.n} por passo, ${com?.amigosIa} bots) e cada herói (${com?.partes?.passoJogador?.n})`);
  ok(com?.partes?.passoInimigo?.n > 0 && com.partes.passoInimigo.n + com.quietos >= com.inimigos * 0.9 && com.partes.passoInimigo.n + com.quietos <= com.inimigos * 1.01 && com.partes.foto?.n === 1 && com.partes.resto, `mede cada monstro que faz o passo inteiro (${com?.partes?.passoInimigo?.n} por passo; os quietos, sem ninguém perto, só o curto: ${com?.quietos?.toFixed(1)}; de ${com?.inimigos}), a foto e o resto`);
  ok(sem && sem.partes === null, 'desligado (PARTES_PASSO=0): sem medida');
  const dv = com?.dentro?.partes || {};
  ok(com?.dentro?.passos > 0 && dv['terreno.altura']?.n > 0 && dv.maisPerto?.n > 0 && dv.cabecaAmiga?.n > 0, `por dentro numa sala de verdade: ${Object.keys(dv).join(', ')} (o jogo deu o mesmo com e sem)`);
  const rv = com?.raras || {};
  ok(Object.values(rv).some((v) => v.n > 0 && v.maior > 0), `raras numa sala de verdade: ${Object.entries(rv).map(([k, v]) => `${k} ${v.n}x maior ${v.maior} ms`).join(', ')} (o jogo deu o mesmo com e sem)`);
}

async function rodadaDeVerdade(modo) {
  await import('./_relogio-fixo.mjs');
  const { Simulacao, MAPA_CLAREIRA, MUNDO_SEMPRE } = await import('../../shared/index.js');
  const { createHash } = await import('node:crypto');
  const s = new Simulacao(MAPA_CLAREIRA);
  const P = new PartesPasso({ orcamentoMs: 50, ligado: modo === 'com' });
  P.instrumentar(s); P.instrumentarDentro(s); P.instrumentarRaras(s); // e por dentro (terreno da sala; sem a área de interesse aqui) e as raras
  s.carregarClasNpc(null);
  s.paineis.set(MUNDO_SEMPRE.id, ''); // como o server/index.js ligarMundoSempre, sem contas
  for (const ctx of s.amigosIa) ctx.amigaEntrar(MUNDO_SEMPRE.id, false);
  let eventos = 0, quietos = 0;
  for (let i = 0; i < 400; i++) {
    const t0 = performance.now(); P.comecarPasso();
    try { eventos += s.passo(0.05).length; s.foto(); quietos += s.quietosN; } finally { P.fecharPasso(performance.now() - t0); }
  }
  const h = createHash('sha1');
  for (const j of s.jogadores.values()) h.update(`${j.id}:${j.x}:${j.y}:${j.z}:${j.vida}:${j.mana}:${j.prog?.nivel}:${j.prog?.xp}:${j.prog?.ouro}:${j.anim}|`);
  for (const e of s.inimigos) h.update(`${e.id}:${e.x}:${e.z}:${e.vida}:${e.morto ? 1 : 0}|`);
  const r = P.fecharAmostra();
  console.log(JSON.stringify({ hash: h.digest('hex'), eventos, bots: [...s.jogadores.values()].filter((j) => j.bot).length, amigosIa: s.amigosIa.length, jogadores: s.jogadores.size, inimigos: s.inimigos.length, quietos: quietos / 400, partes: r && r.partes, dentro: r && r.dentro, raras: r && r.raras }));
}
