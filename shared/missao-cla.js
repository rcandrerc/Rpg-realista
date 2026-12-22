// A Missão do Clã (Escolta do Baú do Clã) saiu do jogo (André 2026-12-22: "apagar as duas completamente", remoção aprovada).
// Sobra só esta função, porque ela está na trava do cérebro dos bots (ferramentas/trava, trava/cerebro.json) e o teste
// travado ferramentas/testes/regra-unica-bots.mjs lê este arquivo: tirar precisa da frase-código do André. Ninguém a chama.
export const MissaoCla = {
  meioRecrutas(M) {
    let x = 0, z = 0, n = 0;
    for (const id of M.rec) { const a = this.jogadores.get(id); if (a && !a.morto) { x += a.x; z += a.z; n++; } }
    return n ? { x: x / n, z: z / n } : null;
  },
};
