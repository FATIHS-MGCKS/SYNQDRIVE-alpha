#!/usr/bin/env bash
# Compute VAI P2 PLAN_CONTENT_SHA256 per PLAN_NORMATIVE_DIGEST_MANIFEST.md
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FILES=(
  API_EVENT_AND_TOOL_CONTRACTS.md
  AUTHORITY_COLLISION_RESOLUTION_PLAN.md
  AUTONOMOUS_EXECUTION_CONTRACT.md
  COMMERCIAL_AND_FINANCIAL_INTEGRATION_PLAN.md
  COMPONENT_IMPLEMENTATION_COVERAGE.md
  CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md
  EVIDENCE_GATE_AND_AUTHORIZATION_MATRIX.md
  FINDINGS_REMEDIATION_PLAN.md
  MASTER_IMPLEMENTATION_PLAN.md
  MCP_AND_TOOL_GATEWAY_PLAN.md
  MIGRATION_AND_ROLLBACK_PLAN.md
  OWNER_DECISION_IMPLEMENTATION_COVERAGE.md
  PHASE_DEPENDENCY_GRAPH.md
  PHASE_EXECUTION_MATRIX.md
  PLAN_NORMATIVE_DIGEST_MANIFEST.md
  PROVIDER_INTEGRATION_PLAN.md
  SECURITY_AND_PRIVACY_IMPLEMENTATION_PLAN.md
  TEST_AND_CERTIFICATION_MATRIX.md
  UX_IMPLEMENTATION_PLAN.md
)
TMP="$(mktemp)"
for f in "${FILES[@]}"; do
  path="$ROOT/$f"
  [[ -f "$path" ]] || { echo "missing: $path" >&2; exit 1; }
  python3 - "$f" "$path" <<'PY' >>"$TMP"
import sys, pathlib
rel, path = sys.argv[1], pathlib.Path(sys.argv[2])
data = path.read_bytes().replace(b"\r\n", b"\n").replace(b"\r", b"\n")
sys.stdout.buffer.write(rel.encode("utf-8") + b"\0" + data)
PY
done
sha256sum "$TMP" | awk '{print $1}'
rm -f "$TMP"