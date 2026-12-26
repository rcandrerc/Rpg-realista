#!/usr/bin/env bash
# Subida presa (André 2026-12-26): servidor local + rede.gd com a internet que recebe mas não manda (subida_presa_proxy.mjs).
# Uns 40 segundos.
# Uso: GODOT_BIN=/caminho/do/godot ferramentas/motor/subida_presa.sh
set -euo pipefail
raiz="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d)"; srv="$tmp/srv"; proj="$tmp/proj"; mkdir -p "$srv" "$proj"
porta=$((2600 + RANDOM % 300))
SESSAO=$(node "$raiz/ferramentas/motor/sessao.mjs" "$srv" 2>/dev/null | tail -n1)
(cd "$raiz/server" && DADOS="$srv" PORT=$porta node index.js > "$srv/log.txt" 2>&1) & pid=$!
trap 'kill $pid ${pp:-} 2>/dev/null; rm -rf "$tmp"' EXIT
# o servidor pode ouvir só no IPv6 (::1), como na máquina do GitHub: usa o endereço que responde
srvurl=""
for i in $(seq 1 40); do
  for h in 127.0.0.1 '[::1]'; do curl -s -m 2 "http://$h:$porta/saude" > /dev/null && srvurl="http://$h:$porta" && break 2; done
  sleep 0.5
done
h="${srvurl#http://}"; h="${h%:*}"; h="${h//[\[\]]/}"
node "$raiz/ferramentas/motor/subida_presa_proxy.mjs" $((porta + 400)) "$h" $porta 5 > "$tmp/proxy.txt" & pp=$!
sleep 1
printf 'config_version=5\n' > "$proj/project.godot"
cp "$raiz/godot-prototipo/rede.gd" "$raiz/godot-prototipo/msgpack.gd" "$raiz/ferramentas/motor/subida_presa_teste.gd" "$proj/"
RPG_SERVIDOR="http://127.0.0.1:$((porta + 400))" RPG_SESSAO="$SESSAO" timeout 90 "${GODOT_BIN:-godot}" --headless --path "$proj" -s subida_presa_teste.gd 2>&1 | tee "$tmp/godot.log" | grep -E "^PRESA|^rede:|SCRIPT ERROR|Parse Error" || true
if grep -q "PRESA FALHOU\|SCRIPT ERROR\|Parse Error" "$tmp/godot.log" || [ "$(grep -c '^PRESA ok' "$tmp/godot.log")" -lt 6 ]; then
  echo "--- servidor ---"; tail -30 "$srv/log.txt"; exit 1
fi
