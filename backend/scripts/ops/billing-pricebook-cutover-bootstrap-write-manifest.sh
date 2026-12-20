#!/usr/bin/env bash
# Regenerate (or --check) the SHA-256 manifest of every script/template the cutover bootstrap trusts.
# Any change to a listed file requires regenerating this manifest in the same commit (CI drift gate).
#   bash backend/scripts/ops/billing-pricebook-cutover-bootstrap-write-manifest.sh          # write
#   bash backend/scripts/ops/billing-pricebook-cutover-bootstrap-write-manifest.sh --check  # verify only
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../../.." && pwd)"
MANIFEST="${SCRIPT_DIR}/billing-pricebook-cutover-bootstrap.manifest.sha256"

CRITICAL_FILES=(
  backend/scripts/ops/billing-pricebook-cutover-bootstrap-install.sh
  backend/scripts/ops/billing-pricebook-cutover-entry.sh
  backend/scripts/ops/vps-billing-pricebook-cutover-release.sh
  backend/scripts/ops/lib/billing-pricebook-cutover.lib.sh
  backend/scripts/ops/lib/billing-pricebook-cutover-nginx-barrier.lib.sh
  backend/scripts/ops/billing-pricebook-cutover-external-barrier-enable.sh
  backend/scripts/ops/billing-pricebook-cutover-external-barrier-verify.sh
  backend/scripts/ops/billing-pricebook-cutover-external-barrier-disable.sh
  backend/scripts/ops/billing-pricebook-cutover-nginx-barrier.http.conf.tmpl
  backend/scripts/ops/billing-pricebook-cutover-nginx-barrier.server.conf.tmpl
  backend/scripts/ops/billing-pricebook-cutover-legacy-mutators.manifest
  backend/scripts/ops/billing-pricebook-cutover-mutation-http-paths.manifest
  backend/scripts/ops/billing-pricebook-cutover-p2-p5-migrations.manifest
  backend/scripts/ops/vps-deploy-release.sh
  backend/scripts/ops/lib/vps-vo5c-deploy-admission.lib.sh
  backend/scripts/ops/lib/vps-production-replica.lib.sh
  backend/scripts/ops/vps-production-replica-topology.config.sh
  backend/scripts/ops/vps-production-database-deploy-preflight.sh
)

render() {
  echo "# Billing pricebook cutover bootstrap — critical file SHA-256 manifest (regenerate: billing-pricebook-cutover-bootstrap-write-manifest.sh)"
  local f
  for f in "${CRITICAL_FILES[@]}"; do
    [[ -f "${REPO_ROOT}/${f}" ]] || { echo "ABORT: missing critical file ${f}" >&2; exit 1; }
    echo "$(sha256sum "${REPO_ROOT}/${f}" | awk '{print $1}')  ${f}"
  done
}

if [[ "${1:-}" == "--check" ]]; then
  if ! diff -u "$MANIFEST" <(render) >/dev/null; then
    echo "BILLING_CUTOVER_BOOTSTRAP_MANIFEST=DRIFT (run billing-pricebook-cutover-bootstrap-write-manifest.sh and commit)" >&2
    diff -u "$MANIFEST" <(render) >&2 || true
    exit 1
  fi
  echo "BILLING_CUTOVER_BOOTSTRAP_MANIFEST=OK sha256=$(sha256sum "$MANIFEST" | awk '{print $1}')"
  exit 0
fi
render >"$MANIFEST"
echo "BILLING_CUTOVER_BOOTSTRAP_MANIFEST=WRITTEN sha256=$(sha256sum "$MANIFEST" | awk '{print $1}')"
