#!/usr/bin/env bash
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
BACKEND="${REPO_ROOT}/backend"
cd "${BACKEND}"

if ! command -v docker >/dev/null 2>&1; then
  printf '[hm-p4d-ch-delete-ci] SKIP: docker unavailable\n'
  exit 0
fi

export CLICKHOUSE_USER="${CLICKHOUSE_USER:-synqdrive}"
export CLICKHOUSE_PASSWORD="${CLICKHOUSE_PASSWORD:-synqdrive_clickhouse_dev}"
export CLICKHOUSE_DATABASE="${CLICKHOUSE_DATABASE:-synqdrive}"
export CLICKHOUSE_URL="http://${CLICKHOUSE_USER}:${CLICKHOUSE_PASSWORD}@127.0.0.1:8123/${CLICKHOUSE_DATABASE}"
export HM_P4D_CLICKHOUSE_DELETE=1

docker compose up -d clickhouse
for _ in $(seq 1 30); do
  if docker compose exec -T clickhouse clickhouse-client --user "${CLICKHOUSE_USER}" --password "${CLICKHOUSE_PASSWORD}" --query "SELECT 1" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

npm run test:high-mobility:p4d-clickhouse-delete:integration
printf '[hm-p4d-ch-delete-ci] OK\n'