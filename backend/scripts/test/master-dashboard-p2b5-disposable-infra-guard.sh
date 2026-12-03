#!/usr/bin/env bash
# Strict loopback / disposable CI infrastructure guard (Master Dashboard P2B.5 certification).
# Uses canonical production-database-identity URL parsing — no substring host matching.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

fail() {
  printf '[master-dashboard-p2b5-disposable-infra-guard] FAIL: %s\n' "$*" >&2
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

assert_redis_url() {
  local url="$1"
  node --input-type=module -e "
const u = new URL(process.argv[1]);
const scheme = u.protocol.replace(':', '');
if (!['redis', 'rediss'].includes(scheme)) process.exit(2);
const host = u.hostname || '';
const loopback = ['127.0.0.1', 'localhost', '::1'].includes(host);
if (!loopback) process.exit(3);
process.exit(0);
" "$url" || fail 'REDIS_URL must use redis(s) scheme with loopback hostname'
}

assert_clickhouse_destination() {
  local host="$1"
  case "${host,,}" in
    127.0.0.1|localhost|::1) ;;
    *)
      fail "CLICKHOUSE host must be loopback (got ${host})"
      ;;
  esac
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
assert_clickhouse_destination "${CLICKHOUSE_HOST:-127.0.0.1}"

if [[ -n "${REDIS_URL:-}" ]]; then
  assert_redis_url "${REDIS_URL}"
fi

if [[ -n "${CLICKHOUSE_URL:-}" ]]; then
  node --input-type=module -e "
const u = new URL(process.argv[1]);
const host = u.hostname || '';
if (!['127.0.0.1', 'localhost', '::1'].includes(host)) process.exit(4);
process.exit(0);
" "${CLICKHOUSE_URL}" || fail 'CLICKHOUSE_URL must target loopback hostname'
fi

# Never print credential-bearing URLs (diagnostics are label-only).
printf '[master-dashboard-p2b5-disposable-infra-guard] OK (postgres+redis+clickhouse authorities verified)\n'