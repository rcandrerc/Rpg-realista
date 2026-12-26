// Peças dos testes que ligam o servidor de verdade (26/12, as falhas por acaso do GitHub). Não é teste: só exporta.
import fs from 'node:fs';
import net from 'node:net';

// Porta livre dada pelo sistema. Antes cada teste sorteava a sua: dois ao mesmo tempo podiam cair na mesma, e o fetch do Node
// recusa algumas (6665-6669, 6000, 5060...), então o servidor ligava e o teste nunca o achava ("Invalid URL ws://:6669").
export const portaLivre = () => new Promise((fim, erro) => {
  const s = net.createServer(); s.on('error', erro);
  s.listen(0, () => { const { port } = s.address(); s.close(() => fim(port)); });
});

// Apaga a pasta temporária esperando o servidor largar os arquivos: ele ainda grava ao sair (ENOTEMPTY).
export const apagarPasta = (pasta) => fs.rmSync(pasta, { recursive: true, force: true, maxRetries: 30, retryDelay: 100 });

// Espera a condição valer, até ms; devolve se valeu. Para o que TEM de acontecer: máquina cheia só demora mais, não falha.
// Para o que NÃO pode acontecer continua a espera fixa.
export async function ate(fn, ms = 15000) {
  for (const t = Date.now(); Date.now() - t < ms;) { if (fn()) return true; await new Promise((r) => setTimeout(r, 50)); }
  return !!fn();
}
