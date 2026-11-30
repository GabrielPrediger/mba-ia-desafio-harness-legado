#!/usr/bin/env bash
# Sobe uma cópia inteira do Balcão (Postgres, migrations, seed, API, worker,
# front) a partir de um clone limpo, com um único comando. Rodar de novo sem
# derrubar antes funciona: cada passo confere o que já está no ar antes de
# iniciar de novo. Ver AGENTS.md / README → Como rodar.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
source scripts/lib.sh

ROOT=$(balcao_root)
ID=$(instance_id)
OFFSET=$(instance_offset "$ID")
STATE=$(state_dir)
PROJECT=$(compose_project)
UPLOAD_DIR="$STATE/uploads"
mkdir -p "$STATE" "$UPLOAD_DIR"

PIDS_FILE="$STATE/pids"
API_PID=""; WORKER_PID=""; WEB_PID=""
# shellcheck disable=SC1090
[ -f "$PIDS_FILE" ] && source "$PIDS_FILE"

is_alive() { [ -n "${1:-}" ] && kill -0 "$1" 2>/dev/null; }

echo "== Balcão (cópia $ID) =="

# ---------- 1. Banco (Docker Compose, um projeto por cópia) ----------
command -v docker >/dev/null 2>&1 || { echo "ERRO: docker não encontrado. Instale o Docker antes de rodar o up.sh." >&2; exit 1; }

PREV_DB_PORT=""
[ -f "$STATE/db-port" ] && PREV_DB_PORT=$(cat "$STATE/db-port")

EXISTING_DB_PORT=$(docker compose -p "$PROJECT" port db 5432 2>/dev/null | sed -n 's/.*:\([0-9]*\)$/\1/p' || true)
if [ -n "$EXISTING_DB_PORT" ]; then
  DB_PORT=$EXISTING_DB_PORT
  echo "Banco: já no ar (projeto $PROJECT), porta $DB_PORT."
else
  if [ -n "$PREV_DB_PORT" ] && port_is_free "$PREV_DB_PORT"; then
    DB_PORT=$PREV_DB_PORT
  else
    DB_PORT=$(find_free_port "$((5432 + OFFSET))" "")
  fi
  echo "Banco: subindo Postgres (projeto $PROJECT) na porta $DB_PORT..."
  DB_HOST_PORT="$DB_PORT" docker compose -p "$PROJECT" up -d
fi
echo "$DB_PORT" > "$STATE/db-port"

echo -n "Banco: esperando ficar pronto"
for _ in $(seq 1 60); do
  if docker compose -p "$PROJECT" exec -T db pg_isready -U balcao >/dev/null 2>&1; then
    echo " ok."
    break
  fi
  echo -n "."
  sleep 1
done

DATABASE_URL="postgresql://balcao:balcao@localhost:${DB_PORT}/balcao"
DATABASE_URL_TEST="postgresql://balcao:balcao@localhost:${DB_PORT}/balcao_test"

# ---------- 2. Portas da API e do front ----------
PREV_API_PORT=""; PREV_WEB_PORT=""
[ -f "api/.env" ] && PREV_API_PORT=$(sed -n 's/^PORT=//p' api/.env | tail -1)
[ -f "web/.env" ] && PREV_WEB_PORT=$(sed -n 's/^WEB_PORT=//p' web/.env | tail -1)

if is_alive "$API_PID"; then
  API_PORT=$PREV_API_PORT
else
  if [ -n "$PREV_API_PORT" ] && port_is_free "$PREV_API_PORT"; then API_PORT=$PREV_API_PORT
  else API_PORT=$(find_free_port "$((4000 + OFFSET))" ""); fi
fi

if is_alive "$WEB_PID"; then
  WEB_PORT=$PREV_WEB_PORT
else
  if [ -n "$PREV_WEB_PORT" ] && port_is_free "$PREV_WEB_PORT"; then WEB_PORT=$PREV_WEB_PORT
  else WEB_PORT=$(find_free_port "$((5173 + OFFSET))" "$API_PORT"); fi
fi

# ---------- 3. .env de cada lado ----------
cat > api/.env <<EOF
DATABASE_URL=$DATABASE_URL
DATABASE_URL_TEST=$DATABASE_URL_TEST
JWT_SECRET=dev-secret
AI_MODE=fake
OPENAI_API_KEY=
UPLOAD_DIR=$UPLOAD_DIR
PORT=$API_PORT
TRIAGE_INTERVAL_MS=2000
WEB_ORIGIN=http://localhost:${WEB_PORT}
EOF

cat > web/.env <<EOF
VITE_API_URL=http://localhost:${API_PORT}
WEB_PORT=$WEB_PORT
EOF

# ---------- 4. Dependências, migrations e seed ----------
[ -d api/node_modules ] || (cd api && npm ci)
[ -d web/node_modules ] || (cd web && npm ci)

(cd api && npx prisma generate >/dev/null)
(cd api && npx prisma migrate deploy)
(cd api && npx tsx --env-file=.env prisma/seed.ts)

# ---------- 5. Hook de pre-commit ----------
bash scripts/install-hook.sh

# ---------- 6. API, worker e front ----------
if is_alive "$API_PID"; then
  echo "API: já no ar (pid $API_PID)."
else
  (cd api && exec ./node_modules/.bin/tsx --env-file=.env src/main.ts) > "$STATE/api.log" 2>&1 &
  API_PID=$!
  echo "API: iniciada (pid $API_PID)."
fi

if is_alive "$WORKER_PID"; then
  echo "Worker: já no ar (pid $WORKER_PID)."
else
  (cd api && exec ./node_modules/.bin/tsx --env-file=.env src/jobs/triage-worker.ts) > "$STATE/worker.log" 2>&1 &
  WORKER_PID=$!
  echo "Worker: iniciado (pid $WORKER_PID)."
fi

if is_alive "$WEB_PID"; then
  echo "Front: já no ar (pid $WEB_PID)."
else
  (cd web && exec ./node_modules/.bin/vite) > "$STATE/web.log" 2>&1 &
  WEB_PID=$!
  echo "Front: iniciado (pid $WEB_PID)."
fi

cat > "$PIDS_FILE" <<EOF
API_PID=$API_PID
WORKER_PID=$WORKER_PID
WEB_PID=$WEB_PID
EOF

echo -n "API: esperando responder em /api/health"
API_OK=0
for _ in $(seq 1 30); do
  if curl -fsS "http://localhost:${API_PORT}/api/health" >/dev/null 2>&1; then
    API_OK=1
    echo " ok."
    break
  fi
  echo -n "."
  sleep 1
done
[ "$API_OK" -eq 1 ] || echo " não respondeu ainda — veja $STATE/api.log"

echo
echo "== Balcão no ar (cópia $ID) =="
echo "API:        http://localhost:${API_PORT}"
echo "Front:      http://localhost:${WEB_PORT}"
echo "Banco:      postgresql://balcao:balcao@localhost:${DB_PORT}/balcao  (projeto docker compose: $PROJECT)"
echo "Anexos:     $UPLOAD_DIR"
echo "Logs:       $STATE/{api,worker,web}.log"
echo "Para derrubar esta cópia: bash scripts/down.sh"
