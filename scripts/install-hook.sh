#!/usr/bin/env bash
# Instala o hook de pre-commit no clone atual (idempotente — rodado sempre
# que up.sh roda, sem passo extra). Usa `git rev-parse --git-path hooks` em
# vez de supor `.git/hooks` porque numa worktree o `.git` é um arquivo, não
# uma pasta, e os hooks ficam no repositório principal.
set -eu
cd "$(dirname "${BASH_SOURCE[0]}")/.."
HOOKS_DIR=$(git rev-parse --git-path hooks)
mkdir -p "$HOOKS_DIR"
cp scripts/pre-commit-hook.sh "$HOOKS_DIR/pre-commit"
chmod +x "$HOOKS_DIR/pre-commit"
echo "Hook de pre-commit instalado em $HOOKS_DIR/pre-commit"
