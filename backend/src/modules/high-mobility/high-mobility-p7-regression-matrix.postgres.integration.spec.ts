/**
 * HM-P7 — P7 manifest smoke on disposable PG gate flag.
 * Gate: `HM_P7_COMMERCIAL_PG=1`.
 */
import { HM_P5_PINNED_NPM_SCRIPTS } from './hm-p5-dimo-parity.manifest';
import { HM_P7_PINNED_NPM_SCRIPTS } from './hm-p7-commercial.manifest';

const run = process.env.HM_P7_COMMERCIAL_PG === '1';

(run ? describe : describe.skip)('HM-P7 regression matrix (postgres smoke)', () => {
  it('P7-PG-SMOKE-01 P7 pins are strict superset of P5', () => {
    expect(HM_P7_PINNED_NPM_SCRIPTS.length).toBeGreaterThan(HM_P5_PINNED_NPM_SCRIPTS.length);
    for (const key of HM_P5_PINNED_NPM_SCRIPTS) {
      expect(HM_P7_PINNED_NPM_SCRIPTS).toContain(key);
    }
    expect(HM_P7_PINNED_NPM_SCRIPTS).toContain('test:high-mobility:p7-commercial:postgres');
  });
});