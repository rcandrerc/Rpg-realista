// A terra de uma cidade nunca entra nas fazendas de plantio (André 2026-12-24: "a borda de qualquer cidade não pode ficar
// dentro da área de plantação... deixa 2 metros"). A terra (quadrado de AREAS_BASE, no tamanho da Capital) fica
// FAZENDA_FOLGA m fora do círculo de cada fazenda. Vale para fundar e mudar (motivoBase: jogador e líder bot) e a cidade
// que já estava em cima muda sozinha uma vez (tirarDaFazenda; "se tiver, tanto da Clareira quanto do Juncal, tem que remover").
// Uso: node ferramentas/testes/cidade-fazenda.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { motivoBase, fazendaPerto, FAZENDA_FOLGA } from '../../shared/base.js';
import { CIDADE, CLA, FAZENDAS_PLANTIO, naBaseCla, AREAS_BASE } from '../../shared/dados.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const R = Math.max(CLA.base.pegada, CIDADE.raio[CIDADE.seguraAteEra]) + 2; // as fazendas ficam na zona segura: lá a cidade guarda só a terra da Aldeia (base.js raioReserva)
ok(FAZENDA_FOLGA === 2, 'vão de 2 m entre a terra da cidade e a fazenda');
for (const f of FAZENDAS_PLANTIO) {
  ok(/Fazenda/.test(fazendaPerto(f.x, f.z)), `${f.nome}: cidade no meio da fazenda não pode`);
  const lim = f.r + FAZENDA_FOLGA + R; // ao longo de um eixo, o quadrado encosta no círculo a essa distância do centro
  ok(/Fazenda/.test(fazendaPerto(f.x + lim - 1, f.z)), `${f.nome}: a ${lim - 1} m do meio ainda entra`);
  ok(!fazendaPerto(f.x + lim + 1, f.z), `${f.nome}: a ${lim + 1} m a fazenda não atrapalha`);
  ok(/Fazenda/.test(motivoBase(f.x, f.z, null, [])), `${f.nome}: fundar/mudar (motivoBase) recusa`);
}
// a cidade que já estava em cima muda inteira, uma vez, e a fazenda fica livre para plantar (jogador e bot do mesmo jeito)
const s = new Simulacao(MAPA_CLAREIRA);
const F = FAZENDAS_PLANTIO[0];
s.basesCla = {
  nfaz: { k: 'nfaz', x: F.x + 30, z: F.z, raca: 'chama', n: 'Bot', dono: '', nv: 2, taxa: Date.now(), c: Date.now(), donos: {} },
  jfaz: { k: 'jfaz', x: F.x - 30, z: F.z + 20, raca: 'chama', n: 'Jogador', dono: 'conta1', nv: 2, taxa: Date.now(), c: Date.now(), donos: {} },
};
for (const B of Object.values(s.basesCla)) {
  ok(!!fazendaPerto(B.x, B.z), `${B.n}: antes está em cima da ${F.nome}`);
  const mudou = s.tirarDaFazenda(B);
  ok(mudou && !fazendaPerto(B.x, B.z), `${B.n}: saiu de cima da fazenda (agora ${B.x},${B.z})`);
  ok(!s.tirarDaFazenda(B), `${B.n}: uma vez por cidade a cada início`);
}
s.refazerBases?.();
ok(AREAS_BASE.length > 0 && !naBaseCla(F.x, F.z) && !naBaseCla(F.x + F.r - 1, F.z), 'o chão da fazenda não é mais terra de cidade');
