#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
INV="$ROOT/architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json"
python3 - "$INV" <<'PY'
import json, sys
from collections import defaultdict

path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    inv = json.load(f)

prs = inv["implementationPrs"]
acc_list = inv["acceptanceIds"]
acc_set = set(acc_list)
if len(acc_list) != len(acc_set):
    raise SystemExit("duplicate acceptanceIds in master list")

derived = inv["derivedCounts"]
if derived["implementationPrs"] != len(prs):
    raise SystemExit("derivedCounts.implementationPrs mismatch")
if derived["acceptanceIds"] != len(acc_list):
    raise SystemExit("derivedCounts.acceptanceIds mismatch")

ids = {p["id"] for p in prs}
if len(ids) != len(prs):
    raise SystemExit("duplicate PR ids")

for p in prs:
    if p["id"] in p.get("predecessors", []):
        raise SystemExit(f"self-dependency {p['id']}")

# DAG + cycles
pred = {p["id"]: list(p.get("predecessors", [])) for p in prs}
visiting, visited = set(), set()

def dfs(n):
    if n in visiting:
        raise SystemExit(f"cycle detected at {n}")
    if n in visited:
        return
    visiting.add(n)
    for m in pred.get(n, []):
        dfs(m)
    visiting.remove(n)
    visited.add(n)

for n in pred:
    dfs(n)

for p in prs:
    for pred_id in p.get("predecessors", []):
        if pred_id not in ids:
            raise SystemExit(f"{p['id']} unknown predecessor {pred_id}")

# Primary acceptance ownership (exactly one primary per ID)
primary = {}
regression_map = defaultdict(list)
for p in prs:
    for aid in p.get("primaryAcceptanceIds", []):
        if aid not in acc_set:
            raise SystemExit(f"{p['id']} unknown primary {aid}")
        if aid in primary:
            raise SystemExit(f"duplicate primary owner for {aid}: {primary[aid]} and {p['id']}")
        primary[aid] = p["id"]
    for aid in p.get("regressionAcceptanceIds", []):
        if aid not in acc_set:
            raise SystemExit(f"{p['id']} unknown regression {aid}")
        regression_map[aid].append(p["id"])

ownership = inv.get("acceptanceOwnership", {})
for aid, own in ownership.items():
    if aid not in acc_set:
        raise SystemExit(f"ownership for unknown id {aid}")
    if own.get("primaryPr") != primary.get(aid):
        raise SystemExit(f"ownership.primaryPr mismatch for {aid}")
    exp_reg = set(own.get("regressionPrs", []))
    if exp_reg != set(regression_map.get(aid, [])):
        raise SystemExit(f"ownership.regressionPrs mismatch for {aid}")

if set(primary) != acc_set:
    missing = sorted(acc_set - set(primary))
    extra = sorted(set(primary) - acc_set)
    raise SystemExit(f"primary coverage mismatch missing={missing} extra={extra}")

# Phase exit: exactly one PR per gate
phase_gates = {}
for p in prs:
    g = p.get("phaseExitGate")
    if not g:
        continue
    if g in phase_gates:
        raise SystemExit(f"duplicate phaseExitGate {g} on {phase_gates[g]} and {p['id']}")
    phase_gates[g] = p["id"]

expected_gates = {
    "GATE_PHASE_P3_EXIT": "P3-PR7",
    "GATE_PHASE_P4_EXIT": "P4-PR4",
    "GATE_PHASE_P5_EXIT": "P5-PR5",
    "GATE_PHASE_P6_EXIT": "P6-PR6",
    "GATE_PHASE_P7_EXIT": "P7-PR6",
    "GATE_PHASE_P8_EXIT": "P8-PR7",
    "GATE_PHASE_P9_EXIT": "P9-PR2",
}
for g, pid in expected_gates.items():
    if phase_gates.get(g) != pid:
        raise SystemExit(f"phase exit {g} must be on {pid} got {phase_gates.get(g)}")

# Phase-exit predecessor completeness (selected)
prec = pred
if "P3-PR5" not in prec.get("P3-PR7", []):
    raise SystemExit("P3-PR7 must depend on P3-PR5")
if "P7-PR3" not in prec.get("P7-PR6", []):
    raise SystemExit("P7-PR6 must depend on P7-PR3")

p6_6 = prec.get("P6-PR6", [])
if "P6-PR4" not in p6_6:
    raise SystemExit("P6-PR6 must list P6-PR4 predecessor (HM track; optional BLOCKED_EXTERNAL)")

p9 = next(p for p in prs if p["id"] == "P9-PR2")
mand = set(p9.get("mandatoryExternalCapabilities", []))
need = {"BILLING_KPI_PRODUCER", "HM_CONNECTIVITY_OPTIONAL", "PRODUCT_CATALOG_ATTRIBUTION"}
if not need.issubset(mand):
    raise SystemExit(f"P9-PR2 mandatoryExternalCapabilities missing {need - mand}")

print(f"Canonical inventory OK: {len(prs)} PRs, {len(acc_list)} acceptance IDs, {len(phase_gates)} phase exits")
PY