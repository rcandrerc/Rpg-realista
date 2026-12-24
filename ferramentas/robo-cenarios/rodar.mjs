// Roda os robôs de cenário numa cópia do mundo: liga o servidor de teste (servidor-copia.mjs) na pasta de dados já
// preparada (abrir-copia.mjs + preparar.mjs), joga os cenários em ordem e escreve o relatório.
// Uso: node rodar.mjs --dados <pasta> [--porta 2701] [--cenarios cla,dungeons] [--saida relatorio-cenarios.json] [--minutos 300]
// O log do servidor fica em <pasta>/servidor.log (fica na máquina do teste: tem nomes de jogadores).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Robo, dormir } from './cliente.mjs';
import { Relatorio } from './relatorio.mjs';
import { exportarRobos } from './preparar.mjs';
import { cenarioCla } from './cenarios/cla.mjs';
import { cenarioDungeons } from './cenarios/dungeons.mjs';
import { cenarioAliados } from './cenarios/aliados.mjs';
import { conferirRecolher } from './recolher.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DADOS = path.resolve(arg('dados', 'dados-copia'));
const PORTA = Number(arg('porta', 2701));
const CENARIOS = arg('cenarios', 'cla,aliados,dungeons').split(',');
const SAIDA = arg('saida', 'relatorio-cenarios.json');
const FIM = Date.now() + Number(arg('minutos', 300)) * 60e3;
const aqui = path.dirname(fileURLToPath(import.meta.url));
const S = JSON.parse(fs.readFileSync(path.join(DADOS, 'robos-sessao.json'), 'utf8'));
const rel = new Relatorio();
rel.mundo = { ...S.mundo, diferencas: [
  'sem e-mail e conta Google (a conta do André não é "testador" aqui)', 'conversas com a Cecília/Dário de fora (a IA deles não responde: sem chave)',
  'sem avisos no celular', 'só os robôs de cenário jogam (nenhum jogador de gente online)'] };

// 'recolher': confere o recolhimento das cidades (server/recolher-cidades.js) numa segunda cópia do banco, sem servidor
if (CENARIOS.includes('recolher')) {
  const c = rel.cenario('Recolher as cidades evoluídas da zona segura');
  try { conferirRecolher(DADOS, (bom, texto) => c.passo(texto, bom, bom ? undefined : { culpa: 'servidor', motivo: texto })); } catch (e) { c.passo('a conferência terminou', false, { culpa: 'servidor', motivo: String(e.stack || e).split('\n').slice(0, 4).join(' | ') }); }
  c.fim(); CENARIOS.splice(CENARIOS.indexOf('recolher'), 1);
}
// ---------- o servidor de teste ----------
let srv = null;
if (!CENARIOS.length) fim(rel.json().cenarios?.some((c) => c.passos?.some((p) => !p.ok)) ? 1 : 0);
const segredo = crypto.randomBytes(12).toString('hex');
const logSrv = fs.openSync(path.join(DADOS, 'servidor.log'), 'a');
srv = spawn(process.execPath, ['--no-warnings', path.join(aqui, 'servidor-copia.mjs')], {
  env: { ...process.env, DADOS, PORT: String(PORTA), ROBO_TESTE: segredo, CENARIO_CONTAS: Object.values(S.robos).map((r) => r.conta).join(',') },
  stdio: ['ignore', logSrv, logSrv],
});
let srvSaiu = null; srv.on('exit', (c) => { srvSaiu = c; });
const HTTP = `http://127.0.0.1:${PORTA}`, OLHO = `http://127.0.0.1:${PORTA + 1}`;
for (let i = 0; i < 120; i++) { try { const r = await fetch(`${HTTP}/saude`); if (r.ok) break; } catch { /* ainda ligando */ } if (srvSaiu != null) break; await dormir(1000); }
const saude = await (await fetch(`${HTTP}/saude`).catch(() => null))?.json?.().catch(() => null);
if (!saude?.ok) { console.error('o servidor de teste não ligou'); rel.cenario('ligar o servidor de teste').passo('servidor ligou', false, { culpa: 'servidor', motivo: `saiu com ${srvSaiu}` }); fim(1); }
console.log(`servidor de teste no ar: ${saude.bots} bots, passo ${saude.tickMs} ms`);
await dormir(15000); // os bots entram no mundo (MUNDO_SEMPRE) e o primeiro passo dos clãs roda

const robo = new Robo({ servidor: `ws://127.0.0.1:${PORTA}`, olho: OLHO, sessao: S.robos.a.sessao, nome: S.robos.a.nome });
let ctx = {};
const comTempo = (p, ms, nome) => Promise.race([p, new Promise((_, falha) => setTimeout(() => falha(new Error(`${nome}: passou de ${Math.round(ms / 60e3)} min`)), ms))]);
try {
  await robo.entrar();
  for (const pedido of CENARIOS) {
    const [nome, arg1] = pedido.split(':'); // aliados:chama3+chama6 = só esses clãs
    const so = arg1 ? arg1.split('+') : null;
    if (Date.now() > FIM) break;
    const c = rel.cenario(nome === 'cla' ? 'Clã do robô: fundar, recrutar, base, ordens e comandos' : nome === 'dungeons' ? 'As 6 dungeons com o time até o baú' : nome === 'aliados' ? 'Clãs aliados: missão do dia e chamar pela reputação' : nome);
    const passo = { passo: c.passo, log: c.log };
    try {
      if (nome === 'cla') ctx.cla = await comTempo(cenarioCla(robo, passo, { conta: S.robos.a.conta, nomeCla: 'Robos de Teste' }), 60 * 60e3, nome);
      else if (nome === 'aliados') ctx.al = await comTempo(cenarioAliados(robo, passo, { conta: S.robos.a.conta, so }), 60 * 60e3, nome);
      else if (nome === 'dungeons') ctx.dg = await comTempo(cenarioDungeons(robo, passo, { conta: S.robos.a.conta, fim: FIM, so: process.env.CENARIO_DUNGEONS ? process.env.CENARIO_DUNGEONS.split(',') : null }), 200 * 60e3, nome);
    } catch (e) { c.passo(`o cenário parou: ${e.message}`, false, { culpa: 'robô', motivo: String(e.stack || '').split('\n').slice(0, 3).join(' | ') }); }
    c.fim();
    if (robo.caiu) { c.passo('o robô caiu da sala', false, { culpa: 'servidor', motivo: `código ${robo.caiu}` }); break; }
  }
} catch (e) { rel.cenario('entrar no jogo').passo('o robô entrou', false, { culpa: 'robô', motivo: e.message }); }
rel.erros = (await robo.olhar('/erros', '?desde=0')) || [];
await robo.sair();
await dormir(4000); // o servidor grava o progresso de quem saiu
fim(0);

function fim(codigo) {
  try { srv?.kill('SIGTERM'); } catch { /* já parou */ }
  const j = rel.json();
  fs.writeFileSync(SAIDA, JSON.stringify(j, null, 1));
  const md = rel.markdown();
  fs.writeFileSync(SAIDA.replace(/\.json$/, '') + '.md', md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  try { fs.writeFileSync(path.join(path.dirname(SAIDA), 'robos.json'), JSON.stringify(exportarRobos(DADOS))); } catch (e) { console.error('não exportou os robôs:', e.message); }
  console.log(md);
  process.exit(codigo);
}
