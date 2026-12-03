import math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

F = '/usr/share/fonts/truetype/dejavu/'
def fonte(t, b=False): return ImageFont.truetype(F + ('DejaVuSans-Bold.ttf' if b else 'DejaVuSans.ttf'), t)

# obstáculos: (nome curto, variação de altura em m)
OBS = {'esc': ('escalada', 5), 'deg': ('degraus de rocha', 2), 'bur': ('buraco (só desce)', -7), 'pul': ('pulo entre pedras', 0),
       'bei': ('beirada estreita', 0), 'nad': ('nado', -1), 'lav': ('chão de lava', 0), 'ram': ('rampa', -3), 'pon': ('ponte de pedra', 0)}

DUNGEONS = [
  dict(n=1, nome='Fenda do Warrok', cav='Caverna da Montanha', nv=20, alvo=620, tempo='15 min', semente=11, cor=((120, 96, 74), (196, 160, 118)),
       ondas=12, chefe='Gorrak, o Warrok do Trono', passe='8 fragmentos · 3 couro · 3 tecido', reliq='Lágrima de Brasa',
       obs={1: 'deg', 2: 'esc', 4: 'pul', 6: 'bur', 8: 'esc', 10: 'pul', 12: 'deg'},
       ondasEm=[1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14], elite=8, fog=[5, 10], ramos=4, monstros='golens, maws, puglins'),
  # D1 e D2 v2 (André 2026-12-03: depois das 6, a D1 e a D2 maiores e com parkour); o mapa v1 era alvo 300/420
  dict(n=2, nome='Toca dos Velados', cav='Gruta da Serra do Norte', nv=46, alvo=700, tempo='18 min', semente=23, cor=((84, 92, 110), (170, 184, 204)),
       ondas=14, chefe='Hrodo, o Velado Caçador', passe='14 fragmentos · 1 Selo partido · 2 aço', reliq='Presa Velada',
       obs={1: 'deg', 2: 'esc', 4: 'pul', 5: 'bur', 7: 'esc', 9: 'pul', 11: 'deg', 13: 'bur'},
       ondasEm=[1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], elite=8, fog=[5, 10, 14], ramos=5, monstros='lobos, maws, Velados'),
  # D3 v2 (André 2026-12-03: "só 9 ondas, é muito pequena"; quer parkour natural): caminho ~2x, obstáculo a cada 2 salões, 15 ondas
  dict(n=3, nome='Rio Subterrâneo', cav='Gruta dos Juncos', nv=50, alvo=760, tempo='15 min', semente=37, cor=((62, 96, 100), (150, 196, 190)),
       ondas=15, chefe='Mãe-Maw', passe='55 fragmentos · 5 Selos · 9 aço · 12 couro', reliq='Escama do Rio',
       obs={1: 'deg', 2: 'esc', 4: 'pul', 6: 'bur', 8: 'esc', 10: 'pul', 12: 'deg', 14: 'bur', 16: 'esc'},
       ondasEm=[1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 19], elite=10, fog=[6, 12, 17], ramos=5, monstros='maws, imps, puglins'),
  # D4 v2 (maior, com parkour; André 2026-12-03)
  dict(n=4, nome='Coração de Cristal', cav='Gruta da Ilha (Ilha do Meio)', nv=62, alvo=800, tempo='18 min', semente=41, cor=((70, 74, 118), (150, 170, 236)),
       ondas=16, chefe='Titã de Cristal', passe='75 fragmentos · 8 Selos · 12 cristais · 6 aço', reliq='Coração de Cristal',
       obs={1: 'bur', 2: 'esc', 4: 'pul', 6: 'deg', 7: 'bur', 9: 'esc', 11: 'pul', 13: 'esc', 15: 'bur', 16: 'pul'},
       ondasEm=[1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19], elite=10, fog=[6, 12, 17], ramos=5, monstros='golens de cristal, imps'),
  # D5 e D6 v2 (maiores, com parkour; André 2026-12-03)
  dict(n=5, nome='Forja Afundada', cav='Gruta da Serra de Aurora', nv=80, alvo=860, tempo='22 min', semente=53, cor=((110, 62, 46), (236, 140, 80)),
       ondas=17, chefe='Cinzaréu, o Dragão das Cinzas', passe='95 fragmentos · 11 Selos · 18 cristais', reliq='Cinza Viva',
       obs={1: 'deg', 2: 'esc', 4: 'pul', 5: 'bur', 7: 'esc', 9: 'pul', 10: 'deg', 12: 'bur', 14: 'esc', 16: 'pul', 17: 'bur'},
       ondasEm=[1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 15, 16, 17, 18, 19, 20], elite=11, fog=[6, 11, 16], ramos=6, monstros='golens de magma, Imp Chefe, Warroks'),
  dict(n=6, nome='Santuário de Vesper', cav='Gruta da Névoa', nv=100, alvo=960, tempo='30 min', semente=67, cor=((70, 60, 92), (178, 160, 214)),
       ondas=19, chefe='Arauto de Vesper', passe='120 fragmentos · 15 Selos · 24 cristais', reliq='Véu de Vesper',
       obs={1: 'bur', 2: 'esc', 4: 'pul', 5: 'deg', 7: 'esc', 8: 'bur', 10: 'pul', 12: 'esc', 13: 'deg', 15: 'bur', 17: 'pul', 18: 'esc', 19: 'pul'},
       ondasEm=[1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 19, 20, 21, 22], elite=12, fog=[6, 12, 17, 21], ramos=7, monstros='Velados, Warroks, lobos da névoa'),
]

