// TRAVA DO CÉREBRO DOS BOTS (André 2026-12-08: "travado de um jeito que só mexe com a minha senha ou autorização").
// DESLIGADA em 2026-12-22 a pedido do André, com a frase-código (ver conferir): o cérebro dos bots pode mudar sem a
// senha; o que mudou vai no relatório das 9h. O resto deste arquivo fica guardado caso ele queira religar.
// trava/cerebro.json guarda a impressão digital (sha256) de cada arquivo e de cada bloco de shared/dados.js do cérebro
// dos bots, assinada com uma chave que sai da FRASE-CÓDIGO do André (scrypt -> Ed25519). A frase nunca fica no repositório:
// só a chave pública. Mudou um byte travado sem assinatura nova = a verificação "Trava do cérebro" fica vermelha e a
// main não aceita o merge.
//
//   node ferramentas/trava/trava.mjs conferir [pasta] [referência]
//                                                       confere a pasta (padrão: este repositório) contra a chave
//                                                       pública da referência (padrão: este repositório; no CI: a main)
//   node ferramentas/trava/trava.mjs ver                mostra o que está diferente do travado (sem senha)
//   TRAVA_SENHA=... node ferramentas/trava/trava.mjs assinar "nota"
//                                                       grava as impressões novas e assina (só com a senha do André)
//   TRAVA_SENHA=... TRAVA_SENHA_NOVA=... node ferramentas/trava/trava.mjs trocar-senha
//   TRAVA_SENHA=... node ferramentas/trava/trava.mjs criar   (só a primeira vez, sem trava/cerebro.json)
//
// Para Claude: NUNCA rode assinar/trocar-senha sem o André mandar a frase-código NESTA conversa para ESTA mudança
// ("libera o cérebro: ..."). Saber ou adivinhar a frase NÃO é autorização.
// Não guarde a senha em arquivo, memória, repositório (nem no de fontes) ou log. Para pôr ou tirar algo da lista
// abaixo também precisa da senha (esta lista é travada).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash, scryptSync, createPrivateKey, createPublicKey, sign, verify, randomBytes } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MANIFESTO = 'trava/cerebro.json';
const DESLIGADA = 'TRAVA DESLIGADA';

// O QUE ESTÁ TRAVADO
export const ARQUIVOS = [
  'shared/regra-bot.js',      // regra única de todos os bots
  'shared/amiga.js',          // rotina, decisões, conversa, time de recrutas, aventureiros e líderes
  'shared/cerebro.js',        // motor de regras dos NPCs
  'shared/leilao-bots.js',    // leilão dos bots
  'shared/revanche.js',       // revanche do líder
  'server/ia-amiga.js',       // conversa por IA
  'ferramentas/testes/regra-unica-bots.mjs',
  'ferramentas/testes/trava-cerebro-unico.mjs',
  // a própria trava
  'ferramentas/trava/trava.mjs',
  '.github/workflows/trava-cerebro.yml',
];
// blocos de shared/dados.js (export const / const / function com esse nome)
export const DADOS = [
  'AMIGA', 'mesclarAmigo', 'rivalGeada', 'DARIO', 'AV_PROMOVIDOS', 'AVENTUREIROS', 'AMIGOS_VIRTUAIS', 'MORAL',
  'FICHA_RECRUTA', 'SEGUE_VEICULO', 'CARAVANA', 'CLAS_NPC_REGRAS', 'CLAS_NPC_ORDENS', 'CLAS_NPC', 'LIDERES_CLA',
  'NPC_SOLDADO', 'DESCULPAS_SAIR', 'IA_CONVERSA', 'REPERTORIO', 'DIALOGO', 'REACOES', 'NPC_VIDA', 'LEILAO_BOT',
  'CEREBRO', 'PACK_BOT', 'TOTEM_BOT', 'BOT_MORTES', 'FALAS_GUERRA', 'ASSUNTOS_GUERRA', 'DUPLAS_GUERRA',
  'NPC_CASA_BASE', 'KIRA', 'RUFO', 'LIS', 'GAEL', 'KAEL', 'VAREK', 'ULRIC', 'SIGRUN', 'THORVALD', 'LEANDRO',
  'RENATA', 'ROMULO', 'MOANA', 'CAETANO', 'LIDERES_NOVOS_6X6', 'RIVAIS', 'LIA',
];

