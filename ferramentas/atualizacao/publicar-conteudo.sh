#!/bin/bash
# APK casca (roda no apk.yml, em cada push na main, depois do publicar.sh). Detalhes: ferramentas/atualizacao/LEIAME.md
#
# O APK casca não traz o jogo. O app lê atualizacao/conteudo.json e baixa:
#   - completo: o jogo inteiro de uma versão, em partes de 45 MB (completo-ID.parteNN);
#   - deltas: só o que mudou depois do completo, um por versão, em ordem (delta-VERSAO.pck).
# Cada build novo vira um delta (godot --export-patch contra o completo + os deltas anteriores). Quando os deltas
# passam de LIMITE_DELTAS, o build vira o completo novo e a corrente zera.
# Ponte (André 2026-11-16, "só baixar o que está faltando"): no completo novo, o conteudo.json leva "ponte" =
# {completo velho, para: completo novo, deltas: a corrente velha + o delta deste build}. O app novo (inicio.gd
# _casca_ponte) que tem o completo velho baixa só esses deltas em vez do jogo inteiro. Os arquivos da ponte continuam
# no release e na Oracle até o próximo completo. APK casca antigo ignora a ponte e baixa o completo, como antes.
# Tudo fica no release "conteudo" (privado, fonte da verdade) e o pages.yml copia para o site.
# Com ORACLE_PAR (link pré-autenticado de escrita do balde) e ORACLE_URL (endereço público do balde), os arquivos
# também sobem para a Oracle e o conteudo.json manda o app baixar de lá (url_base).
#
# Uso: publicar-conteudo.sh CODIGO   (o base-CODIGO.pck completo já está na raiz)
set -euo pipefail
cd "$(dirname "$0")/../.."
CODIGO="$1"
# André 2026-11-16 (pediu): era 60 MB e a corrente enchia quase todo dia, e aí todo mundo baixava o jogo inteiro
# (254 MB) de novo. Com 150 MB, o download inteiro vem a cada poucos dias; o celular guarda até ~90 MB a mais.
LIMITE_DELTAS=$((150 * 1024 * 1024))
PARTE=45M
TMP=/tmp/conteudo
rm -rf "$TMP" && mkdir -p "$TMP/antigo" "$TMP/novo"
# Uma corrente por motor (2026-11-12, Godot 4.5 -> 4.7): pacote de um motor não abre no outro. O 4.5 segue em
# conteudo.json (parado na última versão dele, para o APK casca antigo continuar abrindo); os outros em
# conteudo-MAIOR.MENOR.json, que é o que o inicio.gd do APK novo lê. A primeira vez de um motor vira completo.
MOTOR=$("$GODOT_BIN" --version | head -n1 | cut -d. -f1,2)
case "$MOTOR" in 4.5) JSON=conteudo.json ;; [0-9]*.[0-9]*) JSON="conteudo-$MOTOR.json" ;; *) echo "::error::versão do Godot não reconhecida: $MOTOR"; exit 1 ;; esac
echo "Motor $MOTOR: corrente $JSON"

gh release view conteudo > /dev/null 2>&1 || gh release create conteudo --target main --prerelease --title "Conteúdo do APK casca" \
  --notes "Jogo completo em partes + mudanças. O app (APK casca) baixa daqui pelo site. Gerado pelo apk.yml; não mexer à mão."

sha() { sha256sum "$1" | cut -d' ' -f1; }
tam() { stat -c%s "$1"; }

