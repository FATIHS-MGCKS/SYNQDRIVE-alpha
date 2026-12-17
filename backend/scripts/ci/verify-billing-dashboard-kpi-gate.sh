#!/usr/bin/env bash
# P5-GATE-01 — BillingDashboardKpiPort consumer dependency gate (P5-PR1).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REPO_ROOT="$(cd "${ROOT}/.." && pwd)"

CONTRACT_REL="architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md"
CONTRACT_PATH="${REPO_ROOT}/${CONTRACT_REL}"
BILATERAL_REL="architecture/platform-admin/contracts/master-dashboard-v2/BILLING_DASHBOARD_KPI_BILATERAL_AMENDMENT_PROPOSAL.md"
BILATERAL_PATH="${REPO_ROOT}/${BILATERAL_REL}"

DEFAULT_PIN="74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7"
PINNED_SHA="${BILLING_KPI_CONTRACT_SHA256:-${DEFAULT_PIN}}"
GATE_MODE="${BILLING_DASHBOARD_KPI_GATE_MODE:-consumer_prep}"
ADMISSION_RECORD_REL="architecture/billing-saas/plans/BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md"
ADMISSION_RECORD_PATH="${REPO_ROOT}/${ADMISSION_RECORD_REL}"
BILLING_MODULE_REL="backend/src/modules/billing/billing.module.ts"
BILLING_MODULE_PATH="${REPO_ROOT}/${BILLING_MODULE_REL}"
PRODUCER_SERVICE_MARKER="BillingDashboardKpiProducerService"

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

if ! grep -Fq 'OD-MD-BILLING-BILATERAL' "${BILATERAL_PATH}" || ! grep -Fq 'OWNER_APPROVED' "${BILATERAL_PATH}"; then
  echo "verify-billing-dashboard-kpi-gate: bilateral amendment not owner-authorized" >&2
  exit 1
fi

# producer_required: CI env BILLING_KPI_PRODUCER_ADMITTED=1 is a guarded knob only.
# Governance requires admission record ADMITTED + merged producer PR1..PR6 + tests + PR6 cert evidence
# (architecture/billing-saas/plans/evidence/BILLING_DASHBOARD_KPI_AMENDMENT_SCOPE_INTEGRITY_DISPOSITION_2026-12-14.md §E).
if [[ "${BILLING_KPI_PRODUCER_BINDING_REQUIRED:-0}" == "1" ]]; then
  if [[ ! -f "${BILLING_MODULE_PATH}" ]] || ! grep -q "${PRODUCER_SERVICE_MARKER}" "${BILLING_MODULE_PATH}"; then
    echo "verify-billing-dashboard-kpi-gate: billing module missing ${PRODUCER_SERVICE_MARKER} registration" >&2
    exit 1
  fi
fi

if [[ "${GATE_MODE}" == "producer_required" ]]; then
  if [[ ! -f "${ADMISSION_RECORD_PATH}" ]] || ! grep -Fq '| **ADMISSION_RECORD_STATUS** | **`ADMITTED`** |' "${ADMISSION_RECORD_PATH}"; then
    echo "verify-billing-dashboard-kpi-gate: admission record not ADMITTED" >&2
    exit 1
  fi
  if [[ "${BILLING_KPI_PRODUCER_ADMITTED:-0}" != "1" ]]; then
    echo "verify-billing-dashboard-kpi-gate: BLOCKED_EXTERNAL — producer not admitted" >&2
    exit 1
  fi
fi

echo "verify-billing-dashboard-kpi-gate: PASS mode=${GATE_MODE} contract=${ACTUAL_SHA}"