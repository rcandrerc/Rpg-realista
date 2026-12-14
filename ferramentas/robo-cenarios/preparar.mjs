// Prepara o banco da cópia do mundo para os robôs de cenário (antes de ligar o servidor). Nada disto roda na Oracle.
// - cria (ou acha) as contas dos robôs: 'teste:cenario-a' e 'teste:cenario-b' (conta de jogador comum, NÃO 'robo:': na
//   cópia o robô joga como gente, com clã, time, missão e dungeon; o ROBO_NAO do servidor não vale para elas);
// - devolve o personagem que o robô tinha na rodada de ontem (robos.json, o artefato do workflow): nível, mochila,
//   equipamento, atributos. O clã, a base e os recrutas nascem de novo a cada rodada (o mundo é sempre o de hoje);
// - abre uma sessão nova para cada robô (o servidor só confere o resumo sha256, como no login de verdade);
// - conta o que tem no mundo (para o relatório dizer de que mundo saiu a rodada).
// Uso: node preparar.mjs <pasta dos dados> [robos.json]   -> grava <pasta>/robos-sessao.json
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export const ROBOS = [
  { id: 'a', google: 'teste:cenario-a', nome: 'Robo Cenario A', visual: 'ruiva' },
  { id: 'b', google: 'teste:cenario-b', nome: 'Robo Cenario B', visual: 'ruiva' },
];
const resumo = (t) => crypto.createHash('sha256').update(t).digest('hex');

export function preparar(pasta, carregados = null) {
  const db = new DatabaseSync(path.join(pasta, 'contas.db'));
  const agora = Date.now(), saida = { robos: {}, mundo: {} };
  const temSessoes = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sessoes'").get();
  if (!temSessoes) db.exec('CREATE TABLE sessoes (resumo TEXT PRIMARY KEY, conta INTEGER NOT NULL, expira INTEGER NOT NULL)');
  for (const R of ROBOS) {
    let c = db.prepare('SELECT id, nome FROM contas WHERE google = ?').get(R.google);
    if (!c) {
      let nome = R.nome; for (let i = 2; db.prepare('SELECT 1 FROM contas WHERE lower(nome) = lower(?)').get(nome); i++) nome = `${R.nome} ${i}`;
      db.prepare('INSERT INTO contas (google, email, nome, visual, aparencia, criada, ultimo_acesso) VALUES (?, NULL, ?, ?, ?, ?, ?)').run(R.google, nome, R.visual, '{}', agora, agora);
      c = db.prepare('SELECT id, nome FROM contas WHERE google = ?').get(R.google);
    }
    const velho = carregados?.[R.id];
    if (velho?.progresso) {
      // o clã de ontem não volta (o clã é criado de novo no mundo de hoje); o resto do personagem volta
      try { const p = JSON.parse(velho.progresso); delete p.cla; delete p.repA; delete p.pos; db.prepare('UPDATE contas SET progresso = ?, build = ? WHERE id = ?').run(JSON.stringify(p), velho.build ?? null, c.id); } catch { /* estragado: começa do zero */ }
    }
    const sessao = crypto.randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessoes WHERE conta = ?').run(c.id);
    db.prepare('INSERT INTO sessoes (resumo, conta, expira) VALUES (?, ?, ?)').run(resumo(sessao), c.id, agora + 2 * 86400e3);
    saida.robos[R.id] = { conta: c.id, nome: c.nome, sessao };
  }
  const n = (q) => { try { return db.prepare(q).get().n; } catch { return null; } };
  saida.mundo = {
    quando: (() => { try { return fs.readFileSync(path.join(pasta, 'quando.txt'), 'utf8').trim(); } catch { return null; } })(),
    contas: n("SELECT COUNT(*) n FROM contas WHERE google NOT LIKE 'teste:%' AND google NOT LIKE 'robo:%'"),
    lotes: n('SELECT COUNT(*) n FROM lotes'),
    npcs: n("SELECT COUNT(*) n FROM mundo WHERE chave LIKE 'npc:%'"),
    ultimoAcesso: (() => { try { const t = db.prepare("SELECT MAX(ultimo_acesso) t FROM contas WHERE google NOT LIKE 'teste:%'").get().t; return t ? new Date(t).toISOString() : null; } catch { return null; } })(),
  };
  try { const C = JSON.parse(db.prepare("SELECT valor FROM mundo WHERE chave = 'clas_npc'").get()?.valor || 'null'); saida.mundo.clasBot = C ? Object.keys(C.clas || C).length : 0; } catch { saida.mundo.clasBot = null; }
  db.close();
  return saida;
}

// o personagem de cada robô no fim da rodada (vai para o artefato e volta amanhã)
export function exportarRobos(pasta) {
  const db = new DatabaseSync(path.join(pasta, 'contas.db'), { readOnly: true });
  const out = {};
  for (const R of ROBOS) { const c = db.prepare('SELECT progresso, build FROM contas WHERE google = ?').get(R.google); if (c) out[R.id] = { progresso: c.progresso, build: c.build }; }
  db.close();
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [pasta, arq] = process.argv.slice(2);
  let carregados = null;
  if (arq && fs.existsSync(arq)) { try { carregados = JSON.parse(fs.readFileSync(arq, 'utf8')); } catch { carregados = null; } }
  const s = preparar(pasta, carregados);
  fs.writeFileSync(path.join(pasta, 'robos-sessao.json'), JSON.stringify(s), { mode: 0o600 });
  console.log(`robôs prontos (${Object.values(s.robos).map((r) => r.nome).join(', ')}); personagem de ontem: ${carregados ? 'sim' : 'não'}; mundo: ${JSON.stringify(s.mundo)}`);
}
