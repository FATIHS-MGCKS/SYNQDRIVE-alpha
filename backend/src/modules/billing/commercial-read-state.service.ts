import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@shared/database/prisma.service';
import { BillingEntitlementResolver } from './billing-entitlement-resolver.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { GraceStateService } from './dunning/grace-state.service';
import { SubscriptionResolverService } from './resolvers/subscription-resolver.service';
import { QuantityResolverService } from './resolvers/quantity-resolver.service';
import { BillingEntitlementSnapshot } from './domain/billing-entitlements';
import { ResolvedOrganizationContract } from './domain/billing-resolver.types';
import type { Opd01DunningSnapshot } from './dunning/grace-state.service';
import {
  CommercialReadStateContractDto,
  CommercialReadStateDto,
  CommercialReadStateDunningDto,
  CommercialReadStateEntitlementDto,
  CommercialReadStateSectionErrorDto,
} from './dto/commercial-read-state.dto';

export const COMMERCIAL_READ_STATE_ORG_MISMATCH_CODE =
  'COMMERCIAL_READ_STATE_ORG_MISMATCH' as const;

export function assertCommercialReadStateOrganizationBinding(
  requestedOrganizationId: string,
  resourceOrganizationId: string,
): void {
  if (requestedOrganizationId !== resourceOrganizationId) {
    throw new ForbiddenException({
      code: COMMERCIAL_READ_STATE_ORG_MISMATCH_CODE,
      message: 'Commercial read-state is scoped to a single organization',
    });
  }
}

export interface ResolveCommercialReadStateOptions {
  asOf?: Date;
}

@Injectable()
export class CommercialReadStateService {
  private readonly logger = new Logger(CommercialReadStateService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlementResolver: BillingEntitlementResolver,
    private readonly subscriptionResolver: SubscriptionResolverService,
    private readonly quantityResolver: QuantityResolverService,
    private readonly lifecycle: SubscriptionLifecycleService,
    private readonly graceState: GraceStateService,
  ) {}

  async resolve(
    organizationId: string,
    opts: ResolveCommercialReadStateOptions = {},
  ): Promise<CommercialReadStateDto> {
    const asOf = opts.asOf ?? new Date();
    const sectionErrors: CommercialReadStateSectionErrorDto[] = [];

    const subscription = await this.prisma.billingSubscription.findFirst({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, organizationId: true },
    });

    if (subscription) {
      assertCommercialReadStateOrganizationBinding(
        organizationId,
        subscription.organizationId,
      );
    }

    const [entitlementResult, quantityResult] = await Promise.allSettled([
      this.entitlementResolver.resolve(organizationId, { asOf }),
      this.quantityResolver.resolveQuantity(organizationId),
    ]);

    const entitlement = this.unwrapSection(
      entitlementResult,
      'entitlement',
      'Entitlement snapshot could not be loaded.',
      sectionErrors,
      null,
    );
    const quantity = this.unwrapSection(
      quantityResult,
      'contract',
      'Billable quantity could not be loaded for contract resolution.',
      sectionErrors,
      null,
    );

    let contract: ResolvedOrganizationContract | null = null;
    try {
      contract = await this.subscriptionResolver.resolveContract(organizationId, {
        asOf,
        baseItemQuantity: quantity?.billableVehicleCount ?? 0,
      });
      assertCommercialReadStateOrganizationBinding(organizationId, contract.organizationId);
    } catch (error) {
      this.logger.warn(
        `Contract resolution failed for organization ${organizationId}: ${String(error)}`,
      );
      sectionErrors.push({
        section: 'contract',
        message: 'Contract snapshot could not be loaded.',
      });
    }

    let contractDto: CommercialReadStateContractDto | null = null;
    if (contract) {
      const dates = await this.loadSubscriptionDates(organizationId);
      let lockVersion: number | null = null;
      if (contract.subscriptionId) {
        try {
          const lifecycleContract = await this.lifecycle.getContractState(
            contract.subscriptionId,
          );
          assertCommercialReadStateOrganizationBinding(
            organizationId,
            lifecycleContract.subscription.organizationId,
          );
          lockVersion = lifecycleContract.lockVersion ?? null;
        } catch (error) {
          this.logger.warn(
            `Lifecycle contract load failed for organization ${organizationId}: ${String(error)}`,
          );
        }
      }

      contractDto = mapContractDto(contract, dates, lockVersion);
    }

    let dunningDto: CommercialReadStateDunningDto | null = null;
    if (subscription?.id) {
      try {
        const dunning = await this.graceState.resolveSnapshot(subscription.id, asOf);
        if (dunning) {
          assertCommercialReadStateOrganizationBinding(
            organizationId,
            dunning.organizationId,
          );
          dunningDto = mapDunningDto(dunning);
        }
      } catch (error) {
        if (error instanceof ForbiddenException) {
          throw error;
        }
        this.logger.warn(
          `Dunning snapshot failed for organization ${organizationId}: ${String(error)}`,
        );
        sectionErrors.push({
          section: 'dunning',
          message: 'Dunning snapshot could not be loaded.',
        });
      }
    }

