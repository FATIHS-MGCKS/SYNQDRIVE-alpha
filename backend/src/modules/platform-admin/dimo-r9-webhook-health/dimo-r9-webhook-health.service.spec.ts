import { Test } from '@nestjs/testing';
import dimoR9WebhookHealthConfig from '@config/dimo-r9-webhook-health.config';
import { DimoTriggersService } from '../../dimo/dimo-triggers.service';
import { RedisDistributedLockService } from '@shared/redis/redis-distributed-lock.service';
import { RedisService } from '@shared/redis/redis.service';
import { DimoR9WebhookHealthService } from './dimo-r9-webhook-health.service';
import { R9_IGNITION_ID, R9_SPEED_ID } from './dimo-r9-webhook-health.evaluator';
import { providerDiagnosticCode } from './r9-global-cache-sanitizer';
import * as r9Sanitizer from './r9-global-cache-sanitizer';

const speedWebhook = {
  id: R9_SPEED_ID,
  displayName: 'SynqDrive R9 Speed Wake',
  service: 'signals',
  metricName: 'vss.speed',
  condition: 'valueNumber > 3',
  coolDownPeriod: 30,
  status: 'enabled',
  failureCount: 0,
};

const ignitionWebhook = {
  id: R9_IGNITION_ID,
  displayName: 'SynqDrive R9 Ignition Wake',
  service: 'signals',
  metricName: 'vss.isIgnitionOn',
  condition: 'valueNumber == 1',
  coolDownPeriod: 30,
  status: 'enabled',
  failureCount: 0,
};

const cohortSubs = [
  { assetDID: 'did:erc721:137:0xabc:186946' },
  { assetDID: 'did:erc721:137:0xabc:187361' },
  { assetDID: 'did:erc721:137:0xabc:187784' },
  { assetDID: 'did:erc721:137:0xabc:192922' },
];

const baseConfig = {
  cacheTtlMs: 45_000,
  minProviderFetchIntervalMs: 60_000,
  staleAfterMs: 300_000,
  authorizedCohortTokenIds: [186946, 187361, 187784, 192922],
  excludedTokenIds: [187336, 190497],
  cohortConfigValid: true,
  cohortConfigErrors: [] as string[],
  redisCacheKey: 'test:cache',
  redisLockKey: 'test:lock',
  redisLastFetchKey: 'test:last',
  redisLockTtlMs: 25_000,
  lockContentionWaitMs: 500,
};

