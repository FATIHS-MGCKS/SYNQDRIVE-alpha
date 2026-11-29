import { describe, expect, it } from 'vitest';
import { aggregateOperationalHealth, mapDashboardOverallToNavState } from './operational-status-contract';

describe('operational-status-contract (shared)', () => {
  it('returns UNKNOWN for empty applicable signal set', () => {
    expect(aggregateOperationalHealth([])).toBe('UNKNOWN');
  });

  it('maps warning to degraded nav without critical', () => {
    expect(mapDashboardOverallToNavState('warning')).toEqual({
      platformHealthy: false,
      platformCritical: false,
      platformUnknown: false,
    });
  });
});