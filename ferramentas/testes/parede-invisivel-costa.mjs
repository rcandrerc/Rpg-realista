// Parede invisível na costa (André 2026-12-07: "tem alguma coisa invisível que bloqueia o personagem de passar... uma área
// relativamente grande"; outro ponto perto da Dona Marta). Varre o mundo grande inteiro de 2 em 2 m: todo chão que aparece
// (acima de -0,3 m) tem que ser andável (terra, mapa de hoje ou mar nadável). Antes: a ponta oeste da Ilha (morro que
// sobe depois da costa, em célula marcada como mar) e a faixa de 2,2 m da costa íngreme seguravam o herói.
// Uso: node ferramentas/testes/parede-invisivel-costa.mjs
import { MAPA_CLAREIRA } from '../../shared/index.js';
import { dentroDoMapa } from '../../shared/mapa.js';
import { marNadavel, gradeDoMundo } from '../../shared/relevo.js';
import { alturaMundo } from '../../shared/mundo.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const M = MAPA_CLAREIRA, G = gradeDoMundo(), presos = [];
// mesma conta do app (andar.gd: dentro_do_mapa 2,2 m, terra_mundo, mar_nadavel) e do servidor (colidir, posicaoCliente)
const livre = (x, z) => dentroDoMapa(M, x, z, 2.2) || M.andavelMundo(x, z) || marNadavel(x, z);
for (let x = G.x0 + 30; x < G.x0 + (G.nx - 1) * G.passo - 30; x += 2) for (let z = G.z0 + 30; z < G.z0 + (G.nz - 1) * G.passo - 30; z += 2) {
  if (alturaMundo(G, x, z) < -0.3 || livre(x, z)) continue;
  presos.push(`${x},${z}`);
}
ok(presos.length === 0, `chão visível sem parede invisível (${presos.length} pontos presos${presos.length ? ': ' + presos.slice(0, 8).join(' ') : ''})`);
