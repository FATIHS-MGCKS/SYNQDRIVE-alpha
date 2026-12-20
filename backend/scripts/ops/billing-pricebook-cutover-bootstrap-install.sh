#!/usr/bin/env bash
# Hash-verified, exact-SHA installer for the billing pricebook cutover operational bootstrap.
# Owner-authorized privileged action — NEVER executed by agents without a written Owner authorization.
#
#   install   --sha <40hex> --staged-dir <git checkout of that SHA> --expect-critical-manifest-sha256 <64hex>
#   verify    (runs the installed entry --self-check)
#   uninstall (removes the bootstrap root unless an unfinished cutover state exists)
#
# Resulting layout (all root:root, nothing writable by group/other; independent of /opt/synqdrive/current):
#   /opt/synqdrive/shared/billing-pricebook-cutover-bootstrap/
#     PIN.env                       0600  BOOTSTRAP_SHA, TREE_DIR, TREE_MANIFEST_SHA256, CRITICAL_MANIFEST_SHA256, ENTRY_SHA256
#     bin/billing-cutover-entry.sh  0750  fixed operator entry (self-contained verifier)
#     trees/<SHA>/                  exact-SHA sparse git checkout of backend/scripts/ops (read-only)
#
# Harness (CI only): BILLING_CUTOVER_TEST_HARNESS=1 + BILLING_CUTOVER_BOOTSTRAP_ROOT=<tmp>.
set -euo pipefail

HARNESS="${BILLING_CUTOVER_TEST_HARNESS:-0}"
if [[ "$HARNESS" == "1" && -n "${BILLING_CUTOVER_BOOTSTRAP_ROOT:-}" ]]; then
  BOOT_ROOT="$BILLING_CUTOVER_BOOTSTRAP_ROOT"
else
  BOOT_ROOT="/opt/synqdrive/shared/billing-pricebook-cutover-bootstrap"
fi
STATE_DIR="${SYNQDRIVE_SHARED_ROOT:-/opt/synqdrive/shared}/state/billing-pricebook-cutover"
[[ "$HARNESS" == "1" ]] || STATE_DIR="/opt/synqdrive/shared/state/billing-pricebook-cutover"

die() { echo "BILLING_CUTOVER_INSTALL=FAIL reason=$*" >&2; exit 1; }

tree_manifest_sha256() {
  local tree=$1
  git -C "$tree" --no-optional-locks ls-files -z -- backend/scripts/ops \
    | LC_ALL=C sort -z \
    | (cd "$tree" && xargs -0 sha256sum) \
    | sha256sum | awk '{print $1}'
}

SUBCMD="${1:-}"; [[ $# -gt 0 ]] && shift
SHA=""; STAGED=""; EXPECT_CRIT=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --sha) SHA="${2:-}"; shift 2 ;;
    --staged-dir) STAGED="${2:-}"; shift 2 ;;
    --expect-critical-manifest-sha256) EXPECT_CRIT="${2:-}"; shift 2 ;;
    *) die "unknown_argument $1" ;;
  esac
done

require_root() {
  [[ "$HARNESS" == "1" ]] && return 0
  [[ "$(id -u)" == "0" ]] || die "root_required (sudo -n -H)"
}

