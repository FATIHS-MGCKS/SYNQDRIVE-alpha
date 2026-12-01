#!/usr/bin/env bash
# Bounded negative harness for combined P3A + P3B.1 + P3B.2 (+ P3B.3) gate attestation validator.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
COMBINED="scripts/test/usr-p3a3-p3b1-combined-gate-evidence.mjs"
FAILURES=0
pass() { echo "COMBINED_NEGATIVE_$1=PASS"; }
fail() { echo "COMBINED_NEGATIVE_$1=FAIL"; FAILURES=$((FAILURES+1)); }

SHA='0123456789abcdef0123456789abcdef01234567'
P3A_OK=$'TOTAL_PASSED_TESTS=119\nEXECUTED_SUITE_COUNT=11\nPASSED_SUITE_COUNT=11\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nTESTED_CODE_SHA='"${SHA}"$'\n'
P3B1_OK=$'TOTAL_PASSED_TESTS=85\nEXECUTED_SUITE_COUNT=9\nPASSED_SUITE_COUNT=9\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nTESTED_CODE_SHA='"${SHA}"$'\n'
P3B2_OK=$'TOTAL_PASSED_TESTS=63\nEXECUTED_SUITE_COUNT=12\nPASSED_SUITE_COUNT=12\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nMANIFEST_VERIFIED=YES\nTESTED_CODE_SHA='"${SHA}"$'\n'
P3B3_OK=$'TOTAL_PASSED_TESTS=38\nEXECUTED_SUITE_COUNT=7\nPASSED_SUITE_COUNT=7\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nMANIFEST_VERIFIED=YES\nTESTED_CODE_SHA='"${SHA}"$'\n'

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

run_expect_pass valid_three_segment \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES

run_expect_pass valid_four_segment \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES --p3b3-evidence "$P3B3_OK" --p3b3-marker 1 --p3b3-manifest YES --mandatory-four-segment 1

run_expect_pass valid_three_segment_historical \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES --allow-three-segment-historical 1

run_expect_fail missing_p3b2_marker \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 0 --p3b2-manifest YES

run_expect_fail p3b2_low_tests \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "TOTAL_PASSED_TESTS=1\nEXECUTED_SUITE_COUNT=12\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nMANIFEST_VERIFIED=YES\nTESTED_CODE_SHA=${SHA}" --p3b2-marker 1 --p3b2-manifest YES

run_expect_fail three_segment_below_267 \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "TOTAL_PASSED_TESTS=39\nEXECUTED_SUITE_COUNT=12\nPASSED_SUITE_COUNT=12\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nMANIFEST_VERIFIED=YES\nTESTED_CODE_SHA=${SHA}" --p3b2-marker 1 --p3b2-manifest YES

run_expect_fail missing_p3b3_marker \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES --p3b3-evidence "$P3B3_OK" --p3b3-marker 0 --p3b3-manifest YES

run_expect_fail p3b3_low_tests \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES --p3b3-evidence "TOTAL_PASSED_TESTS=1\nEXECUTED_SUITE_COUNT=7\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nMANIFEST_VERIFIED=YES\nTESTED_CODE_SHA=${SHA}" --p3b3-marker 1 --p3b3-manifest YES

run_expect_fail four_segment_below_305 \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES --p3b3-evidence "TOTAL_PASSED_TESTS=20\nEXECUTED_SUITE_COUNT=7\nPASSED_SUITE_COUNT=7\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nMANIFEST_VERIFIED=YES\nTESTED_CODE_SHA=${SHA}" --p3b3-marker 1 --p3b3-manifest YES --mandatory-four-segment 1

run_expect_fail mandatory_four_missing_p3b3 \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES --mandatory-four-segment 1

run_expect_fail mandatory_four_p3a_suite_mismatch \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "TOTAL_PASSED_TESTS=119\nEXECUTED_SUITE_COUNT=11\nPASSED_SUITE_COUNT=10\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nTESTED_CODE_SHA=${SHA}" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES --p3b3-evidence "$P3B3_OK" --p3b3-marker 1 --p3b3-manifest YES --mandatory-four-segment 1

run_expect_fail missing_child_marker \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 0 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES

run_expect_fail p3b1_low_tests \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "TOTAL_PASSED_TESTS=1\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nEXECUTED_SUITE_COUNT=9\nTESTED_CODE_SHA=${SHA}" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES

run_expect_fail sha_mismatch \
  node "$COMBINED" --tested-sha abcd1234abcd1234abcd1234abcd1234abcd1234 --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES --p3b3-evidence "$P3B3_OK" --p3b3-marker 1 --p3b3-manifest YES

run_expect_fail p3b2_skip_veto \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "TOTAL_PASSED_TESTS=63\nEXECUTED_SUITE_COUNT=12\nTOTAL_SKIPPED_REQUIRED_TESTS=1\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=FAIL\nMANIFEST_VERIFIED=YES\nTESTED_CODE_SHA=${SHA}" --p3b2-marker 1 --p3b2-manifest YES

run_expect_fail p3b3_skip_veto \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES --p3b3-evidence "TOTAL_PASSED_TESTS=31\nEXECUTED_SUITE_COUNT=7\nTOTAL_SKIPPED_REQUIRED_TESTS=1\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=FAIL\nMANIFEST_VERIFIED=YES\nTESTED_CODE_SHA=${SHA}" --p3b3-marker 1 --p3b3-manifest YES

run_expect_fail missing_p3a_executed_suite_count \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "TOTAL_PASSED_TESTS=119\nTOTAL_SKIPPED_REQUIRED_TESTS=0\nGATE_EXIT_CODE=0\nREQUIRED_SKIP_VETO=PASS\nTESTED_CODE_SHA=${SHA}" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b2-evidence "$P3B2_OK" --p3b2-marker 1 --p3b2-manifest YES

run_expect_fail p3b3_without_p3b2 \
  node "$COMBINED" --tested-sha "$SHA" --p3a-evidence "$P3A_OK" --p3b1-evidence "$P3B1_OK" --p3b1-marker 1 --p3b1-manifest YES --p3b3-evidence "$P3B3_OK" --p3b3-marker 1 --p3b3-manifest YES

if [ "$FAILURES" -ne 0 ]; then
  echo "COMBINED_ORCHESTRATION_NEGATIVE_FAILURES=$FAILURES"
  exit 1
fi
echo "COMBINED_ORCHESTRATION_NEGATIVE_HARNESS=PASS"
echo "COMBINED_ORCHESTRATION_NEGATIVE_CASES=17"