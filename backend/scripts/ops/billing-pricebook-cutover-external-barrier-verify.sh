#!/usr/bin/env bash
# Verify external CUTOVER-503 barrier: mutations 503 + JSON code + Retry-After while GET stays 200.
# Usage: billing-pricebook-cutover-external-barrier-verify.sh [on|off]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export BILLING_CUTOVER_OPS_DIR="${SCRIPT_DIR}"
# shellcheck source=lib/billing-pricebook-cutover-nginx-barrier.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover-nginx-barrier.lib.sh"
billing_pricebook_cutover_barrier_verify "${1:-on}"