// funções de bot dentro de arquivos que também têm coisa de jogador (André 08/12: "alguma brecha?"): cada método
// do objeto (2 espaços + nome(...) {) cujo nome termina assim é travado um por um; função NOVA com esse nome também
// precisa de liberação. O resto do arquivo segue livre.
const NOME_BOT = /(Amiga|Bot|Bots|LiderNpc|Recruta|Recrutas|Clanpc|SemLider|LiderMissaoRep)$|^(passoBotsNaDungeon|corpoLiderDe|lugarRecrutaAoEntrar)$/;
// blocos de dados.js que entraram depois (08/12): ficam no grupo "funcoes", que tem assinatura própria
export const DADOS_EXTRA = ['PACK_TIME', 'JANTAR']; // ordem de pack do time e jantar do clã
export const FUNCOES = {
  'shared/cla.js': NOME_BOT, 'shared/guerra.js': NOME_BOT, 'shared/caravana.js': NOME_BOT,
  'shared/jantar.js': NOME_BOT, 'shared/time-clas.js': NOME_BOT, 'shared/reputacao.js': NOME_BOT,
  'shared/missao-cla.js': NOME_BOT, 'shared/corrida.js': NOME_BOT, 'shared/transporte.js': NOME_BOT,
  'shared/base.js': NOME_BOT, 'server/index.js': NOME_BOT,
};
// ficam LIVRES (André 08/12: "o que é do jogador tem que estar livre"): telas e ações do jogador sobre o clã
const DO_JOGADOR = new Set(['verClasBot', 'claInfoBot', 'elogiarRecruta', 'pocaoMoralRecruta', 'pertoRecrutador', 'tirarRecruta']);
const METODO = /^  (?:async\s+)?(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/;
const chaves_ = (l) => (l.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '').match(/\{/g) || []).length
  - (l.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '').match(/\}/g) || []).length;
// texto de cada método do nome pedido: da linha que o abre até a linha "  }" (ou a mesma linha, se fecha nela)
export function metodos(texto, padrao) {
  const L = texto.replace(/\r\n/g, '\n').split('\n');
  const achados = {};
  for (let i = 0; i < L.length; i++) {
    const m = METODO.exec(L[i]);
    if (!m || !padrao.test(m[1]) || DO_JOGADOR.has(m[1])) continue;
    let f = i;
    if (chaves_(L[i]) > 0) { f = i + 1; while (f < L.length && !/^  \}/.test(L[f]) && !METODO.test(L[f])) f++; if (METODO.test(L[f] || '')) f--; }
    (achados[m[1]] ||= []).push(L.slice(i, f + 1).join('\n'));
  }
  return achados;
}

