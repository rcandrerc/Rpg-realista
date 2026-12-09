// "Editar árvores" (André 2026-12-09: "um poder de admin pra no próprio jogo... estilo a plantação, só que para criar e
// tirar zonas de árvores"; escolheu a opção B). Só a conta do André (j.testador e CONTA_TESTE.arvores): no jogo ele pinta
// quadrados de 4 m (a mesma grade das áreas de plantio) de pôr árvore (pouca, média ou muita) ou de tirar árvore. O
// servidor só GUARDA as marcas (tabela mundo, chave 'arvores_admin') e devolve a lista para o app desenhar a prévia;
// nenhuma árvore muda aqui. As árvores de verdade entram depois, num PR: ferramentas/arvores-admin/aplicar.mjs lê as
// marcas (GET /arvores-admin.json) e escreve ARVORES_ADMIN.por/tirar em dados.js, conferindo estrada, vila, campo de caça,
// arena de boss, água e ladeira. ARVORES_ADMIN.ate = hora da última marca aplicada: as marcas até ela somem ao ligar.
// Entra na Simulacao por Object.assign (como o plantio).
import { ARVORES_ADMIN, CONTA_TESTE } from './dados.js';

const CODIGOS = new Set([0, 1, 2, 3, 9]); // 0 apaga a marca; 1, 2, 3 pôr pouca, média, muita; 9 tirar
const LIM = 1e6; // quadrado (4 m) bem além da borda do mundo: número inválido não entra

export const ArvoresAdmin = {
  iniciarArvAdmin() {
    this.arvAdmin = new Map(); // 'i,k' -> [código, hora (ms)]
    this.arvAdminMudou = false;
  },
  podeArvAdmin(j) { return !!(j && !j.bot && j.testador && CONTA_TESTE.arvores); },
  // m = { acao: 'ver' } ou { acao: 'marcar', q: [[i, k, código], ...] } (no máximo ARVORES_ADMIN.area por vez)
  arvoreAdmin(id, m) {
    const j = this.jogadores.get(id); if (!this.podeArvAdmin(j) || !m) return;
    if (m.acao === 'marcar') {
      const q = Array.isArray(m.q) ? m.q.slice(0, ARVORES_ADMIN.area) : [], agora = Date.now();
      let n = 0;
      for (const v of q) {
        if (!Array.isArray(v)) continue;
        const [i, k, o] = v.map(Number);
        if (!Number.isInteger(i) || !Number.isInteger(k) || !CODIGOS.has(o) || Math.abs(i) > LIM || Math.abs(k) > LIM) continue;
        const ch = i + ',' + k;
        if (o === 0) { if (this.arvAdmin.delete(ch)) n++; continue; }
        if (!this.arvAdmin.has(ch) && this.arvAdmin.size >= ARVORES_ADMIN.max) {
          this.evento({ t: 'aviso', para: id, texto: `Limite de ${ARVORES_ADMIN.max} quadrados marcados: espere a próxima atualização aplicar estes` });
          break;
        }
        this.arvAdmin.set(ch, [o, agora]); n++;
      }
      if (n) this.arvAdminMudou = true;
    } else if (m.acao !== 'ver') return;
    this.evento({ t: 'arvAdmin', para: id, q: this.arvAdminTexto() });
  },
  // "i,k,código;..." (o app desenha os quadrados e a prévia)
  arvAdminTexto() { return [...this.arvAdmin].map(([ch, [o]]) => ch + ',' + o).join(';'); },
  // banco: [[i, k, código, hora], ...]; null = nada mudou
  arvAdminParaSalvar() {
    if (!this.arvAdminMudou) return null;
    this.arvAdminMudou = false;
    return [...this.arvAdmin].map(([ch, [o, t]]) => [...ch.split(',').map(Number), o, t]);
  },
  carregarArvAdmin(lista) {
    if (!Array.isArray(lista)) return;
    for (const v of lista) {
      if (!Array.isArray(v)) continue;
      const [i, k, o, t] = v.map(Number);
      if (!Number.isInteger(i) || !Number.isInteger(k) || !CODIGOS.has(o) || !o) continue;
      if (t <= ARVORES_ADMIN.ate) { this.arvAdminMudou = true; continue; } // já virou árvore de verdade (PR aplicado)
      this.arvAdmin.set(i + ',' + k, [o, t]);
    }
  },
};
