#!/bin/bash
# Máquina própria (Oracle): a pasta de modelos e a importação do Godot ficam no disco dela entre um build e outro, em vez de
# baixar as duas do cache do GitHub a cada vez (25/12). Troca de lugar com mv (na hora, sem copiar).
# Só vale a cópia feita com a MESMA chave que o cache do GitHub entregaria agora: o resultado é o de antes, só mais rápido.
# Não bateu, não tem, ou outro build está usando: o actions/cache baixa como sempre.
# Uso (na raiz do repositório):
#   guardado.sh buscar  modelos|importacao CHAVE   -> grava GUARDADO_MODELOS=1 / GUARDADO_IMPORTACAO=1 no GITHUB_ENV
#   guardado.sh guardar modelos|importacao CHAVE
set -euo pipefail
FAZ="$1"; QUE="$2"; CHAVE="${3:-}"
CASA="${GUARDADO:-$HOME/.aethra/guardado}"; COFRE="$CASA/$QUE"; J=godot-prototipo
[ -n "$CHAVE" ] || { echo "$QUE: sem chave, fica com o cache do GitHub"; exit 0; }
mkdir -p "$CASA"
case "$FAZ" in
  buscar)
    [ "$(cat "$COFRE/chave" 2>/dev/null)" = "$CHAVE" ] || { echo "$QUE: a cópia daqui não é a da chave $CHAVE"; exit 0; }
    MEU="$CASA/.$QUE.$$"
    mv "$COFRE" "$MEU" 2>/dev/null || { echo "$QUE: outro build está usando"; exit 0; } # mv é atômico: só um leva
    if [ "$QUE" = modelos ]; then rm -rf "$J/modelos"; mv "$MEU/pasta" "$J/modelos"
    else rm -rf "$J/.godot"; mv "$MEU/pasta" "$J/.godot"; tar -xf "$MEU/imports.tar" -C "$J"; fi
    rm -rf "$MEU"
    echo "GUARDADO_${QUE^^}=1" >> "${GITHUB_ENV:-/dev/null}"
    echo "$QUE: do disco desta máquina ($CHAVE)" ;;
  guardar)
    # disco apertado (25/12 chegou a 100% e a máquina parou): não guarda e solta a cópia velha; o próximo build baixa do cache
    LIVRE=$(df -Pk "$CASA" | awk 'NR==2 {print int($4/1048576)}')
    if [ "${LIVRE_GB:-$LIVRE}" -lt 3 ]; then rm -rf "$COFRE"; echo "::warning::$QUE: só ${LIVRE_GB:-$LIVRE} GB livres no disco, não guardei"; exit 0; fi
    NOVO="$CASA/.$QUE.novo.$$"; rm -rf "$NOVO"; mkdir -p "$NOVO"
    if [ "$QUE" = modelos ]; then
      [ -d "$J/modelos" ] || exit 0; mv "$J/modelos" "$NOVO/pasta"
    else
      [ -d "$J/.godot" ] || exit 0
      (cd "$J" && find . -path ./.godot -prune -o -name '*.import' -print0 | tar --null -cf "$NOVO/imports.tar" -T -)
      mv "$J/.godot" "$NOVO/pasta"
    fi
    echo "$CHAVE" > "$NOVO/chave"
    rm -rf "$COFRE"; mv -T "$NOVO" "$COFRE" 2>/dev/null || rm -rf "$NOVO"
    # sobra de build que caiu no meio
    find "$CASA" -maxdepth 1 -name '.*.*' -mmin +180 -exec rm -rf {} + 2>/dev/null || true
    echo "$QUE: guardado nesta máquina ($CHAVE)" ;;
  *) echo "uso: guardado.sh buscar|guardar modelos|importacao CHAVE" >&2; exit 2 ;;
esac
