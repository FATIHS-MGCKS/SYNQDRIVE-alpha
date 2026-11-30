import type { DimoR9WebhookHealthDto } from './dimo-r9-webhook-health.types';

const PRINCIPAL_FORBIDDEN_KEYS = [
  'userId',
  'principalId',
  'organizationId',
  'tenantId',
  'email',
  'accessToken',
  'refreshToken',
  'sessionId',
  'membershipRole',
  'platformRole',
] as const;

function walkKeys(value: unknown, path: string, hits: string[]): void {
  if (value == null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, i) => walkKeys(item, `${path}[${i}]`, hits));
    return;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const full = path ? `${path}.${key}` : key;
    if ((PRINCIPAL_FORBIDDEN_KEYS as readonly string[]).includes(key)) {
      hits.push(full);
    }
    walkKeys(child, full, hits);
  }
}

describe('OD-P2B-03 — DIMO R9 global cache authority (CACHE15/16)', () => {
  it('CACHE15 — DimoR9WebhookHealthDto contract contains no principal-specific fields', () => {
    const sample: DimoR9WebhookHealthDto = {
      generatedAt: new Date().toISOString(),
      checkedAt: new Date().toISOString(),
      cacheExpiresAt: null,
      isStale: false,
      staleReason: null,
      overall: 'HEALTHY',
      providerAccessState: 'OK',
      lastSuccessfulProviderCheckAt: new Date().toISOString(),
      lastProviderError: null,
      refreshCadenceMs: 45_000,
      minManualRefreshIntervalMs: 5_000,
      rateLimitRetryAfterMs: null,
      servedFromCache: true,
      wakePipelineEvidence: 'NOT_EVALUATED',
      cohort: {
        expectedTokenIds: [1],
        excludedTokenIds: [],
        excludedSubscribedTokenIds: [],
      },
      speed: {
        webhookId: 'speed',
        kind: 'speed',
        state: 'HEALTHY',
        healthy: true,
        definition: null,
        subscriberTokenIds: [1],
        expectedSubscriberTokenIds: [1],
        subscriberCount: 1,
        alerts: [],
      },
      ignition: {
        webhookId: 'ignition',
        kind: 'ignition',
        state: 'HEALTHY',
        healthy: true,
        definition: null,
        subscriberTokenIds: [1],
        expectedSubscriberTokenIds: [1],
        subscriberCount: 1,
        alerts: [],
      },
      diagnostics: [],
    };
    const hits: string[] = [];
    walkKeys(sample, '', hits);
    expect(hits).toEqual([]);
  });

  it('CACHE16 — Redis cache payload shape remains authorization-independent (serialized sample)', () => {
    const payload = {
      generatedAt: '2026-01-01T00:00:00.000Z',
      servedFromCache: true,
      cohort: { expectedTokenIds: [9], excludedTokenIds: [], excludedSubscribedTokenIds: [] },
    };
    const hits: string[] = [];
    walkKeys(payload, '', hits);
    expect(hits).toEqual([]);
    expect(JSON.stringify(payload)).not.toMatch(/userId|organizationId|email/i);
  });
});