describe('DimoR9WebhookHealthService', () => {
  let service: DimoR9WebhookHealthService;
  let triggers: {
    listWebhooksDetailed: jest.Mock;
    getWebhookSubscriberEntries: jest.Mock;
  };

  beforeEach(async () => {
    triggers = {
      listWebhooksDetailed: jest.fn(),
      getWebhookSubscriberEntries: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        DimoR9WebhookHealthService,
        {
          provide: DimoTriggersService,
          useValue: triggers,
        },
        {
          provide: dimoR9WebhookHealthConfig.KEY,
          useValue: baseConfig,
        },
      ],
    }).compile();

    service = moduleRef.get(DimoR9WebhookHealthService);
  });

  it('returns HEALTHY when both definitions enabled with zero failures and cohort matches', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockImplementation(async () => ({
      entries: cohortSubs,
      error: null,
    }));

    const res = await service.getHealth({ forceRefresh: true });
    expect(res.overall).toBe('HEALTHY');
    expect(res.speed.healthy).toBe(true);
    expect(res.ignition.healthy).toBe(true);
    expect(res.lastSuccessfulProviderCheckAt).not.toBeNull();
    expect(res.wakePipelineEvidence).toBe('NOT_EVALUATED');
    expect(JSON.stringify(res)).not.toMatch(/Bearer|privateKey|DIMO_PRIVATE/i);
  });

  it('flags CRITICAL when speed status is failed', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [{ ...speedWebhook, status: 'failed' }, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });

    const res = await service.getHealth({ forceRefresh: true });
    expect(res.speed.state).toBe('CRITICAL');
    expect(res.lastSuccessfulProviderCheckAt).toBeNull();
    expect(res.speed.alerts.some((a) => a.code === 'STATUS_NOT_ENABLED')).toBe(true);
  });

  it('flags failure count increase', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [{ ...speedWebhook, failureCount: 2 }, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });

    const res = await service.getHealth({ forceRefresh: true });
    expect(res.speed.alerts.some((a) => a.code === 'FAILURE_COUNT_NONZERO')).toBe(true);
    expect(res.lastSuccessfulProviderCheckAt).toBeNull();
  });

  it('detects excluded vehicle subscribed', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({
      entries: [...cohortSubs, { assetDID: 'did:erc721:137:0xabc:187336' }],
      error: null,
    });

    const res = await service.getHealth({ forceRefresh: true });
    expect(res.cohort.excludedSubscribedTokenIds).toContain(187336);
    expect(res.speed.state).toBe('CRITICAL');
  });

  it('returns UNKNOWN when DIMO list fails', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [],
      error: { code: 'DIMO_API_UNAVAILABLE', message: 'network' },
    });

    const res = await service.getHealth({ forceRefresh: true });
    expect(res.providerAccessState).toBe('UNAVAILABLE');
    expect(res.overall).toBe('UNKNOWN');
    expect(res.lastSuccessfulProviderCheckAt).toBeNull();
  });

  it('handles ignition subscriber GET failure symmetrically to speed', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockImplementation(async (id: string) => {
      if (id === R9_IGNITION_ID) {
        return { entries: null, error: { code: 'DIMO_API_UNAVAILABLE', message: 'ignition 503', httpStatus: 503 } };
      }
      return { entries: cohortSubs, error: null };
    });

    const res = await service.getHealth({ forceRefresh: true });
    expect(res.providerAccessState).toBe('PROVIDER_5XX');
    expect(res.ignition.state).toBe('UNKNOWN');
    expect(res.ignition.healthy).toBe(false);
    expect(res.speed.state).toBe('HEALTHY');
    expect(res.lastSuccessfulProviderCheckAt).toBeNull();
    expect(res.lastProviderError?.message).toBe(providerDiagnosticCode('PROVIDER_5XX'));
    expect(res.overall).not.toBe('HEALTHY');
  });

  it('handles speed subscriber GET failure with provider state and channel alerts', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockImplementation(async (id: string) => {
      if (id === R9_SPEED_ID) {
        return { entries: null, error: { code: 'DIMO_API_UNAVAILABLE', message: 'speed 401', httpStatus: 401 } };
      }
      return { entries: cohortSubs, error: null };
    });

    const res = await service.getHealth({ forceRefresh: true });
    expect(res.providerAccessState).toBe('AUTH_ERROR');
    expect(res.speed.state).toBe('UNKNOWN');
    expect(res.lastProviderError?.message).toBe(providerDiagnosticCode('AUTH_ERROR'));
    expect(res.overall).not.toBe('HEALTHY');
  });

  it('enforces manual refresh rate limit (served stale cache when available)', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });

    await service.getHealth({ forceRefresh: true });
    const second = await service.getHealth({ forceRefresh: true });
    expect(second.rateLimitRetryAfterMs).not.toBeNull();
    expect(second.servedFromCache).toBe(true);
    expect(triggers.listWebhooksDetailed).toHaveBeenCalledTimes(1);
  });

  it('uses in-memory cache on second call without refresh', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });

    await service.getHealth({ forceRefresh: true });
    triggers.listWebhooksDetailed.mockClear();
    const cached = await service.getHealth();
    expect(cached.servedFromCache).toBe(true);
    expect(triggers.listWebhooksDetailed).not.toHaveBeenCalled();
  });

  it('marks aged cache as STALE and not HEALTHY', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });

    const fresh = await service.getHealth({ forceRefresh: true });
    const oldCheckedAt = new Date(Date.now() - 400_000).toISOString();
    const staleSnapshot = { ...fresh, checkedAt: oldCheckedAt, overall: 'HEALTHY' as const };

    const applied = service.applyFreshnessPolicy(staleSnapshot, Date.now());
    expect(applied.isStale).toBe(true);
    expect(applied.overall).toBe('STALE');
    expect(applied.speed.healthy).toBe(false);
  });

  it('rate-limited refresh still applies stale policy to cached payload', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });

    await service.getHealth({ forceRefresh: true });
    const mem = (service as unknown as { memoryCache: { payload: { checkedAt: string } } }).memoryCache;
    mem.payload.checkedAt = new Date(Date.now() - 400_000).toISOString();

    const second = await service.getHealth({ forceRefresh: true });
    expect(second.isStale).toBe(true);
    expect(second.overall).not.toBe('HEALTHY');
  });

  it('surfaces invalid cohort configuration without implying health', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        DimoR9WebhookHealthService,
        { provide: DimoTriggersService, useValue: triggers },
        {
          provide: dimoR9WebhookHealthConfig.KEY,
          useValue: {
            ...baseConfig,
            cohortConfigValid: false,
            cohortConfigErrors: ['INVALID_AUTHORIZED_COHORT_TOKEN_IDS'],
          },
        },
      ],
    }).compile();
    const invalidService = moduleRef.get(DimoR9WebhookHealthService);

    const res = await invalidService.getHealth({ forceRefresh: true });
    expect(triggers.listWebhooksDetailed).not.toHaveBeenCalled();
    expect(res.overall).toBe('NOT_CONFIGURED');
    expect(res.providerAccessState).toBe('NOT_CONFIGURED');
    expect(res.speed.alerts.some((a) => a.code === 'INVALID_COHORT_CONFIG')).toBe(true);
  });
});

