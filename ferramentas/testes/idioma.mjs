// Idioma / Language (André 2026-11-14: jogo em inglês para divulgar em sites gringos; só Português e English, com
// bandeirinha). Trava: o dicionário abre, não tem chave repetida (em JSON a última ganha calada), o inglês tem os
// mesmos números que o português, a linha das Configurações existe com as duas bandeiras (a IA dos bots saiu em 2026-12-23). Uso: node ferramentas/testes/idioma.mjs
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import '../../shared/index.js'; // carrega o jogo na ordem certa (dados.js sozinho dá ciclo de import)
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const raiz = new URL('../../', import.meta.url).pathname;
const gd = (f) => readFileSync(raiz + 'godot-prototipo/' + f, 'utf8');

// ---------- dicionário ----------
const bruto = gd('dados/idioma_en.json');
let D = null;
try { D = JSON.parse(bruto); } catch (e) { ok(false, 'dados/idioma_en.json abre: ' + e.message); }
ok(D && Object.keys(D).length > 400, `dicionário inglês com ${D ? Object.keys(D).length : 0} frases`);
const chaves = [...bruto.matchAll(/^"((?:[^"\\]|\\.)*)":/gm)].map((r) => r[1]);
const vistas = new Set(), repetidas = chaves.filter((k) => vistas.has(k) || !vistas.add(k));
ok(repetidas.length === 0, `nenhuma chave repetida no dicionário ${repetidas.slice(0, 3).join(' | ')}`);
const formato = /%[-+0-9.]*[sdf]/g;
const ruins = [];
for (const [pt, en] of Object.entries(D || {})) {
  if (pt.startsWith('_')) continue;
  if (typeof en !== 'string' || en === '') { ruins.push(pt + ' (vazio)'); continue; }
  const n = (pt.replaceAll('%%', '').match(formato) || []).length || new Set(pt.match(/\{\d+\}/g) || []).size; // %s/%d ou {1}..{n} (frase que o servidor monta)
  if (en.includes('{1}') || pt.includes('{1}')) { // ordem trocada: {1}..{n} só dos que existem
    const usa = [...en.matchAll(/\{(\d+)\}/g)].map((r) => +r[1]);
    if (usa.some((i) => i < 1 || i > n) || (pt.includes('{1}') && new Set(usa).size !== n)) ruins.push(pt);
  } else if (n !== (en.replaceAll('%%', '').match(formato) || []).length) ruins.push(pt);
}
ok(ruins.length === 0, `inglês com os mesmos %s/%d do português ${ruins.slice(0, 3).join(' | ')}`);
for (const k of ['Configurações', 'Mochila', 'Missões', 'Nível %d', 'Mestre Ivo · Resetar build', 'Títulos'])
  ok(D?.[k], `traduz "${k}" → "${D?.[k]}"`);
ok(D?.['Mestre Ivo · Resetar build']?.startsWith('Master Ivo'), 'nome próprio fica, título traduz (Mestre Ivo = Master Ivo)');

// ---------- títulos (André 2026-12-24: "os títulos aparecem em português quando jogo em inglês") ----------
{
  const { TITULOS } = await import('../../shared/dados.js');
  const faltam = [];
  for (const t of Object.values(TITULOS)) for (const f of ['nome', 'como', 'txt']) if (t[f] && !(t[f] in (D || {}))) faltam.push(t[f]);
  ok(faltam.length === 0, `todo título (nome, como ganhar e bônus) tem inglês ${faltam.slice(0, 3).join(' | ')}`);
  ok(/_enfeite\.search\(texto\)/.test(gd('idioma.gd')), 'título com enfeite de brilho (◆ nome ◆) traduz o nome');
}

