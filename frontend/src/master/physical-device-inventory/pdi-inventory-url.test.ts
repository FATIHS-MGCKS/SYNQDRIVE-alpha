// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { buildMasterNavSearch } from '../navigation/master-nav-url';
import { syncPdiDeviceIdInUrl } from './pdi-inventory-url';

const SAMPLE_DEVICE_ID = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

describe('syncPdiDeviceIdInUrl', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/master?view=device-inventory');
  });

  it('sets canonical pdiDeviceId without dropping view param', () => {
    window.history.replaceState(null, '', '/master?view=device-inventory&status=AVAILABLE');
    syncPdiDeviceIdInUrl(SAMPLE_DEVICE_ID);
    const params = new URLSearchParams(window.location.search);
    expect(params.get('view')).toBe('device-inventory');
    expect(params.get('status')).toBe('AVAILABLE');
    expect(params.get('pdiDeviceId')).toBe(SAMPLE_DEVICE_ID);
    expect(params.get('physicalDeviceId')).toBeNull();
  });

  it('preserves pdiDeviceId when Master nav normalizes device-inventory URL', () => {
    const source = `?view=device-inventory&pdiDeviceId=${SAMPLE_DEVICE_ID}&status=AVAILABLE`;
    window.history.replaceState(null, '', `/master${source}`);
    const qs = buildMasterNavSearch({ view: 'device-inventory' }, true, source);
    const params = new URLSearchParams(qs.replace(/^\?/, ''));
    expect(params.get('view')).toBe('device-inventory');
    expect(params.get('pdiDeviceId')).toBe(SAMPLE_DEVICE_ID);
    expect(params.get('physicalDeviceId')).toBeNull();
  });

  it('migrates legacy physicalDeviceId to pdiDeviceId in nav search', () => {
    const source = `?view=device-inventory&physicalDeviceId=${SAMPLE_DEVICE_ID}`;
    const qs = buildMasterNavSearch({ view: 'device-inventory' }, true, source);
    const params = new URLSearchParams(qs.replace(/^\?/, ''));
    expect(params.get('pdiDeviceId')).toBe(SAMPLE_DEVICE_ID);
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