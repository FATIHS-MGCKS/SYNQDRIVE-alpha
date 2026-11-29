#!/usr/bin/env bash
# Negative-case harness for usr-p3b2-postgres-gate-evidence.mjs (isolated fixture per case).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
VALIDATOR="scripts/test/usr-p3b2-postgres-gate-evidence.mjs"
MANIFEST="scripts/test/usr-p3b2-gate-suite-manifest.json"
MANIFEST_ABS="$ROOT/$MANIFEST"
GATE_SCRIPT="scripts/test/usr-p3b2-postgres-gate.sh"
FAILURES=0
pass() { echo "NEGATIVE_CASE_$1=PASS"; }
fail() { echo "NEGATIVE_CASE_$1=FAIL"; FAILURES=$((FAILURES+1)); }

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

write_meta() {
  local dir="$1" run_id="$2"
  printf '{"runId":"%s","testedCodeSha":"abc"}\n' "$run_id" > "$dir/run-meta.json"
}

write_passing_suite() {
  local dir="$1" id="$2" suffix="$3" run_id="$4" passed="${5:-2}"
  printf '{"runId":"%s","testResults":[{"name":"/%s","numPassingTests":%s,"numFailingTests":0,"assertionResults":[{"status":"passed","title":"t"}]}]}\n' \
    "$run_id" "$suffix" "$passed" > "$dir/${id}.json"
  echo 0 > "$dir/${id}.exit"
  printf '[usr-p3b2-postgres-gate] %s\n' \
    "$(node -e "const m=require(process.argv[1]); console.log(m.suites.find(s=>s.id===process.argv[2])?.logMarker||'');" "$MANIFEST_ABS" "$id")" >> "$dir/gate.log"
}

build_valid_manifest() {
  local dir="$1" run_id="$2"
  write_meta "$dir" "$run_id"
  touch "$dir/gate.log"
  while IFS='|' read -r id suf; do
    [ -z "$id" ] && continue
    write_passing_suite "$dir" "$id" "$suf" "$run_id"
  done < <(node -e "const m=require(process.argv[1]); m.suites.forEach(s=>console.log(s.id+'|'+s.specSuffix));" "$MANIFEST_ABS")
  echo 'MANIFEST_NEGATIVE_REGRESSIONS=PASS' >> "$dir/gate.log"
}

RUN_ID=pos-run-01
POS=$(mktemp -d)
build_valid_manifest "$POS" "$RUN_ID"
run_expect_pass positive_fixture node "$VALIDATOR" --manifest-dir "$POS"

RUN_ID=neg-missing-suite
TMP=$(mktemp -d)
write_meta "$TMP" "$RUN_ID"
run_expect_fail missing_suite node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-missing-one
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
rm -f "$TMP/p3b2_central_roles_pg.json" "$TMP/p3b2_central_roles_pg.exit"
run_expect_fail missing_one_suite node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-wrong-identity
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
printf '{"runId":"%s","testResults":[{"name":"/wrong.spec.ts","numPassingTests":1,"assertionResults":[{"status":"passed","title":"t"}]}]}\n' \
  "$RUN_ID" > "$TMP/p3b2_central_roles_pg.json"
run_expect_fail wrong_identity node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-skipped
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
printf '{"runId":"%s","testResults":[{"name":"usr-p3b2-central-roles.postgres.integration.spec.ts","assertionResults":[{"status":"skipped","title":"s"}]}]}\n' \
  "$RUN_ID" > "$TMP/p3b2_central_roles_pg.json"
echo 0 > "$TMP/p3b2_central_roles_pg.exit"
run_expect_fail skipped_suite node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-todo
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
printf '{"runId":"%s","testResults":[{"name":"usr-p3b2-central-roles.postgres.integration.spec.ts","assertionResults":[{"status":"todo","title":"t"}]}]}\n' \
  "$RUN_ID" > "$TMP/p3b2_central_roles_pg.json"
echo 0 > "$TMP/p3b2_central_roles_pg.exit"
run_expect_fail todo_suite node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-exit
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
echo 1 > "$TMP/p3b2_central_roles_pg.exit"
run_expect_fail nonzero_exit node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-empty-exit
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
: > "$TMP/p3b2_central_roles_pg.exit"
run_expect_fail empty_exit node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-stale-runid
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
printf '{"runId":"stale","testResults":[{"name":"usr-p3b2-central-roles.postgres.integration.spec.ts","assertionResults":[{"status":"passed","title":"t"}]}]}\n' \
  > "$TMP/p3b2_central_roles_pg.json"
run_expect_fail stale_runid node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-missing-runid
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
printf '{"testResults":[{"name":"usr-p3b2-central-roles.postgres.integration.spec.ts","assertionResults":[{"status":"passed","title":"t"}]}]}\n' \
  > "$TMP/p3b2_central_roles_pg.json"
run_expect_fail missing_runid node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-missing-gate-log
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
rm -f "$TMP/gate.log"
run_expect_fail missing_gate_log node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-missing-log-marker
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
: > "$TMP/gate.log"
run_expect_fail missing_log_marker node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-missing-negative-pass
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
node -e "
const fs=require('fs');
const p=process.argv[1];
let t=fs.readFileSync(p,'utf8');
t=t.replace(/MANIFEST_NEGATIVE_REGRESSIONS=PASS\\n?/g,'');
fs.writeFileSync(p,t);
" "$TMP/gate.log"
run_expect_fail missing_negative_marker node "$VALIDATOR" --manifest-dir "$TMP"

RUN_ID=neg-zero-passed
TMP=$(mktemp -d)
build_valid_manifest "$TMP" "$RUN_ID"
printf '{"runId":"%s","testResults":[{"name":"usr-p3b2-central-roles.postgres.integration.spec.ts","assertionResults":[]}]}\n' \
  "$RUN_ID" > "$TMP/p3b2_central_roles_pg.json"
echo 0 > "$TMP/p3b2_central_roles_pg.exit"
run_expect_fail zero_passed node "$VALIDATOR" --manifest-dir "$TMP"

if CI_PG_HOST='evil.example.test' bash "$GATE_SCRIPT" >/dev/null 2>&1; then
  fail unsafe_host
else
  pass unsafe_host
fi

if USR_P3B2_PG_DB='not_usr_p2_prefix' bash "$GATE_SCRIPT" >/dev/null 2>&1; then
  fail unsafe_db_name
else
  pass unsafe_db_name
fi

if [ "$FAILURES" -ne 0 ]; then
  echo "MANIFEST_NEGATIVE_REGRESSIONS=FAIL count=$FAILURES"
  exit 1
fi
echo "MANIFEST_NEGATIVE_REGRESSIONS=PASS"
exit 0