// ---------- falas prontas dos amigos virtuais (André 2026-11-15: em inglês, o chat sem IA da Cecília vinha em português) ----------
{
  const { AMIGOS_VIRTUAIS } = await import('../../shared/dados.js');
  const faltam = new Set();
  const chave = (t) => { let n = 0; return t.replace(/\{[a-z]+\}/gi, () => '{' + ++n + '}'); };
  const pular = new Set(['assuntos', 'visual', 'aparencia', 'equip', 'nome', 'papel', 'conta', 'id', 'gosto', 'jeito', 'ficha', 'prompt', 'memoria', 'cerebro']);
  // repertório único (2026-11-18): {feminino|masculino} vira as duas frases, cada uma com o seu inglês
  const generos = (t) => (/\{[^{}|]*\|[^{}|]*\}/.test(t) ? ['f', 'm'].map((g) => t.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (m, f, mm) => (g === 'm' ? mm : f))) : [t]);
  const andar = (o) => { if (typeof o === 'string') { for (const o2 of generos(o)) if (/[a-zà-ú]/i.test(o2) && o2.includes(' ') && !(o2 in D) && !(chave(o2) in D)) faltam.add(o2); } else if (Array.isArray(o)) o.forEach(andar); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (!pular.has(k)) andar(v); };
  for (const A of AMIGOS_VIRTUAIS) for (const k of ['falas', 'falasColeta', 'falasTroca', 'falasEquip', 'chat', 'falasLeva']) andar(A?.[k]);
  ok(faltam.size === 0, `toda fala pronta da Cecília, do Dario e dos aventureiros tem inglês ${[...faltam].slice(0, 3).join(' | ')}`);
  ok(/begins_with\("a:"\)[\s\S]{0,200}Idioma\.frase\(texto\)/.test(gd('chat.gd')), 'chat: fala dos amigos virtuais sai no idioma do jogo');
}

