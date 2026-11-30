import { createHash } from 'node:crypto';
import type { MasterAdminAuditOutbox, UserStatus } from '@prisma/client';
import { stableFingerprintJson } from '@modules/users/policies/master-global-identity-operation.policy';

export const MASTER_SECURITY_GLOBAL_ACCOUNT_OPERATION_DOMAIN =
  'master_security_global_account_operation' as const;

export type MasterSecurityGlobalAccountOperationAction =
  | 'GLOBAL_DEACTIVATE'
  | 'GLOBAL_SUSPEND'
  | 'GLOBAL_REACTIVATE';

export type MasterSecurityGlobalAccountOperationBinding = {
  domain: typeof MASTER_SECURITY_GLOBAL_ACCOUNT_OPERATION_DOMAIN;
  action: MasterSecurityGlobalAccountOperationAction;
  actorUserId: string;
  targetUserId: string;
  payloadFingerprint: string;
  securityOperationId: string;
};

export function buildMasterSecurityGlobalAccountAuditIdempotencyKey(
  securityOperationId: string,
): string {
  return `ma-security-global-account-audit:op:${securityOperationId}`;
}

export function resolveSecurityOperationId(clientKey?: string | null): string {
  const trimmed = clientKey?.trim();
  if (!trimmed || trimmed.length < 8) {
    throw new Error('OPERATION_IDEMPOTENCY_KEY_INVALID');
  }
  return trimmed;
}

export function buildGlobalAccountLifecycleFingerprint(input: {
  targetUserId: string;
  action: MasterSecurityGlobalAccountOperationAction;
  reason?: string | null;
}): string {
  const payload = {
    targetUserId: input.targetUserId,
    action: input.action,
    reason: input.reason ?? null,
  };
  return createHash('sha256').update(stableFingerprintJson(payload)).digest('hex');
}

export function readGlobalAccountOperationBindingFromOutbox(
  row: MasterAdminAuditOutbox,
): MasterSecurityGlobalAccountOperationBinding | null {
  try {
    const root = row.payload as {
      masterAdminAuditEnvelope?: { metadata?: Record<string, unknown> };
    };
    const binding = root.masterAdminAuditEnvelope?.metadata?.operationBinding;
    if (!binding || typeof binding !== 'object') return null;
    const b = binding as MasterSecurityGlobalAccountOperationBinding;
    if (b.domain !== MASTER_SECURITY_GLOBAL_ACCOUNT_OPERATION_DOMAIN) return null;
    return b;
  } catch {
    return null;
  }
}

export function outboxMatchesGlobalAccountOperation(
  row: MasterAdminAuditOutbox,
  expected: MasterSecurityGlobalAccountOperationBinding,
): boolean {
  const stored = readGlobalAccountOperationBindingFromOutbox(row);
  if (!stored) return false;
  return (
    stored.action === expected.action &&
    stored.actorUserId === expected.actorUserId &&
    stored.targetUserId === expected.targetUserId &&
    stored.payloadFingerprint === expected.payloadFingerprint &&
    stored.securityOperationId === expected.securityOperationId
  );
}

export function readGlobalAccountResultFromOutbox(row: MasterAdminAuditOutbox): {
  globalAccountStatus: UserStatus | null;
  idempotent: boolean;
} | null {
  try {
    const root = row.payload as {
      masterAdminAuditEnvelope?: { metadata?: Record<string, unknown> };
    };
    const meta = root.masterAdminAuditEnvelope?.metadata;
    if (!meta || typeof meta !== 'object') return null;
    const status = meta.globalAccountStatus;
    return {
      globalAccountStatus:
        status === 'ACTIVE' || status === 'INACTIVE' || status === 'SUSPENDED' ? status : null,
      idempotent: meta.idempotent === true,
    };
  } catch {
    return null;
  }
}

export function serializeGlobalAccountLifecycleResult(input: {
  userId: string;
  globalAccountStatus: UserStatus;
  idempotentReplay: boolean;
  securityOperationId: string;
}) {
  return {
    userId: input.userId,
    globalAccountStatus: input.globalAccountStatus,
    idempotentReplay: input.idempotentReplay,
    securityOperationId: input.securityOperationId,
  };
}