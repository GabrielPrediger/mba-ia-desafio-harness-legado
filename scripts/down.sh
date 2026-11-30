#!/usr/bin/env bash
# Derruba só o que o up.sh desta cópia iniciou: API, worker, front e o
# Postgres do projeto docker compose desta cópia. Não mexe em outra cópia —
# cada uma tem seu próprio ID, PIDs e projeto docker compose.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
source scripts/lib.sh

STATE=$(state_dir)
PROJECT=$(compose_project)
PIDS_FILE="$STATE/pids"

API_PID=""; WORKER_PID=""; WEB_PID=""
# shellcheck disable=SC1090
[ -f "$PIDS_FILE" ] && source "$PIDS_FILE"

stop_pid() {
  local name=$1 pid=$2
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null || true
    for _ in $(seq 1 10); do
      kill -0 "$pid" 2>/dev/null || break
      sleep 0.3
    done
    kill -9 "$pid" 2>/dev/null || true
    echo "$name: derrubado (pid $pid)."
  else
    echo "$name: já não estava rodando."
  fi
}

stop_pid "API" "$API_PID"
stop_pid "Worker" "$WORKER_PID"
stop_pid "Front" "$WEB_PID"
rm -f "$PIDS_FILE"

if command -v docker >/dev/null 2>&1 && docker compose -p "$PROJECT" ps -q db >/dev/null 2>&1 && [ -n "$(docker compose -p "$PROJECT" ps -q db 2>/dev/null)" ]; then
  echo "Banco: derrubando o projeto docker compose $PROJECT..."
  docker compose -p "$PROJECT" down
else
  echo "Banco: projeto docker compose $PROJECT já não estava no ar."
fi

echo
echo "Cópia derrubada. Os anexos continuam em: $STATE/uploads"
echo "Para subir de novo: bash scripts/up.sh"
