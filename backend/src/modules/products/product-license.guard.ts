import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProductSlug } from '@prisma/client';
import { BillingEntitlementResolver } from '@modules/billing/billing-entitlement-resolver.service';
import {
  isOrganizationProductLicenseTermExpired,
  ORGANIZATION_PRODUCT_OPERATIONAL_ENTITLEMENT_STATUSES,
} from '@modules/products/entitlements/entitlements-policy';
import { PrismaService } from '@shared/database/prisma.service';

export const PRODUCT_KEY = 'required_product';

export const PRODUCT_GUARD_STRICT_MODE_ENV = 'PRODUCT_GUARD_STRICT_MODE' as const;

export function isProductGuardStrictModeEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[PRODUCT_GUARD_STRICT_MODE_ENV] === 'true';
}

/**
 * Ensures the organization has the required product license for productive access.
 * Default (strict off): legacy OrganizationProduct operational status + `expiresAt` (SUB-F-014).
 * Strict mode: Entitlement Bridge effective decision (commercial contract + ops overlay).
 */
@Injectable()
export class ProductLicenseGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly billingEntitlementResolver: BillingEntitlementResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredProduct = this.reflector.getAllAndOverride<string>(PRODUCT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredProduct) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const organizationId = request.params.orgId || request.user?.organizationId;

    if (!organizationId) {
      throw new ForbiddenException('Organization context required');
    }

    if (isProductGuardStrictModeEnabled()) {
      return this.assertBridgeProductiveAccess(organizationId, requiredProduct);
    }

    return this.assertLegacyOperationalAccess(organizationId, requiredProduct);
  }

  private async assertBridgeProductiveAccess(
    organizationId: string,
    requiredProduct: string,
  ): Promise<boolean> {
    const decision = await this.billingEntitlementResolver.resolveBridgeEffectiveDecision(
      organizationId,
      { productSlug: requiredProduct },
    );

    if (!decision.productiveEntitlement) {
      const code = decision.reasonCodes[0] ?? 'PRODUCT_NOT_ENTITLED';
      throw new ForbiddenException(
        `Product license '${requiredProduct}' is not active for this organization (${code})`,
      );
    }

    return true;
  }

  private async assertLegacyOperationalAccess(
    organizationId: string,
    requiredProduct: string,
  ): Promise<boolean> {
    const orgProduct = await this.prisma.organizationProduct.findFirst({
      where: {
        organizationId,
        product: { slug: requiredProduct as ProductSlug },
        status: { in: [...ORGANIZATION_PRODUCT_OPERATIONAL_ENTITLEMENT_STATUSES] },
      },
      select: { expiresAt: true },
    });

    if (!orgProduct) {
      throw new ForbiddenException(
        `Product license '${requiredProduct}' is not active for this organization`,
      );
    }

    if (isOrganizationProductLicenseTermExpired(orgProduct.expiresAt)) {
      throw new ForbiddenException(
        `Product license '${requiredProduct}' has expired for this organization`,
      );
    }

    return true;
  }
}