def gerar(D):
  rnd = random.Random(D['semente'])
  # câmaras do caminho principal
  n = max(D['obs']) + 3 + (D['n'] > 3)
  passo = D['alvo'] / n
  cam = [dict(x=0, y=0, r=6, h=0, tipo='boca')]
  ang = math.pi / 2
  for i in range(1, n + 1):
    ultimo = i == n
    r = 16 if ultimo else rnd.uniform(8, 13)
    for t in range(200):
      a = ang + rnd.uniform(-1.6, 1.6)
      d = passo * rnd.uniform(0.85, 1.15)
      x, y = cam[-1]['x'] + math.cos(a) * d, cam[-1]['y'] + math.sin(a) * d
      if all(math.hypot(x - c['x'], y - c['y']) > c['r'] + r + 10 for c in cam[:-1]) and y > -10: break
    ang = a * 0.85 + (math.pi / 2) * 0.15
    o = D['obs'].get(i - 1)
    h = cam[-1]['h'] + (OBS[o][1] if o else rnd.choice([-2, -2.5, -1.5, 0, 1]))
    cam.append(dict(x=x, y=y, r=r, h=h, tipo='chefe' if ultimo else 'sala', obs=o))
  # ramos (becos e um atalho)
  ramos = []
  for k in range(D['ramos'] + 2):
    base = cam[rnd.randint(1, n - 2)]
    prev = base
    for j in range(rnd.choice([1, 2, 3])):
      for t in range(200):
        a = rnd.uniform(0, 2 * math.pi); d = rnd.uniform(22, 32); r = rnd.uniform(5, 8)
        x, y = prev['x'] + math.cos(a) * d, prev['y'] + math.sin(a) * d
        todos = cam + ramos
        if all(math.hypot(x - c['x'], y - c['y']) > c['r'] + r + 8 for c in todos if c is not prev) and y > -10: break
      else: break
      novo = dict(x=x, y=y, r=r, h=prev['h'] + rnd.choice([-1, 0, 1]), tipo='beco', pai=prev)
      ramos.append(novo); prev = novo
  # atalhos: ponta de ramo perto de uma sala mais adiante vira passagem (labirinto com volta)
  laços = []
  for r in ramos:
    for c in cam[2:-1]:
      if math.hypot(r['x'] - c['x'], r['y'] - c['y']) < r['r'] + c['r'] + 26 and c is not r.get('pai') and len(laços) < 2 + D['n'] // 3:
        laços.append((r, c)); r['laco'] = True; break
  D['_lacos'] = laços
  return cam, ramos

