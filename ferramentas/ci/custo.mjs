// Custo de um pedaço de código medido em TRABALHO, não em tempo de relógio (24/12, André: "eu não aguento mais" os testes
// que falham sem erro no PR). No GitHub os testes rodam 4 de cada vez na mesma máquina; um teste que mede "quantos ms leva"
// media a fila da máquina (0,14 ms aqui virava 0,42 ms lá, com o mesmo código) e falhava sem nada ter mudado.
//
// Como: alterna lotes do código medido com lotes de uma conta de referência fixa (objetos, Map, ordenar, hypot: o tipo de
// coisa que o jogo faz), mede os dois juntos e usa a RAZÃO código/referência. Se a máquina está ocupada, os dois ficam
// lentos do mesmo jeito e a razão não muda. O resultado sai em "ms de uma máquina livre": razão x o tempo da referência
// numa máquina livre (REF_MS, medido no container do Claude, onde os limites dos testes foram calibrados).
// Vale a mediana das razões (um lote que pegou a máquina parada ou travada não decide sozinho).
//
// Uso: import { custoMs } from '../ci/custo.mjs';
//      const ms = custoMs(() => { ...uma vez o código... }, { n: 200, lotes: 9 });  // ms por chamada, em máquina livre
// Variável CUSTO_RELOGIO=1: devolve o tempo de relógio puro (o de antes), para comparar.

const REF_MS = 1.05; // um lote da referência numa máquina livre (container do Claude, 24/12), em ms
const REF_N = 2000;

let lixo = 0; // segura o resultado para o JIT não jogar a conta fora
function referencia() {
  const m = new Map();
  const v = [];
  let x = 1;
  for (let i = 0; i < REF_N; i++) {
    x = (x * 16807) % 2147483647;
    const o = { id: 'r' + (x % 997), x: (x % 1000) / 10, z: ((x >> 3) % 1000) / 10 };
    v.push(o);
    m.set(o.id, o);
  }
  v.sort((a, b) => a.x - b.x || a.z - b.z);
  let d = 0;
  for (let i = 1; i < v.length; i++) d += Math.hypot(v[i].x - v[i - 1].x, v[i].z - v[i - 1].z);
  for (const o of m.values()) d += o.z;
  lixo = (lixo + d) % 1e9;
}

const agora = () => performance.now();

/** ms por chamada de fn, convertido para "máquina livre" pela razão com a referência medida junto.
 *  teto (26/12): passou dele, mede de novo, até 5 vezes, e vale a menor. Com 14 testes na mesma máquina, 1 em cada 60 vezes o
 *  código medido perdia a memória rápida para os vizinhos e a razão ia a 3x (0,14 virava 0,51). Vizinho só deixa mais lento,
 *  nunca mais rápido: código que ficou caro de verdade passa do teto nas 5 e falha igual. */
export function custoMs(fn, { teto = Infinity, ...o } = {}) {
  let ms = medir(fn, o);
  for (let i = 0; i < 4 && ms >= teto; i++) ms = Math.min(ms, medir(fn, o));
  return ms;
}

function medir(fn, { n = 100, lotes = 9, aquece = true } = {}) {
  if (aquece) { for (let i = 0; i < Math.max(10, n >> 1); i++) fn(); for (let i = 0; i < 20; i++) referencia(); }
  const razoes = [];
  const puros = [];
  // a referência de cada lote = tantas repetições quanto cabem ~no mesmo tempo do código : os dois pegam a mesma fila da máquina
  for (let l = 0; l < lotes; l++) {
    const r0 = agora();
    for (let i = 0; i < 3; i++) referencia();
    const r1 = agora();
    for (let i = 0; i < n; i++) fn();
    const r2 = agora();
    for (let i = 0; i < 3; i++) referencia();
    const r3 = agora();
    const ref = ((r1 - r0) + (r3 - r2)) / 6; // ms por lote de referência, antes e depois do código
    const cod = (r2 - r1) / n;
    puros.push(cod);
    if (ref > 0) razoes.push(cod / ref);
  }
  const mediana = (a) => { const b = [...a].sort((p, q) => p - q); return b[b.length >> 1]; };
  if (process.env.CUSTO_RELOGIO === '1' || !razoes.length) return Math.min(...puros);
  return mediana(razoes) * REF_MS;
}

/** Só a referência (para calibrar REF_MS numa máquina livre): node ferramentas/ci/custo.mjs */
if (process.argv[1]?.endsWith("custo.mjs")) {
  for (let i = 0; i < 200; i++) referencia();
  const v = [];
  for (let k = 0; k < 15; k++) { const t0 = agora(); for (let i = 0; i < 20; i++) referencia(); v.push((agora() - t0) / 20); }
  v.sort((a, b) => a - b);
  console.log(`referência: ${v[v.length >> 1].toFixed(3)} ms por lote (REF_MS = ${REF_MS})`);
}
