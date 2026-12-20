#!/usr/bin/env bash
# Controlled billing pricebook release entrypoint — refuses canonical rolling deploy.
#
# Does not replace Owner authorization (OD-RELEASE-AUTH / DSRG). Run on VPS only when armed.
#
# Preflight (default):
#   bash backend/scripts/ops/vps-billing-pricebook-cutover-release.sh
#
# Build + migrate + boot check without promoting current or rolling (replicas must be stopped):
#   SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK=YES \
#   SYNQDRIVE_REQUESTED_DEPLOY_SHA=<40-char> \
#   SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_INVOKE_DEPLOY=1 \
#   bash backend/scripts/ops/vps-billing-pricebook-cutover-release.sh
#
# Authority: architecture/billing-saas/contracts/LOCK_NAMESPACE_AND_SERIALIZATION.md
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover.lib.sh"

readonly RUNBOOK_REPO_REF="Project store docs/billing-pricebook-controlled-cutover-runbook.md"

echo "=== Billing pricebook controlled cutover release gate ==="
echo "RUNBOOK_REF=${RUNBOOK_REPO_REF}"

bash "${SCRIPT_DIR}/billing-pricebook-production-preflight-readonly.sh"

billing_pricebook_cutover_assert_draining_enabled

if [[ "${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_INVOKE_DEPLOY:-0}" != "1" ]]; then
  echo "CUTOVER_RELEASE_MODE=preflight_only"
  echo "NOTE: canonical vps-deploy-release.sh rolling overlap is FORBIDDEN for first cutover."
  echo "To build/migrate/boot only (no current switch): set SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_INVOKE_DEPLOY=1 and ACK=YES"
  exit 0
fi

if [[ "${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK:-}" != "YES" ]]; then
  echo "!! ABORT: set SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK=YES after runbook review" >&2
  exit 1
fi

billing_pricebook_cutover_assert_replicas_stopped

if [[ -z "${SYNQDRIVE_REQUESTED_DEPLOY_SHA:-}" ]]; then
  echo "!! ABORT: SYNQDRIVE_REQUESTED_DEPLOY_SHA is required for deploy invoke" >&2
  exit 1
fi

export SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1
echo "CUTOVER_RELEASE_MODE=deploy_no_rolling sha=${SYNQDRIVE_REQUESTED_DEPLOY_SHA:0:12}"
exec bash "${SCRIPT_DIR}/vps-deploy-release.sh"