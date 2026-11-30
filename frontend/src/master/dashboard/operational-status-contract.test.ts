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
});