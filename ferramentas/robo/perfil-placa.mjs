// Gráficos (André 2026-12-08, "passar para gráficos"): resumo do "GPU PROFILE" do motor no logcat de um celular de
// verdade. Só o robô do Firebase Test Lab abre o jogo com --profile-gpu (plugin fundo, TesteLoop.java); com ele o
// Godot escreve no log, a cada segundo, quanto cada etapa do desenho levou na placa de vídeo (média dos quadros
// daquele segundo): sombras, opacos, transparentes, céu... Aqui sai a média por trecho do passeio do robô (vila,
// estrada, caça), para saber onde a placa gasta em cada celular antes de mexer no visual.
// Uso: node ferramentas/robo/perfil-placa.mjs logcat.txt [md]
import fs from 'node:fs';

export function resumir(texto) {
  const trechos = new Map(); // nome -> { n, soma, total, etapas: Map(nome -> ms) }
  let trecho = 'entrada'; // antes do primeiro "CELULAR t=... trecho=": abrindo, entrando e aquecendo
  let bloco = null;
  const fechar = () => {
    if (!bloco || !bloco.etapas.size) { bloco = null; return; }
    let T = trechos.get(bloco.trecho);
    if (!T) trechos.set(bloco.trecho, (T = { n: 0, soma: 0, total: 0, etapas: new Map() }));
    T.n++;
    T.total += bloco.total;
    for (const [k, v] of bloco.etapas) { T.etapas.set(k, (T.etapas.get(k) || 0) + v); T.soma += v; }
    bloco = null;
  };
  for (const linha of texto.split('\n')) {
    // logcat "threadtime": "12-07 03:56:42.524 11032 11142 I godot   : texto"
    const g = /\sI godot\s*:\s?(.*)$/.exec(linha.replace(/\r$/, ''));
    if (!g) continue;
    const msg = g[1];
    let r;
    if ((r = /^GPU PROFILE \(total ([-+\d.e]+)ms\)/.exec(msg))) {
      fechar();
      bloco = { trecho, total: Number(r[1]) || 0, etapas: new Map() };
    } else if (bloco && (r = /^\s*-(.+): ([-+\d.e]+)ms\s*$/.exec(msg))) {
      const v = Number(r[2]);
      if (Number.isFinite(v)) bloco.etapas.set(r[1].trim(), (bloco.etapas.get(r[1].trim()) || 0) + v);
    } else if ((r = /^CELULAR t=\d+ s trecho=(.+?) fps=/.exec(msg))) {
      fechar();
      trecho = r[1];
    } else if (/^CELULAR fim /.test(msg)) {
      fechar();
      trecho = 'saindo';
    }
  }
  fechar();
  return trechos;
}

export function texto(trechos, md = false) {
  const out = [];
  for (const [nome, T] of trechos) {
    if (!T.n) continue;
    const etapas = [...T.etapas].map(([k, v]) => [k, v / T.n]).sort((a, b) => b[1] - a[1]);
    const soma = T.soma / T.n;
    out.push(`${md ? '**' : ''}${nome}${md ? '**' : ''}: ${T.n} s, placa ${soma.toFixed(1)} ms por quadro nas etapas (último quadro de cada segundo, do começo ao fim: ${(T.total / T.n).toFixed(1)} ms)`);
    for (const [k, v] of etapas.slice(0, 10)) {
      if (v < 0.05) continue;
      out.push(`    ${k}: ${v.toFixed(2)} ms (${soma > 0 ? Math.round((100 * v) / soma) : 0}%)`);
    }
  }
  return out.length ? out.join('\n') : 'sem GPU PROFILE no log (APK sem a porta nova ou o jogo não abriu)';
}

if (process.argv[1] && process.argv[1].endsWith('perfil-placa.mjs')) {
  const arq = process.argv[2];
  if (!arq) { console.log('uso: node ferramentas/robo/perfil-placa.mjs logcat.txt [md]'); process.exit(1); }
  console.log(texto(resumir(fs.readFileSync(arq, 'latin1')), process.argv[3] === 'md'));
}
