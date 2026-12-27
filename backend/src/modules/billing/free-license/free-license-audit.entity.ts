/**
 * Persistence contract for OPD-02 free-license grants and audit (SUB-P2-PR-022).
 * SQL lives under `free-license/migrations/` until central Prisma slice lands.
 */

import type { FreeLicenseAuditAction, FreeLicenseGrantStatus } from './opd02-free-license.registry';

export const BILLING_FREE_LICENSE_GRANTS_TABLE = 'billing_free_license_grants' as const;
export const BILLING_FREE_LICENSE_AUDIT_TABLE = 'billing_free_license_audit_events' as const;

export interface BillingFreeLicenseGrantRow {
  id: string;
  organizationId: string;
  productKeysJson: unknown;
  grantedByUserId: string;
  justification: string;
  validFrom: Date;
  validTo: Date | null;
  ownerApprovalReference: string | null;
  markerType: string;
  status: FreeLicenseGrantStatus;
  createdAt: Date;
  updatedAt: Date;
  revokedAt: Date | null;
  revokedByUserId: string | null;
}

export interface BillingFreeLicenseAuditRow {
  id: string;
  grantId: string;
  organizationId: string;
  action: FreeLicenseAuditAction;
  actorUserId: string;
  payloadJson: unknown;
  createdAt: Date;
}

export interface FreeLicenseGrantSnapshot {
  id: string;
  organizationId: string;
  productKeys: string[];
  grantedByUserId: string;
  justification: string;
  validFrom: string;
  validTo: string | null;
  ownerApprovalReference: string | null;
  markerType: string;
  status: FreeLicenseGrantStatus;
  createdAt: string;
  updatedAt: string;
  revokedAt: string | null;
}

export function mapGrantRowToSnapshot(row: BillingFreeLicenseGrantRow): FreeLicenseGrantSnapshot {
  const productKeys = Array.isArray(row.productKeysJson)
    ? (row.productKeysJson as string[])
    : [];
  return {
    id: row.id,
    organizationId: row.organizationId,
    productKeys,
    grantedByUserId: row.grantedByUserId,
    justification: row.justification,
    validFrom: row.validFrom.toISOString(),
    validTo: row.validTo ? row.validTo.toISOString() : null,
    ownerApprovalReference: row.ownerApprovalReference,
    markerType: row.markerType,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
  };
}