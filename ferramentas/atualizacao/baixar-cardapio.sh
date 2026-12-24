#!/bin/bash
# Põe no site os arquivos de atualização do app (releases "atualizacao" e "conteudo"). Usado pelo pages.yml.
# 2026-12-24: o apk.yml trocou o conteudo-4.7.json no release bem na hora em que o site baixava (404). O passo só avisava,
# e o site ficou uns 4 min sem o cardápio do app. Agora tenta de novo; se o cardápio não vier, falha sem publicar, e o
# site que está no ar continua servindo o anterior.
# Uso: baixar-cardapio.sh client/dist   (ESPERA = segundos entre as tentativas)
set -euo pipefail
PASTA="${1:-client/dist}/atualizacao"
mkdir -p "$PASTA"
gh release download atualizacao -D "$PASTA" --clobber || echo "Ainda sem release atualizacao"
for vez in 1 2 3 4 5 6; do
  # começa do zero: sobra de uma tentativa pela metade não conta como baixado
  rm -f "$PASTA"/conteudo*.json
  if gh release download conteudo -D "$PASTA" --clobber && jq -e '.versao and .completo.id' "$PASTA/conteudo-4.7.json" > /dev/null; then
    ls -la "$PASTA"
    exit 0
  fi
  echo "Cardápio do app não veio inteiro (tentativa $vez)"
  sleep "${ESPERA:-10}"
done
echo "::error::Sem o conteudo-4.7.json do release: o site não é publicado para não tirar a atualização do ar."
exit 1
