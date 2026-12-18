#!/usr/bin/env node
/**
 * P0B reproducible DIMO signal inventory (repository layers only).
 * Run from repo root: node architecture/vehicle-signal-intelligence/evidence/p0b/scripts/generate-dimo-inventory.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../../../../..');

function rgSignalsInDir(dir, pattern) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  const out = execSync(
    `rg -o '${pattern}' ${JSON.stringify(full)} --glob '*.ts' 2>/dev/null || true`,
    { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 },
  );
  return [...new Set(out.split('\n').map((l) => l.trim()).filter(Boolean))].sort();
}

function extractLatestSnapshotFields() {
  const file = path.join(ROOT, 'backend/src/modules/dimo/queries/latest-vehicle-snapshot.query.ts');
  const src = fs.readFileSync(file, 'utf8');
  const re = /^\s+([a-zA-Z][a-zA-Z0-9]*)\s+\{/gm;
  const names = [];
  let m;
  while ((m = re.exec(src)) !== null) names.push(m[1]);
  return [...new Set(names)].sort();
}

function extractHfFields() {
  const file = path.join(ROOT, 'backend/src/modules/dimo/queries/high-frequency.query.ts');
  const src = fs.readFileSync(file, 'utf8');
  const re = /^\s+([a-zA-Z][a-zA-Z0-9]*)\(agg:/gm;
  const names = [];
  let m;
  while ((m = re.exec(src)) !== null) names.push(m[1]);
  return [...new Set(names)].sort();
}

function fsdClassifierFields() {
  const file = path.join(
    ROOT,
    'backend/src/modules/vehicle-intelligence/full-signal-discovery/fsd-signal-shape.classifier.v1.ts',
  );
  const src = fs.readFileSync(file, 'utf8');
  const block = src.match(/KNOWN_FLOAT_FIELDS = new Set\(\[([\s\S]*?)\]\)/);
  const loc = src.match(/LOCATION_FIELDS = new Set\(\[([\s\S]*?)\]\)/);
  const str = src.match(/STRING_FIELDS = new Set\(\[([\s\S]*?)\]\)/);
  const pull = (b) =>
    b
      ? [...b[1].matchAll(/'([^']+)'/g)].map((x) => x[1])
      : [];
  return [...new Set([...pull(block), ...pull(loc), ...pull(str)])].sort();
}

function union(...arrays) {
  return [...new Set(arrays.flat())].sort();
}

const latestSnapshot = extractLatestSnapshotFields();
const hf = extractHfFields();
const fsdRegistry = fsdClassifierFields();

const productionFsd56 = JSON.parse(
  fs.readFileSync(
    path.join(import.meta.dirname, '../P0B_FSD_PRODUCTION_SIGNALS_56.json'),
    'utf8',
  ),
).signals.map((s) => s.signal_name);

const layers = {
  vsi_canonical_registry: {
    count: 21,
    note: 'VSI_CANONICAL_SIGNAL_DEFINITIONS @ canonical-signal-keys.ts (21 keys)',
  },
  dimo_queries_latest_snapshot: { count: latestSnapshot.length, signals: latestSnapshot },
  dimo_queries_hf_poll: { count: hf.length, signals: hf },
  fsd_classifier_registry: { count: fsdRegistry.length, signals: fsdRegistry },
  production_fsd_distinct: { count: productionFsd56.length, signals: productionFsd56 },
};

const repoImplementationUnion = union(latestSnapshot, hf, fsdRegistry);
const repoPlusProductionFsd = union(repoImplementationUnion, productionFsd56);

const out = {
  generated_at: new Date().toISOString(),
  repository_baseline: 'origin/main @ audit-run',
  methodology: 'Static extraction from TypeScript sources + checked-in production FSD enumeration',
  layers,
  deduplicated_unions: {
    repo_implementation_core: {
      count: repoImplementationUnion.length,
      signals: repoImplementationUnion,
    },
    repo_implementation_plus_production_fsd: {
      count: repoPlusProductionFsd.length,
      signals: repoPlusProductionFsd,
    },
  },
  reconciliation_notes: [
    'Grand union across audits/docs/chassis catalogs exceeds implementation core; see P0B_DIMO_DOMAIN_CATALOGS.json',
    'Production VLS raw_payload key union (52 telematics-related top-level keys on 6 rows) is separate — P0B_PRODUCTION_VLS_KEYS.json',
    'vehicle_driving_capabilities distinct signal_name on production: 17 rows — P0B production SQL manifest',
    'ClickHouse column inventory from clickhouse-table-registry.ts — no production CH query in P0B (access limitation)',
  ],
};

const outDir = path.join(import.meta.dirname, '..');
fs.writeFileSync(path.join(outDir, 'P0B_DIMO_SIGNAL_INVENTORY.json'), JSON.stringify(out, null, 2));
console.log('Wrote P0B_DIMO_SIGNAL_INVENTORY.json unions:', repoPlusProductionFsd.length);