#!/usr/bin/env bash
# Bounded negative harness — regular SEAL-D gates must fail closed (no success env side paths).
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

TMP="$(mktemp -d)"
export USR_P3B4_SEAL_D_VITEST_REPORT_DIR="$TMP/vitest"
export USR_P3B4_SEAL_D_PLAYWRIGHT_REPORT_DIR="$TMP/playwright"
BASE_MANIFEST="$ROOT/scripts/test/usr-p3b4-seal-d-frontend-gate-manifest.json"

write_manifest() {
  node -e "
const fs=require('fs');
const base=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
const patch=JSON.parse(process.argv[2]);
Object.assign(base, patch.base||{});
if(patch.vitest) Object.assign(base.vitest, patch.vitest);
if(patch.playwright) Object.assign(base.playwright, patch.playwright);
fs.writeFileSync(process.argv[3], JSON.stringify(base,null,2)+'\\n');
" "$BASE_MANIFEST" "$2" "$1"
}

# 1) Empty vitest selection (zero tests vs floor)
EMPTY_MANIFEST="$TMP/manifest-empty-vitest.json"
write_manifest "$EMPTY_MANIFEST" '{"vitest":{"paths":["src/test-fixtures/__nonexistent__.test.ts"],"minTests":1,"minFiles":1,"minSecurityAccessTests":0}}'
run_expect_fail vitest_empty_selection env USR_P3B4_SEAL_D_MANIFEST="$EMPTY_MANIFEST" bash scripts/test/usr-p3b4-seal-d-vitest-gate.sh

# 2) Failing vitest assertion (isolated harness fixture)
FAIL_VITEST_MANIFEST="$TMP/manifest-fail-vitest.json"
write_manifest "$FAIL_VITEST_MANIFEST" '{"vitest":{"paths":["src/test-fixtures/usr-p3b4-seal-d-negative-vitest-fixture.test.ts"],"minTests":1,"minFiles":1,"minSecurityAccessTests":0}}'
run_expect_fail vitest_failing_assertion env USR_P3B4_SEAL_D_MANIFEST="$FAIL_VITEST_MANIFEST" bash scripts/test/usr-p3b4-seal-d-vitest-gate.sh

# 3) Missing required Playwright spec
MISSING_MANIFEST="$TMP/manifest-missing-spec.json"
cp "$BASE_MANIFEST" "$MISSING_MANIFEST"
node -e "
const fs=require('fs');
const p=process.argv[1];
const m=JSON.parse(fs.readFileSync(p,'utf8'));
m.playwright.requiredSpecs=m.playwright.requiredSpecs.slice(0,-1);
m.playwright.suites=m.playwright.suites.slice(0,-1);
fs.writeFileSync(p, JSON.stringify(m,null,2)+'\\n');
" "$MISSING_MANIFEST"
run_expect_fail playwright_missing_required_spec env USR_P3B4_SEAL_D_MANIFEST="$MISSING_MANIFEST" bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh

# 4) Empty Playwright selection (listed count below floor)
EMPTY_PW_MANIFEST="$TMP/manifest-empty-playwright.json"
node -e "
const fs=require('fs');
const m=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
m.playwright.suites=[{
  id:'NEGATIVE_EMPTY',
  spec:'master-security-access-seal-c-acceptance.spec.ts',
  projects:['desktop-1440'],
  minTests:9999
}];
m.playwright.requiredSpecs=m.playwright.suites.map((s)=>s.spec);
fs.writeFileSync(process.argv[2], JSON.stringify(m,null,2)+'\\n');
" "$BASE_MANIFEST" "$EMPTY_PW_MANIFEST"
run_expect_fail playwright_empty_selection env USR_P3B4_SEAL_D_MANIFEST="$EMPTY_PW_MANIFEST" bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh

# 5) Skipped mandatory Playwright case
SKIP_PW_MANIFEST="$TMP/manifest-skip-playwright.json"
node -e "
const fs=require('fs');
const m=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
m.playwright.allProjects=['desktop-1440'];
m.playwright.minTotalTests=1;
m.playwright.requiredSpecs=['master-security-access-seal-d-negative-harness-skip.spec.ts'];
m.playwright.suites=[{
  id:'NEGATIVE_SKIPPED',
  spec:'master-security-access-seal-d-negative-harness-skip.spec.ts',
  projects:['desktop-1440'],
  minTests:1
}];
fs.writeFileSync(process.argv[2], JSON.stringify(m,null,2)+'\\n');
" "$BASE_MANIFEST" "$SKIP_PW_MANIFEST"
run_expect_fail playwright_skipped_mandatory env USR_P3B4_SEAL_D_MANIFEST="$SKIP_PW_MANIFEST" bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh

# 6) Failing Playwright assertion (isolated harness spec)
FAIL_PW_MANIFEST="$TMP/manifest-fail-playwright.json"
node -e "
const fs=require('fs');
const m=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
m.playwright.allProjects=['desktop-1440'];
m.playwright.minTotalTests=1;
m.playwright.requiredSpecs=['master-security-access-seal-d-negative-harness-fail.spec.ts'];
m.playwright.suites=[{
  id:'NEGATIVE_FAIL',
  spec:'master-security-access-seal-d-negative-harness-fail.spec.ts',
  projects:['desktop-1440'],
  minTests:1
}];
fs.writeFileSync(process.argv[2], JSON.stringify(m,null,2)+'\\n');
" "$BASE_MANIFEST" "$FAIL_PW_MANIFEST"
run_expect_fail playwright_failing_assertion env USR_P3B4_SEAL_D_MANIFEST="$FAIL_PW_MANIFEST" bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh

echo "MANIFEST_NEGATIVE_REGRESSIONS=$([ "$FAILURES" -eq 0 ] && echo PASS || echo FAIL)"
exit "$FAILURES"