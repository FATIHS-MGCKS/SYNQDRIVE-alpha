import { OrgProductStatus } from '@prisma/client';
import { BillingProductKind, SubscriptionStatus } from './domain/billing-domain.types';
import {
  BillingEntitlementAccessStatus,
  BillingEntitlementSource,
  BillingEntitlementSnapshot,
} from './domain/billing-entitlements';
import {
  EntitlementBridgeEffectivePath,
  EntitlementBridgeReasonCode,
  EntitlementBridgeService,
  computeBridgeProductiveEntitlement,
  computeLegacyGuardProductiveEntitlement,
  isOrganizationInEntitlementBridgeCohort,
  parseEntitlementBridgeReadPercent,
  resolveEntitlementBridgeEffectiveDecision,
  stableOrganizationCohortBucket,
} from './entitlement-bridge.service';
import { BillingEntitlementResolver } from './billing-entitlement-resolver.service';
import type { OpsAssignOverlay } from './entitlement-bridge.service';

const GOLDEN_ORG = '00000000-0000-4000-8000-000000000001';
const AS_OF = new Date('2026-07-15T12:00:00.000Z');
const ISO = AS_OF.toISOString();

function goldenBillingSnapshot(
  partial: Partial<BillingEntitlementSnapshot> = {},
): BillingEntitlementSnapshot {
  return {
    organizationId: GOLDEN_ORG,
    baseProduct: BillingProductKind.RENTAL,
    addonKeys: [],
    activeAddonKeys: [],
    status: BillingEntitlementAccessStatus.ACTIVE,
    subscriptionStatus: SubscriptionStatus.ACTIVE,
    active: true,
    validFrom: '2026-01-01T00:00:00.000Z',
    validTo: '2026-08-01T00:00:00.000Z',
    limits: { maxVehicles: 10, maxUsers: null, maxStations: null, features: [] },
    source: BillingEntitlementSource.BILLING_CONTRACT,
    lastUpdatedAt: ISO,
    resolvedAt: ISO,
    addons: [],
    gracePeriodEndsAt: null,
    inGracePeriod: false,
    trialEndsAt: null,
    inCommercialTrial: false,
    grantsProductiveCommercialAccess:
      partial.grantsProductiveCommercialAccess ??
      (partial.status !== BillingEntitlementAccessStatus.TRIALING && partial.active !== false),
    ...partial,
  };
}

function goldenOps(partial: Partial<OpsAssignOverlay> = {}): OpsAssignOverlay {
  return {
    productSlug: 'RENTAL',
    status: OrgProductStatus.ACTIVE,
    operationallyEntitled: true,
    licenseExpired: false,
    ...partial,
  };
}

