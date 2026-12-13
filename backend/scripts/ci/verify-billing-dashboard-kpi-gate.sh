#!/usr/bin/env bash
# P5-GATE-01 — BillingDashboardKpiPort consumer dependency gate (P5-PR1).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REPO_ROOT="$(cd "${ROOT}/.." && pwd)"

CONTRACT_REL="architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md"
CONTRACT_PATH="${REPO_ROOT}/${CONTRACT_REL}"
BILATERAL_REL="architecture/platform-admin/contracts/master-dashboard-v2/BILLING_DASHBOARD_KPI_BILATERAL_AMENDMENT_PROPOSAL.md"
BILATERAL_PATH="${REPO_ROOT}/${BILATERAL_REL}"

DEFAULT_PIN="e838769350f4fcdd30f91e4e236448ec7b29d15646345192a75df5c2b465df81"
PINNED_SHA="${BILLING_KPI_CONTRACT_SHA256:-${DEFAULT_PIN}}"
GATE_MODE="${BILLING_DASHBOARD_KPI_GATE_MODE:-consumer_prep}"

if [[ ! -f "${CONTRACT_PATH}" ]]; then
  echo "verify-billing-dashboard-kpi-gate: missing contract ${CONTRACT_REL}" >&2
  exit 1
fi

ACTUAL_SHA="$(sha256sum "${CONTRACT_PATH}" | awk '{print $1}')"
if [[ "${ACTUAL_SHA}" != "${PINNED_SHA}" ]]; then
  echo "verify-billing-dashboard-kpi-gate: contract SHA mismatch (expected ${PINNED_SHA}, got ${ACTUAL_SHA})" >&2
  exit 1
fi

if [[ ! -f "${BILATERAL_PATH}" ]]; then
  echo "verify-billing-dashboard-kpi-gate: missing bilateral amendment doc" >&2
  exit 1
fi

if ! grep -q 'OD-MD-BILLING-BILATERAL' "${BILATERAL_PATH}" || ! grep -q 'OWNER_APPROVED' "${BILATERAL_PATH}"; then
  echo "verify-billing-dashboard-kpi-gate: bilateral amendment not owner-authorized" >&2
  exit 1
fi

if [[ "${GATE_MODE}" == "producer_required" ]]; then
  if [[ "${BILLING_KPI_PRODUCER_ADMITTED:-0}" != "1" ]]; then
    echo "verify-billing-dashboard-kpi-gate: BLOCKED_EXTERNAL — producer not admitted" >&2
    exit 1
  fi
fi

echo "verify-billing-dashboard-kpi-gate: PASS mode=${GATE_MODE} contract=${ACTUAL_SHA}"