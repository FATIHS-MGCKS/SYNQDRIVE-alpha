/**
 * HM-P3-E — regression matrix pin table (inventory + VO-5B wiring guard).
 */
import * as fs from 'fs';
import * as path from 'path';
import {
  HM_P3E_PINNED_NPM_SCRIPTS,
  HM_P3E_VO5B_ENV_GATES,
} from './hm-p3e-regression-matrix.manifest';

const backendRoot = path.resolve(__dirname, '../../..');
const packageJson = JSON.parse(
  fs.readFileSync(path.join(backendRoot, 'package.json'), 'utf8'),
) as { scripts?: Record<string, string> };
const vo5bScript = fs.readFileSync(
  path.join(backendRoot, 'scripts/test/vo5b-vehicle-onboarding-postgres-ci.sh'),
  'utf8',
);

describe('HM-P3-E regression matrix (unit pin)', () => {
  it('P3E-UNIT-01 pinned npm scripts exist in package.json', () => {
    const scripts = packageJson.scripts ?? {};
    const missing = HM_P3E_PINNED_NPM_SCRIPTS.filter((key) => !scripts[key]);
    expect(missing).toEqual([]);
  });

  it('P3E-UNIT-02 VO-5B CI script exports HM P3 env gates including P3D and P3E', () => {
    for (const gate of HM_P3E_VO5B_ENV_GATES) {
      expect(vo5bScript).toMatch(new RegExp(`export ${gate}=1`));
    }
    expect(vo5bScript).toMatch(/test:high-mobility:p3d-legacy-upgrade:postgres/);
    expect(vo5bScript).toMatch(/test:high-mobility:p3e-regression-matrix:postgres/);
  });

  it('P3E-UNIT-03 DIMO source-link FSD fence spec remains present (onboarding-adjacent regression pin)', () => {
    const fence = path.join(
      backendRoot,
      'src/modules/dimo/dimo-source-link-reactivation-fsd-fence.postgres.integration.spec.ts',
    );
    expect(fs.existsSync(fence)).toBe(true);
  });

  it('P3E-UNIT-04 registration path still blocks DIMO_PLUS_HM (extends P3-D inventory)', () => {
    const registration = fs.readFileSync(
      path.join(__dirname, 'high-mobility-registration.service.ts'),
      'utf8',
    );
    expect(registration).toMatch(/hmRecord\.sourceMode !== 'HM_ONLY'/);
  });
});