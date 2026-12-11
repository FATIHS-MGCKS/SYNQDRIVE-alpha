#!/usr/bin/env bash
# Deterministic PLAN_BUNDLE_SHA256 per PDI_NORMATIVE_PLAN_MANIFEST.md §2
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$ROOT"

FILES=(
  architecture/physical-device-inventory/plans/PDI_ACCEPTANCE_CERTIFICATION_MATRIX.md
  architecture/physical-device-inventory/plans/PDI_AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md
  architecture/physical-device-inventory/plans/PDI_CERTIFICATION_LIFECYCLE_DEFINITIONS.md
  architecture/physical-device-inventory/plans/PDI_CROSS_WORKSTREAM_COORDINATION_PROTOCOL.md
  architecture/physical-device-inventory/plans/PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md
  architecture/physical-device-inventory/plans/PDI_IMPLEMENTATION_TASK_INVENTORY.md
  architecture/physical-device-inventory/plans/PDI_MASTER_IMPLEMENTATION_PLAN.md
  architecture/physical-device-inventory/plans/PDI_OWNER_DECISION_IMPLEMENTATION_MATRIX.md
  architecture/physical-device-inventory/plans/PDI_PHASE_DEPENDENCY_GRAPH.md
  architecture/physical-device-inventory/plans/PDI_PRODUCTION_RELEASE_BOUNDARY_CONTRACT.md
  architecture/physical-device-inventory/plans/PDI_PROPOSED_AUTONOMOUS_MERGE_MATRIX.md
  architecture/physical-device-inventory/plans/PDI_PR_WRITE_OWNERSHIP_MATRIX.md
  architecture/physical-device-inventory/plans/PDI_RESUMABLE_EXECUTION_STATE_SPEC.md
  architecture/physical-device-inventory/plans/PDI_TECHNICAL_DEPENDENCY_RESOLUTION_PLAN.md
)

S=""
for f in "${FILES[@]}"; do
  if [[ ! -f "$f" ]]; then
    echo "missing: $f" >&2
    exit 1
  fi
  h=$(sha256sum "$f" | awk '{print $1}')
  S+="${f}"$'\t'"${h}"$'\n'
  echo "FILE_SHA256 ${f} ${h}"
done

BUNDLE=$(printf '%s' "$S" | sha256sum | awk '{print $1}')
MASTER=$(sha256sum architecture/physical-device-inventory/plans/PDI_MASTER_IMPLEMENTATION_PLAN.md | awk '{print $1}')
COMMIT=$(git rev-parse HEAD 2>/dev/null || echo "unknown")

echo "---"
echo "CANDIDATE_PLAN_COMMIT_SHA=${COMMIT}"
echo "MASTER_PLAN_FILE_SHA256=${MASTER}"
echo "PLAN_BUNDLE_SHA256=${BUNDLE}"
echo "IMMUTABLE_BUNDLE_ARTIFACT_COUNT=${#FILES[@]}"