// O relatório dos robôs de cenário: cada cenário é uma lista de passos; cada passo deu certo ou travou, com onde, por
// quê e DE QUEM é a culpa: 'robô' (o próprio robô de teste não soube fazer: arrumar o robô), 'bot' (um bot do jogo não
// fez a parte dele: bug do cérebro dos bots), 'servidor' (o servidor escreveu erro) ou 'jogo' (o jogo recusou ou fez
// errado algo que um jogador faria igual). Vai para o resumo do GitHub e para o relatório das 9h.
export class Relatorio {
  constructor() { this.inicio = Date.now(); this.mundo = null; this.cenarios = []; this.erros = []; }
  cenario(nome) {
    const C = { nome, inicio: Date.now(), fim: null, passos: [] };
    this.cenarios.push(C);
    const log = (...a) => console.log(new Date().toISOString().slice(11, 19), `[${nome}]`, ...a);
    return {
      C, log,
      // ok: true/false; d = { motivo, culpa, onde, bots: [estado dos bots envolvidos], avisos }
      passo(texto, ok, d = {}) {
        const p = { texto, ok: !!ok, t: Math.round((Date.now() - C.inicio) / 1000), ...d };
        C.passos.push(p); log(ok ? 'ok' : 'FALHOU', texto, ok ? '' : `(${d.culpa || '?'}) ${d.motivo || ''}`);
        return ok;
      },
      fim() { C.fim = Date.now(); },
    };
  }
  json() { return { inicio: new Date(this.inicio).toISOString(), min: Math.round((Date.now() - this.inicio) / 60e3), mundo: this.mundo, cenarios: this.cenarios, erros: this.erros }; }
  markdown() {
    const L = ['## Robôs de cenário (cópia do mundo de hoje)', ''];
    if (this.mundo) L.push(`Mundo: cópia de ${this.mundo.quando || '?'} · ${this.mundo.contas ?? '?'} contas, ${this.mundo.clasBot ?? '?'} clãs bot, ${this.mundo.lotes ?? '?'} terrenos${this.mundo.diferencas?.length ? ` · diferenças do mundo real: ${this.mundo.diferencas.join('; ')}` : ''}`, '');
    for (const C of this.cenarios) {
      const f = C.passos.filter((p) => !p.ok);
      L.push(`### ${f.length ? '❌' : '✅'} ${C.nome} (${Math.round(((C.fim || Date.now()) - C.inicio) / 60e3)} min, ${C.passos.length - f.length}/${C.passos.length} passos)`);
      for (const p of C.passos) {
        if (p.ok && !p.nota) continue;
        L.push(`- ${p.ok ? 'ok' : `**travou** [culpa: ${p.culpa || '?'}]`} ${p.texto}${p.motivo ? ` — ${p.motivo}` : ''}${p.onde ? ` · em (${p.onde.x}, ${p.onde.z})` : ''}${p.nota ? ` · ${p.nota}` : ''}`);
        for (const b of p.bots || []) L.push(`  - ${b.nome}${b.nv ? ` Nv ${b.nv}` : ''}: ${b.morto ? 'morto, ' : ''}em (${b.x}, ${b.z}), ${b.dist != null ? `a ${b.dist} m, ` : ''}fase ${b.ia?.fase || '?'}${b.ia?.av?.fase ? `/${b.ia.av.fase}` : ''}${b.fn ? `, ordem ${b.fn.k}${b.fn.r ? ' ' + b.fn.r : ''}` : ''}${b.oc ? `, coletou ${b.oc.n}` : ''}`);
        if (p.avisos?.length) L.push(`  - avisos: ${p.avisos.slice(-4).map((a) => `"${a}"`).join(', ')}`);
      }
      L.push('');
    }
    if (this.erros.length) { L.push(`### Erros do servidor (${this.erros.length})`); for (const e of this.erros.slice(-15)) L.push(`- ${new Date(e.t).toISOString().slice(11, 19)} ${e.txt.split('\n')[0].slice(0, e.txt.startsWith('[diag]') ? 500 : 200)}`); }
    return L.join('\n') + '\n';
  }
}

// o estado dos bots que importam para um passo (o olho do servidor de teste), já com a distância até o robô
export async function botsDe(robo, filtro) {
  const s = await robo.olhar(); if (!s) return [];
  return s.jogadores.filter((j) => j.bot && filtro(j)).map((b) => ({ ...b, dist: Math.round(Math.hypot(b.x - robo.eu.x, b.z - robo.eu.z)) }));
}
// erros do servidor desde t (o olho guarda os últimos 300)
export async function errosDesde(robo, t) { return (await robo.olhar('/erros', `?desde=${t}`)) || []; }
