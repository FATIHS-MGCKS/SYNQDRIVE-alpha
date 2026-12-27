import { evaluateFreeLicenseGrantPolicy, FREE_LICENSE_DENY_CODE } from './opd02-free-license.pure';

describe('opd02-free-license.pure (OPD-02)', () => {
  const orgId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
  const actorUserId = 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1';

  const baseEnv = {
    OPD02_FREE_LICENSE_GOVERNANCE: '1',
    OPD02_FREE_LICENSE_DELEGATION_ACTOR_IDS: actorUserId,
    OPD02_FREE_LICENSE_NUMERIC_THRESHOLDS_OWNER_APPROVED: '1',
    OPD02_FREE_LICENSE_MAX_GRANT_DURATION_DAYS: '30',
  } as NodeJS.ProcessEnv;

  it('denies grant without delegation profile (fail-closed)', () => {
    const result = evaluateFreeLicenseGrantPolicy({
      actorUserId: 'other-user',
      organizationId: orgId,
      targetOrganizationId: orgId,
      productKeys: ['rental'],
      justification: 'Partner enablement for pilot',
      validFrom: new Date('2026-01-01T00:00:00.000Z'),
      validTo: new Date('2026-01-15T00:00:00.000Z'),
      ownerApprovalReference: null,
      env: baseEnv,
    });
    expect(result).toEqual({
      allowed: false,
      code: FREE_LICENSE_DENY_CODE.DELEGATION_PROFILE_MISSING,
      message: expect.stringContaining('delegation profile'),
    });
  });

  it('denies grant when numeric delegation thresholds are not Owner-approved', () => {
    const result = evaluateFreeLicenseGrantPolicy({
      actorUserId,
      organizationId: orgId,
      targetOrganizationId: orgId,
      productKeys: ['rental'],
      justification: 'Partner enablement for pilot',
      validFrom: new Date('2026-01-01T00:00:00.000Z'),
      validTo: new Date('2026-01-15T00:00:00.000Z'),
      ownerApprovalReference: null,
      env: {
        ...baseEnv,
        OPD02_FREE_LICENSE_NUMERIC_THRESHOLDS_OWNER_APPROVED: '0',
      },
    });
    expect(result).toEqual({
      allowed: false,
      code: FREE_LICENSE_DENY_CODE.NUMERIC_THRESHOLDS_NOT_AUTHORIZED,
      message: expect.stringContaining('fail-closed'),
    });
  });

  it('rejects indefinite grant without Owner approval reference', () => {
    const result = evaluateFreeLicenseGrantPolicy({
      actorUserId,
      organizationId: orgId,
      targetOrganizationId: orgId,
      productKeys: ['rental'],
      justification: 'Strategic internal enablement',
      validFrom: new Date('2026-01-01T00:00:00.000Z'),
      validTo: null,
      ownerApprovalReference: null,
      env: baseEnv,
    });
    expect(result).toEqual({
      allowed: false,
      code: FREE_LICENSE_DENY_CODE.INDEFINITE_REQUIRES_OWNER_APPROVAL,
      message: expect.stringContaining('Indefinite'),
    });
  });

  it('allows bounded grant when delegation + numeric thresholds are armed', () => {
    const result = evaluateFreeLicenseGrantPolicy({
      actorUserId,
      organizationId: orgId,
      targetOrganizationId: orgId,
      productKeys: ['rental'],
      justification: 'Partner enablement for pilot',
      validFrom: new Date('2026-01-01T00:00:00.000Z'),
      validTo: new Date('2026-01-15T00:00:00.000Z'),
      ownerApprovalReference: null,
      env: baseEnv,
    });
    expect(result).toEqual({ allowed: true });
  });
});