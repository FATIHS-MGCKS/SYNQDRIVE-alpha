import type { Type } from '@nestjs/common';
import { ProductSlug } from '@prisma/client';
import { ProductLicenseGuard } from '@modules/products/product-license.guard';

/**
 * Fleet productive-access HTTP inventory (SUB-F-015).
 *
 * Alpha has no dedicated `fleet/*` operational controllers yet; fleet surfaces live under
 * platform-admin read models and core vehicle modules. When Fleet HTTP APIs are introduced,
 * pair `@UseGuards(OrgScopingGuard, ProductLicenseGuard, …)` with `@RequireProduct(ProductSlug.FLEET)`.
 */
export const FLEET_PRODUCT_LICENSE_GUARD = ProductLicenseGuard;

export const FLEET_PRODUCT_LICENSE_REQUIRED_SLUG = ProductSlug.FLEET;

/** Controllers that must declare RequireProduct(FLEET) + ProductLicenseGuard (empty until Fleet module ships). */
export const FLEET_PRODUCT_LICENSED_CONTROLLERS: Type<unknown>[] = [];