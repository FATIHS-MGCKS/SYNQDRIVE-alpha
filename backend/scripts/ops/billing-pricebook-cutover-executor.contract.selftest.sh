#!/usr/bin/env bash
# Contract tests for billing pricebook cutover executor / rolling interlock (no production mutation).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${ROOT}/lib/billing-pricebook-cutover.lib.sh"

fail() { echo "SELFTEST_FAIL: $*" >&2; exit 1; }
pass() { echo "SELFTEST_PASS: $*"; }

DEPLOY_SH="${ROOT}/vps-deploy-release.sh"
if ! grep -q 'billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed' "$DEPLOY_SH"; then
  fail "vps-deploy-release.sh missing canonical rolling interlock"
fi
pass "deploy_sh_contains_rolling_interlock"

FIXTURE_PENDING="$(cat <<'EOF'
Environment variables loaded from .env
Following migrations have not yet been applied:
20261208110000_billing_pricebook_p2_integrity_atomicity
20261208140000_billing_pricebook_p2_seal_a_payload_validation
EOF
)"
hits="$(billing_pricebook_cutover_parse_pending_manifest_hits "$FIXTURE_PENDING")"
[[ "$hits" -ge 2 ]] || fail "expected pending manifest hits >= 2 got ${hits}"
pass "parse_pending_manifest_hits"

FIXTURE_OK="Database schema is up to date!"
hits="$(billing_pricebook_cutover_parse_pending_manifest_hits "$FIXTURE_OK")"
[[ "$hits" -eq 0 ]] || fail "expected zero hits on up-to-date fixture"
pass "parse_up_to_date_fixture"

# Simulate old executor tree: guard refuses when first-cutover flag set in temp backend.env
TMP_ENV="$(mktemp)"
TMP_RELEASE="$(mktemp -d)"
mkdir -p "${TMP_RELEASE}/backend/prisma"
touch "${TMP_RELEASE}/backend/prisma/schema.prisma"
echo 'SYNQDRIVE_BILLING_PRICEBOOK_FIRST_CUTOVER_ARMED=true' >"$TMP_ENV"
BACKEND_ENV="$TMP_ENV" SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_SKIP_OPERATOR_USER_CHECK=1 \
  bash -c "
    source '${ROOT}/lib/billing-pricebook-cutover.lib.sh'
    billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed '${TMP_RELEASE}'
  " 2>/dev/null && fail "expected rolling forbidden when first cutover armed"
pass "rolling_forbidden_when_first_cutover_armed"

rm -f "$TMP_ENV"
rm -rf "$TMP_RELEASE"

for s in \
  billing-pricebook-cutover-external-barrier-enable.sh \
  billing-pricebook-cutover-external-barrier-disable.sh \
  billing-pricebook-cutover-external-barrier-verify.sh \
  vps-billing-pricebook-cutover-release.sh; do
  bash -n "${ROOT}/${s}" || fail "bash -n failed for ${s}"
done
pass "bash_syntax_all_entrypoints"

grep -q 'PRICEBOOK_MUTATIONS_DRAINING' "${ROOT}/billing-pricebook-cutover-external-barrier.conf.snippet" \
  || fail "nginx snippet missing PRICEBOOK_MUTATIONS_DRAINING"
pass "external_barrier_snippet"

echo "ALL_BILLING_CUTOVER_EXECUTOR_CONTRACT_SELFTEST_PASS"