// Tranca as lembranças do Keingeam para o servidor (server/keingeam-passado.js) e grava em server/segredos-selados.json.
// O arquivo aberto fica FORA do repositório (que é público) e é apagado depois. A lista vai sempre inteira: o que está
// trancado só o servidor abre, não dá para ler aqui e somar.
// Uso: node ferramentas/keingeam/selar-passado.mjs /tmp/passado.json chave-publica.pem   (a chave: /chave-do-servidor)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const [arquivo, chavePem] = process.argv.slice(2), K = 'KEINGEAM_PASSADO', raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
if (!arquivo || !chavePem) { console.error('uso: selar-passado.mjs lembrancas.json chave-publica.pem'); process.exit(1); }
if (path.resolve(arquivo).startsWith(path.resolve(raiz) + path.sep)) { console.error('o arquivo aberto não pode ficar dentro do repositório'); process.exit(1); }
const lista = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
for (const h of lista) { new RegExp(h.re); if (!h.id || !h.falas?.length) throw new Error('lembrança sem id ou sem falas'); }
const versao = `${K}-${new Date().toISOString().slice(0, 10)}`, aes = crypto.randomBytes(32), iv = crypto.randomBytes(12), cifra = crypto.createCipheriv('aes-256-gcm', aes, iv);
cifra.setAAD(Buffer.from(versao));
const dados = Buffer.concat([cifra.update(JSON.stringify({ arquivos: { [K]: JSON.stringify(lista) } })), cifra.final()]);
const chave = crypto.publicEncrypt({ key: fs.readFileSync(chavePem), oaepHash: 'sha256', padding: crypto.constants.RSA_PKCS1_OAEP_PADDING }, aes);
const alvo = path.join(raiz, 'server/segredos-selados.json'), S = JSON.parse(fs.readFileSync(alvo, 'utf8'));
S[K] = { versao, chave: chave.toString('base64'), iv: iv.toString('base64'), tag: cifra.getAuthTag().toString('base64'), dados: dados.toString('base64') };
fs.writeFileSync(alvo, JSON.stringify(S, null, 2) + '\n');
console.log(`${lista.length} lembranças trancadas em server/segredos-selados.json`);
