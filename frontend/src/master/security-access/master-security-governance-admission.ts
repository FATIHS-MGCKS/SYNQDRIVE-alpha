import { api } from '../../lib/api';
import type { MasterIdentityPendingOp } from './master-identity-privileged-admission';
import { executeIdentityPrivilegedMutation } from './master-identity-privileged-admission';

export type MasterSecurityStepUpAction =
  | 'MASTER_USER_MANAGEMENT'
  | 'REVOKE_OTHER_USER_SESSIONS'
  | 'MFA_RESET_OTHER_USER'
  | 'PRIVACY_DATA_DELETION';

type GovernanceBase = {
  action: MasterSecurityStepUpAction;
  drawerGeneration: number;
  userId: string;
  operationKey: string;
};

export type GovernanceGlobalLifecyclePendingOp = GovernanceBase & {
  kind: 'global-lifecycle';
  lifecycle: 'deactivate' | 'suspend' | 'reactivate';
  payload: { idempotencyKey: string; reason?: string };
};

export type GovernanceMembershipAssignPendingOp = GovernanceBase & {
  kind: 'membership-assign';
  payload: Parameters<typeof api.admin.securityAccess.assignMembership>[1];
};

export type GovernanceMembershipInvitePendingOp = GovernanceBase & {
  kind: 'membership-invite';
  payload: Parameters<typeof api.admin.securityAccess.inviteMembership>[1];
};

export type GovernanceMembershipScopedPendingOp = GovernanceBase & {
  kind: 'membership-suspend' | 'membership-reactivate' | 'membership-remove';
  membershipId: string;
  payload: { idempotencyKey: string; reason?: string };
};

export type GovernanceMembershipRolePendingOp = GovernanceBase & {
  kind: 'membership-role';
  membershipId: string;
  payload: Parameters<typeof api.admin.securityAccess.changeMembershipRole>[2];
};

export type GovernanceSessionRevokePendingOp = GovernanceBase & {
  kind: 'session-revoke';
  sessionId: string;
  securityOperationId: string;
};

export type GovernanceSessionRevokeAllPendingOp = GovernanceBase & {
  kind: 'session-revoke-all';
  securityOperationId: string;
};

export type GovernanceMfaResetPendingOp = GovernanceBase & {
  kind: 'mfa-reset';
  payload: { reason: string; idempotencyKey: string };
};

export type GovernanceDeletePendingOp = GovernanceBase & {
  kind: 'user-delete';
  action: 'PRIVACY_DATA_DELETION';
  payload: { reason?: string };
};

export type GovernancePrivilegedPendingOp =
  | GovernanceGlobalLifecyclePendingOp
  | GovernanceMembershipAssignPendingOp
  | GovernanceMembershipInvitePendingOp
  | GovernanceMembershipScopedPendingOp
  | GovernanceMembershipRolePendingOp
  | GovernanceSessionRevokePendingOp
  | GovernanceSessionRevokeAllPendingOp
  | GovernanceMfaResetPendingOp
  | GovernanceDeletePendingOp;

export type MasterSecurityPrivilegedPendingOp = MasterIdentityPendingOp | GovernancePrivilegedPendingOp;

export function cloneSecurityPrivilegedOp(op: MasterSecurityPrivilegedPendingOp): MasterSecurityPrivilegedPendingOp {
  if ('kind' in op && (op.kind === 'create' || op.kind === 'profile')) {
    if (op.kind === 'create') {
      return { ...op, payload: structuredClone(op.payload) };
    }
    return { ...op, patch: structuredClone(op.patch) };
  }
  const g = op as GovernancePrivilegedPendingOp;
  if ('payload' in g && g.payload) {
    return { ...g, payload: structuredClone(g.payload) } as GovernancePrivilegedPendingOp;
  }
  return { ...g };
}

export async function executeSecurityPrivilegedMutation(op: MasterSecurityPrivilegedPendingOp): Promise<unknown> {
  if (op.kind === 'create' || op.kind === 'profile') {
    return executeIdentityPrivilegedMutation(op);
  }
  switch (op.kind) {
    case 'global-lifecycle': {
      if (op.lifecycle === 'deactivate') {
        return api.admin.securityAccess.deactivateGlobalAccount(op.userId, op.payload);
      }
      if (op.lifecycle === 'suspend') {
        return api.admin.securityAccess.suspendGlobalAccount(op.userId, op.payload);
      }
      return api.admin.securityAccess.reactivateGlobalAccount(op.userId, op.payload);
    }
    case 'membership-assign':
      return api.admin.securityAccess.assignMembership(op.userId, op.payload);
    case 'membership-invite':
      return api.admin.securityAccess.inviteMembership(op.userId, op.payload);
    case 'membership-suspend':
      return api.admin.securityAccess.suspendMembership(op.userId, op.membershipId, op.payload);
    case 'membership-reactivate':
      return api.admin.securityAccess.reactivateMembership(op.userId, op.membershipId, op.payload);
    case 'membership-remove':
      return api.admin.securityAccess.removeMembership(op.userId, op.membershipId, op.payload);
    case 'membership-role':
      return api.admin.securityAccess.changeMembershipRole(op.userId, op.membershipId, op.payload);
    case 'session-revoke':
      return api.admin.securityAccess.revokeSession(op.userId, op.sessionId, {
        securityOperationId: op.securityOperationId,
      });
    case 'session-revoke-all':
      return api.admin.securityAccess.revokeAllSessions(op.userId, {
        securityOperationId: op.securityOperationId,
      });
    case 'mfa-reset':
      return api.admin.securityAccess.resetUserMfa(op.userId, op.payload);
    case 'user-delete':
      return api.users.delete(op.userId, op.payload.reason);
    default:
      throw new Error('UNKNOWN_GOVERNANCE_OP');
  }
}