cmd_install() {
  require_root
  [[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || die "sha_must_be_40_lowercase_hex"
  [[ "$EXPECT_CRIT" =~ ^[0-9a-f]{64}$ ]] || die "expect_critical_manifest_sha256_required"
  [[ -n "$STAGED" && -d "$STAGED" ]] || die "staged_dir_missing"
  STAGED="$(readlink -f "$STAGED")"
  git -C "$STAGED" rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "staged_dir_not_git_checkout"
  [[ "$(git -C "$STAGED" rev-parse HEAD)" == "$SHA" ]] || die "staged_head_mismatch want=${SHA}"
  [[ -z "$(git -C "$STAGED" status --porcelain --untracked-files=all -- backend/scripts/ops)" ]] || die "staged_ops_tree_dirty"

  local crit="${STAGED}/backend/scripts/ops/billing-pricebook-cutover-bootstrap.manifest.sha256"
  [[ -f "$crit" ]] || die "critical_manifest_missing_in_staged_tree"
  [[ "$(sha256sum "$crit" | awk '{print $1}')" == "$EXPECT_CRIT" ]] || die "critical_manifest_sha256_does_not_match_owner_authorized_value"
  local line h rel n=0
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" || "$line" == \#* ]] && continue
    h="${line%%  *}"; rel="${line#*  }"
    [[ -f "${STAGED}/${rel}" ]] || die "critical_file_missing ${rel}"
    [[ "$(sha256sum "${STAGED}/${rel}" | awk '{print $1}')" == "$h" ]] || die "critical_file_hash_mismatch ${rel}"
    n=$((n + 1))
  done <"$crit"
  [[ "$n" -ge 10 ]] || die "critical_manifest_suspiciously_small n=${n}"

  if [[ "$HARNESS" != "1" && -d "$STATE_DIR" && -f "${STATE_DIR}/cutover-state.env" ]]; then
    die "unfinished_cutover_state_present — refuse to re-install during an open window"
  fi

  local tree="${BOOT_ROOT}/trees/${SHA}"
  [[ ! -e "$tree" ]] || die "tree_already_installed path=${tree} (uninstall first or choose another SHA)"
  mkdir -p "${BOOT_ROOT}/trees" "${BOOT_ROOT}/bin"
  chmod 755 "$BOOT_ROOT" "${BOOT_ROOT}/trees" "${BOOT_ROOT}/bin"
  mv "$STAGED" "$tree"
  if [[ "$HARNESS" != "1" ]]; then chown -R root:root "$tree"; fi
  chmod -R go-w "$tree"

  local entry_src="${tree}/backend/scripts/ops/billing-pricebook-cutover-entry.sh" entry_dst="${BOOT_ROOT}/bin/billing-cutover-entry.sh"
  [[ -f "$entry_src" ]] || die "entry_missing_in_tree"
  install -m 750 "$entry_src" "$entry_dst"
  if [[ "$HARNESS" != "1" ]]; then chown root:root "$entry_dst"; fi

  local tmp pin="${BOOT_ROOT}/PIN.env"
  tmp="$(mktemp "${BOOT_ROOT}/.pin.XXXXXX")"
  umask 077
  {
    echo "BOOTSTRAP_SHA=${SHA}"
    echo "TREE_DIR=${tree}"
    echo "TREE_MANIFEST_SHA256=$(tree_manifest_sha256 "$tree")"
    echo "CRITICAL_MANIFEST_SHA256=${EXPECT_CRIT}"
    echo "ENTRY_SHA256=$(sha256sum "$entry_dst" | awk '{print $1}')"
    echo "INSTALLED_AT_UTC=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "INSTALLED_BY=${SUDO_USER:-$(id -un)}"
  } >"$tmp"
  chmod 600 "$tmp"
  if [[ -f "$pin" ]]; then cp -p "$pin" "${pin}.prev"; fi
  mv -f "$tmp" "$pin"

  if ! BILLING_CUTOVER_TEST_HARNESS="$HARNESS" BILLING_CUTOVER_BOOTSTRAP_ROOT="${BILLING_CUTOVER_BOOTSTRAP_ROOT:-}" bash "$entry_dst" --self-check; then
    echo "BILLING_CUTOVER_INSTALL=ROLLBACK reason=post_install_self_check_failed" >&2
    rm -f "$pin" "$entry_dst"
    [[ -f "${pin}.prev" ]] && mv -f "${pin}.prev" "$pin"
    exit 1
  fi
  echo "BILLING_CUTOVER_INSTALL=PASS sha=${SHA} root=${BOOT_ROOT}"
}

cmd_verify() {
  BILLING_CUTOVER_TEST_HARNESS="$HARNESS" BILLING_CUTOVER_BOOTSTRAP_ROOT="${BILLING_CUTOVER_BOOTSTRAP_ROOT:-}" \
    bash "${BOOT_ROOT}/bin/billing-cutover-entry.sh" --self-check
}

cmd_uninstall() {
  require_root
  if [[ -f "${STATE_DIR}/cutover-state.env" ]]; then die "unfinished_cutover_state_present — finish or abort first"; fi
  [[ -d "$BOOT_ROOT" ]] || { echo "BILLING_CUTOVER_UNINSTALL=NOOP"; return 0; }
  rm -rf "$BOOT_ROOT"
  echo "BILLING_CUTOVER_UNINSTALL=PASS root=${BOOT_ROOT}"
}

case "$SUBCMD" in
  install) cmd_install ;;
  verify) cmd_verify ;;
  uninstall) cmd_uninstall ;;
  *) echo "usage: $0 install --sha SHA --staged-dir DIR --expect-critical-manifest-sha256 HASH | verify | uninstall" >&2; exit 1 ;;
esac
