import { Injectable, Logger } from '@nestjs/common';
import { OrgProductStatus, ProductSlug } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  isOrganizationProductLicenseTermExpired,
  isOrganizationProductOperationallyEntitled,
  ORGANIZATION_PRODUCT_OPERATIONAL_ENTITLEMENT_STATUSES,
} from '@modules/products/entitlements/entitlements-policy';
import {
  BillingEntitlementAccessStatus,
  BillingEntitlementSnapshot,
} from './domain/billing-entitlements';
import type { ResolveBillingEntitlementsOptions } from './billing-entitlement-resolver.service';

export interface BillingEntitlementSnapshotPort {
  resolve(
    organizationId: string,
    opts?: ResolveBillingEntitlementsOptions,
  ): Promise<BillingEntitlementSnapshot>;
}
import { SubscriptionStatus } from './domain/billing-domain.types';
import { mapProductSlugToBillingProductKind } from './domain/mappers/billing-legacy.mappers';
import { FreeLicenseGrantMarkerService } from './free-license/free-license-grant-marker.service';

export const ENTITLEMENT_BRIDGE_READ_PERCENT_ENV = 'ENTITLEMENT_BRIDGE_READ_PERCENT' as const;
export const BILLING_COMMERCIAL_BLOCK_ENV = 'BILLING_COMMERCIAL_BLOCK' as const;

export const ProductiveAccessDecision = {
  ALLOW: 'ALLOW',
  DENY: 'DENY',
  LIMITED: 'LIMITED',
} as const;

export type ProductiveAccessDecision =
  (typeof ProductiveAccessDecision)[keyof typeof ProductiveAccessDecision];

export const EntitlementBridgeEffectivePath = {
  BRIDGE: 'BRIDGE',
  LEGACY: 'LEGACY',
  LEGACY_COMMERCIAL_BLOCK: 'LEGACY_COMMERCIAL_BLOCK',
} as const;

export type EntitlementBridgeEffectivePath =
  (typeof EntitlementBridgeEffectivePath)[keyof typeof EntitlementBridgeEffectivePath];

export const EntitlementBridgeReasonCode = {
  COMMERCIAL_BLOCK: 'COMMERCIAL_BLOCK',
  BRIDGE_LEGACY_MISMATCH: 'BRIDGE_LEGACY_MISMATCH',
  NO_BILLING_CONTRACT: 'NO_BILLING_CONTRACT',
  BILLING_NOT_ACTIVE: 'BILLING_NOT_ACTIVE',
  NO_OPS_ASSIGN: 'NO_OPS_ASSIGN',
  OPS_NOT_OPERATIONAL: 'OPS_NOT_OPERATIONAL',
  OPS_SUSPENDED: 'OPS_SUSPENDED',
  OPS_LICENSE_EXPIRED: 'OPS_LICENSE_EXPIRED',
  PRODUCT_KIND_MISMATCH: 'PRODUCT_KIND_MISMATCH',
  COMMERCIAL_GRACE: 'COMMERCIAL_GRACE',
  COMMERCIAL_SCHEDULED_CANCEL: 'COMMERCIAL_SCHEDULED_CANCEL',
  AUTHORIZED_OPS_ONLY: 'AUTHORIZED_OPS_ONLY',
  FREE_LICENSE_AUTHORIZED: 'FREE_LICENSE_AUTHORIZED',
} as const;

export type EntitlementBridgeReasonCode =
  (typeof EntitlementBridgeReasonCode)[keyof typeof EntitlementBridgeReasonCode];

export type CommercialAccessState =
  | 'NONE'
  | 'INACTIVE'
  | 'ACTIVE'
  | 'TRIALING'
  | 'GRACE'
  | 'SCHEDULED_CANCEL'
  | 'PAUSED'
  | 'BLOCKED';

export interface OpsAssignOverlay {
  productSlug: string;
  status: OrgProductStatus | null;
  operationallyEntitled: boolean;
  licenseExpired: boolean;
}

export interface EntitlementBridgeShadowCompare {
  bridgeProductive: boolean;
  legacyProductive: boolean;
  mismatch: boolean;
}