rebase=0
if gh release download conteudo -p "$JSON" -D "$TMP/antigo" --clobber 2>/dev/null; then
  [ "$JSON" = conteudo.json ] || mv "$TMP/antigo/$JSON" "$TMP/antigo/conteudo.json"
  # Build velho não passa por cima do novo (André 2026-12-24): a fila do pacote anda por ordem de chegada, não de merge.
  # O 5924 exportou modelos, chegou depois do 5925 e desfez a vila nova; o 5930 refez: 38 MB a mais em cada celular.
  # O que está no ar já traz tudo deste build (a main só cresce).
  NO_AR=$(jq -r '.versao' "$TMP/antigo/conteudo.json")
  if [[ "$NO_AR" =~ ^[0-9]+$ ]] && [ "$NO_AR" -gt "$CODIGO" ]; then
    echo "::notice::A versão $NO_AR, mais nova, já está no ar e traz este build ($CODIGO): nada a publicar."
    exit 0
  fi
  COMP_ID=$(jq -r '.completo.id' "$TMP/antigo/conteudo.json")
  echo "Completo atual: $COMP_ID; deltas: $(jq -r '[.deltas[].versao] | join(",")' "$TMP/antigo/conteudo.json")"
  # tudo numa chamada só: o gh baixa vários ao mesmo tempo (25/12: um por um, 55 arquivos levavam 41 s)
  mapfile -t BAIXAR < <(jq -r '.completo.partes[].arq, .deltas[].arq' "$TMP/antigo/conteudo.json")
  gh release download conteudo $(printf -- '-p %s ' "${BAIXAR[@]}") -D "$TMP/antigo" --clobber
  for arq in "${BAIXAR[@]}"; do [ -f "$TMP/antigo/$arq" ] || { echo "::error::o release conteudo não tem $arq"; exit 1; }; done
  cat $(jq -r '.completo.partes[].arq' "$TMP/antigo/conteudo.json" | sed "s|^|$TMP/antigo/|") > "$TMP/antigo/completo.pck"
  PATCHES="$TMP/antigo/completo.pck"
  for arq in $(jq -r '.deltas[].arq' "$TMP/antigo/conteudo.json"); do
    PATCHES="$PATCHES,$TMP/antigo/$arq"
  done
  (cd godot-prototipo && $GODOT_BIN --headless --export-patch Android "$TMP/novo/delta-$CODIGO.pck" --patches "$PATCHES")
  SOMA=$(( $(jq '[.deltas[].tamanho] | add // 0' "$TMP/antigo/conteudo.json") + $(tam "$TMP/novo/delta-$CODIGO.pck") ))
  echo "Delta $CODIGO: $(( $(tam "$TMP/novo/delta-$CODIGO.pck") / 1024 )) KB; corrente: $((SOMA / 1048576)) MB"
  [ "$SOMA" -gt "$LIMITE_DELTAS" ] && rebase=1
else
  rebase=1
fi

if [ "$rebase" = 1 ]; then
  echo "Completo novo: $CODIGO (o app novo segue pela ponte; só o APK antigo e instalação nova baixam o jogo inteiro)"
  PONTE=null
  if [ -f "$TMP/antigo/conteudo.json" ] && [ -f "$TMP/novo/delta-$CODIGO.pck" ]; then
    d="$TMP/novo/delta-$CODIGO.pck"
    PONTE=$(jq -c --arg v "$CODIGO" --arg arq "delta-$CODIGO.pck" --arg t "$(tam "$d")" --arg s "$(sha "$d")" \
      '{completo: .completo.id, para: $v, deltas: (.deltas + [{versao: $v, arq: $arq, tamanho: ($t|tonumber), sha256: $s}])}' \
      "$TMP/antigo/conteudo.json")
    mv "$d" "$TMP/ponte-delta.pck"
    echo "Ponte: completo $(echo "$PONTE" | jq -r .completo) + $(echo "$PONTE" | jq '.deltas | length') deltas = completo $CODIGO"
  fi
  rm -f "$TMP/novo/"*
  [ -f "$TMP/ponte-delta.pck" ] && mv "$TMP/ponte-delta.pck" "$TMP/novo/delta-$CODIGO.pck"
  split -b "$PARTE" -d -a 2 "base-$CODIGO.pck" "$TMP/novo/completo-$CODIGO.parte"
  partes=$(for f in "$TMP/novo/completo-$CODIGO.parte"*; do
    printf '{"arq":"%s","tamanho":%s,"sha256":"%s"}\n' "$(basename "$f")" "$(tam "$f")" "$(sha "$f")"; done | jq -s .)
  jq -n --arg v "$CODIGO" --argjson partes "$partes" --arg t "$(tam "base-$CODIGO.pck")" --arg c "${GITHUB_SHA::7}" --argjson ponte "$PONTE" \
    '{versao: $v, commit: $c, completo: {id: $v, tamanho: ($t|tonumber), partes: $partes}, deltas: []} + (if $ponte == null then {} else {ponte: $ponte} end)' > "$TMP/novo/conteudo.json"
