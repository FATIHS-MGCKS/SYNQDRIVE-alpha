import {
  providerDiagnosticCode,
  sanitizeR9GlobalCachePayload,
  walkForbiddenPrincipalKeys,
} from './r9-global-cache-sanitizer';
import type { DimoR9WebhookHealthDto } from './dimo-r9-webhook-health.types';

const CANARY = 'Bearer CANARY_R9_TOKEN userId=canary-user email=canary@evil.example';

function minimalPayload(overrides: Partial<DimoR9WebhookHealthDto> = {}): DimoR9WebhookHealthDto {
  const now = new Date().toISOString();
  return {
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
    cohort: {
      expectedTokenIds: [1, 2],
      excludedTokenIds: [3],
      excludedSubscribedTokenIds: [],
    },
    speed: {
      webhookId: 'speed',
      kind: 'speed',
      state: 'HEALTHY',
      healthy: true,
      definition: null,
      subscriberTokenIds: [1],
      expectedSubscriberTokenIds: [1, 2],
      subscriberCount: 1,
      alerts: [],
    },
    ignition: {
      webhookId: 'ignition',
      kind: 'ignition',
      state: 'HEALTHY',
      healthy: true,
      definition: null,
      subscriberTokenIds: [2],
      expectedSubscriberTokenIds: [1, 2],
      subscriberCount: 1,
      alerts: [],
    },
    diagnostics: [],
    ...overrides,
  };
}

describe('r9-global-cache-sanitizer allowlist', () => {
  it('rejects structurally unsafe root keys', () => {
    const unsafe = { ...minimalPayload(), userId: 'drop-me' } as Record<string, unknown>;
    expect(sanitizeR9GlobalCachePayload(unsafe)).toBeNull();
  });

  it('redacts provider exception text to stable diagnostic codes', () => {
    const out = sanitizeR9GlobalCachePayload(
      minimalPayload({
        providerAccessState: 'AUTH_ERROR',
        lastProviderError: {
          state: 'AUTH_ERROR',
          message: CANARY,
          at: new Date().toISOString(),
        },
        diagnostics: [CANARY],
      }),
    );
    expect(out).not.toBeNull();
    expect(out!.lastProviderError?.message).toBe(providerDiagnosticCode('AUTH_ERROR'));
    expect(JSON.stringify(out)).not.toMatch(/CANARY_R9_TOKEN|canary-user|canary@evil/);
    expect(walkForbiddenPrincipalKeys(out)).toEqual([]);
  });

  it('strips canaries from nested provider definition fields', () => {
    const out = sanitizeR9GlobalCachePayload(
      minimalPayload({
        speed: {
          ...minimalPayload().speed,
          definition: {
            id: 'def-1',
            stableId: 'abc',
            displayName: CANARY,
            metricName: 'vss.speed',
            service: null,
            condition: null,
            coolDownPeriod: null,
            status: null,
            failureCount: null,
            triggerSemantics: CANARY,
          },
        },
      }),
    );
    expect(out).not.toBeNull();
    expect(out!.speed.definition?.displayName).toBeNull();
    expect(out!.speed.definition?.triggerSemantics).toBe('DIMO Vehicle Trigger');
    expect(JSON.stringify(out)).not.toMatch(/CANARY_R9_TOKEN|canary@evil/);
  });

  it('preserves cohort token identifiers and operational evaluation fields', () => {
    const out = sanitizeR9GlobalCachePayload(minimalPayload());
    expect(out).not.toBeNull();
    expect(out!.cohort.expectedTokenIds).toEqual([1, 2]);
    expect(out!.overall).toBe('HEALTHY');
    expect(out!.providerAccessState).toBe('OK');
  });
});