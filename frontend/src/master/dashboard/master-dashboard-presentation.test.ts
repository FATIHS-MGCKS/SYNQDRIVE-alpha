import { describe, expect, it } from 'vitest';
import {
  getQueueMonitoringState,
  readinessPresentation,
  sumObservedQueueMetrics,
} from './master-dashboard-presentation';

describe('getQueueMonitoringState', () => {
  it('marks unavailable when queues report unavailable', () => {
    const state = getQueueMonitoringState({
      queues: [{ status: 'unavailable', observation: 'unavailable' }],
    });
    expect(state.availability).toBe('unavailable');
  });
});

describe('sumObservedQueueMetrics', () => {
  it('returns null metrics when nothing observed', () => {
    expect(
      sumObservedQueueMetrics([{ status: 'unavailable', failed: 99, observation: 'unavailable' }]),
    ).toEqual({ failedJobs: null, waitingJobs: null, queueCritical: null });
  });

  it('sums observed queue metrics', () => {
    expect(
      sumObservedQueueMetrics([
        { status: 'ok', failed: 1, waiting: 2, observation: 'observed' },
        { status: 'critical', failed: 3, waiting: 0, observation: 'observed' },
      ]),
    ).toEqual({ failedJobs: 4, waitingJobs: 2, queueCritical: 1 });
  });
});

describe('readinessPresentation', () => {
  it('uses neutral tone for missing readiness', () => {
    expect(readinessPresentation(null)).toEqual({ summaryKey: 'unknown', tone: 'neutral' });
  });

  it('does not mark unknown readiness as critical tone', () => {
    expect(readinessPresentation({ status: 'unknown' }).tone).toBe('neutral');
  });
});