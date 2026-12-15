// Laço da tela remota do VRoid (André 2026-12-15). O Claude empurra pedido.json no ramo claude/vroid-cmd (só quem tem
// escrita no repositório consegue); aqui a máquina busca o ramo, executa passo.py e devolve a pasta como artefato
// "r<id>". Sem chave, sem túnel: tudo fica no GitHub.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { DefaultArtifactClient } = require('@actions/artifact');
const REPO = 'https://github.com/' + process.env.GITHUB_REPOSITORY + '.git';
const cliente = new DefaultArtifactClient();
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  // O VRoid nasce aqui: o que um passo anterior abre morre quando o passo acaba.
  require('child_process').spawn(process.env.VROID_EXE, [], { detached: true, stdio: 'ignore' }).unref();
  let ultimo = -1;
  const fimEm = Date.now() + 330 * 60 * 1000;
  while (Date.now() < fimEm) {
    let txt = null;
    try {
      execFileSync('git', ['fetch', '-q', '--depth', '1', REPO, 'claude/vroid-cmd'], { stdio: 'ignore' });
      txt = execFileSync('git', ['show', 'FETCH_HEAD:pedido.json']).toString();
    } catch (e) { /* ramo ainda não existe */ }
    if (txt) {
      const p = JSON.parse(txt);
      if (p.id > ultimo) {
        ultimo = p.id;
        if (p.fim) break;
        const dir = path.join(process.env.RUNNER_TEMP, 'r' + p.id);
        fs.writeFileSync(dir + '.json', txt);
        try {
          execFileSync('python', [path.join(process.env.GITHUB_WORKSPACE, 'ferramentas', 'vroid-remoto', 'passo.py'), dir + '.json', dir], { stdio: 'inherit', timeout: 600000 });
        } catch (e) { console.log('passo falhou', e.message); }
        const arqs = fs.existsSync(dir) ? fs.readdirSync(dir).map((n) => path.join(dir, n)) : [];
        if (arqs.length) await cliente.uploadArtifact('r' + p.id, arqs, dir, { retentionDays: 1 });
        console.log('pedido', p.id, 'pronto');
      }
    }
    await dormir(3000);
  }
})().catch((e) => { console.log(e); process.exit(1); });
