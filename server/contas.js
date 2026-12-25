// Contas dos jogadores, guardadas no próprio servidor (SQLite num arquivo, sem Firebase).
// O Google só diz quem é a pessoa: o navegador manda o "crachá" do Google (ID token), aqui a assinatura
// é conferida com as chaves públicas do Google e o servidor devolve uma sessão própria que vale 60 dias.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { CLA, PERSONAGENS, visualValido, buildValida, aparenciaValida, progressoValido, equipInicial, RECOMECO, AMIGA, CLAS_NPC, AMIGOS_VIRTUAIS, RIVAIS, nomeUnico, nomesFixosBots, marcarNome, chaveNome, nomeSimples } from '@rpg/shared';

const DIA = 24 * 3600 * 1000;
const VALIDADE_SESSAO = 60 * DIA;
const COPIAS_GUARDADAS = 30; // André 2026-11-19: dá para voltar as contas a qualquer dia dos últimos 30 (férias com o Presidente)
// Marcos (André 2026-11-19, "férias" de 30 dias com o Presidente decidindo): cópia que NUNCA é apagada pelo rodízio,
// para dar para voltar ao estado de antes se algo ficar absurdo. Nome sem o prefixo 'contas-' (o rodízio não pega).
const MARCOS = ['2026-11-19-antes-do-presidente'];