describe('DimoR9WebhookHealthService distributed lock', () => {
  let triggers: {
    listWebhooksDetailed: jest.Mock;
    getWebhookSubscriberEntries: jest.Mock;
  };
  let redisGet: jest.Mock;
  let redisSetex: jest.Mock;
  let lockAcquire: jest.Mock;
  let lockRelease: jest.Mock;

  beforeEach(() => {
    triggers = {
      listWebhooksDetailed: jest.fn().mockResolvedValue({
        webhooks: [speedWebhook, ignitionWebhook],
        error: null,
      }),
      getWebhookSubscriberEntries: jest.fn().mockResolvedValue({ entries: cohortSubs, error: null }),
    };
    redisGet = jest.fn().mockResolvedValue(null);
    redisSetex = jest.fn().mockResolvedValue('OK');
    lockAcquire = jest.fn();
    lockRelease = jest.fn().mockResolvedValue(true);
  });

  async function createService() {
    const moduleRef = await Test.createTestingModule({
      providers: [
        DimoR9WebhookHealthService,
        { provide: DimoTriggersService, useValue: triggers },
        { provide: dimoR9WebhookHealthConfig.KEY, useValue: { ...baseConfig, lockContentionWaitMs: 200 } },
        {
          provide: RedisService,
          useValue: {
            get: redisGet,
            setex: redisSetex,
            set: jest.fn(),
          },
        },
        {
          provide: RedisDistributedLockService,
          useValue: {
            acquire: lockAcquire,
            release: lockRelease,
          },
        },
      ],
    }).compile();
    return moduleRef.get(DimoR9WebhookHealthService);
  }

  it('releases lock with ownership token after successful fetch', async () => {
    const handle = { key: 'test:lock', token: 'token-a', acquiredAt: new Date() };
    lockAcquire.mockResolvedValue({ acquired: true, handle });

    const service = await createService();
    await service.getHealth({ forceRefresh: true });

    expect(lockAcquire).toHaveBeenCalledWith('test:lock', 25_000);
    expect(lockRelease).toHaveBeenCalledWith(handle);
    expect(triggers.listWebhooksDetailed).toHaveBeenCalledTimes(1);
  });

  it('waits for peer cache when lock is contended', async () => {
    lockAcquire.mockResolvedValue({ acquired: false, reason: 'contended' });
    const peerPayload = {
      generatedAt: new Date().toISOString(),
      checkedAt: new Date().toISOString(),
      cacheExpiresAt: null,
      isStale: false,
      staleReason: null,
      overall: 'HEALTHY',
      providerAccessState: 'OK',
      lastSuccessfulProviderCheckAt: new Date().toISOString(),
      lastProviderError: null,
      refreshCadenceMs: 60_000,
      minManualRefreshIntervalMs: 60_000,
      rateLimitRetryAfterMs: null,
      servedFromCache: false,
      wakePipelineEvidence: 'NOT_EVALUATED',
      cohort: { expectedTokenIds: [], excludedTokenIds: [], excludedSubscribedTokenIds: [] },
      speed: {
        webhookId: R9_SPEED_ID,
        kind: 'speed',
        state: 'HEALTHY',
        healthy: true,
        definition: null,
        subscriberTokenIds: [],
        expectedSubscriberTokenIds: [],
        subscriberCount: 0,
        alerts: [],
      },
      ignition: {
        webhookId: R9_IGNITION_ID,
        kind: 'ignition',
        state: 'HEALTHY',
        healthy: true,
        definition: null,
        subscriberTokenIds: [],
        expectedSubscriberTokenIds: [],
        subscriberCount: 0,
        alerts: [],
      },
      diagnostics: [],
    };

    redisGet.mockImplementation(async (key: string) => {
      if (key === 'test:cache') return JSON.stringify(peerPayload);
      return null;
    });

    const service = await createService();
    const res = await service.getHealth({ forceRefresh: true });

    expect(lockRelease).not.toHaveBeenCalled();
    expect(triggers.listWebhooksDetailed).not.toHaveBeenCalled();
    expect(res.servedFromCache).toBe(true);
    expect(res.overall).toBe('HEALTHY');
  });

  it('does not delete lock without acquiring (contended, no cache)', async () => {
    lockAcquire.mockResolvedValue({ acquired: false, reason: 'contended' });
    redisGet.mockResolvedValue(null);

    const service = await createService();
    const res = await service.getHealth({ forceRefresh: true });

    expect(lockRelease).not.toHaveBeenCalled();
    expect(triggers.listWebhooksDetailed).not.toHaveBeenCalled();
    expect(['UNKNOWN', 'STALE']).toContain(res.overall);
    expect(res.diagnostics.some((d) => d.includes('Replica'))).toBe(true);
  });
});

