#!/usr/bin/env bash
# SHA-256 normative plan bundle at an immutable git commit (fail-closed).
set -euo pipefail
if [[ $# -ne 1 ]]; then
  echo "Usage: $0 <40-char-git-sha>" >&2
  exit 2
fi
SHA="$1"
if [[ ! "$SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Invalid SHA: $SHA" >&2
  exit 2
fi
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$ROOT"
if ! git cat-file -e "${SHA}^{commit}" 2>/dev/null; then
  echo "Commit not found: $SHA" >&2
  exit 3
fi
rel_paths=(
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_EXECUTION_PLAN.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_FINDINGS_DISPOSITION.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_OPERATIONAL_SIGNAL_CONTRACT.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_MIGRATION_SAFETY.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_PR_DAG_AND_COLLISIONS.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_ACCEPTANCE_MATRIX.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_OWNER_DECISIONS.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_DEPENDENCY_MATRIX.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_PHASE_CERTIFICATION.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_CI_GATE_CONTRACT.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_CACHE_SECURITY_CONTRACT.md
  architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json
  architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md
)
seen=()
for rel in "${rel_paths[@]}"; do
  for s in "${seen[@]:-}"; do
    [[ "$s" == "$rel" ]] && { echo "Duplicate bundle path: $rel" >&2; exit 4; }
  done
  seen+=("$rel")
  if ! git cat-file -e "${SHA}:${rel}" 2>/dev/null; then
    echo "Missing at ${SHA}: ${rel}" >&2
    exit 3
  fi
done

bundle_json() {
  echo "{"
  echo "  \"commit\": \"${SHA}\","
  echo "  \"files\": {"
  local first=1 rel hash
  for rel in "${rel_paths[@]}"; do
    hash=$(git show "${SHA}:${rel}" | sha256sum | awk '{print $1}')
    [[ $first -eq 1 ]] || echo ","
    first=0
    printf '    \"%s\": \"%s\"' "$rel" "$hash"
  done
  echo ""
  echo "  }"
  echo "}"
}

BUNDLE_OUT=$(bundle_json)
echo "$BUNDLE_OUT"

if [[ -n "${MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON:-}" ]]; then
  if [[ ! -f "$MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON" ]]; then
    echo "Expected hash file not found: $MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON" >&2
    exit 5
  fi
  export MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON
  export MASTER_DASHBOARD_GOT_BUNDLE_JSON="$BUNDLE_OUT"
  if ! python3 <<'PY'
import json, os, sys
got = json.loads(os.environ["MASTER_DASHBOARD_GOT_BUNDLE_JSON"])
exp_path = os.environ["MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON"]
try:
    with open(exp_path, encoding="utf-8") as f:
        exp = json.load(f)
except json.JSONDecodeError:
    sys.exit(7)
if got.get("commit") != exp.get("commit"):
    sys.exit(6)
gf, ef = got.get("files") or {}, exp.get("files") or {}
if set(gf) != set(ef):
    sys.exit(6)
for k in gf:
    if gf[k] != ef.get(k):
        sys.exit(6)
PY
  then
    echo "Bundle hash mismatch vs expected file" >&2
    exit 6
  fi
fi