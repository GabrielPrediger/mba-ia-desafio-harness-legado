#!/usr/bin/env bash
# Hook de pre-commit do Balcão (instalado por scripts/install-hook.sh, que
# roda sozinho dentro do up.sh). Roda o comando de gates inteiro — que inclui
# tipo (G1) e lint (G2), o mínimo exigido — e bloqueia o commit se algo falhar.
set -eu
ROOT="$(cd "$(git rev-parse --show-toplevel)" && pwd)"
cd "$ROOT"

echo "pre-commit: rodando os gates do Balcão (tipo, lint e o resto)..."
if ! node scripts/gates.mjs; then
  echo
  echo "pre-commit: commit bloqueado — os gates acima falharam." >&2
  exit 1
fi
