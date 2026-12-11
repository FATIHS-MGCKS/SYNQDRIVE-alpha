import {
  MASTER_DASHBOARD_OPERATIONAL_SIGNAL_ROWS,
  getOperationalSignalRow,
} from '../../../synq/platform-operational-status/operational-signal-row-registry';

describe('master-dashboard-signal-contract.p3 (P3-PR3)', () => {
  it('defines 19 canonical operational signal rows', () => {
    expect(MASTER_DASHBOARD_OPERATIONAL_SIGNAL_ROWS).toHaveLength(19);
    const rows = MASTER_DASHBOARD_OPERATIONAL_SIGNAL_ROWS.map((r) => r.row);
    expect(rows).toEqual([...Array(19)].map((_, i) => i + 1));
  });

  it('binds P3-PR3 primary acceptance IDs on introducing rows', () => {
    const pr3Rows = MASTER_DASHBOARD_OPERATIONAL_SIGNAL_ROWS.filter((r) => r.introducingPr === 'P3-PR3');
    expect(pr3Rows.length).toBeGreaterThanOrEqual(7);
    for (const row of [4, 5, 7, 8, 9, 11, 12, 17]) {
      const def = getOperationalSignalRow(row);
      expect(def?.introducingPr).toBe('P3-PR3');
      expect(def?.primaryAcceptanceIds.length).toBeGreaterThan(0);
    }
    expect(getOperationalSignalRow(5)?.primaryAcceptanceIds).toEqual(
      expect.arrayContaining(['P3-SIG-05', 'P3-COV-01']),
    );
  });
});