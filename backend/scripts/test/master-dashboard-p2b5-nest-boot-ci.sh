#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REPO_ROOT="$(cd "$ROOT/.." && pwd)"
bash "${REPO_ROOT}/backend/scripts/test/master-dashboard-p2b5-disposable-infra-guard.sh"
export DATABASE_URL="${DATABASE_URL:-postgresql://synqdrive:synqdrive@127.0.0.1:5432/synqdrive_ci_ephemeral?schema=public}"
export REDIS_HOST="${REDIS_HOST:-127.0.0.1}"
export REDIS_PORT="${REDIS_PORT:-6379}"
export JWT_SECRET="${JWT_SECRET:-ci-synqdrive-nest-boot-check-jwt-secret-not-for-production}"
cd "${REPO_ROOT}/backend"
bash scripts/test/synqdrive-nest-boot-check-ci.sh