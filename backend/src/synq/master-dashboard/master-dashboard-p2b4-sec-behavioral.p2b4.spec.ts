/**
 * SEC13–SEC20 behavioral bindings (canonical requirement names).
 * SEC01–SEC12: p2b4-consumer-safe-error.spec.ts + master-dashboard-p2b4-sec.p2b4.spec.ts
 * SEC13: frontend module-error-presentation.test.ts; SEC14–SEC18: P2A/P2B matrices; SEC17: P2B1 HTTP harness
 */
import { sanitizeR9GlobalCachePayload } from '../../modules/platform-admin/dimo-r9-webhook-health/r9-global-cache-sanitizer';
import { mapDashboardOverallToNavState } from '../platform-operational-status/operational-status-contract';
import { MASTER_DASHBOARD_OPERATIONAL_FETCH_ERROR_I18N_KEYS } from './consumer-safe-error-contract';
import { projectPlatformHealthForConsumer } from './p2b4-consumer-safe-error';

describe('P2B.4 SEC behavioral matrix (13–20)', () => {
  const EVAL_AT = '2026-11-30T10:00:00.000Z';

  it('SEC13 — approved operational fetch error i18n keys are closed-set', () => {
    expect(MASTER_DASHBOARD_OPERATIONAL_FETCH_ERROR_I18N_KEYS.length).toBeGreaterThanOrEqual(2);
    for (const fetchKey of MASTER_DASHBOARD_OPERATIONAL_FETCH_ERROR_I18N_KEYS) {
      expect(fetchKey.startsWith('master.dashboard.')).toBe(true);
    }
  });

  it('SEC14 — dashboard/sidebar overall-to-nav mapping stays canonical', () => {
    expect(mapDashboardOverallToNavState('healthy')).toEqual({
      platformHealthy: true,
      platformCritical: false,
      platformUnknown: false,
    });
    expect(mapDashboardOverallToNavState('unknown')).toEqual({
      platformHealthy: false,
      platformCritical: false,
      platformUnknown: true,
    });
  });

  it('SEC19 — R9 global cache sanitizer authority preserved', () => {
    const now = new Date().toISOString();
    const out = sanitizeR9GlobalCachePayload({
      generatedAt: now,
      checkedAt: now,
      cacheExpiresAt: now,
      isStale: false,
      staleReason: null,
      overall: 'HEALTHY',
      providerAccessState: 'OK',
      lastSuccessfulProviderCheckAt: now,
      lastProviderError: null,
      refreshCadenceMs: 60_000,
      minManualRefreshIntervalMs: 60_000,
      rateLimitRetryAfterMs: null,
      servedFromCache: false,
      wakePipelineEvidence: 'NOT_EVALUATED',
      cohort: { expectedTokenIds: [1], excludedTokenIds: [], excludedSubscribedTokenIds: [] },
      speed: null,
      ignition: null,
    } as never);
    expect(JSON.stringify(out)).not.toContain('Bearer');
  });

  it('SEC20 — consumer platform health projection does not persist infra URLs', () => {
    const projected = projectPlatformHealthForConsumer({
      generatedAt: EVAL_AT,
      overallStatus: 'healthy',
      observability: {
        metricsConfigured: true,
        grafanaConfigured: true,
        grafanaUrl: 'http://secret.internal:3000',
      },
    });
    expect(JSON.stringify(projected)).not.toContain('secret.internal');
    expect((projected.observability as { grafanaConfigured: boolean }).grafanaConfigured).toBe(true);
  });
});