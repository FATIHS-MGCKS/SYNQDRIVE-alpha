import {
  ConflictException,
  Injectable,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  Prospect,
  Prisma,
  ProspectResearchSnapshotStatus,
  ProspectStatus,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { mapLegacyProspectRowToCanonicalV1 } from './prospect-legacy-row-mapper';
import { parsePagination, buildPaginatedResult } from '@shared/utils/pagination';
import type { CreateProspectDto } from './dto/create-prospect.dto';
import type { ImportProspectRowDto } from './dto/import-prospect-row.dto';
import type { ListProspectsQueryDto } from './dto/list-prospects-query.dto';
import { PROSPECT_DTO_LIMITS } from './dto/prospect-dto.constants';
import {
  ProspectContactDto,
  ProspectDetailDto,
  ProspectListItemDto,
  ProspectLocationDto,
  ProspectResearchSnapshotDetailDto,
  ProspectResearchSnapshotListItemDto,
} from './dto/prospect-response.dto';
import type { CreateProspectResearchSnapshotDto } from './dto/create-prospect-research-snapshot.dto';
import { PROSPECT_RESEARCH_SNAPSHOT_DEFAULT_CONTRACT_VERSION } from './dto/create-prospect-research-snapshot.dto';
import type { CreateProspectContactDto } from './dto/create-prospect-contact.dto';
import type { CreateProspectLocationDto } from './dto/create-prospect-location.dto';
import type { UpdateProspectContactDto } from './dto/update-prospect-contact.dto';
import type { UpdateProspectLocationDto } from './dto/update-prospect-location.dto';
import type { UpdateProspectDto } from './dto/update-prospect.dto';
import {
  normalizeProspectCountryIso2,
  normalizeProspectEmail,
  normalizeProspectPhone,
} from './prospect-projection-normalize';
import { ProspectGeocodeJobProducerService } from './geocode/prospect-geocode-job.producer.service';
import {
  mapPersistedProspectLeadScore,
  ProspectLeadScoreService,
} from './lead-score/prospect-lead-score.service';

const ACTIVE_PROSPECT_WHERE = { archivedAt: null } satisfies Prisma.ProspectWhereInput;

const PROSPECT_DETAIL_INCLUDE = {
  companyIdentity: true,
  locations: { orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }] },
  contacts: { orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }] },
  digitalPresence: true,
  fleetProfile: true,
  currentAdmittedSnapshot: true,
} satisfies Prisma.ProspectInclude;

const CONTACT_LIST_ORDER = [
  { isPrimary: 'desc' as const },
  { createdAt: 'asc' as const },
] satisfies Prisma.ProspectContactOrderByWithRelationInput[];

const LOCATION_LIST_ORDER = [
  { isPrimary: 'desc' as const },
  { createdAt: 'asc' as const },
] satisfies Prisma.ProspectLocationOrderByWithRelationInput[];

const PROSPECT_LIST_PRIMARY_LOCATION_INCLUDE = {
  locations: {
    where: { isPrimary: true },
    take: 1,
    select: { latitude: true, longitude: true },
  },
} satisfies Prisma.ProspectInclude;

const RESEARCH_SNAPSHOT_LIST_ORDER = [
  { sequenceNumber: 'desc' as const },
] satisfies Prisma.ProspectResearchSnapshotOrderByWithRelationInput[];

