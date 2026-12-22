import { OrgProductStatus, ProductSlug } from '@prisma/client';
import {
  BillingEntitlementAccessStatus,
  BillingEntitlementSource,
} from '@modules/billing/domain/billing-entitlements';
import { BillingProductKind } from '@modules/billing/domain/billing-domain.types';
import type { BillingEntitlementResolver } from '@modules/billing/billing-entitlement-resolver.service';
import {
  isCpaAssignPathUnifiedEnabled,
  resolveCommercialAssignTargetStatus,
  ProductsService,
} from './products.service';

describe('ProductsService — CPA assign (SUB-P2-PR-011)', () => {
  const ORG = 'org-cpa-1';

  describe('isCpaAssignPathUnifiedEnabled', () => {
    const prev = process.env.CPA_ASSIGN_PATH_UNIFIED;

    afterEach(() => {
      if (prev === undefined) {
        delete process.env.CPA_ASSIGN_PATH_UNIFIED;
      } else {
        process.env.CPA_ASSIGN_PATH_UNIFIED = prev;
      }
    });

    it('defaults off', () => {
      delete process.env.CPA_ASSIGN_PATH_UNIFIED;
      expect(isCpaAssignPathUnifiedEnabled()).toBe(false);
    });

    it('enables only on literal true', () => {
      process.env.CPA_ASSIGN_PATH_UNIFIED = 'true';
      expect(isCpaAssignPathUnifiedEnabled()).toBe(true);
    });
  });

  describe('resolveCommercialAssignTargetStatus', () => {
    const resolver = {
      resolve: jest.fn(),
    } as unknown as BillingEntitlementResolver;

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('legacy path always targets ACTIVE when unified flag off', async () => {
      const status = await resolveCommercialAssignTargetStatus({
        organizationId: ORG,
        productSlug: ProductSlug.RENTAL,
        billingResolver: resolver,
        unifiedEnabled: false,
      });
      expect(status).toBe(OrgProductStatus.ACTIVE);
      expect(resolver.resolve).not.toHaveBeenCalled();
    });

    it('uses TRIAL (prepared) when billing contract inactive under unified path', async () => {
      resolver.resolve = jest.fn().mockResolvedValue({
        organizationId: ORG,
        source: BillingEntitlementSource.NONE,
        active: false,
        status: BillingEntitlementAccessStatus.INACTIVE,
        baseProduct: null,
        addons: [],
      });
      const status = await resolveCommercialAssignTargetStatus({
        organizationId: ORG,
        productSlug: ProductSlug.RENTAL,
        billingResolver: resolver,
        unifiedEnabled: true,
      });
      expect(status).toBe(OrgProductStatus.TRIAL);
    });

    it('uses TRIAL when billing contract is in commercial trial (SUB-F-013)', async () => {
      resolver.resolve = jest.fn().mockResolvedValue({
        organizationId: ORG,
        source: BillingEntitlementSource.BILLING_CONTRACT,
        active: true,
        status: BillingEntitlementAccessStatus.TRIALING,
        baseProduct: BillingProductKind.RENTAL,
        trialEndsAt: '2026-08-01T00:00:00.000Z',
        inCommercialTrial: true,
        grantsProductiveCommercialAccess: false,
        addons: [],
      });
      const status = await resolveCommercialAssignTargetStatus({
        organizationId: ORG,
        productSlug: ProductSlug.RENTAL,
        billingResolver: resolver,
        unifiedEnabled: true,
      });
      expect(status).toBe(OrgProductStatus.TRIAL);
    });

    it('uses ACTIVE when billing contract active and product kind matches', async () => {
      resolver.resolve = jest.fn().mockResolvedValue({
        organizationId: ORG,
        source: BillingEntitlementSource.BILLING_CONTRACT,
        active: true,
        status: BillingEntitlementAccessStatus.ACTIVE,
        baseProduct: BillingProductKind.RENTAL,
        grantsProductiveCommercialAccess: true,
        addons: [],
      });
      const status = await resolveCommercialAssignTargetStatus({
        organizationId: ORG,
        productSlug: ProductSlug.RENTAL,
        billingResolver: resolver,
        unifiedEnabled: true,
      });
      expect(status).toBe(OrgProductStatus.ACTIVE);
    });
  });

  describe('synchronizeOrganizationProductFromMasterBillingPlan', () => {
    it('delegates to assignProductForMasterAdmin for unified catalog convergence', async () => {
      const service = ProductsService.createForMasterAssignConvergence({} as never);
      const assignSpy = jest
        .spyOn(service, 'assignProductForMasterAdmin')
        .mockResolvedValue({ id: 'op-1' } as never);

      await service.synchronizeOrganizationProductFromMasterBillingPlan({
        orgId: ORG,
        billingProductKey: 'FLEET',
        actorUserId: 'admin-1',
      });

      expect(assignSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          orgId: ORG,
          productSlug: ProductSlug.FLEET,
          actorUserId: 'admin-1',
        }),
      );
    });
  });
});