else
  d="$TMP/novo/delta-$CODIGO.pck"
  jq --arg v "$CODIGO" --arg arq "delta-$CODIGO.pck" --arg t "$(tam "$d")" --arg s "$(sha "$d")" --arg c "${GITHUB_SHA::7}" \
    '.versao = $v | .commit = $c | .deltas += [{versao: $v, arq: $arq, tamanho: ($t|tonumber), sha256: $s}]' \
    "$TMP/antigo/conteudo.json" > "$TMP/novo/conteudo.json"
fi

# Oracle (opcional): sobe os arquivos novos e aponta o app para lá
# Sem o secret, usa o link guardado no repositório privado (André autorizou, 2026-11-03). Cópia oficial: fontes chaves/oracle-par-envio.txt
ARQ_PAR="$(dirname "$0")/oracle-par-envio.txt"
[ -z "${ORACLE_PAR:-}" ] && [ -f "$ARQ_PAR" ] && ORACLE_PAR="$(head -n1 "$ARQ_PAR")"
ORACLE_URL="${ORACLE_URL:-https://objectstorage.sa-saopaulo-1.oraclecloud.com/n/gri0v6lf72rz/b/Aethra-jofo/o/}"
if [ -n "${ORACLE_PAR:-}" ] && [ -n "${ORACLE_URL:-}" ]; then
  # Compactado (2026-11-19): as texturas dos personagens comprimidas para a placa (ETC2) deixaram o pacote ~2x maior, mas
  # elas compactam bem (203 MB -> ~49 MB). Sobe em gzip com "Content-Encoding: gzip": o HTTPRequest do app (accept_gzip,
  # ligado por padrão em todo Godot 4) abre sozinho e grava o arquivo igual ao de antes (mesmo sha256 do conteudo.json).
  # Depois de subir, confere baixando como o app; se não bater (ou quase não compactou), sobe o arquivo cru como antes.
  # sobe $1 com o nome $2 compactado; se não conferir, sobe cru por cima; devolve 1 (sem subir nada) se quase não compacta
  subir_gz() {
    gzip -6 -n -c "$1" > "$TMP/gz"
    [ "$(tam "$TMP/gz")" -lt $(( $(tam "$1") * 9 / 10 )) ] || return 1
    curl -fsS -X PUT -H "Content-Encoding: gzip" -H "Content-Type: application/octet-stream" --data-binary @"$TMP/gz" "${ORACLE_PAR%/}/$2" > /dev/null
    if [ "$(curl -fsS --compressed "${ORACLE_URL%/}/$2" | sha256sum | cut -d' ' -f1)" = "$(sha "$1")" ]; then
      echo "balde: $2 compactado ($(( $(tam "$1") / 1048576 )) -> $(( $(tam "$TMP/gz") / 1048576 )) MB)"
      return 0
    fi
    echo "::warning::balde: $2 compactado não conferiu; sobe cru"
    curl -fsS -X PUT --data-binary @"$1" "${ORACLE_PAR%/}/$2" > /dev/null
  }
  for f in "$TMP/novo/"*; do
    n="$(basename "$f")"
    [ "$n" = conteudo.json ] && continue
    subir_gz "$f" "$n" && continue
    curl -fsS -X PUT -H "opc-meta-cru: sim" --data-binary @"$f" "${ORACLE_PAR%/}/$n" > /dev/null
  done
  rm -f "$TMP/gz"
  if [ "$rebase" = 0 ]; then # garante que o completo e os deltas antigos também estão lá (primeira vez com Oracle)
    # Completo que subiu cru antes do gzip (2026-11-19, Presidente: "refaça o pacote completo já compactado"; o 2720
    # tinha 415 MB, em gzip ~190 MB): sobe de novo compactado, uma vez só (depois o balde já responde com gzip).
    # Mesmo conteúdo e mesmo sha256, então o conteudo.json não muda e o app não baixa nada a mais. Vale também para os
    # deltas da ponte (quem ainda tem o completo velho baixa por eles; 2746 e 2755 tinham 73 e 81 MB crus). O que não
    # compacta fica cru com a marca opc-meta-cru, para não ser baixado e testado de novo a cada build.
    # O cabeçalho dos ~55 arquivos sai de 12 em 12 (25/12: um por um eram ~40 s de cada atualização).
    falta_gz() { # imprime o nome se o balde não tem o arquivo compactado (nem marcado como cru)
      curl -fsS --retry 2 -m 30 -o /dev/null -D - -I "$1" 2>/dev/null | grep -qi '^content-encoding: *gzip\|^opc-meta-cru:' || basename "$1"
    }
    export -f falta_gz
    jq -r '.completo.partes[].arq, .deltas[].arq, (.ponte.deltas[]?.arq)' "$TMP/antigo/conteudo.json" | sort -u |
      sed "s|^|${ORACLE_URL%/}/|" | xargs -P 12 -I{} bash -c 'falta_gz "$1"' _ {} > "$TMP/faltam.txt"
    for arq in $(cat "$TMP/faltam.txt"); do
      [ -f "$TMP/antigo/$arq" ] || gh release download conteudo -p "$arq" -D "$TMP/antigo" --clobber || continue
      subir_gz "$TMP/antigo/$arq" "$arq" ||
        curl -fsS -X PUT -H "opc-meta-cru: sim" --data-binary @"$TMP/antigo/$arq" "${ORACLE_PAR%/}/$arq" > /dev/null
    done
  fi
  jq --arg u "${ORACLE_URL%/}/" '.url_base = $u' "$TMP/novo/conteudo.json" > "$TMP/novo/c.json" && mv "$TMP/novo/c.json" "$TMP/novo/conteudo.json"