const RESEARCH_SNAPSHOT_DETAIL_INCLUDE = {
  sources: { orderBy: { sortOrder: 'asc' as const } },
} satisfies Prisma.ProspectResearchSnapshotInclude;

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly prospectGeocodeJobs: ProspectGeocodeJobProducerService,
    private readonly prospectLeadScores: ProspectLeadScoreService,
  ) {}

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
        include: PROSPECT_LIST_PRIMARY_LOCATION_INCLUDE,
      });
      const hasMore = rows.length > limit;
      const pageRows = hasMore ? rows.slice(0, limit) : rows;
      const total = await this.prisma.prospect.count({ where });
      return {
        data: pageRows.map((row) =>
          ProspectListItemDto.fromProspectWithPrimaryLocation(row),
        ),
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
        include: PROSPECT_LIST_PRIMARY_LOCATION_INCLUDE,
      }),
      this.prisma.prospect.count({ where }),
    ]);
    const built = buildPaginatedResult(rows, total, paginationParams);
    return {
      data: built.data.map((row) =>
        ProspectListItemDto.fromProspectWithPrimaryLocation(row),
      ),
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
    if (!row) return null;
    const latest = await this.prospectLeadScores.findLatestForProspect(id);
    const latestLeadScore = latest ? mapPersistedProspectLeadScore(latest) : null;
    return ProspectDetailDto.fromAggregate({ ...row, latestLeadScore });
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
      status: ProspectStatus.NEW,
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

  async listContactsAdmin(prospectId: string): Promise<ProspectContactDto[]> {
    await this.requireActiveProspect(prospectId);
    const rows = await this.prisma.prospectContact.findMany({
      where: { prospectId },
      orderBy: CONTACT_LIST_ORDER,
    });
    return rows.map((row) => ProspectContactDto.fromEntity(row));
  }

  async createContactAdmin(
    prospectId: string,
    dto: CreateProspectContactDto,
  ): Promise<ProspectContactDto> {
    await this.requireActiveProspect(prospectId);
    const email = dto.email ?? null;
    const phone = dto.phone ?? null;
    const isPrimary = dto.isPrimary ?? false;

    const row = await this.prisma.$transaction(async (tx) => {
      if (isPrimary) {
        await tx.prospectContact.updateMany({
          where: { prospectId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.prospectContact.create({
        data: {
          prospectId,
          isPrimary,
          contactName: dto.contactName ?? null,
          email,
          phone,
          roleLabel: dto.roleLabel ?? null,
          emailNormalized: normalizeProspectEmail(email),
          phoneNormalized: normalizeProspectPhone(phone),
        },
      });
    });

    return ProspectContactDto.fromEntity(row);
  }

  async updateContactAdmin(
    prospectId: string,
    contactId: string,
    dto: UpdateProspectContactDto,
  ): Promise<ProspectContactDto> {
    await this.requireActiveProspect(prospectId);
    const existing = await this.prisma.prospectContact.findFirst({
      where: { id: contactId, prospectId },
    });
    if (!existing) throw new NotFoundException('Prospect contact not found');

    const nextEmail = dto.email !== undefined ? dto.email ?? null : existing.email;
    const nextPhone = dto.phone !== undefined ? dto.phone ?? null : existing.phone;
    const nextIsPrimary =
      dto.isPrimary !== undefined ? dto.isPrimary : existing.isPrimary;

    const row = await this.prisma.$transaction(async (tx) => {
      if (nextIsPrimary && !existing.isPrimary) {
        await tx.prospectContact.updateMany({
          where: { prospectId, isPrimary: true, id: { not: contactId } },
          data: { isPrimary: false },
        });
      }
      return tx.prospectContact.update({
        where: { id: contactId },
        data: {
          ...(dto.isPrimary !== undefined ? { isPrimary: dto.isPrimary } : {}),
          ...(dto.contactName !== undefined ? { contactName: dto.contactName ?? null } : {}),
          ...(dto.email !== undefined ? { email: dto.email ?? null } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone ?? null } : {}),
          ...(dto.roleLabel !== undefined ? { roleLabel: dto.roleLabel ?? null } : {}),
          ...(dto.email !== undefined
            ? { emailNormalized: normalizeProspectEmail(nextEmail) }
            : {}),
          ...(dto.phone !== undefined
            ? { phoneNormalized: normalizeProspectPhone(nextPhone) }
            : {}),
        },
      });
    });

    return ProspectContactDto.fromEntity(row);
  }

  async deleteContactAdmin(prospectId: string, contactId: string): Promise<ProspectContactDto> {
    await this.requireActiveProspect(prospectId);
    const existing = await this.prisma.prospectContact.findFirst({
      where: { id: contactId, prospectId },
    });
    if (!existing) throw new NotFoundException('Prospect contact not found');
    await this.prisma.prospectContact.delete({ where: { id: contactId } });
    return ProspectContactDto.fromEntity(existing);
  }

  async listLocationsAdmin(prospectId: string): Promise<ProspectLocationDto[]> {
    await this.requireActiveProspect(prospectId);
    const rows = await this.prisma.prospectLocation.findMany({
      where: { prospectId },
      orderBy: LOCATION_LIST_ORDER,
    });
    return rows.map((row) => ProspectLocationDto.fromEntity(row));
  }

  async createLocationAdmin(
    prospectId: string,
    dto: CreateProspectLocationDto,
  ): Promise<ProspectLocationDto> {
    await this.requireActiveProspect(prospectId);
    const isPrimary = dto.isPrimary ?? false;
    const country = normalizeProspectCountryIso2(dto.country);

    const row = await this.prisma.$transaction(async (tx) => {
      if (isPrimary) {
        await tx.prospectLocation.updateMany({
          where: { prospectId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.prospectLocation.create({
        data: {
          prospectId,
          isPrimary,
          street: dto.street ?? null,
          postalCode: dto.postalCode ?? null,
          city: dto.city ?? null,
          stateRegion: dto.stateRegion ?? null,
          country,
          latitude: dto.latitude ?? null,
          longitude: dto.longitude ?? null,
          geocodeSource: dto.geocodeSource ?? null,
          geocodeAccuracy: dto.geocodeAccuracy ?? null,
          unlocatedReason: dto.unlocatedReason ?? null,
        },
      });
    });

    await this.prospectGeocodeJobs.enqueueForLocation(prospectId, row.id);
    return ProspectLocationDto.fromEntity(row);
  }

  async updateLocationAdmin(
    prospectId: string,
    locationId: string,
    dto: UpdateProspectLocationDto,
  ): Promise<ProspectLocationDto> {
    await this.requireActiveProspect(prospectId);
    const existing = await this.prisma.prospectLocation.findFirst({
      where: { id: locationId, prospectId },
    });
    if (!existing) throw new NotFoundException('Prospect location not found');

    const nextIsPrimary =
      dto.isPrimary !== undefined ? dto.isPrimary : existing.isPrimary;

    const row = await this.prisma.$transaction(async (tx) => {
      if (nextIsPrimary && !existing.isPrimary) {
        await tx.prospectLocation.updateMany({
          where: { prospectId, isPrimary: true, id: { not: locationId } },
          data: { isPrimary: false },
        });
      }
      return tx.prospectLocation.update({
        where: { id: locationId },
        data: {
          ...(dto.isPrimary !== undefined ? { isPrimary: dto.isPrimary } : {}),
          ...(dto.street !== undefined ? { street: dto.street ?? null } : {}),
          ...(dto.postalCode !== undefined ? { postalCode: dto.postalCode ?? null } : {}),
          ...(dto.city !== undefined ? { city: dto.city ?? null } : {}),
          ...(dto.stateRegion !== undefined ? { stateRegion: dto.stateRegion ?? null } : {}),
          ...(dto.country !== undefined
            ? { country: normalizeProspectCountryIso2(dto.country) }
            : {}),
          ...(dto.latitude !== undefined ? { latitude: dto.latitude ?? null } : {}),
          ...(dto.longitude !== undefined ? { longitude: dto.longitude ?? null } : {}),
          ...(dto.geocodeSource !== undefined ? { geocodeSource: dto.geocodeSource ?? null } : {}),
          ...(dto.geocodeAccuracy !== undefined
            ? { geocodeAccuracy: dto.geocodeAccuracy ?? null }
            : {}),
          ...(dto.unlocatedReason !== undefined
            ? { unlocatedReason: dto.unlocatedReason ?? null }
            : {}),
        },
      });
    });

    await this.prospectGeocodeJobs.enqueueForLocation(prospectId, row.id);
    return ProspectLocationDto.fromEntity(row);
  }

  async deleteLocationAdmin(
    prospectId: string,
    locationId: string,
  ): Promise<ProspectLocationDto> {
    await this.requireActiveProspect(prospectId);
    const existing = await this.prisma.prospectLocation.findFirst({
      where: { id: locationId, prospectId },
    });
    if (!existing) throw new NotFoundException('Prospect location not found');
    await this.prisma.prospectLocation.delete({ where: { id: locationId } });
    return ProspectLocationDto.fromEntity(existing);
  }

  private async requireActiveProspect(prospectId: string): Promise<void> {
    const prospect = await this.prisma.prospect.findFirst({
      where: { id: prospectId, ...ACTIVE_PROSPECT_WHERE },
      select: { id: true },
    });
    if (!prospect) throw new NotFoundException('Prospect not found');
  }

  async listResearchSnapshotsAdmin(
    prospectId: string,
  ): Promise<ProspectResearchSnapshotListItemDto[]> {
    await this.requireActiveProspect(prospectId);
    const rows = await this.prisma.prospectResearchSnapshot.findMany({
      where: { prospectId },
      orderBy: RESEARCH_SNAPSHOT_LIST_ORDER,
    });
    return rows.map((row) => ProspectResearchSnapshotListItemDto.fromEntity(row));
  }

  async findResearchSnapshotAdmin(
    prospectId: string,
    snapshotId: string,
  ): Promise<ProspectResearchSnapshotDetailDto> {
    await this.requireActiveProspect(prospectId);
    const row = await this.prisma.prospectResearchSnapshot.findFirst({
      where: { id: snapshotId, prospectId },
      include: RESEARCH_SNAPSHOT_DETAIL_INCLUDE,
    });
    if (!row) throw new NotFoundException('Prospect research snapshot not found');
    return ProspectResearchSnapshotDetailDto.fromAggregate(row);
  }

  async createResearchSnapshotAdmin(
    prospectId: string,
    dto: CreateProspectResearchSnapshotDto,
    actorUserId?: string,
  ): Promise<ProspectResearchSnapshotDetailDto> {
    await this.requireActiveProspect(prospectId);
    const rowPayload = dto.rowPayload as Prisma.InputJsonValue;
    const contentSha256 = createHash('sha256')
      .update(JSON.stringify(dto.rowPayload))
      .digest('hex');
    const contractVersion =
      dto.contractVersion?.trim() || PROSPECT_RESEARCH_SNAPSHOT_DEFAULT_CONTRACT_VERSION;
    const researchedAt = dto.researchedAt ? new Date(dto.researchedAt) : null;

    const row = await this.prisma.$transaction(async (tx) => {
      const agg = await tx.prospectResearchSnapshot.aggregate({
        where: { prospectId },
        _max: { sequenceNumber: true },
      });
      const sequenceNumber = (agg._max.sequenceNumber ?? 0) + 1;

      return tx.prospectResearchSnapshot.create({
        data: {
          prospectId,
          sequenceNumber,
          contractVersion,
          admissionSource: dto.admissionSource,
          status: ProspectResearchSnapshotStatus.PENDING,
          researchedAt,
          rowPayload,
          contentSha256,
          createdByUserId: actorUserId ?? null,
          sources: dto.sources?.length
            ? {
                create: dto.sources.map((source, index) => ({
                  sortOrder: index,
                  url: source.url.trim(),
                  retrievedAt: source.retrievedAt ? new Date(source.retrievedAt) : null,
                  trustTier: source.trustTier ?? 'UNKNOWN',
                })),
              }
            : undefined,
        },
        include: RESEARCH_SNAPSHOT_DETAIL_INCLUDE,
      });
    });

    return ProspectResearchSnapshotDetailDto.fromAggregate(row);
  }

  async admitResearchSnapshotAdmin(
    prospectId: string,
    snapshotId: string,
  ): Promise<ProspectResearchSnapshotDetailDto> {
    await this.requireActiveProspect(prospectId);
    const now = new Date();

    const row = await this.prisma.$transaction(async (tx) => {
      const snapshot = await tx.prospectResearchSnapshot.findFirst({
        where: { id: snapshotId, prospectId },
      });
      if (!snapshot) throw new NotFoundException('Prospect research snapshot not found');
      if (snapshot.status !== ProspectResearchSnapshotStatus.PENDING) {
        throw new ConflictException({
          code: 'SNAPSHOT_STATUS_INVALID',
          message: 'Only PENDING snapshots can be admitted',
        });
      }

      await tx.prospectResearchSnapshot.updateMany({
        where: {
          prospectId,
          status: ProspectResearchSnapshotStatus.ADMITTED,
          id: { not: snapshotId },
        },
        data: {
          status: ProspectResearchSnapshotStatus.SUPERSEDED,
          supersededAt: now,
        },
      });

      await tx.prospectResearchSnapshot.update({
        where: { id: snapshotId },
        data: {
          status: ProspectResearchSnapshotStatus.ADMITTED,
          admittedAt: now,
        },
      });

      await tx.prospect.update({
        where: { id: prospectId },
        data: { currentAdmittedSnapshotId: snapshotId },
      });

      return tx.prospectResearchSnapshot.findUniqueOrThrow({
        where: { id: snapshotId },
        include: RESEARCH_SNAPSHOT_DETAIL_INCLUDE,
      });
    });

    await this.prospectLeadScores.scheduleRecalculateForProspectIds(
      [prospectId],
      'research_admission',
    );

    return ProspectResearchSnapshotDetailDto.fromAggregate(row);
  }

  async rejectResearchSnapshotAdmin(
    prospectId: string,
    snapshotId: string,
  ): Promise<ProspectResearchSnapshotDetailDto> {
    await this.requireActiveProspect(prospectId);

    const row = await this.prisma.$transaction(async (tx) => {
      const snapshot = await tx.prospectResearchSnapshot.findFirst({
        where: { id: snapshotId, prospectId },
      });
      if (!snapshot) throw new NotFoundException('Prospect research snapshot not found');
      if (snapshot.status !== ProspectResearchSnapshotStatus.PENDING) {
        throw new ConflictException({
          code: 'SNAPSHOT_STATUS_INVALID',
          message: 'Only PENDING snapshots can be rejected',
        });
      }

      return tx.prospectResearchSnapshot.update({
        where: { id: snapshotId },
        data: { status: ProspectResearchSnapshotStatus.REJECTED },
        include: RESEARCH_SNAPSHOT_DETAIL_INCLUDE,
      });
    });

    return ProspectResearchSnapshotDetailDto.fromAggregate(row);
  }

  /**
   * P7-deferred: real conversion saga (Organizations authority APIs, idempotency, catalog/billing)
   * is PRS-U-P7-001 — see CUSTOMER_CONVERSION_CONTRACT.md. Unsafe direct `organization.create` removed in P3-011.
   */
  async convertToOrganization(prospectId: string): Promise<{ organizationId: string }> {
    const prospect = await this.prisma.prospect.findFirst({
      where: { id: prospectId, ...ACTIVE_PROSPECT_WHERE },
    });
    if (!prospect) throw new NotFoundException('Prospect not found');
    if (prospect.status === 'CONVERTED') {
      throw new NotFoundException('Prospect already converted');
    }

    throw new NotImplementedException({
      code: 'PRS_CONVERSION_DEFERRED_P7',
      message:
        'Prospect-to-organization conversion HTTP entry remains disabled until Supervisor verifies the P7-001 race-safety integration gate. Organizations saga steps 1–4 are implemented in ProspectConversionSagaService (PRS-AF-004 duplicate-check consumer; no Prisma org bypass).',
      deferredUnit: 'PRS-U-P7-001',
      ownerDecision: 'PRS-OD-007',
      raceSafetyGate: 'PENDING_SUPERVISOR_VERIFICATION',
      sagaService: 'ProspectConversionSagaService',
    });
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
