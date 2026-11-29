import {
  aggregateOperationalHealth,
  mapDashboardOverallToNavState,
  mapDimoDeveloperTokenStatus,
  type OperationalHealthSignal,
} from '../platform-operational-status/operational-status-contract';

describe('operational-status-contract', () => {
  describe('aggregateOperationalHealth', () => {
    it('returns UNKNOWN for empty applicable set', () => {
      expect(aggregateOperationalHealth([])).toBe('UNKNOWN');
    });

    it('returns CRITICAL when any required signal is fresh CRITICAL', () => {
      const signals: OperationalHealthSignal[] = [
        { state: 'HEALTHY', applicable: true, required: true, freshness: 'FRESH' },
        { state: 'CRITICAL', applicable: true, required: true, freshness: 'FRESH' },
      ];
      expect(aggregateOperationalHealth(signals)).toBe('CRITICAL');
    });

    it('returns UNKNOWN when required signal is UNKNOWN even if another is HEALTHY', () => {
      const signals: OperationalHealthSignal[] = [
        { state: 'HEALTHY', applicable: true, required: true },
        { state: 'UNKNOWN', applicable: true, required: true },
      ];
      expect(aggregateOperationalHealth(signals)).toBe('UNKNOWN');
    });

    it('returns HEALTHY only when all required signals are HEALTHY and fresh', () => {
      const signals: OperationalHealthSignal[] = [
        { state: 'HEALTHY', applicable: true, required: true, freshness: 'FRESH' },
        { state: 'HEALTHY', applicable: true, required: true, freshness: 'FRESH' },
      ];
      expect(aggregateOperationalHealth(signals)).toBe('HEALTHY');
    });

    it('returns UNKNOWN when stale required observation', () => {
      const signals: OperationalHealthSignal[] = [
        { state: 'HEALTHY', applicable: true, required: true, freshness: 'STALE' },
      ];
      expect(aggregateOperationalHealth(signals)).toBe('UNKNOWN');
    });

    it('ignores NOT_APPLICABLE signals', () => {
      const signals: OperationalHealthSignal[] = [
        { state: 'NOT_APPLICABLE', applicable: false, required: false },
        { state: 'HEALTHY', applicable: true, required: true, freshness: 'FRESH' },
      ];
      expect(aggregateOperationalHealth(signals)).toBe('HEALTHY');
    });
  });

  describe('mapDashboardOverallToNavState', () => {
    it('treats warning as not healthy and not critical', () => {
      expect(mapDashboardOverallToNavState('warning')).toEqual({
        platformHealthy: false,
        platformCritical: false,
        platformUnknown: false,
      });
    });

    it('treats unknown as unknown not critical', () => {
      expect(mapDashboardOverallToNavState('unknown')).toEqual({
        platformHealthy: false,
        platformCritical: false,
        platformUnknown: true,
      });
    });
  });

  describe('mapDimoDeveloperTokenStatus', () => {
    it('maps VALID', () => {
      expect(mapDimoDeveloperTokenStatus('VALID')).toBe('valid');
    });
  });
});