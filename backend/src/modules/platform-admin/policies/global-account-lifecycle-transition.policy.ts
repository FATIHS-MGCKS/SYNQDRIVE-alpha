import { BadRequestException } from '@nestjs/common';
import { UserPlatformRole, UserStatus } from '@prisma/client';
import type { MasterSecurityGlobalAccountOperationAction } from './master-security-global-account-operation.policy';

const TRANSITIONS: Record<
  MasterSecurityGlobalAccountOperationAction,
  { from: UserStatus[]; to: UserStatus }
> = {
  GLOBAL_DEACTIVATE: {
    from: [UserStatus.ACTIVE],
    to: UserStatus.INACTIVE,
  },
  GLOBAL_SUSPEND: {
    from: [UserStatus.ACTIVE],
    to: UserStatus.SUSPENDED,
  },
  GLOBAL_REACTIVATE: {
    from: [UserStatus.INACTIVE, UserStatus.SUSPENDED],
    to: UserStatus.ACTIVE,
  },
};

/** INACTIVE and SUSPENDED are distinct terminal blocks — no direct cross-transition. */
export function assertGlobalAccountLifecycleTransition(
  current: UserStatus,
  action: MasterSecurityGlobalAccountOperationAction,
): UserStatus {
  const rule = TRANSITIONS[action];
  if (!rule.from.includes(current)) {
    if (
      (current === UserStatus.INACTIVE && action === 'GLOBAL_SUSPEND') ||
      (current === UserStatus.SUSPENDED && action === 'GLOBAL_DEACTIVATE')
    ) {
      throw new BadRequestException({
        code: 'GLOBAL_ACCOUNT_TRANSITION_BLOCKED',
        message:
          'Cannot transition directly between INACTIVE and SUSPENDED. Reactivate to ACTIVE first.',
        currentStatus: current,
        action,
      });
    }
    throw new BadRequestException({
      code: 'GLOBAL_ACCOUNT_TRANSITION_INVALID',
      message: `Cannot apply ${action} from global account status ${current}.`,
      currentStatus: current,
      action,
    });
  }
  return rule.to;
}

export function listAllowedGlobalAccountLifecycleActions(
  current: UserStatus,
): MasterSecurityGlobalAccountOperationAction[] {
  const allowed: MasterSecurityGlobalAccountOperationAction[] = [];
  for (const action of Object.keys(TRANSITIONS) as MasterSecurityGlobalAccountOperationAction[]) {
    if (TRANSITIONS[action].from.includes(current)) {
      allowed.push(action);
    }
  }
  return allowed;
}

/** Static privileged-target default-deny for governance read models (not actor authorization). */
export function filterStaticPrivilegedDeniedLifecycleActions(
  actions: MasterSecurityGlobalAccountOperationAction[],
  input: {
    platformRole: UserPlatformRole;
    hasDelegatedMasterBillingGrant: boolean;
  },
): MasterSecurityGlobalAccountOperationAction[] {
  const privileged =
    input.platformRole === UserPlatformRole.MASTER_ADMIN || input.hasDelegatedMasterBillingGrant;
  if (!privileged) return [...actions];
  return [];
}