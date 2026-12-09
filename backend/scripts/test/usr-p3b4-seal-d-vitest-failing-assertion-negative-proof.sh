#!/usr/bin/env bash
# USR-P3B.4 SEAL-D — negative harness only: run harness fixture via regular vitest gate + JSON proof.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REPO_ROOT="$(cd "$ROOT/.." && pwd)"

EXPECTED_FILE='src/test-fixtures/negative-harness-only/seal-d-vitest-fail.test.ts'
EXPECTED_TEST_TITLE='always fails for failing-assertion negative proof'

if [ -z "${USR_P3B4_SEAL_D_MANIFEST:-}" ] || [ -z "${USR_P3B4_SEAL_D_VITEST_REPORT_DIR:-}" ]; then
  echo "::error::USR_P3B4_SEAL_D_MANIFEST and USR_P3B4_SEAL_D_VITEST_REPORT_DIR required" >&2
  exit 1
fi

JSON_REPORT="$USR_P3B4_SEAL_D_VITEST_REPORT_DIR/usr-p3b4-seal-d-vitest.json"
mkdir -p "$USR_P3B4_SEAL_D_VITEST_REPORT_DIR"

set +e
env USR_P3B4_SEAL_D_MANIFEST="$USR_P3B4_SEAL_D_MANIFEST" bash "$ROOT/scripts/test/usr-p3b4-seal-d-vitest-gate.sh" >/tmp/seal-d-vitest-fail-gate.log 2>&1
GATE_EC=$?
set -e

if [ "$GATE_EC" -eq 0 ]; then
  echo "::error::Expected vitest gate non-zero exit; got 0" >&2
  tail -20 /tmp/seal-d-vitest-fail-gate.log >&2 || true
  exit 1
fi

if [ ! -f "$JSON_REPORT" ]; then
  echo "::error::Missing fresh Vitest JSON report at $JSON_REPORT" >&2
  exit 1
fi

node -e "
const fs = require('fs');
const reportPath = process.argv[1];
const expectedFile = process.argv[2];
const expectedTitle = process.argv[3];
const gateEc = Number(process.argv[4]);

const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const total = Number(report.numTotalTests ?? 0);
const failed = Number(report.numFailedTests ?? 0);

if (total === 0) {
  console.error('::error::Vitest JSON proof: numTotalTests=0 (harness fixture did not execute)');
  process.exit(1);
}
if (gateEc === 0) {
  console.error('::error::gate exit must be non-zero');
  process.exit(1);
}

let matched = null;
for (const fileResult of report.testResults ?? []) {
  const name = String(fileResult.name ?? '');
  if (!name.includes('seal-d-vitest-fail.test.ts')) continue;
  for (const ar of fileResult.assertionResults ?? []) {
    if (ar.title === expectedTitle) {
      matched = { file: name, assertion: ar };
      break;
    }
  }
}

if (!matched) {
  console.error('::error::No assertion result for expected test:', expectedTitle);
  process.exit(1);
}

if (!matched.file.includes('negative-harness-only/seal-d-vitest-fail.test.ts')) {
  console.error('::error::JSON file path mismatch', matched.file);
  process.exit(1);
}
if (matched.assertion.status !== 'failed') {
  console.error('::error::Expected status failed; got', matched.assertion.status);
  process.exit(1);
}

const messages = (matched.assertion.failureMessages ?? []).join('\\n');
if (!/AssertionError|expected true to be false/i.test(messages)) {
  console.error('::error::Expected AssertionError in failureMessages');
  console.error(messages.slice(0, 400));
  process.exit(1);
}

if (failed < 1) {
  console.error('::error::Expected numFailedTests >= 1; got', failed);
  process.exit(1);
}

console.log(
  'NEGATIVE_vitest_failing_assertion_JSON=PASS file=' +
    expectedFile +
    ' test=' +
    expectedTitle +
    ' status=failed exit=' +
    gateEc,
);
" "$JSON_REPORT" "$EXPECTED_FILE" "$EXPECTED_TEST_TITLE" "$GATE_EC"