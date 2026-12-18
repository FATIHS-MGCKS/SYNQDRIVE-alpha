#!/usr/bin/env node
/**
 * P0 reconciliation — static DIMO native + VSI canonical consumer trace.
 * Run from repo root.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../../../../../..');
const OUT = path.join(import.meta.dirname, '../P0_RECONCILIATION_CONSUMER_TRACE.json');

const CANONICAL = execSync(
  `rg -o "'([a-z0-9_]+)'" ${JSON.stringify(path.join(ROOT, 'backend/src/modules/vehicle-intelligence/vehicle-signal-intelligence/canonical-signal-keys.ts'))} --glob '*.ts' 2>/dev/null | head -1`,
  { encoding: 'utf8' },
);
void CANONICAL;

const typeSrc = fs.readFileSync(
  path.join(ROOT, 'backend/src/modules/vehicle-intelligence/vehicle-signal-intelligence/canonical-signal-keys.ts'),
  'utf8',
);
const canonicalKeys = [
  ...typeSrc.match(/export type VsiCanonicalSignalKey =([\s\S]*?);/)[1].matchAll(/'([^']+)'/g),
].map((m) => m[1]);

const fsdJson = JSON.parse(
  fs.readFileSync(
    path.join(ROOT, 'architecture/vehicle-signal-intelligence/evidence/p0b/P0B_FSD_PRODUCTION_SIGNALS_56.json'),
    'utf8',
  ),
);
const nativeSignals = [
  ...new Set([
    ...fsdJson.signals.map((s) => s.signal_name).filter((n) => !n.startsWith('__')),
    ...JSON.parse(
      fs.readFileSync(
        path.join(ROOT, 'architecture/vehicle-signal-intelligence/evidence/p0b/P0B_DIMO_SIGNAL_INVENTORY.json'),
        'utf8',
      ),
    ).layers.dimo_queries_latest_snapshot.signals,
    ...JSON.parse(
      fs.readFileSync(
        path.join(ROOT, 'architecture/vehicle-signal-intelligence/evidence/p0b/P0B_DIMO_SIGNAL_INVENTORY.json'),
        'utf8',
      ),
    ).layers.dimo_queries_hf_poll.signals,
  ]),
].sort();

function rgHits(pattern, dir) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  let out = '';
  try {
    out = execSync(
      `rg -n --glob '!**/*.spec.ts' --glob '!**/__tests__/**' --glob '!**/evidence/**' '${pattern}' ${JSON.stringify(full)} 2>/dev/null || true`,
      { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 },
    );
  } catch {
    return [];
  }
  return out
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^([^:]+):(\d+):(.*)$/);
      if (!m) return null;
      return { file: m[1].replace(ROOT + path.sep, ''), line: Number(m[2]), excerpt: m[3].trim().slice(0, 200) };
    })
    .filter(Boolean);
}

function classifyUsage(file) {
  if (file.includes('vehicle-signal-intelligence')) return 'VSI_CORE';
  if (file.includes('full-signal-discovery')) return 'FSD';
  if (file.includes('dimo/')) return 'DIMO_CLIENT';
  if (file.includes('battery-health')) return 'BATTERY_V2';
  if (file.includes('drivingintelligence') || file.includes('driving-intelligence'))
    return 'DRIVING_INTELLIGENCE';
  if (file.includes('clickhouse')) return 'CLICKHOUSE';
  if (file.includes('workers/processors/dimo')) return 'INGESTION_WORKER';
  if (file.includes('frontend/')) return 'FRONTEND';
  if (file.includes('reference-capture')) return 'REFERENCE_CAPTURE';
  return 'OTHER_BACKEND';
}

const nativeTraces = nativeSignals.map((signal) => {
  const hits = rgHits(signal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'backend/src');
  const byModule = {};
  for (const h of hits) {
    const mod = classifyUsage(h.file);
    byModule[mod] = (byModule[mod] || 0) + 1;
  }
  let usage = 'NO_BACKEND_HIT';
  if (hits.length > 0) {
    usage = hits.some((h) => h.file.includes('vehicle-signal-intelligence')) ? 'VSI_AND_OR_DOMAIN' : 'DOMAIN_DIRECT';
  }
  return {
    dimo_native_signal: signal,
    usage_class: usage,
    hit_count: hits.length,
    modules: byModule,
    sample_hits: hits.slice(0, 8),
  };
});

const canonicalTraces = canonicalKeys.map((key) => {
  const hits = rgHits(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'backend/src');
  return {
    vsi_canonical_key: key,
    usage_class: hits.length ? 'REFERENCED' : 'REGISTRY_ONLY',
    hit_count: hits.length,
    sample_hits: hits.slice(0, 6),
  };
});

const chConsumers = rgHits('telemetry_hf_points|telemetry_snapshots|ClickHouseHfService|ClickHouseTelemetryService', 'backend/src')
  .slice(0, 40);

const vlsConsumers = rgHits('vehicle_latest_states|raw_payload_json|VehicleLatestState', 'backend/src')
  .slice(0, 40);

const out = {
  generated_at: new Date().toISOString(),
  methodology:
    'Static ripgrep over backend/src (excludes *spec.ts, __tests__, evidence); not a runtime proof of activation',
  limitations: [
    'Does not prove production feature flags',
    'String matches may include comments or unrelated identifiers',
    'Frontend native DIMO names mostly indirect via APIs',
  ],
  summary: {
    native_signals_traced: nativeTraces.length,
    native_with_zero_hits: nativeTraces.filter((t) => t.hit_count === 0).length,
    canonical_keys_traced: canonicalTraces.length,
    canonical_registry_only: canonicalTraces.filter((t) => t.hit_count === 0).length,
  },
  dimo_native_traces: nativeTraces,
  vsi_canonical_traces: canonicalTraces,
  persistence_consumer_samples: {
    clickhouse: chConsumers,
    vls_postgresql: vlsConsumers,
  },
};

fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log('Wrote', OUT, 'natives', nativeTraces.length);