/**
 * HM-P5 — disposable PG smoke for DIMO parity extension gate.
 * Gate: `HM_P5_CONNECTIVITY_PG=1` (shared with connectivity PG harness).
 */
import { HM_P5_PINNED_NPM_SCRIPTS } from './hm-p5-dimo-parity.manifest';
import { HM_P4E_PINNED_NPM_SCRIPTS } from './hm-p4e-dimo-regression-matrix.manifest';

const run = process.env.HM_P5_CONNECTIVITY_PG === '1';

(run ? describe : describe.skip)('HM-P5 DIMO parity extension (PostgreSQL smoke)', () => {
  it('P5-PARITY-PG-01 pin table is strict superset of P4-E', () => {
    expect(HM_P5_PINNED_NPM_SCRIPTS.length).toBeGreaterThan(HM_P4E_PINNED_NPM_SCRIPTS.length);
    for (const key of HM_P4E_PINNED_NPM_SCRIPTS) {
      expect(HM_P5_PINNED_NPM_SCRIPTS).toContain(key);
    }
    expect(HM_P5_PINNED_NPM_SCRIPTS).toContain('test:high-mobility:p5-connectivity:unit');
  });
});