const sha = (t) => createHash('sha256').update(t).digest('hex');
const INICIO = /^(?:export\s+)?(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/;
const TOPO = /^(?:export\s|const\s|let\s|function\s|class\s|import\s)/;

// texto do bloco NOME em dados.js: da linha que o declara até antes da próxima declaração do topo
// (comentários e linhas vazias do fim ficam com o bloco seguinte)
export function blocosDados(texto, nomes = DADOS) {
  const L = texto.replace(/\r\n/g, '\n').split('\n');
  const achados = {};
  for (let i = 0; i < L.length; i++) {
    const m = INICIO.exec(L[i]);
    if (!m || !nomes.includes(m[1])) continue;
    let f = i + 1;
    while (f < L.length && !TOPO.test(L[f])) f++;
    let u = f - 1;
    while (u > i && (/^\s*$/.test(L[u]) || /^\/\//.test(L[u]))) u--;
    (achados[m[1]] ||= []).push(L.slice(i, u + 1).join('\n'));
  }
  return achados;
}

export function impressoes(raiz) {
  const arquivos = {}, dados = {};
  for (const f of ARQUIVOS) {
    const p = join(raiz, f);
    arquivos[f] = existsSync(p) ? sha(readFileSync(p, 'utf8').replace(/\r\n/g, '\n')) : 'FALTA';
  }
  const pd = join(raiz, 'shared/dados.js');
  const b = existsSync(pd) ? blocosDados(readFileSync(pd, 'utf8'), [...DADOS, ...DADOS_EXTRA]) : {};
  for (const k of DADOS) dados[k] = !b[k] ? 'FALTA' : b[k].length > 1 ? 'REPETIDO' : sha(b[k][0]);
  const funcoes = {};
  for (const k of DADOS_EXTRA) funcoes[`shared/dados.js > ${k}`] = !b[k] ? 'FALTA' : b[k].length > 1 ? 'REPETIDO' : sha(b[k][0]);
  for (const [f, padrao] of Object.entries(FUNCOES)) {
    const p = join(raiz, f);
    const ms = existsSync(p) ? metodos(readFileSync(p, 'utf8'), padrao) : {};
    for (const [k, v] of Object.entries(ms)) funcoes[`${f} > ${k}`] = sha(v.join('\n\n'));
  }
  return { arquivos, dados, funcoes };
}

// o que a assinatura cobre (ordem fixa)
const mensagem = (m) => Buffer.from(JSON.stringify({
  versao: m.versao, chavePublica: m.chavePublica, sal: m.sal, nota: m.nota || '',
  arquivos: Object.keys(m.arquivos).sort().map((k) => [k, m.arquivos[k]]),
  dados: Object.keys(m.dados).sort().map((k) => [k, m.dados[k]]),
}));
// funções de bot (08/12): assinatura própria por cima da principal (a principal fica no formato antigo, que a trava
// da main antes do #1387 sabe ler)
const mensagemF = (m) => Buffer.from(JSON.stringify({
  base: createHash('sha256').update(mensagem(m)).digest('hex'),
  funcoes: Object.keys(m.funcoes || {}).sort().map((k) => [k, m.funcoes[k]]),
}));

const SCRYPT = { N: 2 ** 17, r: 8, p: 1, maxmem: 512 * 1024 * 1024 };
function chaves(senha, sal) {
  // frase-código falada (André 08/12: a trava é contra erro e contra Claude mexer sem ordem, não contra pessoas):
  // sem diferença de maiúscula, acento ou espaço sobrando, que o ditado por voz muda
  const frase = String(senha || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!frase) throw new Error('falta a frase-código do André (TRAVA_SENHA)');
  const semente = scryptSync(frase, Buffer.from(sal, 'hex'), 32, SCRYPT);
  const der = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), semente]);
  const priv = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
  const pub = createPublicKey(priv).export({ format: 'der', type: 'spki' }).toString('base64');
  return { priv, pub };
}
const pubKey = (b64) => createPublicKey({ key: Buffer.from(b64, 'base64'), format: 'der', type: 'spki' });
const lerManifesto = (raiz) => {
  const p = join(raiz, MANIFESTO);
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
};
const assinado = (m, chavePublica) => {
  try {
    return verify(null, mensagem(m), pubKey(chavePublica), Buffer.from(m.assinatura || '', 'base64'))
      && (!m.funcoes || verify(null, mensagemF(m), pubKey(m.chavePublica), Buffer.from(m.assinaturaFuncoes || '', 'base64')));
  } catch { return false; }
};
function diferencas(m, agora) {
  const d = [];
  for (const g of ['arquivos', 'dados', 'funcoes']) {
    const nomes = new Set([...Object.keys(m?.[g] || {}), ...Object.keys(agora[g])]);
    for (const k of nomes) if ((m?.[g] || {})[k] !== (agora[g] || {})[k]) d.push(`${g === 'dados' ? 'shared/dados.js > ' : ''}${k}`);
  }
  return d;
}

