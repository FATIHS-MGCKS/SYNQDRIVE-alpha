/**
 * HM-P5 — DIMO parity extension pin table (P4-E superset + P5 connectivity gates).
 */
import * as fs from 'fs';
import * as path from 'path';
import {
  HM_P5_DIMO_INVENTORY_REL_PATHS,
  HM_P5_PINNED_NPM_SCRIPTS,
  HM_P5_VO5B_BASH_INVOCATIONS,
  HM_P5_VO5B_ENV_GATES,
} from './hm-p5-dimo-parity.manifest';
import { HM_P4E_PINNED_NPM_SCRIPTS } from './hm-p4e-dimo-regression-matrix.manifest';

const backendRoot = path.resolve(__dirname, '../../..');
const packageJson = JSON.parse(
  fs.readFileSync(path.join(backendRoot, 'package.json'), 'utf8'),
) as { scripts?: Record<string, string> };
const vo5bScript = fs.readFileSync(
  path.join(backendRoot, 'scripts/test/vo5b-vehicle-onboarding-postgres-ci.sh'),
  'utf8',
);

describe('HM-P5 DIMO parity extension (unit pin)', () => {
  it('P5-PARITY-UNIT-01 pinned npm scripts exist', () => {
    const scripts = packageJson.scripts ?? {};
    const missing = HM_P5_PINNED_NPM_SCRIPTS.filter((key) => !scripts[key]);
    expect(missing).toEqual([]);
  });

  it('P5-PARITY-UNIT-02 embeds full P4-E pin table', () => {
    for (const key of HM_P4E_PINNED_NPM_SCRIPTS) {
      expect(HM_P5_PINNED_NPM_SCRIPTS).toContain(key);
    }
  });

  it('P5-PARITY-UNIT-03 VO-5B exports P5 connectivity PG gate', () => {
    for (const gate of HM_P5_VO5B_ENV_GATES) {
      expect(vo5bScript).toMatch(new RegExp(`export ${gate}=1`));
    }
    for (const bash of HM_P5_VO5B_BASH_INVOCATIONS) {
      expect(vo5bScript).toMatch(new RegExp(bash.replace('.', '\\.')));
    }
    expect(vo5bScript).toMatch(/test:high-mobility:p5-connectivity:postgres/);
    expect(vo5bScript).toMatch(/test:high-mobility:p5-dimo-parity:unit/);
  });

  it('P5-PARITY-UNIT-04 inventory paths remain present', () => {
    for (const rel of HM_P5_DIMO_INVENTORY_REL_PATHS) {
      expect(fs.existsSync(path.join(backendRoot, rel))).toBe(true);
    }
  });
});