export interface EntitlementBridgeEffectiveDecision {
  organizationId: string;
  productSlug: string;
  productiveEntitlement: boolean;
  productiveAccessDecision: ProductiveAccessDecision;
  commercialAccessState: CommercialAccessState;
  billingSubscriptionStatus: SubscriptionStatus | null;
  opsAssignOverlay: OpsAssignOverlay;
  reasonCodes: EntitlementBridgeReasonCode[];
  effectivePath: EntitlementBridgeEffectivePath;
  bridgeReadPercent: number;
  inBridgeCohort: boolean;
  shadow: EntitlementBridgeShadowCompare;
  billingEntitlementSnapshot: BillingEntitlementSnapshot;
  resolvedAt: string;
}

export interface ResolveEntitlementBridgeOptions extends ResolveBillingEntitlementsOptions {
  productSlug?: ProductSlug | string;
  env?: NodeJS.ProcessEnv;
}

export interface EntitlementBridgePureInput {
  organizationId: string;
  productSlug: string;
  billingSnapshot: BillingEntitlementSnapshot;
  opsAssignOverlay: OpsAssignOverlay;
  commercialBlockEnabled: boolean;
  bridgeReadPercent: number;
  asOf: Date;
  authorizedFreeLicense?: boolean;
}

export function parseEntitlementBridgeReadPercent(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env[ENTITLEMENT_BRIDGE_READ_PERCENT_ENV];
  if (raw === undefined || raw === '') {
    return 0;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return Math.min(100, Math.max(0, parsed));
}

export function isBillingCommercialBlockEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[BILLING_COMMERCIAL_BLOCK_ENV] === 'true';
}

