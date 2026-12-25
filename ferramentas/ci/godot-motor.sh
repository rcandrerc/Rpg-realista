#!/bin/bash
# Só o motor do Godot (sem os modelos de exportação de 1,2 GB, que só o APK usa). Versão na variável GODOT ("4.7.1-stable").
# Já existe o certo (GODOT_BIN do runner, ou guardado por um build anterior na Oracle)? Usa. Senão baixa. Grava GODOT_BIN.
set -euo pipefail
pronto() { [ -x "$1" ] && [ "$("$1" --version | head -n1 | cut -d. -f1-4)" = "${GODOT/-/.}" ]; }
if [ -n "${GODOT_BIN:-}" ] && pronto "$GODOT_BIN"; then echo "Godot $GODOT já em $GODOT_BIN"; exit 0; fi
case "$(uname -m)" in aarch64|arm64) PLAT=linux.arm64;; *) PLAT=linux.x86_64;; esac
if [ "${RUNNER_ENVIRONMENT:-}" = self-hosted ] && [ -n "${RUNNER_TOOL_CACHE:-}" ]; then PASTA="$RUNNER_TOOL_CACHE/godot/$GODOT"; else PASTA="${RUNNER_TEMP:-/tmp}/godot"; fi
BIN="$PASTA/Godot_v${GODOT}_${PLAT}"
if ! pronto "$BIN"; then
  mkdir -p "$PASTA"
  curl -fsSL --retry 4 --retry-all-errors -o "$PASTA/motor.zip" "https://github.com/godotengine/godot/releases/download/$GODOT/Godot_v${GODOT}_${PLAT}.zip"
  unzip -qo "$PASTA/motor.zip" -d "$PASTA"; rm -f "$PASTA/motor.zip"
  pronto "$BIN" || { echo "::error::o Godot baixado não é o $GODOT"; exit 1; }
fi
echo "Godot em $BIN"
echo "GODOT_BIN=$BIN" >> "${GITHUB_ENV:-/dev/null}"
