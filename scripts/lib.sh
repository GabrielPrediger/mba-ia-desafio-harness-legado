#!/usr/bin/env bash
# Funções compartilhadas por up.sh e down.sh. Cada cópia do repositório (cada
# worktree) deriva um ID só dela a partir do próprio caminho absoluto, e dali
# tira portas livres e nomes que não colidem com nenhuma outra cópia.
set -u

balcao_root() {
  git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel
}

# ID estável por cópia: hash curto do caminho absoluto do worktree. Duas
# cópias em pastas diferentes sempre tiram IDs diferentes; a mesma cópia
# sempre tira o mesmo ID, mesmo rodando o up de novo depois.
instance_id() {
  local root
  root=$(balcao_root)
  if command -v sha256sum >/dev/null 2>&1; then
    echo -n "$root" | sha256sum | cut -c1-8
  else
    echo -n "$root" | shasum -a 256 | cut -c1-8
  fi
}

# Deriva um número de 0-999 a partir do ID, só para espalhar o ponto de
# partida da busca por porta livre (evita que todas as cópias comecem a
# procurar porta exatamente no mesmo número).
instance_offset() {
  local id=$1
  echo $((16#$id % 1000))
}

port_is_free() {
  local port=$1
  if command -v node >/dev/null 2>&1; then
    node -e '
      const net = require("net")
      const srv = net.createServer()
      srv.once("error", () => process.exit(1))
      srv.listen(process.argv[1], "127.0.0.1", () => srv.close(() => process.exit(0)))
    ' "$port" 2>/dev/null
    return $?
  fi
  ! (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null
}

# Acha uma porta livre a partir de $1 (base), pulando de 1 em 1, sem nunca
# repetir uma porta já escolhida nesta mesma chamada de up.sh (lista em $2,
# separada por espaço).
find_free_port() {
  local base=$1
  local used=${2:-}
  local port=$base
  local tries=0
  while [ $tries -lt 2000 ]; do
    if [[ " $used " != *" $port "* ]] && port_is_free "$port"; then
      echo "$port"
      return 0
    fi
    port=$((port + 1))
    tries=$((tries + 1))
  done
  echo "ERRO: não achei porta livre a partir de $base" >&2
  return 1
}

state_dir() {
  echo "$(balcao_root)/.balcao-instance"
}

compose_project() {
  echo "balcao-$(instance_id)"
}
