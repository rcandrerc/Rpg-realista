// Abre a cópia do mundo que o servidor mandou (/teste/copia-mundo, server/copia-contas.js modo teste) com a chave
// privada que o workflow criou para esta rodada. Confere o sha256 do banco aberto e grava em <pasta>/contas.db.
// Uso: node abrir-copia.mjs copia.tar chave.pem <pasta>   (nada do banco vai para a tela)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function lerTar(buf) {
  const out = {};
  for (let o = 0; o + 512 <= buf.length;) {
    const h = buf.subarray(o, o + 512); if (!h.some((b) => b)) break;
    const nome = h.subarray(0, 100).toString().replace(/\0.*$/s, ''), n = parseInt(h.subarray(124, 136).toString().replace(/\0.*$/s, '').trim() || '0', 8);
    out[nome] = buf.subarray(o + 512, o + 512 + n);
    o += 512 + Math.ceil(n / 512) * 512;
  }
  return out;
}

export function abrirCopia(tarBuf, chavePriv) {
  const t = lerTar(tarBuf);
  for (const k of ['chave.bin', 'contas.bin', 'contas.sha256', 'quando.txt']) if (!t[k]) throw new Error(`cópia sem ${k}`);
  const senha = crypto.privateDecrypt({ key: chavePriv, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha1' }, t['chave.bin']).toString();
  const c = t['contas.bin']; if (c.subarray(0, 8).toString() !== 'Salted__') throw new Error('contas.bin sem o formato do openssl');
  const kiv = crypto.pbkdf2Sync(senha, c.subarray(8, 16), 10000, 48, 'sha256');
  const d = crypto.createDecipheriv('aes-256-cbc', kiv.subarray(0, 32), kiv.subarray(32));
  const banco = Buffer.concat([d.update(c.subarray(16)), d.final()]);
  if (crypto.createHash('sha256').update(banco).digest('hex') !== t['contas.sha256'].toString().trim()) throw new Error('sha256 do banco não confere');
  return { banco, quando: t['quando.txt'].toString().trim() };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [tar, chave, pasta] = process.argv.slice(2);
  const { banco, quando } = abrirCopia(fs.readFileSync(tar), fs.readFileSync(chave, 'utf8'));
  fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(pasta, 'contas.db'), banco, { mode: 0o600 });
  fs.writeFileSync(path.join(pasta, 'quando.txt'), quando + '\n');
  fs.writeFileSync(path.join(pasta, 'copia-de-teste'), 'cópia do mundo para os robôs de cenário (servidor-copia.mjs só liga com este arquivo)\n');
  console.log(`cópia do mundo de ${quando} aberta (${(banco.length / 1048576).toFixed(1)} MB)`);
}
