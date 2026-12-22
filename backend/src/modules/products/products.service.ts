import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PRODUCT_CATALOG_ADMISSION_OPERATION,
  assertProductCatalogAdmissionAllowed,
  isOrganizationProductAdmissionCreate,
  isOrganizationProductAdmissionReactivation,
  isVehicleAccessScopeBroadening,
  lockProductCatalogRowBySlug,
} from './product-catalog-admission.authority';
import {
  OrganizationProduct,
  OrganizationProductVehicleAccessMode,
  OrgProductPlan,
  OrgProductStatus,
  ProductCatalogStatus,
  ProductSlug,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { MasterAdminAuditAction } from '@modules/activity-log/master-admin-audit.contract';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { defaultVehicleAccessModeForNewAssignment } from './organization-product-vehicle-access-defaults';
import {
  assertPlatformProductAssignable,
  assertPlatformProductCatalogStatusTransition,
  assertPlatformProductMetadataEditable,
  assertRetiredPlatformVehicleAccessModeMutation,
} from './retired-platform-product-slugs';
import type { ParsedProductMetadataPatch } from './parse-product-metadata-patch';
import type { ParsedProductCatalogStatusPatch } from './parse-product-catalog-status-patch';
import {
  buildProductCatalogStatusImpactSnapshot,
  type ProductCatalogStatusImpactSnapshot,
} from './product-catalog-status-impact.util';
import {
  buildProductCatalogStatusAuditInput,
  persistProductCatalogStatusMandatoryAuditTx,
} from './product-catalog-status-mandatory-audit.util';
import {
  buildProductMetadataAuditInput,
  persistProductMetadataMandatoryAuditTx,
} from './product-metadata-mandatory-audit.util';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { BillingEntitlementResolver } from '@modules/billing/billing-entitlement-resolver.service';
import { mapProductSlugToBillingProductKind } from '@modules/billing/domain/mappers/billing-legacy.mappers';

/** PH-B-CPA (SUB-P2-PR-011): converge billing assign-rental/fleet with catalog assign; default off. */
export const CPA_ASSIGN_PATH_UNIFIED_ENV = 'CPA_ASSIGN_PATH_UNIFIED' as const;

export function isCpaAssignPathUnifiedEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[CPA_ASSIGN_PATH_UNIFIED_ENV] === 'true';
}

/**
 * OD-CBE-P2-002 — prepared assignment (TRIAL) vs operational ACTIVE when commercial contract ready.
 * When unified path is off, preserves legacy unconditional ACTIVE on master assign.
 */
export async function resolveCommercialAssignTargetStatus(input: {
  organizationId: string;
  productSlug: ProductSlug;
  billingResolver: BillingEntitlementResolver;
  unifiedEnabled: boolean;
}): Promise<OrgProductStatus> {
  if (!input.unifiedEnabled) {
    return OrgProductStatus.ACTIVE;
  }

  const snapshot = await input.billingResolver.resolve(input.organizationId);
  const requiredKind = mapProductSlugToBillingProductKind(input.productSlug);
  const billingSupportsProduct =
    snapshot.active &&
    (snapshot.baseProduct == null || snapshot.baseProduct === requiredKind);

  return billingSupportsProduct ? OrgProductStatus.ACTIVE : OrgProductStatus.TRIAL;
}

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Active',
  TRIAL: 'Trial',
  SUSPENDED: 'Inactive',
  CANCELLED: 'Inactive',
};

const PLAN_LABELS: Record<string, string> = {
  STARTER: 'Starter',
  BUSINESS: 'Business',
  PROFESSIONAL: 'Professional',
  ENTERPRISE: 'Enterprise',
  CUSTOM: 'Custom',
};

type MasterAdminAuditContext = {
  correlationId: string;
  route?: string;
  ipAddress?: string;
  userAgent?: string;
};

