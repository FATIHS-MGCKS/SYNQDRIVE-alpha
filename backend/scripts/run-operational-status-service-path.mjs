import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');
require('tsconfig-paths/register');

const {
  buildPlatformOperationalEvaluationInput,
  evaluateCanonicalPlatformOperationalStatus,
} = require('../src/modules/platform-admin/platform-operational-status.evaluator.ts');
const {
  buildDashboardIncidents,
  computeDomainStatus,
} = require('../src/modules/platform-admin/platform-operational-status.projection.ts');

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const composed = new Date().toISOString();
const input = buildPlatformOperationalEvaluationInput({
  readinessStatus: 'ok',
  readinessCollectedInComposition: true,
  queueSnapshot: { availability: 'observed', observedAt: composed, scope: 'platform' },
  queueCollectedInComposition: true,
  queueCriticalCount: 0,
  queueWarningCount: 0,
  monitoringSystemHealth: 'healthy',
  monitoringConfigured: true,
  monitoringCollectedInComposition: true,
  alerts: [{ severity: 'critical' }],
  alertsLiveCompositionFetch: true,
  compositionGeneratedAt: composed,
});
const evaluation = evaluateCanonicalPlatformOperationalStatus(input);
assert(evaluation.aggregate === 'CRITICAL', 'evaluator service-path critical');

const incidents = buildDashboardIncidents({
  platformHealth: {
    queueMonitoring: { availability: 'unavailable' },
    queues: [{ queue: 'q', status: 'critical', failed: 20, observation: 'unavailable' }],
    alerts: [],
  },
  billing: null,
  resilience: {
    generatedAt: composed,
    overall: 'unknown',
    postgres: { lastSuccessAt: null, status: 'unknown' },
    clickhouse: { lastSuccessAt: null, status: 'unknown' },
    offsite: { lastSyncAt: null, status: 'unknown' },
    restoreValidation: { lastRunAt: null, status: 'unknown' },
    source: 'none',
  },
  supportCriticalOpen: 0,
  evaluatedAt: composed,
});
assert(!incidents.some((i) => i.affectedComponent === 'Workers'), 'queue unobserved no worker incident');

const { domainStatus } = computeDomainStatus({
  platformHealth: { readiness: { status: 'ok', checks: {} }, queues: [], monitoring: {} },
  billing: null,
  resilience: {
    generatedAt: composed,
    overall: 'unknown',
    postgres: { lastSuccessAt: null, status: 'unknown' },
    clickhouse: { lastSuccessAt: null, status: 'unknown' },
    offsite: { lastSyncAt: null, status: 'unknown' },
    restoreValidation: { lastRunAt: null, status: 'unknown' },
    source: 'none',
  },
  supportOpenTickets: 0,
  moduleErrors: {},
});
assert(domainStatus.runtime === 'ok', 'projection computeDomainStatus');

console.log('PASS operational-status service-path regression');