// Guarda do chão e dos lagos (André 2026-12-05/07, "o carregamento inicial aumentou"): godot-prototipo/guarda_malhas.gd
// grava em user:// as malhas prontas do chão do mundo grande (mundo_terreno.gd) e dos lagos (relevo.gd). A chave é a
// GUARDA_VERSAO + os dados do mapa: se o DESENHO mudar sem subir a versão, o celular segue com a malha velha.
// Este teste lembra: mudou uma função do desenho, suba a GUARDA_VERSAO daquele arquivo e ponha aqui o novo resumo.
// Uso: node ferramentas/testes/guarda-chao.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = new URL('../../godot-prototipo/', import.meta.url);
// corpo de uma func do GDScript: da linha "func nome(" até a próxima linha sem recuo
function corpo(txt, nome) {
  const l = txt.split('\n'), i = l.findIndex((x) => x.startsWith(`func ${nome}(`) || x.startsWith(`static func ${nome}(`));
  if (i < 0) return null;
  let j = i + 1; while (j < l.length && (l[j] === '' || /^\s/.test(l[j]))) j++;
  return l.slice(i, j).join('\n').trimEnd();
}
// cada guarda: o arquivo da GUARDA_VERSAO e as funções (de qualquer arquivo) que fazem a malha guardada
// mundo_terreno 2 c21b17 (2026-12-15): _por_malha só passou a guardar o chão de longe e o mar e montar a malha perto da
// câmera (parte 4); o que vai para a guarda é o mesmo, a versão fica 2
const GUARDAS = {
  'mundo_terreno.gd': { funcs: [['mundo_terreno.gd', ['_pedaco', '_pedaco_longe', '_agua_longe', '_passos', '_malha', '_por_malha', '_da_guarda']]], versao: { 1: '13cdbb', 2: 'c21b17' } },
  // Parte 3 do mundo por pedaços (2026-12-08): cais, armazéns e minas abandonadas prontos (user://obras_mundo.bin)
  'mundo_terreno.gd#OBRAS': { constante: 'OBRAS_VERSAO', funcs: [['mundo_terreno.gd', ['_cais', '_cais_porto', '_tem_pente', '_cais_parte', '_frades', '_em_terra', '_armazem', '_minas_grandes', '_chao_mina', '_mina_abandonada', '_sarilho', '_carrinho_tombado', '_lanterna', '_chao_terra', '_mat_terra', '_carga', '_tocha', '_corda', '_bx', '_cil_c', '_peca', '_fechar', '_mat_cais', '_madeira', '_obra', '_malha_obra', '_ler_obras', '_guardar_obras', '_por_obras']], ['terreno.gd', ['altura_mundo']]], versao: { 1: 'e6b4b0', 2: '6ee5c5' } },
  // relevo 26447c: o #1399 (ee3775d) reescreveu relevo/no_lago com a MESMA resposta (6,9 mi consultas, 0 diferenças):
  // a malha dos lagos não mudou, a versão fica 1
  'relevo.gd': { funcs: [['relevo.gd', ['_malha_polar', '_ponto', '_polar']], ['terreno.gd', ['relevo', 'no_lago', 'altura_montanha', 'margem_lago']]], versao: { 1: '26447c' } },
};
for (const [nome, A] of Object.entries(GUARDAS)) {
  const arq = nome.split('#')[0], cte = A.constante || 'GUARDA_VERSAO';
  const v = Number(new RegExp(`const ${cte} := (\\d+)`).exec(fs.readFileSync(new URL(arq, G), 'utf8'))?.[1]);
  const partes = A.funcs.flatMap(([f, ns]) => { const txt = fs.readFileSync(new URL(f, G), 'utf8'); return ns.map((n) => corpo(txt, n)); });
  ok(partes.every(Boolean), `${nome}: as funções do desenho existem`);
  const h = crypto.createHash('sha1').update(partes.join('\n\n')).digest('hex').slice(0, 6);
  ok(A.versao[v] === h, `${nome}: ${cte} ${v} confere com o desenho (resumo ${h}${A.versao[v] !== h ? `, anotado ${A.versao[v]}: mudou o desenho? suba ${cte} e anote ${h} aqui` : ''})`);
}
const gm = fs.readFileSync(new URL('guarda_malhas.gd', G), 'utf8');
ok(/mundo_grade\.json/.test(gm) && /mundo\.json/.test(gm), 'a chave da guarda inclui os dois arquivos do mapa');
ok(/\.tmp/.test(gm) && /rename_absolute/.test(gm), 'grava num .tmp e troca no fim (arquivo pela metade nunca vale)');
