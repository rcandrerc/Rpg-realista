// Painel do clã (André 2026-11-24: "um app só para administrar o clã... bem mais leve... no máximo um mapinha... quando eu
// deixasse ele aberto, os meus bots contariam como se eu estivesse online"). Página à parte, sem 3D: entra na sala do
// servidor como painel (sem corpo, server/index.js entrarPainel), pede a lista a cada 30 s e manda as ordens. Quem
// decide tudo é o servidor; a página só mostra e pede.
import { Client } from 'colyseus.js';
import { GOOGLE_CLIENT_ID } from '../../shared/conta.js';

const SERVIDOR_PARA_PAGES = 'wss://163-176-80-126.sslip.io'; // o mesmo do jogo (client/src/rede.js)
const SALA = 'clareira';
const A_CADA = 30000; // pede a lista a cada 30 s (com a página visível)

const $ = (id) => document.getElementById(id);
// há quanto tempo (André 2026-11-26: "adiciona nas msg a qtd minutos/hrs foi enviada"): ms = instante da mensagem ou de
// quando a linha do que o recruta faz mudou (fzT). '' sem hora
const haQuanto = (ms) => { if (!(ms > 0)) return ''; const s = Math.max(0, (Date.now() - ms) / 1000); return s < 60 ? 'agora há pouco' : s < 3600 ? `há ${Math.floor(s / 60)} min` : s < 86400 ? `há ${Math.floor(s / 3600)} h` : `há ${Math.floor(s / 86400)} d`; };
const duracao = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
const comHa = (txt, ms) => { const h = haQuanto(ms); return txt && h ? `${txt} · ${h}` : txt; };
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const ler = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const gravar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

function endereco() {
  if (location.hostname.endsWith('github.io')) return SERVIDOR_PARA_PAGES;
  const ws = location.protocol === 'https:' ? 'wss' : 'ws', porta = location.port === '5173' ? '2567' : location.port;
  return `${ws}://${location.hostname}${porta ? ':' + porta : ''}`;
}
// navegador antigo (tablet do André, 2026-11-24) não tem AbortSignal.timeout: o mesmo com AbortController
const prazo = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
// replaceChildren também é novo (Chrome 86): limpa do jeito antigo
const limpar = (e) => { while (e.firstChild) e.removeChild(e.firstChild); };
const http = () => endereco().replace(/^ws/, 'http');

function estado(txt, tipo = '') { const e = $('estado'); e.className = 'estado ' + tipo; e.lastElementChild.textContent = txt; }
let avisoT = 0;
// buffs e debuffs (André 2026-11-27, igual ao buffs.gd do jogo): ícone redondo pequeno, borda verde (bom), dourada (clã) ou
// vermelha (ruim) que vai encolhendo com o tempo que falta; tocar diz o que faz e quanto falta. O servidor manda
// [código, segundos que faltam (-1 = enquanto durar), valor, extra] (bfLeve em shared/leve.js)
const BF_ICONE = { cla: '🛡️', mesa: '🍲', banq: '🍖', xp2: '⭐', co: '🍲', escudo: '🔰', atordoa: '💫', congela: '❄️', derruba: '⤵️', lento: '⏳', vuln: '💔', sangra: '🩸', veneno: '🧪', queima: '🔥' };
const bfTotal = new Map();
const pctBf = (x) => `${Math.round(Math.abs(+x || 0) * 100)}%`;
function textoBuff([k, , v, x]) {
  const pilha = +v > 1 ? ` (x${v | 0})` : '';
  return ({ cla: [`Clã Nv ${v}`, `+${pctBf(x)} de XP e ouro dos monstros`], mesa: +v > 0 ? ['Bem alimentado', `+${pctBf(v)} de dano e XP`] : [+v > -0.2 ? 'Com fome' : 'Faminto', `-${pctBf(v)} de dano e XP`],
    banq: ['Banquete do clã', `+${pctBf(v)} de dano e XP`], xp2: ['Poção de XP', 'XP em dobro dos monstros'], co: [v, x || ''], escudo: ['Escudo', `Absorve ${v | 0} de dano`], atordoa: ['Atordoado', 'Não anda nem ataca'],
    congela: ['Congelado', 'Não anda nem ataca'], derruba: ['Derrubado', 'No chão: não anda nem ataca'], lento: ['Lento', `-${pctBf(v)} de velocidade`], vuln: ['Quebrado', `Leva +${pctBf(v)} de dano`],
    sangra: ['Sangrando', 'Perde vida a cada segundo' + pilha], veneno: ['Envenenado', 'Perde vida a cada segundo' + pilha], queima: ['Queimando', 'Perde vida a cada segundo' + pilha] })[k] || [k, ''];
}
function linhaBuffs(l, alvo) {
  const d = el('div', 'bfLeve'), agora = Date.now() / 1000;
  if (alvo) d.append(el('small', null, 'Alvo:'));
  for (const b of l) {
    const [k, falta, v] = b, bom = ['cla', 'co', 'escudo', 'banq', 'xp2'].includes(k) || (k === 'mesa' && +v > 0);
    const ch = `${k}|${Math.round(agora + falta)}`; if (falta > 0 && !bfTotal.has(ch)) { if (bfTotal.size > 200) bfTotal.clear(); bfTotal.set(ch, falta); }
    const frac = falta > 0 ? Math.max(0, Math.min(1, falta / (bfTotal.get(ch) || falta))) : 1, cor = k === 'cla' ? '#f9c252' : bom ? '#8cdb6b' : '#f5523d';
    const i = el('button', 'bf'); i.style.background = `conic-gradient(${cor} ${Math.round(frac * 360)}deg, ${cor}44 0)`;
    const mio = el('span'); if (k === 'co') { const im = el('img'); im.alt = ''; im.src = `painel-icones/${b[4]}.png`; im.onerror = () => { im.remove(); mio.textContent = BF_ICONE.co; }; mio.append(im); } else mio.textContent = BF_ICONE[k] || '✨';
    if (['sangra', 'veneno', 'queima'].includes(k) && +v > 1) i.append(el('b', null, String(v | 0)));
    i.prepend(mio);
    i.onclick = (e) => { e.stopPropagation(); const [t, o] = textoBuff(b); aviso(`${alvo ? 'Alvo: ' : ''}${t}${o ? ` · ${o}` : ''}${falta > 0 ? ` · ${falta >= 60 ? `${Math.floor(falta / 60)}:${String(Math.floor(falta % 60)).padStart(2, '0')}` : `${Math.ceil(falta)} s`}` : ''}`); };
    d.append(i);
  }
  return d;
}
function aviso(txt) { if (document.body.classList.contains('leveTela') && festaAviso(String(txt))) return; const a = $('aviso'); a.textContent = txt; a.hidden = false; const hud = document.body.classList.contains('leveTela') && $('jogarStatus'); a.style.top = hud ? Math.round(hud.getBoundingClientRect().bottom + 8) + 'px' : ''; clearTimeout(avisoT); avisoT = setTimeout(() => { a.hidden = true; }, 4000); } // jogo leve: o aviso fica logo abaixo do quadro de cima, em cima do mapa (André 2026-11-26)

// ---------- login (o mesmo do site do jogo: sessão guardada no aparelho, login com Google) ----------
async function sessaoValida() {
  const s = ler('sessao'); if (!s) return null;
  try {
    const r = await fetch(http() + '/conta/eu', { headers: { Authorization: 'Bearer ' + s }, signal: prazo(8000) });
    if (r.ok) return s;
    if (r.status === 401) gravar('sessao', null);
  } catch { return s; } // sem internet agora: tenta entrar na sala com ela mesmo
  return null;
}
function login() {
  $('entrar').hidden = false; $('cla').hidden = true; $('jogarAba').hidden = true;
  estado('Fora');
  return new Promise((pronto) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client?hl=pt-BR'; s.async = true;
    s.onerror = () => { $('entrarErro').textContent = 'Não abriu o login do Google. Confira a internet e recarregue.'; };
    s.onload = () => {
      const g = window.google.accounts.id;
      g.initialize({ client_id: GOOGLE_CLIENT_ID, ux_mode: 'popup', callback: async ({ credential }) => {
        $('entrarErro').textContent = 'Entrando…';
        try {
          const r = await fetch(http() + '/conta/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ credencial: credential, modo: 'entrar' }), signal: prazo(8000) });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.semConta ? 'Essa conta Google ainda não tem personagem. Crie no jogo primeiro.' : d.erro || 'O servidor recusou o login.');
          gravar('sessao', d.sessao);
          $('entrar').hidden = true; irAba(aba);
          pronto(d.sessao);
        } catch (e) { $('entrarErro').textContent = e.message === 'Failed to fetch' ? 'Servidor fora do ar. Tente de novo daqui a pouco.' : e.message; }
      } });
      g.renderButton($('botaoEntrar'), { theme: 'filled_black', size: 'large', shape: 'pill', locale: 'pt-BR', text: 'signin_with' });
      g.prompt();
    };
    document.head.appendChild(s);
  });
}

async function trocarConta() {
  try { if (leve.sala) sairLeve(); } catch { /* já fora */ }
  const s = sessao || ler('sessao');
  try { if (s) await fetch(http() + '/conta/sair', { method: 'POST', headers: { Authorization: 'Bearer ' + s }, signal: prazo(5000) }); } catch { /* sem internet: a sessão some só daqui */ }
  gravar('sessao', null); sessao = null;
  try { window.google?.accounts?.id?.disableAutoSelect(); } catch { /* sem Google carregado */ }
  location.reload(); // abre de novo no Entrar com Google (escolhe a conta)
}

// ---------- ligação com o servidor ----------
const cliente = new Client(endereco());
let leilaoInfo = null;
let sala = null, info = null, sessao = null, timer = 0, tentativas = 0, parado = false;

function ligar(s) {
  sala = s; tentativas = 0;
  estado('Online', 'on');
  s.onMessage('painel', (d) => { info = d; desenhar(); if (d.aviso) aviso(d.aviso); });
  s.onMessage('painelLeilao', (d) => { leilaoInfo = d; if (aba === 'leilao') desenharLeilao(!!leilaoTopo && leilaoTopo.isConnected); }); // a resposta só troca a lista (o campo da busca fica)
  s.onLeave((codigo) => {
    sala = null;
    if (codigo === 4001) { parado = true; estado('Aberto em outro lugar', 'caiu'); aviso('O painel foi aberto em outro aparelho ou aba.'); return; }
    if (codigo === 4003) { parado = true; estado('Fora'); return; }
    estado('Religando…', 'caiu');
    religar(s.reconnectionToken);
  });
}
async function entrar() {
  try { ligar(await cliente.joinOrCreate(SALA, { sessao, painel: true })); }
  catch (e) {
    if (e.code === 401) { gravar('sessao', null); sessao = await login(); return entrar(); }
    estado('Sem servidor', 'caiu');
    setTimeout(entrar, Math.min(60000, 3000 * 2 ** tentativas++));
  }
}
async function religar(token) {
  if (parado) return;
  try { ligar(await cliente.reconnect(token)); return; } catch { /* a sala fechou ou passou dos 20 s */ }
  entrar();
}
const pedir = (m) => { if (sala) sala.send('painel', m); };
function ciclo() { clearInterval(timer); timer = setInterval(() => { if (!document.hidden) pedir({ acao: 'ver' }); }, A_CADA); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pedir({ acao: 'ver' }); tela(); } });

// manter a tela ligada (opcional): com a tela apagada o navegador pode pausar a página e o servidor deixa de contar online
let trava = null;
async function tela() {
  const quer = ler('painelTela') === '1';
  try {
    if (quer && !trava && !document.hidden && navigator.wakeLock) { trava = await navigator.wakeLock.request('screen'); trava.addEventListener('release', () => { trava = null; }); }
    if (!quer && trava) { await trava.release(); trava = null; }
  } catch { trava = null; }
}

// ---------- desenho ----------
// versão leve completa (André 2026-11-26: "uma versão inteira do jogo... botar o painel do clã dentro do jogo"): a página
// abre no Jogo; 5 abas fixas embaixo (Jogo, Mochila, Clã, Missões, Mais). Leilão (só olhar), Clãs bot e Registro saíram
// da barra de cima e ficam no Mais (a barra de baixo acende o Mais enquanto estão abertas).
let aba = 'jogar';
$('mapaBots').onchange = (e) => { gravar('painelBots', e.target.checked ? '1' : null); desenhar(); };
const DO_MAIS = new Set(['leilao', 'bots', 'log', 'personagem', 'social', 'fazenda', 'aliados']);
function irAba(a) {
  aba = a;
  for (const o of $('abas').querySelectorAll('button')) o.classList.toggle('ativo', o.dataset.aba === a || (o.dataset.aba === 'mais' && DO_MAIS.has(a)));
  document.body.classList.toggle('abaCla', a === 'cla');
  $('cla').hidden = aba !== 'cla'; $('bots').hidden = aba !== 'bots'; $('log').hidden = aba !== 'log';
  $('leilaoAba').hidden = aba !== 'leilao'; if (aba === 'leilao') pedirLeilao();
  $('mochilaAba').hidden = aba !== 'mochila'; $('missoesAba').hidden = aba !== 'missoes'; $('maisAba').hidden = aba !== 'mais'; $('personagemAba').hidden = aba !== 'personagem'; $('socialAba').hidden = aba !== 'social'; $('aliadosAba').hidden = aba !== 'aliados'; if (aba === 'aliados') { leve.aliados = leve.aliados || null; mandar('aliados', { acao: 'ver' }); desenharAliados(); } $('fazendaAba').hidden = aba !== 'fazenda';
  // tela do jogo (André 2026-11-27: "a mochila abre pela frente do mapa, como no jogo normal"): no mundo, Mochila, Missões,
  // Clã, Fazenda, PvP e Mais abrem por cima do mapa; o mapa, a barra de cima e os golpes continuam ali
  const sobre = !!leve.sala && a !== 'jogar';
  document.body.classList.toggle('sobre', sobre); document.body.dataset.sobre = sobre ? a : '';
  $('jogarAba').hidden = aba !== 'jogar' && !sobre;
  if (aba !== 'jogar' && !sobre) document.body.classList.remove('leveTela');
  // a aba Mapa saiu (André 2026-11-25: "no jogar já tem o mapa... pode remover"): o mapa, os líderes bot e a legenda ficam no Jogar
  if (aba === 'jogar') { vista = null; leve.sujo = true; desenharJogar(); if (leve.sala) desenharMapa(); }
  if (aba === 'mochila') { leve.sujo = true; desenharMochila(); }
  const querMs = a === 'missoes' || a === 'personagem';
  if (querMs !== !!leve.msVer) { leve.msVer = querMs; mandar('leveMissoes', { ver: querMs }); } // a lista só vem com a aba aberta (Missões ou Personagem)
  if (leve.sala && (a === 'cla') !== !!leve.clVer) { leve.clVer = a === 'cla'; mandar('leveCla', { ver: leve.clVer }); } // aba Clã do leve: fundar, Recrutador e base (2026-12-01)
  if ((a === 'fazenda') !== !!leve.fzVer) { leve.fzVer = a === 'fazenda'; mandar('leveFazenda', { ver: leve.fzVer }); } // o terreno só vem com a aba aberta
  if (aba === 'missoes') desenharMissoes();
  if (aba === 'personagem') desenharPersonagem();
  if (aba === 'fazenda') desenharFazenda();
  if (aba === 'social') { mandar('amigo', { acao: 'lista' }); mandar('pvp', { acao: 'info' }); desenharSocial(); }
  if (aba === 'mais') desenharMais();
  if (leve.sala) barraTopo(); // a barra de cima acende o ícone da janela aberta
  scrollTo(0, 0);
  desenhar();
}
for (const b of $('abas').querySelectorAll('button')) b.onclick = () => irAba(b.dataset.aba);
$('fechaSobre').onclick = () => irAba('jogar'); // a janela por cima do mapa (tela do jogo): o ✕ volta ao mapa

function barra(rot, v, max, cor) {
  const d = el('div'); d.append(el('div', 'rot', `${rot} ${v}/${max}`));
  const b = el('div', 'barra'), i = el('b'); i.style.width = `${Math.max(0, Math.min(100, (v / (max || 1)) * 100))}%`; i.style.background = cor; b.append(i); d.append(b);
  return d;
}
const opcao = (v, t, sel) => { const o = el('option', null, t); o.value = v; if (sel) o.selected = true; return o; };

// moral (MORAL, André 2026-11-25), igual ao menu do clã do jogo: ícone da ordem ~N/h, seta (verde pra cima, amarela de
// lado, vermelha pra baixo) e o % que rende. Tocar explica.
const SETA = { cima: 'M8 1 15 9 10.5 9 10.5 15 5.5 15 5.5 9 1 9Z', baixo: 'M8 15 1 7 5.5 7 5.5 1 10.5 1 10.5 7 15 7Z', lado: 'M15 8 7 1 7 5.5 1 5.5 1 10.5 7 10.5 7 15Z' };
function moralTag(m) {
  const t = el('span', 'moral');
  // ícone da ordem com quanto pegou de verdade (pt.t) e, entre parênteses, quanto veio a mais/menos pelo rende (pt.x)
  // (André 2026-11-26: "coletou tantos e entre parênteses quanto a mais porque estava com 120 de moral"); ~N/h no toque
  const P = m.pt || (m.ph && { i: m.ph.i });
  if (P) { const i = el('img'); i.src = `painel-icones/${P.i}.png`; i.alt = ''; i.onerror = () => { i.remove(); }; t.append(i, el('span', 'ph', m.pt ? `${m.pt.t}${m.pt.x ? ` (${m.pt.x > 0 ? '+' : ''}${m.pt.x})` : ''}` : `~${m.ph.n}/h`)); }
  const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('viewBox', '0 0 16 16'); sv.setAttribute('class', 'seta');
  const pa = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pa.setAttribute('d', SETA[m.seta] || SETA.cima); pa.setAttribute('fill', m.cor || '#9ad86a'); sv.append(pa);
  const pc = el('b', null, `${m.re}%`); pc.style.color = m.cor || '';
  if (m.dia) { const sp = el('span', null, '|'); sp.style.opacity = '0.4'; sp.style.margin = '0 4px'; const mo = el('small', null, 'Moral'); mo.style.opacity = '0.75'; mo.style.marginRight = '2px'; t.append(sp, mo); } // moral do dia: separada do contador da ordem (André 2026-12-02)
  t.append(sv, pc);
  if (m.fm) { const f = el('img'); f.src = 'painel-icones/peixe_assado.png'; f.alt = ''; f.className = m.fm < 0 ? 'fome' : 'bem'; t.append(f); } // a comida mexe no %
  t.onclick = () => { // mesmo texto do _moral_texto do jogo (menu.gd)
    const sn = (v) => `${v > 0 ? '+' : ''}${v}`, p = m.pt, mn = p?.m | 0;
    const pre = p ? `Pegou ${p.t}${p.x ? ` (${sn(p.x)} pela comida)` : ''}${p.xp > 0 ? ` · +${p.xp} XP${p.xpx ? ` (${sn(p.xpx)} pela moral)` : ''}` : ''}${p.desde ? ` · desde a ordem: ${mn < 60 ? `${mn} min` : `${Math.floor(mn / 60)} h ${mn % 60} min`}` : ''}${m.ph ? ` · ~${m.ph.n}/h` : ''} · ` : '';
    aviso(`${pre}Moral ${m.ml} (${m.tr > 0 ? '+' : ''}${m.tr | 0} por hora)${'fm' in m ? ` · ${m.fn2}: ${sn(m.fm)}% (comida no Baú do Clã)` : ''} · rende ${m.re}% no grind${m.dia ? ' sozinho' : ''} (XP, ouro e o que o bicho solta). ${m.dia ? 'Cai grindando sozinho: chega a 0 com 3 h no dia. Volta a 100 à meia-noite; nada recupera antes. No seu time: XP normal. Coleta e profissão não usam moral: quem limita é o vigor (a ordem para nos 20%).' : 'Sobe: perto de você ou no seu time, Elogiar, Jantar. Desce: grindando ou caçando sozinho, cada hora mais rápido. Coleta e profissão não mexem na moral.'}`);
  };
  return t;
}
function cartaoMembro(m) {
  const c = el('div', 'card' + (m.on ? '' : ' fora') + (m.cheia ? ' cheio' : ''));
  const l = el('div', 'linha'), n = el('div', 'nome', m.nome);
  n.append(el('span', 'tag', m.tier)); if (m.dev) n.append(el('span', 'tag', 'devendo'));
  l.append(n, ...(m.re ? [moralTag(m)] : []), el('div', 'nv', `Nv ${m.nv}`)); c.append(l);
  if (m.cheia || m.mo) { // selo da mochila + Esvaziar desse recruta (André 2026-11-27: no lugar do botão geral, no jogo e no leve)
    const q = el('div', 'moch'), b = el('button', 'esv', 'Esvaziar');
    q.append(m.cheia ? el('span', 'tag cheio', 'Mochila cheia') : lugaresTag('Mochila', m.mo));
    b.onclick = () => { b.disabled = true; setTimeout(() => { b.disabled = false; }, 1500); pedir({ acao: 'esvaziar', id: m.id }); };
    if (m.on && !m.morto) q.append(b); c.append(q);
  }
  c.append(el('div', 'faz', m.on ? (m.morto ? 'Caído' : comHa(m.fz || '', m.fzT)) : 'Fora do mundo'));
  if (m.pt?.desde && m.fn?.k !== 'livre') { // igual ao texto_ganho do jogo (menu.gd): "Coletou 120 (+12 pela comida) · +900 XP (+90 pela moral) · desde a ordem: 3 h 20 min"
    const sn = (v) => `${v > 0 ? '+' : ''}${v}`, mn = m.pt.m | 0;
    const t = `${m.fn?.k === 'grind' ? `Derrotou ${m.pt.t} monstros` : `Coletou ${m.pt.t}`}${m.pt.x ? ` (${sn(m.pt.x)} pela comida)` : ''}${m.pt.xp > 0 ? ` · +${m.pt.xp} XP${m.pt.xpx ? ` (${sn(m.pt.xpx)} pela moral)` : ''}` : ''} · desde a ordem: ${mn < 60 ? `${mn} min` : `${Math.floor(mn / 60)} h ${mn % 60} min`}`;
    const sx = m.pt.xpx || 0; c.append(el('div', 'faz ganho' + (sx < 0 ? ' menos' : sx > 0 ? ' mais' : ''), t)); // cor igual ao cor_ganho do jogo
  }
  if (m.on) { const b = el('div', 'barras'); b.append(barra('Vida', m.hp, m.hpM, 'var(--hp)'), barra('Vigor', m.vg, m.vgM, 'var(--vg)')); c.append(b); }
  // ordem: as mesmas do painel do clã no jogo
  const o = el('div', 'ordem'), fn = el('select'), extra = el('select');
  for (const F of info.funcoes) fn.append(opcao(F.id, F.nome, (m.fn?.k || 'livre') === F.id));
  const montarExtra = () => {
    limpar(extra); extra.hidden = true;
    if (fn.value === 'recurso') { for (const R of info.recursos) extra.append(opcao(R.k, R.nome, m.fn?.r === R.k)); extra.hidden = false; }
    if (fn.value === 'fazenda') { extra.append(opcao('', 'Só colher e regar', !m.fn?.s)); for (const P of info.plantas) extra.append(opcao(P.k, `Plantar ${P.nome.toLowerCase()}`, m.fn?.s === P.k)); extra.hidden = false; }
    if (fn.value === 'arvores') { for (const T of info.arvores || []) extra.append(opcao(T.k, `${T.nome} (${T.h} h)`, m.fn?.s === T.k)); extra.hidden = false; } // planta até 10 e volta ao Livre
    if (fn.value === 'proteger') {
      if (info.jogo) extra.append(opcao('lider', 'Você', m.fn?.p === 'lider'));
      for (const x of info.m) if (x.id !== m.id) extra.append(opcao(x.id, x.nome, m.fn?.p === x.id));
      extra.hidden = false;
    }
  };
  fn.onchange = montarExtra; montarExtra();
  const ok = el('button', 'acao', 'Dar ordem');
  ok.onclick = () => {
    const f = { k: fn.value };
    if (f.k === 'recurso') f.r = extra.value; if ((f.k === 'fazenda' || f.k === 'arvores') && extra.value) f.s = extra.value; if (f.k === 'proteger') f.p = extra.value;
    if (f.k === 'proteger' && !f.p) return aviso('Escolha quem proteger');
    ok.disabled = true; setTimeout(() => { ok.disabled = false; }, 1000);
    pedir({ acao: 'funcao', id: m.id, fn: f });
  };
  o.append(fn, extra, ok); c.append(o);
  if (m.lv) { const e = el('button', 'acao', `Entregar no Baú (${m.lv})`); e.onclick = () => { e.disabled = true; setTimeout(() => { e.disabled = false; }, 1500); pedir({ acao: 'entregar', id: m.id }); }; c.append(e); } // leva agora o item da ordem
  return c;
}

// próximo nível do clã (André 2026-11-24: "o que precisa para o próximo nível e o que a gente tem... os símbolozinhos dos
// itens, nada de lista"): igual ao Melhorar clã do jogo, cada coisa é um ícone com tenho/preciso (verde quando já tem)
// o desenho de cada item (client/public/painel-icones, feitos por ferramentas/painel/icones-painel.py com os pintados do
// jogo); o que não tem pintura cai no parecido, como no jogo (progresso.gd icone_item), ou numa bolinha com a inicial
const parecido = (k) => (k.startsWith('barra_') ? 'barra_ferro' : k.startsWith('minerio_') ? 'minerio_ferro' : k.startsWith('semente_') ? 'semente' : null);
function desenhoItem(k, nome, cor) {
  if (k === 'lider') return el('span', 'nvb', 'Nv');
  const i = el('img'); i.alt = nome; i.loading = 'lazy'; i.src = `painel-icones/${k}.png`;
  i.onerror = () => { const p = parecido(k); if (p && !i.src.endsWith(`/${p}.png`)) { i.src = `painel-icones/${p}.png`; return; }
    const b = el('span', 'nvb', nome.slice(0, 2)); if (cor) b.style.color = cor; i.replaceWith(b); };
  return i;
}
const num = (v) => (v >= 10000 ? `${Math.floor(v / 1000)}k` : String(v));
function icone(k, nome, tem, precisa, cor) { // com tenho/preciso: borda verde quando já tem
  const d = el('div', 'ico' + (tem >= precisa ? ' ok' : '')), q = el('div', 'q');
  q.append(desenhoItem(k, nome, cor));
  d.title = nome; d.onclick = () => aviso(`${nome}: tem ${tem}, precisa ${precisa}`);
  d.append(q, el('small', null, `${num(Math.min(tem, precisa))}/${num(precisa)}`));
  return d;
}
function iconeQtd(it) { // só a quantidade (o Baú do Clã)
  const d = el('div', 'ico qtd'), q = el('div', 'q');
  q.append(desenhoItem(it.k, it.nome, it.cor));
  d.title = it.nome; d.onclick = () => aviso(`${it.nome}: ${it.n}`);
  d.append(q, el('small', null, num(it.n)));
  return d;
}
// "Mochila 40/60": perto de encher (80%+) fica laranja; cheio continua vermelho (tag cheio)
function lugaresTag(rot, [u, t]) { return el('span', 'tag' + (u >= t ? ' cheio' : u >= t * 0.8 ? ' quase' : ''), `${rot} ${u}/${t}`); }
function cartaoBau(itens, cheio, lug) {
  const c = el('div', 'card' + (cheio ? ' cheio' : '')), l = el('div', 'linha'), n = el('div', 'nome', 'Baú do Clã');
  if (cheio) n.append(el('span', 'tag cheio', 'Cheio'));
  l.append(n, el('div', 'nv', itens ? `${itens.length} tipos` : '')); c.append(l);
  if (lug) { const q = el('div', 'faz'); q.append(lugaresTag('Lugares', lug)); c.append(q); }
  if (!itens) { c.append(el('div', 'faz', 'Sem Baú do Clã: funde a base do clã ou crie um baú na construção.')); return c; }
  if (!itens.length) { c.append(el('div', 'faz', 'Vazio.')); return c; }
  const f = el('div', 'icones'); for (const it of itens) f.append(iconeQtd(it)); c.append(f);
  return c;
}
// Patente de Guerra (André 2026-11-26, shared/patente.js guerraInfo): igual à parte "Guerra do mês" do clã no jogo:
// placar Chama x Geada do mês e o escudo de cada um com o anel até a próxima patente (ícones, sem lista de texto)
const PATENTES = ['Recruta', 'Soldado', 'Cabo', 'Sargento', 'Tenente', 'Capitão', 'Comandante', 'Lenda'];
function escudoGuerra(o, raca, nome) {
  const d = el('div', 'ico pat'), r = 21, C = 2 * Math.PI * r, cor = raca === 'geada' ? '#73c7ff' : '#ff8c2b';
  d.innerHTML = `<svg viewBox="0 0 52 52" width="52" height="52"><circle cx="26" cy="26" r="${r}" fill="#0b0a09" stroke="#3d3326" stroke-width="4"/>`
    + (o.pct > 0 ? `<circle cx="26" cy="26" r="${r}" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(C * Math.min(1, o.pct)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 26 26)"/>` : '')
    + `<image href="painel-icones/patente/${raca === 'geada' ? 'geada' : 'chama'}_${o.i | 0}.png" x="11" y="11" width="30" height="30"/></svg>`;
  d.append(el('small', null, nome), el('small', 'apagado', `${o.a | 0} abates`));
  const i = o.i | 0, txt = i >= 7 ? 'Lenda · topo do mês' : `${PATENTES[i]} · ${Math.round((o.pct || 0) * 100)}% para ${PATENTES[i + 1]}`;
  d.onclick = () => aviso(`${nome}: ${txt} · ${o.a | 0} abates no mês`);
  return d;
}
function cartaoGuerra(G) {
  const c = el('div', 'card'), l = el('div', 'linha');
  l.append(el('div', 'nome', 'Guerra do mês'), el('div', 'nv', `Clã: ${G.cla | 0} abates`)); c.append(l);
  const p = el('div', 'placar');
  const lado = (r) => { const i = el('img'); i.src = `painel-icones/patente/${r}_3.png`; i.alt = r; return i; };
  p.append(lado('chama'), el('b', 'chama', String(G.r?.chama | 0)), el('span', null, 'x'), el('b', 'geada', String(G.r?.geada | 0)), lado('geada'));
  c.append(p);
  const f = el('div', 'icones');
  if (G.eu) f.append(escudoGuerra(G.eu, G.raca, 'Você'));
  for (const o of G.m || []) f.append(escudoGuerra(o, G.raca, o.nome));
  c.append(f, el('div', 'faz', 'Anel = quanto falta para a próxima patente. Dia 1º volta a Recruta e cada um ganha o prêmio da patente que pegou; o título da maior fica.'));
  return c;
}
function cartaoSobe(S) {
  const c = el('div', 'card'), l = el('div', 'linha');
  const pronto = S.nvLider >= S.lider && S.cofre >= S.ouro && S.itens.every((it) => it.tem >= it.n);
  l.append(el('div', 'nome', `Próximo nível: clã Nv ${S.nv}`), el('div', 'nv', pronto ? 'Pronto!' : '')); c.append(l);
  const f = el('div', 'icones');
  f.append(icone('lider', 'Nível do líder', S.nvLider, S.lider), icone('ouro', 'Ouro no cofre', S.cofre, S.ouro));
  for (const it of S.itens) f.append(icone(it.k, it.nome, it.tem, it.n));
  c.append(f);
  if (leve.sala) { // no mundo (jogo leve), como o menu do clã do jogo: o cofre (depositar/sacar) e Melhorar clã (teste 2026-12-03: no leve não dava)
    c.append(el('div', 'faz', `Cofre do clã: ${num(S.cofre)} de ouro`));
    const l2 = el('div', 'qtd-linha'), q = el('input'); q.type = 'number'; q.min = 1; q.inputMode = 'numeric'; q.value = Math.max(1, S.ouro - S.cofre); q.style.flex = '1';
    l2.append(q, bt('Depositar', () => { mandar('cla', { acao: 'depositar', ouro: q.value | 0 }); setTimeout(() => pedir({ acao: 'ver' }), 600); }), bt('Sacar', () => { mandar('cla', { acao: 'sacar', ouro: q.value | 0 }); setTimeout(() => pedir({ acao: 'ver' }), 600); }, true)); c.append(l2);
    if (pronto) { const b = el('div', 'bts'); b.append(bt(`⬆️ Melhorar clã para o Nv ${S.nv}`, () => { mandar('cla', { acao: 'melhorar' }); setTimeout(() => pedir({ acao: 'ver' }), 600); })); c.append(b); }
  }
  c.append(el('div', 'faz', pronto ? (leve.sala ? 'Tudo pronto: toque em Melhorar clã.' : 'Tudo pronto: suba o clã no jogo, no painel do Clã.') : 'Conta o Baú do Clã e a sua mochila. Toque num ícone para ver o nome.'));
  return c;
}

// ---------- Leilão (André 2026-11-24: "ver o leilão pelo próprio negócio"): só olhar. Comprar e anunciar continuam
// com o Otávio, no jogo (a regra de ir até a Casa do Comércio não muda). Cada anúncio é o ícone com o preço embaixo.
let leilaoTipo = '', leilaoOrdem = 'barato', leilaoTexto = '', leilaoT = 0;
const pedirLeilao = () => pedir({ acao: 'leilao', tipo: leilaoTipo || undefined, ordem: leilaoOrdem, texto: leilaoTexto.trim() || undefined });
// busca por parte do nome (André 2026-11-24): sem diferenciar maiúscula nem acento ("minerio" acha "Minério")
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const buscaUi = el('input'); buscaUi.type = 'search'; buscaUi.placeholder = 'Buscar item pelo nome'; buscaUi.className = 'busca';
buscaUi.oninput = () => { leilaoTexto = buscaUi.value; desenharLeilao(true); clearTimeout(leilaoT); leilaoT = setTimeout(pedirLeilao, 500); }; // filtra na hora, pede ao servidor depois de parar de digitar
const resta = (ms) => { const h = Math.max(0, Math.round(ms / 3600e3)); return h >= 1 ? `${h} h` : 'menos de 1 h'; };
function iconeAnuncio(a, agora) {
  const d = el('div', 'ico qtd preco'), q = el('div', 'q');
  if (a.cor) q.style.borderColor = a.cor;
  q.append(desenhoItem(a.item.k, a.nome || a.item.k, a.cor));
  if ((a.item.n | 0) > 1) q.append(el('b', null, num(a.item.n)));
  d.title = a.nome;
  d.onclick = () => aviso(`${a.item.n > 1 ? a.item.n + ' ' : ''}${a.nome}${a.rar ? ` (${a.rar})` : ''}${a.tomo != null ? ` (${['não precisa mais', 'dá para usar agora', 'vai precisar'][a.tomo]})` : ''} · ${a.preco} de ouro · ${a.casa ? 'da Casa' : a.vendedor}${a.casa ? '' : ` · acaba em ${resta(a.ate - agora)}`}`);
  d.append(q, el('small', null, num(a.preco)));
  return d;
}
let leilaoTopo = null;
function desenharLeilao(soLista = false) { // soLista: digitando na busca (o campo não sai da tela e o teclado não fecha)
  const raiz = $('leilaoAba');
  if (soLista && leilaoTopo) { while (raiz.lastChild !== leilaoTopo) raiz.removeChild(raiz.lastChild); return listaLeilao(raiz); }
  limpar(raiz);
  const top = leilaoTopo = el('div', 'card'), ch = el('div', 'chips');
  for (const [k, nome] of [['', 'Tudo'], ...Object.entries(leilaoInfo?.tipos || {})]) {
    const b = el('button', leilaoTipo === k ? 'ativo' : '', nome); b.onclick = () => { leilaoTipo = k; desenharLeilao(); pedirLeilao(); }; ch.append(b);
  }
  const ord = el('select'); for (const [v, t] of [['barato', 'Mais barato'], ['caro', 'Mais caro'], ['novo', 'Mais novo']]) ord.append(opcao(v, t, leilaoOrdem === v));
  ord.onchange = () => { leilaoOrdem = ord.value; pedirLeilao(); };
  const linha = el('div', 'ordem'); linha.append(ord);
  top.append(buscaUi, ch, linha, el('div', 'faz', 'Só para olhar: comprar e anunciar é com o Otávio, na Casa do Comércio. Toque num item para ver quem vende.'));
  raiz.append(top);
  listaLeilao(raiz);
}
function listaLeilao(raiz) {
  if (!leilaoInfo) { raiz.append(el('div', 'vazio', 'Carregando o leilão…')); return; }
  const agora = leilaoInfo.agora || Date.now();
  const meus = el('div', 'card'); meus.append(el('div', 'nome', 'Seus anúncios'));
  if (!leilaoInfo.meus.length) meus.append(el('div', 'faz', 'Nenhum agora.'));
  else { const f = el('div', 'icones'); for (const a of leilaoInfo.meus) f.append(iconeAnuncio(a, agora)); meus.append(f); }
  raiz.append(meus);
  const c = el('div', 'card'); c.append(el('div', 'nome', 'À venda'));
  const t = semAcento(leilaoTexto), lista = t ? leilaoInfo.lista.filter((a) => semAcento(a.nome).includes(t)) : leilaoInfo.lista;
  if (!lista.length) c.append(el('div', 'faz', 'Nada nessa busca.'));
  else { const f = el('div', 'icones'); for (const a of lista) f.append(iconeAnuncio(a, agora)); c.append(f); }
  raiz.append(c);
}

// ---------- avisos no celular (Web Push: server/push.js e public/painel-sw.js). Chrome do Android: funciona com a
// página fechada. iPhone: só com o painel posto na tela de início (Compartilhar > Adicionar à Tela de Início).
const podeAvisar = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const chaveBytes = (b64) => { const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4)); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
// o service worker fica num escopo só dele ('./painel-sw/'), então navigator.serviceWorker.ready NUNCA resolve nesta página
// (ela não está no escopo): era isso que travava o "ligar avisos" e nenhum aviso chegava (André 2026-11-25). Espera o
// próprio registro ficar ativo.
async function registroAvisos() {
  const reg = await navigator.serviceWorker.register('painel-sw.js', { scope: './painel-sw/' });
  if (reg.active) return reg;
  const w = reg.installing || reg.waiting;
  if (w) await new Promise((ok) => { const f = () => { if (w.state === 'activated' || w.state === 'redundant') ok(); }; w.addEventListener('statechange', f); f(); setTimeout(ok, 10e3); });
  return reg;
}
// ao abrir o painel: se o celular já tem os avisos ligados (permissão dada e assinatura no navegador) mas o servidor não
// sabe (assinatura perdida ou ligada pela versão que travava), manda de novo, sem perguntar nada
let avisosConferidos = false;
async function conferirAvisos() {
  if (avisosConferidos || !podeAvisar() || !info.push || info.push.on || Notification.permission !== 'granted') return;
  avisosConferidos = true;
  try {
    const reg = await registroAvisos();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(info.push.pub) });
    pedir({ acao: 'push', sub: sub.toJSON() });
  } catch { /* fica como está: o André liga pela caixinha */ }
}
async function ligarAvisos(ligar) {
  try {
    const reg = await registroAvisos();
    let sub = await reg.pushManager.getSubscription();
    if (!ligar) { if (sub) { pedir({ acao: 'push', sair: sub.endpoint }); await sub.unsubscribe(); } return; }
    if ((await Notification.requestPermission()) !== 'granted') return aviso('O navegador bloqueou os avisos. Libere em Configurações do site > Notificações.');
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(info.push.pub) });
    pedir({ acao: 'push', sub: sub.toJSON() });
  } catch (e) { aviso('Não deu para ligar os avisos neste navegador'); }
}
function opcaoAvisos() {
  const op = el('label', 'opc'), cx = el('input'); cx.type = 'checkbox';
  if (!podeAvisar() || !info.push) { op.append(document.createTextNode('Avisos no celular: este navegador não tem (no iPhone, ponha o painel na tela de início)')); return op; }
  cx.checked = !!info.push.on && Notification.permission === 'granted';
  conferirAvisos();
  cx.onchange = () => { cx.disabled = true; ligarAvisos(cx.checked).finally(() => { cx.disabled = false; }); };
  op.append(cx, document.createTextNode('Avisar no celular (recruta caiu, mochila ou baú cheio, venda no leilão)'));
  return op;
}

function desenharCla() {
  const raiz = $('cla'); limpar(raiz);
  const K = leve.sala && leve.ck; // no mundo (jogo leve): fundar, Recrutador e base, como o menu do clã do jogo
  if (K?.sem || (info.sem && !K)) { raiz.append(K ? cartaoFundar(K) : el('div', 'vazio', 'Você ainda não tem clã. Entre no mundo (aba Jogo) para fundar o seu.')); return; }
  if (info.sem) { raiz.append(cartaoRecrutador(K)); return; } // acabou de fundar: o painel do clã vem no próximo ver
  if (K && !K.sem) raiz.append(cartaoRecrutador(K));
  const t = el('div', 'card');
  if (info.vencida) t.append(el('div', 'nome', 'A semana dos recrutas venceu. Entre no jogo para pagar; até lá eles não trabalham pelo painel.'));
  t.append(el('div', 'sub', info.jogo ? 'Você está no jogo agora: as ordens vão direto para o seu herói.' : 'Com esta página aberta, seus recrutas contam como se você estivesse online.'));
  const op = el('label', 'opc'), cx = el('input'); cx.type = 'checkbox'; cx.checked = ler('painelTela') === '1';
  cx.onchange = () => { gravar('painelTela', cx.checked ? '1' : null); tela(); };
  op.append(cx, document.createTextNode('Manter a tela ligada (gasta mais bateria)')); t.append(op);
  t.append(opcaoAvisos());
  raiz.append(t);
  if (info.sobe) raiz.append(cartaoSobe(info.sobe));
  if (info.com?.length) { // com os recrutas, ainda vão para o Baú do Clã, igual ao jogo (o botão geral "Entregar tudo no Baú"
    // saiu, remoção aprovada pelo André 2026-11-27: fica o Entregar/Esvaziar de cada recruta)
    const c = el('div', 'card'), l = el('div', 'linha');
    l.append(el('div', 'nome', 'Com os recrutas (vão para o Baú do Clã)')); c.append(l);
    const f = el('div', 'icones'); for (const it of info.com) f.append(iconeQtd(it)); c.append(f); raiz.append(c);
  }
  if ('bau' in info) raiz.append(cartaoBau(info.bau, info.bauCheio, info.bauLug));
  if (info.gu) raiz.append(cartaoGuerra(info.gu)); // Patente de Guerra (André 2026-11-26)
  if (!info.m.length) raiz.append(el('div', 'vazio', 'Nenhum recruta ainda. Contrate no Recrutador (Sargento Bruno na Clareira, Sargenta Hela no Juncal).'));
  for (const m of info.m) raiz.append(cartaoMembro(m));
}

// ---------- Clã no jogo leve (2026-12-01): o que o menu do clã do jogo faz (menu.gd), com as mesmas mensagens 'cla'
// Sem clã: o nome e Fundar. Com clã: o Recrutador (só perto dele, como no jogo: os 3 candidatos de cada tier) e a base.
function cartaoFundar(K) {
  const c = el('div', 'card'); c.append(el('div', 'nome', '🛡️ Fundar o seu clã'));
  c.append(el('div', 'faz', 'Você vira o líder. Depois, no Recrutador (Sargento Bruno na Clareira, Sargenta Hela no Juncal), contrata os soldados.'));
  const n = el('input'); n.type = 'text'; n.maxLength = K.max || 18; n.placeholder = `Nome do clã (${K.min || 3} a ${K.max || 18} letras)`; n.className = 'busca';
  const b = el('button', 'acao', 'Fundar clã');
  b.onclick = () => { const t = n.value.trim(); if (t.length < (K.min || 3)) return aviso(`Nome do clã: de ${K.min || 3} a ${K.max || 18} letras`); mandar('cla', { acao: 'fundar', nome: t }); };
  c.append(n, b); return c;
}
function cartaoRecrutador(K) {
  const c = el('div', 'card'), l = el('div', 'linha');
  l.append(el('div', 'nome', `🛡️ ${K.n}`), el('div', 'nv', `Clã Nv ${K.nv} · ${K.membros}/${K.vagas} vagas`)); c.append(l);
  const ouro = leve.f?.eu?.[7] | 0;
  if (!K.vagas) c.append(el('div', 'faz', 'Clã Nv 1 ainda não tem vaga de recruta. Suba o clã para o Nv 2 (Melhorar clã, mais abaixo).')); // teste 2026-12-03: longe do Recrutador não dizia por que 0/0
  else if (!K.perto) c.append(el('div', 'faz', 'Para contratar, fale com o Recrutador: Sargento Bruno na Clareira ou Sargenta Hela no Juncal.'));
  else if (K.membros >= K.vagas) c.append(el('div', 'faz', !K.vagas ? 'Clã Nv 1 ainda não tem vaga de recruta. Suba o clã para o Nv 2.' : `Clã Nv ${K.nv}: ${K.vagas} vaga${K.vagas > 1 ? 's' : ''}. Melhore o clã para abrir outra.`)); // André 2026-12-03: Nv 1 = 0 vagas
  else c.append(el('div', 'faz', 'O Recrutador mostra 3 candidatos: escolha um.'));
  const bts = el('div', 'bts'); bts.style.flexWrap = 'wrap';
  for (const T of K.tiers || []) {
    const b = el('button', 'acao' + (K.perto ? '' : ' cinza')); b.style.flex = '1 1 30%'; b.style.minHeight = '48px';
    b.append(el('b', null, `${T.nome} Nv ${T.nv}`), el('br'), el('small', null, T.claNv > K.nv ? `clã Nv ${T.claNv}` : `${num(T.preco)} de ouro · ${T.sem}/semana`));
    b.disabled = !K.perto || K.membros >= K.vagas || T.claNv > K.nv || ouro < T.preco;
    b.onclick = () => mandar('cla', { acao: 'candidatos', tier: T.id });
    bts.append(b);
  }
  if (!K.perto) { const ir = el('button', 'acao cinza', '📍 Ir ao Recrutador'); ir.onclick = irRecrutador; bts.append(ir); }
  c.append(bts);
  if (!K.base) { const bb = el('button', 'acao', '🏰 Escolher o lugar da base'); bb.onclick = abrirMapaBase; c.append(el('div', 'faz', 'O clã ainda não tem base. Escolha no mapa onde ela fica (o líder funda).'), bb); }
  return c;
}
function irRecrutador() { // o Recrutador mais perto (o mesmo NPC do jogo)
  const F = leve.f, L = (leve.mapa?.npcs || []).filter((n) => /recrut/i.test(n.ic || '') || /recrut/i.test(n.cg || '') || /Sargent/.test(n.n));
  if (!F || !L.length) return aviso('Recrutador: Sargento Bruno na Clareira ou Sargenta Hela no Juncal.');
  L.sort((a, b) => Math.hypot(a.x - F.eu[0], a.z - F.eu[1]) - Math.hypot(b.x - F.eu[0], b.z - F.eu[1]));
  irLeve({ x: L[0].x, z: L[0].z, nome: L[0].n.split(',')[0] });
}
// os 3 candidatos (troca.gd mostrar_candidatos): nome, nível, a ficha, preço e semana; Contratar, Ver outros e Fechar
function janelaCandidatos(e) {
  document.querySelector('.janelaLeve.candidatos')?.remove();
  const fechar = () => document.querySelector('.janelaLeve.candidatos')?.remove();
  const corpo = [el('div', 'nome', `Candidatos a ${e.nome}: escolha um`)], ouro = leve.f?.eu?.[7] | 0;
  (e.l || []).forEach((r, i) => {
    const c = el('div', 'card'), l = el('div', 'linha'), F = r.ficha || {};
    l.append(el('b', null, `${r.g === 'f' ? '♀' : '♂'} ${r.nome}`), el('small', null, `Nv ${r.nv}`)); c.append(l);
    if (F.jeito) c.append(el('div', 'faz', `Jeito: ${F.jeito}`)); // a ficha do jogo (troca.gd ficha_ui)
    if (F.txt) { const q = el('div', 'faz', `"${F.txt}"`); q.style.opacity = '.7'; c.append(q); }
    const t = [F.estilo && `Preferência: ${F.estilo}`, F.gosto && `Gosta de: ${F.gosto}`].filter(Boolean).join('   '); if (t) c.append(el('div', 'faz', t));
    if (F.co != null) for (const [n, v, cor] of [['Coragem', F.co, '#eb734d'], ['Cuidado com o time', F.cu, '#73c773'], ['Gosto por magia', F.ca, '#8c99ff']]) {
      const h = el('div', 'linha'), b = el('div', 'barra'), i = el('b'); h.style.gap = '8px'; i.style.width = Math.round(Math.max(0, Math.min(1, v)) * 100) + '%'; i.style.background = cor; b.style.flex = '1'; b.append(i);
      const nn = el('small', null, n); nn.style.minWidth = '118px'; h.append(nn, b); c.append(h);
    }
    if (F.pts) c.append(el('small', null, `Pontos vão para: FOR ${F.pts.for | 0}% · INT ${F.pts.int | 0}% · VIT ${F.pts.vit | 0}%`));
    const b = el('button', 'acao', 'Contratar'); b.disabled = ouro < r.preco;
    c.append(el('div', 'faz', `${num(r.preco)} de ouro · ${r.sem}/semana`), b);
    b.onclick = () => { mandar('cla', { acao: 'recrutar', tier: e.tier, esc: i }); fechar(); };
    corpo.push(c);
  });
  const bts = el('div', 'bts'), o = el('button', 'acao cinza', 'Ver outros'), f = el('button', 'acao cinza', 'Fechar');
  o.onclick = () => mandar('cla', { acao: 'candidatos', tier: e.tier }); f.onclick = fechar; bts.append(o, f); corpo.push(bts);
  const j = janelaLeve(corpo); j.classList.add('candidatos'); j.onclick = (ev) => { if (ev.target === j) fechar(); };
  const cx = j.querySelector('.caixa'); cx.style.maxHeight = '86vh'; cx.style.overflowY = 'auto';
  document.body.append(j);
}
// o lugar da base (minimapa.gd abrir_base): o mapa geral com o verde onde cabe o MEIO da base (claBase do mundo.json do
// jogo, em painel-base.json), tirando o território da outra raça e o que fica perto das bases que já existem. Tocar marca
// (gruda no verde mais perto, até 24 px); o servidor confere (baseVer) e o contorno fica verde ou vermelho com o motivo
let mapaBase = null, baseDados = null;
async function abrirMapaBase() {
  if (!leve.sala || !leve.ck || leve.ck.sem) return;
  if (!baseDados) { try { baseDados = await (await fetch('painel-base.json')).json(); } catch { return aviso('Não deu para abrir o mapa da base agora. Tente de novo.'); } }
  const D = baseDados, minha = leve.ck.raca === 'geada' ? 1 : 0, outras = leve.ck.outras || [], cel = [];
  for (let i = 0; i + 2 < D.ok.length; i += 3) {
    const x = D.ok[i], z = D.ok[i + 1], t = D.ok[i + 2];
    if (t !== 2 && t !== minha) continue;
    if (outras.some(([a, b]) => Math.hypot(a - x, b - z) < D.distMin)) continue;
    cel.push(x, z);
  }
  abrirMapaGeral(true, true); painelLeve = '';
  mapaBase = { cel, alvo: null, resp: null, ok: false, motivo: '' };
  const F = leve.f; vista = limitar({ cx: F ? F.eu[0] : 0, cz: F ? F.eu[1] : 0, span: 600 });
  leve.sujo = true; desenharJogar(); desenharMapa(); animarJa();
}
function tocarBase(x, z, k) {
  const C = mapaBase.cel; let m = 24 * k, a = null;
  for (let i = 0; i < C.length; i += 2) { const d = Math.hypot(C[i] - x, C[i + 1] - z); if (d < m) { m = d; a = [C[i], C[i + 1]]; } }
  mapaBase.alvo = a || [Math.round(x), Math.round(z)]; mapaBase.ok = false; mapaBase.motivo = ''; mapaBase.resp = null;
  mandar('cla', { acao: 'baseVer', x: mapaBase.alvo[0], z: mapaBase.alvo[1] });
  leve.sujo = true; desenharJogar(); desenharMapa();
}
function respostaBase(e) {
  const B = mapaBase; if (!B?.alvo || Math.hypot(e.x - B.alvo[0], e.z - B.alvo[1]) > 0.6) return;
  B.resp = [e.x, e.z]; B.ok = !!e.ok; B.motivo = e.motivo || ''; leve.sujo = true; desenharJogar(); desenharMapa();
}
function desenharBase(g, P, W, span) {
  const D = baseDados, B = mapaBase, lado = Math.max(2, (D.passo / span) * W), C = B.cel;
  g.fillStyle = 'rgba(77,255,115,.42)';
  for (let i = 0; i < C.length; i += 2) { const [a, b] = P(C[i], C[i + 1]); if (a < -lado || b < -lado || a > W + lado || b > g.canvas.height + lado) continue; g.fillRect(a - lado / 2, b - lado / 2, lado, lado); }
  if (!B.alvo) return;
  const hc = (D.centroMax || 34) / 2, hl = (D.lote || 10) / 2, [x, z] = B.alvo, certo = !!B.resp;
  const cor = certo && B.ok ? '#4dff73' : certo ? '#ff594d' : '#ffe680';
  const rets = [[x - hc, z - hc, hc * 2]]; for (const [dx, dz] of D.lugares || []) rets.push([x + dx - hl, z + dz - hl, hl * 2]);
  for (const [a0, b0, t] of rets) { const [a, b] = P(a0, b0), lg = (t / span) * W; g.lineWidth = 4; g.strokeStyle = 'rgba(13,10,8,.8)'; g.strokeRect(a, b, lg, lg); g.lineWidth = 2; g.strokeStyle = cor; g.strokeRect(a, b, lg, lg); }
  const [pa, pb] = P(x, z); g.fillStyle = cor; g.beginPath(); g.arc(pa, pb, Math.max(4, W / 90), 0, 6.283); g.fill();
}

function desenharBots() {
  const raiz = $('bots'); limpar(raiz);
  for (const C of info.clas || []) {
    const c = el('div', 'card'), l = el('div', 'linha'), n = el('div', 'nome', C.n);
    n.append(el('span', 'tag', C.raca)); if (C.inimigo) n.append(el('span', 'tag', 'inimigo'));
    l.append(n, el('div', 'nv', `Clã Nv ${C.nv}`)); c.append(l);
    c.append(el('div', 'faz', `Líder: ${C.lider}${C.nvLider ? ` (Nv ${C.nvLider})` : ''}${C.fz ? ' · ' + C.fz : ''}`));
    for (const m of C.membros || []) c.append(el('div', 'faz', '• ' + m));
    raiz.append(c);
  }
}

function desenharLog() {
  const raiz = $('log'); limpar(raiz);
  const c = el('div', 'card log');
  if (!info.log?.length) c.append(el('div', 'vazio', 'Nada anotado ainda.'));
  for (const g of info.log || []) { const d = el('div'); d.append(el('small', null, new Date(g.t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })), document.createTextNode(g.txt)); c.append(d); }
  raiz.append(c);
}

// mapinha (André 2026-11-24: "um 2Dzão bem leve, só para ter uma noção" e "mais e menos, pra aproximar"): o mundo de cima
// num JPEG só (painel-mapa.jpg, ~85 KB, feito por ferramentas/painel/mapa-painel.py com as cores do mapa do jogo) e os
// pontos por cima. Zoom no + e −, arrastar com o dedo e pinça. Sem mexer, o quadro se ajusta a quem está no mundo.
const MUNDO = { x0: -560, z0: -540, w: 1524, h: 2044 }; // a grade do mundo (godot-prototipo/dados/mundo_grade.json): nx·passo, nz·passo
const ZOOM = { min: 12, max: 2200 }; // metros que cabem no lado do quadro
const fundoMapa = new Image(); fundoMapa.onload = () => { if (aba === 'jogar' && info) desenharMapa(); }; fundoMapa.src = 'painel-mapa.jpg';
// a Vila de hoje nítida por cima (o mesmo desenho do minimapa do jogo: ferramentas/painel/vila-painel.mjs), com a borda
// esfumada para casar com o fundo
const VILA = { x0: -64, z0: -146, tam: 412 }; // MAPA_CLAREIRA.minimapa (shared/dados.js)
let vilaMapa = null;
{ const im = new Image(); im.onload = () => {
  const c = document.createElement('canvas'), T = c.width = c.height = im.naturalWidth, g = c.getContext('2d'), b = T * 0.06;
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'destination-in';
  for (const [x0, y0, x1, y1] of [[0, 0, b, 0], [T, 0, T - b, 0], [0, 0, 0, b], [0, T, 0, T - b]]) {
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = gr; g.fillRect(0, 0, T, T);
  }
  vilaMapa = c; if (aba === 'jogar' && info) desenharMapa();
}; im.src = 'painel-vila.png'; }
let vista = null; // { cx, cz, span } quando a pessoa mexeu no mapa; null = ajusta sozinho
const limitar = (v) => { v.span = Math.max(ZOOM.min, Math.min(ZOOM.max, v.span)); v.cx = Math.max(MUNDO.x0, Math.min(MUNDO.x0 + MUNDO.w, v.cx)); v.cz = Math.max(MUNDO.z0, Math.min(MUNDO.z0 + MUNDO.h, v.cz)); return v; };
let quadro = null; // a vista do último desenho (para o zoom e o arrasto partirem dela)
// Jogar (André 2026-11-26: "o mapa ser um pouco mais próximo... quando eu aproximo e quero ir caminhando com ele, o mapa não
// anda junto"): o mapa segue o herói em qualquer zoom; + e − (e a pinça) só mudam o zoom de seguir. Arrastar com um dedo
// solta o mapa; tocar para andar (ou o centralizar) volta a seguir, no mesmo zoom. 2026-11-27: o zoom de andar virou o de perto
// (spanPerto) e o do mapa geral (spanGeral), logo abaixo
// na luta (André 2026-11-26: "o zoom no combate... me posicionar... noção da distância"): um zoom próprio, bem mais perto
// (padrão 28 m), também mudado pelo + e −; acabou a luta, volta ao zoom de andar
// 2026-11-27 (André: "quando eu tivesse em combate, o mapa aproximasse muito"): padrão 14 m (era 28), num lugar novo da memória
let spanLuta = (() => { try { return Number(localStorage.getItem('leveZoomLuta2')) || 14; } catch { return 14; } })();
const naLuta = () => !!(leve.f && (emLuta(leve.f.eu[6]) || bichoPerto()));
// tela do jogo (André 2026-11-27: "um 2D bem próximo... como se eu estivesse dentro do jogo"): a tela é a vista de perto
// (padrão 24 m); o mapa geral abre pelo minimapa (mapaGeral) com o zoom de andar e o Ir para
let spanPerto = (() => { try { return Number(localStorage.getItem('leveZoomPerto')) || 24; } catch { return 24; } })();
let mapaGeral = false;
let spanGeral = (() => { try { return Number(localStorage.getItem('leveZoomGeral')) || 500; } catch { return 500; } })(); // o mapa geral começa vendo a região (500 m)
const spanAgora = () => (mapaGeral ? spanGeral : naLuta() ? spanLuta : spanPerto);
// a tela do jogo (sem mapa geral, totem nem base abertos): a câmera segue o herói SEMPRE, em qualquer zoom (André 2026-12-03:
// "acabei de morrer porque não consegui ver onde tava indo, a câmera travou onde eu tinha dado zoom"); dedo só muda o zoom
const telaJogo = () => aba === 'jogar' && !mapaGeral && !mapaTotem && !mapaBase && !!leve.f;
const seguindo = () => (!vista || telaJogo()) && mundoVisivel() && leve.f;
const guardarZoom = (s) => {
  const v = Math.max(ZOOM.min, Math.min(ZOOM.max, s)), qual = mapaGeral ? 'leveZoomGeral' : naLuta() ? 'leveZoomLuta2' : 'leveZoomPerto';
  if (qual === 'leveZoomGeral') spanGeral = v; else if (qual === 'leveZoomLuta2') spanLuta = v; else spanPerto = Math.min(80, v); // de perto: até 80 m (mais que isso é o mapa geral)
  try { localStorage.setItem(qual, String(Math.round(qual === 'leveZoomPerto' ? spanPerto : v))); } catch { /* sem armazenamento */ }
};
const zoom = (f) => { if (!quadro) return; if (seguindo()) { vista = telaJogo() ? null : vista; guardarZoom(quadro.span * f); } else vista = limitar({ ...quadro, span: quadro.span * f }); desenharMapa(); };
$('mapaMais').onclick = () => zoom(1 / 1.6);
$('mapaMenos').onclick = () => zoom(1.6);
$('mapaCentro').onclick = () => { if (vista && aba === 'jogar') guardarZoom(vista.span); vista = null; desenharMapa(); }; // centralizar: segue no zoom que estava
{ // arrastar (um dedo ou o mouse) e pinça (dois dedos)
  const cv = $('mapa'), dedos = new Map(); let ini = null;
  const estado = () => { const p = [...dedos.values()]; return { p, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0, mx: p.reduce((s, o) => s + o.x, 0) / p.length, my: p.reduce((s, o) => s + o.y, 0) / p.length }; };
  const comecar = () => { ini = dedos.size && quadro ? { ...estado(), v: { ...quadro }, segue: !!(ini?.segue && dedos.size > 1) || seguindo() } : null; };
  let toque = null; // Jogar: toque curto no mapa = ir até lá
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture?.(e.pointerId); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); comecar(); toque = dedos.size === 1 ? { x: e.clientX, y: e.clientY, v: vista } : null; });
  cv.addEventListener('pointermove', (e) => {
    if (!dedos.has(e.pointerId) || !ini) return;
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const a = estado(), m = ini.v.span / cv.clientWidth; // metros por pixel da tela
    const span = a.p.length > 1 && ini.d > 0 && a.d > 0 ? ini.v.span * (ini.d / a.d) : ini.v.span;
    if (telaJogo()) { vista = null; if (a.p.length > 1) guardarZoom(span); } // tela do jogo: a pinça só muda o zoom e arrastar não tira a câmera do herói
    else if (ini.segue && a.p.length > 1) guardarZoom(span); // pinça seguindo o herói: só o zoom, o mapa continua com ele
    else vista = limitar({ cx: ini.v.cx - (a.mx - ini.mx) * m, cz: ini.v.cz - (a.my - ini.my) * m, span });
    desenharMapa();
  });
  const soltar = (e) => {
    if (e.type === 'pointerup' && toque && dedos.size === 1 && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 10 && mundoVisivel()) { vista = toque.v; tocarMapaLeve(e); if (!mapaTotem && !mapaBase) vista = null; } // andou: o mapa volta a seguir o herói (no zoom de seguir)
    toque = null; dedos.delete(e.pointerId); comecar();
  };
  cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.25 : 0.8); }, { passive: false });
}

// as mesmas cores do minimapa do jogo (godot-prototipo/minimapa.gd COR_BICHO, NOME_BICHO, COR_MINA)
const COR_BICHO = { puglin: '#b98cff', imp: '#ff8f45', lobo: '#a9d6ff', chefe: '#ff4a4a', golem: '#ff7a1a', maw: '#9cff5a', warrok: '#ffcc40' };
const NOME_BICHO = { puglin: 'Puglins', imp: 'Imps', lobo: 'Lobos', golem: 'Golens', maw: 'Maws' };
const COR_MINA = { cobre: '#d9822b', pedra: '#a39d92', ferro: '#8fa3bd', cristal: '#9a7cff' };
// ---------- o mundo de perto (André 2026-11-27: "um 2D bem próximo... como se eu estivesse dentro do jogo"; "quando eu
// aproximo demais, fica muito distorcido com esse mapa gigante"). O servidor manda a cena em volta do herói (cenaLeve em
// shared/leve.js); a página pinta uma vez num quadro (CENA_K px por metro) e só cola ele a cada desenho.
const CENA_K = 14;
const textura = (() => { // grama: pontinhos e fios curtos, uma vez só
  const c = document.createElement('canvas'), T = c.width = c.height = 192, g = c.getContext('2d');
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#808080'; g.fillRect(0, 0, T, T);
  for (let i = 0; i < 2600; i++) { const v = 90 + rnd() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.fillRect(rnd() * T, rnd() * T, 1 + rnd() * 2, 1 + rnd() * 2); }
  g.lineCap = 'round';
  for (let i = 0; i < 700; i++) { const x = rnd() * T, y = rnd() * T, v = rnd() < 0.5 ? 60 : 190; g.strokeStyle = `rgba(${v},${v},${v},.45)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 4, y - 2 - rnd() * 4); g.stroke(); }
  return c;
})();
const CHAO_COR = { g: [92, 136, 70], a: [212, 194, 148], r: [128, 120, 106], w: [86, 160, 182], W: [34, 82, 124] };
const semente = (x, z) => { let s = (Math.abs(Math.round(x * 73 + z * 191)) % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
function assarCena(cn) {
  const K = CENA_K, M = cn.n * cn.p, T = Math.round(M * K), c = document.createElement('canvas'); c.width = c.height = T;
  const g = c.getContext('2d'), Q = (x, z) => [(x - cn.x0) * K, (z - cn.z0) * K];
  // chão: um pixel por quadradinho, esticado e alisado (as bordas da água e da areia viram degradê)
  const pq = document.createElement('canvas'); pq.width = pq.height = cn.n; const pg = pq.getContext('2d'), im = pg.createImageData(cn.n, cn.n);
  const ma = document.createElement('canvas'); ma.width = ma.height = cn.n; const mg = ma.getContext('2d'), mi = mg.createImageData(cn.n, cn.n);
  for (let i = 0; i < cn.n * cn.n; i++) {
    const t = cn.t[i], cor = CHAO_COR[t] || CHAO_COR.g, luz = t === 'w' || t === 'W' ? 1 : 0.68 + (+cn.l[i] / 9) * 0.52;
    im.data.set([cor[0] * luz, cor[1] * luz, cor[2] * luz, 255], i * 4);
    mi.data.set([0, 0, 0, t === 'w' || t === 'W' ? 255 : 0], i * 4);
  }
  pg.putImageData(im, 0, 0); mg.putImageData(mi, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(pq, 0, 0, T, T);
  { // a textura da grama por cima (fora da água)
    const tx = document.createElement('canvas'); tx.width = tx.height = T; const tg = tx.getContext('2d');
    tg.fillStyle = tg.createPattern(textura, 'repeat'); tg.fillRect(0, 0, T, T);
    tg.globalCompositeOperation = 'destination-out'; tg.imageSmoothingEnabled = true; tg.drawImage(ma, 0, 0, T, T);
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.55; g.drawImage(tx, 0, 0); g.restore();
    // brilho da água: a beira mais clara
    g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.18; g.filter = 'blur(6px)'; g.drawImage(ma, 0, 0, T, T); g.restore();
  }
  // estradas: a borda escura, a terra batida e o meio gasto
  g.lineCap = 'round'; g.lineJoin = 'round';
  const tracar = (l) => { g.beginPath(); for (let k = 2; k < l.length; k += 2) { const [a, b] = Q(l[k], l[k + 1]); if (k === 2) g.moveTo(a, b); else g.lineTo(a, b); } };
  for (const l of cn.e) { tracar(l); g.strokeStyle = l[1] ? 'rgba(80,76,70,.55)' : 'rgba(78,58,34,.5)'; g.lineWidth = (l[0] + 0.7) * K; g.stroke(); }
  for (const l of cn.e) { tracar(l); g.strokeStyle = l[1] ? '#c9c3b6' : '#b4935f'; g.lineWidth = l[0] * K; g.stroke(); }
  for (const l of cn.e) { tracar(l); g.strokeStyle = l[1] ? 'rgba(255,255,255,.12)' : 'rgba(236,210,160,.28)'; g.lineWidth = l[0] * K * 0.42; g.stroke(); }
  if (cn.pr) { const [a, b] = Q(cn.pr[0], cn.pr[1]), r = cn.pr[2] * K; g.fillStyle = '#bdb4a0'; g.beginPath(); g.arc(a, b, r, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(70,62,50,.6)'; g.lineWidth = K * 0.3; g.stroke(); g.strokeStyle = 'rgba(70,62,50,.25)'; g.lineWidth = K * 0.08; for (let q = 0.35; q < 1; q += 0.22) { g.beginPath(); g.arc(a, b, r * q, 0, 6.283); g.stroke(); } }
  { // pedregulhos e gravetos soltos
    for (const [x, z, tipo] of cn.so) { const [a, b] = Q(x, z), rn = semente(x, z);
      if (tipo === 'galho') { g.strokeStyle = '#6b4a2a'; g.lineWidth = K * 0.12; const an = rn() * 6.28; g.beginPath(); g.moveTo(a - Math.cos(an) * K * 0.5, b - Math.sin(an) * K * 0.5); g.lineTo(a + Math.cos(an) * K * 0.5, b + Math.sin(an) * K * 0.5); g.stroke(); }
      else { g.fillStyle = '#9a958c'; g.beginPath(); g.ellipse(a, b, K * 0.28, K * 0.2, rn() * 3, 0, 6.283); g.fill(); } }
  }
  const sombra = (a, b, rx, ry) => { g.fillStyle = 'rgba(10,16,8,.28)'; g.beginPath(); g.ellipse(a + rx * 0.35, b + ry * 0.45, rx, ry, 0, 0, 6.283); g.fill(); };
  const pedra = (x, z, r, cor1, cor2) => { // uma pedra irregular, clara em cima à esquerda
    const [a, b] = Q(x, z), R = r * K, rn = semente(x, z), n = 7;
    sombra(a, b, R * 1.05, R * 0.9);
    g.beginPath(); for (let k = 0; k < n; k++) { const an = (k / n) * 6.283, q = R * (0.8 + rn() * 0.3); const p = [a + Math.cos(an) * q, b + Math.sin(an) * q]; if (k) g.lineTo(...p); else g.moveTo(...p); } g.closePath();
    const gr = g.createRadialGradient(a - R * 0.35, b - R * 0.4, R * 0.1, a, b, R * 1.1); gr.addColorStop(0, cor1); gr.addColorStop(1, cor2); g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(30,26,20,.55)'; g.lineWidth = Math.max(1, K * 0.06); g.stroke();
  };
  for (const [x, z, r] of cn.pe) pedra(x, z, Math.max(0.35, r), '#a8a196', '#5e594f');
  for (const [x, z, r, tipo, vazio] of cn.ve) {
    if (vazio) { const [a, b] = Q(x, z), rn = semente(x, z); g.fillStyle = '#7c766b'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(a + (rn() - 0.5) * r * K, b + (rn() - 0.5) * r * K, K * 0.15, 0, 6.283); g.fill(); } continue; }
    pedra(x, z, Math.max(0.6, r), '#9b958a', '#57524a');
    const [a, b] = Q(x, z), rn = semente(x + 1, z), cor = COR_MINA[tipo] || '#d9822b';
    for (let k = 0; k < 5; k++) { const px = a + (rn() - 0.5) * r * K, pz = b + (rn() - 0.5) * r * K, s = K * (0.12 + rn() * 0.12); g.fillStyle = cor; g.beginPath(); g.moveTo(px, pz - s * 1.6); g.lineTo(px + s, pz); g.lineTo(px, pz + s); g.lineTo(px - s, pz); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(px - s * 0.3, pz - s, s * 0.4, s * 0.5); }
  }
  // casas (telhado de duas águas), paredes das bases e peças dos terrenos: retângulos girados como no jogo
  for (const [x, z, co, se, hw, hd, tipo] of cn.ca) {
    const [a, b] = Q(x, z); g.save(); g.translate(a, b); g.transform(co, -se, se, co, 0, 0);
    const w = hw * K, d = hd * K;
    g.fillStyle = 'rgba(10,16,8,.3)'; g.fillRect(-w + K * 0.5, -d + K * 0.7, w * 2, d * 2);
    if (tipo === 0) { // telhado: a cumeeira no lado comprido, uma água no sol e a outra na sombra
      const lx = w >= d, cor = '#9a5236';
      g.fillStyle = '#5a4030'; g.fillRect(-w - K * 0.25, -d - K * 0.25, w * 2 + K * 0.5, d * 2 + K * 0.5);
      if (lx) { g.fillStyle = '#b5663f'; g.fillRect(-w, -d, w * 2, d); g.fillStyle = cor; g.fillRect(-w, 0, w * 2, d); }
      else { g.fillStyle = '#b5663f'; g.fillRect(-w, -d, w, d * 2); g.fillStyle = cor; g.fillRect(0, -d, w, d * 2); }
      g.strokeStyle = 'rgba(60,30,18,.35)'; g.lineWidth = Math.max(1, K * 0.06);
      for (let q = (lx ? -d : -w) + K * 0.45; q < (lx ? d : w); q += K * 0.45) { g.beginPath(); if (lx) { g.moveTo(-w, q); g.lineTo(w, q); } else { g.moveTo(q, -d); g.lineTo(q, d); } g.stroke(); }
      g.strokeStyle = '#e0a070'; g.lineWidth = K * 0.16; g.beginPath(); if (lx) { g.moveTo(-w, 0); g.lineTo(w, 0); } else { g.moveTo(0, -d); g.lineTo(0, d); } g.stroke();
    } else {
      g.fillStyle = tipo === 1 ? '#8a6a46' : '#a07c52'; g.fillRect(-w, -d, w * 2, d * 2);
      g.strokeStyle = 'rgba(40,26,14,.6)'; g.lineWidth = Math.max(1, K * 0.07); g.strokeRect(-w, -d, w * 2, d * 2);
      g.strokeStyle = 'rgba(40,26,14,.25)'; for (let q = -w + K * 0.4; q < w; q += K * 0.4) { g.beginPath(); g.moveTo(q, -d); g.lineTo(q, d); g.stroke(); }
    }
    g.restore();
  }
  // árvores: sombra, copa em bolotas com luz de cima à esquerda
  for (const [x, z, s] of cn.ar) {
    const [a, b] = Q(x, z), R = Math.max(1.2, 1.7 * s) * K, rn = semente(x, z);
    sombra(a, b, R, R * 0.8);
    const tons = rn() < 0.5 ? ['#2c5426', '#3f7433', '#5c9445'] : ['#2f4f22', '#46702f', '#6a9a48'];
    for (let k = 0; k < 6; k++) {
      const an = rn() * 6.28, q = R * 0.35 * rn(), rr = R * (0.45 + rn() * 0.25), px = a + Math.cos(an) * q, pz = b + Math.sin(an) * q;
      const gr = g.createRadialGradient(px - rr * 0.35, pz - rr * 0.4, rr * 0.1, px, pz, rr); gr.addColorStop(0, tons[2]); gr.addColorStop(0.6, tons[1]); gr.addColorStop(1, tons[0]);
      g.fillStyle = gr; g.beginPath(); g.arc(px, pz, rr, 0, 6.283); g.fill();
    }
  }
  // a borda esfumada, para casar com o mapa de longe quando o zoom abre
  g.globalCompositeOperation = 'destination-in'; const bd = T * 0.08;
  for (const [x0, y0, x1, y1] of [[0, 0, bd, 0], [T, 0, T - bd, 0], [0, 0, 0, bd], [0, T, 0, T - bd]]) { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = gr; g.fillRect(0, 0, T, T); }
  return c;
}
// movimento liso (André 2026-11-27: "parece FPS baixo"): a foto chega a cada 0,5 s (0,25 s com o joystick); entre uma e
// outra o herói, os bichos e a gente deslizam do lugar desenhado até o novo, a ~30 quadros por segundo (animarLeve)
const SUAVE = new Map(); let suaveDur = 500, animLeve = 0, animUlt = 0;
function suave(k, x, z) {
  const t = performance.now(); let o = SUAVE.get(k);
  const em = (q) => { const f = Math.min(1, (t - q.t) / suaveDur); return [q.ax + (q.bx - q.ax) * f, q.az + (q.bz - q.az) * f]; };
  if (!o) { o = { ax: x, az: z, bx: x, bz: z, t }; SUAVE.set(k, o); }
  else if (o.bx !== x || o.bz !== z) { const [cx, cz] = em(o), longe = Math.hypot(x - cx, z - cz) > 15; o.ax = longe ? x : cx; o.az = longe ? z : cz; o.bx = x; o.bz = z; o.t = t; }
  o.v = t; return em(o);
}
// efeitos da luta (fxLeve no servidor; André 2026-11-27: "não precisa ser bonito, só mostrar o que está acontecendo")
const FX = [];
const COR_EF = { g: '#f4fbff', a: '#ffe14a', l: '#9fd8ff' }; // bicho congelado, atordoado, lento (foto [6])
// cor do círculo de cada skill de área (o fx do servidor): gelo azul-claro, fogo laranja, lâmina branca, terra marrom, escudo azul
const COR_AREA = { meteoro: '255,120,30', anel: '120,230,120', vortice: '160,130,255', nova_gelo: '190,235,255', anel_chamas: '255,110,30', bola_fogo: '255,140,40', giro: '240,240,240', corte_duplo: '240,240,240', golpe_esmagador: '200,150,90', pisao_sismico: '200,150,90', escudo: '110,170,255' };
function fxChegou(l) {
  const t = performance.now();
  for (const f of l) {
    if (f[0] === 'x') { const p = FX.find((o) => o.f[0] === 'p' && o.f[7] === f[3]); if (p) { const [, x, z, vx, vz] = p.f, v = Math.hypot(vx, vz) || 1; p.vida = Math.min(p.vida, Math.hypot(f[1] - x, f[2] - z) / v); FX.push({ f: f[4] ? ['a', f[1], f[2], f[4], 'explosao'] : ['i', f[1], f[2]], t: p.t + p.vida * 1000 }); continue; } FX.push({ f: ['i', f[1], f[2]], t }); continue; }
    FX.push({ f, t, vida: f[0] === 'p' ? Math.min(f[5], 2.5) : 0 });
  }
  if (FX.length > 80) FX.splice(0, FX.length - 80);
}
function animarLeve() {
  if (!mundoVisivel() || !leve.f) { animLeve = 0; return; }
  const t = performance.now();
  if (t - animUlt >= 32) { animUlt = t; desenharMapa(); }
  let mexe = FX.length > 0 || naLuta() || !!mapaTotem || BALOES_FALA.size > 0 || Math.hypot(joyVet[0], joyVet[1]) > 0.15 || (heroiDesenho && leve.f && Math.hypot(heroiDesenho[0] - leve.f.eu[0], heroiDesenho[1] - leve.f.eu[1]) > 0.05); // balão de fala some aos poucos
  if (!mexe && !mapaGeral) for (const v of NPC_VIVO.values()) if (v.alvo) { mexe = true; break; } // NPC dando voltinha
  if (!mexe) for (const o of SUAVE.values()) if (t - o.t < suaveDur + 40) { mexe = true; break; }
  if (mexe) requestAnimationFrame(animarLeve); else animLeve = 0;
}
const animarJa = () => { if (!animLeve) { animLeve = 1; requestAnimationFrame(animarLeve); } };
function desenharFx(g, P, W, hx, hz) {
  const t = performance.now(), pxm = Math.abs(P(hx + 1, hz)[0] - P(hx, hz)[0]) || 1, fonte = Math.max(12, W / 26);
  for (let i = FX.length - 1; i >= 0; i--) {
    const o = FX[i], f = o.f, idade = (t - o.t) / 1000;
    if (idade < 0) continue; // impacto de projétil: espera a bolinha chegar
    const vida = f[0] === 'p' ? o.vida : f[0] === 'a' ? (f[4] === 'meteoro' ? 1.2 : f[4] === 'escudo' ? 1.0 : 0.7) : f[0] === 'i' || f[0] === 'r' ? 0.35 : f[0] === 's' ? 0.28 : f[0] === 't' ? 0.5 : f[0] === 'T' ? 1.8 : f[0] === 'N' ? 2.2 : 1.0;
    if (idade > vida) { FX.splice(i, 1); continue; }
    const k = idade / vida; g.save();
    if (f[0] === 'T') { // texto do drop: sobe e some
      const [a, b] = P(f[1], f[2]); g.globalAlpha = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25; g.textAlign = 'center'; g.lineWidth = Math.max(3, W / 160); g.strokeStyle = 'rgba(0,0,0,.85)';
      g.font = `800 ${Math.round(fonte * 0.9)}px system-ui,sans-serif`; const y = b - pxm * 1.4 - k * pxm * 1.2 + f[5] * fonte * 1.05;
      g.fillStyle = f[4]; g.strokeText(f[3], a, y); g.fillText(f[3], a, y);
    } else if (f[0] === 'N') { // subiu de nível: dois anéis dourados abrindo em volta do herói e "Nível N!"
      const [a, b] = P(hx, hz); for (const q of [0, 0.25]) { const kk = Math.max(0, Math.min(1, (k - q) / 0.6)); if (!kk || kk >= 1) continue; g.globalAlpha = 1 - kk; g.strokeStyle = '#ffd36b'; g.shadowColor = '#ffb020'; g.shadowBlur = W / 30; g.lineWidth = Math.max(3, W / 90); g.beginPath(); g.arc(a, b, pxm * (0.5 + kk * 3), 0, 6.283); g.stroke(); }
      g.shadowBlur = 0; g.globalAlpha = k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2; g.textAlign = 'center'; g.font = `900 ${Math.round(fonte * 1.6)}px system-ui,sans-serif`; g.lineWidth = Math.max(4, W / 110); g.strokeStyle = 'rgba(40,20,0,.9)'; g.fillStyle = '#ffe08a';
      const y = b - pxm * 2.2 - k * pxm; g.strokeText(`Nível ${f[1]}!`, a, y); g.fillText(`Nível ${f[1]}!`, a, y);
    } else if (f[0] === 'd' || f[0] === 'c' || f[0] === 'e') { // número do dano (vermelho em mim, amarelo crítico), cura verde, esquiva
      const [a, b] = P(f[1], f[2]); g.globalAlpha = 1 - k * k; g.textAlign = 'center'; g.lineWidth = Math.max(3, W / 160); g.strokeStyle = 'rgba(0,0,0,.85)';
      g.font = `800 ${Math.round(fonte * (f[4] ? 1.35 : 1))}px system-ui,sans-serif`;
      const txt = f[0] === 'd' ? (f[3] ? String(f[3]) : 'bloqueou') : f[0] === 'c' ? `+${f[3]}` : 'esquivou', y = b - pxm * (1.2 + k * 1.6);
      g.fillStyle = f[0] === 'c' ? '#7dff7a' : f[0] === 'e' ? '#e8e8e8' : f[5] ? '#ff4a3a' : f[4] ? '#ffd23a' : '#ffffff';
      g.strokeText(txt, a, y); g.fillText(txt, a, y);
    } else if (f[0] === 'a') { // área (meteoro, explosão, anel, vórtice): o círculo de quanto pega
      const [a, b] = P(f[1], f[2]), r = f[3] * pxm, cor = COR_AREA[f[4]] || '255,180,60';
      g.globalAlpha = 1 - k; g.fillStyle = `rgba(${cor},.28)`; g.strokeStyle = `rgba(${cor},.95)`; g.lineWidth = Math.max(2, W / 150);
      g.beginPath(); g.arc(a, b, r * (f[4] === 'vortice' ? 1 - k * 0.5 : 0.6 + 0.4 * Math.min(1, k * 3)), 0, 6.283); g.fill(); g.stroke();
    } else if (f[0] === 'r') { // Raio em Cadeia: um risco em zigue-zague de quem soltou até o bicho
      const [a0, b0] = P(f[3], f[4]), [a1, b1] = P(f[1], f[2]), n = 6, dx = a1 - a0, dy = b1 - b0, L = Math.hypot(dx, dy) || 1;
      g.globalAlpha = 1 - k; g.strokeStyle = '#fff6a0'; g.shadowColor = '#7fd0ff'; g.shadowBlur = 8; g.lineWidth = Math.max(2, W / 170); g.lineJoin = 'round';
      g.beginPath(); g.moveTo(a0, b0);
      for (let q = 1; q < n; q++) { const s2 = (q % 2 ? 1 : -1) * pxm * 0.35; g.lineTo(a0 + (dx * q) / n - (dy / L) * s2, b0 + (dy * q) / n + (dx / L) * s2); }
      g.lineTo(a1, b1); g.stroke();
    } else if (f[0] === 't') { // Salto Arcano: um anel some onde estava e outro abre onde chegou
      const [a0, b0] = P(f[3], f[4]), [a1, b1] = P(f[1], f[2]); g.globalAlpha = 1 - k; g.strokeStyle = '#b9a6ff'; g.lineWidth = Math.max(2, W / 170);
      g.beginPath(); g.arc(a0, b0, pxm * 0.8 * (1 - k), 0, 6.283); g.stroke(); g.beginPath(); g.arc(a1, b1, pxm * (0.3 + k), 0, 6.283); g.stroke();
      g.setLineDash([W / 120, W / 160]); g.globalAlpha = 0.5 * (1 - k); g.beginPath(); g.moveTo(a0, b0); g.lineTo(a1, b1); g.stroke();
    } else if (f[0] === 'i') { const [a, b] = P(f[1], f[2]); g.globalAlpha = 1 - k; g.strokeStyle = '#ffe08a'; g.lineWidth = Math.max(2, W / 170); g.beginPath(); g.arc(a, b, pxm * (0.4 + k * 0.9), 0, 6.283); g.stroke(); }
    else if (f[0] === 'p') { // projétil: a bolinha voando na cor da skill
      const [a, b] = P(f[1] + f[3] * idade, f[2] + f[4] * idade), c = '#' + (f[6] | 0).toString(16).padStart(6, '0'), [a0, b0] = P(f[1] + f[3] * Math.max(0, idade - 0.08), f[2] + f[4] * Math.max(0, idade - 0.08));
      g.strokeStyle = c; g.globalAlpha = 0.6; g.lineWidth = pxm * 0.35; g.lineCap = 'round'; g.beginPath(); g.moveTo(a0, b0); g.lineTo(a, b); g.stroke();
      g.globalAlpha = 1; g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, W / 400); g.beginPath(); g.arc(a, b, Math.max(3, pxm * 0.3), 0, 6.283); g.fill(); g.stroke();
    } else if (f[0] === 's') { // o corte da espada na frente do herói (alcance do básico, 3,2 m)
      const [a, b] = P(hx, hz), r = 3.2 * pxm, ang = Math.atan2(Math.cos(f[1]), Math.sin(f[1])), ab = 1.1, dir = f[2] ? -1 : 1; // golpes alternam o lado do corte
      g.globalAlpha = 0.85 * (1 - k); g.fillStyle = 'rgba(255,255,255,.35)'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, W / 140);
      g.beginPath(); g.moveTo(a, b); g.arc(a, b, r, ang - ab, ang + ab); g.closePath(); g.fill();
      g.beginPath(); g.arc(a, b, r, dir > 0 ? ang - ab : ang + ab - 2 * ab * Math.min(1, k * 2.5), dir > 0 ? ang - ab + 2 * ab * Math.min(1, k * 2.5) : ang + ab); g.stroke();
    }
    g.restore();
  }
}
// gente e bichos de perto (2026-12-01, "o mais próximo do 3D"): em vez da bolinha, um boneco visto de cima, virado para
// onde anda (o herói, para a frente que o servidor manda), com os pés alternando enquanto anda; bicho com corpo, orelhas e
// olhos, e a barrinha de vida quando apanhou (como a vida em cima do monstro no jogo, vida_npc.gd). Só desenho.
const tipoBicho = (n) => { n = (n || '').toLowerCase(); return /puglin/.test(n) ? 'puglin' : /imp/.test(n) ? 'imp' : /lobo/.test(n) ? 'lobo' : /golem|golen/.test(n) ? 'golem' : /maw/.test(n) ? 'maw' : /warrok/.test(n) ? 'warrok' : ''; };
function rumoSuave(k, ry) {
  const o = SUAVE.get(k); if (!o) return { ang: ry ?? 0, anda: false, fase: 0 };
  const t = performance.now(), dx = o.bx - o.ax, dz = o.bz - o.az, d = Math.hypot(dx, dz), anda = d > 0.08 && t - o.t < suaveDur + 120;
  if (anda) o.ang = Math.atan2(dx, dz);
  o.fase = (o.fase || 0) + (anda ? Math.min(0.5, (t - (o.ft || t)) / 1000 * 11) : 0); o.ft = t;
  return { ang: ry ?? o.ang ?? 0, anda, fase: o.fase };
}
// NPCs vivos (vida_npc.gd, só enfeite como no jogo): a até 25 m do herói dão voltinhas de até 2,4 m em volta da casa e
// param um pouco; quem fica atrás de balcão (loja, leilão, pack) não sai do lugar; herói a menos de 5 m, o NPC volta
// para a casa e fica ali (as lojas e conversas contam da casa, no servidor)
const NPC_VIVO = new Map(), NPC_PARADOS = new Set(['loja', 'compra', 'leilao', 'guilda', 'pack', 'mural', 'totem']);
function npcVivo(L, hx, hz) {
  const t = performance.now() / 1000; let v = NPC_VIVO.get(L.id || L.n);
  if (!v) { v = { x: L.x, z: L.z, ang: 0, fase: 0, alvo: null, ate: t + Math.random() * 4, t }; NPC_VIVO.set(L.id || L.n, v); }
  const dt = Math.min(0.1, t - v.t); v.t = t;
  const dh = Math.hypot(hx - L.x, hz - L.z), casa = { x: L.x, z: L.z };
  if (NPC_PARADOS.has(L.f) || NPC_PARADOS.has(L.ic) || dh > 25) v.alvo = dh > 25 ? casa : null;
  else if (dh < 5 || (v.voltando && dh < 6.5)) { v.alvo = casa; v.voltando = true; }
  else { v.voltando = false; if (!v.alvo && t > v.ate) { const a = Math.random() * 6.283, r = 0.8 + Math.random() * 1.6; v.alvo = { x: L.x + Math.sin(a) * r, z: L.z + Math.cos(a) * r }; } }
  let anda = false;
  if (v.alvo) {
    const dx = v.alvo.x - v.x, dz = v.alvo.z - v.z, d = Math.hypot(dx, dz), vel = v.voltando ? 1.6 : 1.15;
    if (d < 0.05) { v.x = v.alvo.x; v.z = v.alvo.z; v.alvo = null; v.ate = t + 2 + Math.random() * 4; if (Math.hypot(v.x - L.x, v.z - L.z) < 0.05) v.ang = 0; }
    else { const k = Math.min(1, vel * dt / d); v.x += dx * k; v.z += dz * k; v.ang = Math.atan2(dx, dz); v.fase += dt * 9; anda = true; }
  }
  return { x: v.x, z: v.z, ang: v.ang, anda, fase: v.fase };
}
const BALOES_FALA = new Map(); // id de quem falou -> { texto, t }
function desenharBalaoFala(g, a, b, txt, W, fonte, alfa) {
  const f = Math.round(fonte * 1.05), larg = W * 0.42, pad = f * 0.55;
  g.save(); g.globalAlpha = Math.max(0, alfa); g.font = `600 ${f}px system-ui,sans-serif`; g.textAlign = 'left';
  const linhas = []; let l = '';
  for (const p of txt.split(' ')) { const t = l ? l + ' ' + p : p; if (g.measureText(t).width > larg && l) { linhas.push(l); l = p; } else l = t; } if (l) linhas.push(l);
  const L = linhas.slice(0, 3), w = Math.max(...L.map((o) => g.measureText(o).width)) + pad * 2, h = L.length * f * 1.2 + pad * 1.2, x = Math.max(4, Math.min(W - w - 4, a - w / 2)), y = b - h - f * 0.7;
  g.fillStyle = '#f6ecd6'; g.strokeStyle = '#7a5a2c'; g.lineWidth = Math.max(2, W / 300);
  g.beginPath(); g.roundRect(x, y, w, h, f * 0.6); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(a - f * 0.45, y + h - 1); g.lineTo(a, y + h + f * 0.7); g.lineTo(a + f * 0.45, y + h - 1); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f6ecd6'; g.fillRect(a - f * 0.4, y + h - g.lineWidth - 1, f * 0.8, g.lineWidth + 1);
  g.fillStyle = '#2b1d10'; L.forEach((o, i) => g.fillText(i === 2 && linhas.length > 3 ? o + '…' : o, x + pad, y + pad * 0.6 + f * (i + 0.95) * 1.2 - f * 0.15));
  g.restore(); g.textAlign = 'center';
}
function desenharBoneco(g, a, b, R, p, ru, W) {
  const sx = Math.sin(ru.ang), sz = Math.cos(ru.ang), px = -sz, pz = sx, lw = Math.max(1.2, W / 500);
  const el2 = (cx, cz, rl, rf, cor, borda) => { g.save(); g.translate(cx, cz); g.rotate(Math.atan2(pz, px)); g.beginPath(); g.ellipse(0, 0, rl, rf, 0, 0, 6.283); g.fillStyle = cor; g.fill(); if (borda) { g.strokeStyle = borda; g.lineWidth = lw; g.stroke(); } g.restore(); };
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(a + R * 0.12, b + R * 0.18, R * 1.05, R * 0.95, 0, 0, 6.283); g.fill(); // sombra
  if (!p.eu) { g.strokeStyle = p.cor; g.lineWidth = Math.max(1.5, R * 0.16); g.globalAlpha = 0.75; g.beginPath(); g.arc(a, b, R * 1.08, 0, 6.283); g.stroke(); g.globalAlpha = 1; } // o anel da cor (você, time, Geada)
  if (p.morto) { el2(a, b, R * 0.75, R * 0.45, '#6b6b6b', 'rgba(12,10,8,.9)'); g.fillStyle = '#4a4a4a'; g.beginPath(); g.arc(a + sx * R * 0.55, b + sz * R * 0.55, R * 0.32, 0, 6.283); g.fill(); return; }
  const passo = ru.anda ? Math.sin(ru.fase) * R * 0.42 : 0;
  if (p.lobo) desenharBicho(g, a - sx * R * 0.15, b - sz * R * 0.15, R * 1.25, { cor: '#8a8f99', tipo: '', x: 0 }, ru, W); // montado no lobo: o lobo embaixo
  if (!p.lobo) for (const k of [1, -1]) el2(a + px * R * 0.3 * k + sx * passo * k, b + pz * R * 0.3 * k + sz * passo * k, R * 0.17, R * 0.27, '#3b2a1c', 'rgba(12,10,8,.8)'); // pés
  // espada na mão direita, para a frente (NPC sem arma)
  if (!p.npc) { const mx = a - px * R * 0.72, mz = b - pz * R * 0.72; g.strokeStyle = p.cajado ? '#8a5a2b' : '#d8dee6'; // cajado no modo magia g.lineWidth = Math.max(1.5, R * 0.14); g.lineCap = 'round';
  g.beginPath(); g.moveTo(mx + sx * R * 0.1, mz + sz * R * 0.1); g.lineTo(mx + sx * R * 1.15, mz + sz * R * 1.15); g.stroke(); g.lineCap = 'butt'; if (p.cajado) { g.fillStyle = '#9fd8ff'; g.shadowColor = '#7fc8ff'; g.shadowBlur = R * 0.6; g.beginPath(); g.arc(mx + sx * R * 1.2, mz + sz * R * 1.2, R * 0.2, 0, 6.283); g.fill(); g.shadowBlur = 0; } }
  el2(a, b, R * 0.82, R * 0.46, p.cor, 'rgba(12,10,8,.9)'); // ombros e corpo, na cor de quem é
  for (const k of [1, -1]) { g.fillStyle = '#e9c7a2'; g.beginPath(); g.arc(a + px * R * 0.78 * k + sx * R * 0.18, b + pz * R * 0.78 * k + sz * R * 0.18, R * 0.15, 0, 6.283); g.fill(); } // mãos
  const hx = a + sx * R * 0.06, hz = b + sz * R * 0.06; // cabeça: cabelo por cima, o rosto aparece na frente
  g.fillStyle = '#e9c7a2'; g.beginPath(); g.arc(hx + sx * R * 0.12, hz + sz * R * 0.12, R * 0.4, 0, 6.283); g.fill();
  g.fillStyle = p.ruiva ? '#c4261d' : '#4a2e1a'; g.beginPath(); g.arc(hx - sx * R * 0.04, hz - sz * R * 0.04, R * 0.42, 0, 6.283); g.fill();
  g.strokeStyle = 'rgba(12,10,8,.9)'; g.lineWidth = lw; g.beginPath(); g.arc(hx, hz, R * 0.46, 0, 6.283); g.stroke();
  if (p.ruiva) { g.fillStyle = '#a81e16'; g.beginPath(); g.arc(hx - sx * R * 0.52, hz - sz * R * 0.52, R * 0.2, 0, 6.283); g.fill(); } // o rabo de cavalo da Ruiva
}
// a moeda do NPC (icones_npc.gd desenhar): moeda escura, anel na cor da função e o desenho branco no meio
const COR_NPC = { ferreiro: '#e0782a', loja: '#d6a42e', alquimia: '#9a5ad8', leilao: '#2fa38a', pack: '#a8703c', cura: '#3fae5a', passe: '#5f86b0', instrutor: '#3f6fd6', chefe: '#c8392f', conversa: '#8c8a86' };
const escurecer = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${((n >> 16) & 255) * (1 - k) | 0},${((n >> 8) & 255) * (1 - k) | 0},${(n & 255) * (1 - k) | 0})`; };
function moedaNpc(g, a, b, r, ic) {
  const cor = COR_NPC[ic] || COR_NPC.conversa, s = r * 0.78, w = Math.max(1.2, r * 0.16), B = '#fff7e6';
  const pol = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, a + x * s, b + y * s)); g.closePath(); g.fill(); };
  const ret = (x, y, lw, lh, c) => { g.fillStyle = c; g.fillRect(a + x * s, b + y * s, lw * s, lh * s); };
  const circ = (x, y, rr, c) => { g.fillStyle = c; g.beginPath(); g.arc(a + x * s, b + y * s, rr * s, 0, 6.283); g.fill(); };
  const lin = (x0, y0, x1, y1, c, k = 1) => { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(a + x0 * s, b + y0 * s); g.lineTo(a + x1 * s, b + y1 * s); g.stroke(); };
  g.save();
  g.fillStyle = 'rgba(13,10,8,.9)'; g.beginPath(); g.arc(a, b, r + 1.6, 0, 6.283); g.fill();
  g.fillStyle = cor; g.beginPath(); g.arc(a, b, r, 0, 6.283); g.fill();
  g.fillStyle = escurecer(cor, 0.35); g.beginPath(); g.arc(a, b, r * 0.82, 0, 6.283); g.fill();
  if (ic === 'ferreiro') pol([[-0.95, -0.35], [0.7, -0.35], [0.75, -0.05], [0.25, 0.02], [0.18, 0.32], [0.55, 0.62], [-0.55, 0.62], [-0.18, 0.32], [-0.25, 0.02], [-0.45, -0.05]], B);
  else if (ic === 'loja') { circ(0, 0.22, 0.55, B); pol([[-0.42, -0.72], [0.42, -0.72], [0.18, -0.3], [-0.18, -0.3]], B); lin(-0.28, -0.3, 0.28, -0.3, escurecer(cor, 0.5)); circ(0, 0.25, 0.2, cor); }
  else if (ic === 'alquimia') { ret(-0.16, -0.62, 0.32, 0.5, B); ret(-0.24, -0.82, 0.48, 0.2, B); circ(0, 0.28, 0.55, B); circ(0, 0.4, 0.36, '#c9a2ff'); }
  else if (ic === 'leilao') { g.save(); g.translate(a + -0.12 * s, b + -0.28 * s); g.rotate(-0.65); g.fillStyle = B; g.fillRect(-0.475 * s, -0.18 * s, 0.95 * s, 0.36 * s); g.restore(); lin(-0.05, -0.2, 0.5, 0.38, B, 1.3); ret(-0.8, 0.5, 0.9, 0.28, B); }
  else if (ic === 'pack') { ret(-0.7, -0.62, 1.4, 1.24, B); ret(-0.5, -0.42, 1.0, 0.84, escurecer(cor, 0.1)); lin(-0.5, -0.42, 0.5, 0.42, B); lin(-0.5, 0.42, 0.5, -0.42, B); }
  else if (ic === 'cura') { ret(-0.22, -0.72, 0.44, 1.44, B); ret(-0.72, -0.22, 1.44, 0.44, B); }
  else if (ic === 'passe') { g.strokeStyle = B; g.lineWidth = w * 1.4; g.beginPath(); g.arc(a - 0.42 * s, b, 0.3 * s, 0, 6.283); g.stroke(); lin(-0.12, 0, 0.8, 0, B, 1.4); lin(0.55, 0, 0.55, 0.32, B, 1.3); lin(0.78, 0, 0.78, 0.3, B, 1.3); }
  else if (ic === 'instrutor') { pol([[-0.85, -0.5], [-0.06, -0.38], [-0.06, 0.62], [-0.85, 0.5]], B); pol([[0.85, -0.5], [0.06, -0.38], [0.06, 0.62], [0.85, 0.5]], B); }
  else if (ic === 'chefe') { pol([[-0.8, 0.5], [-0.8, -0.5], [-0.4, -0.05], [0, -0.65], [0.4, -0.05], [0.8, -0.5], [0.8, 0.5]], B); circ(0, 0.22, 0.13, cor); }
  else { circ(0, -0.1, 0.6, B); pol([[-0.35, 0.25], [-0.05, 0.35], [-0.55, 0.8]], B); for (let i = 0; i < 3; i++) circ(-0.28 + i * 0.28, -0.1, 0.08, escurecer(cor, 0.35)); }
  g.restore();
}
function desenharBicho(g, a, b, R, p, ru, W) {
  const sx = Math.sin(ru.ang), sz = Math.cos(ru.ang), px = -sz, pz = sx, lw = Math.max(1.2, W / 500), cor = p.ef ? p.cor : COR_BICHO[p.tipo] || p.cor;
  const t = performance.now() / 1000, pul = ru.anda ? Math.sin(ru.fase) * 0.06 : Math.sin(t * 2.2 + (p.x * 3 % 6)) * 0.03; // respira parado, sacode andando
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(a + R * 0.12, b + R * 0.18, R * 1.05, R * 0.95, 0, 0, 6.283); g.fill();
  if (ru.anda) for (const k of [1, -1]) for (const f of [0.45, -0.4]) { const o = Math.sin(ru.fase + (f > 0 ? 0 : 3.14)) * R * 0.18 * k; g.fillStyle = 'rgba(30,20,12,.9)'; g.beginPath(); g.arc(a + px * R * 0.62 * k + sx * (R * f + o), b + pz * R * 0.62 * k + sz * (R * f + o), R * 0.17, 0, 6.283); g.fill(); } // patas
  g.save(); g.translate(a, b); g.rotate(Math.atan2(pz, px)); g.beginPath(); g.ellipse(0, 0, R * (0.78 + pul), R * (0.9 - pul), 0, 0, 6.283); g.fillStyle = cor; g.fill(); g.strokeStyle = 'rgba(12,10,8,.9)'; g.lineWidth = lw; g.stroke(); g.restore();
  for (const k of [1, -1]) { // orelhas/chifres para a frente
    const bx = a + px * R * 0.45 * k + sx * R * 0.55, bz = b + pz * R * 0.45 * k + sz * R * 0.55;
    g.fillStyle = cor; g.strokeStyle = 'rgba(12,10,8,.9)'; g.beginPath(); g.moveTo(bx - px * R * 0.18, bz - pz * R * 0.18); g.lineTo(bx + sx * R * 0.5 + px * R * 0.12 * k, bz + sz * R * 0.5 + pz * R * 0.12 * k); g.lineTo(bx + px * R * 0.18, bz + pz * R * 0.18); g.closePath(); g.fill(); g.stroke();
  }
  for (const k of [1, -1]) { const ex = a + px * R * 0.28 * k + sx * R * 0.5, ez = b + pz * R * 0.28 * k + sz * R * 0.5; g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(ex, ez, R * 0.14, 0, 6.283); g.fill(); g.fillStyle = '#1a0d06'; g.beginPath(); g.arc(ex + sx * R * 0.05, ez + sz * R * 0.05, R * 0.07, 0, 6.283); g.fill(); } // olhos
  if (p.hpp != null && p.hpp < 100) { const w = R * 2, h = Math.max(3, R * 0.22), y = b - R * 1.35; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(a - w / 2 - 1, y - 1, w + 2, h + 2); g.fillStyle = '#d9362b'; g.fillRect(a - w / 2, y, w * p.hpp / 100, h); }
}
function desenharMapa() {
  // Jogar (André 2026-11-25: "tem q rolar muito"): o mapa ocupa a tela toda, então pode ser mais alto que largo; span = metros na largura
  const cv = $('mapa'), dpr = Math.min(2, devicePixelRatio || 1), lado = Math.round(cv.clientWidth * dpr) || 600, alto = Math.round(cv.clientHeight * dpr) || lado;
  if (cv.width !== lado || cv.height !== alto) { cv.width = lado; cv.height = alto; }
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  const pts = [];
  const jogando = mundoVisivel() && leve.f;
  const [hx, hz] = jogando ? heroiNaTela() : [0, 0]; // o herói deslizando entre as fotos (e adiantado na direção do joystick)
  // modo leve: cores pela relação com você (André 2026-11-25: "eu com meus bots verdinho... os geadas vermelhos... fica
  // parecendo que os geadas são meus amigos"): você e seus recrutas verdes, Geada vermelho, outros da Chama azuis,
  // monstros laranja. Fora do modo leve o mapa do clã segue como era (recrutas dourados)
  const COR_LEVE = { eu: '#3ddc5a', meu: '#8ee07a', inimigo: '#ff3b30', aliado: '#6fb3e6', bicho: '#f0a030', morto: '#777' };
  const meus = new Set((info?.m || []).map((m) => m.nome)), vistos = new Set(jogando ? leve.f.g.map((o) => o[0]) : []);
  for (const m of info.m || []) if (m.on && Number.isFinite(m.x) && !vistos.has(m.nome)) pts.push({ x: m.x, z: m.z, cor: jogando ? COR_LEVE.meu : '#f2b84b', nome: m.nome, r: 6 });
  if (jogando) {
    for (const [nome, x0, z0, geada, bot, nv, morto, id] of leve.f.g) { const [x, z] = suave('g' + id, x0, z0); pts.push({ x, z, cor: morto ? COR_LEVE.morto : geada ? COR_LEVE.inimigo : meus.has(nome) ? COR_LEVE.meu : COR_LEVE.aliado, nome: `${nome} ${nv}`, r: geada ? 6 : meus.has(nome) ? 5 : bot ? 4 : 5, m: 0.35, gente: 'g' + id, morto }); }
    for (const [x0, z0, nv, hpp, id, nomeB, ef] of leve.f.m) { const [x, z] = suave('m' + id, x0, z0); pts.push({ x, z, cor: COR_EF[ef] || COR_LEVE.bicho, nome: `Nv ${nv}`, r: 3.5, m: 0.5, bicho: 'm' + id, tipo: tipoBicho(nomeB), hpp, ef }); } // congelado fica branco, atordoado amarelo, lento azul-claro
    const car = leve.pk?.car; if (car?.onde === 1) pts.push({ x: car.x, z: car.z, cor: '#b07a46', nome: 'Carrinho', r: 5, des: 'carro' }); // André 2026-12-02: o ponto quase não aparecia; agora é o carrinho desenhado
    for (const [, , , x, z] of leve.pk?.ch || []) pts.push({ x, z, cor: '#d9a56a', nome: 'Pack', r: 3, des: 'caixa' }); // o pack no chão: caixote de madeira
    const nv = leve.f.nv; if (nv) pts.push({ x: nv[1], z: nv[2], ry: nv[3], cor: '#8a5a32', nome: leve.f.vc === 'n' ? '' : 'Navio mercante', r: 5, des: 'navio' }); // o navio mercante no mapa (teste 2026-12-03: André 'mostra o mercante no mapa'), no tamanho e no rumo de verdade
    pts.push({ x: hx, z: hz, cor: COR_LEVE.eu, nome: 'Você', r: 7, eu: true, m: 0.35, gente: 'eu', morto: !!leve.f.eu[6], ruiva: true, lobo: !!leve.f.eu[10], cajado: !!leve.f.hb?.mg });
  } else if (info.eu) pts.push({ x: info.eu.x, z: info.eu.z, cor: '#ffffff', nome: 'Você', r: 6 });
  const bots = ler('painelBots') === '1';
  if (bots) for (const C of info.clas || []) if (Number.isFinite(C.x)) pts.push({ x: C.x, z: C.z, cor: C.inimigo ? '#ff3b30' : C.raca === 'Geada' ? '#6fb3e6' : '#e0663a', nome: C.lider, r: 5, losango: true });
  $('mapaBots').checked = bots;
  if ((!vista || telaJogo()) && jogando) quadro = limitar({ cx: hx, cz: hz, span: spanAgora() }); // Jogar: segue o herói (na luta, mais perto)
  else if (!vista) { // ajusta sozinho a quem está no mundo
    const base = pts.length ? pts : [{ x: 0, z: 0 }];
    const x0 = Math.min(...base.map((p) => p.x)), x1 = Math.max(...base.map((p) => p.x)), z0 = Math.min(...base.map((p) => p.z)), z1 = Math.max(...base.map((p) => p.z));
    quadro = limitar({ cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, span: Math.max(320, (Math.max(x1 - x0, z1 - z0)) * 1.25) }); // de 320 m para cima: dá para ver onde fica
  } else quadro = vista;
  const { span } = quadro, x0 = quadro.cx - span / 2, z0 = quadro.cz - (span * H / W) / 2;
  const P = (x, z) => [((x - x0) / span) * W, ((z - z0) / span) * W];
  for (const p of pts) if (p.m) p.r = Math.max(p.r, (p.m / span) * 600); // bem de perto (luta): herói e bichos no tamanho de verdade (m de raio)
  g.fillStyle = '#1a3e66'; g.fillRect(0, 0, W, H); // fora do mundo: mar fundo
  if (fundoMapa.complete && fundoMapa.naturalWidth) {
    const [a, b] = P(MUNDO.x0, MUNDO.z0), k = W / span;
    g.imageSmoothingEnabled = true; g.drawImage(fundoMapa, a, b, MUNDO.w * k, MUNDO.h * k);
  }
  if (vilaMapa) { const [a, b] = P(VILA.x0, VILA.z0); g.drawImage(vilaMapa, a, b, (VILA.tam / span) * W, (VILA.tam / span) * W); }
  const perto = jogando && !mapaGeral && leve.cnImg && span <= 120; // o mundo de perto por cima (assarCena)
  if (perto) { const cn = leve.cn, [a, b] = P(cn.x0, cn.z0), lg = ((cn.n * cn.p) / span) * W; g.drawImage(leve.cnImg, a, b, lg, lg); }
  const fonte = Math.round(W / 40);
  g.font = `600 ${fonte}px system-ui,sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
  const escrever = (txt, a, b, cor) => { g.lineWidth = Math.max(3, fonte / 4); g.strokeStyle = 'rgba(12,10,8,.85)'; g.strokeText(txt, a, b); g.fillStyle = cor; g.fillText(txt, a, b); };
  const nomes = []; // um nome por cima do outro fica ilegível: o que bate em outro já escrito não aparece
  const cabe = (txt, a, y) => { const lg = g.measureText(txt).width; if (nomes.some((o) => Math.abs(o.a - a) < (o.lg + lg) / 2 && Math.abs(o.y - y) < fonte)) return false; nomes.push({ a, y, lg }); return true; };
  const marcas = [];
  for (const bs of [info.base, ...(info.bases || [])]) if (bs && Number.isFinite(bs.x)) { // a base do clã (e as aliadas, da mesma facção): escudo dourado com chama, maior que tudo, com o nome (nunca some atrás de recruta)
    const [a, b] = P(bs.x, bs.z), r = Math.max(11, W / 38), cor = bs.raca === 'Geada' ? '#6fd8ff' : '#ff9a2e';
    g.fillStyle = 'rgba(233,196,106,.22)'; g.beginPath(); g.arc(a, b, r * 1.8, 0, 6.283); g.fill();
    const escudo = (k) => { g.beginPath(); g.moveTo(a - r * k, b - r * 0.9 * k); g.lineTo(a + r * k, b - r * 0.9 * k); g.lineTo(a + r * k, b + r * 0.1 * k); g.lineTo(a + r * 0.55 * k, b + r * 0.75 * k); g.lineTo(a, b + r * 1.15 * k); g.lineTo(a - r * 0.55 * k, b + r * 0.75 * k); g.lineTo(a - r * k, b + r * 0.1 * k); g.closePath(); };
    escudo(1.2); g.fillStyle = 'rgba(12,10,8,.95)'; g.fill();
    escudo(1); g.fillStyle = '#c9a35a'; g.fill();
    escudo(0.78); g.fillStyle = '#21170f'; g.fill();
    g.fillStyle = cor; g.beginPath(); g.moveTo(a, b - r * 0.7); g.lineTo(a + r * 0.38, b - r * 0.12); g.lineTo(a + r * 0.3, b + r * 0.4); g.lineTo(a, b + r * 0.62); g.lineTo(a - r * 0.3, b + r * 0.4); g.lineTo(a - r * 0.38, b - r * 0.12); g.closePath(); g.fill();
    g.fillStyle = '#fff3c0'; g.beginPath(); g.moveTo(a, b - r * 0.15); g.lineTo(a + r * 0.16, b + r * 0.2); g.lineTo(a, b + r * 0.45); g.lineTo(a - r * 0.16, b + r * 0.2); g.closePath(); g.fill();
    escudo(1); g.strokeStyle = '#e9c46a'; g.lineWidth = Math.max(1.5, W / 400); g.stroke();
    const f2 = Math.round(fonte * 1.1); g.font = `700 ${f2}px system-ui,sans-serif`;
    escrever('Base do Clã', a, b + r * 1.15 + f2 + 2, '#e9c46a'); nomes.push({ a, y: b + r * 1.15 + f2 + 2, lg: g.measureText('Base do Clã').width });
    g.font = `600 ${fonte}px system-ui,sans-serif`;
    if (bs.n) { escrever(bs.n, a, b + r * 1.15 + f2 + fonte + 4, '#fff3dc'); nomes.push({ a, y: b + r * 1.15 + f2 + fonte + 4, lg: g.measureText(bs.n).width }); }
  }
  if (jogando && leve.rota?.length) { // o caminho que falta, tracejado
    g.save(); g.strokeStyle = '#ffd36b'; g.lineWidth = Math.max(2.5, W / 160); g.setLineDash([W / 70, W / 90]); g.beginPath();
    const [a0, b0] = P(hx, hz); g.moveTo(a0, b0);
    for (const [x, z] of leve.rota.slice(leve.rotaI)) { const [a, b] = P(x, z); g.lineTo(a, b); }
    g.stroke(); g.restore();
  }
  if (jogando && leve.mapa && !mapaTotem) { // (no mapa do totem só os totens, como no jogo) caçadas, minas e spots de pesca, como o minimapa do jogo (André 2026-11-26)
    const fora = (a, b) => a < -30 || b < -30 || a > W + 30 || b > H + 30, rr = Math.max(7, W / 55);
    for (const [x, z, tipo] of leve.mapa.mn || []) {
      const [a, b] = P(x, z); if (fora(a, b)) continue; const r = rr * 0.75;
      if (perto) { if (span <= 250) marcas.push([`Veio de ${tipo}`, a, b - rr]); continue; } // de perto a pedra já está desenhada
      g.fillStyle = COR_MINA[tipo] || '#d9822b'; g.strokeStyle = 'rgba(12,10,8,.9)'; g.lineWidth = Math.max(1.5, W / 400);
      g.beginPath(); g.moveTo(a, b - r * 1.2); g.lineTo(a + r, b); g.lineTo(a, b + r * 1.2); g.lineTo(a - r, b); g.closePath(); g.fill(); g.stroke();
      if (span <= 250) marcas.push([`Veio de ${tipo}`, a, b - r * 1.2 - 4]);
    }
    for (const [x, z, nv, bicho, boss] of leve.mapa.cc || []) {
      const [a, b] = P(x, z); if (fora(a, b)) continue; const r = boss ? rr * 1.25 : rr;
      g.fillStyle = 'rgba(13,10,8,.85)'; g.beginPath(); g.arc(a, b, r + 2, 0, 6.283); g.fill();
      g.fillStyle = boss ? '#b4141e' : COR_BICHO[bicho] || '#ffffff'; g.beginPath(); g.arc(a, b, r, 0, 6.283); g.fill();
      g.save(); g.font = `800 ${Math.round(r * 1.15)}px system-ui,sans-serif`; g.textBaseline = 'middle'; g.fillStyle = boss ? '#ffe9a0' : '#1a120a'; g.fillText(String(nv), a, b + 1); g.restore();
      if (span <= 900) marcas.push([`${boss ? 'Boss' : NOME_BICHO[bicho] || 'Monstros'} Nv ${nv}`, a, b + r + fonte + 2]);
    }
    for (const [x, z, cor = '#6fc8ff', nome = 'Spot'] of leve.f.ss || []) { // a cor do tipo, como o jogo (pesca.gd cor_spot: comum azul-claro, raro azul, épico roxo)
      const [a, b] = P(x, z); if (fora(a, b)) continue; const r = rr * 0.8;
      g.save(); g.globalAlpha = 0.35; g.fillStyle = cor; g.beginPath(); g.arc(a, b, r * 1.7, 0, 6.283); g.fill(); g.restore();
      g.fillStyle = cor; g.strokeStyle = 'rgba(12,10,8,.9)'; g.beginPath(); g.arc(a, b, r, 0, 6.283); g.fill(); g.stroke();
      marcas.push([`🎣 ${nome}`, a, b - r - 4]);
    }
  }
  if (jogando && leve.mapa && span <= 600) { // os NPCs com o símbolo do jogo (icones_npc.gd): de perto, o boneco com a moeda em cima e o título embaixo do nome
    const rc = Math.max(7, Math.min(13, W / 46)), bonecoNpc = span <= 60;
    for (const L of leve.mapa.npcs) {
      if (!L.ic) continue; // servidor antigo: segue o quadradinho abaixo
      const vv = bonecoNpc ? npcVivo(L, hx, hz) : null, [a, b] = vv ? P(vv.x, vv.z) : P(L.x, L.z); if (a < -20 || b < -20 || a > W + 20 || b > H + 20) continue;
      let y = b;
      if (bonecoNpc) { const R = Math.max(W / 130, (0.35 / span) * 600 * (W / 600)) * 1.5; desenharBoneco(g, a, b, R, { cor: COR_NPC[L.ic] || COR_NPC.conversa, npc: true }, vv || { ang: 0, anda: false, fase: 0 }, W); y = b - R * 1.9 - rc; }
      moedaNpc(g, a, y, rc, L.ic);
      marcas.push([L.n.split(',')[0], a, y - rc - 5]);
      if (span <= 120 && L.cg) marcas.push([L.cg, a, (bonecoNpc ? b + rc * 2.2 : y + rc * 2.4)]);
    }
    for (const L of [...leve.mapa.npcs.filter((o) => !o.ic), ...leve.mapa.totens.map((t) => ({ ...t, f: 'totem' }))]) {
      if (L.x0) continue; // NPC sem quadradinho no mapa (dica, cura, instrutor…): só a janela de perto
      const [a, b] = P(L.x, L.z); if (a < -20 || b < -20 || a > W + 20 || b > H + 20) continue;
      const r = Math.max(4, W / 110);
      g.fillStyle = LUGAR_COR[L.f] || '#e9c46a'; g.strokeStyle = 'rgba(12,10,8,.9)'; g.lineWidth = Math.max(1.5, W / 400);
      g.beginPath(); g.rect(a - r, b - r, r * 2, r * 2); g.fill(); g.stroke();
      marcas.push([L.n.split(',')[0], a, b - r - 5]);
    }
  }
  const NV = jogando && leve.f.nv; // o navio mercante (12,8 m, transporte.gd modelo_navio): casco de madeira visto de cima
  if (NV) {
    const no = NV[0] === 2, ry = NV[3], fx = Math.sin(ry), fz = Math.cos(ry), lm = 5.15, cx = (no ? hx : NV[1]) + fx * lm, cz = (no ? hz : NV[2]) + fz * lm;
    const Q = (lx, lz) => P(cx + fx * lz + fz * lx, cz + fz * lz - fx * lx);
    const casco = [[0, 6.6], [1.2, 4.6], [1.65, 1.5], [1.6, -2], [1.3, -5], [0.9, -6.3], [-0.9, -6.3], [-1.3, -5], [-1.6, -2], [-1.65, 1.5], [-1.2, 4.6]];
    g.save(); g.beginPath(); casco.forEach(([a1, b1], i) => { const [u, w] = Q(a1, b1); if (i) g.lineTo(u, w); else g.moveTo(u, w); }); g.closePath();
    g.fillStyle = NV[4] ? '#5a4636' : '#8a5a32'; g.fill(); g.lineWidth = Math.max(1.5, W / 300); g.strokeStyle = '#3a2414'; g.stroke();
    g.strokeStyle = 'rgba(58,36,20,.55)'; g.lineWidth = Math.max(1, W / 600);
    for (const t of [-0.8, 0, 0.8]) { const [u0, w0] = Q(t, -5.6), [u1, w1] = Q(t, 4.4); g.beginPath(); g.moveTo(u0, w0); g.lineTo(u1, w1); g.stroke(); } // as tábuas do convés
    const [ma, mb] = Q(0, 0.8), rm = Math.max(2, (0.35 / span) * W); g.fillStyle = '#3a2414'; g.beginPath(); g.arc(ma, mb, rm, 0, 6.283); g.fill(); // o mastro
    const [la2, lb2] = Q(0, -5.15); g.strokeStyle = '#d9b26a'; g.lineWidth = Math.max(1.5, W / 400); g.beginPath(); g.arc(la2, lb2, Math.max(2.5, (0.5 / span) * W), 0, 6.283); g.stroke(); // o leme
    g.restore();
    if (!no && span > 60) { const [u, w] = P(NV[1], NV[2]); if (cabe('Navio', u, w - 10)) escrever('Navio', u, w - 10, '#ffe7a8'); }
  }
  // dentro da caverna (caverna.gd: lá dentro é escuro e só o túnel aparece): a encosta da montanha some, fica o corredor de
  // pedra com a largura de verdade (painel-tuneis.json) e a luz da tocha em volta do herói
  const CV = jogando && !mapaGeral && !mapaTotem && leve.f?.cv;
  if (CV) {
    if (!tuneisDados) { tuneisDados = {}; fetch('painel-tuneis.json').then((r) => r.json()).then((d) => { tuneisDados = d; leve.sujo = true; }).catch(() => {}); }
    const T = tuneisDados[CV], esc = Math.abs(P(1, 0)[0] - P(0, 0)[0]);
    g.fillStyle = '#0c0a08'; g.fillRect(0, 0, W, H);
    if (T) {
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [cor, extra] of [['#2a221b', 0.9], ['#5a4c3e', 0], ['#6b5b4a', -0.6]]) { // parede, chão e o meio mais gasto
        g.strokeStyle = cor;
        for (let i = 0; i + 1 < T.length; i++) { const [x0, z0, l0] = T[i], [x1, z1] = T[i + 1], [u0, w0] = P(x0, z0), [u1, w1] = P(x1, z1); g.lineWidth = Math.max(1, (l0 * 2 + extra * 2) * esc); g.beginPath(); g.moveTo(u0, w0); g.lineTo(u1, w1); g.stroke(); }
      }
      g.restore();
    }
    const [la, lb] = P(hx, hz), rl = 10 * esc, gr = g.createRadialGradient(la, lb, rl * 0.1, la, lb, rl); // a tocha alcança uns 10 m
    gr.addColorStop(0, 'rgba(255,170,80,.18)'); gr.addColorStop(0.5, 'rgba(0,0,0,.15)'); gr.addColorStop(1, 'rgba(0,0,0,.72)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  const hN = jogando && !mapaGeral && !mapaTotem && !CV ? horaLeve() : null, fN = hN == null ? 0 : fatorNoite(hN);
  if (fN > 0.01) { // a noite (dia_noite.gd): o mundo escurece azulado e a lanterna do herói clareia em volta dele
    const [la, lb] = P(hx, hz), rl = Math.abs(P(hx + 9, hz)[0] - la); // a lanterna do jogo alcança 9 m
    const gr = g.createRadialGradient(la, lb, rl * 0.15, la, lb, rl);
    gr.addColorStop(0, `rgba(255,200,120,${0.10 * fN})`); gr.addColorStop(0.45, `rgba(8,12,34,${0.22 * fN})`); gr.addColorStop(1, `rgba(8,12,34,${0.62 * fN})`);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  for (const p of pts) { // primeiro os pontos (os nomes deles ganham dos lugares)
    const [a, b] = P(p.x, p.z), r = p.r * (W / 600);
    g.fillStyle = p.cor; g.strokeStyle = 'rgba(12,10,8,.9)'; g.lineWidth = Math.max(1.5, W / 400); g.beginPath();
    const fig = jogando && (p.gente || p.bicho) && r >= W / 130; // de perto: boneco de cima (gente) ou bicho, virados e andando; de longe, a bolinha
    if (fig) { const ru = rumoSuave(p.gente || p.bicho, p.eu && leve.f.eu[13] != null ? leve.f.eu[13] : null); if (p.gente) desenharBoneco(g, a, b, r * 1.5, p, ru, W); else desenharBicho(g, a, b, r * 1.5, p, ru, W); }
    else if (p.des === 'navio') desenharNavio(g, a, b, Math.max(r * 0.4, Math.abs(P(p.x + 1, p.z)[0] - a)), p.ry || 0, W);
    else if (p.des) desenharObjeto(g, a, b, p.des, Math.max(r * 2.2, Math.abs(P(p.x + (p.des === 'carro' ? 1.4 : 0.6), p.z)[0] - a)), W);
    else { if (p.losango) { g.moveTo(a, b - r * 1.3); g.lineTo(a + r * 1.3, b); g.lineTo(a, b + r * 1.3); g.lineTo(a - r * 1.3, b); g.closePath(); } else g.arc(a, b, r, 0, 6.283);
    g.fill(); g.stroke(); }
    if (p.eu && jogando && naLuta()) { // na luta: o alcance do golpe (2,3 m) em volta do herói, para medir a distância dos bichos
      const [ra] = P(p.x + 2.3, p.z); g.save(); g.setLineDash([W / 90, W / 120]); g.strokeStyle = 'rgba(255,220,120,.7)'; g.lineWidth = Math.max(1.5, W / 300); g.beginPath(); g.arc(a, b, Math.abs(ra - a), 0, 6.283); g.stroke(); g.restore();
    }
    if (p.eu) { g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = r * 0.7; g.beginPath(); g.arc(a, b, r * 1.7, 0, 6.283); g.stroke(); marcas.unshift([p.nome, a, b - r * 2 - 5]); continue; }
    marcas.push([p.nome, a, b - r - 5]);
  }
  if (jogando && BALOES_FALA.size) { // balões de fala (baloes.gd): em cima da cabeça de quem falou, somem em 5 s
    const onde = new Map([[leve.sala?.sessionId, [hx, hz]], ...leve.f.g.map((o) => [o[7], suave('g' + o[7], o[1], o[2])])]), agora = performance.now();
    for (const [id, b] of BALOES_FALA) {
      const fim = (agora - b.t) / 1000; if (fim > 5) { BALOES_FALA.delete(id); continue; }
      const q = onde.get(id); if (!q) continue; const [a, y0] = P(q[0], q[1]);
      desenharBalaoFala(g, a, y0 - Math.max(W / 22, (1.2 / span) * W), b.texto, W, fonte, fim > 4.65 ? (5 - fim) / 0.35 : 1);
    }
  }
  if (jogando && leve.f) { // o alvo e a frente do herói (André 2026-11-27: "no modo leve eu sou uma bola... não sei onde é minha frente... nem para onde eu estou batendo")
    const F = leve.f, [ea, eb] = P(hx, hz), re = Math.max(7, (0.35 / span) * 600) * (W / 600), al = F.al && (F.m || []).find((o) => o[4] === F.al);
    if (al && naLuta()) { // o monstro que o próximo golpe pega: círculo vermelho aceso em volta dele e um traço até ele
      const [ax, az] = suave('m' + al[4], al[0], al[1]), [a, b] = P(ax, az), r = Math.max(W / 40, Math.abs(P(ax + 1.1, az)[0] - a)), pulso = 0.75 + 0.25 * Math.sin(Date.now() / 160);
      g.save(); g.strokeStyle = 'rgba(255,60,50,.45)'; g.lineWidth = Math.max(2, W / 250); g.setLineDash([W / 80, W / 110]); g.beginPath(); g.moveTo(ea, eb); g.lineTo(a, b); g.stroke(); g.setLineDash([]);
      g.shadowColor = '#ff2a1f'; g.shadowBlur = W / 30; g.strokeStyle = `rgba(255,48,36,${pulso})`; g.lineWidth = Math.max(3, W / 110); g.beginPath(); g.arc(a, b, r, 0, 6.283); g.stroke();
      g.shadowBlur = 0; g.strokeStyle = '#ffd0c8'; g.lineWidth = Math.max(1, W / 500); g.beginPath(); g.arc(a, b, r, 0, 6.283); g.stroke(); g.restore();
    }
    if (F.eu[13] != null && !F.eu[6]) { // a seta da frente: para onde o herói está virado (o servidor vira para o alvo a cada golpe)
      const ry = F.eu[13], sx = Math.sin(ry), sz = Math.cos(ry), px = -sz, pz = sx, L = re * 3.1, B = re * 1.25, t0 = re * 1.75;
      g.save(); g.fillStyle = al && naLuta() ? '#ff4a3a' : '#ffffff'; g.strokeStyle = 'rgba(12,10,8,.95)'; g.lineWidth = Math.max(1.5, W / 400);
      g.beginPath(); g.moveTo(ea + sx * L, eb + sz * L); g.lineTo(ea + sx * t0 + px * B, eb + sz * t0 + pz * B); g.lineTo(ea + sx * t0 - px * B, eb + sz * t0 - pz * B); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
  }
  if (jogando && !mapaGeral && FX.length) desenharFx(g, P, W, hx, hz);
  if (jogando && mapaBase && baseDados) desenharBase(g, P, W, span); // o lugar da base do clã (minimapa.gd _desenhar_base)
  if (jogando && mapaTotem && leve.mapa) { // mapa do totem (minimapa.gd _desenhar_totens): aceso e pulsando = dá para ir,
    // apagado = visite a pé, dourado = você está aqui / o escolhido; embaixo do nome, a taxa (vermelha sem ouro)
    const ouro = leve.f.eu[7] | 0, pulso = 0.5 + 0.5 * Math.sin(performance.now() / 330), u = W / 380, fs = Math.round(13 * u);
    for (const t of leve.mapa.totens) {
      const [a, b] = P(t.x, t.z), aqui = t.id === mapaTotem.id, esc = t.id === totemSel; g.save();
      if (t.d && !aqui) { g.fillStyle = `rgba(90,216,255,${0.12 + pulso * 0.1})`; g.beginPath(); g.arc(a, b, (20 + pulso * 5) * u, 0, 6.283); g.fill(); }
      if (esc || aqui) { g.strokeStyle = '#ffd36b'; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(a, b, 20 * u, 0, 6.283); g.stroke(); }
      const r = 11 * u; g.fillStyle = t.d ? '#5ad8ff' : '#6a737d'; g.strokeStyle = 'rgba(12,10,8,.95)'; g.lineWidth = 1.5 * u;
      g.beginPath(); g.moveTo(a, b - r * 1.3); g.lineTo(a + r, b); g.lineTo(a, b + r * 1.3); g.lineTo(a - r, b); g.closePath(); g.fill(); g.stroke();
      g.textAlign = 'center'; g.lineWidth = 3.5 * u; g.strokeStyle = 'rgba(0,0,0,.85)';
      g.font = `700 ${fs}px system-ui,sans-serif`; g.fillStyle = t.d ? '#fff5e0' : '#c7ccd4'; g.strokeText(t.n, a, b - 24 * u); g.fillText(t.n, a, b - 24 * u);
      const sub = aqui ? 'Você está aqui' : t.d ? `${t.taxa} de ouro` : 'visite a pé';
      g.font = `600 ${Math.round(fs * 0.85)}px system-ui,sans-serif`; g.fillStyle = aqui ? '#ffd36b' : !t.d ? '#b8bec7' : t.taxa > ouro ? '#ff9e8c' : '#9fe6ff';
      g.strokeText(sub, a, b + 30 * u); g.fillText(sub, a, b + 30 * u); g.restore();
    }
  }
  if (jogando && mapaGeral && lugarSel) { // o lugar marcado na lista (ou no toque), como o do mapa do jogo: anel dourado
    const [a, b] = P(lugarSel.x, lugarSel.z), r = Math.max(10, W / 30);
    g.save(); g.strokeStyle = '#ffd36b'; g.lineWidth = Math.max(3, W / 160); g.shadowColor = '#000'; g.shadowBlur = 6; g.beginPath(); g.arc(a, b, r, 0, 6.283); g.stroke();
    g.beginPath(); g.moveTo(a, b - r * 1.6); g.lineTo(a, b - r * 0.6); g.moveTo(a, b + r * 0.6); g.lineTo(a, b + r * 1.6); g.moveTo(a - r * 1.6, b); g.lineTo(a - r * 0.6, b); g.moveTo(a + r * 0.6, b); g.lineTo(a + r * 1.6, b); g.stroke(); g.restore();
    marcas.unshift([lugarSel.nome, a, b - r * 1.8]);
  }
  for (const [t, a, y] of marcas) if (cabe(t, a, y)) escrever(t, a, y, '#fff3dc');
  for (const L of jogando ? [] : info.lugares || []) {
    const [a, b] = P(L.x, L.z); if (a < 0 || b < 0 || a > W || b > H) continue;
    g.fillStyle = 'rgba(30,24,16,.8)'; g.beginPath(); g.arc(a, b, Math.max(3, W / 200), 0, 6.283); g.fill();
    if (cabe(L.nome, a, b - 8)) escrever(L.nome, a, b - 8, '#e8dcc0');
  }
  // escala: quantos metros vale o traço
  const m = [5, 10, 20, 50, 100, 200, 500].find((v) => (v / span) * W > W / 6) || 500, px = (m / span) * W, y = H - fonte - (jogando ? 212 * dpr : 0); // Jogar: acima do joystick, da rolada e do flash
  g.fillStyle = 'rgba(12,10,8,.7)'; g.fillRect(fonte * 0.6, y - fonte * 1.4, px + fonte * 1.2, fonte * 2);
  g.fillStyle = '#efe7d6'; g.fillRect(fonte * 1.2, y, px, Math.max(2, W / 300));
  g.font = `${Math.round(fonte * 0.8)}px system-ui,sans-serif`; g.textAlign = 'left'; g.fillText(`${m} m`, fonte * 1.2, y - fonte * 0.3);
  if (jogando) { const [a, b] = P(hx, hz), r = cv.getBoundingClientRect(), t = $('jogarAba').getBoundingClientRect(); leve.euTela = [r.left - t.left + a * r.width / W, r.top - t.top + b * r.height / H]; posicionarBalao(); desenharMini(); }
}

// ---------- Jogar: o modo leve (André 2026-11-25: "logar no jogo... só um mapa, eu clico e vai... ir na action house,
// vender itens... rodar num celular muito vagabundo"). Uma segunda ligação, agora COM corpo (shared/leve.js): o herói de
// verdade fica no mundo, os outros veem, a Geada pode atacar. A página manda o destino e o servidor anda o herói pela
// estrada; loja, leilão, baú e totem usam as mesmas mensagens e regras do jogo. A cada 0,5 s chega uma foto pequena.
const leve = { sala: null, f: null, mapa: null, mo: null, pk: null, fab: null, rec: 0, rota: null, rotaI: 0, rotaNome: '', leilao: null, bau: null, sel: null, entrando: false, saindo: false, chave: '', sujo: true, busca: '', anunciar: false };
const LUGAR_COR = { loja: '#f2c14e', compra: '#d9a54a', leilao: '#c58bff', pack: '#b07a46', ferreiro: '#9aa3ad', habilidades: '#9aa3ad', alquimia: '#6fcf8a', totem: '#6fd8ff' };
const LUGAR_NOME = { loja: 'Loja', compra: 'Compra itens', leilao: 'Leilão', pack: 'Pack', ferreiro: 'Ferreiro', habilidades: 'Ferreiro', alquimia: 'Alquimia' };
const PERTO = { npc: 4.2, leilao: 4.3, bau: 2.4, totem: 3.8, pack: 3.8, carrinho: 3.6, chao: 2.6 }; // m (o servidor confere de novo com as regras do jogo)
const mandar = (t, m) => { if (leve.sala) leve.sala.send(t, m); };

async function entrarLeve() {
  if (leve.sala || leve.entrando) return;
  leve.entrando = true; leve.saindo = false; desenharJogar();
  try { ligarLeve(await cliente.joinOrCreate(SALA, { sessao, leve: true })); }
  catch { aviso('Não deu para entrar no mundo agora. Tente de novo.'); }
  leve.entrando = false; leve.sujo = true; desenharJogar();
}
function ligarLeve(s) {
  leve.sala = s; if (criarAberto) s.send('leveReceitas', { ver: true }); // voltou da queda com o Criar aberto
  if (aba === 'missoes' || aba === 'personagem') s.send('leveMissoes', { ver: true });
  if (aba === 'fazenda') s.send('leveFazenda', { ver: true });
  s.onMessage('leve', (d) => {
    { const t = performance.now(); if (leve.tF) { suaveDur = Math.max(150, Math.min(700, t - leve.tF)); if (leve.f && d.f) { const v = Math.hypot(d.f.eu[0] - leve.f.eu[0], d.f.eu[1] - leve.f.eu[1]) / ((t - leve.tF) / 1000); if (v < 15) velHeroi = velHeroi * 0.5 + v * 0.5; } } leve.tF = t; } // o deslize dura o tempo entre as fotos
    if (d.fx) fxChegou(d.fx);
    if (d.f?.as != null && leve.f?.as != null && d.f.as !== leve.f.as && !d.f.hb?.mg) FX.push({ f: ['s', d.f.eu[13] || 0, d.f.as % 2], t: performance.now() }); // o herói golpeou de espada: o corte
    leve.parado = !!(leve.f && d.f && leve.f.eu[0] === d.f.eu[0] && leve.f.eu[1] === d.f.eu[1]); // o herói não andou desde a foto de antes
    leve.f = d.f; if (d.cn) { leve.cn = d.cn; leve.cnImg = assarCena(d.cn); } if (d.mo) { leve.mo = d.mo; leve.sujo = true; if (aba === 'personagem') desenharPersonagem(); } if (d.pk) { leve.pk = d.pk; leve.sujo = true; } if (d.rc) { leve.rc = d.rc; if (criarAberto) leve.sujo = true; } if (d.mapa) leve.mapa = d.mapa; if (d.ms) { leve.ms = d.ms; if (aba === 'missoes') desenharMissoes(); if (aba === 'personagem') desenharPersonagem(); }
    if (d.fz) { leve.fz = d.fz; if (aba === 'fazenda') desenharFazenda(); }
    if (d.ck) { leve.ck = d.ck; if (aba === 'cla') desenharCla(); }
    for (const e of d.ev || []) eventoLeve(e);
    // apanhou minerando (André 2026-11-26: "quando chega o combate... tá meio confuso"): o servidor para a coleta (igual ao
    // jogo 3D); a página guarda o veio para o botão "Voltar a minerar" quando a luta acabar
    const coAntes = leve.coAntes; leve.coAntes = d.f?.co ? { no: d.f.co[0], nome: d.f.co[1], prof: leve.col?.no === d.f.co[0] ? leve.col.prof : '' } : null;
    if (d.f?.co) leve.volta = null; else if (coAntes && d.f?.lu) leve.volta = coAntes;
    if (mundoVisivel()) { desenharMapa(); desenharJogar(); animarJa(); } else if (aba === 'mochila' && leve.sujo) desenharMochila();
    if (SUAVE.size > 300) { const t = performance.now(); for (const [k, o] of SUAVE) if (t - o.v > 5000) SUAVE.delete(k); }
  });
  s.onMessage('leveMapa', (d) => { leve.mapa = d; leve.sujo = true; });
  s.onMessage('leveErro', (t) => { aviso(t); leve.saindo = true; s.leave(); });
  s.onMessage('*', () => {}); // o resto que o servidor manda a todo jogador: não serve aqui
  s.onLeave(async (codigo) => {
    document.body.classList.remove('leveCaido'); // saiu do mundo: o mapa volta a ter cor
    const token = s.reconnectionToken;
    leve.sala = null; leve.rc = null; leve.f = null; leve.cn = null; leve.cnImg = null; leve.rota = null; leve.leilao = null; leve.bau = null; leve.sel = null; leve.sujo = true;
    if (codigo === 4001) aviso('Seu herói entrou pelo jogo: o modo leve saiu.');
    else if (!leve.saindo && codigo !== 4003) { // queda de internet: tenta voltar no mesmo herói
      try { ligarLeve(await cliente.reconnect(token)); return; } catch { aviso('O modo leve caiu. Toque em Entrar no mundo.'); }
    }
    desenharJogar(); if (mundoVisivel()) desenharMapa(); if (aba === 'mochila') desenharMochila();
  });
}
function sairLeve() { if (!leve.sala) return; leve.saindo = true; leve.sala.leave(); }
function eventoLeve(e) {
  if (e.t === 'aviso') aviso(e.texto);
  else if (e.t === 'drop') { // o que caiu do monstro (main.gd mostrar_drop): linhas subindo uma embaixo da outra, 0,15 s de diferença
    const L = []; if (e.ouro > 0) L.push([`+${e.ouro} ouro`, '#ffd36a']); for (const [n, c] of e.itens || []) L.push([n, c || '#e8f0ff']);
    const t = performance.now(); L.slice(0, 9).forEach(([txt, c], i) => FX.push({ f: ['T', e.x, e.z, txt, c, i], t: t + i * 150 })); animarJa();
  } else if (e.t === 'nivel') { FX.push({ f: ['N', e.nivel], t: performance.now() }); animarJa(); } // subiu de nível: o brilho dourado no herói (fx.subir_nivel)
  else if (e.t === 'balao') { if (e.id && e.texto) BALOES_FALA.set(e.id, { texto: String(e.texto).slice(0, 140), t: performance.now() }); }
  else if (e.t === 'leveRota' && !e.pontos.length && leve.depois && !leve.depois.ida) { const D = leve.depois; leve.depois = null; leve.depoisFim = Date.now(); // chegou perto de quem ia trocar/duelar: pede agora
    const o = (leve.f?.g || []).find((g) => g[7] === D.com), d = o ? Math.hypot(o[1] - leve.f.eu[0], o[2] - leve.f.eu[1]) : 99;
    if (e.chegou && Date.now() < D.ate) { if (d <= 6) mandar(D.tipo, { acao: D.acao, com: D.com }); else aviso(`${D.nome} saiu de perto`); }
    if (e.texto && !e.chegou) aviso(e.texto); leve.rota = null; }
  else if (e.t === 'leveRota') { if (e.pontos.length && aba === 'jogar') vista = null; leve.rota = e.pontos.length ? e.pontos : null; leve.rotaI = 0; if (e.pontos.length) leve.rotaNome = e.nome || ''; if (e.texto) aviso(e.texto); }
  else if (e.t === 'leilao') { leve.leilao = e; leve.sujo = true; }
  else if (e.t === 'bau') { leve.bau = e; leve.sujo = true; }
  else if (e.t === 'vila') { leve.rec = e.fase === 'comeca' ? Date.now() + (e.dur || 0) * 1000 : 0; leve.sujo = true; }
  else if (e.t === 'coleta') { // começou uma batida: zera a conta se for outro veio ou se parou faz tempo
    const c = leve.col, agora = Date.now();
    if (!c || c.no !== e.no || agora - c.ult > 12000) leve.col = { no: e.no, prof: e.prof, tot: {}, cargas: null, ult: agora };
    Object.assign(leve.col, { ini: agora, dur: (e.dur || 1) * 1000, ult: agora }); leve.sujo = true;
  }
  else if (e.t === 'coletou') {
    if (leve.col && leve.col.no === e.no) { for (const o of e.itens || []) leve.col.tot[o.nome] = (leve.col.tot[o.nome] || 0) + o.n; leve.col.cargas = e.cargas; leve.col.ult = Date.now(); }
    if (e.itens?.length) aviso(e.itens.map((o) => `+${o.n} ${o.nome}`).join(' · ')); leve.sujo = true;
  }
  else if (e.t === 'fabricando') { leve.fab = e.fim ? null : { nome: e.nome, ate: Date.now() + (e.dur || 0) * 1000 }; leve.sujo = true; }
  else if (e.t === 'fala') falaLeve(e); // o NPC respondeu (missão)
  else if (e.t === 'evoluiu') { if (e.ok) festaFaixa({ tipo: 'grande', cab: e.sorte ? 'EVOLUÇÃO COM SORTE' : 'EVOLUÇÃO CONCLUÍDA', titulo: e.nome, tit: RAR_COR[e.r] || '#e6f8ff', dur: 3 }); else festaBorda(VERM, 0.55); } // festa.evoluiu
  else if (e.t === 'destruiu') aviso(e.ganho?.length ? `${e.nome}: ` + e.ganho.map((o) => `+${o.n} ${o.nome}`).join(' · ') : `${e.nome} não deu nada`);
  else if (e.t === 'reforco') { if (REF) REF.resp = e; } // o servidor sorteou (reforco.gd do_servidor)
  else if (e.t === 'nome') { aviso(`Seu nome agora é ${e.nome}`); if (leve.ms?.pe?.ap) leve.ms.pe.ap.no = e.nome; }
  else if (e.t === 'claCandidatos') janelaCandidatos(e); // o Recrutador mostrou 3 (troca.gd mostrar_candidatos)
  else if (e.t === 'baseVer') respostaBase(e); // o servidor conferiu o lugar da base (minimapa.gd base_resposta)
  else if (['time', 'duelo', 'pvp', 'troca', 'amigos', 'amigo'].includes(e.t)) socialEvento(e); // etapa 5
  else if (e.t === 'repMissao') { leve.repMissao = e.m || null; leve.repMissaoT = Date.now(); leve.sujo = true; if (aba === 'missoes') desenharMissoes(); } // missão de clã aliado ativa (shared/reputacao.js avisarMissaoRep)
  else if (e.t === 'aliados') { leve.aliados = e.lista || []; leve.aliadosT = Date.now(); desenharAliados(); } // aba Aliados (shared/reputacao.js)
  else if (e.t === 'pesca' && e.st === 'fisgou') { vibrar(180); festaBorda('#ffd23f', 0.5); } // o "!" da boia (etapa 6; pesca.gd: "!" amarelo e vibra)
  else if (e.t === 'pesca' && e.st === 'pegou') { // pesca.gd: "+Nome (peso)", dourado no peixão; "+1 Nome (sorte)" no dobro
    const t = e.tier | 0; festaFaixa(t >= 3 ? { tipo: 'grande', cab: t >= 4 ? 'LENDÁRIO!' : 'QUE PEIXÃO!', titulo: e.nome, sub: e.peso, cor: '#d9a84d', tit: '#ffd23f', dur: 2.8 }
      : { tipo: 'pequena', cab: 'PEGOU', titulo: `${e.nome} · ${e.peso}`, tit: '#bfe8ff', dur: 1.8 });
    if (e.dobro) aviso(`+1 ${e.nome} (sorte)`); }
  else if (e.t === 'colheu') aviso(`Colheu ${e.n} ${e.nome}`);
  else if (e.t === 'forno') { if (e.abrir || document.querySelector('.janelaLeve.forno')) { leve.forno = e; janelaForno(); } }
  else if (e.t === 'jantarInfo') { leve.jantar = { ...(leve.jantar || {}), info: e }; if (document.querySelector('.janelaLeve.jantar')) janelaJantar(); }
  else if (e.t === 'jantarSentar') { if (leve.jantar) leve.jantar.sent = !e.sai; if (document.querySelector('.janelaLeve.jantar')) janelaJantar(); }
  else if (e.t === 'dormiu') aviso('Dormiu até de manhã: vida e mana cheias');
  else if (e.t === 'regador' && e.texto) aviso(e.texto);
  else if (e.t === 'diaria_ir' && e.alvo) irLeve(e.alvo); // Ir da diária ou do contrato: o servidor diz o lugar aberto mais perto
  else if (e.t === 'chat') chatLeve([e]);
  else if (e.t === 'chatHist') { leve.chat = []; chatLeve(e.l); }
}
// chat (André 2026-11-25: "se der, pôr o chat lá também"): só texto, as últimas 30, sem som nem balão
const CANAIS = { geral: 'Geral', local: 'Local', amigos: 'Amigos', time: 'Time', pm: 'Privado' };
function chatLeve(novas) {
  leve.chat = [...(leve.chat || []), ...novas].slice(-30);
  const caixa = $('jogarChat');
  if (!caixa.firstChild) {
    caixa.append(el('div', 'nome', 'Chat'));
    const lista = el('div', 'chatLista'); lista.id = 'chatLista'; caixa.append(lista);
    const f = el('div', 'chatEnvia'), canal = el('select'), txt = el('input'), ok = el('button', 'acao', 'Enviar');
    for (const k of ['geral', 'local', 'amigos', 'time']) canal.append(opcao(k, CANAIS[k]));
    txt.maxLength = 120; txt.placeholder = 'Mensagem';
    const enviar = () => { const t = txt.value.trim(); if (!t) return; mandar('chat', { canal: canal.value, texto: t }); txt.value = ''; };
    ok.onclick = enviar; txt.onkeydown = (e) => { if (e.key === 'Enter') enviar(); };
    f.append(canal, txt, ok); caixa.append(f);
  }
  const lista = $('chatLista'), embaixo = lista.scrollTop + lista.clientHeight >= lista.scrollHeight - 8;
  limpar(lista);
  for (const m of leve.chat) { const d = el('div', m.meu ? 'meu' : ''); d.append(el('i', null, CANAIS[m.k] || m.k), el('b', null, m.n + ': '), document.createTextNode(m.x)); if (m.h) d.append(el('small', 'ha', ' (' + haQuanto(m.h) + ')')); lista.append(d); }
  if (embaixo) lista.scrollTop = lista.scrollHeight;
}
// toque no mapa: vai até lá (perto de um lugar marcado, vai até ele, com o nome)
function tocarMapaLeve(e) {
  if (!leve.sala || !leve.f || !quadro) return;
  const cv = $('mapa'), R = cv.getBoundingClientRect(), k = quadro.span / R.width;
  const x = quadro.cx - quadro.span / 2 + (e.clientX - R.left) * k, z = quadro.cz - (quadro.span * R.height / R.width) / 2 + (e.clientY - R.top) * k;
  if (mapaBase) return tocarBase(x, z, k); // escolhendo o lugar da base: tocar marca (gruda no verde)
  if (mapaTotem) { // mapa do totem: só os totens respondem (até 30 px); o mesmo de novo viaja, como no jogo
    let t = null, m = 30 * k; for (const o of leve.mapa?.totens || []) { const d = Math.hypot(o.x - x, o.z - z); if (d < m) { m = d; t = o; } }
    if (!t || t.id === mapaTotem.id || !t.d) { totemSel = null; if (t && !t.d) aviso('Esse eu ainda não conheço. Vá até lá a pé uma vez e as runas guardam o caminho.'); }
    else if (t.id === totemSel) return viajarTotem();
    else totemSel = t.id;
    leve.sujo = true; desenharJogar(); desenharMapa(); return;
  }
  let alvo = { x, z, nome: '' }, melhor = 14 * k; // 14 px
  // combate (André 2026-11-25): tocar num monstro (ponto laranja) abre o quadrinho com o nome e o Atacar; não anda sozinho
  let bicho = null, mb = 18 * k;
  for (const [mx, mz, nv, , id, nome] of leve.f.m || []) { const d = Math.hypot(mx - x, mz - z); if (d < mb) { mb = d; bicho = { id, nome: nome || 'Monstro', nv }; } }
  if (bicho) { leve.mira = bicho; mandar('leveMirar', bicho.id); leve.sujo = true; desenharJogar(); return; } // tocar no bicho também mira os golpes nele (como o Trocar alvo)
  if (leve.mira) { leve.mira = null; mandar('leveMirar', null); leve.sujo = true; }
  for (const L of leve.mapa ? [...leve.mapa.npcs, ...leve.mapa.totens] : []) { const d = Math.hypot(L.x - x, L.z - z); if (d < melhor) { melhor = d; alvo = { x: L.x, z: L.z, nome: L.n.split(',')[0] }; } }
  if (mapaGeral) { marcarLugar({ ...alvo, nome: alvo.nome || 'Ponto marcado' }, false); return; } // mapa geral (como o do jogo): tocar marca; o Ir para leva
  irLeve(alvo);
}
const irLeve = (a) => { abrirMapaGeral(false, true); mandar('leveIr', { x: Math.round(a.x * 10) / 10, z: Math.round(a.z * 10) / 10, nome: a.nome || undefined }); if (aba !== 'jogar') irAba('jogar'); }; // de outra aba (ex.: Criar > Ir até a bigorna): volta ao mapa para ver o herói andar

const dEu = (o) => Math.hypot(o.x - leve.f.eu[0], o.z - leve.f.eu[1]);
const maisPerto = (lista) => lista.reduce((m, o) => (!m || dEu(o) < dEu(m) ? o : m), null);
// o que está perto agora: muda o "Perto de você"
function pertoAgora() {
  const M = leve.mapa; if (!M || !leve.f) return {};
  const npc = maisPerto(M.npcs), bau = maisPerto(M.baus), totem = maisPerto(M.totens);
  return {
    npc: npc && dEu(npc) < (npc.f === 'leilao' ? PERTO.leilao : npc.f === 'pack' ? PERTO.pack : PERTO.npc) ? npc : null,
    car: leve.pk?.car?.onde === 2 || (leve.pk?.car?.onde === 1 && dEu(leve.pk.car) < PERTO.carrinho) ? leve.pk.car : null,
    chao: (leve.pk?.ch || []).filter(([, , , x, z]) => dEu({ x, z }) < PERTO.chao),
    bau: bau && dEu(bau) < PERTO.bau ? bau : null,
    totem: totem && dEu(totem) < PERTO.totem ? totem : null,
    // coletar (André 2026-11-25: "cliquei nos minérios de ferro... não aconteceu nada"): veios, árvores e soltos perto
    col: leve.f.c || [], veio: (leve.f.c || []).find((o) => o[3] === 'min' && o[2] <= 4) || null,
  };
}

// um item numa grade: o ícone, a quantidade e (se tem) o preço
function itemLeve(k, nome, cor, n, sub, sel, toque) {
  const d = el('div', 'ico qtd' + (sub != null ? ' preco' : '') + (sel ? ' sel' : '')), q = el('div', 'q');
  if (cor) q.style.borderColor = cor;
  q.append(desenhoItem(k, nome, cor)); if (n > 1) q.append(el('b', null, num(n)));
  d.title = nome; d.onclick = toque;
  // sem preço: o nome embaixo (a quantidade já vai no selo do ícone; antes saía repetida e o cristal azul ficava sem nome)
  d.append(q, sub != null ? el('small', null, num(sub)) : el('small', 'nomeIt', nome || ''));
  return d;
}
// grade da mochila: tocar escolhe o item (onde = o que o botão vai fazer)
function gradeMochila(onde, preco) {
  const f = el('div', 'icones');
  for (const [i, k, n, nome, cor, venda, cad] of leve.mo?.it || []) {
    if (onde === 'vender' && cad) continue;
    const sel = leve.sel?.onde === onde && leve.sel.i === i;
    f.append(itemLeve(k, nome, cor, n, preco ? venda : null, sel, () => { leve.sel = sel ? null : { onde, i, k, nome, n, preco: venda }; leve.sujo = true; desenharJogar(); }));
  }
  if (!f.childNodes.length) f.append(el('div', 'faz', 'Mochila vazia.'));
  return f;
}
// a janelinha de quantidade (André 2026-11-25: "mais intuitivo"): tocar num item abre no meio da tela com − / + / Tudo e um
// botão grande; não precisa do teclado (o número ainda aceita digitar). Tocar fora fecha. O número fica guardado em
// leve.sel.q, então a foto do servidor que refaz a tela não volta o valor.
function janelaLeve(corpo) {
  const fundo = el('div', 'janelaLeve'), cx = el('div', 'caixa');
  fundo.onclick = (e) => { if (e.target === fundo) { leve.sel = null; leve.sujo = true; desenharJogar(); } };
  cx.append(...corpo); fundo.append(cx);
  return fundo;
}
function linhaQtd(rot, max, fazer, extra, compra) {
  const S = leve.sel || {}, tudo = (S.k && temMo(S.k)) || max;
  if (!(S.q >= 1)) S.q = compra ? 1 : max;
  const q = el('input'); q.type = 'number'; q.min = 1; q.value = S.q; q.inputMode = 'numeric';
  const b = el('button', 'acao', rot(S.q));
  const por = (n) => { S.q = Math.max(1, n | 0); q.value = S.q; b.textContent = rot(S.q); };
  q.oninput = () => { S.q = Math.max(1, q.value | 0); b.textContent = rot(S.q); };
  const mm = el('div', 'mm'), menos = el('button', null, '−'), mais = el('button', null, '+');
  menos.onclick = () => por(S.q - 1); mais.onclick = () => por(S.q + 1);
  mm.append(menos, q, mais);
  if (compra) { const d = el('button', 'txt', '+10'); d.onclick = () => por(S.q + 10); mm.append(d); }
  else if (tudo > 1) { const t = el('button', 'txt', 'Tudo'); t.onclick = () => por(tudo); mm.append(t); }
  b.onclick = () => { b.disabled = true; setTimeout(() => { b.disabled = false; }, 800); fazer(S.q); leve.sel = null; leve.sujo = true; desenharJogar(); };
  const corpo = [el('div', 'nome', S.nome || ''), el('div', 'faz', S.n > 1 ? `Você tem ${num(tudo)}` : ''), mm];
  if (extra) { const x = el('div', 'extra'); x.append(...extra); corpo.push(x); }
  corpo.push(b);
  return janelaLeve(corpo);
}

function cartaoLoja(npc) {
  const c = el('div', 'card'); c.append(el('div', 'nome', npc.n.split(',')[0]));
  if (npc.f === 'loja') {
    c.append(el('div', 'faz', 'Comprar'));
    const f = el('div', 'icones');
    for (const o of leve.mapa.loja) { const sel = leve.sel?.onde === 'comprar' && leve.sel.i === o.i; const it = itemLeve(o.k, o.n, null, 1, o.preco, sel, () => { leve.sel = sel ? null : { onde: 'comprar', i: o.i, nome: o.n, preco: o.preco }; leve.sujo = true; desenharJogar(); }); it.append(el('small', 'nomeIt', o.n.replace(/^Semente de /, '🌱 '))); f.append(it); }
    c.append(f);
    if (leve.sel?.onde === 'comprar') { const S = leve.sel; c.append(linhaQtd((n) => `Comprar ${n} por ${n * S.preco} de ouro`, 1, (n) => mandar('item', { acao: 'comprar', i: S.i, n }), null, true)); }
  }
  if (npc.f === 'loja' || npc.v) {
    c.append(el('div', 'faz', 'Vender (toque no item)'));
    c.append(gradeMochila('vender', true));
    if (leve.sel?.onde === 'vender') { const S = leve.sel; c.append(linhaQtd((n) => `Vender ${n} por ~${n * S.preco} de ouro`, S.n, (n) => mandar('item', { acao: 'vender', i: S.i, n }))); }
  }
  return c;
}

function cartaoLeilao() {
  const c = el('div', 'card'), L = leve.leilao;
  c.append(el('div', 'nome', 'Otávio · Leilão'));
  if (!L) { c.append(el('div', 'faz', 'Abrindo o leilão…')); mandar('leilao', { acao: 'ver' }); return c; }
  const bt = el('div', 'bts'), modo = el('button', 'acao' + (leve.anunciar ? '' : ' cinza'), leve.anunciar ? 'Voltar a comprar' : 'Anunciar um item');
  modo.onclick = () => { leve.anunciar = !leve.anunciar; leve.sel = null; leve.sujo = true; desenharJogar(); };
  bt.append(modo);
  if (L.caixa.ouro || L.caixa.n) { const r = el('button', 'acao', `Retirar ${L.caixa.ouro ? L.caixa.ouro + ' de ouro' : ''}${L.caixa.ouro && L.caixa.n ? ' e ' : ''}${L.caixa.n ? L.caixa.n + ' itens' : ''}`); r.onclick = () => mandar('leilao', { acao: 'retirar' }); bt.append(r); }
  c.append(bt);
  if (leve.anunciar) {
    c.append(el('div', 'faz', 'Toque no item da mochila, ponha quantos e o preço (cada um).'));
    c.append(gradeMochila('anunciar', false));
    if (leve.sel?.onde === 'anunciar') {
      const S = leve.sel, preco = el('input'), horas = el('select');
      preco.type = 'number'; preco.min = 1; preco.placeholder = 'Preço de cada'; preco.inputMode = 'numeric';
      for (const h of L.horas || [24]) horas.append(opcao(h, `${h} h`, String(h) === S.hs));
      preco.value = S.pv || ''; preco.oninput = () => { S.pv = preco.value; }; horas.onchange = () => { S.hs = horas.value; };
      const taxa = el('div', 'faz', `Taxa: ${Math.round((L.taxaAnuncio || 0) * 100)}% do preço, paga na hora.`);
      c.append(linhaQtd((n) => `Anunciar ${n}`, S.n, (n) => { const p = preco.value | 0; if (p < 1) return aviso('Ponha o preço'); mandar('leilao', { acao: 'anunciar', i: S.i, n, preco: p, horas: Number(horas.value) }); }, [preco, horas, taxa]));
    }
  } else {
    const b = el('input'); b.type = 'search'; b.placeholder = 'Buscar item pelo nome'; b.className = 'busca'; b.value = leve.busca;
    b.onchange = () => { leve.busca = b.value; mandar('leilao', { acao: 'ver', busca: { texto: b.value.trim() || undefined } }); };
    c.append(b);
    const f = el('div', 'icones');
    for (const a of L.lista) { const sel = leve.sel?.onde === 'leilao' && leve.sel.id === a.id; f.append(itemLeve(a.k, a.nome, a.c, a.n, a.preco, sel, () => { leve.sel = sel ? null : { onde: 'leilao', id: a.id, nome: a.nome, n: a.n, preco: a.preco, v: a.casa ? 'a Casa' : a.v }; leve.sujo = true; desenharJogar(); })); }
    if (!L.lista.length) f.append(el('div', 'faz', 'Nada nessa busca.'));
    c.append(f);
    if (leve.sel?.onde === 'leilao') {
      const S = leve.sel, ok = el('button', 'acao', `Comprar por ${S.preco} de ouro`);
      ok.onclick = () => { ok.disabled = true; mandar('leilao', { acao: 'comprar', id: S.id }); leve.sel = null; leve.sujo = true; desenharJogar(); };
      c.append(janelaLeve([el('div', 'nome', `${S.n > 1 ? S.n + ' ' : ''}${S.nome}`), el('div', 'faz', `Vendido por ${S.v}`), ok]));
    }
  }
  if (L.meus.length) {
    c.append(el('div', 'faz', 'Seus anúncios (toque para cancelar)'));
    const f = el('div', 'icones');
    for (const a of L.meus) f.append(itemLeve(a.k, a.nome, a.c, a.n, a.preco, false, () => { if (confirm(`Cancelar o anúncio de ${a.nome}?`)) mandar('leilao', { acao: 'cancelar', id: a.id }); }));
    c.append(f);
  }
  return c;
}

function cartaoBauLeve(b) {
  // cada baú tem o seu estoque (2026-11-27): o aberto tem que ser este (b.p)
  const c = el('div', 'card'), B = leve.bau && leve.bau.cla === b.cla && (b.cla || !b.p || leve.bau.p === b.p) ? leve.bau : null;
  c.append(el('div', 'nome', b.cla ? 'Baú do Clã' : (B?.nome || b.nome || 'Seu baú')));
  if (!B) { c.append(el('div', 'faz', 'Abrindo…')); mandar('bau', { acao: 'abrir', cla: !!b.cla, ...(b.p ? { p: b.p } : {}) }); return c; }
  c.append(el('div', 'faz', `Dentro (${B.it.length}/${B.l}) · toque para tirar`));
  const f = el('div', 'icones');
  for (const [i, k, n, nome, cor] of B.it) { const sel = leve.sel?.onde === 'tirar' && leve.sel.i === i; f.append(itemLeve(k, nome, cor, n, null, sel, () => { leve.sel = sel ? null : { onde: 'tirar', i, nome, n }; leve.sujo = true; desenharJogar(); })); }
  if (!B.it.length) f.append(el('div', 'faz', 'Vazio.'));
  c.append(f);
  if (leve.sel?.onde === 'tirar') { const S = leve.sel; c.append(linhaQtd((n) => `Tirar ${n}`, S.n, (n) => mandar('bau', { acao: 'tirar', i: S.i, n, cla: !!b.cla, ...(b.p ? { p: b.p } : {}) }))); }
  c.append(el('div', 'faz', 'Mochila · toque para guardar'));
  c.append(gradeMochila('guardar', false));
  if (leve.sel?.onde === 'guardar') { const S = leve.sel; c.append(linhaQtd((n) => `Guardar ${n}`, S.n, (n) => mandar('bau', { acao: 'guardar', i: S.i, n, cla: !!b.cla, ...(b.p ? { p: b.p } : {}) }))); }
  return c;
}

function cartaoTotem(t) {
  const c = el('div', 'card'); c.append(el('div', 'nome', `Totem ${t.n}`));
  const outros = leve.mapa.totens.filter((o) => o.d && o.id !== t.id);
  if (!outros.length) c.append(el('div', 'faz', 'Nenhum outro totem descoberto ainda. Passe perto deles para descobrir.'));
  const bt = el('div', 'bts');
  for (const o of outros) { const b = el('button', 'acao cinza', `${o.n} · ${o.taxa}`); b.onclick = () => mandar('totem', { para: o.id }); bt.append(b); }
  c.append(bt);
  return c;
}

// ---------- pack e carrinho (PR 2 do modo leve, André 2026-11-25: "mais que combate quero fazer pack"). As mesmas
// mensagens do jogo ('pack', 'veiculo', 'packTime'); o servidor confere distância, material, vigor e tudo de novo.
const metros = (o) => { const d = Math.round(dEu(o)); return d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${d} m`; };
const bt = (txt, fazer, cinza) => { const b = el('button', 'acao' + (cinza ? ' cinza' : ''), txt); b.onclick = () => { b.disabled = true; setTimeout(() => { b.disabled = false; }, 800); fazer(); }; return b; };
const temMo = (k) => (leve.mo?.it || []).reduce((s, o) => s + (o[1] === k ? o[2] : 0), 0);
// a janela do NPC como a do jogo (conversa.gd): o nome, o que ele falou por último e um botão para cada ação dele (ACOES),
// "Missão: …" quando a história quer falar com ele, Conversar e Até logo. Cada botão faz o mesmo que no jogo.
const ACOES_NPC = { comprar: '🛒 Comprar', vender: '💰 Vender itens', consertar: '🔨 Consertar', habilidades: '⚔️ Habilidades', missao: '📜 Missão', cura: '💚 Curar', resetar: '↩️ Resetar build',
  passe: '🎫 Fazer passe da caverna', pack: '📦 Packs (fazer e entregar)', alquimia: '⚗️ Sintetizar catalisador', leilao: '⚖️ Leilão (comprar e vender)', guilda: '📋 Contratos da Guilda', recrutar: '🪖 Recrutar soldados' };
const npcFala = {}; // id -> o que ele disse por último (a fala aparece dentro da janela, como no jogo)
function cartaoNpc(npc) {
  const V = leve.npcVista?.id === npc.id ? leve.npcVista.v : '', ver = (v) => { leve.npcVista = v ? { id: npc.id, v } : null; leve.sel = null; leve.sujo = true; desenharJogar(); };
  if (V === 'leilao') return cartaoLeilao();
  if (V === 'pack' || (npc.f === 'pack' && !V)) return cartaoPackNpc(npc);
  if (V === 'comprar' || V === 'vender') { const c = cartaoLoja({ ...npc, f: V === 'comprar' ? 'loja' : 'compra', v: V === 'vender' ? 1 : 0 }); c.prepend(voltarNpc(ver)); return c; }
  const c = el('div', 'card'), nome = npc.n.split(',')[0];
  c.append(el('div', 'nome', npc.n));
  if (V === 'consertar') return cartaoConserto(c, ver);
  if (V === 'passe') return cartaoPasse(c, npc, ver);
  if (V === 'alquimia') return cartaoAlquimia(c, npc, ver);
  if (npcFala[npc.id]) c.append(el('div', 'dica', npcFala[npc.id]));
  const g = el('div', 'atalhos'), op = (t, f) => { const b = el('button', null, t); b.onclick = f; g.append(b); };
  if (leve.f?.hn === npc.id) op(`📜 Missão: ${leve.f.hm || ''}`, () => mandar('falar', { npc: npc.id, missao: true }));
  for (const a of npc.a || []) {
    if (a === 'missao' && leve.f?.hn === npc.id) continue;
    const ct = leve.mo?.ct;
    const t = a === 'consertar' ? (ct != null ? `🔨 Consertar · ${num(ct)} ouro` : '🔨 Consertar (tudo inteiro)') : ACOES_NPC[a];
    op(t, () => {
      if (a === 'comprar' || a === 'vender' || a === 'pack' || a === 'passe' || a === 'alquimia') return ver(a);
      if (a === 'leilao') { mandar('leilao', { acao: 'ver' }); return ver('leilao'); }
      if (a === 'consertar') { if (leve.mo?.cs?.length) return ver('consertar'); npcFala[npc.id] = 'Seu equipamento está inteiro. Volte quando ele apanhar lá fora.'; leve.sujo = true; return desenharJogar(); }
      if (a === 'habilidades') return irAba('personagem');
      if (a === 'guilda' || a === 'recrutar') return irAba(a === 'guilda' ? 'missoes' : 'cla');
      mandar('falar', { npc: npc.id }); // missão, cura, resetar: o servidor responde (fala)
    });
  }
  op('💬 Conversar', () => mandar('falar', { npc: npc.id, conversa: true }));
  op('👋 Até logo', () => { delete npcFala[npc.id]; abrirPainelLeve(''); });
  c.append(g);
  return c;
}
function voltarNpc(ver) { const b = el('button', 'txt', '‹ Voltar'); b.onclick = () => ver(''); return b; }
// conserto (a janela do conserto do jogo): Consertar tudo ou só a peça que quiser, cada uma inteira; msg 'item' consertar
function cartaoConserto(c, ver) {
  const cs = leve.mo?.cs || [], ct = leve.mo?.ct || 0, ouro = leve.f?.eu?.[7] | 0;
  c.append(voltarNpc(ver));
  if (!cs.length) { c.append(el('div', 'dica', 'Seu equipamento está inteiro. Volte quando ele apanhar lá fora.')); return c; }
  c.append(el('div', 'faz', 'Peças gastas · toque para consertar só ela'));
  for (const [t, k, nome, du, custo] of cs) {
    const r = el('div', 'recLeve'), x = el('div', 'n'); x.append(el('b', null, nome), el('small', null, du <= 0 ? 'QUEBRADA' : `Durabilidade ${du}/100 · ${t === 'l' ? 'vestida' : 'na mochila'}`));
    const b = el('button', 'on', `${num(custo)} ouro`); b.disabled = custo > ouro; b.onclick = () => mandar('item', { acao: 'consertar', lista: [t === 'l' ? { lugar: k } : { i: k }] });
    r.append(x, b); c.append(r);
  }
  const d = el('div', 'bts'), b = el('button', 'acao', `Consertar tudo · ${num(ct)} ouro`); b.disabled = ct > ouro; b.onclick = () => mandar('item', { acao: 'consertar' }); d.append(b); c.append(d);
  return c;
}
// Gaspar: o material do passe com tem/precisa (vermelho quando falta) e Fazer passe (msg 'item' fazer_passe)
function cartaoPasse(c, npc, ver) {
  c.append(voltarNpc(ver), el('div', 'dica', 'Ninguém passa do selo sem passe. Traga isto e eu faço um. Cada passe abre o selo uma vez.'));
  let falta = false;
  for (const [k, nome, q] of npc.ps || []) { const tem = contarMochila(k), r = el('div', 'faz', `${nome}: ${num(tem)}/${q}`); r.style.color = tem >= q ? '#7fdc6a' : '#f5675a'; if (tem < q) falta = true; c.append(r); }
  const d = el('div', 'bts'), b = el('button', 'acao', 'Fazer passe'); b.onclick = () => { if (falta) { npcFala[npc.id] = 'Ainda falta o que está em vermelho. Os monstros carregam isso, é só caçar.'; return ver(''); } mandar('item', { acao: 'fazer_passe' }); ver(''); }; d.append(b); c.append(d);
  return c;
}
// Mirela: cada catalisador que ela faz, com quanto custa e quanto você tem; 1 ou o máximo (msg 'item' sintetizar)
function cartaoAlquimia(c, npc, ver) {
  c.append(voltarNpc(ver), el('div', 'dica', 'Traga catalisadores fracos e ouro, que eu faço um mais forte. Até o Lendário.'));
  const ouro = leve.f?.eu?.[7] | 0;
  for (const [k, nome, de, deNome, n, preco] of npc.al || []) {
    const tem = contarMochila(de), max = Math.min(20, Math.floor(tem / n), Math.floor(ouro / preco));
    const r = el('div', 'recLeve'), x = el('div', 'n'); x.append(el('b', null, nome), el('small', null, `${n} ${deNome} (tem ${num(tem)}) + ${num(preco)} ouro`));
    const b1 = el('button', max >= 1 ? 'on' : null, 'Fazer 1'); b1.disabled = max < 1; b1.onclick = () => mandar('item', { acao: 'sintetizar', k, n: 1 });
    r.append(x, b1);
    if (max > 1) { const bm = el('button', 'on', `Fazer ${max}`); bm.onclick = () => mandar('item', { acao: 'sintetizar', k, n: max }); r.append(bm); }
    c.append(r);
  }
  return c;
}
const contarMochila = (k) => (leve.mo?.it || []).reduce((t, o) => t + (o[1] === k ? o[2] : 0), 0);
function cartaoPackNpc(npc) {
  const c = el('div', 'card'), K = leve.pk || {}, car = K.car;
  c.append(el('div', 'nome', `${npc.n.split(',')[0]} · ${npc.pk || 'Pack'}`));
  c.append(el('div', 'faz', 'Material para fazer o pack'));
  const f = el('div', 'icones');
  for (const [k, nome, q] of npc.custo || []) f.append(icone(k, nome, temMo(k), q));
  c.append(f);
  const b = el('div', 'bts');
  if (leve.fab) b.append(bt('Parar', () => mandar('fabricar', { parar: true }), true));
  else if (K.c && !car?.onde) b.append(el('span', 'faz', 'Costas ocupadas: entregue ou largue o pack antes de fazer outro.'));
  else if ((npc.custo || []).some(([k, , q]) => temMo(k) < q)) b.append(el('span', 'faz', 'Falta material (os vermelhos acima).')); // teste 2026-12-03: o botão aparecia com 0/2
  else b.append(bt(K.c && car?.onde ? 'Fazer pack (vai pro carrinho)' : 'Fazer pack', () => mandar('pack', { acao: 'fazer', npc: npc.id })));
  // entregar aqui: o das costas e os do carrinho (o carrinho precisa estar perto)
  const aqui = (K.e || []).find((o) => o[0] === npc.id);
  if (K.c) b.append(aqui?.[4] ? bt(`Entregar ${K.c[1]} · ${aqui[4]} de ouro`, () => mandar('pack', { acao: 'entregar', npc: npc.id, de: 'costas' })) : el('span', 'faz', 'Esse pack foi feito aqui: leve pra outro mercador.'));
  if (car?.n.length && aqui?.[5]) car.n.forEach(([, nome], i) => b.append(bt(`Entregar do carrinho: ${nome}`, () => mandar('pack', { acao: 'entregar', npc: npc.id, de: 'carrinho', i }), true)));
  c.append(b);
  c.append(el('div', 'faz', 'Fazer um pack gasta vigor. Nas costas você anda devagar e não corre; se cair, o pack fica no chão.'));
  return c;
}
// o que você carrega: pack nas costas, carrinho, packs no chão, onde entregar e as ordens de pack do time
function cartaoCarga(P) {
  const K = leve.pk; if (!K) return null;
  const car = K.car, c = el('div', 'card');
  c.append(el('div', 'nome', 'Pack e carrinho'));
  if (K.c) {
    c.append(el('div', 'faz', `Nas costas: ${K.c[1]}${K.c[2] ? ' (roubado: vale mais)' : ''}`));
    const b = el('div', 'bts');
    if (K.e?.length) b.append(bt(`🧭 Onde entregar (${K.e.length})`, () => { secAberta = rolarSec = 'mercadores'; abrirPainelLeve('lugares'); })); // teste 2026-12-03: depois de fazer o pack não dizia para onde levar
    if (P.car && P.car.onde === 1) b.append(bt('Pôr no carrinho', () => mandar('pack', { acao: 'por_carrinho' })));
    b.append(bt('Largar no chão', () => { if (confirm('Largar o pack no chão? Some em 30 min (só no palete ele fica).')) mandar('pack', { acao: 'largar' }); }, true));
    c.append(b);
  }
  for (const [g, , nome] of P.chao || []) { const b = el('div', 'bts'); b.append(bt(`Pegar ${nome} do chão`, () => mandar('pack', { acao: 'pegar', g }))); c.append(b); }
  if (car) {
    const comb = Math.round(car.comb), tq = car.tq;
    c.append(el('div', 'faz', `Carrinho Nv ${car.lv} · ${car.onde === 2 ? 'dirigindo' : car.onde === 1 ? `no chão a ${metros(car)}` : 'na mochila'} · packs ${car.n.length}/${car.cap} · combustível ${comb} m${car.q ? ' · QUEBRADO' : ''}`));
    const vm = el('div', 'vm'); vm.append(barra('Combustível', comb, tq, '#c58b3a'), barra('Carrinho', car.vida, car.vm, '#8a6a4a')); for (const d of vm.children) d.style.flex = '1'; c.append(vm);
    const b = el('div', 'bts');
    if (car.onde === 0 && K.tem) b.append(bt('Colocar carrinho', () => mandar('veiculo', { acao: 'colocar', k: 'carrinho' })));
    if (P.car && car.onde === 1 && !car.q) b.append(bt('Dirigir', () => mandar('veiculo', { acao: 'subir', k: 'carrinho' })));
    if (car.onde === 2) b.append(bt('Descer', () => mandar('veiculo', { acao: 'descer' })));
    if (P.car && comb < tq - 1) b.append(bt(K.gal ? `Pôr 1 galão (tem ${K.gal})` : 'Sem galão na mochila', () => mandar('veiculo', { acao: 'abastecer' }), !K.gal));
    if (P.car && car.q) b.append(bt('Consertar', () => mandar('veiculo', { acao: 'consertar' })));
    if (car.onde === 1 && !P.car) b.append(bt(`Ir até o carrinho (${metros(car)})`, () => irLeve({ x: car.x, z: car.z, nome: 'Carrinho' }), true));
    if (car.onde === 1) b.append(bt('Guardar na mochila', () => { if (!car.n.length || confirm('Os packs do carrinho ficam no chão. Guardar mesmo?')) mandar('veiculo', { acao: 'recolher' }); }, true));
    c.append(b);
    if (P.car && car.onde === 1 && car.n.length) {
      c.append(el('div', 'faz', 'No carrinho (toque para pôr nas costas)'));
      const f = el('div', 'icones');
      car.n.forEach(([k, nome], i) => f.append(itemLeve('pack', nome, '#b07a46', 1, null, false, () => { if (K.c) return aviso('Suas costas já estão ocupadas'); mandar('pack', { acao: 'tirar_carrinho', i }); })));
      c.append(f);
    }
  } else if (K.tem) { const b = el('div', 'bts'); b.append(bt('Colocar carrinho', () => mandar('veiculo', { acao: 'colocar', k: 'carrinho' }))); c.append(b); }
  // onde entregar: na lista Lugares > Mercadores, com quanto cada um paga (André 2026-11-25: "um milhão de botões isolados")
  if (K.tb) { // as ordens de pack do time (as mesmas da barra do time no jogo)
    c.append(el('div', 'faz', 'Pack do time (seus bots)'));
    const l = el('div', 'qtd-linha'), de = el('select'), pra = el('select');
    for (const [k, t] of [['palete', 'Do palete'], ['carrinho', 'Do carrinho'], ['mercante', 'Do navio']]) de.append(opcao(k, t));
    for (const [k, t] of [['carrinho', 'pro carrinho'], ['mercante', 'pro navio'], ['palete', 'pro palete'], ['mercador', 'pro mercador']]) pra.append(opcao(k, t));
    l.append(de, pra, bt('Mandar', () => mandar('packTime', { de: de.value, pra: pra.value, para: '*' })), bt('Parar', () => mandar('packTime', { de: 'parar', pra: '', para: '*' }), true));
    c.append(l);
  }
  return c.childNodes.length > 1 ? c : null;
}

// coletar pelo modo leve: as mesmas regras do jogo ('coletar': picareta/machado na mochila, vigor, nível da profissão);
// tocar anda até a borda e começa; o herói segue batendo até esgotar ou você tocar em Parar
const COLETA_VERBO = { min: ['⛏️', 'Minerar'], len: ['🪓', 'Cortar'], '': ['✋', 'Pegar'] };
function cartaoColeta(P) {
  if (!P.col?.length) return null;
  const c = el('div', 'card'); c.append(el('div', 'nome', 'Recursos aqui'));
  const b = el('div', 'bts');
  for (const [no, nome, d, pf] of P.col) {
    const [ic, verbo] = COLETA_VERBO[pf] || COLETA_VERBO[''], fazendo = leve.f.co?.[0] === no;
    b.append(bt(fazendo ? `Parar ${nome.toLowerCase()}` : `${ic} ${verbo}: ${nome}${d > 2 ? ` · ${d} m` : ''}`, () => mandar('leveColetar', { no, ...(fazendo ? { parar: true } : {}) }), fazendo));
  }
  c.append(b);
  c.append(el('div', 'faz', 'Precisa de picareta para minerar e machado para cortar (Criar > Ferramentas). Gasta vigor.'));
  return c;
}

// ---------- Lugares (André 2026-11-25: "menu igual do jogo real com todos os NPCs, recursos, mercadores, sanfonado,
// que pudesse clicar e ir para"). As seções do mapa do jogo (minimapa.gd SECOES), todas começam fechadas; tocar no nome
// leva o herói até lá pela estrada. Vilas, caçada e dungeons na ordem do jogo; o resto do mais perto ao mais longe.
const SECOES = [['vilas', 'Vilas e cidades'], ['totens', 'Totens'], ['caca', 'Caçada'], ['boss', 'Bosses'], ['dungeon', 'Dungeons'],
  ['recursos', 'Recursos'], ['pesca', 'Pescaria'], ['oficinas', 'Oficinas'], ['npcs', 'NPCs'], ['mercadores', 'Mercadores (entregas)']];
const PERTO_PRIMEIRO = new Set(['totens', 'recursos', 'oficinas', 'npcs', 'mercadores']);
// Mochila (André 2026-11-25: "pra aparecer nosso inventário"): recolhível como a lista Lugares; só mostra, tocar diz o
// nome e quantos. Vender, guardar e anunciar continuam nos cartões da loja, do baú e do leilão (perto deles)
let mochilaAberta = false;
function cartaoMochila() {
  const c = el('div', 'card sanfona'), cab = el('button', 'cab'), it = leve.mo?.it || [];
  cab.append(el('span', null, `${mochilaAberta ? '▾' : '▸'} Mochila`), el('small', 'faz', `${it.length}/${leve.mo?.l || 0}`));
  cab.onclick = () => { mochilaAberta = !mochilaAberta; leve.sujo = true; desenharJogar(); };
  c.append(cab);
  if (!mochilaAberta) return c;
  // etapa 2 (André 2026-11-26): o que está vestido em cima (tocar = ver e Tirar) e a mochila embaixo (tocar = ver,
  // Vestir, Usar, Trancar). As mesmas mensagens do jogo ('item' equipar/tirar/usar/cadeado).
  if (aba === 'mochila') {
    const eq = new Map((leve.mo?.eq || []).map((o) => [o[0], o])), v = el('div', 'icones');
    for (const [l, ic, nomeL] of VESTE) {
      const o = eq.get(l);
      if (o) v.append(itemLeve(o[1], o[2], o[3], 1, null, false, () => janelaPeca({ eq: o, nomeL })));
      else { const d = el('div', 'ico vazioEq'), q = el('div', 'q'); q.append(el('span', 'nvb', ic)); d.title = nomeL; d.append(q, el('small', null, nomeL)); d.onclick = () => aviso(`${nomeL}: nada vestido. Toque numa peça da mochila e em Vestir.`); v.append(d); }
    }
    c.append(el('div', 'faz', 'Vestindo'), v, el('div', 'faz', 'Mochila · toque num item'));
  }
  const f = el('div', 'icones');
  for (const o of it) { const [, k, n, nome, cor] = o; f.append(itemLeve(k, nome, cor, n, null, false, () => (aba === 'mochila' ? janelaPeca({ it: o }) : aviso(`${nome}: ${n}`)))); }
  if (!it.length) f.append(el('div', 'faz', 'Mochila vazia.'));
  c.append(f);
  return c;
}
const VESTE = [['cabeca', '🪖', 'Cabeça'], ['corpo', '🦺', 'Corpo'], ['pernas', '👖', 'Pernas'], ['pes', '🥾', 'Pés'], ['capa', '🧣', 'Capa'], ['acessorio', '💍', 'Acessório'], ['espada', '🗡️', 'Espada'], ['cajado', '🪄', 'Cajado']];
// a janela do lugar do corpo (como a do medalhão do jogo, menu.gd montar_janela): a peça vestida com durabilidade e
// reforço, Tirar, o aviso (melhor peça ou não) e as peças da mochila que servem ali, melhores primeiro, com Vestir
const VEREDITO = { m: ['Melhor', '#7fdc6a'], p: ['Pior', '#f5675a'], x: ['Melhor em parte', '#f0c050'], '': ['Igual', '#bbb'] };
function janelaLugar(l, nomeL) {
  const fechar = () => { const j = document.querySelector('.janelaLeve.peca'); if (j) j.remove(); };
  fechar();
  const atual = (leve.mo?.eq || []).find((o) => o[0] === l), moL = leve.mo?.l || 0, it = leve.mo?.it || [], cheia = moL && it.length >= moL;
  const opcoes = it.filter((o) => o[7] === 'e' && o[8] === l).sort((a, b) => (b[11]?.[1] || 0) - (a[11]?.[1] || 0));
  const corpo = [el('div', 'faz', nomeL.toUpperCase())], bts = el('div', 'bts');
  if (atual) {
    const nm = el('div', 'nome', atual[2]); if (atual[3]) nm.style.color = atual[3]; corpo.push(nm);
    if (atual[4]) corpo.push(el('div', null, atual[4].split(' · ').join('\n'))); corpo[corpo.length - 1].style.whiteSpace = 'pre-line';
    if (atual[5] != null) corpo.push(el('div', 'faz', atual[5] <= 0 ? `QUEBRADA · conserto ${num(atual[9])} ouro` : `Durabilidade ${atual[5]}/${atual[6]}`));
    if (atual[8]) corpo.push(el('div', 'faz', `Reforço +${atual[7]} de ${atual[8]}`));
    const t = el('button', 'acao cinza', 'Tirar'); t.disabled = !!cheia; t.onclick = () => { mandar('item', { acao: 'tirar', lugar: l }); fechar(); }; bts.append(t);
    if (atual[10]?.[1]) { const rf = el('button', 'acao', 'Reforçar'); rf.onclick = () => { fechar(); janelaReforco({ lugar: l }); }; bts.append(rf); }
  } else corpo.push(el('div', 'nome', 'Nada vestido'));
  const melhores = opcoes.filter((o) => o[11]?.[1] > 0.0001).length;
  const av = atual && cheia ? ['Mochila cheia: libere um lugar para tirar' + (opcoes.length ? ' (trocar funciona).' : '.'), '#f5675a']
    : !atual ? [opcoes.length ? `Tem ${opcoes.length} peça${opcoes.length === 1 ? '' : 's'} na mochila para este lugar` : 'Nenhuma peça na mochila para este lugar', opcoes.length ? '#7fdc6a' : '#999']
    : melhores ? [melhores === 1 ? '▲ Tem peça melhor na mochila' : `▲ Tem ${melhores} peças melhores na mochila`, '#7fdc6a'] : ['✓ É a sua melhor peça para este lugar', '#f0d28a'];
  const a = el('div', null, av[0]); a.style.color = av[1]; corpo.push(a);
  for (const o of opcoes) {
    const [i, , n, nome, cor, , , , , txt, , cmp] = o, r = el('div', 'recLeve'), x = el('div', 'n'), [vd, vc] = VEREDITO[cmp?.[0] || ''];
    const b = el('b', null, nome); if (cor) b.style.color = cor; const vv = el('small', null, atual ? `${vd}${cmp?.[2] ? ' · ' + cmp[2] : ''}` : txt); vv.style.color = atual ? vc : '';
    x.append(b, vv); const u = el('button', 'on', atual ? 'Trocar' : 'Vestir'); u.onclick = () => { mandar('item', { acao: 'equipar', i }); fechar(); };
    r.append(x, u); corpo.push(r);
  }
  const f = el('button', 'acao cinza', 'Fechar'); f.onclick = fechar; bts.append(f); corpo.push(bts);
  const j = janelaLeve(corpo); j.classList.add('peca'); j.onclick = (e) => { if (e.target === j) fechar(); };
  document.body.append(j);
}
// a janela da fornalha e do fogão (construcao.gd painel_forno): combustível, material, 2º material (aço), saída; pôr da
// mochila e tirar. Mensagens e regras do jogo (forno: abrir/por/tirar); a barra do fogo e do trabalho vêm do servidor
function janelaForno() {
  const F = leve.forno; if (!F || !F.it) return;
  const velha = document.querySelector('.janelaLeve.forno'), rolou = velha?.querySelector('.caixa')?.scrollTop || 0; if (velha) velha.remove();
  const fg = F.tipo === 'fogao', fechar = () => document.querySelector('.janelaLeve.forno')?.remove();
  const corpo = [el('div', 'nome', fg ? '🍲 Fogão' : '🔥 Fornalha')];
  const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : 0);
  const barra = (rot, v, cor) => { const d = el('div', 'faz', rot), b = el('div', 'progColeta'), i = el('i'); i.style.width = v + '%'; if (cor) i.style.background = cor; b.append(i); return [d, b]; };
  corpo.push(...barra(`Fogo${F.fogoK ? ' · ' + F.fogoK : ''}: ${Math.ceil(F.fogo || 0)} s`, pct(F.fogo, F.fogoMax), '#e8823a'));
  corpo.push(...barra(F.faz ? `${F.anda ? 'Fazendo' : 'Parado'} · ${F.faz}${F.dur ? ` (${F.dur} s cada)` : ''}` : 'Ponha material para começar', pct(F.prog, F.dur)));
  if (F.precisa) { const a = el('div', null, `Precisa de fogo de ${F.precisa}`); a.style.color = '#f5675a'; corpo.push(a); }
  if (F.pede2) { const a = el('div', null, `Falta ${F.pede2[1]} ${F.pede2[0]} no 2º material`); a.style.color = '#f5675a'; corpo.push(a); }
  const lugares = [['comb', 'Combustível'], ['ent', fg ? 'Panela' : 'Material'], ...(fg ? [] : [['ent2', '2º material']]), ['sai', 'Pronto']];
  for (const [l, rot] of lugares) {
    const o = F[l], r = el('div', 'recLeve'), x = el('div', 'n');
    x.append(el('b', null, rot), el('small', null, o ? `${o[2]} x${o[1]}` : 'vazio'));
    r.append(x);
    if (o) { const u = el('button', 'on', l === 'sai' ? 'Pegar' : 'Tirar'); u.onclick = () => mandar('forno', { acao: 'tirar', p: F.p, lugar: l }); r.append(u); }
    corpo.push(r);
  }
  if (F.it.length) corpo.push(el('div', 'faz', 'DA MOCHILA'));
  for (const [i, , n, nome, ls] of F.it) {
    const r = el('div', 'recLeve'), x = el('div', 'n'); x.append(el('b', null, `${nome} x${n}`)); r.append(x);
    for (const l of ls) { const u = el('button', 'on', l === 'comb' ? 'Queimar' : l === 'ent2' ? '2º' : 'Pôr'); u.onclick = () => mandar('forno', { acao: 'por', p: F.p, lugar: l, i, n }); r.append(u); }
    corpo.push(r);
  }
  if (F.bc?.length) corpo.push(el('div', 'faz', 'DO BAÚ DO CLÃ'));
  for (const [ci, , n, nome, ls] of F.bc || []) { // mesa do clã: o Baú do Clã vale como mochila (André 2026-11-29)
    const r = el('div', 'recLeve'), x = el('div', 'n'); x.append(el('b', null, `${nome} x${n}`)); r.append(x);
    for (const l of ls) { const u = el('button', 'on', l === 'comb' ? 'Queimar' : l === 'ent2' ? '2º' : 'Pôr'); u.onclick = () => mandar('forno', { acao: 'por', p: F.p, lugar: l, cla: true, c: ci }); r.append(u); }
    corpo.push(r);
  }
  if (fg) { // o prato vai para a panela: os ingredientes saem da mochila (FOGAO.receitas)
    corpo.push(el('div', 'faz', 'PRATOS'));
    for (const [faz, nome, pode, ing, nv] of F.pr || []) {
      const r = el('div', 'recLeve'), x = el('div', 'n'); x.append(el('b', null, nome), el('small', null, `${ing} · Cozinheiro Nv ${nv}`)); r.append(x);
      const u = el('button', 'on', pode > 0 ? `Pôr ${pode}` : 'Falta'); u.disabled = !(pode > 0); u.onclick = () => mandar('forno', { acao: 'por', p: F.p, lugar: 'ent', r: faz, n: pode }); r.append(u); corpo.push(r);
    }
  }
  const bts = el('div', 'bts'), f = el('button', 'acao cinza', 'Fechar'); f.onclick = fechar; bts.append(f); corpo.push(bts);
  const j = janelaLeve(corpo); j.classList.add('forno'); j.onclick = (e) => { if (e.target === j) fechar(); };
  const cx = j.querySelector('.caixa'); cx.style.maxHeight = '86vh'; cx.style.overflowY = 'auto'; cx.style.textAlign = 'left';
  document.body.append(j); cx.scrollTop = rolou;
  // o fogo e o trabalho andam: enquanto a janela está aberta, pede de novo a cada 2 s (como a do jogo, que conta sozinha)
  if (!leve.fornoTm) leve.fornoTm = setInterval(() => { if (!document.querySelector('.janelaLeve.forno') || !leve.sala) { clearInterval(leve.fornoTm); leve.fornoTm = null; return; } mandar('forno', { acao: 'abrir', p: leve.forno.p }); }, 2000);
}
// a janela do jantar do clã (jantar.gd _montar): escolher quem vem, Chamar, comida na mesa, Servir, sentar na cabeceira
function janelaJantar() {
  const J = leve.jantar || (leve.jantar = {}), I = J.info;
  J.esc ||= new Set();
  const velha = document.querySelector('.janelaLeve.jantar'); if (velha) velha.remove();
  const fechar = () => { document.querySelector('.janelaLeve.jantar')?.remove(); J.aberto = false; };
  const rede = (sub, extra) => mandar('cla', { acao: 'jantar', sub, ...(extra || {}) });
  const corpo = [el('div', 'nome', '🍖 Jantar do clã')];
  if (!I) corpo.push(el('div', 'faz', 'Carregando...'));
  else {
    const fase = I.fase || '', ms = I.m || [];
    const vem = ms.filter((r) => r.vem).length, sent = ms.filter((r) => r.sent).length;
    for (const id of [...J.esc]) if (!ms.some((r) => r.id === id && r.on && !r.vem)) J.esc.delete(id);
    const msg = !I.base ? 'Funde a base do clã: a Mesa do Clã fica nela.' : !I.tem ? 'A Mesa do Clã está na mochila: ponha na base (martelo, Móveis).'
      : fase === 'comendo' ? `Servido! Fique perto da mesa até o fim (${Math.ceil((I.falta || 0) / 60)} min) para a moral subir +${I.moral}.`
      : I.feito ? 'O jantar de hoje já foi. Amanhã tem mais.'
      : fase === 'chamando' ? `${vem - sent} a caminho, ${sent} sentado${sent === 1 ? '' : 's'}. Ponha um prato por recruta sentado e sirva.`
      : `Escolha quem vem (até ${I.max}) e toque em Chamar. Com você perto, a moral de cada um sobe +${I.moral}. Uma vez por dia.`;
    const m = el('div', null, msg); m.style.color = fase ? '#f0d28a' : ''; corpo.push(m);
    if (I.tem) {
      const fq = el('div', 'bts'); fq.style.flexWrap = 'wrap';
      for (const r of ms) {
        const marca = r.vem || J.esc.has(r.id);
        let t = String(r.nome).split(' ')[0]; if (r.vem) t += r.sent ? ' · sentado' : ' · vindo'; else if (!r.on) t += ' · fora';
        const b = el('button', 'acao' + (marca ? '' : ' cinza'), t); b.style.flex = '0 0 auto'; b.style.minHeight = '40px';
        b.disabled = !r.on || r.vem || fase === 'comendo' || !!I.feito;
        b.onclick = () => { if (J.esc.has(r.id)) J.esc.delete(r.id); else if (J.esc.size < I.max) J.esc.add(r.id); janelaJantar(); };
        fq.append(b);
      }
      if (!ms.length) corpo.push(el('div', 'faz', 'Sem recrutas: contrate no Recrutador.')); else corpo.push(fq);
      const lb = el('div', 'bts');
      if (fase !== 'comendo' && !I.feito) { const c = el('button', 'acao', 'Chamar'); c.disabled = !J.esc.size; c.onclick = () => { rede('chamar', { ids: [...J.esc] }); J.esc.clear(); }; lb.append(c); }
      if (fase === 'chamando') { const c = el('button', 'acao cinza', 'Cancelar'); c.onclick = () => rede('cancelar'); lb.append(c); }
      if (lb.childNodes.length) corpo.push(lb);
      if (fase) {
        const com = I.comida || [], pratos = com.reduce((a, o) => a + o[1], 0);
        corpo.push(el('div', 'faz', `COMIDA NA MESA · ${pratos}/${Math.max(sent, 1)} pratos${I.perto || fase === 'comendo' ? '' : ' (chegue perto da mesa para pôr)'}`));
        com.forEach(([, n, nome], s) => { const r = el('div', 'recLeve'), x = el('div', 'n'); x.append(el('b', null, `${nome} x${n}`)); r.append(x); if (fase === 'chamando') { const u = el('button', 'on', 'Tirar'); u.onclick = () => rede('tirarComida', { s }); r.append(u); } corpo.push(r); });
        if (fase === 'chamando') {
          corpo.push(el('div', 'faz', 'MOCHILA: toque numa comida para pôr na mesa'));
          if (!(I.cm || []).length) corpo.push(el('div', 'faz', 'Sem comida na mochila: cozinhe no fogão ou pesque.'));
          for (const [i, , n, nome] of I.cm || []) { const r = el('div', 'recLeve'), x = el('div', 'n'); x.append(el('b', null, `${nome} x${n}`)); r.append(x); const u = el('button', 'on', 'Pôr'); u.disabled = !I.perto; u.onclick = () => rede('comida', { i, n: Math.max(1, vem - pratos) }); r.append(u); corpo.push(r); }
        }
      }
      const la = el('div', 'bts');
      if (fase === 'chamando') { const c = el('button', 'acao', 'Servir'); c.disabled = !sent || !I.perto; c.onclick = () => rede('servir'); la.append(c); }
      if (fase && I.perto) { const c = el('button', 'acao cinza', J.sent ? 'Levantar' : 'Sentar na cabeceira'); c.onclick = () => rede(J.sent ? 'levantar' : 'sentar'); la.append(c); }
      if (la.childNodes.length) corpo.push(la);
    }
  }
  const bts = el('div', 'bts'), f = el('button', 'acao cinza', 'Fechar'); f.onclick = fechar; bts.append(f); corpo.push(bts);
  const j = janelaLeve(corpo); j.classList.add('jantar'); j.onclick = (e) => { if (e.target === j) fechar(); };
  const cx = j.querySelector('.caixa'); cx.style.maxHeight = '86vh'; cx.style.overflowY = 'auto';
  document.body.append(j);
  // quem chegou e sentou muda sozinho: enquanto aberta, pede o estado de novo a cada 3 s
  if (!J.tm) J.tm = setInterval(() => { if (!document.querySelector('.janelaLeve.jantar') || !leve.sala) { clearInterval(J.tm); J.tm = null; return; } rede('info'); }, 3000);
}
// a janela do navio (transporte.gd abrir_navio, 2026-12-01): o porão (toque num pack para pôr nas costas, num lugar
// vazio para pôr o das costas; só a bordo), o casco e as ações do jogo: Pilotar, Consertar, Sair do leme, Descer e Guardar
function janelaNavio() {
  const fechar = () => document.querySelector('.janelaLeve.navio')?.remove();
  const desenhar = () => {
    const F = leve.f, N = F?.nv; fechar(); if (!N || !N[0]) return;
    const [onde, , , , avariado, vida, n, vmax, cap] = N, leme = onde === 2, pp = F.np || [];
    const corpo = [el('div', 'nome', `⛵ Navio mercante${leme ? ' · no leme' : ''}`)];
    const vm = el('div', 'vm'); vm.append(barra('Porão', n, cap, '#6fb7c9'), avariado ? barra('AVARIADO', 0, vmax, '#c0392b') : barra('Casco', vida, vmax, '#5fae4a')); for (const d of vm.children) d.style.flex = '1'; corpo.push(vm);
    const g = el('div', 'icones');
    for (let i = 0; i < cap; i++) {
      const o = pp[i];
      if (o) g.append(itemLeve('pack', o[0].replace('Pack de ', ''), o[1], 1, null, false, () => { if (!leme) return aviso('Pra mexer no porão, suba no navio.'); if (leve.pk?.c) return aviso('Suas costas já estão ocupadas'); mandar('pack', { acao: 'tirar_porao', i }); }));
      else { const v = el('button', 'vazioSlot', i === pp.length ? '+' : ''); v.onclick = () => { if (!leme) return aviso('Pra mexer no porão, suba no navio.'); if (!leve.pk?.c) return aviso('Sem pack nas costas'); mandar('pack', { acao: 'por_porao' }); }; g.append(v); }
    }
    corpo.push(g);
    corpo.push(el('div', 'faz', leme ? 'Toque num pack pra pegar nas costas; num lugar vazio pra pôr o das costas.' : 'Pra mexer no porão, suba no navio (Pilotar).'));
    const b = el('div', 'bts'); b.style.flexWrap = 'wrap';
    if (!leme && !avariado) b.append(bt('Pilotar', () => { mandar('veiculo', { acao: 'subir', k: 'navio' }); fechar(); }));
    if (avariado || vida < vmax) b.append(bt(`Consertar${F.nc ? ` (${F.nc})` : ''}`, () => mandar('veiculo', { acao: 'consertar_navio' })));
    if (leme) { b.append(bt('Sair do leme', () => { mandar('veiculo', { acao: 'largar_leme' }); fechar(); }, true), bt('Descer', () => { mandar('veiculo', { acao: 'descer' }); fechar(); }, true)); }
    else b.append(bt('Guardar', () => { mandar('veiculo', { acao: 'guardar', k: 'navio' }); fechar(); }, true));
    b.append(bt('Fechar', fechar, true)); corpo.push(b);
    if (leme) corpo.push(el('div', 'faz', 'No leme: o joystick vira e acelera o navio, como no jogo.'));
    const j = janelaLeve(corpo); j.classList.add('navio'); j.onclick = (e) => { if (e.target === j) fechar(); };
    const cx = j.querySelector('.caixa'); cx.style.maxHeight = '86vh'; cx.style.overflowY = 'auto';
    document.body.append(j);
  };
  desenhar();
  // o porão muda (pôs, tirou, consertou): enquanto aberta, refaz quando a foto muda
  let ult = ''; const t = setInterval(() => { if (!document.querySelector('.janelaLeve.navio') || !leve.sala) return clearInterval(t); const k = JSON.stringify([leve.f?.nv, leve.f?.np, leve.f?.nc, leve.pk?.c]); if (k !== ult) { if (ult) desenhar(); ult = k; } }, 500);
}
// carrinho e pack no chão no mapa do leve (André 2026-12-02: "o carrinho tá um ponto pequeno que praticamente você não
// vê"): desenhados de cima, no tamanho de verdade quando dá zoom e nunca menores que um botão pequeno
// o navio de cima: o casco do jogo (VEICULOS.navio.solido.boca: meia boca ao longo do comprimento, popa -6,3 m e proa 5,8 m),
// o convés, o mastro e a vela; (a, b) é o leme (5,15 m atrás do meio), pm = pixels por metro, ry = rumo
const BOCA_NAVIO = [[-6.3, 0.95], [-5, 1.22], [-4, 1.4], [-2, 1.58], [0, 1.62], [2, 1.54], [4, 1.2], [5, 0.9], [5.8, 0.5]];
function desenharNavio(g, a, b, pm, ry, W) {
  const lw = Math.max(1.5, W / 320); g.save(); g.translate(a, b); g.rotate(-ry); g.translate(0, 5.15 * pm); g.lineWidth = lw;
  const casco = (k) => { g.beginPath(); BOCA_NAVIO.forEach(([y, x], i) => (i ? g.lineTo(x * k * pm, y * pm) : g.moveTo(x * k * pm, y * pm))); g.lineTo(0, 6.6 * pm); for (const [y, x] of [...BOCA_NAVIO].reverse()) g.lineTo(-x * k * pm, y * pm); g.closePath(); };
  g.fillStyle = 'rgba(0,0,0,.3)'; g.save(); g.translate(pm * 0.4, pm * 0.5); casco(1); g.fill(); g.restore(); // sombra na água
  g.fillStyle = '#6b4424'; g.strokeStyle = 'rgba(12,10,8,.95)'; casco(1); g.fill(); g.stroke(); // casco
  g.fillStyle = '#b8874f'; casco(0.78); g.fill(); // convés
  g.strokeStyle = 'rgba(90,58,30,.6)'; g.lineWidth = lw * 0.7; for (let x = -1; x <= 1; x++) { g.beginPath(); g.moveTo(x * 0.4 * pm, -5.6 * pm); g.lineTo(x * 0.4 * pm, 5.2 * pm); g.stroke(); } // tábuas
  g.fillStyle = '#efe6cf'; g.strokeStyle = 'rgba(60,44,28,.9)'; g.lineWidth = lw; g.beginPath(); g.moveTo(-2.3 * pm, 0.6 * pm); g.quadraticCurveTo(0, 1.6 * pm, 2.3 * pm, 0.6 * pm); g.lineTo(2.1 * pm, 0.1 * pm); g.quadraticCurveTo(0, 0.9 * pm, -2.1 * pm, 0.1 * pm); g.closePath(); g.fill(); g.stroke(); // a vela
  g.fillStyle = '#3a2614'; g.beginPath(); g.arc(0, 0.4 * pm, 0.28 * pm, 0, 6.283); g.fill(); // mastro
  g.restore();
}
function desenharObjeto(g, a, b, tipo, m, W) {
  const lw = Math.max(1.5, W / 320); g.save(); g.translate(a, b); g.lineWidth = lw; g.strokeStyle = 'rgba(12,10,8,.95)';
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(m * 0.08, m * 0.12, m * 1.05, m * 0.8, 0, 0, 6.283); g.fill(); // sombra
  if (tipo === 'carro') {
    g.fillStyle = '#2b2118'; for (const [x, y] of [[-0.95, -0.55], [0.95, -0.55], [-0.95, 0.55], [0.95, 0.55]]) { g.beginPath(); g.ellipse(x * m, y * m, m * 0.16, m * 0.3, 0, 0, 6.283); g.fill(); } // rodas
    g.fillStyle = '#9a6a3c'; g.beginPath(); g.roundRect(-m * 0.8, -m * 0.95, m * 1.6, m * 1.6, m * 0.12); g.fill(); g.stroke(); // caçamba
    g.strokeStyle = 'rgba(58,36,20,.7)'; for (const t of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo(t * m, -m * 0.88); g.lineTo(t * m, m * 0.58); g.stroke(); } // tábuas
    g.strokeStyle = '#5a3a1e'; g.lineWidth = lw * 1.4; g.beginPath(); g.moveTo(-m * 0.45, m * 0.65); g.lineTo(-m * 0.3, m * 1.25); g.moveTo(m * 0.45, m * 0.65); g.lineTo(m * 0.3, m * 1.25); g.stroke(); // varas de puxar
  } else {
    g.fillStyle = '#c8955a'; g.beginPath(); g.rect(-m * 0.8, -m * 0.8, m * 1.6, m * 1.6); g.fill(); g.stroke();
    g.strokeStyle = '#7a5230'; g.beginPath(); g.moveTo(-m * 0.8, -m * 0.8); g.lineTo(m * 0.8, m * 0.8); g.moveTo(m * 0.8, -m * 0.8); g.lineTo(-m * 0.8, m * 0.8); g.stroke(); // o X do caixote
    g.strokeRect(-m * 0.55, -m * 0.55, m * 1.1, m * 1.1);
  }
  g.restore();
}
// a festa do jogo (festa.gd, André 2026-11-11 "gerar endorfina"): a "janela do sistema" azul no meio da tela para missão
// cumprida, coisa liberada, missão nova, habilidade e profissão subindo, título novo e a emboscada da Escolta; uma depois
// da outra (fila), a borda da tela acende e o celular vibra. Subir de nível é a janelinha pequena lá em cima com o atalho
// "+N PONTOS" (abre o Personagem). Tudo HTML e CSS, nada desenhado por quadro (celular fraco)
const FESTA = { fila: [], atual: null, canto: null };
const AZUL = '#5fd3ff', VERM = '#ff5c47';
function festaAviso(t) {
  let m;
  if ((m = /^Nível (\d+)!(.*)$/.exec(t))) { festaNivel(+m[1], +(/\+(\d+) ponto/.exec(m[2])?.[1] || 0)); return true; }
  if (t.startsWith('Missão cumprida: ')) { const n = t.slice(17), i = n.lastIndexOf(' (+'); festaFaixa({ tipo: 'grande', cab: 'MISSÃO CONCLUÍDA', titulo: i > 0 ? n.slice(0, i) : n, sub: i > 0 ? n.slice(i + 2, -1) : '', dur: 3.2, tit: '#ffe7a8' }); return true; }
  if (t.startsWith('Título novo: ')) { const n = t.slice(13), i = n.lastIndexOf(' (+'); festaFaixa({ tipo: 'grande', cab: 'NOVO TÍTULO', titulo: i > 0 ? n.slice(0, i) : n, sub: i > 0 ? `${n.slice(i + 2, -1)}  ·  aba Títulos` : 'Use na aba Títulos do personagem', dur: 3, tit: '#ffe7a8' }); return true; }
  if (t.startsWith('Emboscada')) { const k = t.indexOf('!'); festaFaixa({ tipo: 'grande', cab: 'ESCOLTA DO CLÃ', titulo: t.includes('veio junto') ? 'EMBOSCADA FINAL!' : `${(k > 0 ? t.slice(0, k) : t).toUpperCase()}!`, sub: k > 0 ? t.slice(k + 1).trim() : '', cor: VERM, tit: '#ffb3a6', dur: 3 }); return true; }
  if (t.startsWith('Escolta do Clã falhou')) { festaFaixa({ tipo: 'grande', cab: 'ESCOLTA DO CLÃ', titulo: 'Falhou', sub: t.includes(':') ? t.slice(t.indexOf(':') + 1).trim() : 'Pode tentar de novo agora', cor: VERM, dur: 3 }); return true; }
  if (t.startsWith('Escolta do Clã cumprida')) return true;
  if (t.startsWith('Liberado: ')) { const f = FESTA.fila.find((o) => o.tipo === 'libera'); if (f) f.titulo += ', ' + t.slice(10); else festaFaixa({ tipo: 'libera', cab: 'NOVO RECURSO LIBERADO', titulo: t.slice(10), dur: 2.8 }); return true; }
  if (t.startsWith('Missão nova')) { festaFaixa({ tipo: 'pequena', cab: 'NOVA MISSÃO', titulo: t.replace(/^Missão nova:? ?/, ''), dur: 2.4 }); return true; }
  if ((m = /^(.+) subiu para o Nv (\d+)/.exec(t))) { festaFaixa({ tipo: 'pequena', cab: 'PROFISSÃO MELHOROU', titulo: `${m[1]}  Nv ${m[2]}`, dur: 2.4 }); return true; }
  if ((m = /^Pack entregue! \+(\d+) de ouro(.*)$/.exec(t))) { festaFaixa({ tipo: 'pequena', cab: 'PACK ENTREGUE', titulo: `+${num(+m[1])} de ouro`, sub: m[2].replace(/^ · /, '').trim(), cor: '#d9a84d', tit: '#ffd76a', dur: 2.6 }); return true; } // o toque de ouro da entrega (antes ficava atrás da faixa da profissão)
  if (/^(LENDÁRIO! |Que peixão! )?Pegou: /.test(t)) return true; // a pesca já mostra a faixa (evento pesca pegou)
  if ((m = /^(.+) subiu para Nv (\d+)!?$/.exec(t))) { festaFaixa({ tipo: 'pequena', cab: 'HABILIDADE MELHOROU', titulo: `${m[1]}  Nv ${m[2]}`, dur: 2.2 }); return true; }
  return false;
}
function festaBorda(cor, dur) {
  let b = $('festaBorda'); if (!b) { b = el('div', 'festaBorda'); b.id = 'festaBorda'; document.body.append(b); }
  b.style.setProperty('--cor', cor); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = `festaBorda ${dur}s ease-out forwards`;
}
const vibrar = (v) => { try { navigator.vibrate?.(v); } catch { /* sem vibrar */ } };
function festaFaixa(f) { FESTA.fila.push(f); if (!FESTA.atual) festaProxima(); }
function festaProxima() {
  FESTA.atual = FESTA.fila.shift() || null; const f = FESTA.atual; if (!f) return;
  const cor = f.cor || AZUL, d = el('div', `festa ${f.tipo}`); d.style.setProperty('--cor', cor); d.style.setProperty('--dur', f.dur + 's');
  const tit = el('div', 'tit', f.titulo); if (f.tit) tit.style.color = f.tit;
  d.append(el('div', 'cab', f.cab), tit); if (f.sub) d.append(el('div', 'sub', f.sub));
  document.body.append(d); festaBorda(cor, f.tipo === 'grande' ? 1.1 : 0.6); vibrar(f.tipo === 'grande' ? 70 : 25);
  setTimeout(() => { d.remove(); festaProxima(); }, f.dur * 1000);
}
function festaNivel(nv, pts) {
  const C = FESTA.canto;
  if (C && C.d.isConnected) { C.nv = nv; C.pts += pts; clearTimeout(C.t); } else FESTA.canto = { nv, pts, d: el('div', 'festaCanto') };
  const K = FESTA.canto, livres = Math.max(K.pts, leve.ms?.pe?.pts | 0);
  limpar(K.d); const tx = el('div', 'tx'); tx.append(el('div', 'cab', 'SUBIU DE NÍVEL'), el('div', 'tit', `Nível ${K.nv}`)); K.d.append(tx);
  if (livres > 0) { const b = el('button', null, `+${livres} PONTOS`); b.onclick = () => { K.d.remove(); irAba('personagem'); }; K.d.append(b); }
  K.d.style.top = document.body.classList.contains('leveTela') && $('topoJogo') ? Math.round($('topoJogo').getBoundingClientRect().bottom + 6) + 'px' : '';
  if (!K.d.isConnected) document.body.append(K.d);
  K.d.classList.remove('sai'); festaBorda(AZUL, 0.5); vibrar(40);
  K.t = setTimeout(() => { K.d.classList.add('sai'); setTimeout(() => { if (K.d.classList.contains('sai')) K.d.remove(); }, 300); }, livres > 0 ? 7000 : 3200);
}
// reforço (festa.reforco): deu certo = borda azul (a cada +5 vira a janela grande); falhou = borda vermelha
function festaReforco(ok, e, nome) {
  if (!ok) { festaBorda(VERM, 0.55); return; }
  if (e > 0 && e % 5 === 0) festaFaixa({ tipo: 'grande', cab: `REFORÇO +${e} ALCANÇADO`, titulo: nome || `+${e}`, dur: 2.6 }); else festaBorda(AZUL, 0.6);
}
// a janela do reforço (reforco.gd, André 2026-11-17): a peça, "+e → +e+1 · chance X% · custo", 1 vez / Até o máximo /
// Cancelar; a barrinha dourada enche em 1,6 s e mostra SUCESSO! ou FALHOU… (Voltou pra +N / Continua +N); toque continua
// (ou 1,8 s). No automático tenta de novo até o máximo, acabar o ouro ou o Cancelar. O servidor cobra e sorteia
let REF = null, tuneisDados = null;
function janelaReforco(onde) {
  if (REF) return;
  const R = REF = { onde, fase: 'pronta', auto: false, parar: false, fila: [], resp: null, protege: false, n: 0, ouro0: 0, e0: 0 };
  const peca = () => (onde.lugar ? (leve.mo?.eq || []).find((o) => o[0] === onde.lugar) : (leve.mo?.it || []).find((o) => o[0] === onde.i));
  const dados = () => { const P = peca(); return P ? { nome: onde.lugar ? P[2] : P[3], cor: onde.lugar ? P[3] : P[4], k: P[1], rf: onde.lugar ? P[10] : P[12] } : null; };
  const fechar = () => { document.querySelector('.janelaLeve.reforco')?.remove(); REF = null; leve.sujo = true; };
  const ouro = () => leve.f?.eu?.[7] | 0;
  let caixa, info, auto, barra, res, res2, toque, bts, uma, max, canc, fila, prot;
  const montar = () => {
    const d = dados(); if (!d) return fechar();
    const nm = el('div', 'nome', d.nome); if (d.cor) nm.style.color = d.cor;
    info = el('div', 'faz'); auto = el('div', 'faz'); auto.hidden = true;
    const bf = el('div', 'barra refBarra'); barra = el('b'); barra.style.width = '0%'; barra.style.background = '#ffd76a'; bf.append(barra);
    res = el('div', 'refRes'); res2 = el('div', 'faz'); res2.style.textAlign = 'center'; toque = el('div', 'faz', 'Toque para continuar'); toque.style.textAlign = 'center'; toque.hidden = true;
    fila = el('div', 'refFila');
    prot = el('label', 'opc'); const cx = el('input'); cx.type = 'checkbox'; cx.onchange = () => { R.protege = cx.checked; }; prot.append(cx, document.createTextNode(''));
    bts = el('div', 'bts'); uma = el('button', 'acao', '1 vez'); max = el('button', 'acao', 'Até o máximo'); bts.append(uma, max);
    canc = el('button', 'acao cinza', 'Cancelar'); const b2 = el('div', 'bts'); b2.append(canc);
    uma.onclick = () => iniciar(false); max.onclick = () => iniciar(true);
    canc.onclick = () => { if (R.fase === 'pronta') fechar(); else if (R.auto) { R.parar = true; canc.textContent = 'Vai parar depois deste'; canc.disabled = true; } };
    const j = janelaLeve([nm, info, auto, bf, res, res2, toque, fila, prot, bts, b2]); j.classList.add('reforco');
    caixa = j.querySelector('.caixa');
    j.onclick = (e) => { if (R.fase === 'resultado') continuar(); else if (e.target === j && R.fase === 'pronta') fechar(); };
    document.body.append(j);
  };
  const pintarInfo = () => {
    const d = dados(); if (!d) return;
    const [e, mx, ch, custo, mat, , np] = d.rf;
    info.textContent = e >= mx ? `+${e} · no máximo da peça` : `+${e} → +${e + 1} · chance ${ch}% · ${custo ? `${num(custo)} de ouro` : 'grátis (missão)'}${mat ? ` · ${mat}` : ''}`;
    prot.hidden = !np; prot.lastChild.textContent = ` Proteção: se falhar, não volta (tem ${np})`; if (!np) R.protege = false; prot.firstChild.checked = R.protege;
  };
  const preparar = () => {
    const d = dados(); if (!d) return fechar();
    R.fase = 'pronta'; pintarInfo(); auto.hidden = true; barra.style.width = '0%'; barra.style.background = '#ffd76a'; caixa.style.borderColor = ''; caixa.style.boxShadow = '';
    const erro = d.rf[5]; res.textContent = erro || ''; res.className = 'refRes' + (erro ? ' erro' : ''); res2.textContent = ''; toque.hidden = true;
    uma.disabled = max.disabled = !!erro; canc.disabled = false; canc.textContent = 'Cancelar'; fila.hidden = !R.fila.length;
  };
  const resumo = (por) => { const d = dados(), e = d ? d.rf[0] : R.e0; return `Reforço automático parou (${por}): +${R.e0} → +${e} · ${R.n} ${R.n === 1 ? 'tentativa' : 'tentativas'} · ${R.ouro0 - ouro()} de ouro`; };
  const iniciar = (a) => { if (R.fase !== 'pronta') return; const d = dados(); if (!d) return fechar(); R.auto = a; R.parar = false; if (a) { R.n = 0; R.ouro0 = ouro(); R.e0 = d.rf[0]; } tentar(); };
  const tentar = () => {
    const d = dados(); if (!d) return fechar();
    if (d.rf[5]) { aviso(R.auto && R.n > 0 ? resumo(d.rf[5]) : d.rf[5]); return preparar(); }
    pintarInfo(); R.n++;
    auto.hidden = !R.auto; auto.textContent = `Automático: tentativa ${R.n} · ${R.ouro0 - ouro() + d.rf[3]} de ouro`;
    res.textContent = 'Reforçando…'; res.className = 'refRes'; res2.textContent = ''; toque.hidden = true; caixa.style.borderColor = ''; caixa.style.boxShadow = '';
    barra.style.transition = 'none'; barra.style.width = '0%'; barra.style.background = '#ffd76a';
    uma.disabled = max.disabled = true; canc.disabled = !R.auto; canc.textContent = R.auto ? '⏹ Cancelar' : 'Cancelar'; fila.hidden = false;
    R.resp = null; R.fase = 'barra'; R.ini = performance.now();
    mandar('item', { acao: 'reforcar', ...onde, ...(R.protege ? { protege: true } : {}) });
    requestAnimationFrame(() => { barra.style.transition = 'width 1.6s linear'; barra.style.width = '100%'; });
    const esperar = () => { if (REF !== R) return; if (performance.now() - R.ini >= 1600 && R.resp) return mostrar(); setTimeout(esperar, 100); };
    setTimeout(esperar, 100);
  };
  const mostrar = () => {
    const r = R.resp; if (r.erro) { aviso(r.erro); return preparar(); }
    const ok = !!r.ok, de = r.de | 0, e = r.e | 0; R.fase = 'resultado'; R.t = performance.now();
    barra.style.transition = 'none'; barra.style.width = '100%'; barra.style.background = ok ? '#6ee06a' : '#c0503a';
    caixa.style.borderColor = ok ? '#7fe06a' : '#ff6f5a'; caixa.style.boxShadow = `0 0 18px ${ok ? 'rgba(120,255,110,.35)' : 'rgba(255,90,70,.3)'}`;
    res.className = 'refRes ' + (ok ? 'ok' : 'falhou'); res.textContent = ok ? 'SUCESSO!' : 'FALHOU…';
    res2.textContent = ok ? (r.nome || '') : e < de ? `Voltou pra +${e}` : r.salvo ? `Protegido: continua +${e}` : `Continua +${e}`;
    toque.hidden = false; R.fila.push([de + 1, ok]); fila.append(el('span', ok ? 'ok' : 'falhou', `+${de + 1}`));
    vibrar(ok ? [40, 60, 40] : 120); festaReforco(ok, e, r.nome);
    setTimeout(() => { if (REF === R && R.fase === 'resultado' && performance.now() - R.t >= 1750) continuar(); }, 1800);
  };
  const continuar = () => {
    if (R.fase !== 'resultado') return;
    const d = dados(), r = R.resp;
    if (R.auto && !R.parar && d && (r.e | 0) < d.rf[1]) { // espera a mochila nova chegar (até 1,5 s) para cobrar e mostrar certo
      R.fase = 'esperar'; const t0 = performance.now();
      const ver = () => { if (REF !== R) return; const q = dados(); if (performance.now() - t0 > 1500 || (q && q.rf[0] === (r.e | 0))) return tentar(); setTimeout(ver, 100); };
      return ver();
    }
    if (R.auto && R.n > 0) aviso(resumo(R.parar ? 'cancelado' : 'a peça chegou no máximo'));
    R.auto = false; preparar();
  };
  montar(); preparar();
}
// catalisador (menu.gd perguntar_evoluir / perguntar_destruir, André 2026-11-07): Evoluir sobe a raridade com catalisador
// e material perto da bigorna (arma) ou da bancada (armadura); Destruir dá catalisador. A barrinha é a de criar (fabricando)
const RAR_COR = ['#cfc8b8', '#5aa8ff', '#b974ff', '#ffb03a', '#ff5a72'];
function janelaEvoluir(it) {
  const [i, , , nome, cor] = it, [r, rn, mats, falha, sorte, motivo] = it[13], e = it[12]?.[0] | 0;
  const a = el('div', 'nome'), de = el('span', null, nome); de.style.color = cor; const pa = el('span', null, ` → ${rn}`); pa.style.color = RAR_COR[r]; a.append(de, pa);
  const m = el('div', 'icones');
  for (const [n, tem, prec] of mats) { const d = el('div', 'faz', `${n} ${tem}/${prec}`); d.style.color = tem >= prec ? '#8fe07a' : '#e0806a'; m.append(d); }
  m.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px 12px;justify-content:center';
  const ch = el('div', 'faz', `Falha ${falha}% (perde o catalisador e o material, a peça fica)${sorte > 0 ? ` · sorte ${sorte}% (pula uma raridade)` : ''}. A peça nova sai +0.`);
  const corpo = [a, m, ch]; if (e > 0) corpo.push(el('div', 'faz', `Atenção: perde o reforço +${e}.`));
  if (motivo) { const f = el('div', 'refRes erro', `✖ ${motivo}`); corpo.push(f); }
  const b = el('div', 'bts'), ok = el('button', 'acao', 'Evoluir'), no = el('button', 'acao cinza', 'Cancelar');
  ok.disabled = !!motivo; ok.onclick = () => { mandar('item', { acao: 'evoluir', i }); J.remove(); }; no.onclick = () => J.remove(); b.append(ok, no); corpo.push(b);
  const J = janelaLeve(corpo); J.onclick = (ev) => { if (ev.target === J) J.remove(); }; document.body.append(J);
}
function janelaDestruir(it) {
  const [i, , , nome] = it, [da, n, rf] = it[14], e = it[12]?.[0] | 0;
  const corpo = [el('div', 'nome', `Destruir ${nome}?`), el('div', 'faz', 'A peça some e vira catalisador:'), el('div', null, da)];
  if (e > 0) corpo.push(el('div', 'faz', `Atenção: perde o reforço +${e}.`));
  if (n > 1) corpo.push(el('div', 'faz', `Ou destrua de uma vez todas as ${n} ${rf} da mochila (sem cadeado).`));
  const b = el('div', 'bts'), J = janelaLeve(corpo);
  const s = el('button', 'acao', 'Só esta'); s.onclick = () => { mandar('item', { acao: 'destruir', i }); J.remove(); }; b.append(s);
  if (n > 1) { const t = el('button', 'acao', `Todas ${rf} · ${n}`); t.onclick = () => { J.remove(); confirmar(`Destruir as ${n} peças ${rf} da mochila? Cada uma faz a própria barrinha. Peças com cadeado e as do corpo ficam.`, () => mandar('item', { acao: 'destruir', raridade: it[14][3] })); }; b.append(t); }
  const no = el('button', 'acao cinza', 'Cancelar'); no.onclick = () => J.remove(); b.append(no);
  J.firstChild.append(b); J.onclick = (ev) => { if (ev.target === J) J.remove(); }; document.body.append(J);
}
// a janelinha da peça: nome, o que dá, o que você usa no mesmo lugar (para comparar) e os botões que valem
function janelaPeca({ it, eq, nomeL }) {
  const fechar = () => { const j = document.querySelector('.janelaLeve.peca'); if (j) j.remove(); };
  fechar();
  const corpo = [], bts = el('div', 'bts');
  const acao = (txt, m, cinza) => { const b = el('button', 'acao' + (cinza ? ' cinza' : ''), txt); b.onclick = () => { mandar('item', m); fechar(); }; bts.append(b); };
  if (eq) {
    corpo.push(el('div', 'nome', eq[2]), el('div', 'faz', `${nomeL} · vestido`), el('div', null, eq[4] || ''));
    acao('Tirar', { acao: 'tirar', lugar: eq[0] }, true);
    if (eq[10]?.[1]) { const b = el('button', 'acao', 'Reforçar'); b.onclick = () => { fechar(); janelaReforco({ lugar: eq[0] }); }; bts.append(b); } // um botão só abre a janela do reforço (reforco.gd)
  } else {
    const [i, , n, nome, , preco, cad, tipo, lugar, txt] = it;
    corpo.push(el('div', 'nome', n > 1 ? `${nome} ×${n}` : nome));
    if (txt) corpo.push(el('div', null, txt));
    if (tipo === 'e') {
      const agora = (leve.mo?.eq || []).find((o) => o[0] === lugar);
      corpo.push(el('div', 'faz', agora ? `Você usa: ${agora[2]}${agora[4] ? ' · ' + agora[4] : ''}` : `${VESTE.find((v) => v[0] === lugar)?.[2] || ''}: nada vestido`));
      acao(agora ? 'Trocar' : 'Vestir', { acao: 'equipar', i });
      if (it[12]?.[1]) { const b = el('button', 'acao', 'Reforçar'); b.onclick = () => { fechar(); janelaReforco({ i }); }; bts.append(b); }
      if (it[13]) { const b = el('button', 'acao', 'Evoluir'); b.onclick = () => { fechar(); janelaEvoluir(it); }; bts.append(b); } // catalisador (menu.gd): só da mochila
      if (it[14] && !cad) { const b = el('button', 'acao cinza', 'Destruir'); b.style.color = '#ff8a72'; b.onclick = () => { fechar(); janelaDestruir(it); }; bts.append(b); }
    }
    if (tipo === 'u') acao(it[10] || 'Usar', { acao: 'usar', i }); // [10]: o rótulo do jogo (carrinho: Colocar no chão / Guardar carrinho)
    acao(cad ? '🔓 Destrancar' : '🔒 Trancar', { acao: 'cadeado', i }, true);
    corpo.push(el('div', 'faz', `${cad ? 'Trancado: não vende nem joga fora. ' : ''}Vende por ${num(preco)} de ouro na loja.`));
  }
  const x = el('button', 'acao cinza', 'Fechar'); x.onclick = fechar; bts.append(x);
  corpo.push(bts);
  const j = janelaLeve(corpo); j.classList.add('peca'); j.onclick = (e) => { if (e.target === j) fechar(); };
  document.body.append(j);
}

// Criar (André 2026-11-25): mesmas receitas e regras do jogo; o servidor manda a lista (leveReceitas) e confere tudo de novo
// ao criar. Recolhido por padrão; só pede a lista enquanto está aberto. Precisa estar perto da estação (bigorna, bancada...).
let criarAberto = false, criarSel = '', estRec = '', buscaRec = '';
function pedirReceitas(ver) { mandar('leveReceitas', { ver }); if (!ver) leve.rc = null; }
function cartaoCriar() {
  const c = el('div', 'card sanfona'), cab = el('button', 'cab'), RC = leve.rc;
  cab.append(el('span', null, `${criarAberto ? '▾' : '▸'} Criar`), el('small', 'faz', criarAberto ? '' : 'ferreiro, alfaiate, cozinha'));
  cab.onclick = () => { criarAberto = !criarAberto; pedirReceitas(criarAberto); leve.sujo = true; desenharJogar(); };
  c.append(cab);
  if (!criarAberto) return c;
  if (!RC) { c.append(el('div', 'faz', 'Abrindo…')); return c; }
  if (leve.fab) c.append(el('div', 'nome', `Fazendo ${leve.fab.nome}…`), bt('Parar', () => mandar('fabricar', { parar: true }), true));
  // a Recipedia do jogo (menu.gd montar_recipedia, André 2026-11-21): busca pelo nome e os filtros de estação; carvão e
  // barras aparecem (Fornalha) para consultar e se fazem na janela da fornalha
  const ch = el('div', 'chips'); ch.style.flexWrap = 'wrap'; ch.style.marginBottom = '8px';
  for (const [k, n] of [['', 'Todas'], ['ferramentas', 'Ferramentas'], ['bancada', 'Bancada'], ['bigorna', 'Bigorna'], ['fornalha', 'Fornalha'], ['fogao', 'Fogão'], ['estacoes', 'Estações'], ['casa', 'Casa'], ['moveis', 'Móveis'], ['cla', 'Clã']]) {
    const b = el('button', estRec === k ? 'ativo' : null, n); b.onclick = () => { estRec = k; leve.sujo = true; desenharJogar(); }; ch.append(b);
  }
  const busca = el('input'), lista = el('div'); busca.type = 'search'; busca.className = 'busca'; busca.placeholder = '🔍 Buscar receita'; busca.value = buscaRec; busca.style.boxSizing = 'border-box';
  busca.oninput = () => { buscaRec = busca.value; montar(); };
  c.append(ch, busca, lista);
  // Ferramentas, Estações, Casa, Móveis e Clã (os submenus do Criar do jogo, msg 'fabricar'): o machado e a picareta de
  // pedra se fazem na mão; o resto pede bancada perto (o servidor diz o motivo, como no jogo)
  const GRUPO = { ferramentas: 'Ferramentas', estacoes: 'Estações', casa: 'Casa', moveis: 'Móveis', cla: 'Clã' };
  const obras = (t, so) => { let algum = false, g0 = '';
    for (const [k, nome, usa, g, banc, motivo, seg, varios] of RC.ob || []) {
      if ((so ? g !== so : estRec && g !== estRec) || (t && !semAcento(nome).includes(t))) continue; algum = true;
      if (g !== g0) { g0 = g; lista.append(el('div', 'faz', GRUPO[g] || g)); }
      const id = 'ob:' + k, sel = criarSel === id;
      const b = el('button', 'linha' + (sel ? ' ativo' : '')); b.append(el('span', null, nome), el('span', null, motivo ? '✕' : `${seg} s`));
      b.onclick = () => { criarSel = sel ? '' : id; leve.sel = sel ? null : { onde: 'obra' }; leve.sujo = true; desenharJogar(); }; lista.append(b);
      if (!sel) continue;
      const f = el('div', 'icones'); for (const [m, n, q] of usa) f.append(icone(m, n, temMo(m), q)); lista.append(f);
      if (motivo) {
        lista.append(el('div', 'faz', motivo));
        const E = banc && /bancada/.test(motivo) && RC.est.filter((o) => o[0] === 'bancada').sort((a, b) => dEu({ x: a[2], z: a[3] }) - dEu({ x: b[2], z: b[3] }))[0];
        if (E) lista.append(bt(`Ir até ${E[1].split(',')[0]} · ${metros({ x: E[2], z: E[3] })}`, () => irLeve({ x: E[2], z: E[3] + 1.5, nome: E[1].split(',')[0] })));
      } else if (!leve.fab) lista.append(varios ? linhaQtd((n) => `Criar ${n}`, 1, (n) => { criarSel = ''; mandar('fabricar', { k, n: Math.min(RC.max, n) }); }, [], true) : bt(`Criar ${nome}`, () => { criarSel = ''; mandar('fabricar', { k, n: 1 }); }));
    }
    return algum;
  };
  const montar = () => { limpar(lista); const t = semAcento(buscaRec), c = lista; let algum = false;
  if (!estRec || estRec === 'ferramentas') algum = obras(t, 'ferramentas') || algum; // ferramentas primeiro: é o que o novato precisa antes de tudo
  if (GRUPO[estRec] && estRec !== 'ferramentas') algum = obras(t) || algum;
  let est = '';
  for (const [r, nome, usa, ek, estNome, perto, motivo, seg] of RC.r) {
    if ((estRec && ek !== estRec) || (t && !semAcento(nome).includes(t))) continue; algum = true;
    if (estNome !== est) {
      est = estNome; const k = RC.r.find((o) => o[4] === est)[3], perto = RC.r.some((o) => o[4] === est && o[5]);
      c.append(el('div', 'faz', `${estNome}${perto ? ' · você está perto' : ''}`));
      // ir até a estação mais perto (pública ou do seu terreno) pela estrada, como no mapa
      const E = RC.est.filter((o) => o[0] === k).sort((a, b) => dEu({ x: a[2], z: a[3] }) - dEu({ x: b[2], z: b[3] }))[0];
      if (E && !perto) c.append(bt(`Ir até ${E[1].split(',')[0]} · ${metros({ x: E[2], z: E[3] })}`, () => irLeve({ x: E[2], z: E[3] + 1.5, nome: E[1].split(',')[0] })));
    }
    const sel = criarSel === r, ruim = motivo || !perto;
    const b = el('button', 'linha' + (sel ? ' ativo' : '')); b.append(el('span', null, nome), el('span', null, ruim ? '✕' : `${seg} s`));
    b.onclick = () => { const fecha = sel && leve.sel?.onde === 'criar'; criarSel = fecha ? '' : r; leve.sel = fecha ? null : { onde: 'criar', r, nome }; leve.sujo = true; desenharJogar(); };
    c.append(b);
    if (!sel) continue;
    const f = el('div', 'icones'); for (const [k, n, q] of usa) f.append(icone(k, n, temMo(k), q)); c.append(f);
    if (ek === 'fornalha') { c.append(el('div', 'faz', 'Carvão e barras se fazem na Fornalha: chegue perto dela e toque no balão.')); continue; }
    if (motivo) c.append(el('div', 'faz', motivo)); else if (!perto) c.append(el('div', 'faz', `Vá até ${estNome.toLowerCase()} (botão acima)`));
    // a janelinha de quantidade (jogo leve mais simples): o material vai junto; tocar fora fecha e desmarca
    if (!ruim && !leve.fab && leve.sel?.onde === 'criar' && leve.sel.r === r) { const g = el('div', 'icones'); for (const [k, n, q] of usa) g.append(icone(k, n, temMo(k), q)); c.append(linhaQtd((n) => `Criar ${n}`, 1, (n) => { criarSel = ''; mandar('criar', { r, n: Math.min(RC.max, n) }); }, [g], true)); }
  }
  if (!estRec) for (const g of ['estacoes', 'casa', 'moveis', 'cla']) algum = obras(t, g) || algum;
  if (!algum) c.append(el('div', 'faz', t ? 'Nada encontrado.' : 'Nenhuma receita aqui.'));
  };
  montar();
  return c;
}

let lugaresAberto = false, secAberta = '', buscaLug = '', rolarSec = ''; // tudo fechado; uma seção aberta por vez (como no jogo: toca abre, toca de novo fecha)
function cartaoLugares(M) {
  const c = el('div', 'card sanfona'), cab = el('button', 'cab');
  cab.append(el('span', null, `${lugaresAberto ? '▾' : '▸'} Lugares`), el('small', 'faz', 'toque para ir'));
  cab.onclick = () => { lugaresAberto = !lugaresAberto; leve.sujo = true; desenharJogar(); };
  c.append(cab);
  if (!lugaresAberto) return c;
  // 3 (André 2026-11-25): os lugares mais usados em 4 botões grandes (1 toque e o herói vai) e a busca pelo nome; as seções
  // continuam embaixo. Ir fecha o painel para ver o mapa.
  const ir = (a) => { irLeve(a); painelLeve = ''; leve.sujo = true; desenharJogar(); };
  // recurso (veio, árvore, solto): o servidor escolhe o mais perto desse tipo que não está esgotado (André 2026-11-25)
  const irLugar = (a) => { if (a.t) { abrirMapaGeral(false, true); mandar('leveIrRecurso', { t: a.t }); painelLeve = ''; leve.sujo = true; desenharJogar(); } else ir(a); };
  const base = M.lug.find((o) => o[0] === 'vilas' && o[1] === 'Base do clã'), nPerto = (f) => maisPerto(M.npcs.filter(f));
  const tot = maisPerto(M.totens.filter((t) => t.d)), lei = nPerto((n) => n.f === 'leilao'), loja = nPerto((n) => n.f === 'loja');
  const at = el('div', 'atalhos');
  for (const [txt, o] of [['🏰 Minha base', base && { x: base[2], z: base[3], nome: 'Base do clã' }], ['🗿 Totem mais perto', tot && { x: tot.x, z: tot.z, nome: `Totem ${tot.n}` }],
    ['⚖️ Leilão', lei && { x: lei.x, z: lei.z, nome: lei.n.split(',')[0] }], ['🛒 Loja mais perto', loja && { x: loja.x, z: loja.z, nome: loja.n.split(',')[0] }]]) {
    const b = el('button'); b.append(document.createTextNode(txt), el('small', null, o ? metros(o) : 'nenhum'));
    b.disabled = !o; if (o) b.onclick = () => ir(o); at.append(b);
  }
  c.append(at);
  const busca = el('input'), achados = el('div');
  busca.type = 'search'; busca.className = 'busca'; busca.placeholder = '🔍 Buscar lugar pelo nome'; busca.value = buscaLug;
  const achar = () => {
    buscaLug = busca.value; limpar(achados); const t = semAcento(buscaLug); if (!t) return;
    const r = M.lug.filter((o) => semAcento(o[1]).includes(t)).sort((a, b) => dEu({ x: a[2], z: a[3] }) - dEu({ x: b[2], z: b[3] })).slice(0, 12);
    for (const [, nome, x, z, t] of r) { const b = el('button', 'linha'); b.append(el('span', null, nome), el('span', null, metros({ x, z }))); b.onclick = () => irLugar({ x, z, nome: nome.split(',')[0].replace(/ \(mais perto\)$/, ''), t }); achados.append(b); }
    if (!r.length) achados.append(el('div', 'faz', 'Nada com esse nome.'));
  };
  busca.oninput = achar; c.append(busca, achados); achar();
  const pagaPk = new Map((leve.pk?.e || []).map((o) => [o[1], o[4] + o[5]]));
  for (const [id, titulo] of SECOES) {
    const L = M.lug.filter((o) => o[0] === id); if (!L.length) continue;
    const t = el('button', 'sec'); t.append(el('span', null, `${secAberta === id ? '▾' : '▸'} ${titulo}`), el('small', null, String(L.length)));
    t.onclick = () => { secAberta = secAberta === id ? '' : id; rolarSec = secAberta; leve.sujo = true; desenharJogar(); };
    c.append(t);
    if (secAberta !== id) continue;
    if (rolarSec === id) { rolarSec = ''; requestAnimationFrame(() => t.scrollIntoView({ block: 'start', behavior: 'smooth' })); } // a seção aberta fica à vista (teste 2026-12-03: Mercadores abria fora da tela)
    const lista = PERTO_PRIMEIRO.has(id) ? [...L].sort((a, b) => dEu({ x: a[2], z: a[3] }) - dEu({ x: b[2], z: b[3] })) : L;
    for (const [, nome, x, z, t] of lista) {
      const curto = nome.split(',')[0], pg = id === 'mercadores' ? pagaPk.get(curto) : 0;
      const b = el('button', 'linha'); b.append(el('span', null, id === 'mercadores' ? curto : nome), el('span', null, `${pg ? pg + ' de ouro · ' : ''}${metros({ x, z })}`));
      b.onclick = () => irLugar({ x, z, nome: curto.replace(/ \(mais perto\)$/, ''), t });
      c.append(b);
    }
  }
  return c;
}

// o mapa geral como o do jogo (André 2026-11-27: "o menu de lugares ficasse igual ou parecido com o jogo original";
// minimapa.gd _desenhar_lista): a lista Lugares à direita, por cima do mapa, com as seções em sanfona. Tocar num nome
// (ou no mapa) marca o lugar e leva o mapa até ele; o "Ir para ›" (na linha ou embaixo do mapa) vai. O mesmo nome de novo vai.
let lugarSel = null, listaMapaAberta = true;
function marcarLugar(a, centrar = true) {
  if (lugarSel && Math.abs(lugarSel.x - a.x) < 0.5 && Math.abs(lugarSel.z - a.z) < 0.5 && lugarSel.nome === a.nome) return irMarcado();
  lugarSel = a; if (centrar && quadro) vista = limitar({ cx: a.x + (listaMapaAberta ? quadro.span * 0.27 : 0), cz: a.z, span: quadro.span }); // com a lista aberta, o lugar fica na parte de fora dela
  leve.sujo = true; desenharJogar(); desenharMapa();
}
function irMarcado() {
  const a = lugarSel; if (!a) return; lugarSel = null;
  if (a.t) { abrirMapaGeral(false, true); mandar('leveIrRecurso', { t: a.t }); } else irLeve(a);
  painelLeve = ''; leve.sujo = true; desenharJogar();
}
function listaMapa(M) {
  const c = el('div', 'listaMapa');
  const busca = el('input'), achados = el('div');
  busca.type = 'search'; busca.className = 'busca'; busca.placeholder = '🔍 Buscar'; busca.value = buscaLug;
  const linha = (nome, x, z, t, extra = '') => {
    const curto = nome.split(',')[0], esc = lugarSel && lugarSel.x === x && lugarSel.z === z;
    const b = el('button', 'linha' + (esc ? ' esc' : '')); b.append(el('span', null, nome), el('small', null, esc ? 'Ir para ›' : `${extra}${metros({ x, z })}`));
    b.onclick = () => marcarLugar({ x, z, nome: curto.replace(/ \(mais perto\)$/, ''), t }); return b;
  };
  const achar = () => {
    buscaLug = busca.value; limpar(achados); const t = semAcento(buscaLug); if (!t) return;
    const r = M.lug.filter((o) => semAcento(o[1]).includes(t)).sort((a, b) => dEu({ x: a[2], z: a[3] }) - dEu({ x: b[2], z: b[3] })).slice(0, 12);
    for (const [, nome, x, z, tt] of r) achados.append(linha(nome, x, z, tt));
    if (!r.length) achados.append(el('div', 'faz', 'Nada com esse nome.'));
  };
  busca.oninput = achar; c.append(busca, achados); achar();
  { // os atalhos (Minha base, totem, leilão, loja) numa seção como as outras
    const base = M.lug.find((o) => o[0] === 'vilas' && o[1] === 'Base do clã'), nPerto = (f) => maisPerto(M.npcs.filter(f));
    const tot = maisPerto(M.totens.filter((t) => t.d)), lei = nPerto((n) => n.f === 'leilao'), loja = nPerto((n) => n.f === 'loja');
    const at = [['🏰 Minha base', base && [base[2], base[3], 'Base do clã']], ['🗿 Totem mais perto', tot && [tot.x, tot.z, `Totem ${tot.n}`]], ['⚖️ Leilão', lei && [lei.x, lei.z, lei.n.split(',')[0]]], ['🛒 Loja mais perto', loja && [loja.x, loja.z, loja.n.split(',')[0]]],
      // o MEU carrinho e o MEU mercante no mundo (como o mapa do 3D, #1236): para voltar neles depois de morrer ou de largar
      ['🛞 Meu carrinho', leve.pk?.car?.onde === 1 && leve.pk.car.x != null && [leve.pk.car.x, leve.pk.car.z, 'Meu carrinho']], ['⛵ Meu mercante', leve.f?.nv && leve.f.vc !== 'n' && [leve.f.nv[1], leve.f.nv[2], 'Meu mercante']]].filter((o) => o[1]);
    const t = el('button', 'sec'); t.append(el('span', null, `${secAberta === 'atalhos' ? '▾' : '▸'} Atalhos`), el('small', null, String(at.length)));
    t.onclick = () => { secAberta = secAberta === 'atalhos' ? '' : 'atalhos'; leve.sujo = true; desenharJogar(); }; c.append(t);
    if (secAberta === 'atalhos') for (const [txt, [x, z, nome]] of at) { const b = linha(txt, x, z); b.onclick = () => marcarLugar({ x, z, nome }); c.append(b); }
  }
  const pagaPk = new Map((leve.pk?.e || []).map((o) => [o[1], o[4] + o[5]]));
  for (const [id, titulo] of SECOES) {
    const L = M.lug.filter((o) => o[0] === id); if (!L.length) continue;
    const t = el('button', 'sec' + (secAberta === id ? ' on' : '')); t.append(el('span', null, `${secAberta === id ? '▾' : '▸'} ${titulo}`), el('small', null, String(L.length)));
    t.onclick = () => { secAberta = secAberta === id ? '' : id; rolarSec = secAberta; leve.sujo = true; desenharJogar(); };
    c.append(t);
    if (secAberta !== id) continue;
    if (rolarSec === id) { rolarSec = ''; requestAnimationFrame(() => t.scrollIntoView({ block: 'start', behavior: 'smooth' })); }
    const lista = PERTO_PRIMEIRO.has(id) ? [...L].sort((a, b) => dEu({ x: a[2], z: a[3] }) - dEu({ x: b[2], z: b[3] })) : L;
    for (const [, nome, x, z, tt] of lista) { const curto = nome.split(',')[0], pg = id === 'mercadores' ? pagaPk.get(curto) : 0; c.append(linha(id === 'mercadores' ? curto : nome, x, z, tt, pg ? pg + ' de ouro · ' : '')); }
  }
  c.append(el('div', 'faz', 'Toque num título para abrir ou fechar · toque num nome ou no mapa para marcar'));
  return c;
}

let jogarChave = '';
const mundoVisivel = () => aba === 'jogar' || !!leve.sala; // no mundo, a aba aberta fica por cima do mapa (irAba)
function desenharJogar() {
  if (aba === 'mochila') { desenharMochila(); if (!leve.sala) return; } // os cartões da Mochila e do Criar chamam este redesenho
  const raiz = $('jogar'); if (!mundoVisivel()) return;
  telaLeve(!!leve.sala);
  $('jogarChat').hidden = !leve.sala || painelLeve !== 'chat';
  if (!leve.sala) {
    jogarChave = ''; limpar(raiz); limpar($('jogarChat')); leve.chat = [];
    const c = el('div', 'card');
    c.append(el('div', 'nome', 'Jogar pelo modo leve'));
    c.append(el('div', 'faz', 'Seu herói entra no mundo de verdade: os outros veem você e a Geada pode atacar. Toque no mapa e ele vai a pé pela estrada. Loja, leilão, baú e totem funcionam quando você chega perto. Se o jogo estiver aberto, ele sai (é o mesmo herói).'));
    const b = el('button', 'acao', leve.entrando ? 'Entrando…' : 'Entrar no mundo'); b.disabled = leve.entrando; b.onclick = entrarLeve;
    const bt = el('div', 'bts'); bt.append(b); c.append(bt);
    raiz.append(c);
    return;
  }
  if (!leve.f) return;
  const [x, z, hp, hpM, mn, mnM, morto, ouro, nv, pack, montado, vg, vgM] = leve.f.eu;
  // o caminho já andado sai do tracejado
  if (leve.rota) while (leve.rotaI < leve.rota.length - 1 && Math.hypot(leve.rota[leve.rotaI][0] - x, leve.rota[leve.rotaI][1] - z) < 3) leve.rotaI++;
  // o cartão de status muda a cada foto; o resto só quando muda o que está perto (não refaz a tela embaixo do dedo)
  let st = $('jogarStatus');
  if (!st) { // tocar no quadro de Vida/Mana/Vigor abre o personagem (André 2026-11-27: "igual ao modo 3D": a barra de vida abre o menu do personagem)
    st = el('div', 'card hud'); st.id = 'jogarStatus';
    st.onclick = (e) => { if (!e.target.closest('button')) irAba('personagem'); };
  }
  limpar(st);
  st.append(quadroHeroi(leve.f, morto)); // o painel do herói do jogo (hud.gd _desenhar): retrato, nível, vida, mana, estamina, vigor e XP
  // 1 (André 2026-11-25): o quadro de cima só com a conta num relance e uma frase do que está acontecendo; Montar, Recall,
  // Sair e Ajuda viraram os botões redondos à direita (desenhados junto com a barra de baixo)
  const moIt = leve.mo?.it || [], moL = leve.mo?.l || 0, conta = el('div', 'conta');
  conta.append(document.createTextNode(`💰 ${num(ouro)} · `), el('span', moL && moIt.length >= moL ? 'cheia' : '', `🎒 ${moIt.length}/${moL}`)); // o nível está no selo do retrato, como no jogo
  st.append(conta);
  for (const [l, alvo] of [[leve.f.bf, 0], [leve.f.ba, 1]]) if (l?.length) st.append(linhaBuffs(l, alvo)); // buffs e debuffs, como o buffs.gd do jogo
  const extras = [pack && '📦 pack nas costas', montado && '🐺 no lobo', leve.pk?.car?.onde === 2 && '🛒 no carrinho'].filter(Boolean);
  if (extras.length) st.append(el('div', 'faz', extras.join(' · ')));
  // a missão da vez embaixo do quadro do herói (missao_ativa.gd): tocar abre Missões; o Ir leva até onde se faz
  // A missão de clã aliado (aba Aliados) passa na frente enquanto dura (André 2026-12-05), como no jogo
  const mv = leve.f.mv, ra = textoRepMissao();
  if (ra) {
    const d = el('div', 'missaoLeve'), tx = el('div', 'tx'); tx.append(el('b', null, ra[0]), el('small', null, ra[1]));
    d.append(tx); d.onclick = (e) => { e.stopPropagation(); irAba('missoes'); };
    const ir = el('button', null, 'Ir'); ir.onclick = (e) => { e.stopPropagation(); irLeve({ x: leve.repMissao.x, z: leve.repMissao.z, nome: 'a missão' }); }; d.append(ir);
    st.append(d);
  } else if (mv) {
    const d = el('div', 'missaoLeve'), tx = el('div', 'tx'); tx.append(el('b', null, mv[0]), el('small', mv[2] ? 'pronto' : null, mv[1]));
    d.append(tx); d.onclick = (e) => { e.stopPropagation(); irAba('missoes'); };
    if (mv[3] != null) { const ir = el('button', null, 'Ir'); ir.onclick = (e) => { e.stopPropagation(); irLeve({ x: mv[3], z: mv[4] + (mv[5] && mv[5] !== 'a missão' ? 1.5 : 0), nome: mv[5] }); }; d.append(ir); }
    st.append(d);
  }
  const P = pertoAgora();
  cartaoAcao(raiz, P, morto, mn);
  requestAnimationFrame(() => { const ab = $('jogarAba'); if (!ab || !st.isConnected) return; const y = Math.round(st.getBoundingClientRect().bottom - ab.getBoundingClientRect().top + 4); if (y > 60 && ab._hudFim !== y) { ab._hudFim = y; ab.style.setProperty('--hudFim', y + 'px'); } }); // o cartão e o alvo logo abaixo do quadro do herói (que cresce com missão, buffs, pack)
  const chave = [P.npc?.n, P.bau && 'b' + P.bau.cla + (P.bau.p || ''), P.totem?.id, P.car ? 'c' : '', (P.chao || []).map((o) => o[0]).join(','), montado ? 'm' : '', P.veio?.[0] || '', P.col.map((o) => o[0]).join(','), leve.f.co?.[0] || ''].join('|');
  // andando (André 2026-11-26: "monte de pop-up que aparece quando eu estou caminhando"): passar perto de loja, baú ou veio
  // não abre o "Aqui perto"; ele abre só quando o herói para ali (chegou de verdade)
  // tela do jogo (André 2026-11-27: "aparece o botão de ação no mapa, como no jogo... balãozinho"): chegar perto não abre
  // mais nada sozinho; o balão junto da bolinha (balaoLeve) mostra a ação e o toque nele abre ou faz
  balaoLeve(P, morto);
  // chegou a pé perto de um totem e parou: o mapa dos totens abre sozinho uma vez (André 2026-11-27); entrar no mundo,
  // renascer ou chegar de teleporte nele não abre
  if (!leve.mapa) { /* sem a lista dos lugares ainda: espera */ }
  else if (!P.totem || morto) leve.totemVisto = morto ? 'morto' : null;
  else if (leve.totemVisto === undefined || leve.totemVisto === 'morto' || P.totem.id === leve.totemChegada) { leve.totemVisto = P.totem.id; leve.totemChegada = null; }
  else if (leve.totemVisto !== P.totem.id && (document.querySelector('.janelaLeve') || Date.now() - (leve.depoisFim || 0) < 5000)) leve.totemVisto = P.totem.id; // uma janela aberta (troca, duelo…): não abre o mapa por cima (teste 2026-12-03)
  else if (leve.totemVisto !== P.totem.id && leve.parado && !mapaGeral && !joyC?.classList.contains('on')) { leve.totemVisto = P.totem.id; abrirMapaTotem(P.totem); return; }
  if (chave === jogarChave && !leve.sujo && raiz.contains(st)) return;
  if (document.activeElement?.tagName === 'INPUT' && raiz.contains(document.activeElement) && chave === jogarChave) return; // digitando: não refaz
  if (chave !== jogarChave) { leve.sel = null; if (!P.npc || P.npc.f !== 'leilao') leve.leilao = null; if (!P.bau) leve.bau = null; }
  const algo = !!(P.npc || P.bau || P.totem), chegou = (algo && chave.split('|').slice(0, 3).join('|') !== jogarChave.split('|').slice(0, 3).join('|'))
    || (P.veio && P.veio[0] !== jogarChave.split('|')[6]); // chegou num veio: o Aqui abre com o Minerar
  if (chegou && painelLeve === 'perto') painelLeve = ''; // mudou o lugar: a janela do lugar anterior fecha (o balão mostra o novo)
  jogarChave = chave; leve.sujo = false;
  // tela do modo leve (André 2026-11-25: "tem q rolar muito... como o menu é sanfonado da pra limpar a tela"): o mapa ocupa
  // a tela; embaixo, uma barra com Perto, Mochila, Lugares e Chat. Cada botão abre um painel por cima do mapa (um por vez;
  // tocar de novo fecha). Chegou perto de uma loja, baú, totem ou mercador: o Perto abre sozinho.
  // André 2026-11-25 (loja do jogo leve "fica subindo sozinha"): tocar num item refaz o painel; guarda a rolagem da folha
  // e devolve se continua o mesmo painel (e o mesmo lugar perto), senão o painel novo começa no topo.
  const folhaAntes = raiz.querySelector('.folha'), rolou = folhaAntes && chave === rolouChave && painelLeve === rolouPainel ? folhaAntes.scrollTop : 0;
  limpar(raiz); raiz.append(st);
  for (const k of ['jogarGeada', 'jogarAlvo']) { const a = $(k); if (a) raiz.append(a); }
  if (painelLeve && painelLeve !== 'chat') {
    const f = el('div', 'folha'), cab = el('div', 'folhaCab'), x = el('button', 'fecha', '✕');
    x.setAttribute('aria-label', 'Fechar'); x.onclick = () => { if (mapaGeral && painelLeve === 'lugares') { listaMapaAberta = false; leve.sujo = true; return desenharJogar(); } abrirPainelLeve(''); };
    const it = leve.mo?.it || [];
    cab.append(el('span', 'nome', painelLeve === 'perto' ? '📍 Aqui perto' : painelLeve === 'mochila' ? `🎒 Mochila ${it.length}/${leve.mo?.l || 0}` : painelLeve === 'criar' ? '🔨 Criar' : painelLeve === 'time' ? '👥 Meu time' : mapaGeral ? '🧭 Lugares' : '🧭 Ir para'), x);
    f.append(cab);
    if (painelLeve === 'perto') {
      if (P.npc) {
        f.append(cartaoNpc(P.npc));
      }
      if (P.bau) f.append(cartaoBauLeve(P.bau));
      if (P.totem) f.append(cartaoTotem(P.totem));
      const cg = cartaoCarga(P); if (cg) f.append(cg);
      const cc = cartaoColeta(P); if (cc) f.append(cc);
      if (!P.npc && !P.bau && !P.totem && !cg && !cc) f.append(el('div', 'vazio', 'Chegue perto de uma loja, do leilão, de um baú ou de um totem para usar.'));
      if (!P.bau && leve.mapa?.baus?.length) { // ir até o baú (e o Baú do Clã) para ver o que tem dentro: abre sozinho ao chegar
        const c = el('div', 'card');
        for (const b of leve.mapa.baus) c.append(bt(`Ir ao ${b.cla ? 'Baú do Clã' : (b.nome || 'seu baú')} · ${metros(b)}`, () => irLeve({ x: b.x, z: b.z + 1.5, nome: b.cla ? 'Baú do Clã' : 'Seu baú' }), true));
        f.append(c);
      }
    } else if (painelLeve === 'mochila') { mochilaAberta = true; const c = cartaoMochila(); c.firstChild.remove(); f.append(c); }
    else if (painelLeve === 'criar') { criarAberto = true; const c = cartaoCriar(); c.firstChild.remove(); f.append(c); }
    else if (painelLeve === 'time') f.append(cartaoTime());
    else if (painelLeve === 'lugares' && leve.mapa?.lug && mapaGeral) { f.className = 'folha listaMapaF'; f.hidden = !listaMapaAberta; f.append(listaMapa(leve.mapa)); }
    else if (painelLeve === 'lugares' && leve.mapa?.lug) { lugaresAberto = true; const c = cartaoLugares(leve.mapa); c.firstChild.remove(); f.append(c); }
    raiz.append(f);
    { let y0 = null; cab.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true }); // arrastar o topo da folha para baixo fecha
      cab.addEventListener('touchend', (e) => { if (y0 != null && e.changedTouches[0].clientY - y0 > 50) abrirPainelLeve(''); y0 = null; }); }
    if (rolou) f.scrollTop = rolou;
    rolouChave = chave; rolouPainel = painelLeve;
    f.onscroll = () => { rolouChave = chave; rolouPainel = painelLeve; };
  }
  // a barra de baixo (Aqui, Mochila, Criar, Ir para, Chat) virou o cartão único (André 2026-11-26): Aqui e Ir para ficam
  // no cartão; Mochila e Criar na aba Mochila; Chat no botão redondo 💬
  if (cartaoEl) raiz.append(cartaoEl);
  cartaoAcao(raiz, P, morto, mn); // a tela foi refeita: o cartão e os golpes voltam
  // a barra de cima do jogo (menu_topo.gd: os mesmos ícones e a seta que recolhe) e o minimapa no canto (André 2026-11-27);
  // Lobo, Base, Time e Chat (os antigos botões redondos) ficam nela e junto dos golpes
  barraTopo(); raiz.append(miniEl(), relogioEl(), vinhetaEl()); if (!leve.f?.eu?.[6]) raiz.append(joyEl());
  if (mapaGeral) { const x = el('button', 'fechaMapa', '✕'); x.setAttribute('aria-label', 'Fechar o mapa'); x.onclick = () => abrirMapaGeral(false); raiz.append(x); }
  if (mapaBase) { // o título e o Fundar aqui (minimapa.gd _desenhar_base)
    const tt = el('div', 'totemTopo'), B = mapaBase;
    tt.append(el('b', null, 'Lugar da base do clã'), el('small', null, !B.alvo ? 'Verde = onde pode ficar o MEIO da base (a base inteira já cabe). Toque para marcar.' : !B.resp ? 'Conferindo...' : B.ok ? 'Cabe aqui!' : B.motivo || 'Aqui não dá'));
    raiz.append(tt);
    const cc = el('button', 'botaoLista', 'Cancelar'); cc.onclick = () => abrirMapaGeral(false); raiz.append(cc);
    if (B.ok && B.alvo) { const ir = el('button', 'irMarcado'); ir.append(el('small', null, 'Base do clã'), document.createTextNode('Fundar aqui ›')); ir.onclick = () => { mandar('cla', { acao: 'base', x: B.alvo[0], z: B.alvo[1] }); abrirMapaGeral(false); }; raiz.append(ir); }
  } else if (mapaTotem) { // o título do mapa do totem e o Teleportar do escolhido (minimapa.gd _desenhar_totens)
    const tt = el('div', 'totemTopo'); tt.append(el('b', null, `Totem de teleporte · ${mapaTotem.n}`), el('small', null, `Você tem ${num(leve.f?.eu[7] | 0)} de ouro. Toque num totem aceso para viajar.`)); raiz.append(tt);
    const o = totemSel && leve.mapa.totens.find((t) => t.id === totemSel);
    if (o) { const ir = el('button', 'irMarcado'); ir.append(el('small', null, `${o.n} · ${o.taxa} de ouro`), document.createTextNode('Teleportar ›')); ir.onclick = viajarTotem; raiz.append(ir); }
  } else if (mapaGeral) { // como no jogo: o botão Lugares abre e fecha a lista; o marcado ganha o "Ir para ›" embaixo do mapa
    const lb = el('button', 'botaoLista', listaMapaAberta ? 'Esconder lista' : 'Lugares'); lb.onclick = () => { listaMapaAberta = !listaMapaAberta; painelLeve = 'lugares'; leve.sujo = true; desenharJogar(); }; raiz.append(lb);
    if (lugarSel) { const ir = el('button', 'irMarcado'); ir.append(el('small', null, lugarSel.nome), document.createTextNode('Ir para ›')); ir.onclick = irMarcado; raiz.append(ir); }
  }
  // 5: a dica da primeira vez (guardada no aparelho; o ❓ mostra de novo)
  if (dicaAberta === null) { try { dicaAberta = !localStorage.getItem('leveDica2'); } catch { dicaAberta = false; } }
  if (dicaAberta) {
    const ok = el('button', 'acao', 'Entendi');
    ok.onclick = () => { dicaAberta = false; try { localStorage.setItem('leveDica2', '1'); } catch { /* sem armazenamento */ } leve.sujo = true; desenharJogar(); };
    const d = el('div', 'dica');
    for (const t of ['👆 Toque no chão: seu herói anda até lá.', '🗺️ Toque no minimapa (canto de cima) para abrir o mapa geral e o Ir para.',
      '💬 Chegou perto de algo (veio, árvore, loja, baú, totem, água): aparece um balão junto de você. Toque nele.',
      '⚔️ Os golpes ficam sempre embaixo, como no jogo. Segurar o Golpe bate sem parar. O círculo vermelho é o bicho que o golpe pega.',
      '🎒 Em cima: mochila, construir, missões, time, chat, PvP, clã, mais e voltar para a base. A seta recolhe a barra.',
      '🟢 Você e seus recrutas · 🔴 Geada · 🔵 outros da Chama · 🟠 monstros.']) d.append(el('div', null, t));
    const j = janelaLeve([el('div', 'nome', 'Como jogar'), d, ok]); j.onclick = null; raiz.append(j);
  }
}
let dicaAberta = null;
// ---------- combate (André 2026-11-25: "combate e time... da forma mais intuitiva possível, sem automático, sem
// vantagem no modo leve"). Tocar no monstro mostra o quadrinho com Atacar (o servidor só anda até ele: leveIr com alvo);
// com monstro a LUTA_PERTO m aparecem os botões das MESMAS habilidades do jogo (mensagem 'habilidade', o servidor mira no
// mais perto e confere recarga e mana). Nada bate sozinho: cada toque é um golpe.
const LUTA_PERTO = 14;
const ICONE_HAB = { Golpe: '⚔️', Disparo: '🔮', Cura: '💚' };
// os mesmos símbolos dos botões do jogo (André 2026-11-27: "coloca igual do jogo pra quem já joga já nem pensa"): os .svg de
// godot-prototipo/icones copiados em client/public/painel-icones/hab; o básico da espada é 'basico' e o da magia 'magia'
const ICONE_JOGO = { basico: 'basico', magia: 'magia', cura: 'cura', pisao: 'onda', escudo: 'barreira' }; // pisão e escudo não têm SVG próprio: os parecidos
function iconeIt(k, reserva) { const i = el('i'), im = el('img'); im.alt = ''; im.src = `painel-icones/${k}.png`; im.onerror = () => { im.remove(); i.textContent = reserva; }; i.append(im); return i; } // o ícone do item (it_barquinho do jogo)
function iconeJogo(nome, reserva) { // client/public/painel-icones/jogo: os .svg/.png da HUD do jogo (godot-prototipo/icones)
  const i = el('i'), im = el('img'); im.alt = ''; im.src = `painel-icones/jogo/${nome}${/^(pf_|pescar|cs_bau$)/.test(nome) ? '.png' : '.svg'}`; im.onerror = () => { im.remove(); i.textContent = reserva; }; i.append(im); return i;
}
function iconeHab(chave, reserva) {
  const i = el('i'); if (!chave) { i.textContent = reserva; return i; }
  const im = el('img'); im.alt = ''; im.src = `painel-icones/hab/${ICONE_JOGO[chave] || chave}.svg`; im.onerror = () => { im.remove(); i.textContent = reserva; };
  i.append(im); return i;
}
let habChave = '';
// quadro do herói igual ao painel do jogo (hud.gd _desenhar, 2026-12-01): retrato redondo com o selo do nível (e as
// espadas cruzadas em luta), nome e o modo da arma em dourado, vida e mana com o número dentro, estamina (verde-limão; sem
// fôlego, ocre) e vigor (dourado; acabando, vermelho) finas com o simbolozinho, e o XP com o percentual de 2 casas
function quadroHeroi(F, morto) {
  const [, , hp, hpM, mn, mnM, , , nv, , , vg, vgM, , xp = 0, sta = 1, semF = 0] = F.eu;
  const q = el('div', 'quadroHeroi' + (morto ? ' caido' : ''));
  const rt = el('div', 'retrato'), me = leve.mapa?.me || [];
  const im = el('img'); im.alt = ''; im.src = 'painel-icones/' + (me[1] && me[1] !== 'ruiva' ? 'retrato_heroi.svg' : 'retrato_ruiva.jpg'); im.onerror = () => { im.remove(); rt.textContent = (me[0] || '?')[0]; }; rt.append(im);
  rt.append(el('b', 'selo', String(nv)));
  if (emLuta(morto)) rt.append(el('i', 'luta', '⚔'));
  const ld = el('div', 'lado');
  const nm = el('div', 'nomeH'); nm.append(el('span', null, (me[0] || 'Herói').toUpperCase()), el('small', null, F.hb?.mg ? 'MODO MAGIA' : 'ESPADA MÁGICA'));
  const grossa = (v, m, cls) => { const b = el('div', 'bh ' + cls), i = el('b'); i.style.width = `${Math.max(0, Math.min(100, v / (m || 1) * 100))}%`; b.append(i, el('span', null, `${v}/${m}`)); return b; };
  const fina = (k, cls, ic) => { const r = el('div', 'bf ' + cls); r.append(el('i', null, ic)); const b = el('div', 'tr'), i = el('b'); i.style.width = `${Math.max(0, Math.min(100, k * 100))}%`; b.append(i); r.append(b); return r; };
  const x = el('div', 'bh xp'), xi = el('b'); xi.style.width = `${Math.min(100, xp * 100)}%`; x.append(xi, el('em', null, 'XP'), el('span', null, (xp * 100).toFixed(2).replace('.', ',') + '%'));
  ld.append(nm, grossa(hp, hpM, 'vida'), grossa(mn, mnM, 'mana'), fina(sta, semF ? 'sta sem' : 'sta', '🏃'), fina(vgM ? vg / vgM : 0, vgM && vg / vgM < 0.15 ? 'vig pouco' : 'vig', '⛏'), x);
  q.append(rt, ld);
  return q;
}
function lutaLeve(raiz, morto, mana) {
  const F = leve.f, M = F.m || [];
  // o quadrinho do alvo (escolhido no mapa): nome, vida e Atacar
  let a = $('jogarAlvo');
  const alvo = leve.mira && M.find((o) => o[4] === leve.mira.id);
  if (leve.mira && !alvo) { if (leve.mira.atacou) aviso(`${leve.mira.nome} caiu ou fugiu`); leve.mira = null; }
  // de perto (lutando com ele) o cartão do status já mostra nome e vida: o quadrinho some para não tapar a luta (teste 2026-12-03)
  const dAlvo = alvo ? Math.hypot(alvo[0] - F.eu[0], alvo[1] - F.eu[1]) : 0;
  if (leve.mira && !morto && dAlvo > 4) {
    if (!a) { a = el('div', 'card alvoLeve'); a.id = 'jogarAlvo'; }
    if (!raiz.contains(a)) raiz.insertBefore(a, raiz.children[1] || null);
    limpar(a);
    const l = el('div', 'linha'), d = Math.round(Math.hypot(alvo[0] - F.eu[0], alvo[1] - F.eu[1]));
    l.append(el('b', null, `${leve.mira.nome} · Nv ${alvo[2]}`), el('small', null, `${d} m`));
    const x = el('button', 'fecha', '✕'); x.onclick = () => { leve.mira = null; mandar('leveMirar', null); a.remove(); }; l.append(x);
    const b = el('div', 'barra'), i = el('b'); i.style.width = alvo[3] + '%'; i.style.background = '#d9362b'; b.append(i);
    a.append(l, b);
    if (d > 2.5 && !(leve.f.r && leve.rotaNome === leve.mira.nome)) {
      const at = el('button', 'acao', '⚔️ Atacar'); at.onclick = () => { leve.mira.atacou = true; mandar('leveIr', { x: alvo[0], z: alvo[1], nome: leve.mira.nome, alvo: leve.mira.id }); }; a.append(at);
    }
  } else if (a) a.remove();
  // os botões de luta: só com monstro perto (ou alvo escolhido) e sem painel aberto por cima
  let h = golpesEl; // os golpes ficam no canto de baixo, no arco do jogo (a tela pode ter sido refeita: volta abaixo)
  // Geada perto (André 2026-11-25: "e se um geada aparecer?"): aviso vermelho e os golpes aparecem (o servidor mira no mais perto, como no jogo)
  const geada = (F.g || []).filter((o) => o[3] && !o[6] && Math.hypot(o[1] - F.eu[0], o[2] - F.eu[1]) < LUTA_PERTO * 2);
  let ga = $('jogarGeada');
  if (geada.length && !morto) {
    if (!ga) { ga = el('div', 'card geadaLeve'); ga.id = 'jogarGeada'; }
    ga.textContent = `⚠️ Geada perto: ${geada.slice(0, 2).map((o) => `${o[0]}, Nv ${o[5]}`).join(' · ')}`;
    if (!raiz.contains(ga)) raiz.insertBefore(ga, raiz.children[1] || null);
  } else if (ga) ga.remove();
  const perto = F.hb && !morto; // tela do jogo (André 2026-11-27: "embaixo sempre vai ficar aparecendo as skills"): sempre, no arco do jogo
  if (!perto) { if (h) h.remove(); golpesEl = null; habChave = ''; return; }
  // as skills são as do jogo (habQ, André 2026-11-27): bs = o básico da arma na mão, e = barra da espada, c = barra do cajado
  const hq = leve.mapa?.hq || {}, cheia = (o) => o && [o[0], hq[o[0]]?.[0] || o[0], o[1], o[2], hq[o[0]]?.[1] || 'basico']; // [id, recarga, mana] + nome e ícone do leveMapa
  const bs = cheia(F.hb.bs), be = (F.hb.e || []).map(cheia), bc = (F.hb.c || []).map(cheia);
  // só a barra da arma na mão, igual ao jogo (André 2026-11-27: "quero igual no jogo também", com o Trocar)
  const barra = F.hb.mg ? bc : be;
  const todas = [bs, ...barra, ...F.hb.l].filter(Boolean);
  const chave = todas.map((o) => o[0] + o[1] + (o[4] || '')).join('|') + F.hb.mg;
  if (!h || chave !== habChave) {
    if (h) h.remove();
    h = el('div', 'habLeve arco'); habChave = chave; golpesEl = h;
    // tela do jogo (André 2026-11-27: "igualzinho o jogo"): o arco da HUD do jogo (hud.gd, contado do canto de baixo à
    // direita): golpe grande no canto e a cura embaixo dele. Depois ("pode pôr todas as skills, tanto do guerreiro quanto do
    // mago"): as duas barras; depois (27/11) só a da arma na mão, com o Trocar; rolada e flash junto do joystick
    const S = 0.7, lugar = (b, x, y, r) => { const d = Math.round(r * S * 2.36); b.style.width = b.style.height = d + 'px'; b.style.right = Math.round(x * S + 10 - d / 2) + 'px'; b.style.bottom = Math.round(y * S + 8 - d / 2) + 'px'; };
    const botao = ([id, nome, , , ic], cls) => { const b = el('button', cls); b.dataset.i = id; b.title = nome; b.append(iconeHab(ic, ICONE_HAB[nome] || '✨'), el('span', null, nome), el('b', 'cd')); h.append(b); return b; };
    if (bs) { const b = botao(bs, 'grande'); lugar(b, 80, 158, 56); segurarBasico(b, bs[0]); } // segurar = bate sem parar, como no jogo
    for (const o of F.hb.l) { const b = botao(o, o[0] === 9 ? 'cura' : ''); if (o[0] === 9) lugar(b, 80, 58, 31); b.onclick = () => { if (!b.classList.contains('espera')) mandar('habilidade', o[0]); }; }
    // um arco só, mais junto do golpe que no jogo (André 2026-11-27: "mais juntas da skill base"; hud.gd usa raio 172)
    barra.forEach((o, k) => { const b = botao(o, F.hb.mg ? 'mg' : ''), ang = (100 - 26 * k) * Math.PI / 180; lugar(b, 80 + Math.cos(ang) * 140, 158 + Math.sin(ang) * 140, 27); b.onclick = () => { if (!b.classList.contains('espera')) mandar('leveHab', o[0]); }; });
    const tr = el('button', 'troca'); tr.title = F.hb.mg ? 'Usar espada' : 'Usar magia'; lugar(tr, 55, 372, 25); tr.append(iconeHab('troca', '🔁'), el('span', null, F.hb.mg ? 'Usar espada' : 'Usar magia')); // o Trocar do jogo
    tr.onclick = () => mandar('modo', F.hb.mg ? 'Espada' : 'Magia'); h.append(tr);
    // poções (André 2026-11-26): mesmas da mochila e mesma recarga do jogo (o servidor confere); 2026-11-27 numa coluna na
    // beira direita, acima do arco (o canto esquerdo é do joystick)
    for (const [k, ic, nome, x] of [['pocao', '❤️', 'Poção vida', 535], ['pocao_mana', '💙', 'Poção mana', 600]]) {
      const b = el('button', k === 'pocao' ? 'pv' : 'pm'); lugar(b, 55, x, 25); b.title = nome; const ii = el('i'), im = el('img'); im.alt = ''; im.src = `painel-icones/${k}.png`; im.className = 'po'; im.onerror = () => { im.remove(); ii.textContent = ic; }; ii.append(im); // a poção pintada do jogo (it_pocao)
      b.dataset.po = k; b.append(ii, el('span', null, nome), el('b', 'cd'));
      b.onclick = () => { const p = (leve.f?.hb?.po || []).find((o) => o[0] === k); if (!p || p[1] < 0) return aviso(`Sem ${nome.toLowerCase()} na mochila`); if (p[3] > 0) return; mandar('item', { acao: 'usar', i: p[1] }); };
      h.append(b);
    }
    // rolada e flash (os botões do jogo: msg 'rolar' e 'dash', na direção do joystick ou da frente), junto das skills à direita
    // (André 2026-11-27: do lado do joystick não dá para andar e usar ao mesmo tempo)
    for (const [k, nome, x, y] of [['rolar', 'Rolada', 150, 362], ['dash', 'Flash', 228, 322]]) {
      const b = el('button', 'mov'); b.dataset.mv = k; b.title = nome; lugar(b, x, y, 28); b.append(iconeHab(k, k === 'rolar' ? '🌀' : '💨'), el('span', null, nome), el('b', 'cd'));
      b.onclick = () => { if (!b.classList.contains('espera')) mandar(k); }; h.append(b);
    }
    // o lobo (o botão Montar do jogo, a mesma mensagem 'montar'), ao lado das poções como na HUD do jogo
    // Disparada (o botão do jogo): liga a corrida, que gasta estamina; sem ela o joystick vai no máximo ao trote, como no jogo
    // Trocar alvo (o botão do jogo): o próximo monstro por perto, do mais perto ao mais longe, vira o alvo dos golpes
    const ta = el('button', 'troca'); ta.title = 'Trocar alvo'; lugar(ta, 120, 410, 22); ta.append(iconeJogo('trocar_alvo', '🎯'), el('span', null, 'Trocar alvo'));
    ta.onclick = () => {
      const F2 = leve.f, M = (F2?.m || []).map((o) => [o, Math.hypot(o[0] - F2.eu[0], o[1] - F2.eu[1])]).filter(([, d]) => d <= 22).sort((x, y) => x[1] - y[1]).map(([o]) => o);
      if (!M.length) return aviso('Nenhum monstro por perto');
      const i = M.findIndex((o) => o[4] === (leve.mira?.id || F2.al)), o = M[(i + 1) % M.length];
      leve.mira = { id: o[4], nome: o[5] || 'Monstro', nv: o[2] }; mandar('leveMirar', o[4]); leve.sujo = true; desenharJogar();
    };
    h.append(ta);
    const dp = el('button', 'disp'); dp.title = 'Disparada'; lugar(dp, 55, 421, 25); dp.append(iconeJogo('disparada', '🏃'), el('span', null, 'Disparada'));
    dp.onclick = () => mandar('leveDisparada', !leve.f?.ds); h.append(dp);
    const lb = el('button', 'lobo'); lb.title = 'Lobo'; lugar(lb, 55, 470, 25); lb.append(iconeJogo('lobo', '🐺'), el('span', null, 'Lobo')); lb.onclick = () => mandar('montar'); h.append(lb);
    // sem botão Fugir (André 2026-11-25: "pra fugir eu clico no mapa"): tocar no mapa anda, mesmo no meio da luta
  }
  { const lb = h.querySelector('.lobo'); lb.classList.toggle('on', !!F.eu[10]); lb.hidden = leve.pk?.car?.onde === 2; }
  { const dp = h.querySelector('.disp'); dp.classList.toggle('on', !!F.ds); dp.hidden = !!F.eu[10] || leve.pk?.car?.onde === 2; } // montado acende; dirigindo o carrinho some
  for (const [i, , cd, mn] of todas) {
    const b = h.querySelector(`[data-i="${i}"]`); if (!b) continue;
    const sem = mn > mana; b.classList.toggle('espera', cd > 0 || sem); b._sem = sem; recarga(b, cd);
  }
  for (const [k, cd] of F.hb.mv || []) { const b = h.querySelector(`[data-mv="${k}"]`); if (b) { b.classList.toggle('espera', cd > 0); recarga(b, cd); } }
  for (const [k, i, n, cd] of F.hb.po || []) {
    const b = h.querySelector(`[data-po="${k}"]`); if (!b) continue;
    b.classList.toggle('espera', i < 0 || cd > 0); recarga(b, cd); b.querySelector('span').textContent = `×${n}`;
  }
  if (h.parentNode !== raiz) raiz.append(h);
}
let golpesEl = null;
// ataque básico (André 2026-11-27: "se eu clicar nele e ficar segurando, ele fica atacando permanente, como no jogo real?"):
// igual ao jogo (main.gd: segurando o básico, emenda um golpe a cada 0,2 s). Tocar uma vez = um golpe. O servidor segura o
// ritmo (recarga e combo); um toque no meio do golpe fica guardado e sai quando ele termina
// 2026-11-27 (André: "segurando o botão de ataque básico... não tá mantendo"): a tela do jogo se refaz a cada foto e tirava
// o botão do lugar por um instante, o que soltava a captura do dedo e parava. Agora o dedo é seguido na janela (como o
// joystick): só para quando ESSE dedo sai da tela, ou se o herói cair
let basicoDedo = null, basicoRep = null;
function pararBasico() { if (basicoRep) { clearInterval(basicoRep); basicoRep = null; } basicoDedo = null; document.querySelectorAll('.habLeve button.segurando').forEach((o) => o.classList.remove('segurando')); }
addEventListener('pointerup', (e) => { if (e.pointerId === basicoDedo) pararBasico(); });
addEventListener('pointercancel', (e) => { if (e.pointerId === basicoDedo) pararBasico(); });
function segurarBasico(b, i) {
  if (basicoDedo != null) b.classList.add('segurando'); // a tela se refez com o dedo ainda no botão
  b.onpointerdown = (e) => {
    e.preventDefault(); pararBasico(); basicoDedo = e.pointerId; b.classList.add('segurando'); mandar('leveHab', i);
    basicoRep = setInterval(() => { if (leve.f?.eu[6] || !leve.sala) return pararBasico(); mandar('leveHab', leve.f?.hb?.bs?.[0] || i); }, 200);
  };
  b.oncontextmenu = (e) => e.preventDefault();
}
// recarga dos golpes (André 2026-11-26: "faltou os tempos"): o servidor manda os segundos que faltam a cada foto (0,5 s);
// a página conta sozinha entre as fotos (décimos abaixo de 3 s) e escurece o botão de baixo para cima até liberar
function recarga(b, cd) {
  const agora = Date.now();
  if (cd > 0) { const ate = agora + cd * 1000, resto = (b._ate || 0) - agora; if (!b._ate || resto <= 0 || Math.abs(ate - 500 - b._ate) > 1000) { b._ate = ate - 500; if (resto <= 0) b._max = cd; } b._max = Math.max(b._max || 0, cd); }
  else { b._ate = 0; b._max = 0; }
  pintarRecarga(b, agora);
}
function pintarRecarga(b, agora) {
  const resto = Math.max(0, ((b._ate || 0) - agora) / 1000), t = b.querySelector('.cd'); if (!t) return;
  t.textContent = resto > 0 ? (resto < 3 ? resto.toFixed(1) : Math.ceil(resto)) : b._sem ? '💧' : '';
  b.style.setProperty('--cdp', resto > 0 && b._max ? Math.min(100, resto / b._max * 100).toFixed(0) + '%' : '0%');
  if (resto <= 0 && b._ate) { b._ate = 0; if (!b._sem && !(b.dataset.po && b.classList.contains('vazia'))) b.classList.remove('espera'); }
}
setInterval(() => { if (!golpesEl || !golpesEl.isConnected) return; const agora = Date.now(); for (const b of golpesEl.querySelectorAll('button')) if (b._ate) pintarRecarga(b, agora); }, 100);
// bicho a GOLPES_PERTO m ou menos: os golpes já aparecem (e o zoom de luta), antes da primeira pancada; o cartão não muda
const GOLPES_PERTO = 12;
function bichoPerto() { const F = leve.f; return !!F && (F.m || []).some((o) => Math.hypot(o[0] - F.eu[0], o[1] - F.eu[1]) <= GOLPES_PERTO); }
// em luta (André 2026-11-26): o servidor diz que bateu ou apanhou agora (lu), ou você escolheu um alvo, ou a Geada está
// perto. Bicho parado perto NÃO vira luta (senão minerar ao lado de um bicho calmo some da tela): toque nele para atacar.
function emLuta(morto) {
  const F = leve.f; if (!F || morto) return false;
  const d = (x, z) => Math.hypot(x - F.eu[0], z - F.eu[1]);
  return !!(F.lu || (leve.mira && (F.m || []).some((o) => o[4] === leve.mira.id)) || (F.g || []).some((o) => o[3] && !o[6] && d(o[1], o[2]) < LUTA_PERTO));
}
// ---------- o cartão único da aba Jogo (André 2026-11-26: "fique bem intuitivo"): um só, embaixo do mapa, com o que o
// herói faz agora, na ordem: Caído > Em luta > Minerando > Criando > Voltando para a base > Andando > Parado. Cada estado
// só tem os botões que valem nele. Refaz só quando o estado muda (não troca o botão embaixo do dedo); o resto atualiza no lugar.
let cartaoChave = '', lutaAntes = false, cartaoEl = null; // o cartão sai do DOM quando a tela é refeita: guardado aqui
// ---------- tela do jogo (André 2026-11-27: prévia aprovada "tela-nova-jogo-leve-v2"): a barra de cima com os ícones do
// jogo (menu_topo.gd ITENS) e a seta que recolhe; cada ícone abre a sua janela por cima do mapa (irAba) ou o painel
const TOPO = [['mochila', 'Mochila', 'topo_mochila', '🎒'], ['fazenda', 'Construir', 'construir', '🔨'], ['missoes', 'Missões', 'topo_missoes', '📜'],
  ['time', 'Time', 'topo_multi', '👥'], ['chat', 'Chat', 'topo_chat', '💬'], ['social', 'PvP', 'topo_pvp', '⚔️'], ['cla', 'Clã', 'topo_cla', '🛡️'],
  ['mais', 'Mais', 'topo_config', '⚙️'], ['vila', 'Voltar para a base', 'topo_vila', '🏠']];
const PAINEL_TOPO = new Set(['time', 'chat']);
let topoRecolhido = ler('leveTopo') === '1';
function barraTopo() {
  let t = $('topoJogo');
  if (!t) {
    t = el('div', 'topoJogo'); t.id = 'topoJogo';
    for (const [k, nome, ic, re] of TOPO) {
      const b = el('button'); b.dataset.k = k; b.title = nome; b.setAttribute('aria-label', nome); b.append(iconeJogo(ic, re));
      b.onclick = () => {
        if (k === 'vila') return mandar('vila'); // a casinha do jogo: canaliza e volta para a base (Desistir no cartão)
        if (PAINEL_TOPO.has(k)) { abrirMapaGeral(false, true); if (aba !== 'jogar') irAba('jogar'); return abrirPainelLeve(painelLeve === k ? '' : k); }
        abrirMapaGeral(false, true); irAba(aba === k ? 'jogar' : k);
      };
      t.append(b);
    }
    const st = el('button', 'seta'); st.title = 'Recolher menu'; st.append(iconeJogo('topo_seta', '›'));
    st.onclick = () => { topoRecolhido = !topoRecolhido; gravar('leveTopo', topoRecolhido ? '1' : null); barraTopo(); };
    t.append(st);
    $('jogarAba').append(t);
  }
  t.classList.toggle('recolhido', topoRecolhido);
  const semMissoes = leve.mapa?.ml && !Object.values(leve.mapa.ml).some(Boolean); // missões desligadas (MISSOES_LIGA): o ícone some, como no jogo (menu_topo.gd)
  for (const b of t.querySelectorAll('button[data-k=missoes]')) b.hidden = !!semMissoes;
  for (const b of t.querySelectorAll('button[data-k]')) { const k = b.dataset.k; b.classList.toggle('on', k === 'vila' ? leve.rec > Date.now() : PAINEL_TOPO.has(k) ? painelLeve === k : aba === k); }
}
// o minimapa no canto (como o do jogo): o mapa grande em volta do herói; tocar abre o mapa geral com o Ir para
let miniC = null;
// joystick (André 2026-11-27: "coloca um joystick virtual do lado esquerdo pra mover o personagem"): a mesma entrada do
// jogo (leveMover no servidor). Arrastar o dedo anda; até a borda corre; soltar para. Tocar no mapa continua indo até lá.
let joyC = null;
// joystick flutuante (André 2026-11-27: "para onde eu clicar ele ir junto"): o canto de baixo à esquerda é a área dele; o
// toque põe a base embaixo do dedo e ela volta ao canto ao soltar
// o herói na tela com o joystick (2026-12-01, "o mais fluido possível"): a foto chega a cada 0,25 s e o deslize mostra o
// herói onde ele ESTAVA; com o dedo no joystick a página adianta o desenho na direção do dedo, na velocidade que o servidor
// está andando (medida nas fotos), até 2 m; soltou, volta para a posição do servidor. Só o desenho: quem anda é o servidor
let joyVet = [0, 0], velHeroi = 0, heroiDesenho = null, heroiT = 0;
function heroiNaTela() {
  const F = leve.f, [sx, sz] = suave('eu', F.eu[0], F.eu[1]), t = performance.now(), dt = Math.min(0.1, (t - (heroiT || t)) / 1000); heroiT = t;
  let ax = sx, az = sz; const m = Math.hypot(joyVet[0], joyVet[1]);
  if (m > 0.15 && !F.eu[6] && !F.r && velHeroi > 0.3) { const lead = Math.min(2, velHeroi * (suaveDur / 1000 + 0.12)); ax += joyVet[0] / m * lead; az += joyVet[1] / m * lead; }
  if (!heroiDesenho || Math.hypot(ax - heroiDesenho[0], az - heroiDesenho[1]) > 4) heroiDesenho = [ax, az];
  else { const k = 1 - Math.exp(-dt * 10); heroiDesenho = [heroiDesenho[0] + (ax - heroiDesenho[0]) * k, heroiDesenho[1] + (az - heroiDesenho[1]) * k]; }
  return heroiDesenho;
}
function joyEl() {
  if (joyC) return joyC;
  joyC = el('div', 'joyZona'); const base = el('div', 'joyLeve'), bola = el('i'); base.append(bola); joyC.append(base);
  let dedo = null, vet = [0, 0], tm = null, cx = 0, cy = 0;
  const enviar = () => { joyVet = vet; mandar('leveMover', { mx: vet[0], mz: vet[1] }); animarJa(); };
  const mexer = (e) => {
    const R = base.offsetWidth / 2, dx = e.clientX - cx, dz = e.clientY - cy, d = Math.hypot(dx, dz), k = d > R * 0.8 ? (R * 0.8) / d : 1;
    bola.style.transform = `translate(${dx * k}px, ${dz * k}px)`;
    vet = [Math.round((dx * k) / (R * 0.8) * 100) / 100, Math.round((dz * k) / (R * 0.8) * 100) / 100];
    joyVet = vet;
  };
  // o dedo é seguido na janela (a tela do jogo se refaz e tira o joystick do lugar por um instante no meio do arrasto)
  joyC.addEventListener('pointerdown', (e) => {
    if (dedo !== null) return; e.preventDefault(); dedo = e.pointerId;
    const z = joyC.getBoundingClientRect(), R = base.offsetWidth / 2;
    cx = Math.min(Math.max(e.clientX, z.left + R), z.right - R); cy = Math.min(Math.max(e.clientY, z.top + R), z.bottom - R);
    base.style.left = cx - z.left - R + 'px'; base.style.top = cy - z.top - R + 'px'; base.style.bottom = 'auto'; joyC.classList.add('on');
    mexer(e); enviar(); clearInterval(tm); tm = setInterval(enviar, 180);
  });
  addEventListener('pointermove', (e) => { if (e.pointerId === dedo) mexer(e); });
  const soltar = (e) => { if (e.pointerId !== dedo) return; dedo = null; clearInterval(tm); vet = [0, 0]; enviar(); bola.style.transform = ''; base.style.left = base.style.top = base.style.bottom = ''; joyC.classList.remove('on'); };
  addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  return joyC;
}
// hora do jogo (dia_noite.gd + minimapa.gd _relogio, 2026-12-01): a foto traz a hora (hr) do relógio da conta; a página
// conta entre as fotos (1 h de jogo = DIA.horaSeg s). Mesmos números de shared/dados.js DIA
const DIA_LEVE = { horaSeg: 30, escurece: [18.5, 20.5], clareia: [4.5, 6.5] };
let horaBase = null;
function horaLeve() {
  const hr = leve.f?.hr; if (hr == null) return null;
  const t = performance.now();
  if (!horaBase || horaBase.hr !== hr) horaBase = { hr, t };
  return (horaBase.hr + (t - horaBase.t) / 1000 / DIA_LEVE.horaSeg) % 24;
}
function fatorNoite(h) { // 0 de dia, 1 de noite, rampa no pôr e no nascer do sol (dia_noite.gd fator_noite)
  const [e0, e1] = DIA_LEVE.escurece, [c0, c1] = DIA_LEVE.clareia;
  if (h >= e1 || h < c0) return 1; if (h >= e0) return (h - e0) / (e1 - e0); if (h < c1) return 1 - (h - c0) / (c1 - c0); return 0;
}
let relogioC = null, vinhetaC = null;
function relogioEl() { if (!relogioC) { relogioC = el('div', 'relogioMini'); relogioC.id = 'relogioMini'; } pintarRelogio(); return relogioC; }
function pintarRelogio() {
  const h = horaLeve(); if (!relogioC) return; if (h == null) { relogioC.textContent = ''; return; }
  const hh = Math.floor(h), mi = Math.floor((h - hh) * 6) * 10, noite = h >= 19 || h < 5;
  const t = `${noite ? '☾' : '☀'} ${String(hh).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
  if (relogioC.textContent !== t) { relogioC.textContent = t; relogioC.classList.toggle('noite', noite); }
}
// vida baixa e queda (morte.gd): abaixo de 35% as bordas pulsam vermelho, mais forte quanto menos vida; caído, o mundo
// perde a cor e escurece. Só visual, como no jogo
function vinhetaEl() { if (!vinhetaC) { vinhetaC = el('div', 'vinhetaLeve'); vinhetaC.id = 'vinhetaLeve'; } pintarVinheta(); return vinhetaC; }
function pintarVinheta() {
  const F = leve.f; if (!vinhetaC || !F) return;
  const [, , hp, hpM, , , morto] = F.eu, k = morto ? 1 : Math.max(0, Math.min(1, (0.35 - hp / (hpM || 1)) / 0.35));
  vinhetaC.style.setProperty('--vk', k.toFixed(2)); vinhetaC.classList.toggle('pulsa', k > 0 && !morto);
  document.body.classList.toggle('leveCaido', !!morto);
}
function miniEl() {
  if (!miniC) { miniC = el('canvas', 'miniJogo'); miniC.id = 'miniJogo'; miniC.width = miniC.height = 184; miniC.title = 'Mapa'; miniC.onclick = () => abrirMapaGeral(true); }
  return miniC;
}
function desenharMini() {
  if (!miniC || !leve.f || !miniC.isConnected) return;
  const g = miniC.getContext('2d'), L = miniC.width, span = 320, [x, z] = leve.f.eu, k = L / span;
  g.save(); g.clearRect(0, 0, L, L); g.beginPath(); g.arc(L / 2, L / 2, L / 2, 0, 6.283); g.clip();
  g.fillStyle = '#1a3e66'; g.fillRect(0, 0, L, L);
  if (fundoMapa.complete && fundoMapa.naturalWidth) g.drawImage(fundoMapa, (MUNDO.x0 - x) * k + L / 2, (MUNDO.z0 - z) * k + L / 2, MUNDO.w * k, MUNDO.h * k);
  if (vilaMapa) g.drawImage(vilaMapa, (VILA.x0 - x) * k + L / 2, (VILA.z0 - z) * k + L / 2, VILA.tam * k, VILA.tam * k);
  const feitos = []; for (const n of leve.mapa?.npcs || []) { if (!n.ic) continue; const a = (n.x - x) * k + L / 2, b = (n.z - z) * k + L / 2; if (Math.hypot(a - L / 2, b - L / 2) > L / 2 - 14 || feitos.some(([p, q]) => Math.hypot(p - a, q - b) < 14)) continue; feitos.push([a, b]); moedaNpc(g, a, b, n.ic === 'conversa' ? 6.5 : 8.5, n.ic); } // os NPCs no minimapa (icones_npc.gd desenhar_mini)
  for (const [mx, mz] of leve.f.m || []) { g.fillStyle = '#f0a030'; g.beginPath(); g.arc((mx - x) * k + L / 2, (mz - z) * k + L / 2, 4, 0, 6.283); g.fill(); }
  g.fillStyle = '#3ddc5a'; g.strokeStyle = '#10240f'; g.lineWidth = 3; g.beginPath(); g.arc(L / 2, L / 2, 9, 0, 6.283); g.fill(); g.stroke();
  g.restore();
  g.save(); g.font = '800 22px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText('N', L / 2, 6); g.fillStyle = '#fff3d0'; g.fillText('N', L / 2, 6); g.restore(); // o norte, como o minimapa do jogo
  pintarRelogio(); pintarVinheta();
}
// o mapa geral (aberto pelo minimapa): o mapa grande com o zoom de andar e o Ir para embaixo; tocar num lugar vai e fecha
// o mapa do totem (André 2026-11-27: "qd me aproximo do totem quero q abra o mapa com os totens e eu navego pra escolher
// pra onde quero ir, clicando no totem, igual no jogo real"; minimapa.gd abrir_totem): o mapa geral com todos os totens à
// vista, grandes; tocar num aceso marca, tocar de novo (ou no Teleportar) viaja pela msg 'totem' do jogo (taxa no servidor)
let mapaTotem = null, totemSel = null;
function abrirMapaTotem(t) {
  if (!leve.mapa?.totens?.length) return;
  abrirMapaGeral(true, true); mapaTotem = t; totemSel = null; painelLeve = '';
  const L = leve.mapa.totens, cv = $('mapa'), asp = (cv.clientHeight || 1) / (cv.clientWidth || 1);
  const x0 = Math.min(...L.map((o) => o.x)), x1 = Math.max(...L.map((o) => o.x)), z0 = Math.min(...L.map((o) => o.z)), z1 = Math.max(...L.map((o) => o.z));
  vista = limitar({ cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, span: Math.max(x1 - x0, (z1 - z0) / Math.max(0.3, asp * 0.8)) * 1.3 + 120 });
  leve.sujo = true; desenharJogar(); desenharMapa(); animarJa();
}
function viajarTotem() {
  const o = leve.mapa?.totens?.find((t) => t.id === totemSel); if (!o) return;
  if ((leve.f?.eu[7] | 0) < o.taxa) return aviso(`A viagem até ${o.n} custa ${o.taxa} de ouro. Você tem ${leve.f?.eu[7] | 0}.`); // a mesma frase do jogo (totem.gd ir)
  leve.totemChegada = o.id; mandar('totem', { para: o.id }); abrirMapaGeral(false); // chegando lá, o mapa não abre de novo sozinho
}
function abrirMapaGeral(abre, quieto) {
  if (mapaGeral === abre) return;
  mapaGeral = abre; vista = null; lugarSel = null; mapaTotem = null; totemSel = null; mapaBase = null; document.body.classList.toggle('mapaGeral', abre);
  if (abre && aba !== 'jogar') irAba('jogar');
  if (abre) painelLeve = 'lugares'; else if (painelLeve === 'lugares') painelLeve = '';
  if (quieto) return;
  leve.sujo = true; desenharJogar(); desenharMapa();
}
// o balão de ação junto da bolinha (André 2026-11-27: "como no jogo... a bolinha com o ícone com um balãozinho próximo
// dele, apertando minerar, apertando mexer no fogão"): a ação do que está perto; tocar faz (minerar, pescar) ou abre a janela
const NPC_ICONE = { loja: 'loja', compra: 'loja', leilao: 'negociar', pack: 'negociar', ferreiro: 'cs_bigorna', habilidades: 'cs_bigorna', alquimia: 'falar' };
function balaoLeve(P, morto) {
  const F = leve.f;
  const volta = leve.volta && (F.c || []).find((o) => o[0] === leve.volta.no);
  const col = !F.co && (volta || P.veio || (P.col || []).find((o) => o[2] <= 4));
  // como no jogo cada coisa perto tem o seu botão: aqui a 1ª vira o balão e a 2ª (ou o barquinho) o balão de cima
  const L = []; // [ícone, reserva, texto, fazer]
  if (!(morto || emLuta(morto) || mapaGeral || F.pe)) {
    if (col) { const pf = col[3] || '', [re, verbo] = COLETA_VERBO[pf] || COLETA_VERBO['']; L.push([pf === 'min' ? 'pf_min' : 'pf_len', re, `${volta ? 'Voltar a ' + verbo.toLowerCase() : verbo} ${col[1]}`, () => { leve.volta = null; mandar('leveColetar', { no: col[0] }); }]); }
    if (P.npc) L.push([NPC_ICONE[P.npc.f] || 'falar', '💬', LUGAR_NOME[P.npc.f] ? `${LUGAR_NOME[P.npc.f]} · ${P.npc.n.split(',')[0]}` : `Falar com ${P.npc.n.split(',')[0]}`, () => abrirPainelLeve('perto')]);
    if (P.bau) L.push(['cs_bau', '📦', P.bau.cla ? 'Baú do Clã' : 'Baú', () => abrirPainelLeve('perto')]);
    if (P.totem) L.push(['selo', '🗿', 'Totem', () => abrirMapaTotem(P.totem)]); // abre o mapa dos totens, como o Falar do jogo
    if (P.car || P.chao?.length) L.push(['negociar', '📦', P.car ? 'Carrinho' : 'Pack no chão', () => abrirPainelLeve('perto')]);
    // os botões de lugar do jogo (servidor pertoLeve): bancada/bigorna = Criar, fornalha/fogão, Mesa do Clã, cama, selo, regador
    if (F.ex?.e) L.push([F.ex.e[0] === 'bigorna' ? 'pf_fer' : 'pf_alf', '🔨', `Criar · ${F.ex.e[1]}`, () => abrirPainelLeve('criar')]);
    if (F.ex?.f) L.push(['cs_fornalha', '🔥', F.ex.f[2], () => { leve.forno = { p: F.ex.f[0], tipo: F.ex.f[1] }; mandar('forno', { acao: 'abrir', p: F.ex.f[0] }); }]);
    if (F.ex?.me) L.push(['jantar', '🍖', 'Mesa do Clã', () => { mandar('cla', { acao: 'jantar', sub: 'info' }); janelaJantar(); }]);
    if (F.ex?.cm) L.push(['cs_cama', '🛏️', 'Dormir', () => mandar('dormir')]);
    if (F.ex?.sl) L.push(['selo', '🔮', 'Usar passe no selo', () => mandar('item', { acao: 'usar_passe' })]); // caverna.gd usar_passe
    if (F.ex?.en) L.push(['cs_regar', '💧', 'Encher regador', () => mandar('regador')]);
    if (F.sp != null) L.push(['pescar', '🎣', `Pescar${F.sp > 4 ? ` · ${F.sp} m` : ''}`, () => mandar('levePescar')]); // spot à vista: vai até a beira e lança (etapa 6)
    else if (F.ag) L.push(['pescar', '🎣', 'Pescar', () => mandar('levePescar')]); // na beira com a vara, como o botão do jogo (sem spot o servidor avisa)
  }
  if (F.vc === 'b' && !morto) L.unshift(['it:barquinho', '⛵', 'Descer do barquinho', () => mandar('veiculo', { acao: 'descer' })]); // no barquinho: o botão do jogo vira Descer
  // o navio mercante (transporte.gd _estado_botao): no leme ou ao alcance do casco, o botão abre a janela do navio
  if (F.nv && F.nv[0] && !morto && !mapaGeral) L.unshift(['it:navio', '⛵', F.vc === 'n' ? 'Navio · no leme' : 'Navio mercante', janelaNavio]);
  // até 3 balões empilhados em cima da bolinha (a forja da vila tem Tomás, bigorna e forninho juntos, como os 3 botões do
  // jogo); o "Usar barquinho" (na mochila, perto de água funda) entra no 2º lugar
  if (F.bq && !morto && !mapaGeral && !emLuta(morto)) L.splice(Math.min(1, L.length), 0, ['it:barquinho', '⛵', 'Usar barquinho', () => mandar('veiculo', { acao: 'colocar', k: 'barquinho' })]);
  BALOES.forEach((id, n) => {
    const acao = painelLeve ? null : L[n]; let b = $(id); // com um painel aberto o balão não fica por cima dele (teste 2026-12-03)
    if (!acao) { if (b) b.remove(); return; }
    if (!b || b._ch !== acao[2]) {
      if (!b) { b = el('button', 'balaoLeve'); b.id = id; }
      limpar(b); b._ch = acao[2]; b.append(acao[0].startsWith('it:') ? iconeIt(acao[0].slice(3), acao[1]) : iconeJogo(acao[0], acao[1]), el('span', null, acao[2]));
    }
    b.onclick = acao[3]; // a cada foto: o que o toque faz segue o lugar de agora
    if (!b.isConnected) $('jogarAba').append(b);
  });
  posicionarBalao();
}
const BALOES = ['balaoLeve', 'balaoLeve2', 'balaoLeve3'];
function posicionarBalao() { // em cima da bolinha (desenharMapa guarda onde ela está na tela); os outros empilhados em cima do 1º
  const e = leve.euTela; if (!e) return; let y = e[1] - 76;
  for (const id of BALOES) {
    const b = $(id); if (!b || !b.isConnected) continue;
    b.style.left = Math.round(Math.max(6, Math.min(e[0] - 26, innerWidth - b.offsetWidth - 6))) + 'px'; b.style.top = Math.round(Math.max(150, y)) + 'px'; y -= 56;
  }
}
function cartaoAcao(raiz, P, morto, mana) {
  const F = leve.f, R = F.r, luta = emLuta(morto);
  if (luta && !lutaAntes && painelLeve && painelLeve !== 'chat') { painelLeve = ''; leve.sujo = true; } // começou a luta: fecha o painel por cima e mostra os golpes
  lutaAntes = luta;
  const estado = morto ? 'morto' : luta ? 'luta' : F.pe ? 'pesca' : F.co ? 'coleta' : leve.fab ? 'criar' : leve.rec > Date.now() ? 'base' : R ? 'anda' : 'parado';
  if (!cartaoEl) { cartaoEl = el('div', 'cartaoAcao'); cartaoEl.id = 'jogarCartao'; }
  const c = cartaoEl;
  const temPerto = !!(P.npc || P.bau || P.totem || P.car || P.chao?.length || leve.pk?.c || P.veio || P.col?.length);
  const aqui = P.npc ? P.npc.n.split(',')[0] : P.bau ? (P.bau.cla ? 'Baú do Clã' : 'Baú') : P.totem ? 'Totem' : P.veio ? 'Minério' : P.col?.length ? 'Recursos' : temPerto ? 'Pack' : '';
  const volta = leve.volta && (F.c || []).find((o) => o[0] === leve.volta.no);
  const chave = [estado, estado === 'coleta' ? F.co[0] : '', estado === 'parado' ? aqui + '|' + (volta ? volta[0] : '') : '', estado === 'anda' ? leve.rotaNome : '', estado === 'pesca' ? F.pe[0] : '', estado === 'parado' && F.sp != null ? 'sp' : ''].join('/');
  if (chave !== cartaoChave || !c.firstChild) {
    cartaoChave = chave; limpar(c); c.className = 'cartaoAcao' + (estado === 'luta' ? ' luta' : estado === 'morto' ? ' morto' : '');
    const tit = el('div', 'tit'), txt = el('span'); c._txt = txt; c._barra = null; c._sub = null; tit.append(txt); c.append(tit);
    const botao = (t, fazer, cinza) => { const b = bt(t, fazer, cinza); b.style.flex = '0 0 auto'; tit.append(b); };
    if (estado === 'coleta') {
      botao('Parar', () => mandar('leveColetar', { no: F.co[0], parar: true }), true);
      const barra = el('div', 'progColeta'), enche = el('i'); c._barra = enche; c._sub = el('div', 'faz'); barra.append(enche); c.append(barra, c._sub);
    } else if (estado === 'criar') botao('Parar', () => mandar('fabricar', { parar: true }), true);
    else if (estado === 'base') botao('Desistir', () => mandar('vila'), true);
    else if (estado === 'anda') botao('Parar', () => mandar('leveParar'), true);
    else if (estado === 'pesca') { // pescaria (etapa 6): os mesmos toques do jogo (puxar cedo perde; peixe grande = toques rápidos)
      if (F.pe[0] !== 'pegou') botao('Recolher', () => mandar('pescar', { acao: 'parar' }), true);
      if (F.pe[0] === 'espera' || F.pe[0] === 'fisgou' || F.pe[0] === 'briga') { const pu = el('button', 'acao volta', '🎣 Puxar'); pu.style.width = '100%'; pu.style.marginTop = '6px'; pu.onclick = () => mandar('pescar', { acao: 'puxar' }); c.append(pu); }
      if (F.pe[0] === 'briga') { const b = el('div', 'barraAlvo'), i = el('b'); c._barra = i; b.append(i); c.append(b); }
    }
    else if (estado === 'luta') { const b = el('div', 'barraAlvo'), i = el('b'); c._barra = i; b.append(i); c.append(b); }
    else if (estado === 'parado') {
      const b = el('div', 'bts');
      if (volta) { const [ic, verbo] = COLETA_VERBO[leve.volta.prof] || COLETA_VERBO['']; const v = bt(`${ic} Voltar a ${verbo.toLowerCase()} ${volta[1]}`, () => { leve.volta = null; mandar('leveColetar', { no: volta[0] }); }); v.classList.add('volta'); v.style.flexBasis = '100%'; b.append(v); }
      b.append(bt('🧭 Ir para…', () => abrirPainelLeve(painelLeve === 'lugares' ? '' : 'lugares')));
      if (F.sp != null) b.append(bt('🎣 Pescar', () => mandar('levePescar'), true)); // spot de pesca à vista (etapa 6)
      if (aqui) b.append(bt(`📍 ${aqui}`, () => abrirPainelLeve(painelLeve === 'perto' ? '' : 'perto'), true));
      c.append(b);
    }
  }
  // o que muda a cada foto, no lugar
  const txt = c._txt, barra = c._barra, sub = c._sub;
  const extra = [F.eu[9] && '📦', F.eu[10] && '🐺', leve.pk?.car?.onde === 2 && '🛒'].filter(Boolean).join(' ');
  if (estado === 'morto') txt.textContent = '💀 Você caiu. Espere renascer no totem mais perto.';
  else if (estado === 'luta') {
    const M = F.m || [], alvo = (F.al && M.find((o) => o[4] === F.al)) || (leve.mira && M.find((o) => o[4] === leve.mira.id)) || M.reduce((m, o) => (!m || Math.hypot(o[0] - F.eu[0], o[1] - F.eu[1]) < Math.hypot(m[0] - F.eu[0], m[1] - F.eu[1]) ? o : m), null);
    const ge = (F.g || []).find((o) => o[3] && !o[6] && Math.hypot(o[1] - F.eu[0], o[2] - F.eu[1]) < LUTA_PERTO);
    txt.textContent = ge && !leve.mira ? `⚔️ Em luta: ${ge[0]} (Geada, Nv ${ge[5]})` : alvo ? `⚔️ Em luta: ${alvo[5] || 'Monstro'} · Nv ${alvo[2]} · ❤ ${alvo[3]}%` : '⚔️ Em luta';
    if (barra) { barra.style.width = (alvo && !(ge && !leve.mira) ? alvo[3] : 0) + '%'; barra.parentNode.hidden = !alvo || !!(ge && !leve.mira); }
  } else if (estado === 'coleta') {
    const cl = leve.col?.no === F.co[0] ? leve.col : null, [ic] = COLETA_VERBO[cl?.prof] || COLETA_VERBO[''];
    txt.textContent = `${ic} ${{ min: 'Minerando', len: 'Cortando' }[cl?.prof] || 'Coletando'} ${F.co[1]}`;
    if (cl?.ini) { barra.parentNode.classList.remove('vai'); barra.style.width = (Math.min(1, (Date.now() - cl.ini) / cl.dur) * 100).toFixed(0) + '%'; } else barra.parentNode.classList.add('vai');
    const tot = Object.entries(cl?.tot || {}).map(([n, q]) => `${q} ${n}`).join(' · ');
    sub.textContent = `Pegou: ${tot || 'nada ainda'}${cl?.cargas != null ? ` · restam ${cl.cargas}` : ''}`;
  } else if (estado === 'pesca') {
    txt.textContent = { lancando: '🎣 Lançando a linha…', espera: '🎣 Esperando a boia afundar… (puxar antes perde)', fisgou: '❗ Fisgou! Puxe agora!', briga: '🐟 Peixe grande! Toque rápido em Puxar', pegou: '🐟 Pegou!' }[F.pe[0]] || '🎣 Pescando';
    if (barra) barra.style.width = F.pe[1] + '%';
  } else if (estado === 'criar') txt.textContent = `🔨 Fazendo ${leve.fab.nome}… ${Math.max(0, Math.ceil((leve.fab.ate - Date.now()) / 1000))} s (fique perto)`;
  else if (estado === 'base') txt.textContent = `🏠 Voltando para a base… ${Math.ceil((leve.rec - Date.now()) / 1000)} s`;
  else if (estado === 'anda') txt.textContent = `🚶 ${leve.rotaNome || 'Andando'} · ${R[0]} m · ${R[1] >= 60 ? Math.floor(R[1] / 60) + ' min' : R[1] + ' s'}${extra ? ' ' + extra : ''}`;
  else txt.textContent = (aqui ? `Parado perto de: ${aqui}${extra ? ' ' + extra : ''}` : `Parado. Toque no mapa para andar.${extra ? ' ' + extra : ''}`) + (F.sp != null ? ` · 🎣 spot a ${F.sp} m` : '');
  c.hidden = estado === 'parado'; // parado: o balão e o minimapa fazem o resto (André 2026-11-27: "tela limpa")
  if (!raiz.contains(c)) raiz.append(c);
  lutaLeve(raiz, morto, mana);
}

// ---------- time (André 2026-11-25): os recrutas andam e lutam com você. "Chamar" = a função "Me seguir" do jogo (a
// mesma mensagem 'cla' funcao, pela ligação do herói: o servidor confere tudo); tocar de novo devolve a função de antes
// (guardada no aparelho). Os dados vêm do painel (info.m), que atualiza sozinho.
const antesSeguir = () => { try { return JSON.parse(localStorage.getItem('leveAntes') || '{}'); } catch { return {}; } };
function ordemTime(m, seguir) {
  const A = antesSeguir();
  if (seguir) { if (m.fn?.k !== 'seguir') A[m.id] = m.fn || { k: 'livre' }; }
  const fn = seguir ? { k: 'seguir' } : A[m.id] && A[m.id].k !== 'seguir' ? A[m.id] : { k: 'livre' };
  if (!seguir) delete A[m.id];
  try { localStorage.setItem('leveAntes', JSON.stringify(A)); } catch { /* sem armazenamento */ }
  mandar('cla', { acao: 'funcao', id: m.id, fn });
  m.fn = fn; // já mostra; o painel confirma na próxima atualização
}
function cartaoTime() {
  const c = el('div', 'card'), L = (info?.m || []).filter((m) => !m.dev);
  if (!L.length) { c.append(el('div', 'vazio', 'Nenhum recruta no clã. Contrate no Recrutador.')); return c; }
  const fora = L.filter((m) => m.on && m.fn?.k !== 'seguir');
  const todos = el('div', 'atalhos'); const tb = el('button'); tb.append(document.createTextNode(fora.length ? '👥 Todos comigo' : '✓ Todos com você'), el('small', null, fora.length ? `chamar ${fora.length}` : ''));
  tb.disabled = !fora.length; tb.onclick = () => { for (const m of fora) ordemTime(m, true); leve.sujo = true; desenharJogar(); };
  todos.style.gridTemplateColumns = '1fr'; todos.append(tb); c.append(todos);
  for (const m of L) {
    const segue = m.fn?.k === 'seguir', r = el('div', 'recLeve'), n = el('div', 'n');
    const longe = m.on && Number.isFinite(m.x) && leve.f ? metros({ x: m.x, z: m.z }) : '';
    n.append(el('b', null, `${m.nome} · Nv ${m.nv}`), el('small', null, !m.on ? 'fora do mundo' : m.morto ? 'caído' : segue ? `com você${longe ? ' · ' + longe : ''}` : `${m.fz ? comHa(m.fz, m.fzT) : 'livre'}${longe ? ' · ' + longe : ''}`));
    const b = el('button', segue ? 'on' : '', segue ? 'Comigo ✓' : 'Chamar');
    b.disabled = !m.on; b.onclick = () => { ordemTime(m, !segue); leve.sujo = true; desenharJogar(); };
    r.append(n, b); c.append(r);
  }
  c.append(el('div', 'faz', 'Chamar = vem até você e luta junto (igual Me seguir do jogo). Comigo ✓ de novo = volta ao que fazia.'));
  return c;
}

let rolouChave = '', rolouPainel = ''; // onde a folha do modo leve estava rolada (ver desenharJogar)
let painelLeve = ''; // '' (só o mapa), 'perto', 'mochila', 'lugares' ou 'chat'
function abrirPainelLeve(k) {
  if ((k === 'criar') !== (painelLeve === 'criar')) { criarAberto = k === 'criar'; pedirReceitas(criarAberto); } // a lista de receitas só vem com a aba aberta
  painelLeve = k; leve.sujo = true; desenharJogar();
  if (k === 'chat') { const l = $('chatLista'); if (l) l.scrollTop = l.scrollHeight; }
}
// o modo leve ocupa a altura que sobra embaixo do cabeçalho (sem rolar a página); o mapa se ajusta e redesenha
function telaLeve(liga) {
  const t = $('jogarAba'); t.classList.toggle('tela', liga); document.body.classList.toggle('leveTela', liga); // o aviso sobe para o meio do mapa (André 2026-11-26)
  const h = liga ? Math.max(360, Math.floor(innerHeight - t.getBoundingClientRect().top - ($('abas').offsetHeight || 0) - 4)) + 'px' : ''; // sobra acima das 5 abas
  if (t.style.height !== h) { t.style.height = h; if (mundoVisivel() && info) requestAnimationFrame(() => desenharMapa()); }
}
addEventListener('resize', () => { if (mundoVisivel() && leve.sala) { telaLeve(true); desenharMapa(); } });

function desenhar() {
  if (!info) return;
  $('abas').hidden = false;
  $('abas').querySelector('[data-aba=cla]').classList.toggle('alerta', !!(info.bauCheio || info.m?.some((m) => m.cheia))); // algo cheio: bolinha vermelha na aba
  $('titulo').textContent = aba !== 'cla' ? 'Age of Embers' : info.sem ? 'Painel do Clã' : `${info.n} · Nv ${info.nv}`; // o jogo primeiro; o nome do clã na aba Clã
  $('subtitulo').textContent = info.sem ? info.nome || '' : `Líder ${info.nome} · Cofre ${info.cofre} de ouro`;
  const foco = document.activeElement?.tagName === 'SELECT'; // escolhendo uma ordem: não refaz a lista por baixo do dedo
  if (aba === 'cla' && !foco) desenharCla();
  if (aba === 'bots') desenharBots();
  if (aba === 'log') desenharLog();
  if (aba === 'jogar' && !leve.sala) desenharMapa(); // fora do mundo: o mapa do clã (recrutas, líderes bot)
  if (aba === 'jogar' && !leve.sala) desenharJogar();
  if (aba === 'mais') desenharMais();
}

// ---------- aba Mochila (André 2026-11-26): o que você leva e o Criar, numa página só (antes eram 2 botões da barra do
// mapa). Equipar e usar chegam na etapa 2. Fora do mundo: só o botão para entrar.
function foraDoMundo(raiz, oque) {
  const c = el('div', 'card'); c.append(el('div', 'nome', 'Seu herói está fora do mundo'), el('div', 'faz', `Entre no mundo para ver ${oque}.`));
  const b = el('div', 'bts'); b.append(bt(leve.entrando ? 'Entrando…' : 'Entrar no mundo', () => { irAba('jogar'); entrarLeve(); })); c.append(b); raiz.append(c);
}
let mochilaRolou = 0;
function desenharMochila() {
  const raiz = $('mochilaAba'); if (aba !== 'mochila') return;
  if (document.activeElement?.tagName === 'INPUT' && raiz.contains(document.activeElement)) return; // digitando a quantidade: não refaz
  limpar(raiz); leve.sujo = false;
  if (!leve.sala || !leve.f) return foraDoMundo(raiz, 'a mochila e criar');
  mochilaAberta = true; const m = cartaoMochila(); m.firstChild.remove();
  m.prepend(el('div', 'nome', `🎒 Mochila ${(leve.mo?.it || []).length}/${leve.mo?.l || 0}`)); raiz.append(m);
  if (!criarAberto) { criarAberto = true; pedirReceitas(true); }
  const c = cartaoCriar(); c.firstChild.remove(); c.prepend(el('div', 'nome', '🔨 Criar')); raiz.append(c);
  if (mochilaRolou) scrollTo(0, mochilaRolou);
}
addEventListener('scroll', () => { if (aba === 'mochila') mochilaRolou = scrollY; }, { passive: true });

// ---------- aba Missões (etapa 3, André 2026-11-26): História, Diárias, Guilda e Escolta do Clã, cada uma com o botão para
// ir até onde se faz. Mesmas mensagens do jogo ('falar' com missão, 'diaria', 'guilda', 'cla' missao); o servidor confere.
function falaLeve(e) {
  if (e.id) { npcFala[e.id] = e.texto || ''; leve.sujo = true; }
  if (e.abrir === 'resetar') { // o instrutor diz o preço e pergunta (como o jogo: confirmar = msg 'resetar')
    const sim = el('button', 'acao', `Resetar por ${num(e.custo | 0)} de ouro`), nao = el('button', 'acao cinza', 'Agora não');
    const j = janelaLeve([el('div', 'nome', e.npc || 'Instrutor'), el('div', 'dica', e.texto || ''), sim, nao]); j.classList.add('fala');
    const fechar = () => j.remove(); sim.onclick = () => { mandar('resetar'); fechar(); }; nao.onclick = fechar; j.onclick = (ev) => { if (ev.target === j) fechar(); };
    document.querySelectorAll('.janelaLeve.fala').forEach((o) => o.remove()); document.body.append(j); return;
  }
  if (e.id && painelLeve === 'perto' && pertoAgora().npc?.id === e.id) return desenharJogar(); // a janela do NPC está aberta: a fala aparece nela
  const ok = el('button', 'acao', 'Ok');
  const j = janelaLeve([el('div', 'nome', e.npc || 'NPC'), el('div', 'dica', e.texto || '')]); j.classList.add('fala');
  const fechar = () => j.remove(); ok.onclick = fechar; j.onclick = (ev) => { if (ev.target === j) fechar(); };
  j.firstChild.append(ok); document.querySelectorAll('.janelaLeve.fala').forEach((o) => o.remove()); document.body.append(j);
}
// ---------- Fazenda, base e cama (etapa 6, André 2026-11-26): o terreno (e a área da base do clã) numa grade de 1 m. Escolha
// a ação e toque nas casas; "Área" = toque em dois cantos e vale para todas as casas entre eles (como a seleção do jogo).
// As mensagens são as do jogo ('horta', 'construir', 'desmontar', 'regador', 'dormir'): o servidor confere distância,
// ferramenta, vigor e lugar.
const fz = { modo: 'arar', sem: '', k: '', r: 0, area: false, canto: null, fila: [] };
function filaFazenda(lista) { // manda aos poucos (o limite de mensagens do servidor é o mesmo do jogo)
  fz.fila.push(...lista);
  if (fz.filaT) return;
  const um = () => { const m = fz.fila.shift(); if (!m) { fz.filaT = null; return; } mandar(m[0], m[1]); fz.filaT = setTimeout(um, 60); };
  um();
}
function acaoCasa(i, k) {
  const Z = leve.fz, c = `${i},${k}`, t = (Z.h || []).find((o) => o[0] === c);
  if (fz.modo === 'arar') return t ? null : ['horta', { acao: 'arar', c }];
  if (fz.modo === 'plantar') return t && !t[1] && fz.sem ? ['horta', { acao: 'plantar', c, s: fz.sem }] : null;
  if (fz.modo === 'regar') return t && !t[3] ? ['horta', { acao: 'regar', c }] : null;
  if (fz.modo === 'colher') return t && t[1] && t[2] >= 4 ? ['horta', { acao: 'colher', c }] : null;
  if (fz.modo === 'tirar') return t && !t[1] ? ['horta', { acao: 'tirar', c }] : null;
  return null;
}
function toqueFazenda(x, z) {
  const Z = leve.fz; if (!Z) return;
  if (fz.modo === 'construir') { if (!fz.k) return aviso('Escolha a peça'); return mandar('construir', { k: fz.k, x: Math.round(x * 2) / 2, z: Math.round(z * 2) / 2, r: fz.r }); }
  if (fz.modo === 'desmontar') { const o = (Z.pc || []).find((q) => x >= q[2] && x <= q[4] && z >= q[3] && z <= q[5]); if (!o) return; return confirmar(`Desmontar ${o[6]}? Os materiais voltam para a mochila.`, () => mandar('desmontar', { p: o[0] })); }
  const i = Math.floor(x), k = Math.floor(z);
  if (fz.modo === 'plantar' && !fz.sem) return aviso('Escolha a semente');
  if (!fz.area) { const m = acaoCasa(i, k); if (m) mandar(m[0], m[1]); else if (fz.modo !== 'arar') aviso('Nada a fazer nessa casa'); else mandar('horta', { acao: 'arar', c: `${i},${k}` }); return; }
  if (!fz.canto) { fz.canto = [i, k]; desenharFazenda(); return aviso('Agora toque no outro canto'); }
  const [a, b] = fz.canto; fz.canto = null; const l = [];
  for (let q = Math.min(a, i); q <= Math.max(a, i); q++) for (let w = Math.min(b, k); w <= Math.max(b, k); w++) { const m = acaoCasa(q, w); if (m) l.push(m); }
  if (l.length > 60) l.length = 60;
  if (!l.length) aviso('Nada a fazer nessa área'); else filaFazenda(l);
  desenharFazenda();
}
function confirmar(txt, sim) {
  const j = janelaLeve([el('div', 'nome', txt)]), b = el('div', 'bts'), fechar = () => j.remove();
  const s = el('button', 'acao', 'Sim'); s.onclick = () => { sim(); fechar(); };
  const n = el('button', 'acao cinza', 'Não'); n.onclick = fechar;
  b.append(s, n); j.firstChild.append(b); j.onclick = (e) => { if (e.target === j) fechar(); }; document.body.append(j);
}
const COR_FASE = ['#7a5a35', '#6f9a3a', '#5fae4a', '#4f9a44', '#ffc23f'];
function desenharFazenda() {
  const raiz = $('fazendaAba'); if (aba !== 'fazenda') return;
  limpar(raiz);
  if (!leve.sala || !leve.f) return foraDoMundo(raiz, 'o seu terreno');
  const Z = leve.fz;
  if (!Z) { raiz.append(el('div', 'card vazio', 'Abrindo o terreno…')); return; }
  if (Z.sem === 1) { const c = el('div', 'card'); c.append(el('div', 'nome', '🌾 Sem terreno'), el('div', 'faz', 'Compre um terreno nas Terras da Estrada (pelo jogo) ou funde o seu clã para ter a base.')); raiz.append(c); return; }
  // cabeçalho: ferramentas, água, hora e os atalhos (ir ao terreno, encher regador, cama)
  { const c = el('div', 'card');
    c.append(el('div', 'nome', '🌾 Fazenda e base'), el('div', 'faz', `Enxada: ${Z.en ? 'sim' : 'não'} · Regador: ${Z.rg ? `${Z.ag}/${Z.aguaMax} regas` : 'não'} · Hora do jogo ${Z.hora}${Z.noite ? ' (noite)' : ''}`));
    const b = el('div', 'bts');
    if (!Z.perto) b.append(bt('🧭 Ir ao terreno', () => { irLeve({ x: (Z.lote[0] + Z.lote[2]) / 2, z: (Z.lote[1] + Z.lote[3]) / 2, nome: 'Seu terreno' }); }));
    if (Z.rg && Z.ag < Z.aguaMax && Z.poco) b.append(bt('💧 Encher regador', () => mandar('regador'), true));
    if (Z.cama) b.append(Z.cama[2] ? bt('🛏️ Dormir', () => mandar('dormir'), !Z.noite) : bt('🛏️ Ir até a cama', () => irLeve({ x: Z.cama[0], z: Z.cama[1], nome: 'Cama' }), true));
    if (b.childNodes.length) c.append(b);
    if (!Z.perto) c.append(el('div', 'faz', 'Para mexer, chegue perto do terreno (6 m), como no jogo.'));
    raiz.append(c);
  }
  // ações
  { const c = el('div', 'card'), modos = el('div', 'chips'); modos.style.flexWrap = 'wrap';
    const MODOS = [['arar', '⛏️ Arar'], ['plantar', '🌱 Plantar'], ['regar', '💧 Regar'], ['colher', '🧺 Colher'], ['tirar', '↩️ Desfazer'], ['construir', '🔨 Construir'], ['desmontar', '🧱 Desmontar']];
    for (const [k, t] of MODOS) { const x = el('button', fz.modo === k ? 'ativo' : '', t); x.onclick = () => { fz.modo = k; fz.canto = null; desenharFazenda(); }; modos.append(x); }
    c.append(modos);
    if (fz.modo === 'plantar') {
      const l = el('div', 'chips'); l.style.flexWrap = 'wrap'; l.style.marginTop = '8px'; if (!Z.se.length) l.append(el('div', 'faz', 'Sem sementes. A Rosa vende.'));
      for (const [k, nome, n] of Z.se) { const x = el('button', fz.sem === k ? 'ativo' : '', `${nome} ×${n}`); x.onclick = () => { fz.sem = k; desenharFazenda(); }; l.append(x); }
      if (fz.sem && !Z.se.some((o) => o[0] === fz.sem)) fz.sem = '';
      c.append(l);
    }
    if (fz.modo === 'construir') {
      const l = el('div', 'lista');
      for (const [k, nome, w, d, custo, pode] of Z.cons) { const x = el('button', 'item'); if (fz.k === k) x.style.borderColor = 'var(--gold)'; x.append(el('b', null, `${nome} (${w}×${d} m)`), el('small', null, `${custo || 'grátis'}${pode ? '' : ' · falta material'}`)); x.style.opacity = pode ? '' : '.55'; x.onclick = () => { fz.k = k; desenharFazenda(); }; l.append(x); }
      l.style.maxHeight = '28vh'; l.style.overflowY = 'auto'; c.append(l);
      const g = el('div', 'bts'); g.append(bt(`↻ Girar (${fz.r * 90}°)`, () => { fz.r = (fz.r + 1) & 3; desenharFazenda(); }, true)); c.append(g);
    }
    if (['arar', 'plantar', 'regar', 'colher', 'tirar'].includes(fz.modo)) {
      const a = el('label', 'faz'), ch = el('input'); ch.type = 'checkbox'; ch.checked = fz.area; ch.onchange = () => { fz.area = ch.checked; fz.canto = null; desenharFazenda(); };
      a.append(ch, document.createTextNode(fz.area ? (fz.canto ? ' Área: toque no outro canto' : ' Área: toque em dois cantos') : ' Área (dois cantos)')); c.append(a);
    }
    raiz.append(c);
  }
  // a grade
  { const c = el('div', 'card'), [x0, z0, x1, z1] = Z.ret, W = x1 - x0, H = z1 - z0;
    const larg = Math.min(raiz.clientWidth - 40 || 320, 520), px = Math.max(18, Math.floor(larg / W)), cv = el('canvas'), caixa = el('div'); // casas de 18 px no mínimo (dedo); grade maior rola
    cv.width = Math.ceil(W * px); cv.height = Math.ceil(H * px); cv.style.width = cv.width + 'px'; cv.style.display = 'block'; cv.style.touchAction = 'manipulation'; caixa.style.overflow = 'auto'; caixa.style.maxHeight = '60vh'; caixa.style.width = (raiz.clientWidth - 40 || 320) + 'px'; caixa.style.maxWidth = '100%'; c.style.minWidth = '0'; c.style.overflow = 'hidden'; caixa.append(cv);
    const g = cv.getContext('2d'), X = (x) => (x - x0) * px, Y = (z) => (z - z0) * px;
    g.fillStyle = '#2c3a22'; g.fillRect(0, 0, cv.width, cv.height);
    const ret = (R, cor, linha) => { g.strokeStyle = cor; g.lineWidth = linha; g.strokeRect(X(R[0]), Y(R[1]), (R[2] - R[0]) * px, (R[3] - R[1]) * px); };
    if (Z.base) { g.fillStyle = '#34442a'; g.fillRect(X(Z.base[0]), Y(Z.base[1]), (Z.base[2] - Z.base[0]) * px, (Z.base[3] - Z.base[1]) * px); ret(Z.base, '#c9a46a', 2); }
    g.fillStyle = '#3a4a2c'; g.fillRect(X(Z.lote[0]), Y(Z.lote[1]), (Z.lote[2] - Z.lote[0]) * px, (Z.lote[3] - Z.lote[1]) * px); ret(Z.lote, '#e0c080', 2);
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
    for (let x = Math.ceil(x0); x <= x1; x++) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), cv.height); g.stroke(); }
    for (let z = Math.ceil(z0); z <= z1; z++) { g.beginPath(); g.moveTo(0, Y(z)); g.lineTo(cv.width, Y(z)); g.stroke(); }
    for (const [cc, pl, fase, mol] of Z.h) {
      const [i, k] = cc.split(',').map(Number);
      g.fillStyle = mol ? '#4a3420' : '#7a5a35'; g.fillRect(X(i) + 1, Y(k) + 1, px - 2, px - 2);
      if (pl) { g.fillStyle = COR_FASE[Math.max(0, fase)]; const r = (px / 2 - 2) * (0.35 + 0.65 * Math.max(0, fase) / 4); g.beginPath(); g.arc(X(i + 0.5), Y(k + 0.5), Math.max(2, r), 0, 7); g.fill(); }
    }
    g.font = `${Math.max(9, Math.min(13, px))}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [, k, a, b2, c2, d2, nome] of Z.pc) {
      g.fillStyle = k === 'cama' ? '#7a4a6a' : /parede|porta|janela|cerca/.test(k) ? '#9a8a70' : '#5a5a66'; g.fillRect(X(a), Y(b2), (c2 - a) * px, (d2 - b2) * px);
      if ((c2 - a) * px > 18 && (d2 - b2) * px > 12) { g.fillStyle = '#fff'; g.fillText(nome.split(' ')[0].slice(0, 6), X((a + c2) / 2), Y((b2 + d2) / 2)); }
    }
    if (fz.canto) { g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.strokeRect(X(fz.canto[0]), Y(fz.canto[1]), px, px); }
    const eu = leve.f?.eu ? [leve.f.eu[0], leve.f.eu[1]] : Z.eu;
    if (eu[0] >= x0 - 8 && eu[0] <= x1 + 8 && eu[1] >= z0 - 8 && eu[1] <= z1 + 8) { g.fillStyle = '#3ad16a'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(Math.max(x0, Math.min(x1, eu[0]))), Y(Math.max(z0, Math.min(z1, eu[1]))), Math.max(4, px / 2.5), 0, 7); g.fill(); g.stroke(); }
    cv.onclick = (e) => { const r = cv.getBoundingClientRect(), x = x0 + (e.clientX - r.left) / r.width * W, z = z0 + (e.clientY - r.top) / r.height * H; toqueFazenda(x, z); };
    c.append(caixa, el('div', 'faz', 'Terra marrom = arada (escura = molhada) · verde = crescendo · amarela = madura. Bolinha verde = você.'));
    raiz.append(c);
    if (fz.rolou !== Z.ret.join()) { fz.rolou = Z.ret.join(); caixa.scrollLeft = X(eu[0]) - caixa.clientWidth / 2; caixa.scrollTop = Y(eu[1]) - caixa.clientHeight / 2; } else { caixa.scrollLeft = fz.sx || 0; caixa.scrollTop = fz.sy || 0; }
    caixa.onscroll = () => { fz.sx = caixa.scrollLeft; fz.sy = caixa.scrollTop; };
  }
}
// ---------- Gente e PvP (etapa 5, André 2026-11-26): grupo, duelo, troca, amizade e Arena 4x4, com as mesmas mensagens do
// jogo ('time', 'duelo', 'troca', 'amigo', 'pvp'). Convites que chegam abrem uma janelinha com Aceitar e Recusar.
function convite(txt, aceitar, recusar) {
  const j = janelaLeve([el('div', 'nome', txt)]), b = el('div', 'bts'), fechar = () => j.remove();
  const s = el('button', 'acao', 'Aceitar'); s.onclick = () => { aceitar(); fechar(); };
  const n = el('button', 'acao cinza', 'Recusar'); n.onclick = () => { recusar(); fechar(); };
  b.append(s, n); j.firstChild.append(b); j.onclick = null; document.body.append(j);
  setTimeout(fechar, 30000); // o pedido do jogo vence sozinho
}
function socialEvento(e) {
  const f = e.fase;
  if (e.t === 'time') { if (f === 'convite') convite(`${e.nome} chamou você para o grupo`, () => mandar('time', { acao: 'aceitar', com: e.de }), () => mandar('time', { acao: 'recusar', com: e.de })); else if (f === 'estado') leve.grupo = e; else if (f === 'fim') leve.grupo = null; }
  else if (e.t === 'duelo') { if (f === 'pedido') convite(`${e.nome} chamou você para um duelo`, () => mandar('duelo', { acao: 'aceitar', com: e.de }), () => mandar('duelo', { acao: 'recusar', com: e.de })); else if (f === 'inicio') { aviso(`Duelo com ${e.nome}: luta em ${e.conta || 3} s`); irAba('jogar'); } else if (f === 'fim') aviso(e.ganhou ? 'Você venceu o duelo!' : `Duelo: venceu ${e.vencedor || 'o outro'}`); }
  else if (e.t === 'troca') { if (f === 'pedido') convite(`${e.nome} quer trocar com você`, () => mandar('troca', { acao: 'aceitar', com: e.de }), () => mandar('troca', { acao: 'recusar', com: e.de })); else if (f === 'estado') { leve.troca = e; janelaTroca(); } else if (f === 'fim') { leve.troca = null; janelaTroca(); aviso(e.feita ? 'Troca feita!' : e.motivo || 'Troca fechada'); } }
  else if (e.t === 'amigo') { if (f === 'pedido') convite(`${e.nome} quer ser seu amigo`, () => mandar('amigo', { acao: 'aceitar', com: e.de }), () => mandar('amigo', { acao: 'recusar', com: e.de })); else if (f === 'pedidoC') convite(`${e.nome} quer ser seu amigo`, () => mandar('amigo', { acao: 'aceitarC', c: e.c }), () => mandar('amigo', { acao: 'recusarC', c: e.c })); }
  else if (e.t === 'amigos') leve.amigos = e;
  else if (e.t === 'pvp') { if (f === 'info') leve.pvp = e; else if (f === 'fila') leve.pvpFila = e.na ? e : null; else if (f === 'inicio') { leve.pvpFila = null; aviso('Arena: a partida começou!'); irAba('jogar'); } else if (f === 'fim') aviso(`Arena: ${e.ganhou ? 'vitória' : e.resultado || 'fim'}`); }
  if (aba === 'social') desenharSocial();
}
// a troca: as duas ofertas, pôr item (toque na mochila), ouro, trancar e confirmar (as regras do jogo)
function janelaTroca() {
  document.querySelectorAll('.janelaLeve.troca').forEach((o) => o.remove());
  const T = leve.troca; if (!T) return;
  const fecha = el('button', 'acao cinza', 'Fechar troca'); fecha.onclick = () => mandar('troca', { acao: 'cancelar' });
  const lado = (tit, of, meu) => {
    const c = el('div'); c.append(el('div', 'faz', `${tit}${of.tranca ? ' · 🔒 trancada' : ''}${of.ok ? ' · ✓ confirmou' : ''} · ${of.ouro} ouro`));
    const g = el('div', 'icones'); of.itens.forEach((x, k) => g.append(itemLeve(x.k, x.nome, x.c, x.n, null, false, () => { if (meu && !of.tranca) mandar('troca', { acao: 'tirar', o: k }); else aviso(`${x.nome} ×${x.n}`); })));
    if (!of.itens.length) g.append(el('div', 'faz', 'nada'));
    c.append(g); return c;
  };
  const corpo = [el('div', 'nome', `Troca com ${T.nome}`), lado('Você dá', T.eu, true), lado(`${T.nome} dá`, T.ele, false)];
  if (!T.eu.tranca) {
    corpo.push(el('div', 'faz', 'Toque num item para pôr na troca:'));
    const g = el('div', 'icones'); for (const [i, k, n, nome, cor, , cad] of leve.mo?.it || []) if (!cad) g.append(itemLeve(k, nome, cor, n, null, false, () => mandar('troca', { acao: 'por', i, n })));
    g.style.maxHeight = '30vh'; g.style.overflowY = 'auto'; corpo.push(g);
    const ouro = el('input'); ouro.type = 'number'; ouro.min = 0; ouro.value = T.eu.ouro; ouro.inputMode = 'numeric'; ouro.style.width = '110px';
    const ob = el('button', 'acao cinza', 'Pôr ouro'); ob.onclick = () => mandar('troca', { acao: 'ouro', n: Math.max(0, ouro.value | 0) });
    const l = el('div', 'extra'); l.append(ouro, ob); corpo.push(l);
  }
  const b = el('div', 'bts');
  b.append(bt(T.eu.tranca ? '🔓 Destrancar' : '🔒 Trancar', () => mandar('troca', { acao: 'trancar', v: !T.eu.tranca }), T.eu.tranca));
  if (T.eu.tranca && T.ele.tranca && !T.eu.ok) b.append(bt('✓ Confirmar', () => mandar('troca', { acao: 'confirmar' })));
  b.append(fecha); corpo.push(b);
  const j = janelaLeve(corpo); j.classList.add('troca'); j.onclick = null; j.firstChild.style.maxHeight = '90vh'; j.firstChild.style.overflowY = 'auto'; document.body.append(j);
}
function desenharSocial() {
  const raiz = $('socialAba'); if (aba !== 'social') return;
  if (document.activeElement?.tagName === 'INPUT' && raiz.contains(document.activeElement)) return;
  limpar(raiz);
  if (!leve.sala || !leve.f) return foraDoMundo(raiz, 'quem está perto');
  const card = (tit) => { const c = el('div', 'card'); c.append(el('div', 'nome', tit)); raiz.append(c); return c; };
  // perto de você (o mesmo raio da foto): os da sua raça; a Geada é guerra (luta pelo mapa)
  { const c = card('📍 Perto de você'), L = (leve.f.g || []).filter((o) => !o[3] && !o[6] && o[7]);
    if (!L.length) c.append(el('div', 'faz', 'Ninguém da Chama perto agora.'));
    for (const o of L) {
      const d = Math.round(Math.hypot(o[1] - leve.f.eu[0], o[2] - leve.f.eu[1]));
      const r = el('div', 'recLeve'), n = el('div', 'n'); n.append(el('b', null, `${o[0]} · Nv ${o[5]}`), el('small', null, `${d} m${o[4] ? ' · bot' : ''}`)); r.append(n);
      // troca e duelo precisam de 6 m: longe, o herói anda até a pessoa e pede ao chegar (teste 2026-12-03: só vinha o recado "chega mais perto")
      const b = (t, tipo, acao) => { const x = el('button', null, t); x.style.minWidth = '0'; x.style.padding = '0 10px';
        x.onclick = () => { if ((tipo === 'troca' || tipo === 'duelo') && d > 5) { leve.depois = { tipo, acao, com: o[7], nome: o[0], ate: Date.now() + 90000 }; aviso(`Indo até ${o[0]}…`); irLeve({ x: o[1], z: o[2], nome: o[0] }); } else mandar(tipo, { acao, com: o[7] }); }; r.append(x); };
      b('👥', 'time', 'convidar'); b('⚔️', 'duelo', 'pedir'); b('🔁', 'troca', 'pedir'); b('🤝', 'amigo', 'pedir');
      c.append(r);
    }
    c.append(el('div', 'faz', '👥 grupo · ⚔️ duelo · 🔁 troca · 🤝 amizade. Precisa estar perto, como no jogo.'));
  }
  // meu grupo
  { const c = card('👥 Meu grupo'), G = leve.grupo;
    if (!G) c.append(el('div', 'faz', 'Sem grupo. Chame alguém perto com 👥.'));
    else { for (const m of G.membros || []) c.append(el('div', null, `${m.nome || m.id}${m.id === G.lider ? ' (líder)' : ''}`)); const b = el('div', 'bts'); b.append(bt('Sair do grupo', () => mandar('time', { acao: 'sair' }), true)); c.append(b); }
  }
  // arena 4x4
  { const c = card('🏟️ Arena 4x4'), P = leve.pvp;
    c.append(el('div', 'faz', 'Times livres: Geada e Chama misturados. Quem está no seu time entra junto.')); // André 2026-11-30 (shared/arena.js)
    if (P) c.append(el('div', 'faz', `${P.pts} ${P.moeda || 'Insígnias'} · ${P.v} vitórias · ${P.d} derrotas · ${P.k} abates`));
    const b = el('div', 'bts');
    if (leve.pvpFila || P?.naFila) { c.append(el('div', null, `Na fila${leve.pvpFila?.n ? ` (${leve.pvpFila.n} na fila)` : ''}…`)); b.append(bt('Sair da fila', () => mandar('pvp', { acao: 'sair' }), true)); }
    else b.append(bt('Entrar na fila', () => mandar('pvp', { acao: 'fila' })));
    c.append(b);
  }
  // amigos
  { const c = card('🤝 Amigos'), A = leve.amigos;
    if (!A) c.append(el('div', 'faz', 'Abrindo…'));
    else if (![...(A.lista || []), ...(A.virtuais || [])].length) c.append(el('div', 'faz', 'Nenhum amigo ainda.'));
    else for (const a of [...(A.lista || []), ...(A.virtuais || [])]) { const r = el('div', 'recLeve'), n = el('div', 'n'); n.append(el('b', null, a.nome), el('small', null, a.on === 1 ? `no jogo${a.nivel ? ' · Nv ' + a.nivel : ''}` : a.on === 2 ? 'no painel' : 'fora')); r.append(n);
      if (a.on === 1 && a.id && !a.time) { const x = el('button', null, '👥 Chamar'); x.onclick = () => mandar('time', { acao: 'convidar', com: a.id }); r.append(x); }
      c.append(r); }
  }
}
// ---------- Personagem (etapa 4, André 2026-11-26): status, atributos, golpes e títulos, iguais ao menu do jogo
let atrPend = {}, golpeSel = -1;
// ---------- Aparência (criador.gd do jogo, sem o nome travado): cores, corpo, penteado, traje, raridade do visual,
// altura e rosto; Salvar = msg 'mudarAparencia' (e 'mudarVisual' se trocou o corpo); trocar nome = 'trocarNome' (paga ouro).
// O servidor confere tudo (aparenciaValida, visualValido, trocarNome). O boneco é um desenho simples com as cores.
const AP_ORIG = { cabelo: 0xa8401c, olhos: 0x3d8a4a, pele: 0xffe6d6, roupa: 0x6b4a2e, borda: 0xd8a848, calca: 0x5a4632 };
const hexAp = (v, k) => '#' + ((v ?? AP_ORIG[k]) >>> 0).toString(16).padStart(6, '0');
function bonecoAp(a, vi, tam = 120) {
  const A = a || {}, ns = 'http://www.w3.org/2000/svg', sv = document.createElementNS(ns, 'svg'), alt = A.altura || 1, rapaz = vi === 'cabelo_m';
  sv.setAttribute('viewBox', '0 0 100 140'); sv.setAttribute('width', tam * 0.72); sv.setAttribute('height', tam); sv.style.flex = 'none';
  const f = (tag, at) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); sv.append(e); return e; };
  const g = document.createElementNS(ns, 'g'); const esc = 0.86 + (alt - 0.92) * 0.9; g.setAttribute('transform', `translate(50 136) scale(${esc}) translate(-50 -136)`);
  const cabelo = hexAp(A.cabelo, 'cabelo'), pele = hexAp(A.pele, 'pele'), roupa = hexAp(A.roupa, 'roupa'), borda = hexAp(A.borda, 'borda'), capa = A.capa != null ? hexAp(A.capa) : roupa, calca = hexAp(A.calca ?? (A.roupa != null ? A.roupa : null), 'calca');
  f('path', { d: 'M30 52 L70 52 L78 128 L22 128 Z', fill: capa, opacity: 0.75 }); // capa atrás
  if (!rapaz) f('path', { d: 'M28 26 Q50 2 72 26 L76 70 Q50 78 24 70 Z', fill: cabelo }); // cabelo comprido atrás
  f('rect', { x: 38, y: 96, width: 10, height: 34, rx: 4, fill: calca }); f('rect', { x: 52, y: 96, width: 10, height: 34, rx: 4, fill: calca });
  f('path', { d: 'M33 52 Q50 46 67 52 L70 100 L30 100 Z', fill: roupa, stroke: borda, 'stroke-width': 3 });
  f('rect', { x: 30, y: 94, width: 40, height: 6, fill: borda });
  f('rect', { x: 24, y: 55, width: 9, height: 34, rx: 4, fill: roupa, stroke: borda, 'stroke-width': 2 }); f('rect', { x: 67, y: 55, width: 9, height: 34, rx: 4, fill: roupa, stroke: borda, 'stroke-width': 2 });
  f('rect', { x: 45, y: 42, width: 10, height: 10, fill: pele });
  f('ellipse', { cx: 50, cy: 30, rx: 16, ry: 17, fill: pele });
  const oT = A.olhosT || 1; for (const x of [43, 57]) f('ellipse', { cx: x, cy: 32, rx: 2.6 * oT, ry: 3.4 * oT, fill: hexAp(A.olhos, 'olhos') });
  f('path', { d: `M${50 - 3 * (A.bocaT || 1)} 41 Q50 ${43 + (A.bocaT || 1)} ${50 + 3 * (A.bocaT || 1)} 41`, stroke: '#7a3b2e', 'stroke-width': 1.4, fill: 'none' });
  f('path', { d: rapaz ? 'M33 28 Q34 10 50 10 Q66 10 67 28 Q60 18 50 19 Q40 18 33 28 Z' : 'M33 30 Q32 10 50 10 Q68 10 67 30 Q58 16 50 17 Q42 16 33 30 Z', fill: cabelo });
  for (const e of [...sv.childNodes]) g.append(e); sv.append(g);
  return sv;
}
const NOME_PENTEADO = { vivi: 'Vivi', vita: 'Vita', victoria: 'Victoria', shino: 'Shino', shibu: 'Shibu', shibu_sombrio: 'Shibu sombrio', fumiriya: 'Fumiriya' };
function janelaAparencia() {
  const P = leve.ms?.pe?.ap; if (!P || document.querySelector('.janelaLeve.aparencia')) return;
  const C = P.cr, a = { ...(P.a || {}) }; let vi = C.corpos.includes(P.vi) ? P.vi : 'ruiva', conf = false;
  const fechar = () => document.querySelector('.janelaLeve.aparencia')?.remove();
  const prev = el('div'); prev.style.cssText = 'display:flex;justify-content:center;background:#141210;border-radius:10px;padding:6px;position:sticky;top:-14px;z-index:1'; // o boneco fica à vista enquanto rola
  const corpo = el('div'); corpo.style.cssText = 'display:grid;gap:8px;text-align:left';
  const rot = (t) => { const d = el('div', 'faz', t); d.style.color = 'var(--gold)'; d.style.fontWeight = '700'; return d; };
  const chips = (lista, atual, toque) => { const d = el('div', 'chips'); d.style.flexWrap = 'wrap'; for (const [v, n] of lista) { const b = el('button', v === atual ? 'ativo' : null, n); b.onclick = () => toque(v); d.append(b); } return d; };
  const desenhar = () => {
    limpar(prev); prev.append(bonecoAp(a, vi, 150)); limpar(corpo);
    // nome: trocar custa ouro (dois toques: o primeiro mostra o preço, como o jogo)
    const nm = el('input'); nm.value = P.no || ''; nm.maxLength = C.nmax; nm.placeholder = 'Nome do personagem'; nm.className = 'busca'; nm.style.boxSizing = 'border-box'; nm.style.width = '100%';
    const bn = el('button', 'acao cinza', `Trocar nome · ${num(P.tr)} de ouro`); bn.style.width = '100%';
    nm.oninput = () => { conf = false; bn.textContent = `Trocar nome · ${num(P.tr)} de ouro`; };
    bn.onclick = () => { const n = nm.value.replace(/\s+/g, ' ').trim();
      if (n.length < C.nmin || n.length > C.nmax) return aviso(`Nome inválido: de ${C.nmin} a ${C.nmax} letras ou números`);
      if (n === P.no) return aviso('Escreva o nome novo no campo acima');
      if (!conf) { conf = true; bn.textContent = `Confirmar: pagar ${num(P.tr)} de ouro`; return; }
      mandar('trocarNome', n); conf = false; bn.textContent = `Trocar nome · ${num(P.tr)} de ouro`; };
    corpo.append(rot('Nome'), nm, bn);
    corpo.append(rot('Corpo'), chips([['ruiva', 'Moça'], ['cabelo_m', 'Rapaz']].filter(([v]) => C.corpos.includes(v)), vi, (v) => { if (v !== vi) { vi = v; a.penteado = null; desenhar(); } }));
    corpo.append(rot('Penteado'), chips([[null, 'Próprio'], ...(C.penteados[vi] || []).map((p) => [p, NOME_PENTEADO[p] || p])], a.penteado ?? null, (v) => { a.penteado = v; desenhar(); }));
    corpo.append(rot('Traje'), chips([[null, 'Padrão'], ['patrulha', 'Patrulheira'], ['roupao', 'Roupão'], ['patrulheiro2', 'Patrulheiro 2'], ['roupao2', 'Roupão 2']], a.traje ?? null, (v) => { a.traje = v; desenhar(); }));
    corpo.append(rot('Raridade do visual'), chips([[null, 'Do item'], ...['Comum', 'Raro', 'Épico', 'Lendário', 'Mítico'].map((n, i) => [i, n])], a.raridade ?? null, (v) => { a.raridade = v; desenhar(); }));
    for (const [k, n] of [['cabelo', 'Cabelo'], ['olhos', 'Olhos'], ['pele', 'Pele'], ['roupa', 'Cor do set'], ['borda', 'Borda do set']]) {
      const cab = el('div'); cab.style.cssText = 'display:flex;justify-content:space-between;align-items:center'; cab.append(rot(n));
      const o = el('button', a[k] == null ? 'on' : null, 'Original'); o.style.minHeight = '30px';
      o.onclick = () => { a[k] = null; if (k === 'roupa') { a.calca = null; a.capa = null; } if (k === 'borda') a.capa_borda = null; desenhar(); }; cab.append(o);
      const fl = el('div'); fl.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
      for (const v of C[k]) { const b = el('button'); b.style.cssText = `width:34px;height:34px;min-height:0;padding:0;border-radius:8px;background:${hexAp(v)};border:2px solid ${a[k] === v ? '#fff' : 'rgba(0,0,0,.5)'}`;
        b.onclick = () => { a[k] = v; if (k === 'roupa') { a.calca = C.calca.includes(v) ? v : null; a.capa = null; } if (k === 'borda') a.capa_borda = null; desenhar(); }; fl.append(b); }
      corpo.append(cab, fl);
    }
    const faixa = (k, [lo, hi], n) => { const d = el('div'); d.style.cssText = 'display:flex;align-items:center;gap:8px'; const t = el('small', null, n); t.style.minWidth = '52px';
      const r = el('input'); r.type = 'range'; r.min = lo; r.max = hi; r.step = 0.01; r.value = a[k] ?? 1; r.style.flex = '1';
      r.oninput = () => { a[k] = +r.value; limpar(prev); prev.append(bonecoAp(a, vi, 150)); }; d.append(t, r); return d; };
    corpo.append(rot('Altura'), faixa('altura', C.altura, 'Altura'), rot('Rosto'), faixa('olhosT', C.rosto.olhosT, 'Olhos'), faixa('narizT', C.rosto.narizT, 'Nariz'), faixa('bocaT', C.rosto.bocaT, 'Boca'));
  };
  const sortear = () => { const um = (l) => l[Math.floor(Math.random() * l.length)];
    for (const k of ['cabelo', 'olhos', 'pele', 'roupa', 'borda']) a[k] = um(C[k]); a.calca = C.calca.includes(a.roupa) ? a.roupa : null; a.capa = null; a.capa_borda = null;
    a.altura = +(C.altura[0] + Math.random() * (C.altura[1] - C.altura[0])).toFixed(2); for (const [k, [lo, hi]] of Object.entries(C.rosto)) a[k] = +(lo + Math.random() * (hi - lo)).toFixed(2); desenhar(); };
  const bts = el('div', 'bts'), sv = el('button', 'acao', 'Salvar'), so = el('button', 'acao cinza', 'Sortear'), ca = el('button', 'acao cinza', 'Cancelar');
  sv.onclick = () => { if (vi !== P.vi) mandar('mudarVisual', vi); mandar('mudarAparencia', a); P.a = { ...a }; P.vi = vi; aviso('Aparência salva'); fechar(); if (aba === 'personagem') desenharPersonagem(); };
  so.onclick = sortear; ca.onclick = fechar; bts.append(so, ca, sv);
  desenhar();
  const j = janelaLeve([el('div', 'nome', '🎨 Aparência'), prev, corpo, bts]); j.classList.add('aparencia'); j.onclick = (e) => { if (e.target === j) fechar(); };
  document.body.append(j);
}
function desenharPersonagem() {
  const raiz = $('personagemAba'); if (aba !== 'personagem') return;
  limpar(raiz);
  if (!leve.sala || !leve.f) return foraDoMundo(raiz, 'o personagem');
  const P = leve.ms?.pe; if (!P) { raiz.append(el('div', 'vazio', 'Abrindo…')); return; }
  const card = (tit) => { const c = el('div', 'card'); c.append(el('div', 'nome', tit)); raiz.append(c); return c; };
  // nível (como a aba Status do jogo: nível, XP e a barra)
  { const c = card(`🧍 Nível ${P.nv}`), b = el('div', 'barra'), i = el('b'); i.style.width = Math.min(100, (P.xp / (P.xpM || 1)) * 100) + '%'; i.style.background = 'var(--gold)'; b.append(i);
    c.append(el('div', 'faz', `XP ${num(P.xp)}/${num(P.xpM)}`), b);
  }
  // equipamento: os lugares do corpo como os medalhões em volta do boneco do jogo; tocar abre a janela do lugar
  { const c = card('🛡️ Equipamento'), eq = new Map((leve.mo?.eq || []).map((o) => [o[0], o])), v = el('div', 'icones');
    for (const [l, ic, nomeL] of VESTE) {
      const o = eq.get(l), d = o ? itemLeve(o[1], o[2], o[3], 1, null, false, () => janelaLugar(l, nomeL)) : el('div', 'ico vazioEq');
      if (!o) { const q = el('div', 'q'); q.append(el('span', 'nvb', ic)); d.append(q, el('small', null, nomeL)); d.onclick = () => janelaLugar(l, nomeL); }
      else if (o[5] != null && o[5] < o[6]) { d.classList.toggle('gasta', o[5] <= 0); d.title = o[5] <= 0 ? 'Quebrada' : `Durabilidade ${o[5]}/${o[6]}`; }
      const melhor = (leve.mo?.it || []).some((it) => it[7] === 'e' && it[8] === l && it[11]?.[1] > 0.0001);
      if (melhor) d.append(el('i', 'melhorEq', '▲'));
      v.append(d);
    }
    c.append(v, el('div', 'faz', 'Toque num lugar para ver a peça, comparar e trocar. ▲ = tem peça melhor na mochila.'));
  }
  // atributos: + guarda no aparelho até Confirmar (como o menu do jogo); o servidor confere os pontos
  { const usados = Object.values(atrPend).reduce((s, v) => s + v, 0), livres = P.pts - usados;
    const c = card(`💪 Atributos · ${livres} ponto${livres === 1 ? '' : 's'} livre${livres === 1 ? '' : 's'}`);
    for (const [k, [nome, desc]] of Object.entries(P.an)) {
      const r = el('div', 'recLeve'), n = el('div', 'n'); n.append(el('b', null, `${nome} ${P.atr[k] + (atrPend[k] || 0)}${atrPend[k] ? ` (+${atrPend[k]})` : ''}`), el('small', null, desc)); r.append(n);
      if (atrPend[k]) { const m = el('button', null, '−'); m.style.minWidth = '48px'; m.onclick = () => { atrPend[k]--; if (!atrPend[k]) delete atrPend[k]; desenharPersonagem(); }; r.append(m); }
      const mais = el('button', 'on', '+'); mais.style.minWidth = '48px'; mais.disabled = livres <= 0; mais.onclick = () => { atrPend[k] = (atrPend[k] || 0) + 1; desenharPersonagem(); }; r.append(mais);
      c.append(r);
    }
    if (usados) { const d = el('div', 'bts'); d.append(bt('Confirmar', () => { mandar('atributos', atrPend); atrPend = {}; }), bt('Cancelar', () => { atrPend = {}; desenharPersonagem(); }, true)); c.append(d); }
  }
  // herói: as mesmas linhas do jogo; com pontos para confirmar, o número depois em verde (→)
  if (P.he) { const c = card('⚔️ Herói'), g = el('div', 'heroiLeve');
    const fmt = { Vida: (v) => String(Math.round(v)), Mana: (v) => String(Math.round(v)), Defesa: (v) => String(Math.round(v)), 'Crítico': (v) => `${Math.round(v * 1000) / 10}%`, 'Dano físico': (v) => String(Math.round(v * 10) / 10), 'Dano mágico': (v) => String(Math.round(v * 10) / 10), Recarga: (v) => `-${Math.round(v * 100)}%` };
    for (const [n, v] of P.he) {
      let dep = null;
      if (Object.keys(atrPend).length && P.dp && P.ba0 && n in P.ba0) { let x = P.ba0[n]; for (const [k, q] of Object.entries(atrPend)) x += (P.dp[k]?.[n] || 0) * q; if (fmt[n](x) !== fmt[n](P.ba0[n])) dep = fmt[n](x); }
      const r = el('div'); r.append(el('small', null, n), el('b', null, v)); if (dep) r.append(el('em', null, ` → ${dep}`)); g.append(r);
    }
    c.append(g);
  }
  // golpes: as duas barras do jogo (6 da espada, 6 do cajado), como a aba Habilidades do jogo; toque num botão e escolha
  // outra skill que cabe nessa barra (a da árvore ou geral). Troca = msg 'barra' {barra, lista}; o servidor confere (barraValida)
  { const c = card('⚔️ Golpes'), nome = new Map(P.hs.map((h) => [h[0], h])), sel = golpeSel;
    for (const [bk, rot] of [['espada', 'Espada'], ['cajado', 'Cajado']]) {
      const L = P.ba?.[bk] || []; c.append(el('div', 'faz', rot)); const g = el('div', 'atalhos');
      L.forEach((id, i) => { const h = nome.get(id), on = sel?.[0] === bk && sel[1] === i, b = el('button');
        b.append(document.createTextNode(h ? `${h[1]} Nv ${h[5]}` : '—'), el('small', null, on ? 'escolha abaixo' : 'trocar'));
        if (on) b.style.borderColor = '#7fcf7f'; b.onclick = () => { golpeSel = on ? -1 : [bk, i]; desenharPersonagem(); }; g.append(b); });
      c.append(g);
      if (sel?.[0] === bk) for (const [k, n, arv, desc, lib, nv] of P.hs.filter((h) => (h[2] === bk || h[2] === 'geral') && !L.includes(h[0]))) {
        const r = el('div', 'recLeve'), x = el('div', 'n'), trava = lib > (P.nv | 0); x.append(el('b', null, `${n}${trava ? '' : ` · Nv ${nv}`}`), el('small', null, trava ? `Libera no nível ${lib}` : desc));
        const u = el('button', trava ? null : 'on', 'Usar'); u.disabled = trava;
        u.onclick = () => { const lista = [...L]; lista[sel[1]] = k; golpeSel = -1; mandar('barra', { barra: bk, lista }); P.ba[bk] = lista; desenharPersonagem(); };
        r.append(x, u); c.append(r);
      }
    }
  }
  // habilidades (a aba Habilidades do jogo, menu.gd): Nv x/max, números, barra de usos e o Tomo ("Usar Tomo" = usar da mochila)
  { const c = card('📖 Habilidades');
    for (const [bk, rot] of [['espada', 'Espada'], ['cajado', 'Cajado'], ['geral', 'Gerais']]) {
      const L = P.hs.filter((h) => h[2] === bk); if (!L.length) continue; c.append(el('div', 'faz', rot));
      for (const [, n, , desc, lib, nv, max, uso, usoZ, lin, prox, ti] of L) {
        const livre = lib <= (P.nv | 0), r = el('div', 'recLeve'), x = el('div', 'n'); x.style.flex = '1';
        x.append(el('b', null, livre ? `${n} · Nv ${nv}/${max ?? nv}` : n), el('small', null, livre ? desc : `Libera no nível ${lib}. ${desc}`));
        if (lin) { const l = el('small', null, lin); l.style.color = livre ? '#d9ccb3' : ''; x.append(l); }
        if (livre && max != null) {
          if (nv < max) { const b = el('div', 'barra'), i = el('b'); i.style.width = Math.min(100, (uso / Math.max(1, usoZ)) * 100) + '%'; i.style.background = '#8c6b33'; b.append(i); x.append(b, el('small', null, `${uso}/${usoZ} usos`)); }
          const t = el('small', null, prox); t.style.color = ti === -2 ? '#9bbf8c' : '#d9b4ff'; x.append(t);
        }
        r.append(x);
        if (livre && ti >= 0) { const u = el('button', 'on', 'Usar Tomo'); u.onclick = () => mandar('item', { acao: 'usar', i: ti }); r.append(u); }
        c.append(r);
      }
    }
  }
  // aparência (a aba Aparência do jogo, criador.gd): o boneco com as cores de agora e o botão que abre o criador
  if (P.ap) { const c = card('🎨 Aparência'), r = el('div', 'recLeve'), x = el('div', 'n'); x.style.flex = '1';
    x.append(el('b', null, P.ap.no || ''), el('small', null, `${P.ap.vi === 'cabelo_m' ? 'Rapaz' : 'Moça'} · altura ${Math.round((P.ap.a?.altura || 1) * 100)}%`));
    const u = el('button', 'on', 'Mudar'); u.onclick = () => janelaAparencia(); r.append(bonecoAp(P.ap.a, P.ap.vi, 64), x, u); c.append(r); }
  // profissões (a aba Profissões do jogo): rank, nível, pontos, a barra e o que o rank já dá
  if (P.pf) { const c = card('⚒️ Profissões'); let gr = '';
    for (const [nome, grupo, desc, nv, rank, pts, a, z, bon] of P.pf) {
      if (grupo !== gr) { gr = grupo; c.append(el('div', 'faz', grupo)); }
      const r = el('div', 'recLeve'), x = el('div', 'n'), cab = el('b', null, `${nome} · ${rank} · Nv ${nv}`);
      const b = el('div', 'barra'), i = el('b'); i.style.width = (nv >= 20 ? 100 : Math.max(0, Math.min(100, ((pts - a) / Math.max(1, z - a)) * 100))) + '%'; i.style.background = '#d9a84d'; b.append(i);
      const bo = el('small', null, bon); bo.style.color = '#9bbf8c';
      x.append(cab, el('small', null, `${desc} · ${nv >= 20 ? 'Nível máximo' : `${num(pts)} / ${num(z)} pontos`}`), b, bo); x.style.flex = '1'; r.append(x); c.append(r);
    }
    c.append(el('div', 'faz', 'Sobe sozinha trabalhando. Cada rank (a cada 2 níveis; o 19 e o 20 têm rank próprio): -4% de vigor, +3,5% de rapidez e +2% de chance de +1 na coleta. Criar: mais chance de a peça sair Rara ou Épica.'));
  }
  // títulos
  { const c = card('🏅 Títulos');
    if (!P.tits.length) c.append(el('div', 'faz', 'Nenhum ainda. Títulos vêm de caçar, profissões, história e guerra.'));
    for (const [k, n, txt] of P.tits) {
      const r = el('div', 'recLeve'), x = el('div', 'n'); x.append(el('b', null, n), el('small', null, txt));
      const u = el('button', P.tit === k ? 'on' : null, P.tit === k ? 'Em uso ✓' : 'Usar'); u.onclick = () => mandar('item', { acao: 'titulo', id: P.tit === k ? '' : k });
      r.append(x, u); c.append(r);
    }
  }
}
// a missão de clã aliado em andamento: [linha de cima, linha de baixo] ou null (o relógio anda na página)
function textoRepMissao() {
  const R = leve.repMissao; if (!R) return null;
  const g = Math.floor((Date.now() - (leve.repMissaoT || Date.now())) / 1000), s = Math.max(0, (R.sobra | 0) - g), rel = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return [`🤝 ${R.cla}: ${R.txt}`, R.longe ? `Volte para perto do líder: ${Math.max(0, R.longe - g)} s` : (R.meta > 1 ? `${R.n}/${R.meta} · ${rel}` : `Tempo: ${rel}`)];
}
function desenharMissoes() {
  const raiz = $('missoesAba'); if (aba !== 'missoes') return;
  limpar(raiz);
  if (!leve.sala || !leve.f) return foraDoMundo(raiz, 'as missões');
  const S = leve.ms; if (!S) { raiz.append(el('div', 'vazio', 'Abrindo…')); return; }
  const card = (tit) => { const c = el('div', 'card'); c.append(el('div', 'nome', tit)); raiz.append(c); return c; };
  const linhaBts = (c, ...b) => { const d = el('div', 'bts'); d.append(...b); c.append(d); };
  { const ra = textoRepMissao(); if (ra) { const c = card(ra[0]); c.append(el('div', 'faz', ra[1])); linhaBts(c, bt('🧭 Ir', () => { irAba('jogar'); irLeve({ x: leve.repMissao.x, z: leve.repMissao.z, nome: 'a missão' }); }), bt('🤝 Aliados', () => irAba('aliados'), true)); } }
  // História
  { const c = card('📖 História'), H = S.hi;
    if (!H) c.append(el('div', 'faz', leve.mapa?.ml && !leve.mapa.ml.historia ? 'A história está desligada por enquanto.' : 'Você terminou a história. 🎉'));
    else {
      c.append(el('div', null, H.nome), el('div', 'faz', H.ac ? H.txt : H.nn ? `Missão nova: fale com ${H.nn} para aceitar.` : `Abre no Nv ${H.nv}. Até lá: diárias, caça e coleta.`));
      const b = [];
      if (H.npc && H.np) b.push(bt(`💬 Falar com ${H.nn}`, () => mandar('falar', { npc: H.npc, missao: true })));
      else if (H.npc) b.push(bt(`🧭 Ir até ${H.nn} · ${metros({ x: H.nx, z: H.nz })}`, () => irLeve({ x: H.nx, z: H.nz + 1.5, nome: H.nn })));
      if (H.ax != null && !(H.npc && H.nx === H.ax && H.nz === H.az)) b.push(bt(`🧭 Ir: ${H.an || 'onde se faz'} · ${metros({ x: H.ax, z: H.az })}`, () => irLeve({ x: H.ax, z: H.az, nome: H.an })));
      if (b.length) linhaBts(c, ...b);
      if (H.tit) c.append(el('div', 'faz', `Título: ${H.tit}`));
    }
  }
  // Diárias
  { const c = card('📅 Diárias'), D = S.di;
    if (!D) c.append(el('div', 'faz', 'As diárias abrem mais à frente no nível.'));
    else {
      c.append(el('div', 'faz', `Cada uma: +${D.ouro} ouro${D.xp ? ` e +${D.xp} XP` : ''} · as 4: +${D.bonus} ouro · renova em ${Math.ceil(D.fim / 3600e3)} h`));
      for (const o of D.l) {
        const r = el('div', 'recLeve'), n = el('div', 'n'); n.append(el('b', null, o.txt), el('small', null, o.r ? 'recebida ✓' : `${o.n}/${o.t}`));
        r.append(n);
        if (!o.r && o.n >= o.t) { const b = el('button', 'on', 'Receber'); b.onclick = () => mandar('diaria', { acao: 'receber', id: o.id }); r.append(b); }
        else if (!o.r) { const b = el('button', null, '🧭 Ir'); b.onclick = () => mandar('diaria', { acao: 'ir', id: o.id }); r.append(b); }
        c.append(r);
      }
    }
  }
  // Guilda
  { const c = card('🛡️ Guilda'), G = S.gu;
    if (!G) c.append(el('div', 'faz', 'A Guilda abre mais à frente no nível, no Rio Claro.'));
    else {
      c.append(el('div', 'faz', `Rank ${G.rank} · ${G.pg}/${G.pgMax || '–'} pontos · até ${G.ativos} contratos ao mesmo tempo${G.pv ? ' · Prova aceita: vença o elite vermelho num campo da sua faixa' : ''}`));
      const mural = (leve.mapa?.lug || []).filter((o) => /mural|guilda/i.test(o[1])).sort((a, b) => dEu({ x: a[2], z: a[3] }) - dEu({ x: b[2], z: b[3] }))[0];
      if (!G.perto && mural) linhaBts(c, bt(`🧭 Ir ao mural da Guilda · ${metros({ x: mural[2], z: mural[3] })}`, () => irLeve({ x: mural[2], z: mural[3] + 1.5, nome: 'Mural da Guilda' })));
      if (G.prova && G.perto && !G.pv) linhaBts(c, bt('⚔️ Aceitar a Prova de rank', () => mandar('guilda', { acao: 'prova' })));
      for (const o of G.l) {
        const r = el('div', 'recLeve'), n = el('div', 'n'); n.append(el('b', null, o.txt), el('small', null, o.e === 'recebido' ? 'recebido ✓' : o.e === 'livre' ? (G.perto ? 'no mural' : 'pegue no mural') : `${o.n}/${o.t}`));
        r.append(n);
        const b = (t, m, on) => { const x = el('button', on ? 'on' : null, t); x.onclick = () => mandar('guilda', { ...m, id: o.id }); r.append(x); };
        if (o.e === 'livre' && G.perto) b('Aceitar', { acao: 'aceitar' });
        if (o.e === 'ativo') { b('🧭 Ir', { acao: 'ir' }); b('Desistir', { acao: 'desistir' }); }
        if (o.e === 'feito') b('Receber', { acao: 'receber' }, true);
        c.append(r);
      }
    }
  }
  // Escolta do Clã
  { const c = card('🐎 Escolta do Clã'), M = S.mc;
    if (!M) c.append(el('div', 'faz', 'Precisa de clã com base (funde a base pelo jogo).'));
    else if (M.ativa) {
      c.append(el('div', null, `Levando a carga até ${M.dest}`), el('div', 'faz', `Emboscadas: ${M.emb}/${M.embs} · ${M.rec} recrutas junto · falta ${Math.ceil(M.falta / 60)} min`));
      linhaBts(c, bt(`🧭 Ir ao destino · ${metros({ x: M.x, z: M.z })}`, () => irLeve({ x: M.x, z: M.z, nome: M.dest })));
    } else if (M.espera > 0) c.append(el('div', 'faz', `Próxima escolta em ${Math.ceil(M.espera / 60000)} min.`));
    else {
      c.append(el('div', 'faz', 'Pronta. Começa no Baú do Clã: 4 emboscadas no caminho; quem sobrevive ganha +1 nível.'));
      const b = [bt('▶️ Começar escolta', () => mandar('cla', { acao: 'missao' }))];
      const bau = (leve.mapa?.baus || []).find((o) => o.cla); if (bau) b.unshift(bt(`🧭 Ir ao Baú do Clã · ${metros(bau)}`, () => irLeve({ x: bau.x, z: bau.z + 1.5, nome: 'Baú do Clã' }), true));
      linhaBts(c, ...b);
    }
  }
}

// ---------- Aliados (André 2026-12-04, shared/reputacao.js): todos os clãs da Chama com a reputação, o reloginho da
// semana (tempo de time que sobra), a missão do dia (Aceitar, Ir, Desistir) e o botão de chamar o líder para o time. Com o
// líder de outro clã é só time: nenhuma tarefa (André: "clicou no líder, não aparece nada").
const fmtTempo = (s) => { s = Math.max(0, s | 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
function desenharAliados() {
  const raiz = $('aliadosAba'); if (aba !== 'aliados') return;
  limpar(raiz);
  if (!leve.sala) return foraDoMundo(raiz, 'os clãs aliados');
  const L = leve.aliados; if (!L) { raiz.append(el('div', 'faz', 'Carregando…')); return; }
  const gasto = Math.floor((Date.now() - (leve.aliadosT || Date.now())) / 1000); // o relógio anda na página entre uma lista e outra
  const topo = el('div', 'card'); topo.append(el('div', 'nome', '🤝 Aliados'), el('div', 'faz', 'Faça a missão do dia de um clã para ganhar reputação. Cada nível dá um tempo por semana com o líder no seu time (volta na segunda). Sem missão por 3 dias, a reputação cai.'));
  raiz.append(topo);
  if (!L.length) raiz.append(el('div', 'faz', 'Nenhum clã aliado.'));
  for (const c of L) {
    const card = el('div', 'card'), M = c.missao;
    card.append(el('div', 'nome', `${c.n} · clã Nv ${c.nvCla}`));
    const barra = el('div', 'faz'); barra.textContent = `${c.nivel} · ${c.r}${c.prox ? ` / ${c.prox} para o próximo` : ' (máximo)'}`; card.append(barra);
    const sobra = c.noTime ? Math.max(0, c.sobra - gasto) : c.sobra;
    card.append(el('div', null, c.i ? `⏱️ ${fmtTempo(sobra)} de ${fmtTempo(c.semana)} nesta semana${c.noTime ? ' · no seu time' : ''}` : '⏱️ Sem tempo de time: precisa ser Conhecido'));
    if (M) {
      const mt = M.ativa ? `🎯 ${M.txt} · ${M.n}/${M.meta} · ${fmtTempo(Math.max(0, M.sobra - gasto))}${M.longe ? ` · volte para perto do líder: ${M.longe} s` : ''}`
        : M.feito === 'ok' ? `✓ Missão de hoje feita (${M.txt})` : M.feito === 'falhou' ? `✗ Missão de hoje falhou. Volta amanhã` : `📜 Missão de hoje: ${M.txt} · +${M.ganha} de reputação`;
      card.append(el('div', 'faz', mt));
    }
    const b = el('div', 'bts');
    if (M && !M.ativa && !M.feito && !L.some((o) => o.missao?.ativa)) b.append(bt('Aceitar missão', () => mandar('aliados', { acao: 'aceitar', cla: c.id })));
    if (M?.ativa) { b.append(bt('Ir', () => { irAba('jogar'); irLeve({ x: M.x, z: M.z, nome: 'Missão' }); })); b.append(bt('Desistir', () => { if (confirm('Desistir da missão de hoje?')) mandar('aliados', { acao: 'desistir' }); }, true)); }
    if (c.i && sobra > 0 && !c.noTime && !M?.ativa) b.append(bt('👥 Chamar o líder pro time', () => mandar('time', { acao: 'convidar', com: c.lider }), true));
    if (b.childNodes.length) card.append(b);
    raiz.append(card);
  }
}
setInterval(() => { if (aba === 'aliados' && leve.sala) mandar('aliados', { acao: 'ver' }); }, 15000);

// ---------- aba Mais: o que não cabe nas 4 primeiras. O que ainda não existe no leve aparece apagado, com a etapa.
function desenharMais() {
  const raiz = $('maisAba'); if (aba !== 'mais') return; limpar(raiz);
  const L = el('div', 'lista'), item = (txt, sub, fazer) => { const b = el('button', 'item'); b.append(el('span', null, txt), el('small', null, sub)); if (fazer) b.onclick = fazer; else b.disabled = true; L.append(b); };
  item('💬 Chat', leve.sala ? 'geral, local, amigos, time' : 'entre no mundo primeiro', leve.sala ? () => { irAba('jogar'); abrirPainelLeve('chat'); } : null);
  item('⚖️ Leilão (ver preços)', 'comprar e anunciar: perto do leiloeiro', () => irAba('leilao'));
  item('🏴 Clãs bot', 'Geada e Chama', () => irAba('bots'));
  item('📜 Registro do clã', 'o que aconteceu', () => irAba('log'));
  // Missões ganhou aba própria (etapa 3)
  item('🧍 Personagem', 'atributos, golpes, títulos', () => irAba('personagem'));
  item('👥 Gente e PvP', 'grupo, duelo, troca, amigos, arena 4x4', leve.sala ? () => irAba('social') : null);
  item('🤝 Aliados', 'reputação com os clãs da Chama, missão do dia e tempo de time', leve.sala ? () => irAba('aliados') : null);
  item('🌾 Fazenda, base e cama', 'arar, plantar, regar, colher, construir, dormir', leve.sala ? () => irAba('fazenda') : null);
  item('❓ Como jogar', 'a dica da primeira vez', () => { dicaAberta = true; irAba('jogar'); });
  const w = el('button', 'item'); w.append(el('span', null, '📖 Wiki'), el('small', null, 'abre em outra aba')); w.onclick = () => open('wiki/', '_blank', 'noopener'); L.append(w);
  if (leve.sala) item('⏻ Sair do mundo', 'seu herói sai do jogo', () => { if (confirm('Sair do mundo? Seu herói sai do jogo.')) { sairLeve(); irAba('jogar'); } });
  // trocar de conta (André 2026-12-03: "entra sempre na conta que loguei a primeira vez"): sai do mundo, apaga a sessão
  // deste aparelho (e no servidor) e volta para o Entrar com Google, onde escolhe outra conta
  item('🔄 Trocar de conta', 'sai desta conta e entra com outra do Google', () => { if (confirm('Trocar de conta? Você sai desta conta neste aparelho e escolhe outra no Google.')) trocarConta(); });
  raiz.append(L);
}

(async () => {
  sessao = await sessaoValida() || await login();
  await entrar();
  ciclo(); tela();
})();
