#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
INV="$ROOT/architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json"
VAL="$ROOT/architecture/platform-admin/scripts/validate-master-dashboard-canonical-inventory.sh"
chmod +x "$VAL"
TIMEOUT="${MASTER_DASHBOARD_TEST_TIMEOUT_SEC:-30}"

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

positive() {
  timeout "$TIMEOUT" "$VAL"
}

mutate() {
  python3 - "$@" <<'PY'
import copy, json, sys
src, out = sys.argv[1], sys.argv[2]
patch = sys.argv[3]
with open(src) as f:
    inv = json.load(f)
exec(patch, {"inv": inv, "copy": copy})
with open(out, "w") as f:
    json.dump(inv, f, indent=2)
PY
}

run_negative() {
  local patch="$1"
  local bad="$tmpdir/bad.json"
  mutate "$INV" "$bad" "$patch"
  cp "$INV" "$tmpdir/good.json.bak"
  cp "$bad" "$INV"
  if timeout "$TIMEOUT" "$VAL" 2>/dev/null; then
    cp "$tmpdir/good.json.bak" "$INV"
    echo "expected validator failure for: $patch" >&2
    exit 1
  fi
  cp "$tmpdir/good.json.bak" "$INV"
}

positive

run_negative 'inv["implementationPrs"][0]["predecessors"]=["P3-PR1"]'
run_negative 'inv["implementationPrs"].append({"id":"P3-PRX","phase":"P3","title":"x","predecessors":[],"primaryAcceptanceIds":[],"regressionAcceptanceIds":[],"gates":[],"phaseExitGate":None,"externalDeps":[],"independentReview":False})'
run_negative 'dup=copy.deepcopy(inv["implementationPrs"][0]); dup["id"]="P3-PR1-CYCLE"; inv["implementationPrs"].append(dup); inv["implementationPrs"][0]["predecessors"]=["P3-PR1-CYCLE"]'
run_negative 'inv["implementationPrs"][2]["predecessors"].append("P3-PR5-missing")'
run_negative 'p=inv["implementationPrs"][7]; p["phaseExitGate"]="GATE_PHASE_P3_EXIT"'
run_negative 'p=next(x for x in inv["implementationPrs"] if x["id"]=="P5-PR5"); p["primaryAcceptanceIds"].append("P5-PRD-01")'
run_negative 'inv["acceptanceOwnership"]["P8-UX-01"]["primaryPr"]="P8-PR3"'
run_negative 'p=next(x for x in inv["implementationPrs"] if x["id"]=="P3-PR7"); p["predecessors"]=["P3-PR3","P3-PR6"]'
run_negative 'p=next(x for x in inv["implementationPrs"] if x["id"]=="P7-PR6"); p["predecessors"]=["P7-PR4","P7-PR5"]'
run_negative 'p=next(x for x in inv["implementationPrs"] if x["id"]=="P6-PR6"); p["predecessors"]=["P6-PR1","P6-PR5"]'
run_negative 'p=next(x for x in inv["implementationPrs"] if x["id"]=="P9-PR2"); p["mandatoryExternalCapabilities"]=[]'

echo "validate-master-dashboard-canonical-inventory negative tests PASS"