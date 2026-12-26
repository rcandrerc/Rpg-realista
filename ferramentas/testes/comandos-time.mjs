// Comandos rápidos do time e saída quando a IA do dia acaba (André 2026-11-19). Sem rede.
// Uso: node ferramentas/testes/comandos-time.mjs
import fs from 'fs';
import './_relogio-fixo.mjs'; // 26/12: sorte com semente e relógio que só anda com a simulação: o mesmo resultado em toda máquina
import { Simulacao, MAPA_CLAREIRA, COMANDOS_TIME } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 }), irmao = s.adicionarJogador('irmao', 'Irmão', 'ruiva', { conta: 8 });
for (const x of s.amigosIa) x.amigaEntrar?.('andre', true); s.passo(0.05);
const ev = [], orig = s.evento.bind(s); s.evento = (e) => { ev.push(e); orig(e); };
const chats = []; s.aoChatAmiga = (m) => { chats.push(m); s.receberChat(m); };
const esp = (t) => { for (let i = 0; i < t * 20; i++) s.passo(0.05); };
ok(COMANDOS_TIME.lista.length === 4 && COMANDOS_TIME.lista.map((c) => c.id).join() === 'espera,segue,ataca,recua', 'só 4 comandos: Espera aqui, Me segue, Ataca meu alvo, Recua');
const dario = s.amigosIa.find((x) => x.AMIGA.id === 'dario'), d = dario.amiga;
d.amigosDe = { [j.conta]: 1 }; d.x = j.x + 1; d.z = j.z;
s.ganharRep(j, 'chama', Math.round(100 * s.multCla('chama'))); // líder de outro clã: reputação Conhecido (André 2026-12-04, shared/reputacao.js)
ok(dario.entrarTimeAmiga(d, j), 'Dario entra no time');
// jogador de verdade no mesmo time
j.time.membros.push(irmao.id); irmao.time = j.time;
// fora do time não vale
const sozinho = s.adicionarJogador('outro', 'Outro', 'ruiva', { conta: 9 });
s.comandoTime('outro', { c: 'espera', para: d.id }); ok(!d.ia.ordem && !chats.length, 'quem não está no time não manda');
// Espera aqui: fica onde está mesmo com o dono longe
s.comandoTime('andre', { c: 'espera', para: d.id });
ok(d.ia.ordem?.tipo === 'espera' && chats.at(-1)?.canal === 'time' && chats.at(-1).texto === 'Dario, espera aqui!', 'Espera aqui: ordem e o pedido no chat do time');
const x0 = d.x, z0 = d.z; Object.assign(j, { x: j.x + 25 }); esp(5);
ok(Math.hypot(d.x - x0, d.z - z0) < 1.5, `esperando: não seguiu o dono (andou ${Math.hypot(d.x - x0, d.z - z0).toFixed(1)} m)`);
ok(chats.some((m) => m.c === dario.AMIGA.conta && COMANDOS_TIME.falas.espera.includes(m.texto)), 'ele responde no chat do time');
// anti-spam
const n0 = chats.length; s.comandoTime('andre', { c: 'recua', para: d.id }); ok(chats.length === n0 + 1, 'mandou outro depois de um tempo: vale');
s.comandoTime('andre', { c: 'segue', para: d.id }); ok(chats.length === n0 + 1, 'dois seguidos em menos de 1,5 s: o segundo não vale');
esp(2);
// Me segue: desfaz a ordem e volta a seguir
s.comandoTime('andre', { c: 'segue', para: d.id }); ok(!d.ia.ordem, 'Me segue desfaz a ordem'); esp(10);
ok(Math.hypot(d.x - j.x, d.z - j.z) < 6, `Me segue: veio até o dono (${Math.hypot(d.x - j.x, d.z - j.z).toFixed(1)} m)`);
esp(2);
// Ataca meu alvo: sem alvo, pergunta; com alvo, foca nele
s.comandoTime('andre', { c: 'ataca', para: d.id }); esp(4);
ok(!d.ia.ordem && chats.some((m) => COMANDOS_TIME.falas.semAlvo.includes(m.texto)), 'Ataca sem alvo: pergunta qual');
const e1 = s.criarInimigo({ tipo: 'puglin', x: j.x + 4, z: j.z, nivel: 1 }), e2 = s.criarInimigo({ tipo: 'puglin', x: d.x - 2, z: d.z, nivel: 1 });
j.bateuEm = { id: e1.id, t: s.tempo };
s.comandoTime('andre', { c: 'ataca', para: d.id });
ok(d.ia.ordem?.tipo === 'foco' && d.ia.ordem.alvo === e1.id && dario.alvoAmiga(d, j)?.id === e1.id, 'Ataca meu alvo: foca no monstro que ele bateu, não no mais perto');
esp(2);
// Recua
s.comandoTime('andre', { c: 'recua', para: d.id }); ok(d.ia.ordem?.tipo === 'recua' && dario.alvoAmiga(d, j) === null, 'Recua: larga a briga');
esp(2);
// jogador de verdade recebe o aviso na tela
ev.length = 0; s.comandoTime('andre', { c: 'segue', para: irmao.id });
const cm = ev.find((e) => e.t === 'comando');
ok(cm && cm.para === irmao.id && cm.texto === 'Me segue' && cm.nome === 'André', 'jogador recebe o comando na tela');
ok(chats.at(-1).texto === 'Irmão, me segue!' && chats.at(-1).membros.includes(irmao.conta), 'e o pedido aparece no chat do time');
// cliente: menu do painel do time e o aviso
const am = fs.readFileSync(new URL('../../godot-prototipo/amigos.gd', import.meta.url), 'utf8'), on = fs.readFileSync(new URL('../../godot-prototipo/online.gd', import.meta.url), 'utf8');
ok(am.includes('m.rede("comando"') && am.includes('_abrir_comandos(') && COMANDOS_TIME.lista.every((c) => am.includes(`"${c.t}"`)), 'cliente: tocar na barra do time abre os 4 comandos');
ok(on.includes('"comando":') && on.includes('m.hud.comando('), 'cliente: o comando aparece em destaque na tela');
const en = JSON.parse(fs.readFileSync(new URL('../../godot-prototipo/dados/idioma_en.json', import.meta.url), 'utf8'));
const faltaEn = [...COMANDOS_TIME.lista.map((c) => c.t), ...Object.values(COMANDOS_TIME.falas).flat().flatMap((t) => (/\{[^}]*\|/.test(t) ? [t.replace(/\{([^|}]*)\|[^}]*\}/g, '$1'), t.replace(/\{[^|}]*\|([^}]*)\}/g, '$1')] : [t]))].filter((t) => !en[t]);
ok(!faltaEn.length, `inglês de todos os comandos (${faltaEn.slice(0, 3).join(' | ')})`);

