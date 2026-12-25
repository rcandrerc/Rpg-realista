// A Missão do Clã (Escolta do Baú do Clã) saiu do jogo (André 2026-12-22: "apagar as duas completamente", remoção aprovada).
// Sobra só esta função, que ninguém chama: o teste ferramentas/testes/regra-unica-bots.mjs ainda lê este arquivo.
export const MissaoCla = {
  meioRecrutas(M) {
    let x = 0, z = 0, n = 0;
    for (const id of M.rec) { const a = this.jogadores.get(id); if (a && !a.morto) { x += a.x; z += a.z; n++; } }
    return n ? { x: x / n, z: z / n } : null;
  },
};
