#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
HASH="$ROOT/architecture/platform-admin/scripts/hash-master-dashboard-plan-bundle.sh"
chmod +x "$HASH"
SHA="$(git -C "$ROOT" rev-parse HEAD)"
# Positive: current HEAD bundle (plan branch)
out=$("$HASH" "$SHA")
echo "$out" | python3 -c "import json,sys; d=json.load(sys.stdin); assert d['commit']=='$SHA'; assert len(d['files'])>=14"
# Negative: bad SHA format
if "$HASH" "notasha" 2>/dev/null; then
  echo "expected fail on bad sha" >&2
  exit 1
fi
# Negative: missing commit
if "$HASH" "0000000000000000000000000000000000000001" 2>/dev/null; then
  echo "expected fail on missing commit" >&2
  exit 1
fi
echo "hash-master-dashboard-plan-bundle tests PASS"