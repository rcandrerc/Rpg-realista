#!/bin/bash
# Copia para o balde da Oracle os arquivos pequenos que dizem "qual é a versão nova" (André 2026-11-18: o jogo não
# pode depender do GitHub para atualizar; com o repositório privado a cota de artefatos estourou e o site não saiu):
#   - servidor/pacote.json e servidor/pacote-versao.txt (o servidor do jogo lê daqui; server/atualizar.js)
#   - conteudo*.json (o "cardápio" do app; o app lê daqui depois que o jogo grava o endereço no user://motor.cfg,
#     ver godot-prototipo/balde_cardapio.gd). Os pedaços pesados já estão no balde (publicar-conteudo.sh).
# Roda ANTES de publicar no Pages: se o Pages falhar, o balde já tem a versão nova.
# Ordem: servidor primeiro (pacote antes da versão), cardápio do app por último.
# Uso: espelhar-balde.sh client/dist
# SO_CARDAPIO=1 (publicar-conteudo.sh, 25/12): só o cardápio do app, na hora em que o pacote fica pronto. A limpeza e o
# publicado.txt ficam para o site, que vem depois.
set -euo pipefail
DIST="${1:-client/dist}"
ARQ_PAR="$(dirname "$0")/oracle-par-envio.txt"
[ -z "${ORACLE_PAR:-}" ] && [ -f "$ARQ_PAR" ] && ORACLE_PAR="$(head -n1 "$ARQ_PAR")"
ORACLE_URL="${ORACLE_URL:-https://objectstorage.sa-saopaulo-1.oraclecloud.com/n/gri0v6lf72rz/b/Aethra-jofo/o/}"
if [ -z "${ORACLE_PAR:-}" ]; then
  echo "::warning::Sem ORACLE_PAR: o balde não recebeu o cardápio desta versão (o Pages continua servindo)."
  exit 0
fi
sobe() { # arquivo nome-no-balde
  curl -fsS --retry 4 --retry-all-errors -X PUT --data-binary @"$1" "${ORACLE_PAR%/}/$2" > /dev/null
  echo "balde: $2"
}
if [ -f "$DIST/servidor/pacote.json" ] && [ -f "$DIST/servidor/pacote-versao.txt" ]; then
  sobe "$DIST/servidor/pacote.json" servidor/pacote.json
  sobe "$DIST/servidor/pacote-versao.txt" servidor/pacote-versao.txt
fi
# Limpeza (André 2026-12-17: o balde chegou a 89 GiB de pacotes velhos, R$ 0,37/dia; "não acumula, sempre substitui"):
# o que o cardápio velho do balde citava e nenhum cardápio novo cita mais sai do balde, como o publicar-conteudo.sh já faz
# na release do GitHub. Só apaga completo-N.parteNN e delta-V.pck (nada mais), só DEPOIS de o cardápio novo estar no balde
# (assim ninguém recebe um cardápio que cita arquivo apagado), e sem nunca falhar o build (best-effort).
# 25/12: o cardápio chega ao balde antes do site, então o velho a comparar é também o que o Pages ainda serve.
PAGES_URL="${PAGES_URL:-https://rcandrerc.github.io/Rpg-realista/atualizacao/}"
CITADOS='[.completo.partes[]?, .deltas[]?, (.ponte.deltas[]?)] | .[].arq'
ANTIGOS="$(mktemp -d)"
for j in "$DIST"/atualizacao/conteudo*.json; do
  [ -f "$j" ] || continue
  [ "$(jq -r '.url_base // ""' "$j")" = "${ORACLE_URL%/}/" ] || continue
  curl -fsS --compressed -m 30 "${ORACLE_URL%/}/$(basename "$j")" -o "$ANTIGOS/$(basename "$j")" 2>/dev/null || rm -f "$ANTIGOS/$(basename "$j")"
done
for j in "$DIST"/atualizacao/conteudo*.json; do
  [ -f "$j" ] || continue
  # só cardápio que manda baixar do balde (url_base); os outros continuam só no Pages
  [ "$(jq -r '.url_base // ""' "$j")" = "${ORACLE_URL%/}/" ] || continue
  # nunca um cardápio mais velho por cima do novo (um site que começou antes pode terminar depois do pacote seguinte)
  no_balde=$(jq -r '.versao // 0' "$ANTIGOS/$(basename "$j")" 2>/dev/null || echo 0); este=$(jq -r '.versao // 0' "$j")
  if [[ "$no_balde" =~ ^[0-9]+$ && "$este" =~ ^[0-9]+$ ]] && [ "$no_balde" -gt "$este" ]; then
    echo "balde: $(basename "$j") já está na $no_balde, mais nova que a $este: fica"; continue
  fi
  sobe "$j" "$(basename "$j")"
done
[ -z "${SO_CARDAPIO:-}" ] || exit 0
limpar_balde() {
  for j in "$DIST"/atualizacao/conteudo*.json; do
    [ -f "$j" ] || continue
    curl -fsS --compressed -m 30 "${PAGES_URL%/}/$(basename "$j")?t=$(date +%s)" -o "$ANTIGOS/pages-$(basename "$j")" 2>/dev/null &&
      jq -e '.completo.partes' "$ANTIGOS/pages-$(basename "$j")" > /dev/null 2>&1 || rm -f "$ANTIGOS/pages-$(basename "$j")"
  done
  ls "$ANTIGOS"/*conteudo*.json > /dev/null 2>&1 || return 0
  local novos="$ANTIGOS/novos.txt" velhos="$ANTIGOS/velhos.txt" n=0
  # em uso = citado por QUALQUER cardápio do site novo ou por qualquer cardápio que o balde serve agora
  { for j in "$DIST"/atualizacao/conteudo*.json; do jq -r "$CITADOS" "$j"; done
    for j in "$ANTIGOS"/conteudo*.json; do
      curl -fsS --compressed -m 30 "${ORACLE_URL%/}/$(basename "$j")" 2>/dev/null | jq -r "$CITADOS"
    done; } 2>/dev/null | sort -u > "$novos"
  # candidatos = citados pelo cardápio velho do balde (já lido acima, antes de subir o novo)
  for j in "$ANTIGOS"/*conteudo*.json; do jq -r "$CITADOS" "$j"; done 2>/dev/null | sort -u > "$velhos"
  # o cardápio novo tem de estar no ar e citar arquivos; senão não apaga nada
  [ "$(wc -l < "$novos")" -ge 5 ] || { echo "balde: sem limpeza (cardápio novo pequeno demais)"; return 0; }
  for arq in $(comm -23 "$velhos" "$novos" | grep -E '^(completo-[0-9]+\.parte[0-9]+|delta-[0-9.]+\.pck)$'); do
    [ "$n" -lt 400 ] || break
    if curl -fsS -X DELETE "${ORACLE_PAR%/}/$arq" > /dev/null 2>&1; then n=$((n+1)); echo "balde: apagado $arq"
    else echo "::warning::balde: não consegui apagar $arq (o link de escrita pode não permitir apagar; apagar à mão)"; break; fi
  done
  echo "balde: $n arquivos velhos apagados"
}
limpar_balde || true
# por último: qual commit está no ar (ferramentas/atualizacao/janela-publicar.mjs compara com ele o que mudou em shared/)
if [ -n "${GITHUB_SHA:-}" ]; then
  printf '%s\n' "${GITHUB_SHA:0:40}" > "$DIST/publicado.txt"
  sobe "$DIST/publicado.txt" publicado.txt
fi
