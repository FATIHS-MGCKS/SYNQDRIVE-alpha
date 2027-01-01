import { Injectable } from '@nestjs/common';
import { ActivityAction, ActivityEntity, OrganizationStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '@modules/activity-log/audit.service';
import { PrismaService } from '@shared/database/prisma.service';
import type { OrganizationDuplicateCheckDto } from './dto/organization-duplicate-check.dto';
import {
  classifyOrganizationDuplicateCheck,
  type OrganizationDuplicateMatchCandidate,
} from './organizations-duplicate-check.match';
import type { OrganizationDuplicateCheckResult } from './organizations-duplicate-check.types';
import {
  applyPrefetchTruncationFailClosed,
  buildSignalScopedPrefetchOrClauses,
  orgDuplicateCheckPrefetchLimit,
  type OrgDuplicateCheckPrefetchRawRecall,
} from './organizations-duplicate-check.prefetch';
import {
  normalizeOrganizationDuplicateCheckSignals,
  type OrganizationDuplicateCheckRawInput,
} from './utils/organizations-entity-resolution-normalize';

const ELIGIBLE_STATUSES: OrganizationStatus[] = [
  OrganizationStatus.ACTIVE,
  OrganizationStatus.SUSPENDED,
];

type OrgRow = {
  id: string;
  companyName: string;
  legalCompanyName: string | null;
  status: OrganizationStatus;
  website: string | null;
  email: string | null;
  phone: string | null;
  vatId: string | null;
  taxId: string | null;
  taxNumber: string | null;
  country: string | null;
  address: string | null;
  city: string | null;
  zip: string | null;
};

export type OrgDuplicateCheckPrefetchResult = {
  rows: OrgRow[];
  truncated: boolean;
};

@Injectable()
export class OrganizationsDuplicateCheckService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async check(
    dto: OrganizationDuplicateCheckDto,
    auditCtx?: { actorUserId?: string | null; idempotencyKey?: string | null },
  ): Promise<OrganizationDuplicateCheckResult> {
    const checkId = randomUUID();
    const rawInput = this.dtoToRawInput(dto);
    const incoming = normalizeOrganizationDuplicateCheckSignals(rawInput);
    const hasAnySignal = Object.values(incoming).some(Boolean);

    if (!hasAnySignal) {
      const empty = classifyOrganizationDuplicateCheck(rawInput, [], checkId);
      const finalized = applyPrefetchTruncationFailClosed(
        { ...empty, prefetchTruncated: false },
        false,
      );
      this.recordAudit(finalized, auditCtx);
      return finalized;
    }

    const recallRaw: OrgDuplicateCheckPrefetchRawRecall = {
      legalCompanyName: rawInput.legalCompanyName,
      companyName: rawInput.companyName,
      vatId: rawInput.vatId,
      taxId: rawInput.taxId,
      phone: rawInput.phone,
    };
    const { rows, truncated } = await this.fetchPrefetchRows(
      dto.excludeOrganizationId,
      incoming,
      recallRaw,
    );
    const candidates = rows.map((row) => this.rowToMatchCandidate(row));
    const classified = classifyOrganizationDuplicateCheck(rawInput, candidates, checkId);
    const result = applyPrefetchTruncationFailClosed(
      { ...classified, prefetchTruncated: truncated },
      truncated,
    );
    this.recordAudit(result, auditCtx);
    return result;
  }

  private dtoToRawInput(dto: OrganizationDuplicateCheckDto): OrganizationDuplicateCheckRawInput {
    return {
      legalCompanyName: dto.legalCompanyName ?? null,
      companyName: dto.companyName ?? null,
      websiteUrl: dto.websiteUrl ?? null,
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      vatId: dto.vatId ?? null,
      taxId: dto.taxId ?? null,
      country: dto.country ?? dto.address?.country ?? null,
      address: dto.address
        ? {
            street: dto.address.street ?? null,
            postalCode: dto.address.postalCode ?? null,
            city: dto.address.city ?? null,
            country: dto.address.country ?? null,
          }
        : null,
    };
  }

  private rowToMatchCandidate(row: OrgRow): OrganizationDuplicateMatchCandidate {
    const raw: OrganizationDuplicateCheckRawInput = {
      legalCompanyName: row.legalCompanyName,
      companyName: row.companyName,
      websiteUrl: row.website,
      email: row.email,
      phone: row.phone,
      vatId: row.vatId,
      taxId: row.taxId ?? row.taxNumber ?? null,
      country: row.country,
      address: {
        street: row.address,
        postalCode: row.zip,
        city: row.city,
        country: row.country,
      },
    };
    return {
      organizationId: row.id,
      companyName: row.companyName,
      legalCompanyName: row.legalCompanyName,
      status: row.status,
      signals: normalizeOrganizationDuplicateCheckSignals(raw),
    };
  }

  async fetchPrefetchRows(
    excludeOrganizationId: string | undefined,
    incoming: ReturnType<typeof normalizeOrganizationDuplicateCheckSignals>,
    recallRaw?: OrgDuplicateCheckPrefetchRawRecall,
  ): Promise<OrgDuplicateCheckPrefetchResult> {
    const limit = orgDuplicateCheckPrefetchLimit();
    const orClauses = buildSignalScopedPrefetchOrClauses(incoming, recallRaw);
    if (orClauses.length === 0) {
      return { rows: [], truncated: false };
    }

    const where: Prisma.OrganizationWhereInput = {
      status: { in: ELIGIBLE_STATUSES },
      OR: orClauses,
    };
    if (excludeOrganizationId) {
      where.id = { not: excludeOrganizationId };
    }

    const rows = await this.prisma.organization.findMany({
      where,
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: {
        id: true,
        companyName: true,
        legalCompanyName: true,
        status: true,
        website: true,
        email: true,
        phone: true,
        vatId: true,
        taxId: true,
        taxNumber: true,
        country: true,
        address: true,
        city: true,
        zip: true,
      },
    });

    const truncated = rows.length > limit;
    return {
      rows: truncated ? rows.slice(0, limit) : rows,
      truncated,
    };
  }

  private recordAudit(
    result: OrganizationDuplicateCheckResult,
    auditCtx?: { actorUserId?: string | null; idempotencyKey?: string | null },
  ): void {
    if (!auditCtx?.actorUserId) return;
    void this.audit.record({
      actorUserId: auditCtx.actorUserId,
      action: ActivityAction.EXECUTE,
      entity: ActivityEntity.ADMIN_OPERATION,
      entityId: result.checkId,
      description: 'Master Admin organization duplicate-check',
      metaJson: {
        event: 'organization_duplicate_check',
        checkId: result.checkId,
        outcome: result.outcome,
        prefetchTruncated: result.prefetchTruncated === true,
        candidateOrganizationIds: result.candidates.map((c) => c.organizationId),
        idempotencyKey: auditCtx.idempotencyKey ?? null,
      },
    });
  }
}