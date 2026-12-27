import { Injectable, Logger } from '@nestjs/common';
import { BillingFreeLicenseGrantStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { isOpd02FreeLicenseGovernanceActive } from './opd02-free-license.registry';
import { FreeLicensePersistenceService } from './free-license.persistence';

export interface ExpireDueFreeLicenseGrantsInput {
  organizationId?: string;
  asOf?: Date;
}

@Injectable()
export class FreeLicenseExpiryService {
  private readonly logger = new Logger(FreeLicenseExpiryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly persistence: FreeLicensePersistenceService,
  ) {}

  isFeatureActive(env: NodeJS.ProcessEnv = process.env): boolean {
    return isOpd02FreeLicenseGovernanceActive(env);
  }

  async expireDueGrants(input: ExpireDueFreeLicenseGrantsInput = {}): Promise<number> {
    if (!this.isFeatureActive()) {
      return 0;
    }

    const asOf = input.asOf ?? new Date();
    const due = await this.prisma.billingFreeLicenseGrant.findMany({
      where: {
        status: BillingFreeLicenseGrantStatus.ACTIVE,
        validTo: { not: null, lt: asOf },
        ...(input.organizationId ? { organizationId: input.organizationId } : {}),
      },
      select: { id: true, organizationId: true },
      take: 100,
    });

    let expired = 0;
    for (const row of due) {
      const applied = await this.persistence.expireGrantWithAudit({
        grantId: row.id,
        organizationId: row.organizationId,
        expiredAt: asOf,
      });
      if (applied) expired += 1;
    }

    if (expired > 0) {
      this.logger.log(
        `OPD-02 expired ${expired} free-license grant(s) asOf=${asOf.toISOString()}`,
      );
    }

    return expired;
  }

  async listActiveProductKeysForOrganization(
    organizationId: string,
    asOf: Date,
  ): Promise<string[]> {
    if (!this.isFeatureActive()) {
      return [];
    }

    await this.expireDueGrants({ organizationId, asOf });

    const grants = await this.prisma.billingFreeLicenseGrant.findMany({
      where: {
        organizationId,
        status: BillingFreeLicenseGrantStatus.ACTIVE,
        validFrom: { lte: asOf },
        OR: [{ validTo: null }, { validTo: { gte: asOf } }],
      },
      select: { productKeysJson: true },
    });

    const keys = new Set<string>();
    for (const grant of grants) {
      const raw = grant.productKeysJson;
      if (Array.isArray(raw)) {
        for (const entry of raw) {
          if (typeof entry === 'string' && entry.trim()) {
            keys.add(entry.trim().toLowerCase());
          }
        }
      }
    }
    return [...keys];
  }

  productSlugMatchesGrant(productSlug: string, grantedKeys: readonly string[]): boolean {
    const normalized = productSlug.trim().toLowerCase();
    return grantedKeys.some((key) => key === normalized);
  }
}