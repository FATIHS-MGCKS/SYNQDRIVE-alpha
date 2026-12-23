import { MASTER_ADMIN_MFA_ACTION_KEY } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION, type StepUpActionCode } from '@modules/iam-mfa/iam-mfa.policy';
import { ProspectsController } from './prospects.controller';
import { PROSPECTS_MASTER_ADMIN_MFA } from './prospects-master-admin-mfa.catalog';

function mfaAction(methodName: keyof ProspectsController): StepUpActionCode | undefined {
  return Reflect.getMetadata(
    MASTER_ADMIN_MFA_ACTION_KEY,
    ProspectsController.prototype[methodName as keyof typeof ProspectsController.prototype],
  );
}

describe('ProspectsController — MA catalog MFA metadata (PRS-U-P3-006)', () => {
  it('has no class-level step-up metadata', () => {
    expect(Reflect.getMetadata(MASTER_ADMIN_MFA_ACTION_KEY, ProspectsController)).toBeUndefined();
  });

  it('read handlers have no step-up metadata', () => {
    expect(mfaAction('findAll')).toBeUndefined();
    expect(mfaAction('findOne')).toBeUndefined();
    expect(mfaAction('getActivityLog')).toBeUndefined();
    expect(mfaAction('getContacts')).toBeUndefined();
  });

  it('catalog mutations use MASTER_PLATFORM_SETTINGS', () => {
    expect(mfaAction('create')).toBe(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION);
    expect(mfaAction('update')).toBe(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION);
    expect(mfaAction('import')).toBe(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION);
    expect(mfaAction('delete')).toBe(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION);
  });

  it('convert uses MASTER_ORGANIZATION (org linkage)', () => {
    expect(mfaAction('convertToOrganization')).toBe(
      PROSPECTS_MASTER_ADMIN_MFA.ORGANIZATION_LINK,
    );
    expect(PROSPECTS_MASTER_ADMIN_MFA.ORGANIZATION_LINK).toBe(STEP_UP_ACTION.MASTER_ORGANIZATION);
  });
});