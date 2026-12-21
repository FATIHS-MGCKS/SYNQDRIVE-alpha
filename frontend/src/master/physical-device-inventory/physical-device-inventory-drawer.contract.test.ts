import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const dir = dirname(fileURLToPath(import.meta.url));

function read(rel: string): string {
  return readFileSync(resolve(dir, rel), 'utf8');
}

describe('PDI detail drawer contract (PDI-T-601 / PDI-T-602)', () => {
  it('uses DetailDrawer and not the legacy dialog component', () => {
    const drawer = read('./PhysicalDeviceDetailDrawer.tsx');
    const hub = read('./PhysicalDeviceInventoryHub.tsx');
    expect(drawer).toContain('DetailDrawer');
    expect(drawer).toContain('returnFocusRef');
    expect(drawer).toContain('aria-labelledby');
    expect(drawer).toContain('PdiVehicleInstallTypeahead');
    expect(hub).toContain('PhysicalDeviceDetailDrawer');
    expect(hub).not.toContain('PhysicalDeviceDetailDialog');
  });

  it('does not call vehicles.listAll({ limit: 300 }) in PDI master UI', () => {
    const files = [
      './PhysicalDeviceDetailDrawer.tsx',
      './PhysicalDeviceInventoryHub.tsx',
      './PdiVehicleInstallTypeahead.tsx',
    ];
    for (const f of files) {
      expect(read(f)).not.toMatch(/listAll\s*\(\s*\{\s*limit:\s*300\s*\}\s*\)/);
    }
    const typeahead = read('./PdiVehicleInstallTypeahead.tsx');
    expect(typeahead).toContain('vehicleInstallSearch');
  });

  it('localizes audit event kinds via i18n keys', () => {
    const drawer = read('./PhysicalDeviceDetailDrawer.tsx');
    expect(drawer).toContain('master.physicalDeviceInventory.audit.');
    expect(drawer).toContain('pdiAuditEventLabel');
  });
});