import { describe, expect, it } from 'vitest';
import {
  aggregateOperationalHealth,
  evaluatePlatformOperationalStatus,
  mapDashboardOverallToNavState,
} from './operational-status-contract';

describe('operational-status-contract (shared)', () => {
  it('returns UNKNOWN for empty applicable signal set', () => {
    expect(aggregateOperationalHealth([])).toBe('UNKNOWN');
  });

  it('runtime evaluator rejects healthy when queues unobserved', () => {
    expect(evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: new Date().toISOString(),
      queueMonitoring: { availability: 'unavailable' },
    }).overall).not.toBe('healthy');
  });

  it('maps warning to degraded nav without critical', () => {
    expect(mapDashboardOverallToNavState('warning')).toEqual({
      platformHealthy: false,
      platformCritical: false,
      platformUnknown: false,
    });
  });

  it('SEC14 — dashboard/sidebar consumer mapping remains stable for healthy and unknown', () => {
    expect(mapDashboardOverallToNavState('healthy')).toEqual({
      platformHealthy: true,
      platformCritical: false,
      platformUnknown: false,
    });
    expect(mapDashboardOverallToNavState('unknown')).toEqual({
      platformHealthy: false,
      platformCritical: false,
      platformUnknown: true,
    });
    expect(mapDashboardOverallToNavState('critical')).toEqual({
      platformHealthy: false,
      platformCritical: true,
      platformUnknown: false,
    });
  });
});