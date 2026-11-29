import { createHash } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import type { MasterAdminAuditOutbox, MembershipRole } from '@prisma/client';
import { stableFingerprintJson } from '@modules/users/policies/master-global-identity-operation.policy';

export const MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN =
  'master_security_membership_operation' as const;

export type MasterSecurityMembershipOperationAction =
  | 'MEMBERSHIP_ASSIGN'
  | 'MEMBERSHIP_INVITE'
  | 'MEMBERSHIP_SUSPEND'
  | 'MEMBERSHIP_REACTIVATE'
  | 'MEMBERSHIP_REMOVE';

export type MasterSecurityMembershipOperationBinding = {
  domain: typeof MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN;
  action: MasterSecurityMembershipOperationAction;
  actorUserId: string;
  targetUserId: string;
  organizationId: string | null;
  membershipId: string | null;
  payloadFingerprint: string;
  securityOperationId: string;
};

export function buildMasterSecurityMembershipAuditIdempotencyKey(
  securityOperationId: string,
): string {
  return `ma-security-membership-audit:op:${securityOperationId}`;
}

export function resolveSecurityOperationId(clientKey?: string | null): string {
  const trimmed = clientKey?.trim();
  if (!trimmed || trimmed.length < 8) {
    throw new Error('OPERATION_IDEMPOTENCY_KEY_INVALID');
  }
  return trimmed;
}

export function buildMembershipAssignFingerprint(input: {
  targetUserId: string;
  organizationId: string;
  membershipRole: MembershipRole;
  organizationRoleId: string | null;
  reason?: string | null;
}): string {
  const payload = {
    targetUserId: input.targetUserId,
    organizationId: input.organizationId,
    membershipRole: input.membershipRole,
    organizationRoleId: input.organizationRoleId,
    reason: input.reason ?? null,
  };
  return createHash('sha256').update(stableFingerprintJson(payload)).digest('hex');
}

export function buildMembershipInviteFingerprint(input: {
  targetUserId: string;
  organizationId: string;
  membershipRole: MembershipRole | null;
  organizationRoleId: string | null;
  reason?: string | null;
}): string {
  const payload = {
    targetUserId: input.targetUserId,
    organizationId: input.organizationId,
    membershipRole: input.membershipRole,
    organizationRoleId: input.organizationRoleId,
    reason: input.reason ?? null,
  };
  return createHash('sha256').update(stableFingerprintJson(payload)).digest('hex');
}

export function buildMembershipScopedFingerprint(input: {
  targetUserId: string;
  membershipId: string;
  organizationId: string;
  action: MasterSecurityMembershipOperationAction;
  reason?: string | null;
}): string {
  const payload = {
    targetUserId: input.targetUserId,
    membershipId: input.membershipId,
    organizationId: input.organizationId,
    action: input.action,
    reason: input.reason ?? null,
  };
  return createHash('sha256').update(stableFingerprintJson(payload)).digest('hex');
}

export function readMembershipOperationBindingFromOutbox(
  row: MasterAdminAuditOutbox,
): MasterSecurityMembershipOperationBinding | null {
  try {
    const root = row.payload as {
      masterAdminAuditEnvelope?: { metadata?: Record<string, unknown> };
    };
    const binding = root.masterAdminAuditEnvelope?.metadata?.operationBinding;
    if (!binding || typeof binding !== 'object') return null;
    const b = binding as MasterSecurityMembershipOperationBinding;
    if (b.domain !== MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN) return null;
    return b;
  } catch {
    return null;
  }
}

export function outboxMatchesMembershipOperation(
  row: MasterAdminAuditOutbox,
  expected: MasterSecurityMembershipOperationBinding,
): boolean {
  const stored = readMembershipOperationBindingFromOutbox(row);
  if (!stored) return false;
  return (
    stored.action === expected.action &&
    stored.actorUserId === expected.actorUserId &&
    stored.targetUserId === expected.targetUserId &&
    (stored.organizationId ?? null) === (expected.organizationId ?? null) &&
    (stored.membershipId ?? null) === (expected.membershipId ?? null) &&
    stored.payloadFingerprint === expected.payloadFingerprint &&
    stored.securityOperationId === expected.securityOperationId
  );
}

export function readMembershipResultFromOutbox(row: MasterAdminAuditOutbox): {
  membershipId: string | null;
  status: string | null;
  inviteId: string | null;
  idempotent: boolean;
} | null {
  try {
    const root = row.payload as {
      masterAdminAuditEnvelope?: { metadata?: Record<string, unknown> };
    };
    const meta = root.masterAdminAuditEnvelope?.metadata;
    if (!meta || typeof meta !== 'object') return null;
    return {
      membershipId: typeof meta.membershipId === 'string' ? meta.membershipId : null,
      status: typeof meta.membershipStatus === 'string' ? meta.membershipStatus : null,
      inviteId: typeof meta.inviteId === 'string' ? meta.inviteId : null,
      idempotent: meta.idempotent === true,
    };
  } catch {
    return null;
  }
}