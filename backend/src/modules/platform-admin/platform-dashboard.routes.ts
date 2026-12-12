/** Master Admin platform-dashboard HTTP route segments (relative to `/admin`). */
export const PLATFORM_DASHBOARD_HTTP_ROUTES = {
  operationalLegacy: 'dashboard/operational',
  readModelV2Envelope: 'dashboard/read-model/v2/envelope',
} as const;

export const PLATFORM_DASHBOARD_API_PATHS = {
  operationalLegacy: `/api/v1/admin/${PLATFORM_DASHBOARD_HTTP_ROUTES.operationalLegacy}`,
  readModelV2Envelope: `/api/v1/admin/${PLATFORM_DASHBOARD_HTTP_ROUTES.readModelV2Envelope}`,
} as const;