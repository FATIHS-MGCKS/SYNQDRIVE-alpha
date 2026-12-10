#!/usr/bin/env bash
# Validates MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json internal consistency.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
INV="$ROOT/architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json"
python3 - "$INV" <<'PY'
import json, sys
path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    inv = json.load(f)
prs = inv["implementationPrs"]
acc_list = inv["acceptanceIds"]
acc_set = set(acc_list)
if len(acc_list) != len(acc_set):
    dup = [x for x in acc_list if acc_list.count(x) > 1]
    raise SystemExit(f"duplicate acceptance IDs: {sorted(set(dup))}")
derived = inv["derivedCounts"]
if derived["implementationPrs"] != len(prs):
    raise SystemExit(f"derivedCounts.implementationPrs {derived['implementationPrs']} != {len(prs)}")
if derived["acceptanceIds"] != len(acc_list):
    raise SystemExit(f"derivedCounts.acceptanceIds {derived['acceptanceIds']} != {len(acc_list)}")
ids = {p["id"] for p in prs}
if len(ids) != len(prs):
    raise SystemExit("duplicate PR ids")
for p in prs:
    for pred in p["predecessors"]:
        if pred not in ids:
            raise SystemExit(f"{p['id']} unknown predecessor {pred}")
    for aid in p["acceptanceIds"]:
        if aid.startswith("GATE_"):
            raise SystemExit(f"{p['id']} lists gate {aid} as acceptance id")
        if aid not in acc_set:
            raise SystemExit(f"{p['id']} references unknown acceptance {aid}")
mapped = set()
for p in prs:
    mapped.update(p["acceptanceIds"])
orphan = acc_set - mapped
if orphan:
    raise SystemExit(f"acceptance IDs not mapped to any PR: {sorted(orphan)}")
print(f"Canonical inventory OK: {len(prs)} PRs, {len(acc_list)} acceptance IDs")
PY