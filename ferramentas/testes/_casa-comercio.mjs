// Para os testes: uma cidade de clã com a Casa do Comércio pronta (André 2026-12-21: as cidades fixas saíram do mapa e o
// leiloeiro, o instrutor, a alquimista e o quadro da Guilda moram na Casa do Comércio das cidades). Devolve onde ficar para
// falar com cada um: em('leilao' | 'resetar' | 'alquimia' | 'mural') = { x, z } um pouco na frente dele, e id(f) = o id do
// ponto de conversa que o app manda (ofi_<cidade>#o<n>:<funcao>).
import { CIDADE } from '../../shared/dados.js';
import { naPeca } from '../../shared/vilas.js';

export function casaDoComercio(s, x = 760, z = 100) {
  const k = 'teste_comercio';
  s.basesCla ||= {};
  s.basesCla[k] = { k, x, z, raca: 'chama', n: 'Comércio', dono: -99, nomeDono: 'Teste', nv: 2, taxa: Date.now(), c: Date.now(), donos: {} };
  const B = s.basesCla[k], C = s.cidadeDe(B);
  delete C.gov;
  C.pr = [{ t: 'armazem', lx: 0, lz: -14, r: 0 }, { t: 'comercio', lx: 0, lz: 10, r: 0 }];
  const P = C.pr[1], R = { x: B.x + P.lx, z: B.z + P.lz, ry: 0 };
  const em = (f, dz = 1.2) => { const q = CIDADE.predios.comercio.npcs.find((o) => o[0] === f), [px, pz] = naPeca(R, q[1], q[2] + dz); return { x: px, z: pz }; };
  return { B, C, em, id: (f = 'leilao') => `ofi_teste#o0:${f}` };
}
