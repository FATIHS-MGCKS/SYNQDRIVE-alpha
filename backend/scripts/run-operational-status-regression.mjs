/**
 * Lightweight regression runner (avoids full Jest heap in constrained agents).
 */
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// Compile shared TS via ts-node for the synq re-export chain
require('ts-node/register/transpile-only');
require('tsconfig-paths/register');

const contract = require('../src/synq/platform-operational-status/operational-status-contract.ts');

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const {
  aggregateOperationalHealthResult,
  resolveObservationFreshness,
  evaluatePlatformOperationalStatus,
} = contract;

// FIX01
{
  const r = aggregateOperationalHealthResult([
    { state: 'HEALTHY', applicable: true, required: true, configured: true, freshness: 'FRESH' },
    {
      state: 'NOT_CONFIGURED',
      applicable: true,
      required: true,
      configured: false,
      freshness: 'UNAVAILABLE',
    },
  ]);
  assert(r.aggregate === 'UNKNOWN' && r.coverage === 'INCOMPLETE', 'FIX01');
}

// FIX02
{
  const c = aggregateOperationalHealthResult([
    { state: 'HEALTHY', applicable: true, required: true, freshness: 'FRESH' },
    { state: 'CRITICAL', applicable: true, required: true, freshness: 'FRESH' },
  ]);
  assert(c.aggregate === 'CRITICAL' && c.coverage === 'COMPLETE', 'FIX02 critical');

  const d = aggregateOperationalHealthResult([
    { state: 'HEALTHY', applicable: true, required: true, freshness: 'FRESH' },
    { state: 'DEGRADED', applicable: true, required: true, freshness: 'FRESH' },
  ]);
  assert(d.aggregate === 'DEGRADED' && d.coverage === 'COMPLETE', 'FIX02 degraded');

  const i = aggregateOperationalHealthResult([
    { state: 'CRITICAL', applicable: true, required: true, freshness: 'FRESH' },
    { state: 'UNKNOWN', applicable: true, required: true, freshness: 'UNAVAILABLE' },
  ]);
  assert(i.aggregate === 'CRITICAL' && i.coverage === 'INCOMPLETE', 'FIX02 incomplete');
}

// FIX03
{
  const now = Date.parse('2026-11-29T12:00:00.000Z');
  assert(
    resolveObservationFreshness({
      observedAtIso: '2026-11-29T12:00:10.000Z',
      evaluationNowMs: now,
    }) === 'UNAVAILABLE',
    'FIX03 future',
  );
  assert(
    resolveObservationFreshness({ observedAtIso: null, evaluationNowMs: now, sameEvaluationPass: false }) ===
      'UNAVAILABLE',
    'FIX03 missing',
  );
}

// FIX04 stale alerts without live fetch
{
  const stale = new Date(Date.now() - 3_600_000).toISOString();
  const nowMs = Date.now();
  const r = evaluatePlatformOperationalStatus({
    readinessStatus: 'ok',
    readinessCollectedInComposition: true,
    nowMs,
    queueMonitoring: { availability: 'observed', observedAt: new Date(nowMs).toISOString(), scope: 'platform' },
    queueCollectedInComposition: true,
    monitoringSystemHealth: 'healthy',
    monitoringConfigured: true,
    monitoringCollectedInComposition: true,
    alertsConfigured: true,
    activeCriticalAlerts: 2,
    alertsObservedAt: stale,
    alertsLiveCompositionFetch: false,
  });
  assert(r.aggregate !== 'CRITICAL', 'FIX04 stale alerts');
}

// runtime: live alert fetch establishes CRITICAL
{
  const nowMs = Date.now();
  const r = evaluatePlatformOperationalStatus({
    readinessStatus: 'ok',
    readinessCollectedInComposition: true,
    nowMs,
    queueMonitoring: { availability: 'observed', observedAt: new Date(nowMs).toISOString(), scope: 'platform' },
    queueCollectedInComposition: true,
    monitoringSystemHealth: 'healthy',
    monitoringConfigured: true,
    monitoringCollectedInComposition: true,
    alertsConfigured: true,
    activeCriticalAlerts: 1,
    alertsLiveCompositionFetch: true,
  });
  assert(r.aggregate === 'CRITICAL', 'alerts live composition');
}

// monitoring required
{
  const nowMs = Date.now();
  const r = evaluatePlatformOperationalStatus({
    readinessStatus: 'ok',
    readinessCollectedInComposition: true,
    nowMs,
    queueMonitoring: { availability: 'observed', observedAt: new Date(nowMs).toISOString(), scope: 'platform' },
    queueCollectedInComposition: true,
    monitoringSystemHealth: 'healthy',
    monitoringConfigured: true,
    monitoringCollectedInComposition: true,
    alertsConfigured: true,
    activeCriticalAlerts: 0,
    alertsLiveCompositionFetch: true,
  });
  assert(
    r.signals.some((s) => s.required === true && s.configured === true && s.state === 'HEALTHY'),
    'monitoring required',
  );
}

console.log('PASS operational-status regression (FIX01–FIX04 + runtime smoke)');