const chavesGoogle = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const resumo = (token) => crypto.createHash('sha256').update(token).digest('hex');
const hoje = () => new Date().toISOString().slice(0, 10);
// Contas de teste (o e-mail vai só como resumo sha256, para não ficar exposto no código): ganham as 4 páginas da
// mochila sem pagar. André 2026-11-03: "pra mim já deixa liberado, porque eu quero testar".
const TESTADORES = new Set(['33e46272579a8148b16df7e1c429d644cb3e590d43337f83a88670f88e2cac48']);
// a conta do robô de testes (entrarRobo): nunca é de uma pessoa
export const ROBO = { google: 'robo:testes', nome: 'Robô de teste', visual: 'cabelo_m' };
// o robô mago (André 2026-11-28: "o robô guerreiro e o robô mágico... igual ao guerreiro, só que vai ser int vida"):
// conta própria, também no combate de teste; joga pelo .github/workflows/robo-mago.yml ao mesmo tempo que o robô 1
export const ROBO_MAGO = { google: 'robo:mago', nome: 'Robô mago', visual: 'cabelo_m' };
// as contas do robô nos celulares de verdade (Firebase Test Lab, robo-celular-real.yml): uma por celular (eles jogam ao
// mesmo tempo) e separadas do robô 1, para um não derrubar o outro
export const roboCel = (n) => ({ google: `robo:celular${n}`, nome: `Robô celular ${n}`, visual: 'cabelo_m' });
// teste de carga com 50 robôs (QA, 2026-11-19): uma conta por robô, todas 'robo:' (o servidor trata como robô)
export const roboCarga = (n) => ({ google: `robo:carga${n}`, nome: `Robô carga ${n}`, visual: 'cabelo_m' });
const testador = (email) => !!email && TESTADORES.has(crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex'));

// Confere o ID token do Google: assinatura, emissor, validade e se foi feito para o nosso Client ID
export function verificadorGoogle(clientId) {
  return async (credencial) => {
    const { payload } = await jwtVerify(credencial, chavesGoogle, { issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: clientId });
    return payload;
  };
}

export class Contas {
  constructor({ pasta, verificar, ehTestador }) {
    this.pasta = pasta;
    this.ehTestador = ehTestador || testador; // os testes trocam (o e-mail de teste não fica no repositório)
    this.verificar = verificar;
    fs.mkdirSync(pasta, { recursive: true });
    this.db = new DatabaseSync(path.join(pasta, 'contas.db'));
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS contas (
        id INTEGER PRIMARY KEY,
        google TEXT UNIQUE NOT NULL,
        email TEXT,
        nome TEXT NOT NULL,
        visual TEXT,
        build TEXT,
        aparencia TEXT,
        criada INTEGER NOT NULL,
        ultimo_acesso INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessoes (
        resumo TEXT PRIMARY KEY,
        conta INTEGER NOT NULL REFERENCES contas(id),
        expira INTEGER NOT NULL
      );`);
    // bancos criados antes da coluna aparencia
    // bancos criados antes das colunas aparencia e progresso (nível, atributos e skills)
    const colunas = this.db.prepare('PRAGMA table_info(contas)').all().map((c) => c.name);
    if (!colunas.includes('aparencia')) this.db.exec('ALTER TABLE contas ADD COLUMN aparencia TEXT');
    if (!colunas.includes('progresso')) this.db.exec('ALTER TABLE contas ADD COLUMN progresso TEXT');
    // chave de IA do jogador (2026-11-10 a 2026-12-23): a IA dos bots saiu (André 2026-12-23: "eu não quero mais que bot use IA"),
    // então a chave guardada é apagada; a coluna fica vazia no banco antigo
    if (colunas.includes('ia_chave')) this.db.exec('UPDATE contas SET ia_chave = NULL WHERE ia_chave IS NOT NULL');
    // recomeço (André 2026-11-11): a conta de teste volta ao zero uma vez por RECOMECO.data; o que tinha fica em 'antes'
    if (!colunas.includes('recomeco')) this.db.exec('ALTER TABLE contas ADD COLUMN recomeco TEXT');
    if (!colunas.includes('antes')) this.db.exec('ALTER TABLE contas ADD COLUMN antes TEXT');
    // Vila dos Lotes: dono (chave da conta: 'c' + id), nome do dono e o que tem no lote (peças e horta, em JSON)
    this.db.exec('CREATE TABLE IF NOT EXISTS lotes (id TEXT PRIMARY KEY, dono TEXT, nome TEXT, dados TEXT, atualizado INTEGER)');
    // amigos (André 2026-11-05): cada amizade fica gravada nas duas pontas (a -> b e b -> a), até 20 por conta
    // coisas do mundo que valem para todas as salas (André 2026-11-11: a hora em que cada boss de mundo volta)
    this.db.exec('CREATE TABLE IF NOT EXISTS mundo (chave TEXT PRIMARY KEY, valor TEXT)');
    this.db.exec('CREATE TABLE IF NOT EXISTS amizades (a INTEGER NOT NULL, b INTEGER NOT NULL, desde INTEGER, PRIMARY KEY (a, b))');
    // pedido de amizade a distância (André 2026-11-15: "adicionar amigo por pesquisa"): fica guardado até a outra pessoa responder
    this.db.exec('CREATE TABLE IF NOT EXISTS pedidos_amizade (de INTEGER NOT NULL, para INTEGER NOT NULL, quando INTEGER, PRIMARY KEY (de, para))');
    // André 2026-12-06: o corpo da Yukmei saiu do criador; quem estava com ele vira a Ruiva com o rosto e o cabelo dela
    for (const c of this.db.prepare("SELECT id, aparencia FROM contas WHERE visual = 'yukmei'").all()) {
      let a = {};
      try { a = c.aparencia ? JSON.parse(c.aparencia) || {} : {}; } catch { /* estragada: começa do zero */ }
      this.db.prepare("UPDATE contas SET visual = 'ruiva', aparencia = ? WHERE id = ?").run(JSON.stringify({ ...a, rosto: 'yukmei', penteado: 'yukmei' }), c.id);
    }
    this.q = {
      porGoogle: this.db.prepare('SELECT * FROM contas WHERE google = ?'),
      criar: this.db.prepare('INSERT INTO contas (google, email, nome, criada, ultimo_acesso) VALUES (?, ?, ?, ?, ?)'),
      tocar: this.db.prepare('UPDATE contas SET email = ?, ultimo_acesso = ? WHERE id = ?'),
      porSessao: this.db.prepare('SELECT c.*, s.expira FROM sessoes s JOIN contas c ON c.id = s.conta WHERE s.resumo = ?'),
      novaSessao: this.db.prepare('INSERT INTO sessoes (resumo, conta, expira) VALUES (?, ?, ?)'),
      renovar: this.db.prepare('UPDATE sessoes SET expira = ? WHERE resumo = ?'),
      apagarSessao: this.db.prepare('DELETE FROM sessoes WHERE resumo = ?'),
      limpar: this.db.prepare('DELETE FROM sessoes WHERE expira < ?'),
      personagem: this.db.prepare('UPDATE contas SET nome = ?, visual = ?, aparencia = ? WHERE id = ? AND visual IS NULL'),
      aparencia: this.db.prepare('UPDATE contas SET aparencia = ? WHERE id = ? AND visual IS NOT NULL'),
      visual: this.db.prepare('UPDATE contas SET visual = ? WHERE id = ? AND visual IS NOT NULL'),
      nome: this.db.prepare('UPDATE contas SET nome = ? WHERE id = ? AND visual IS NOT NULL'),
      nomeLote: this.db.prepare('UPDATE lotes SET nome = ? WHERE dono = ?'),
      apagarSessoes: this.db.prepare('DELETE FROM sessoes WHERE conta = ?'),
      apagarConta: this.db.prepare('DELETE FROM contas WHERE id = ?'),
      build: this.db.prepare('UPDATE contas SET build = ? WHERE id = ?'),
      progresso: this.db.prepare('UPDATE contas SET progresso = ? WHERE id = ?'),
      recomecar: this.db.prepare('UPDATE contas SET antes = ?, progresso = NULL, build = NULL, recomeco = ? WHERE id = ?'),
      todasContas: this.db.prepare('SELECT id, email, progresso, build, recomeco, antes FROM contas'),
      lotesDoDono: this.db.prepare('SELECT * FROM lotes WHERE dono = ?'),
      lotes: this.db.prepare('SELECT * FROM lotes'),
      lote: this.db.prepare('SELECT * FROM lotes WHERE id = ?'),
      loteDoDono: this.db.prepare('SELECT * FROM lotes WHERE dono = ?'),
      gravarLote: this.db.prepare('INSERT INTO lotes (id, dono, nome, dados, atualizado) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET dono = excluded.dono, nome = excluded.nome, dados = excluded.dados, atualizado = excluded.atualizado'),
      soltarLotes: this.db.prepare("UPDATE lotes SET dono = NULL, nome = '', dados = '{}' WHERE dono = ?"),
      amigos: this.db.prepare('SELECT c.id, c.nome FROM amizades z JOIN contas c ON c.id = z.b WHERE z.a = ? ORDER BY c.nome'),
      nAmigos: this.db.prepare('SELECT COUNT(*) AS n FROM amizades WHERE a = ?'),
      amizade: this.db.prepare('INSERT OR IGNORE INTO amizades (a, b, desde) VALUES (?, ?, ?)'),
      desamizade: this.db.prepare('DELETE FROM amizades WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)'),
      apagarAmizades: this.db.prepare('DELETE FROM amizades WHERE a = ? OR b = ?'),
      gravarPedido: this.db.prepare('INSERT OR REPLACE INTO pedidos_amizade (de, para, quando) VALUES (?, ?, ?)'),
      tirarPedido: this.db.prepare('DELETE FROM pedidos_amizade WHERE de = ? AND para = ?'),
      pedidosPara: this.db.prepare('SELECT c.id, c.nome FROM pedidos_amizade p JOIN contas c ON c.id = p.de WHERE p.para = ? AND p.quando > ? ORDER BY p.quando DESC'),
      pedidosDe: this.db.prepare('SELECT c.id, c.nome FROM pedidos_amizade p JOIN contas c ON c.id = p.para WHERE p.de = ? AND p.quando > ?'),
      velhosPedidos: this.db.prepare('DELETE FROM pedidos_amizade WHERE quando <= ?'),
      apagarPedidos: this.db.prepare('DELETE FROM pedidos_amizade WHERE de = ? OR para = ?'),
    };
    this.copiar();
    setInterval(() => this.copiar(), 6 * 3600 * 1000).unref();
    try { this.resetTotal(); } catch (e) { console.error('Reset total: falhou', e.message); } // antes de qualquer sala carregar o mundo
    this.recomecar(); // depois da cópia de segurança: o banco de antes do recomeço fica na pasta de cópias
    try { this.devolverDispensados(); } catch (e) { console.error('Devolver dispensado: falhou', e.message); }

    try { this.corrigirRecruta(); } catch (e) { console.error('Corrigir recruta: falhou', e.message); }
    try { this.nomeUnicoRecrutas(); } catch (e) { console.error('Nome único dos recrutas: falhou', e.message); }
    try { this.devolverRecrutasNpc(); } catch (e) { console.error('Devolver recrutas dos clãs bot: falhou', e.message); }
    try { this.resetarPersonagem(); } catch (e) { console.error('Reset da filha: falhou', e.message); }
    try { this.zerarMissoesRep(); this.zerarMissoesRep('zerar_missoes_rep_2026_12_05b'); } catch (e) { console.error('Zerar missões de reputação: falhou', e.message); } // b: André 2026-12-05 "resetar as missões para eu fazer de novo... deixar meus pontos"
  }

  // Missões do dia dos clãs aliados de novo (André 2026-12-05: "queria que você resetasse as missões... pra eu poder fazer
  // os testes"): uma vez só, ao subir. Em toda conta de gente (não os robôs), a missão em andamento (repA) e as do dia já
  // feitas ou falhadas (repM) saem; a reputação ganha (rep) fica. Só isso: o resto do servidor não muda.
  zerarMissoesRep(CHAVE = 'zerar_missoes_rep_2026_12_05') {
    if (this.lerMundo(CHAVE)) return 0;
    let n = 0;
    for (const c of this.q.todasContas.all()) {
      let prog = null; try { prog = JSON.parse(c.progresso || 'null'); } catch { continue; }
      if (!prog || (!prog.repA && !prog.repM)) continue;
      delete prog.repA; delete prog.repM;
      this.q.progresso.run(JSON.stringify(prog), c.id); n++;
    }
    this.gravarMundo(CHAVE, { t: Date.now(), contas: n });
    console.log(`Missões de reputação zeradas: ${n} conta(s)`);
    return n;
  }

  // Reset total do servidor (André 2026-12-03: "pode zerar tudo... amanhã começa a jogar"; com o 6 contra 6 dos clãs bot e
  // "todos os clãs começando só com o líder e nível 0, sem recruta"). Uma vez só (CHAVE na tabela mundo), ao subir:
  // - cópia inteira do banco antes, em dados/copias/antes-<CHAVE>.db (fora do rodízio: nunca é apagada);
  // - toda conta de gente (não os robôs de teste) volta a jogador novo: nível 1, sem ouro, itens, clã, recrutas, skills,
  //   missões e build. Login, nome, aparência, amigos e chave da IA ficam (não precisa criar o herói de novo);
  // - terrenos, bases dos clãs, leilão, times, devoluções, packs guardados, árvores plantadas, bosses e placar da guerra do
  //   mês zeram; os saves dos bots (líderes, membros fixos e recrutas) saem;
  // - os 12 clãs bot (6 Geada x 6 Chama) voltam ao Nv 1 só com o líder (os fixos ficam fora: só voltam recrutados) e cada
  //   líder nasce no Nv 1 (zerado: não pula para o nível da lista).
  // As marcas das correções de uma vez só (reset_*, devolver_*, corrigir_*) ficam: nada roda de novo por cima do mundo novo.
  resetTotal(CHAVE = 'reset_total_2026_12_03', agora = Date.now()) {
    if (this.lerMundo(CHAVE)) return 0;
    const copia = path.join(this.pasta, 'copias', `antes-${CHAVE}.db`);
    fs.mkdirSync(path.dirname(copia), { recursive: true });
    if (!fs.existsSync(copia)) this.db.prepare('VACUUM INTO ?').run(copia);
    const ESTADO = ['bases_cla', 'bosses', 'clas_npc', 'devolucoes', 'guerra_mes', 'leilao', 'packs_base', 'plantadas', 'times', 'veios', 'teleportes_bot'];
    let contas = 0;
    this.db.exec('BEGIN');
    try {
      contas = this.db.prepare("UPDATE contas SET progresso = NULL, build = NULL WHERE google NOT LIKE 'robo:%'").run().changes;
      this.db.exec('DELETE FROM lotes');
      for (const k of ESTADO) this.apagarMundo(k);
      this.db.prepare("DELETE FROM mundo WHERE chave LIKE 'npc:%'").run();
      const clas = {}, defs = [...AMIGOS_VIRTUAIS, ...RIVAIS];
      for (const C of CLAS_NPC) {
        const fora = C.membros.filter((id) => id !== C.lider);
        clas[C.id] = { nv: 1, m: [], cofre: 0, fundo: 0, ...(fora.length ? { fora } : {}) };
        const A = defs.find((d) => d.id === C.lider); if (!A) continue;
        const prog = progressoValido(null);
        for (const [l, it] of Object.entries(A.equip || {})) prog.equip[l] = { k: it.k, r: A.justa?.raridade ?? 0 };
        this.gravarMundo('npc:' + C.lider, { prog, zerado: 1, t: agora, ...(A.recomeco ? { recomeco: A.recomeco } : {}), ...(A.recomecoJogo ? { recomecoJogo: A.recomecoJogo } : {}) });
      }
      this.gravarMundo('clas_npc', clas);
      this.gravarMundo(CHAVE, { t: agora, contas, clas: CLAS_NPC.length, copia: path.basename(copia) });
      this.db.exec('COMMIT');
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
    console.log(`Reset total ${CHAVE}: ${contas} conta(s) de volta ao Nv 1, ${CLAS_NPC.length} clãs bot no Nv 1 só com o líder (cópia: ${path.basename(copia)})`);
    return contas;
  }

  // Reset da personagem da filha do André (2026-11-28: "resetar o nível pra 1 e grindar juntos"): uma vez só, ao subir.
  // Nível 1, XP 0, atributos 3 e equipamento do corpo de volta ao set inicial (Comum +0). Mochila, ouro, clã, recrutas,
  // base e skills ficam. Acha a conta pelo nome do herói (sem acento/maiúscula) e só age se houver UMA só com esse nome e
  // ela tiver clã; senão não faz nada e tenta de novo na próxima subida. O progresso de antes fica em 'mundo' (CHAVE).
  resetarPersonagem(nomes = ['luiza', 'luisa'], CHAVE = 'reset_filha_2026_11_28') {
    if (this.lerMundo(CHAVE)) return 0;
    const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    const achadas = this.q.todasContas.all().map((c) => { let prog = null; try { prog = JSON.parse(c.progresso || 'null'); } catch { /* estragado */ } return { c, prog }; })
      .filter(({ c, prog }) => prog?.cla && nomes.map(norm).includes(norm(this.db.prepare('SELECT nome FROM contas WHERE id = ?').get(c.id)?.nome)));
    if (achadas.length !== 1) { console.log(`Reset da filha: ${achadas.length} conta(s) com esse nome, nada feito`); return 0; }
    const { c, prog } = achadas[0];
    const antes = JSON.stringify(prog);
    prog.nivel = 1; prog.xp = 0; prog.pontos = 0; prog.atr = { for: 3, des: 3, int: 3, vit: 3 }; prog.equip = equipInicial();
    this.q.progresso.run(JSON.stringify(progressoValido(prog)), c.id);
    this.gravarMundo(CHAVE, { t: Date.now(), conta: c.id, antes });
    console.log(`Reset da filha: conta ${c.id} voltou ao Nv 1 com o equipamento inicial (clã, recrutas, mochila e ouro iguais)`);
    return 1;
  }

  // Recomeço do zero (André 2026-11-11: "zera tudo como se a Cecília tivesse começado hoje; eu também, do zero").
  // Roda quando o servidor sobe (antes de qualquer sala carregar os terrenos), uma vez para cada RECOMECO.data:
  // - conta de teste: nível, XP, atributos, skills, build, ouro, mochila, equipamento, profissões e missões zeram, e o
  //   terreno (casa, baú, horta, fornos) volta à venda. Nome, aparência, amigos e chave da IA ficam.
  // - Cecília: o terreno dela fica vazio (ela levanta a casa de novo) e o progresso dela zera (shared/amiga.js).
  // Tudo o que tinha vai para a coluna 'antes' da conta (ou 'antes' dentro do terreno dela): dá para voltar.
  recomecar() {
    const data = RECOMECO?.data; if (!data) return;
    for (const c of this.q.todasContas.all()) {
      if (c.recomeco === data || !this.ehTestador(c.email)) continue;
      const lotes = this.q.lotesDoDono.all('c' + c.id);
      const antes = JSON.stringify({ data, em: Date.now(), progresso: c.progresso || null, build: c.build || null, lotes, antes: c.antes || null });
      this.q.recomecar.run(antes, data, c.id);
      this.q.soltarLotes.run('c' + c.id);
      console.log(`Recomeço ${data}: conta ${c.id} voltou ao Nv 1 (${lotes.length} terreno(s) à venda)`);
    }
    for (const l of this.q.lotesDoDono.all(AMIGA.conta)) {
      let d = {}; try { d = l.dados ? JSON.parse(l.dados) : {}; } catch { /* estragado: começa vazio */ }
      if (d.amiga?.recomeco === data) continue;
      const { amiga: velha, ...resto } = d;
      const antes = { ...(velha || {}), lote: resto, guardado: data }; delete antes.antes;
      const novo = { ret: d.ret, pecas: [], horta: {}, prox: 1, taxa: Date.now(), amiga: { recomeco: data, antes } };
      this.q.gravarLote.run(l.id, l.dono, l.nome, JSON.stringify(novo), Date.now());
      console.log(`Recomeço ${data}: terreno da ${AMIGA.nome} vazio, progresso dela zerado`);
    }
  }

  // Login com Google. modo 'entrar' só entra em conta que já existe (sem conta → erro semConta);
  // 'criar' (ou sem modo) cria a conta na primeira vez. Devolve { sessao, conta, nova }.
  async entrar(credencial, modo) {
    const g = await this.verificar(String(credencial || ''));
    if (!g?.sub) throw new Error('crachá do Google sem identificação');
    const agora = Date.now();
    let c = this.q.porGoogle.get(g.sub);
    const nova = !c;
    if (!c && modo === 'entrar') throw Object.assign(new Error('sem conta'), { semConta: true });
    if (!c) {
      const nome = String(g.given_name || g.name || 'Andarilho').slice(0, 20);
      this.q.criar.run(g.sub, g.email || null, nome, agora, agora);
      c = this.q.porGoogle.get(g.sub);
      console.log(`Conta nova: ${c.id} (${nome})`);
    } else this.q.tocar.run(g.email || c.email, agora, c.id);
    const sessao = crypto.randomBytes(32).toString('base64url');
    this.q.novaSessao.run(resumo(sessao), c.id, agora + VALIDADE_SESSAO);
    return { sessao, conta: publica(c), nova };
  }

  // Robô de testes (ferramentas/robo, André 2026-11-14): uma conta só, sem Google ('robo:testes'), com o personagem já
  // criado. Cada turno pede uma sessão nova e as antigas saem (dois robôs nunca jogam juntos). Devolve { sessao, conta }.
  entrarRobo(R = ROBO) {
    const agora = Date.now();
    let c = this.q.porGoogle.get(R.google);
    if (!c) {
      let nome = R.nome;
      for (let i = 2; !this.nomeLivre(nome); i++) nome = `${R.nome} ${i}`;
      this.q.criar.run(R.google, null, nome, agora, agora);
      c = this.q.porGoogle.get(R.google);
      this.q.personagem.run(nome, R.visual, 'null', c.id);
      c = this.q.porGoogle.get(R.google);
      console.log(`Conta do robô de testes: ${c.id} (${nome})`);
    } else this.q.tocar.run(null, agora, c.id);
    this.q.apagarSessoes.run(c.id);
    const sessao = crypto.randomBytes(32).toString('base64url');
    this.q.novaSessao.run(resumo(sessao), c.id, agora + 2 * DIA);
    return { sessao, conta: publica(c) };
  }

  // Sessão guardada no aparelho → conta (ou null). Cada uso empurra a validade para mais 60 dias.
  porSessao(sessao) {
    if (typeof sessao !== 'string' || sessao.length < 20) return null;
    const r = resumo(sessao), c = this.q.porSessao.get(r), agora = Date.now();
    if (!c || c.expira < agora) return null;
    if (c.expira - agora < VALIDADE_SESSAO - DIA) this.q.renovar.run(agora + VALIDADE_SESSAO, r);
    this.q.tocar.run(c.email, agora, c.id);
    return publica(c);
  }

  // Sessão nova para a mesma conta (ligar o app do celular a partir do login feito no site)
  novaSessaoPara(id) {
    const sessao = crypto.randomBytes(32).toString('base64url');
    this.q.novaSessao.run(resumo(sessao), id, Date.now() + VALIDADE_SESSAO);
    return sessao;
  }

  sair(sessao) { if (typeof sessao === 'string') this.q.apagarSessao.run(resumo(sessao)); }

  // Personagem criado (uma vez só: depois que a conta tem visual, não muda mais)
  salvarPersonagem(id, { nome, visual, aparencia }) {
    if (visualValido(visual)) this.q.personagem.run(nome, visual, JSON.stringify(aparencia), id);
  }
  // Aparência mudada depois de criado (só cores, altura e rosto)
  salvarAparencia(id, aparencia) { this.q.aparencia.run(JSON.stringify(aparencia), id); }
  // Corpo trocado depois de criado (só os da lista: visualValido)
  salvarVisual(id, visual) { if (visualValido(visual)) this.q.visual.run(visual, id); }
  // Nome único (André 2026-11-10): nenhuma outra conta com personagem criado usa o mesmo nome (sem diferença de
  // maiúscula; o lower do SQLite só conhece A-Z, então a conferência com acento é feita aqui)
  nomeLivre(nome, id) {
    const k = String(nome).toLocaleLowerCase('pt-BR');
    for (const c of this.db.prepare('SELECT id, nome FROM contas WHERE visual IS NOT NULL AND id != ?').iterate(id ?? -1))
      if (String(c.nome || '').toLocaleLowerCase('pt-BR') === k) return false;
    return true;
  }
  // Nome trocado pagando (o personagem já existe): a conta e a placa do terreno
  salvarNome(id, nome) { this.q.nome.run(nome, id); this.q.nomeLote.run(nome, 'c' + id); }
  apagar(id) { this.q.apagarSessoes.run(id); this.q.apagarConta.run(id); this.q.soltarLotes.run('c' + id); this.q.apagarAmizades.run(id, id); this.q.apagarPedidos.run(id, id); } // conta apagada: o lote volta à venda e some das listas de amigos
  salvarBuild(id, build) { if (buildValida(build)) this.q.build.run(JSON.stringify(build), id); }
  // o progresso como está no banco (painel do clã com o líder fora do jogo, André 2026-11-24)
  lerProgresso(id) { try { const r = this.db.prepare('SELECT progresso FROM contas WHERE id = ?').get(id); return r?.progresso ? progressoValido(JSON.parse(r.progresso)) : null; } catch { return null; } }
  salvarProgresso(id, prog) { this.q.progresso.run(JSON.stringify(progressoValido(prog)), id); }

  // ---------- amigos ----------
  amigos(id) { return this.q.amigos.all(id).map((r) => ({ id: Number(r.id), nome: r.nome })); }
  // grava a amizade nas duas pontas; false se uma das listas já está cheia
  fazerAmizade(a, b, max) {
    if (a === b || this.q.nAmigos.get(a).n >= max || this.q.nAmigos.get(b).n >= max) return false;
    const agora = Date.now();
    this.q.amizade.run(a, b, agora); this.q.amizade.run(b, a, agora);
    return true;
  }
  desfazerAmizade(a, b) { this.q.desamizade.run(a, b, b, a); }
  nAmigos(id) { return this.q.nAmigos.get(id).n; }
  // busca por nome (André 2026-11-15): pedaço do nome, sem diferença de maiúscula nem de acento ("andre" acha "André").
  // Só contas com personagem criado; fora o próprio e o robô de testes. Primeiro o nome igual, depois o que começa igual.
  // nível do herói de cada conta (lista de amigos, André 2026-12-24: "mostrar o nível de cada amigo", também offline);
  // ids numéricos -> { id: nível }. Lê só o número de dentro do progresso salvo.
  niveis(ids) {
    const l = [...new Set((ids || []).filter((i) => Number.isInteger(i)))]; if (!l.length) return {};
    const r = {};
    try {
      for (const o of this.db.prepare(`SELECT id, CASE WHEN json_valid(progresso) THEN CAST(json_extract(progresso, '$.nivel') AS INTEGER) END AS n FROM contas WHERE id IN (${l.map(() => '?').join(',')})`).all(...l)) if (o.n > 0) r[Number(o.id)] = o.n | 0;
    } catch { /* sem json_extract: fica sem o nível de quem está fora */ }
    return r;
  }
  buscarNomes(termo, eu, max = 8) {
    const tira = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
    const k = tira(termo).trim(); if (!k) return [];
    const achou = [];
    for (const c of this.db.prepare("SELECT id, nome FROM contas WHERE visual IS NOT NULL AND id != ? AND google NOT LIKE 'robo:%'").iterate(eu ?? -1)) {
      const n = tira(c.nome); const i = n.indexOf(k);
      if (i >= 0) achou.push({ id: Number(c.id), nome: String(c.nome || ''), peso: n === k ? 0 : i === 0 ? 1 : 2 });
    }
    return achou.sort((a, b) => a.peso - b.peso || a.nome.length - b.nome.length || a.nome.localeCompare(b.nome)).slice(0, max).map(({ id, nome }) => ({ id, nome }));
  }
  // pedidos guardados: os que chegaram (rec) e os que mandei (env); os de mais de 'dias' somem
  pedidos(id, dias = 14) {
    const desde = Date.now() - dias * 86400000;
    this.q.velhosPedidos.run(desde);
    const m = (r) => ({ c: 'c' + r.id, nome: r.nome });
    return { rec: this.q.pedidosPara.all(id, desde).map(m), env: this.q.pedidosDe.all(id, desde).map(m) };
  }
  gravarPedido(de, para) { this.q.gravarPedido.run(de, para, Date.now()); }
  tirarPedido(de, para) { this.q.tirarPedido.run(de, para); }

  // ---------- Vila dos Lotes ----------
  // todos os lotes guardados (formato de Simulacao.carregarLotes)
  // o nível do jogador mais alto do servidor (André 2026-11-11: os NPCs nunca passam dele)
  // null (sem teto) se não deu para ler: melhor sem teto do que todos parados no Nv 1
  nivelMaisAlto() {
    try { return this.db.prepare("SELECT MAX(CAST(json_extract(progresso, '$.nivel') AS INTEGER)) AS n FROM contas WHERE progresso IS NOT NULL AND google NOT LIKE 'robo:%'").get()?.n || null; } catch {
      try { let n = 0; for (const r of this.db.prepare("SELECT progresso FROM contas WHERE progresso IS NOT NULL AND google NOT LIKE 'robo:%'").all()) { try { n = Math.max(n, JSON.parse(r.progresso)?.nivel | 0); } catch { /* conta com progresso estragado */ } } return n || null; } catch { return null; }
    }
  }
  // os clãs de todas as contas (André 2026-11-23: "todos online, se tiver algum jogador online... sem exceção"): os
  // recrutas de quem está fora entram no mundo com o primeiro jogador. [{ conta, cla, raca }]
  // conta no formato do jogador no mundo (j.conta = 'c' + id, shared/simulacao.js): com o número puro, o recruta que
  // entrava sem o líder ficava com lider 5 e o líder 'c5' não achava ele (sumia do painel, dos amigos e o Ver dizia "fora do mundo")
  clasDasContas() {
    const l = [];
    try {
      for (const r of this.db.prepare("SELECT id, progresso FROM contas WHERE progresso LIKE '%\"cla\"%' AND google NOT LIKE 'robo:%'").all()) {
        try { const p = progressoValido(JSON.parse(r.progresso)); if (p?.cla?.m?.length) l.push({ conta: 'c' + r.id, cla: p.cla, raca: p.raca, nivel: p.nivel | 0, ouro: p.ouro | 0, equip: p.equip }); /* nivel/ouro/equip: o relatório (/npcs.json com crachá) */ } catch { /* conta com progresso estragado */ }
      }
    } catch (e) { console.warn('clasDasContas:', e.message); }
    return l;
  }
  lerMundo(chave) { try { const r = this.db.prepare('SELECT valor FROM mundo WHERE chave = ?').get(chave); return r ? JSON.parse(r.valor) : null; } catch { return null; } }
  // cópia inteira do banco antes de uma mudança grande, em dados/copias/antes-<chave>.db (fora do rodízio: nunca é apagada)
  copiaAntes(chave) {
    const copia = path.join(this.pasta, 'copias', `antes-${chave}.db`);
    fs.mkdirSync(path.dirname(copia), { recursive: true });
    if (!fs.existsSync(copia)) this.db.prepare('VACUUM INTO ?').run(copia);
    return path.basename(copia);
  }
  apagarMundo(chave) { this.db.prepare('DELETE FROM mundo WHERE chave = ?').run(chave); }
  // saves de recrutas sem clã (André 2026-11-24, "Resetar partida"): 'npc:rc...' que nenhum clã guarda mais. Fica o de quem
  // está em algum clã gravado nas contas (jogadores offline) ou em vivos (o que o mundo tem agora). Devolve quantos apagou.
  limparRecrutasOrfaos(vivos = new Set()) {
    const fica = new Set(vivos);
    for (const c of this.q.todasContas.all()) { try { for (const m of JSON.parse(c.progresso || 'null')?.cla?.m || []) if (m?.id) fica.add(String(m.id)); } catch { /* progresso estragado: não conta */ } }
    let n = 0;
    for (const { chave } of this.db.prepare("SELECT chave FROM mundo WHERE chave LIKE 'npc:rc%'").all()) if (!fica.has(chave.slice(4))) { this.apagarMundo(chave); n++; }
    return n;
  }
  gravarMundo(chave, valor) { this.db.prepare('INSERT INTO mundo (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor').run(chave, JSON.stringify(valor)); }
  lotes() { return this.q.lotes.all().map(linhaLote); }
  lote(id) { const l = this.q.lote.get(id); return l ? linhaLote(l) : null; }
  loteDoDono(dono) { const l = this.q.loteDoDono.get(dono); return l ? linhaLote(l) : null; }
  // compra: o jogador não tem outro terreno e o pedaço (ret) não encosta no de ninguém (vale entre salas diferentes
  // do servidor). retDe(linha) diz o retângulo de um terreno guardado (Terras: dados.ret; lotes antigos: o chão de antes)
  reservarLote(id, dono, nome, ret, retDe) {
    const outro = this.q.loteDoDono.get(dono);
    if (outro && outro.id !== id) return false;
    const l = this.q.lote.get(id);
    if (l?.dono && l.dono !== dono) return false;
    if (ret && retDe) {
      for (const o of this.lotes()) {
        if (!o.dono || o.id === id) continue;
        const r = retDe(o);
        if (r && ret.x0 < r.x1 && r.x0 < ret.x1 && ret.z0 < r.z1 && r.z0 < ret.z1) return false;
      }
    }
    this.q.gravarLote.run(id, dono, nome, JSON.stringify({ ret: ret || undefined, pecas: [], horta: {}, prox: 1 }), Date.now());
    return true;
  }
  salvarLote({ id, dono, nome, dados }) { this.q.gravarLote.run(id, dono, nome || '', JSON.stringify(dados || {}), Date.now()); }

  // Cópia de segurança uma vez por dia em dados/copias (guarda as últimas 30)
  // André 2026-11-24 (11:49 de Brasília): apertou "Dispensar" no recruta achando que era sair do time. Roda uma vez só:
  // quem foi dispensado hoje entre 09:00 e 11:55 de Brasília volta para o clã de quem dispensou. O registro (aparência,
  // ficha, função) vem da cópia de segurança mais nova que ainda tinha ele (pasta copias/); sem cópia, monta pelo save
  // e pelo histórico do clã. O save dele ('npc:' + id: nível, mochila, equipamento, ouro) nunca saiu do banco.
  devolverDispensados(de = Date.UTC(2026, 10, 24, 12), ate = Date.UTC(2026, 10, 24, 14, 55), CHAVE = 'devolver_dispensado_2026_11_24') {
    if (this.lerMundo(CHAVE)) return 0;
    const pasta = path.join(this.pasta, 'copias');
    let arqs = []; try { arqs = fs.readdirSync(pasta).filter((f) => /^(contas|marco)-.*\.db$/.test(f)).sort((a, b) => (a[0] === b[0] ? b.localeCompare(a) : a[0] === 'c' ? -1 : 1)); } catch { /* sem cópias */ }
    const bancos = new Map(), daCopia = (arq, id) => {
      try {
        if (!bancos.has(arq)) bancos.set(arq, new DatabaseSync(path.join(pasta, arq), { readOnly: true }));
        return JSON.parse(bancos.get(arq).prepare('SELECT progresso FROM contas WHERE id = ?').get(id)?.progresso || 'null');
      } catch { return null; }
    };
    const todas = this.q.todasContas.all(), emCla = new Set(), voltaram = [];
    for (const c of todas) { try { for (const m of JSON.parse(c.progresso || 'null')?.cla?.m || []) if (m?.id) emCla.add(String(m.id)); } catch { /* estragado */ } }
    let saves = null; // 'npc:rc...' (só se precisar montar sem cópia)
    for (const c of todas) {
      let prog; try { prog = JSON.parse(c.progresso || 'null'); } catch { continue; }
      const cla = prog?.cla; if (!cla || !Array.isArray(cla.m) || !Array.isArray(cla.log)) continue;
      let mudou = false;
      for (const L of cla.log) {
        if (!(L?.t >= de && L.t <= ate) || typeof L.txt !== 'string' || !L.txt.startsWith('Dispensou ')) continue;
        const nome = L.txt.slice(10);
        if (cla.m.some((o) => o.nome === nome)) continue;
        let r = null;
        for (const arq of arqs) { r = (daCopia(arq, c.id)?.cla?.m || []).find((o) => o?.nome === nome && !emCla.has(o.id)); if (r) break; }
        if (!r) { // sem cópia: o save órfão gravado na hora da dispensa, amigo desta conta
          saves ||= this.db.prepare("SELECT chave, valor FROM mundo WHERE chave LIKE 'npc:rc%'").all();
          const cand = saves.map((o) => { try { return { id: o.chave.slice(4), d: JSON.parse(o.valor) }; } catch { return null; } })
            .filter((o) => o && !emCla.has(o.id) && o.d?.prog && (o.d.amizades?.['c' + c.id] != null || o.d.amigosDe?.['c' + c.id]) && Math.abs((o.d.t || 0) - L.t) < 10 * 60e3)
            .sort((a, b) => Math.abs(a.d.t - L.t) - Math.abs(b.d.t - L.t));
          if (cand.length) {
            const H = [...cla.log].reverse().find((o) => typeof o?.txt === 'string' && o.txt.startsWith(`Contratou ${nome} (`)), T = H && CLA.tiers.find((x) => H.txt.includes(`(${x.nome} Nv`));
            const nv0 = +(H?.txt.match(/Nv (\d+)\)/)?.[1]) || 1;
            const g = CLA.nomes.m.includes(nome.split(' ')[0]) ? 'm' : 'f';
            let h = [...cand[0].id].reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) >>> 0, 7); const sor = (l) => { h = (h * 1103515245 + 12345) >>> 0; return l[h % l.length]; };
            const K = CLA.cores, ap = { cabelo: sor(K.cabelo), olhos: sor(K.olhos), pele: sor(K.pele), roupa: sor(K.roupa), calca: sor(K.calca), altura: 1, penteado: sor(CLA.penteados[g]) }; // a cara não ficou em lugar nenhum: sorteada pelo id
            r = { id: cand[0].id, nome, g, tier: T?.id || 'recruta', ap, nv0, nv: cand[0].d.prog.nivel | 0 || nv0, desde: H?.t || L.t };
          }
        }
        if (!r) { console.log(`Devolver dispensado: ${nome} (conta ${c.id}) sem registro para voltar`); continue; }
        const salvo = this.lerMundo('npc:' + r.id); if (salvo?.prog?.nivel) r.nv = salvo.prog.nivel | 0;
        r = { ...r }; delete r.pos; delete r.dev;
        if (cla.m.length < (cla.nv || 1)) cla.m.push(r);
        else cla.disp = [...(Array.isArray(cla.disp) ? cla.disp : []), { r, ate: Date.now() + 24 * 3600e3 }]; // sem vaga: 24 h para chamar de volta
        cla.log.push({ t: Date.now(), txt: `${nome} voltou (dispensa sem querer)`, v: 0 });
        emCla.add(r.id); voltaram.push(`${nome} (conta ${c.id})`); mudou = true;
      }
      if (mudou) this.q.progresso.run(JSON.stringify(progressoValido(prog)), c.id);
    }
    for (const b of bancos.values()) try { b.close(); } catch { /* já fechado */ }
    this.gravarMundo(CHAVE, { t: Date.now(), voltaram });
    console.log(`Devolver dispensado: ${voltaram.length ? voltaram.join(', ') : 'ninguém'}`);
    return voltaram.length;
  }
  // Clãs bot (André 2026-12-01: "recupera os bots de todos os clãs que perderam... dessa semana"): os líderes zeraram o
  // ouro e os recrutas iam embora na hora sem salário. Uma vez só, ao subir: quem estava num clã bot em alguma cópia de
  // segurança dos últimos `dias` dias e hoje não está em clã nenhum volta para o mesmo clã (registro da cópia mais nova;
  // nível, mochila e equipamento são o save 'npc:' + id, que fica no banco). Sem dívida. O carregarClasNpc corta o que
  // passar das vagas do clã.
  devolverRecrutasNpc(dias = 7, CHAVE = 'devolver_recrutas_npc_2026_12_01') {
    if (this.lerMundo(CHAVE)) return 0;
    const atual = this.lerMundo('clas_npc'); if (!atual || typeof atual !== 'object') { this.gravarMundo(CHAVE, { t: Date.now(), voltaram: [] }); return 0; }
    const pasta = path.join(this.pasta, 'copias'), desde = new Date(Date.now() - dias * 86400e3).toISOString().slice(0, 10);
    let arqs = []; try { arqs = fs.readdirSync(pasta).filter((f) => /^contas-\d{4}-\d\d-\d\d\.db$/.test(f) && f.slice(7, 17) >= desde).sort().reverse(); } catch { /* sem cópias */ }
    const emCla = new Set();
    for (const e of Object.values(atual)) for (const m of Array.isArray(e?.m) ? e.m : []) if (m?.id) emCla.add(String(m.id));
    for (const c of this.q.todasContas.all()) { try { for (const m of JSON.parse(c.progresso || 'null')?.cla?.m || []) if (m?.id) emCla.add(String(m.id)); } catch { /* estragado */ } }
    const voltaram = [];
    for (const arq of arqs) {
      let velho = null;
      try { const b = new DatabaseSync(path.join(pasta, arq), { readOnly: true }); try { velho = JSON.parse(b.prepare('SELECT valor FROM mundo WHERE chave = ?').get('clas_npc')?.valor || 'null'); } finally { b.close(); } } catch { continue; }
      for (const [id, e] of Object.entries(velho || {})) {
        const E = atual[id]; if (!E || !Array.isArray(E.m) || !Array.isArray(e?.m)) continue;
        for (const m of e.m) {
          if (!m?.id || emCla.has(String(m.id))) continue;
          const r = { ...m }; delete r.dev; delete r.pos;
          const salvo = this.lerMundo('npc:' + r.id); if (salvo?.prog?.nivel) r.nv = salvo.prog.nivel | 0;
          E.m.push(r); emCla.add(String(r.id)); voltaram.push(`${r.nome} (${id})`);
        }
      }
    }
    if (voltaram.length) this.gravarMundo('clas_npc', atual);
    this.gravarMundo(CHAVE, { t: Date.now(), voltaram });
    console.log(`Devolver recrutas dos clãs bot: ${voltaram.length ? voltaram.join(', ') : 'ninguém'}`);
    return voltaram.length;
  }
  // Recruta contratado com o candidato errado (André 2026-11-24: "minha filha chamou Flora Brasa e virou Bento Fogo"):
  // o servidor jogava fora o candidato escolhido (esc) e sorteava outro. Uma vez só, ao subir: o recruta com o nome
  // errado volta a ser o escolhido (nome e sexo); id, nível, mochila e o resto ficam iguais.
  corrigirRecruta(trocas = [{ de: 'Bento Fogo', para: 'Flora Brasa', g: 'f', cla: 'Seul' }], CHAVE = 'corrigir_recruta_2026_11_24') {
    if (this.lerMundo(CHAVE)) return 0;
    const feitos = [];
    for (const c of this.q.todasContas.all()) {
      let prog; try { prog = JSON.parse(c.progresso || 'null'); } catch { continue; }
      const cla = prog?.cla; if (!cla || !Array.isArray(cla.m)) continue;
      let mudou = false;
      for (const T of trocas) {
        if (T.cla && cla.n !== T.cla) continue;
        const m = cla.m.find((o) => o?.nome === T.de); if (!m) continue;
        m.nome = T.para; m.g = T.g;
        if (m.ap && !CLA.penteados[T.g].includes(m.ap.penteado)) m.ap.penteado = null;
        (cla.log ||= []).push({ t: Date.now(), txt: `${T.de} agora é ${T.para} (nome corrigido)`, v: 0 });
        feitos.push(`${T.de} -> ${T.para} (conta ${c.id})`); mudou = true;
      }
      if (mudou) this.q.progresso.run(JSON.stringify(progressoValido(prog)), c.id);
    }
    this.gravarMundo(CHAVE, { t: Date.now(), feitos });
    console.log(`Corrigir recruta: ${feitos.length ? feitos.join(', ') : 'ninguém'}`);
    return feitos.length;
  }
  // Nome único (André 2026-12-08: "um nome só... se algum nome estiver igual, refazer... nos próximos nunca repetir"). Uma vez
  // só, ao subir (antes de o mundo carregar os clãs bot): todo recruta, de clã de jogador ou de clã bot, com nome composto
  // ("Otto Escudo", "Alma Ferro") ou repetido ganha UM nome que ninguém usa, do mesmo sexo. id, nível, mochila e o resto ficam.
  // Quem já tem um nome só e único fica com ele (o 1º a aparecer fica; o repetido depois troca).
  nomeUnicoRecrutas(CHAVE = 'nome_unico_recrutas_2026_12_08') {
    if (this.lerMundo(CHAVE)) return 0;
    const usados = nomesFixosBots(), feitos = [];
    const contas = this.db.prepare('SELECT id, nome, progresso FROM contas').all().map((c) => { let prog = null; try { prog = JSON.parse(c.progresso || 'null'); } catch { /* estragado */ } return { c, prog }; });
    for (const { c } of contas) marcarNome(usados, c.nome); // os heróis dos jogadores
    const npc = this.lerMundo('clas_npc');
    // todos os recrutas, na ordem: clãs bot e depois os clãs dos jogadores (membros e dispensados que ainda podem voltar)
    const todos = [];
    for (const [cid, E] of Object.entries(npc && typeof npc === 'object' ? npc : {})) for (const m of Array.isArray(E?.m) ? E.m : []) if (m && typeof m === 'object') todos.push({ m, onde: `clã bot ${cid}` });
    for (const x of contas) {
      const cla = x.prog?.cla; if (!cla) continue;
      for (const m of Array.isArray(cla.m) ? cla.m : []) if (m && typeof m === 'object') todos.push({ m, onde: `conta ${x.c.id}`, x, cla });
      for (const d of Array.isArray(cla.disp) ? cla.disp : []) if (d?.r && typeof d.r === 'object') todos.push({ m: d.r, onde: `conta ${x.c.id} (dispensado)`, x });
    }
    const trocar = [];
    for (const t of todos) { // 1ª volta: quem já está certo segura o nome
      if (nomeSimples(t.m.nome) && !usados.has(chaveNome(t.m.nome))) marcarNome(usados, t.m.nome); else trocar.push(t);
    }
    const mudaram = new Set();
    let mudouNpc = false;
    for (const t of trocar) {
      const de = t.m.nome, para = nomeUnico(t.m.g, Math.random, usados);
      t.m.nome = para; feitos.push(`${de} -> ${para} (${t.onde})`);
      if (t.cla) (t.cla.log ||= []).push({ t: Date.now(), txt: `${de} agora se chama ${para}`, v: 0 });
      if (t.x) mudaram.add(t.x); else mudouNpc = true;
    }
    for (const x of mudaram) this.q.progresso.run(JSON.stringify(progressoValido(x.prog)), x.c.id);
    if (mudouNpc) this.gravarMundo('clas_npc', npc);
    this.gravarMundo(CHAVE, { t: Date.now(), feitos });
    console.log(`Nome único dos recrutas: ${feitos.length ? feitos.join(', ') : 'ninguém'}`);
    return feitos.length;
  }
  // os nomes em uso nas contas (heróis e recrutas de todos os clãs de jogador, online ou não), para o recruta novo nunca
  // repetir (sim.nomesContas, shared/cla.js nomesEmUso). Lê o banco no máximo a cada 30 s (contratar é raro).
  nomesEmUso() {
    if (this._nomes && Date.now() - this._nomes.t < 30e3) return this._nomes.l;
    const l = [];
    for (const c of this.db.prepare('SELECT nome, progresso FROM contas').all()) {
      l.push(c.nome);
      let cla = null; try { cla = JSON.parse(c.progresso || 'null')?.cla; } catch { /* estragado */ }
      for (const m of Array.isArray(cla?.m) ? cla.m : []) l.push(m?.nome);
      for (const d of Array.isArray(cla?.disp) ? cla.disp : []) l.push(d?.r?.nome);
    }
    this._nomes = { t: Date.now(), l };
    return l;
  }
  copiar() {
    try {
      this.q.limpar.run(Date.now());
      const pasta = path.join(this.pasta, 'copias');
      fs.mkdirSync(pasta, { recursive: true });
      for (const m of MARCOS) {
        const marco = path.join(pasta, `marco-${m}.db`);
        if (!fs.existsSync(marco)) this.db.prepare('VACUUM INTO ?').run(marco);
      }
      const arq = path.join(pasta, `contas-${hoje()}.db`);
      if (fs.existsSync(arq)) return;
      this.db.prepare('VACUUM INTO ?').run(arq);
      const velhas = fs.readdirSync(pasta).filter((f) => /^contas-.*\.db$/.test(f)).sort().slice(0, -COPIAS_GUARDADAS);
      for (const f of velhas) fs.unlinkSync(path.join(pasta, f));
    } catch (e) { console.error('Falha na cópia de segurança das contas:', e.message); }
  }
}

function linhaLote(l) {
  let dados = {};
  try { dados = l.dados ? JSON.parse(l.dados) : {}; } catch { /* estragado: lote vazio */ }
  return { id: l.id, dono: l.dono || null, nome: l.nome || '', dados };
}

// O que o jogo (e o próprio jogador) pode ver da conta
function publica(c) {
  let build = null;
  try { build = c.build ? JSON.parse(c.build) : null; } catch { /* build antiga inválida: usa a padrão */ }
  let aparencia = null;
  try { aparencia = c.aparencia ? aparenciaValida(JSON.parse(c.aparencia)) : null; } catch { /* inválida: usa a padrão */ }
  let progresso = null;
  try { progresso = c.progresso ? progressoValido(JSON.parse(c.progresso)) : null; } catch { /* inválido: começa do nível 1 */ }
  return { id: c.id, nome: c.nome, visual: c.visual, aparencia, build: buildValida(build) ? build : null, progresso, testador: testador(c.email), ...(String(c.google).startsWith('robo:') ? { robo: true } : {}), ...(c.google === ROBO.google || c.google === ROBO_MAGO.google ? { combateTeste: c.google === ROBO_MAGO.google ? 'mago' : 'guerreiro' } : {}) }; // o robô de testes (e o mago, 2026-11-28) joga no combate de teste (André 2026-11-27); diz qual dos dois é, para o upgrade de um só (COMBATE_TESTE.upgrade.so, 2026-12-01)
}
