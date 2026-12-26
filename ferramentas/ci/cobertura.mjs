// Quais funções de shared/ e server/ cada teste roda (André 26/12: "por que testa tudo e não só o que foi mudado?").
// Uso, junto com o teste: COBERTURA=<pasta> node --import ./ferramentas/ci/cobertura.mjs ferramentas/testes/x.mjs
// Grava <pasta>/x.json: { "shared/amiga.js": ["passoAmiga", ...] }. Quem lê é relacionados.mjs. Não muda o teste.
import { Session } from 'node:inspector';
import { writeFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const teste = process.argv[1], pasta = process.env.COBERTURA;
if (pasta && teste && /ferramentas[\\/]testes[\\/]/.test(teste)) {
  const s = new Session();
  s.connect();
  s.post('Profiler.enable');
  s.post('Profiler.startPreciseCoverage', { callCount: false, detailed: false });
  process.on('exit', (codigo) => {
    if (codigo) return; // teste que falhou parou no meio: a lista sairia curta
    s.post('Profiler.takePreciseCoverage', (erro, r) => {
      if (erro) return;
      const saida = {};
      for (const f of r.result) {
        const m = f.url.match(/\/((?:shared|server)\/[^/]+\.js)$/);
        if (!m || f.url.includes('node_modules')) continue;
        saida[m[1]] = [...new Set(f.functions.filter((x) => x.ranges[0].count > 0).map((x) => x.functionName))];
      }
      mkdirSync(pasta, { recursive: true });
      writeFileSync(join(pasta, basename(teste, '.mjs') + '.json'), JSON.stringify(saida));
    });
  });
}
