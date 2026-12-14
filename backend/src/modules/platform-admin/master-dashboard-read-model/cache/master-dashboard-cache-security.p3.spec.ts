import {
  buildMasterDashboardCacheKey,
  buildMasterDashboardIdentityFingerprint,
  MASTER_DASHBOARD_CACHE_NAMESPACE_VERSION,
} from './master-dashboard-cache-key';
import { MASTER_DASHBOARD_SECTION_MAX_STALE_MS } from './master-dashboard-section-ttl';
import {
  MasterDashboardReadModelCacheService,
  assertCacheGenerationFresh,
} from './master-dashboard-read-model-cache.service';
import type { MasterDashboardCacheIdentity } from './master-dashboard-cache.types';

function identity(overrides: Partial<MasterDashboardCacheIdentity> = {}): MasterDashboardCacheIdentity {
  return {
    sub: 'user-a',
    platformRole: 'MASTER_ADMIN',
    sessionVersion: 1,
    tokenFamily: 'fam-1',
    permissionFingerprint: 'perm-v1',
    financialDelegateScope: 'MASTER_ADMIN_FULL',
    ...overrides,
  };
}

function createMemoryRedis() {
  const store = new Map<string, string>();
  return {
    store,
    get: jest.fn(async (key: string) => store.get(key) ?? null),
    set: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
      return 'OK';
    }),
    incr: jest.fn(async (key: string) => {
      const next = (Number.parseInt(store.get(key) ?? '0', 10) || 0) + 1;
      store.set(key, String(next));
      return next;
    }),
    del: jest.fn(async (...keys: string[]) => {
      let removed = 0;
      for (const key of keys) {
        if (store.delete(key)) removed += 1;
      }
      return removed;
    }),
    scan: jest.fn(async (cursor: string, _match: string, pattern: string, _count: string, _n: number) => {
      const prefix = pattern.replace('*', '');
      const keys = [...store.keys()].filter((k) => k.startsWith(prefix));
      return ['0', keys] as [string, string[]];
    }),
  };
}

describe('Master Dashboard P3 cache security (P3-CACHE-01)', () => {
  it('never shares cache keys across principals (fingerprint includes role + delegate scope)', () => {
    const base = identity();
    const weaker = identity({ platformRole: 'BILLING_DELEGATE', financialDelegateScope: 'BILLING_READONLY' });
    const keyA = buildMasterDashboardCacheKey('technical', base, 'param000000000000');
    const keyB = buildMasterDashboardCacheKey('technical', weaker, 'param000000000000');
    expect(keyA).not.toEqual(keyB);
    expect(keyA).toContain(`md:v2:${MASTER_DASHBOARD_CACHE_NAMESPACE_VERSION}:technical:`);
  });

  it('rejects stale payloads when cacheGeneration < currentGen (generation fence)', () => {
    expect(assertCacheGenerationFresh(2, 3)).toBe(false);
    expect(assertCacheGenerationFresh(3, 3)).toBe(true);
    expect(assertCacheGenerationFresh(4, 3)).toBe(true);
  });

  it('misses after sessionVersion bump (fingerprint change)', () => {
    const fp1 = buildMasterDashboardIdentityFingerprint(identity({ sessionVersion: 1 }));
    const fp2 = buildMasterDashboardIdentityFingerprint(identity({ sessionVersion: 2 }));
    expect(fp1).not.toEqual(fp2);
  });

  it('fail-closed bypass after invalidation publish failure', async () => {
    const redis = createMemoryRedis();
    redis.incr.mockRejectedValueOnce(new Error('redis_down'));
    const service = new MasterDashboardReadModelCacheService(redis as unknown as import('@shared/redis/redis.service').RedisService);
    const ok = await service.invalidateSection('technical');
    expect(ok).toBe(false);
    expect(service.shouldBypass('technical')).toBe(true);
    const slot = await service.readSectionSlot('technical', identity());
    expect(slot).toBeNull();
  });

  it('serves fresh cached technical slot when generation matches', async () => {
    const redis = createMemoryRedis();
    const service = new MasterDashboardReadModelCacheService(redis as unknown as import('@shared/redis/redis.service').RedisService);
    await service.writeSectionSlot('technical', identity(), {
      availability: 'READY',
      payload: { contractVersion: '1.0.0', signals: [] },
      cacheGeneration: 0,
    });
    const read = await service.readSectionSlot('technical', identity());
    expect(read?.availability).toBe('READY');
    await service.invalidateSection('technical');
    const afterBump = await service.readSectionSlot('technical', identity());
    expect(afterBump).toBeNull();
  });
});

describe('Master Dashboard P3 section TTL targets (P3-CACHE-02)', () => {
  it('maps owner-approved maxStale per surface', () => {
    expect(MASTER_DASHBOARD_SECTION_MAX_STALE_MS.billing_snapshot).toBe(60_000);
    expect(MASTER_DASHBOARD_SECTION_MAX_STALE_MS.organizations).toBe(60_000);
    expect(MASTER_DASHBOARD_SECTION_MAX_STALE_MS.identities).toBe(60_000);
    expect(MASTER_DASHBOARD_SECTION_MAX_STALE_MS.fleet).toBe(60_000);
    expect(MASTER_DASHBOARD_SECTION_MAX_STALE_MS.technical).toBe(30_000);
    expect(MASTER_DASHBOARD_SECTION_MAX_STALE_MS.action_center).toBe(30_000);
    expect(MASTER_DASHBOARD_SECTION_MAX_STALE_MS.processing).toBe(30_000);
    expect(MASTER_DASHBOARD_SECTION_MAX_STALE_MS.technical).toBeLessThanOrEqual(60_000);
    expect(MASTER_DASHBOARD_SECTION_MAX_STALE_MS.technical).toBeGreaterThanOrEqual(15_000);
  });
});