import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '@modules/activity-log/audit.service';
import type { OrganizationDuplicateCheckDto } from '@modules/organizations/dto/organization-duplicate-check.dto';
import { OrganizationsDuplicateCheckService } from '@modules/organizations/organizations-duplicate-check.service';
import { OrganizationsService } from '@modules/organizations/organizations.service';
import { PrismaService } from '@shared/database/prisma.service';
import type {
  ProspectConversionOrganizationsCreateAdminInput,
  ProspectConversionOrganizationsDuplicateCheckContext,
  ProspectConversionOrganizationsPort,
} from './prospect-conversion-organizations.port';
import { duplicateCheckForConversionInTransaction } from './prospect-conversion-duplicate-recheck';

/**
 * In-process consumer for PRS-AF-004 duplicate-check and Organizations createWithAdmin.
 * HTTP contract: POST /api/v1/admin/organizations/duplicate-check.
 */
@Injectable()
export class ProspectConversionOrganizationsAdapter implements ProspectConversionOrganizationsPort {
  constructor(
    private readonly duplicateCheckService: OrganizationsDuplicateCheckService,
    private readonly organizations: OrganizationsService,
    private readonly audit: AuditService,
  ) {}

  duplicateCheck(
    dto: OrganizationDuplicateCheckDto,
    ctx?: ProspectConversionOrganizationsDuplicateCheckContext,
  ) {
    return this.duplicateCheckService.check(dto, {
      actorUserId: ctx?.actorUserId ?? null,
      idempotencyKey: ctx?.idempotencyKey ?? null,
    });
  }

  duplicateCheckInTransaction(
    tx: Prisma.TransactionClient,
    dto: OrganizationDuplicateCheckDto,
    ctx?: ProspectConversionOrganizationsDuplicateCheckContext,
  ) {
    return duplicateCheckForConversionInTransaction(tx, this.audit, dto, {
      actorUserId: ctx?.actorUserId ?? null,
      idempotencyKey: ctx?.idempotencyKey ?? null,
    });
  }

  createWithAdmin(
    input: ProspectConversionOrganizationsCreateAdminInput,
    auditCtx?: { actorUserId?: string | null },
  ) {
    return this.organizations.createWithAdmin(input.orgData, input.adminData, auditCtx);
  }
}