#!/bin/bash
# Simulação dos clãs bot no PC da nuvem (builds-runner), em segundo plano: roda o semana.mjs do commit pedido em ~/sim/<NOME>
# (log.txt, todos.json gravado a cada dia fechado; a tabela do dia: node ferramentas/simular-bots/tabela.mjs ~/sim/<NOME>/todos.json).
# Com um link de envio do Oracle (PAR) em ~/.par-envio (nunca no repositório), manda o resumo e o JSON para o bucket a cada 10 min.
# Uso: REF=<commit> NOME=sem31 DIAS=10 bash rodar-nuvem.sh
set -u
REF=${REF:?commit}; NOME=${NOME:?nome}; DIAS=${DIAS:-10}; DT=${DT:-0.25}
PAR=$(cat ~/.par-envio 2>/dev/null); BASE=~/sim; D=$BASE/$NOME; mkdir -p "$D"
envia() { [ -n "$PAR" ] || return 0; for f in "$@"; do [ -f "$D/$f" ] && curl -s -m 120 -X PUT --data-binary @"$D/$f" "${PAR}simulacao/$NOME/$f" > /dev/null; done; }
if [ ! -d $BASE/rpg/.git ]; then git clone -q --filter=blob:none --no-checkout https://github.com/rcandrerc/rpg-realista $BASE/rpg; fi
cd $BASE/rpg && git fetch -q origin "$REF" && git checkout -q -f FETCH_HEAD || { echo "sem o commit $REF" > "$D/log.txt"; envia log.txt; exit 1; }
git rev-parse HEAD > "$D/commit.txt"; date -u +%FT%TZ > "$D/inicio.txt"
( SAIDA="$D/todos.json" nice -n 10 node --max-old-space-size=2500 ferramentas/simular-bots/semana.mjs "$DIAS" "$DT" > "$D/log.txt" 2>&1; echo "fim $?" > "$D/fim.txt" ) &
SIM=$!
while kill -0 $SIM 2>/dev/null; do sleep 600; grep -v "fora da grade" "$D/log.txt" > "$D/resumo.txt"; envia resumo.txt todos.json inicio.txt commit.txt; done
grep -v "fora da grade" "$D/log.txt" > "$D/resumo.txt"; envia resumo.txt todos.json fim.txt
