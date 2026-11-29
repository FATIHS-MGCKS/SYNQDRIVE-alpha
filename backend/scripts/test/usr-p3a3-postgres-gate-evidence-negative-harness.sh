#!/usr/bin/env bash
# Negative-case harness for usr-p3a3-postgres-gate-evidence.mjs
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
VALIDATOR="scripts/test/usr-p3a3-postgres-gate-evidence.mjs"
MANIFEST="scripts/test/usr-p3a3-gate-suite-manifest.json"
FAILURES=0
pass() { echo "NEGATIVE_CASE_$1=PASS"; }
fail() { echo "NEGATIVE_CASE_$1=FAIL"; FAILURES=$((FAILURES+1)); }

run_expect_fail() {
  local name="$1"
  shift
  if "$@" >/dev/null 2>&1; then fail "$name"; else pass "$name"; fi
}

TMP=$(mktemp -d)
RUN_ID=neg-run
write_meta() { printf '{"runId":"%s","testedCodeSha":"abc"}\n' "$RUN_ID" > "$TMP/run-meta.json"; }

write_passing_suite() {
  local id="$1" suffix="$2"
  printf '{"runId":"%s","testResults":[{"name":"/%s","numPassingTests":2,"numFailingTests":0,"assertionResults":[]}]}\n' "$RUN_ID" "$suffix" > "$TMP/${id}.json"
  echo 0 > "$TMP/${id}.exit"
}

write_meta
run_expect_fail missing_suite node "$VALIDATOR" --manifest-dir "$TMP"

write_meta
while IFS='|' read -r id suf; do
  [ -z "$id" ] && continue
  write_passing_suite "$id" "$suf"
done < <(node -e "const m=require(process.argv[1]); m.suites.forEach(s=>console.log(s.id+'|'+s.specSuffix));" "$MANIFEST")
rm -f "$TMP/p3a3_full_appmodule_boot.json" "$TMP/p3a3_full_appmodule_boot.exit"
run_expect_fail missing_one_suite node "$VALIDATOR" --manifest-dir "$TMP"

write_meta
write_passing_suite p3a1_master_identity wrong.spec.ts
run_expect_fail wrong_identity node "$VALIDATOR" --manifest-dir "$TMP"

write_meta
printf '{"runId":"%s","testResults":[{"name":"x.spec.ts","assertionResults":[{"status":"skipped","title":"s"}]}]}\n' "$RUN_ID" > "$TMP/p3a1_master_identity.json"
echo 0 > "$TMP/p3a1_master_identity.exit"
run_expect_fail skipped_suite node "$VALIDATOR" --manifest-dir "$TMP"

write_meta
write_passing_suite p3a1_master_identity usr-p3a1-master-identity.postgres.integration.spec.ts
echo 1 > "$TMP/p3a1_master_identity.exit"
run_expect_fail nonzero_exit node "$VALIDATOR" --manifest-dir "$TMP"

if [ "$FAILURES" -ne 0 ]; then
  echo "MANIFEST_NEGATIVE_REGRESSIONS=FAIL count=$FAILURES"
  exit 1
fi
echo "MANIFEST_NEGATIVE_REGRESSIONS=PASS"