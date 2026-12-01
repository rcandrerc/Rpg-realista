// Olhar o modo leve (2026-12-01): entra no herói da caixa de areia (leve-caixa.mjs) num Chrome sem tela de celular, roda os
// passos de um arquivo e tira fotos. Os passos: `export default async ({ pg, foto, esperar, clicar, estado, log }) => {...}`.
// Uso: node ferramentas/painel/leve-olhar.mjs passos.mjs [--pasta /tmp/caixa-leve] [--saida fotos] [--largura 400 --altura 800]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const pasta = path.resolve(arg('pasta', '/tmp/caixa-leve'));
const { http, sessao, segredo } = JSON.parse(fs.readFileSync(path.join(pasta, 'sessao.json'), 'utf8'));
const SAIDA = path.resolve(arg('saida', 'olhar-fotos')); fs.mkdirSync(SAIDA, { recursive: true });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const nav = await chromium.launch();
const pg = await nav.newPage({ viewport: { width: Number(arg('largura', 400)), height: Number(arg('altura', 800)) }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const erros = [];
pg.on('pageerror', (e) => { erros.push(e.message); log('ERRO NA PÁGINA', e.message); });
pg.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource|gis is not/.test(m.text())) { erros.push(m.text()); log('console', m.text().slice(0, 200)); } });
await pg.goto(`${http}/painel.html`);
await pg.evaluate((s) => localStorage.setItem('sessao', s), sessao);
await pg.reload(); await esperar(2000);
const clicar = async (sel, ms = 3000) => { try { await pg.locator(sel).first().click({ timeout: ms }); return true; } catch { return false; } };
const foto = async (nome) => { await pg.screenshot({ path: path.join(SAIDA, nome + '.png') }); log('foto', nome); };
let seq = 0;
const estado = async () => { const r = await (await fetch(`${http}/teste/gemeos?teste=${segredo}&desde=${seq}`)).json(); for (const e of r.eventos) seq = Math.max(seq, e.s); return r; };
await clicar('[data-aba=jogar]'); await esperar(600);
await clicar('text=Entrar no mundo', 8000); await esperar(3000);
await clicar('.janelaLeve button:has-text("Entendi")', 1500); await esperar(400);
const passos = (await import(pathToFileURL(path.resolve(process.argv[2])).href)).default;
try { await passos({ pg, foto, esperar, clicar, estado, log, http }); } catch (e) { log('passos deram erro:', e.message); }
if (erros.length) log('ERROS:', erros.join(' | '));
await nav.close();
