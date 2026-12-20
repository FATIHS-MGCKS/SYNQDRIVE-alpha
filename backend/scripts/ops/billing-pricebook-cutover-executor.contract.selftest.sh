#!/usr/bin/env bash
# Contract tests for billing pricebook cutover executor / rolling interlock (no production mutation).
# Part 1: static contracts + parsers. Part 2: billing-pricebook-cutover-bootstrap.contract.selftest.sh (bootstrap,
# PM2 principal, legacy interlock, phase ordering).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export BILLING_CUTOVER_TEST_HARNESS=1
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${ROOT}/lib/billing-pricebook-cutover.lib.sh"

fail() { echo "SELFTEST_FAIL: $*" >&2; exit 1; }
pass() { echo "SELFTEST_PASS: $*"; }

DEPLOY_SH="${ROOT}/vps-deploy-release.sh"
if ! grep -q 'billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed' "$DEPLOY_SH"; then
  fail "vps-deploy-release.sh missing canonical rolling interlock"
fi
if grep -B1 'billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed' "$DEPLOY_SH" | grep -q 'NO_ROLLING'; then
  fail "interlock must not be skipped when NO_ROLLING=1 (token window decides)"
fi
pass "deploy_sh_contains_unconditional_interlock"

FIXTURE_PENDING="$(cat <<'EOF'
Environment variables loaded from .env
Following migrations have not yet been applied:
20261208110000_billing_pricebook_p2_integrity_atomicity
20261208140000_billing_pricebook_p2_seal_a_payload_validation
EOF
)"
hits="$(billing_pricebook_cutover_parse_pending_manifest_hits "$FIXTURE_PENDING" 2>/dev/null)"
[[ "$hits" -ge 2 ]] || fail "expected pending manifest hits >= 2 got ${hits}"
pass "parse_pending_manifest_hits"

hits="$(billing_pricebook_cutover_parse_pending_manifest_hits "Database schema is up to date!" 2>/dev/null)"
[[ "$hits" -eq 0 ]] || fail "expected zero hits on up-to-date fixture"
pass "parse_up_to_date_fixture"

for s in \
  billing-pricebook-cutover-external-barrier-enable.sh \
  billing-pricebook-cutover-external-barrier-disable.sh \
  billing-pricebook-cutover-external-barrier-verify.sh \
  billing-pricebook-cutover-entry.sh \
  billing-pricebook-cutover-bootstrap-install.sh \
  billing-pricebook-cutover-bootstrap-write-manifest.sh \
  vps-billing-pricebook-cutover-release.sh; do
  bash -n "${ROOT}/${s}" || fail "bash -n failed for ${s}"
done
for l in billing-pricebook-cutover.lib.sh billing-pricebook-cutover-nginx-barrier.lib.sh; do
  bash -n "${ROOT}/lib/${l}" || fail "bash -n failed for lib/${l}"
done
pass "bash_syntax_all_entrypoints"

grep -q 'PRICEBOOK_MUTATIONS_DRAINING' "${ROOT}/billing-pricebook-cutover-nginx-barrier.server.conf.tmpl" \
  || fail "nginx server template missing PRICEBOOK_MUTATIONS_DRAINING"
grep -q '^map ' "${ROOT}/billing-pricebook-cutover-nginx-barrier.http.conf.tmpl" || fail "http template must contain map"
if grep -qE '^\s*(location|server|if)\b' "${ROOT}/billing-pricebook-cutover-nginx-barrier.http.conf.tmpl"; then
  fail "http-context template must not contain location/server/if"
fi
if grep -qE '^\s*map ' "${ROOT}/billing-pricebook-cutover-nginx-barrier.server.conf.tmpl"; then
  fail "server-context template must not contain map"
fi
[[ ! -e "${ROOT}/billing-pricebook-cutover-external-barrier.conf.snippet" ]] || fail "legacy mixed-context snippet must be removed"
pass "nginx_template_context_split"

# Every manifest path must be covered by the nginx path regexes (manifest drift guard).
while IFS=$'\t' read -r method path; do
  [[ -z "${method:-}" || "$method" == \#* ]] && continue
  probe="${path//\*/00000000-0000-0000-0000-000000000001}"
  if ! grep -qiE 'billing/\(pricebooks\|price-versions\|stripe-catalog\)|billing/organizations' "${ROOT}/billing-pricebook-cutover-nginx-barrier.http.conf.tmpl"; then
    fail "nginx path map missing coverage root for ${path}"
  fi
  case "$probe" in
    /api/v1/admin/billing/pricebooks*|/api/v1/admin/billing/price-versions*|/api/v1/admin/billing/stripe-catalog*) ;;
    /api/v1/admin/billing/organizations/*/subscription/*)
      act="${probe##*/subscription/}"; act="${act%%/*}"
      grep -q "$act" "${ROOT}/billing-pricebook-cutover-nginx-barrier.http.conf.tmpl" || fail "subscription action ${act} not in nginx map"
      ;;
    *) fail "manifest path ${path} not covered by nginx barrier map" ;;
  esac
done <"${ROOT}/billing-pricebook-cutover-mutation-http-paths.manifest"
pass "http_path_manifest_covered_by_nginx_map"

bash "${ROOT}/billing-pricebook-cutover-bootstrap-write-manifest.sh" --check || fail "bootstrap critical manifest drift"
pass "bootstrap_manifest_matches_repo"

bash "${ROOT}/billing-pricebook-cutover-bootstrap.contract.selftest.sh" || fail "bootstrap contract selftest"

echo "ALL_BILLING_CUTOVER_EXECUTOR_CONTRACT_SELFTEST_PASS"
