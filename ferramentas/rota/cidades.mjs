// Cidades de clã montadas ao acaso pelo servidor, para testar o Autopath do app (ferramentas/rota/cidade.gd). Nenhuma é a
// cidade de alguém: os prédios caem em lugares sorteados (as pares são arrumadas pelo arrumarCidade). O arquivo é a lista
// do aviso "bases" (shared/base.js dadosBase). Uso: node ferramentas/rota/cidades.mjs saida.json [quantas] [semente]
import fs from 'node:fs';
import '../testes/_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio, raioCidade } from '../../shared/cidade.js';

const [saida, quantas = 6, semente = 7] = process.argv.slice(2);
const LUGARES = [[300, 300], [-200, 300], [500, 250], [0, 500], [250, 450], [100, 200], [-300, 100], [400, 600]];
const PREDIOS = ['comercio', 'forja', 'lenhador', 'pedreira', 'pescador', 'celeiro', 'fazenda', 'poco', 'praca', 'taverna', 'ferraria', 'venda', 'estabulo', 'capela', 'totem',
  'casa', 'casa', 'casa', 'casa_pedra', 'casa_pedra', 'casa', 'casa', 'casa', 'casa_grande', 'casa_grande_pedra', 'lenhador'];
const lista = [];
for (let n = 0; n < +quantas; n++) {
  const s = new Simulacao(MAPA_CLAREIRA), [x, z] = LUGARES[n % LUGARES.length];
  const L = acharLugarBase(x, z, 'chama', Object.values(s.basesCla));
  const j = s.adicionarJogador('T', 'Teste', undefined, { conta: 7 });
  j.criando = false; j.ciente = true; j.prog.ouro = 90000; j.prog.nivel = 60;
  s.cla('T', { acao: 'fundar', nome: 'Sorteadas' }); j.x = L.x; j.z = L.z; s.cla('T', { acao: 'base' });
  const B = s.baseDe(j), C = s.cidadeDe(B);
  B.nv = 5; delete C.gov; s.refazerBases(); s.garantirArmazem(B);
  const r = raioCidade(B);
  let q = +semente + n * 31;
  const sorte = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  for (const t of PREDIOS) for (let k = 0; k < 4000; k++) {
    const lx = Math.round((sorte() * 2 - 1) * r), lz = Math.round((sorte() * 2 - 1) * r);
    if (!motivoPredio(B, t, lx, lz, k & 3)) { s.porPredio(B, { t, x: B.x + lx, z: B.z + lz, r: k & 3 }, () => {}); break; }
  }
  for (const p of C.pr) { delete p.obra; delete p.f; }
  if (n % 2 === 0) s.arrumarCidade(B);
  s.refazerBases();
  lista.push({ ...JSON.parse(JSON.stringify(s.dadosBase(B))), k: 'teste' + n });
}
fs.writeFileSync(saida, JSON.stringify(lista));
console.log(`${lista.length} cidades, ${lista.map((B) => B.cid.pr.length).join('/')} prédios`);
process.exit(0);
