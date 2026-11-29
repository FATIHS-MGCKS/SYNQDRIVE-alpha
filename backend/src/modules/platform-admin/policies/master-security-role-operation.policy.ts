import { createHash } from 'node:crypto';
import type { MasterAdminAuditOutbox, OrganizationRoleAssignmentMode } from '@prisma/client';
import { stableFingerprintJson } from '@modules/users/policies/master-global-identity-operation.policy';

export const MASTER_SECURITY_MEMBERSHIP_ROLE_OPERATION_DOMAIN =
  'master_security_membership_role_operation' as const;

export type MasterSecurityRoleOperationAction = 'MEMBERSHIP_ROLE_CHANGE';

export type MasterSecurityRoleOperationBinding = {
  domain: typeof MASTER_SECURITY_MEMBERSHIP_ROLE_OPERATION_DOMAIN;
  action: MasterSecurityRoleOperationAction;
  actorUserId: string;
  targetUserId: string;
  organizationId: string;
  membershipId: string;
  payloadFingerprint: string;
  securityOperationId: string;
};

export function buildMasterSecurityRoleAuditIdempotencyKey(
  securityOperationId: string,
): string {
  return `ma-security-membership-role-audit:op:${securityOperationId}`;
}

export function buildMembershipRoleChangeFingerprint(input: {
  targetUserId: string;
  membershipId: string;
  organizationId: string;
  organizationRoleId: string;
  assignmentMode: OrganizationRoleAssignmentMode;
  pinnedRoleVersionId: string | null;
  reason?: string | null;
}): string {
  const payload = {
    targetUserId: input.targetUserId,
    membershipId: input.membershipId,
    organizationId: input.organizationId,
    organizationRoleId: input.organizationRoleId,
    assignmentMode: input.assignmentMode,
    pinnedRoleVersionId: input.pinnedRoleVersionId,
    reason: input.reason ?? null,
  };
  return createHash('sha256').update(stableFingerprintJson(payload)).digest('hex');
}

export type MasterSecurityRoleOperationResultSnapshot = {
  membershipId: string;
  organizationId: string;
  organizationRoleId: string;
  assignmentId: string;
  membershipVersion: number;
};

export function readRoleOperationResultFromOutbox(
  row: MasterAdminAuditOutbox,
): MasterSecurityRoleOperationResultSnapshot | null {
  try {
    const root = row.payload as {
      masterAdminAuditEnvelope?: { metadata?: Record<string, unknown> };
    };
    const meta = root.masterAdminAuditEnvelope?.metadata;
    const snap = meta?.roleOperationResult;
    if (!snap || typeof snap !== 'object') return null;
    const o = snap as MasterSecurityRoleOperationResultSnapshot;
    if (
      typeof o.membershipId !== 'string' ||
      typeof o.organizationId !== 'string' ||
      typeof o.organizationRoleId !== 'string' ||
      typeof o.assignmentId !== 'string' ||
      typeof o.membershipVersion !== 'number'
    ) {
      return null;
    }
    return o;
  } catch {
    return null;
  }
}

export function outboxMatchesRoleOperation(
  row: MasterAdminAuditOutbox,
  binding: MasterSecurityRoleOperationBinding,
): boolean {
  try {
    const root = row.payload as {
      masterAdminAuditEnvelope?: { metadata?: Record<string, unknown> };
    };
    const ob = root.masterAdminAuditEnvelope?.metadata?.operationBinding;
    if (!ob || typeof ob !== 'object') return false;
    const b = ob as MasterSecurityRoleOperationBinding;
    return (
      b.domain === binding.domain &&
      b.action === binding.action &&
      b.actorUserId === binding.actorUserId &&
      b.targetUserId === binding.targetUserId &&
      b.organizationId === binding.organizationId &&
      b.membershipId === binding.membershipId &&
      b.payloadFingerprint === binding.payloadFingerprint &&
      b.securityOperationId === binding.securityOperationId
    );
  } catch {
    return false;
  }
}