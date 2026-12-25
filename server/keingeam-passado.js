// As lembranças de verdade do Keingeam (André 24/12: "quero montar o passado dele... pra eu conversar com ele e zoar").
// São pessoais e o repositório é público: ficam TRANCADAS em server/segredos-selados.json (KEINGEAM_PASSADO), que só a
// máquina do servidor abre. Nunca pôr o texto em código, PR, teste ou log. Para trocar: ferramentas/keingeam/selar-passado.mjs.
// resumo = o que aconteceu, para a IA contar do jeito dela quando o André liga (só no privado com ele; ele autorizou em 24/12).
// Ele só fala delas com o irmão e no privado (doPassado em shared/keingeam.js); as de `todos` são gostos, valem para qualquer um.
import { selado } from './keingeam-ia.js';

export function lerPassado(texto) {
  let v; try { v = JSON.parse(texto || '[]'); } catch { return []; }
  const frases = (l) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string' && x) : []);
  return (Array.isArray(v) ? v : []).map((h) => ({ id: String(h?.id || ''), re: String(h?.re || ''), falas: frases(h?.falas), seguir: frases(h?.seguir), puxa: frases(h?.puxa), resumo: typeof h?.resumo === 'string' ? h.resumo : '', todos: h?.todos === true }))
    .filter((h) => { if (!h.id || !h.re || !h.falas.length) return false; try { new RegExp(h.re); return true; } catch { return false; } });
}
export function passadoKeingeam() { return lerPassado(selado('KEINGEAM_PASSADO')); }
