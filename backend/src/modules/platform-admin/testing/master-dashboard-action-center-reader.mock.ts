export function masterDashboardActionCenterReaderMock() {
  return {
    readActionCenterSection: jest.fn().mockResolvedValue({
      contractVersion: '1.1.0',
      asOf: '2026-12-10T12:00:00.000Z',
      summary: {
        totalCount: 0,
        criticalCount: 0,
        warningCount: 0,
        technicalAttentionPeak: 'none',
        channelRollup: {
          TECHNICAL: { criticalCount: 0, warningCount: 0 },
          COMMERCIAL: { criticalCount: 0, warningCount: 0 },
          ORGANIZATION: { criticalCount: 0, warningCount: 0 },
        },
      },
      items: [],
      truncated: false,
      listComplete: true,
    }),
  };
}