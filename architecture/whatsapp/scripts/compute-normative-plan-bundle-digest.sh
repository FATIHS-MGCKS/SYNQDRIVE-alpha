#!/usr/bin/env bash
# WBI normative plan bundle digest — reproducible per evidence/NORMATIVE_PLAN_INTEGRITY_MANIFEST.sha256 procedure
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$REPO_ROOT"
BASE="architecture/whatsapp"

manifest_lines() {
  {
    [ -f "$BASE/MASTER_IMPLEMENTATION_PLAN.md" ] && echo "$BASE/MASTER_IMPLEMENTATION_PLAN.md"
    find "$BASE/decisions" -maxdepth 1 -type f -name '*.md' 2>/dev/null | LC_ALL=C sort
    find "$BASE/p1" -maxdepth 1 -type f -name '*.md' 2>/dev/null | LC_ALL=C sort
    find "$BASE/p2" -maxdepth 1 -type f -name '*.md' 2>/dev/null | LC_ALL=C sort
  } | LC_ALL=C sort -u
}

TMP=$(mktemp)
while IFS= read -r f; do
  sha256sum "$f" | awk -v p="$f" '{print $1 "  " p}'
done < <(manifest_lines) > "$TMP"

BUNDLE=$(sha256sum "$TMP" | awk '{print $1}')
echo "# WBI normative bundle — per-file SHA256 (UTF-8 paths relative to repo root)"
echo "# Generated: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "# Procedure: sorted paths; sha256sum per file; bundle = SHA256(concat lines + newline)"
cat "$TMP"
echo ""
echo "# BUNDLE_SHA256=$BUNDLE"
rm -f "$TMP"