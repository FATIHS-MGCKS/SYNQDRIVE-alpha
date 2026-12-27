import { Injectable } from '@nestjs/common';
import { PrismaService } from '@shared/database/prisma.service';
import {
  EntitlementBridgeService,
  ResolveEntitlementBridgeOptions,
  EntitlementBridgeEffectiveDecision,
} from './entitlement-bridge.service';
import { FreeLicenseExpiryService } from './free-license/free-license-expiry.service';
import { FreeLicenseGrantMarkerService } from './free-license/free-license-grant-marker.service';
import { FreeLicensePersistenceService } from './free-license/free-license.persistence';
import {
  BillingEntitlementContractInput,
  BillingEntitlementSnapshot,
  resolveBillingEntitlements,
} from './domain/billing-entitlements';

export interface ResolveBillingEntitlementsOptions {
  asOf?: Date;
}

@Injectable()
export class BillingEntitlementResolver {
  private entitlementBridge: EntitlementBridgeService | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Billing-contract entitlement snapshot (commercial SSOT). Does not read organization products.
   */
  async resolve(
    organizationId: string,
    opts: ResolveBillingEntitlementsOptions = {},
  ): Promise<BillingEntitlementSnapshot> {
    const asOf = opts.asOf ?? new Date();
    const contract = await this.loadBillingContract(organizationId);
    return resolveBillingEntitlements(organizationId, contract, asOf);
  }

  /**
   * Canonical productive-access decision (Entitlement Bridge). Shadow vs legacy controlled by
   * `ENTITLEMENT_BRIDGE_READ_PERCENT`; fail-closed on bridge/legacy mismatch outside cohort.
   */
  async resolveBridgeEffectiveDecision(
    organizationId: string,
    opts: ResolveEntitlementBridgeOptions = {},
  ): Promise<EntitlementBridgeEffectiveDecision> {
    return this.getEntitlementBridge().resolveEffectiveDecision(organizationId, opts);
  }

  /** Lazily composed to avoid Nest module churn in PH-B-BRIDGE (PR-012 wires DI). */
  getEntitlementBridge(): EntitlementBridgeService {
    if (!this.entitlementBridge) {
      const freeLicensePersistence = new FreeLicensePersistenceService(this.prisma);
      const freeLicenseExpiry = new FreeLicenseExpiryService(this.prisma, freeLicensePersistence);
      const freeLicenseMarkers = new FreeLicenseGrantMarkerService(freeLicenseExpiry);
      this.entitlementBridge = new EntitlementBridgeService(
        this.prisma,
        this,
        freeLicenseMarkers,
      );
    }
    return this.entitlementBridge;
  }

  private async loadBillingContract(
    organizationId: string,
  ): Promise<BillingEntitlementContractInput> {
    const subscription = await this.prisma.billingSubscription.findFirst({
      where: {
        organizationId,
        endedAt: null,
        status: { not: 'CANCELLED' },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        cancelAtPeriodEnd: true,
        trialStartAt: true,
        trialEndAt: true,
        startedAt: true,
        endedAt: true,
        cancelAt: true,
        currentPeriodEnd: true,
        updatedAt: true,
      },
    });

    if (!subscription) {
      return { subscription: null, items: [] };
    }

    const items = await this.prisma.billingSubscriptionItem.findMany({
      where: {
        organizationId,
        subscriptionId: subscription.id,
        status: {
          notIn: ['ENDED', 'CANCELLED'],
        },
      },
      include: {
        billingProduct: {
          select: {
            key: true,
            metadata: true,
          },
        },
      },
      orderBy: { validFrom: 'desc' },
    });

    return {
      subscription,
      items: items.map((item) => ({
        id: item.id,
        itemRole: item.itemRole,
        status: item.status,
        validFrom: item.validFrom,
        validTo: item.validTo,
        updatedAt: item.updatedAt,
        productKey: item.billingProduct.key,
        metadata:
          item.metadata && typeof item.metadata === 'object' && !Array.isArray(item.metadata)
            ? (item.metadata as Record<string, unknown>)
            : item.billingProduct.metadata &&
                typeof item.billingProduct.metadata === 'object' &&
                !Array.isArray(item.billingProduct.metadata)
              ? (item.billingProduct.metadata as Record<string, unknown>)
              : null,
      })),
    };
  }
}