describe('P2B.3 TIME24 — R9 cache, provider state and distributed lock contracts preserved', () => {
  it('TIME24 lock acquire/release with ownership handle, redis+memory cache, provider-state classification; composer does not depend on R9', async () => {
    const triggers = {
      listWebhooksDetailed: jest.fn().mockResolvedValue({ webhooks: [speedWebhook, ignitionWebhook], error: null }),
      getWebhookSubscriberEntries: jest.fn().mockResolvedValue({ entries: cohortSubs, error: null }),
    };
    const handle = { key: 'test:lock', token: 'time24-token', acquiredAt: new Date() };
    const lock = {
      acquire: jest.fn().mockResolvedValue({ acquired: true, handle }),
      release: jest.fn().mockResolvedValue(true),
    };
    const redis = { get: jest.fn().mockResolvedValue(null), setex: jest.fn().mockResolvedValue('OK'), set: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [
        DimoR9WebhookHealthService,
        { provide: DimoTriggersService, useValue: triggers },
        { provide: dimoR9WebhookHealthConfig.KEY, useValue: baseConfig },
        { provide: RedisService, useValue: redis },
        { provide: RedisDistributedLockService, useValue: lock },
      ],
    }).compile();
    const service = moduleRef.get(DimoR9WebhookHealthService);

    const fresh = await service.getHealth({ forceRefresh: true });
    expect(fresh.overall).toBe('HEALTHY');
    expect(fresh.providerAccessState).toBe('OK');
    expect(fresh.servedFromCache).toBe(false);
    expect(lock.acquire).toHaveBeenCalledWith('test:lock', 25_000);
    expect(lock.release).toHaveBeenCalledWith(handle);
    const cacheWrite = redis.setex.mock.calls.find((c) => c[0] === 'test:cache');
    expect(cacheWrite).toBeDefined();
    expect(cacheWrite?.[1]).toBe(Math.ceil(baseConfig.cacheTtlMs / 1000));
    expect(JSON.parse(String(cacheWrite?.[2])).overall).toBe('HEALTHY');

    const cached = await service.getHealth();
    expect(cached.servedFromCache).toBe(true);
    expect(triggers.listWebhooksDetailed).toHaveBeenCalledTimes(1);
    expect(lock.acquire).toHaveBeenCalledTimes(1);

    triggers.getWebhookSubscriberEntries.mockResolvedValue({
      entries: null,
      error: { code: 'DIMO_API_UNAVAILABLE', message: 'unauthorized', httpStatus: 401 },
    });
    const freshModule = await Test.createTestingModule({
      providers: [
        DimoR9WebhookHealthService,
        { provide: DimoTriggersService, useValue: triggers },
        { provide: dimoR9WebhookHealthConfig.KEY, useValue: baseConfig },
      ],
    }).compile();
    const failed = await freshModule.get(DimoR9WebhookHealthService).getHealth({ forceRefresh: true });
    expect(failed.providerAccessState).toBe('AUTH_ERROR');
    expect(failed.overall).not.toBe('HEALTHY');

    const { PlatformDashboardService } = await import('../platform-dashboard.service');
    const paramtypes: unknown[] = Reflect.getMetadata('design:paramtypes', PlatformDashboardService) ?? [];
    expect(paramtypes).not.toContain(DimoR9WebhookHealthService);
    expect(paramtypes).not.toContain(RedisDistributedLockService);
    expect(paramtypes).not.toContain(RedisService);
  });
});

