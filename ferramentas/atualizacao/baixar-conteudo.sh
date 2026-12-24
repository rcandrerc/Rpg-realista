#!/bin/bash
# Baixa o release "conteudo" (cardápio conteudo*.json, completo em partes e deltas) para a pasta do site e confere.
# 2026-12-24 (publicação 3298): o apk.yml trocou o conteudo-4.7.json no meio do download, o erro foi ignorado e o site
# ficou 3 min sem o cardápio. Agora: tenta de novo e, se ainda faltar algo, sai com erro ANTES de publicar (o site e o
# balde ficam com a versão anterior). Quem trocou o arquivo chama o pages.yml no fim (publicar-conteudo.sh), então a
# publicação seguinte leva a versão nova.
# Uso: baixar-conteudo.sh PASTA   (TENTATIVAS e ESPERA em segundos: só para o teste)
set -uo pipefail
PASTA="${1:?uso: baixar-conteudo.sh PASTA}"
PRECISA="${PRECISA:-conteudo-4.7.json}" # o cardápio do motor que os celulares usam hoje
TENTATIVAS="${TENTATIVAS:-5}"
ESPERA="${ESPERA:-20}"
mkdir -p "$PASTA"

# todo arquivo citado por um cardápio está na pasta, com o tamanho certo; o que veio cortado sai para baixar de novo
confere() {
  local j arq tam ok=0
  [ -s "$PASTA/$PRECISA" ] || { echo "falta $PRECISA"; ok=1; }
  for j in "$PASTA"/conteudo*.json; do
    [ -f "$j" ] || continue
    jq -e '.versao and .completo.partes' "$j" > /dev/null 2>&1 || { echo "$(basename "$j") estragado"; ok=1; continue; }
    while read -r arq tam; do
      [ "$(stat -c%s "$PASTA/$arq" 2>/dev/null)" = "$tam" ] && continue
      echo "falta $arq ($(basename "$j"))"; rm -f "${PASTA:?}/${arq:?}"; ok=1
    done < <(jq -r '(.completo.partes[], .deltas[]?, (.ponte.deltas[]?)) | "\(.arq) \(.tamanho)"' "$j")
  done
  return $ok
}

for n in $(seq "$TENTATIVAS"); do
  # o cardápio muda com o mesmo nome: vem sempre de novo. As partes e os deltas têm a versão no nome e nunca mudam
  rm -f "${PASTA:?}"/conteudo*.json
  gh release download conteudo -D "$PASTA" --skip-existing || echo "download falhou (tentativa $n de $TENTATIVAS)"
  if confere; then echo "conteúdo completo: versão $(jq -r .versao "$PASTA/$PRECISA")"; exit 0; fi
  [ "$n" = "$TENTATIVAS" ] || sleep "$ESPERA"
done
echo "::error::O release conteudo está incompleto: não publica, o site continua na versão anterior. A próxima publicação leva a nova."
exit 1
