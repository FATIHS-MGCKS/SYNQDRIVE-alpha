#!/usr/bin/env bash
# Enable nginx external CUTOVER-503 barrier (works before new application code is deployed).
# Operator-only — requires sudo. Does not restart API replicas.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover.lib.sh"

NGINX_SITE="${SYNQDRIVE_NGINX_SITE:-/etc/nginx/sites-enabled/synqdrive}"
DROP_IN_NAME="99-billing-pricebook-cutover-503.conf"
DROP_IN_DIR="$(dirname "$NGINX_SITE")"
DROP_IN_PATH="${DROP_IN_DIR}/${DROP_IN_NAME}"
SNIPPET_SRC="${SCRIPT_DIR}/billing-pricebook-cutover-external-barrier.conf.snippet"
STATE_DIR="$(billing_pricebook_cutover_external_barrier_state_dir)"
MARKER="$(billing_pricebook_cutover_external_barrier_enabled_marker)"
RETRY_AFTER="${BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS:-300}"

if [[ "${DRY_RUN:-0}" == "1" ]]; then
  echo "DRY_RUN=1 would install ${DROP_IN_PATH} from snippet and reload nginx"
  exit 0
fi

if [[ ! -f "$SNIPPET_SRC" ]]; then
  echo "!! ABORT: missing snippet ${SNIPPET_SRC}" >&2
  exit 1
fi

sudo mkdir -p "$STATE_DIR"
sudo install -m 644 "$SNIPPET_SRC" "$DROP_IN_PATH"
# Substitute Retry-After default in generated drop-in (map is static 300 in snippet; record live value)
sudo sed -i "s/Retry-After 300/Retry-After ${RETRY_AFTER}/g" "$DROP_IN_PATH" || true

if ! sudo nginx -t; then
  echo "!! ABORT: nginx -t failed after installing barrier — remove ${DROP_IN_PATH}" >&2
  sudo rm -f "$DROP_IN_PATH"
  exit 1
fi
sudo systemctl reload nginx
date -u +%Y-%m-%dT%H:%M:%SZ | sudo tee "$MARKER" >/dev/null
echo "BILLING_CUTOVER_EXTERNAL_BARRIER=ENABLED drop_in=${DROP_IN_PATH} retry_after=${RETRY_AFTER}"