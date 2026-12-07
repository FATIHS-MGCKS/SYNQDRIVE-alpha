#!/usr/bin/env bash
# OD-CI-01 / OD-CI-04 canonical full-backend TypeScript typecheck (bounded partitions).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
exec node scripts/typecheck/bounded-typecheck.mjs --ci