/** Stable org cohort bucket in [0, 99] for ENTITLEMENT_BRIDGE_READ_PERCENT rollout. */
export function stableOrganizationCohortBucket(organizationId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < organizationId.length; i += 1) {
    hash ^= organizationId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

export function isOrganizationInEntitlementBridgeCohort(
  organizationId: string,
  readPercent: number,
): boolean {
  if (readPercent <= 0) {
    return false;
  }
  if (readPercent >= 100) {
    return true;
  }
  return stableOrganizationCohortBucket(organizationId) < readPercent;
}

export function mapCommercialAccessState(snapshot: BillingEntitlementSnapshot): CommercialAccessState {
  if (snapshot.source === 'NONE' || !snapshot.subscriptionStatus) {
    return 'NONE';
  }
  switch (snapshot.status) {
    case BillingEntitlementAccessStatus.ACTIVE:
      return 'ACTIVE';
    case BillingEntitlementAccessStatus.TRIALING:
      return 'TRIALING';
    case BillingEntitlementAccessStatus.GRACE_PERIOD:
      return 'GRACE';
    case BillingEntitlementAccessStatus.SCHEDULED_CANCEL:
      return 'SCHEDULED_CANCEL';
    case BillingEntitlementAccessStatus.PAUSED:
      return 'PAUSED';
    case BillingEntitlementAccessStatus.INACTIVE:
      return 'INACTIVE';
    default:
      return 'INACTIVE';
  }
}

export function computeLegacyGuardProductiveEntitlement(
  opsAssignOverlay: OpsAssignOverlay,
): boolean {
  if (opsAssignOverlay.licenseExpired) {
    return false;
  }
  return opsAssignOverlay.operationallyEntitled;
}

export function computeBridgeProductiveEntitlement(input: {
  billingSnapshot: BillingEntitlementSnapshot;
  opsAssignOverlay: OpsAssignOverlay;
  productSlug: string;
  commercialBlockEnabled: boolean;
  authorizedFreeLicense?: boolean;
}): { productive: boolean; decision: ProductiveAccessDecision; reasonCodes: EntitlementBridgeReasonCode[] } {
  const reasonCodes: EntitlementBridgeReasonCode[] = [];
  const {
    billingSnapshot,
    opsAssignOverlay,
    productSlug,
    commercialBlockEnabled,
    authorizedFreeLicense = false,
  } = input;

  if (commercialBlockEnabled) {
    return {
      productive: false,
      decision: ProductiveAccessDecision.DENY,
      reasonCodes: [EntitlementBridgeReasonCode.COMMERCIAL_BLOCK],
    };
  }

  if (opsAssignOverlay.licenseExpired) {
    reasonCodes.push(EntitlementBridgeReasonCode.OPS_LICENSE_EXPIRED);
    return {
      productive: false,
      decision: ProductiveAccessDecision.DENY,
      reasonCodes,
    };
  }

  if (opsAssignOverlay.status === OrgProductStatus.SUSPENDED) {
    reasonCodes.push(EntitlementBridgeReasonCode.OPS_SUSPENDED);
    return {
      productive: false,
      decision: ProductiveAccessDecision.DENY,
      reasonCodes,
    };
  }

  if (authorizedFreeLicense) {
    reasonCodes.push(EntitlementBridgeReasonCode.FREE_LICENSE_AUTHORIZED);
    return {
      productive: true,
      decision: ProductiveAccessDecision.ALLOW,
      reasonCodes,
    };
  }

  if (!opsAssignOverlay.operationallyEntitled) {
    reasonCodes.push(
      opsAssignOverlay.status == null
        ? EntitlementBridgeReasonCode.NO_OPS_ASSIGN
        : EntitlementBridgeReasonCode.OPS_NOT_OPERATIONAL,
    );
    return {
      productive: false,
      decision: ProductiveAccessDecision.DENY,
      reasonCodes,
    };
  }

  const requiredKind = mapProductSlugToBillingProductKind(productSlug);
  if (billingSnapshot.baseProduct != null && billingSnapshot.baseProduct !== requiredKind) {
    reasonCodes.push(EntitlementBridgeReasonCode.PRODUCT_KIND_MISMATCH);
    return {
      productive: false,
      decision: ProductiveAccessDecision.DENY,
      reasonCodes,
    };
  }

  if (!billingSnapshot.active || !billingSnapshot.grantsProductiveCommercialAccess) {
    reasonCodes.push(
      billingSnapshot.source === 'NONE'
        ? EntitlementBridgeReasonCode.NO_BILLING_CONTRACT
        : EntitlementBridgeReasonCode.BILLING_NOT_ACTIVE,
    );
    return {
      productive: false,
      decision: ProductiveAccessDecision.DENY,
      reasonCodes,
    };
  }

  if (billingSnapshot.status === BillingEntitlementAccessStatus.GRACE_PERIOD) {
    reasonCodes.push(EntitlementBridgeReasonCode.COMMERCIAL_GRACE);
  } else if (billingSnapshot.status === BillingEntitlementAccessStatus.SCHEDULED_CANCEL) {
    reasonCodes.push(EntitlementBridgeReasonCode.COMMERCIAL_SCHEDULED_CANCEL);
  }

  return {
    productive: true,
    decision: ProductiveAccessDecision.ALLOW,
    reasonCodes,
  };
}

export function resolveEntitlementBridgeEffectiveDecision(
  input: EntitlementBridgePureInput,
): Pick<
  EntitlementBridgeEffectiveDecision,
  | 'productiveEntitlement'
  | 'productiveAccessDecision'
  | 'commercialAccessState'
  | 'reasonCodes'
  | 'effectivePath'
  | 'inBridgeCohort'
  | 'bridgeReadPercent'
  | 'shadow'
> {
  const commercialBlockEnabled = input.commercialBlockEnabled;
  const commercialAccessState: CommercialAccessState = commercialBlockEnabled
    ? 'BLOCKED'
    : mapCommercialAccessState(input.billingSnapshot);

  const bridgeCore = computeBridgeProductiveEntitlement({
    billingSnapshot: input.billingSnapshot,
    opsAssignOverlay: input.opsAssignOverlay,
    productSlug: input.productSlug,
    commercialBlockEnabled,
    authorizedFreeLicense: input.authorizedFreeLicense,
  });

  const legacyProductive = computeLegacyGuardProductiveEntitlement(input.opsAssignOverlay);
  const shadow: EntitlementBridgeShadowCompare = {
    bridgeProductive: bridgeCore.productive,
    legacyProductive,
    mismatch: bridgeCore.productive !== legacyProductive,
  };

  const inBridgeCohort = isOrganizationInEntitlementBridgeCohort(
    input.organizationId,
    input.bridgeReadPercent,
  );

  if (inBridgeCohort) {
    return {
      productiveEntitlement: bridgeCore.productive,
      productiveAccessDecision: bridgeCore.decision,
      commercialAccessState,
      reasonCodes: bridgeCore.reasonCodes,
      effectivePath: EntitlementBridgeEffectivePath.BRIDGE,
      inBridgeCohort: true,
      bridgeReadPercent: input.bridgeReadPercent,
      shadow,
    };
  }

  if (shadow.mismatch) {
    const reasonCodes = [
      EntitlementBridgeReasonCode.BRIDGE_LEGACY_MISMATCH,
      ...bridgeCore.reasonCodes,
    ];
    if (commercialBlockEnabled) {
      reasonCodes.unshift(EntitlementBridgeReasonCode.COMMERCIAL_BLOCK);
    }
    return {
      productiveEntitlement: false,
      productiveAccessDecision: ProductiveAccessDecision.DENY,
      commercialAccessState,
      reasonCodes,
      effectivePath: EntitlementBridgeEffectivePath.LEGACY_COMMERCIAL_BLOCK,
      inBridgeCohort: false,
      bridgeReadPercent: input.bridgeReadPercent,
      shadow,
    };
  }

  return {
    productiveEntitlement: legacyProductive,
    productiveAccessDecision: legacyProductive
      ? ProductiveAccessDecision.ALLOW
      : ProductiveAccessDecision.DENY,
    commercialAccessState,
    reasonCodes: legacyProductive ? [] : bridgeCore.reasonCodes,
    effectivePath: EntitlementBridgeEffectivePath.LEGACY,
    inBridgeCohort: false,
    bridgeReadPercent: input.bridgeReadPercent,
    shadow,
  };
}

@Injectable()
export class EntitlementBridgeService {
  private readonly logger = new Logger(EntitlementBridgeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly billingEntitlementSnapshot: BillingEntitlementSnapshotPort,
    private readonly freeLicenseMarkers: FreeLicenseGrantMarkerService,
  ) {}

  async resolveEffectiveDecision(
    organizationId: string,
    options: ResolveEntitlementBridgeOptions = {},
  ): Promise<EntitlementBridgeEffectiveDecision> {
    const env = options.env ?? process.env;
    const asOf = options.asOf ?? new Date();
    const productSlug = (options.productSlug ?? ProductSlug.RENTAL) as string;
    const bridgeReadPercent = parseEntitlementBridgeReadPercent(env);
    const commercialBlockEnabled = isBillingCommercialBlockEnabled(env);

    const billingEntitlementSnapshot = await this.billingEntitlementSnapshot.resolve(
      organizationId,
      { asOf },
    );

    const opsAssignOverlay = await this.loadOpsAssignOverlay(organizationId, productSlug, asOf);

    const freeLicenseMarker = await this.freeLicenseMarkers.resolveProductMarker({
      organizationId,
      productSlug,
      asOf,
    });

    const partial = resolveEntitlementBridgeEffectiveDecision({
      organizationId,
      productSlug,
      billingSnapshot: billingEntitlementSnapshot,
      opsAssignOverlay,
      commercialBlockEnabled,
      bridgeReadPercent,
      asOf,
      authorizedFreeLicense: freeLicenseMarker.active,
    });

    if (partial.shadow.mismatch) {
      this.logger.debug(
        `Entitlement bridge shadow mismatch org=${organizationId} slug=${productSlug} ` +
          `bridge=${partial.shadow.bridgeProductive} legacy=${partial.shadow.legacyProductive} ` +
          `path=${partial.effectivePath}`,
      );
    }

    return {
      organizationId,
      productSlug,
      billingSubscriptionStatus: billingEntitlementSnapshot.subscriptionStatus,
      opsAssignOverlay,
      billingEntitlementSnapshot,
      resolvedAt: asOf.toISOString(),
      ...partial,
    };
  }

  private async loadOpsAssignOverlay(
    organizationId: string,
    productSlug: string,
    asOf: Date,
  ): Promise<OpsAssignOverlay> {
    const row = await this.prisma.organizationProduct.findFirst({
      where: {
        organizationId,
        product: { slug: productSlug as ProductSlug },
      },
      select: {
        status: true,
        expiresAt: true,
      },
    });

    if (!row) {
      return {
        productSlug,
        status: null,
        operationallyEntitled: false,
        licenseExpired: false,
      };
    }

    const licenseExpired = isOrganizationProductLicenseTermExpired(row.expiresAt, asOf);

    return {
      productSlug,
      status: row.status,
      operationallyEntitled:
        !licenseExpired && isOrganizationProductOperationallyEntitled(row.status),
      licenseExpired,
    };
  }
}

/** Exported for guard parity tests — mirrors ProductLicenseGuard organization_product lookup semantics. */
export const ENTITLEMENT_BRIDGE_LEGACY_GUARD_STATUSES = ORGANIZATION_PRODUCT_OPERATIONAL_ENTITLEMENT_STATUSES;