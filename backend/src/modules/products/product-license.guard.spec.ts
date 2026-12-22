import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OrgProductStatus, ProductSlug } from '@prisma/client';
import {
  EntitlementBridgeReasonCode,
  ProductiveAccessDecision,
} from '@modules/billing/entitlement-bridge.service';
import { BillingEntitlementResolver } from '@modules/billing/billing-entitlement-resolver.service';
import { ORGANIZATION_PRODUCT_OPERATIONAL_ENTITLEMENT_STATUSES } from '@modules/products/entitlements/entitlements-policy';
import {
  PRODUCT_GUARD_STRICT_MODE_ENV,
  PRODUCT_KEY,
  ProductLicenseGuard,
} from './product-license.guard';

describe('ProductLicenseGuard (SUB-P2-PR-012)', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const prisma = { organizationProduct: { findFirst: jest.fn() } };
  const billingEntitlementResolver = {
    resolveBridgeEffectiveDecision: jest.fn(),
  };
  let guard: ProductLicenseGuard;
  let prevStrict: string | undefined;

  const ctx = (orgId: string, userOrgId?: string): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          params: { orgId },
          user: { organizationId: userOrgId ?? orgId },
        }),
      }),
    }) as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
    prevStrict = process.env[PRODUCT_GUARD_STRICT_MODE_ENV];
    delete process.env[PRODUCT_GUARD_STRICT_MODE_ENV];
    guard = new ProductLicenseGuard(
      reflector as unknown as Reflector,
      prisma as never,
      billingEntitlementResolver as unknown as BillingEntitlementResolver,
    );
    reflector.getAllAndOverride.mockReturnValue(ProductSlug.RENTAL);
  });

  afterEach(() => {
    if (prevStrict === undefined) {
      delete process.env[PRODUCT_GUARD_STRICT_MODE_ENV];
    } else {
      process.env[PRODUCT_GUARD_STRICT_MODE_ENV] = prevStrict;
    }
  });

  describe('legacy path (PRODUCT_GUARD_STRICT_MODE off)', () => {
    it('queries operational entitlement statuses and enforces expiresAt (SUB-F-014)', async () => {
      const past = new Date('2020-01-01T00:00:00.000Z');
      prisma.organizationProduct.findFirst.mockResolvedValue({ expiresAt: past });
      await expect(guard.canActivate(ctx('org-1'))).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.organizationProduct.findFirst).toHaveBeenCalledWith({
        where: {
          organizationId: 'org-1',
          product: { slug: ProductSlug.RENTAL },
          status: { in: [...ORGANIZATION_PRODUCT_OPERATIONAL_ENTITLEMENT_STATUSES] },
        },
        select: { expiresAt: true },
      });
      expect(billingEntitlementResolver.resolveBridgeEffectiveDecision).not.toHaveBeenCalled();
    });

    it('allows non-expired operational row', async () => {
      prisma.organizationProduct.findFirst.mockResolvedValue({
        expiresAt: new Date('2099-01-01T00:00:00.000Z'),
      });
      await expect(guard.canActivate(ctx('org-1'))).resolves.toBe(true);
    });

    it.each([OrgProductStatus.TRIAL, OrgProductStatus.SUSPENDED, OrgProductStatus.CANCELLED])(
      'denies when no operational row matches (%s fail-closed)',
      async (status) => {
        prisma.organizationProduct.findFirst.mockImplementation(
          async (args: { where: { status?: { in: OrgProductStatus[] } } }) => {
            const allowed = args.where.status?.in ?? [];
            return allowed.includes(status) ? { expiresAt: null } : null;
          },
        );
        await expect(guard.canActivate(ctx('org-1'))).rejects.toBeInstanceOf(ForbiddenException);
      },
    );

    it('denies cross-tenant org param without a matching license row', async () => {
      prisma.organizationProduct.findFirst.mockResolvedValue(null);
      await expect(guard.canActivate(ctx('other-org', 'home-org'))).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.organizationProduct.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ organizationId: 'other-org' }),
        }),
      );
    });
  });

  describe('strict path (PRODUCT_GUARD_STRICT_MODE on)', () => {
    beforeEach(() => {
      process.env[PRODUCT_GUARD_STRICT_MODE_ENV] = 'true';
    });

    it('denies rental API when bridge says subscription not productive (cancelled contract)', async () => {
      billingEntitlementResolver.resolveBridgeEffectiveDecision.mockResolvedValue({
        productiveEntitlement: false,
        productiveAccessDecision: ProductiveAccessDecision.DENY,
        reasonCodes: [EntitlementBridgeReasonCode.BILLING_NOT_ACTIVE],
      });
      await expect(guard.canActivate(ctx('org-1'))).rejects.toBeInstanceOf(ForbiddenException);
      expect(billingEntitlementResolver.resolveBridgeEffectiveDecision).toHaveBeenCalledWith(
        'org-1',
        { productSlug: ProductSlug.RENTAL },
      );
      expect(prisma.organizationProduct.findFirst).not.toHaveBeenCalled();
    });

    it('allows when bridge grants productive entitlement', async () => {
      billingEntitlementResolver.resolveBridgeEffectiveDecision.mockResolvedValue({
        productiveEntitlement: true,
        productiveAccessDecision: ProductiveAccessDecision.ALLOW,
        reasonCodes: [],
      });
      await expect(guard.canActivate(ctx('org-1'))).resolves.toBe(true);
    });
  });

  it('passes when reflector has no product key', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    await expect(guard.canActivate(ctx('org-1'))).resolves.toBe(true);
    expect(prisma.organizationProduct.findFirst).not.toHaveBeenCalled();
  });

  it('denies missing organization context', async () => {
    const emptyCtx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ params: {}, user: {} }) }),
    } as ExecutionContext;
    await expect(guard.canActivate(emptyCtx)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('exports PRODUCT_KEY for RequireProduct decorator parity', () => {
    expect(PRODUCT_KEY).toBe('required_product');
  });
});