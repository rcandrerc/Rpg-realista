// Roda os testes do app no Godot (sem tela), alguns ao mesmo tempo, cada um com a própria pasta de dados (user://).
// Até 26/12 o scripts-godot.yml rodava um por vez: 8 a 10 minutos no GitHub, e o dobro na máquina da Oracle.
// Quem falha no meio dos outros roda de novo sozinho no fim; falhou duas vezes, X vermelho.
// Teste novo: uma linha em TESTES. gd: a partir de ferramentas/; mostra: as linhas do
// registro que aparecem aqui; exige: tem que aparecer; semErro: "SCRIPT ERROR" reprova; antes: comando que prepara; peso: segundos.
// --mudou base (só com o repositório fechado, André 26/12: antes do update só o que mudou e o que depende dele): roda os testes
// que usam algum arquivo mudado desde `base`; os outros rodam no fundo, depois do merge (scripts-godot.yml na main).
// Uso: GODOT_BIN=/caminho/godot node ferramentas/ci/testes-godot.mjs [--paralelo n] [--mudou base] [nome...]   (nome: só os que contêm)
import { spawn, execSync, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TESTES = [
  { gd: 'testes/selo_janela.gd', mostra: /^(ok|FALHOU|SELO_JANELA)/, nome: 'Janela do selo da dungeon abre com o toque e não fecha sozinha' },
  { gd: 'testes/penteado_disco.gd', mostra: /^(ok|FALHOU|PENTEADO_DISCO)/, nome: 'Cabelo encaixado sai do disco igual ao da conta' },
  { gd: 'testes/menu_cla_primeira.gd', mostra: /^(ok|FALHOU|MENU_CLA_PRIMEIRA)/, nome: 'Aba Clã pronta atrás da capa para a primeira abertura' },
  { gd: 'testes/menu_cla_volta.gd', mostra: /^(ok|FALHOU|MENU_CLA_VOLTA)/, nome: 'Aba Clã volta com os mesmos blocos, sem refazer' },
  { gd: 'testes/sair_dungeon.gd', mostra: /^(ok|FALHOU|SAIR_DUNGEON)/, nome: 'Sair da dungeon só depois do chefe e com pergunta' },
  { gd: 'testes/juntar_atualizacoes.gd', mostra: /^(ok|FALHOU|JUNTAR_ATUALIZACOES)/, nome: 'Atualizações antigas viram um pacote só no celular (sem baixar o jogo inteiro)' },
  { gd: 'testes/lore_ajuste_disco.gd', mostra: /^(armadura_|FALHA|lore_ajuste_disco)/, nome: 'Lore guardado no celular (do disco igual ao calculado)' },
  { gd: 'testes/lore_preparar.gd', mostra: /^(armadura_|FALHA|lore_preparar)/, nome: 'Lore lido numa linha de fundo antes de vestir (sem travar ao chegar gente)' },
  { gd: 'testes/lore_previo.gd', mostra: /^(trajes|prévio|  vestir|FALHA|lore_previo)/, nome: 'Encaixe prévio do Lore (o que a fila grava = o que o vestir gravaria)' },
  { gd: 'testes/chao_perto.gd', peso: 33, mostra: /^(CHAO_PERTO|FALTA|SOBROU|MALHA)/, nome: 'Chão de perto só perto da câmera (sem buraco andando nem no teleporte)' },
  { gd: 'testes/cenario_perto.gd', peso: 17, mostra: /^(CENARIO_PERTO|FALTA|SOBROU)/, nome: 'Cenário só perto da câmera (sem peça faltando andando nem no teleporte)' },
  { gd: 'testes/chao_nivelado.gd', mostra: /^(CHAO_NIVELADO|ok|FALHOU|  peça)/, nome: 'Chão nivelado pela cidade (pedras, cenário, soltos e veios descem junto, nada fica no ar)' },
  { gd: 'testes/planador.gd', mostra: /^(PLANADOR|ok|FALHOU)/, nome: 'Planador (abre no pulo duplo, sobe na corrente até o alto, desce devagar, fecha no pouso)' },
  { gd: 'testes/veios_perto.gd', peso: 16, mostra: /^(VEIOS_PERTO|FALTA|SOBROU|ESTADO)/, nome: 'Veios só perto da câmera (sem pedra faltando andando nem no teleporte; esgotado nasce esgotado)' },
  { gd: 'testes/mapa_perto.gd', mostra: /^(MAPA_PERTO|ok|FALHOU)/, nome: 'O mais perto no mapa (serviços da minha raça e os 3 totens do ponto tocado)' },
  { gd: 'testes/npcs_longe.gd', mostra: /^(NPCS_LONGE|FALHOU)/, nome: 'Mestres longe só nascem perto (lista de mercadores e preços iguais aos de antes)' },
  { gd: 'testes/mata_perto.gd', peso: 7, mostra: /^(MATA_PERTO|FALHOU|  FALTA)/, nome: 'Árvores da mata só perto da câmera (nenhum pedaço faltando andando nem no teleporte; as mesmas árvores)' },
  { gd: 'testes/destino_previo.gd', mostra: /^(ok|FALHOU|FIM)/, nome: 'Teleporte monta o destino antes (destino_previo.gd)' },
  { gd: 'testes/lotes_perto.gd', mostra: /^(LOTES_PERTO|FALHOU|  )/, nome: 'Peças dos terrenos e bases só perto da câmera (nenhuma faltando; acordada igual à de antes; cópia = modelo)' },
  { gd: 'testes/bases_perto.gd', mostra: /^(BASES_PERTO|FALHOU|FIM)/, nome: 'Cidades dos clãs só montam perto (nada no mapa todo; a longe que muda não monta; teleporte monta antes)' },
  { gd: 'testes/grade_bases_trocadas.gd', mostra: /^(ok|FALHOU|GRADE_BASES)/, nome: 'Paredes das bases trocadas mexem só nas casas da grade que tocam' },
  { gd: 'testes/solidos_base_areas.gd', mostra: /^(SOLIDOS_BASE_AREAS|FALHOU)/, nome: 'Paredes da cidade mudadas refazem só os terrenos perto (mesmos círculos da conta de todos)' },
  { gd: 'testes/estradinha_cidade.gd', mostra: /^(FALHOU|FIM)/, nome: 'Estradinha da cidade (sem árvore em cima, que volta quando a cidade muda; chegada em curva na estrada)' },
  { gd: 'testes/terra_fazenda_pedacos.gd', mostra: /^(TERRA_FAZENDA|FALHOU|ok )/, nome: 'Terra da Fazenda em pedaços (cidade que chega perto não trava; malha igual)' },
  { gd: 'testes/chao_cidade_blocos.gd', mostra: /^(CHAO_CIDADE_BLOCOS|FALHOU|ok )/, nome: 'Chão pintado da cidade em blocos (pincelada de rua não trava; malha igual à feita do zero)' },
  { gd: 'testes/vilas_aquecer.gd', mostra: /^(VILAS_AQUECER|FALHOU|ok )/, nome: 'Vilas aquecidas atrás da capa (primeira chegada na vila sem montar pipeline no jogo)' },
  { gd: 'testes/abertura_lisa.gd', peso: 9, mostra: /^(ABERTURA_LISA|FALHOU|ok )/, nome: 'Abertura lisa (nada monta nem desenha por trás da animação; o jogo nunca fica preso parado)' },
  { gd: 'testes/toco_previo.gd', mostra: /^(TOCO_PREVIO|FALHOU|FIM)/, nome: 'Toco sem travada (contas do corte no fundo, iguais às do quadro)' },
  { gd: 'rota/carrinho-parado.gd', mostra: /^(campo|estrada|FALHOU|FALHAS)/, nome: 'Autopath desvia de carrinho parado/quebrado na estrada (não trava)' },
  { gd: 'rota/rio-ponte.gd', exige: /^RIO_PONTE/m, mostra: /^(FALHOU|RIO_PONTE)/, nome: 'Autopath só atravessa o rio pela ponte (herói andando; a pé, montado e de carrinho)' },
  { gd: 'rota/cidade.gd', limite: 540, peso: 59, antes: 'node ferramentas/rota/cidades.mjs /tmp/cidades.json 2 2007', env: { CIDADES: '/tmp/cidades.json' }, args: ['lento=3'], exige: /^VIAGENS/m, mostra: /^(LEITURA|FALHOU|PULADAS|VIAGENS)/, nome: 'Autopath dentro da cidade do clã (cidade sorteada; a pé, montado, carrinho, prédio novo e gente no caminho)' },
  { gd: 'testes/farm_colher.gd', mostra: /^(ok|FALHOU|FIM)/, nome: 'Colher o farm da cidade não monta a cidade de novo (só o número muda)' },
  { gd: 'testes/arvore_perto.gd', peso: 5, mostra: /^(ARVORE_PERTO|FALHOU|  diferente)/, nome: 'Vila em blocos acha as árvores pela grade (a mesma resposta da conta antiga)' },
  { gd: 'testes/cidade_viva.gd', exige: /^CIDADE_VIVA ok/m, mostra: /^(CIDADE_VIVA|FALHOU)/, nome: 'Moradores na rua da cidade (6 no máximo, nunca atravessam prédios, oficina leva carga)' },
  { gd: 'testes/cidade_viva_passos.gd', exige: /^CIDADE_VIVA_PASSOS ok/m, mostra: /^(CIDADE_VIVA_PASSOS|FALHOU|ok )/, nome: 'Gente da cidade nasce um passo por quadro (era tudo num quadro só, 3,9 s no A15)' },
  { gd: 'testes/cidade_aquecer.gd', exige: /^CIDADE_AQUECER ok/m, mostra: /^(CIDADE_AQUECER|FALHOU|ok )/, nome: 'O que só a cidade usa aparece atrás da capa (a placa parava 2,8 s na primeira cidade, A15)' },
  { gd: 'testes/aparencia_fundo.gd', semErro: true, mostra: /^(APARENCIA_FUNDO|FALHOU|SCRIPT ERROR)/, nome: 'Cabelo, rosto e olho salvos chegam pelo fundo na entrada (mesma cena do load de antes)' },
  { gd: 'testes/medias_disco.gd', semErro: true, mostra: /^(MEDIAS_DISCO|FALHOU|SCRIPT ERROR)/, nome: 'Cor média das texturas guardada no celular (2ª entrada lê do arquivo, mesma cor)' },
  { gd: 'testes/tela_unica_troca.gd', limite: 120, semErro: true, mostra: /^(TELA_UNICA_TROCA|FALHOU|SCRIPT ERROR)/, nome: 'Capa de carregamento fica por cima do menu e do mapa (camada única refaz a ordem na hora)' },
  { gd: 'testes/casca_conta.gd', peso: 69, semErro: true, mostra: /^(CASCA_CONTA|FALHOU|SCRIPT ERROR)/, nome: 'Casca da armadura com a mesma conta de antes (listas iguais bit a bit)' },
  { gd: 'testes/oficio_igual.gd', semErro: true, mostra: /^(OFICIO_IGUAL|FALHOU|SCRIPT ERROR)/, nome: 'Roupa de ofício reaproveitada sai igual à feita do zero (bit a bit)' },
  { gd: 'testes/penteado_conta.gd', semErro: true, mostra: /^(PENTEADO_CONTA|FALHOU|SCRIPT ERROR)/, nome: 'Cabelo trocado monta com a mesma conta (raio e pesos iguais bit a bit aos de antes)' },
  { gd: 'testes/vilas_aos_poucos.gd', semErro: true, mostra: /^(VILAS_AOS_POUCOS|FALHOU|SCRIPT ERROR)/, nome: 'Calçamento das cidades nasce aos poucos (igual ao de uma vez; para sem erro se a vila sai)' },
  { gd: 'testes/plantio_soltar.gd', limite: 200, peso: 10, semErro: true, mostra: /^(PLANTIO_SOLTAR|FALHOU|SCRIPT ERROR)/, nome: 'Árvore plantada longe sai do celular (e volta quando chega perto)' },
  { gd: 'testes/lentidao_reenvio.gd', limite: 120, semErro: true, mostra: /^(LENTIDAO_REENVIO|FALHOU|SCRIPT ERROR)/, nome: 'Registros de lentidão voltam a ser mandados depois de a linha cair' },
  { gd: 'testes/veic_frusto.gd', limite: 120, semErro: true, mostra: /^(VEIC_FRUSTO|FALHOU|SCRIPT ERROR)/, nome: 'Veículo longe e fora da câmera fica escondido (perto da câmera e na beirada segue aparecendo)' },
  { gd: 'testes/mundo_z.gd', limite: 120, semErro: true, mostra: /^(MUNDO_Z|FALHOU|SCRIPT ERROR)/, nome: 'Foto comprimida do servidor (mundoZ) abre no app igual ao texto' },
  { gd: 'testes/obras_guarda.gd', antes: 'node ferramentas/testes/guarda-chao.mjs', mostra: /^(OBRAS_GUARDA|DIFERENTE)/, nome: 'Guardas de malha prontas (versão confere com o desenho; cais, armazéns e minas da guarda iguais aos montados)' },
];

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rodar = (t) => new Promise((fim) => {
  const t0 = Date.now(), casa = mkdtempSync(join(tmpdir(), 'godot-'));
  const acabou = (certo, log) => { rmSync(casa, { recursive: true, force: true }); fim({ certo, log, s: Math.round((Date.now() - t0) / 1000) }); };
  if (t.antes) try { execSync(t.antes, { cwd: raiz, stdio: 'pipe' }); } catch (e) { acabou(false, `${t.antes}\n${e.stdout}${e.stderr}`); return; }
  const p = spawn('timeout', [String(t.limite || 300), process.env.GODOT_BIN, '--headless', '--path', join(raiz, 'godot-prototipo'), '-s', join(raiz, 'ferramentas', t.gd), ...(t.args ? ['--', ...t.args] : [])],
    { env: { ...process.env, ...t.env, XDG_DATA_HOME: join(casa, 'dados'), XDG_CONFIG_HOME: join(casa, 'config'), XDG_CACHE_HOME: join(casa, 'cache') } });
  let log = ''; for (const s of [p.stdout, p.stderr]) { s.setEncoding('utf8'); s.on('data', (b) => { log += b; }); }
  p.on('error', (e) => { log += e.message; });
  p.on('close', (c) => acabou(c === 0 && (!t.exige || t.exige.test(log)) && !(t.semErro && log.includes('SCRIPT ERROR')), log));
});

// os testes que usam algum dos arquivos mudados (caminhos do repositório). O que um teste usa: os res:// que ele cita e os que
// esses scripts citam, por aí afora. O main.gd cita o jogo inteiro: dele só contam os arquivos que o teste chama pelo nome.
// Quem escolhe mudou (este arquivo, o workflow): todos
export function dosMudados(mudados, testes = TESTES, ler = (f) => { const c = join(raiz, f); return existsSync(c) ? readFileSync(c, 'utf8') : ''; }) {
  if (mudados.some((f) => f === 'ferramentas/ci/testes-godot.mjs' || f === '.github/workflows/scripts-godot.yml')) return testes;
  const app = 'godot-prototipo/', citados = (txt) => [...txt.matchAll(/res:\/\/([\w/.-]+\.\w+)/g)].map((m) => m[1]), guarda = new Map();
  const cita = (f) => { if (!guarda.has(f)) guarda.set(f, f.endsWith('.gd') ? citados(ler(app + f)) : []); return guarda.get(f); };
  return testes.filter((t) => {
    const txt = ler('ferramentas/' + t.gd) + (t.antes || '') + Object.values(t.env || {}).join(' ');
    const palavras = new Set(txt.match(/\w+/g)), usa = new Set(), fila = citados(txt);
    while (fila.length) {
      const f = fila.pop(); if (usa.has(f)) continue; usa.add(f);
      fila.push(...(f === 'main.gd' ? cita(f).filter((x) => palavras.has(x.split('/').pop().replace(/\.\w+$/, ''))) : cita(f)));
    }
    return mudados.some((f) => f === 'ferramentas/' + t.gd || (f.startsWith(app) ? usa.has(f.slice(app.length)) || palavras.has(f.split('/').pop().replace(/\.\w+$/, '')) : txt.includes(f)));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--paralelo'), n = i < 0 ? availableParallelism() : Number(args.splice(i, 2)[1]);
  const q = args.indexOf('--mudou'), base = q < 0 ? null : args.splice(q, 2)[1];
  const mudados = base && execFileSync('git', ['-C', raiz, 'diff', '--name-only', '--no-renames', `${base}...HEAD`], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean);
  const escolhidos = mudados ? dosMudados(mudados) : TESTES;
  if (mudados) console.log(`${mudados.length} arquivos mudados: ${escolhidos.length} de ${TESTES.length} testes agora, o resto no fundo`);
  if (!escolhidos.length) process.exit(0);
  const lista = escolhidos.filter((t) => !args.length || args.some((a) => t.gd.includes(a))).sort((a, b) => (b.peso || 0) - (a.peso || 0)), fila = [...lista], falhou = [];
  if (!lista.length) { console.error('nenhum teste com esse nome'); process.exit(2); }
  const conta = (t, r) => console.log(`\n${r.certo ? 'ok' : 'FALHOU'} (${r.s} s) ${t.nome} [${t.gd}]\n${r.log.split('\n').filter((l) => t.mostra.test(l)).slice(0, 20).map((l) => '   ' + l).join('\n')}`);
  const t0 = Date.now(); let ruins = 0;
  await Promise.all(Array.from({ length: Math.min(n, fila.length) }, async () => { for (let t; (t = fila.shift());) { const r = await rodar(t); conta(t, r); if (!r.certo) falhou.push(t); } }));
  for (const t of falhou) {
    const r = await rodar(t); conta(t, r);
    if (r.certo) console.log(`::warning title=Teste instável (passou na 2ª, sozinho)::${t.gd}`);
    else { ruins++; console.log(`::error title=Teste do app falhou::${t.nome} (${t.gd})\n${r.log.split('\n').slice(-30).join('\n')}`); }
  }
  console.log(`\n${lista.length} testes do app em ${Math.round((Date.now() - t0) / 1000)} s, ${ruins} com falha`);
  process.exit(ruins ? 1 : 0);
}
