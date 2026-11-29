import {
  buildDashboardIncidents,
  computeDomainStatus,
} from './platform-operational-status.projection';
import type { ResilienceStatusDto } from './platform-dashboard.types';

const EVAL_AT = '2026-11-29T12:00:00.000Z';

describe('platform dashboard aggregation', () => {
  const resilienceUnknown: ResilienceStatusDto = {
    generatedAt: EVAL_AT,
    overall: 'unknown',
    postgres: { lastSuccessAt: null, status: 'unknown' },
    clickhouse: { lastSuccessAt: null, status: 'unknown' },
    offsite: { lastSyncAt: null, status: 'unknown' },
    restoreValidation: { lastRunAt: null, status: 'unknown' },
    source: 'none',
  };

  it('marks runtime critical when readiness is degraded', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: {
        overallStatus: 'critical',
        readiness: { status: 'degraded', checks: { postgres: { status: 'error' } } },
        monitoring: { systemHealth: 'healthy' },
        queues: [],
        integrations: { dimo: { total: 0, connected: 0, disconnected: 0, tokenHealth: {} } },
        alerts: [],
        generatedAt: EVAL_AT,
      } as any,
      billing: null,
      resilience: resilienceUnknown,
      supportOpenTickets: 0,
      moduleErrors: {},
    });
    expect(domainStatus.runtime).toBe('critical');
  });

  it('marks runtime unknown when readiness status missing', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: {
        readiness: { checks: {} },
        monitoring: {},
        queues: [],
      } as any,
      billing: null,
      resilience: resilienceUnknown,
      supportOpenTickets: 0,
      moduleErrors: {},
    });
    expect(domainStatus.runtime).toBe('unknown');
  });

  it('builds billing warning incidents from historical failed payments', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: null,
      billing: {
        failedPayments: 2,
        reconciliationDrifts: 0,
        pastDueSubscriptions: 0,
        stripeSyncErrors: 0,
      } as any,
      resilience: resilienceUnknown,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(
      incidents.some((i) => i.affectedComponent === 'Billing' && i.severity === 'warning'),
    ).toBe(true);
    expect(incidents.every((i) => i.onsetAuthoritative === false)).toBe(true);
  });

  it('includes queue critical incident only when observed', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: {
        queueMonitoring: { availability: 'observed' },
        queues: [
          {
            queue: 'test',
            status: 'critical',
            failed: 12,
            waiting: 0,
            active: 0,
            delayed: 0,
            observation: 'observed',
          },
        ],
        alerts: [],
      } as any,
      billing: null,
      resilience: resilienceUnknown,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(incidents.some((i) => i.affectedComponent === 'Workers')).toBe(true);
  });

  it('does not include queue incidents when unobserved', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: {
        queueMonitoring: { availability: 'unavailable' },
        queues: [{ queue: 'test', status: 'critical', failed: 12, observation: 'unavailable' }],
        alerts: [],
      } as any,
      billing: null,
      resilience: resilienceUnknown,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(incidents.some((i) => i.affectedComponent === 'Workers')).toBe(false);
  });

  it('returns empty incidents for healthy snapshot', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: { alerts: [], queues: [] } as any,
      billing: {
        failedPayments: 0,
        reconciliationDrifts: 0,
        pastDueSubscriptions: 0,
        stripeSyncErrors: 0,
      } as any,
      resilience: { ...resilienceUnknown, overall: 'healthy' },
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(incidents).toHaveLength(0);
  });

  it('marks dimo warning when disconnected vehicles exist', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: {
        readiness: { status: 'ok', checks: {} },
        monitoring: { errorRatePercent: 0 },
        integrations: {
          dimo: { total: 10, connected: 7, disconnected: 3, tokenHealth: { status: 'ok' } },
        },
        queues: [],
      } as any,
      billing: null,
      resilience: resilienceUnknown,
      supportOpenTickets: 0,
      moduleErrors: {},
    });
    expect(domainStatus.dimo).toBe('warning');
  });

  it('marks backup unknown when no observer configured', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: { readiness: { status: 'ok' }, queues: [], monitoring: {} } as any,
      billing: null,
      resilience: resilienceUnknown,
      supportOpenTickets: 0,
      moduleErrors: {},
    });
    expect(domainStatus.backup).toBe('unknown');
  });

  it('builds backup failure incident', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: null,
      billing: null,
      resilience: { ...resilienceUnknown, overall: 'critical' },
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(incidents.some((i) => i.affectedComponent === 'Backup')).toBe(true);
  });

  it('builds stripe webhook warning incident', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: null,
      billing: {
        failedPayments: 0,
        reconciliationDrifts: 0,
        pastDueSubscriptions: 0,
        stripeSyncErrors: 3,
      } as any,
      resilience: resilienceUnknown,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(incidents.some((i) => i.affectedComponent === 'Stripe')).toBe(true);
  });

  it('does not mark runtime healthy when module error present', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: { readiness: { status: 'ok' }, queues: [] } as any,
      billing: null,
      resilience: resilienceUnknown,
      supportOpenTickets: 0,
      moduleErrors: { platformHealth: 'timeout' },
    });
    expect(domainStatus.runtime).toBe('unknown');
  });
});