    const entitlementDto = entitlement
      ? mapEntitlementDto(entitlement, contractDto?.cancellationScheduledAt ?? null)
      : null;

    const resolvedAt = new Date().toISOString();

    return {
      organizationId,
      asOf: asOf.toISOString(),
      resolvedAt,
      mutating: false,
      financialActivation: 'NONE',
      providerWrites: 'NONE',
      entitlement: entitlementDto,
      contract: contractDto,
      dunning: dunningDto,
      sectionErrors,
    };
  }

  private async loadSubscriptionDates(organizationId: string): Promise<{
    trialEndsAt: Date | null;
    startedAt: Date | null;
    cancellationScheduledAt: Date | null;
  }> {
    const subscription = await this.prisma.billingSubscription.findFirst({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        trialEndAt: true,
        startedAt: true,
        cancelAt: true,
        cancelAtPeriodEnd: true,
        currentPeriodEnd: true,
      },
    });

    if (!subscription) {
      return {
        trialEndsAt: null,
        startedAt: null,
        cancellationScheduledAt: null,
      };
    }

    const cancellationScheduledAt =
      subscription.cancelAtPeriodEnd
        ? subscription.cancelAt ?? subscription.currentPeriodEnd
        : subscription.cancelAt;

    return {
      trialEndsAt: subscription.trialEndAt,
      startedAt: subscription.startedAt,
      cancellationScheduledAt,
    };
  }

  private unwrapSection<T>(
    result: PromiseSettledResult<T>,
    section: CommercialReadStateSectionErrorDto['section'],
    message: string,
    sectionErrors: CommercialReadStateSectionErrorDto[],
    fallback: T,
  ): T {
    if (result.status === 'fulfilled') {
      return result.value;
    }
    this.logger.warn(`Commercial read-state section ${section} failed: ${String(result.reason)}`);
    if (!sectionErrors.some((entry) => entry.section === section)) {
      sectionErrors.push({ section, message });
    }
    return fallback;
  }
}

function toIso(value: Date | null | undefined): string | null {
  if (!value || Number.isNaN(value.getTime())) return null;
  return value.toISOString();
}

function mapEntitlementDto(
  snapshot: BillingEntitlementSnapshot,
  cancellationScheduledAt: string | null,
): CommercialReadStateEntitlementDto {
  return {
    status: snapshot.status,
    subscriptionStatus: snapshot.subscriptionStatus,
    active: snapshot.active,
    baseProduct: snapshot.baseProduct,
    activeAddonKeys: snapshot.activeAddonKeys,
    inGracePeriod: snapshot.inGracePeriod,
    gracePeriodEndsAt: snapshot.gracePeriodEndsAt,
    inCommercialTrial: snapshot.inCommercialTrial,
    trialEndsAt: snapshot.trialEndsAt,
    scheduledCancelAt: cancellationScheduledAt,
    resolvedAt: snapshot.resolvedAt,
  };
}

function mapContractDto(
  contract: ResolvedOrganizationContract,
  dates: {
    trialEndsAt: Date | null;
    startedAt: Date | null;
    cancellationScheduledAt: Date | null;
  },
  lockVersion: number | null,
): CommercialReadStateContractDto {
  return {
    subscriptionId: contract.subscriptionId,
    status: contract.status,
    cancelAtPeriodEnd: contract.cancelAtPeriodEnd,
    lockVersion,
    currentPeriodStart: toIso(contract.currentPeriod.start),
    currentPeriodEnd: toIso(contract.currentPeriod.end),
    trialEndsAt: toIso(dates.trialEndsAt),
    startedAt: toIso(dates.startedAt),
    cancellationScheduledAt: toIso(dates.cancellationScheduledAt),
    resolvedAt: contract.resolvedAt.toISOString(),
  };
}

function mapDunningDto(snapshot: Opd01DunningSnapshot): CommercialReadStateDunningDto {
  return {
    organizationId: snapshot.organizationId,
    billingSubscriptionId: snapshot.billingSubscriptionId,
    active: snapshot.active,
    phase: snapshot.phase,
    graceAnchorAt: snapshot.graceAnchorAt,
    gracePeriodEndsAt: snapshot.gracePeriodEndsAt,
    calendarDayOffset: snapshot.calendarDayOffset,
    productiveSuspensionDue: snapshot.productiveSuspensionDue,
    inProductiveGrace: snapshot.inProductiveGrace,
    standardGraceCalendarDays: snapshot.standardGraceCalendarDays,
  };
}