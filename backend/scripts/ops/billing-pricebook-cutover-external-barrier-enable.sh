#!/usr/bin/env bash
# Enable nginx external CUTOVER-503 barrier (effective against OLD binaries before new code is deployed).
# Operator-only: run as root via the bootstrap entry (sudo -n -H). Does not restart API replicas.
# Install model: conf.d map (http) + server include inside the live proxy server{} block — see lib header.
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export BILLING_CUTOVER_OPS_DIR="${SCRIPT_DIR}"
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover.lib.sh"
# shellcheck source=lib/billing-pricebook-cutover-nginx-barrier.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover-nginx-barrier.lib.sh"
billing_pricebook_cutover_barrier_enable
if [[ "${DRY_RUN:-0}" != "1" && "${BILLING_CUTOVER_BARRIER_SKIP_VERIFY:-0}" != "1" ]]; then
  if ! billing_pricebook_cutover_barrier_verify on; then
    echo "!! barrier verify failed — removing barrier" >&2
    billing_pricebook_cutover_barrier_disable || true
    exit 1
  fi
fi
