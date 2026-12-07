#!/usr/bin/env bash
# USR-P3B.4 SEAL-D — expanded Vitest floor (Security & Access + shared MFA/auth continuity).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MANIFEST="$ROOT/scripts/test/usr-p3b4-seal-d-frontend-gate-manifest.json"
REPO_ROOT="$(cd "$ROOT/.." && pwd)"

fail() { echo "::error::$1" >&2; exit 1; }

NEGATIVE="${USR_P3B4_SEAL_D_NEGATIVE_VITEST:-}"
OUT_DIR="${USR_P3B4_SEAL_D_VITEST_REPORT_DIR:-$REPO_ROOT/usr-p3b4-seal-d-evidence/vitest}"
mkdir -p "$OUT_DIR"
JSON_REPORT="$OUT_DIR/usr-p3b4-seal-d-vitest.json"

eval "$(node -e "
const m = require(process.argv[1]).vitest;
console.log('MIN_TESTS=' + m.minTests);
console.log('MIN_FILES=' + m.minFiles);
console.log('MIN_SA=' + m.minSecurityAccessTests);
console.log('SA_PATH=' + JSON.stringify(m.securityAccessPath));
console.log('WORKDIR=' + JSON.stringify(m.workingDirectory));
console.log('PATHS=' + JSON.stringify(m.paths.join(' ')));
" "$MANIFEST")"

if [ "$NEGATIVE" = "empty-selection" ]; then
  PATHS="src/master/security-access/__nonexistent__.test.ts"
  MIN_TESTS=1
fi

# shellcheck disable=SC2086
cd "$REPO_ROOT/$WORKDIR"

set +e
# shellcheck disable=SC2086
npx vitest run $PATHS \
  --reporter=default \
  --reporter=json \
  --outputFile="$JSON_REPORT"
EXIT=$?
set -e

if [ ! -f "$JSON_REPORT" ]; then
  fail "Vitest JSON report missing at $JSON_REPORT"
fi

node -e "
const fs = require('fs');
const report = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
const [minTests, minFiles, minSa, saPath, negative] = process.argv.slice(2);

const tests = Number(report.numTotalTests ?? 0);
const passed = Number(report.numPassedTests ?? 0);
const files = Array.isArray(report.testResults) ? report.testResults.length : 0;
let saTests = 0;
if (Array.isArray(report.testResults)) {
  for (const f of report.testResults) {
    const name = String(f.name ?? '');
    if (name.includes(saPath)) {
      saTests += (f.assertionResults?.length ?? 0);
    }
  }
}

const summary = {
  gate: 'USR_P3B4_SEAL_D_VITEST',
  tests,
  passed,
  files,
  securityAccessTests: saTests,
  minTests: Number(minTests),
  minFiles: Number(minFiles),
  minSecurityAccessTests: Number(minSa),
  success: report.success === true && passed === tests,
};
fs.writeFileSync(process.argv[1].replace(/\\.json$/, '.summary.json'), JSON.stringify(summary, null, 2) + '\\n');

if (negative === 'empty-selection') {
  if (tests > 0) {
    console.error('negative empty-selection expected zero tests, got', tests);
    process.exit(1);
  }
  console.log('USR_P3B4_SEAL_D_VITEST_NEGATIVE_EMPTY_SELECTION=PASS');
  process.exit(0);
}
if (tests < Number(minTests) || files < Number(minFiles) || saTests < Number(minSa) || !summary.success) {
  console.error('Vitest floor failed', summary);
  process.exit(1);
}
console.log('USR_P3B4_SEAL_D_VITEST=PASS tests=' + tests + ' files=' + files + ' securityAccess=' + saTests);
" "$JSON_REPORT" "$MIN_TESTS" "$MIN_FILES" "$MIN_SA" "$SA_PATH" "$NEGATIVE" || fail "Vitest result validation failed"

if [ "$EXIT" -ne 0 ] && [ "$NEGATIVE" != "empty-selection" ]; then
  fail "vitest run exited $EXIT"
fi