#!/usr/bin/env bash
# Prove SEAL-D production Vitest/Playwright selection excludes negative-harness-only fixtures.
# USR-P3B.4 SEAL-D — vitest list + manifest path contract (evidence @ 88f4b5178).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MANIFEST="$ROOT/scripts/test/usr-p3b4-seal-d-frontend-gate-manifest.json"
REPO_ROOT="$(cd "$ROOT/.." && pwd)"

fail() { echo "::error::$1" >&2; exit 1; }

eval "$(node -e "
const m = require(process.argv[1]);
console.log('PATHS=' + JSON.stringify(m.vitest.paths.join(' ')));
console.log('WORKDIR=' + JSON.stringify(m.vitest.workingDirectory));
console.log('SPEC_COUNT=' + m.playwright.requiredSpecs.length);
" "$MANIFEST")"

cd "$REPO_ROOT/$WORKDIR"

for path in $PATHS; do
  case "$path" in
    *negative-harness-only*) fail "Production vitest path must not include negative-harness-only: $path" ;;
  esac
  if [ -e "$path" ] && find "$path" -path '*/negative-harness-only/*' 2>/dev/null | grep -q .; then
    fail "Vitest path $path contains negative-harness-only files"
  fi
done

if [ -d src/test-fixtures/negative-harness-only ]; then
  for path in $PATHS; do
    case "$path" in
      src/test-fixtures/*|src/test-fixtures) fail "Production vitest must not target src/test-fixtures" ;;
    esac
  done
fi

HARNESS_VITEST_FIXTURE="src/test-fixtures/negative-harness-only/seal-d-vitest-fail.test.ts"
VITEST_LIST_OUT="$(mktemp)"
# Full frontend selection (normal `vitest list`); other suites may log collection errors — we only assert harness absence.
npx vitest list >"$VITEST_LIST_OUT" 2>&1 || true
if grep -qE 'negative-harness-only|seal-d-vitest-fail' "$VITEST_LIST_OUT"; then
  fail "Regular vitest list must not include negative-harness-only fixtures"
fi
VITEST_LIST_HARNESS="$(mktemp)"
npx vitest list "$HARNESS_VITEST_FIXTURE" >"$VITEST_LIST_HARNESS" 2>&1 || true
if grep -qE 'seal-d-vitest-fail|negative-harness-only' "$VITEST_LIST_HARNESS"; then
  fail "Excluded harness fixture must not appear when listing explicit path"
fi
rm -f "$VITEST_LIST_OUT" "$VITEST_LIST_HARNESS"

if npx playwright test -c e2e/playwright.config.ts --list 2>&1 | grep -q 'negative-harness-only'; then
  fail 'Playwright default --list includes negative-harness-only (testIgnore ineffective)'
fi

while IFS= read -r spec; do
  case "$spec" in
    *negative-harness-only*) fail "Manifest required spec must not be negative harness: $spec" ;;
  esac
done < <(node -e "for (const s of require(process.argv[1]).playwright.requiredSpecs) console.log(s)" "$MANIFEST")

echo "USR_P3B4_SEAL_D_PRODUCTION_SELECTION_PROOF=PASS vitest_paths=${PATHS} vitest_list_excludes_harness=1 playwright_negative_ignored=1 manifest_specs=${SPEC_COUNT}"