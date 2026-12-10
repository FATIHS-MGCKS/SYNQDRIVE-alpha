#!/usr/bin/env bash
# Bounded fail-closed tests for plan bundle hashing (no recursive self-invoke).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
HASH="$ROOT/architecture/platform-admin/scripts/hash-master-dashboard-plan-bundle.sh"
chmod +x "$HASH"
TIMEOUT="${MASTER_DASHBOARD_TEST_TIMEOUT_SEC:-30}"

run_hash() {
  timeout "$TIMEOUT" env \
    HOME="${HOME:-/root}" \
    PATH="$PATH" \
    MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON="${MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON:-}" \
    "$HASH" "$@"
}

SHA="$(git -C "$ROOT" rev-parse HEAD)"

# Positive: bundle shape at HEAD
out="$(run_hash "$SHA")"
echo "$out" | python3 -c "
import json,sys
d=json.load(sys.stdin)
assert d['commit']=='$SHA'
assert len(d['files'])==14
"

# Positive: expected match (write temp expected from computed bundle)
tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT
echo "$out" >"$tmpdir/expected.json"
MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON="$tmpdir/expected.json" \
  run_hash "$SHA" >/dev/null

# Negative: bad SHA format
if run_hash "notasha" 2>/dev/null; then
  echo "expected fail on bad sha" >&2
  exit 1
fi

# Negative: missing commit
if run_hash "0000000000000000000000000000000000000001" 2>/dev/null; then
  echo "expected fail on missing commit" >&2
  exit 1
fi

# Negative: missing expected file
if MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON="$tmpdir/missing.json" \
  run_hash "$SHA" 2>/dev/null; then
  echo "expected fail on missing expected file" >&2
  exit 1
fi

# Negative: modified content hash
python3 -c "
import json
p='$tmpdir/expected.json'
with open(p) as f: d=json.load(f)
k=list(d['files'].keys())[0]
d['files'][k]='0'*64
json.dump(d, open(p,'w'))
"
if MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON="$tmpdir/expected.json" \
  run_hash "$SHA" 2>/dev/null; then
  echo "expected fail on tampered hash" >&2
  exit 1
fi

# Negative: incorrect commit SHA in expected
echo "$out" >"$tmpdir/expected.json"
python3 -c "
import json
p='$tmpdir/expected.json'
with open(p) as f: d=json.load(f)
d['commit']='0000000000000000000000000000000000000002'
json.dump(d, open(p,'w'))
"
if MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON="$tmpdir/expected.json" \
  run_hash "$SHA" 2>/dev/null; then
  echo "expected fail on wrong commit in expected" >&2
  exit 1
fi

# Negative: missing hash entry in expected
echo "$out" >"$tmpdir/expected.json"
python3 -c "
import json
p='$tmpdir/expected.json'
with open(p) as f: d=json.load(f)
k=list(d['files'].keys())[0]
del d['files'][k]
json.dump(d, open(p,'w'))
"
if MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON="$tmpdir/expected.json" \
  run_hash "$SHA" 2>/dev/null; then
  echo "expected fail on missing expected entry" >&2
  exit 1
fi

# Negative: extra hash entry in expected
echo "$out" >"$tmpdir/expected.json"
python3 -c "
import json
p='$tmpdir/expected.json'
with open(p) as f: d=json.load(f)
d['files']['extra/path.md']='f'*64
json.dump(d, open(p,'w'))
"
if MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON="$tmpdir/expected.json" \
  run_hash "$SHA" 2>/dev/null; then
  echo "expected fail on extra expected entry" >&2
  exit 1
fi

# Negative: malformed expected JSON
echo "{not json" >"$tmpdir/bad.json"
if MASTER_DASHBOARD_EXPECTED_BUNDLE_SHA256_JSON="$tmpdir/bad.json" \
  run_hash "$SHA" 2>/dev/null; then
  echo "expected fail on malformed json" >&2
  exit 1
fi

# Negative: missing normative document at commit (ancient commit unlikely to have bundle)
OLD="$(git -C "$ROOT" rev-list --max-parents=0 HEAD | head -1)"
if run_hash "$OLD" 2>/dev/null; then
  echo "expected fail when normative docs missing at root commit" >&2
  exit 1
fi

echo "hash-master-dashboard-plan-bundle tests PASS"