describe('entitlement-bridge (PH-B-BRIDGE)', () => {
  describe('OPD-02 free-license marker', () => {
    it('allows productive access when authorized free-license is active without billing contract', () => {
      const billing = goldenBillingSnapshot({
        active: false,
        grantsProductiveCommercialAccess: false,
        source: BillingEntitlementSource.NONE,
        status: BillingEntitlementAccessStatus.INACTIVE,
      });
      const result = computeBridgeProductiveEntitlement({
        billingSnapshot: billing,
        opsAssignOverlay: goldenOps(),
        productSlug: 'RENTAL',
        commercialBlockEnabled: false,
        authorizedFreeLicense: true,
      });
      expect(result.productive).toBe(true);
      expect(result.reasonCodes).toContain(EntitlementBridgeReasonCode.FREE_LICENSE_AUTHORIZED);
    });
  });

  describe('rollout flags', () => {
    it('parses ENTITLEMENT_BRIDGE_READ_PERCENT with bounds', () => {
      expect(parseEntitlementBridgeReadPercent({})).toBe(0);
      expect(parseEntitlementBridgeReadPercent({ ENTITLEMENT_BRIDGE_READ_PERCENT: '50' })).toBe(50);
      expect(parseEntitlementBridgeReadPercent({ ENTITLEMENT_BRIDGE_READ_PERCENT: '150' })).toBe(100);
      expect(parseEntitlementBridgeReadPercent({ ENTITLEMENT_BRIDGE_READ_PERCENT: 'x' })).toBe(0);
    });

    it('assigns stable cohort buckets', () => {
      const a = stableOrganizationCohortBucket(GOLDEN_ORG);
      const b = stableOrganizationCohortBucket(GOLDEN_ORG);
      expect(a).toBe(b);
      expect(isOrganizationInEntitlementBridgeCohort(GOLDEN_ORG, 0)).toBe(false);
      expect(isOrganizationInEntitlementBridgeCohort(GOLDEN_ORG, 100)).toBe(true);
    });
  });

  describe('golden fixtures — aligned commercial + ops (shadow match)', () => {
    const alignedCases: Array<{
      id: string;
      billing: Partial<BillingEntitlementSnapshot>;
      ops: Partial<OpsAssignOverlay>;
      expectProductive: boolean;
    }> = [
      {
        id: 'SC-aligned-active',
        billing: {},
        ops: {},
        expectProductive: true,
      },
      {
        id: 'SC-scheduled-cancel',
        billing: {
          status: BillingEntitlementAccessStatus.SCHEDULED_CANCEL,
          subscriptionStatus: SubscriptionStatus.CANCEL_SCHEDULED,
        },
        ops: {},
        expectProductive: true,
      },
      {
        id: 'SC-grace-period',
        billing: {
          status: BillingEntitlementAccessStatus.GRACE_PERIOD,
          subscriptionStatus: SubscriptionStatus.PAST_DUE,
          inGracePeriod: true,
        },
        ops: {},
        expectProductive: true,
      },
    ];

    it.each(alignedCases)(
      'bridge matches legacy on $id when planes agree',
      ({ billing, ops, expectProductive }) => {
        const billingSnapshot = goldenBillingSnapshot(billing);
        const opsAssignOverlay = goldenOps(ops);
        const bridge = computeBridgeProductiveEntitlement({
          billingSnapshot,
          opsAssignOverlay,
          productSlug: 'RENTAL',
          commercialBlockEnabled: false,
        });
        const legacy = computeLegacyGuardProductiveEntitlement(opsAssignOverlay);
        expect(bridge.productive).toBe(expectProductive);
        expect(legacy).toBe(expectProductive);
        expect(bridge.productive).toBe(legacy);

        const effective = resolveEntitlementBridgeEffectiveDecision({
          organizationId: GOLDEN_ORG,
          productSlug: 'RENTAL',
          billingSnapshot,
          opsAssignOverlay,
          commercialBlockEnabled: false,
          bridgeReadPercent: 0,
          asOf: AS_OF,
        });
        expect(effective.shadow.mismatch).toBe(false);
        expect(effective.effectivePath).toBe(EntitlementBridgeEffectivePath.LEGACY);
        expect(effective.productiveEntitlement).toBe(expectProductive);
      },
    );
  });

  describe('commercial trial semantics (SUB-F-013)', () => {
    it('denies bridge productive access during billing TRIALING even when ops ACTIVE', () => {
      const billingSnapshot = goldenBillingSnapshot({
        status: BillingEntitlementAccessStatus.TRIALING,
        subscriptionStatus: SubscriptionStatus.TRIALING,
        grantsProductiveCommercialAccess: false,
        inCommercialTrial: true,
        trialEndsAt: '2026-08-01T00:00:00.000Z',
      });
      const opsAssignOverlay = goldenOps();
      const bridge = computeBridgeProductiveEntitlement({
        billingSnapshot,
        opsAssignOverlay,
        productSlug: 'RENTAL',
        commercialBlockEnabled: false,
      });
      expect(bridge.productive).toBe(false);
      expect(computeLegacyGuardProductiveEntitlement(opsAssignOverlay)).toBe(true);
    });
  });

  describe('dual-plane findings SUB-F-001 / SUB-F-003', () => {
    it('denies bridge productive access when billing inactive but ops ACTIVE (SC-01/SC-10)', () => {
      const billingSnapshot = goldenBillingSnapshot({
        active: false,
        subscriptionStatus: null,
        source: BillingEntitlementSource.NONE,
        status: BillingEntitlementAccessStatus.INACTIVE,
        baseProduct: null,
      });
      const opsAssignOverlay = goldenOps();
      const bridge = computeBridgeProductiveEntitlement({
        billingSnapshot,
        opsAssignOverlay,
        productSlug: 'RENTAL',
        commercialBlockEnabled: false,
      });
      expect(bridge.productive).toBe(false);
      expect(computeLegacyGuardProductiveEntitlement(opsAssignOverlay)).toBe(true);

      const effective = resolveEntitlementBridgeEffectiveDecision({
        organizationId: GOLDEN_ORG,
        productSlug: 'RENTAL',
        billingSnapshot,
        opsAssignOverlay,
        commercialBlockEnabled: false,
        bridgeReadPercent: 0,
        asOf: AS_OF,
      });
      expect(effective.shadow.mismatch).toBe(true);
      expect(effective.effectivePath).toBe(EntitlementBridgeEffectivePath.LEGACY_COMMERCIAL_BLOCK);
      expect(effective.productiveEntitlement).toBe(false);
      expect(effective.reasonCodes).toContain(EntitlementBridgeReasonCode.BRIDGE_LEGACY_MISMATCH);
    });

    it('uses bridge decision at 100% cohort rollout', () => {
      const billingSnapshot = goldenBillingSnapshot({
        active: false,
        subscriptionStatus: SubscriptionStatus.CANCELLED,
        status: BillingEntitlementAccessStatus.INACTIVE,
      });
      const opsAssignOverlay = goldenOps();

      const effective = resolveEntitlementBridgeEffectiveDecision({
        organizationId: GOLDEN_ORG,
        productSlug: 'RENTAL',
        billingSnapshot,
        opsAssignOverlay,
        commercialBlockEnabled: false,
        bridgeReadPercent: 100,
        asOf: AS_OF,
      });
      expect(effective.inBridgeCohort).toBe(true);
      expect(effective.effectivePath).toBe(EntitlementBridgeEffectivePath.BRIDGE);
      expect(effective.productiveEntitlement).toBe(false);
    });
  });

  describe('rollback safety', () => {
    it('cannot grant productive access beyond legacy when bridge disagrees (commercial block)', () => {
      const billingSnapshot = goldenBillingSnapshot({ active: false, baseProduct: null });
      const opsAssignOverlay = goldenOps();
      const legacyOnly = computeLegacyGuardProductiveEntitlement(opsAssignOverlay);
      expect(legacyOnly).toBe(true);

      const rolledBack = resolveEntitlementBridgeEffectiveDecision({
        organizationId: GOLDEN_ORG,
        productSlug: 'RENTAL',
        billingSnapshot,
        opsAssignOverlay,
        commercialBlockEnabled: false,
        bridgeReadPercent: 0,
        asOf: AS_OF,
      });
      expect(rolledBack.productiveEntitlement).toBe(false);
      expect(rolledBack.productiveEntitlement).not.toBe(true);
    });

    it('BILLING_COMMERCIAL_BLOCK denies even when legacy and bridge would allow', () => {
      const billingSnapshot = goldenBillingSnapshot();
      const opsAssignOverlay = goldenOps();
      const blocked = resolveEntitlementBridgeEffectiveDecision({
        organizationId: GOLDEN_ORG,
        productSlug: 'RENTAL',
        billingSnapshot,
        opsAssignOverlay,
        commercialBlockEnabled: true,
        bridgeReadPercent: 100,
        asOf: AS_OF,
      });
      expect(blocked.productiveEntitlement).toBe(false);
      expect(blocked.commercialAccessState).toBe('BLOCKED');
      expect(blocked.reasonCodes).toContain(EntitlementBridgeReasonCode.COMMERCIAL_BLOCK);
    });
  });

  describe('EntitlementBridgeService integration', () => {
    const prisma: any = {
      organizationProduct: { findFirst: jest.fn() },
      billingSubscription: { findFirst: jest.fn() },
      billingSubscriptionItem: { findMany: jest.fn() },
    };

    let resolver: BillingEntitlementResolver;
    let bridge: EntitlementBridgeService;

    beforeEach(() => {
      jest.clearAllMocks();
      resolver = new BillingEntitlementResolver(prisma as never);
      bridge = resolver.getEntitlementBridge();
    });

    it('loads ops overlay and resolves effective decision end-to-end', async () => {
      prisma.billingSubscription.findFirst.mockResolvedValue({
        id: 'sub-1',
        status: 'ACTIVE',
        cancelAtPeriodEnd: false,
        trialStartAt: null,
        trialEndAt: null,
        startedAt: new Date('2026-01-01T00:00:00.000Z'),
        endedAt: null,
        cancelAt: null,
        currentPeriodEnd: new Date('2026-08-01T00:00:00.000Z'),
        updatedAt: new Date('2026-07-10T00:00:00.000Z'),
      });
      prisma.billingSubscriptionItem.findMany.mockResolvedValue([
        {
          id: 'item-base',
          itemRole: 'BASE_PLAN',
          status: 'ACTIVE',
          validFrom: new Date('2026-01-01T00:00:00.000Z'),
          validTo: null,
          updatedAt: new Date('2026-07-01T00:00:00.000Z'),
          metadata: null,
          billingProduct: { key: 'RENTAL', metadata: {} },
        },
      ]);
      prisma.organizationProduct.findFirst.mockResolvedValue({
        status: OrgProductStatus.ACTIVE,
        expiresAt: null,
      });

      const decision = await bridge.resolveEffectiveDecision(GOLDEN_ORG, {
        asOf: AS_OF,
        env: { ENTITLEMENT_BRIDGE_READ_PERCENT: '0' },
      });

      expect(decision.productiveEntitlement).toBe(true);
      expect(decision.opsAssignOverlay.operationallyEntitled).toBe(true);
      expect(decision.billingEntitlementSnapshot.active).toBe(true);
    });
  });
});