#!/usr/bin/env bash
# Execute one mandatory gate by id (single execution authority).
set -euo pipefail
GATE_ID="${1:-}"
if [[ -z "$GATE_ID" ]]; then
  echo 'usage: master-dashboard-p2b5-exec-gate.sh <GATE_ID>' >&2
  exit 1
fi
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
exec node "${ROOT}/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs" --gate "$GATE_ID"