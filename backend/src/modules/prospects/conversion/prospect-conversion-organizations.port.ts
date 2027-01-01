import type { Prisma } from '@prisma/client';
import type { OrganizationDuplicateCheckDto } from '@modules/organizations/dto/organization-duplicate-check.dto';
import type { OrganizationDuplicateCheckResult } from '@modules/organizations/organizations-duplicate-check.types';

export type ProspectConversionOrganizationsDuplicateCheckContext = {
  actorUserId?: string | null;
  idempotencyKey?: string | null;
};

export type ProspectConversionOrganizationsCreateAdminInput = {
  orgData: Record<string, unknown>;
  adminData: { name: string; email: string; password: string };
};

export interface ProspectConversionOrganizationsPort {
  duplicateCheck(
    dto: OrganizationDuplicateCheckDto,
    ctx?: ProspectConversionOrganizationsDuplicateCheckContext,
  ): Promise<OrganizationDuplicateCheckResult>;

  /** Same-connection recheck inside an interactive Prisma transaction (advisory xact lock). */
  duplicateCheckInTransaction(
    tx: Prisma.TransactionClient,
    dto: OrganizationDuplicateCheckDto,
    ctx?: ProspectConversionOrganizationsDuplicateCheckContext,
  ): Promise<OrganizationDuplicateCheckResult>;

  createWithAdmin(
    input: ProspectConversionOrganizationsCreateAdminInput,
    auditCtx?: { actorUserId?: string | null },
  ): Promise<{ organization: { id: string } }>;
}

export const PROSPECT_CONVERSION_ORGANIZATIONS_PORT = Symbol(
  'PROSPECT_CONVERSION_ORGANIZATIONS_PORT',
);