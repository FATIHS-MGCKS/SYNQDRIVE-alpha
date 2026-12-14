export function masterDashboardProcessingReaderMock() {
  return {
    readProcessingSection: jest.fn().mockResolvedValue({
      contractVersion: '1.0.0',
      asOf: '2026-12-15T12:00:00.000Z',
      monitoring: {
        availability: 'workers_not_enabled',
        observedAt: '2026-12-15T12:00:00.000Z',
        scope: 'replica',
        reason: 'workers_disabled_on_replica',
      },
      thresholdPolicy: {
        delayedCriticalAbove: 50,
        delayedWarningAbove: 10,
        waitingWarningAbove: 100,
      },
      queues: [],
      workerRuntime: {
        workersEnabled: false,
        availability: 'workers_not_enabled',
        state: 'NOT_APPLICABLE',
        evaluatedAt: '2026-12-15T12:00:00.000Z',
      },
      summary: {
        observedQueueCount: 0,
        criticalQueueCount: 0,
        warningQueueCount: 0,
        unavailableQueueCount: 0,
        aggregateQueueAttention: 'unknown',
      },
    }),
  };
}