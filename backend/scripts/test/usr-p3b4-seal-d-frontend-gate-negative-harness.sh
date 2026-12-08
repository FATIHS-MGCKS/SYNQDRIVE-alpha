#!/usr/bin/env bash
# Bounded negative harness — regular SEAL-D gates must fail closed with traceable causes.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
FAILURES=0
pass() { echo "NEGATIVE_$1=PASS"; }
fail() { echo "NEGATIVE_$1=FAIL"; FAILURES=$((FAILURES + 1)); }

run_expect_fail_cause() {
  local name="$1"
  local pattern="$2"
  shift 2
  local out
  out="$(mktemp)"
  local ec=0
  "$@" >"$out" 2>&1 || ec=$?
  if [ "$ec" -eq 0 ]; then
    fail "$name"
    echo "NEGATIVE_${name}_UNEXPECTED=exit_0"
    tail -10 "$out"
    rm -f "$out"
    return
  fi
  if grep -qE "$pattern" "$out"; then
    pass "$name"
    echo "NEGATIVE_${name}_CAUSE=$(grep -m1 -E "$pattern" "$out" | tr -d '\n' | head -c 240)"
  else
    fail "$name"
    echo "NEGATIVE_${name}_PATTERN_MISS expected=/$pattern/"
    tail -15 "$out"
  fi
  rm -f "$out"
}

bash scripts/test/usr-p3b4-seal-d-production-selection-proof.sh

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

# 1) Empty vitest selection
EMPTY_MANIFEST="$TMP/manifest-empty-vitest.json"
write_manifest "$EMPTY_MANIFEST" '{"vitest":{"paths":["src/test-fixtures/__nonexistent__.test.ts"],"minTests":1,"minFiles":1,"minSecurityAccessTests":0}}'
run_expect_fail_cause vitest_empty_selection 'Vitest floor failed|tests=0|vitest run exited' \
  env USR_P3B4_SEAL_D_MANIFEST="$EMPTY_MANIFEST" bash scripts/test/usr-p3b4-seal-d-vitest-gate.sh

# 2) Failing vitest assertion — harness-only fixture; fresh Vitest JSON proof (non-zero exit; fails if zero tests ran)
FAIL_VITEST_MANIFEST="$TMP/manifest-fail-vitest.json"
write_manifest "$FAIL_VITEST_MANIFEST" '{"vitest":{"paths":["src/test-fixtures/negative-harness-only/seal-d-vitest-fail.test.ts"],"minTests":1,"minFiles":1,"minSecurityAccessTests":0}}'
if USR_P3B4_SEAL_D_MANIFEST="$FAIL_VITEST_MANIFEST" USR_P3B4_SEAL_D_VITEST_REPORT_DIR="$USR_P3B4_SEAL_D_VITEST_REPORT_DIR" \
  bash scripts/test/usr-p3b4-seal-d-vitest-failing-assertion-negative-proof.sh; then
  pass vitest_failing_assertion
else
  fail vitest_failing_assertion
fi

# 3) Declared mandatory Playwright spec missing on disk (production gate checks filesystem)
MISSING_MANIFEST="$TMP/manifest-missing-declared-spec.json"
cp "$BASE_MANIFEST" "$MISSING_MANIFEST"
node -e "
const fs=require('fs');
const p=process.argv[1];
const missing='master-security-access-seal-d-DECLARED-MISSING.spec.ts';
const m=JSON.parse(fs.readFileSync(p,'utf8'));
m.playwright.requiredSpecs=[...m.playwright.requiredSpecs.slice(0,-1), missing];
m.playwright.suites=[...m.playwright.suites.slice(0,-1), {
  id:'DECLARED_MISSING',
  spec: missing,
  projects:['desktop-1440'],
  minTests:1
}];
fs.writeFileSync(p, JSON.stringify(m,null,2)+'\\n');
" "$MISSING_MANIFEST"
run_expect_fail_cause playwright_missing_declared_spec 'Missing required Playwright spec' \
  env USR_P3B4_SEAL_D_MANIFEST="$MISSING_MANIFEST" bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh

# 4) Empty Playwright selection — spec exists on disk, zero listable tests
EMPTY_PW_MANIFEST="$TMP/manifest-empty-playwright.json"
node -e "
const fs=require('fs');
const m=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
m.playwright.allProjects=['desktop-1440'];
const spec='negative-harness-only/seal-d-zero-listed.spec.ts';
m.playwright.suites=[{ id:'NEGATIVE_ZERO_LISTED', spec, projects:['desktop-1440'], minTests:1 }];
m.playwright.requiredSpecs=[spec];
m.playwright.minTotalTests=1;
fs.writeFileSync(process.argv[2], JSON.stringify(m,null,2)+'\\n');
" "$BASE_MANIFEST" "$EMPTY_PW_MANIFEST"
run_expect_fail_cause playwright_empty_selection 'Playwright selection invalid.*listed=0' \
  env USR_P3B4_SEAL_D_MANIFEST="$EMPTY_PW_MANIFEST" bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh

# 5) Skipped mandatory Playwright case (isolated spec via temp manifest)
SKIP_PW_MANIFEST="$TMP/manifest-skip-playwright.json"
node -e "
const fs=require('fs');
const m=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
m.playwright.allProjects=['desktop-1440'];
m.playwright.minTotalTests=1;
const spec='negative-harness-only/seal-d-skip.spec.ts';
m.playwright.requiredSpecs=[spec];
m.playwright.suites=[{ id:'NEGATIVE_SKIPPED', spec, projects:['desktop-1440'], minTests:1 }];
fs.writeFileSync(process.argv[2], JSON.stringify(m,null,2)+'\\n');
" "$BASE_MANIFEST" "$SKIP_PW_MANIFEST"
run_expect_fail_cause playwright_skipped_mandatory 'mandatory reconciliation failed|skipped' \
  env USR_P3B4_SEAL_D_MANIFEST="$SKIP_PW_MANIFEST" bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh

# 6) Failing Playwright assertion (isolated spec via temp manifest)
FAIL_PW_MANIFEST="$TMP/manifest-fail-playwright.json"
node -e "
const fs=require('fs');
const m=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
m.playwright.allProjects=['desktop-1440'];
m.playwright.minTotalTests=1;
const spec='negative-harness-only/seal-d-fail.spec.ts';
m.playwright.requiredSpecs=[spec];
m.playwright.suites=[{ id:'NEGATIVE_FAIL', spec, projects:['desktop-1440'], minTests:1 }];
fs.writeFileSync(process.argv[2], JSON.stringify(m,null,2)+'\\n');
" "$BASE_MANIFEST" "$FAIL_PW_MANIFEST"
run_expect_fail_cause playwright_failing_assertion 'mandatory reconciliation failed|Playwright SEAL-D gate failed|failed' \
  env USR_P3B4_SEAL_D_MANIFEST="$FAIL_PW_MANIFEST" bash scripts/test/usr-p3b4-seal-d-playwright-gate.sh

echo "MANIFEST_NEGATIVE_REGRESSIONS=$([ "$FAILURES" -eq 0 ] && echo PASS || echo FAIL)"
exit "$FAILURES"