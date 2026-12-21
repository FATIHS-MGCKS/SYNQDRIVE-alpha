// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { syncPdiDeviceIdInUrl } from './pdi-inventory-url';

describe('syncPdiDeviceIdInUrl', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/master?view=device-inventory');
  });

  it('sets canonical pdiDeviceId without dropping view param', () => {
    window.history.replaceState(null, '', '/master?view=device-inventory&status=AVAILABLE');
    syncPdiDeviceIdInUrl('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
    const params = new URLSearchParams(window.location.search);
    expect(params.get('view')).toBe('device-inventory');
    expect(params.get('status')).toBe('AVAILABLE');
    expect(params.get('pdiDeviceId')).toBe('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
    expect(params.get('physicalDeviceId')).toBeNull();
  });

  it('removes pdiDeviceId when drawer closes', () => {
    window.history.replaceState(
      null,
      '',
      '/master?view=device-inventory&pdiDeviceId=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    );
    syncPdiDeviceIdInUrl(null);
    const params = new URLSearchParams(window.location.search);
    expect(params.get('pdiDeviceId')).toBeNull();
    expect(params.get('view')).toBe('device-inventory');
  });
});