// ---------- trava: texto novo em português precisa de inglês (André 2026-11-15: "joguei em inglês e várias janelas
// ainda vinham em português", ex.: a barrinha de criar dizia "Criando"). Três jeitos de escapar, os três travados aqui:
// 1) frase do jogo (.gd) sem chave no dicionário; 2) texto montado ("%s de %d", "a" + b) posto direto num Label/Button
// sem passar por Idioma (o Godot só traduz sozinho texto inteiro igual à chave); 3) aviso do servidor sem chave.
{
  const numerar = (t) => { let n = 0; return t.replaceAll('%%', '%').replace(/%[-+0-9.]*[sdf]/g, () => '{' + ++n + '}'); };
  const tem = (t) => t in D || numerar(t) in D || (t.includes('\n') && t.split('\n').every((l) => !l.trim() || l in D || numerar(l) in D));
  const PT = /[ãõçáéíóúâêôà]|\b(de|do|da|dos|das|para|com|não|você|seu|sua|uma|que|ao|no|na|em|pra|sem|aqui|toque|fale)\b/i;
  // fora da trava: abertura do APK (tem o inglês dela em inicio.gd), comandos de voz (palavras que o jogador fala),
  // logs de carregamento e o painel "Teste" de desempenho (só do André, números por quadro)
  const PULAR_ARQ = new Set(['inicio.gd', 'voz.gd', 'aquecer.gd', 'idioma.gd', 'lentidao.gd', 'robo_celular.gd', 'robo_ir.gd']); // robo_celular.gd: só o robô de teste lê (log e página /robo)
  const PULAR = new Set(['Cecília', 'Português', 'LOD das malhas', 'Resolução cheia 1.0x', 'Sem sombra', 'Sem grama', 'Resolução menor 0.45x',
    'Sem mato alto', 'Sem personagens', 'Sem limite de FPS', 'Sem interface', 'Herói sem animação', 'Sem monstros',
    '%s: %.0f FPS · física %.1f · lógica %.1f · espera %.1f ms', '%s: %.0f FPS · física %.1f · lógica %.1f · desenho %.1f · espera %.1f · placa %.1f ms']);
  const arqs = readdirSync(raiz + 'godot-prototipo').filter((x) => x.endsWith('.gd'));
  const faltam = [], montados = [];
  const semString = (x) => x.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  for (const f of arqs) {
    const L = gd(f).split('\n');
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      if (/^\s*#/.test(l) || /\b(print|printerr|push_warning|push_error)\(/.test(l)) continue;
      // 1) toda frase em português do jogo tem inglês
      if (!PULAR_ARQ.has(f)) for (const r of l.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) {
        if (semString(l.slice(0, r.index)).includes('#')) break;
        const t = r[1].replaceAll('\\"', '"').replaceAll('\\n', '\n').replaceAll('\\t', '\t');
        if (!/[A-Za-zÀ-ú]{2}/.test(t) || !PT.test(t) || /^(res|user):\/\//.test(t) || PULAR.has(t)) continue;
        if (!t.includes(' ') && !/[ãõçáéíóúâêôà]/i.test(t)) continue; // id/chave de uma palavra
        if (/^[\s,.;:·(]|[\s(]$/.test(t)) continue; // pedaço de frase montada (a frase inteira é que tem chave)
        if (/^[a-z_]+:/.test(t) || /^b[:^]/.test(t)) continue; // chave interna (guia "b:Só esta")
        if (!tem(t)) faltam.push(`${f}:${i + 1} ${JSON.stringify(t).slice(0, 90)}`);
      }
      // 2) texto montado direto no Label/Button/dica sem Idioma
      if (!/\.(text|tooltip_text|placeholder_text|dialog_text)\s*\+?=(?!=)/.test(semString(l).split('#')[0])) continue;
      let cmd = l, j = i;
      const aberto = (x) => { x = semString(x).split('#')[0]; return (x.match(/[([{]/g) || []).length - (x.match(/[)\]}]/g) || []).length; };
      while (aberto(cmd) > 0 && j + 1 < L.length) cmd += ' ' + L[++j].trim();
      const m = cmd.match(/\.(text|tooltip_text|placeholder_text|dialog_text)\s*(\+?=)(?!=)\s*(.*)$/);
      if (!m || /Idioma\.|\btr\(/.test(m[3]) || PULAR_ARQ.has(f)) continue;
      const e = m[3];
      const lits = [...e.replace(/(get|has)\("[^"]*"/g, '').matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((r) => r[1].replace(/\[\/?[a-z]+(=[^\]]*)?\]/g, '')).filter((x) => /[A-Za-zÀ-ú]{2}/.test(x) && !PULAR.has(x.replaceAll('\\n', '\n')));
      const codigo = semString(e).split('#')[0].trim();
      if (!lits.length || codigo === '""' || (m[2] === '=' && /^""\s+if\s+.*\s+else\s+""$/.test(codigo))) continue;
      montados.push(`${f}:${i + 1} ${cmd.trim().slice(0, 100)}`);
    }
  }
  ok(faltam.length === 0, `toda frase do jogo em português tem inglês em dados/idioma_en.json (${faltam.length} sem) ${faltam.slice(0, 4).join(' | ')}`);
  ok(montados.length === 0, `texto montado no Label/Button passa por Idioma (o Godot só traduz texto inteiro) ${montados.slice(0, 3).join(' | ')}`);
  // 3) avisos do servidor (shared/ e server/): a frase vem montada em português e o app traduz pelo modelo {1}
  const semAviso = [];
  const temSrv = (t) => tem(t) || t.split(/\n|; |\. |: |, | · /).every((p) => !/[a-zà-ú]{3}/i.test(p) || p in D || p + '.' in D || /^\{\d+\}$/.test(p.trim()));
  for (const dir of ['shared', 'server']) for (const f of readdirSync(raiz + dir).filter((x) => x.endsWith('.js'))) {
    const s = readFileSync(raiz + `${dir}/${f}`, 'utf8');
    for (const r of s.matchAll(/aviso\(\s*(?:[a-z.]+,\s*)?(['`])((?:\\.|(?!\1)[^\\])*)\1(\s*\+(?!\s*\())?/g)) {
      let n = 0;
      const t = r[2].replace(/\$\{(?:[^{}]|\{[^}]*\})*\}/g, () => '{' + ++n + '}') + (r[3] ? '{' + ++n + '}' : ''); // 'Falta ' + x = "Falta {1}"
      if (/\}\{/.test(t)) continue; // montado só de pedaços ("Retirou {1}{2}{3}"): cada pedaço tem a chave dele
      if (/[a-zà-ú]{3}/i.test(t) && !/\$\{/.test(r[2].replace(/\$\{(?:[^{}]|\{[^}]*\})*\}/g, '')) && !temSrv(t))
        semAviso.push(`${dir}/${f}:${s.slice(0, r.index).split('\n').length} ${t.slice(0, 70)}`);
    }
  }
  ok(semAviso.length === 0, `todo aviso do servidor tem inglês ${semAviso.slice(0, 3).join(' | ')}`);
  // a abertura do APK (inicio.gd) não carrega o idioma do jogo: o inglês dela mora nela
  const ini = gd('inicio.gd');
  const textosIni = [...ini.matchAll(/_texto\("([^"]+)"(?:\s+if[^,]+else\s+"([^"]+)")?,\s*"([^"%]*)"/g)].flatMap((r) => [r[1], r[2], r[3]]).filter(Boolean);
  const semIni = textosIni.filter((t) => !ini.includes(`"${t}": "`));
  ok(textosIni.length > 8 && semIni.length === 0, `abertura (atualização) em inglês: ${textosIni.length} frases ${semIni.slice(0, 3).join(' | ')}`);
  // casos que o André viu (2026-11-15)
  ok(/txt_fab\.text = Idioma\.t\(/.test(gd('construcao.gd')) && D['Criando'] === 'Crafting' && D['Destruindo'] && D['Evoluindo'], 'barrinha de criar: "Crafting Iron Bar · 2 of 3"');
  ok(/l\.text = Idioma\.frase\(nome\)/.test(gd('main.gd')), 'nome em cima do monstro e do NPC: "Magma Golem  Lv 28"');
  ok(/static func _refazer\(/.test(gd('idioma.gd')) && /_refazer\(\(arvore as SceneTree\)\.root\)/.test(gd('idioma.gd')), 'trocar o idioma no meio do jogo refaz os textos que já estão na tela');
}

// ---------- trava 2 (André 2026-12-01, jogando em English: o menu do Clã inteiro em português, "Agora: Parado", "Livre",
// "Me seguir", "Dar ordem", "Minério De Ferro"). A trava 1 só pegava frase com cara de português (acento, "de", "para");
// "Livre", "Dispensar", "Ver" e "Me seguir" passavam. Aqui o contrário: palavra que não aparece em nenhum inglês do
// dicionário é português. Vale para (a) texto direto de botão/rótulo/aviso no jogo, (b) status e falas que o servidor
// manda (o "Agora:" e o chat dos recrutas) e (c) nomes que o menu do Clã recebe prontos do servidor.
{
  const EN = new Set();
  for (const v of Object.values(D || {})) for (const w of String(v).replace(/"[^"]*"/g, ' ').toLowerCase().match(/[a-zà-ú']+/g) || []) EN.add(w);
  const numerar = (t) => { let n = 0; return t.replaceAll('%%', '%').replace(/%[-+0-9.]*[sdf]/g, () => '{' + ++n + '}'); };
  const pedacos = (t) => t.split(/\n|; |\. |: |, | · /);
  const DN = new Set(Object.keys(D || {}).map(numerar)); // "Fazendo %s" no dicionário vale para "Fazendo {1}" do servidor
  const tem = (t) => t in D || DN.has(numerar(t)) || (t[0].toUpperCase() + t.slice(1)) in D
    || pedacos(t).every((p) => !/[a-zà-ú]{3}/i.test(p) || p in D || DN.has(numerar(p)) || p + '.' in D || /^\s*\{\d+\}\s*$/.test(p));
  const pt = (t) => (t.replace(/%[-+0-9.]*[sdf]|\{\d+\}|\[[^\]]*\]/g, ' ').toLowerCase().match(/[a-zà-ú]+/g) || []).filter((w) => w.length > 1 && !EN.has(w));
  const PULAR_ARQ2 = new Set(['inicio.gd', 'voz.gd', 'aquecer.gd', 'idioma.gd', 'lentidao.gd', 'robo_celular.gd', 'robo_ir.gd']);
  const PULAR2 = new Set(['{1} cheio ({2}/{3})' /* Carrinho/Porão cheio têm chave */, 'hab%d', 'afundar', 'subir', 'evoluir', 'quanto', 'Idioma / Language', 'English']); // chave de ação/meta, não texto
  const UI = /(?:\b(?:botao|botao_acao|rotulo|titulo|Idioma\.frase|Idioma\.t|tr|confirmar|aviso|_avisar_motivo|avisar|dica)\(\s*|\.(?:text|tooltip_text|placeholder_text|dialog_text|title)\s*=\s*)"((?:[^"\\\n]|\\.)*)"/g;
  const semGd = [];
  for (const f of readdirSync(raiz + 'godot-prototipo').filter((x) => x.endsWith('.gd') && !PULAR_ARQ2.has(x))) {
    gd(f).split('\n').forEach((l, i) => {
      if (/^\s*#/.test(l)) return;
      for (const r of l.matchAll(UI)) {
        const t = r[1].replaceAll('\\n', '\n').replaceAll('\\"', '"');
        if (!/[a-zà-ú]{2}/i.test(t) || PULAR2.has(t) || /^[\s,.;:·(]|[\s(]$/.test(t) || tem(t) || !pt(t).length) continue;
        semGd.push(`${f}:${i + 1} ${JSON.stringify(t).slice(0, 70)}`);
      }
    });
  }
  ok(semGd.length === 0, `botão/rótulo/aviso do jogo com inglês (${semGd.length} sem) ${(process.env.TODOS ? semGd : semGd.slice(0, 4)).join(' | ')}`);
  // (b) o que o recruta está fazendo e o que ele fala (shared/): status "Agora:", ordem de pack, plantio, fazenda...
  const semSt = new Set();
  const modelo = (x) => { let n = 0; return x.replace(/\$\{(?:[^{}]|\{[^}]*\})*\}/g, () => '{' + ++n + '}'); };
  const olhar = (f, s, rx, maiuscula, base = 0) => {
    for (const r of s.matchAll(rx)) {
      const t = modelo(r[2]);
      if (!/[a-zà-ú]{3}/i.test(t) || PULAR2.has(t) || (maiuscula && !/^[A-ZÀ-Ú]/.test(t)) || /\$\{|^\{\d+\}$/.test(t) || tem(t) || !pt(t).length) continue;
      semSt.add(`${f}:${base + s.slice(0, r.index).split('\n').length} ${t.slice(0, 60)}`);
    }
  };
  const corpo = (s, nome) => { const i = s.indexOf('\n  ' + nome + '('); if (i < 0) return ['', 0]; let k = s.indexOf('{', s.indexOf(')', i)), n = 0, j = k; for (; j < s.length; j++) { if (s[j] === '{') n++; else if (s[j] === '}' && --n === 0) break; } return [s.slice(k, j), s.slice(0, k).split('\n').length - 1]; };
  for (const f of ['cla.js', 'amiga.js', 'jantar.js']) {
    const s = readFileSync(raiz + 'shared/' + f, 'utf8');
    olhar(f, s, /(?:\btxt:\s*|\b(?:avisa|st|fim|livre)\(\s*)(['`])((?:\\.|(?!\1)[^\\])*)\1/g, false);
    olhar(f, s, /\bavisarLiderRecruta\((?:[^'`()]|'[^']*'|\([^()]*\))*?,\s*(['`])((?:\\.|(?!\1)[^\\])*)\1\s*\)/g, false);
    for (const fn of ['fazendoRecruta', 'fazendoBotPainel']) { const [c, b] = corpo(s, fn); olhar(f, c, /(['`])((?:\\.|(?!\1)[^\\])*)\1/g, true, b); }
  }
  ok(semSt.size === 0, `status e falas dos recrutas com inglês (${semSt.size} sem) ${[...semSt].slice(0, process.env.TODOS ? 999 : 4).join(' | ')}`);
  // (c) nomes que o menu do Clã mostra como vêm do servidor
  const { CLA, PLANTIO } = await import('../../shared/dados.js');
  const { RECURSOS_CLA } = await import('../../shared/cla.js');
  const nomes = [...CLA.funcoes.map((F) => F.nome), ...Object.values(RECURSOS_CLA).map((R) => R.nome[0].toUpperCase() + R.nome.slice(1))];
  const semNome = nomes.filter((t) => !(t in D) && pt(t).length);
  ok(semNome.length === 0, `menu do Clã: funções e recursos com inglês ${semNome.join(' | ')}`);
  ok(!/str\(R\.nome\)\.capitalize\(\)/.test(gd('menu.gd')), 'menu do Clã: nome do recurso não vira "Minério De Ferro" (capitalize quebra a chave)');
  ok(!/Idioma\.frase\("Agora: %s" %/.test(gd('menu.gd')), 'menu do Clã: "Agora: %s" traduz o modelo, não a frase já montada');
}

// ---------- trava 3 (André 2026-12-25, varredura para o lançamento: aviso de reinício, "Nv 109" na cabeça dos recrutas, XP
// "2,83%", falas do jantar e da guerra, reputação e diário do clã em português). As travas 1 e 2 olham a frase inteira
// dentro de aviso(...); aqui entram: (a) as listas de falas prontas, (b) o aviso montado em pedaços (? :, +, `${}`), no
// servidor e no jogo: cada pedaço fixo precisa aparecer dentro de alguma chave do dicionário, (c) o texto desenhado direto
// na tela, que o Godot não traduz, e (d) nome e descrição dos dados exportados.
{
  const EN = new Set(), K = Object.keys(D || {});
  for (const v of Object.values(D || {})) for (const w of String(v).replace(/"[^"]*"/g, ' ').toLowerCase().match(/[a-zà-ú']+/g) || []) EN.add(w);
  const pt = (t) => (t.toLowerCase().match(/[a-zà-ú]+/g) || []).some((w) => w.length > 1 && !EN.has(w));
  const TODAS = K.map((k) => k.replaceAll('%%', '%').replace(/%[-+0-9.]*[sdf]|\{\d+\}/g, '\u0001')).join('\u0002').toLowerCase();
  const mostrar = (l) => l.slice(0, process.env.TODOS ? 999 : 4).join(' | ');
  // (a) falas prontas: lacuna com nome vira {1}, {2}... na ordem em que aparece
  const S = await import('../../shared/dados.js'), J = await import('../../shared/jantar-falas.js');
  const chave = (t) => { const v = []; return t.replace(/\{(\w+)\}/g, (_, k) => `{${(v.includes(k) ? v.indexOf(k) : v.push(k) - 1) + 1}}`); };
  const variantes = (t) => (/\{[^{}|]*\|[^{}|]*\}/.test(t) ? ['$1', '$2'].map((g) => t.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, g)) : [t]);
  const semFala = new Set();
  const andar = (o) => { if (typeof o === 'string') { for (const t of variantes(o)) if (/[a-zà-ú]{2}/i.test(t) && !(chave(t) in D) && !(t[0].toUpperCase() + t.slice(1) in D) && pt(t.replace(/\{\w+\}/g, ' '))) semFala.add(t); } else if (o && typeof o === 'object') Object.values(o).forEach(andar); };
  [J.JANTAR_FALAS, J.JANTAR_LUGARES, J.JANTAR_LACUNAS, S.FALAS_GUERRA, S.DUPLAS_GUERRA, S.ENCOMENDA?.falas, S.PACK_BOT?.falas].forEach((o, i) => { ok(o, `lista de falas ${i + 1} existe`); andar(o); });
  for (const j of J.JANTAR_FALAS.keys()) for (const tipo of ['abre', 'resp', 'comida', 'lider']) for (let i = 0; i < 40; i++) andar(J.falaJantar(j, tipo, { n: '{n}', l: '{l}', c: '{c}', r: '{r}', eu: '{eu}', b: '{b}', coisa: '{coisa}', lug: '{lug}', Lug: '{Lug}', em_lug: '{em_lug}', Em_lug: '{Em_lug}', de_lug: '{de_lug}' }, () => i / 40, true)); // "Obrigada", "sozinha"
  ok(semFala.size === 0, `falas do jantar, da guerra, da encomenda e do pack com inglês (${semFala.size} sem) ${mostrar([...semFala])}`);
  // (b) pedaços de aviso montado
  // textos fixos de um trecho de código: 'a', "b" e os pedaços de `...${}...` (também os de dentro do ${})
  const fixos = (c) => {
    const saida = [];
    const ler = (i, fim) => { // lê código até `fim`; devolve onde parou
      while (i < c.length && c[i] !== fim) {
        if (c[i] === "'" || c[i] === '"') { const q = c[i]; let t = ''; for (i++; i < c.length && c[i] !== q; i++) { if (c[i] === '\\') { t += c[++i] === 'n' ? '\n' : c[i]; } else t += c[i]; } saida.push(t); i++; }
        else if (c[i] === '`') { let t = ''; for (i++; i < c.length && c[i] !== '`'; i++) { if (c[i] === '\\') { t += c[++i] === 'n' ? '\n' : c[i]; } else if (c[i] === '$' && c[i + 1] === '{') { saida.push(t); t = ''; i = ler(i + 2, '}'); } else t += c[i]; } saida.push(t); i++; }
        else if (c[i] === '{') i = ler(i + 1, '}') + 1;
        else if (c[i] === '/' && c[i + 1] === '/') return c.length;
        else i++;
      }
      return i;
    };
    ler(0, null);
    return saida;
  };
  const falta = (t) => (/^[a-z_0-9]*$/.test(t) ? null : t.split(/\n|; |\. |: | · /).map((p) => p.trim().replace(/^[(.,;:·!]+\s*|\s*[(:·]+$/g, '')).find((p) => /[a-zà-ú]{3}/i.test(p) && pt(p) && !TODAS.includes(p.toLowerCase())));
  const soltos = [];
  for (const f of readdirSync(raiz + 'shared').filter((x) => x.endsWith('.js') && !/^keingeam|^leve|^dados\.js/.test(x)))
    readFileSync(raiz + 'shared/' + f, 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*\/\//.test(l) || !/\baviso\(|\btexto: |\blogCla\(|\banunciar(?:Tela)?\(|\bavisa\(/.test(l)) return;
      const p = fixos(l.slice(l.search(/\baviso\(|\btexto: |\blogCla\(|\banunciar(?:Tela)?\(|\bavisa\(/))).map(falta).find(Boolean);
      if (p) soltos.push(`${f}:${i + 1} ${p.slice(0, 60)}`);
    });
  ok(soltos.length === 0, `aviso do servidor montado em pedaços com inglês (${soltos.length} sem) ${mostrar(soltos)}`);
  // o mesmo no jogo: " · começa em %d s", "Zona de caça: " (a trava 1 pula o pedaço que começa ou acaba em espaço)
  const FORA = new Set(['inicio.gd', 'voz.gd', 'aquecer.gd', 'idioma.gd', 'lentidao.gd', 'robo_celular.gd', 'robo_ir.gd']);
  const pedacosGd = [];
  for (const f of readdirSync(raiz + 'godot-prototipo').filter((x) => x.endsWith('.gd') && !FORA.has(x)))
    gd(f).split('\n').forEach((l, i) => {
      if (/^\s*#/.test(l) || /\b(print|printerr|push_warning|push_error)\(|shader|begins_with|chamadas|trim_|\bms\b/.test(l)) return;
      for (const r of l.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) {
        if (l.slice(0, r.index).replace(/"(?:[^"\\]|\\.)*"/g, '""').includes('#')) break;
        const t = r[1].replaceAll('\\n', '\n').replaceAll('%%', '%').replace(/\[[^\]]*\]/g, ' ');
        if (!/^[\s,.;:·(]|[\s(]$/.test(t) || /[{}=;]|^\.\w|\(\?i\)|source_color|VINHETA|^Authorization|^Host: |sslip|Instance\)|^\w+\.\w+$/.test(t)) continue; // arquivo, código, rede
        if ([':roupao ', '\nTestando ', ' · lentas '].some((x) => t.startsWith(x.trimEnd()))) continue; // id de peça e painel de desempenho (só do André)
        const p = t.split(/%[-+0-9.]*[sdf]/).map(falta).find(Boolean);
        if (p) pedacosGd.push(`${f}:${i + 1} ${p.slice(0, 60)}`);
      }
    });
  ok(pedacosGd.length === 0, `texto do jogo montado em pedaços com inglês (${pedacosGd.length} sem) ${mostrar(pedacosGd)}`);
  // (c) texto desenhado direto na tela, número com vírgula e placa dos outros heróis
  const cru = [];
  for (const f of readdirSync(raiz + 'godot-prototipo').filter((x) => x.endsWith('.gd')))
    gd(f).split('\n').forEach((l, i) => {
      if (/^\s*#/.test(l)) return;
      if (/draw_string(?:_outline)?\([^"]*,\s*"[^"]*[A-Za-zÀ-ú]{3}/.test(l.replace(/Idioma\.(?:t|frase)\("[^"]*"\)/g, 'x')) || (/\.replace\("\.", ","\)/.test(l) && !/Idioma|return numero if/.test(l))) cru.push(`${f}:${i + 1} ${l.trim().slice(0, 70)}`);
    });
  ok(cru.length === 0, `texto desenhado e número com casa decimal no idioma do jogo ${mostrar(cru)}`);
  ok(/func _texto\(s: String[^\n]*\n\s*s = Idioma\.frase\(s\)/.test(gd('reinicio.gd')), 'aviso de reinício do servidor em inglês');
  ok(gd('online.gd').includes('Idioma.t("%s · Nv %d") %'), 'nome em cima dos outros heróis: "Ivo · Lv 109"');
  ok(gd('hud.gd').includes('registrar_aviso(t)') && /if sis:[^\n]*\n\s*texto = Idioma\.frase\(texto\)/.test(gd('chat.gd')), 'aba Sistema do chat guarda o aviso e mostra em inglês');
  // (d) nome e descrição dos dados que o jogo carrega
  const semDado = new Set();
  const MODELOS = K.filter((k) => /\{\d+\}/.test(k)).map((k) => new RegExp('^' + k.split(/\{\d+\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+?') + '$'));
  const temFrase = (v) => v in D || MODELOS.some((m) => m.test(v)) || (v.includes('. ') && v.split('. ').every((p) => temFrase(p) || p + '.' in D));
  const dado = (o) => { if (Array.isArray(o)) o.forEach(dado); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (typeof v !== 'string') dado(v); else if (['nome', 'desc', 'curto', 'txt'].includes(k) && v.includes(' ') && pt(v) && !temFrase(v) && !v.split(', ').every((p) => p in D || !pt(p) || /^[A-ZÀ-Ú]\S*$/.test(p))) semDado.add(v); } };
  for (const f of ['habilidades.json', 'mundo.json', 'dungeons.json']) dado(JSON.parse(gd('dados/' + f)));
  ok(semDado.size === 0, `nome e descrição dos dados com inglês (${semDado.size} sem) ${mostrar([...semDado])}`);
}

// ---------- Configurações > Idioma / Language ----------
const topo = gd('menu_topo.gd'), id = gd('idioma.gd');
ok(/func montar_config\(\)[\s\S]*?_idioma\(\)[\s\S]*?_qualidade_grafica\(\)/.test(topo), 'Configurações: linha Idioma / Language');
ok(id.includes('const LISTA := ["pt", "en"]'), 'só Português e English');
ok(/func bandeira\(/.test(id) && id.includes('"en"') && /Color\(0\.0, 0\.61, 0\.23\)/.test(id), 'bandeiras do Brasil e dos EUA desenhadas no jogo');
ok(id.includes('OS.get_locale_language() == "en"'), 'celular em inglês abre em English; senão Português');
ok(gd('main.gd').includes('Idioma.iniciar()'), 'main.gd carrega o idioma antes dos textos');
ok(gd('hud.gd').includes('aviso_txt = Idioma.frase(t)'), 'avisos (do jogo e do servidor) passam pelo inglês');

// ---------- sem IA (André 2026-12-23): nada de chave nem idioma da IA ----------
{ const idx = readFileSync(raiz + 'server/index.js', 'utf8'); ok(!idx.includes("ouvir('chaveIa'") && !existsSync(raiz + 'server/ia-amiga.js'), 'servidor sem a IA dos bots'); ok(!gd('menu_topo.gd').includes('_chave_ia') && !gd('amigos.gd').includes('Ativar conversa com IA'), 'app sem o botão da chave de IA'); }

// ---------- motor no Godot (opcional): frases montadas e várias linhas ----------
const godot = process.env.GODOT || '';
if (godot && existsSync(godot)) {
  let saida = '';
  try { saida = execFileSync(godot, ['--headless', '--path', 'godot-prototipo', '--script', '../ferramentas/testes/idioma-godot.gd'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 }); } catch (e) { saida = String(e.stdout || '') + String(e.stderr || ''); }
  const r = saida.match(/idioma: (\d+) ok, (\d+) falhas/);
  ok(r && +r[2] === 0 && +r[1] > 0 && !/SCRIPT ERROR/.test(saida), `frases montadas no Godot (${r ? r[0] : saida.slice(-300)})`);
  // o jogo inteiro aberto em English: cada janela, a mochila cheia, os NPCs, a barrinha de criar (idioma-telas.gd)
  let tela = '';
  try { tela = execFileSync(godot, ['--headless', '--path', 'godot-prototipo', '-s', '../ferramentas/testes/idioma-telas.gd'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 900000 }); } catch (e) { tela = String(e.stdout || '') + String(e.stderr || ''); }
  const fora = tela.split('\n').filter((l) => l.startsWith('ACHOU'));
  ok(/idioma-telas: \d+ textos/.test(tela) && fora.length === 0, `janelas do jogo sem texto no outro idioma (${fora.length}) ${fora.slice(0, 4).join(' | ')}`);
} else console.log('(sem Godot: pulando as frases montadas; GODOT=caminho para rodar)');