describe('OD-P2B-03 — DimoR9WebhookHealthService global cache authority (CACHE15/16)', () => {
  const CANARY = 'Bearer CANARY_R9_TOKEN userId=canary-user email=canary@evil.example';

  let triggers: {
    listWebhooksDetailed: jest.Mock;
    getWebhookSubscriberEntries: jest.Mock;
  };
  let redisSetex: jest.Mock;
  let redisGet: jest.Mock;

  beforeEach(() => {
    triggers = {
      listWebhooksDetailed: jest.fn(),
      getWebhookSubscriberEntries: jest.fn(),
    };
    redisSetex = jest.fn().mockResolvedValue('OK');
    redisGet = jest.fn().mockResolvedValue(null);
  });

  async function createServiceWithRedis() {
    const moduleRef = await Test.createTestingModule({
      providers: [
        DimoR9WebhookHealthService,
        { provide: DimoTriggersService, useValue: triggers },
        { provide: dimoR9WebhookHealthConfig.KEY, useValue: baseConfig },
        {
          provide: RedisService,
          useValue: {
            get: redisGet,
            setex: redisSetex,
            set: jest.fn(),
          },
        },
        {
          provide: RedisDistributedLockService,
          useValue: {
            acquire: jest.fn().mockResolvedValue({ acquired: true, handle: null }),
            release: jest.fn(),
          },
        },
      ],
    }).compile();
    return moduleRef.get(DimoR9WebhookHealthService);
  }

  it('CACHE15 — memory cache payload from producer contains no principal fields', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: { code: 'DIMO_API_UNAVAILABLE', message: CANARY },
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });

    const service = await createServiceWithRedis();
    await service.getHealth({ forceRefresh: true });
    const mem = (service as unknown as { memoryCache: { payload: unknown } }).memoryCache.payload;
    const serialized = JSON.stringify(mem);
    expect(serialized).not.toMatch(/CANARY_R9_TOKEN|canary-user|canary@evil/);
    expect(serialized).not.toMatch(/userId|organizationId|membershipRole/i);
  });

  it('CACHE16b — legacy unsafe redis payload is rejected before promotion', async () => {
    const unsafe = {
      generatedAt: new Date().toISOString(),
      userId: CANARY,
      cohort: { expectedTokenIds: [1], excludedTokenIds: [], excludedSubscribedTokenIds: [] },
    };
    redisGet.mockImplementation(async (key: string) =>
      key === baseConfig.redisCacheKey ? JSON.stringify(unsafe) : null,
    );
    const service = await createServiceWithRedis();
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });
    const served = await service.getHealth({ forceRefresh: true });
    expect(served.servedFromCache).toBe(false);
    expect(JSON.stringify(served)).not.toMatch(/CANARY_R9_TOKEN|canary-user/);
  });

  it('CACHE16 — redis round-trip uses sanitized authorization-independent payload', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockImplementation(async (id: string) => {
      if (id === R9_SPEED_ID) {
        return {
          entries: null,
          error: { code: 'DIMO_API_UNAVAILABLE', message: CANARY, httpStatus: 503 },
        };
      }
      return { entries: cohortSubs, error: null };
    });

    const service = await createServiceWithRedis();
    await service.getHealth({ forceRefresh: true });
    expect(redisSetex).toHaveBeenCalled();
    const redisPayload = JSON.parse(String(redisSetex.mock.calls[0][2]));
    const redisText = JSON.stringify(redisPayload);
    expect(redisText).not.toMatch(/CANARY_R9_TOKEN|canary-user|canary@evil/);
    redisGet.mockImplementation(async (key: string) =>
      key === baseConfig.redisCacheKey ? JSON.stringify(redisPayload) : null,
    );
    const served = await service.getHealth();
    expect(served.servedFromCache).toBe(true);
    expect(JSON.stringify(served)).not.toMatch(/CANARY_R9_TOKEN|canary-user|canary@evil/);
  });

  it('CACHE16c — fresh response matches memory and redis sanitized projection', async () => {
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });

    const service = await createServiceWithRedis();
    const fresh = await service.getHealth({ forceRefresh: true });
    const mem = (service as unknown as { memoryCache: { payload: unknown } }).memoryCache.payload;
    expect(JSON.stringify(fresh)).toBe(JSON.stringify(mem));
    expect(redisSetex).toHaveBeenCalled();
    const redisPayload = JSON.parse(String(redisSetex.mock.calls[0][2]));
    expect(JSON.stringify(redisPayload)).toBe(JSON.stringify(mem));
  });

  it('CACHE16e — lock contention fails closed when projection rejected (no raw fallback)', async () => {
    const lockAcquireLocal = jest.fn().mockResolvedValue({ acquired: false, reason: 'contended' });
    redisGet.mockResolvedValue(null);
    const spy = jest.spyOn(r9Sanitizer, 'sanitizeR9GlobalCachePayload').mockReturnValueOnce(null);

    const moduleRef = await Test.createTestingModule({
      providers: [
        DimoR9WebhookHealthService,
        { provide: DimoTriggersService, useValue: triggers },
        { provide: dimoR9WebhookHealthConfig.KEY, useValue: { ...baseConfig, lockContentionWaitMs: 50 } },
        {
          provide: RedisService,
          useValue: { get: redisGet, setex: redisSetex, set: jest.fn() },
        },
        {
          provide: RedisDistributedLockService,
          useValue: {
            acquire: lockAcquireLocal,
            release: jest.fn(),
          },
        },
      ],
    }).compile();
    const service = moduleRef.get(DimoR9WebhookHealthService);

    await expect(service.getHealth({ forceRefresh: true })).rejects.toMatchObject({
      response: { code: 'R9_CACHE_PROJECTION_REJECTED' },
    });
    expect(spy).toHaveBeenCalled();
    expect(triggers.listWebhooksDetailed).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('CACHE16d — malformed legacy HEALTHY redis payload is not promoted', async () => {
    const unsafeHealthy = {
      generatedAt: new Date().toISOString(),
      checkedAt: new Date().toISOString(),
      cacheExpiresAt: new Date().toISOString(),
      isStale: false,
      staleReason: null,
      overall: 'HEALTHY',
      providerAccessState: 'OK',
      lastSuccessfulProviderCheckAt: new Date().toISOString(),
      lastProviderError: null,
      refreshCadenceMs: 60_000,
      minManualRefreshIntervalMs: 60_000,
      rateLimitRetryAfterMs: null,
      servedFromCache: true,
      wakePipelineEvidence: 'NOT_EVALUATED',
      cohort: { expectedTokenIds: [1], excludedTokenIds: [], excludedSubscribedTokenIds: [] },
      speed: {
        webhookId: 'not-contract-id',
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
        webhookId: R9_IGNITION_ID,
        kind: 'ignition',
        state: 'HEALTHY',
        healthy: true,
        definition: null,
        subscriberTokenIds: [1],
        expectedSubscriberTokenIds: [1],
        subscriberCount: 1,
        alerts: [],
      },
      diagnostics: ['Bearer CANARY_R9_TOKEN'],
    };
    redisGet.mockImplementation(async (key: string) =>
      key === baseConfig.redisCacheKey ? JSON.stringify(unsafeHealthy) : null,
    );
    const service = await createServiceWithRedis();
    triggers.listWebhooksDetailed.mockResolvedValue({
      webhooks: [speedWebhook, ignitionWebhook],
      error: null,
    });
    triggers.getWebhookSubscriberEntries.mockResolvedValue({ entries: cohortSubs, error: null });
    const served = await service.getHealth({ forceRefresh: true });
    expect(served.overall).toBe('HEALTHY');
    expect(served.servedFromCache).toBe(false);
    expect(JSON.stringify(served)).not.toMatch(/CANARY_R9_TOKEN/);
  });
});
