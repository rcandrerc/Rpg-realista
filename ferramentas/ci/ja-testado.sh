#!/bin/bash
# O commit que entrou na main é IGUAL, arquivo por arquivo, ao que o PR já testou? (25/12: 27 dos últimos 40 merges eram;
# a verificação inteira, ~43 min de máquina, rodava duas vezes sobre o mesmo conteúdo.)
# Imprime "sim" só com as três certezas: o commit veio de um PR, a árvore do git é a mesma do último commit do PR e a
# verificação "testes" dele passou. Qualquer dúvida ou erro: "nao", e os testes rodam. Usado no testes.yml, só na main.
# Uso: ja-testado.sh DONO/REPO SHA
set -uo pipefail
R="repos/$1"; SHA="$2"
nao() { echo "roda os testes: $1" >&2; echo nao; exit 0; }
cabeca=$(gh api "$R/commits/$SHA/pulls" --jq "[.[] | select(.merge_commit_sha == \"$SHA\")][0].head.sha // empty") || nao "não li o PR"
[[ "$cabeca" =~ ^[0-9a-f]{40}$ ]] || nao "o commit não veio de um PR"
a=$(gh api "$R/git/commits/$SHA" --jq .tree.sha) || nao "não li o commit"
b=$(gh api "$R/git/commits/$cabeca" --jq .tree.sha) || nao "não li o commit do PR"
[[ "$a" =~ ^[0-9a-f]{40}$ ]] && [ "$a" = "$b" ] || nao "a main andou: o conteúdo não é o mesmo que o PR testou"
r=$(gh api "$R/commits/$cabeca/check-runs?check_name=testes&filter=latest" --jq '[.check_runs[] | select(.app.slug == "github-actions") | .conclusion] | unique | join(",")') || nao "não li a verificação do PR"
[ "$r" = success ] || nao "a verificação do PR não está verde (${r:-não rodou})"
echo "o PR já testou exatamente este conteúdo (commit $cabeca, verde)" >&2
echo sim
