#!/usr/bin/env bash
# Documentation-level parity validator for PRS research CSV contract v1.1-draft.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export ROOT
python3 - <<'PY'
import json, pathlib, sys
root = pathlib.Path(__import__("os").environ["ROOT"])
hdr_path = root / "fixtures/research-template-headers.v1.csv"
schema_path = root / "fixtures/research-schema.v1.json"
header_line = hdr_path.read_text(encoding="utf-8").strip().lstrip("\ufeff")
cols = header_line.split(",")
schema = json.loads(schema_path.read_text(encoding="utf-8"))
props = set(schema.get("properties", {}).keys())
required = set(schema.get("required", []))
header_set = set(cols)
if len(cols) != len(header_set):
    sys.exit(f"duplicate column names in header ({len(cols)} vs unique {len(header_set)})")
missing_in_schema = header_set - props
extra_in_schema = props - header_set
if missing_in_schema:
    sys.exit(f"columns missing from JSON schema: {sorted(missing_in_schema)}")
if extra_in_schema:
    sys.exit(f"JSON schema properties not in header: {sorted(extra_in_schema)}")
for r in required:
    if r not in header_set:
        sys.exit(f"required field {r} missing from header")
for name in ("research-row-valid.v1.csv", "research-row-update.v1.csv", "research-row-invalid.v1.csv"):
    p = root / "fixtures/examples" / name
    if not p.exists():
        sys.exit(f"missing example {p}")
    ex = p.read_text(encoding="utf-8").splitlines()
    if not ex:
        sys.exit(f"empty example {p}")
    ex_cols = ex[0].strip().lstrip("\ufeff").split(",")
    if ex_cols != cols:
        sys.exit(f"header mismatch in {name}")
print(f"OK: {len(cols)} columns; schema parity; examples aligned")
PY
# Runtime parse/validate: backend/src/modules/prospects/prospects-research-csv-parse.service.spec.ts