def desenhar(D):
  cam, ramos = gerar(D)
  todos = cam + ramos
  x0 = min(c['x'] - c['r'] for c in todos) - 14; x1 = max(c['x'] + c['r'] for c in todos) + 14
  y0 = min(c['y'] - c['r'] for c in todos) - 30; y1 = max(c['y'] + c['r'] for c in todos) + 26
  MW, MH = 1000, 1000
  esc = min(MW / (x1 - x0), MH / (y1 - y0))
  ox = (MW - (x1 - x0) * esc) / 2; oy = (MH - (y1 - y0) * esc) / 2
  P = lambda x, y: (ox + (x - x0) * esc + 30, oy + (y - y0) * esc + 110)
  W, H = 1560, 1500
  img = Image.new('RGB', (W, H), (20, 18, 22))
  rnd = random.Random(D['semente'] + 1)
  # rocha de fundo
  ruido = Image.effect_noise((W // 4, H // 4), 40).resize((W, H), Image.BICUBIC)
  img = Image.composite(Image.new('RGB', (W, H), (44, 38, 40)), img, ruido.point(lambda v: int(v * 0.55)))
  hmin = min(c['h'] for c in todos); hmax = max(c['h'] for c in todos)
  c0, c1 = D['cor']
  def cor(h):
    t = 0 if hmax == hmin else (h - hmin) / (hmax - hmin)
    t = 0.25 + 0.75 * t
    return tuple(int(c0[i] + (c1[i] - c0[i]) * t) for i in range(3))
  mask = Image.new('L', (W, H), 0); dm = ImageDraw.Draw(mask)
  chao = Image.new('RGB', (W, H), (0, 0, 0)); dc = ImageDraw.Draw(chao)
  def blob(d, c, fill, extra=0):
    pts = []
    for k in range(18):
      a = k / 18 * 2 * math.pi; rr = (c['r'] + extra) * rnd.uniform(0.8, 1.15) * esc
      px, py = P(c['x'], c['y']); pts.append((px + math.cos(a) * rr, py + math.sin(a) * rr))
    d.polygon(pts, fill=fill)
  def tubo(d, a, b, larg, fill):
    pa, pb = P(a['x'], a['y']), P(b['x'], b['y'])
    # leve curva
    mx, my = (pa[0] + pb[0]) / 2 + rnd.uniform(-14, 14), (pa[1] + pb[1]) / 2 + rnd.uniform(-14, 14)
    pts = [pa, (mx, my), pb]
    d.line(pts, fill=fill, width=int(larg * esc), joint='curve')
    for p in pts: d.ellipse([p[0] - larg * esc / 2, p[1] - larg * esc / 2, p[0] + larg * esc / 2, p[1] + larg * esc / 2], fill=fill)
  arestas = [(cam[i], cam[i + 1], rnd.uniform(5.5, 8)) for i in range(len(cam) - 1)] + [(r['pai'], r, rnd.uniform(4.5, 6)) for r in ramos] + [(a, b, 4.5) for a, b in D['_lacos']]
  rnd2 = random.Random(D['semente'] + 2)
  for a, b, l in arestas:
    st = rnd.getstate(); tubo(dm, a, b, l, 255); rnd.setstate(st); tubo(dc, a, b, l, cor((a['h'] + b['h']) / 2))
  for c in todos:
    st = rnd.getstate(); blob(dm, c, 255); rnd.setstate(st); blob(dc, c, cor(c['h']))
  # parede: borda escura em volta do chão
  borda = mask.filter(ImageFilter.MaxFilter(13))
  img.paste((12, 10, 12), mask=borda)
  textura = Image.effect_noise((W, H), 22).convert('RGB')
  chao = Image.blend(chao, Image.composite(chao, textura, Image.new('L', (W, H), 200)), 0.25)
  img.paste(chao, mask=mask.filter(ImageFilter.GaussianBlur(1.2)))
  d = ImageDraw.Draw(img)
  # água / lava nos trechos
  for i in range(len(cam) - 1):
    o = cam[i + 1].get('obs')
    if o in ('nad', 'lav'):
      a, b = P(cam[i]['x'], cam[i]['y']), P(cam[i + 1]['x'], cam[i + 1]['y'])
      col = (52, 120, 190) if o == 'nad' else (255, 96, 24)
      for t in range(6):
        u = 0.25 + t * 0.1
        cx, cy = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u
        rr = 3.4 * esc
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=col)
  # caminho principal pontilhado
  for i in range(len(cam) - 1):
    a, b = P(cam[i]['x'], cam[i]['y']), P(cam[i + 1]['x'], cam[i + 1]['y'])
    L = math.hypot(b[0] - a[0], b[1] - a[1]); k = 0
    while k < L:
      u0, u1 = k / L, min(1, (k + 8) / L)
      d.line([(a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0), (a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1)], fill=(255, 240, 200), width=2)
      k += 16
  f12, f14, f16b, f20b = fonte(13), fonte(15), fonte(17, True), fonte(22, True)
  def rotulo(xy, txt, col=(255, 255, 255)):
    x, y = xy
    bb = d.textbbox((x, y), txt, font=f12)
    d.rectangle([bb[0] - 4, bb[1] - 2, bb[2] + 4, bb[3] + 2], fill=(10, 10, 12))
    d.text((x, y), txt, font=f12, fill=col)
  # obstáculos (no meio da aresta)
  for i in range(len(cam) - 1):
    o = cam[i + 1].get('obs')
    if not o: continue
    a, b = P(cam[i]['x'], cam[i]['y']), P(cam[i + 1]['x'], cam[i + 1]['y'])
    cx, cy = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    nome, dh = OBS[o]
    tri = [(cx, cy - 11), (cx - 10, cy + 8), (cx + 10, cy + 8)] if dh >= 0 else [(cx, cy + 11), (cx - 10, cy - 8), (cx + 10, cy - 8)]
    d.polygon(tri, fill=(255, 214, 70), outline=(30, 20, 0))
    txt = nome + (f' {abs(dh)} m' if o in ('esc', 'bur') else '')
    tw = d.textbbox((0, 0), txt, font=f12)[2]
    rotulo((cx + 14, cy - 8) if i % 2 == 0 else (cx - tw - 16, cy - 8), txt, (255, 230, 150))
  # ondas
  for k, i in enumerate(D['ondasEm'][:D['ondas']]):
    c = cam[min(i, len(cam) - 2)]
    px, py = P(c['x'], c['y']); px += 0; py -= c['r'] * esc * 0.45
    d.ellipse([px - 13, py - 13, px + 13, py + 13], fill=(196, 36, 36), outline=(255, 200, 200), width=2)
    t = str(k + 1); bb = d.textbbox((0, 0), t, font=f14)
    d.text((px - (bb[2] - bb[0]) / 2, py - 9), t, font=f14, fill='white')
  # elite
  c = cam[D['elite']]; px, py = P(c['x'], c['y']); px += c['r'] * esc * 0.5
  d.regular_polygon((px, py, 13), 4, rotation=45, fill=(150, 40, 200), outline='white')
  d.text((px - 5, py - 9), 'E', font=f14, fill='white')
  # fogueiras
  for i in D['fog']:
    c = cam[i]; px, py = P(c['x'], c['y']); px -= c['r'] * esc * 0.55; py += c['r'] * esc * 0.35
    d.polygon([(px, py - 13), (px - 9, py + 8), (px + 9, py + 8)], fill=(255, 140, 30), outline=(255, 230, 120))
  # boca / selo
  c = cam[0]; px, py = P(c['x'], c['y'])
  d.rectangle([px - 40, py - 62, px + 40, py - 40], fill=(10, 10, 12))
  d.text((px - 34, py - 60), 'ENTRADA', font=f14, fill=(200, 230, 255))
  d.ellipse([px - 11, py - 11, px + 11, py + 11], fill=(90, 170, 255), outline='white', width=2)
  d.text((px - 5, py - 9), 'S', font=f14, fill='white')
  # sala de minério antes do selo (fica de graça)
  if D['n'] > 1:
    t = 'veios de minério antes do selo (de graça)'; tw = d.textbbox((0, 0), t, font=f12)[2]
    rotulo((px - tw - 20 if px + tw > 1020 else px + 18, py - 34), t, (190, 220, 255))
  # chefe e baú
  c = cam[-1]; px, py = P(c['x'], c['y'])
  d.ellipse([px - 22, py - 22, px + 22, py + 22], fill=(150, 10, 20), outline=(255, 210, 90), width=3)
  d.text((px - 8, py - 12), 'C', font=f20b, fill=(255, 220, 120))
  bx, by = px + c['r'] * esc * 0.55, py + c['r'] * esc * 0.45
  d.rectangle([bx - 13, by - 9, bx + 13, by + 9], fill=(214, 160, 40), outline=(90, 50, 0), width=2)
  d.line([bx - 13, by - 2, bx + 13, by - 2], fill=(90, 50, 0), width=2)
  rotulo((px - 60, py + c['r'] * esc + 6), 'Chefe e baú · saída curta para a boca', (255, 220, 140))
  # becos
  for r in ramos:
    if not any(o.get('pai') is r for o in ramos) and not r.get('laco'):
      px, py = P(r['x'], r['y'])
      d.line([px - 6, py - 6, px + 6, py + 6], fill=(200, 200, 200), width=2); d.line([px - 6, py + 6, px + 6, py - 6], fill=(200, 200, 200), width=2)
  # barra de escala (20 m)
  sx, sy = 50, 1060
  d.line([sx, sy, sx + 20 * esc, sy], fill='white', width=3); d.text((sx, sy + 6), '20 m', font=f12, fill='white')
  # título
  d.text((30, 22), f"{D['n']}. {D['nome']}", font=fonte(34, True), fill=(255, 236, 200))
  d.text((32, 66), f"{D['cav']} · Nível {D['nv']} · vista de cima (cor clara = mais alto, escura = mais fundo)", font=f14, fill=(210, 200, 190))
  # painel
  X = 1080; d.rectangle([X - 20, 110, W - 24, 1110], fill=(14, 13, 16), outline=(70, 60, 60))
  y = 130
  def linha(r, v):
    nonlocal y
    d.text((X, y), r, font=f16b, fill=(255, 210, 150)); y += 24
    for parte in quebra(v, 30):
      d.text((X, y), parte, font=f14, fill=(235, 230, 225)); y += 21
    y += 10
  comp = sum(math.hypot(cam[i + 1]['x'] - cam[i]['x'], cam[i + 1]['y'] - cam[i]['y']) for i in range(len(cam) - 1))
  linha('Caminho principal', f"~{int(round(comp, -1))} m (+ becos) · {D['tempo']}")
  linha('Desce no total', f"{int(round(cam[0]['h'] - min(c['h'] for c in cam)))} m abaixo da boca")
  linha('Ondas (sem respawn)', f"{D['ondas']} ondas + 1 elite · {D['monstros']}")
  linha('Chefe', D['chefe'])
  linha('Passe', D['passe'])
  linha('Relíquia (1ª vitória)', D['reliq'])
  y += 6; d.text((X, y), 'Legenda', font=f16b, fill=(255, 210, 150)); y += 30
  def leg(desenho, txt):
    nonlocal y
    desenho(X + 12, y + 9); d.text((X + 34, y), txt, font=f14, fill=(235, 230, 225)); y += 30
  leg(lambda a, b: d.ellipse([a - 10, b - 10, a + 10, b + 10], fill=(90, 170, 255), outline='white'), 'Selo (usa o passe)')
  leg(lambda a, b: d.ellipse([a - 10, b - 10, a + 10, b + 10], fill=(196, 36, 36), outline='white'), 'Onda de monstros (nº)')
  leg(lambda a, b: d.regular_polygon((a, b, 10), 4, rotation=45, fill=(150, 40, 200), outline='white'), 'Elite (mini-chefe)')
  leg(lambda a, b: d.polygon([(a, b - 10), (a - 8, b + 7), (a + 8, b + 7)], fill=(255, 140, 30)), 'Fogueira (volta ao morrer)')
  leg(lambda a, b: d.polygon([(a, b - 10), (a - 9, b + 7), (a + 9, b + 7)], fill=(255, 214, 70)), 'Obstáculo (▲ sobe, ▼ desce)')
  leg(lambda a, b: (d.line([a - 6, b - 6, a + 6, b + 6], fill='white', width=2), d.line([a - 6, b + 6, a + 6, b - 6], fill='white', width=2)), 'Beco sem saída')
  leg(lambda a, b: d.ellipse([a - 12, b - 12, a + 12, b + 12], fill=(150, 10, 20), outline=(255, 210, 90), width=2), 'Chefe')
  leg(lambda a, b: d.rectangle([a - 11, b - 7, a + 11, b + 7], fill=(214, 160, 40)), 'Baú')
  # perfil
  PY0, PY1 = 1150, 1460
  d.rectangle([30, PY0 - 10, W - 24, PY1 + 10], fill=(14, 13, 16), outline=(70, 60, 60))
  d.text((44, PY0), 'Perfil do caminho (altura do chão ao longo do percurso)', font=f16b, fill=(255, 210, 150))
  dist = [0]
  for i in range(1, len(cam)): dist.append(dist[-1] + math.hypot(cam[i]['x'] - cam[i - 1]['x'], cam[i]['y'] - cam[i - 1]['y']))
  hs = [c['h'] for c in cam]; lo, hi = min(hs) - 2, max(hs) + 4
  Q = lambda s, h: (70 + s / dist[-1] * (W - 160), PY1 - 20 - (h - lo) / (hi - lo) * (PY1 - PY0 - 70))
  pts = []
  for i, c in enumerate(cam):
    o = c.get('obs')
    if i and o in ('esc', 'bur', 'deg'):
      s = (dist[i - 1] + dist[i]) / 2; pts.append(Q(s, cam[i - 1]['h'])); pts.append(Q(s, c['h']))
    pts.append(Q(dist[i], c['h']))
  poly = pts + [(pts[-1][0], PY1), (pts[0][0], PY1)]
  d.polygon(poly, fill=cor(hmax))
  d.line(pts, fill=(255, 240, 210), width=3)
  for i, c in enumerate(cam):
    o = c.get('obs')
    if o and i:
      s = (dist[i - 1] + dist[i]) / 2; q = Q(s, max(cam[i - 1]['h'], c['h']))
      rotulo((q[0] - 30, q[1] - 26 - (18 if i % 2 else 0)), OBS[o][0], (255, 230, 150))
  for k, i in enumerate(D['ondasEm'][:D['ondas']]):
    i = min(i, len(cam) - 2); q = Q(dist[i], hs[i])
    d.ellipse([q[0] - 9, q[1] + 6, q[0] + 9, q[1] + 24], fill=(196, 36, 36))
    d.text((q[0] - 4 - (3 if k >= 9 else 0), q[1] + 7), str(k + 1), font=f12, fill='white')
  q = Q(dist[-1], hs[-1]); d.text((q[0] - 50, q[1] - 30), 'CHEFE', font=f16b, fill=(255, 120, 110))
  q = Q(0, hs[0]); d.text((q[0], q[1] - 30), 'SELO', font=f16b, fill=(150, 200, 255))
  for h in range(int(math.ceil(lo / 5) * 5), int(hi) + 1, 5):
    q = Q(0, h); d.text((36, q[1] - 8), f'{h} m', font=f12, fill=(160, 150, 150))
  return img

def quebra(t, n):
  out, cur = [], ''
  for w in t.split(' '):
    if len(cur) + len(w) + 1 > n and cur: out.append(cur); cur = w
    else: cur = (cur + ' ' + w).strip()
  if cur: out.append(cur)
  return out

if __name__ == '__main__':
  import sys
  out = sys.argv[1]
  for D in DUNGEONS:
    im = desenhar(D)
    im.save(f"{out}/dungeon-{D['n']}-{D['nome'].lower().replace(' ', '-').replace('ã', 'a').replace('ç', 'c').replace('â','a')}.jpg", quality=88)
    print('ok', D['n'])
