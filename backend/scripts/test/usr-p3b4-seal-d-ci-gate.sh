#!/usr/bin/env bash
# USR-P3B.4 SEAL-D aggregate gate — explicit evaluation of three mandatory jobs.
set -euo pipefail

NEGATIVE_RESULT="${1:-}"
VITEST_RESULT="${2:-}"
PLAYWRIGHT_RESULT="${3:-}"

fail() {
  echo "::error::$1" >&2
  exit 1
}

if [ -z "$NEGATIVE_RESULT" ] || [ -z "$VITEST_RESULT" ] || [ -z "$PLAYWRIGHT_RESULT" ]; then
  fail "SEAL-D CI gate requires negative vitest playwright job results"
fi

for name in "USR-P3B.4 SEAL-D gate negative harness:$NEGATIVE_RESULT" \
  "USR-P3B.4 SEAL-D Vitest:$VITEST_RESULT" \
  "USR-P3B.4 SEAL-D Playwright:$PLAYWRIGHT_RESULT"; do
  label="${name%%:*}"
  result="${name##*:}"
  if [ "$result" != "success" ]; then
    fail "Mandatory job not successful: $label (result=$result)"
  fi
done

echo "USR-P3B4-SEAL-D-CI-GATE=PASS"