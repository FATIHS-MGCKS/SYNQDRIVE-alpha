#!/usr/bin/env bash
# Disable nginx external CUTOVER-503 barrier after cutover Phase 7+.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover.lib.sh"

NGINX_SITE="${SYNQDRIVE_NGINX_SITE:-/etc/nginx/sites-enabled/synqdrive}"
DROP_IN_PATH="$(dirname "$NGINX_SITE")/99-billing-pricebook-cutover-503.conf"
MARKER="$(billing_pricebook_cutover_external_barrier_enabled_marker)"

if [[ "${DRY_RUN:-0}" == "1" ]]; then
  echo "DRY_RUN=1 would remove ${DROP_IN_PATH} and reload nginx"
  exit 0
fi

sudo rm -f "$DROP_IN_PATH" "$MARKER"
if ! sudo nginx -t; then
  echo "!! ABORT: nginx -t failed after barrier removal" >&2
  exit 1
fi
sudo systemctl reload nginx
echo "BILLING_CUTOVER_EXTERNAL_BARRIER=DISABLED"