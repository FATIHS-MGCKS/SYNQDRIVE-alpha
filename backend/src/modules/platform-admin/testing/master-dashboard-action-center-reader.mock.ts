export function masterDashboardActionCenterReaderMock() {
  return {
    readActionCenterSection: jest.fn().mockResolvedValue({
      contractVersion: '1.0.0',
      asOf: '2026-12-10T12:00:00.000Z',
      summary: { totalCount: 0, criticalCount: 0, warningCount: 0 },
      items: [],
      truncated: false,
      listComplete: true,
    }),
  };
}