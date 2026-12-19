/**
 * HM-P7 — regression matrix pin table (P5 superset + commercial / webhook / fixture gates).
 */
import * as fs from 'fs';
import * as path from 'path';
import {
  HM_P7_PINNED_NPM_SCRIPTS,
  HM_P7_VO5B_BASH_INVOCATIONS,
  HM_P7_VO5B_ENV_GATES,
} from './hm-p7-commercial.manifest';
import { HM_P5_PINNED_NPM_SCRIPTS } from './hm-p5-dimo-parity.manifest';

const backendRoot = path.resolve(__dirname, '../../..');
const packageJson = JSON.parse(
  fs.readFileSync(path.join(backendRoot, 'package.json'), 'utf8'),
) as { scripts?: Record<string, string> };
const vo5bScript = fs.readFileSync(
  path.join(backendRoot, 'scripts/test/vo5b-vehicle-onboarding-postgres-ci.sh'),
  'utf8',
);

describe('HM-P7 commercial regression matrix (unit pin)', () => {
  it('P7-UNIT-01 pinned npm scripts exist in package.json', () => {
    const scripts = packageJson.scripts ?? {};
    const missing = HM_P7_PINNED_NPM_SCRIPTS.filter((key) => !scripts[key]);
    expect(missing).toEqual([]);
  });

  it('P7-UNIT-02 superset of HM-P5 pinned scripts', () => {
    for (const key of HM_P5_PINNED_NPM_SCRIPTS) {
      expect(HM_P7_PINNED_NPM_SCRIPTS).toContain(key);
    }
    expect(HM_P7_PINNED_NPM_SCRIPTS.length).toBeGreaterThan(HM_P5_PINNED_NPM_SCRIPTS.length);
  });

  it('P7-UNIT-03 VO-5B CI exports P7 env gates and runs commercial + webhook legs', () => {
    for (const gate of HM_P7_VO5B_ENV_GATES) {
      expect(vo5bScript).toMatch(new RegExp(`export ${gate}=1`));
    }
    for (const inv of HM_P7_VO5B_BASH_INVOCATIONS) {
      expect(vo5bScript).toContain(inv);
    }
  });

  it('P7-UNIT-04 Playwright connected-vehicles hub spec present (F-020)', () => {
    const spec = path.join(
      backendRoot,
      '../frontend/e2e/master-connected-vehicles-hub-p7.spec.ts',
    );
    expect(fs.existsSync(spec)).toBe(true);
  });

  it('P7-UNIT-05 credentialed harness doc present (F-013)', () => {
    const doc = path.join(
      backendRoot,
      '../architecture/high-mobility/evidence/HM_P7_CREDENTIALED_HARNESS_GATE.md',
    );
    expect(fs.existsSync(doc)).toBe(true);
  });
});