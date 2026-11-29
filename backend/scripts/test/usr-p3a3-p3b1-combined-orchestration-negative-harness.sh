#!/usr/bin/env bash
# Bounded negative harness for combined P3A + P3B.1 gate attestation validator.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
COMBINED="scripts/test/usr-p3a3-p3b1-combined-gate-evidence.mjs"
FAILURES=0
pass() { echo "COMBINED_NEGATIVE_$1=PASS"; }
fail() { echo "COMBINED_NEGATIVE_$1=FAIL"; FAILURES=$((FAILURES+1)); }

P3A_OK=$'TOTAL_PASSED_TESTS=119\nEXECUTED_SUITE_COUNT=11\nPASSED_SUITE_COUNT=11\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nTESTED_CODE_SHA=deadbeef\n'
P3B1_OK=$'TOTAL_PASSED_TESTS=81\nEXECUTED_SUITE_COUNT=9\nPASSED_SUITE_COUNT=9\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nTESTED_CODE_SHA=deadbeef\n'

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

run_expect_pass valid_combined \
  node "$COMBINED" --tested-sha deadbeef --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES

run_expect_fail missing_child_marker \
  node "$COMBINED" --tested-sha deadbeef --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 0 --p3b1-manifest YES

run_expect_fail p3b1_low_tests \
  node "$COMBINED" --tested-sha deadbeef --p3a-evidence "$P3A_OK" --p3b1-evidence "TOTAL_PASSED_TESTS=1\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nEXECUTED_SUITE_COUNT=9\nTESTED_CODE_SHA=deadbeef" --p3b1-marker 1 --p3b1-manifest YES

run_expect_fail sha_mismatch \
  node "$COMBINED" --tested-sha abcd1234 --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES

run_expect_fail p3b1_skip_veto \
  node "$COMBINED" --tested-sha deadbeef --p3a-evidence "$P3A_OK" --p3b1-evidence "TOTAL_PASSED_TESTS=81\nEXECUTED_SUITE_COUNT=9\nTOTAL_SKIPPED_REQUIRED_TESTS=1\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=FAIL\nTESTED_CODE_SHA=deadbeef" --p3b1-marker 1 --p3b1-manifest YES

run_expect_fail missing_p3a_executed_suite_count \
  node "$COMBINED" --tested-sha deadbeef --p3a-evidence "TOTAL_PASSED_TESTS=119\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nTESTED_CODE_SHA=deadbeef" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES

if [ "$FAILURES" -ne 0 ]; then
  echo "COMBINED_ORCHESTRATION_NEGATIVE_FAILURES=$FAILURES"
  exit 1
fi
echo "COMBINED_ORCHESTRATION_NEGATIVE_HARNESS=PASS"