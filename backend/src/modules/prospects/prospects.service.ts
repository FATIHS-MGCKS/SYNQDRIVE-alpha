import { Injectable, NotFoundException } from '@nestjs/common';
import { Prospect, Prisma, ProspectStatus, ProspectPriority, BusinessType } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { mapLegacyProspectRowToCanonicalV1 } from './prospect-legacy-row-mapper';
import {
  parsePagination,
  buildPaginatedResult,
  PaginationParams,
  PaginatedResult,
} from '@shared/utils/pagination';

export interface ProspectFindAllParams extends PaginationParams {
  status?: ProspectStatus;
  priority?: ProspectPriority;
  businessType?: BusinessType;
}

export type ProspectLegacyBackfillOptions = {
  dryRun: boolean;
  batchSize?: number;
  prospectIds?: string[];
};

export type ProspectLegacyBackfillResult = {
  dryRun: boolean;
  examined: number;
  wouldBackfill: number;
  backfilled: number;
  skipped: number;
  errors: Array<{ prospectId: string; message: string }>;
};

@Injectable()
export class ProspectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.ProspectCreateInput): Promise<Prospect> {
    return this.prisma.prospect.create({ data });
  }

  async findAll(params?: ProspectFindAllParams): Promise<PaginatedResult<Prospect>> {
    const { status, priority, businessType, ...paginationParams } = params || {};
    const where: Prisma.ProspectWhereInput = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (businessType) where.businessType = businessType;

    const { skip, take } = parsePagination(paginationParams);
    const [data, total] = await Promise.all([
      this.prisma.prospect.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.prospect.count({ where }),
    ]);
    return buildPaginatedResult(data, total, paginationParams);
  }

  async findById(id: string): Promise<Prospect | null> {
    return this.prisma.prospect.findUnique({ where: { id } });
  }

  async update(id: string, data: Prisma.ProspectUpdateInput): Promise<Prospect> {
    return this.prisma.prospect.update({ where: { id }, data });
  }

  async delete(id: string): Promise<Prospect> {
    return this.prisma.prospect.delete({ where: { id } });
  }

  async import(data: Prisma.ProspectCreateInput[]): Promise<{ count: number }> {
    const result = await this.prisma.prospect.createMany({ data });
    return { count: result.count };
  }

  async convertToOrganization(prospectId: string): Promise<{ organizationId: string }> {
    const prospect = await this.prisma.prospect.findUniqueOrThrow({
      where: { id: prospectId },
    });
    if (prospect.status === 'CONVERTED') {
      throw new NotFoundException('Prospect already converted');
    }

    const organization = await this.prisma.organization.create({
      data: {
        companyName: prospect.companyName,
        businessType: prospect.businessType,
        email: prospect.email ?? undefined,
        phone: prospect.phone ?? undefined,
        city: prospect.city ?? undefined,
        country: prospect.country ?? undefined,
      },
    });

    await this.prisma.prospect.update({
      where: { id: prospectId },
      data: {
        status: 'CONVERTED' as ProspectStatus,
        convertedOrgId: organization.id,
      },
    });

    return { organizationId: organization.id };
  }

  /**
   * M2 legacy flat row → canonical typed projections + admitted LEGACY_BACKFILL snapshot.
   * Idempotent: skips rows with `legacyCanonicalBackfilledAt` or existing admitted snapshot pointer.
   */
  async backfillLegacyCanonicalProjections(
    options: ProspectLegacyBackfillOptions,
  ): Promise<ProspectLegacyBackfillResult> {
    const batchSize = Math.min(Math.max(options.batchSize ?? 100, 1), 500);
    const result: ProspectLegacyBackfillResult = {
      dryRun: options.dryRun,
      examined: 0,
      wouldBackfill: 0,
      backfilled: 0,
      skipped: 0,
      errors: [],
    };

    const where: Prisma.ProspectWhereInput = {
      legacyCanonicalBackfilledAt: null,
      ...(options.prospectIds?.length ? { id: { in: options.prospectIds } } : {}),
    };

    let cursor: string | undefined;
    for (;;) {
      const batch = await this.prisma.prospect.findMany({
        where,
        take: batchSize,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        orderBy: { id: 'asc' },
        include: {
          companyIdentity: true,
        },
      });
      if (batch.length === 0) break;
      cursor = batch[batch.length - 1]?.id;

      for (const prospect of batch) {
        result.examined += 1;
        try {
          const skipReason = this.legacyBackfillSkipReason(prospect);
          if (skipReason) {
            result.skipped += 1;
            continue;
          }

          if (options.dryRun) {
            mapLegacyProspectRowToCanonicalV1(prospect);
            result.wouldBackfill += 1;
            continue;
          }

          const applied = await this.applyLegacyCanonicalBackfill(prospect);
          if (applied) {
            result.backfilled += 1;
          } else {
            result.skipped += 1;
          }
        } catch (err) {
          result.errors.push({
            prospectId: prospect.id,
            message: err instanceof Error ? err.message : String(err),
          });
        }
      }

      if (batch.length < batchSize) break;
    }

    return result;
  }

  private legacyBackfillSkipReason(
    prospect: Prospect & { companyIdentity: { id: string } | null },
  ): string | null {
    if (prospect.legacyCanonicalBackfilledAt) {
      return 'already_backfilled';
    }
    if (prospect.currentAdmittedSnapshotId && prospect.companyIdentity) {
      return 'canonical_already_present';
    }
    return null;
  }

  private async applyLegacyCanonicalBackfill(
    prospect: Prospect,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const fresh = await tx.prospect.findUnique({
        where: { id: prospect.id },
        include: { companyIdentity: true },
      });
      if (!fresh) return false;
      if (
        fresh.legacyCanonicalBackfilledAt ||
        (fresh.currentAdmittedSnapshotId && fresh.companyIdentity)
      ) {
        return false;
      }

      const plan = mapLegacyProspectRowToCanonicalV1(fresh);
      const now = new Date();

      await tx.prospectCompanyIdentity.upsert({
        where: { prospectId: fresh.id },
        create: { prospectId: fresh.id, ...plan.companyIdentity },
        update: plan.companyIdentity,
      });

      if (plan.primaryLocation) {
        const existingPrimary = await tx.prospectLocation.findFirst({
          where: { prospectId: fresh.id, isPrimary: true },
        });
        if (existingPrimary) {
          await tx.prospectLocation.update({
            where: { id: existingPrimary.id },
            data: plan.primaryLocation,
          });
        } else {
          await tx.prospectLocation.create({
            data: { prospectId: fresh.id, ...plan.primaryLocation },
          });
        }
      }

      if (plan.primaryContact) {
        const existingPrimary = await tx.prospectContact.findFirst({
          where: { prospectId: fresh.id, isPrimary: true },
        });
        if (existingPrimary) {
          await tx.prospectContact.update({
            where: { id: existingPrimary.id },
            data: plan.primaryContact,
          });
        } else {
          await tx.prospectContact.create({
            data: { prospectId: fresh.id, ...plan.primaryContact },
          });
        }
      }

      if (plan.digitalPresence) {
        await tx.prospectDigitalPresence.upsert({
          where: { prospectId: fresh.id },
          create: { prospectId: fresh.id, ...plan.digitalPresence },
          update: plan.digitalPresence,
        });
      }

      if (plan.fleetProfile) {
        await tx.prospectFleetProfile.upsert({
          where: { prospectId: fresh.id },
          create: { prospectId: fresh.id, ...plan.fleetProfile },
          update: plan.fleetProfile,
        });
      }

      const existingSnapshot = await tx.prospectResearchSnapshot.findFirst({
        where: {
          prospectId: fresh.id,
          admissionSource: plan.snapshot.admissionSource,
          sequenceNumber: plan.snapshot.sequenceNumber,
        },
      });

      const snapshot =
        existingSnapshot ??
        (await tx.prospectResearchSnapshot.create({
          data: {
            prospectId: fresh.id,
            sequenceNumber: plan.snapshot.sequenceNumber,
            contractVersion: plan.snapshot.contractVersion,
            admissionSource: plan.snapshot.admissionSource,
            status: plan.snapshot.status,
            researchedAt: plan.snapshot.researchedAt,
            rowPayload: plan.rowPayload as Prisma.InputJsonValue,
            contentSha256: plan.contentSha256,
            admittedAt: now,
          },
        }));

      await tx.prospect.update({
        where: { id: fresh.id },
        data: {
          exportRecordRef: fresh.exportRecordRef ?? plan.exportRecordRef,
          externalResearchNamespace:
            fresh.externalResearchNamespace ?? plan.externalResearchNamespace,
          externalResearchId: fresh.externalResearchId ?? plan.externalResearchId,
          internalAcquisitionNotes:
            fresh.internalAcquisitionNotes ?? plan.internalAcquisitionNotes,
          currentAdmittedSnapshotId: snapshot.id,
          legacyCanonicalBackfilledAt: now,
        },
      });

      return true;
    });
  }
}
