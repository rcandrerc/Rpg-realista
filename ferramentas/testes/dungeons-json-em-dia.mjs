// O app desenha as dungeons com godot-prototipo/dados/dungeons.json (gravado à mão por client/exportar-godot/mundo.mjs);
// o servidor usa shared/dungeon.js. André 2026-12-14 (Fenda do Warrok "chão com obstáculo invisível", atravessou a
// parede): o #1454 encurtou as dungeons em shared/dados.js e o arquivo do app ficou velho; o servidor puxava o herói
// para o chão novo enquanto o app mostrava salas e paredes antigas. Este teste cobra: mudou uma dungeon, rode
// node client/exportar-godot/mundo.mjs e mande o dungeons.json junto.
// Uso: node ferramentas/testes/dungeons-json-em-dia.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import '../../shared/dados.js'; // monta DUNGEONS_GRADE
import { DUNGEONS_GRADE, dungeonParaApp } from '../../shared/dungeon.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const app = JSON.parse(fs.readFileSync(new URL('../../godot-prototipo/dados/dungeons.json', import.meta.url), 'utf8'));
const iguais = (a, b) => a.length === b.length && Buffer.compare(a, b) === 0;
ok(app.length === DUNGEONS_GRADE.length, `o app tem as ${DUNGEONS_GRADE.length} dungeons`);
for (const D of DUNGEONS_GRADE) {
  const A = app.find((x) => x.id === D.id), o = dungeonParaApp(D);
  if (!A) { ok(false, `${D.id}: está no dungeons.json`); continue; }
  const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const msg = `${D.id}: dungeons.json igual ao servidor (rode node client/exportar-godot/mundo.mjs)`;
  ok(A.nos?.length === o.nos.length && JSON.stringify(A.nos) === JSON.stringify(o.nos)
    && iguais(zlib.gunzipSync(Buffer.from(A.chao, 'base64')), bytes(o.chao))
    && iguais(zlib.gunzipSync(Buffer.from(A.teto, 'base64')), bytes(o.teto)), msg);
}
// janela do selo (André 2026-12-14, SELO_JANELA): nível, texto e o baú vão no dungeons.json (info)
{
  const { DUNGEONS } = await import('../../shared/dados.js');
  for (const G of DUNGEONS) {
    const A = app.find((x) => x.id === G.id);
    ok(A?.info && A.info.desc === G.desc && A.info.nivel === G.corrida.nivel && A.info.bau?.length >= 4, `${G.id}: janela do selo (info) em dia no dungeons.json`);
  }
}
