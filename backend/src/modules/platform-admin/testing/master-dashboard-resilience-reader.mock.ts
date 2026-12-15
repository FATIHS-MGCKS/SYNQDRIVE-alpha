export function masterDashboardResilienceReaderMock() {
  return {
    readResilienceSection: jest.fn().mockResolvedValue({
      contractVersion: '1.0.0',
      asOf: '2026-12-15T12:00:00.000Z',
      presentation: {
        generatedAt: '2026-12-15T12:00:00.000Z',
        overall: 'unknown',
        source: 'none',
        postgres: { lastSuccessAt: null, status: 'unknown' },
        clickhouse: { lastSuccessAt: null, status: 'unknown' },
        offsite: { lastSyncAt: null, status: 'unknown' },
        restoreValidation: { lastRunAt: null, status: 'unknown' },
      },
      backupThresholdPolicy: {
        codeOkMaxAgeHours: 26,
        codeCriticalMinAgeHours: 72,
        alertRuleStaleHours: 48,
        alignmentDisposition: 'PAD-CON-003_OPEN',
      },
      signals: [],
    }),
  };
}