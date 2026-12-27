import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '@shared/database/prisma.service';
import {
  BILLING_FREE_LICENSE_AUDIT_TABLE,
  BILLING_FREE_LICENSE_GRANTS_TABLE,
  type BillingFreeLicenseAuditRow,
  type BillingFreeLicenseGrantRow,
} from './free-license-audit.entity';
import {
  FREE_LICENSE_AUDIT_ACTION,
  FREE_LICENSE_GRANT_STATUS,
  FREE_LICENSE_MARKER_TYPE,
  type FreeLicenseAuditAction,
} from './opd02-free-license.registry';

export interface InsertFreeLicenseGrantInput {
  organizationId: string;
  productKeys: readonly string[];
  grantedByUserId: string;
  justification: string;
  validFrom: Date;
  validTo: Date | null;
  ownerApprovalReference: string | null;
}

@Injectable()
export class FreeLicensePersistenceService {
  constructor(private readonly prisma: PrismaService) {}

  async insertGrantWithAudit(
    input: InsertFreeLicenseGrantInput,
    tx?: Prisma.TransactionClient,
  ): Promise<{ grant: BillingFreeLicenseGrantRow; audit: BillingFreeLicenseAuditRow }> {
    const client = tx ?? this.prisma;
    const grantId = randomUUID();
    const auditId = randomUUID();
    const now = new Date();

    const grant = await client.$queryRaw<BillingFreeLicenseGrantRow[]>`
      INSERT INTO ${Prisma.raw(BILLING_FREE_LICENSE_GRANTS_TABLE)} (
        id,
        organization_id,
        product_keys_json,
        granted_by_user_id,
        justification,
        valid_from,
        valid_to,
        owner_approval_reference,
        marker_type,
        status,
        created_at,
        updated_at
      ) VALUES (
        ${grantId}::uuid,
        ${input.organizationId}::uuid,
        ${JSON.stringify([...input.productKeys])}::jsonb,
        ${input.grantedByUserId}::uuid,
        ${input.justification},
        ${input.validFrom}::timestamptz,
        ${input.validTo}::timestamptz,
        ${input.ownerApprovalReference},
        ${FREE_LICENSE_MARKER_TYPE},
        ${FREE_LICENSE_GRANT_STATUS.ACTIVE},
        ${now}::timestamptz,
        ${now}::timestamptz
      )
      RETURNING
        id,
        organization_id AS "organizationId",
        product_keys_json AS "productKeysJson",
        granted_by_user_id AS "grantedByUserId",
        justification,
        valid_from AS "validFrom",
        valid_to AS "validTo",
        owner_approval_reference AS "ownerApprovalReference",
        marker_type AS "markerType",
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt",
        revoked_at AS "revokedAt",
        revoked_by_user_id AS "revokedByUserId"
    `;

    const audit = await this.writeAudit(client, {
      id: auditId,
      grantId,
      organizationId: input.organizationId,
      action: FREE_LICENSE_AUDIT_ACTION.GRANT,
      actorUserId: input.grantedByUserId,
      payload: {
        productKeys: input.productKeys,
        validFrom: input.validFrom.toISOString(),
        validTo: input.validTo?.toISOString() ?? null,
        ownerApprovalReference: input.ownerApprovalReference,
      },
    });

    return { grant: grant[0]!, audit };
  }

  async revokeGrantWithAudit(input: {
    grantId: string;
    organizationId: string;
    actorUserId: string;
    reason: string;
  }): Promise<{ grant: BillingFreeLicenseGrantRow; audit: BillingFreeLicenseAuditRow } | null> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.$queryRaw<BillingFreeLicenseGrantRow[]>`
        SELECT
          id,
          organization_id AS "organizationId",
          product_keys_json AS "productKeysJson",
          granted_by_user_id AS "grantedByUserId",
          justification,
          valid_from AS "validFrom",
          valid_to AS "validTo",
          owner_approval_reference AS "ownerApprovalReference",
          marker_type AS "markerType",
          status,
          created_at AS "createdAt",
          updated_at AS "updatedAt",
          revoked_at AS "revokedAt",
          revoked_by_user_id AS "revokedByUserId"
        FROM ${Prisma.raw(BILLING_FREE_LICENSE_GRANTS_TABLE)}
        WHERE id = ${input.grantId}::uuid
        FOR UPDATE
      `;
      const row = existing[0];
      if (!row || row.organizationId !== input.organizationId) {
        return null;
      }

      const updated = await tx.$queryRaw<BillingFreeLicenseGrantRow[]>`
        UPDATE ${Prisma.raw(BILLING_FREE_LICENSE_GRANTS_TABLE)}
        SET
          status = ${FREE_LICENSE_GRANT_STATUS.REVOKED},
          revoked_at = ${now}::timestamptz,
          revoked_by_user_id = ${input.actorUserId}::uuid,
          updated_at = ${now}::timestamptz
        WHERE id = ${input.grantId}::uuid
        RETURNING
          id,
          organization_id AS "organizationId",
          product_keys_json AS "productKeysJson",
          granted_by_user_id AS "grantedByUserId",
          justification,
          valid_from AS "validFrom",
          valid_to AS "validTo",
          owner_approval_reference AS "ownerApprovalReference",
          marker_type AS "markerType",
          status,
          created_at AS "createdAt",
          updated_at AS "updatedAt",
          revoked_at AS "revokedAt",
          revoked_by_user_id AS "revokedByUserId"
      `;

      const audit = await this.writeAudit(tx, {
        id: randomUUID(),
        grantId: input.grantId,
        organizationId: input.organizationId,
        action: FREE_LICENSE_AUDIT_ACTION.REVOKE,
        actorUserId: input.actorUserId,
        payload: { reason: input.reason },
      });

      return { grant: updated[0]!, audit };
    });
  }

  private async writeAudit(
    client: Prisma.TransactionClient | PrismaService,
    input: {
      id: string;
      grantId: string;
      organizationId: string;
      action: FreeLicenseAuditAction;
      actorUserId: string;
      payload: unknown;
    },
  ): Promise<BillingFreeLicenseAuditRow> {
    const now = new Date();
    const rows = await client.$queryRaw<BillingFreeLicenseAuditRow[]>`
      INSERT INTO ${Prisma.raw(BILLING_FREE_LICENSE_AUDIT_TABLE)} (
        id,
        grant_id,
        organization_id,
        action,
        actor_user_id,
        payload_json,
        created_at
      ) VALUES (
        ${input.id}::uuid,
        ${input.grantId}::uuid,
        ${input.organizationId}::uuid,
        ${input.action},
        ${input.actorUserId}::uuid,
        ${JSON.stringify(input.payload)}::jsonb,
        ${now}::timestamptz
      )
      RETURNING
        id,
        grant_id AS "grantId",
        organization_id AS "organizationId",
        action,
        actor_user_id AS "actorUserId",
        payload_json AS "payloadJson",
        created_at AS "createdAt"
    `;
    return rows[0]!;
  }
}