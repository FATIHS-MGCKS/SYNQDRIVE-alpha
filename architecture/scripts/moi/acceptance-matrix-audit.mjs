#!/usr/bin/env node
/**
 * LITE-04 tabletop audit — maps acceptance matrix rows to repository evidence.
 * Does not claim Owner-gated scenarios passed in production.
 */
import fs from 'node:fs';
import path from 'node:path';
import { MOI_ROOT, REPO_ROOT } from './intent-constants.mjs';

const REQUIRED = [
  {
    id: 'LITE01-LEDGER',
    paths: ['evidence/LITE01_LEDGER_DETERMINISM_2026-12-12.md'],
    status: 'LOCAL_VERIFIED',
  },
  {
    id: 'LITE02-DUAL',
    paths: ['intents/fixtures/lite02-shadow-tabletop.json'],
    status: 'LOCAL_VERIFIED',
  },
  {
    id: 'LITE02-INTENT-DURABILITY',
    paths: ['architecture/scripts/moi/intent-lib.test.mjs'],
    root: REPO_ROOT,
    status: 'LOCAL_VERIFIED',
  },
  {
    id: 'LITE03-WATCH',
    paths: ['evidence/LITE03_CURSOR_WAKE_HONESTY_2026-12-12.md'],
    status: 'LOCAL_VERIFIED',
  },
  {
    id: 'LITE04-10WS',
    paths: ['evidence/LITE04_10WS_HARNESS_RESULT.json'],
    status: 'LOCAL_VERIFIED',
  },
  {
    id: 'LITE04-EXCLUSIVE',
    paths: ['p1/NORMAL_MODE_ACTIVATION_RUNBOOK.md'],
    status: 'OWNER_GATED',
  },
  {
    id: 'LITE04-RULE',
    paths: ['rulesets/profiles/profile-normal-moi-app.target.json'],
    status: 'OWNER_GATED',
  },
  {
    id: 'LITE04-GOV',
    paths: ['p1/GOVERNANCE_V1_2_ACTIVATION_PREP_CHECKLIST.md'],
    status: 'OWNER_GATED',
  },
  {
    id: 'LITE04-COST',
    paths: ['evidence/MOI_OWNER_EVIDENCE_O02_BILLING_2026-12-12.md'],
    status: 'CONDITIONAL_RUNTIME',
  },
];

function main() {
  const missing = [];
  const rows = [];
  for (const row of REQUIRED) {
    const base = row.root ?? MOI_ROOT;
    const resolved = row.paths.map((p) => path.join(base, p));
    const ok = resolved.every((p) => fs.existsSync(p));
    if (!ok && row.status === 'LOCAL_VERIFIED') {
      missing.push(`${row.id}: ${row.paths.join(', ')}`);
    }
    rows.push({ id: row.id, status: row.status, evidence_present: ok });
  }
  if (missing.length) {
    throw new Error(`acceptance-matrix-audit missing:\n${missing.join('\n')}`);
  }
  const out = path.join(MOI_ROOT, 'evidence/LITE04_ACCEPTANCE_MATRIX_AUDIT.json');
  fs.writeFileSync(
    out,
    `${JSON.stringify(
      {
        schema: 'moi.acceptance.matrix.audit.v1',
        generated_at: new Date().toISOString(),
        rows,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`acceptance-matrix-audit: OK rows=${rows.length}`);
}

main();