#!/usr/bin/env bash
# P6-GATE-HM — MasterDashboardIntegrationSignalPort HM ingestion gate (P6-PR4).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REPO_ROOT="$(cd "${ROOT}/.." && pwd)"

CONTRACT_REL="architecture/platform-admin/contracts/master-dashboard-v2/integration-signal-port.v1.md"
CONTRACT_PATH="${REPO_ROOT}/${CONTRACT_REL}"
HM_OWNER_ADMISSION_REL="architecture/high-mobility/evidence/HM_OWNER_ADMISSION_HM_OD_PLAN_ADMIT_2026-12-10.md"
HM_OWNER_ADMISSION_PATH="${REPO_ROOT}/${HM_OWNER_ADMISSION_REL}"

PINNED_SHA="${HM_INTEGRATION_SIGNAL_CONTRACT_SHA256:-}"
GATE_MODE="${HM_MASTER_DASHBOARD_SIGNAL_GATE_MODE:-consumer_prep}"

if [[ ! -f "${CONTRACT_PATH}" ]]; then
  echo "verify-master-dashboard-hm-signal-gate: missing contract ${CONTRACT_REL}" >&2
  exit 1
fi

ACTUAL_SHA="$(sha256sum "${CONTRACT_PATH}" | awk '{print $1}')"
if [[ -n "${PINNED_SHA}" ]] && [[ "${ACTUAL_SHA}" != "${PINNED_SHA}" ]]; then
  echo "verify-master-dashboard-hm-signal-gate: contract SHA mismatch (expected ${PINNED_SHA}, got ${ACTUAL_SHA})" >&2
  exit 1
fi

if [[ ! -f "${HM_OWNER_ADMISSION_PATH}" ]]; then
  echo "verify-master-dashboard-hm-signal-gate: missing HM owner admission evidence" >&2
  exit 1
fi

if ! grep -q 'HM-OD-PLAN-ADMIT' "${HM_OWNER_ADMISSION_PATH}"; then
  echo "verify-master-dashboard-hm-signal-gate: HM plan admission evidence incomplete" >&2
  exit 1
fi

if [[ "${GATE_MODE}" == "producer_required" ]]; then
  if [[ "${HM_MASTER_DASHBOARD_SIGNAL_PRODUCER_ADMITTED:-0}" != "1" ]]; then
    echo "verify-master-dashboard-hm-signal-gate: BLOCKED_EXTERNAL — HM producer not admitted" >&2
    exit 1
  fi
fi

echo "verify-master-dashboard-hm-signal-gate: PASS mode=${GATE_MODE} contract=${ACTUAL_SHA}"