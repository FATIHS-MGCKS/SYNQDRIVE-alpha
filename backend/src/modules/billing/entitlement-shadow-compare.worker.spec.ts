import { ProductSlug } from '@prisma/client';
import { BillingEntitlementResolver } from './billing-entitlement-resolver.service';
import {
  ENTITLEMENT_SHADOW_COMPARE_ENV,
  buildEntitlementShadowCompareMetrics,
  isEntitlementBridgeCutoverBlockedByShadowMetrics,
  parseEntitlementShadowCompareEnabled,
  parseEntitlementShadowMismatchCutoverMaxRate,
} from './entitlement-migration.registry';
import { EntitlementShadowCompareWorkerService } from './entitlement-shadow-compare.worker';

describe('entitlement-migration.registry (PH-B-MIG shadow gate)', () => {
  it('defaults shadow compare off and cutover max rate to 1%', () => {
    expect(parseEntitlementShadowCompareEnabled({})).toBe(false);
    expect(parseEntitlementShadowCompareEnabled({ [ENTITLEMENT_SHADOW_COMPARE_ENV]: 'true' })).toBe(
      true,
    );
    expect(parseEntitlementShadowMismatchCutoverMaxRate({})).toBe(0.01);
  });

  it('blocks cutover when mismatch rate exceeds threshold', () => {
    const ok = buildEntitlementShadowCompareMetrics({
      comparedPairs: 100,
      mismatchCount: 1,
      cutoverMaxMismatchRate: 0.01,
    });
    expect(ok.cutoverBlocked).toBe(false);

    const blocked = buildEntitlementShadowCompareMetrics({
      comparedPairs: 100,
      mismatchCount: 2,
      cutoverMaxMismatchRate: 0.01,
    });
    expect(blocked.cutoverBlocked).toBe(true);
    expect(isEntitlementBridgeCutoverBlockedByShadowMetrics(blocked)).toBe(true);
  });

  it('blocks cutover when no pairs were compared', () => {
    const empty = buildEntitlementShadowCompareMetrics({
      comparedPairs: 0,
      mismatchCount: 0,
    });
    expect(empty.cutoverBlocked).toBe(true);
  });
});

describe('EntitlementShadowCompareWorkerService', () => {
  const prisma = {
    organizationProduct: {
      findMany: jest.fn(),
    },
  };

  const billingEntitlementResolver = {
    resolveBridgeEffectiveDecision: jest.fn(),
  } as unknown as BillingEntitlementResolver;

  const leaderGuard = {
    shouldRun: jest.fn().mockReturnValue(true),
  };

  let worker: EntitlementShadowCompareWorkerService;

  beforeEach(() => {
    jest.clearAllMocks();
    worker = new EntitlementShadowCompareWorkerService(
      prisma as never,
      billingEntitlementResolver,
      leaderGuard as never,
    );
  });

  it('skips when shadow compare flag is off', async () => {
    const prev = process.env[ENTITLEMENT_SHADOW_COMPARE_ENV];
    delete process.env[ENTITLEMENT_SHADOW_COMPARE_ENV];
    const result = await worker.runOnce('test-worker');
    if (prev !== undefined) {
      process.env[ENTITLEMENT_SHADOW_COMPARE_ENV] = prev;
    }
    expect(result).toEqual({ skipped: true, reason: 'ENTITLEMENT_SHADOW_COMPARE_disabled' });
    expect(prisma.organizationProduct.findMany).not.toHaveBeenCalled();
  });

  it('emits mismatch metrics without changing resolver inputs (read-only)', async () => {
    process.env[ENTITLEMENT_SHADOW_COMPARE_ENV] = 'true';

    prisma.organizationProduct.findMany.mockResolvedValue([
      {
        organizationId: 'org-a',
        product: { slug: ProductSlug.RENTAL },
      },
      {
        organizationId: 'org-b',
        product: { slug: ProductSlug.FLEET },
      },
    ]);

    billingEntitlementResolver.resolveBridgeEffectiveDecision = jest
      .fn()
      .mockResolvedValueOnce({
        shadow: { bridgeProductive: false, legacyProductive: true, mismatch: true },
      })
      .mockResolvedValueOnce({
        shadow: { bridgeProductive: true, legacyProductive: true, mismatch: false },
      });

    const result = await worker.runOnce('test-worker');
    delete process.env[ENTITLEMENT_SHADOW_COMPARE_ENV];

    expect('skipped' in result && result.skipped).toBeFalsy();
    if ('metrics' in result) {
      expect(result.metrics.comparedPairs).toBe(2);
      expect(result.metrics.mismatchCount).toBe(1);
      expect(result.mismatchSamples).toHaveLength(1);
      expect(result.mismatchSamples[0].organizationId).toBe('org-a');
    }

    expect(billingEntitlementResolver.resolveBridgeEffectiveDecision).toHaveBeenCalledTimes(2);
    expect(billingEntitlementResolver.resolveBridgeEffectiveDecision).toHaveBeenCalledWith(
      'org-a',
      expect.objectContaining({ productSlug: ProductSlug.RENTAL }),
    );
  });
});