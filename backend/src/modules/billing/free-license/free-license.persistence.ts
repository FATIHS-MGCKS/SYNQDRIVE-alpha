import { Injectable } from '@nestjs/common';
import {
  BillingFreeLicenseAuditAction,
  BillingFreeLicenseGrantStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  type BillingFreeLicenseAuditRow,
  type BillingFreeLicenseGrantRow,
} from './free-license-audit.entity';
import { FREE_LICENSE_MARKER_TYPE } from './opd02-free-license.registry';

export interface InsertFreeLicenseGrantInput {
  organizationId: string;
  productKeys: readonly string[];
  grantedByUserId: string;
  justification: string;
  validFrom: Date;
  validTo: Date | null;
  ownerApprovalReference: string | null;
}

function mapGrantRow(row: {
  id: string;
  organizationId: string;
  productKeysJson: Prisma.JsonValue;
  grantedByUserId: string;
  justification: string;
  validFrom: Date;
  validTo: Date | null;
  ownerApprovalReference: string | null;
  markerType: string;
  status: BillingFreeLicenseGrantStatus;
  createdAt: Date;
  updatedAt: Date;
  revokedAt: Date | null;
  revokedByUserId: string | null;
}): BillingFreeLicenseGrantRow {
  return {
    id: row.id,
    organizationId: row.organizationId,
    productKeysJson: row.productKeysJson,
    grantedByUserId: row.grantedByUserId,
    justification: row.justification,
    validFrom: row.validFrom,
    validTo: row.validTo,
    ownerApprovalReference: row.ownerApprovalReference,
    markerType: row.markerType,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    revokedAt: row.revokedAt,
    revokedByUserId: row.revokedByUserId,
  };
}

function mapAuditRow(row: {
  id: string;
  grantId: string;
  organizationId: string;
  action: BillingFreeLicenseAuditAction;
  actorUserId: string;
  payloadJson: Prisma.JsonValue;
  createdAt: Date;
}): BillingFreeLicenseAuditRow {
  return {
    id: row.id,
    grantId: row.grantId,
    organizationId: row.organizationId,
    action: row.action,
    actorUserId: row.actorUserId,
    payloadJson: row.payloadJson,
    createdAt: row.createdAt,
  };
}

@Injectable()
export class FreeLicensePersistenceService {
  constructor(private readonly prisma: PrismaService) {}

  async insertGrantWithAudit(
    input: InsertFreeLicenseGrantInput,
  ): Promise<{ grant: BillingFreeLicenseGrantRow; audit: BillingFreeLicenseAuditRow }> {
    return this.prisma.$transaction(async (tx) => {
      const grant = await tx.billingFreeLicenseGrant.create({
        data: {
          organizationId: input.organizationId,
          productKeysJson: [...input.productKeys],
          grantedByUserId: input.grantedByUserId,
          justification: input.justification,
          validFrom: input.validFrom,
          validTo: input.validTo,
          ownerApprovalReference: input.ownerApprovalReference,
          markerType: FREE_LICENSE_MARKER_TYPE,
          status: BillingFreeLicenseGrantStatus.ACTIVE,
        },
      });

      const audit = await tx.billingFreeLicenseAuditEvent.create({
        data: {
          grantId: grant.id,
          organizationId: input.organizationId,
          action: BillingFreeLicenseAuditAction.GRANT,
          actorUserId: input.grantedByUserId,
          payloadJson: {
            productKeys: input.productKeys,
            validFrom: input.validFrom.toISOString(),
            validTo: input.validTo?.toISOString() ?? null,
            ownerApprovalReference: input.ownerApprovalReference,
          },
        },
      });

      return { grant: mapGrantRow(grant), audit: mapAuditRow(audit) };
    });
  }

  async revokeGrantWithAudit(input: {
    grantId: string;
    organizationId: string;
    actorUserId: string;
    reason: string;
  }): Promise<{ grant: BillingFreeLicenseGrantRow; audit: BillingFreeLicenseAuditRow } | null> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.billingFreeLicenseGrant.findFirst({
        where: { id: input.grantId, organizationId: input.organizationId },
      });
      if (!existing || existing.status !== BillingFreeLicenseGrantStatus.ACTIVE) {
        return null;
      }

      const grant = await tx.billingFreeLicenseGrant.update({
        where: { id: input.grantId },
        data: {
          status: BillingFreeLicenseGrantStatus.REVOKED,
          revokedAt: now,
          revokedByUserId: input.actorUserId,
        },
      });

      const audit = await tx.billingFreeLicenseAuditEvent.create({
        data: {
          grantId: input.grantId,
          organizationId: input.organizationId,
          action: BillingFreeLicenseAuditAction.REVOKE,
          actorUserId: input.actorUserId,
          payloadJson: { reason: input.reason },
        },
      });

      return { grant: mapGrantRow(grant), audit: mapAuditRow(audit) };
    });
  }

  async expireGrantWithAudit(input: {
    grantId: string;
    organizationId: string;
    expiredAt: Date;
  }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.billingFreeLicenseGrant.findFirst({
        where: {
          id: input.grantId,
          organizationId: input.organizationId,
          status: BillingFreeLicenseGrantStatus.ACTIVE,
        },
      });
      if (!existing) {
        return false;
      }

      await tx.billingFreeLicenseGrant.update({
        where: { id: input.grantId },
        data: { status: BillingFreeLicenseGrantStatus.EXPIRED },
      });

      await tx.billingFreeLicenseAuditEvent.create({
        data: {
          grantId: input.grantId,
          organizationId: input.organizationId,
          action: BillingFreeLicenseAuditAction.EXPIRE,
          actorUserId: existing.grantedByUserId,
          payloadJson: {
            expiredAt: input.expiredAt.toISOString(),
            validTo: existing.validTo?.toISOString() ?? null,
          },
        },
      });

      return true;
    });
  }
}