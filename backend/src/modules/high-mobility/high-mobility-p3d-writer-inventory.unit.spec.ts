/**
 * HM-P3-D — characterize remaining DIMO_PLUS_HM writer surfaces (inventory guard).
 */
import * as fs from 'fs';
import * as path from 'path';

const hmDir = __dirname;

function readLocal(name: string): string {
  return fs.readFileSync(path.join(hmDir, name), 'utf8');
}

describe('HM-P3-D DIMO_PLUS_HM writer inventory', () => {
  it('P3D-UNIT-01 registration path rejects non-HM_ONLY sourceMode', () => {
    const registration = readLocal('high-mobility-registration.service.ts');
    expect(registration).toMatch(/hmRecord\.sourceMode !== 'HM_ONLY'/);
    expect(registration).toMatch(/registerHmOnlyVehicle is only for HM_ONLY/);
  });

  it('P3D-UNIT-02 inventories known operational DIMO_PLUS_HM creation sites (candidate retirement tracking)', () => {
    const activation = readLocal('high-mobility-vehicle-activation.service.ts');
    const fleet = readLocal('high-mobility-fleet.service.ts');
    expect(activation).toMatch(/sourceMode: 'DIMO_PLUS_HM'/);
    expect(fleet).toMatch(/sourceMode = 'DIMO_PLUS_HM'/);
    expect(fleet).toMatch(/async createVehicle/);
  });
});