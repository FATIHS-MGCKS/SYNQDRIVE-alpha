import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prospect, Prisma, ProspectStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { mapLegacyProspectRowToCanonicalV1 } from './prospect-legacy-row-mapper';
import { parsePagination, buildPaginatedResult } from '@shared/utils/pagination';
import type { CreateProspectDto } from './dto/create-prospect.dto';
import type { ImportProspectRowDto } from './dto/import-prospect-row.dto';
import type { ListProspectsQueryDto } from './dto/list-prospects-query.dto';
import { PROSPECT_DTO_LIMITS } from './dto/prospect-dto.constants';
import {
  ProspectDetailDto,
  ProspectListItemDto,
} from './dto/prospect-response.dto';
import type { UpdateProspectDto } from './dto/update-prospect.dto';

const ACTIVE_PROSPECT_WHERE = { archivedAt: null } satisfies Prisma.ProspectWhereInput;

const PROSPECT_DETAIL_INCLUDE = {
  companyIdentity: true,
  locations: { orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }] },
  contacts: { orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }] },
  digitalPresence: true,
  fleetProfile: true,
  currentAdmittedSnapshot: true,
} satisfies Prisma.ProspectInclude;

export type ProspectAdminListResult = {
  data: ProspectListItemDto[];
  meta: {
    total: number;
    limit: number;
    page?: number;
    totalPages?: number;
    nextCursor?: string | null;
  };
};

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

  async listAdmin(query: ListProspectsQueryDto): Promise<ProspectAdminListResult> {
    const limit = Math.min(
      PROSPECT_DTO_LIMITS.listLimitMax,
      Math.max(1, query.limit ?? PROSPECT_DTO_LIMITS.listLimitDefault),
    );
    const where = this.buildListWhere(query);

    if (query.cursor) {
      const anchor = await this.prisma.prospect.findFirst({
        where: { id: query.cursor, ...ACTIVE_PROSPECT_WHERE },
        select: { id: true, createdAt: true },
      });
      const cursorWhere: Prisma.ProspectWhereInput = anchor
        ? {
            ...where,
            OR: [
              { createdAt: { lt: anchor.createdAt } },
              { createdAt: anchor.createdAt, id: { lt: anchor.id } },
            ],
          }
        : where;
      const rows = await this.prisma.prospect.findMany({
        where: cursorWhere,
        take: limit + 1,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      const hasMore = rows.length > limit;
      const pageRows = hasMore ? rows.slice(0, limit) : rows;
      const total = await this.prisma.prospect.count({ where });
      return {
        data: pageRows.map((row) => ProspectListItemDto.fromProspect(row)),
        meta: {
          total,
          limit,
          nextCursor: hasMore ? pageRows[pageRows.length - 1]?.id ?? null : null,
        },
      };
    }

    const paginationParams = { page: query.page, limit };
    const { skip, take } = parsePagination(paginationParams);
    const [rows, total] = await Promise.all([
      this.prisma.prospect.findMany({
        where,
        skip,
        take,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.prospect.count({ where }),
    ]);
    const built = buildPaginatedResult(rows, total, paginationParams);
    return {
      data: built.data.map((row) => ProspectListItemDto.fromProspect(row)),
      meta: {
        total: built.meta.total,
        limit: built.meta.limit,
        page: built.meta.page,
        totalPages: built.meta.totalPages,
        nextCursor: null,
      },
    };
  }

  async findDetailById(id: string): Promise<ProspectDetailDto | null> {
    const row = await this.prisma.prospect.findFirst({
      where: { id, ...ACTIVE_PROSPECT_WHERE },
      include: PROSPECT_DETAIL_INCLUDE,
    });
    return row ? ProspectDetailDto.fromAggregate(row) : null;
  }

  /** Legacy flat row for convert/activity helpers. */
  async findById(id: string): Promise<Prospect | null> {
    return this.prisma.prospect.findFirst({ where: { id, ...ACTIVE_PROSPECT_WHERE } });
  }

  async createFromDto(
    dto: CreateProspectDto,
    actorUserId?: string,
  ): Promise<ProspectDetailDto> {
    const created = await this.prisma.prospect.create({
      data: this.createInputFromDto(dto, actorUserId),
      include: PROSPECT_DETAIL_INCLUDE,
    });
    return ProspectDetailDto.fromAggregate(created);
  }

  async updateFromDto(
    id: string,
    dto: UpdateProspectDto,
    actorUserId?: string,
  ): Promise<ProspectDetailDto> {
    if (dto.lockVersion !== undefined) {
      const manyData = this.updateManyInputFromDto(dto, actorUserId);
      const updated = await this.prisma.prospect.updateMany({
        where: { id, lockVersion: dto.lockVersion, ...ACTIVE_PROSPECT_WHERE },
        data: { ...manyData, lockVersion: { increment: 1 } },
      });
      if (updated.count === 0) {
        const exists = await this.prisma.prospect.findFirst({
          where: { id, ...ACTIVE_PROSPECT_WHERE },
        });
        if (!exists) throw new NotFoundException('Prospect not found');
        throw new ConflictException({
          code: 'LOCK_VERSION_CONFLICT',
          message: 'Prospect lockVersion does not match',
        });
      }
      const row = await this.prisma.prospect.findFirst({
        where: { id, ...ACTIVE_PROSPECT_WHERE },
        include: PROSPECT_DETAIL_INCLUDE,
      });
      if (!row) throw new NotFoundException('Prospect not found');
      return ProspectDetailDto.fromAggregate(row);
    }

    const active = await this.prisma.prospect.findFirst({
      where: { id, ...ACTIVE_PROSPECT_WHERE },
    });
    if (!active) throw new NotFoundException('Prospect not found');

    const data = this.updateInputFromDto(dto, actorUserId);
    try {
      const row = await this.prisma.prospect.update({
        where: { id },
        data: { ...data, lockVersion: { increment: 1 } },
        include: PROSPECT_DETAIL_INCLUDE,
      });
      return ProspectDetailDto.fromAggregate(row);
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new NotFoundException('Prospect not found');
      }
      throw err;
    }
  }

  async deleteAdmin(id: string, actorUserId?: string): Promise<ProspectListItemDto> {
    const existing = await this.prisma.prospect.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Prospect not found');
    if (existing.archivedAt) {
      return ProspectListItemDto.fromProspect(existing);
    }
    const archived = await this.prisma.prospect.update({
      where: { id },
      data: {
        archivedAt: new Date(),
        archivedByUserId: actorUserId ?? null,
      },
    });
    return ProspectListItemDto.fromProspect(archived);
  }

  async importRows(rows: ImportProspectRowDto[]): Promise<{ count: number }> {
    const result = await this.prisma.prospect.createMany({
      data: rows.map((row) => this.importRowInput(row)),
    });
    return { count: result.count };
  }

  private buildListWhere(query: ListProspectsQueryDto): Prisma.ProspectWhereInput {
    const where: Prisma.ProspectWhereInput = { ...ACTIVE_PROSPECT_WHERE };
    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;
    if (query.businessType) where.businessType = query.businessType;
    if (query.search) {
      where.companyName = { contains: query.search, mode: 'insensitive' };
    }
    return where;
  }

  private createInputFromDto(
    dto: CreateProspectDto,
    actorUserId?: string,
  ): Prisma.ProspectCreateInput {
    return {
      companyName: dto.companyName,
      businessType: dto.businessType,
      website: dto.website,
      phone: dto.phone,
      email: dto.email,
      contactName: dto.contactName,
      city: dto.city,
      country: dto.country,
      fleetSizeEstimate: dto.fleetSizeEstimate,
      status: dto.status,
      priority: dto.priority,
      notes: dto.notes,
      assignedToUser: dto.assignedToUserId
        ? { connect: { id: dto.assignedToUserId } }
        : undefined,
      internalAcquisitionNotes: dto.internalAcquisitionNotes,
      externalResearchNamespace: dto.externalResearchNamespace,
      externalResearchId: dto.externalResearchId,
      createdByUser: actorUserId ? { connect: { id: actorUserId } } : undefined,
      updatedByUser: actorUserId ? { connect: { id: actorUserId } } : undefined,
    };
  }

  private importRowInput(row: ImportProspectRowDto): Prisma.ProspectCreateManyInput {
    return {
      companyName: row.companyName,
      businessType: row.businessType,
      website: row.website,
      phone: row.phone,
      email: row.email,
      contactName: row.contactName,
      city: row.city,
      country: row.country,
      fleetSizeEstimate: row.fleetSizeEstimate,
      notes: row.notes,
    };
  }

  private updateInputFromDto(
    dto: UpdateProspectDto,
    actorUserId?: string,
  ): Prisma.ProspectUpdateInput {
    const { lockVersion: _lv, lastContactedAt, assignedToUserId, ...scalar } = dto;
    return {
      ...scalar,
      ...(lastContactedAt !== undefined ? { lastContactedAt: new Date(lastContactedAt) } : {}),
      ...(assignedToUserId !== undefined
        ? { assignedToUser: { connect: { id: assignedToUserId } } }
        : {}),
      ...(actorUserId ? { updatedByUser: { connect: { id: actorUserId } } } : {}),
    };
  }

  private updateManyInputFromDto(
    dto: UpdateProspectDto,
    actorUserId?: string,
  ): Prisma.ProspectUpdateManyMutationInput {
    const { lockVersion: _lv, lastContactedAt, assignedToUserId, ...scalar } = dto;
    return {
      ...scalar,
      ...(lastContactedAt !== undefined ? { lastContactedAt: new Date(lastContactedAt) } : {}),
      ...(assignedToUserId !== undefined ? { assignedToUserId } : {}),
      ...(actorUserId ? { updatedByUserId: actorUserId } : {}),
    };
  }

  async convertToOrganization(prospectId: string): Promise<{ organizationId: string }> {
    const prospect = await this.prisma.prospect.findFirst({
      where: { id: prospectId, ...ACTIVE_PROSPECT_WHERE },
    });
    if (!prospect) throw new NotFoundException('Prospect not found');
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
