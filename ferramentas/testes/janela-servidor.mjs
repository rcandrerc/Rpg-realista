// Atualização do servidor sempre na hora (André 2026-11-22 e 2026-12-26), a qualquer horário e sem marca de urgente; os
// reinícios fixos das 05h e 14h são só limpeza. Liga o atualizador de verdade (server/atualizar.js) numa pasta de teste.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { proximoReinicio, ligarAtualizacaoTrancada } from '../../server/atualizar.js';
import { REINICIO } from '../../shared/dados.js';

let falhas = 0;
const ok = (cond, nome) => { console.log(`${cond ? 'ok' : 'FALHOU'} ${nome}`); if (!cond) falhas++; };
const t = (s) => Date.parse(s);
const iso = (ms) => new Date(ms).toISOString();
ok(JSON.stringify(REINICIO.horarios) === '[5,14]', 'reinício fixo às 05h e 14h (shared/dados.js)');
ok(iso(proximoReinicio(t('2026-11-25T09:10:00-03:00'), REINICIO.horarios)) === iso(t('2026-11-25T14:00:00-03:00')), 'às 09h10 o próximo é 14h');
ok(iso(proximoReinicio(t('2026-11-25T20:00:00-03:00'), REINICIO.horarios)) === iso(t('2026-11-26T05:00:00-03:00')), 'às 20h o próximo é 05h do dia seguinte');
ok(iso(proximoReinicio(t('2026-11-25T05:00:20-03:00'), REINICIO.horarios)) === iso(t('2026-11-25T14:00:00-03:00')), 'acabou de reiniciar às 05h: o próximo é 14h');
ok(iso(proximoReinicio(t('2026-11-26T01:30:00-03:00'), REINICIO.horarios)) === iso(t('2026-11-26T05:00:00-03:00')), 'à 01h30 (UTC já é outro dia) o próximo é 05h');

// o caminho inteiro: pacote trancado publicado numa origem falsa, em horários que antes esperavam
const DEPS = '{"name":"teste"}';
function trancar(publica, versao) {
  const aes = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', aes, iv);
  c.setAAD(Buffer.from(versao));
  const dados = Buffer.concat([c.update(JSON.stringify({ arquivos: { 'servidor.mjs': `// ${versao}`, 'package.json': DEPS } })), c.final()]);
  const chave = crypto.publicEncrypt({ key: publica, oaepHash: 'sha256', padding: crypto.constants.RSA_PKCS1_OAEP_PADDING }, aes);
  return { versao, chave: chave.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), dados: dados.toString('base64') };
}
process.env.NODE_ENV = 'production';
process.env.ESPERA_ATUALIZAR_MS = '99999999'; // aqui quem chama a conferida é o teste
const guarda = { fetch: globalThis.fetch, exit: process.exit, now: Date.now };
async function instala(hora, pedido) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'atualizar-'));
  fs.writeFileSync(path.join(pasta, 'versao.txt'), 'velha\n');
  fs.writeFileSync(path.join(pasta, 'package.json'), DEPS); // igual: sem npm install
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  fs.writeFileSync(path.join(pasta, 'chave-privada.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }));
  const pacote = trancar(publicKey, 'nova');
  let avisou = 0, saiu = 0;
  globalThis.fetch = async (url) => ({ ok: true, headers: new Headers(), text: async () => 'nova', json: async () => pacote });
  process.exit = () => { saiu++; };
  Date.now = () => t(hora);
  try {
    const at = ligarAtualizacaoTrancada({ get() {} }, pasta, async () => { avisou++; });
    await at.conferir(pedido);
  } finally { Object.assign(process, { exit: guarda.exit }); globalThis.fetch = guarda.fetch; Date.now = guarda.now; }
  const certo = avisou === 1 && saiu === 1 && fs.readFileSync(path.join(pasta, 'versao.txt'), 'utf8').trim() === 'nova'
    && fs.readFileSync(path.join(pasta, 'servidor.mjs'), 'utf8') === '// nova';
  fs.rmSync(pasta, { recursive: true, force: true });
  return certo;
}
for (const h of ['2026-12-26T01:47:00-03:00', '2026-12-26T09:10:00-03:00', '2026-12-26T14:20:00-03:00', '2026-12-26T21:00:00-03:00']) {
  ok(await instala(h), `pacote comum às ${h.slice(11, 16)}: instala na hora, com aviso`);
}
ok(await instala('2026-12-26T04:59:00-03:00', { doReinicio: true }), 'reinício fixo com pacote recém-publicado: instala junto');
if (falhas) { console.log(`${falhas} falha(s)`); process.exit(1); }
console.log('atualização do servidor na hora: tudo certo');
process.exit(0); // os relógios do atualizador ficam ligados
