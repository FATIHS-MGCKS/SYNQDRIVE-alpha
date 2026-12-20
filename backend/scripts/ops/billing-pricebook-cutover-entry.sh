#!/usr/bin/env bash
# Fixed, hash-verified operator entry for the billing pricebook controlled cutover.
# Installed (root:root 0750) by billing-pricebook-cutover-bootstrap-install.sh to:
#   /opt/synqdrive/shared/billing-pricebook-cutover-bootstrap/bin/billing-cutover-entry.sh
# Usage (operator, via sudo only):
#   sudo -n -H /opt/synqdrive/shared/billing-pricebook-cutover-bootstrap/bin/billing-cutover-entry.sh <subcommand> [args]
#   sudo -n -H .../billing-cutover-entry.sh --self-check
#
# SELF-CONTAINED ON PURPOSE: this file must not source anything from the pinned tree until the tree has been
# verified (pattern: vo5c-cloud-agent-pinned-deploy-bootstrap.sh). Depends only on bash, coreutils, git, sha256sum.
set -euo pipefail

ENTRY_SELF="$(readlink -f "${BASH_SOURCE[0]}")"
HARNESS="${BILLING_CUTOVER_TEST_HARNESS:-0}"

# Hygiene: nothing from the caller's environment may influence tree selection or guards (production).
unset BASH_ENV ENV LD_PRELOAD LD_LIBRARY_PATH CDPATH IFS_ORIG 2>/dev/null || true
if [[ "$HARNESS" != "1" ]]; then
  unset BILLING_CUTOVER_TEST_HARNESS BILLING_CUTOVER_BOOTSTRAP_ROOT BILLING_CUTOVER_DEPLOY_SCRIPT \
        BILLING_CUTOVER_APPLIED_MIGRATIONS_FILE BILLING_CUTOVER_DRAIN_SECONDS_OVERRIDE \
        SYNQDRIVE_BARRIER_TEST_HARNESS NGINX_CONF_ROOT BARRIER_NGINX_TEST_CMD BARRIER_NGINX_RELOAD_CMD \
        SYNQDRIVE_BILLING_CUTOVER_SKIP_OPERATOR_USER_CHECK SYNQDRIVE_BILLING_CUTOVER_PM2_HOME \
        SYNQDRIVE_BILLING_CUTOVER_EXTRA_PM2_HOMES SYNQDRIVE_BILLING_CUTOVER_ALLOWED_OPERATORS \
        SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING SYNQDRIVE_BILLING_PRICEBOOK_FIRST_CUTOVER_ARMED \
        BACKEND_ENV SYNQDRIVE_SHARED_ROOT SYNQDRIVE_CURRENT_LINK SYNQDRIVE_RELEASES_ROOT SYNQDRIVE_NGINX_SITE \
        SYNQDRIVE_DEPLOY_STATE_DIR SYNQDRIVE_EXTERNAL_HEALTH_URL SYNQDRIVE_REPLICA_A_PM2_NAME SYNQDRIVE_REPLICA_B_PM2_NAME \
        SYNQDRIVE_REPLICA_A_PORT SYNQDRIVE_REPLICA_B_PORT SYNQDRIVE_PRODUCTION_REPLICA_COUNT \
        BILLING_CUTOVER_BARRIER_BASE_URL BILLING_CUTOVER_BARRIER_CURL_OPTS BILLING_CUTOVER_ALLOW_NO_PENDING \
        BILLING_CUTOVER_PREFLIGHT_STATE_ALLOWED 2>/dev/null || true
fi

if [[ "$HARNESS" == "1" && -n "${BILLING_CUTOVER_BOOTSTRAP_ROOT:-}" ]]; then
  BOOT_ROOT="$BILLING_CUTOVER_BOOTSTRAP_ROOT"
else
  BOOT_ROOT="/opt/synqdrive/shared/billing-pricebook-cutover-bootstrap"
fi
PIN="${BOOT_ROOT}/PIN.env"

fail() { echo "BILLING_CUTOVER_BOOTSTRAP=FAIL reason=$*" >&2; exit 45; }

