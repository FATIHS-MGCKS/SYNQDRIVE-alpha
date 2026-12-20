#!/usr/bin/env bash
# Disable nginx external CUTOVER-503 barrier (restores the site file byte-for-byte; exit 5 on drift).
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export BILLING_CUTOVER_OPS_DIR="${SCRIPT_DIR}"
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover.lib.sh"
# shellcheck source=lib/billing-pricebook-cutover-nginx-barrier.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover-nginx-barrier.lib.sh"
billing_pricebook_cutover_barrier_disable
