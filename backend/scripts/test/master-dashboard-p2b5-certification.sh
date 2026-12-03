#!/usr/bin/env bash
# Master Dashboard V2 P2B.5 — integrated certification entrypoint (PAD-DEC-024 / OD-P2B-09).
# Fail-closed: no continue-on-error, no mandatory skips, disposable CI only when invoked from workflow.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REPO_ROOT="$(cd "$ROOT/.." && pwd)"
MANIFEST="${REPO_ROOT}/backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json"

fail() {
  printf '[master-dashboard-p2b5-certification] FAIL: %s\n' "$*" >&2
  exit 1
}

log() {
  printf '[master-dashboard-p2b5-certification] %s\n' "$*"
}

if [[ "${DATABASE_URL:-}" == *"app.synqdrive"* || "${DATABASE_URL:-}" == *"production"* ]]; then
  fail 'production DATABASE_URL is not permitted for certification'
fi

TESTED_SHA="$(git -C "$REPO_ROOT" rev-parse HEAD 2>/dev/null || echo unknown)"
log "testedCodeSha=${TESTED_SHA}"

if [[ ! -f "$MANIFEST" ]]; then
  fail "missing gate manifest: ${MANIFEST}"
fi

node -e "
const fs = require('fs');
const m = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
if (!m.failClosed) process.exit(2);
for (const g of m.mandatoryGates || []) {
  if (g.continueOnError || g.allowSkip) process.exit(3);
}
" "$MANIFEST" || fail 'gate manifest must be fail-closed with no skippable mandatory gates'

run_npm_gate() {
  local wd="$1"
  local script="$2"
  log "==> ${script} (cwd=${wd})"
  (cd "$wd" && npm run "$script")
}

run_shell_gate() {
  local cmd="$1"
  log "==> ${cmd}"
  (cd "$REPO_ROOT" && bash -c "$cmd")
}

GATES_JSON="$(node -e "
const fs = require('fs');
const m = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
console.log(JSON.stringify(m.mandatoryGates));
" "$MANIFEST")"

gate_count="$(node -e "console.log(JSON.parse(process.argv[1]).length)" "$GATES_JSON")"
idx=0
while [[ "$idx" -lt "$gate_count" ]]; do
  gate="$(node -e "
const gates = JSON.parse(process.argv[1]);
const g = gates[Number(process.argv[2])];
console.log(JSON.stringify(g));
" "$GATES_JSON" "$idx")"
  gate_id="$(node -e "console.log(JSON.parse(process.argv[1]).id)" "$gate")"
  if node -e "const g=JSON.parse(process.argv[1]); process.exit(g.npmScript?0:1)" "$gate" 2>/dev/null; then
    script="$(node -e "console.log(JSON.parse(process.argv[1]).npmScript)" "$gate")"
    wd_rel="$(node -e "console.log(JSON.parse(process.argv[1]).workingDirectory || 'backend')" "$gate")"
  elif node -e "const g=JSON.parse(process.argv[1]); process.exit(g.shell?0:1)" "$gate" 2>/dev/null; then
    shell_cmd="$(node -e "console.log(JSON.parse(process.argv[1]).shell)" "$gate")"
    run_shell_gate "$shell_cmd"
    idx=$((idx + 1))
    continue
  else
    fail "gate ${gate_id} has no npmScript or shell"
  fi
  if [[ "$wd_rel" == "frontend" ]]; then
    run_npm_gate "$REPO_ROOT/frontend" "$script"
  else
    run_npm_gate "$REPO_ROOT/backend" "$script"
  fi
  idx=$((idx + 1))
done

log 'ALL_MANDATORY_GATES_PASS'