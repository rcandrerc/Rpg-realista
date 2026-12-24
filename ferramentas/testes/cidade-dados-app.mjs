// Os dados da cidade que o app lê (godot-prototipo/dados/habilidades.json, feito por client/exportar-godot/mundo.mjs):
// a limpeza da base antiga (#1627) tirou a flag CIDADE.semBase e o export parou de mandar CIDADE.governador; sem ele o
// app escondia as abas Clã/Cidade do menu, o Intendente e a Casa do Governador por dentro. Sem rede.
// Uso: node ferramentas/testes/cidade-dados-app.mjs
import fs from 'node:fs';
import { CIDADE } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const D = JSON.parse(fs.readFileSync(new URL('../../godot-prototipo/dados/habilidades.json', import.meta.url))).cidade;
ok(D && D.governador && D.governador.m === CIDADE.governador.m && D.governador.dentro, 'o app recebe CIDADE.governador (painel da cidade, Intendente, casa por dentro)');
ok(D && Array.isArray(D.eras) && D.eras.length === CIDADE.eras.length, 'e as Eras');
// o giro de cada prédio no app tem de ser o do servidor (24/12: a forja passou a girar no servidor, mas o app seguia com semGiro porque o export não foi refeito)
for (const [k, T] of Object.entries(CIDADE.predios)) ok(!!D.predios[k]?.semGiro === !!T.semGiro, `${k}: o app e o servidor concordam se o prédio gira`);
