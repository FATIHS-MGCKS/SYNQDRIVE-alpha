const PDI_DEVICE_ID_PARAM = /^[0-9a-f-]{36}$/i;

/** Copy canonical device detail deep-link params from an existing search string. */
export function appendPhysicalDeviceInventoryParamsFromSearch(
  params: URLSearchParams,
  searchSource: string,
): void {
  const src = new URLSearchParams(searchSource);
  const raw = src.get('pdiDeviceId') ?? src.get('physicalDeviceId');
  if (raw && PDI_DEVICE_ID_PARAM.test(raw.trim())) {
    params.set('pdiDeviceId', raw.trim());
  }
  params.delete('physicalDeviceId');
}

export function stripPhysicalDeviceInventoryParams(params: URLSearchParams): void {
  params.delete('pdiDeviceId');
  params.delete('physicalDeviceId');
}

/** Sync `?pdiDeviceId=` on the master URL without dropping other hub query params. */
export function syncPdiDeviceIdInUrl(deviceId: string | null, replace = true): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  params.delete('physicalDeviceId');
  if (deviceId) {
    params.set('pdiDeviceId', deviceId);
  } else {
    params.delete('pdiDeviceId');
  }
  const qs = params.toString();
  const next = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  if (replace) window.history.replaceState(null, '', next);
  else window.history.pushState(null, '', next);
}