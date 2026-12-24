# Abertura do símbolo AOE (tela de login, André 2026-12-24)
- `abertura.html`: desenha as 3 prévias no navegador (modo 3 = "Anel de fogo", a escolhida). Precisa das fontes Cinzel Decorative
  (SIL OFL, google/fonts `ofl/cinzeldecorative`) em `fontes/cdb.ttf` e `fontes/cd.ttf` ao lado da página.
- `exporta.js <pasta>`: tira as camadas que o app usa (`godot-prototipo/ui/abertura/`: fundo, A, E, anel, símbolo, letras do nome,
  brasa e o atlas de 48 quadros da chama, 2 s em laço). Medidas em `meta.json` vão para as constantes de `abertura_simbolo.gd`.
- `grava.js <modos> <tempos|video> <pasta>`: quadros JPEG das prévias. Rode com `NODE_PATH=$(npm root -g) node ...` (Playwright).
- Sons da batida: arquivos de `godot-prototipo/sons/` já livres (ver README); horários em `SONS` de `abertura_simbolo.gd`.
