/**
 * HM-P4-E — DIMO unchanged regression matrix pin table (inventory + VO-5B wiring guard).
 */
import * as fs from 'fs';
import * as path from 'path';
import {
  HM_P4E_DIMO_INVENTORY_REL_PATHS,
  HM_P4E_PINNED_NPM_SCRIPTS,
  HM_P4E_VO5B_BASH_INVOCATIONS,
  HM_P4E_VO5B_ENV_GATES,
} from './hm-p4e-dimo-regression-matrix.manifest';
import { HM_P3E_PINNED_NPM_SCRIPTS } from './hm-p3e-regression-matrix.manifest';

const backendRoot = path.resolve(__dirname, '../../..');
const packageJson = JSON.parse(
  fs.readFileSync(path.join(backendRoot, 'package.json'), 'utf8'),
) as { scripts?: Record<string, string> };
const vo5bScript = fs.readFileSync(
  path.join(backendRoot, 'scripts/test/vo5b-vehicle-onboarding-postgres-ci.sh'),
  'utf8',
);

describe('HM-P4-E DIMO unchanged regression matrix (unit pin)', () => {
  it('P4E-UNIT-01 pinned npm scripts exist in package.json', () => {
    const scripts = packageJson.scripts ?? {};
    const missing = HM_P4E_PINNED_NPM_SCRIPTS.filter((key) => !scripts[key]);
    expect(missing).toEqual([]);
  });

  it('P4E-UNIT-02 P3-E pin table remains embedded in P4-E superset', () => {
    for (const key of HM_P3E_PINNED_NPM_SCRIPTS) {
      expect(HM_P4E_PINNED_NPM_SCRIPTS).toContain(key);
    }
  });

  it('P4E-UNIT-03 VO-5B CI script exports env gates including P4-E matrix', () => {
    for (const gate of HM_P4E_VO5B_ENV_GATES) {
      expect(vo5bScript).toMatch(new RegExp(`export ${gate}=1`));
    }
    for (const bash of HM_P4E_VO5B_BASH_INVOCATIONS) {
      expect(vo5bScript).toMatch(new RegExp(bash.replace('.', '\\.')));
    }
    expect(vo5bScript).toMatch(/test:high-mobility:p4a-mapping-contract:unit/);
    expect(vo5bScript).toMatch(/test:high-mobility:p4e-dimo-regression-matrix:unit/);
    expect(vo5bScript).toMatch(/test:high-mobility:p4e-dimo-regression-matrix:postgres/);
  });

  it('P4E-UNIT-04 DIMO fence + CH split-table inventory paths remain present', () => {
    for (const rel of HM_P4E_DIMO_INVENTORY_REL_PATHS) {
      expect(fs.existsSync(path.join(backendRoot, rel))).toBe(true);
    }
  });

  it('P4E-UNIT-05 HM ClickHouse history writer uses hm_telemetry_observations only', () => {
    const hmCh = fs.readFileSync(
      path.join(__dirname, 'high-mobility-telemetry-clickhouse-history.service.ts'),
      'utf8',
    );
    expect(hmCh).toMatch(/hm_telemetry_observations/);
    expect(hmCh).not.toMatch(/telemetry_snapshots/);
  });

  it('P4E-UNIT-06 registration path still blocks DIMO_PLUS_HM (P3-E guard preserved)', () => {
    const registration = fs.readFileSync(
      path.join(__dirname, 'high-mobility-registration.service.ts'),
      'utf8',
    );
    expect(registration).toMatch(/hmRecord\.sourceMode !== 'HM_ONLY'/);
  });
});