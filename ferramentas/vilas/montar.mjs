// Monta as casas e os enfeites das mini vilas do mundo grande (história v2, Entrega 3) num só modelo:
// godot-prototipo/vilas3d/vilas.glb. Cada casa é um nó com o nome dela (casa_reboco_4x4, forja, comercio...) feito das
// peças do Medieval Village MegaKit (paredes de reboco e enxaimel, pedra, telhado de telha, chaminé, porta, janela com
// postigo) e os enfeites do Fantasy Props MegaKit (barril, caixote, banca, estandarte, bigorna...). Os dois são CC0
// (Quaternius) e estão no repositório New-Game-Anime-fontes. Um modelo só: as texturas vão uma vez para o celular.
// O jogo é toon: fica só a cor (sem normal nem rugosidade) e as texturas descem para 1024.
// Uso: FONTES=/caminho/New-Game-Anime-fontes node ferramentas/vilas/montar.mjs
//      (precisa de: npm i --no-save @gltf-transform/core @gltf-transform/functions; python3 com Pillow)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { NodeIO, Document, PropertyType } from '@gltf-transform/core';
import { mergeDocuments, dedup, prune, join, unpartition, weld, transformMesh, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { CASAS_VILA, ENFEITES_VILA, CIDADE_AURORA, RIO_CLARO, LOJAS, CIDADE_PREDIOS, VILA_RUSTICA, PALHA } from './pecas.mjs';

const FONTES = process.env.FONTES || path.resolve('../New-Game-Anime-fontes');
const AQUI = path.dirname(new URL(import.meta.url).pathname);
const SAIDA = path.join(AQUI, '..', '..', 'godot-prototipo', 'vilas3d');
const VIL = path.join(FONTES, 'pacotes_cc0/Medieval_Village_MegaKit/Medieval Village MegaKit[Standard]/glTF/');
const PROPS = path.join(FONTES, 'pacotes_cc0/Fantasy_Props_MegaKit/Exports/glTF/');
await MeshoptSimplifier.ready;
const io = new NodeIO();
const alvo = new Document();
alvo.createBuffer();
const cena = alvo.createScene('vilas');

// Aurora viva: materiais próprios da cidade de pedra branca (a mesma textura do kit, clareada ou tingida aqui) e os
// das peças feitas aqui (cristal, água, vidro aceso). vilas_mundo.gd acha Vidro_Aurora, Cristal_Aurora e Agua_Aurora
// pelo nome e acende depois do fim da história.
const tmpTex = fs.mkdtempSync(path.join(os.tmpdir(), 'aurora-'));
function tingir(arquivo, conta) { // conta em Python sobre r, g, b (0-255) -> (r, g, b)
  const ent = path.join(VIL, arquivo), sai = path.join(tmpTex, arquivo.replace('.png', '_aurora.png'));
  execFileSync('python3', ['-c', `from PIL import Image\nim=Image.open(r'${ent}').convert('RGB')\nif max(im.size)>1024: im=im.resize((1024,1024), Image.LANCZOS)\npx=im.load()\nfor y in range(im.size[1]):\n  for x in range(im.size[0]):\n    r,g,b=px[x,y]\n    ${conta}\n    px[x,y]=(max(0,min(255,int(R))),max(0,min(255,int(G))),max(0,min(255,int(B))))\nim.save(r'${sai}')`]);
  return fs.readFileSync(sai);
}
const MAT_AURORA = {}; // nome do material do kit -> material da cidade
const MAT_VELHA = {}; // vila inicial rústica: nome do material -> o mesmo envelhecido (só nos modelos de VILA_RUSTICA)
{
  const tex = (nome, buf) => alvo.createTexture(nome).setImage(buf).setMimeType('image/png');
  const comTex = (nome, t) => alvo.createMaterial(nome).setBaseColorTexture(t).setDoubleSided(true);
  const branca = tex('T_PedraBranca', tingir('T_Brick_BaseColor.png', 'R=255-(255-r)*0.40; G=255-(255-g)*0.40; B=255-(255-b)*0.36'));
  MAT_AURORA.MI_UnevenBrick = comTex('PedraBranca_Aurora', branca);
  MAT_AURORA.MI_Brick = comTex('Calcada_Aurora', tex('T_CalcadaBranca', tingir('T_Brick_BaseColor.png', 'R=255-(255-r)*0.52; G=255-(255-g)*0.52; B=255-(255-b)*0.48')));
  MAT_AURORA.MI_RockTrim = comTex('Cantaria_Aurora', tex('T_CantariaBranca', tingir('T_RockTrim_BaseColor.png', 'R=255-(255-r)*0.45; G=255-(255-g)*0.45; B=255-(255-b)*0.42')));
  MAT_AURORA.MI_Plaster = comTex('Reboco_Aurora', tex('T_RebocoBranco', tingir('T_Plaster_BaseColor.png', 'R=255-(255-r)*0.30; G=255-(255-g)*0.30; B=255-(255-b)*0.28')));
  MAT_AURORA.MI_RoundTiles = comTex('Ardosia_Aurora', tex('T_ArdosiaAzul', tingir('T_RoundTiles_BaseColor.png', 'L=0.3*r+0.59*g+0.11*b; R=L*0.62+18; G=L*0.80+26; B=L*1.12+40')));
  const cor = (nome, c) => alvo.createMaterial(nome).setBaseColorFactor(c).setDoubleSided(true);
  MAT_AURORA.MI_WindowGlass = cor('Vidro_Aurora', [0.13, 0.15, 0.22, 1]);
  MAT_AURORA['@cristal'] = cor('Cristal_Aurora', [0.55, 0.62, 0.78, 1]);
  MAT_AURORA['@agua'] = cor('Agua_Aurora', [0.22, 0.36, 0.48, 1]);
  MAT_AURORA['@ferro'] = cor('Ferro_Aurora', [0.16, 0.16, 0.18, 1]);
  // Rio Claro (Casa do Comércio grande): o balcão de madeira, os tapetes e a placa com o nome da casa
  MAT_AURORA['@madeira'] = comTex('Balcao_Madeira', tex('T_Balcao', fs.readFileSync(path.join(VIL, 'T_WoodTrim_BaseColor.png'))));
  MAT_AURORA['@pedra'] = comTex('Pedra_Canto', tex('T_PedraCanto', fs.readFileSync(path.join(VIL, 'T_UnevenBrick_BaseColor.png'))));
  const lin = (c) => c.map((v, i) => (i === 3 ? v : v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); // a cor como se vê (sRGB) -> glTF (linear)
  MAT_AURORA['@tampo'] = cor('Balcao_Tampo', lin([0.29, 0.17, 0.09, 1]));
  MAT_AURORA['@vermelho'] = cor('Tapete_Vermelho', lin([0.48, 0.12, 0.12, 1]));
  MAT_AURORA['@vinho'] = cor('Tapete_Vinho', lin([0.35, 0.16, 0.23, 1]));
  MAT_AURORA['@roxo'] = cor('Tapete_Roxo', lin([0.24, 0.16, 0.36, 1]));
  MAT_AURORA['@ferro_rio'] = cor('Ferro_Rio', lin([0.17, 0.16, 0.15, 1])); // ferro escuro dos lampiões
  MAT_AURORA['@vidro_rio'] = cor('Vidro_Rio', lin([0.92, 0.78, 0.5, 1])); // vidro das lanternas do Rio Claro (acende de noite)
  MAT_AURORA['@ouro'] = cor('Tapete_Ouro', lin([0.79, 0.64, 0.23, 1]));
  MAT_AURORA['@papel'] = cor('Papel_Guilda', lin([0.88, 0.82, 0.68, 1])); // contratos presos no quadro da guilda
  const placa = path.join(tmpTex, 'placa.png'); // a placa: madeira escura, moldura e letras douradas (fonte DejaVu Serif, livre)
  execFileSync('python3', ['-c', `from PIL import Image, ImageDraw, ImageFont\nim=Image.new('RGB',(1024,256),(58,36,20))\nd=ImageDraw.Draw(im)\nd.rectangle([12,12,1011,243],outline=(201,162,58),width=14)\nf=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',86)\nt='CASA DO COMÉRCIO'\nw=d.textlength(t,font=f)\nd.text(((1024-w)/2,74),t,fill=(232,195,90),font=f)\nim.save(r'${placa}')`]);
  MAT_AURORA['@placa'] = comTex('Placa_Comercio', tex('T_PlacaComercio', fs.readFileSync(placa)));
  // a tabuleta das lojas das vilas (2026-11-27): madeira escura, moldura dourada, bolsa e pilhas de moedas, sem letra
  const placaLoja = path.join(tmpTex, 'placa_loja.png');
  execFileSync('python3', ['-c', `from PIL import Image, ImageDraw\nim=Image.new('RGB',(512,128),(58,36,20))\nd=ImageDraw.Draw(im)\nd.rectangle([6,6,505,121],outline=(201,162,58),width=8)\nfor x in range(30,490,40):\n  d.line([(x,16),(x,112)],fill=(66,42,24),width=3)\nd.ellipse([214,44,298,112],fill=(150,96,48),outline=(90,55,25),width=4)\nd.polygon([(236,48),(276,48),(290,22),(222,22)],fill=(150,96,48),outline=(90,55,25))\nd.rectangle([232,42,280,52],fill=(201,162,58))\nfor cx in (110,402):\n  for k in range(4):\n    y=96-k*14\n    d.ellipse([cx-30,y-10,cx+30,y+10],fill=(232,195,90),outline=(150,110,30),width=3)\nim.save(r'${placaLoja}')`]);
  MAT_AURORA['@placa_loja'] = comTex('Placa_Loja', tex('T_PlacaLoja', fs.readFileSync(placaLoja)));
  // a tabuleta da Taverna da cidade (André 2026-12-19): madeira escura, moldura dourada e a caneca de cerveja com espuma, sem letra
  const placaTaverna = path.join(tmpTex, 'placa_taverna.png');
  execFileSync('python3', ['-c', `from PIL import Image, ImageDraw\nim=Image.new('RGB',(512,512),(58,36,20))\nd=ImageDraw.Draw(im)\nd.rectangle([8,8,503,503],outline=(201,162,58),width=14)\nfor x in range(40,480,44):\n  d.line([(x,22),(x,490)],fill=(66,42,24),width=3)\nd.rounded_rectangle([150,170,330,430],radius=18,fill=(176,112,52),outline=(90,55,25),width=8)\nfor x in (196,240,284):\n  d.line([(x,190),(x,410)],fill=(140,86,38),width=6)\nd.rectangle([142,180,338,200],fill=(150,150,160))\nd.rectangle([142,396,338,416],fill=(150,150,160))\nd.arc([290,220,410,370],-90,90,fill=(90,55,25),width=26)\nfor cx,cy,r in ((175,160,38),(225,140,46),(280,150,42),(320,172,30),(200,185,30),(260,182,34)):\n  d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=(246,240,222))\nim.save(r'${placaTaverna}')`]);
  MAT_AURORA['@placa_taverna'] = comTex('Placa_Taverna', tex('T_PlacaTaverna', fs.readFileSync(placaTaverna)));
  // a tabuleta da Ferraria da cidade (André 2026-12-19): a mesma madeira e moldura, a bigorna e o martelo, sem letra
  const placaFerraria = path.join(tmpTex, 'placa_ferraria.png');
  execFileSync('python3', ['-c', `from PIL import Image, ImageDraw\nim=Image.new('RGB',(512,512),(58,36,20))\nd=ImageDraw.Draw(im)\nd.rectangle([8,8,503,503],outline=(201,162,58),width=14)\nfor x in range(40,480,44):\n  d.line([(x,22),(x,490)],fill=(66,42,24),width=3)\nd.polygon([(90,250),(150,215),(420,215),(420,275),(330,290),(300,330),(210,330),(185,290),(120,280)],fill=(120,124,132),outline=(40,40,46))\nd.rectangle([215,330,295,380],fill=(100,104,112))\nd.rectangle([170,380,340,410],fill=(100,104,112),outline=(40,40,46))\nd.line([(260,90),(390,200)],fill=(150,96,44),width=18)\nd.polygon([(220,60),(290,70),(282,130),(212,120)],fill=(150,150,160),outline=(40,40,46))\nfor cx,cy in ((150,190),(185,165),(120,170)):\n  d.ellipse([cx-9,cy-9,cx+9,cy+9],fill=(255,170,60))\nim.save(r'${placaFerraria}')`]);
  MAT_AURORA['@placa_ferraria'] = comTex('Placa_Ferraria', tex('T_PlacaFerraria', fs.readFileSync(placaFerraria)));
  // vila inicial rústica (André 2026-12-24: "casas de palha"): sapê dourado (palha_textura.py, feita aqui), o reboco
  // e a madeira do kit sem clarear (empena das casas de palha)
  const palha = path.join(tmpTex, 'palha.png');
  execFileSync('python3', [path.join(AQUI, 'palha_textura.py'), palha]);
  // 3ª rodada (André 2026-12-24: "um pouco mais envelhecidas... precisando de um pouco de manutenção... com mofo,
  // musgo"): a palha, a telha, o reboco e a madeira da vila inicial passam pelo envelhecer.py (manchas e musgo)
  const velha = (arq, modo) => { const sai = path.join(tmpTex, modo + '_velha.jpg'); execFileSync('python3', [path.join(AQUI, 'envelhecer.py'), arq, sai, modo]); return fs.readFileSync(sai); };
  const texJ = (nome, buf) => alvo.createTexture(nome).setImage(buf).setMimeType('image/jpeg');
  MAT_AURORA['@palha'] = comTex('Palha_Sape', texJ('T_PalhaVelha', velha(palha, 'palha')));
  MAT_VELHA.MI_RoundTiles = comTex('Telha_Velha', texJ('T_TelhaVelha', velha(path.join(VIL, 'T_RoundTiles_BaseColor.png'), 'telha')));
  MAT_VELHA.MI_Plaster = MAT_VELHA.Reboco_Empena = comTex('Reboco_Velho', texJ('T_RebocoVelho', velha(path.join(VIL, 'T_Plaster_BaseColor.png'), 'reboco')));
  MAT_VELHA.MI_WoodTrim = MAT_VELHA.Balcao_Madeira = comTex('Madeira_Velha', texJ('T_MadeiraVelha', velha(path.join(VIL, 'T_WoodTrim_BaseColor.png'), 'madeira')));
  // o pano (toldo e roupas): uma textura só, quase branca, com trama e dobras; a cor de cada um vem do material
  const pano = path.join(tmpTex, 'pano.jpg');
  execFileSync('python3', [path.join(AQUI, 'pano_textura.py'), pano]);
  const panoTex = texJ('T_Pano', fs.readFileSync(pano)), corPano = (nome, c) => cor(nome, lin([...c, 1])).setBaseColorTexture(panoTex);
  MAT_AURORA['@pano3'] = corPano('Pano_Azul', [0.4, 0.52, 0.66]); // a roupa azul do varal
  MAT_AURORA['@corda'] = cor('Corda_Varal', lin([0.55, 0.43, 0.28, 1]));
  MAT_AURORA['@pregador'] = cor('Pregador', lin([0.72, 0.55, 0.35, 1])); // os pregadores do varal
  MAT_AURORA['@reboco'] = comTex('Reboco_Empena', tex('T_RebocoEmpena', fs.readFileSync(path.join(VIL, 'T_Plaster_BaseColor.png'))));
  MAT_AURORA['@pano'] = corPano('Pano_Toldo', [0.93, 0.86, 0.7]); // o toldo de lona crua da venda (faixas de dois tons)
  MAT_AURORA['@pano2'] = corPano('Pano_Toldo2', [0.78, 0.66, 0.48]);
  MAT_AURORA['@brasa'] = cor('Brasa_Ferraria', lin([0.95, 0.42, 0.12, 1])); // o carvão aceso do forno da Ferraria
  // o chafariz da Praça da cidade do clã (André 2026-12-21: "o chafariz da praça está feio"): bacia de tijolo do kit,
  // molduras e taças de cantaria clareada e três materiais de água que o jogo troca pelo shader dela (vilas_mundo.gd
  // material_chafariz: Agua_Chafariz parada com reflexo, Queda_Chafariz caindo das taças, Espuma_Chafariz onde a água cai)
  MAT_AURORA['@tijolo'] = comTex('Chafariz_Tijolo', tex('T_ChafarizTijolo', tingir('T_Brick_BaseColor.png', 'R=r*0.98+6; G=g*0.95+2; B=b*0.88')));
  MAT_AURORA['@cantaria'] = comTex('Chafariz_Cantaria', tex('T_ChafarizCantaria', tingir('T_RockTrim_BaseColor.png', 'L=0.3*r+0.59*g+0.11*b; R=(L*0.86+28)*1.0; G=L*0.82+22; B=L*0.74+12')));
  // (textura quase branca de 4 px, com um pixel diferente: sem textura, ou com textura de cor só, o prune tira o UV da
  // malha, e o shader da água precisa dele)
  const branco = tex('T_ChafarizBranco', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAG0lEQVR4nGP49evXfxhg/P//PwMMMDEgARQOAIxIDuif7as/AAAAAElFTkSuQmCC', 'base64'));
  MAT_AURORA['@agua_chafariz'] = cor('Agua_Chafariz', lin([0.16, 0.42, 0.52, 1])).setBaseColorTexture(branco);
  MAT_AURORA['@queda_chafariz'] = cor('Queda_Chafariz', lin([0.7, 0.86, 0.92, 1])).setBaseColorTexture(branco);
  MAT_AURORA['@espuma_chafariz'] = cor('Espuma_Chafariz', lin([0.92, 0.97, 1, 1])).setBaseColorTexture(branco);
}
// pano: a superfície f(u, v) (u e v de 0 a 1) em nu x nv quadros, com a normal lisa (as dobras pegam luz e sombra macias).
// mat(i) = o material da coluna i; uv = [larg, alto] em voltas da textura. A frente é du x dv
function pano(add, mat, f, nu, nv, uv = [1, 1]) {
  const E = 0.004, V = (i, j) => {
    const u = i / nu, v = j / nv, p = f(u, v), a = f(u - E, v), b = f(u + E, v), c = f(u, v - E), d = f(u, v + E);
    const U = b.map((q, k) => q - a[k]), W = d.map((q, k) => q - c[k]), n = [U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]], l = Math.hypot(...n) || 1;
    return [p, [u * uv[0], v * uv[1]], n.map((q) => q / l)];
  };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const A = V(i, j), B = V(i + 1, j), C = V(i + 1, j + 1), D = V(i, j + 1), m = typeof mat === 'function' ? mat(i) : mat;
    add(m, A, B, C); add(m, A, C, D);
  }
}
// caixa de 1 x 1 x 1 (chão em y = 0, meio em x e z) com a textura inteira em cada face (a escala da peça dá o tamanho)
function caixa(add, mat, frente = mat) {
  const F = [[[0, 0, 1], frente], [[0, 0, -1], mat], [[1, 0, 0], mat], [[-1, 0, 0], mat], [[0, 1, 0], mat], [[0, -1, 0], mat]];
  for (const [[nx, ny, nz], m] of F) {
    // dois eixos da face (u para a direita de quem olha de fora, v para cima)
    const u = ny ? [1, 0, 0] : [nz || -0, 0, -nx], v = ny ? [0, 0, -ny] : [0, 1, 0];
    const c = [nx * 0.5, 0.5 + ny * 0.5, nz * 0.5], P = (a, b) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b];
    const q = [[P(-0.5, -0.5), [0, 1]], [P(0.5, -0.5), [1, 1]], [P(0.5, 0.5), [1, 0]], [P(-0.5, 0.5), [0, 0]]];
    add(m, q[0], q[1], q[2]); add(m, q[0], q[2], q[3]);
  }
}
// peça torneada: o perfil [[r, y], ...] gira em volta do eixo y em n lados. Cada trecho do perfil é [ponto, material]
// (o material do trecho que sai dele). Normal lisa em volta e reta ao longo do perfil (moldura com quina). Textura:
// tijolo = fiadas na altura (y / 2 m) e ~2 m por volta; cantaria = só a faixa lisa do meio da textura do kit;
// água = de cima (o shader faz o resto); queda/espuma = u em volta (voltas inteiras) e v de 0 (começo) a 1 (fim)
function torno(add, perfil, n = 40, voltas = null) {
  let total = 0;
  for (let i = 1; i < perfil.length; i++) total += Math.hypot(perfil[i][0] - perfil[i - 1][0], perfil[i][1] - perfil[i - 1][1]);
  const rMax = Math.max(...perfil.map((q) => q[0]));
  const U = voltas ?? Math.max(1, Math.round(2 * Math.PI * rMax / 2));
  let s0 = 0;
  for (let i = 0; i + 1 < perfil.length; i++) {
    const [r0, y0, m] = perfil[i], [r1, y1] = perfil[i + 1];
    const l = Math.hypot(r1 - r0, y1 - y0), s1 = s0 + l;
    if (l < 1e-6 || !m) { s0 = s1; continue; }
    const nr = (y1 - y0) / l, ny = -(r1 - r0) / l; // normal do trecho no plano do perfil (o perfil anda com a face à esquerda)
    const ponto = (r, y, a) => [Math.sin(a) * r, y, Math.cos(a) * r];
    const uv = (r, y, s, k) => {
      if (m === '@tijolo') return [k / n * U, -y / 2];
      if (m === '@cantaria') return [k / n * U, 0.36 + 0.18 * s / total];
      if (m === '@agua_chafariz') { const a = k / n * 2 * Math.PI; return [0.5 + Math.sin(a) * r / 6, 0.5 + Math.cos(a) * r / 6]; }
      return [k / n * U, s / total];
    };
    for (let k = 0; k < n; k++) {
      const a0 = k / n * 2 * Math.PI, a1 = (k + 1) / n * 2 * Math.PI;
      const N0 = [Math.sin(a0) * nr, ny, Math.cos(a0) * nr], N1 = [Math.sin(a1) * nr, ny, Math.cos(a1) * nr];
      const A = [ponto(r0, y0, a0), uv(r0, y0, s0, k), N0], B = [ponto(r0, y0, a1), uv(r0, y0, s0, k + 1), N1];
      const C = [ponto(r1, y1, a1), uv(r1, y1, s1, k + 1), N1], D = [ponto(r1, y1, a0), uv(r1, y1, s1, k), N0];
      add(m, A, B, C); add(m, A, C, D);
    }
    s0 = s1;
  }
}
// o chafariz da Praça (André 2026-12-21): bacia redonda de tijolo com moldura, pedestal torneado, taça do meio, coluna,
// taça de cima e o pinhão no topo; a água sai em guarda-chuva do pinhão, cai da taça de cima na do meio e da do meio na bacia
function chafariz(add) {
  const T = '@tijolo', C = '@cantaria', A = '@agua_chafariz', Q = '@queda_chafariz', E = '@espuma_chafariz';
  // bacia: rodapé enterrado, parede de tijolo, moldura, borda larga (dá para sentar) e o lado de dentro até a água
  torno(add, [[2.62, -0.3, C], [2.62, 0.1, C], [2.5, 0.16, T], [2.5, 0.5, C], [2.58, 0.55, C], [2.63, 0.62, C], [2.61, 0.69, C], [2.52, 0.72, C],
    [2.3, 0.72, C], [2.25, 0.69, C], [2.23, 0.64, T], [2.23, 0.5, null]], 48);
  torno(add, [[2.24, 0.56, A], [0, 0.56, null]], 48); // a água da bacia
  // pedestal, taça do meio (por baixo, a borda e o lado de dentro)
  torno(add, [[0.64, 0.5, C], [0.64, 0.66, C], [0.52, 0.72, C], [0.42, 0.8, C], [0.33, 0.9, C], [0.3, 1.25, C], [0.37, 1.3, C], [0.37, 1.36, C], [0.3, 1.4, C],
    [0.5, 1.45, C], [0.86, 1.55, C], [1.1, 1.68, C], [1.22, 1.78, C], [1.25, 1.86, C], [1.19, 1.9, C], [1.11, 1.88, C], [1.09, 1.8, null]], 40);
  torno(add, [[1.1, 1.8, A], [0, 1.8, null]], 40);
  // coluna, taça de cima e o pinhão
  torno(add, [[0.33, 1.78, C], [0.26, 1.84, C], [0.2, 1.95, C], [0.17, 2.4, C], [0.23, 2.45, C], [0.23, 2.5, C], [0.18, 2.53, C],
    [0.36, 2.58, C], [0.55, 2.68, C], [0.65, 2.78, C], [0.63, 2.84, C], [0.57, 2.82, C], [0.56, 2.77, null]], 32);
  torno(add, [[0.57, 2.77, A], [0, 2.77, null]], 32);
  torno(add, [[0.15, 2.74, C], [0.13, 2.9, C], [0.18, 2.96, C], [0.16, 3.02, C], [0.09, 3.06, C], [0.12, 3.13, C], [0.13, 3.2, C], [0.09, 3.28, C], [0, 3.32, null]], 16);
  // a água caindo (v de cima para baixo) e a espuma onde ela bate (v de dentro para fora)
  torno(add, [[0.02, 3.3, Q], [0.1, 3.38, Q], [0.2, 3.34, Q], [0.3, 3.16, Q], [0.38, 2.78, null]], 24, 2);
  torno(add, [[0.66, 2.83, Q], [0.75, 2.7, Q], [0.81, 2.4, Q], [0.84, 1.81, null]], 32, 3);
  torno(add, [[1.27, 1.87, Q], [1.37, 1.72, Q], [1.45, 1.3, Q], [1.48, 0.57, null]], 40, 4);
  torno(add, [[0.66, 1.815, E], [1.02, 1.815, null]], 32, 3);
  torno(add, [[1.28, 0.575, E], [1.72, 0.575, null]], 40, 4);
  torno(add, [[0.3, 2.785, E], [0.55, 2.785, null]], 24, 2);
}
// telhado de sapê de duas águas (vila inicial rústica, André 2026-12-24): a casa W x D (a cumeeira corre de frente
// para trás, como o telhado do kit), as paredes com 3 m; o sapê é grosso (PALHA.grosso), passa das paredes PALHA.beiral
// dos lados e no fundo e `frente` na frente (a varanda da venda); a cumeeira ganha um rolo de palha. Textura: 2 m por
// volta, v descendo a água do telhado (as fiadas ficam deitadas, como no sapê de verdade)
function palha(add, W, D, frente = PALHA.beiral) {
  const k = PALHA.inclina, t = PALHA.grosso, o = PALHA.beiral, yr = 3 + W / 2 * k, xe = W / 2 + o, ye = yr - xe * k;
  const z0 = -D / 2 - o, z1 = D / 2 + frente, sl = Math.hypot(xe, xe * k); // sl: comprimento da água
  const P = (s, x, dy, z) => [s * x, yr - x * k + dy, z];
  for (const s of [-1, 1]) {
    const q = (a, b, c, d, uv) => { if (s > 0) { add('@palha', [a, uv[0]], [b, uv[1]], [c, uv[2]]); add('@palha', [a, uv[0]], [c, uv[2]], [d, uv[3]]); }
      else { add('@palha', [a, uv[0]], [c, uv[2]], [b, uv[1]]); add('@palha', [a, uv[0]], [d, uv[3]], [c, uv[2]]); } };
    const v1 = sl / 2, u0 = z0 / 2, u1 = z1 / 2;
    q(P(s, 0, t, z1), P(s, 0, t, z0), P(s, xe, t, z0), P(s, xe, t, z1), [[u1, 0], [u0, 0], [u0, v1], [u1, v1]]); // em cima
    q(P(s, 0, 0, z0), P(s, 0, 0, z1), P(s, xe, 0, z1), P(s, xe, 0, z0), [[u0, 0], [u1, 0], [u1, v1], [u0, v1]]); // embaixo
    q(P(s, xe, t, z1), P(s, xe, t, z0), P(s, xe, 0, z0), P(s, xe, 0, z1), [[u1, 0.9], [u0, 0.9], [u0, 1], [u1, 1]]); // a ponta do beiral
    for (const z of [z0, z1]) q(P(s, 0, z === z1 ? 0 : t, z), P(s, 0, z === z1 ? t : 0, z), P(s, xe, z === z1 ? t : 0, z), P(s, xe, z === z1 ? 0 : t, z),
      [[0, 0], [0, 0.06], [sl / 2, 0.06], [sl / 2, 0]]); // a grossura nas empenas
  }
  // o rolo da cumeeira: um prisma de 5 lados por cima da junta das duas águas
  const r = 0.22, n = 5, cy = yr + t + 0.02, ang = (i) => Math.PI * (i / (n - 1)) - Math.PI / 2;
  for (let i = 0; i + 1 < n; i++) {
    const a = ang(i), b = ang(i + 1), A = (z, w) => [Math.sin(w) * r, cy + Math.cos(w) * r * 0.8, z];
    add('@palha', [A(z0 - 0.05, a), [z0 / 2, i / 4]], [A(z1 + 0.05, a), [z1 / 2, i / 4]], [A(z1 + 0.05, b), [z1 / 2, (i + 1) / 4]]);
    add('@palha', [A(z0 - 0.05, a), [z0 / 2, i / 4]], [A(z1 + 0.05, b), [z1 / 2, (i + 1) / 4]], [A(z0 - 0.05, b), [z0 / 2, (i + 1) / 4]]);
  }
}
// as peças feitas aqui: listas de triângulos [[x,y,z]x3] por material
function gerar(nome) {
  const tri = {}, add = (mat, a, b, c) => (tri[mat] ||= []).push(a, b, c);
  const anel = (n, r, y, fase = 0) => Array.from({ length: n }, (_, i) => { const a = fase + i * 2 * Math.PI / n; return [Math.sin(a) * r, y, Math.cos(a) * r]; });
  if (nome === '@cristal') { // seis faces, ponta comprida em cima e curta embaixo (altura 2 m, base 0)
    const meio = anel(6, 0.42, 0.55), cima = [0, 2, 0], baixo = [0, 0, 0];
    for (let i = 0; i < 6; i++) { const a = meio[i], b = meio[(i + 1) % 6]; add('@cristal', a, b, cima); add('@cristal', b, a, baixo); }
  } else if (nome === '@canto' || nome === '@canto_rio') { // pilar de canto de 0,4 x 3,05 m (no lugar do Corner_Exterior_Brick)
    const q = 0.2, y = 3.05, P = [[-q, -q], [q, -q], [q, q], [-q, q]], M = nome === '@canto' ? 'MI_UnevenBrick' : '@pedra'; // @pedra: a pedra do kit, sem clarear
    for (let i = 0; i < 4; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4]; add(M, [ax, 0, az], [ax, y, az], [bx, y, bz]); add(M, [ax, 0, az], [bx, y, bz], [bx, 0, bz]); }
    add(M, [-q, y, -q], [q, y, q], [q, y, -q]); add(M, [-q, y, -q], [-q, y, q], [q, y, q]);
  } else if (nome === '@coluna') { // coluna de pedra da arcada da Casa do Comércio (2026-11-18): base, fuste e capitel, 3 m
    const bloco = (x, y0, y1) => caixa((m, ...v) => add(m, ...v.map(([q, t]) => [[q[0] * x, y0 + q[1] * (y1 - y0), q[2] * x], t])), '@pedra');
    bloco(0.62, 0, 0.35); bloco(0.46, 0.35, 2.62); bloco(0.62, 2.62, 2.8);
  } else if (nome === '@patamar' || nome === '@degrau') { // patamar e degrau de pedra da porta da Casa do Comércio (2026-12-08):
    // bloco maciço que desce para dentro da terra; a textura é a do kit em metros (2 m por volta), sem esticar
    const [y0, y1, d] = nome === '@patamar' ? [-0.9, 0.02, 1] : [-1.1, -0.21, 0.4], w = 2;
    caixa((m, ...v) => add(m, ...v.map(([q]) => [q[0] * 2 * w, y0 + q[1] * (y1 - y0), q[2] * 2 * d])), '@pedra');
  } else if (nome.startsWith('@palha:')) { // telhado de sapê (vila inicial rústica): '@palha:W:D:beiral da frente'
    palha(add, ...nome.slice(7).split(':').map(Number));
  } else if (nome.startsWith('@empena:')) { // o triângulo de reboco entre a parede e o sapê, frente para +z: '@empena:W'
    const W = Number(nome.slice(8)), h = W / 2 * PALHA.inclina;
    const A = [-W / 2, 0, 0], B = [W / 2, 0, 0], C = [0, h, 0], Af = [-W / 2, 0, -0.12], Bf = [W / 2, 0, -0.12], Cf = [0, h, -0.12];
    add('@reboco', A, B, C); add('@reboco', Bf, Af, Cf);
  } else if (nome.startsWith('@toldo:')) { // o toldo de pano da venda de barraca: W x 3,4 m, da travessa de trás (2,95 m)
    // para a da frente (2,45 m). André 2026-12-24 ("tá muito reto... uma barriga assim caindo... com algumas dobrinhas"):
    // a lona pesa entre as duas travessas, faz pregas que descem de uma para a outra e, passando a da frente, cai em
    // ondas entre as amarras (uma a cada 1,6 m), com a barra franzida e torta
    const H = Number(nome.slice(7)) / 2, L = 2 * H, FAIXAS = 10, Q = 5, nu = FAIXAS * Q, vaos = 4;
    const listra = (i) => (Math.floor(i / Q) % 2 ? '@pano' : '@pano2');
    const onda = (x) => Math.abs(Math.sin(Math.PI * vaos * (x + H) / L)); // 0 na amarra, 1 no meio do vão
    const prega = (x) => 0.6 * Math.sin(x * 9.3 + 0.7) + 0.4 * Math.sin(x * 16.1 + 2.1);
    const topo = (x, z) => {
      const t = Math.min(1, Math.max(0, (z + 2.05) / 3)), s = Math.sin(Math.PI * t), passa = Math.max(0, (z - 0.95) / 0.3);
      const barriga = 0.34 * s * (0.75 + 0.25 * Math.cos(Math.PI * x / H)) + 0.05 * s * Math.sin(x * 1.9 + 1); // mais funda no meio, torta
      return [x, 3.01 - 0.5 * t - barriga + 0.035 * prega(x) * (0.25 + s) - passa * (0.05 + 0.12 * onda(x)), z];
    };
    pano(add, listra, (u, v) => topo(-H + L * u, 1.25 - 3.45 * v), nu, 14, [4, 2]);
    // a barra: sai da beirada do pano, cai e franze (as pregas abrem para baixo)
    const cai = (P, lado, fora, alto, v) => { const w = 1 - v, f = 0.07 * w * Math.sin(lado * 11 + 0.8) + 0.03 * w * Math.sin(lado * 23); return [P[0] + fora[0] * f, P[1] - w * (alto + 0.05 * Math.sin(lado * 5.3)), P[2] + fora[1] * f]; };
    pano(add, listra, (u, v) => { const x = -H + L * u; return cai(topo(x, 1.25), x, [0, 1], 0.3, v); }, nu, 3, [4, 0.3]);
    for (const s of [-1, 1]) pano(add, '@pano', (u, v) => { const z = s > 0 ? 1.25 - 3.45 * u : -2.2 + 3.45 * u; return cai(topo(s * H, z), z, [s, 0], 0.24, v); }, 20, 2, [2, 0.3]);
  } else if (nome === '@bocal') { // o bocal de pedra do poço: parede redonda de 0,8 m com a borda e o lado de dentro, e a água
    torno(add, [[0.98, -0.3, '@pedra'], [0.98, 0.72, '@pedra'], [1.04, 0.74, '@pedra'], [1.04, 0.84, '@pedra'], [0.8, 0.86, '@pedra'], [0.76, 0.8, '@pedra'], [0.76, 0.2, null]], 20);
    torno(add, [[0.77, 0.3, '@agua'], [0, 0.3, null]], 20);
  } else if (nome === '@lenha') { // lenha empilhada: toras deitadas em 4-3-2-1, cada uma de um tamanho, com a ponta serrada clara
    const n = 7;
    for (let fila = 0; fila < 4; fila++) for (let k = 0; k < 4 - fila; k++) {
      const q = fila * 4 + k, r = 0.115 + 0.012 * Math.sin(q * 2.3), z0 = -0.6 + 0.05 * Math.sin(q * 1.7), z1 = 0.6 + 0.05 * Math.sin(q * 3.1);
      const cx = (k - (3 - fila) / 2) * 0.245, cy = 0.12 + fila * 0.21, roda = (i) => { const a = i * 2 * Math.PI / n + q; return [Math.sin(a), Math.cos(a)]; };
      for (let i = 0; i < n; i++) {
        const [a0, b0] = roda(i), [a1, b1] = roda(i + 1), P = (a, b, z, u, v) => [[cx + a * r, cy + b * r, z], [u, v], [a, b, 0]];
        // casca = a tábua clara da textura do kit (v 0,02 a 0,28; o veio corre no comprimento, u). Ponta = o topo serrado
        // com anéis da mesma textura. Fora dessas faixas a textura tem ferro
        const vt = (k) => 0.02 + 0.26 * Math.abs(1 - 2 * k / n), u0 = q * 0.37, u1 = u0 + 0.7;
        const A = P(a0, b0, z0, u0, vt(i)), B = P(a1, b1, z0, u0, vt(i + 1)), C = P(a1, b1, z1, u1, vt(i + 1)), D = P(a0, b0, z1, u1, vt(i));
        const topo = (a, b, z, s) => [[cx + a * r, cy + b * r, z], [0.747 + a * 0.06, 0.705 - b * 0.06], [0, 0, s]];
        add('@madeira', A, C, B); add('@madeira', A, D, C);
        add('@madeira', topo(0, 0, z1, 1), topo(a1, b1, z1, 1), topo(a0, b0, z1, 1)); add('@madeira', topo(0, 0, z0, -1), topo(a0, b0, z0, -1), topo(a1, b1, z0, -1));
      }
    }
  } else if (nome === '@varal') { // a corda e as roupas do varal (André 2026-12-24: "o varal também tá uma linha reta, podia
    // ser curvada. As roupas tem uma dobrinha"): a corda pesa no meio (0,26 m) e cada peça pende dela, presa em dois
    // pregadores, com pregas que abrem para baixo e um pouco de vento
    const M = 1.6, corda = (x) => 1.86 - 0.26 * (1 - (x / M) ** 2);
    for (let i = 0; i < 16; i++) { // a corda: 3 lados
      const x0 = -M + 2 * M * i / 16, x1 = -M + 2 * M * (i + 1) / 16, A = (x, k) => [x, corda(x) + 0.013 * Math.cos(k * 2.094), 0.013 * Math.sin(k * 2.094)];
      for (let k = 0; k < 3; k++) { add('@corda', A(x0, k), A(x1, k + 1), A(x1, k)); add('@corda', A(x0, k), A(x0, k + 1), A(x1, k + 1)); }
    }
    // pende: o ponto a s metros do meio da peça e h metros abaixo da corda
    const pende = (cx, meia, alto, fase) => (s, h) => { const w = h / alto, solto = 0.045 * (1 - Math.min(1, w * 3)) * Math.sin(Math.PI * Math.min(1, Math.abs(s / meia)) ) ;
      return [cx + s, corda(cx + s) - h - solto, 0.02 + 0.05 * w * Math.sin(s * 21 + fase) + 0.025 * w * Math.sin(s * 37 + fase * 2) + 0.09 * w * w * Math.sin(fase + 1)]; };
    const prende = (cx, s) => { const y = corda(cx + s); caixa((m, ...v) => add(m, ...v.map(([q]) => [cx + s + q[0] * 0.025, y - 0.05 + q[1] * 0.08, 0.02 + q[2] * 0.05])), '@pregador'); };
    const camisa = (mat, cx, fase) => { // corpo que alarga embaixo e as duas mangas caídas dos ombros
      const P = pende(cx, 0.25, 0.72, fase);
      pano(add, mat, (u, v) => { const h = 0.72 * (1 - v), meia = 0.2 + 0.05 * h / 0.72; return P((u * 2 - 1) * meia, h + 0.05 * Math.max(0, 1 - Math.abs(u * 2 - 1) * 2.6) * v); }, 12, 7, [0.6, 0.8]);
      for (const l of [-1, 1]) pano(add, mat, (u, v) => { const c = (1 - v) * 0.36, larg = 0.17 - 0.04 * (1 - v), k = l > 0 ? u : 1 - u; const q = P(l * (0.17 + c * 0.42 + k * larg * 0.75), 0.02 + c * 0.9 - k * larg * 0.15); return [q[0], q[1], q[2] - 0.02 + 0.015 * Math.sin(k * 9 + v * 4)]; }, 4, 5, [0.25, 0.4]);
      prende(cx, -0.17); prende(cx, 0.17);
    };
    const lencol = (mat, cx, meia, alto, fase) => { const P = pende(cx, meia, alto, fase); pano(add, mat, (u, v) => P((u * 2 - 1) * meia, alto * (1 - v) + 0.03 * (1 - v) * Math.sin(u * 7 + fase)), 16, 7, [1, 0.9]); prende(cx, -meia * 0.9); prende(cx, meia * 0.9); };
    camisa('@pano', -0.98, 0.4); lencol('@pano3', -0.05, 0.36, 0.85, 1.9); camisa('@pano2', 0.92, 3.4);
  } else if (nome === '@feno') { // fardo de feno (caixa 1 x 1 x 1; a escala dá o tamanho)
    caixa(add, '@palha');
  } else if (nome === '@viga') { // viga de madeira (caixa 1 x 1 x 1; a escala dá o tamanho)
    // só a parte de madeira da textura do kit (v até 0,6): embaixo dela vem a faixa de ferro, que virava pé de ferro no mourão
    caixa((m, ...v) => add(m, ...v.map(([q, t]) => [q, [t[0], 0.01 + t[1] * 0.59]])), '@madeira');
  } else if (nome === '@quadro') { // quadro de contratos da Guilda, preso na parede acima da cabeça: 2,2 x 1,3 m e os papéis
    const bloco = (m, x0, x1, y0, y1, z0, z1) => caixa((mm, ...v) => add(mm, ...v.map(([q, t]) => [[x0 + (q[0] + 0.5) * (x1 - x0), y0 + q[1] * (y1 - y0), z0 + (q[2] + 0.5) * (z1 - z0)], t])), m);
    bloco('@tampo', -1.1, 1.1, 1.55, 2.85, 0, 0.06);
    for (const [x0, x1, y0, y1] of [[-1.17, 1.17, 1.48, 1.56], [-1.17, 1.17, 2.84, 2.92], [-1.17, -1.09, 1.48, 2.92], [1.09, 1.17, 1.48, 2.92]]) bloco('@madeira', x0, x1, y0, y1, 0, 0.1);
    for (const [x, y, w, h] of [[-0.78, 2.5, 0.42, 0.5], [-0.24, 2.55, 0.38, 0.44], [0.3, 2.48, 0.44, 0.52], [0.8, 2.53, 0.36, 0.42],
      [-0.7, 1.9, 0.4, 0.5], [-0.15, 1.88, 0.44, 0.46], [0.4, 1.94, 0.38, 0.48], [0.86, 1.86, 0.3, 0.4]])
      bloco('@papel', x - w / 2, x + w / 2, y - h / 2, y + h / 2, 0.06, 0.075);
  } else if (nome === '@agua') { // disco de raio 1
    const r = anel(20, 1, 0);
    for (let i = 0; i < 20; i++) add('@agua', [0, 0, 0], r[i], r[(i + 1) % 20]);
  } else if (nome === '@balcao') { // balcão: corpo de madeira e tampo escuro (o tampo passa 5 cm de cada lado)
    const a = (m, ...v) => add(m, ...v.map(([p, t]) => [[p[0], p[1] * 0.93, p[2]], t]));
    caixa(a, '@madeira');
    caixa((m, ...v) => add(m, ...v.map(([p, t]) => [[p[0] * 1.06, 0.93 + p[1] * 0.07, p[2] * 1.2], t])), '@tampo');
  } else if (nome.startsWith('@tapete_')) { // tapete com barra dourada
    const cor = '@' + nome.slice(8);
    caixa((m, ...v) => add(m, ...v.map(([p, t]) => [[p[0], p[1] * 0.03, p[2]], t])), cor);
    caixa((m, ...v) => add(m, ...v.map(([p, t]) => [[p[0] * 1.08, p[1] * 0.02 - 0.004, p[2] * 1.02], t])), '@ouro');
  } else if (nome === '@bloco' || nome === '@brasa') { // bloco de pedra do kit / brasa (caixa 1 x 1 x 1; a escala dá o tamanho)
    caixa(add, nome === '@bloco' ? '@pedra' : '@brasa');
  } else if (nome === '@placa_loja' || nome === '@placa_taverna' || nome === '@placa_ferraria') { // placa quadrada pendurada: a pintura dos dois lados, borda de madeira
    caixa((m, ...v) => add(m, ...v.map(([p, t]) => [[p[0], p[1] - 0.5, p[2]], t])), nome);
  } else if (nome === '@placa') {
    caixa((m, ...v) => add(m, ...v.map(([p, t]) => [[p[0], p[1] - 0.5, p[2]], t])), '@tampo', '@placa');
  } else if (nome === '@lampiao') { // poste de rua do Rio Claro (André 2026-11-17): pé de pedra, haste de ferro, braço
    // com duas lanternas penduradas (vidro Vidro_Rio: acende de noite, vilas_mundo.gd) e a ponta em cima. Altura 3,4 m.
    const prisma = (m, n, r0, r1, y0, y1) => { const a = anel(n, r0, y0, Math.PI / n), b = anel(n, r1, y1, Math.PI / n);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; add(m, a[i], a[j], b[j]); add(m, a[i], b[j], b[i]); }
      if (r1 > 0.001) for (let i = 0; i < n; i++) add(m, b[i], b[(i + 1) % n], [0, y1, 0]); };
    // bloco com textura (pedra: [ponto, uv]) ou de cor só (ferro: só o ponto; cada material tem um jeito só na lista)
    const bloco = (m, x0, x1, y0, y1, z0, z1, uv = m !== '@ferro_rio') => caixa((mm, ...v) => add(mm, ...v.map(([q, t]) => { const P = [x0 + (q[0] + 0.5) * (x1 - x0), y0 + q[1] * (y1 - y0), z0 + (q[2] + 0.5) * (z1 - z0)]; return uv ? [P, t] : P; })), m);
    bloco('@pedra', -0.24, 0.24, 0, 0.5, -0.24, 0.24);
    bloco('@pedra', -0.3, 0.3, 0.5, 0.58, -0.3, 0.3);
    prisma('@ferro_rio', 6, 0.11, 0.11, 0.58, 0.68); prisma('@ferro_rio', 6, 0.065, 0.055, 0.68, 3.0);
    prisma('@ferro_rio', 6, 0.09, 0.09, 2.96, 3.06); prisma('@ferro_rio', 6, 0.05, 0, 3.06, 3.4);
    const v = (m, ...q) => add(m, ...q);
    for (const s of [-1, 1]) {
      const x0 = s * 0.06, x1 = s * 0.62; // braço com um arco por baixo
      const B = [[x0, 3.0, -0.03], [x1, 3.0, -0.03], [x1, 3.05, -0.03], [x0, 3.05, -0.03], [x0, 3.0, 0.03], [x1, 3.0, 0.03], [x1, 3.05, 0.03], [x0, 3.05, 0.03]];
      for (const [a, b, c, d] of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) { v('@ferro_rio', B[a], B[b], B[c]); v('@ferro_rio', B[a], B[c], B[d]); }
      const arco = Array.from({ length: 5 }, (_, i) => { const t = i / 4; return [x0 + (x1 - x0) * t * 0.8, 2.72 + 0.28 * Math.sin(t * Math.PI / 2), 0]; });
      for (let i = 0; i < 4; i++) { const a = arco[i], b = arco[i + 1]; v('@ferro_rio', [a[0], a[1], -0.02], [b[0], b[1], -0.02], [b[0], b[1], 0.02]); v('@ferro_rio', [a[0], a[1], -0.02], [b[0], b[1], 0.02], [a[0], a[1], 0.02]);
        v('@ferro_rio', [a[0], a[1], 0.02], [b[0], b[1], 0.02], [b[0], b[1], -0.02]); v('@ferro_rio', [a[0], a[1], 0.02], [b[0], b[1], -0.02], [a[0], a[1], -0.02]); }
      const cx = s * 0.56; // a lanterna pendurada: gancho, tampa, vidro e base
      const sh = (q) => [q[0] + cx, q[1], q[2]];
      bloco('@ferro_rio', cx - 0.012, cx + 0.012, 2.9, 3.0, -0.012, 0.012);
      const t0 = anel(6, 0.17, 2.86, Math.PI / 6).map(sh), topo = [cx, 2.98, 0], g0 = anel(6, 0.12, 2.56, Math.PI / 6).map(sh), g1 = anel(6, 0.14, 2.86, Math.PI / 6).map(sh), f0 = anel(6, 0.1, 2.52, Math.PI / 6).map(sh);
      for (let i = 0; i < 6; i++) { const j = (i + 1) % 6;
        v('@ferro_rio', t0[i], t0[j], topo); v('@ferro_rio', t0[j], t0[i], [cx, 2.86, 0]);
        v('@vidro_rio', g0[i], g0[j], g1[j]); v('@vidro_rio', g0[i], g1[j], g1[i]);
        v('@ferro_rio', f0[i], f0[j], g0[j]); v('@ferro_rio', f0[i], g0[j], g0[i]); v('@ferro_rio', f0[j], f0[i], [cx, 2.52, 0]); }
    }
  } else if (nome === '@chafariz') { // chafariz de duas taças (2,62 m de raio, 3,4 m de alto), tudo torneado (perfil [r, y] girado)
    chafariz(add);
  } else if (nome === '@lanterna') { // prisma de vidro (0,3 m) com tampa e base de ferro
    const b0 = anel(6, 0.11, -0.15, Math.PI / 6), b1 = anel(6, 0.11, 0.15, Math.PI / 6), t = anel(6, 0.15, 0.15, Math.PI / 6), f = anel(6, 0.13, -0.17, Math.PI / 6);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      add('MI_WindowGlass', b0[i], b0[j], b1[j]); add('MI_WindowGlass', b0[i], b1[j], b1[i]);
      add('@ferro', t[i], t[j], [0, 0.3, 0]); add('@ferro', f[j], f[i], [0, -0.17, 0]); add('@ferro', f[i], f[j], b0[j]);
    }
  }
  return tri;
}
function porGerada(pai, nome, p, ry, s) {
  for (let [mat, L] of Object.entries(gerar(nome))) {
    const comUv = Array.isArray(L[0][0]), T = comUv ? L.map((q) => q[1]) : null, Nl = comUv && L[0][2] ? L.map((q) => q[2]) : null; // Nl: normal lisa (peça torneada)
    if (comUv) L = L.map((q) => q[0]);
    const pos = new Float32Array(L.flat()), nor = new Float32Array(L.length * 3), uv = new Float32Array(L.length * 2);
    for (let i = 0; i < L.length; i += 3) { // normal da face (flat): cristal facetado
      const [a, b, c] = [L[i], L[i + 1], L[i + 2]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
      for (let k = 0; k < 3; k++) { // textura: de cima no chão (água), de lado nas paredes (canto), 2 m por volta
        const P = L[i + k], deLado = Math.abs(n[1] / l) < 0.5;
        nor.set(Nl ? Nl[i + k] : n.map((q) => q / l), (i + k) * 3);
        uv.set(T ? T[i + k] : deLado ? [(Math.abs(n[0]) > Math.abs(n[2]) ? P[2] : P[0]) / 2 + 0.5, -P[1] / 2] : [P[0] / 2 + 0.5, P[2] / 2 + 0.5], (i + k) * 2);
      }
    }
    const buf = alvo.getRoot().listBuffers()[0];
    const prim = alvo.createPrimitive()
      .setAttribute('POSITION', alvo.createAccessor().setType('VEC3').setArray(pos).setBuffer(buf))
      .setAttribute('NORMAL', alvo.createAccessor().setType('VEC3').setArray(nor).setBuffer(buf))
      .setAttribute('TEXCOORD_0', alvo.createAccessor().setType('VEC2').setArray(uv).setBuffer(buf))
      .setIndices(alvo.createAccessor().setType('SCALAR').setArray(new Uint16Array(L.map((_, i) => i))).setBuffer(buf))
      .setMaterial(MAT_AURORA[mat] || MAT_AURORA['@ferro']);
    const no = alvo.createNode(nome).setTranslation(p).setRotation([0, Math.sin(ry / 2), 0, Math.cos(ry / 2)]).setScale(Array.isArray(s) ? s : [s, s, s]).setMesh(alvo.createMesh(nome).addPrimitive(prim));
    pai.addChild(no);
  }
}

// cada arquivo do kit é lido (e simplificado) uma vez só: a cidade de Aurora usa centenas de peças
const lidas = new Map();
async function lerPeca(nome) {
  if (lidas.has(nome)) return lidas.get(nome);
  const [base, modo] = nome.split('@');
  // '#nome': um modelo do cenário do jogo (godot-prototipo/cenario3d, Quaternius CC0): a cerejeira e a moita de flor da vila
  if (base.startsWith('#')) {
    const src = await io.read(path.join(SAIDA, '..', 'cenario3d', base.slice(1) + '.glb'));
    // a cerejeira da praça num rosa mais suave (3ª rodada, André 2026-12-24): as folhas misturadas com rosa claro
    if (base === '#arv_cerejeira') for (const t of src.getRoot().listTextures()) if (/Leaves/.test(t.getName() || t.getURI())) {
      const f = path.join(tmpTex, 'cerej.png');
      fs.writeFileSync(f, t.getImage());
      execFileSync('python3', ['-c', `from PIL import Image\nim=Image.open(r'${f}').convert('RGBA')\nr,g,b,a=im.split()\nc=Image.blend(Image.merge('RGB',(r,g,b)),Image.new('RGB',im.size,(244,178,206)),0.55)\nImage.merge('RGBA',(*c.split(),a)).save(r'${f}')`]);
      t.setImage(fs.readFileSync(f));
    }
    lidas.set(nome, src); return src;
  }
  const arq = fs.existsSync(path.join(VIL, base + '.gltf')) ? path.join(VIL, base + '.gltf') : path.join(PROPS, base + '.gltf');
  const src = await io.read(arq);
  // peça pesada (canto de pedra, caixote, carroça...): menos triângulos, com a mesma silhueta
  const tris = src.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((q, pr) => q + (pr.getIndices()?.getCount() || 0) / 3, 0), 0);
  if (modo === 'meio') { if (tris > 300) await src.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.max(0.08, 300 / tris), error: 0.02 })); } // Rio Claro: enfeite, janela e grade mais leves
  else if (modo === 'loja') { if (tris > 150) await src.transform(weld({ tolerance: 0.002 }), simplify({ simplifier: MeshoptSimplifier, ratio: Math.max(0.03, 160 / tris), error: 0.08, lockBorder: false })); } // lojas das vilas: enfeite pequeno, bem leve
  else if (modo === 'leve') await src.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: /^Roof_/.test(base) ? 0.35 : 0.1, error: 0.01 })); // Aurora: canto e telhado mais leves
  else if (tris > 1200 && !/^Roof_/.test(nome)) await src.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.max(0.2, 700 / tris), error: 0.004 }));
  if (process.env.TRIS_PECA) console.log('peça', nome, tris, '->', src.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((q, pr) => q + (pr.getIndices()?.getCount() || 0) / 3, 0), 0));
  lidas.set(nome, src);
  return src;
}
// põe a peça `nome` (arquivo do kit) dentro do nó pai, no lugar p = [x, y, z], girada ry (radianos) e com escala s
// (número, ou [sx, sy, sz] para achatar: a bacia da fonte é a parede de pedra baixinha)
async function por(pai, nome, p = [0, 0, 0], ry = 0, s = 1) {
  if (nome.startsWith('@')) return porGerada(pai, nome, p, ry, s);
  const src = await lerPeca(nome);
  const mapa = mergeDocuments(alvo, src);
  for (const sc of src.getRoot().listScenes()) {
    const nova = mapa.get(sc);
    const no = alvo.createNode(nome.split('@')[0]).setTranslation(p).setRotation([0, Math.sin(ry / 2), 0, Math.cos(ry / 2)]).setScale(Array.isArray(s) ? s : [s, s, s]);
    for (const filho of nova.listChildren()) { nova.removeChild(filho); no.addChild(filho); }
    pai.addChild(no);
    nova.dispose();
  }
}

