import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { RolesGuard } from '@shared/auth/roles.guard';
import { MASTER_ADMIN_MFA_ACTION_KEY } from '@shared/decorators/require-master-admin-mfa.decorator';
import { ROLES_KEY } from '@shared/decorators/roles.decorator';
import { PdiMasterIntelligenceReadController } from './pdi-master-intelligence-read.controller';

describe('PdiMasterIntelligenceReadController security', () => {
  it('requires MASTER_ADMIN, RolesGuard, MasterAdminMfaGuard, and sensitive-read step-up', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, PdiMasterIntelligenceReadController) as string[];
    expect(roles).toContain('MASTER_ADMIN');

    const guards = Reflect.getMetadata('__guards__', PdiMasterIntelligenceReadController) as Array<{
      name: string;
    }>;
    expect(guards?.map((g) => g.name)).toEqual(
      expect.arrayContaining([RolesGuard.name, MasterAdminMfaGuard.name]),
    );

    const stepUp = Reflect.getMetadata(
      MASTER_ADMIN_MFA_ACTION_KEY,
      PdiMasterIntelligenceReadController,
    ) as string;
    expect(stepUp).toBe(STEP_UP_ACTION.MASTER_AUDIT_EXPORT);
  });

  it('does not allow per-handler step-up downgrade (intel without class step-up)', () => {
    const proto = PdiMasterIntelligenceReadController.prototype;
    expect(
      Reflect.getMetadata(MASTER_ADMIN_MFA_ACTION_KEY, proto.getIntelligence),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(MASTER_ADMIN_MFA_ACTION_KEY, proto.getConnectionEpisodes),
    ).toBeUndefined();
  });

  it('binds the same step-up action on both sensitive GET routes via class metadata', () => {
    const classAction = Reflect.getMetadata(
      MASTER_ADMIN_MFA_ACTION_KEY,
      PdiMasterIntelligenceReadController,
    ) as string;
    expect(classAction).toBe(STEP_UP_ACTION.MASTER_AUDIT_EXPORT);
  });
});