@Injectable()
export class ProductsService {
  private billingEntitlementResolver: BillingEntitlementResolver | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly masterAdminAudit: MasterAdminAuditService,
  ) {}

  /**
   * Lazy composition for Master Billing → catalog assign convergence without Nest module churn (PR-012).
   */
  static createForMasterAssignConvergence(prisma: PrismaService): ProductsService {
    const noopAudit = { record: async () => undefined } as unknown as MasterAdminAuditService;
    return new ProductsService(prisma, noopAudit);
  }

  private getBillingEntitlementResolver(): BillingEntitlementResolver {
    if (!this.billingEntitlementResolver) {
      this.billingEntitlementResolver = new BillingEntitlementResolver(this.prisma);
    }
    return this.billingEntitlementResolver;
  }

  /**
   * Single catalog assign entry for Master Admin and billing plan assign convergence (SUB-F-004).
   */
  async synchronizeOrganizationProductFromMasterBillingPlan(input: {
    orgId: string;
    billingProductKey: 'RENTAL' | 'FLEET';
    actorUserId: string;
    audit?: MasterAdminAuditContext;
  }): Promise<OrganizationProduct> {
    const productSlug =
      input.billingProductKey === 'RENTAL' ? ProductSlug.RENTAL : ProductSlug.FLEET;
    return this.assignProductForMasterAdmin({
      orgId: input.orgId,
      productSlug,
      actorUserId: input.actorUserId,
      audit: input.audit,
    });
  }

  async findAll() {
    const products = await this.prisma.product.findMany({
      include: {
        organizationProducts: {
          where: { status: { in: ['ACTIVE', 'TRIAL'] } },
          select: { id: true },
        },
      },
      orderBy: { slug: 'asc' },
    });

    return products.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description ?? '',
      catalogStatus: p.catalogStatus,
      organizationsCount: p.organizationProducts.length,
    }));
  }

  async findOrgProducts(orgId: string) {
    const orgProducts = await this.prisma.organizationProduct.findMany({
      where: { organizationId: orgId },
      include: { product: true },
      orderBy: { createdAt: 'desc' },
    });

    return orgProducts.map((op) => ({
      id: op.id,
      name: op.product.name,
      productSlug: op.product.slug,
      status: STATUS_LABELS[op.status] ?? op.status,
      plan: PLAN_LABELS[op.plan] ?? op.plan,
      vehicleAccessMode: op.vehicleAccessMode,
    }));
  }

  private storageDescription(description: string | null): string | null {
    return description;
  }

  private descriptionsEqual(a: string | null, b: string | null): boolean {
    return (a ?? null) === (b ?? null);
  }

  async findCatalogProductBySlug(productSlug: ProductSlug) {
    const product = await this.prisma.product.findUnique({
      where: { slug: productSlug },
      include: {
        organizationProducts: {
          where: { status: { in: ['ACTIVE', 'TRIAL'] } },
          select: { id: true },
        },
      },
    });
    if (!product) {
      throw new NotFoundException(`Product with slug "${productSlug}" not found`);
    }
    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      description: product.description ?? '',
      catalogStatus: product.catalogStatus,
      organizationsCount: product.organizationProducts.length,
    };
  }

  async updateProductMetadataForMasterAdmin(input: {
    productSlug: ProductSlug;
    patch: ParsedProductMetadataPatch;
    actorUserId: string;
    audit: MasterAdminAuditContext;
  }) {
    assertPlatformProductMetadataEditable(input.productSlug);

    const product = await this.prisma.product.findUnique({
      where: { slug: input.productSlug },
    });
    if (!product) {
      throw new NotFoundException(`Product with slug "${input.productSlug}" not found`);
    }

    const currentName = product.name;
    const currentDescription = this.storageDescription(product.description);

    if (
      currentName !== input.patch.ifCurrentName ||
      !this.descriptionsEqual(currentDescription, input.patch.ifCurrentDescription)
    ) {
      throw new ConflictException(
        'Product metadata changed concurrently; reload and retry with current name and description',
      );
    }

    const targetDescription = this.storageDescription(input.patch.description);
    const willMutate =
      currentName !== input.patch.name ||
      !this.descriptionsEqual(currentDescription, targetDescription);

    if (!willMutate) {
      return this.findCatalogProductBySlug(input.productSlug);
    }

    const before = { name: currentName, description: currentDescription };
    const after = { name: input.patch.name, description: targetDescription };

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.updateMany({
        where: {
          id: product.id,
          slug: input.productSlug,
          name: input.patch.ifCurrentName,
          description:
            input.patch.ifCurrentDescription === null
              ? { equals: null }
              : input.patch.ifCurrentDescription,
        },
        data: {
          name: input.patch.name,
          description: targetDescription,
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException(
          'Product metadata changed concurrently; reload and retry with current name and description',
        );
      }

      await persistProductMetadataMandatoryAuditTx(
        tx,
        buildProductMetadataAuditInput({
          actorUserId: input.actorUserId,
          productId: product.id,
          productSlug: input.productSlug,
          correlationId: input.audit.correlationId,
          route: input.audit.route,
          ipAddress: input.audit.ipAddress,
          userAgent: input.audit.userAgent,
          mfaStepUpAction: STEP_UP_ACTION.MASTER_ORGANIZATION,
          before,
          after,
        }),
      );
    });

    return this.findCatalogProductBySlug(input.productSlug);
  }

  async getProductCatalogStatusImpact(
    productSlug: ProductSlug,
    requestedTargetCatalogStatus?: ProductCatalogStatus | null,
  ): Promise<ProductCatalogStatusImpactSnapshot> {
    const product = await this.prisma.product.findUnique({
      where: { slug: productSlug },
    });
    if (!product) {
      throw new NotFoundException(`Product with slug "${productSlug}" not found`);
    }
    return buildProductCatalogStatusImpactSnapshot(this.prisma, {
      productId: product.id,
      productSlug,
      currentCatalogStatus: product.catalogStatus,
      requestedTargetCatalogStatus: requestedTargetCatalogStatus ?? null,
    });
  }

  async updateProductCatalogStatusForMasterAdmin(input: {
    productSlug: ProductSlug;
    patch: ParsedProductCatalogStatusPatch;
    actorUserId: string;
    audit: MasterAdminAuditContext;
  }) {
    assertPlatformProductCatalogStatusTransition({
      productSlug: input.productSlug,
      from: input.patch.ifCurrentCatalogStatus,
      to: input.patch.catalogStatus,
    });

    const product = await this.prisma.product.findUnique({
      where: { slug: input.productSlug },
    });
    if (!product) {
      throw new NotFoundException(`Product with slug "${input.productSlug}" not found`);
    }

    if (product.catalogStatus !== input.patch.ifCurrentCatalogStatus) {
      throw new ConflictException(
        'Product catalog status changed concurrently; reload impact preview and retry with current status',
      );
    }

    assertPlatformProductCatalogStatusTransition({
      productSlug: input.productSlug,
      from: product.catalogStatus,
      to: input.patch.catalogStatus,
    });

    const before = { catalogStatus: product.catalogStatus };
    const after = { catalogStatus: input.patch.catalogStatus };

    let impactAtCommit: ProductCatalogStatusImpactSnapshot | null = null;
    let isNoopUnderLock = false;

    await this.prisma.$transaction(async (tx) => {
      const locked = await lockProductCatalogRowBySlug(tx, input.productSlug);
      if (!locked) {
        throw new NotFoundException(`Product with slug "${input.productSlug}" not found`);
      }
      if (locked.catalogStatus !== input.patch.ifCurrentCatalogStatus) {
        throw new ConflictException(
          'Product catalog status changed concurrently; reload impact preview and retry with current status',
        );
      }
      if (locked.catalogStatus === input.patch.catalogStatus) {
        impactAtCommit = await buildProductCatalogStatusImpactSnapshot(tx, {
          productId: locked.id,
          productSlug: input.productSlug,
          currentCatalogStatus: locked.catalogStatus,
          requestedTargetCatalogStatus: input.patch.catalogStatus,
        });
        isNoopUnderLock = true;
        return;
      }

      assertPlatformProductCatalogStatusTransition({
        productSlug: input.productSlug,
        from: locked.catalogStatus,
        to: input.patch.catalogStatus,
      });

      impactAtCommit = await buildProductCatalogStatusImpactSnapshot(tx, {
        productId: locked.id,
        productSlug: input.productSlug,
        currentCatalogStatus: locked.catalogStatus,
        requestedTargetCatalogStatus: input.patch.catalogStatus,
      });

      const updated = await tx.product.updateMany({
        where: {
          id: locked.id,
          slug: input.productSlug,
          catalogStatus: input.patch.ifCurrentCatalogStatus,
        },
        data: { catalogStatus: input.patch.catalogStatus },
      });

      if (updated.count !== 1) {
        throw new ConflictException(
          'Product catalog status changed concurrently; reload impact preview and retry with current status',
        );
      }

      await persistProductCatalogStatusMandatoryAuditTx(
        tx,
        buildProductCatalogStatusAuditInput({
          actorUserId: input.actorUserId,
          productId: locked.id,
          productSlug: input.productSlug,
          correlationId: input.audit.correlationId,
          route: input.audit.route,
          ipAddress: input.audit.ipAddress,
          userAgent: input.audit.userAgent,
          mfaStepUpAction: STEP_UP_ACTION.MASTER_ORGANIZATION,
          changeReason: input.patch.changeReason,
          before,
          after,
          impactSnapshot: impactAtCommit,
        }),
      );
    });

    if (isNoopUnderLock) {
      return {
        product: await this.findCatalogProductBySlug(input.productSlug),
        impact:
          impactAtCommit ??
          (await this.getProductCatalogStatusImpact(input.productSlug, input.patch.catalogStatus)),
        noop: true as const,
      };
    }

    const impact =
      impactAtCommit ??
      (await buildProductCatalogStatusImpactSnapshot(this.prisma, {
        productId: product.id,
        productSlug: input.productSlug,
        currentCatalogStatus: input.patch.catalogStatus,
        requestedTargetCatalogStatus: input.patch.catalogStatus,
      }));

    return {
      product: await this.findCatalogProductBySlug(input.productSlug),
      impact,
      noop: false as const,
    };
  }

  async getProductStats() {
    const products = await this.prisma.product.findMany({
      include: {
        organizationProducts: {
          select: { status: true },
        },
      },
      orderBy: { slug: 'asc' },
    });

    return products.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      catalogStatus: p.catalogStatus,
      totalOrgs: p.organizationProducts.length,
      active: p.organizationProducts.filter((op) => op.status === 'ACTIVE').length,
      trial: p.organizationProducts.filter((op) => op.status === 'TRIAL').length,
    }));
  }

  /**
   * Legacy assign path — preserves Rental/admin callers without MFA audit envelope.
   * Does not change vehicleAccessMode on update.
   */
  async assignProduct(
    orgId: string,
    productSlug: string,
    plan?: string,
  ): Promise<OrganizationProduct> {
    assertPlatformProductAssignable(productSlug);
    const slug = productSlug as ProductSlug;
    const planValue = (plan as OrgProductPlan) || OrgProductPlan.STARTER;

    return this.prisma.$transaction(async (tx) => {
      const catalog = await lockProductCatalogRowBySlug(tx, slug);
      if (!catalog) {
        throw new NotFoundException(`Product with slug "${productSlug}" not found`);
      }

      const existing = await tx.organizationProduct.findUnique({
        where: {
          organizationId_productId: { organizationId: orgId, productId: catalog.id },
        },
      });

      if (isOrganizationProductAdmissionCreate(existing)) {
        assertProductCatalogAdmissionAllowed(
          catalog.catalogStatus,
          PRODUCT_CATALOG_ADMISSION_OPERATION.ORGANIZATION_PRODUCT_NEW,
          slug,
        );
      } else if (
        isOrganizationProductAdmissionReactivation(existing!.status, OrgProductStatus.ACTIVE)
      ) {
        assertProductCatalogAdmissionAllowed(
          catalog.catalogStatus,
          PRODUCT_CATALOG_ADMISSION_OPERATION.ORGANIZATION_PRODUCT_REACTIVATION,
          slug,
        );
      }

      const vehicleAccessMode = defaultVehicleAccessModeForNewAssignment(catalog.slug);

      return tx.organizationProduct.upsert({
        where: {
          organizationId_productId: { organizationId: orgId, productId: catalog.id },
        },
        create: {
          organizationId: orgId,
          productId: catalog.id,
          plan: planValue,
          status: OrgProductStatus.ACTIVE,
          vehicleAccessMode,
          activatedAt: new Date(),
        },
        update: {
          plan: planValue,
          status: OrgProductStatus.ACTIVE,
        },
      });
    });
  }

  async assignProductForMasterAdmin(input: {
    orgId: string;
    productSlug: ProductSlug;
    plan?: string;
    /** Omitted on reassignment preserves the stored mode; required implicitly for new rows via defaults. */
    vehicleAccessMode?: OrganizationProductVehicleAccessMode;
    actorUserId: string;
    audit?: MasterAdminAuditContext;
  }): Promise<OrganizationProduct> {
    assertPlatformProductAssignable(input.productSlug);
    const planValue = (input.plan as OrgProductPlan) || OrgProductPlan.STARTER;
    const cpaUnified = isCpaAssignPathUnifiedEnabled();
    const targetStatus = await resolveCommercialAssignTargetStatus({
      organizationId: input.orgId,
      productSlug: input.productSlug,
      billingResolver: this.getBillingEntitlementResolver(),
      unifiedEnabled: cpaUnified,
    });

    type AssignTxOutcome =
      | { kind: 'noop'; row: OrganizationProduct }
      | {
          kind: 'reassign';
          row: OrganizationProduct;
          before: { plan: OrgProductPlan; status: OrgProductStatus };
        }
      | {
          kind: 'assign';
          row: OrganizationProduct;
          vehicleAccessModeForCreate: OrganizationProductVehicleAccessMode;
        };

    const outcome = await this.prisma.$transaction(async (tx): Promise<AssignTxOutcome> => {
      const catalog = await lockProductCatalogRowBySlug(tx, input.productSlug);
      if (!catalog) {
        throw new NotFoundException(`Product with slug "${input.productSlug}" not found`);
      }

      const existing = await tx.organizationProduct.findUnique({
        where: {
          organizationId_productId: { organizationId: input.orgId, productId: catalog.id },
        },
      });

      if (existing) {
        if (
          input.vehicleAccessMode !== undefined &&
          input.vehicleAccessMode !== existing.vehicleAccessMode
        ) {
          throw new BadRequestException(
            'vehicleAccessMode cannot be changed via assign; use PATCH vehicle-access-mode',
          );
        }
        const willMutate = existing.plan !== planValue || existing.status !== targetStatus;
        if (!willMutate) {
          return { kind: 'noop', row: existing };
        }
        if (isOrganizationProductAdmissionReactivation(existing.status, targetStatus)) {
          assertProductCatalogAdmissionAllowed(
            catalog.catalogStatus,
            PRODUCT_CATALOG_ADMISSION_OPERATION.ORGANIZATION_PRODUCT_REACTIVATION,
            input.productSlug,
          );
        }
        const updated = await tx.organizationProduct.update({
          where: { id: existing.id },
          data: {
            plan: planValue,
            status: targetStatus,
          },
        });
        return {
          kind: 'reassign',
          row: updated,
          before: { plan: existing.plan, status: existing.status },
        };
      }

      assertProductCatalogAdmissionAllowed(
        catalog.catalogStatus,
        PRODUCT_CATALOG_ADMISSION_OPERATION.ORGANIZATION_PRODUCT_NEW,
        input.productSlug,
      );

      const vehicleAccessModeForCreate =
        input.vehicleAccessMode ?? defaultVehicleAccessModeForNewAssignment(catalog.slug);

      const created = await tx.organizationProduct.create({
        data: {
          organizationId: input.orgId,
          productId: catalog.id,
          plan: planValue,
          status: targetStatus,
          vehicleAccessMode: vehicleAccessModeForCreate,
          activatedAt: new Date(),
        },
      });

      return { kind: 'assign', row: created, vehicleAccessModeForCreate };
    });

    if (input.audit && outcome.kind === 'reassign') {
      await this.masterAdminAudit.record({
        auditAction: MasterAdminAuditAction.PRIVILEGED_HTTP_MUTATION,
        actorUserId: input.actorUserId,
        actorPlatformRole: 'MASTER_ADMIN',
        targetOrganizationId: input.orgId,
        entityId: outcome.row.id,
        description: `Organization product reassigned (${input.productSlug})`,
        correlationId: input.audit.correlationId,
        route: input.audit.route,
        ipAddress: input.audit.ipAddress,
        userAgent: input.audit.userAgent,
        changeSummary: 'reassign',
        before: outcome.before,
        after: { plan: outcome.row.plan, status: outcome.row.status },
        metadata: {
          domain: 'organization_product',
          action: 'reassign',
          productSlug: input.productSlug,
          vehicleAccessMode: outcome.row.vehicleAccessMode,
        },
      });
    } else if (input.audit && outcome.kind === 'assign') {
      await this.masterAdminAudit.record({
        auditAction: MasterAdminAuditAction.PRIVILEGED_HTTP_MUTATION,
        actorUserId: input.actorUserId,
        actorPlatformRole: 'MASTER_ADMIN',
        targetOrganizationId: input.orgId,
        entityId: outcome.row.id,
        description: `Organization product assigned (${input.productSlug}) with vehicle access mode ${outcome.vehicleAccessModeForCreate}`,
        correlationId: input.audit.correlationId,
        route: input.audit.route,
        ipAddress: input.audit.ipAddress,
        userAgent: input.audit.userAgent,
        changeSummary: 'assign',
        after: {
          productSlug: input.productSlug,
          vehicleAccessMode: outcome.vehicleAccessModeForCreate,
          status: outcome.row.status,
        },
        metadata: { domain: 'organization_product', action: 'assign' },
      });
    }

    return outcome.row;
  }

  async updateVehicleAccessMode(input: {
    orgId: string;
    productSlug: ProductSlug;
    vehicleAccessMode: OrganizationProductVehicleAccessMode;
    ifCurrentVehicleAccessMode: OrganizationProductVehicleAccessMode;
    actorUserId: string;
    audit?: MasterAdminAuditContext;
  }): Promise<OrganizationProduct> {
    const result = await this.prisma.$transaction(async (tx) => {
      const catalog = await lockProductCatalogRowBySlug(tx, input.productSlug);
      if (!catalog) {
        throw new NotFoundException(`Product with slug "${input.productSlug}" not found`);
      }

      const orgProduct = await tx.organizationProduct.findUnique({
        where: {
          organizationId_productId: { organizationId: input.orgId, productId: catalog.id },
        },
      });
      if (!orgProduct) {
        throw new NotFoundException('Organization product assignment not found');
      }

      if (orgProduct.vehicleAccessMode !== input.ifCurrentVehicleAccessMode) {
        throw new ConflictException(
          `Vehicle access mode expectation mismatch; expected ${input.ifCurrentVehicleAccessMode}, found ${orgProduct.vehicleAccessMode}`,
        );
      }

      if (orgProduct.vehicleAccessMode === input.vehicleAccessMode) {
        return orgProduct;
      }

      assertRetiredPlatformVehicleAccessModeMutation({
        productSlug: input.productSlug,
        from: orgProduct.vehicleAccessMode,
        to: input.vehicleAccessMode,
      });

      if (isVehicleAccessScopeBroadening(orgProduct.vehicleAccessMode, input.vehicleAccessMode)) {
        assertProductCatalogAdmissionAllowed(
          catalog.catalogStatus,
          PRODUCT_CATALOG_ADMISSION_OPERATION.VEHICLE_ACCESS_MODE_BROADEN,
          input.productSlug,
        );
      }

      const updated = await tx.organizationProduct.updateMany({
        where: {
          id: orgProduct.id,
          organizationId: input.orgId,
          vehicleAccessMode: input.ifCurrentVehicleAccessMode,
        },
        data: {
          vehicleAccessMode: input.vehicleAccessMode,
        },
      });

      if (updated.count !== 1) {
        const current = await tx.organizationProduct.findUnique({ where: { id: orgProduct.id } });
        if (!current) {
          throw new NotFoundException('Organization product assignment not found');
        }
        throw new ConflictException(
          `Vehicle access mode changed concurrently; expected ${input.ifCurrentVehicleAccessMode}, found ${current.vehicleAccessMode}`,
        );
      }

      return tx.organizationProduct.findUniqueOrThrow({
        where: { id: orgProduct.id },
      });
    });

    if (
      input.audit &&
      input.ifCurrentVehicleAccessMode !== input.vehicleAccessMode &&
      input.vehicleAccessMode === OrganizationProductVehicleAccessMode.ORGANIZATION_WIDE
    ) {
      await this.masterAdminAudit.record({
        auditAction: MasterAdminAuditAction.PRIVILEGED_HTTP_MUTATION,
        actorUserId: input.actorUserId,
        actorPlatformRole: 'MASTER_ADMIN',
        targetOrganizationId: input.orgId,
        entityId: result.id,
        description: `Organization product vehicle access mode broadened to ORGANIZATION_WIDE (${input.productSlug})`,
        correlationId: input.audit.correlationId,
        route: input.audit.route,
        ipAddress: input.audit.ipAddress,
        userAgent: input.audit.userAgent,
        changeSummary: 'vehicle-access-mode-broaden',
        before: { vehicleAccessMode: input.ifCurrentVehicleAccessMode },
        after: { vehicleAccessMode: input.vehicleAccessMode },
        metadata: { domain: 'organization_product', action: 'vehicle_access_mode_patch' },
      });
    } else if (input.audit && input.ifCurrentVehicleAccessMode !== input.vehicleAccessMode) {
      await this.masterAdminAudit.record({
        auditAction: MasterAdminAuditAction.PRIVILEGED_HTTP_MUTATION,
        actorUserId: input.actorUserId,
        actorPlatformRole: 'MASTER_ADMIN',
        targetOrganizationId: input.orgId,
        entityId: result.id,
        description: `Organization product vehicle access mode set to ${input.vehicleAccessMode} (${input.productSlug})`,
        correlationId: input.audit.correlationId,
        route: input.audit.route,
        ipAddress: input.audit.ipAddress,
        userAgent: input.audit.userAgent,
        changeSummary: 'vehicle-access-mode-narrow',
        before: { vehicleAccessMode: input.ifCurrentVehicleAccessMode },
        after: { vehicleAccessMode: input.vehicleAccessMode },
        metadata: { domain: 'organization_product', action: 'vehicle_access_mode_patch' },
      });
    }

    return result;
  }

  async removeProduct(
    orgId: string,
    productSlug: string,
    masterAdmin?: { actorUserId: string; audit: MasterAdminAuditContext },
  ): Promise<OrganizationProduct> {
    const product = await this.prisma.product.findUnique({
      where: { slug: productSlug as ProductSlug },
    });
    if (!product) {
      throw new NotFoundException(`Product with slug "${productSlug}" not found`);
    }

    const orgProduct = await this.prisma.organizationProduct.findUnique({
      where: {
        organizationId_productId: { organizationId: orgId, productId: product.id },
      },
    });
    if (!orgProduct) {
      throw new NotFoundException('Organization product assignment not found');
    }

    const deleted = await this.prisma.organizationProduct.delete({
      where: { id: orgProduct.id },
    });

    if (masterAdmin) {
      await this.masterAdminAudit.record({
        auditAction: MasterAdminAuditAction.PRIVILEGED_HTTP_MUTATION,
        actorUserId: masterAdmin.actorUserId,
        actorPlatformRole: 'MASTER_ADMIN',
        targetOrganizationId: orgId,
        entityId: orgProduct.id,
        description: `Organization product removed (${productSlug}); vehicle grants remain until explicit revoke`,
        correlationId: masterAdmin.audit.correlationId,
        route: masterAdmin.audit.route,
        ipAddress: masterAdmin.audit.ipAddress,
        userAgent: masterAdmin.audit.userAgent,
        changeSummary: 'remove',
        before: {
          vehicleAccessMode: orgProduct.vehicleAccessMode,
          status: orgProduct.status,
        },
        metadata: { domain: 'organization_product', action: 'remove' },
      });
    }

    return deleted;
  }
}