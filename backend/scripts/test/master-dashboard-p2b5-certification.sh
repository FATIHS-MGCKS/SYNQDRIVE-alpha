#!/usr/bin/env bash
# Master Dashboard V2 P2B.5 — integrated certification entrypoint (PAD-DEC-024 / OD-P2B-09).
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
EVIDENCE_DIR="${MASTER_DASHBOARD_P2B5_EVIDENCE_DIR:-/opt/cursor/artifacts/master-dashboard-p2b5-cert-evidence}"
bash "${REPO_ROOT}/backend/scripts/test/master-dashboard-p2b5-disposable-infra-guard.sh"
CERT_MODE="${MASTER_DASHBOARD_P2B5_CERT_MODE:-full}"
export MASTER_DASHBOARD_P2B5_EVIDENCE_DIR="${EVIDENCE_DIR}"
export MASTER_DASHBOARD_P2A_EVIDENCE_DIR="${EVIDENCE_DIR}/p2a-r3"
if [[ "${CERT_MODE}" == "partial" ]]; then
  node "${REPO_ROOT}/backend/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs" --run-local
  node "${REPO_ROOT}/backend/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs" --write-evidence "${EVIDENCE_DIR}"
else
  node "${REPO_ROOT}/backend/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs" --run-full-local
fi
printf '[master-dashboard-p2b5-certification] ALL_MANDATORY_GATES_PASS evidence=%s\n' "${EVIDENCE_DIR}"