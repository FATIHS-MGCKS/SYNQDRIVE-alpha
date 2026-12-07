#!/usr/bin/env bash
# Bounded negative harness — SEAL-D frontend gates must fail closed.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
FAILURES=0
pass() { echo "NEGATIVE_$1=PASS"; }
fail() { echo "NEGATIVE_$1=FAIL"; FAILURES=$((FAILURES + 1)); }

run_expect_fail() {
  local name="$1"
  shift
  if "$@" >/dev/null 2>&1; then fail "$name"; else pass "$name"; fi
}

run_expect_pass() {
  local name="$1"
  shift
  if "$@" >/dev/null 2>&1; then pass "$name"; else fail "$name"; fi
}

TMP="$(mktemp -d)"
export USR_P3B4_SEAL_D_VITEST_REPORT_DIR="$TMP/vitest"
export USR_P3B4_SEAL_D_PLAYWRIGHT_REPORT_DIR="$TMP/playwright"

run_expect_pass vitest_empty env USR_P3B4_SEAL_D_NEGATIVE_VITEST=empty-selection bash scripts/test/usr-p3b4-seal-d-vitest-gate.sh
run_expect_pass playwright_drop env USR_P3B4_SEAL_D_NEGATIVE_PLAYWRIGHT=drop-required-spec bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh

MANIFEST="scripts/test/usr-p3b4-seal-d-frontend-gate-manifest.json"
BACKUP="$(mktemp)"
cp "$MANIFEST" "$BACKUP"
node -e "
const fs=require('fs');
const p=process.argv[1];
const m=JSON.parse(fs.readFileSync(p,'utf8'));
m.playwright.requiredSpecs=m.playwright.requiredSpecs.slice(0,-1);
fs.writeFileSync(p, JSON.stringify(m,null,2)+'\\n');
" "$MANIFEST"
run_expect_fail manifest_missing_spec bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh
cp "$BACKUP" "$MANIFEST"

echo "MANIFEST_NEGATIVE_REGRESSIONS=$([ "$FAILURES" -eq 0 ] && echo PASS || echo FAIL)"
exit "$FAILURES"