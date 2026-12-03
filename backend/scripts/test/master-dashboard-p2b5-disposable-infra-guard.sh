#!/usr/bin/env bash
# Strict loopback / disposable CI infrastructure guard (Master Dashboard P2B.5 certification).
set -euo pipefail

fail() {
  printf '[master-dashboard-p2b5-disposable-infra-guard] FAIL: %s\n' "$*" >&2
  exit 1
}

assert_loopback_host() {
  local name="$1"
  local host="${2:-}"
  case "$host" in
    127.0.0.1|localhost|::1) ;;
    '')
      fail "${name} host is required"
      ;;
    *)
      fail "${name} host must be loopback (got ${host})"
      ;;
  esac
}

if [[ -n "${DATABASE_URL:-}" ]]; then
  lower_url="${DATABASE_URL,,}"
  case "$lower_url" in
    *127.0.0.1*|*localhost*|*@postgres:*|*@postgres/*) ;;
    *)
      fail 'DATABASE_URL must target ephemeral CI-local PostgreSQL (127.0.0.1 / localhost)'
      ;;
  esac
  case "$lower_url" in
    *srv1374778*|*app.synqdrive.eu*|*hstgr.cloud*|*mein-vps*|*production*)
      fail 'DATABASE_URL must not reference production-like hosts'
      ;;
  esac
fi

assert_loopback_host 'REDIS_HOST' "${REDIS_HOST:-127.0.0.1}"
assert_loopback_host 'CLICKHOUSE_HOST' "${CLICKHOUSE_HOST:-127.0.0.1}"

if [[ -n "${REDIS_URL:-}" ]]; then
  case "${REDIS_URL,,}" in
    redis://127.0.0.1:*|redis://localhost:*|rediss://127.0.0.1:*|rediss://localhost:*) ;;
    *)
      fail 'REDIS_URL must target loopback'
      ;;
  esac
fi