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
const {
  QueueMonitoringService,
} = require('../src/modules/observability/queue-monitoring.service.ts');
const {
  RuntimeStatusRegistry,
} = require('../src/modules/observability/runtime-status.registry.ts');
const { QUEUE_NAMES } = require('../src/workers/queues/queue-names.ts');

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

const partialInput = buildPlatformOperationalEvaluationInput({
  readinessStatus: 'ok',
  readinessCollectedInComposition: true,
  queueSnapshot: { availability: 'partial', observedAt: composed, scope: 'platform' },
  queueCollectedInComposition: true,
  queueCriticalCount: 1,
  queueWarningCount: 0,
  monitoringSystemHealth: 'healthy',
  monitoringConfigured: true,
  monitoringCollectedInComposition: true,
  alerts: [],
  alertsLiveCompositionFetch: true,
  compositionGeneratedAt: composed,
});
const partialEvaluation =
  evaluateCanonicalPlatformOperationalStatus(partialInput);
assert(
  partialEvaluation.aggregate === 'CRITICAL' &&
    partialEvaluation.coverage === 'INCOMPLETE',
  'partial queue coverage preserves confirmed critical evidence',
);

const staleMonitoringInput = buildPlatformOperationalEvaluationInput({
  readinessStatus: 'ok',
  readinessCollectedInComposition: true,
  queueSnapshot: { availability: 'observed', observedAt: composed, scope: 'platform' },
  queueCollectedInComposition: true,
  queueCriticalCount: 0,
  queueWarningCount: 0,
  monitoringSystemHealth: 'critical',
  monitoringObservedAt: new Date(Date.parse(composed) - 60_000).toISOString(),
  monitoringConfigured: true,
  monitoringCollectedInComposition: false,
  alerts: [],
  alertsLiveCompositionFetch: true,
  compositionGeneratedAt: composed,
});
const staleMonitoringEvaluation =
  evaluateCanonicalPlatformOperationalStatus(staleMonitoringInput);
assert(
  staleMonitoringEvaluation.aggregate !== 'CRITICAL',
  'fresh query does not make stale monitoring history current',
);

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

const historicalFailureIncidents = buildDashboardIncidents({
  platformHealth: {
    queueMonitoring: { availability: 'observed' },
    queues: [
      {
        queue: 'history-only',
        status: 'idle',
        failed: 999,
        observation: 'observed',
      },
    ],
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
assert(
  !historicalFailureIncidents.some((i) => i.affectedComponent === 'Workers'),
  'retained failed jobs do not create current incident',
);

RuntimeStatusRegistry.setWorkersEnabled(true);
const queueService = new QueueMonitoringService({ get: () => undefined });
const failedQueue = Object.values(QUEUE_NAMES)[0];
queueService.queues = Object.values(QUEUE_NAMES).map((name) => ({
  name,
  getJobCounts: async () => {
    if (name === failedQueue) throw new Error('test unavailable');
    return {
      waiting: 0,
      active: 0,
      delayed: 51,
      failed: 999,
      completed: 1,
      paused: 0,
    };
  },
}));
const partialSnapshot = await queueService.getMonitoringSnapshot();
RuntimeStatusRegistry.setWorkersEnabled(false);
assert(partialSnapshot.availability === 'partial', 'producer mixed coverage is partial');
assert(
  partialSnapshot.queues.some(
    (queue) => queue.observation === 'observed' && queue.status === 'critical',
  ),
  'producer preserves observed current critical evidence',
);
const unavailableQueue = partialSnapshot.queues.find(
  (queue) => queue.queue === failedQueue,
);
assert(
  unavailableQueue?.waiting === null && unavailableQueue?.failed === null,
  'producer missing counts remain null',
);

const { domainStatus } = computeDomainStatus({
  platformHealth: {
    readiness: { status: 'ok', checks: {} },
    queueMonitoring: { availability: 'observed' },
    queues: [{ status: 'idle', observation: 'observed' }],
    monitoring: {
      systemHealth: 'critical',
      unhealthyWorkers: 10,
      errorRatePercent: 100,
    },
    integrations: {
      dimo: {
        total: 1,
        connected: 1,
        disconnected: 0,
        tokenHealth: { status: 'VALID' },
      },
    },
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
  supportOpenTickets: 0,
  moduleErrors: {},
});
assert(domainStatus.runtime === 'ok', 'projection computeDomainStatus');
assert(
  domainStatus.worker === 'ok' && domainStatus.dimo === 'ok',
  'historical monitoring aggregate does not set current domain severity',
);

console.log('PASS operational-status service-path regression');