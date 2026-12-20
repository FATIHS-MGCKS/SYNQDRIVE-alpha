#!/usr/bin/env bash
# P9-CERT-01 — 100% P3–P8 acceptance ID traceability vs canonical inventory.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
INV="$ROOT/architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json"
TRACE="$ROOT/architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P8_ACCEPTANCE_TRACE.json"
MANIFEST="$ROOT/backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json"

bash "$ROOT/architecture/platform-admin/scripts/validate-master-dashboard-canonical-inventory.sh"

node --input-type=module - "$INV" "$TRACE" "$MANIFEST" "$ROOT" <<'NODE'
import fs from 'node:fs';
import path from 'node:path';

const [invPath, tracePath, manifestPath, root] = process.argv.slice(2);
const inv = JSON.parse(fs.readFileSync(invPath, 'utf8'));
const trace = JSON.parse(fs.readFileSync(tracePath, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const gateIds = new Set(manifest.mandatoryGates.map((g) => g.id));

const p38 = inv.acceptanceIds.filter((id) => !id.startsWith('P9-'));
const map = trace.acceptanceIds ?? {};
let fail = 0;

for (const aid of p38) {
  const row = map[aid];
  if (!row) {
    console.error(`missing trace row: ${aid}`);
    fail++;
    continue;
  }
  const verifiers = row.verifiers ?? [];
  if (verifiers.length === 0) {
    console.error(`no verifiers: ${aid}`);
    fail++;
    continue;
  }
  for (const v of verifiers) {
    if (v.kind === 'fileContains') {
      const fp = path.join(root, v.path);
      if (!fs.existsSync(fp)) {
        console.error(`missing file ${v.path} for ${aid}`);
        fail++;
        continue;
      }
      if (!fs.readFileSync(fp, 'utf8').includes(v.needle)) {
        console.error(`needle ${v.needle} not in ${v.path} for ${aid}`);
        fail++;
      }
    } else if (v.kind === 'gateManifest') {
      if (!gateIds.has(v.gateId)) {
        console.error(`unknown gate ${v.gateId} for ${aid}`);
        fail++;
      }
    } else if (v.kind === 'disposition') {
      // documented non-CI / production-only exceptions
    } else {
      console.error(`unknown verifier kind ${v.kind} for ${aid}`);
      fail++;
    }
  }
}

if (Object.keys(map).length !== p38.length) {
  console.error(`trace id count ${Object.keys(map).length} != inventory P3-P8 ${p38.length}`);
  fail++;
}

if (fail) process.exit(1);
console.log(`PASS verify-p3-p9-acceptance-trace (${p38.length} acceptance IDs)`);
NODE