import { randomUUID } from 'node:crypto';
import {
  ActivityAction,
  ActivityEntity,
  OrganizationStatus,
  type Prisma,
} from '@prisma/client';
import type { AuditService } from '@modules/activity-log/audit.service';
import type { OrganizationDuplicateCheckDto } from '@modules/organizations/dto/organization-duplicate-check.dto';
import {
  applyPrefetchTruncationFailClosed,
  buildSignalScopedPrefetchOrClauses,
  orgDuplicateCheckPrefetchLimit,
  type OrgDuplicateCheckPrefetchRawRecall,
} from '@modules/organizations/organizations-duplicate-check.prefetch';
import {
  classifyOrganizationDuplicateCheck,
  type OrganizationDuplicateMatchCandidate,
} from '@modules/organizations/organizations-duplicate-check.match';
import type { OrganizationDuplicateCheckResult } from '@modules/organizations/organizations-duplicate-check.types';
import { OrganizationsDuplicateCheckService } from '@modules/organizations/organizations-duplicate-check.service';
import {
  normalizeOrganizationDuplicateCheckSignals,
  type OrganizationDuplicateCheckRawInput,
} from '@modules/organizations/utils/organizations-entity-resolution-normalize';
import type { PrismaService } from '@shared/database/prisma.service';

export type OrganizationsDuplicateCheckHarnessContext = {
  actorUserId?: string | null;
  idempotencyKey?: string | null;
};

/**
 * Test/integration harness mirroring PRS `duplicateCheckForConversionInTransaction`
 * (prospect-conversion-duplicate-recheck.ts). Not used in production HTTP paths.
 */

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

const CONVERSION_IN_FLIGHT_ORG_STATUSES: OrganizationStatus[] = [
  OrganizationStatus.PENDING,
];

function dtoToRawInput(dto: OrganizationDuplicateCheckDto): OrganizationDuplicateCheckRawInput {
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

function rowToMatchCandidate(row: OrgRow): OrganizationDuplicateMatchCandidate {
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

async function fetchPendingConversionPrefetchRows(
  tx: Prisma.TransactionClient,
  dto: OrganizationDuplicateCheckDto,
): Promise<{ rows: OrgRow[]; truncated: boolean }> {
  const rawInput = dtoToRawInput(dto);
  const incoming = normalizeOrganizationDuplicateCheckSignals(rawInput);
  const hasAnySignal = Object.values(incoming).some(Boolean);
  if (!hasAnySignal) {
    return { rows: [], truncated: false };
  }

  const recallRaw: OrgDuplicateCheckPrefetchRawRecall = {
    legalCompanyName: rawInput.legalCompanyName,
    companyName: rawInput.companyName,
    vatId: rawInput.vatId,
    taxId: rawInput.taxId,
    phone: rawInput.phone,
  };
  const orClauses = buildSignalScopedPrefetchOrClauses(incoming, recallRaw);
  if (orClauses.length === 0) {
    return { rows: [], truncated: false };
  }

  const limit = orgDuplicateCheckPrefetchLimit();
  const where: Prisma.OrganizationWhereInput = {
    status: { in: CONVERSION_IN_FLIGHT_ORG_STATUSES },
    OR: orClauses,
  };
  if (dto.excludeOrganizationId) {
    where.id = { not: dto.excludeOrganizationId };
  }

  const rows = await tx.organization.findMany({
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

/**
 * PRS-AF-004 duplicate-check plus PENDING org visibility for conversion create races.
 * Organizations duplicate-check scores only ACTIVE/SUSPENDED; createWithAdmin writes PENDING.
 */
export async function duplicateCheckForConversionInTransaction(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  dto: OrganizationDuplicateCheckDto,
  ctx?: OrganizationsDuplicateCheckHarnessContext,
): Promise<OrganizationDuplicateCheckResult> {
  const svc = new OrganizationsDuplicateCheckService(tx as unknown as PrismaService, audit);
  const primary = await svc.check(dto, ctx);
  if (primary.outcome !== 'NO_MATCH' || primary.prefetchTruncated) {
    return primary;
  }

  const rawInput = dtoToRawInput(dto);
  const { rows, truncated } = await fetchPendingConversionPrefetchRows(tx, dto);
  if (rows.length === 0) {
    return primary;
  }

  const checkId = randomUUID();
  const candidates = rows.map((row) => rowToMatchCandidate(row));
  const classified = classifyOrganizationDuplicateCheck(rawInput, candidates, checkId);
  const pendingResult = applyPrefetchTruncationFailClosed(
    { ...classified, prefetchTruncated: truncated },
    truncated,
  );

  if (pendingResult.outcome === 'NO_MATCH') {
    return primary;
  }

  if (ctx?.actorUserId) {
    void audit.record({
      actorUserId: ctx.actorUserId,
      action: ActivityAction.EXECUTE,
      entity: ActivityEntity.ADMIN_OPERATION,
      entityId: pendingResult.checkId,
      description: 'Integration harness: conversion PENDING supplement',
      metaJson: {
        event: 'org_p7_integration_duplicate_check_pending_supplement',
        checkId: pendingResult.checkId,
        outcome: pendingResult.outcome,
        idempotencyKey: ctx.idempotencyKey ?? null,
      },
    });
  }

  return pendingResult;
}