// Reinício curto (André 2026-12-26: "o ping tá horrível, desconecta direto"): das quedas do dia, muitas eram o servidor
// novo de cada merge ligando. Montar o mundo leva de 8 a 15 s, com todo mundo fora. Agora a versão nova monta o mundo ANTES
// de o servidor velho sair (outro processo, prioridade baixa, o jogo segue) e grava em mundo-pronto/<versão>; ao ligar, o
// servidor lê pronto (shared/mundo-cache.js, a mesma cópia dos testes: mundo-cache.mjs confere que lido = montado).
// Só na máquina instalada. Não achou, deu erro ou não ligou da última vez: monta na hora, como sempre.
// Tem que ser o PRIMEIRO import do index.js: a pasta precisa estar marcada antes de shared/ montar o mundo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PASTA = path.dirname(fileURLToPath(import.meta.url));
const ARQ = path.join(PASTA, 'servidor.mjs'), RAIZ = path.join(PASTA, 'mundo-pronto');
const instalado = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(PASTA, 'versao.txt')) && fs.existsSync(ARQ);
// a pasta desta versão: o servidor inteiro num arquivo (qualquer mudança em shared/ muda ele) e a versão do Node
const pastaDe = () => path.join(RAIZ, crypto.createHash('sha1').update(process.version).update(fs.readFileSync(ARQ)).digest('hex').slice(0, 16));

let usando = null;
if (instalado && !process.env.PREPARAR_MUNDO && !process.env.MUNDO_CACHE) {
  try {
    const p = pastaDe();
    if (fs.existsSync(path.join(p, 'tentando'))) fs.rmSync(p, { recursive: true, force: true }); // da última vez não ligou com ela: fora
    else if (fs.existsSync(path.join(p, 'pronto'))) { fs.writeFileSync(path.join(p, 'tentando'), ''); process.env.MUNDO_CACHE = usando = p; }
  } catch (e) { console.warn('mundo pronto: não leu, monta na hora:', e.message); }
}

// o servidor ligou: a cópia prestou. Se teve que montar na hora, deixa pronta para o próximo reinício (05h, 14h ou queda)
export function mundoLigou() {
  if (!instalado) return;
  if (usando) { delete process.env.MUNDO_CACHE; fs.rmSync(path.join(usando, 'tentando'), { force: true }); return; }
  setTimeout(() => prepararMundo(), 60e3).unref();
}

// monta o mundo do servidor.mjs que está no lugar agora (o novo, na atualização). true = ficou pronto; nunca dá erro
let fazendo = null;
export function prepararMundo() { return (fazendo ||= preparar().finally(() => { fazendo = null; })); }
async function preparar() {
  if (!instalado) return false;
  let tmp = null;
  try {
    const p = pastaDe();
    if (fs.existsSync(path.join(p, 'pronto'))) return true;
    tmp = `${p}.${process.pid}`;
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    await new Promise((sim, nao) => {
      const f = execFile(process.execPath, [ARQ], { cwd: PASTA, env: { ...process.env, PREPARAR_MUNDO: '1', MUNDO_CACHE: tmp }, timeout: 120e3 }, (e) => (e ? nao(e) : sim()));
      try { os.setPriority(f.pid, 19); } catch { /* sem prioridade: segue */ }
    });
    if (!fs.readdirSync(tmp).some((f) => f.startsWith('mundo-') && f.endsWith('.json'))) throw new Error('o mundo não foi gravado');
    fs.writeFileSync(path.join(tmp, 'pronto'), '');
    fs.rmSync(p, { recursive: true, force: true }); fs.renameSync(tmp, p);
    for (const d of fs.readdirSync(RAIZ)) if (path.join(RAIZ, d) !== p) fs.rmSync(path.join(RAIZ, d), { recursive: true, force: true }); // as versões velhas
    return true;
  } catch (e) {
    console.warn('mundo pronto: não deu, o próximo reinício monta na hora:', e.message);
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
    return false;
  }
}
