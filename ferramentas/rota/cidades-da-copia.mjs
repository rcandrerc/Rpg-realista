// O desenho exato das cidades de clã do mundo de hoje, para testar o "Ir" do app (ferramentas/rota/cidade.gd) nelas (André
// 2026-12-25: "o que der para fazer simulado e testar, com certeza faz"). Lê a cópia do mundo que o robo-cenarios.yml já
// abriu (só leitura, na máquina do GitHub) e escreve a mesma lista do cidades.mjs: o aviso "bases" que todo app recebe
// (shared/base.js dadosBase), mais as paredes e os móveis que o dono pôs (piso, circ: a conta do servidor). Sai o nome do
// clã e nenhum nome ou conta de jogador. O arquivo só sai da máquina cifrado (robo-cenarios.yml, entrada "chave").
// Uso: node ferramentas/rota/cidades-da-copia.mjs <pasta com contas.db> saida.json
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { pecasCasaSolidas } from '../../shared/simulacao.js';

export function cidadesDaCopia(pasta) {
  const db = new DatabaseSync(path.join(pasta, 'contas.db'), { readOnly: true });
  const lotes = db.prepare('SELECT id, dono, dados FROM lotes').all().map((l) => ({ id: l.id, dono: l.dono, nome: '', dados: JSON.parse(l.dados || '{}') }));
  const bases = JSON.parse(db.prepare("SELECT valor FROM mundo WHERE chave = 'bases_cla'").get()?.valor || '{}');
  db.close();
  const s = new Simulacao(MAPA_CLAREIRA);
  s.carregarLotes(lotes); s.carregarBases(bases);
  const chao = s.chaoSemCasas(), lista = [];
  for (const B of Object.values(s.basesCla)) {
    const meus = [...s.lotes.values()].filter((L) => L.def.baseK === B.k), pecas = new Set(meus.flatMap((L) => L.pecas.map((p) => p.id + '|' + p.x + '|' + p.z)));
    const perto = (o) => Math.hypot(o.x - B.x, o.z - B.z) < 80;
    const D = JSON.parse(JSON.stringify(s.dadosBase(B)));
    lista.push({ ...D, k: 'cidade' + lista.length, bot: B.k[0] === 'n', lider: '', lotes: D.lotes.map((l) => [...l.slice(0, 5), '']),
      piso: meus.flatMap((L) => pecasCasaSolidas(L, chao)).map(({ rampa: _r, ...o }) => o), // a rampa do telhado o app refaz
      circ: s.obstaculos.filter((o) => o.peca && perto(o)).map((o) => ({ x: o.x, z: o.z, r: o.r, ...(o.alto != null ? { alto: o.alto } : {}) })), pecasDoDono: pecas.size });
  }
  return lista;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const lista = cidadesDaCopia(process.argv[2]);
  fs.writeFileSync(process.argv[3], JSON.stringify(lista), { mode: 0o600 });
  console.log(`${lista.length} cidades`);
  process.exit(0);
}
