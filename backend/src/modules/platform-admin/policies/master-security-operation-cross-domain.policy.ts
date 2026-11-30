import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { buildMasterSecurityMembershipAuditIdempotencyKey } from './master-security-membership-operation.policy';
import {
  buildMasterSecurityRoleAuditIdempotencyKey,
  MASTER_SECURITY_MEMBERSHIP_ROLE_OPERATION_DOMAIN,
} from './master-security-role-operation.policy';
import { MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN } from './master-security-membership-operation.policy';
import {
  buildMasterSecurityGlobalAccountAuditIdempotencyKey,
  MASTER_SECURITY_GLOBAL_ACCOUNT_OPERATION_DOMAIN,
} from './master-security-global-account-operation.policy';

const DOMAIN_BY_KEY = [
  {
    keyFor: buildMasterSecurityMembershipAuditIdempotencyKey,
    domain: MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN,
  },
  {
    keyFor: buildMasterSecurityRoleAuditIdempotencyKey,
    domain: MASTER_SECURITY_MEMBERSHIP_ROLE_OPERATION_DOMAIN,
  },
  {
    keyFor: buildMasterSecurityGlobalAccountAuditIdempotencyKey,
    domain: MASTER_SECURITY_GLOBAL_ACCOUNT_OPERATION_DOMAIN,
  },
] as const;

function readBoundDomain(row: { payload: unknown }): string | null {
  try {
    const root = row.payload as {
      masterAdminAuditEnvelope?: { metadata?: Record<string, unknown> };
    };
    const binding = root.masterAdminAuditEnvelope?.metadata?.operationBinding;
    if (!binding || typeof binding !== 'object') return null;
    const domain = (binding as { domain?: unknown }).domain;
    return typeof domain === 'string' ? domain : null;
  } catch {
    return null;
  }
}

/** Fail closed when the same securityOperationId is already bound to a different privileged MA domain. */
export async function assertMasterSecurityCrossActionConflictFree(
  tx: Pick<Prisma.TransactionClient, 'masterAdminAuditOutbox'>,
  securityOperationId: string,
  expectedDomain: string,
): Promise<void> {
  for (const entry of DOMAIN_BY_KEY) {
    const key = entry.keyFor(securityOperationId);
    const row = await tx.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: key },
    });
    if (!row) continue;
    const bound = readBoundDomain(row);
    if (bound && bound !== expectedDomain) {
      throw new ConflictException({
        code: 'OPERATION_CROSS_ACTION_CONFLICT',
        message: 'Idempotency key is already bound to a different privileged Master Security action.',
        expectedDomain,
        boundDomain: bound,
      });
    }
  }
}