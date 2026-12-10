import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BillingPriceVersionStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { SubscriptionLifecycleErrorCode } from './domain/subscription-lifecycle';

export interface PriceVersionAssignabilityContext {
  priceBookId?: string | null;
  assignAt?: Date;
}

@Injectable()
export class PriceVersionAssignabilityService {
  constructor(private readonly prisma: PrismaService) {}

  async assertPriceVersionAssignable(
    priceVersionId: string,
    context: PriceVersionAssignabilityContext = {},
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    if (!priceVersionId) {
      throw new ConflictException({
        code: SubscriptionLifecycleErrorCode.PRICE_VERSION_REQUIRED,
        message: SubscriptionLifecycleErrorCode.PRICE_VERSION_REQUIRED,
      });
    }

    const assignAt = context.assignAt ?? new Date();
    const version = await tx.billingPriceVersion.findUnique({
      where: { id: priceVersionId },
      include: {
        tiers: { orderBy: { sortOrder: 'asc' } },
      },
    });

    if (!version) {
      throw new NotFoundException({
        code: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_FOUND,
        message: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_FOUND,
      });
    }

    this.assertEligible(version, context.priceBookId, assignAt);
    return version;
  }

  private assertEligible(
    version: {
      priceBookId: string;
      status: BillingPriceVersionStatus;
      publishedAt: Date | null;
      cancelledAt?: Date | null;
      effectiveFrom: Date | null;
      effectiveTo: Date | null;
      tiers: { unitPriceCents: number | null }[];
    },
    expectedPriceBookId: string | null | undefined,
    assignAt: Date,
  ) {
    const notAssignable = () =>
      new ConflictException({
        code: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_ASSIGNABLE,
        message: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_ASSIGNABLE,
      });

    if (version.publishedAt == null) {
      throw notAssignable();
    }

    if (version.status !== BillingPriceVersionStatus.ACTIVE) {
      throw notAssignable();
    }

    if (version.cancelledAt != null) {
      throw notAssignable();
    }

    if (expectedPriceBookId && version.priceBookId !== expectedPriceBookId) {
      throw notAssignable();
    }

    if (version.effectiveFrom && version.effectiveFrom > assignAt) {
      throw notAssignable();
    }

    if (version.effectiveTo && version.effectiveTo <= assignAt) {
      throw notAssignable();
    }

    if (version.tiers.length < 1) {
      throw notAssignable();
    }

    if (version.tiers.some((tier) => tier.unitPriceCents == null)) {
      throw notAssignable();
    }
  }
}