pin_get() { grep -m1 "^$1=" "$PIN" 2>/dev/null | cut -d= -f2-; }

tree_manifest_sha256() {
  local tree=$1
  git -C "$tree" --no-optional-locks ls-files -z -- backend/scripts/ops \
    | LC_ALL=C sort -z \
    | (cd "$tree" && xargs -0 sha256sum) \
    | sha256sum | awk '{print $1}'
}

verify_installation() {
  [[ -f "$PIN" ]] || fail "pin_missing path=${PIN} (bootstrap not installed — Owner-authorized install required)"
  if [[ "$HARNESS" != "1" ]]; then
    [[ "$(stat -c '%u %a' "$PIN")" == "0 600" ]] || fail "pin_not_root_0600"
    [[ "$(stat -c '%u' "$BOOT_ROOT")" == "0" ]] || fail "boot_root_not_root_owned"
    [[ "$(stat -c '%u %a' "$ENTRY_SELF")" =~ ^0\ (750|700|755)$ ]] || fail "entry_not_root_owned"
  fi

  local sha tree want_tree_hash want_entry_hash want_crit_hash
  sha="$(pin_get BOOTSTRAP_SHA)"; tree="$(pin_get TREE_DIR)"
  want_tree_hash="$(pin_get TREE_MANIFEST_SHA256)"; want_entry_hash="$(pin_get ENTRY_SHA256)"
  want_crit_hash="$(pin_get CRITICAL_MANIFEST_SHA256)"
  [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || fail "pin_sha_invalid"
  [[ "$tree" == "${BOOT_ROOT}/trees/${sha}" ]] || fail "pin_tree_path_mismatch"
  [[ -d "$tree/.git" || -f "$tree/.git" ]] || fail "tree_not_git_checkout"

  [[ "$(sha256sum "$ENTRY_SELF" | awk '{print $1}')" == "$want_entry_hash" ]] || fail "entry_hash_mismatch"
  [[ "$(git -C "$tree" --no-optional-locks rev-parse HEAD)" == "$sha" ]] || fail "tree_head_mismatch"
  if [[ -n "$(git -C "$tree" --no-optional-locks status --porcelain --untracked-files=all -- backend/scripts/ops 2>/dev/null)" ]]; then
    fail "tree_ops_dirty_or_untracked"
  fi
  [[ "$(tree_manifest_sha256 "$tree")" == "$want_tree_hash" ]] || fail "tree_manifest_sha256_mismatch"

  local crit="${tree}/backend/scripts/ops/billing-pricebook-cutover-bootstrap.manifest.sha256" line h rel
  [[ -f "$crit" ]] || fail "critical_manifest_missing"
  [[ "$(sha256sum "$crit" | awk '{print $1}')" == "$want_crit_hash" ]] || fail "critical_manifest_hash_mismatch"
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" || "$line" == \#* ]] && continue
    h="${line%%  *}"; rel="${line#*  }"
    [[ -f "${tree}/${rel}" ]] || fail "critical_file_missing path=${rel}"
    [[ "$(sha256sum "${tree}/${rel}" | awk '{print $1}')" == "$h" ]] || fail "critical_file_hash_mismatch path=${rel}"
  done <"$crit"
  # Entry in the tree must be byte-identical to the installed entry.
  cmp -s "$ENTRY_SELF" "${tree}/backend/scripts/ops/billing-pricebook-cutover-entry.sh" || fail "entry_differs_from_tree_copy"

  TREE_OK="$tree"; SHA_OK="$sha"
}

verify_installation

if [[ "${1:-}" == "--self-check" ]]; then
  echo "BILLING_CUTOVER_BOOTSTRAP=VERIFIED sha=${SHA_OK} tree=${TREE_OK} critical_manifest=$(pin_get CRITICAL_MANIFEST_SHA256) tree_manifest=$(pin_get TREE_MANIFEST_SHA256)"
  exit 0
fi

echo "BILLING_CUTOVER_BOOTSTRAP=VERIFIED sha=${SHA_OK:0:12}"
exec bash "${TREE_OK}/backend/scripts/ops/vps-billing-pricebook-cutover-release.sh" "$@"