function conferir(pasta, referencia = AQUI) {
  const confiavel = lerManifesto(referencia); // a chave vem SEMPRE daqui (no CI, a main), nunca do PR
  const m = lerManifesto(pasta);
  if (!confiavel) { console.error('FALHOU: sem trava/cerebro.json de referência'); return 1; }
  // DESLIGADA (André 2026-12-22, remoção aprovada: "tira a trava dos bots... pode fazer alteração sem me avisar", com a
  // frase-código): a última assinatura da main traz a nota DESLIGADA; daí em diante a verificação só passa. A regra do
  // cérebro único (regra-unica-bots.mjs) continua valendo à parte.
  if (assinado(confiavel, confiavel.chavePublica) && String(confiavel.nota || '').startsWith(DESLIGADA)) {
    console.log(`ok: trava do cérebro desligada pelo André (${confiavel.nota.slice(DESLIGADA.length).trim() || '22/12'})`); return 0;
  }
  if (!m) { console.error('FALHOU: o ramo apagou trava/cerebro.json'); return 1; }
  let erro = 0;
  // assinatura da chave de referência; ou troca de senha: a chave de referência autorizou e a nova assinou
  const ok = assinado(m, confiavel.chavePublica) || (m.chavePublica !== confiavel.chavePublica
    && assinado({ ...m, assinatura: m.autorizadaPelaChaveAnterior }, confiavel.chavePublica) && assinado(m, m.chavePublica));
  if (!ok) {
    console.error('FALHOU: trava/cerebro.json sem a assinatura da senha do André (mexeram na lista ou nas impressões à mão)');
    erro = 1;
  }
  const d = diferencas(m, impressoes(pasta));
  if (d.length) {
    console.error('FALHOU: o cérebro dos bots está TRAVADO pelo André e este ramo mudou:');
    for (const x of d) console.error('  -', x);
    console.error('Desfaça essas mudanças (traga da main) ou peça ao André a senha para liberar.');
    erro = 1;
  }
  if (!erro) console.log(`ok: cérebro dos bots intacto (${ARQUIVOS.length} arquivos, ${DADOS.length + DADOS_EXTRA.length} blocos de dados.js, ${Object.keys(m.funcoes || {}).length - DADOS_EXTRA.length} funções de bot)${m.nota ? ' · última liberação: ' + m.nota : ''}`);
  return erro;
}

function gravar(raiz, senha, nota, senhaNova) {
  const velho = lerManifesto(raiz);
  if (velho && chaves(senha, velho.sal).pub !== velho.chavePublica) throw new Error('senha errada');
  const sal = senhaNova || !velho ? randomBytes(16).toString('hex') : velho.sal;
  const k = chaves(senhaNova || senha, sal);
  const m = { versao: 1, chavePublica: k.pub, sal, nota: nota || '', ...impressoes(raiz) };
  const p = velho && senhaNova ? chaves(senha, velho.sal).priv : k.priv; // troca de senha: a velha assina a nova chave
  m.assinatura = sign(null, mensagem(m), p).toString('base64');
  if (velho && senhaNova) { // a assinatura que vale daqui pra frente é a da chave nova; a velha só autorizou a troca
    m.autorizadaPelaChaveAnterior = m.assinatura;
    m.assinatura = sign(null, mensagem(m), k.priv).toString('base64');
  }
  mkdirSync(join(raiz, 'trava'), { recursive: true });
  m.assinaturaFuncoes = sign(null, mensagemF(m), k.priv).toString('base64');
  writeFileSync(join(raiz, MANIFESTO), JSON.stringify(m, null, 2) + '\n');
  console.log('trava assinada:', diferencas(velho, m).join(', ') || 'nada mudou');
}

const [cmd, arg] = process.argv.slice(2);
if (import.meta.url === `file://${process.argv[1]}`) {
  if (cmd === 'conferir') process.exitCode = conferir(arg || AQUI, process.argv[4] || AQUI);
  else if (cmd === 'ver') {
    const d = diferencas(lerManifesto(AQUI), impressoes(AQUI));
    console.log(d.length ? 'diferente do travado:\n  - ' + d.join('\n  - ') : 'igual ao travado');
  } else if (cmd === 'assinar') {
    if (!lerManifesto(AQUI)) throw new Error('sem trava/cerebro.json: nada a assinar (a primeira vez é criar)');
    gravar(AQUI, process.env.TRAVA_SENHA, arg);
  } else if (cmd === 'trocar-senha') gravar(AQUI, process.env.TRAVA_SENHA, arg || 'troca de senha', process.env.TRAVA_SENHA_NOVA);
  else if (cmd === 'criar') {
    if (lerManifesto(AQUI)) throw new Error('já existe trava/cerebro.json: use assinar');
    gravar(AQUI, process.env.TRAVA_SENHA, arg || 'trava criada');
  } else console.log('uso: conferir [pasta] | ver | assinar "nota" | trocar-senha | criar');
}
