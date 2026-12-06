#!/usr/bin/env bash
# VO5B differential — version-agnostic disposable infra harness (postgres/redis loopback guards only).
# Invoked from PR-branch tooling while git worktrees run arbitrary SHAs (main guard scripts may be absent).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

fail() {
  printf '[vo5b-disposable-infra-harness] FAIL: %s\n' "$*" >&2
  exit 1
}

# shellcheck source=../ops/lib/production-database-identity-guard.lib.sh
source "${ROOT}/scripts/ops/lib/production-database-identity-guard.lib.sh"

assert_redis_destination() {
  local label="$1"
  local host="$2"
  local port="${3:-6379}"
  case "${host,,}" in
    127.0.0.1|localhost|::1) ;;
    *)
      fail "${label} host must be loopback (got ${host})"
      ;;
  esac
  if [[ ! "$port" =~ ^[0-9]+$ ]] || [[ "$port" -lt 1 ]] || [[ "$port" -gt 65535 ]]; then
    fail "${label} port invalid (got ${port})"
  fi
}

if [[ -n "${DATABASE_URL:-}" ]]; then
  if ! pdb_guard_assert_ephemeral_database_url "${DATABASE_URL}"; then
    fail 'DATABASE_URL failed canonical ephemeral guard'
  fi
  db_name="$(pdb_guard_url_field "${DATABASE_URL}" 4)"
  case "$db_name" in
    synqdrive_ci_ephemeral|synqdrive_ci_ephemeral_*|test_*|guard_test_*|usr_*|vo5c_*|synqdrive_oem_*|synqdrive_tech_*)
      ;;
    *)
      fail "DATABASE_URL database name must be disposable CI (got '${db_name}')"
      ;;
  esac
fi

assert_redis_destination 'REDIS' "${REDIS_HOST:-127.0.0.1}" "${REDIS_PORT:-6379}"

printf '[vo5b-disposable-infra-harness] OK\n'