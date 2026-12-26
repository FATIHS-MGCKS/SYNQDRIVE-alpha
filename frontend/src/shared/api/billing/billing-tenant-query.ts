/** Tenant billing HTTP query scoping (orgId + optional params). SUB-P2-PR-043. */
export function buildBillingTenantQuery(
  orgId?: string,
  params?: Record<string, string | number | undefined>,
): string {
  const search = new URLSearchParams();
  if (orgId) search.set('orgId', orgId);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === '') continue;
      search.set(key, String(value));
    }
  }
  const q = search.toString();
  return q ? `?${q}` : '';
}