fi
jq -c '{versao, commit, completo: .completo.id, deltas: (.deltas | length)}' "$TMP/novo/conteudo.json"
[ "$JSON" = conteudo.json ] || mv "$TMP/novo/conteudo.json" "$TMP/novo/$JSON"

# O app já pode baixar: os pedaços estão no balde, então o cardápio vai para lá agora, sem esperar o site ficar pronto
# (25/12, André: "otimizar o máximo possível"; a espera pelo pages.yml custava ~80 s, até 230 s com fila). O site publica
# o mesmo cardápio logo depois; o espelhar-balde.sh nunca põe um mais velho por cima. Falhou aqui: chega pelo site.
if [ -n "${ORACLE_PAR:-}" ] && [ -n "${ORACLE_URL:-}" ]; then
  mkdir -p "$TMP/dist/atualizacao" && cp "$TMP/novo/$JSON" "$TMP/dist/atualizacao/"
  SO_CARDAPIO=1 bash "$(dirname "$0")/espelhar-balde.sh" "$TMP/dist" || echo "::warning::o cardápio não foi direto para o balde; vai pelo site"
fi

# release: sobe os novos e apaga o que saiu da corrente (de todas as correntes: a do 4.5 fica guardada para o APK antigo)
gh release upload conteudo "$TMP/novo/"* --clobber
mkdir -p "$TMP/todas"
manter=$(echo "$JSON"; for j in $(gh release view conteudo --json assets -q '.assets[].name' | grep -E '^conteudo(-[0-9]+\.[0-9]+)?\.json$'); do
  gh release download conteudo -p "$j" -D "$TMP/todas" --clobber > /dev/null
  echo "$j"; jq -r '.completo.partes[].arq, .deltas[].arq, (.ponte.deltas[]?.arq)' "$TMP/todas/$j"
done)
for velho in $(gh release view conteudo --json assets -q '.assets[].name'); do
  echo "$manter" | grep -qx "$velho" || gh release delete-asset conteudo "$velho" -y
done

# site (o publicar.sh já chamou antes; esta chamada mais nova cancela a outra e leva o conteúdo novo junto)
[ -n "${SITE_AQUI:-}" ] || gh workflow run pages.yml --ref main # SITE_AQUI=1: o job site do apk.yml publica
