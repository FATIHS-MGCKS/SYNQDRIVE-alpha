#!/usr/bin/env bash
# Verify external CUTOVER-503 barrier returns 503 PRICEBOOK_MUTATIONS_DRAINING on a mutation probe.
set -euo pipefail

BASE_URL="${SYNQDRIVE_EXTERNAL_HEALTH_URL:-https://app.synqdrive.eu/api/v1/health}"
BASE_URL="${BASE_URL%/api/v1/health}"
PROBE_URL="${BILLING_CUTOVER_BARRIER_PROBE_URL:-${BASE_URL}/api/v1/admin/billing/pricebooks}"

code="$(curl -sS -o /tmp/billing-cutover-probe.json -w '%{http_code}' -X PUT \
  -H 'Content-Type: application/json' \
  -d '{}' \
  "${PROBE_URL}/00000000-0000-0000-0000-000000000099/versions" 2>/dev/null || echo 000)"

if [[ "$code" != "503" ]]; then
  echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL http=${code}" >&2
  cat /tmp/billing-cutover-probe.json 2>/dev/null || true
  exit 1
fi

if ! grep -q 'PRICEBOOK_MUTATIONS_DRAINING' /tmp/billing-cutover-probe.json 2>/dev/null; then
  echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL body_missing_code" >&2
  exit 1
fi

ra="$(curl -sSI -X PUT "${PROBE_URL}" 2>/dev/null | awk -F': ' 'tolower($1)=="retry-after" {print $2; exit}' | tr -d '\r')"
echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=PASS http=503 retry_after=${ra:-unknown}"