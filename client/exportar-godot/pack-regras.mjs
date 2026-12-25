// PACK_REGRAS para o app, com o que ele precisa para mostrar o MESMO preço que o servidor paga (André 2026-12-25: o mapa
// usava faixas do mapa velho): zonas.terra = a máscara das terras (Ilha do Meio "I"; Aurora e Ilha Leste "A"), uma linha de
// texto por linha do desenho ("primeiro i,último i,letra;..."); roubado = o bônus do pack roubado da outra raça.
import { PACK_REGRAS, GUERRA } from '../../shared/dados.js';
import { TERRA_DO_QUADRADO, NOMES_TERRA } from '../../shared/terra-nova.js';
import { MAPA_NOVO } from '../../shared/mapa-novo.js';

const LETRA = { ilha: 'I', aurora: 'A', leste: 'A' }; // shared/transporte.js zonaPack
export function packRegrasApp() {
  const { x0, z0, passo, nx, nz } = MAPA_NOVO;
  const linhas = [];
  for (let j = 0; j < nz; j++) {
    const l = [];
    for (let i = 0; i < nx; i++) {
      const c = LETRA[NOMES_TERRA[TERRA_DO_QUADRADO[j * nx + i]]];
      if (!c) continue;
      const u = l[l.length - 1];
      if (u && u[1] === i - 1 && u[2] === c) u[1] = i;
      else l.push([i, i, c]);
    }
    linhas.push(l.map(([a, b, c]) => `${a},${b},${c}`).join(';'));
  }
  return { ...PACK_REGRAS, zonas: { ...PACK_REGRAS.zonas, terra: { x0, z0, passo, linhas } }, roubado: GUERRA.roubado };
}
