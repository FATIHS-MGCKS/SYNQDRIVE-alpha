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