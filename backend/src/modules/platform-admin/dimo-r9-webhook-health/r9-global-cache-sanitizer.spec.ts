import { R9_IGNITION_ID, R9_SPEED_ID, r9DefinitionStableId } from './dimo-r9-webhook-health.evaluator';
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
      webhookId: R9_SPEED_ID,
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
      webhookId: R9_IGNITION_ID,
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

  it('rejects invalid generatedAt instead of manufacturing timestamps', () => {
    expect(sanitizeR9GlobalCachePayload(minimalPayload({ generatedAt: 'not-a-date' }))).toBeNull();
  });

  it('rejects malformed HEALTHY operational evidence', () => {
    expect(
      sanitizeR9GlobalCachePayload(
        minimalPayload({
          overall: 'HEALTHY',
          providerAccessState: 'OK',
          speed: { ...minimalPayload().speed, healthy: false, state: 'DEGRADED' },
        }),
      ),
    ).toBeNull();
    expect(
      sanitizeR9GlobalCachePayload(
        minimalPayload({
          overall: 'HEALTHY',
          speed: { ...minimalPayload().speed, webhookId: 'not-a-uuid' },
        }),
      ),
    ).toBeNull();
  });

  it('rejects unknown sensitive diagnostic lines', () => {
    expect(sanitizeR9GlobalCachePayload(minimalPayload({ diagnostics: [CANARY] }))).toBeNull();
  });

  it('redacts provider exception text to stable diagnostic codes', () => {
    const out = sanitizeR9GlobalCachePayload(
      minimalPayload({
        overall: 'DEGRADED',
        providerAccessState: 'AUTH_ERROR',
        speed: { ...minimalPayload().speed, healthy: false, state: 'UNKNOWN' },
        ignition: { ...minimalPayload().ignition, healthy: false, state: 'UNKNOWN' },
        lastProviderError: {
          state: 'AUTH_ERROR',
          message: CANARY,
          at: new Date().toISOString(),
        },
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
        overall: 'DEGRADED',
        speed: {
          ...minimalPayload().speed,
          healthy: false,
          state: 'DEGRADED',
          definition: {
            id: R9_SPEED_ID,
            stableId: r9DefinitionStableId(R9_SPEED_ID),
            displayName: CANARY,
            metricName: 'vss.speed',
            service: 'signals',
            condition: 'valueNumber > 3',
            coolDownPeriod: 30,
            status: 'enabled',
            failureCount: null,
            triggerSemantics: 'Geschwindigkeit > 3 km/h (R9 Wake)',
          },
        },
      }),
    );
    expect(out).not.toBeNull();
    expect(out!.speed.definition?.displayName).toBeNull();
    expect(JSON.stringify(out)).not.toMatch(/CANARY_R9_TOKEN|canary@evil/);
  });

  it('preserves cohort token identifiers and operational evaluation fields', () => {
    const out = sanitizeR9GlobalCachePayload(minimalPayload());
    expect(out).not.toBeNull();
    expect(out!.cohort.expectedTokenIds).toEqual([1, 2]);
    expect(out!.overall).toBe('HEALTHY');
    expect(out!.providerAccessState).toBe('OK');
  });

  it('rejects non-authoritative alert codes and arbitrary alert fields', () => {
    const out = sanitizeR9GlobalCachePayload(
      minimalPayload({
        overall: 'DEGRADED',
        speed: {
          ...minimalPayload().speed,
          healthy: false,
          state: 'DEGRADED',
          alerts: [{ code: 'CANARY_SECRET_CODE', severity: 'HIGH', field: 'userId' }],
        },
      }),
    );
    expect(out).not.toBeNull();
    expect(out!.speed.alerts).toEqual([]);
  });

  it('rejects stableId not matching authoritative derivation', () => {
    const out = sanitizeR9GlobalCachePayload(
      minimalPayload({
        overall: 'DEGRADED',
        speed: {
          ...minimalPayload().speed,
          healthy: false,
          state: 'DEGRADED',
          definition: {
            id: R9_SPEED_ID,
            stableId: '000000000000',
            displayName: 'SynqDrive R9 Speed Wake',
            metricName: 'vss.speed',
            service: 'signals',
            condition: 'valueNumber > 3',
            coolDownPeriod: 30,
            status: 'enabled',
            failureCount: null,
            triggerSemantics: 'Geschwindigkeit > 3 km/h (R9 Wake)',
          },
        },
      }),
    );
    expect(out).toBeNull();
    expect(r9DefinitionStableId(R9_SPEED_ID)).not.toBe('000000000000');
  });
});