import { describe, expect, it, vi } from 'vitest';
import {
  cloneSecurityPrivilegedOp,
  executeSecurityPrivilegedMutation,
  type GovernanceGlobalLifecyclePendingOp,
} from './master-security-governance-admission';

vi.mock('../../lib/api', () => ({
  api: {
    admin: {
      securityAccess: {
        deactivateGlobalAccount: vi.fn().mockResolvedValue({ ok: true }),
        createUser: vi.fn(),
        updateUserProfile: vi.fn(),
      },
    },
    users: { delete: vi.fn() },
  },
}));

describe('master-security-governance-admission', () => {
  it('clones governance global lifecycle payload immutably', () => {
    const op: GovernanceGlobalLifecyclePendingOp = {
      kind: 'global-lifecycle',
      action: 'MASTER_USER_MANAGEMENT',
      drawerGeneration: 1,
      userId: 'u1',
      operationKey: 'op:1',
      lifecycle: 'suspend',
      payload: { idempotencyKey: 'op:1', reason: 'test reason' },
    };
    const cloned = cloneSecurityPrivilegedOp(op) as GovernanceGlobalLifecyclePendingOp;
    cloned.payload.reason = 'mutated';
    expect(op.payload.reason).toBe('test reason');
  });

  it('routes global lifecycle deactivate to api client', async () => {
    const { api } = await import('../../lib/api');
    const op: GovernanceGlobalLifecyclePendingOp = {
      kind: 'global-lifecycle',
      action: 'MASTER_USER_MANAGEMENT',
      drawerGeneration: 2,
      userId: 'u2',
      operationKey: 'op:2',
      lifecycle: 'deactivate',
      payload: { idempotencyKey: 'op:2' },
    };
    await executeSecurityPrivilegedMutation(op);
    expect(api.admin.securityAccess.deactivateGlobalAccount).toHaveBeenCalledWith('u2', {
      idempotencyKey: 'op:2',
    });
  });
});