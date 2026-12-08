#!/usr/bin/env bash
# Quadro parado atrás da capa (Firebase 2026-12-07, Galaxy A15 e S9): servidor local + rede.gd com o quadro parado de
# propósito (quadro_parado_teste.gd). Uns 3 minutos.
# Uso: GODOT_BIN=/caminho/do/godot ferramentas/motor/quadro_parado.sh
set -euo pipefail
raiz="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d)"; srv="$tmp/srv"; proj="$tmp/proj"; mkdir -p "$srv" "$proj"
porta=$((2600 + RANDOM % 300))
SESSAO=$(node "$raiz/ferramentas/motor/sessao.mjs" "$srv" 2>/dev/null | tail -n1)
(cd "$raiz/server" && DADOS="$srv" PORT=$porta node index.js > "$srv/log.txt" 2>&1) & pid=$!
trap 'kill $pid 2>/dev/null; rm -rf "$tmp"' EXIT
# o servidor pode ouvir só no IPv6 (::1), como na máquina do GitHub: usa o endereço que responde
srvurl=""
for i in $(seq 1 40); do
  for h in 127.0.0.1 '[::1]'; do curl -s -m 2 "http://$h:$porta/saude" > /dev/null && srvurl="http://$h:$porta" && break 2; done
  sleep 0.5
done
printf 'config_version=5\n' > "$proj/project.godot"
cp "$raiz/godot-prototipo/rede.gd" "$raiz/godot-prototipo/msgpack.gd" "$raiz/ferramentas/motor/quadro_parado_teste.gd" "$proj/"
RPG_SERVIDOR="$srvurl" RPG_SESSAO="$SESSAO" timeout 330 "${GODOT_BIN:-godot}" --headless --path "$proj" -s quadro_parado_teste.gd 2>&1 | tee "$tmp/godot.log" | grep -E "^PARADO|^rede:|SCRIPT ERROR|Parse Error" || true
if grep -q "PARADO FALHOU\|SCRIPT ERROR\|Parse Error" "$tmp/godot.log" || [ "$(grep -c '^PARADO ok' "$tmp/godot.log")" -lt 10 ]; then
  echo "--- servidor ---"; tail -30 "$srv/log.txt"; exit 1
fi
