import { ForbiddenException } from '@nestjs/common';
import { FreeLicenseService } from './free-license.service';
import { FREE_LICENSE_DENY_CODE } from './opd02-free-license.pure';

describe('FreeLicenseService (OPD-02)', () => {
  const orgId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
  const actorUserId = 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1';
  const grantId = 'c2c2c2c2-c2c2-c2c2-c2c2-c2c2c2c2c2';

  let persistence: {
    insertGrantWithAudit: jest.Mock;
    revokeGrantWithAudit: jest.Mock;
  };
  let expiry: { expireDueGrants: jest.Mock };
  let service: FreeLicenseService;

  beforeEach(() => {
    persistence = {
      insertGrantWithAudit: jest.fn(),
      revokeGrantWithAudit: jest.fn(),
    };
    expiry = { expireDueGrants: jest.fn().mockResolvedValue(0) };
    service = new FreeLicenseService(persistence as any, expiry as any);
    process.env.OPD02_FREE_LICENSE_GOVERNANCE = '1';
    process.env.OPD02_FREE_LICENSE_DELEGATION_ACTOR_IDS = actorUserId;
    process.env.OPD02_FREE_LICENSE_NUMERIC_THRESHOLDS_OWNER_APPROVED = '1';
    process.env.OPD02_FREE_LICENSE_MAX_GRANT_DURATION_DAYS = '30';
  });

  afterEach(() => {
    delete process.env.OPD02_FREE_LICENSE_GOVERNANCE;
    delete process.env.OPD02_FREE_LICENSE_DELEGATION_ACTOR_IDS;
    delete process.env.OPD02_FREE_LICENSE_NUMERIC_THRESHOLDS_OWNER_APPROVED;
    delete process.env.OPD02_FREE_LICENSE_MAX_GRANT_DURATION_DAYS;
  });

  it('denies grant without delegation profile', async () => {
    await expect(
      service.grant({
        organizationId: orgId,
        targetOrganizationId: orgId,
        actorUserId: 'no-profile',
        productKeys: ['rental'],
        justification: 'Partner enablement for pilot',
        validTo: new Date('2026-02-01T00:00:00.000Z'),
      }),
    ).rejects.toMatchObject({
      response: { code: FREE_LICENSE_DENY_CODE.DELEGATION_PROFILE_MISSING },
    });
    expect(persistence.insertGrantWithAudit).not.toHaveBeenCalled();
  });

  it('writes audit row on successful grant', async () => {
    const validFrom = new Date('2026-01-01T00:00:00.000Z');
    const validTo = new Date('2026-01-20T00:00:00.000Z');
    persistence.insertGrantWithAudit.mockResolvedValue({
      grant: {
        id: grantId,
        organizationId: orgId,
        productKeysJson: ['rental'],
        grantedByUserId: actorUserId,
        justification: 'Partner enablement for pilot',
        validFrom,
        validTo,
        ownerApprovalReference: null,
        markerType: 'FREE_LICENSE_EXCEPTION',
        status: 'ACTIVE',
        createdAt: validFrom,
        updatedAt: validFrom,
        revokedAt: null,
        revokedByUserId: null,
      },
      audit: { id: 'audit-grant-1' },
    });

    const result = await service.grant({
      organizationId: orgId,
      targetOrganizationId: orgId,
      actorUserId,
      productKeys: ['rental'],
      justification: 'Partner enablement for pilot',
      validFrom,
      validTo,
    });

    expect(persistence.insertGrantWithAudit).toHaveBeenCalledTimes(1);
    expect(result.auditId).toBe('audit-grant-1');
    expect(result.grant.id).toBe(grantId);
  });

  it('writes audit row on successful revoke', async () => {
    persistence.revokeGrantWithAudit.mockResolvedValue({
      grant: {
        id: grantId,
        organizationId: orgId,
        productKeysJson: ['rental'],
        grantedByUserId: actorUserId,
        justification: 'Partner enablement for pilot',
        validFrom: new Date('2026-01-01T00:00:00.000Z'),
        validTo: new Date('2026-01-20T00:00:00.000Z'),
        ownerApprovalReference: null,
        markerType: 'FREE_LICENSE_EXCEPTION',
        status: 'REVOKED',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-21T00:00:00.000Z'),
        revokedAt: new Date('2026-01-21T00:00:00.000Z'),
        revokedByUserId: actorUserId,
      },
      audit: { id: 'audit-revoke-1' },
    });

    const result = await service.revoke({
      organizationId: orgId,
      grantId,
      actorUserId,
      reason: 'Pilot completed — revoke access',
    });

    expect(persistence.revokeGrantWithAudit).toHaveBeenCalledTimes(1);
    expect(result.auditId).toBe('audit-revoke-1');
  });

  it('does not call persistence when policy denies indefinite without owner path', async () => {
    await expect(
      service.grant({
        organizationId: orgId,
        targetOrganizationId: orgId,
        actorUserId,
        productKeys: ['rental'],
        justification: 'Strategic internal enablement',
        validTo: null,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(persistence.insertGrantWithAudit).not.toHaveBeenCalled();
  });
});