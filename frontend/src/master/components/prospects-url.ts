const PROSPECT_ID_PARAM = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidProspectId(value: string | null | undefined): boolean {
  if (!value) return false;
  return PROSPECT_ID_PARAM.test(value.trim());
}

export function readRawProspectIdFromSearch(search: string): string | null {
  const raw = new URLSearchParams(search).get('prospectId');
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function readProspectDetailModeDrawer(search: string): boolean {
  return new URLSearchParams(search).get('detailMode') === 'drawer';
}

/** Copy prospect deep-link params from an existing search string (master nav preserve). */
export function appendProspectsParamsFromSearch(
  params: URLSearchParams,
  searchSource: string,
): void {
  const src = new URLSearchParams(searchSource);
  const raw = src.get('prospectId');
  if (raw && isValidProspectId(raw)) {
    params.set('prospectId', raw.trim());
  }
  if (src.get('detailMode') === 'drawer') {
    params.set('detailMode', 'drawer');
  }
}

export function stripProspectsNavParams(params: URLSearchParams): void {
  params.delete('prospectId');
  params.delete('detailMode');
}

/** Sync `?prospectId=` (+ optional `detailMode=drawer`) without dropping other query params. */
export function syncProspectIdInUrl(
  prospectId: string | null,
  opts?: { detailModeDrawer?: boolean; replace?: boolean },
): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  if (!params.get('view')) {
    params.set('view', 'prospects');
  }
  params.delete('detailMode');
  if (prospectId && isValidProspectId(prospectId)) {
    params.set('prospectId', prospectId.trim());
    if (opts?.detailModeDrawer) {
      params.set('detailMode', 'drawer');
    }
  } else {
    params.delete('prospectId');
  }
  const qs = params.toString();
  const next = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  const replace = opts?.replace ?? false;
  if (replace) window.history.replaceState(null, '', next);
  else window.history.pushState(null, '', next);
}