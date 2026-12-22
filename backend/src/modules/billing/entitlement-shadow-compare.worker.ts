import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { randomUUID } from 'crypto';
import { ProductSlug } from '@prisma/client';
import { RuntimeStatusRegistry } from '@modules/observability/runtime-status.registry';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';
import { PrismaService } from '@shared/database/prisma.service';
import { BillingEntitlementResolver } from './billing-entitlement-resolver.service';
import {
  BILLING_ENTITLEMENT_MIGRATION_PRODUCT_SLUGS,
  ENTITLEMENT_SHADOW_COMPARE_WORKER_INTERVAL_MS,
  buildEntitlementShadowCompareMetrics,
  parseEntitlementShadowCompareEnabled,
  parseEntitlementShadowMismatchCutoverMaxRate,
  type EntitlementShadowCompareMetrics,
} from './entitlement-migration.registry';

export interface EntitlementShadowCompareRunResult {
  workerId: string;
  metrics: EntitlementShadowCompareMetrics;
  mismatchSamples: Array<{
    organizationId: string;
    productSlug: string;
    bridgeProductive: boolean;
    legacyProductive: boolean;
  }>;
}

const MAX_MISMATCH_LOG_SAMPLES = 25;

@Injectable()
export class EntitlementShadowCompareWorkerService {
  private readonly logger = new Logger(EntitlementShadowCompareWorkerService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly billingEntitlementResolver: BillingEntitlementResolver,
    private readonly leaderGuard: SchedulerLeaderGuardService,
  ) {}

  @Interval(ENTITLEMENT_SHADOW_COMPARE_WORKER_INTERVAL_MS)
  async runScheduled(): Promise<void> {
    if (!this.leaderGuard.shouldRun('billing_entitlement_shadow_compare')) {
      return;
    }
    if (!RuntimeStatusRegistry.getWorkersEnabled()) {
      return;
    }
    await this.runOnce(`scheduler:${randomUUID()}`);
  }

  async runOnce(
    workerId: string,
  ): Promise<EntitlementShadowCompareRunResult | { skipped: true; reason: string }> {
    if (!parseEntitlementShadowCompareEnabled()) {
      return { skipped: true, reason: 'ENTITLEMENT_SHADOW_COMPARE_disabled' };
    }

    if (this.running) {
      return { skipped: true, reason: 'already_running' };
    }

    this.running = true;
    try {
      const cutoverMaxMismatchRate = parseEntitlementShadowMismatchCutoverMaxRate();
      const pairs = await this.loadMigrationOrgProductPairs();
      let mismatchCount = 0;
      const mismatchSamples: EntitlementShadowCompareRunResult['mismatchSamples'] = [];

      for (const { organizationId, productSlug } of pairs) {
        const decision = await this.billingEntitlementResolver.resolveBridgeEffectiveDecision(
          organizationId,
          {
            productSlug,
            env: process.env,
          },
        );

        if (!decision.shadow.mismatch) {
          continue;
        }

        mismatchCount += 1;
        if (mismatchSamples.length < MAX_MISMATCH_LOG_SAMPLES) {
          mismatchSamples.push({
            organizationId,
            productSlug,
            bridgeProductive: decision.shadow.bridgeProductive,
            legacyProductive: decision.shadow.legacyProductive,
          });
        }
      }

      const metrics = buildEntitlementShadowCompareMetrics({
        comparedPairs: pairs.length,
        mismatchCount,
        cutoverMaxMismatchRate,
      });

      this.logger.log(
        `Entitlement shadow compare ${workerId}: compared=${metrics.comparedPairs} ` +
          `mismatches=${metrics.mismatchCount} rate=${metrics.mismatchRate.toFixed(4)} ` +
          `cutoverBlocked=${metrics.cutoverBlocked}`,
      );

      if (mismatchSamples.length > 0) {
        this.logger.debug(
          `Entitlement shadow mismatch samples (max ${MAX_MISMATCH_LOG_SAMPLES}): ` +
            JSON.stringify(mismatchSamples),
        );
      }

      return { workerId, metrics, mismatchSamples };
    } finally {
      this.running = false;
    }
  }

  private async loadMigrationOrgProductPairs(): Promise<
    Array<{ organizationId: string; productSlug: string }>
  > {
    const rows = await this.prisma.organizationProduct.findMany({
      where: {
        product: { slug: { in: [...BILLING_ENTITLEMENT_MIGRATION_PRODUCT_SLUGS] } },
      },
      select: {
        organizationId: true,
        product: { select: { slug: true } },
      },
    });

    const deduped = new Map<string, { organizationId: string; productSlug: string }>();
    for (const row of rows) {
      const slug = row.product.slug as ProductSlug;
      const key = `${row.organizationId}:${slug}`;
      deduped.set(key, { organizationId: row.organizationId, productSlug: slug });
    }

    return [...deduped.values()].sort((a, b) => {
      const ka = `${a.organizationId}:${a.productSlug}`;
      const kb = `${b.organizationId}:${b.productSlug}`;
      return ka.localeCompare(kb);
    });
  }
}