for (const [nome, pecas] of Object.entries({ ...CASAS_VILA, ...ENFEITES_VILA, ...CIDADE_AURORA, ...RIO_CLARO, ...LOJAS, ...CIDADE_PREDIOS, ...VILA_RUSTICA })) {
  const no = alvo.createNode(nome);
  cena.addChild(no);
  for (const [peca, p, ry, s] of pecas) await por(no, peca, p, ry, s);
  await alvo.transform(dedup({ propertyTypes: [PropertyType.TEXTURE] })); // as texturas repetidas de cada peça saem logo (memória)
}
// só a cor: o toon do jogo não usa normal, rugosidade nem metal
for (const m of alvo.getRoot().listMaterials()) {
  if (Object.values(MAT_AURORA).includes(m)) { m.setMetallicFactor(0).setRoughnessFactor(1); continue; }
  m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
  m.setMetallicFactor(0).setRoughnessFactor(1);
}
await alvo.transform(unpartition());
// cada casa vira poucas malhas (uma por material): a malha de cada peça é copiada já no lugar dentro da casa (a casa
// fica na origem) e as peças somem; depois o join junta as malhas irmãs do mesmo material
for (const casa of cena.listChildren()) {
  const pecas = [];
  const descer = (n) => { for (const f of n.listChildren()) { pecas.push(f); descer(f); } };
  descer(casa);
  for (const f of pecas) {
    const mesh = f.getMesh(); if (!mesh) continue;
    const copia = mesh.clone();
    transformMesh(copia, f.getWorldMatrix());
    // Aurora viva: a pedra, a telha e o vidro da cidade trocam pelos materiais dela
    if (casa.getName().startsWith('aurora_')) for (const pr of copia.listPrimitives()) { const nm = MAT_AURORA[pr.getMaterial()?.getName()]; if (nm) pr.setMaterial(nm); }
    if (VILA_RUSTICA[casa.getName()]) for (const pr of copia.listPrimitives()) { const nm = MAT_VELHA[pr.getMaterial()?.getName()]; if (nm) pr.setMaterial(nm); }
    casa.addChild(alvo.createNode(casa.getName() + '_p').setMesh(copia));
  }
  for (const f of pecas) f.dispose(); // as peças originais saem (as malhas delas o prune tira)
}
await alvo.transform(dedup(), prune(), join({ keepNamed: false }), weld(), dedup(), prune());
// texturas para 1024 (as do kit são 2048)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vilas-'));
for (const t of alvo.getRoot().listTextures()) {
  const f = path.join(tmp, (t.getName() || 'tex') + '.png');
  fs.writeFileSync(f, t.getImage());
  execFileSync('python3', ['-c', `from PIL import Image\nim=Image.open(r'${f}')\nim=im.convert('RGBA' if im.mode in ('RGBA','LA','P') else 'RGB')\nif max(im.size)>1024: im=im.resize((1024,1024), Image.LANCZOS)\nopaca = im.mode == 'RGB' or im.getchannel('A').getextrema()[0] > 250
if opaca: im.convert('RGB').save(r'${f}.jpg', quality=88)
else: im.save(r'${f}.png', optimize=True)`]);
  if (fs.existsSync(f + '.jpg')) t.setImage(fs.readFileSync(f + '.jpg')).setMimeType('image/jpeg');
  else t.setImage(fs.readFileSync(f + '.png')).setMimeType('image/png');
}
// nome sem extensão (a trepadeira do kit vem "T_VineLeaf.png"): o Godot tira a textura do .glb com esse nome e o teste
// glb-texturas-soltas.mjs confere o arquivo solto
for (const t of alvo.getRoot().listTextures()) t.setName((t.getName() || '').replace(/\.(png|jpe?g)$/i, ''));
fs.mkdirSync(SAIDA, { recursive: true });
await io.write(path.join(SAIDA, 'vilas.glb'), alvo);
const tris = alvo.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((q, p) => q + (p.getIndices()?.getCount() || 0) / 3, 0), 0);
for (const c of cena.listChildren()) console.log('  ', c.getName().padEnd(16), c.listChildren().reduce((a, n) => a + (n.getMesh()?.listPrimitives().reduce((q, p) => q + (p.getIndices()?.getCount() || 0) / 3, 0) || 0), 0), 'triângulos');
console.log('vilas.glb:', cena.listChildren().length, 'modelos,', alvo.getRoot().listMeshes().length, 'malhas,', tris, 'triângulos,', alvo.getRoot().listTextures().length, 'texturas,', (fs.statSync(path.join(SAIDA, 'vilas.glb')).size / 1e6).toFixed(1), 'MB');
